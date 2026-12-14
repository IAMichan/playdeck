/* tools/new-game.mjs: every template gives a game that passes tools/check.mjs and really plays.
   The games are generated in a temporary copy of the repository, served by its own tools/serve.mjs, so this checkout
   stays untouched. The wizard (npm run new-game) uses the same templates. */
import { test, expect } from '@playwright/test';
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:net';
import { stubVotes, watchErrors } from './helpers.mjs';

const repo = fileURLToPath(new URL('..', import.meta.url));
const SKIP = new Set(['node_modules', '.git', 'dist', 'test-results', 'playwright-report', '.infaris']);
const GAMES = [
  { id: 'nt-solo', name: 'Nt Solo', cat: 'arcade', flags: [] },
  { id: 'nt-party', name: 'Nt Party', cat: 'logic', flags: ['--multiplayer'] },
  { id: 'nt-board', name: 'Nt Board', cat: 'board', flags: ['--board'] },
];
/** A port nothing listens on, so the copy never shares one with another checkout's server. */
const freePort = () => new Promise((resolve, reject) => {
  const srv = createServer().once('error', reject).listen(0, () => { const { port } = srv.address(); srv.close(() => resolve(port)); });
});

test.describe('new-game templates @local @chromium-only', () => {
  test.describe.configure({ mode: 'serial' });
  let dir, server, base;

  test.beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), 'playdeck-new-game-'));
    cpSync(repo, dir, { recursive: true, filter: (src) => !SKIP.has(relative(repo, src).split(/[\\/]/)[0]) });
    for (const g of GAMES) execFileSync(process.execPath, ['tools/new-game.mjs', g.id, g.name, g.cat, ...g.flags, '--by', 'test-user'], { cwd: dir, stdio: 'pipe' });
    const port = await freePort();
    base = `http://localhost:${port}/`;
    server = spawn(process.execPath, ['tools/serve.mjs', String(port)], { cwd: dir, stdio: 'ignore' });
    for (let i = 0; i < 50; i++) {
      try { if ((await (await fetch(base + 'js/games/registry.js')).text()).includes("'nt-board'")) return; } catch { /* not up yet */ }
      await new Promise((r) => setTimeout(r, 100));
    }
    throw new Error('tools/serve.mjs did not start in the copy');
  });

  test.afterAll(async () => {
    // Windows keeps the folder locked while the server process still runs in it (EBUSY): wait until it has gone
    if (server && server.exitCode === null && server.signalCode === null) {
      const gone = new Promise((resolve) => server.once('exit', resolve));
      server.kill();
      await gone;
    }
    if (dir) rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  });

  test('the generated games pass tools/check.mjs and are in README.md', () => {
    const out = execFileSync(process.execPath, ['tools/check.mjs'], { cwd: dir, encoding: 'utf8' });
    expect(out).toContain('ok ·');
    const readme = readFileSync(join(dir, 'README.md'), 'utf8');
    for (const g of GAMES) expect(readme).toContain(`| [${g.name}](js/games/${g.id}.js) |`);
    const registry = readFileSync(join(dir, 'js/games/registry.js'), 'utf8');
    for (const g of GAMES) expect(registry).toContain(`'${g.id}',`);
  });

  /** Opens a generated game without its first-play introduction. */
  async function open(page, route) {
    await page.context().routeWebSocket(/\/realtime\/v1\/websocket/, () => {});
    await stubVotes(page);
    await page.addInitScript((ids) => ids.forEach((id) => localStorage.setItem('playdeck:seen:' + id, 'true')), GAMES.map((g) => g.id));
    await page.goto(base); // like a returning player: the app first, then the game
    await page.goto(base + route);
  }

  test('the solo template plays to the end', async ({ page }) => {
    const errors = watchErrors(page);
    await open(page, '#/nt-solo');
    const btn = page.locator('.nt-solo-btn');
    await expect(btn).toBeVisible();
    const won = page.getByText('You won!');
    for (let i = 0; i < 10 && !(await won.isVisible()); i++) await btn.click({ timeout: 1000 }).catch(() => {});
    await expect(won).toBeVisible(); // the end screen
    expect(errors).toEqual([]);
  });

  test('the multiplayer template shows its lobby', async ({ page }) => {
    const errors = watchErrors(page);
    await open(page, '#/nt-party');
    await expect(page.getByRole('heading', { name: 'Host a game' })).toBeVisible(); // the room component of ctx.multiplayer
    expect(errors).toEqual([]);
  });

  test('the board template plays a whole game against the computer', async ({ page }) => {
    const errors = watchErrors(page);
    await open(page, '#/nt-board/level/1');
    const cells = page.locator('.nt-board-cell');
    await expect(cells).toHaveCount(9);
    const owned = () => cells.evaluateAll((els) => els.filter((e) => e.textContent).length);
    for (let i = 0; i < 20 && (await owned()) < 9; i++) {
      const free = page.locator('.nt-board-cell:not([disabled])');
      if (await free.count()) await free.first().click({ timeout: 1000 }).catch(() => {});
      await page.waitForTimeout(300);
    }
    expect(await owned()).toBe(9); // you and the computer filled the board
    expect(errors).toEqual([]);
  });
});
