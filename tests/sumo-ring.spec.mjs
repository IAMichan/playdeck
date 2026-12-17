import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros } from './helpers.mjs';

/* Sumo Ring: a ball over the edge falls off, winning a round brings the next one with more computer balls, the player
   over the edge ends the game, and the computer is beatable but not harmless. */
const SR = () => document.querySelector('.sr-wrap').sr;

async function open(page, hash = '#/sumo-ring') {
  await skipIntros(page);
  await page.goto(`./${hash}`);
  await expect(page.locator('.sr-wrap canvas')).toBeVisible();
  await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
}

test('Sumo Ring: push the computer off to win the round, then fall off yourself', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  const r = await page.evaluate(`(() => {
    const x = (${SR})();
    x.begin(); x.go();
    const bs = x.balls, me = bs.find((b) => b.human), cpu = bs.filter((b) => !b.human);
    const first = cpu.length;
    // the player shoves the computer ball over the edge
    cpu[0].x = x.CX + x.R + 4; cpu[0].y = x.CY; cpu[0].last = me; cpu[0].lastT = 0;
    x.step(1 / 60);
    return { first, fell: !cpu[0].alive, state: x.state, score: x.score };
  })()`);
  expect(r).toEqual({ first: 1, fell: true, state: 'end', score: expect.any(Number) });
  expect(r.score).toBeGreaterThanOrEqual(125); // 100 for the round, 25 for pushing it off, a bonus for speed
  // round 2 brings two computer balls, after 1.6 s of game time: slow frames on a busy runner take longer than that
  await expect.poll(() => page.evaluate(`(${SR})().round`), { timeout: 20000 }).toBe(2);
  await expect.poll(() => page.evaluate(`(${SR})().balls.filter((b) => !b.human).length`)).toBe(2);
  await page.evaluate(`(() => { const x = (${SR})(); x.go(); const me = x.balls.find((b) => b.human); me.x = x.CX; me.y = x.CY - x.R - 3; x.step(1 / 60); })()`);
  await expect(page.locator('.modal')).toBeVisible({ timeout: 20000 });
  expect(await page.evaluate(`(${SR})().state`)).toBe('over');
  expect(errors).toEqual([]);
});

test('Sumo Ring: the computer beats a player who stands still, and loses to one who keeps to the middle', async ({ page }) => {
  test.setTimeout(60000);
  const errors = watchErrors(page);
  await open(page, '#/sumo-ring/level/1');
  const r = await page.evaluate(`(() => {
    const x = (${SR})(), res = {};
    Object.assign(x.lv, { opp: 2, skill: 0.3 });
    const play = (n) => {
      let won = 0, longest = 0;
      for (let i = 0; i < n; i++) {
        x.setup(); x.go();
        let t = 0;
        while (x.state === 'play' && t < 150) { x.step(1 / 60); t += 1 / 60; }
        longest = Math.max(longest, t);
        if (x.balls.find((b) => b.human).alive) won++;
      }
      return { won, longest: Math.round(longest) };
    };
    x.bot(() => [0, 0]);
    res.idle = play(10);
    // keep to the middle, and push whoever comes near
    x.bot((b, bs) => {
      const cx = x.CX - b.x, cy = x.CY - b.y, d = Math.hypot(cx, cy);
      if (d > 25) return [cx / d, cy / d];
      const o = bs.find((q) => !q.human && q.alive);
      if (!o) return [0, 0];
      const dx = o.x - b.x, dy = o.y - b.y, l = Math.hypot(dx, dy) || 1;
      return [dx / l, dy / l];
    });
    res.middle = play(10);
    return res;
  })()`);
  expect(r.idle.won).toBeLessThanOrEqual(3);
  expect(r.middle.won).toBeGreaterThanOrEqual(7);
  // the platform keeps shrinking, so every round ends
  expect(r.middle.longest).toBeLessThan(150);
  expect(errors).toEqual([]);
});

test('Sumo Ring: two players on one device play to three won rounds', async ({ page }) => {
  test.setTimeout(60000);
  const errors = watchErrors(page);
  await open(page);
  await page.evaluate(() => {
    App.shell.unmount();
    App.shell.mount(App.byId['sumo-ring'], document.getElementById('app'), { mode: 'local', players: [{ name: 'Ann', avatar: '🙂', local: true }, { name: 'Bob', avatar: '😎', local: true }] });
  });
  await expect(page.locator('.sr-wrap canvas')).toBeVisible();
  const first = await page.evaluate(`(() => { const x = (${SR})(); x.begin(); return x.balls.map((b) => [b.human, b.pi, b.tag]); })()`);
  expect(first).toEqual([[true, 0, 'Ann'], [true, 1, 'Bob']]);
  for (let round = 1; round <= 3; round++) {
    await expect.poll(() => page.evaluate(`(${SR})().state`), { timeout: 20000 }).toMatch(/count|play/);
    // Bob rolls over the edge
    await page.evaluate(`(() => { const x = (${SR})(); x.go(); const bob = x.balls[1]; bob.x = x.CX; bob.y = x.CY - x.R - 3; x.step(1 / 60); })()`);
    if (round < 3) await expect.poll(() => page.evaluate(`(${SR})().state`), { timeout: 20000 }).toBe('count');
  }
  await expect(page.locator('.modal')).toBeVisible({ timeout: 10000 });
  await expect(page.locator('.modal')).toContainText('Ann');
  expect(errors).toEqual([]);
});
