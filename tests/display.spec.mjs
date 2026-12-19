import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros, gameButton } from './helpers.mjs';

/* Accessibility and display (js/core/display.js, js/shell/display-settings.js, css/a11y.css, docs/accessibility.md). */

const root = (page, name) => page.evaluate((n) => document.documentElement.getAttribute(n), name);
const setDisplay = (page, v) => page.addInitScript((v) => localStorage.setItem('playdeck:display', JSON.stringify(v)), v);

async function openSettings(page) {
  await page.locator('.topbar .icon-btn[aria-label="Settings"]').click();
  await expect(page).toHaveURL(/#\/settings$/);
  await expect(page.locator('.page [data-display="cb"]')).toBeVisible();
}

test('every setting applies at once and survives a reload', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./');
  const bodySize = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.brand')).fontSize));
  const muted = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--muted').trim());
  await openSettings(page);
  const m = page.locator('.page');
  await m.locator('[data-display="cb"] label.toggle').click();
  await m.locator('[data-display="contrast"] label.toggle').click();
  await m.locator('[data-display="text"] button[data-v="3"]').click();
  await m.locator('[data-display="motion"] button[data-v="reduce"]').click();
  await m.locator('[data-display="wake"] label.toggle').click();
  await expect(m.locator('[data-display="text"] button[data-v="3"]')).toHaveAttribute('aria-pressed', 'true');

  const check = async () => {
    expect(await root(page, 'data-cb')).toBe('on');
    expect(await root(page, 'data-contrast')).toBe('more');
    expect(await root(page, 'data-text')).toBe('3');
    expect(await root(page, 'data-motion')).toBe('reduce');
    const s = await page.evaluate(() => ({
      brand: parseFloat(getComputedStyle(document.querySelector('.brand')).fontSize),
      muted: getComputedStyle(document.documentElement).getPropertyValue('--muted').trim(),
      ts: getComputedStyle(document.documentElement).getPropertyValue('--pd-ts').trim(),
      reduced: App.reducedMotion(),
      display: App.display.get(),
    }));
    expect(s.ts).toBe('1.45');
    expect(s.brand).toBeCloseTo(bodySize * 1.45, 0);
    expect(s.muted).not.toBe(muted);
    expect(s.reduced).toBe(true);
    expect(s.display).toMatchObject({ cb: true, contrast: true, text: 3, motion: 'reduce', wake: true });
  };
  await check();
  await page.reload();
  await check();
  // stored per device: never synced to the cloud, and kept when progress is cleared
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('playdeck:display')).cb)).toBe(true);

  // back to the defaults: the attributes go away again
  await page.evaluate(() => App.display.set(App.display.DEFAULTS));
  for (const a of ['data-cb', 'data-contrast', 'data-text', 'data-motion']) expect(await root(page, a)).toBeNull();
  expect(await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.brand')).fontSize))).toBeCloseTo(bodySize, 0);
  expect(errors).toEqual([]);
});

test('reduce motion: On and Off override the system setting, also in the CSS and for confetti', async ({ page }) => {
  await skipIntros(page);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await setDisplay(page, { motion: 'reduce' });
  await page.goto('./');
  const anim = () => page.evaluate(() => (parseFloat(getComputedStyle(document.querySelector('.card')).animationDuration) < 0.001 ? 'off' : 'on'));
  expect(await page.evaluate(() => App.reducedMotion())).toBe(true);
  expect(await anim()).toBe('off'); // the global reduced-motion block in css/app.css now applies
  await page.evaluate(() => App.confetti());
  await expect(page.locator('canvas.confetti')).toHaveCount(0);

  // the system asks for less motion, the player wants it anyway
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => App.display.set({ motion: 'full' }));
  expect(await page.evaluate(() => App.reducedMotion())).toBe(false);
  expect(await anim()).toBe('on');
  await page.evaluate(() => App.confetti());
  await expect(page.locator('canvas.confetti')).toHaveCount(1);

  // System follows the device again
  await page.evaluate(() => App.display.set({ motion: 'system' }));
  // WebKit can take a moment to report the emulated system setting
  await expect.poll(() => page.evaluate(() => App.reducedMotion())).toBe(true);
  await expect.poll(anim).toBe('off');
});

test('colour-blind mode puts symbols on Codebreaker pegs', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await setDisplay(page, { cb: true });
  await page.goto('./#/codebreaker');
  const palette = page.locator('.ck-palette button');
  await expect(palette.first()).toBeVisible();
  const imgs = await palette.evaluateAll((bs) => bs.map((b) => getComputedStyle(b).backgroundImage));
  expect(imgs.length).toBeGreaterThanOrEqual(4);
  imgs.forEach((i) => expect(i).toContain('data:image/svg+xml'));
  expect(new Set(imgs).size).toBe(imgs.length); // a different symbol per colour
  await palette.nth(1).click();
  const peg = page.locator('.ck-row.cur .ck-peg.f').first();
  await expect(peg).toHaveAttribute('data-sym', '1');
  expect(await peg.evaluate((p) => getComputedStyle(p).backgroundImage)).toBe(imgs[1]);

  // without the mode: colour only, as before
  await page.evaluate(() => App.display.set({ cb: false }));
  expect(await palette.first().evaluate((b) => getComputedStyle(b).backgroundImage)).toBe('none');
  expect(errors).toEqual([]);
});

test('colour-blind mode puts a symbol per player on Four in a Row discs and chips', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await setDisplay(page, { cb: true });
  await page.goto('./#/four-in-a-row/level/1');
  await page.locator('.v4-col').nth(3).click();
  const mine = page.locator('.v4-disc[data-sym="0"]').first();
  await expect(mine).toBeVisible();
  await expect(page.locator('.v4-disc[data-sym="1"]').first()).toBeVisible(); // the computer answers
  const [a, b] = await Promise.all(['0', '1'].map((s) => page.locator(`.v4-disc[data-sym="${s}"]`).first().evaluate((d) => getComputedStyle(d).backgroundImage)));
  expect(a).toContain('data:image/svg+xml');
  expect(b).toContain('data:image/svg+xml');
  expect(a).not.toBe(b);
  const chips = await page.locator('.tb-player .sw').evaluateAll((s) => s.map((x) => getComputedStyle(x).backgroundImage));
  expect(chips).toEqual([a, b]);
  expect(errors).toEqual([]);
});

test('word games use orange and blue for right and close letters in colour-blind mode', async ({ page }) => {
  await skipIntros(page);
  await setDisplay(page, { cb: true });
  await page.goto('./');
  const c = await page.evaluate(() => {
    const kb = document.body.appendChild(App.h('div', { class: 'kb' }, App.h('button', { class: 'hit' }, 'A'), App.h('button', { class: 'near' }, 'B')));
    const [hit, near] = Array.from(kb.children).map((b) => getComputedStyle(b).backgroundColor);
    kb.remove();
    return { hit, near };
  });
  expect(c.hit).toBe('rgb(245, 121, 58)');
  expect(c.near).toBe('rgb(133, 192, 249)');
});

test.describe('largest text on a 360 px phone', () => {
  test.use({ viewport: { width: 360, height: 740 } });
  for (const lang of ['en', 'nl']) {
    test(`home, settings and a game do not scroll sideways (${lang})`, async ({ page }) => {
      await skipIntros(page);
      await setDisplay(page, { text: 3 });
      await page.addInitScript((l) => localStorage.setItem('playdeck:lang', JSON.stringify(l)), lang);
      await page.goto('./');
      await expect(page.locator('#app .topbar')).toBeVisible();
      const wide = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(await wide(), 'home').toBeLessThanOrEqual(1);
      await page.evaluate(() => App.shell.openSettings());
      await expect(page.locator('.page [data-display="text"]')).toBeVisible();
      expect(await wide(), 'settings').toBeLessThanOrEqual(1);
      const box = await page.locator('.page-wrap').evaluate((m) => ({ over: m.scrollWidth - m.clientWidth, right: m.getBoundingClientRect().right }));
      expect(box.over, 'settings page').toBeLessThanOrEqual(1);
      expect(box.right).toBeLessThanOrEqual(360);
      // every row stays inside the page
      const rows = await page.locator('.page .settings-row').evaluateAll((rs) => rs.filter((r) => r.scrollWidth > r.clientWidth + 1).map((r) => r.textContent.slice(0, 40)));
      expect(rows).toEqual([]);
      // and a game with a score bar (its labels must not push past the edge)
      await page.goto('./#/solitaire');
      await expect(page.locator('.g-bar')).toBeVisible();
      await page.waitForTimeout(400);
      expect(await wide(), 'solitaire').toBeLessThanOrEqual(1);
    });
  }
});

// @chromium-only: the iPhone emulation has no Fullscreen API to stub (there the button works without it, see the next test)
test('the fullscreen button asks for full screen, and is only in a game @chromium-only', async ({ page }) => {
  await skipIntros(page);
  await page.addInitScript(() => {
    window.__fs = [];
    for (const k of ['fullscreenEnabled', 'webkitFullscreenEnabled']) Object.defineProperty(Document.prototype, k, { configurable: true, get: () => true });
    Element.prototype.requestFullscreen = function () { window.__fs.push(this === document.documentElement ? 'html' : this.tagName); return Promise.resolve(); };
  });
  await page.goto('./#/sudoku');
  const btn = page.locator('.game-top .fs-btn');
  await expect(btn).toBeVisible();
  await expect(btn).toHaveAttribute('aria-label', 'Full screen');
  await btn.click();
  expect(await page.evaluate(() => window.__fs)).toEqual(['html']);
  // not on the home screen
  await page.goto('./#/');
  await expect(page.locator('.fs-btn')).toHaveCount(0);
});

test('without the Fullscreen API (Safari on iPhone) full screen still gives the game the whole page', async ({ page }) => {
  await skipIntros(page);
  await page.addInitScript(() => ['fullscreenEnabled', 'webkitFullscreenEnabled'].forEach((k) => Object.defineProperty(Document.prototype, k, { configurable: true, get: () => false })));
  await page.goto('./#/sudoku');
  const fullScreen = () => gameButton(page, 'Full screen');
  await fullScreen();
  // the top bar and the score tiles step aside; the button in the corner brings them back over the game
  await expect(page.locator('html')).toHaveAttribute('data-fs', '');
  await expect(page.locator('.game-top')).toBeHidden();
  await expect(page.locator('.game-main .g-bar')).toBeHidden();
  const reveal = page.locator('.fs-reveal');
  await expect(reveal).toBeVisible();
  await expect(reveal).toHaveAttribute('aria-label', 'Show controls');
  await reveal.click();
  await expect(page.locator('.game-top')).toBeVisible();
  await expect(page.locator('.game-main .g-bar')).toBeVisible();
  // a tap on the room beside the game hides them again, a second tap shows them
  await page.mouse.click(4, 700);
  await expect(page.locator('.game-top')).toBeHidden();
  await page.mouse.click(4, 700);
  await expect(page.locator('.game-top')).toBeVisible();
  // the full screen button in the bar (on a phone in the menu behind More) leaves full screen
  await gameButton(page, 'Exit full screen', 'Full screen');
  await expect(page.locator('html')).not.toHaveAttribute('data-fs', '');
  await expect(page.locator('.game-top')).toBeVisible();
  await expect(page.locator('.game-main .g-bar')).toBeVisible();
  // Esc leaves it too, and so does leaving the game
  await fullScreen();
  await page.keyboard.press('Escape');
  await expect(page.locator('html')).not.toHaveAttribute('data-fs', '');
  await fullScreen();
  await page.goto('./#/');
  await expect(page.locator('html')).not.toHaveAttribute('data-fs', '');
  await expect(page.locator('.fs-reveal')).toBeHidden();
});

test('a phone on its side puts the board beside the rest, so the game fits without scrolling', async ({ page }) => {
  await skipIntros(page);
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('./#/sudoku');
  const stage = page.locator('.game-main > .stage');
  await expect(stage).toHaveAttribute('data-split', '');
  await expect(stage.locator(':scope > .sd[data-fit-main]')).toBeVisible();
  const box = await page.locator('.sd').boundingBox();
  expect(box.y + box.height).toBeLessThanOrEqual(390);
  // upright again: one column, as before
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(stage).not.toHaveAttribute('data-split', '');
});

test('keep screen on holds one wake lock during a game and lets go after it', async ({ page }) => {
  await skipIntros(page);
  await page.addInitScript(() => {
    window.__wake = { asked: 0, released: 0 };
    const fake = { request: () => { window.__wake.asked++; const l = new EventTarget(); l.release = () => { window.__wake.released++; return Promise.resolve(); }; return Promise.resolve(l); } };
    Object.defineProperty(Navigator.prototype, 'wakeLock', { configurable: true, get: () => fake });
  });
  await setDisplay(page, { wake: true });
  await page.goto('./#/sudoku');
  await expect.poll(() => page.evaluate(() => window.__wake.asked)).toBe(1);
  expect(await page.evaluate(() => App.wake.active())).toBe(true);
  // a restart keeps the same lock
  await page.locator('.game-top .tb-restart').click(); // free play: labelled "New round"
  await page.waitForTimeout(50);
  expect(await page.evaluate(() => window.__wake)).toEqual({ asked: 1, released: 0 });
  await page.locator('.game-top .icon-btn[aria-label="Back"]').click();
  await expect.poll(() => page.evaluate(() => window.__wake.released)).toBe(1);
  expect(await page.evaluate(() => App.wake.held())).toBe(false);

  // off: no lock in a game
  await page.evaluate(() => App.display.set({ wake: false }));
  await page.evaluate(() => App.shell.go('#/sudoku'));
  await expect(page.locator('.game-top')).toBeVisible();
  await page.waitForTimeout(100);
  expect(await page.evaluate(() => window.__wake.asked)).toBe(1);
});

test('the keep-screen-on button in a game toggles the setting and the lock', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.setViewportSize({ width: 1000, height: 800 });
  await page.addInitScript(() => {
    window.__wake = { asked: 0, released: 0 };
    const fake = { request: () => { window.__wake.asked++; const l = new EventTarget(); l.release = () => { window.__wake.released++; return Promise.resolve(); }; return Promise.resolve(l); } };
    Object.defineProperty(Navigator.prototype, 'wakeLock', { configurable: true, get: () => fake });
  });
  await page.goto('./#/sudoku');
  const btn = page.locator('.game-top .wake-btn');
  await expect(btn).toBeVisible();
  await expect(btn).toHaveAttribute('aria-pressed', 'false');
  await btn.click();
  await expect(btn).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => page.evaluate(() => window.__wake.asked)).toBe(1);
  expect(await page.evaluate(() => App.display.get().wake)).toBe(true);
  await btn.click();
  await expect(btn).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(() => page.evaluate(() => window.__wake.released)).toBe(1);
  expect(await page.evaluate(() => App.display.get().wake)).toBe(false);

  // the game's Settings dialog has both buttons too (on phones the top bar has no room for this one)
  await page.locator('.game-top .icon-btn[aria-label="Game settings"]').click();
  const wk = page.locator('.modal .gs-display .gd-wake');
  await expect(wk).toHaveAttribute('aria-pressed', 'false');
  await wk.click();
  await expect(wk).toHaveAttribute('aria-pressed', 'true');
  await expect(btn).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => page.evaluate(() => window.__wake.asked)).toBe(2);
  expect(errors).toEqual([]);
});

test('on a phone the top bar of a game keeps the playing buttons and puts the rest behind More', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('./#/sudoku');
  const bar = page.locator('.game-top');
  const restart = bar.locator('.tb-restart');
  await expect(restart).toBeVisible();
  expect((await restart.boundingBox()).width).toBeGreaterThanOrEqual(42); // a full tap target
  for (const name of ['How to play', 'Game settings', 'Full screen']) await expect(bar.getByRole('button', { name, exact: true })).toBeHidden();
  await bar.locator('.tb-more').click();
  const menu = page.locator('.modal.game-menu');
  await expect(menu.locator('.gm-help')).toBeVisible();
  await expect(menu.locator('.gm-settings')).toBeVisible();
  await expect(menu.locator('.gd-fs')).toBeVisible();
  await menu.locator('.gm-help').click();
  await expect(menu).toHaveCount(0);
  await expect(page.locator('.modal h2', { hasText: 'Sudoku' })).toBeVisible();
  await page.keyboard.press('Escape');
  // a wide screen shows them all, and no More
  await page.setViewportSize({ width: 1000, height: 800 });
  await expect(bar.locator('.tb-more')).toBeHidden();
  await expect(bar.getByRole('button', { name: 'How to play', exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test('no keep-screen-on button where the browser has no wake lock', async ({ page }) => {
  await skipIntros(page);
  await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'wakeLock', { configurable: true, get: () => undefined }));
  await page.goto('./#/sudoku');
  await expect(page.locator('.game-top .icon-btn[aria-label="Back"]')).toBeVisible();
  await expect(page.locator('.wake-btn')).toHaveCount(0);
  await page.evaluate(() => App.shell.openSettings());
  await expect(page.locator('.page [data-display="cb"]')).toBeVisible();
  await expect(page.locator('.page [data-display="wake"]')).toHaveCount(0);
});

test('high contrast looks right in light and dark', async ({ page }) => {
  await skipIntros(page);
  await setDisplay(page, { contrast: true });
  for (const scheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto('./');
    await expect(page.locator('#app .topbar')).toBeVisible();
    const c = await page.evaluate(() => {
      const rgb = (s) => s.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number);
      const lum = (s) => { const [r, g, b] = rgb(s).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      const probe = document.body.appendChild(App.h('span', { style: { color: 'var(--muted)', background: 'var(--surface)' } }, 'x'));
      const cs = getComputedStyle(probe), bg = getComputedStyle(document.body).backgroundColor;
      const a = lum(cs.color), b = lum(cs.backgroundColor.startsWith('rgba(0, 0, 0, 0)') ? bg : cs.backgroundColor);
      probe.remove();
      return { ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05), theme: document.documentElement.dataset.theme || '' };
    });
    expect(c.theme).toBe(scheme);
    expect(c.ratio, scheme).toBeGreaterThanOrEqual(7); // WCAG AAA for the muted text
  }
});

test('in full screen Spiral Bounce fills the whole screen, in the shape of the screen', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto('./#/spiral-bounce');
  const cv = page.locator('.sb-wrap canvas');
  await expect(cv).toBeVisible();
  const ratio = () => cv.evaluate((c) => c.width / c.height);
  expect(await ratio()).toBeCloseTo(360 / 560, 2);
  await gameButton(page, 'Full screen');
  await expect(page.locator('html')).toHaveAttribute('data-fs', '');
  // edge to edge, no room above or below, and the scene drawn for that shape (not stretched)
  await expect.poll(() => cv.evaluate((c) => { const r = c.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round).join(); })).toBe('0,0,393,852');
  await expect.poll(ratio).toBeCloseTo(393 / 852, 2);
  await expect(page.locator('.sb-hint')).toBeHidden();
  if (process.env.SB_SHOT) await page.screenshot({ path: process.env.SB_SHOT });
  // and out of full screen (through the controls) the card as before
  await page.locator('.fs-reveal').click();
  await gameButton(page, 'Exit full screen', 'Full screen');
  await expect(page.locator('html')).not.toHaveAttribute('data-fs', '');
  await expect.poll(ratio).toBeCloseTo(360 / 560, 2);
  expect(errors).toEqual([]);
});

test('in full screen a canvas game fills the screen, its background carried on to the edges', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto('./#/cloud-jumper');
  const wrap = page.locator('.cj-wrap'), cv = wrap.locator('> canvas:not(.edge-bg)');
  await expect(cv).toBeVisible();
  const box = (l) => l.evaluate((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round).join(); });
  const card = await box(cv);
  await gameButton(page, 'Full screen');
  await expect(page.locator('html')).toHaveAttribute('data-fs', '');
  // the whole screen (on a phone, above its tilt switch), the scene as large as fits in the middle of it, in its own
  // shape (360 × 560); no hint below it
  await expect.poll(() => wrap.evaluate((w) => {
    const r = w.getBoundingClientRect(), c = w.querySelector(':scope > canvas:not(.edge-bg)').getBoundingClientRect();
    const near = (x, y) => Math.abs(x - y) <= 1;
    return near(r.left, 0) && near(r.top, 0) && near(r.width, 393) && r.height > 790 && near(c.width, 393)
      && near(c.height, 393 * 560 / 360) && near(c.top - r.top, r.bottom - c.bottom);
  })).toBe(true);
  await expect(page.locator('.cj-hint')).toBeHidden();
  // above and below the scene its sky and its grass, not the page
  const edge = wrap.locator('> .edge-bg');
  await expect(edge).toHaveCount(1);
  await page.mouse.click(196, 500);
  await expect.poll(() => edge.evaluate((c) => {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, at = (y) => { const i = (y * c.width + 5) * 4; return d[i + 3] === 255 && d[i + 2] > d[i]; };
    const g = (y) => { const i = (y * c.width + 5) * 4; return d[i + 3] === 255 && d[i + 1] > d[i] && d[i + 1] > d[i + 2]; };
    return at(2) && g(c.height - 3); // blue at the top, green at the bottom
  })).toBe(true);
  // and out of full screen the card as before
  await page.locator('.fs-reveal').click();
  await gameButton(page, 'Exit full screen', 'Full screen');
  await expect(page.locator('html')).not.toHaveAttribute('data-fs', '');
  await expect(edge).toHaveCount(0);
  await expect.poll(() => box(cv)).toBe(card);
  expect(errors).toEqual([]);
});

test('in full screen on its side a game keeps the same calm margin above and below, without scrolling', async ({ page }) => {
  await skipIntros(page);
  // full screen in the page (as on iPhone): a browser in real full screen can't be resized
  await page.context().addInitScript(() => ['fullscreenEnabled', 'webkitFullscreenEnabled'].forEach((k) => Object.defineProperty(Document.prototype, k, { configurable: true, get: () => false })));
  // a phone on its side (the board beside the rest), a laptop with the board beside the rest, and one in one column;
  // each in a page of its own
  for (const [w, h, id] of [[844, 390, 'sudoku'], [1280, 720, 'codebreaker'], [1280, 720, 'sudoku']]) {
    const p = await page.context().newPage();
    const errors = watchErrors(p);
    await p.setViewportSize({ width: w, height: h });
    await p.goto('./#/' + id);
    await expect(p.locator('.game-main > .stage')).toBeVisible();
    await p.evaluate(() => App.fullscreen.enter());
    await expect(p.locator('html')).toHaveAttribute('data-fs', '');
    await expect.poll(() => p.evaluate(() => {
      const st = document.querySelector('.game-main > .stage');
      let top = Infinity, bot = -Infinity;
      for (const e of st.children) {
        const r = e.getBoundingClientRect();
        if (r.width && r.height && getComputedStyle(e).position !== 'fixed') { top = Math.min(top, r.top); bot = Math.max(bot, r.bottom); }
      }
      const below = innerHeight - bot, scroll = document.scrollingElement.scrollHeight - innerHeight;
      return top >= 14 && below >= 14 && scroll <= 0 && Math.abs(top - below) <= 24;
    }), `${id} at ${w}×${h}`).toBe(true);
    expect(errors).toEqual([]);
    await p.close();
  }
});
