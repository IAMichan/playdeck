# Testing

Playdeck has three layers of checks. All of them run in CI on every pull request, and the first two take seconds.

| Check | Command | What it covers |
|---|---|---|
| Project check | `node tools/check.mjs` (or `npm run check`) | Syntax of every JavaScript file, registry vs. game files, `by`/`added`/`changes` credits fields, every `index.html` script in the offline precache, every game registers for lazy loading, `needs`/`data` exist, performance budget, `VERSION`/`HASHES` in `sw.js` left at their repository values, a static page per game and language with a unique title, `help` limited to the HTML those pages allow, a label and colour per category, the games list and counts in `README.md` (`tools/readme.mjs`) |
| Lint | `npx biome ci .` (CI) or `npm run lint` | [Biome](https://biomejs.dev) with the rules in `biome.json`; the formatter is off, so only real problems are reported |
| End-to-end | `npm test` | [Playwright](https://playwright.dev) tests in `tests/`, against `tools/serve.mjs` on port 4173, including the [accessibility checks](#accessibility) |

`npm run ci` runs all three in a row, like CI does.

## Setup

Requirements: Node.js 22 or newer (the version CI uses).

```bash
npm ci                                   # dev tools only: Biome, Playwright and axe-core
npx playwright install chromium webkit   # the browsers (add --with-deps on a fresh Linux machine)
npm run doctor                           # checks Node, the dev tools, the browsers and the ports, and prints fixes
```

In a [Codespace](https://codespaces.new/IAMichan/playdeck?quickstart=1) or the dev container
(`.devcontainer/devcontainer.json`) all of this, except WebKit, is done for you.

The app itself has no dependencies; `node_modules` is never published.

## Running tests

```bash
npm test                                                # every project (chromium and webkit-mobile)
npx playwright test --project=chromium                  # desktop Chrome only (fastest)
npx playwright test --project=webkit-mobile             # iPhone 13 profile in WebKit (Safari engine)
npx playwright test tests/daily.spec.mjs                # one file
npx playwright test tests/games.spec.mjs -g "sudoku"    # one test by name (here: the smoke test of one game)
npx playwright test --project=chromium --ui             # Playwright's interactive UI
npx playwright show-report                              # open the HTML report of the last run
npm run test:a11y                                       # the accessibility checks only, see below
npm run test:live                                       # the live site, see below
```

Playwright starts `node tools/serve.mjs 4173` itself and reuses a server that is already running there outside CI. The
dev server on port 3000 (`npm start`) is separate, so you can keep it open while testing.

Tests are silent: `App.tone` (`js/core/feedback.js`) plays nothing while `navigator.webdriver` is set, which Playwright
does in every browser, also in headed mode and with `--ui`.

## Projects and tags

Defined in [`playwright.config.mjs`](../playwright.config.mjs):

| Project | Browser | Notes |
|---|---|---|
| `chromium` | Desktop Chrome | Runs every test |
| `webkit-mobile` | iPhone 13 (WebKit) | Skips tests tagged `@chromium-only` |
| `chromium-live` | Desktop Chrome | Only when `BASE_URL` is set (`npm run test:live`); runs only the tests tagged `@smoke` |

| Tag (in the test or `describe` title) | Meaning |
|---|---|
| `@chromium-only` | Needs WebRTC between two browser contexts or Chromium-only offline emulation |
| `@smoke` | Also runs against the live site. Keep this set small: only what CI cannot see on its own server (is everything published, headers, offline install) and a few games |
| `@local` | Uses a simulated server or local-only routes; skipped against the live site |

In CI, tests retry once and `forbidOnly` is on, so a stray `test.only` fails the run.

The service worker is blocked in every test (`serviceWorkers: 'block'`), so its install and precache don't slow a test
down and its "A new version is ready" message can't cover a button. A test about the service worker or offline mode
turns it on with `test.use({ serviceWorkers: 'allow' })` (see `tests/offline.spec.mjs`). The same goes
for the live tests.

CI splits each project over parallel runners with `--shard` (see [releasing.md](releasing.md#workflows)). To run the
same part locally: `npx playwright test --project=webkit-mobile --shard=2/4`.

## What is tested automatically

- **Every game**: `tests/games.spec.mjs` reads the game list from `js/games/registry.js` and, for each game, opens it,
  its level map and a few levels, and fails on any page or console error. A new game is covered without writing a test.
- **New game templates**: `tests/new-game.spec.mjs` runs `tools/new-game.mjs` for a solo, a 2–6 player and a board game
  in a temporary copy of the repository, runs `tools/check.mjs` there and plays each generated game (the board game a
  whole game against the computer), so the templates keep working.
- **The welcome page**: `tests/landing.spec.mjs` checks that every game is listed for new visitors.
- **Pages for search engines**: `tests/seo.spec.mjs` checks the static page of every game in both languages (title,
  canonical, `hreflang`, JSON-LD, Play link), the hubs, the sitemap, real 404s for unknown addresses, `?lang=` and how
  the service worker treats these pages.
- **Offline**: `tests/offline.spec.mjs` reloads the app offline through the service worker.
- **Languages**: `tests/i18n.spec.mjs` switches between English and Dutch and starts every game in Dutch;
  `tests/locales.spec.mjs` opens the app with `?lang=de` (a catalog language, [translating.md](translating.md)), checks
  the German shell, the English fallback, the language picker and a lazily loaded game, and starts every game in German.
- **Nearby and rooms**: `tests/multiplayer.spec.mjs`, `tests/room-multiplayer.spec.mjs` and
  `tests/escape-room.spec.mjs` connect several browser contexts over real WebRTC.
- **Tutorials**: `tests/tutorial.spec.mjs` plays the Sudoku tutorial to the end, skips and replays it, and checks
  every game's tutorial spec and first target.
- **Backup and transfer**: `tests/backup.spec.mjs` does export, clear, import and undo, the merge rules, rejected
  files, and a transfer between two browser contexts over real WebRTC (`@local @chromium-only`).
- **Make**: `tests/make.spec.mjs` opens the editor of every game that has a `create` block.
- **Keyboard and controller**: `tests/input.spec.mjs` plays games with keys only and with a simulated controller
  (`navigator.getGamepads` replaced in an init script: `fakePad(page)`, then `window.__pad.tap('A')`), and checks the
  game menu, the Controls section in the help and the `controls` of every game.
- **Server code**: `tests/webpush.spec.mjs` and `tests/feedback.spec.mjs` import the edge functions in `server/functions/`
  and test them with mocked network calls.
- **Languages**, **legacy migration**, **cloud sync**, **At your pace**, **credits**, **resilience** (full storage,
  failing network) and more: one spec file each in `tests/`.

## Accessibility

[`tests/a11y.spec.mjs`](../tests/a11y.spec.mjs) runs [axe-core](https://github.com/dequelabs/axe-core) (through
`@axe-core/playwright`) with the WCAG 2.0 and 2.1 rules of levels A and AA (`wcag2a`, `wcag2aa`, `wcag21a`,
`wcag21aa`) on:

- the shell screens: home, settings, profile, daily, achievements, game night, together, changelog, credits, Make and
  the welcome page, each in the light and the dark theme, and the level map of a game;
- the start screen of **every game** (a loop over `gameIds`, like the smoke test), in the light theme.

It runs in the `chromium` project only (tagged `@chromium-only`: these rules hardly depend on the engine, and one
browser keeps the run to about a minute). Requests that leave `localhost` are aborted, so screens with online parts show their offline state.

**Known problems** are listed in [`tests/a11y-allowlist.mjs`](../tests/a11y-allowlist.mjs): the axe rule id, where it
applies (`'*'`, `'screen:<name>'` or `'game:<id>'`) and the reason it is still there. Anything not on the list fails
the test with the rule, a link to its explanation and the offending elements. So:

- **New violation in your change?** Fix it. Only when the fix is clearly out of scope, add an entry with an honest
  reason, and say so in the pull request.
- **Fixed a listed one?** Remove its entry in the same pull request. An entry that no longer fires shows up as an
  `a11y` annotation in the test report.
- Most game entries are starter tasks in [good-first-issues.md](good-first-issues.md).

Automated checks find only part of all accessibility problems: missing names and roles, contrast, invalid ARIA. Keyboard
access, focus order and what a screen reader actually says still need a person; the quality rules in
[game-contract.md](game-contract.md) list what each game should do.

## Helpers

[`tests/helpers.mjs`](../tests/helpers.mjs):

| Helper | Use |
|---|---|
| `gameIds` | All game ids from the registry, so loops over games stay complete |
| `watchErrors(page)` | Collects page errors and console errors; assert it stays `[]` |
| `skipIntros(page)` | Marks every game's introduction as seen (so the app opens on the home screen, not the welcome page) and stubs the Realtime WebSocket so tests never reach the real server |
| `loadGames(page, ids)` | Games load lazily: load these game files before reading their internals (`App.byId.x.rules`) |
| `autoLoad(page, ids)` | Same, after every `goto` and `reload` |

## Test policy

- Every game gets the smoke test for free. Add a spec when a game has logic worth protecting (a solver, a scoring rule,
  a multiplayer flow).
- New behaviour in the shell, a new mode, the editor or the online part needs a spec in `tests/`.
- A bug fix should come with a test that fails without the fix, when that is practical.
- Tests must not call real external services. Route or stub network calls (see `skipIntros` and the `@local` specs).
- Keep tests independent: `fullyParallel` is on, so each test gets its own browser context and storage.

## The live site

After every deploy to `main`, and once a day, the [Live workflow](../.github/workflows/live.yml) waits until the version
of `main` is online (it compares the cache version in the live `sw.js` with `node tools/version.mjs`) and then runs the
`chromium-live` project against https://playdeck.infaris.app: only the tests tagged `@smoke`. The whole suite runs in CI
against the local server; against the live site it was some 250,000 requests per run, which Hosting pays for. Run the
same locally with `npm run test:live`.

Fails the step "Wait until the live site has this version"? Then the live site is behind `main`: look at the last CI run
on `main` first, because Infaris Hosting only deploys after a green one.

## Troubleshooting

- **Not sure what is missing?** `npm run doctor` checks Node, the dev tools, the browsers and the ports.
- **"Executable doesn't exist"**: run `npx playwright install chromium webkit`.
- **WebKit fails to start on Linux**: `npx playwright install --with-deps webkit`.
- **Port 4173 in use**: another `tools/serve.mjs` is running. Outside CI Playwright reuses it, so make sure it serves
  this checkout, or pick another port: `TEST_PORT=4174 npx playwright test` (handy with several checkouts or worktrees).
- **A failure only in CI**: download the `playwright-report-<project>` artifact from the workflow run and open it with
  `npx playwright show-report <folder>`.
