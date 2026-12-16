import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { buildPack } from '../tools/pack.mjs';
import { stubVotes, watchErrors } from './helpers.mjs';

/* Replays of games that run in a sandboxed frame: a community game (js/packs/ui.js) and a game made with AI
   (js/builder/studio.js). The app sends the frame a recorder (js/core/clip.js, frameRecorder) that posts its page back;
   the replay shows it in clip-view.html, another sandboxed frame, cleaned. With the camera and microphone on, those
   are in it too. Chromium's fake camera and microphone stand in for real ones (@chromium-only). */

test.use({ serviceWorkers: 'block', launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] }, permissions: ['camera', 'microphone'] });

const built = buildPack('example-dice');
if (!built.pack) throw new Error('packs/example-dice does not build: ' + built.errors.join('; '));
const PACK = { name: 'example-dice.pack.json', mimeType: 'application/json', buffer: Buffer.from(built.text) };

/** Not skipIntros(): its init script would also run inside the sandboxed frames, where localStorage throws. A
    returning player, by default with the camera and microphone on in Settings, and the Realtime stub. */
async function setup(page, media = true) {
  await page.context().routeWebSocket(/\/realtime\/v1\/websocket/, () => {});
  await stubVotes(page);
  await page.addInitScript((on) => {
    try {
      localStorage.setItem('playdeck:filter', '"all"');
      localStorage.setItem('playdeck:clip:cam', String(on));
      localStorage.setItem('playdeck:clip:mic', String(on));
    } catch { /* a sandboxed frame */ }
  }, media);
}
async function installPack(page) {
  await page.goto('/#/packs');
  await page.waitForFunction(() => !!(window.App && App.store));
  await page.locator('input.pack-file').setInputFiles(PACK);
  await page.locator('.pack-consent').getByRole('button', { name: 'Install' }).click();
}
async function playPig(page) {
  const frame = page.frameLocator('iframe.pack-frame');
  const roll = frame.getByRole('button', { name: 'Roll' }), hold = frame.getByRole('button', { name: 'Hold' });
  await expect(roll).toBeVisible();
  await page.waitForTimeout(600);
  const end = page.locator('.pack-end');
  for (let i = 0, rolls = 0; i < 120 && !(await end.isVisible()); i++) {
    if (await roll.isDisabled()) { await page.waitForTimeout(50); continue; }
    await roll.click();
    if (++rolls % 3 === 0 && !(await end.isVisible()) && (await hold.isEnabled())) await hold.click();
  }
  await expect(end).toBeVisible();
  await page.waitForFunction(() => App.clips.list().some((c) => c.size > 0), null, { timeout: 10000 });
  return end;
}
const loadBody = (page, id) => page.evaluate((x) => App.clips.load(x).then((c) => ({ body: c.body, av: c.av ? c.av.size : 0, videos: c.videos.map((v) => (v ? v.size : 0)) })), id);

test('a community game: its screen, taps, camera and microphone in the replay, shown in a sandboxed frame @chromium-only', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'a fake camera is available in Chromium');
  await setup(page);
  const errors = watchErrors(page);
  await installPack(page);
  await expect(page.locator('.clip-rec')).toBeVisible();
  await expect(page.locator('.clip-rec video')).toHaveCount(1);
  const end = await playPig(page);
  const meta = await page.evaluate(() => App.clips.list()[0]);
  expect(meta).toMatchObject({ g: 'pack:example-dice', x: 1, n: 'Pig Dice', go: '#/pack/example-dice', cam: true });
  const { body, av } = await loadBody(page, meta.id);
  expect(body.ns).toBeUndefined();
  expect(body.fr).toBe(1);
  expect(body.f.length).toBeGreaterThan(3);
  expect(body.f.some((f) => f[1].includes('Roll'))).toBe(true);
  expect(body.f.every((f) => !/<script/i.test(f[1]))).toBe(true); // the pack's own script is left out
  expect(body.c.length).toBeGreaterThan(0);
  expect(body.c.some((c) => c[1].includes('.pig'))).toBe(true); // the styles the pack added
  expect(body.w).toBeGreaterThan(100);
  expect(body.i.filter((e) => e[1] === 'd').length).toBeGreaterThan(2); // the taps on Roll, inside the frame
  expect(body.a).toMatchObject({ cam: true, mic: true });
  expect(av).toBeGreaterThan(1000);

  await end.getByRole('button', { name: 'Watch replay' }).click();
  await expect(page).toHaveURL(new RegExp('#/replay/clip/' + meta.id));
  // the screen plays in its own sandboxed frame, never in the app's page
  const view = page.frameLocator('iframe.rp-fview');
  await expect(page.locator('iframe.rp-fview')).toHaveAttribute('sandbox', 'allow-scripts');
  await expect(view.getByText('Roll')).toBeVisible();
  await expect(page.locator('.rp-clip')).toHaveCount(0);
  await expect(page.locator('.rp-wrap')).toHaveAttribute('data-view', 'both');
  await expect(page.locator('.rp-view')).toHaveCount(3);
  await expect(page.locator('.rp-wrap video.rp-cam')).toBeVisible();
  await expect.poll(() => page.evaluate(() => +document.querySelector('.rp-player').dataset.time || 0), { timeout: 8000 }).toBeGreaterThan(300);
  await expect(page.getByRole('button', { name: 'Play Pig Dice' })).toBeVisible();
  // in the list, with its own name
  await page.goto('/#/replay');
  await expect(page.locator('.rp-item')).toHaveCount(1);
  await expect(page.locator('.rp-item')).toContainText('Pig Dice');
  // leaving the game stopped the camera
  expect(await page.evaluate(() => document.querySelectorAll('.clip-rec').length)).toBe(0);
  expect(errors).toEqual([]);
});

test('a community game without camera or microphone: its screen is recorded all the same @chromium-only', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'the same in every browser; once is enough');
  await setup(page, false);
  const errors = watchErrors(page);
  await installPack(page);
  const end = await playPig(page);
  await expect(page.locator('.clip-rec')).toHaveCount(0); // nothing records the player
  const meta = await page.evaluate(() => App.clips.list()[0]);
  expect(meta.cam).toBeUndefined();
  const { body } = await loadBody(page, meta.id);
  expect(body.fr).toBe(1);
  expect(body.f.length).toBeGreaterThan(3);
  await end.getByRole('button', { name: 'Watch replay' }).click();
  await expect(page.frameLocator('iframe.rp-fview').getByText('Roll')).toBeVisible();
  await expect(page.locator('.rp-wrap')).toHaveAttribute('data-view', 'screen');
  expect(errors).toEqual([]);
});

test('what a game in a frame posts is checked: bad messages are dropped, a flood closes the port @chromium-only', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'the same in every browser; once is enough');
  await setup(page, false);
  const errors = watchErrors(page);
  await page.goto('/#/');
  await page.waitForFunction(() => !!window.App);
  await page.evaluate(() => App.loadScript('js/core/clip.js'));
  const r = await page.evaluate(async () => {
    let port = null;
    const f = App.clips.framed({ id: 'ai:test', name: 'Test', href: '#/' });
    f.begin((m) => { port = m.port; });
    const html = '<p>ok</p>';
    port.postMessage({ k: 'f', html, w: 300, h: 400, root: { c: '', s: '' }, body: { c: '', s: '' }, at: performance.now() });
    await new Promise((ok) => setTimeout(ok, 80));
    port.postMessage({ k: 'f', html: html + '<p>2</p>', w: 300, h: 400, at: performance.now() });
    // wrong in every way: none of these is kept
    const bad = [null, 'x', { k: 'f', html: 1, w: 300, h: 400 }, { k: 'f', html: 'a', w: -1, h: 400 }, { k: 'f', html: 'x'.repeat(2e6 + 1), w: 300, h: 400 },
      { k: 'css', css: 5 }, { k: 'i', e: 'no', at: 1 }, { k: 'i', e: [[1, 'z', 1, 1]], at: 1 }, { k: 'vs', n: -1, type: 'video/webm' }, { k: 'vs', n: 1, type: 'text/html' },
      { k: 'vd', n: 7, data: new Blob(['x']) }, { k: 'as', type: 'text/html' }, { k: 'ad', data: new Blob(['x']) }, { k: 'nope' }];
    bad.forEach((m) => port.postMessage(m));
    await new Promise((ok) => setTimeout(ok, 150));
    const id = f.finish({ win: true });
    // a flood of junk afterwards closes the port: nothing more comes in
    for (let k = 0; k < 100; k++) port.postMessage({ k: 'junk' + k });
    await new Promise((ok) => setTimeout(ok, 1500));
    f.close();
    await new Promise((ok) => setTimeout(ok, 300));
    const c = await App.clips.load(id);
    return { frames: c.body.f.map((x) => x[1]), fr: c.body.fr, c: c.body.c, i: c.body.i, s: c.body.s, ga: c.body.ga || null };
  });
  expect(r.fr).toBe(1);
  expect(r.frames).toEqual(['<p>ok</p>', '<p>ok</p><p>2</p>']);
  expect(r.c).toEqual([]);
  expect(r.i).toEqual([]);
  expect(r.s).toEqual([]);
  expect(r.ga).toBe(null);
  expect(errors).toEqual([]);
});

const CONFIG = readFileSync(new URL('../js/config.js', import.meta.url), 'utf8') + "\nApp.config.builder = { url: '/__ai' };\n";
/* A game with a moving canvas (recorded as a video) and things a replay must never run or load: an event handler, a
   javascript: link, a script and a frame in its page. */
const GAME = `<!DOCTYPE html><html><head><title>Tapper</title><style>.big{font-size:28px;color:rgb(10, 120, 30)}</style></head><body>
<h1 class="big">Tapper</h1><button id="tap">Tap</button><button id="end">End</button>
<canvas id="cv" width="300" height="200" style="width:300px;height:200px"></canvas>
<img id="bad" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" onerror="parent.postMessage('pwned','*')" onload="parent.postMessage('pwned','*')">
<a id="js" href="javascript:parent.postMessage('pwned','*')">link</a><iframe id="ifr" srcdoc="<p>inner</p>"></iframe>
<script>let n = 0; tap.onclick = () => { n++; playdeck.score(n); }; end.onclick = () => playdeck.gameOver({ score: n, win: true });
const x = cv.getContext('2d'); let t = 0; (function loop() { t++; x.fillStyle = '#fff'; x.fillRect(0, 0, 300, 200); x.fillStyle = '#c33'; x.fillRect((t * 3) % 300, 80, 30, 30); requestAnimationFrame(loop); })();
document.body.insertAdjacentHTML('beforeend', '<script>parent.postMessage("pwned","*")<\\/script>');</script></body></html>`;

/** Builds a game with Build with AI (the AI stubbed) and returns its id, in the studio. */
async function buildGame(page, html, title) {
  await page.route('**/js/config.js', (route) => route.fulfill({ body: CONFIG, contentType: 'text/javascript' }));
  const reply = [{ t: 'quota', left: 7, limit: 8 }, { t: 'tool', name: 'write_game' }, { t: 'game', html, title, kind: 'write', edits: 0 }, { t: 'text', d: 'Here it is.' }, { t: 'done', stop: 'end_turn' }];
  await page.route('**/__ai', (route) => {
    const body = route.request().postDataJSON();
    if (body.quota) return route.fulfill({ json: { left: 8, limit: 8, models: [{ id: 'gemini-flash', label: 'Gemini Flash', free: true }] } });
    if (body.icon || body.review) return route.fulfill({ json: { left: 7, limit: 8 } });
    return route.fulfill({ status: 200, contentType: 'text/event-stream', body: reply.map((e) => 'data: ' + JSON.stringify(e) + '\n\n').join('') });
  });
  await page.goto('/#/build');
  await page.waitForFunction(() => window.App && App.cloud);
  await page.evaluate(() => { App.cloud.onlineAuth = async () => ({ token: 'player-token', user: { id: 'u1' } }); });
  await page.getByRole('textbox', { name: /Describe your game|Beschrijf je spel/ }).fill('A game');
  await page.getByRole('button', { name: /^(Build it|Bouw het)$/ }).click();
  await expect(page).toHaveURL(/#\/build\/[a-z0-9]+$/);
  await expect(page.frameLocator('.bd-frame').locator('button').first()).toBeVisible();
  return page.evaluate(() => location.hash.split('/')[2]);
}

test('a game made with AI: each round to its end is recorded with its canvas video, and the replay runs none of it @chromium-only', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'a fake camera is available in Chromium');
  await setup(page);
  const errors = watchErrors(page);
  // anything the recorded page manages to post to the app while it is replayed
  await page.addInitScript(() => { window.__pwned = 0; addEventListener('message', (e) => { if (e.data === 'pwned' && !/\/sandbox$/.test(location.pathname)) window.__pwned++; }); });
  const id = await buildGame(page, GAME, 'Tapper');
  // the studio records too
  await expect(page.locator('.clip-rec')).toBeVisible();

  await page.goto('/#/build/' + id + '/play');
  const frame = page.frameLocator('.bd-frame');
  await expect(frame.getByRole('button', { name: 'Tap' })).toBeVisible();
  await expect(page.locator('.clip-rec')).toBeVisible();
  await frame.getByRole('button', { name: 'Tap' }).click();
  await page.waitForTimeout(2500); // the canvas video gets a few pieces
  await frame.getByRole('button', { name: 'End' }).click();
  // a new best says so, with the replay; the bar keeps a button to the last round's replay
  const toast = page.locator('.toast').filter({ has: page.getByRole('button', { name: 'Watch replay' }) });
  await expect(toast).toContainText('New best: 1');
  const replayBtn = page.getByRole('button', { name: 'Watch the replay of the last round' });
  await expect(replayBtn).toBeVisible();
  await page.waitForFunction(() => App.clips.list().some((c) => c.size > 0), null, { timeout: 10000 });
  const meta = await page.evaluate(() => App.clips.list()[0]);
  expect(meta).toMatchObject({ g: 'ai:' + id, x: 1, n: 'Tapper', go: '#/build/' + id + '/play', win: true, score: 1, cam: true });
  const { body, videos } = await loadBody(page, meta.id);
  expect(body.fr).toBe(1);
  expect(body.s.length).toBeGreaterThan(0);
  expect(videos[0]).toBeGreaterThan(500); // the canvas, as a video
  expect(body.f.some((f) => /data-clip-v="0"/.test(f[1]))).toBe(true);
  // the game's own next round is recorded too, a moment later
  await expect(page.locator('.clip-rec')).toBeVisible();
  await replayBtn.click();
  await expect(page).toHaveURL(new RegExp('#/replay/clip/' + meta.id));
  await page.evaluate(() => { window.__pwned = 0; }); // the game itself posted while it was played; from here only the replay counts
  await expect(page.locator('.rp-wrap video.rp-cam')).toBeVisible();
  await expect(page.locator('.clip-rec')).toHaveCount(0);
  // the replay's screen: the page as it was, with its styles, cleaned, and the canvas video over its spot
  const view = page.frameLocator('iframe.rp-fview');
  await expect(view.locator('h1.big')).toHaveText('Tapper');
  await expect(view.locator('h1.big')).toHaveCSS('color', 'rgb(10, 120, 30)');
  await expect(view.locator('#pd-videos video')).toHaveCount(1);
  await expect(view.locator('#pd-videos video')).toBeVisible();
  await expect(view.locator('#bad')).toHaveCount(1);
  await expect(view.locator('[onerror], [onload], script:not([nonce]), iframe, a[href]')).toHaveCount(0);
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => window.__pwned)).toBe(0);
  expect(errors).toEqual([]);
});

/* A game that makes its own sounds (Web Audio, as the kit does): a tone plays from the first tap to the end. */
const NOISY = `<!DOCTYPE html><html><head><title>Beeper</title></head><body><h1 id="t">Beeper</h1><button id="tap">Tap</button><button id="end">End</button>
<script>let ac = null, n = 0; tap.onclick = () => { n++; t.textContent = 'Beeper ' + n; if (!ac) { ac = new AudioContext(); const g = ac.createGain(); g.gain.value = 0.4; g.connect(ac.destination); const o = ac.createOscillator(); o.frequency.value = 440; o.connect(g); o.start(); } };
end.onclick = () => playdeck.gameOver({ score: n, win: true });</script></body></html>`;

test('a game made with AI: its own sounds are in the replay, under the sound button; the replay screen loads without a server rule @chromium-only', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'MediaRecorder for sound in a sandboxed frame');
  await setup(page, false);
  const errors = watchErrors(page);
  const id = await buildGame(page, NOISY, 'Beeper');
  await page.goto('/#/build/' + id + '/play');
  const frame = page.frameLocator('.bd-frame');
  await frame.getByRole('button', { name: 'Tap' }).click();
  await page.waitForTimeout(2500);
  await frame.getByRole('button', { name: 'End' }).click();
  await page.waitForFunction(() => App.clips.list().some((c) => c.size > 0), null, { timeout: 10000 });
  const meta = await page.evaluate(() => App.clips.list()[0]);
  const r = await page.evaluate((x) => App.clips.load(x).then((c) => ({ ga: c.body.ga, size: c.ga ? c.ga.size : 0, type: c.ga ? c.ga.type : '' })), meta.id);
  expect(r.size).toBeGreaterThan(1000);
  expect(r.type).toMatch(/^audio\//);
  expect(r.ga.t1).toBeGreaterThan(r.ga.t0);

  // a server that serves clip-view.html only by its full name (a self-hosted copy): the replay finds it all the same
  await page.route(/\/clip-view$/, (route) => route.fulfill({ status: 404, contentType: 'text/html', body: '<p>Not found</p>' }));
  await page.getByRole('button', { name: 'Watch the replay of the last round' }).click();
  await expect(page).toHaveURL(new RegExp('#/replay/clip/' + meta.id));
  await expect(page.frameLocator('iframe.rp-fview').locator('h1')).toHaveText(/Beeper/);
  // the sound: its loudness under the time line, and the speaker button that switches it
  await expect(page.locator('.rp-wave-box')).toHaveAttribute('title', 'The game sounds');
  await expect(page.locator('.rp-wave-box')).not.toHaveClass(/flat/);
  const mute = page.locator('.rp-mute');
  await expect(mute).toHaveAttribute('aria-label', 'Sound off');
  await mute.click();
  await expect(mute).toHaveAttribute('aria-label', 'Sound on');
  expect(errors).toEqual([]);
});
