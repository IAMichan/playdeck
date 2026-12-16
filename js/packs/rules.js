/* Game packs: the rules for a community game that is not (yet) part of Playdeck. Pure checks, no DOM and no storage,
   so the app (js/packs/ui.js) and the developer tool (tools/pack.mjs, in a Node vm) use exactly the same rules.

   A pack is one JSON file:  { "playdeck": "pack", "v": 1, "manifest": { … }, "code": "<the game's JavaScript>" }
   The code runs only inside pack.html, a sandboxed frame without allow-same-origin and without network
   (docs/game-packs.md). Everything a pack sends to the app is untrusted: checkMessage() is the only door in.

     PlaydeckPacks.LIMITS                          sizes and rates
     PlaydeckPacks.checkManifest(m, opts)          → { errors, manifest }   opts: { cats: [..], coreIds: [..] }
     PlaydeckPacks.checkPack(obj, opts)            → { errors, pack }
     PlaydeckPacks.parsePack(text, opts)           → { errors, pack }       (JSON text of a pack file)
     PlaydeckPacks.checkMessage(data)              → a clean copy of a message from a pack frame, or null
     PlaydeckPacks.checkUrl(text)                  → a normalized https URL (or http on localhost), or null */
(function (G) {
  'use strict';
  const LIMITS = Object.freeze({
    packBytes: 300 * 1024, // the whole pack file, like the budget of a core game file
    messageBytes: 32 * 1024, // one message from a pack frame, as JSON
    burst: 60, // messages a pack may send at once …
    perSecond: 30, // … and per second after that
    strikes: 200, // dropped messages before the app stops the pack
    textChars: 140, // a toast
    storeKeys: 64,
    storeKeyChars: 64,
    storeValueChars: 8 * 1024,
    storeTotalChars: 64 * 1024,
    vibrateMs: 400,
  });
  const SOUNDS = ['tap', 'soft', 'good', 'bad', 'win', 'lose'];
  const ID = /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/;
  const KEY = /^[A-Za-z0-9_.:-]+$/;
  const VERSION = /^\d{1,4}\.\d{1,4}\.\d{1,4}(?:-[0-9A-Za-z.-]{1,20})?$/;
  const LICENSE = /^[A-Za-z0-9.+\-() ]{2,60}$/;
  const FIELDS = ['id', 'name', 'desc', 'cat', 'version', 'author', 'license', 'homepage', 'icon'];

  // a plain object (also one made in another realm, such as structured-cloned message data or tools/pack.mjs's vm)
  const isPlain = (o) => {
    if (!o || typeof o !== 'object' || Array.isArray(o)) return false;
    const p = Object.getPrototypeOf(o);
    return p === null || Object.getPrototypeOf(p) === null;
  };
  // control characters and bidi overrides could make a name look like something else on the consent screen
  const hidden = (c) => c < 32 || c === 127 || c === 0x200e || c === 0x200f || (c >= 0x202a && c <= 0x202e) || (c >= 0x2066 && c <= 0x2069);
  const clean = (s) => Array.from(String(s)).filter((ch) => !hidden(ch.charCodeAt(0))).join('').replace(/\s+/g, ' ').trim();

  /** A text in English, or { en, nl }: both cleaned and limited. */
  function text(v, max, field, errors) {
    const one = (s, at) => {
      if (typeof s !== 'string' || !clean(s)) { errors.push(`"${at}" must be a non-empty text`); return ''; }
      const c = clean(s);
      if (c.length > max) errors.push(`"${at}" is longer than ${max} characters`);
      return c.slice(0, max);
    };
    if (isPlain(v)) {
      for (const k of Object.keys(v)) if (k !== 'en' && k !== 'nl') errors.push(`"${field}" has an unknown language "${k}" (use en and nl)`);
      const out = { en: one(v.en, field + '.en') };
      if (v.nl != null) out.nl = one(v.nl, field + '.nl');
      return out;
    }
    return { en: one(v, field) };
  }

  /** A web address a pack may point to or be installed from: https, or http on this computer (development). */
  function checkUrl(s) {
    if (typeof s !== 'string' || s.length > 500) return null;
    let u;
    try { u = new URL(s.trim()); } catch { return null; }
    const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname);
    if (!(u.protocol === 'https:' || (u.protocol === 'http:' && local))) return null;
    if (u.username || u.password) return null;
    u.hash = '';
    return u.href;
  }

  function checkManifest(m, opts) {
    opts = opts || {};
    const errors = [];
    if (!isPlain(m)) return { errors: ['the manifest must be an object'], manifest: null };
    for (const k of Object.keys(m)) if (!FIELDS.includes(k)) errors.push(`unknown manifest field "${k}"`);
    const out = {};
    if (typeof m.id !== 'string' || !ID.test(m.id)) errors.push('"id" must be 1 to 40 lowercase letters, digits or - (not at the start or end)');
    else if ((opts.coreIds || []).includes(m.id)) errors.push(`"id" "${m.id}" is already a Playdeck game: pick another id`);
    out.id = typeof m.id === 'string' ? m.id : '';
    out.name = text(m.name, 40, 'name', errors);
    out.desc = text(m.desc, 160, 'desc', errors);
    const cats = opts.cats || [];
    if (typeof m.cat !== 'string' || (cats.length && !cats.includes(m.cat))) errors.push(`"cat" must be one of ${cats.join(', ') || 'the categories'}`);
    out.cat = typeof m.cat === 'string' ? m.cat : '';
    if (typeof m.version !== 'string' || !VERSION.test(m.version)) errors.push('"version" must look like 1.0.0');
    out.version = typeof m.version === 'string' ? m.version.slice(0, 32) : '';
    if (typeof m.author !== 'string' || !clean(m.author) || clean(m.author).length > 60) errors.push('"author" must be a name of at most 60 characters');
    out.author = typeof m.author === 'string' ? clean(m.author).slice(0, 60) : '';
    if (typeof m.license !== 'string' || !LICENSE.test(m.license)) errors.push('"license" must be an SPDX id such as MIT or CC0-1.0');
    out.license = typeof m.license === 'string' ? m.license.slice(0, 60) : '';
    if (m.homepage != null) {
      const u = checkUrl(m.homepage);
      if (!u || !u.startsWith('https:')) errors.push('"homepage" must be an https address');
      else out.homepage = u;
    }
    // an icon is text (one or two emoji or letters) or the name of a Playdeck icon; never markup
    if (m.icon != null) {
      if (typeof m.icon !== 'string' || !clean(m.icon) || clean(m.icon).length > 12 || /[<>&"'`]/.test(m.icon)) errors.push('"icon" must be one or two emoji, a letter or a Playdeck icon name');
      else out.icon = clean(m.icon);
    }
    return { errors, manifest: errors.length ? null : out };
  }

  function checkPack(obj, opts) {
    if (!isPlain(obj) || obj.playdeck !== 'pack') return { errors: ['this is not a Playdeck game pack ("playdeck": "pack" is missing)'], pack: null };
    const errors = [];
    if (obj.v !== 1) errors.push('unsupported pack format version (expected "v": 1)');
    for (const k of Object.keys(obj)) if (!['playdeck', 'v', 'manifest', 'code'].includes(k)) errors.push(`unknown pack field "${k}"`);
    const m = checkManifest(obj.manifest, opts);
    errors.push(...m.errors);
    if (typeof obj.code !== 'string' || !obj.code.trim()) errors.push('"code" must hold the game\'s JavaScript');
    else if (obj.code.length > LIMITS.packBytes) errors.push(`the code is larger than ${LIMITS.packBytes / 1024} kB`);
    else if (!/Playdeck\.(?:register|game|wrapHtml)\s*\(/.test(obj.code)) errors.push('the code never calls Playdeck.register(), Playdeck.game() or Playdeck.wrapHtml()');
    return { errors, pack: errors.length ? null : { manifest: m.manifest, code: obj.code } };
  }

  function parsePack(textIn, opts) {
    if (typeof textIn !== 'string') return { errors: ['empty file'], pack: null };
    if (textIn.length > LIMITS.packBytes) return { errors: [`the pack is larger than ${LIMITS.packBytes / 1024} kB`], pack: null };
    let obj;
    try { obj = JSON.parse(textIn); } catch { return { errors: ['the file is not valid JSON'], pack: null }; }
    return checkPack(obj, opts);
  }

  /* ---------- messages from a pack frame ----------
     Every message is { pdp: 1, t: <type>, …fields }. Unknown types, unknown or extra fields, wrong types and
     oversized messages are dropped. The app adds rate limits and its own rules on top (js/shell/packs.js). */
  const num = (v) => typeof v === 'number' && Number.isFinite(v);
  const MESSAGES = {
    boot: {},
    ready: {},
    finish: { win: (v) => v === undefined || typeof v === 'boolean', score: (v) => v === undefined || (num(v) && Math.abs(v) <= 1e9) },
    sound: { name: (v) => SOUNDS.includes(v) },
    vibrate: { ms: (v) => (num(v) && v >= 0 && v <= LIMITS.vibrateMs) || (Array.isArray(v) && v.length >= 1 && v.length <= 8 && v.every((x) => num(x) && x >= 0 && x <= LIMITS.vibrateMs)) },
    toast: { text: (v) => typeof v === 'string' && clean(v).length > 0 && v.length <= LIMITS.textChars },
    store: { key: (v) => typeof v === 'string' && v.length <= LIMITS.storeKeyChars && KEY.test(v), value: (v) => v === null || (typeof v === 'string' && v.length <= LIMITS.storeValueChars) },
    error: { msg: (v) => typeof v === 'string' && v.length <= 300 },
  };
  function checkMessage(d) {
    if (!isPlain(d) || d.pdp !== 1 || typeof d.t !== 'string' || !Object.hasOwn(MESSAGES, d.t)) return null;
    let size;
    try { size = JSON.stringify(d).length; } catch { return null; }
    if (size > LIMITS.messageBytes) return null;
    const spec = MESSAGES[d.t];
    for (const k of Object.keys(d)) if (k !== 'pdp' && k !== 't' && !Object.hasOwn(spec, k)) return null;
    const out = { t: d.t };
    for (const k of Object.keys(spec)) {
      if (!spec[k](d[k])) return null;
      if (d[k] !== undefined) out[k] = Array.isArray(d[k]) ? d[k].slice() : d[k];
    }
    if (out.t === 'toast') out.text = clean(out.text);
    if (out.t === 'error') out.msg = clean(out.msg);
    return out;
  }

  G.PlaydeckPacks = Object.freeze({ LIMITS, SOUNDS, checkManifest, checkPack, parsePack, checkMessage, checkUrl });
})(typeof self !== 'undefined' ? self : globalThis);
