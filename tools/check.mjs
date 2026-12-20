#!/usr/bin/env node
/* Check before you publish:  node tools/check.mjs
   - syntax of all JavaScript
   - every game in js/games/registry.js has a file, and every game file is in the list
   - every game has a tune list with at least one value for the Sandbox (App.tune, docs/game-contract.md); a game only
     played with other devices has feel settings only
   - every game names its maker (by) and the day it was added (added), for the changelog and credits,
     and every later change to a game (changes) names who made it, when and what changed
   - every script from index.html is also in the precache of sw.js (otherwise it won't work offline)
   - sandbox.html carries the sandbox policy of tools/headers.mjs in a meta tag
   - every game registers in the sandbox of tools/meta.mjs (lazy loading), and its needs and data exist
   - the pages for search engines (tools/pages.mjs): one in English and one in Dutch per game, each with its own title;
     every category has a label and a colour (App.CATS); help only uses the HTML the static pages allow
   - README.md is up to date: the games badge, the counts and the Games table (tools/readme.mjs)
   - locales/en.json (the translation template) and locales/nl.json are up to date with the T() calls (tools/i18n.mjs)
   - the performance budget: startup size, size per game file and per game in js/games/meta.js
   - VERSION in sw.js stays 'dev'; the real cache version is only added in the build (tools/version.mjs).
     That way sw.js doesn't change with every pull request and pull requests no longer conflict on it.
   Changes no files; --ci is still accepted but does the same. */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, relative } from 'node:path';
import { root, siteFiles, siteVersion } from './version.mjs';
import { games, renderIndex } from './seo.mjs';
import { ROUTES, cleanHelp, staticFiles } from './pages.mjs';
import { catalog } from './catalog.mjs';
import { META_FILE, META_FILES, gamesMeta } from './meta.mjs';
import { readmeIsCurrent } from './readme.mjs';
import { clipViewMetaCsp, sandboxMetaCsp } from './headers.mjs';
import { catalogs, templateIsCurrent } from './i18n.mjs';

const errors = [], warn = [];
const files = siteFiles();

for (const f of files.concat(readdirSync(join(root, 'tools')).filter((f) => f.endsWith('.mjs')).map((f) => join(root, 'tools', f))).filter((f) => /\.m?js$/.test(f))) {
  try { execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' }); }
  catch (e) { errors.push('syntax: ' + relative(root, f) + '\n' + String(e.stderr).split('\n').slice(0, 4).join('\n')); }
}

const reg = readFileSync(join(root, 'js/games/registry.js'), 'utf8');
const ids = [...reg.matchAll(/^\s*'([a-z0-9-]+)',/gm)].map((m) => m[1]);
// shared data: every name in PLAYDECK_DATA has a file in js/data/, every file there is listed, and games only use listed data
const dataNames = [...(/self\.PLAYDECK_DATA = \[([^\]]*)\];/.exec(reg)?.[1] ?? '').matchAll(/'([a-z0-9-]+)'/g)].map((m) => m[1]);
const dataFiles = readdirSync(join(root, 'js/data')).filter((f) => f.endsWith('.js')).map((f) => f.slice(0, -3));
dataNames.filter((n) => !dataFiles.includes(n)).forEach((n) => errors.push(`registry: js/data/${n}.js is missing`));
dataFiles.filter((n) => !dataNames.includes(n)).forEach((n) => warn.push(`js/data/${n}.js is not in PLAYDECK_DATA (js/games/registry.js)`));
const gameFiles = readdirSync(join(root, 'js/games')).filter((f) => f.endsWith('.js') && f !== 'registry.js').map((f) => f.slice(0, -3));
ids.filter((id) => !gameFiles.includes(id)).forEach((id) => errors.push(`registry: js/games/${id}.js is missing`));
gameFiles.filter((id) => !ids.includes(id)).forEach((id) => warn.push(`js/games/${id}.js is not in registry.js`));
if (new Set(ids).size !== ids.length) errors.push('registry: duplicate id');
for (const id of ids.filter((id) => gameFiles.includes(id))) {
  const src = readFileSync(join(root, 'js/games', id + '.js'), 'utf8');
  if (!new RegExp(`id:\\s*'${id}'`).test(src)) errors.push(`${id}.js: does not register a game with id '${id}'`);
  // the help has a Touch tab per game: own controls say how they work on a touch screen (docs/game-contract.md)
  if (/\bcontrols: \[/.test(src) && !/\btouch: /.test(src)) errors.push(`${id}.js: "controls" has no row with "touch" (how it works on a touch screen)`);
}

const html = readFileSync(join(root, 'index.html'), 'utf8');
const sw = readFileSync(join(root, 'sw.js'), 'utf8');
// links to pages (games/, nl/spellen/) are not files of the app
const refs = [...html.matchAll(/(?:src|href)="([^"#:]+)"/g)].map((m) => m[1]).filter((r) => !r.endsWith('/'));
refs.filter((r) => !sw.includes(`'${r}'`)).forEach((r) => errors.push(`sw.js: '${r}' from index.html is not in SHELL`));
// the sandbox of Build with AI keeps its own policy in a meta tag too: it must be the one of tools/headers.mjs
const sandboxPage = readFileSync(join(root, 'sandbox.html'), 'utf8');
if (!sandboxPage.includes(`<meta http-equiv="Content-Security-Policy" content="${sandboxMetaCsp()}">`)) errors.push('sandbox.html: its Content-Security-Policy meta tag differs from sandboxMetaCsp() in tools/headers.mjs');
// the screen of a replay of a game in a frame (clip-view.html) too
if (!readFileSync(join(root, 'clip-view.html'), 'utf8').includes(`<meta http-equiv="Content-Security-Policy" content="${clipViewMetaCsp()}">`)) errors.push('clip-view.html: its Content-Security-Policy meta tag differs from clipViewMetaCsp() in tools/headers.mjs');
const generatedMeta = new Set([META_FILE, ...META_FILES]);
[...sw.matchAll(/'((?:js|css|icons)\/[^']+)'/g)].map((m) => m[1]).filter((r) => !generatedMeta.has(r)).forEach((r) => { try { statSync(join(root, r)); } catch { errors.push(`sw.js: ${r} does not exist`); } });

// welcome page: the markers must be there, empty in the repository (the build fills them), and every game must be readable
for (const m of ['games', 'tiles', 'jsonld']) {
  if (!new RegExp(`<!-- ${m}:start --><!-- ${m}:end -->`).test(html)) errors.push(`index.html: <!-- ${m}:start --><!-- ${m}:end --> is missing or not empty (the build fills it)`);
}
try {
  const list = games(), seen = list.map((g) => g.id);
  ids.filter((id) => !seen.includes(id)).forEach((id) => errors.push(`welcome page: ${id}.js could not be read (tools/seo.mjs)`));
  // credits: every game names its maker and the day it was added (changelog and credits in Settings)
  for (const g of list) {
    const by = [].concat(g.by || []);
    if (!by.length || by.some((n) => typeof n !== 'string' || !/^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/.test(n) || n === 'your-github-name')) errors.push(`${g.id}.js: set "by" to your GitHub username (or a list of them), for the credits`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(g.added || '')) errors.push(`${g.id}.js: set "added" to the date you added the game, as 'YYYY-MM-DD', for the changelog`);
    if (g.changes != null && !Array.isArray(g.changes)) errors.push(`${g.id}.js: "changes" must be a list of { by, date, what }`);
    // tune: every game lets players try other values in the Sandbox (the ranges themselves are checked by App.tuneErrors)
    // (a game you can only play with other devices has no Sandbox, which is a round of your own: feel settings only)
    const roomOnly = g.multiplayer && g.multiplayer.devicesOnly;
    if (!Array.isArray(g.tune) || !g.tune.length) errors.push(`${g.id}.js: add "tune" (see "Tune: feel settings and the Sandbox" in docs/game-contract.md)`);
    else if (!roomOnly && !g.tune.some((t) => !t.feel)) errors.push(`${g.id}.js: add at least one value for the Sandbox to "tune" (one without feel: true)`);
    else if (roomOnly && g.tune.some((t) => !t.feel)) errors.push(`${g.id}.js: a game only played with other devices has no Sandbox: every "tune" value must be feel: true`);
    [].concat(g.changes || []).forEach((c, i) => {
      const at = `${g.id}.js: changes[${i}]`, cb = [].concat((c && c.by) || []);
      if (!cb.length || cb.some((n) => typeof n !== 'string' || !/^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/.test(n) || n === 'your-github-name')) errors.push(`${at}: set "by" to your GitHub username (or a list of them)`);
      if (!c || !/^\d{4}-\d{2}-\d{2}$/.test(c.date || '')) errors.push(`${at}: set "date" to the day of the change, as 'YYYY-MM-DD'`);
      if (!c || typeof c.what !== 'string' || !c.what.trim()) errors.push(`${at}: say in "what" what you changed, in both languages with T()`);
      else if (g.added && c.date && c.date < g.added) errors.push(`${at}: "date" is before the game was added (${g.added})`);
    });
  }
  renderIndex(html);
} catch (e) { errors.push('welcome page: ' + e.message); }

// pages for search engines: a page per game and language, a label and colour per category, help within the allow-list
try {
  const C = catalog(), files = staticFiles(), titles = new Map();
  // every game has an illustrated tile (art, or js/shell/gameart.js), not just the line icon
  for (const g of C[Object.keys(ROUTES)[0]].games) {
    if (!g.art) errors.push(`${g.id}.js: add an illustrated tile in "art" (viewBox 0 0 48 48), in the style of the other games: see "Illustrated tile" in docs/game-contract.md`);
    else if (g.art.includes('data-placeholder')) warn.push(`${g.id}.js: "art" still has the placeholder object from the template: draw the game's own object (docs/game-contract.md, "Illustrated tile")`);
  }
  for (const lang of Object.keys(ROUTES)) {
    for (const g of C[lang].games) {
      if (!C[lang].cats[g.cat]) errors.push(`${g.id}.js: category '${g.cat}' is not in App.CATS (js/core/registry.js): use one of ${Object.keys(C[lang].cats).join(', ')}`);
      const issues = cleanHelp(g.help).issues;
      if (issues.length) errors.push(`${g.id}.js (${lang}): help uses HTML the game pages leave out: ${[...new Set(issues)].join('; ')}. Use p, h3, h4, ul, ol, li, b, strong, i, em, br, code, kbd.`);
      const f = ROUTES[lang].game(g.id).slice(1) + 'index.html', page = files[f];
      if (!page) { errors.push(`pages: ${f} was not generated (tools/pages.mjs)`); continue; }
      const title = (/<title>([^<]*)<\/title>/.exec(page) || [])[1];
      if (titles.has(title)) errors.push(`pages: ${f} has the same title as ${titles.get(title)}: "${title}"`);
      titles.set(title, f);
    }
    if (!files[ROUTES[lang].hub.slice(1) + 'index.html']) errors.push(`pages: the ${lang} hub ${ROUTES[lang].hub} was not generated`);
  }
} catch (e) { errors.push('pages (tools/pages.mjs): ' + e.message); }

// README.md: the games badge, the counts and the Games table are generated from the games (tools/readme.mjs)
try {
  if (!readmeIsCurrent()) errors.push('README.md: the games list or a count in it is out of date. Run: node tools/readme.mjs');
} catch (e) { errors.push('README.md (tools/readme.mjs): ' + e.message); }

// translations: the template (locales/en.json) and the Dutch context (locales/nl.json) match the T() calls in js/**,
// and every catalog (locales/<lang>.json) is valid JSON with text values (tools/i18n.mjs, docs/translating.md)
try {
  if (!templateIsCurrent()) errors.push('locales/en.json or locales/nl.json is out of date with the texts in the code. Run: npm run i18n');
  for (const [l, c] of Object.entries(catalogs())) if (c.obsolete.length) warn.push(`locales/${l}.json: ${c.obsolete.length} texts are no longer in the code (npm run i18n lists them)`);
} catch (e) { errors.push('locales (tools/i18n.mjs): ' + e.message); }

/* Performance budget: Playdeck stays fast however many games it gets.
   - startup: everything index.html loads before the first screen (scripts and CSS, without the game metadata)
   - per game: its file (loaded when the game opens) and its share of js/games/meta.js (loaded at every start)
   Too big? Move large data (word lists, puzzles) into js/data/ (see PLAYDECK_DATA), or keep the art simpler, and load
   screens that are not needed at start on demand (like js/shell/stats.js and js/shell/tournament.js).
   Startup went from 920 to about 1020 kB for accessibility and display settings before the first paint, the keyboard
   and controller layer, tutorials, backup, events, Zen, Undo and Hint. Reactions and spectators (js/core/social.js) and
   the QR library load later: see "Lazy loading" in docs/architecture.md. 1048 kB: AI games in the gallery (the filter,
   their cards and detail page) and the home section "My games", both in js/shell/make.js; playing, remixing, their
   test badges and the studio load with the builder. 1068 kB: explained hints (App.hintCoach in js/shell/assist.js)
   and the loader for game votes and gallery ratings. 1076 kB: the Sandbox panel beside the game and its phone dock
   (S.sandboxPanel in js/shell/view.js). 1080 kB: the Vandaag card's road, finished-day summary and week progress bar
   (css/toy.css, js/shell/home.js). 1084 kB: Settings as a page with titled groups (S.screens.settings in
   js/shell/settings.js, its styles in css/shell.css), together with the icons of AI games on the home screen and in
   the gallery (js/shell/make.js, css/shell.css); choosing or drawing one loads with the builder. The setup wizard
   for games (ctx.wizard and ctx.cards) took it to 1097 kB; it now loads after the start (js/core/wizard.js and
   css/wizard.css, App.loadWizard in js/core/context.js), which brings startup back to about 1086 kB. The budget stays
   at 1100 kB, so the next feature on the first screen has room. About 1090 kB: credits that stay readable with many
   contributors (js/shell/credits.js, css/shell.css). About 1101 kB after the robot's pause and the tile-matching
   fixes; 1104 kB leaves room for small fixes such as not replaying entry animations on a redraw (js/shell/main.js).
   The group card after playing together and the name asked before joining a group added about 3 kB
   (js/shell/results.js, js/shell/screens.js; the rest is in js/shell/grow.js, loaded while idle); js/shell/credits.js
   now loads while idle too, which brings startup back to about 1089 kB. About 1104 kB after new games (each adds its
   tile icon to js/shell/gameart.js, about 1 kB) and keeping the focus on a home redraw (js/shell/main.js); 1112 kB
   leaves room for the next few games. About 1112 kB after the full screen and phone-on-its-side settings
   (js/shell/display-settings.js, css/app.css; fitting the game itself is in js/shell/fit.js, loaded later); 1120 kB
   leaves room again. About 1122 kB after illustrated tiles for the last five games (js/shell/gameart.js, about 4 kB)
   and the iOS tab bar fix (js/shell/nav.js); 1128 kB leaves room for a few more tiles. About 1129 kB after the free
   play and level labels in the game bar (js/shell/chrome.js, css/shell.css); 1136 kB leaves room again. About 1143 kB
   after the new tab bar: the strip with the game played last and the search field in the bar (js/shell/nav.js,
   css/toy.css); 1150 kB leaves room again. About 1156 kB after the gliding tab pill, the search button in the top bar
   and the 'Surprise me' slot machine (js/shell/nav.js, js/shell/home.js, css/toy.css); 1164 kB leaves room again. About 1166 kB after replays for every
   game (js/shell/replay.js, js/shell/view.js) and the community starter collection (js/shell/packs.js, css/packs.css);
   1172 kB leaves room again. About 1171 kB after updates that load by themselves at a calm moment (js/shell/main.js,
   js/shell/settings.js); 1180 kB leaves room again. About 1184 kB after smoother replays with the camera and the
   microphone and looking back during a round (js/core/clip.js, js/shell/replay.js); 1192 kB leaves room again.
   About 1193 kB after the calmer game top bar with its More menu on phones (js/shell/chrome.js, css/play.css);
   1200 kB leaves room again.
   About 951 kB after the hooks of the anonymous usage counts for the admin page (a small queue in js/core/loader.js;
   js/core/usage.js loads while idle and js/shell/admin.js on demand); 954 kB leaves a little room.
   About 968 kB after rewards for every level (js/core/progress.js: avatars, frames, app colours, titles and streak
   shields, the first win of the day; the note under the XP bar in js/shell/results.js). The Levels tab of the
   profile and its styles (css/levels.css) load with the profile screens. 972 kB leaves a little room again. About 971 kB
   together with the loading screen for slow connections (index.html, css/app.css, js/boot.js, js/shell/lazy.js); 976 kB leaves room again.
   About 973 kB after endless levels for every game with levels (App.levels.fill in js/core/levels.js); 976 kB still
   leaves a little room. About 977 kB after the smarter search on Play (other names, typos, best match first; no
   flashing cards while typing: js/shell/home.js); 980 kB leaves a little room again.
   To win room back: load the level map (js/shell/levels.js) on demand. */
const BUDGET = { startup: 980 * 1024, gameFile: 300 * 1024, gameMeta: 8 * 1024 };
const kb = (n) => (n / 1024).toFixed(0) + ' kB';
const startup = refs.filter((r) => /\.(js|css)$/.test(r) && r !== META_FILE).reduce((n, r) => { try { return n + statSync(join(root, r)).size; } catch { return n; } }, 0);
if (startup > BUDGET.startup) errors.push(`budget: index.html loads ${kb(startup)} of scripts and CSS before the first screen (budget ${kb(BUDGET.startup)})`);
for (const id of ids.filter((id) => gameFiles.includes(id))) {
  const size = statSync(join(root, 'js/games', id + '.js')).size;
  if (size > BUDGET.gameFile) errors.push(`budget: js/games/${id}.js is ${kb(size)} (budget ${kb(BUDGET.gameFile)}); move large data into js/data/`);
}
// lazy loading: every game must register in the sandbox of tools/meta.mjs (js/games/meta.js is generated by the build)
let meta = null;
try { meta = gamesMeta(); } catch (e) { errors.push(e.message); }
for (const g of meta ? meta.en : []) {
  const size = JSON.stringify(g).length + JSON.stringify((meta.nl || {})[g.id] || {}).length;
  if (size > BUDGET.gameMeta) errors.push(`budget: ${g.id} adds ${kb(size)} to js/games/meta.js, loaded at every start (budget ${kb(BUDGET.gameMeta)}); keep name, description, art and achievements compact`);
  [].concat(g.data || []).filter((n) => !dataNames.includes(n)).forEach((n) => errors.push(`${g.id}.js: data '${n}' is not in PLAYDECK_DATA (js/games/registry.js)`));
  [].concat(g.needs || []).filter((n) => !ids.includes(n)).forEach((n) => errors.push(`${g.id}.js: needs '${n}', which is not a game in registry.js`));
}

// the share image per game (og/<id>.jpg) for search results and links; until it exists its pages use icons/og.png
const noImage = ids.filter((id) => gameFiles.includes(id) && !existsSync(join(root, 'og', id + '.jpg')));
if (noImage.length) warn.push(`no share image for ${noImage.join(', ')}: run node tools/og.mjs --missing (needs npm ci)`);

// a committed hash causes a conflict on every pull request again; the build fills it in
if (!sw.includes('const HASHES = {};')) errors.push('sw.js: set HASHES back to {}. The hashes are added automatically in the build (tools/hashes.mjs).');
if (!sw.includes("const VERSION = 'dev';")) errors.push("sw.js: set VERSION back to 'dev'. The cache version is added automatically in the build (tools/version.mjs).");
const version = siteVersion();

warn.forEach((w) => console.warn('warning: ' + w));
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log(`ok · ${ids.length} games · cache ${version}`);
