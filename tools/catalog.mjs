#!/usr/bin/env node
/* The games as the app registers them, for everything that is generated for search engines:
   the welcome page, the static game pages, sitemap.xml and llms.txt (tools/seo.mjs, tools/pages.mjs).
   Like tools/meta.mjs it runs the real core (js/core/*.js) in a sandbox, once per language, so names, descriptions,
   help, achievements and the category labels (App.CATS) are exactly what the app shows. Unlike meta.mjs it keeps help
   and adds the tile art of js/shell/gameart.js. The result is cached until one of the files it reads changes, so
   tools/serve.mjs stays fast and still shows every edit. Run on its own: node tools/catalog.mjs */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { root } from './version.mjs';

export const LANGS = ['en', 'nl'];
/** Core files a game may use while it registers (the same order as index.html), plus the tile art. */
const CORE = ['js/config.js', 'js/core/legacy.js', 'js/core/i18n.js', 'js/core/registry.js', 'js/core/store.js', 'js/core/utils.js', 'js/core/dom.js',
  'js/core/rng.js', 'js/core/feedback.js', 'js/core/modal.js', 'js/core/profile.js', 'js/core/progress.js', 'js/core/levels.js', 'js/core/duel.js',
  'js/core/sharecard.js', 'js/core/context.js', 'js/core/harness.js', 'js/core/tutorial.js', 'js/core/turnbased.js', 'js/shell/gameart.js', 'js/games/registry.js'];

const read = (f) => readFileSync(join(root, f), 'utf8');

function sandbox(lang) {
  const ls = new Map([['playdeck:lang', JSON.stringify(lang)], ['playdeck:migrated', '1']]);
  const storage = { getItem: (k) => (ls.has(k) ? ls.get(k) : null), setItem: (k, v) => ls.set(k, String(v)), removeItem: (k) => ls.delete(k), key: (i) => [...ls.keys()][i] ?? null, get length() { return ls.size; } };
  const el = () => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, appendChild() {}, append() {}, setAttribute() {}, addEventListener() {} });
  const document = { documentElement: el(), head: el(), body: el(), createElement: el, createElementNS: el, createTextNode: el, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null };
  const ctx = {
    console: { log() {}, info() {}, warn() {}, error: console.error }, crypto: globalThis.crypto, localStorage: storage, sessionStorage: storage, document, performance,
    navigator: { onLine: false }, location: { hash: '', href: 'http://localhost/', origin: 'http://localhost', pathname: '/', search: '', protocol: 'http:' },
    history: { state: null, replaceState() {} },
    matchMedia: () => ({ matches: false, addEventListener() {} }), addEventListener() {}, removeEventListener() {},
    setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, requestAnimationFrame: () => 0,
  };
  ctx.window = ctx; ctx.self = ctx;
  return vm.createContext(ctx);
}

const list = (v) => (v == null ? [] : [].concat(v));
const plain = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));

/** A registered game as plain data. `by`, `added`, `changes` and `tune` stay as the game wrote them (tools/check.mjs checks them). */
function toData(App, g, cats) {
  const cat = cats[g.cat];
  return {
    id: g.id, name: g.name, desc: g.desc, cat: g.cat, catLabel: cat ? cat.label : g.cat, catColor: cat ? cat.color : null,
    art: g.art || null, icon: g.icon || '', help: typeof g.help === 'string' ? g.help : '',
    players: plain(g.players) || null, multiplayer: plain(g.multiplayer) || null, async: g.async === true,
    net: plain(App.netRange(g)), // Nearby/Online exactly as the lobby offers it: { min, max, kind } devices, or null
    board: g.board === true, make: !!g.create, // a turn-based board game (App.registerBoardGame); has a Make editor
    computer: g.board === true || g.computer === true, // every board game (App.registerBoardGame) has a computer opponent
    daily: g.daily === true, duel: !!g.score && g.duel !== false, score: plain(g.score) || null, setup: g.setup === true,
    levels: g.levels && g.levels.count > 0 ? g.levels.count : 0,
    endless: !!(g.levels && g.levels.count > 0 && g.levels.endless), // endless levels after the fixed ones
    achievements: Array.isArray(g.achievements) ? g.achievements.map((a) => ({ name: a.name, desc: a.desc })) : [],
    by: plain(g.by), added: g.added, changes: plain(g.changes), credits: typeof g.credits === 'string' ? g.credits : '',
    tune: Array.isArray(g.tune) ? g.tune.map((t) => ({ key: t.key, feel: t.feel === true })) : null, // which values (tools/check.mjs)
  };
}

function load(lang) {
  const ctx = sandbox(lang);
  for (const f of CORE) vm.runInContext(read(f), ctx, { filename: f });
  const ids = [...(ctx.PLAYDECK_GAMES || [])];
  for (const name of ctx.PLAYDECK_DATA || []) vm.runInContext(read(`js/data/${name}.js`), ctx, { filename: `js/data/${name}.js` });
  for (const id of ids) {
    try { vm.runInContext(read(`js/games/${id}.js`), ctx, { filename: `js/games/${id}.js` }); }
    catch (e) { throw new Error(`js/games/${id}.js could not be read for the static pages: ${e.message}`); }
  }
  const App = ctx.App;
  const missing = ids.filter((id) => !App.byId[id]);
  if (missing.length) throw new Error(`not registered: ${missing.join(', ')}` + (App.registerErrors ? ' ' + JSON.stringify(App.registerErrors) : ''));
  const cats = Object.fromEntries(Object.entries(App.CATS).map(([k, c]) => [k, { label: c.label, color: c.color }]));
  const art = App.GAME_ART || {};
  const games = ids.map((id) => { const g = App.byId[id]; return toData(App, Object.assign({}, g, { art: g.art || art[id] }), cats); });
  return { lang, ids, cats, games };
}

/** Everything the sandbox reads: when one of these changes, the cache is stale. */
function fingerprint() {
  const files = CORE.map((f) => join(root, f));
  for (const d of ['js/games', 'js/data']) for (const f of readdirSync(join(root, d))) files.push(join(root, d, f));
  return files.map((f) => { try { const s = statSync(f); return `${f}:${s.mtimeMs}:${s.size}`; } catch { return f; } }).join('|');
}

let cache = null;
/** { en: { lang, ids, cats, games }, nl: {...} }: every game of js/games/registry.js in registry order, per language. */
export function catalog() {
  const fp = fingerprint();
  if (!cache || cache.fp !== fp) cache = { fp, data: Object.fromEntries(LANGS.map((l) => [l, load(l)])) };
  return cache.data;
}

/** The makers of a game (GitHub usernames). */
export const authors = (g) => list(g.by).filter((n) => typeof n === 'string');
/** Changes after the game was added, newest first. */
export const changes = (g) => (Array.isArray(g.changes) ? g.changes : []).filter((c) => c && typeof c.date === 'string')
  .map((c, i) => ({ by: list(c.by), date: c.date, what: c.what, i })).sort((a, b) => b.date.localeCompare(a.date) || b.i - a.i);
/** Everyone who changed the game but did not make it. */
export const contributors = (g) => [...new Set(changes(g).flatMap((c) => c.by))].filter((n) => !authors(g).includes(n));
/** The last day the game changed: the newest of added and every change (YYYY-MM-DD). */
export const lastChange = (g) => [g.added, ...changes(g).map((c) => c.date)].filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '')).sort().pop() || null;

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const t = Date.now(), c = catalog();
  console.log(`${c.en.games.length} games in ${LANGS.join(', ')} (${Date.now() - t} ms)`);
}
