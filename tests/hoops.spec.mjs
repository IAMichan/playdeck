import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros } from './helpers.mjs';

/* Hoops: live score of the opponent in a race (over App.net.loopback) and the offline computer opponent.
   The page clock is faked, so a 60-second round takes a moment instead of a minute. */
const bar = (page) => page.locator('.g-bar .stat');

test('race: the opponent\'s live score shows up and the race still ends', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.clock.install();
  await page.goto('./');
  await page.evaluate(() => {
    const [a, b] = App.net.loopback();
    window.__peer = { got: [] };
    // the other device: a newer version that answers the hello and the ready handshake
    b.onMessage((m) => {
      window.__peer.got.push(m);
      if (m.t === 'hoops-hi') b.send({ t: 'hoops-hi', k: m.k });
      if (m.t === 'hoops-ready') b.send({ t: 'hoops-ready', k: m.k });
    });
    window.__b = b;
    App.shell.mount(App.byId.hoops, document.getElementById('app'), {
      mode: 'nearby', net: a, host: true, seed: 4242, opponent: 'Robin', opponentAvatar: '🦊',
      onFinish: (o) => { window.__finished = o; a.send({ t: 'done', r: 0, win: o.win !== false, score: o.score }); },
    });
  });
  await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
  await expect(bar(page).nth(2)).toContainText('Robin');
  await page.locator('.hoops-wrap .overlay').dispatchEvent('pointerup');
  await page.clock.runFor(200);
  await expect(page.locator('.hoops-wrap .overlay')).toHaveCount(0); // both ready: the clock runs
  await page.evaluate(() => window.__b.send({ t: 'hoops', k: 4242, s: 7 }));
  await page.evaluate(() => window.__b.send({ t: 'hoops', k: 999, s: 50 })); // another round: ignored
  await page.clock.runFor(200);
  await expect(bar(page).nth(2).locator('b')).toHaveText('7');
  // the race clock runs on wall time: jump ahead instead of drawing every frame (slow in WebKit on CI)
  await page.clock.fastForward(62_000);
  await page.clock.runFor(1000);
  await expect.poll(() => page.evaluate(() => window.__finished && window.__finished.score)).toBe(0);
  const types = await page.evaluate(() => window.__peer.got.map((m) => m.t));
  expect(types).toContain('hoops-ready');
  expect(types).toContain('done'); // the race's own message (sent by onFinish here) passes alongside
  expect(errors).toEqual([]);
});

test('race: an opponent on an older version (no handshake) does not block the start', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.clock.install();
  await page.goto('./');
  await page.evaluate(() => {
    const [a] = App.net.loopback();
    App.shell.mount(App.byId.hoops, document.getElementById('app'), { mode: 'online', net: a, host: false, seed: 7, opponent: 'Sam', opponentAvatar: '🐻', onFinish: (o) => { window.__finished = o; } });
  });
  await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
  await page.locator('.hoops-wrap .overlay').dispatchEvent('pointerup');
  await page.clock.runFor(1000);
  await expect(page.locator('.hoops-wrap .overlay')).toContainText('Sam');
  await page.clock.runFor(9000);
  await expect(page.locator('.hoops-wrap .overlay')).toHaveCount(0);
  await page.clock.fastForward(62_000);
  await page.clock.runFor(1000);
  await expect.poll(() => page.evaluate(() => !!window.__finished)).toBe(true);
  expect(errors).toEqual([]);
});

test('solo against the computer: its score shows in the bar and decides the win', async ({ page }) => {
  // the computer only shoots while the game runs frame by frame: a whole round of 61 s takes a slow browser
  // (Playwright's WebKit on Windows) almost two minutes of frames
  test.slow();
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.clock.install();
  await page.goto('./');
  await page.evaluate(() => App.store.set(App.profile.key('g:hoops:set:ai'), 'hard'));
  await page.goto('./#/hoops');
  await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
  await expect(bar(page).nth(2)).toContainText('Computer');
  await page.locator('.hoops-wrap .overlay').dispatchEvent('pointerup');
  await page.clock.runFor(61_500);
  const cpu = Number(await bar(page).nth(2).locator('b').textContent());
  expect(cpu).toBeGreaterThan(0);
  await expect(page.locator('.modal-bg')).toContainText('The computer wins');
  expect(errors).toEqual([]);
});

test('daily challenge has no computer opponent', async ({ page }) => {
  await skipIntros(page);
  await page.goto('./');
  await page.evaluate(() => App.store.set(App.profile.key('g:hoops:set:ai'), 'hard'));
  await page.evaluate(() => App.shell.mount(App.byId.hoops, document.getElementById('app'), { mode: 'daily', seed: 1, date: '2026-12-07', options: { level: 'normal' } }));
  await expect(bar(page).nth(2)).toContainText('Streak');
});
