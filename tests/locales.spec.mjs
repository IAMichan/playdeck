import { test, expect } from '@playwright/test';
import { gameIds, watchErrors, skipIntros, gameButton } from './helpers.mjs';

// Languages from a catalog (locales/<lang>.json → locales/<lang>.js, tools/i18n.mjs; docs/translating.md).
// German translates the shell, so it shows the mechanism end to end; everything else falls back to English.

test.beforeEach(async ({ page }) => {
  await skipIntros(page);
  await page.addInitScript(() => localStorage.setItem('playdeck:welcome', 'true')); // returning player: the app, not the welcome page
});

test('?lang=de opens the app in German and keeps it', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./?lang=de#/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  expect(await page.evaluate(() => [App.lang, App.baseLang, App.locale])).toEqual(['de', 'en', 'de']);
  // the parameter is gone from the address, the choice is saved
  expect(new URL(page.url()).search).toBe('');
  expect(await page.evaluate(() => localStorage.getItem('playdeck:lang'))).toBe('"de"');
  // German shell texts
  await expect(page.getByRole('button', { name: 'Einstellungen' }).first()).toBeVisible();
  await expect(page.getByText('Alle Spiele').first()).toBeVisible();
  await page.locator('.topbar .icon-btn[aria-label="Einstellungen"]').click();
  const lang = page.locator('.settings-row', { hasText: 'Sprache' });
  await expect(lang).toContainText('Sprache der App und der Spiele');
  // the active language is listed with its coverage, next to the built-in ones (three or more: a drop-down)
  const pick = lang.getByRole('combobox', { name: 'Sprache' });
  await expect(pick).toHaveValue('de');
  await expect(pick.locator('option:checked')).toHaveText(/^Deutsch · \d+%$/);
  await expect(pick.locator('option')).toHaveText(['English', 'Nederlands', /^Deutsch/]);
  // still German after a reload, without the parameter
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  expect(errors).toEqual([]);
});

test('untranslated texts fall back to English; placeholders and lists are translated', async ({ page }) => {
  await page.goto('./?lang=de#/');
  const r = await page.evaluate(() => {
    const T = App.T, n = 5;
    return {
      exact: T('Settings', 'Instellingen'),
      missing: T('A text nobody translated', 'Een tekst die niemand vertaalde'),
      placeholder: T(`${n} players`, `${n} spelers`),
      concat: T('Level ' + n + ' passed', 'Level ' + n + ' gehaald'),
      list: T(['Easy', 'Something new'], ['Makkelijk', 'Iets nieuws']),
      dutchIgnored: T('Only English', 'Alleen Nederlands'),
      tr: App.i18n.tr('Back'),
    };
  });
  expect(r).toEqual({ exact: 'Einstellungen', missing: 'A text nobody translated', placeholder: '5 Spieler', concat: 'Level 5 geschafft', list: ['Leicht', 'Something new'], dutchIgnored: 'Only English', tr: 'Zurück' });
});

test('a lazily loaded game works in German', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./?lang=de#/');
  expect(await page.evaluate(() => App.lazy && !App.loaded(App.byId.sudoku))).toBe(true);
  await page.goto('./#/sudoku');
  await expect.poll(() => page.evaluate(() => App.loaded(App.byId.sudoku))).toBe(true);
  await expect(page.locator('.placeholder', { hasText: /couldn't start|konnte nicht starten/ })).toHaveCount(0);
  await expect(page.locator('.topbar [aria-label="Zurück"]')).toBeVisible();
  // the game's own texts are not translated yet: English (on a phone the button sits in the menu behind More)
  await gameButton(page, 'So wird gespielt');
  await expect(page.locator('.modal')).toContainText(/Sudoku/);
  expect(errors).toEqual([]);
});

test('every game starts without errors in German', async ({ page }) => {
  const errors = watchErrors(page);
  await page.addInitScript(() => localStorage.setItem('playdeck:lang', '"de"'));
  await page.goto('./');
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  for (const id of gameIds) {
    await page.goto('./#/' + id);
    await page.waitForTimeout(150);
    await expect(page.locator('.placeholder', { hasText: /couldn't start|konnte nicht starten/ }), id).toHaveCount(0);
    await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
  }
  expect(errors).toEqual([]);
});

test('the picker hides languages below the threshold unless the developer flag is set', async ({ page }) => {
  await page.goto('./');
  const below = await page.evaluate(() => App.i18n.all.filter((l) => !l.builtin && l.coverage < App.i18n.threshold).map((l) => l.code));
  test.skip(!below.includes('de'), 'German is above the threshold now');
  await page.locator('.topbar .icon-btn[aria-label="Settings"]').click();
  const row = page.locator('.settings-row', { hasText: 'Language' });
  await expect(row.getByRole('button', { name: 'Nederlands' })).toBeVisible();
  await expect(row.getByRole('button', { name: /Deutsch/ })).toHaveCount(0);
  await page.evaluate(() => localStorage.setItem('playdeck.devLangs', 'true'));
  await page.reload(); // still on the Settings page
  await page.locator('.settings-row', { hasText: 'Language' }).getByRole('combobox', { name: 'Language' }).selectOption('de');
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  await expect(page.locator('.game-title b', { hasText: 'Einstellungen' })).toBeVisible();
});

test('an unknown ?lang= is ignored and removed', async ({ page }) => {
  await page.goto('./?lang=xx#/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  expect(new URL(page.url()).search).toBe('');
  expect(await page.evaluate(() => App.lang)).toBe('en');
});

test('the language files are served and precached', async ({ request }) => {
  const index = await request.get('locales/index.js');
  expect(index.ok()).toBe(true);
  expect(await index.text()).toContain('"de":{"name":"Deutsch"');
  const de = await request.get('locales/de.js');
  expect(await de.text()).toContain('self.PLAYDECK_LOCALE');
  expect((await request.get('locales/zz.js')).status()).toBe(404);
  const sw = await (await request.get('sw.js')).text();
  expect(sw).toContain("'locales/index.js'");
});
