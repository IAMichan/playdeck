#!/usr/bin/env node
/* Game metadata for lazy loading:  node tools/meta.mjs
   Runs every game once in a sandbox with the real core (js/core/*.js) and keeps only what the home screen and the
   other screens need without starting a game: name, category, description, art, score, levels (count and worlds),
   achievements (without their test), makers, and so on. Functions (mount, bestLabel, preview, levels.get, tests)
   and the large fields (css, help) stay in the game file, which js/core/loader.js only loads when the game opens.

   The result is js/games/meta.js (self.PLAYDECK_META). Like the cache version, it is not in the repository:
   tools/build.mjs writes it into dist/ and tools/serve.mjs serves it. Without it (for example `npx serve .`)
   the loader simply loads every game at startup, as before. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { root } from './version.mjs';

export const META_FILE = 'js/games/meta.js';
export const META_FILES = ['js/games/meta-en.js', 'js/games/meta-nl.js', 'js/games/meta-extra.js'];
export const LANGS = ['en', 'nl'];
/** Core files a game may use while it registers (the same order as index.html). */
const CORE = ['js/config.js', 'js/core/legacy.js', 'js/core/i18n.js', 'js/core/registry.js', 'js/core/store.js', 'js/core/utils.js', 'js/core/dom.js',
  'js/core/rng.js', 'js/core/feedback.js', 'js/core/modal.js', 'js/core/profile.js', 'js/core/progress.js', 'js/core/levels.js', 'js/core/duel.js',
  'js/core/sharecard.js', 'js/core/context.js', 'js/core/harness.js', 'js/core/tutorial.js', 'js/core/turnbased.js', 'js/games/registry.js'];
/** Kept: the fields of the game contract (js/core/registry.js) that are data. Left out: functions (mount, bestLabel,
    preview), large fields only a running game needs (css, help) and a game's own private fields. */
const KEEP = new Set(['id', 'name', 'cat', 'desc', 'icon', 'tags', 'badge', 'order', 'score', 'daily', 'duel', 'players', 'setup',
  'online', 'multiplayer', 'computer', 'board', 'async', 'surprise', 'art', 'levels', 'achievements', 'by', 'added', 'credits', 'changes', 'needs', 'data', 'create', 'zen', 'undo', 'hints', 'tv', 'tune']);

const TILE_PREFIX_RE = /^<rect x="1" y="1" width="46" height="46" rx="11" fill="(#[0-9A-Fa-f]{3,8})" stroke="#231F2A" stroke-width="2"\/><path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba\(255,255,255,\.12\)"\/><ellipse cx="24" cy="41" rx="14" ry="2\.6" fill="rgba\(35,31,42,\.24\)"\/>/;
const ART_TOKENS = [
  ['stroke="#231F2A" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"', '@O'],
  ['stroke="#231F2A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"', '@O'],
  ['stroke="#231F2A" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"', '@T'],
  ['stroke="#231F2A" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"', '@T'],
  ['stroke="#231F2A" stroke-width="2"', '@2'],
  ['stroke="#231F2A" stroke-width="1.5"', '@1'],
  ['stroke-linecap="round" stroke-linejoin="round"', '@R'],
  ['stroke-linejoin="round" stroke-linecap="round"', '@R'],
  ['fill="none"', '@N'],
  ['stroke="none"', '@S'],
  ['stroke="#231F2A"', '@K'],
  ['stroke-linecap="round"', '@C'],
  ['stroke-linejoin="round"', '@J'],
];

function compactArt(svg) {
  if (typeof svg !== 'string') return svg;
  let s = svg.replace(/>\s+</g, '><').trim().replace(TILE_PREFIX_RE, '@t:$1;');
  for (const [full, tok] of ART_TOKENS) s = s.replaceAll(full, tok);
  return s;
}

const read = (f) => readFileSync(join(root, f), 'utf8');

function sandbox(lang) {
  const ls = new Map([['playdeck:lang', JSON.stringify(lang)], ['playdeck:migrated', '1']]);
  const storage = { getItem: (k) => (ls.has(k) ? ls.get(k) : null), setItem: (k, v) => ls.set(k, String(v)), removeItem: (k) => ls.delete(k), key: (i) => [...ls.keys()][i] ?? null, get length() { return ls.size; } };
  const el = () => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, appendChild() {}, append() {}, setAttribute() {}, addEventListener() {} });
  const document = { documentElement: el(), head: el(), body: el(), createElement: el, createElementNS: el, createTextNode: el, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null };
  const ctx = {
    console: { log() {}, info() {}, warn() {}, error: console.error }, crypto: globalThis.crypto, localStorage: storage, sessionStorage: storage, document, performance,
    navigator: { onLine: false }, location: { hash: '', href: 'http://localhost/', origin: 'http://localhost', pathname: '/', search: '', protocol: 'http:' },
    matchMedia: () => ({ matches: false, addEventListener() {} }), addEventListener() {}, removeEventListener() {},
    setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, requestAnimationFrame: () => 0,
  };
  ctx.window = ctx; ctx.self = ctx;
  return vm.createContext(ctx);
}

/** The serializable part of a registered game. */
function strip(g) {
  const out = {};
  for (const [k, v] of Object.entries(g)) {
    if (!KEEP.has(k) || v === undefined || typeof v === 'function') continue;
    if (k === 'levels') { if (v && v.count > 0) out.levels = { count: v.count, worlds: v.worlds || undefined, endless: v.endless ? true : undefined }; continue; }
    if (k === 'create') { if (v && v.check) out.create = { check: v.check }; continue; } // Make: only which check; the editor stays in the game file
    if (k === 'tune') { out.tune = (v || []).map((t) => (t.feel ? { key: t.key, feel: true } : { key: t.key })); continue; } // which values; ranges stay in the game file
    if (k === 'achievements') { out.achievements = (v || []).map(({ test, ...a }) => a); continue; }
    out[k] = v;
  }
  return JSON.parse(JSON.stringify(out));
}

/** Every game of js/games/registry.js in one language, in registry order. */
export function gamesIn(lang) {
  const ctx = sandbox(lang);
  for (const f of CORE) vm.runInContext(read(f), ctx, { filename: f });
  const ids = ctx.PLAYDECK_GAMES || [];
  for (const name of ctx.PLAYDECK_DATA || []) vm.runInContext(read(`js/data/${name}.js`), ctx, { filename: `js/data/${name}.js` });
  for (const id of ids) {
    try { vm.runInContext(read(`js/games/${id}.js`), ctx, { filename: `js/games/${id}.js` }); }
    catch (e) { throw new Error(`js/games/${id}.js could not be read for ${META_FILE}: ${e.message}`); }
  }
  const missing = ids.filter((id) => !ctx.App.byId[id]);
  if (missing.length) throw new Error(`${META_FILE}: not registered: ${missing.join(', ')}` + (ctx.App.registerErrors ? ' ' + JSON.stringify(ctx.App.registerErrors) : ''));
  return { ids: [...ids], games: ids.map((id) => strip(ctx.App.byId[id])) };
}

/** { ids, en: [game...], nl: { id: { field: value } } }: English in full, other languages only what differs. */
export function gamesMeta() {
  const base = gamesIn('en');
  const out = { ids: base.ids, en: base.games };
  for (const lang of LANGS.filter((l) => l !== 'en')) {
    const diff = {};
    gamesIn(lang).games.forEach((g, i) => {
      const en = base.games[i], d = {};
      for (const [k, v] of Object.entries(g)) if (JSON.stringify(v) !== JSON.stringify(en[k])) d[k] = v;
      if (Object.keys(d).length) diff[g.id] = d;
    });
    out[lang] = diff;
  }
  return out;
}

/** Game ids that already have an illustrated tile in js/shell/gameart.js (so slim meta can omit their fallback line icon). */
function gameArtIds() {
  const ctx = vm.createContext({ window: { App: {} } });
  vm.runInContext(read('js/shell/gameart.js'), ctx, { filename: 'js/shell/gameart.js' });
  return new Set(Object.keys(ctx.window.App.GAME_ART || {}));
}

/** Slim copy of a stripped game for the active language's startup meta: omits changes (loaded with credits.js) and
    redundant line icon when an illustrated tile exists, and compacts art SVGs. */
function slim(g, artIds) {
  const out = Object.assign({}, g);
  delete out.changes;
  if (out.art) {
    out.art = compactArt(out.art);
    delete out.icon;
  } else if (artIds && artIds.has(out.id)) {
    delete out.icon;
  }
  return out;
}

/** Per-language startup metadata + lazy extra metadata (changes for changelog/credits).
    Each client only downloads its own language (meta-en.js or meta-nl.js), saving ~250 kB at startup. */
export function metaFiles() {
  const en = gamesIn('en');
  const nl = gamesIn('nl');
  const artIds = gameArtIds();
  const extra = { en: {}, nl: {} };
  for (const g of en.games) if (Array.isArray(g.changes) && g.changes.length) extra.en[g.id] = g.changes;
  for (const g of nl.games) if (Array.isArray(g.changes) && g.changes.length) extra.nl[g.id] = g.changes;
  // the name in the other language, for search (js/shell/home.js): a Dutch player with the app in English still finds
  // "Galgje", and the other way round
  const aka = (g, other) => { const o = other.games.find((x) => x.id === g.id); return o && o.name !== g.name ? Object.assign({}, g, { aka: o.name }) : g; };
  const wrap = (name, obj) => '/* Generated by tools/meta.mjs; not in the repository. See js/core/loader.js. */\nself.' + name + ' = ' + JSON.stringify(obj).replace(/</g, '\\u003c') + ';\n';
  return {
    'js/games/meta-en.js': wrap('PLAYDECK_META', { ids: en.ids, lang: 'en', games: en.games.map((g) => slim(aka(g, nl), artIds)) }),
    'js/games/meta-nl.js': wrap('PLAYDECK_META', { ids: nl.ids, lang: 'nl', games: nl.games.map((g) => slim(aka(g, en), artIds)) }),
    'js/games/meta-extra.js': wrap('PLAYDECK_META_EXTRA', extra),
  };
}

/** js/games/meta.js as it is published (kept for backwards compatibility). */
export function metaSource() {
  return '/* Generated by tools/meta.mjs; not in the repository. See js/core/loader.js. */\nself.PLAYDECK_META = ' + JSON.stringify(gamesMeta()).replace(/</g, '\\u003c') + ';\n';
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const files = metaFiles();
  for (const [f, src] of Object.entries(files)) console.log(`${f}: ${(src.length / 1024).toFixed(1)} KB`);
}
