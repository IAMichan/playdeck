#!/usr/bin/env node
/* Cache version of the service worker:  node tools/version.mjs
   The version is a hash of all site files and is deliberately not in the repository: a committed
   hash in sw.js changed with every pull request and kept causing merge conflicts.
   tools/build.mjs writes it into dist/sw.js and tools/serve.mjs on every request, so installations
   pick up an update as soon as anything changes. */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const VERSION_LINE = /const VERSION = '[^']*';/;
export const HASHES_LINE = /const HASHES = \{[^\n]*\};/;

const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });

/** All files that make up the site (and therefore belong in the hash). */
export function siteFiles() {
  return ['js', 'css', 'fonts', 'icons', 'locales'].filter((d) => existsSync(join(root, d))).flatMap((d) => walk(join(root, d)))
    .concat(['index.html', 'sandbox.html', 'pack.html', 'pack-fetch.html', 'clip-view.html', 'manifest.webmanifest', 'sw.js'].map((f) => join(root, f)));
}

export function siteVersion() {
  const hash = createHash('sha256');
  siteFiles().sort().forEach((f) => hash.update(relative(root, f)).update(readFileSync(f)));
  return 'pd-' + hash.digest('hex').slice(0, 10);
}

/** sw.js as it is published: with the computed version and, if given, the hash per cached file (tools/hashes.mjs). */
export function swSource(hashes) {
  return readFileSync(join(root, 'sw.js'), 'utf8').replace(VERSION_LINE, `const VERSION = '${siteVersion()}';`)
    .replace(HASHES_LINE, `const HASHES = ${JSON.stringify(hashes || {})};`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) console.log(siteVersion());
