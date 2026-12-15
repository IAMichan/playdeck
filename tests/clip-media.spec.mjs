import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros } from './helpers.mjs';

// Camera and microphone in replays (js/core/clip.js), only after the player switched them on in Settings. Chromium's
// fake camera and microphone stand in for real ones; every test here is @chromium-only (the launch flags are Chromium's).

async function finishRound(page) {
  await page.waitForFunction(() => !!window.App.clips);
  await page.evaluate(() => App.shell.current().ctx.finish({ win: true, score: 42 }));
  await expect(page.locator('.modal').getByRole('button', { name: 'Watch replay' })).toBeVisible();
  // recorded a little longer after the finish, then saved to IndexedDB
  await page.waitForFunction(() => App.clips.list().some((c) => c.size > 0), null, { timeout: 10000 });
}

test.use({ launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] }, permissions: ['camera', 'microphone'] });

test('only when switched on: a badge while recording, a camera bubble with sound in the replay @chromium-only', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'a fake camera is available in Chromium');
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/lights-out');
  await page.locator('.stage .lo button:enabled').first().waitFor();
  await page.waitForFunction(() => !!window.App.clips);
  // off by default: nothing records the player
  await page.waitForTimeout(500);
  await expect(page.locator('.clip-rec')).toHaveCount(0);

  await page.goto('./#/settings');
  await page.locator('.settings-row', { hasText: 'Camera in replays' }).locator('label.toggle').click();
  await page.locator('.settings-row', { hasText: 'Microphone in replays' }).locator('label.toggle').click();
  await expect.poll(() => page.evaluate(() => App.clips.want.cam() && App.clips.want.mic())).toBe(true);

  await page.goto('./#/lights-out');
  const cells = page.locator('.stage .lo button:enabled');
  await cells.first().waitFor();
  await expect(page.locator('.clip-rec')).toBeVisible();
  await expect(page.locator('.clip-rec video')).toHaveCount(1);
  for (let k = 0; k < 3; k++) { await cells.nth(k * 3).click(); await page.waitForTimeout(400); }
  await page.waitForTimeout(1200);
  await finishRound(page);
  await expect(page.locator('.clip-rec')).toHaveCount(0); // stopped with the round
  const clip = await page.evaluate(() => App.clips.load(App.clips.list()[0].id).then((c) => ({ a: c.body.a, av: c.av ? c.av.size : 0, type: c.av && c.av.type })));
  expect(clip.a.cam).toBe(true);
  expect(clip.a.mic).toBe(true);
  expect(clip.av).toBeGreaterThan(1000);
  expect(clip.type).toMatch(/^video\//);

  await page.goto('./#/replay/clip/' + (await page.evaluate(() => App.clips.list()[0].id)));
  await expect(page.locator('.rp-wrap video.rp-cam')).toHaveCount(1);
  await expect(page.locator('.rp-mute')).toBeVisible();
  await expect.poll(() => page.evaluate(() => +document.querySelector('.rp-player').dataset.time || 0), { timeout: 8000 }).toBeGreaterThan(500);
  // screen, both or camera: one tap switches, and a tap on the small picture makes it the big one
  const wrap = page.locator('.rp-wrap');
  await expect(wrap).toHaveAttribute('data-view', 'both');
  await page.locator('.rp-view[data-v=cam]').click();
  await expect(wrap).toHaveAttribute('data-view', 'cam');
  await expect(page.locator('.rp-view[data-v=cam]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('.rp-screen').click();
  await expect(wrap).toHaveAttribute('data-view', 'both');
  await page.locator('.rp-view[data-v=screen]').click();
  await expect(page.locator('video.rp-cam')).toBeHidden();
  // the sound under the time line, and a tap on it goes there
  await expect(page.locator('.rp-wave-box')).toBeVisible();
  await expect.poll(() => page.locator('.rp-wave').evaluate((c) => c.width), { timeout: 8000 }).toBeGreaterThan(0);
  await page.locator('.rp-wave').click({ position: { x: 2, y: 10 } });
  await expect.poll(() => page.evaluate(() => +document.querySelector('.rp-player').dataset.time)).toBeLessThan(1500);
  expect(errors).toEqual([]);
});

test('per game: camera off for one game only, while it stays on for the others @chromium-only', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'a fake camera is available in Chromium');
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/lights-out');
  await page.locator('.stage .lo button:enabled').first().waitFor();
  await page.waitForFunction(() => !!window.App.clips);
  await page.evaluate(() => App.store.set('clip:cam', true));
  await page.getByRole('button', { name: 'Game settings' }).click();
  const row = page.locator('.gs-rec-cam');
  await expect(row).toHaveAttribute('aria-pressed', 'true');
  await expect(row).toContainText('As for all games');
  await row.click();
  await expect(row).toHaveAttribute('aria-pressed', 'false');
  await expect(row).toContainText('Only for this game');
  expect(await page.evaluate(() => [App.clips.want.cam({ id: 'lights-out' }), App.clips.want.cam({ id: 'snake' })])).toEqual([false, true]);
  // the microphone on for this game asks the browser first
  await page.locator('.gs-rec-mic').click();
  await expect(page.locator('.gs-rec-mic')).toHaveAttribute('aria-pressed', 'true');
  // back to the same as all games: no exception left
  await row.click();
  await expect.poll(() => page.evaluate(() => App.store.get('clip:cam:lights-out', null))).toBe(null);
  expect(errors).toEqual([]);
});

test('the badge: camera and microphone each stop on their own, and it can be dragged anywhere @chromium-only', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'a fake camera is available in Chromium');
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.addInitScript(() => { localStorage.setItem('playdeck:clip:cam', 'true'); localStorage.setItem('playdeck:clip:mic', 'true'); });
  await page.goto('./#/lights-out');
  const cells = page.locator('.stage .lo button:enabled');
  await cells.first().waitFor();
  const badge = page.locator('.clip-rec');
  await expect(badge.getByRole('button', { name: /Camera records/ })).toBeVisible();
  await expect(badge.getByRole('button', { name: /Microphone records/ })).toBeVisible();
  await expect(badge.getByRole('button', { name: /^Recording/ })).toBeVisible();

  // dragged somewhere else: it stays there, and the drag stops nothing
  const box = await badge.boundingBox();
  await page.mouse.move(box.x + box.width - 12, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 120, box.y - 200, { steps: 8 });
  await page.mouse.up();
  const moved = await badge.boundingBox();
  expect(moved.y).toBeLessThan(box.y - 150);
  await expect(badge.getByRole('button', { name: /Microphone records/ })).toBeVisible();
  const spot = await page.evaluate(() => App.store.get('clip:badge'));
  expect(spot.y).toBeGreaterThan(0);

  for (let k = 0; k < 2; k++) { await cells.nth(k * 3).click(); await page.waitForTimeout(400); }
  // the microphone alone: the camera records on
  await badge.getByRole('button', { name: /Microphone records/ }).click();
  await expect(badge.getByRole('button', { name: /Microphone records/ })).toHaveCount(0);
  await expect(badge.getByRole('button', { name: /Camera records/ })).toBeVisible();
  await page.waitForTimeout(600);
  // then the camera: nothing records the player any more, the badge goes, the game sounds record on
  await badge.getByRole('button', { name: /Camera records/ }).click();
  await expect(badge).toHaveCount(0);
  await cells.nth(1).click();
  await page.waitForTimeout(800);
  await finishRound(page);
  const a = await page.evaluate(() => App.clips.load(App.clips.list()[0].id).then((c) => Object.assign({ size: c.av ? c.av.size : 0 }, c.body.a)));
  expect(a.micEnd).toBeGreaterThan(0);
  expect(a.camEnd).toBeGreaterThan(a.micEnd);
  expect(a.t1).toBeGreaterThan(a.camEnd); // the recording went on after both
  expect(a.size).toBeGreaterThan(1000);

  // the next round: the badge comes back at the same spot
  await page.goto('./#/snake');
  await expect(badge).toBeVisible();
  const again = await badge.boundingBox();
  expect(Math.abs(again.y - moved.y)).toBeLessThan(30);
  expect(errors).toEqual([]);
});

test('the badge switched off in Settings: nothing on screen, the camera records all the same @chromium-only', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'a fake camera is available in Chromium');
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.addInitScript(() => { localStorage.setItem('playdeck:clip:cam', 'true'); });
  await page.goto('./#/settings');
  const row = page.locator('.settings-row', { hasText: 'Show the REC badge' });
  await expect(row.locator('input')).toBeChecked();
  await row.locator('label.toggle').click();
  await expect.poll(() => page.evaluate(() => App.store.get('clip:badgeShow', true))).toBe(false);
  await page.goto('./#/lights-out');
  const cells = page.locator('.stage .lo button:enabled');
  await cells.first().waitFor();
  await page.waitForFunction(() => !!window.App.clips);
  for (let k = 0; k < 3; k++) { await cells.nth(k * 3).click(); await page.waitForTimeout(400); }
  await page.waitForTimeout(1200);
  await expect(page.locator('.clip-rec')).toHaveCount(0);
  await finishRound(page);
  const a = await page.evaluate(() => App.clips.load(App.clips.list()[0].id).then((c) => Object.assign({ size: c.av ? c.av.size : 0 }, c.body.a)));
  expect(a.cam).toBe(true);
  expect(a.size).toBeGreaterThan(1000);
  expect(errors).toEqual([]);
});

test('the camera is asked for once a visit, not every round, and is off between rounds @chromium-only', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'a fake camera is available in Chromium');
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.addInitScript(() => {
    localStorage.setItem('playdeck:clip:cam', 'true');
    localStorage.setItem('playdeck:clip:mic', 'true');
    // counts how often the browser would be asked, and keeps the streams it gave
    window.__asked = 0;
    window.__streams = [];
    const md = navigator.mediaDevices, orig = md.getUserMedia.bind(md);
    md.getUserMedia = (c) => { window.__asked++; return orig(c).then((s) => (window.__streams.push(s), s)); };
  });
  await page.goto('./#/lights-out');
  const cells = page.locator('.stage .lo button:enabled');
  await cells.first().waitFor();
  await expect(page.locator('.clip-rec')).toBeVisible();
  await cells.nth(0).click();
  await page.waitForTimeout(600);
  await finishRound(page);
  // between rounds: the same stream, its tracks switched off
  await expect.poll(() => page.evaluate(() => window.__streams[0].getTracks().every((t) => t.readyState === 'live' && !t.enabled))).toBe(true);

  // the next round (another game): the badge again, without asking the browser again
  await page.goto('./#/snake');
  await expect(page.locator('.clip-rec')).toBeVisible();
  expect(await page.evaluate(() => window.__asked)).toBe(1);
  expect(await page.evaluate(() => window.__streams[0].getTracks().every((t) => t.enabled))).toBe(true);
  expect(errors).toEqual([]);
});

test('REC stops the camera and microphone for real, the game sounds record on @chromium-only', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'a fake camera is available in Chromium');
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.addInitScript(() => {
    localStorage.setItem('playdeck:clip:cam', 'true');
    localStorage.setItem('playdeck:clip:mic', 'true');
    window.__streams = [];
    const md = navigator.mediaDevices, orig = md.getUserMedia.bind(md);
    md.getUserMedia = (c) => orig(c).then((s) => (window.__streams.push(s), s));
  });
  await page.goto('./#/lights-out');
  const cells = page.locator('.stage .lo button:enabled');
  await cells.first().waitFor();
  const badge = page.locator('.clip-rec');
  await cells.nth(0).click();
  await page.waitForTimeout(600);
  await badge.getByRole('button', { name: /^Recording/ }).click();
  await expect(badge).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => window.__streams[0].getVideoTracks()[0].readyState)).toBe('ended');
  await cells.nth(2).click();
  await page.waitForTimeout(800);
  await finishRound(page);
  const a = await page.evaluate(() => App.clips.load(App.clips.list()[0].id).then((c) => Object.assign({ size: c.av ? c.av.size : 0 }, c.body.a)));
  expect(a.camEnd).toBeGreaterThan(0);
  expect(a.micEnd).toBeGreaterThan(0);
  expect(a.t1).toBeGreaterThan(a.camEnd); // the game sounds recorded on
  expect(await page.evaluate(() => window.__streams[0].getTracks().every((t) => t.readyState === 'ended'))).toBe(true);
  expect(errors).toEqual([]);
});
