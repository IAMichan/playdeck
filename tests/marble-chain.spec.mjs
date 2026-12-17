import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros, loadGames } from './helpers.mjs';

/* Marble Chain: the chain rolls into the hole when nobody shoots (a lost level), and shooting into a short chain of two
   colours pops groups until the wave is cleared. The page clock is faked, so minutes of play take a moment.
   The clock is paused: only page.clock.runFor moves the game, so a busy machine plays the same frames as an idle one
   (an installed clock that is not paused follows the real one between steps). Every timer the fake clock fires costs
   WebKit a real task (some 30 ms on Windows), so a frame of its own for each 1/60 s made a minute of play take two:
   here one timer runs a batch of frames, each with its own time, FRAME ms apart. FRAME is 50 ms, the largest step
   ctx.loop takes (it caps dt at 0.05 s): the game as on a slow phone, and three times fewer frames to draw. The replay
   recorder (js/core/clip.js) is off: it is not what is tested here, and its snapshots are timers too. */

async function mount(page, session, tune = {}) {
  await page.clock.install();
  await skipIntros(page);
  await page.goto('./#/');
  await expect(page.locator('#app .topbar')).toBeVisible();
  await loadGames(page, ['marble-chain']);
  await page.evaluate(() => App.loadScript('js/core/clip.js'));
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);
  await page.evaluate(({ session, tune }) => {
    const FRAME = 50, BATCH = 10, nativeCancel = window.cancelAnimationFrame.bind(window);
    let queue = new Map(), next = 1e9, timer = 0;
    const flush = () => {
      timer = -1; // frames asked for during the batch run in it, not in a timer of their own
      const end = performance.now();
      for (let k = BATCH - 1; k >= 0 && queue.size; k--) {
        const run = queue;
        queue = new Map();
        for (const cb of run.values()) cb(end - k * FRAME);
      }
      timer = queue.size ? setTimeout(flush, FRAME * BATCH) : 0;
    };
    window.requestAnimationFrame = (cb) => { const id = next++; queue.set(id, cb); if (!timer) timer = setTimeout(flush, FRAME * BATCH); return id; };
    window.cancelAnimationFrame = (id) => { if (!queue.delete(id) && id < 1e9) nativeCancel(id); };
    App.clips.start = () => null;
    const g = App.byId['marble-chain'];
    for (const [k, v] of Object.entries(tune)) App.tune.set(g, App.tune.item(g, k), 'sandbox', v);
    window.__fin = null;
    App.shell.mount(App.byId['marble-chain'], document.getElementById('app'), Object.assign({}, session, { onFinish: (o) => { window.__fin = o; } }));
  }, { session, tune });
  await expect(page.locator('.mc-wrap canvas')).toBeVisible();
}

const left = async (page) => +((await page.locator('.mc-wrap canvas').getAttribute('aria-label')).match(/(\d+) marbles left/) || [])[1];

test('a level is lost when the chain reaches the hole', async ({ page }) => {
  const errors = watchErrors(page);
  await mount(page, { mode: 'level', level: 1, seed: 5, options: { stage: 1 } });
  expect(await left(page)).toBe(29);
  for (let i = 0; i < 40 && !(await page.evaluate(() => window.__fin)); i++) await page.clock.runFor(10000);
  const fin = await page.evaluate(() => window.__fin);
  expect(fin).toBeTruthy();
  expect(fin.win).toBe(false);
  expect(fin.data.closest).toBe(1);
  expect(fin.data.shots).toBe(0);
  expect(errors).toEqual([]);
});

/** In the page: where on screen a marble of the shooter's colour is, found by its colour in the canvas's pixels (at
    least a few of them together, so a spark or a score is not a marble), away from the shooter itself. */
function aimAt() {
  const NAMES = ['red heart', 'yellow star', 'green diamond', 'blue drop', 'purple triangle', 'orange square'];
  const RGB = [[224, 75, 67], [242, 198, 65], [79, 176, 99], [63, 134, 217], [142, 102, 214], [240, 138, 53]];
  const cv = document.querySelector('.mc-wrap canvas');
  const name = (cv.getAttribute('aria-label').match(/In the shooter: ([a-z ]+)\./) || [])[1];
  const rgb = RGB[NAMES.indexOf(name)];
  if (!rgb) return null;
  const W = 360, H = 560, SX = 180, SY = 300, k = cv.width / W;
  const px = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
  const hits = [];
  for (let y = 2; y < H; y += 3) {
    for (let x = 2; x < W; x += 3) {
      if ((x - SX) ** 2 + (y - SY) ** 2 < 50 * 50) continue;
      const o = (Math.round(y * k) * cv.width + Math.round(x * k)) * 4;
      if (Math.abs(px[o] - rgb[0]) + Math.abs(px[o + 1] - rgb[1]) + Math.abs(px[o + 2] - rgb[2]) < 45) hits.push([x, y]);
    }
  }
  const marbles = hits.filter(([x, y]) => hits.filter(([a, b]) => (a - x) ** 2 + (b - y) ** 2 < 100).length >= 4);
  if (!marbles.length) return null;
  const [x, y] = marbles.reduce((m, p) => ((p[0] - SX) ** 2 + (p[1] - SY) ** 2 < (m[0] - SX) ** 2 + (m[1] - SY) ** 2 ? p : m));
  const r = cv.getBoundingClientRect();
  return { x: r.left + (x / W) * r.width, y: r.top + (y / H) * r.height };
}

test('shooting pops groups of three and clears a wave', async ({ page, isMobile }) => {
  const errors = watchErrors(page);
  await mount(page, { mode: 'solo', sandbox: true, seed: 3 }, { colors: 2, count: 10, speed: 0.4 });
  await expect.poll(() => page.evaluate(() => App.shell.current().ctx.tune('colors'))).toBe(2);
  await page.clock.runFor(4000); // the chain rolls in
  const wave = page.locator('.g-bar .stat[data-key=w] b').getByText(/^2$/);
  let cleared = false;
  for (let i = 0; i < 60 && !cleared; i++) {
    // aim like a player: at a marble of the shooter's colour (the canvas label names it), the nearest one in view
    const at = await page.evaluate(aimAt);
    expect(at, 'a marble of the shooter\'s colour on the track').toBeTruthy();
    if (isMobile) await page.touchscreen.tap(at.x, at.y); // let go where you tap: it shoots there
    else await page.mouse.click(at.x, at.y);
    await page.clock.runFor(700);
    cleared = (await wave.count()) > 0;
  }
  expect(cleared).toBe(true);
  expect(+(await page.locator('.g-bar .stat[data-key=s] b').textContent()).replace(/[^\d]/g, '')).toBeGreaterThan(300);
  expect(await page.evaluate(() => window.__fin)).toBe(null);
  expect(errors).toEqual([]);
});
