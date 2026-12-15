import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros, loadGames, gameButton } from './helpers.mjs';

/* Keyboard and game controller (js/core/input.js, js/shell/controls.js): games played purely with keys, a simulated
   controller (navigator.getGamepads replaced in an init script) and the Controls section in the help. */

/** A fake standard controller: window.__pad.press(name) / .release(name) / .tap(name). */
async function fakePad(page) {
  await page.addInitScript(() => {
    const IDX = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, Select: 8, Start: 9, Up: 12, Down: 13, Left: 14, Right: 15 };
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }));
    const pad = { id: 'Test controller (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons, timestamp: 0 };
    let on = false, waiting = [];
    // the app polls getGamepads() once per animation frame: every read wakes the taps that wait for one
    Object.defineProperty(navigator, 'getGamepads', { value: () => { const w = waiting; waiting = []; setTimeout(() => w.forEach((r) => r())); return [on ? pad : null, null, null, null]; }, configurable: true });
    const read = () => new Promise((r) => { const t = setTimeout(r, 3000); waiting.push(() => { clearTimeout(t); r(); }); });
    const set = (name, v) => { buttons[IDX[name]] = { pressed: v, touched: v, value: v ? 1 : 0 }; pad.timestamp++; };
    window.__pad = {
      connect() { on = true; window.dispatchEvent(new Event('gamepadconnected')); },
      press: (n) => set(n, true),
      release: (n) => set(n, false),
      // pressed until the app has read the controller once, released until it has read it again: one press, however
      // slow the test machine is between frames, and never long enough for a held direction to repeat (380 ms)
      async tap(n) {
        set(n, true);
        await read();
        set(n, false);
        await read();
      },
    };
  });
}

async function open(page, route) {
  await skipIntros(page);
  await page.goto('./' + route);
}

test('tic-tac-toe is played with the keyboard only', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, '#/tic-tac-toe');
  await page.evaluate(() => {
    App.shell.unmount();
    App.shell.mount(App.byId['tic-tac-toe'], document.getElementById('app'), { mode: 'local', players: [{ name: 'Ann', avatar: '🙂', local: true }, { name: 'Bob', avatar: '😎', local: true }] });
  });
  const cells = page.locator('.ttt button');
  await expect(cells).toHaveCount(9);
  const k = (key) => page.keyboard.press(key);
  // first key shows the ring on the first square, Enter places there
  await k('ArrowRight');
  await expect(page.locator('.kb-ring')).toBeVisible();
  await k('Enter'); // X on 0
  await k('ArrowDown'); await k('Enter'); // O on 3
  await k('ArrowUp'); await k('ArrowRight'); await k('Enter'); // X on 1
  await k('ArrowDown'); await k('Enter'); // O on 4
  await k('ArrowUp'); await k('ArrowRight'); await k(' '); // X on 2: three in a row
  await expect(cells.nth(0).locator('svg')).toHaveCount(1);
  await expect(cells.nth(3).locator('svg')).toHaveCount(1);
  await expect(page.locator('.ttt .win')).toHaveCount(3);
  expect(errors).toEqual([]);
});

test('minesweeper opens a cell and flags with the keyboard', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, '#/minesweeper');
  await page.locator('.ms > button').first().waitFor();
  await expect(page.locator('.ms > button.open')).toHaveCount(0);
  await page.keyboard.press('ArrowRight'); // the cursor appears in the middle
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('f'); // flag it
  await expect(page.locator('.ms > button.flag')).toHaveCount(1);
  await page.keyboard.press('f'); // and take the flag off again
  await expect(page.locator('.ms > button.flag')).toHaveCount(0);
  await page.keyboard.press('Enter'); // the first cell is always safe
  await expect(page.locator('.ms > button.open').first()).toBeVisible();
  expect(errors).toEqual([]);
});

test('sudoku fills a cell with the keyboard', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, '#/sudoku');
  await page.locator('.sd > div').first().waitFor();
  // find an empty cell and its solution, walk there with the arrow keys and type it
  const info = await page.evaluate(() => {
    const cells = [...document.querySelectorAll('.sd > div')];
    return { n: cells.length, empty: cells.findIndex((c) => !c.textContent.trim()) };
  });
  expect(info.empty).toBeGreaterThanOrEqual(0);
  const N = Math.round(Math.sqrt(info.n));
  await page.locator('.sd > div').first().click();
  for (let i = 0; i < Math.floor(info.empty / N); i++) await page.keyboard.press('ArrowDown');
  for (let i = 0; i < info.empty % N; i++) await page.keyboard.press('ArrowRight');
  await page.keyboard.press('5');
  await expect(page.locator('.sd > div').nth(info.empty)).not.toHaveText('');
  expect(errors).toEqual([]);
});

test('snake starts and steers with the keyboard', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, '#/snake');
  await page.locator('.game-main canvas').first().waitFor();
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(400);
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(400);
  expect(errors).toEqual([]);
});

test('Escape in a game opens the game menu, Escape again closes it', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, '#/lights-out');
  await page.locator('.game-main .stage').waitFor();
  await page.waitForTimeout(300);
  await page.keyboard.press('Escape');
  const menu = page.locator('.modal', { hasText: 'Game menu' });
  await expect(menu).toBeVisible();
  await expect(menu.getByRole('button', { name: 'Leave game' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('a late redraw of the home screen keeps the focus and the ring', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, '#/');
  await page.locator('#app .topbar').waitFor();
  const before = await page.evaluate(() => { App.input.nav('down'); return document.activeElement.outerHTML.slice(0, 80); });
  await expect(page.locator('.kb-ring')).toBeVisible();
  // what the suggestions, the sticker book and your own games do once their file is in
  await page.evaluate(() => App.shell.render());
  await expect(page.locator('.kb-ring')).toBeVisible();
  expect(await page.evaluate(() => document.activeElement.outerHTML.slice(0, 80))).toBe(before);
  expect(errors).toEqual([]);
});

test('a controller moves the focus, presses buttons and plays a grid game', async ({ page }) => {
  const errors = watchErrors(page);
  await fakePad(page);
  await open(page, '#/');
  await page.locator('#app .topbar').waitFor();
  await page.evaluate(() => window.__pad.connect());
  // home screen: the d-pad moves the real focus and shows the ring
  await page.evaluate(() => window.__pad.tap('Down'));
  await expect(page.locator('.kb-ring')).toBeVisible();
  const first = await page.evaluate(() => document.activeElement && document.activeElement !== document.body);
  expect(first).toBe(true);
  const a = await page.evaluate(() => document.activeElement.outerHTML.slice(0, 80));
  await page.evaluate(() => window.__pad.tap('Down'));
  const b = await page.evaluate(() => document.activeElement.outerHTML.slice(0, 80));
  expect(b).not.toBe(a);

  // a grid game: d-pad + A place a piece
  await page.goto('./#/tic-tac-toe');
  // only the hash changes: the route loads the game file first and then mounts it itself. Wait for that mount,
  // or it lands after ours and replaces the local game below (on a slow machine, under the d-pad presses)
  await page.waitForFunction(() => { const c = App.shell.current(); return !!c && c.game.id === 'tic-tac-toe'; });
  await page.evaluate(() => {
    window.__pad.connect();
    App.shell.unmount();
    App.shell.mount(App.byId['tic-tac-toe'], document.getElementById('app'), { mode: 'local', players: [{ name: 'Ann', avatar: '🙂', local: true }, { name: 'Bob', avatar: '😎', local: true }] });
  });
  const cells = page.locator('.ttt button');
  await expect(cells).toHaveCount(9);
  await page.evaluate(() => window.__pad.tap('Right')); // shows where you are (square 1)
  await page.evaluate(() => window.__pad.tap('Right')); // square 2
  await page.evaluate(() => window.__pad.tap('A'));
  await expect(cells.nth(1).locator('svg')).toHaveCount(1);
  await expect(cells.nth(0).locator('svg')).toHaveCount(0);

  // Start opens the game menu; B closes it
  await page.evaluate(() => window.__pad.tap('Start'));
  const menu = page.locator('.modal', { hasText: 'Game menu' });
  await expect(menu).toBeVisible();
  await page.evaluate(() => window.__pad.tap('B'));
  await expect(menu).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('the help shows the controls of a game with keys and controller buttons', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, '#/tic-tac-toe');
  await gameButton(page, 'How to play');
  const ctl = page.locator('.modal .ctl-help');
  await expect(ctl).toContainText('Controls');
  // one tab per device; the help opens on the one in use (Touch on a phone), each shows only its own controls
  await ctl.getByRole('tab', { name: 'Keyboard' }).click();
  await expect(ctl.locator('kbd').first()).toBeVisible();
  await expect(ctl).toContainText('Place your piece');
  await expect(ctl).toContainText('Game menu');
  await ctl.getByRole('tab', { name: 'Controller' }).click();
  await expect(ctl.locator('kbd')).toHaveCount(0);
  await expect(ctl.locator('.ctl-pad').first()).toBeVisible();
  await ctl.getByRole('tab', { name: 'Touch' }).click();
  await expect(ctl).toContainText('Tap a square');
  await expect(ctl).not.toContainText('Game menu');
  expect(errors).toEqual([]);
});

test('controls in the contract are validated', async ({ page }) => {
  await open(page, '#/');
  await loadGames(page, ['tic-tac-toe']);
  const res = await page.evaluate(() => ({
    ok: App.controlsErrors([{ keys: 'F', pad: 'X', do: 'Flag' }]),
    bad: App.controlsErrors([{ keys: 'F', pad: 'Q' }, 'x']),
    map: App.input.padMapOf([{ keys: ['F', 'Space'], pad: 'X', do: 'Flag' }, { keys: 'Arrows', pad: 'dpad', do: 'Move' }, { keys: ['Q', 'E'], pad: ['LT', 'RT'], do: 'Turn' }]),
    all: App.games.flatMap((g) => (g.controls ? App.controlsErrors(g.controls).map((e) => g.id + ': ' + e) : [])),
  }));
  expect(res.ok).toEqual([]);
  expect(res.bad.length).toBeGreaterThanOrEqual(3);
  expect(res.map).toEqual({ X: 'f', LT: 'q', RT: 'e' });
  expect(res.all).toEqual([]);
});

test('a game that uses Escape itself keeps it (chess drops the piece, no game menu)', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, '#/chess');
  await page.evaluate(() => {
    App.shell.unmount();
    App.shell.mount(App.byId.chess, document.getElementById('app'), { mode: 'local', players: [{ name: 'Ann', avatar: '🙂', local: true }, { name: 'Bob', avatar: '😎', local: true }] });
  });
  await page.locator('.ch-sq').nth(52).focus(); // the white pawn on e2
  await page.keyboard.press('Enter');
  await expect(page.locator('.ch-sq.can')).not.toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.locator('.modal-bg')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.locator('.modal-bg')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('scrap climb starts and steers with the keyboard', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, '#/scrap-climb');
  await expect(page.locator('.sc-wrap .overlay')).toBeVisible();
  await page.keyboard.press(' ');
  await expect(page.locator('.sc-wrap .overlay')).toHaveCount(0);
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(300);
  await page.keyboard.up('ArrowRight');
  expect(errors).toEqual([]);
});

test('a controller plays sudoku: RT picks a digit, A writes it, LB undoes it', async ({ page }) => {
  const errors = watchErrors(page);
  await fakePad(page);
  await open(page, '#/sudoku');
  await page.locator('.sd > div').first().waitFor();
  await page.evaluate(() => window.__pad.connect());
  const empty = await page.evaluate(() => [...document.querySelectorAll('.sd > div')].findIndex((c) => !c.textContent.trim()));
  expect(empty).toBeGreaterThanOrEqual(0);
  await page.locator('.sd > div').nth(empty).click();
  await page.evaluate(() => window.__pad.tap('RT')); // the pen moves from 1 to 2
  await expect(page.locator('.pad button.pen')).toHaveCount(1);
  await page.evaluate(() => window.__pad.tap('A'));
  await expect(page.locator('.sd > div').nth(empty)).toContainText('2');
  await page.evaluate(() => window.__pad.tap('LB')); // Undo, through the game's Undo button
  await expect(page.locator('.sd > div').nth(empty)).toHaveText('');
  expect(errors).toEqual([]);
});

test('a controller flags in minesweeper with X (its controls map X to F)', async ({ page }) => {
  const errors = watchErrors(page);
  await fakePad(page);
  await open(page, '#/minesweeper');
  await page.locator('.ms > button').first().waitFor();
  await page.evaluate(() => window.__pad.connect());
  await page.evaluate(() => window.__pad.tap('Right'));
  await page.evaluate(() => window.__pad.tap('X'));
  await expect(page.locator('.ms > button.flag')).toHaveCount(1);
  await page.evaluate(() => window.__pad.tap('X'));
  await expect(page.locator('.ms > button.flag')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('lights out is played with the keyboard: the grid helper presses the square', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, '#/lights-out');
  await page.locator('.lo > button').first().waitFor();
  await page.waitForTimeout(200);
  const lit = () => page.evaluate(() => [...document.querySelectorAll('.lo > button')].map((b) => b.className).join(','));
  await page.keyboard.press('ArrowRight'); // shows the ring on the first square
  await expect(page.locator('.kb-ring')).toBeVisible();
  const before = await lit();
  await page.keyboard.press('Enter');
  await expect.poll(lit).not.toBe(before);
  expect(errors).toEqual([]);
});
