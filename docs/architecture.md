# Architecture

Playdeck is a static Progressive Web App written in plain JavaScript. There is no bundler, no framework and no runtime
dependency: the files in the repository are the files the browser runs. Two small libraries are vendored in
`js/vendor/` (see [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md)).

Contents: [Principles](#principles) · [Startup](#startup) · [Folder map](#folder-map) · [Routes](#routes) ·
[Lazy loading](#lazy-loading) · [Offline and the service worker](#offline-and-the-service-worker) ·
[Build and publish](#build-and-publish) · [Storage and sync](#storage-and-sync) · [Online stack](#online-stack) ·
[Security headers](#security-headers) · [Tools](#tools)

## Principles

- **Adding a game is one file.** `js/games/registry.js` is the only list; the home screen, routes, offline cache,
  welcome page, static game pages, tests and metadata all read it.
- **Small startup.** Screens that only some players open (Build with AI, tournaments, replays) load on demand; their
  files are still in the service worker's precache, so they work offline.
- **Offline first.** Everything except Online, friends, leaderboards, the gallery and cloud sync works without a
  network, including multiplayer on devices next to each other (Nearby, WebRTC).
- **Same seed, same game.** All randomness goes through a seeded generator (`ctx.rng`), so the daily challenge, duels,
  levels and races are the same for everyone without a server.
- **The shell does the work.** A game only builds its board in `mount(root, ctx)` and calls `ctx.finish()`. XP,
  records, achievements, duels, leaderboards, game night, levels and the end screen live in the shell.
- **No secrets in the client.** `js/config.js` only holds public addresses and a publishable key; authorization is
  done by Row Level Security in the database.

## Startup

```
index.html
 ├─ <head>  css/app.css · css/shell.css · css/toy.css · css/welcome.css · css/play.css · css/a11y.css
 │          locales/index.js      the translated languages (generated, tools/i18n.mjs)
 │          js/boot.js            theme, language and "welcome page or app" before the first paint;
 │                                writes <script src="locales/<lang>.js"> for a translated language
 │          js/core/display.js    accessibility and display settings before the first paint (docs/accessibility.md)
 └─ <body>  (plain <script> tags, in this order)
     js/config.js                 public addresses and key
     js/core/legacy.js            migrates old Dutch ids and the old storage prefix (before anything reads storage)
     js/core/i18n.js              App.T, App.lang, App.locale
     js/core/registry.js … creator.js   building blocks (no screens), see the folder map
     js/games/registry.js         THE list of games + PLAYDECK_DATA
     js/games/meta.js             generated metadata of every game (lazy loading)
     js/core/loader.js            registers stubs from meta.js; loads js/games/<id>.js when a game opens
     js/core/cloud.js · realtime.js
     js/shell/state.js … main.js  screens; main.js routes and registers the service worker
```

The exact order is the `<script>` list at the end of [`index.html`](../index.html); `tools/meta.mjs` uses the same
order for its sandbox and `sw.js` lists the same files in `SHELL`. `tools/check.mjs` fails when a script from
`index.html` is missing from the service worker's precache.

`js/boot.js` runs before the first paint (it is a file, not inline, so the Content-Security-Policy can forbid inline
scripts). It upgrades plain `http` to `https`, applies the theme and language, and decides whether a visitor sees the
welcome page (new visitors and search engines) or goes straight to the home screen (anyone who has played before or
installed the app). For a language other than English and Dutch it writes a `<script>` for that language's catalog
(`locales/<lang>.js`) into the page, so the translations are there before any `T()` runs; see
[translating.md](translating.md).

## Folder map

```
index.html                 welcome page (plain HTML for new visitors and search engines) + app shell; loads all scripts
manifest.webmanifest       PWA manifest (name, icons, shortcuts)
sw.js                      service worker: offline precache, update strategy, push, background sync
over/index.html            old welcome page address; redirects to /#/welcome
css/app.css                design tokens (light/dark) and shared components
css/shell.css              screens outside a game (profile, daily, duel, game night, lobby)
css/toy.css                the toy style of the whole shell (outlines, hard shadows, paper background)
css/welcome.css            the welcome page
css/play.css               weekly event, season track, Zen mode and the Undo/Hint buttons in the top bar
css/a11y.css               accessibility and display: colour-blind symbols, high contrast, text size (docs/accessibility.md)
css/page.css               the static game pages for search engines (tools/pages.mjs)
icons/                     app icons (generated by tools/icons.mjs) and og.png (share image, tools/og.mjs)
og/                        a share image per game, og/<id>.jpg (tools/og.mjs), for its pages and the image sitemap
js/boot.js                 runs before the first paint: https, theme, language, welcome page or app
js/config.js               public configuration: Data API URL and publishable key, auth, Realtime, VAPID key, feedback form
js/core/                   building blocks, no screens
  display.js               in <head>: accessibility and display settings, App.reducedMotion(), App.wake (screen wake lock)
  legacy.js                migrates data from the old Dutch internal names (game ids, storage prefix); loaded first
  i18n.js                  App.T(), App.lang, App.locale: English by default, Dutch optional, other languages from locales/
  registry.js              App.register(), categories, the game contract and its validation
  idb.js                   IndexedDB wrapper, shared with the service worker
  clip.js                  App.clips: records every round of a game that is not a board game, for its replay (loaded with the first game)
  store.js                 storage under "playdeck:": localStorage first, spills to IndexedDB when full
  utils.js                 small pure helpers (time, numbers)
  dom.js                   h() element builder, SVG and the shared icon set
  rng.js                   seeded random (App.makeRng, App.randomSeed)
  feedback.js              toasts, vibration, sound (WebAudio) and confetti
  modal.js                 modal dialogs and bottom sheets
  profile.js               profiles; all progress belongs to the active profile
  progress.js              XP, levels, streaks, achievements, rivals, daily challenge, weekly tasks, family leaderboard
  events.js                weekly event (5 games, one goal each, seeded by ISO week) and seasons of 8 weeks
  history.js               the last 100 rounds per game per profile (for the statistics screen)
  levels.js                level maps with stars and unlocking
  duel.js                  duel codes (version + base64url(JSON) + checksum) and ghost samples
  sharecard.js             a result as a share image (canvas → PNG)
  input.js                 keyboard and game controller: controller polling, ctx.input (grid, actions, buttons)
  context.js               ctx: the only API a game uses
  tutorial.js              coach marks for a game's guided first round (loaded on demand)
  turnbased.js             board game engine (AI, together, 2–6p Nearby and Online, At your pace)
  qr.js                    QR codes: generating (vendor/qrcode.js) and scanning (BarcodeDetector or vendor/jsqr.js)
  net.js                   transports: loopback and Nearby (WebRTC paired by QR)
  online.js                the Playdeck server: players, friends, rooms, party rooms, leaderboards
  room.js                  unified 2–8 player room engine + the drop-in ctx.multiplayer() component
  social.js                reactions, the room menu (mute, spectators) and the spectator count
  creator.js               Make: checks for players' own creations and the gallery
  backup.js                backup file format, checking, merge rules, snapshot/undo, transfer (loaded on demand)
  loader.js                loads games lazily from js/games/registry.js and js/games/meta.js
  cloud.js                 optional sign-in (Infaris Auth, PKCE without an SDK) and progress sync
  cloud-sync.js            the sync itself: pull, push, values in parts, IndexedDB sources (loaded when signed in)
  realtime.js              one WebSocket to Realtime, used only as a "something changed" signal
js/data/<name>.js          shared data (dictionaries of Word Duel and Word Board), listed in PLAYDECK_DATA
js/games/registry.js       THE list of games (one line per game), plus PLAYDECK_DATA
js/games/<id>.js           one file per game
js/games/meta.js           generated by tools/meta.mjs at build and serve time; not in the repository
js/shell/                  screens
  state.js                 theme, favourites and play stats per game
  gameart.js               illustrated game icons (fallback for games without `art`)
  uiart.js                 illustrated icons for the shell, and the logo (written by tools/icons.mjs)
  chrome.js                brand mark, game icon and the top bar
  home.js                  home screen: suggestion from what you played, continue playing, filters, search, game grid
  suggest.js               'You might like this too': taste, games liked together (sk_game_related), learns from thumbs (idle)
  view.js                  mounting, unmounting and restarting a game; the help dialog
  tutorial.js              offering, starting and remembering a game's tutorial (practice round)
  assist.js                Undo/Hint in the top bar (App.view), Zen mode, extra rows behind the gear
  controls.js              Controls in the help, the game menu (Escape / Start) and arrow keys between buttons
  results.js               handles ctx.finish(): records, daily, duel, rivals, XP, achievements, end screen
  screens.js               daily challenge, receiving a duel, profile, achievements, friends, leaderboards
  event.js                 weekly event card and screen, season card
  stats.js                 statistics per game (loaded on demand)
  levels.js                level map, level bar and level end screen
  party.js                 game night: 2 to 8 players on one device; routes of the screens below, loaded on demand
  tournament.js            tournaments (#/tournament): knockout, round robin, mixed; loaded on demand with css/tournament.css
  replay.js                replays (#/replay): viewer, share codes (R1 + base64url + checksum), clip player; loaded on demand with css/replay.css
  lobby.js                 Nearby and Online lobbies for 2 to 6 devices
  tv.js                    big screen (#/tv) and watching (#/watch), loaded on first use
  turns.js                 At your pace: games, invitations, outbox and turn notifications
  settings.js              language, theme, sound, account and cloud, ideas and bugs form, clearing progress
  backup.js                the Settings row "Backup and transfer"; loads backup-ui.js on demand
  backup-ui.js             backup sheet: save, share, restore with preview, undo, device-to-device transfer
  display-settings.js      Settings group Accessibility and display, fullscreen and keep-screen-on buttons, wake lock in games
  fit.js                   a game on a short screen (phone on its side, full screen): side-by-side layout; loaded with the first game
  credits.js               changelog (#/changelog) and credits (#/credits), built from the games' by/added/changes
  make.js                  Make and the gallery: editor, test, publish, play; loads Build with AI on demand
  login.js                 sign-in with an emailed code
  welcome.js               welcome page: interactivity, Dutch texts and the language toggle
  packs.js                 community games: installed list, home section, #/packs and #/pack/<id>, ?pack= links
  main.js                  router, PWA install, service worker registration and startup
js/builder/                Build with AI, loaded on demand (not at startup): api.js projects, versions, the
                           conversation with the game-builder function; studio.js the screens (chat, game, versions)
css/builder.css            styles of Build with AI, loaded with it
css/tournament.css, css/replay.css   styles of tournaments and replays, loaded with them
sandbox.html               player for games made with AI: a sandboxed frame without network access
js/packs/                  community games, loaded on demand: rules.js the checks (shared with tools/pack.mjs);
                           ui.js install, consent and the player. css/packs.css their styles
pack.html                  player for community games (game packs): a sandboxed frame, opaque origin, no network
pack-fetch.html            downloads a game pack from an address, in a sandboxed frame with its own connect-src
packs/                     community games (packs/example-dice/ and the starter collection); built into dist/packs/
js/vendor/                 qrcode.js (MIT) and jsqr.js (Apache-2.0), unmodified third-party code
locales/                   translations: en.json (template) and nl.json (Dutch context), both generated by tools/i18n.mjs,
                           and one <lang>.json per language (docs/translating.md); the .js files are generated
server/                    database schema, migrations and edge functions for the online part (server/README.md)
tests/                     Playwright end-to-end tests (docs/testing.md)
.devcontainer/             dev container for GitHub Codespaces and VS Code (Node 22, dev tools, Chromium)
tools/                     dev, build and check scripts without dependencies (tools/README.md)
docs/                      this documentation
```

`CONCEPT.md` is the original product concept. Its architecture and phases sections predate the current code; where
they differ, this document and the code are right.

## Routes

Playdeck uses hash routing (`js/shell/main.js`), so the whole app is the single page `/`. The static pages for search
engines (`/games/<id>/`, `/nl/spellen/<id>/`, see the README section "Welcome page and SEO") are separate, script-free
documents whose Play button opens the matching route in the app:

| Route | Screen |
|---|---|
| `#/` | home screen |
| `#/welcome` | welcome page |
| `#/<game>` | play a game; `#/<game>/levels` level map; `#/<game>/level/<n>` play a level |
| `#/daily` | daily challenge |
| `#/event` | weekly event and season track |
| `#/stats`, `#/stats/<game>` | statistics: every game you played, one game |
| `#/stickers` | sticker book: a sticker per game, the rewards it unlocks ([game-contract.md](game-contract.md#sticker-book)) |
| `#/duel/<code>` | receive a duel |
| `#/profile`, `#/achievements`, `#/friends`, `#/friends/<code>` | profile, achievements, friends, add a friend by link |
| `#/party` | game night |
| `#/tournament` | tournament: setup, the tournament in progress (bracket or standings), podium |
| `#/replay`, `#/replay/local/<id>`, `#/replay/clip/<id>`, `#/replay/<code>` | saved replays, a saved board game replay, a recorded round of any other game, a shared replay link |
| `#/nearby[/<game>]`, `#/online[/<game>]`, `#/join/<code>` | multiplayer lobbies |
| `#/turns`, `#/turns/new[/<game>]`, `#/turns/join/<code>`, `#/turn/<id>` | At your pace |
| `#/make[/<game>]`, `#/edit/<draft>`, `#/test/<draft>`, `#/gallery[/<game>]`, `#/c/<code>`, `#/play/<code>` | Make and the gallery |
| `#/build`, `#/build/<project>`, `#/build/<project>/play` | Build with AI: start, the studio (chat and game), the game on the whole screen |
| `#/changelog`, `#/credits` | changelog and credits |
| `#/packs`, `#/pack/<id>` | community games: installed games and adding one, playing one ([game-packs.md](game-packs.md)) |

Links with the old Dutch game ids keep working through `App.legacy.route`. A `?lang=nl` or `?lang=en` query parameter
(used by the static pages), or the code of a translated language (`?lang=de`), sets the language and is then removed
from the address (`js/core/i18n.js`).

## Lazy loading

`tools/meta.mjs` runs every game once in a Node `vm` sandbox with the real core and keeps only the data fields
(name, category, description, art, score, levels count and worlds, achievements without their test, makers, …). The
result is `js/games/meta.js` (`self.PLAYDECK_META`). The app starts on that alone; `js/core/loader.js` registers a stub
per game and loads `js/games/<id>.js` (plus its `needs` and `data`) only when the game opens. When the file registers,
the real game replaces the stub.

`meta.js` is not committed: `tools/build.mjs` writes it into `dist/` and `tools/serve.mjs` serves it. Without it (any
plain static server) every game loads at startup, which is slower but works the same.

Parts of the shell that the first screen does not need load later too, so they stay out of the startup budget in
`tools/check.mjs`:

- `js/shell/stats.js`, `js/shell/tournament.js` and `js/shell/tv.js` (big screen and watching) load on first use and
  while the browser is idle.
- `js/core/social.js` (reactions and spectators) loads while idle, and at the latest when a room opens
  (`App.loadScript`, `js/core/loader.js`). Code that uses `App.social` checks that it is there.
- `js/core/wizard.js` with `css/wizard.css` (`ctx.wizard` and `ctx.cards`, the setup of party games) loads while idle
  and at the latest when a game asks for it (`App.loadWizard`, `js/core/context.js`). Until then both return a
  placeholder that becomes the real element once the file is there.
- `js/shell/credits.js` (`#/changelog`, `#/credits` and the makers in a game's settings) loads while idle and at the
  latest when one of those screens opens (stubs in `js/shell/settings.js`); `S.gameCredits` is checked before use.
- `js/shell/votes.js` (what players think) and `js/shell/grow.js` with `css/grow.css` (a group after playing together,
  the name a group sees, notification switches, news for makers) load while idle. Code that uses `S.groupPrompt`,
  `S.groupInvite`, `S.askName`, `S.pushRow` or `S.makerCard` checks that it is there; an invite link loads `grow.js`
  itself before joining.
- The sticker book loads while idle and at the latest when `#/stickers` opens (a stub in `js/shell/screens.js`), through
  `App.loadStickers()` (`js/core/loader.js`): first its model `js/core/collection.js` (once `App.store.ready`, since it
  reads and writes the profile; it hooks into `App.progress.record`), then `js/shell/stickers.js` with
  `css/stickers.css` (the screen, the card on the home screen and the profile, the end-screen note and toast). The home
  card appears once that is in. Only the chosen app colour and avatar frame are in the startup: `App.profile.look`,
  `paint` and `framed` in `js/core/profile.js` read them from the store and set `<html data-accent>` and `.fr-<id>`
  (styles in `css/shell.css`) before the first paint, also on a profile switch. Rounds finished before the model is in
  are listed in `App.progress.early`; when it loads, `App.collection.catchUp()` counts them (stickers come from the
  stats anyway), gives the collecting achievements they earned and `js/shell/stickers.js` announces them in a toast.
- `js/vendor/qrcode.js` loads on the first QR code or while idle. Until then `App.qr.svg()` returns a placeholder of the
  same size that becomes the code once the library is there; `await App.qr.ready()` waits for it.

The service worker precaches all of these, so they also load offline.

## Offline and the service worker

[`sw.js`](../sw.js) precaches the shell (`SHELL`), every shared data file, every game file from
`js/games/registry.js` and every language in `locales/index.js`, so the whole app works offline after the first visit.

- In the repository `VERSION` is `'dev'` and `HASHES` is `{}`. The build fills in a cache version (a hash of all site
  files, `tools/version.mjs`) and one hash per cached file (`tools/hashes.mjs`). This keeps pull requests from
  conflicting on a generated value; `tools/check.mjs` fails if someone commits them.
- A published version is cache-first: its files never change, a new version arrives as a new `sw.js`. Files whose hash
  did not change are copied from the previous version's cache, so an update only downloads what changed.
- Only the site's own files are cached (GET, same origin). Traffic to the server always goes to the network.
- The service worker also shows push notifications (with the English or Dutch text the payload carries) and sends
  queued At your pace moves through Background Sync.

## Build and publish

`node tools/build.mjs` copies only the site files into `dist/` (`index.html`, `over/`, `sw.js`,
`manifest.webmanifest`, `css/`, `js/`, `icons/`, `LICENSE`, `THIRD_PARTY_NOTICES.md`) and generates:

| File in `dist/` | From |
|---|---|
| `sw.js` with `VERSION` and `HASHES` | `tools/version.mjs`, `tools/hashes.mjs` |
| `js/games/meta.js` | `tools/meta.mjs` |
| `locales/index.js` and `locales/<lang>.js` per translated language | `tools/i18n.mjs` |
| `index.html` with the games as plain HTML and structured data | `tools/seo.mjs` |
| `robots.txt` | `tools/seo.mjs` |
| a static page per game in English and Dutch, the game hubs, `404.html`, `sitemap.xml`, `llms.txt` | `tools/pages.mjs` (from `tools/catalog.mjs`) |
| `_headers` (security headers, Cloudflare static-assets format) | `tools/headers.mjs` |
| `.well-known/security.txt` (RFC 9116, expires one year after the build) | `tools/headers.mjs` |

Nothing is bundled, minified or transpiled. Production is Infaris Hosting, which serves `dist/` the way Cloudflare
static assets do: the `_headers` file applies, a folder serves its `index.html`, `/index.html` redirects to `/`, and an
unknown path gets `404.html`.
`tools/serve.mjs` mimics that host locally (and generates the same files on the fly), so tests run under the same
headers and Content-Security-Policy as the live site. See [releasing.md](releasing.md) for how a change gets there.

## Storage and sync

- Everything is stored under the `playdeck:` prefix (`js/core/store.js`). Data from the old `speelkamer:` prefix is
  migrated once by `js/core/legacy.js`.
- localStorage first; a value that no longer fits moves to IndexedDB (`js/core/idb.js`) and is read back into memory
  before the app starts, so `App.store.get()` stays synchronous and nothing is lost on a full device.
- Progress belongs to the active profile (`js/core/profile.js`); several people can share one device.
- With an optional account, `js/core/cloud.js` syncs everything, so another device looks the same: progress, settings
  (language, theme, sound, vibration, display), Build with AI games with the HTML of their versions, and installed
  community games with what they saved (both from IndexedDB, through `cloud.source()`). Only the player holding this
  device, camera and microphone permission, saved replays (video) and home screen suggestions stay per device. A value
  over the 64 kB a cloud row holds goes up in parts. Per key the latest change wins; the player list and the list of
  Build with AI games are merged.

### Backup and transfer

Settings → Backup and transfer works without an account (`js/core/backup.js`, `js/shell/backup-ui.js`, both loaded
when the sheet opens).

- **Format**: one JSON file, `{ app: 'playdeck', kind: 'backup', schema: 1, created, sum, data }`. `data` holds every
  `playdeck:` key, from localStorage and the IndexedDB spill alike, without the prefix; `sum` is a checksum of `data`.
  Left out: device settings (language, theme, sound, vibration, home filter) and secrets (`p:<id>:online`, the Online
  player key). A file from a newer schema is refused instead of half read; older keys go through `App.legacy`.
- **Import** checks the file (Playdeck backup, schema, checksum, at least one valid profile, at most 64 MB) and shows
  a preview of the players in the file and on this device. *Replace* makes this device an exact copy of the backup
  (device settings stay). *Merge* keeps both and combines per key: favourites as a union, play counts and records as
  the best of both (record direction per game), achievements as a union with the earliest date, level stars per
  level the best, daily and weekly results the better one, a finished tutorial beats a skipped one, and for anything
  else this device wins. A player on both sides takes the newest name and avatar, except that a player without any
  games on this device takes the backup's. Both the merge rules and the format are documented in `js/core/backup.js`.
- **Undo**: before an import the whole current state is saved as a snapshot in IndexedDB; "Undo import" (and the
  toast after the restart) puts it back.
- **Transfer** between two devices uses the Nearby WebRTC pairing from `js/core/net.js`: the old device shows a QR
  code, the new one scans it and shows an answer code back. The data then goes peer to peer over the data channel in
  checked chunks (with a hash over the whole), and the receiver sees the same preview as for a file. A data channel
  was chosen over an animated QR code because a backup is easily hundreds of kB (too many frames to scan reliably) and
  over the server because it must work without an account or a network connection; the file and Web Share remain the
  way between devices that cannot scan each other.

## Online stack

The online part is optional: with an empty `online.url` in `js/config.js` the app works without it.

```
browser ── HTTPS ──▶ Data API (PostgREST-style)  ──▶ PostgreSQL 17: server/schema.sql (sk_* tables, functions, RLS)
        ── WSS ────▶ Realtime (Phoenix protocol)  ──▶ change signals for sk_messages, sk_rooms, sk_async, sk_cloud
        ── HTTPS ──▶ Auth (JWT, anonymous + email code/passkey, PKCE)
        ── HTTPS ──▶ feedback edge function (ideas and bug reports → email)
        ── HTTPS ──▶ game-builder edge function (Build with AI, streamed) ──▶ Gemini, OpenRouter, Workers AI, Groq or Claude
push service ◀───── turn-push edge function (every minute: sk_push_take → Web Push with VAPID)
```

- Every player has an auth identity: their own account when signed in, otherwise an anonymous account of the device.
  `auth.uid()` is the user; RLS decides what a user may read and write.
- `js/core/online.js` calls `sk_*` functions over `POST /rpc/<name>`; there is no SDK.
- Realtime (`js/core/realtime.js`) is only a signal. On a change the app fetches the news through the usual functions;
  polling stays as the safety net, so a blocked WebSocket only makes things slower.

Details, the list of functions and how to run your own backend: [server/README.md](../server/README.md) and
[self-hosting.md](self-hosting.md).

## Security headers

The Content-Security-Policy lives in a `<meta http-equiv>` tag in `index.html`, so it works on any host:
`script-src 'self'` (no inline or external scripts) and a `connect-src` limited to the site itself and the Playdeck
server addresses. `tools/headers.mjs` copies it into the `_headers` file and adds `frame-ancestors 'self'`, HSTS,
`X-Content-Type-Options`, `Referrer-Policy`, `Cross-Origin-Opener-Policy` and `Cross-Origin-Resource-Policy`.
`tools/serve.mjs` sends the same headers, so a CSP violation also fails the tests.

`sandbox.html` is the exception. Games made with Build with AI are inline HTML and JavaScript, which the app's policy
forbids, so they run in `<iframe sandbox="allow-scripts allow-pointer-lock" src="sandbox.html">`: without
`allow-same-origin` the frame has an opaque origin and cannot read Playdeck's storage, cookies or account. Its own
policy (`sandboxCsp()` in `tools/headers.mjs`, detached from `/*` with `!` in `_headers`) allows inline scripts but
no network at all (`connect-src 'none'`, no external files). The app and the game talk only through `postMessage`;
`sandbox.html` explains the messages. A game's `localStorage` is kept by the app per project.

Community games (game packs) work the same way and add no exception to the app's policy: `pack.html` runs a pack's
code in `<iframe sandbox="allow-scripts">` (opaque origin) under `packCsp()`, which allows inline scripts only and no
network or `eval`, and `pack-fetch.html` downloads packs from an address under `packFetchCsp()`, whose `connect-src`
allows https (and http on localhost) while the app's own `connect-src` stays limited to Playdeck's servers. A srcdoc
or blob: frame would inherit the app's `script-src 'self'` and could not run a pack without relaxing it, which is why
these are separate pages. See [game-packs.md](game-packs.md#security-model).

## Tools

All tools are plain Node.js scripts (Node 22 or newer) without dependencies, except the artwork tools, which drive a
browser through Playwright. See [tools/README.md](../tools/README.md) for the full table.
