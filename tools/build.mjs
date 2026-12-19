#!/usr/bin/env node
/* Copies only the site files into dist/:  node tools/build.mjs
   Infaris Hosting publishes dist/, so tests, dev tools and node_modules don't go online.
   Nothing is bundled or transformed: the site runs exactly like the files in the repository,
   except that sw.js gets its cache version (tools/version.mjs) and index.html gets the games as plain HTML
   for search engines (tools/seo.mjs). Generated next to them (none of it is in the repository):
   - a static page per game in English and Dutch, the two game hubs, 404.html, sitemap.xml and llms.txt (tools/pages.mjs)
   - robots.txt (tools/seo.mjs), _headers and .well-known/security.txt (tools/headers.mjs)
   - locales/index.js and a locales/<lang>.js per translated language (tools/i18n.mjs)
   - packs/index.json and packs/<id>.pack.json, the starter collection of community games (tools/pack.mjs) */
import { cpSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { root, siteVersion, swSource } from './version.mjs';
import { renderIndex, robotsTxt, staticFiles } from './seo.mjs';
import { headersFile, securityTxt } from './headers.mjs';
import { META_FILE, metaFiles, metaSource } from './meta.mjs';
import { fileHashes } from './hashes.mjs';
import { localeFiles } from './i18n.mjs';
import { starterFiles } from './pack.mjs';

const dist = join(root, 'dist');
export const SITE = ['index.html', 'sandbox.html', 'pack.html', 'pack-fetch.html', 'clip-view.html', 'over', 'sw.js', 'manifest.webmanifest', 'css', 'fonts', 'js', 'icons', 'og', 'LICENSE', 'THIRD_PARTY_NOTICES.md'];

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist);
for (const f of SITE) cpSync(join(root, f), join(dist, f), { recursive: true });
writeFileSync(join(dist, META_FILE), metaSource());
for (const [f, body] of Object.entries(metaFiles())) writeFileSync(join(dist, f), body);
mkdirSync(join(dist, 'locales')); // only what the app loads; the .json sources stay in the repository
for (const [f, body] of Object.entries(localeFiles())) writeFileSync(join(dist, f), body);
writeFileSync(join(dist, 'sw.js'), swSource(fileHashes()));
writeFileSync(join(dist, 'index.html'), renderIndex());
writeFileSync(join(dist, 'robots.txt'), robotsTxt());
const pages = staticFiles();
for (const [f, body] of Object.entries(pages)) {
  mkdirSync(dirname(join(dist, f)), { recursive: true });
  writeFileSync(join(dist, f), body);
}
// the starter collection of community games: packs/index.json and packs/<id>.pack.json (tools/pack.mjs)
mkdirSync(join(dist, 'packs'));
for (const [f, body] of Object.entries(starterFiles())) writeFileSync(join(dist, f), body);
writeFileSync(join(dist, '_headers'), headersFile());
mkdirSync(join(dist, '.well-known'));
writeFileSync(join(dist, '.well-known', 'security.txt'), securityTxt());
console.log(`dist/ ready (cache ${siteVersion()}): ` + SITE.join(', ') + ` + ${Object.keys(pages).length} generated pages and files`);
