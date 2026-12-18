/* Language: English is the default, Dutch can be chosen in Settings.
   Use App.T('English', 'Nederlands') everywhere, so each text sits next to its translation.
   The language is picked at startup; switching reloads the app (App.setLang).

   Other languages come from a catalog (locales/<lang>.json, keyed by the exact English text; docs/translating.md).
   tools/i18n.mjs turns it into locales/<lang>.js, which js/boot.js loads before this file when that language is active
   (self.PLAYDECK_LOCALE); locales/index.js lists the languages there are (self.PLAYDECK_LOCALES). T() then looks the
   English text up in the catalog and falls back to English. A text built from an expression (T(`${n} solved`, …)) is
   found through its key with placeholders ("{n} solved"). */
(function () {
  'use strict';
  const App = (window.App = window.App || {});
  const KEY = App.legacy.PREFIX + 'lang'; // same prefix as App.store
  /** Written inline in the code: always there. */
  const BUILTIN = { en: 'English', nl: 'Nederlands' };
  /** A catalog language is in the picker from this coverage (percent) on, unless the developer flag is set. */
  const THRESHOLD = 60;
  const own = (o, k) => o != null && typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
  const LOCALES = (self.PLAYDECK_LOCALES && typeof self.PLAYDECK_LOCALES === 'object') ? self.PLAYDECK_LOCALES : {};
  const known = (l) => own(BUILTIN, l) || own(LOCALES, l);
  let lang = 'en';
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    if (known(v)) lang = v;
  } catch (e) {}
  // ?lang=nl, ?lang=en or ?lang=de in a link (the static game pages, tools/pages.mjs): use that language from now on, and
  // drop the parameter from the address (keeping the rest and the hash), so a reload or the language button doesn't
  // flip it back. Only a known language is used; any other value is just removed.
  try {
    const url = new URL(location.href);
    if (url.searchParams.has('lang')) {
      const q = url.searchParams.get('lang');
      if (known(q)) { // a known language, never 'toString' and the like
        lang = q;
        try { localStorage.setItem(KEY, JSON.stringify(q)); } catch (_err) { /* private mode: only for this visit */ }
      }
      url.searchParams.delete('lang');
      history.replaceState(history.state, '', url.pathname + url.search + url.hash);
    }
  } catch (_err) { /* no URL or history: keep the stored language */ }

  // The catalog of a language that isn't built in. Missing (offline before it was cached, a plain static server
  // without the generated files): English for this visit, the choice stays saved.
  const loaded = self.PLAYDECK_LOCALE;
  const strings = !own(BUILTIN, lang) && loaded && loaded.lang === lang && loaded.strings && typeof loaded.strings === 'object' ? loaded.strings : null;
  if (!own(BUILTIN, lang) && !strings) lang = 'en';

  // Keys with placeholders ("{n} solved"), as patterns that match the finished English text ("3 solved"), in buckets
  // by their first and last two characters so a lookup only tries a few.
  const head = {}, tail = {};
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (strings) {
    for (const k of Object.keys(strings)) {
      if (!/\{[^{}]+\}/.test(k)) continue;
      const names = [];
      const parts = k.split(/\{([^{}]+)\}/);
      const lits = parts.filter((_p, i) => i % 2 === 0);
      if (lits[0].length < 2 && lits[lits.length - 1].length < 2) continue; // nothing to anchor on
      const re = new RegExp('^' + parts.map((p, i) => (i % 2 ? (names.push(p), '([\\s\\S]+?)') : esc(p))).join('') + '$');
      const p = { re, names, to: strings[k] };
      if (lits[0].length >= 2) (head[lits[0].slice(0, 2)] = head[lits[0].slice(0, 2)] || []).push(p);
      else { const t = lits[lits.length - 1].slice(-2); (tail[t] = tail[t] || []).push(p); }
    }
  }
  const seen = new Map();
  /** The translation of an English text, or null. */
  function lookup(en) {
    if (!strings || typeof en !== 'string') return null;
    if (own(strings, en)) return strings[en];
    if (seen.has(en)) return seen.get(en);
    let out = null;
    for (const p of (head[en.slice(0, 2)] || []).concat(tail[en.slice(-2)] || [])) {
      const m = p.re.exec(en);
      if (!m) continue;
      const val = {};
      p.names.forEach((n, i) => { if (!own(val, n)) val[n] = m[i + 1]; });
      out = p.to.replace(/\{([^{}]+)\}/g, (all, n) => (own(val, n) ? val[n] : all));
      break;
    }
    if (out == null && App.i18n && App.i18n.dev) App.i18n.missing.add(en);
    if (seen.size < 5000) seen.set(en, out);
    return out;
  }
  const tr = (en) => { const v = lookup(en); return v == null ? en : v; };

  // css/welcome.css keeps the English welcome page hidden until js/shell/welcome.js has made it Dutch (js/boot.js sets this
  // before the first paint, from storage or a ?lang= link)
  if (lang === 'nl') document.documentElement.dataset.lang = 'nl';
  else delete document.documentElement.dataset.lang;

  let dev = false;
  try { dev = localStorage.getItem('playdeck.devLangs') === 'true'; } catch (_err) { /* no storage */ }
  /** Every language there is: [{ code, name, coverage, builtin }], built-in first. */
  const all = Object.keys(BUILTIN).map((code) => ({ code, name: BUILTIN[code], coverage: 100, builtin: true }))
    .concat(Object.keys(LOCALES).filter((c) => !own(BUILTIN, c)).sort().map((code) => ({ code, name: String(LOCALES[code].name || code), coverage: Number(LOCALES[code].coverage) || 0, builtin: false })));
  /** The languages for the picker: the built-in ones, and the others from THRESHOLD % on (all of them with the
      developer flag, localStorage 'playdeck.devLangs' = 'true'). The active language is always listed. */
  const shown = all.filter((l) => l.builtin || l.coverage >= THRESHOLD || dev || l.code === lang);

  /** Shown languages as { code: name } (as before; Settings and older code read this). */
  App.LANGS = Object.fromEntries(shown.map((l) => [l.code, l.name]));
  App.lang = lang;
  /** The built-in language a catalog language falls back to ('en' or 'nl'): for the server, word lists and content. */
  App.baseLang = lang === 'nl' ? 'nl' : 'en';
  /** Locale for numbers and dates. */
  App.locale = lang === 'nl' ? 'nl-NL' : lang === 'en' ? 'en-GB' : lang;
  /** Pick the text for the active language. Falls back to English if the Dutch text or the translation is missing.
      A list of texts (T(['One', 'Two'], ['Een', 'Twee'])) is translated item by item. */
  App.T = (en, nl) => {
    if (lang === 'nl') return nl != null ? nl : en;
    if (!strings) return en;
    return Array.isArray(en) ? en.map((x) => (typeof x === 'string' ? tr(x) : x)) : tr(en);
  };
  App.i18n = {
    /** Every language, with its coverage, and the ones the picker shows. */
    all, shown, threshold: THRESHOLD, dev,
    /** The translation of a finished English text (e.g. from js/games/meta.js), or the text itself. */
    tr,
    /** With the developer flag: the English texts this visit asked for that the catalog doesn't have. */
    missing: new Set(),
  };
  /** Switch language: save and reload, so all texts (including those of games) are rebuilt. */
  App.setLang = (l) => {
    if (!known(l) || l === lang) return;
    try { localStorage.setItem(KEY, JSON.stringify(l)); } catch (e) {}
    if (App.store && App.store.onChange) try { App.store.onChange('lang'); } catch (e) {} // to your other devices (js/core/cloud.js)
    location.reload();
  };
  /** Game options without the content language ('lang'): it only decides which words/questions a duel uses,
      and does not belong in record keys or labels. */
  App.withoutLang = (o) => { const r = Object.assign({}, o); delete r.lang; return r; };
  document.documentElement.lang = lang;
})();
