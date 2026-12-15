import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { buildPack } from '../tools/pack.mjs';
import { stubVotes, watchErrors } from './helpers.mjs';

/* Camera and microphone in replays of games that run in a sandboxed frame: a community game (js/packs/ui.js) and a
   game made with AI (js/builder/studio.js). js/core/clip.js can't look into the frame, so these clips have the camera
   and microphone and no screen. Chromium's fake camera and microphone stand in for real ones (@chromium-only). */

test.use({ serviceWorkers: 'block', launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] }, permissions: ['camera', 'microphone'] });

const built = buildPack('example-dice');
if (!built.pack) throw new Error('packs/example-dice does not build: ' + built.errors.join('; '));
const PACK = { name: 'example-dice.pack.json', mimeType: 'application/json', buffer: Buffer.from(built.text) };

/** Not skipIntros(): its init script would also run inside the sandboxed frame, where localStorage throws. A
    returning player with the camera and microphone on in Settings, and the Realtime stub. */
test.beforeEach(async ({ page }) => {
  await page.context().routeWebSocket(/\/realtime\/v1\/websocket/, () => {});
  await stubVotes(page);
  await page.addInitScript(() => {
    try {
      localStorage.setItem('playdeck:filter', '"all"');
      localStorage.setItem('playdeck:clip:cam', 'true');
      localStorage.setItem('playdeck:clip:mic', 'true');
    } catch { /* the sandboxed frame */ }
  });
});

test('a community game: the camera records its round, and the replay shows the camera without a screen @chromium-only', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'a fake camera is available in Chromium');
  const errors = watchErrors(page);
  await page.goto('/#/packs');
  await page.waitForFunction(() => App.store.get('clip:cam', false) === true);
  await page.locator('input.pack-file').setInputFiles(PACK);
  await page.locator('.pack-consent').getByRole('button', { name: 'Install' }).click();
  const frame = page.frameLocator('iframe.pack-frame');
  const roll = frame.getByRole('button', { name: 'Roll' }), hold = frame.getByRole('button', { name: 'Hold' });
  await expect(roll).toBeVisible();
  await expect(page.locator('.clip-rec')).toBeVisible();
  await expect(page.locator('.clip-rec video')).toHaveCount(1);
  await page.waitForTimeout(1200);
  const end = page.locator('.pack-end');
  for (let i = 0, rolls = 0; i < 120 && !(await end.isVisible()); i++) {
    if (await roll.isDisabled()) { await page.waitForTimeout(50); continue; }
    await roll.click();
    if (++rolls % 3 === 0 && !(await end.isVisible()) && (await hold.isEnabled())) await hold.click();
  }
  await expect(end).toBeVisible();
  await page.waitForFunction(() => App.clips.list().some((c) => c.size > 0), null, { timeout: 10000 });
  const meta = await page.evaluate(() => App.clips.list()[0]);
  expect(meta).toMatchObject({ g: 'pack:example-dice', x: 1, n: 'Pig Dice', go: '#/pack/example-dice', cam: true });
  const body = await page.evaluate((id) => App.clips.load(id).then((c) => ({ ns: c.body.ns, a: c.body.a, av: c.av ? c.av.size : 0 })), meta.id);
  expect(body.ns).toBe(1);
  expect(body.a).toMatchObject({ cam: true, mic: true });
  expect(body.av).toBeGreaterThan(1000);

  await end.getByRole('button', { name: 'Watch replay' }).click();
  await expect(page).toHaveURL(new RegExp('#/replay/clip/' + meta.id));
  await expect(page.locator('.rp-wrap')).toHaveAttribute('data-view', 'only');
  await expect(page.locator('.rp-wrap video.rp-cam')).toBeVisible();
  await expect(page.locator('.rp-view')).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => +document.querySelector('.rp-player').dataset.time || 0), { timeout: 8000 }).toBeGreaterThan(300);
  await expect(page.getByRole('button', { name: 'Play Pig Dice' })).toBeVisible();
  // in the list, with its own name
  await page.goto('/#/replay');
  await expect(page.locator('.rp-item')).toHaveCount(1);
  await expect(page.locator('.rp-item')).toContainText('Pig Dice');
  // leaving the game stopped the camera
  expect(await page.evaluate(() => document.querySelectorAll('.clip-rec').length)).toBe(0);
  expect(errors).toEqual([]);
});

const CONFIG = readFileSync(new URL('../js/config.js', import.meta.url), 'utf8') + "\nApp.config.builder = { url: '/__ai' };\n";
const GAME = `<!DOCTYPE html><html><head><title>Tapper</title></head><body><button id="tap">Tap</button><button id="end">End</button>
<script>let n = 0; tap.onclick = () => { n++; playdeck.score(n); }; end.onclick = () => playdeck.gameOver({ score: n, win: true });</script></body></html>`;

test('a game made with AI: each round to its end is recorded, with a toast to its replay @chromium-only', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'a fake camera is available in Chromium');
  const errors = watchErrors(page);
  await page.route('**/js/config.js', (route) => route.fulfill({ body: CONFIG, contentType: 'text/javascript' }));
  const reply = [{ t: 'quota', left: 7, limit: 8 }, { t: 'tool', name: 'write_game' }, { t: 'game', html: GAME, title: 'Tapper', kind: 'write', edits: 0 }, { t: 'text', d: 'Here it is.' }, { t: 'done', stop: 'end_turn' }];
  await page.route('**/__ai', (route) => {
    const body = route.request().postDataJSON();
    if (body.quota) return route.fulfill({ json: { left: 8, limit: 8, models: [{ id: 'gemini-flash', label: 'Gemini Flash', free: true }] } });
    if (body.icon || body.review) return route.fulfill({ json: { left: 7, limit: 8 } });
    return route.fulfill({ status: 200, contentType: 'text/event-stream', body: reply.map((e) => 'data: ' + JSON.stringify(e) + '\n\n').join('') });
  });
  await page.goto('/#/build');
  await page.waitForFunction(() => window.App && App.cloud);
  await page.evaluate(() => { App.cloud.onlineAuth = async () => ({ token: 'player-token', user: { id: 'u1' } }); });
  await page.getByRole('textbox', { name: /Describe your game|Beschrijf je spel/ }).fill('A tapping game');
  await page.getByRole('button', { name: /^(Build it|Bouw het)$/ }).click();
  await expect(page).toHaveURL(/#\/build\/[a-z0-9]+$/);
  await expect(page.frameLocator('.bd-frame').getByRole('button', { name: 'Tap' })).toBeVisible();
  // the studio is where the game is made: no recording there
  await expect(page.locator('.clip-rec')).toHaveCount(0);
  const id = await page.evaluate(() => location.hash.split('/')[2]);

  await page.goto('/#/build/' + id + '/play');
  const frame = page.frameLocator('.bd-frame');
  await expect(frame.getByRole('button', { name: 'Tap' })).toBeVisible();
  await expect(page.locator('.clip-rec')).toBeVisible();
  await frame.getByRole('button', { name: 'Tap' }).click();
  await page.waitForTimeout(1000);
  await frame.getByRole('button', { name: 'End' }).click();
  const toast = page.locator('.toast').filter({ has: page.getByRole('button', { name: 'Watch replay' }) });
  await expect(toast).toBeVisible();
  await page.waitForFunction(() => App.clips.list().some((c) => c.size > 0), null, { timeout: 10000 });
  const meta = await page.evaluate(() => App.clips.list()[0]);
  expect(meta).toMatchObject({ g: 'ai:' + id, x: 1, n: 'Tapper', go: '#/build/' + id + '/play', win: true, score: 1, cam: true });
  // the game's own next round is recorded too, a moment later
  await expect(page.locator('.clip-rec')).toBeVisible();
  await toast.getByRole('button', { name: 'Watch replay' }).click();
  await expect(page).toHaveURL(new RegExp('#/replay/clip/' + meta.id));
  await expect(page.locator('.rp-wrap video.rp-cam')).toBeVisible();
  await expect(page.locator('.clip-rec')).toHaveCount(0);
  expect(errors).toEqual([]);
});
