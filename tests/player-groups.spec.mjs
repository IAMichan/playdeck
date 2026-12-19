import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros } from './helpers.mjs';

/* Saved groups of players on this device (js/shell/party.js, S.party.groups): save the players you picked as a group,
   pick that group again with one tap in any player picker, change it, rename it and delete it. */

const addGuest = async (page, name) => {
  await page.locator('.pp-guest input').fill(name);
  await page.locator('.pp-guest button').click();
};

test('save players as a group and pick the group again later', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/party/sudoku');
  const pp = page.locator('.pp');
  // no groups yet, and nothing to save with one player
  await expect(pp.locator('.pp-groups')).toHaveCount(0);
  await expect(pp.locator('.pp-gacts')).toHaveCount(0);

  await addGuest(page, 'Sam');
  await addGuest(page, 'Noor');
  await pp.locator('.pp-gacts button').click();
  await pp.locator('.pp-gsave input').fill('Familie');
  await pp.locator('.pp-gsave input').press('Enter');
  await expect(pp.locator('.pp-group')).toHaveCount(1);
  await expect(pp.locator('.pp-group')).toHaveClass(/active/);
  await expect(pp.locator('.pp-gacts')).toHaveCount(0); // these players are that group already
  const saved = await page.evaluate(() => App.shell.party.groups.list());
  expect(saved).toHaveLength(1);
  expect(saved[0].name).toBe('Familie');
  expect(saved[0].players.map((p) => p.name)).toEqual([await page.evaluate(() => App.profile.active().name), 'Sam', 'Noor']);
  expect(saved[0].players[0].profile).toBeTruthy();

  // the group used last is on by default in the next picker (here the tournament)
  await page.goto('./#/tournament');
  const cup = page.locator('.pp');
  await expect(cup.locator('.pp-group')).toHaveCount(1);
  await expect(cup.locator('.pp-group')).toHaveClass(/active/);
  await expect(cup.locator('.pf-chip.active:not(.pp-group)')).toHaveCount(3);
  // take someone out and tap the group: everyone is back
  await cup.locator('.pf-chip.active', { hasText: 'Sam' }).click();
  await expect(cup.locator('.pp-group')).not.toHaveClass(/active/);
  await cup.locator('.pp-group').click();
  await expect(cup.locator('.pp-group')).toHaveClass(/active/);
  await expect(cup.locator('.pf-chip.active:not(.pp-group)')).toHaveCount(3);

  // add someone: save the change to the group, or keep it as a new group
  await addGuest(page, 'Ali');
  await expect(cup.locator('.pp-group')).not.toHaveClass(/active/);
  await cup.locator('.pp-gacts button', { hasText: /Familie/ }).click();
  await expect(cup.locator('.pp-group')).toHaveClass(/active/);
  expect((await page.evaluate(() => App.shell.party.groups.list()))[0].players.map((p) => p.name)).toContain('Ali');

  // rename and delete
  await cup.locator('.pp-gh button').click();
  const name = cup.locator('.pp-gedit input');
  await name.fill('Vrijdagclub');
  await name.press('Tab');
  expect((await page.evaluate(() => App.shell.party.groups.list()))[0].name).toBe('Vrijdagclub');
  page.once('dialog', (d) => d.accept());
  await cup.locator('.pp-gedit .icon-btn').click();
  await expect(cup.locator('.pp-groups')).toHaveCount(0);
  expect(await page.evaluate(() => App.shell.party.groups.list())).toEqual([]);
  expect(errors).toEqual([]);
});

test('a group bigger than the game takes is cut to fit, and a deleted profile comes back as a guest', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/');
  await page.evaluate(() => App.store.set('player-groups', [{ id: 'grp1', name: 'Big', used: 1, players: [
    { profile: 'gone', name: 'Old friend', avatar: '🦊', color: '#c33' }, { name: 'A' }, { name: 'B' }, { name: 'C' }, { name: 'D' },
  ] }]));
  // a 2-player board game: only the first two
  await page.evaluate(() => App.shell.pickPlayers({ name: 'Test', players: { min: 2, max: 2 } }, (pl) => { window.picked = pl; }));
  const modal = page.locator('.modal .pp');
  await modal.locator('.pp-group').click();
  await expect(modal.locator('.pf-chip.active:not(.pp-group)')).toHaveCount(2);
  await page.locator('.modal .btn.primary').click();
  const picked = await page.evaluate(() => window.picked);
  expect(picked.map((p) => p.name)).toEqual(['Old friend', 'A']);
  expect(picked[0].profile).toBeFalsy();
  expect(errors).toEqual([]);
});

test('the group used last is on by default, unless a game passes the players of the round before', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/');
  await page.evaluate(() => App.store.set('player-groups', [
    { id: 'grpA', name: 'Family', used: 1, players: [{ name: 'Mum' }, { name: 'Dad' }] },
    { id: 'grpB', name: 'Friends', used: 2, players: [{ name: 'Kim' }, { name: 'Jo' }, { name: 'Lex' }] },
  ]));
  await page.goto('./#/party');
  const pp = page.locator('.pp');
  await expect(pp.locator('.pp-group.active')).toHaveText(/Friends/);
  await expect(pp.locator('.pf-chip.active:not(.pp-group)')).toHaveText([/Kim/, /Jo/, /Lex/]);
  // picking the other group makes that one the default next time
  await pp.locator('.pp-group', { hasText: 'Family' }).click();
  await page.goto('./#/party/sudoku');
  // wait for the Sudoku screen itself: drawing a screen closes open dialogs, so the picker below must come after it
  await expect(page.locator('.party-hero')).toContainText('Everyone plays the same game');
  await expect(page.locator('.pp .pp-group.active')).toHaveText(/Family/);
  // 'pick again' with the players of the round before keeps those players
  await page.evaluate(() => App.shell.pickPlayers({ name: 'Test', players: { min: 2, max: 4 } }, () => {}, [{ name: 'Zed' }, { name: 'Yas' }]));
  await expect(page.locator('.modal .pf-chip.active:not(.pp-group)')).toHaveText([/Zed/, /Yas/]);
  await expect(page.locator('.modal .pp-group.active')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('player groups can be made, changed and deleted on the profile', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/profile/groups');
  const sec = page.locator('section', { has: page.locator('.pgr-new') });
  await expect(sec.locator('.pgr-row')).toHaveCount(0);
  await expect(sec).not.toContainText('null');

  // a new group: a name and players
  await sec.locator('.pgr-new').click();
  const modal = page.locator('.modal');
  await expect(modal.locator('.pp-groups')).toHaveCount(0); // only the players in here
  await modal.locator('.pgr-name input').fill('Familie');
  await modal.locator('.pp-guest input').fill('Sam');
  await modal.locator('.pp-guest button').click();
  await modal.locator('.btn.primary').click();
  await expect(modal).toHaveCount(0);
  await expect(sec.locator('.pgr-row')).toHaveCount(1);
  await expect(sec.locator('.pgr-row')).toContainText('Familie');
  await expect(sec.locator('.pgr-row small')).toContainText('Sam');

  // change it: rename and add a player
  await sec.locator('.pgr-row').click();
  await expect(modal.locator('.pgr-name input')).toHaveValue('Familie');
  await modal.locator('.pgr-name input').fill('Thuis');
  await modal.locator('.pp-guest input').fill('Noor');
  await modal.locator('.pp-guest button').click();
  await modal.locator('.btn.primary').click();
  await expect(sec.locator('.pgr-row')).toContainText('Thuis');
  await expect(sec.locator('.pgr-row small')).toContainText('Noor');
  const g = (await page.evaluate(() => App.shell.party.groups.list()))[0];
  expect(g.name).toBe('Thuis');
  expect(g.players.map((p) => p.name).slice(1)).toEqual(['Sam', 'Noor']);

  // the group made here is ready in the next player picker
  await page.goto('./#/party');
  await expect(page.locator('.pp .pp-group.active')).toHaveText(/Thuis/);

  // delete it
  await page.goto('./#/profile/groups');
  await sec.locator('.pgr-row').click();
  page.once('dialog', (d) => d.accept());
  await modal.locator('.btn.danger-text').click();
  await expect(sec.locator('.pgr-row')).toHaveCount(0);
  expect(await page.evaluate(() => App.shell.party.groups.list())).toEqual([]);
  expect(errors).toEqual([]);
});

test('the player picker never shows an empty part as text', async ({ page }) => {
  await skipIntros(page);
  await page.goto('./#/');
  // no groups, one player (no save button), and full at 2 (no guest field)
  await page.evaluate(() => App.shell.pickPlayers({ name: 'Test', players: { min: 2, max: 2 } }, () => {}));
  const pp = page.locator('.modal .pp');
  await expect(pp).toBeVisible();
  await expect(pp).not.toContainText('null');
  await pp.locator('.pp-guest input').fill('Sam');
  await pp.locator('.pp-guest button').click();
  await expect(pp.locator('.pp-guest')).toHaveCount(0);
  await expect(pp).not.toContainText('null');
});

test('player groups get an icon: a new one each time, and one to pick on the profile', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  // a new group gets an icon no other group has yet
  await page.goto('./#/party');
  await expect(page.locator('.pp')).toBeVisible(); // party.js is loaded on demand
  const made = await page.evaluate(() => {
    const G = App.shell.party.groups;
    const a = G.save('A', [{ name: 'X' }, { name: 'Y' }]);
    const b = G.save('B', [{ name: 'X' }, { name: 'Z' }]);
    return [a.icon, b.icon, App.shell.PLAYER_GROUP_ICONS.map(([k]) => k)];
  });
  expect(made[0]).not.toBe(made[1]);
  expect(made[2]).toContain(made[0]);
  expect(made[2]).toContain(made[1]);
  // every icon has its own drawing (not the fallback line icon on a tile)
  expect(await page.evaluate(() => App.shell.PLAYER_GROUP_ICONS.every(([k]) => !!App.UI_ART[k]))).toBe(true);
  await page.reload();
  await expect(page.locator('.pp-group .ui-art')).toHaveCount(2);

  // pick another icon on the profile
  await page.goto('./#/profile/groups');
  const sec = page.locator('section', { has: page.locator('.pgr-new') });
  await sec.locator('.pgr-row', { hasText: 'A' }).first().click();
  const modal = page.locator('.modal');
  await expect(modal.locator('.gr-icon-opt[aria-checked="true"]')).toHaveAttribute('data-icon', made[0]);
  await modal.locator('.gr-icon-opt[data-icon="pizza"]').click();
  await expect(modal.locator('.gr-icon-opt[aria-checked="true"]')).toHaveAttribute('data-icon', 'pizza');
  await modal.locator('.btn.primary').click();
  expect(await page.evaluate(() => App.shell.party.groups.list().find((g) => g.name === 'A').icon)).toBe('pizza');
  expect(errors).toEqual([]);
});

test('online groups can pick the new icons too', async ({ page }) => {
  await skipIntros(page);
  await page.goto('./#/');
  const r = await page.evaluate(() => {
    const keys = App.shell.GROUP_ICONS.map(([k]) => k);
    return { keys, drawn: keys.every((k) => !!App.UI_ART[k]), server: keys.every((k) => /^[a-z]{1,12}$/.test(k)), html: App.shell.groupArt({ icon: 'popcorn' }).innerHTML === App.shell.art('popcorn').innerHTML };
  });
  // the first twelve stay, the new drawings follow, no doubles
  expect(r.keys.slice(0, 2)).toEqual(['home', 'groups']);
  for (const k of ['heart', 'pizza', 'cake', 'tent', 'beach', 'car', 'ball', 'coffee', 'popcorn', 'cat', 'rocket', 'ghost', 'crown']) expect(r.keys).toContain(k);
  expect(new Set(r.keys).size).toBe(r.keys.length);
  expect(r.drawn).toBe(true);
  expect(r.server).toBe(true); // sk_groups.icon accepts 1 to 12 letters a-z (server/schema.sql)
  expect(r.html).toBe(true);
});
