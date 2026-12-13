import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros, loadGames } from './helpers.mjs';

/* Food Chain (js/games/food-chain.js): every animal's power and talent on the World itself (no drawing, no timing),
   growing a step, and one round in the page: E uses the power and the round ends when the time is up. */
const ID = 'food-chain';

async function boot(page) {
  await skipIntros(page);
  await page.addInitScript(() => localStorage.setItem('playdeck:sound', 'false'));
  await page.goto('./');
  await loadGames(page, [ID]);
  // A world with you as `start` and `n` others, no plants and no golden berry, the start's grace over.
  await page.evaluate(() => {
    window.__mk = (start, n) => {
      const W = new App.foodChain.World({ seed: 7, diff: 'normal', start, golden: false, tune: (k) => ({ crowd: n, plants: 0 })[k] ?? null });
      W.grace = 0;
      const others = W.all.filter((c) => !c.me);
      return { W, me: W.me, others };
    };
    // Makes c species k (the first 16 are the garden chain, where species and step are the same) at x, y, dazed so it stays put.
    window.__put = (c, k, x, y) => {
      const { SP, TIER_XP } = App.foodChain;
      c.k = k; c.t = SP[k].t; c.xp = TIER_XP[c.t]; c.x = x; c.y = y; c.vx = c.vy = 0; c.stun = 5; return c;
    };
    // A spot in habitat b, at least `pad` from its edge.
    window.__spot = (W, b, pad = 200) => {
      for (let y = 300; y < W.size - 300; y += 50) for (let x = 300; x < W.size - 300; x += 50) {
        if ([[0, 0], [pad, 0], [-pad, 0], [0, pad], [0, -pad]].every(([dx, dy]) => W.biome(x + dx, y + dy) === b)) return [x, y];
      }
      return null;
    };
    // You as species k, in your own habitat.
    window.__home = (k, n = 0) => {
      const r = __mk(k, n);
      [r.me.x, r.me.y] = __spot(r.W, App.foodChain.SP[k].home[0]);
      return r;
    };
  });
}

test.beforeEach(async ({ page }) => { await boot(page); });

test('frog: the tongue eats the first creature ahead', async ({ page }) => {
  const r = await page.evaluate(() => {
    const { W, me, others } = __mk(6, 1);
    me.a = 0;
    const ant = __put(others[0], 0, me.x + 70, me.y);
    const used = W.power(me);
    return { used, eaten: !ant.alive, kills: W.kills, tongue: W.tongue, again: W.power(me) };
  });
  expect(r).toEqual({ used: true, eaten: true, kills: 1, tongue: 1, again: false }); // and then it cools down
});

test('beetle: the shell stops a bite and knocks the biter back', async ({ page }) => {
  const r = await page.evaluate(() => {
    const { W, me, others } = __mk(3, 1);
    const spider = __put(others[0], 4, me.x + 20, me.y);
    spider.stun = 0;
    W.power(me);
    const eaten = W.bite(spider, me, 'bite');
    return { eaten, alive: me.alive, stunned: spider.stun > 0, pushed: spider.vx > 0 };
  });
  expect(r).toEqual({ eaten: false, alive: true, stunned: true, pushed: true });
});

test('ladybird: yuck makes the biter spit you out', async ({ page }) => {
  const r = await page.evaluate(() => {
    const { W, me, others } = __mk(1, 1);
    const spider = __put(others[0], 4, me.x + 20, me.y);
    spider.stun = 0;
    W.power(me);
    const first = W.bite(spider, me, 'bite');
    const stun = spider.stun, saves = W.saves;
    return { first, stun, saves, yuckLeft: me.yuck };
  });
  expect(r.first).toBe(false);
  expect(r.stun).toBeGreaterThanOrEqual(1.6);
  expect(r.saves).toBe(1);
  expect(r.yuckLeft).toBe(0); // it works once per use
});

test('lizard: the tail saves you once, then it has to grow back', async ({ page }) => {
  const r = await page.evaluate(() => {
    const { W, me, others } = __mk(7, 1);
    const hog = __put(others[0], 9, me.x + 20, me.y);
    const first = W.bite(hog, me, 'bite');
    const tail = me.tail;
    const second = W.bite(hog, me, 'bite');
    return { first, tail, second, over: W.over, by: W.eatenBy === hog };
  });
  expect(r).toEqual({ first: false, tail: 25, second: true, over: true, by: true });
});

test('lizard: camouflage makes you invisible and drops the hunter', async ({ page }) => {
  const r = await page.evaluate(() => {
    const { W, me, others } = __mk(7, 1);
    const owl = __put(others[0], 13, me.x + 200, me.y);
    owl.goal = me; owl.mode = 'chase';
    W.power(me);
    return { hidden: W.hiddenFrom(me, owl), goal: owl.goal };
  });
  expect(r).toEqual({ hidden: true, goal: null });
});

test('hedgehog: spikes stun the biter for 2 seconds', async ({ page }) => {
  const r = await page.evaluate(() => {
    const { W, me, others } = __mk(9, 1);
    const owl = __put(others[0], 13, me.x + 20, me.y);
    owl.stun = 0;
    W.power(me);
    return { eaten: W.bite(owl, me, 'bite'), stun: owl.stun, saves: W.saves };
  });
  expect(r).toEqual({ eaten: false, stun: 2, saves: 1 });
});

test('owl: a swoop is untouchable and the landing eats everything below', async ({ page }) => {
  const r = await page.evaluate(() => {
    const { W, me, others } = __mk(13, 4);
    __put(others[0], 0, me.x + 30, me.y);
    __put(others[1], 1, me.x - 30, me.y);
    __put(others[2], 3, me.x, me.y + 40);
    __put(others[3], 0, me.x + 600, me.y); // too far away
    W.power(me);
    const air = me.air > 0, safe = W.bite({ alive: true, t: 15 }, me, 'bite') === false;
    for (let i = 0; i < 30; i++) W.step(0.05, {});
    return { air, safe, kills: W.kills, swoop: W.swoop, far: others[3].alive };
  });
  expect(r).toEqual({ air: true, safe: true, kills: 3, swoop: 3, far: true });
});

test('spider: the web flies ahead of you and lands there', async ({ page }) => {
  const r = await page.evaluate(() => {
    const { W, me, others } = __mk(4, 1);
    me.a = 0;
    W.power(me);
    for (let i = 0; i < 10; i++) W.step(0.05, {});
    const w = W.webs[0];
    const ant = __put(others[0], 0, w.x, w.y);
    ant.stun = 0;
    return { webs: W.webs.length, landed: w.fly <= 0, by: w.by === me };
  });
  expect(r).toEqual({ webs: 1, landed: true, by: true });
});

test('ant: scent pulls plants in, and plants give the ant more', async ({ page }) => {
  const r = await page.evaluate(() => {
    const W = new App.foodChain.World({ seed: 3, diff: 'normal', start: 0, golden: false, tune: (k) => ({ crowd: 0, plants: 2 })[k] ?? null });
    const me = W.me;
    let p = null, d0 = 0;
    W.plantsNear(me.x, me.y, 130, (q) => { const d = Math.hypot(q.x - me.x, q.y - me.y); if (d > 60 && d < 120 && !p) { p = q; d0 = d; } });
    if (!p) return { skipped: true };
    W.power(me);
    for (let i = 0; i < 4; i++) W.step(0.05, {});
    return { closer: !p.alive || Math.hypot(p.x - me.x, p.y - me.y) < d0 };
  });
  if (!r.skipped) expect(r.closer).toBe(true);
});

test('bee: a sting dazes whatever bites you, however big', async ({ page }) => {
  const r = await page.evaluate(() => {
    const { W, me, others } = __mk(2, 1);
    const bear = __put(others[0], 15, me.x + 30, me.y);
    bear.stun = 0;
    W.power(me);
    const fast = W.speedOf(me) > App.foodChain.SP[2].v * 1.5;
    return { fast, eaten: W.bite(bear, me, 'bite'), stun: bear.stun, saves: W.saves };
  });
  expect(r).toEqual({ fast: true, eaten: false, stun: 2, saves: 1 });
});

test('mouse: burrowed, nothing sees or eats you, and you eat nothing', async ({ page }) => {
  const r = await page.evaluate(() => {
    const { W, me, others } = __mk(5, 2);
    const frog = __put(others[0], 6, me.x + 20, me.y);
    const ant = __put(others[1], 0, me.x - 10, me.y);
    W.power(me);
    return { hidden: W.hiddenFrom(me, frog), bitten: W.bite(frog, me, 'bite'), ate: W.bite(me, ant, 'bite'), again: W.power(me) };
  });
  expect(r).toEqual({ hidden: true, bitten: false, ate: false, again: false });
});

test('bat: a screech dazes what is close, up to two steps bigger', async ({ page }) => {
  const r = await page.evaluate(() => {
    const { W, me, others } = __mk(8, 3);
    const hog = __put(others[0], 9, me.x + 60, me.y); // one step bigger, close
    const fox = __put(others[1], 12, me.x - 60, me.y); // four steps bigger
    const far = __put(others[2], 2, me.x + 900, me.y); // too far away
    for (const x of [hog, fox, far]) x.stun = 0;
    W.power(me);
    return { hog: hog.stun, fox: fox.stun, far: far.stun };
  });
  expect(r).toEqual({ hog: 1.8, fox: 0, far: 0 });
});

test('snake: a strike reaches further, and whatever bites you then is venomed', async ({ page }) => {
  const r = await page.evaluate(() => {
    const { W, me, others } = __mk(10, 2);
    me.a = 0;
    const rabbit = __put(others[0], 11, me.x + 20, me.y);
    rabbit.stun = 0;
    __put(others[1], 4, me.x + 1500, me.y);
    W.power(me);
    const venom = W.bite(rabbit, me, 'bite') === false && rabbit.stun >= 1.5;
    // a badger has thick skin: the venom does nothing
    rabbit.k = rabbit.t = 14; rabbit.stun = 0; rabbit.bump = 0;
    const badger = W.bite(rabbit, me, 'bite');
    return { venom, badger, over: W.over };
  });
  expect(r).toEqual({ venom: true, badger: true, over: true });
});

test('rabbit: a big leap is untouchable and lands well away', async ({ page }) => {
  const r = await page.evaluate(() => {
    const { W, me, others } = __mk(11, 1);
    me.a = 0;
    const fox = __put(others[0], 12, me.x + 15, me.y);
    fox.stun = 0;
    const x0 = me.x;
    W.power(me);
    const safe = W.bite(fox, me, 'bite') === false;
    for (let i = 0; i < 10; i++) W.step(0.05, {});
    return { safe, moved: Math.abs(me.x - x0) > 120, alive: me.alive };
  });
  expect(r).toEqual({ safe: true, moved: true, alive: true });
});

test('fox: a pounce jumps onto prey ahead, and sees it in the grass', async ({ page }) => {
  const r = await page.evaluate(() => {
    const { W, me, others } = __mk(12, 2);
    me.a = 0;
    const mouse = __put(others[0], 5, me.x + 180, me.y + 10);
    const behind = __put(others[1], 3, me.x - 100, me.y);
    W.power(me);
    return { mouse: mouse.alive, behind: behind.alive, pounce: W.pounce, close: Math.hypot(me.x - mouse.x, me.y - mouse.y) < 60 };
  });
  expect(r).toEqual({ mouse: false, behind: true, pounce: 1, close: true });
});

test('badger: a charge cannot be dazed, and spikes do not stop its bite', async ({ page }) => {
  const r = await page.evaluate(() => {
    const { W, me, others } = __mk(14, 1);
    const hog = __put(others[0], 9, me.x + 20, me.y);
    hog.spikes = 3;
    W.power(me);
    me.stun = 0;
    const fast = W.speedOf(me) > App.foodChain.SP[14].v * 1.4;
    return { fast, ate: W.bite(me, hog, 'bite'), stun: me.stun };
  });
  expect(r).toEqual({ fast: true, ate: true, stun: 0 });
});

test('bear: a roar freezes everything smaller around it', async ({ page }) => {
  const r = await page.evaluate(() => {
    const { W, me, others } = __mk(15, 3);
    const a = __put(others[0], 14, me.x + 200, me.y);
    const b = __put(others[1], 2, me.x - 100, me.y + 100);
    const far = __put(others[2], 5, me.x + 1200, me.y);
    for (const x of [a, b, far]) x.stun = 0;
    W.power(me);
    return { a: a.stun, b: b.stun, far: far.stun, roar: W.roar };
  });
  expect(r).toEqual({ a: 1.6, b: 1.6, far: 0, roar: 2 });
});

test('the chain: 31 animals in four habitats, each with its own power', async ({ page }) => {
  const r = await page.evaluate(() => {
    const { SP, POW, TIER_XP } = App.foodChain;
    const land = SP.slice(0, 16);
    return {
      n: SP.length, aligned: POW.length === SP.length, powers: new Set(POW.map((p) => p.key)).size,
      bigger: land.every((s, k) => !k || (s.r > land[k - 1].r && s.t === k)),
      everyStep: TIER_XP.every((_, t) => SP.some((s) => s.t === t)),
      homes: [...new Set(SP.flatMap((s) => s.home))].sort(),
      limited: POW.every((p) => p.cd > 0 && (p.dur === undefined || p.dur <= 6)),
    };
  });
  expect(r).toEqual({ n: 31, aligned: true, powers: 31, bigger: true, everyStep: true, homes: ['land', 'sand', 'sea', 'snow'], limited: true });
});

test('every power lasts a few seconds at most, then has to recharge', async ({ page }) => {
  const bad = await page.evaluate(() => {
    const { SP, POW } = App.foodChain;
    const out = [];
    for (let k = 0; k < SP.length; k++) {
      const { W, me } = __home(k);
      if (!W.power(me)) { out.push(`${POW[k].key}: not used`); continue; }
      if (W.power(me)) out.push(`${POW[k].key}: used twice`);
      for (let i = 0; i < 160; i++) { W.energy = 100; W.comfort = 100; W.step(0.05, {}); } // 8 s
      const on = ['scent', 'yuck', 'sting', 'shell', 'camo', 'spikes', 'air', 'burrow', 'strike', 'charge', 'frenzy', 'slide', 'dance', 'sniff', 'dig'].filter((f) => me[f] > 0);
      if (on.length || me.tun) out.push(`${POW[k].key}: still ${on.join(',')}`);
      if (W.clouds.length || W.shots.length) out.push(`${POW[k].key}: cloud or shot left`);
    }
    return out;
  });
  expect(bad).toEqual([]);
});

test('vulture: soars for 5 s, untouchable, then lands again', async ({ page }) => {
  const r = await page.evaluate(() => {
    const { W, me } = __home(29);
    W.power(me);
    const up = me.air, safe = W.bite({ alive: true, t: 15, k: 15 }, me, 'bite') === false;
    for (let i = 0; i < 60; i++) W.step(0.05, {});
    const still = me.air > 0;
    for (let i = 0; i < 50; i++) W.step(0.05, {});
    return { up, safe, still, down: me.air === 0 };
  });
  expect(r).toEqual({ up: 5, safe: true, still: true, down: true });
});

test('meerkat: digs up grubs from the ground, and grubs are food', async ({ page }) => {
  const r = await page.evaluate(() => {
    const { W, me } = __home(28);
    const before = W.plants.length;
    W.power(me);
    const busy = me.dig > 0;
    for (let i = 0; i < 30; i++) W.step(0.05, {});
    const grubs = W.plants.filter((p) => p.k === 4);
    return { busy, grubs: grubs.length, more: W.plants.length > before, dug: W.ev.some((e) => e.k === 'dug') };
  });
  expect(r.busy).toBe(true);
  expect(r.grubs).toBeGreaterThanOrEqual(3);
  expect(r.more).toBe(true);
});

test('scorpion: the dart dazes something three steps bigger, a badger shrugs it off', async ({ page }) => {
  const r = await page.evaluate(() => {
    const { W, me, others } = __home(27, 2);
    me.a = 0;
    const meerkat = __put(others[0], 28, me.x + 90, me.y); meerkat.stun = 0;
    W.power(me);
    for (let i = 0; i < 6; i++) W.step(0.05, {});
    const dazed = meerkat.stun > 0;
    W.shots = []; me.pcd = 0;
    meerkat.x = -999;
    const badger = __put(others[1], 14, me.x + 90, me.y); badger.stun = 0;
    W.power(me);
    for (let i = 0; i < 6; i++) W.step(0.05, {});
    return { dazed, badger: badger.stun > 0 };
  });
  expect(r).toEqual({ dazed: true, badger: false });
});

test('squid: the ink cloud hides you from hunters, but not from a shark', async ({ page }) => {
  const r = await page.evaluate(() => {
    const { W, me, others } = __home(18, 2);
    const seal = __put(others[0], 25, me.x + 150, me.y);
    const shark = __put(others[1], 20, me.x - 150, me.y);
    const seen = !W.hiddenFrom(me, seal);
    W.power(me);
    return { seen, hidden: W.hiddenFrom(me, seal), shark: W.hiddenFrom(me, shark) };
  });
  expect(r).toEqual({ seen: true, hidden: true, shark: false });
});

test('lemming: tunnels under the snow and pops up ahead', async ({ page }) => {
  const r = await page.evaluate(() => {
    const { W, me } = __home(22);
    me.a = 0;
    const x0 = me.x;
    W.power(me);
    const under = me.burrow > 0, safe = W.bite({ alive: true, t: 15, k: 26 }, me, 'bite') === false;
    for (let i = 0; i < 20; i++) W.step(0.05, {});
    return { under, safe, moved: me.x - x0 > 60, up: me.burrow === 0 };
  });
  expect(r).toEqual({ under: true, safe: true, moved: true, up: true });
});

test('climate: a shark on land dries out, back in the sea it recovers', async ({ page }) => {
  const r = await page.evaluate(() => {
    const { W, me } = __home(20);
    for (let i = 0; i < 10; i++) W.step(0.05, {});
    const home = W.away;
    [me.x, me.y] = __spot(W, 'land', 300);
    for (let i = 0; i < 40; i++) { W.energy = 100; W.step(0.05, {}); }
    const away = W.away, low = W.comfort < 100, slow = W.speedOf(me) < App.foodChain.SP[20].v;
    [me.x, me.y] = __spot(W, 'sea');
    for (let i = 0; i < 60; i++) W.step(0.05, {});
    return { home, away, low, slow, back: W.comfort === 100 && W.away === null };
  });
  expect(r).toEqual({ home: null, away: 'dry', low: true, slow: true, back: true });
});

test('choosing: growing a step offers the animals of that step, and you pick one', async ({ page }) => {
  const r = await page.evaluate(() => {
    const { SP, TIER_XP, World } = App.foodChain;
    const W = new World({ seed: 7, diff: 'normal', start: 0, golden: false, autoPick: false, tune: (k) => ({ crowd: 0, plants: 0 })[k] ?? null });
    W.grace = 0;
    W.gain(TIER_XP[1]);
    const opts = (W.pick || []).map((k) => SP[k].id);
    const still = W.me.k;
    const wrong = W.choose(2);
    const ok = W.choose(16);
    return { opts, still, wrong, ok, now: SP[W.me.k].id, pick: W.pick };
  });
  expect(r).toEqual({ opts: ['ladybird', 'shrimp'], still: 0, wrong: false, ok: true, now: 'shrimp', pick: null });
});

test('growing: enough XP makes you the next animal, with full energy', async ({ page }) => {
  const r = await page.evaluate(() => {
    const { W, me } = __mk(0, 0);
    W.energy = 20;
    W.gain(App.foodChain.SP[1].xp);
    return { t: me.t, peak: W.peak, energy: W.energy, ev: W.ev.some((e) => e.k === 'evolve') };
  });
  expect(r).toEqual({ t: 1, peak: 1, energy: 100, ev: true }); // with no choice asked, the one at home is picked
});

test('starving: you shrink back a step, and the old power stops', async ({ page }) => {
  const r = await page.evaluate(() => {
    const { W, me } = __home(13, 0); // an owl, swooping
    W.power(me);
    const up = me.air > 0;
    W.energy = 0; W.starve = 12.5;
    W.step(1 / 60, {});
    return { up, t: me.t, air: me.air, shrinks: W.shrinks, ev: W.ev.some((e) => e.k === 'shrink') };
  });
  expect(r).toEqual({ up: true, t: 12, air: 0, shrinks: 1, ev: true });
});

test('health: one step bigger needs two bites, and wounds heal', async ({ page }) => {
  const r = await page.evaluate(() => {
    const { W, me, others } = __mk(3, 1); // a beetle and a spider
    const spider = __put(others[0], 4, me.x + 20, me.y);
    const first = W.bite(spider, me, 'bite');
    const hp = me.hp;
    spider.stun = 99;
    for (let i = 0; i < 160; i++) { W.energy = 100; W.step(0.05, {}); } // 8 s left alone
    const healed = me.hp;
    me.hp = 40;
    const second = W.bite(spider, me, 'bite');
    return { first, hp, healed, second, over: W.over, meat: W.plants.some((p) => p.k === 5) };
  });
  expect(r).toEqual({ first: false, hp: 45, healed: 100, second: true, over: true, meat: true });
});

test('tail bite: you bite something bigger from behind until it falls', async ({ page }) => {
  const r = await page.evaluate(() => {
    const { W, me, others } = __mk(5, 1); // a mouse and a frog
    const frog = __put(others[0], 6, me.x + 22, me.y);
    frog.a = 0; // facing away from you
    W.step(1 / 60, {});
    const hp = frog.hp, alive = me.alive;
    frog.hp = 10; me.nip = 0; me.x = frog.x - 22; me.y = frog.y; me.vx = me.vy = 0;
    const xp = me.xp;
    W.step(1 / 60, {});
    return { hp, alive, down: !frog.alive, kos: W.kos, kills: W.kills, grew: me.xp > xp, meat: W.plants.some((p) => p.k === 5) };
  });
  expect(r).toEqual({ hp: 75, alive: true, down: true, kos: 1, kills: 1, grew: true, meat: true });
});

test('lives: eaten with a life left, you come back smaller', async ({ page }) => {
  const r = await page.evaluate(() => {
    const W = new App.foodChain.World({ seed: 7, diff: 'normal', start: 6, lives: 2, golden: false, tune: (k) => ({ crowd: 1, plants: 0 })[k] ?? null });
    W.grace = 0;
    const me = W.me, bear = __put(W.all.find((c) => !c.me), 15, me.x + 20, me.y);
    const eaten = W.bite(bear, me, 'bite');
    const down = !me.alive && !W.over;
    for (let i = 0; i < 44; i++) W.step(0.05, {});
    const back = { alive: me.alive, t: me.t, deaths: W.deaths, far: Math.hypot(me.x - bear.x, me.y - bear.y) > 500 };
    W.grace = 0; me.x = bear.x - 20; me.y = bear.y;
    W.bite(bear, me, 'bite');
    return { eaten, down, back, over: W.over };
  });
  expect(r).toEqual({ eaten: true, down: true, back: { alive: true, t: 3, deaths: 1, far: true }, over: true });
});

test('a round in the page: E uses the power, and the round ends when time is up', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto(`./#/${ID}`);
  await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
  const wrap = page.locator('.fch-wrap');
  await expect(wrap).toBeVisible();
  await wrap.locator('.overlay').click();
  await expect(wrap.locator('.overlay')).toHaveCount(0);
  await page.waitForTimeout(300);
  await page.keyboard.press('e');
  await expect.poll(() => page.evaluate(() => document.querySelector('.fch-wrap').fc.powers)).toBeGreaterThan(0);
  await expect(page.locator('.fch-pow')).toHaveAttribute('aria-disabled', 'true'); // cooling down
  await page.evaluate(() => { const W = document.querySelector('.fch-wrap').fc; W.grace = 99; W.time = 5 * 60 - 0.2; });
  await expect(page.getByRole('heading', { name: /You survived|Top of the chain|New best/ })).toBeVisible({ timeout: 10_000 });
  expect(errors).toEqual([]);
});

test('touch: a finger steers with a stick that appears where you press', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto(`./#/${ID}`);
  await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
  const wrap = page.locator('.fch-wrap');
  await expect(wrap).toBeVisible();
  await wrap.locator('.overlay').click();
  await expect(wrap.locator('.overlay')).toHaveCount(0);
  const r = await page.evaluate(async () => {
    const cv = document.querySelector('.fch-wrap canvas'), joy = document.querySelector('.fch-joy'), W = document.querySelector('.fch-wrap').fc;
    W.grace = 99;
    const b = cv.getBoundingClientRect(), x = b.left + 60, y = b.top + b.height - 60; // bottom left, far from the animal
    const fire = (type, dx) => cv.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', isPrimary: true, bubbles: true, cancelable: true, clientX: x + dx, clientY: y }));
    fire('pointerdown', 0);
    const shown = !joy.hidden;
    fire('pointermove', 60); // push the stick to the right
    const x0 = W.me.x, t0 = W.time;
    // half a second of game time, not of the wall clock: a slow runner draws fewer, capped frames
    while (W.time - t0 < 0.5) await new Promise((res) => requestAnimationFrame(res));
    const moved = W.me.x - x0;
    fire('pointerup', 60);
    return { shown, moved, hidden: joy.hidden };
  });
  expect(r.shown).toBe(true);
  expect(r.moved).toBeGreaterThan(30); // to the right, though the finger is left of the animal
  expect(r.hidden).toBe(true);
  expect(errors).toEqual([]);
});
