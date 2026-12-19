#!/usr/bin/env node
/* Small static server without dependencies:  node tools/serve.mjs [port]
   Behaves like the production host (Cloudflare-style static assets with a top-level 404.html): /index.html redirects
   to /, /sandbox.html to /sandbox (which serves sandbox.html), a folder without / gets one, and an unknown path gets the 404 page with status 404 (no SPA fallback: every app
   route is a hash route on /). Just like in the build, sw.js gets its cache version, index.html gets the games as HTML,
   and the generated files are served on the fly: the static game pages (/games/<id>/, /nl/spellen/<id>/), 404.html,
   sitemap.xml, llms.txt, robots.txt, security.txt, the language files (locales/*.js) and the security headers. Also serves
   packs/ (community games in development, with CORS) and the starter collection built from it (packs/index.json,
   packs/<id>.pack.json, as in the build). Used by the tests in CI. */
import { createServer } from 'node:http';
import { readdirSync, watch } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import { root, swSource } from './version.mjs';
import { renderIndex as renderIndexNow, robotsTxt, staticFiles as staticFilesNow } from './seo.mjs';
import { securityHeaders, securityTxt } from './headers.mjs';
import { metaFiles as metaFilesNow, metaSource as metaSourceNow } from './meta.mjs';
import { fileHashes } from './hashes.mjs';
import { localeFiles as localeFilesNow } from './i18n.mjs';
import { starterFiles } from './pack.mjs';

/* The generated files take a moment to make (js/games/meta.js about 0.25 s, sw.js with its hashes about 0.5 s) and
   the server does that work in between requests. A browser that downloads the whole app for offline play asks for
   hundreds of files at once: made fresh every time, the server stood still for many seconds and a test in parallel
   timed out. They are now made once and kept until a file in the repository changes, so every edit still shows.
   Only the repository's own files are watched: the root itself without its subfolders, and each folder in it except
   .git, node_modules and the test output. A recursive watch on the whole root also followed the folders Playwright
   makes and removes during a run (test-results/.playwright-artifacts-*), and one that was gone before it was read
   stopped the server with ENOENT. If watching fails at any point, everything is made fresh again, as before. */
let generation = 0;
const unwatched = /^(?:\.git|node_modules|test-results|playwright-report|dist)$/;
const fresh = () => { generation = NaN; };
try {
  const bump = () => { generation++; };
  watch(root, bump).on('error', fresh);
  for (const d of readdirSync(root, { withFileTypes: true })) {
    if (d.isDirectory() && !unwatched.test(d.name)) watch(join(root, d.name), { recursive: true }, bump).on('error', fresh);
  }
} catch {
  fresh(); // no file watching here: make everything fresh, as before
}
const memo = (fn) => {
  let at = null, value;
  return () => {
    if (at !== generation || Number.isNaN(generation)) { value = fn(); at = generation; }
    return value;
  };
};
const metaSource = memo(metaSourceNow), metaFiles = memo(metaFilesNow), staticFiles = memo(staticFilesNow), renderIndex = memo(renderIndexNow), localeFiles = memo(localeFilesNow);
const sw = memo(() => swSource(fileHashes()));

const port = Number(process.argv[2] || process.env.PORT || 3000);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml; charset=utf-8', '.woff2': 'font/woff2' };
const GENERATED = {
  '/robots.txt': robotsTxt,
  '/.well-known/security.txt': securityTxt,
  '/js/games/meta.js': metaSource,
  '/js/games/meta-en.js': () => metaFiles()['js/games/meta-en.js'],
  '/js/games/meta-nl.js': () => metaFiles()['js/games/meta-nl.js'],
  '/js/games/meta-extra.js': () => metaFiles()['js/games/meta-extra.js'],
};

createServer(async (req, res) => {
  // the same security headers as dist/_headers, so a CSP violation also shows up in the tests
  for (const [k, v] of Object.entries(securityHeaders(new URL(req.url, 'http://x').pathname))) res.setHeader(k, v);
  // community games in development (packs/<id>/, docs/game-packs.md): ?pack=http://localhost:3000/packs/<id>/ downloads
  // them through pack-fetch.html, a sandboxed frame with an opaque origin, so they need CORS. Only served locally.
  if (req.url.startsWith('/packs/')) { res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin'); }
  const send = (status, type, body) => { res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-cache' }); res.end(body); };
  const notFound = () => send(404, types['.html'], staticFiles()['404.html']);
  let path;
  try { path = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { return notFound(); }
  if (GENERATED[path]) return send(200, types[extname(path)], GENERATED[path]());
  // the languages (locales/index.js) and their catalogs (locales/<lang>.js), from locales/*.json (tools/i18n.mjs)
  // the starter collection of community games, built from packs/<id>/ as tools/build.mjs does
  if (/^\/packs\/[a-z0-9-]+\.(pack\.)?json$/.test(path)) { const f = starterFiles()[path.slice(1)]; return f == null ? notFound() : send(200, types['.json'], f); }
  if (/^\/locales\/[^/]+\.js$/.test(path)) { const f = localeFiles()[path.slice(1)]; return f == null ? notFound() : send(200, types['.js'], f); }
  if (path.endsWith('/index.html')) { res.writeHead(308, { Location: path.slice(0, -10) || '/' }); return res.end(); }
  // generated pages and files, as dist/ has them (games/sudoku/index.html, sitemap.xml, ...)
  const pages = path === '/' ? {} : staticFiles();
  const key = path.slice(1) + (path.endsWith('/') ? 'index.html' : '');
  if (pages[key] != null) return send(200, types[extname(key)] || 'application/octet-stream', pages[key]);
  if (pages[path.slice(1) + '/index.html'] != null) { res.writeHead(308, { Location: path + '/' }); return res.end(); }
  let file = normalize(join(root, path));
  if (!file.startsWith(root) || /[\\/]\.|node_modules/.test(file.slice(root.length))) return notFound();
  // like the production host: /sandbox.html redirects to /sandbox, and /sandbox serves sandbox.html
  const isFile = (f) => stat(f).then((s) => s.isFile(), () => false);
  if (path.endsWith('.html') && await isFile(file)) { res.writeHead(308, { Location: path.slice(0, -5) }); return res.end(); }
  if (!extname(path) && !path.endsWith('/') && await isFile(file + '.html')) file += '.html';
  try {
    if ((await stat(file)).isDirectory()) {
      // like the production host: /over → /over/, so relative paths in that page work
      if (!path.endsWith('/')) { res.writeHead(308, { Location: path + '/' }); return res.end(); }
      file = join(file, 'index.html');
    }
  } catch { return notFound(); }
  try {
    // sw.js with a fresh cache version, just like in dist/: so the browser picks up every change
    const body = file === join(root, 'sw.js') ? sw() : file === join(root, 'index.html') ? renderIndex() : await readFile(file);
    send(200, types[extname(file)] || 'application/octet-stream', body);
  } catch { notFound(); }
}).listen(port, () => console.log(`Playdeck at http://localhost:${port}`));
