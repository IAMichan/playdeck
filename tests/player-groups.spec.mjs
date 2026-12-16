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
  await expect(page.locator('.pp .pp-group.active')).toHaveText(/Family/);
  // 'pick again' with the players of the round before keeps those players
  await page.evaluate(() => App.shell.pickPlayers({ name: 'Test', players: { min: 2, max: 4 } }, () => {}, [{ name: 'Zed' }, { name: 'Yas' }]));
  await expect(page.locator('.modal .pf-chip.active:not(.pp-group)')).toHaveText([/Zed/, /Yas/]);
  await expect(page.locator('.modal .pp-group.active')).toHaveCount(0);
  expect(errors).toEqual([]);
});
