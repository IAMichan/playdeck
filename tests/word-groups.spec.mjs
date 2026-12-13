import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros } from './helpers.mjs';

/* Groups: the category banks (English and Dutch), the generator (unique words, exactly one way to split the board, for
   many seeds, every difficulty and every group count), a round solved through the UI with a wrong guess and "One away",
   a lost round that reveals every group, and the Make validator. */
const W = () => document.querySelector('.grp').grp;

test('Groups banks and generator: unique words and exactly one valid partition, in English and Dutch', async ({ page }) => {
  await skipIntros(page);
  await page.goto('./#/');
  await page.waitForFunction(() => window.App && App.loadGame);
  await page.evaluate(() => App.loadGame('word-groups'));
  const out = await page.evaluate(() => {
    const { generate, bank, norm, LEVELS } = App.byId['word-groups']._grp, bad = [], sizes = {};
    for (const lang of ['en', 'nl']) {
      const B = bank(lang);
      sizes[lang] = B.cats.length;
      const names = new Set();
      for (const c of B.cats) {
        if (c.picks.length < 6 || c.picks.length > 8) bad.push(`${lang} ${c.name}: ${c.picks.length} words`);
        if (new Set(c.picks.map(norm)).size !== c.picks.length) bad.push(`${lang} ${c.name}: a word twice`);
        if (names.has(c.name)) bad.push(`${lang}: ${c.name} twice`);
        names.add(c.name);
      }
      for (let t = 0; t <= 3; t++) if (B.byTier[t].length < 25) bad.push(`${lang}: only ${B.byTier[t].length} categories in tier ${t}`);
      for (const level of LEVELS) for (const n of [3, 4, 5]) for (let s = 1; s <= 120; s++) {
        let a = s * 7919 + n * 31 + level.length;
        const rng = () => ((a = (a * 16807) % 2147483647) / 2147483647);
        const P = generate(rng, lang, level, n);
        if (!P) { bad.push(`${lang} ${level} ${n} seed ${s}: no puzzle`); continue; }
        if (P.groups.length !== n || P.tiles.length !== n * 4) bad.push(`${lang} ${level} ${n} seed ${s}: wrong size`);
        const words = P.tiles.map(norm);
        if (new Set(words).size !== words.length) bad.push(`${lang} ${level} ${n} seed ${s}: a word twice`);
        const cats = P.groups.map((g) => B.cats[g.id]);
        if (new Set(cats.map((c) => c.tag)).size !== n) bad.push(`${lang} ${level} ${n} seed ${s}: two categories of one kind`);
        P.groups.forEach((g, gi) => {
          if (g.rank !== gi) bad.push(`${lang}: ranks out of order`);
          for (const w of g.words) {
            // the word belongs to its own category, and to no other category in the puzzle
            const fits = cats.filter((c) => c.all.has(norm(w)));
            if (fits.length !== 1 || fits[0] !== cats[gi]) bad.push(`${lang} ${level} ${n} seed ${s}: ${w} fits ${fits.map((c) => c.name).join(' and ') || 'nothing'}`);
          }
        });
        for (let i = 1; i < P.groups.length; i++) if (P.groups[i].tier < P.groups[i - 1].tier) bad.push(`${lang}: groups not sorted by tier`);
      }
    }
    return { bad: bad.slice(0, 20), sizes };
  });
  expect(out.bad).toEqual([]);
  expect(out.sizes.en).toBeGreaterThanOrEqual(120);
  expect(out.sizes.nl).toBeGreaterThanOrEqual(120);
});

for (const lang of ['en', 'nl']) {
  test(`Groups in ${lang}: a wrong guess, "One away", Shuffle and Deselect, then every group to the end screen`, async ({ page }) => {
    const errors = watchErrors(page);
    await skipIntros(page);
    await page.goto(`./?lang=${lang}#/word-groups`);
    await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
    await expect(page.locator('.grp-tile')).toHaveCount(16);
    const P = await page.evaluate(`(${W})().puzzle()`);
    const tile = (w) => page.locator('.grp-tile').filter({ hasText: new RegExp(`^${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) });

    // Submit only works with four words; Deselect clears the choice
    await expect(page.locator('.grp-submit')).toBeDisabled();
    await tile(P.groups[0].words[0]).click();
    await expect(tile(P.groups[0].words[0])).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: lang === 'nl' ? 'Wissen' : 'Deselect' }).click();
    await expect(page.locator('.grp-tile[aria-pressed="true"]')).toHaveCount(0);

    // three of one group and one of another: a mistake, and "One away"
    for (const w of [...P.groups[0].words.slice(0, 3), P.groups[1].words[0]]) await tile(w).click();
    await expect(page.locator('.grp-submit')).toBeEnabled();
    await page.locator('.grp-submit').click();
    await expect(page.locator('.toast').filter({ hasText: lang === 'nl' ? 'Eén ernaast' : 'One away' })).toBeVisible();
    expect(await page.evaluate(`(${W})().mistakes`)).toBe(1);
    await expect(page.locator('.grp-dot.used')).toHaveCount(1);
    await page.keyboard.press('Backspace');
    await expect(page.locator('.grp-tile[aria-pressed="true"]')).toHaveCount(0);

    // Shuffle keeps the same words
    await page.getByRole('button', { name: lang === 'nl' ? 'Husselen' : 'Shuffle' }).click();
    await expect(page.locator('.grp-tile')).toHaveCount(16);

    // every group, the trickiest first
    for (let gi = P.groups.length - 1; gi >= 0; gi--) {
      for (const w of P.groups[gi].words) await tile(w).click();
      await page.locator('.grp-submit').click();
      await expect(page.locator('.grp-row')).toHaveCount(P.groups.length - gi);
    }
    await expect(page.locator('.grp-row b').first()).toHaveText(P.groups[P.groups.length - 1].name, { ignoreCase: true });
    await expect(page.locator('.modal')).toBeVisible({ timeout: 8000 });
    expect(errors).toEqual([]);
  });
}

test('Groups: running out of mistakes reveals every group, then the end screen', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/word-groups');
  await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
  await expect(page.locator('.grp-tile')).toHaveCount(16);
  const P = await page.evaluate(`(${W})().puzzle()`);
  const lives = await page.evaluate(`(${W})().lives`);
  // wrong guesses: two words from each of two groups, a different pair every time
  for (let k = 0; k < lives; k++) {
    const words = [P.groups[0].words[k % 4], P.groups[0].words[(k + 1) % 4], P.groups[1].words[k % 4], P.groups[1].words[(k + 1) % 4]];
    await page.keyboard.press('Backspace'); // a wrong guess stays selected
    if (k < lives - 1) await expect.poll(() => page.evaluate(`(${W})().mistakes`)).toBe(k);
    for (const w of words) await page.locator('.grp-tile').filter({ hasText: new RegExp(`^${w}$`) }).click();
    await page.keyboard.press('s');
  }
  await expect(page.locator('.grp-row')).toHaveCount(4, { timeout: 6000 });
  await expect(page.locator('.grp-row.lost')).toHaveCount(4);
  await expect(page.locator('.modal')).toBeVisible({ timeout: 8000 });
  expect(errors).toEqual([]);
});

test('Groups Make: a valid puzzle passes, a broken one names the problems', async ({ page }) => {
  await skipIntros(page);
  await page.goto('./#/');
  await page.waitForFunction(() => window.App && App.loadGame);
  await page.evaluate(() => App.loadGame('word-groups'));
  const res = await page.evaluate(() => {
    const { validateCustom } = App.byId['word-groups']._grp;
    const good = { v: 1, groups: [['Fruit', 'apple', 'pear', 'plum', 'kiwi'], ['Pets', 'dog', 'cat', 'fish', 'hamster'], ['Colours', 'red', 'blue', 'green', 'pink'], ['___ ball', 'foot', 'snow', 'hand', 'base']].map(([name, ...words]) => ({ name, words })) };
    const dup = JSON.parse(JSON.stringify(good));
    dup.groups[1].words[0] = 'Apple';
    const empty = JSON.parse(JSON.stringify(good));
    empty.groups[2].name = '';
    empty.groups[3].words[1] = '';
    return { good: validateCustom(good), dup: validateCustom(dup).length, empty: validateCustom(empty).length, none: validateCustom(null).length };
  });
  expect(res.good).toEqual([]);
  expect(res.dup).toBe(1);
  expect(res.empty).toBe(2);
  expect(res.none).toBe(1);
});
