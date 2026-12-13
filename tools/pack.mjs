#!/usr/bin/env node
/* Builds or checks a community game (game pack, docs/game-packs.md):
     npm run pack <id>            packs/<id>/manifest.json + packs/<id>/game.js → packs/<id>/dist/<id>.pack.json
     npm run pack <id> -- --check only checks, writes nothing
     npm run pack -- --file <path> checks an existing pack file
   Uses the same rules as the app (js/packs/rules.js), so a pack that passes here installs in Playdeck.
   During development you don't need to build at all: with `npm start` running, open
   http://localhost:3000/?pack=http://localhost:3000/packs/<id>/ and the app downloads the folder directly. */
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { root } from './version.mjs';

/** The checks of js/packs/rules.js, run in a sandbox exactly as the app runs them. */
export function packRules() {
  const ctx = vm.createContext({ URL });
  ctx.self = ctx;
  vm.runInContext(readFileSync(join(root, 'js/packs/rules.js'), 'utf8'), ctx, { filename: 'js/packs/rules.js' });
  return ctx.PlaydeckPacks;
}

/** What the app checks a pack against: the categories (App.CATS) and the ids of the core games. */
export function packOptions() {
  const reg = readFileSync(join(root, 'js/core/registry.js'), 'utf8');
  const cats = [...(/App\.CATS = \{([\s\S]*?)\n {2}\};/.exec(reg) || [])[1].matchAll(/^\s{4}([a-z]+): \{/gm)].map((m) => m[1]);
  const games = readFileSync(join(root, 'js/games/registry.js'), 'utf8');
  const coreIds = [...games.matchAll(/^\s*'([a-z0-9-]+)',/gm)].map((m) => m[1]);
  return { cats, coreIds };
}

/** The pack of packs/<id>/ as an object, with the errors that keep it from installing. */
export function buildPack(id) {
  const dir = join(root, 'packs', id);
  const errors = [];
  let manifest = null, code = '';
  try { manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')); } catch (e) { errors.push(`packs/${id}/manifest.json: ${e.code === 'ENOENT' ? 'missing' : 'not valid JSON (' + e.message + ')'}`); }
  try { code = readFileSync(join(dir, 'game.js'), 'utf8'); } catch { errors.push(`packs/${id}/game.js: missing`); }
  if (errors.length) return { errors, pack: null };
  const P = packRules();
  const obj = { playdeck: 'pack', v: 1, manifest, code };
  const r = P.checkPack(obj, packOptions());
  if (manifest && manifest.id !== id) r.errors.push(`the manifest id "${manifest.id}" must match the folder name "${id}"`);
  const text = JSON.stringify(obj);
  if (text.length > P.LIMITS.packBytes) r.errors.push(`the pack is ${Math.round(text.length / 1024)} kB (limit ${P.LIMITS.packBytes / 1024} kB)`);
  return { errors: [...new Set(r.errors)], pack: r.errors.length ? null : obj, text };
}

/** The starter collection: every pack in packs/, built, as the site serves it (tools/build.mjs writes these files into
    dist/, tools/serve.mjs serves them on the fly). The app lists packs/index.json in the Community games section, so
    players find games there from the start; installing one still goes through the usual consent (docs/game-packs.md).
    A pack that doesn't build stops the build: a broken game never reaches the list. */
export function starterFiles() {
  const ids = readdirSync(join(root, 'packs'), { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(root, 'packs', d.name, 'manifest.json'))).map((d) => d.name).sort();
  const files = {}, list = [];
  for (const id of ids) {
    const r = buildPack(id);
    if (r.errors.length) throw new Error(`packs/${id} can't be installed: ` + r.errors.join('; '));
    files[`packs/${id}.pack.json`] = r.text;
    list.push({ file: id + '.pack.json', bytes: r.text.length, manifest: r.pack.manifest });
  }
  files['packs/index.json'] = JSON.stringify({ playdeck: 'starters', v: 1, packs: list });
  return files;
}

function main(args) {
  const check = args.includes('--check');
  const fileAt = args.indexOf('--file');
  if (fileAt >= 0) {
    const path = args[fileAt + 1];
    if (!path) { console.error('usage: npm run pack -- --file <path>'); return 1; }
    const r = packRules().parsePack(readFileSync(path, 'utf8'), packOptions());
    if (r.errors.length) { console.error(r.errors.map((e) => '  - ' + e).join('\n')); return 1; }
    console.log(`ok · ${r.pack.manifest.id} ${r.pack.manifest.version}`);
    return 0;
  }
  const id = args.find((a) => !a.startsWith('--'));
  if (!id) { console.error('usage: npm run pack <id> [-- --check]   (the game lives in packs/<id>/manifest.json and packs/<id>/game.js)'); return 1; }
  if (!existsSync(join(root, 'packs', id))) { console.error(`packs/${id}/ does not exist`); return 1; }
  const r = buildPack(id);
  if (r.errors.length) { console.error(`packs/${id} can't be installed:\n` + r.errors.map((e) => '  - ' + e).join('\n')); return 1; }
  if (check) { console.log(`ok · ${id} ${r.pack.manifest.version} · ${Math.round(r.text.length / 1024)} kB`); return 0; }
  const out = join(root, 'packs', id, 'dist');
  mkdirSync(out, { recursive: true });
  const file = join(out, id + '.pack.json');
  writeFileSync(file, r.text + '\n');
  console.log(`packs/${id}/dist/${id}.pack.json · ${Math.round(r.text.length / 1024)} kB\n` +
    `Install it in Playdeck: Community games → Add a game → choose this file, or host it and share\n` +
    `  https://playdeck.infaris.app/?pack=<https address of the file>`);
  return 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) process.exit(main(process.argv.slice(2)));
