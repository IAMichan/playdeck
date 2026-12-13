import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros } from './helpers.mjs';

/* Detective: every case is complete and solvable with what the player can find, and a case plays from choosing it
   to the accusation, the reveal and the end screen. */

test('Detective: every case is consistent and solvable', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/detective');
  await expect(page.locator('.dt-hero h2')).toBeVisible();
  const problems = await page.evaluate(() => {
    const { CASES, scoreOf } = App.detective;
    const out = [];
    const ids = new Set();
    const pair = (where, x) => {
      if (!Array.isArray(x) || x.length !== 2 || !x[0] || !x[1]) out.push(`${where}: needs [English, Dutch]`);
      else if (x.some((s) => s.includes('—'))) out.push(`${where}: em dash`);
    };
    for (const c of CASES) {
      const P = (s) => `${c.id}: ${s}`;
      if (ids.has(c.id)) out.push(P('duplicate case id'));
      ids.add(c.id);
      const has = (id) => !!c.clues[id];
      const people = new Map(c.people.map((p) => [p.id, p]));
      const check = (where, list) => (list || []).forEach((id) => { if (!has(id)) out.push(P(`${where} names unknown clue ${id}`)); });
      [c.title, c.where, c.task, c.next].forEach((x, i) => pair(P(`text ${i}`), x));
      c.intro.concat(c.story).forEach((x, i) => pair(P(`paragraph ${i}`), x));
      check('begin', c.begin);
      check('key', c.key);
      c.hints.forEach((x, i) => { pair(P(`hint ${i}`), x.h); if (x.until) check('hint', [x.until]); });
      if (c.hints[c.hints.length - 1].until) out.push(P('the last hint must have no until'));
      c.why.forEach(([id, x]) => { check('why', [id]); pair(P(`why ${id}`), x); });
      c.timeline.forEach(([, x], i) => pair(P(`timeline ${i}`), x));
      for (const [id, cl] of Object.entries(c.clues)) {
        pair(P(`clue ${id} name`), cl.n); pair(P(`clue ${id} text`), cl.t);
        if (cl.k !== 'f' && cl.k !== 's') out.push(P(`clue ${id} kind`));
        if (cl.by && !people.has(cl.by)) out.push(P(`clue ${id} by unknown person`));
      }
      const cul = people.get(c.culprit);
      if (!cul || !cul.suspect) out.push(P('culprit is not a suspect'));
      if (!c.motives.some(([id]) => id === c.motive)) out.push(P('motive not in the list'));
      if (!c.methods.some(([id]) => id === c.method)) out.push(P('method not in the list'));
      if (c.par > c.budget) out.push(P('par is over the budget'));
      for (const p of c.people) {
        pair(P(`${p.id} role`), p.role); pair(P(`${p.id} about`), p.about); pair(P(`${p.id} quote`), p.quote); pair(P(`${p.id} deny`), p.deny);
        for (const a of p.ask) { pair(P(`${p.id}.${a.id} q`), a.q); pair(P(`${p.id}.${a.id} a`), a.a); check(`${p.id}.${a.id}`, [].concat(a.gives || [], a.exposes || [], a.needs || [])); }
        for (const [id, s] of Object.entries(p.show)) {
          check(`${p.id} show`, [id]); pair(P(`${p.id} show ${id}`), s.a); check(`${p.id} show ${id}`, [].concat(s.gives || [], s.exposes || []));
          if (has(id) && c.clues[id].by === p.id) out.push(P(`${p.id} can never be shown their own statement ${id}`));
        }
      }
      for (const pl of c.places) {
        pair(P(`${pl.id} name`), pl.name); pair(P(`${pl.id} about`), pl.about);
        for (const s of pl.spots) { pair(P(`${pl.id}.${s.id} q`), s.q); pair(P(`${pl.id}.${s.id} a`), s.a); check(`${pl.id}.${s.id}`, [].concat(s.gives || [], s.needs || [])); }
      }
      // explore everything a player can do, starting from the clues they begin with
      const found = new Set(c.begin), exposed = new Set();
      const ok = (needs) => !needs || needs.every((id) => found.has(id));
      let grew = true, actions = 0;
      const done = new Set();
      const run = (key, res) => { if (done.has(key)) return; done.add(key); actions++; grew = true; (res.gives || []).forEach((id) => found.add(id)); (res.exposes || []).forEach((id) => exposed.add(id)); };
      while (grew) {
        grew = false;
        c.places.forEach((pl) => pl.spots.forEach((s) => { if (ok(s.needs)) run(`s:${pl.id}:${s.id}`, s); }));
        c.people.forEach((p) => {
          p.ask.forEach((a) => { if (ok(a.needs)) run(`a:${p.id}:${a.id}`, a); });
          Object.entries(p.show).forEach(([id, s]) => { if (found.has(id)) run(`w:${p.id}:${id}`, s); });
        });
      }
      Object.keys(c.clues).forEach((id) => { if (!found.has(id)) out.push(P(`clue ${id} can never be found`)); });
      exposed.forEach((id) => { if (c.clues[id] && c.clues[id].k !== 's') out.push(P(`exposes ${id}, which is not a statement`)); });
      if (actions < c.par) out.push(P(`par ${c.par} is more than all ${actions} useful actions`));
      // a perfect accusation within par scores 100; the wrong culprit can never pass
      const best = c.key.slice(0, 3);
      if (scoreOf(c, { who: c.culprit, motive: c.motive, method: c.method, evidence: best }, c.par, 0, 5).total !== 100) out.push(P('a perfect accusation does not score 100'));
      const wrong = c.people.find((p) => p.suspect && p.id !== c.culprit).id;
      if (scoreOf(c, { who: wrong, motive: c.motive, method: c.method, evidence: best }, c.par, 0, 5).who) out.push(P('a wrong culprit counts as right'));
    }
    if (CASES.length < 4) out.push('fewer than four cases');
    return out;
  });
  expect(problems).toEqual([]);
  expect(errors).toEqual([]);
});

test('Detective: investigate, show evidence, accuse and read the reveal', async ({ page }) => {
  test.setTimeout(60000);
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/detective');
  await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
  // the blackmail case (the third file): the case is an option, which the shell keeps behind the gear like any other
  await page.evaluate(() => document.querySelector('.dt .g-row .choice').choose('letters'));
  await expect(page.locator('.dt-hero h2')).toHaveText(/Printed at Night|Bij Nacht Geprint/);

  // search a place: costs one action and gives a clue
  await page.locator('.dt-tabs button').nth(1).click();
  await page.locator('.dt-tile').first().click();
  await page.locator('.dt-act').first().click();
  await expect(page.locator('.dt-a.last')).toBeVisible();
  await expect(page.locator('.dt-tabs .dt-new')).toBeVisible();

  // question Bart, then confront him with evidence
  await page.locator('.dt-tabs button').nth(2).click();
  await page.locator('.dt-tile', { hasText: 'Bart Kok' }).click();
  await page.locator('.dt-act').first().click();
  await expect(page.locator('.dt-a.last')).toBeVisible();
  await page.evaluate(() => { const c = document.querySelector('.dt-show .choice'); c.choose(c.options[1][0]); });
  await page.locator('.dt-show > .btn').click();
  await expect(page.locator('.dt-a')).toHaveCount(2);

  // the notebook lists what was found, and keeps the player's own notes
  await page.locator('.dt-tabs button').nth(3).click();
  await expect(page.locator('.dt-clue').first()).toBeVisible();
  await page.locator('.dt-notes textarea').fill('Bart?');

  // the official accusation: one of each, confirmed
  await page.locator('.dt-tabs button').nth(4).click();
  for (let i = 0; i < 4; i++) await page.locator('fieldset').nth(i).locator('.dt-pick').first().click();
  await expect(page.locator('.dt-step.ok')).toHaveCount(4);
  await page.locator('.dt-submit').click();
  await page.locator('.dt-confirm .btn.primary').click();

  await expect(page.locator('.dt-verdict')).toBeVisible();
  await expect(page.locator('.dt-score')).toBeVisible();
  await expect(page.locator('.modal-bg')).toBeVisible();
  expect(errors).toEqual([]);
});
