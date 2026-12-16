import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync, cpSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stubVotes, watchErrors } from './helpers.mjs';

const repo = fileURLToPath(new URL('..', import.meta.url));
const SKIP = new Set(['node_modules', '.git', 'dist', 'test-results', 'playwright-report', '.infaris']);

test.describe('Game Studio & Playdeck Harness', () => {
  test('studio opens, runs Playdeck.game() template live, wraps HTML and installs into Community games', async ({ page }) => {
    const errors = watchErrors(page);
    await page.context().routeWebSocket(/\/realtime\/v1\/websocket/, () => {});
    await stubVotes(page);
    await page.addInitScript(() => { try { localStorage.setItem('playdeck:filter', '"all"'); } catch { /* sandboxed frame */ } });
    await page.goto('./#/studio');

    await expect(page.locator('.st-code')).toBeVisible();
    await expect(page.locator('.st-checks')).toContainText('Playdeck harness valid');
    await expect(page.locator('.st-log')).toContainText('Game started inside Playdeck harness');

    // Live preview iframe runs Playdeck.game() harness with Start screen & Play button
    const frame = page.frameLocator('iframe.st-frame');
    await expect(frame.getByRole('button', { name: 'Play' })).toBeVisible();
    await frame.getByRole('button', { name: 'Play' }).click();
    await expect(frame.locator('canvas')).toBeVisible();

    // Wrap a plain standalone HTML game with the Playdeck Harness right in the app
    await page.locator('.st-tpl.wrap-card').click();
    const modal = page.locator('.modal');
    await expect(modal).toBeVisible();
    await modal.locator('.st-wrap-area').fill('<!doctype html><html><body><button id="win-btn" onclick="window.playdeck.score(42);window.playdeck.gameOver({win:true,score:42})">Win Now</button></body></html>');
    await modal.getByRole('button', { name: 'Wrap & run' }).click();

    await expect(page.locator('.st-code')).toHaveValue(/Playdeck\.wrapHtml\(/);
    await expect(frame.locator('#win-btn')).toBeVisible();
    await frame.locator('#win-btn').click();
    await expect(page.locator('.st-log')).toContainText('WIN · score 42');

    // Install & Play directly into Playdeck's Community games
    await page.locator('.topbar').getByRole('button', { name: 'Install & Play' }).click();
    await expect(page).toHaveURL(/#\/pack\//);
    await expect(page.frameLocator('iframe.pack-frame').locator('#win-btn')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('CLI wrap-game.mjs and new-game.mjs --arcade / --pack work and pass validation @local @chromium-only', () => {
    const dir = mkdtempSync(join(tmpdir(), 'playdeck-harness-cli-'));
    try {
      cpSync(repo, dir, { recursive: true, filter: (src) => !SKIP.has(relative(repo, src).split(/[\\/]/)[0]) });
      // 1. Arcade harness core game passes tools/check.mjs
      execFileSync(process.execPath, ['tools/new-game.mjs', 'star-test', 'Star Test', 'arcade', '--arcade', '--by', 'test-user'], { cwd: dir, stdio: 'pipe' });
      const checkOut = execFileSync(process.execPath, ['tools/check.mjs'], { cwd: dir, encoding: 'utf8' });
      expect(checkOut).toContain('ok ·');

      // 2. --pack creates and builds a valid community pack
      execFileSync(process.execPath, ['tools/new-game.mjs', 'pack-test', 'Pack Test', 'arcade', '--pack', '--by', 'test-user'], { cwd: dir, stdio: 'pipe' });
      expect(existsSync(join(dir, 'packs/pack-test/dist/pack-test.pack.json'))).toBe(true);

      // 3. wrap-game.mjs wraps a plain HTML file into a validated .pack.json
      const rawHtml = join(dir, 'sample.html');
      writeFileSync(rawHtml, '<!doctype html><html><body><button onclick="window.playdeck.gameOver({win:true,score:9})">Go</button></body></html>');
      execFileSync(process.execPath, ['tools/wrap-game.mjs', rawHtml, 'wrapped-test', 'Wrapped Test', 'arcade', '--by', 'test-user'], { cwd: dir, stdio: 'pipe' });
      expect(existsSync(join(dir, 'packs/wrapped-test/dist/wrapped-test.pack.json'))).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    }
  });
});
