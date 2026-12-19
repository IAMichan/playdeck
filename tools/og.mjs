#!/usr/bin/env node
/* Share images for links and search results (Open Graph, 1200×630):  node tools/og.mjs  (needs npm ci for Playwright)
   - icons/og.png: logo, heading and a grid of real game tiles in the app's style, for the start page and the hubs.
     Run again when the logo or the games change a lot; the number of games is deliberately left out.
   - og/<id>.jpg: one per game, its own illustration large in the middle (so a square crop, as search results and
     chat apps make, still shows it), on a card in its category colour. Without text, so the English and the Dutch
     page share it. tools/pages.mjs uses it for og:image, the JSON-LD and the image sitemap, else falls back to og.png.
   node tools/og.mjs sudoku chess   only these games;   node tools/og.mjs --missing   only games without an image yet */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { root } from './version.mjs';
import { games } from './seo.mjs';
import { tile, mark } from './logo.mjs';

const pick = ['murderdoku', 'sudoku', 'word-hunt', 'snake', 'four-in-a-row', 'solitaire', 'quiz', 'memory', 'sea-battle', 'crazy-eights', 'nonogram', 'reversi'];
const list = games();
const tiles = pick.map((id) => list.find((g) => g.id === id)).filter((g) => g && g.art).slice(0, 12);

const page = `<!DOCTYPE html><html><head><style>
  * { margin: 0; box-sizing: border-box; }
  body { width: 1200px; height: 630px; overflow: hidden; font-family: ui-rounded, "SF Pro Rounded", Nunito, system-ui, sans-serif; color: #231F2A;
    background: #F4ECDD radial-gradient(rgba(35,31,42,.08) 1.6px, transparent 1.8px); background-size: 22px 22px; }
  .l { position: absolute; left: 72px; top: 64px; width: 600px; }
  .brand { display: flex; align-items: center; gap: 16px; font-size: 40px; font-weight: 800; }
  .brand svg { width: 72px; height: 72px; filter: drop-shadow(0 4px 0 #231F2A); }
  h1 { font-size: 64px; line-height: 1.04; letter-spacing: -.03em; font-weight: 850; margin: 36px 0 28px; }
  h1 span { color: #7B5CC8; }
  .tags { display: flex; flex-wrap: wrap; gap: 12px; }
  .tags b { font-size: 22px; font-weight: 750; padding: 8px 18px; border: 3px solid #231F2A; border-radius: 99px; background: #FFFCF5; box-shadow: 0 4px 0 #231F2A; }
  .tags b.y { background: #F2C641; }
  .r { position: absolute; right: -10px; top: 40px; width: 560px; height: 560px; }
  .r::before { content: ""; position: absolute; inset: 20px; border-radius: 44px; background: #F2C641; border: 3px solid #231F2A; box-shadow: 0 8px 0 #231F2A; transform: rotate(-4deg); }
  .g { position: absolute; inset: 50px; display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; transform: rotate(3deg); }
  .g svg { width: 100%; height: auto; filter: drop-shadow(0 6px 0 rgba(35,31,42,.35)); }
  .g svg:nth-child(odd) { translate: 0 12px; }
</style></head><body>
  <div class="l">
    <div class="brand"><svg viewBox="0 0 48 48">${tile()}${mark()}</svg>Playdeck</div>
    <h1>Free games.<br>One app.<br><span>Even without internet.</span></h1>
    <div class="tags"><b class="y">Open source</b><b>No account needed</b><b>No ads</b></div>
  </div>
  <div class="r"><div class="g">${tiles.map((g) => `<svg viewBox="0 0 48 48">${g.art}</svg>`).join('')}</div></div>
</body></html>`;

/** The category colours of css/app.css (light theme), for the card behind the illustration. */
const CAT = { logic: '#6E56CF', puzzle: '#2B59FF', words: '#0E9F6E', arcade: '#E0383E', board: '#D97706', cards: '#0891B2', trivia: '#DB2777' };
const gamePage = (g) => `<!DOCTYPE html><html><head><style>
  * { margin: 0; box-sizing: border-box; }
  body { width: 1200px; height: 630px; overflow: hidden; font-family: ui-rounded, "SF Pro Rounded", Nunito, system-ui, sans-serif; color: #231F2A;
    background: #F4ECDD; }
  .card { position: absolute; left: 390px; top: 95px; width: 420px; height: 420px; border-radius: 64px; background: #F2C641;
    border: 4px solid #231F2A; box-shadow: 0 10px 0 #231F2A; transform: rotate(-6deg); }
  .art { position: absolute; left: 400px; top: 95px; width: 400px; height: 400px; transform: rotate(3deg); filter: drop-shadow(0 10px 0 rgba(35,31,42,.35)); }
  .brand { position: absolute; left: 48px; bottom: 40px; display: flex; align-items: center; gap: 14px; font-size: 36px; font-weight: 800; }
  .brand svg { width: 60px; height: 60px; filter: drop-shadow(0 3px 0 #231F2A); }
  .dot { position: absolute; width: 34px; height: 34px; border-radius: 50%; border: 3px solid #231F2A; box-shadow: 0 4px 0 #231F2A; }
</style></head><body>
  <div class="card"></div>
  <svg class="art" viewBox="0 0 48 48">${g.art}</svg>
  <span class="dot" style="left:250px;top:150px;background:#F2C641"></span>
  <span class="dot" style="left:930px;top:120px;background:#FFFCF5;width:26px;height:26px"></span>
  <span class="dot" style="left:960px;top:440px;background:${CAT[g.cat] || '#7B5CC8'}"></span>
  <div class="brand"><svg viewBox="0 0 48 48">${tile()}${mark()}</svg>Playdeck</div>
</body></html>`;

const args = process.argv.slice(2), missing = args.includes('--missing'), only = args.filter((a) => !a.startsWith('--'));
const unknown = only.filter((id) => !list.some((g) => g.id === id));
if (unknown.length) throw new Error('unknown game: ' + unknown.join(', '));
const todo = list.filter((g) => g.art && (only.length ? only.includes(g.id) : !missing || !existsSync(join(root, 'og', g.id + '.jpg'))));

const { chromium } = await import('@playwright/test');
const browser = await chromium.launch();
const p = await browser.newPage({ viewport: { width: 1200, height: 630 } });
if (!only.length && !missing) {
  await p.setContent(page);
  writeFileSync(join(root, 'icons/og.png'), await p.screenshot({ type: 'png' }));
  console.log('  icons/og.png');
}
mkdirSync(join(root, 'og'), { recursive: true });
for (const g of todo) {
  await p.setContent(gamePage(g));
  writeFileSync(join(root, 'og', g.id + '.jpg'), await p.screenshot({ type: 'jpeg', quality: 74 }));
}
await browser.close();
console.log(`  og/<id>.jpg for ${todo.length} game${todo.length === 1 ? '' : 's'}`);
