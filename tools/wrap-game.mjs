#!/usr/bin/env node
/* Wrap any existing HTML5 or JavaScript game with the Playdeck Harness in one command!

   Usage:
     npm run wrap-game -- <input.html|input.js> <id> "<English name>" [cat] ["<Dutch name>"] [--core] [--by <user>]

   Default (Community Game Pack):
     - Wraps the game inside Playdeck.wrapHtml(...) or Playdeck.register(...) with the Playdeck Harness
     - Creates packs/<id>/manifest.json, packs/<id>/game.js, and packs/<id>/dist/<id>.pack.json
     - Validates everything against js/packs/rules.js so it installs and plays immediately in Playdeck!

   With --core:
     - Wraps a JS game into js/games/<id>.js using App.registerGame(...)
     - Adds it to js/games/registry.js and updates README.md + locales/ */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildPack } from './pack.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const USAGE = 'Usage: npm run wrap-game -- <input.html|input.js> <id> "<English name>" [category] ["<Dutch name>"] [--core] [--by <github-user>]';
const CATS = ['logic', 'puzzle', 'words', 'arcade', 'board', 'cards', 'trivia'];
const fail = (msg) => { console.error(msg); process.exit(1); };

const argv = process.argv.slice(2);
const takeFlag = (f) => { const i = argv.indexOf(f); if (i < 0) return false; argv.splice(i, 1); return true; };
if (takeFlag('--help') || takeFlag('-h')) { console.log(USAGE); process.exit(0); }
const coreMode = takeFlag('--core');
const byAt = argv.indexOf('--by');
const by = byAt >= 0 ? argv.splice(byAt, 2)[1] : 'Playdeck creator';

const [inputPath, id, name, cat = 'arcade', nlName = name] = argv;
if (!inputPath || !id || !/^[a-z][a-z0-9-]*$/.test(id) || !name) fail(USAGE);
if (!CATS.includes(cat)) fail('Category must be one of: ' + CATS.join(', '));
if (!existsSync(inputPath)) fail(`Input file not found: ${inputPath}`);

const raw = readFileSync(inputPath, 'utf8').trim();
const isHtml = /\.html?$/i.test(extname(inputPath)) || /<!doctype|<html|<body|<canvas|<div|<style|<script/i.test(raw);
const q = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");

if (coreMode) {
  const outFile = join(root, 'js/games', id + '.js');
  if (existsSync(outFile)) fail(`js/games/${id}.js already exists`);
  if (isHtml) fail('--core expects a JavaScript game file; for standalone HTML games, omit --core to wrap as a sandboxed Community Pack (.pack.json).');
  const today = new Date().toISOString().slice(0, 10);
  const code = `/* ${name} — wrapped automatically with the Playdeck Game Harness (App.registerGame). */
(function (App) {
  'use strict';
  const T = App.T;
  App.registerGame({
    id: '${id}',
    name: T('${q(name)}', '${q(nlName)}'),
    cat: '${cat}',
    by: '${q(by)}',
    added: '${today}',
    desc: T('${q(name)} wrapped with the Playdeck harness.', '${q(nlName)} verpakt met het Playdeck-harnas.'),
    help: T('<p>Play ${q(name)} inside Playdeck.</p>', '<p>Speel ${q(nlName)} in Playdeck.</p>'),
    dom: true,
    daily: true,
    init(g) {
      const root = g.root, ctx = g.ctx;
      const Playdeck = { register: (obj) => obj && obj.mount && obj.mount(root, ctx) };
      ${raw.split('\n').join('\n      ')}
    },
  });
})(window.App);
`;
  writeFileSync(outFile, code);
  const regFile = join(root, 'js/games/registry.js');
  writeFileSync(regFile, readFileSync(regFile, 'utf8').replace(/\n\];/, `\n  '${id}',\n];`));
  try { const { updateReadme } = await import('./readme.mjs'); updateReadme(); } catch { /* optional */ }
  try { const { writeTemplate } = await import('./i18n.mjs'); writeTemplate(); } catch { /* optional */ }
  console.log(`Wrapped into core game js/games/${id}.js with Playdeck Harness!\nRun: npm run check`);
  process.exit(0);
}

/* Default: Community Game Pack (.pack.json) wrapped with the Playdeck Harness */
const dir = join(root, 'packs', id);
mkdirSync(dir, { recursive: true });
const manifest = {
  id,
  name: { en: name, nl: nlName },
  desc: { en: `${name}, wrapped with the Playdeck harness.`, nl: `${nlName}, verpakt met het Playdeck-harnas.` },
  cat,
  version: '1.0.0',
  author: by,
  license: 'MIT',
  icon: cat === 'arcade' ? '🚀' : cat === 'puzzle' ? '🧩' : cat === 'trivia' ? '🧠' : '🎮',
};
let wrappedCode;
if (/Playdeck\.(?:register|game|wrapHtml)\s*\(/.test(raw)) {
  wrappedCode = raw + '\n';
} else if (isHtml) {
  wrappedCode = `/* ${name} — wrapped automatically with the Playdeck Harness (tools/wrap-game.mjs). */\nPlaydeck.wrapHtml(${JSON.stringify(raw)}, { hud: true });\n`;
} else {
  wrappedCode = `/* ${name} — wrapped automatically with the Playdeck Harness (tools/wrap-game.mjs). */\nPlaydeck.register({\n  mount(root, ctx) {\n    window.playdeck = Object.freeze({\n      version: 1,\n      score: (n) => ctx.storage.set('lastScore', Number(n) || 0),\n      gameOver: (r) => ctx.finish(r || { win: true }),\n      sound: ctx.sound,\n      vibrate: ctx.vibrate,\n      toast: ctx.toast,\n      storage: ctx.storage,\n    });\n    ${raw.split('\n').join('\n    ')}\n  },\n});\n`;
}
writeFileSync(join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
writeFileSync(join(dir, 'game.js'), wrappedCode);

const built = buildPack(id);
if (built.errors.length) fail(`Wrapped pack packs/${id}/ failed validation:\n` + built.errors.map((e) => '  - ' + e).join('\n'));
const distDir = join(dir, 'dist');
mkdirSync(distDir, { recursive: true });
writeFileSync(join(distDir, id + '.pack.json'), built.text + '\n');
console.log(`Wrapped & built packs/${id}/dist/${id}.pack.json (${Math.max(1, Math.round(built.text.length / 1024))} kB)!\n`
  + `  Test locally: npm start → http://localhost:3000/?pack=http://localhost:3000/packs/${id}/\n`
  + `  Share with others: send packs/${id}/dist/${id}.pack.json (drop into Playdeck → Community games)`);
