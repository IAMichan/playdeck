# Game packs: community games

A game pack lets people try a game that is not (yet) part of Playdeck. Anyone can make one; players install it from a
file or an address, it shows up under **Community games** on the home screen with a *Community* badge, and it works
offline from then on. A pack never runs in Playdeck's own page: it runs in a sandboxed frame that cannot see the
player's progress, profiles, account, cookies or other games, and has no network access.

Contents: [For players](#for-players) · [Making a pack](#making-a-pack) · [The pack file](#the-pack-file) ·
[ctx in a pack](#ctx-in-a-pack) · [Security model](#security-model) · [The protocol](#the-protocol) ·
[The starter collection](#the-starter-collection) · [Limits](#limits) · [Turning packs off](#turning-packs-off) · [Promote to core](#promote-to-core) · [Files](#files)

## For players

- **Starter games**: the section also lists the games of the [starter collection](#the-starter-collection) that
  aren't installed yet, with a *Get* label. Tap one to see the same consent screen as below.
- **Install**: home screen → Community games → *Add a game*. Choose or drop a pack file (`.json`), or type the https
  address of one. A link of the form `https://playdeck.infaris.app/?pack=<address>` opens the same screen.
- **Consent**: before anything is saved Playdeck shows the name, description, author, version, license, category,
  source (file name or address), homepage and size, and what the game can and cannot do. Nothing runs before you tap
  *Install*.
- **Play, update, remove**: from the Community games screen (`#/packs`). *Update* downloads the pack again from the
  address it came from and asks again. *Remove* deletes the pack and the values it saved.
- **Rewards**: a finished round gives a little XP (5, plus 3 for a win, at most 30 a day for all community games
  together, none for a round shorter than 2 seconds) and, the first time, the achievement *Explorer*. That XP counts
  for your own level, but is kept apart (`stats.packXp`) and left out of the family leaderboard and the XP you share
  online (top players). Community games never count for records, leaderboards, the daily challenge, duels, weekly
  tasks, play counts or any other achievement.
- **Replays**: every finished round is recorded like in any other game (`js/core/clip.js`): the screen, the taps and
  keys, the sounds the app plays for the pack and those the pack plays itself with Web Audio and, when *Camera in
  replays* or *Microphone in replays* is on in
  Settings, your camera and voice (with the REC badge while they record). The app sends the pack's frame a small
  recorder that posts the page back; the end screen offers *Watch replay*. A pack needs no code for this and gets no
  access to the camera or microphone. How that stays safe: point 8 of the security model.

## Making a pack

A pack is a folder `packs/<id>/` with two files:

```
packs/my-game/
  manifest.json   the name and the facts shown on the consent screen
  game.js         the game: one call to Playdeck.register({ mount(root, ctx) { … } })
```

`packs/example-dice/` is a complete example (Pig Dice). The quickest way to start is to copy it.

```bash
npm start                                   # serves the app and packs/ on http://localhost:3000
# open http://localhost:3000/?pack=http://localhost:3000/packs/my-game/
#   → the consent screen → Install → play. Open the link again after a change to update.
npm run pack my-game -- --check             # the same checks as the app, writes nothing
npm run pack my-game                        # writes packs/my-game/dist/my-game.pack.json
npm run pack -- --file some.pack.json       # checks an existing pack file
```

Share the built file, or host it anywhere that serves it over https with `Access-Control-Allow-Origin: *` (GitHub's
raw files, GitHub Pages, most static hosts) and share `https://playdeck.infaris.app/?pack=<address of the file>`.

### manifest.json

| Field | Required | Rules |
|---|---|---|
| `id` | yes | 1 to 40 lowercase letters, digits and `-`; not the id of a core game. The folder name. |
| `name` | yes | Text (max 40) or `{ "en": "…", "nl": "…" }` |
| `desc` | yes | Text (max 160) or `{ "en", "nl" }` |
| `cat` | yes | One of Playdeck's categories: `logic`, `puzzle`, `words`, `arcade`, `board`, `cards`, `trivia` |
| `version` | yes | `1.2.3` (an optional `-beta.1` suffix is fine) |
| `author` | yes | A name, max 60 characters |
| `license` | yes | An SPDX id, such as `MIT` or `CC0-1.0` |
| `homepage` | no | An https address |
| `icon` | no | One or two emoji or letters, or a Playdeck icon name (`star`, `bolt`, …). Never markup. |

Unknown fields are refused, so a typo doesn't go unnoticed.

### game.js

```js
Playdeck.register({
  mount(root, ctx) {
    const b = document.createElement('button');
    b.className = 'pd-btn primary';
    b.textContent = ctx.T('Win', 'Winnen');
    b.onclick = () => ctx.finish({ win: true, score: 1 });
    root.append(b);
  },
});
```

`root` is an empty element that fills the frame. The page already has the app's colours as CSS variables (`--bg`,
`--surface`, `--ink`, `--muted`, `--line`, `--edge`, `--accent`, `--accent-ink`, `--hi`, `--hi-ink`, `--ok`, `--bad`
and the palette `--red` … `--pink`), light or dark, and two ready-made classes in the toy style: `.pd-btn` (with
`.primary`) and `.pd-card`. Add your own CSS with a `<style>` element. Write texts in both languages with `ctx.T()`.
Make it work on a 360 px wide phone, with touch and with a mouse.

A pack is a **subset** of the [game contract](game-contract.md): it has `mount(root, ctx)` and the facts in the
manifest, but none of the fields that tie a game into the shell (`score`, `daily`, `duel`, `levels`, `achievements`,
`multiplayer`, `create`, …). Those come with promotion to core.

## The pack file

`npm run pack` writes one JSON file, which is also what players install:

```json
{ "playdeck": "pack", "v": 1, "manifest": { "id": "my-game", … }, "code": "Playdeck.register({ … });" }
```

The address of a folder that ends in `/` works too: the app then fetches `manifest.json` and `game.js` from it (this
is what `?pack=http://localhost:3000/packs/<id>/` uses during development).

## ctx in a pack

| | |
|---|---|
| `ctx.lang`, `ctx.T(en, nl)` | the player's language (`en` or `nl`) and a text in it |
| `ctx.seed`, `ctx.rng()` | a new random seed per round and a seeded generator (the same mulberry32 as `App.makeRng`) |
| `ctx.rand(n)`, `ctx.pick(list)`, `ctx.shuffle(list)` | helpers on `ctx.rng` (`shuffle` returns a copy) |
| `ctx.theme` | `{ dark, colors: { bg, ink, accent, … } }`, the same values as the CSS variables |
| `ctx.finish({ win?, score? })` | the round is over: the app shows the end screen and gives the XP. Once per round. |
| `ctx.sound(name)` | `tap`, `soft`, `good`, `bad`, `win` or `lose` (respects the player's sound setting) |
| `ctx.vibrate(ms \| [ms, …])` | up to 400 ms per step (respects the vibration setting) |
| `ctx.toast(text)` | a short message (max 140 characters), always shown as "<game name>: text" |
| `ctx.storage.get(key, fallback)` / `.set(key, value)` / `.remove(key)` / `.keys()` | the pack's own saved values (JSON), kept on this device per pack |

There is no `fetch`, no `localStorage` (the frame has none; use `ctx.storage`), no `alert`, popups or forms, and no
access to anything of Playdeck.

## Security model

The goal: a pack, however hostile, can't read or change Playdeck's storage, profiles, cloud session or tokens, cookies
or other games' data, can't run code in Playdeck's origin and can't weaken Playdeck's Content-Security-Policy.

1. **Opaque origin.** The code runs only in `pack.html`, loaded as `<iframe sandbox="allow-scripts">` *without*
   `allow-same-origin`. The frame's origin is `null`: `localStorage`, `indexedDB` and `document.cookie` throw a
   `SecurityError`, and the app's window (`parent.document`, `parent.App`) is cross-origin. Without `allow-popups`,
   `allow-forms`, `allow-modals` or `allow-top-navigation` it can't open windows, submit forms, show dialogs or
   navigate the app.
2. **No network.** `pack.html` has its own policy (as a header from `tools/headers.mjs`, detached from `/*` in
   `_headers`, and the same in a `<meta>` tag for hosts without headers):
   `default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'`.
   No fetch, WebSocket, external script, image, font or frame, and no `eval`.
   *Why not a srcdoc or blob: frame?* Those inherit the app's policy (`script-src 'self'`), which forbids the inline
   code a pack is; making them work would mean relaxing the app's own policy. A separate page with a separate, stricter
   policy keeps the app's CSP exactly as it was.
3. **Downloading without widening connect-src.** The app's `connect-src` only allows Playdeck's servers. A pack from
   an address is fetched by `pack-fetch.html`, another `sandbox="allow-scripts"` frame with its own policy
   (`connect-src https: http://localhost:* http://127.0.0.1:*`, nothing else). It runs no pack code and only passes
   the text to the app. Its requests have an opaque origin and carry no cookies or credentials.
4. **One door: validated messages.** The app accepts a message only when `event.source` is that pack's own frame
   and `event.origin` is `"null"`; then a token bucket (60 at once, 30 per second), then `checkMessage()` in
   `js/packs/rules.js`: a plain object, `pdp: 1`, a known type, exactly the known fields with the right types and
   ranges, at most 32 kB. Anything else is dropped and counted; after 200 dropped messages the app stops the pack.
   Which pack a message belongs to comes from the frame, never from the message, so a pack can only write its own
   storage. Toasts always start with the game's name, so a pack can't pose as Playdeck.
5. **Untrusted text, rendered as text.** Name, description, author and the other manifest fields are checked
   (lengths, no control or bidi-override characters), and the app only ever puts them in the page as text nodes. The
   icon is text or the name of one of Playdeck's own icons, never SVG or HTML from the pack. The homepage must be
   https and opens with `rel="noopener noreferrer"`.
6. **Separate storage.** Packs and their values live in their own IndexedDB database (`playdeck-packs`), not under the
   `playdeck:` prefix: they never sync to the cloud and never mix with progress. The app's own state changes only in
   the two ways described under *Rewards*.
7. **Leaving the sandbox.** If the frame loads a second document (the pack navigated itself away), the app stops it.
8. **Replays.** For a replay the app posts `{ pdp: 'rec', src, port }` to the frame: a recorder (`frameRecorder` in
   `js/core/clip.js`) that `pack.html` runs as an inline script, with the port of a `MessageChannel` of its own. It
   posts snapshots of the page, its styles, taps and keys, the video of its largest canvas and the sounds the pack
   plays itself (`pack.html` hands it every Web Audio node that plays to the speakers) through that port, never
   through the message channel above. The pack runs in the same frame and can post anything there, so the app
   checks every message (known types, types and sizes of every field, at most 2 MB a snapshot, 30 MB a piece of video,
   the totals of every clip) and closes the port after 40 bad ones. The recording is never put in the app's page:
   `js/shell/replay.js` shows it in `clip-view.html`, another `sandbox="allow-scripts"` frame whose policy runs only
   its own script (`script-src 'nonce-pdclipview'`: no script of the recording, no event handler attribute, no
   `javascript:` address) and allows no network. It also cleans every snapshot (no scripts, frames, objects, links,
   event handler attributes or addresses other than pictures in `data:` and `blob:`). The camera and microphone are
   recorded by the app itself; the pack never gets them.

What a pack *can* do: anything inside its own frame (draw, use CPU, play sound through the app, save up to 64 kB),
and navigate its own frame to another address, which the app notices and stops. The only things such a navigation
could carry along are what the pack has anyway: its own saved values, the language and the theme colours. Only install
packs from people you trust; this is said on the consent screen too.

Reports about the isolation of packs are in scope of [SECURITY.md](../SECURITY.md).

## The protocol

All messages are structured-clone objects sent with `postMessage`. The app always posts with target `'*'`, because the
frame's origin is opaque; it only sends a pack its own data.

App → `pack.html`:

| Message | When |
|---|---|
| `{ pdp: 'init', id, code, seed, lang, theme: { dark, colors }, store }` | once, after the frame's `boot` |

`pack.html` → app, all `{ pdp: 1, t, … }`:

| `t` | Fields | The app |
|---|---|---|
| `boot` | | sends `init` (a second `boot` is dropped) |
| `ready` | | the game is mounted; the round's clock starts |
| `finish` | `win?` boolean, `score?` number (±1e9) | once per round: XP, *Explorer*, the end screen |
| `sound` | `name`: one of the six sounds | plays it |
| `vibrate` | `ms`: 0–400, or a list of up to 8 | vibrates |
| `toast` | `text`: 1–140 characters | shows "<name>: text", at most one per 1.5 s |
| `store` | `key`: `[A-Za-z0-9_.:-]{1,64}`, `value`: a string up to 8 kB, or `null` to remove | saves it for this pack |
| `error` | `msg`: up to 300 characters | logs a warning |

`App.packs.dropped()` tells how many messages were dropped since the app started (used by the tests).

App → `pack-fetch.html`: `{ pdf: 'get', n, url }`; back: `{ pdf: 1, t: 'boot' }` and
`{ pdf: 1, t: 'got', n, ok, kind: 'file', text }`, `{ …, kind: 'folder', manifest, code }` or `{ …, ok: false, error }`.

## The starter collection

Every folder in `packs/` is also served with the site, so a new player finds games in the section straight away:

| Pack | Category | |
|---|---|---|
| `example-dice` | board | Pig Dice, the example |
| `number-ladder` | logic | Place ten numbers in order, one at a time, without seeing what comes next |
| `peg-jump` | board | Peg solitaire on the 33-hole cross board |
| `last-match` | board | Take 1 to 3 matches against the computer; whoever takes the last one loses |
| `sum-snap` | puzzle | Tap tiles that add up to the target, 60 seconds |
| `star-catch` | arcade | Catch falling stars, dodge the rocks |
| `odd-one-out` | trivia | Ten rounds of four words; one doesn't belong |

`npm run build` writes each as `dist/packs/<id>.pack.json` and the list as `dist/packs/index.json`
(`{ "playdeck": "starters", "v": 1, "packs": [{ "file", "bytes", "manifest" }] }`, `starterFiles()` in
`tools/pack.mjs`); `npm start` serves the same files. A pack that doesn't pass the checks stops the build.

The app fetches `packs/index.json` at startup (same origin, so the app's own `connect-src 'self'` covers it; the
service worker keeps a copy for offline use) and shows the starter games that aren't installed in the home section and
under *To get you started* on `#/packs`. Installing one fetches `packs/<id>.pack.json`, runs the same
`parsePack()` checks and shows the same consent screen, with *Playdeck starter collection* as the source. From then on
it is an ordinary installed pack (source `{ kind: 'starter', url }`): sandboxed, the same XP rules, and *Update* shows
when the collection has another version. Adding a game to the collection is adding a folder to `packs/`.

## Limits

| | |
|---|---|
| Pack file (manifest and code) | 300 kB, like the budget of a core game file |
| One message from a pack | 32 kB |
| Message rate | 60 at once, then 30 per second; 200 dropped messages stop the pack |
| Toasts | 140 characters, one per 1.5 seconds |
| Storage per pack | 64 keys, 8 kB per value, 64 kB in total |
| XP | 5 per finished round, +3 for a win, 30 per day for all packs, nothing for rounds under 2 seconds |

## Turning packs off

A deployment that doesn't want community games sets `packs: false` in `js/config.js`. Then there is no home section,
`#/packs` and `#/pack/<id>` go to the home screen, `?pack=` links are ignored (and removed from the address), and
`pack.html`, `pack-fetch.html` and `js/packs/` are never loaded. See [self-hosting.md](self-hosting.md).

## Promote to core

A pack that players like can become a real Playdeck game, with records, the daily challenge, duels, levels and
achievements. Packs use a subset of the game contract on purpose, so the move is mostly copying:

1. Create the core game with the same id: `node tools/new-game.mjs <id> "<English name>" <cat> ["<Dutch name>"] --by <github-username>`
   (see [Adding a game](game-contract.md#adding-a-game)). This writes `js/games/<id>.js` and adds the id to
   `js/games/registry.js`. Pick another id if the pack's id would clash with a different game.
2. Move the body of the pack's `mount(root, ctx)` into the new file's `mount`. Map the pack's `ctx` to the full one:
   `ctx.rng()` → `ctx.rng.next()` (or `ctx.rand(n)` → `ctx.rng.int(n)`), `ctx.sound(name)` → `ctx.sfx[name]()`,
   `ctx.storage` → `ctx.records` or `App.records(id)`, `ctx.T` → `App.T`. Move CSS into the game's `css` field and
   the help into `help`.
3. Move the manifest: `name` and `desc` become `T('…', '…')`, `cat` stays, `icon` becomes an SVG icon or `art`, `by`
   is the GitHub username of the author (with their permission), `added` is today. Keep the license compatible with
   Playdeck's MIT license, or ask the author to relicense; credit them in `credits` if the code was theirs.
4. Add what only core games can have: `score` (then duels, records and leaderboards follow), `daily`, `levels`,
   `achievements`. Run `node tools/check.mjs`, `npx biome ci .` and the tests (`tests/games.spec.mjs` covers every
   game automatically), and open a pull request.
5. Afterwards players can remove the pack; its saved values don't carry over to the core game.

## Files

| File | |
|---|---|
| `js/shell/packs.js` | startup: the installed list, the home section, the routes and `?pack=` links |
| `js/packs/rules.js` | the checks for manifests, pack files, addresses and messages (shared with `tools/pack.mjs`) |
| `js/packs/ui.js` | installing, the consent dialog, the player and its message handling (loaded on demand) |
| `css/packs.css` | styles (loaded on demand) |
| `pack.html` | the sandboxed player with the runtime that gives a pack its `ctx` |
| `pack-fetch.html` | the sandboxed downloader for packs from an address |
| `tools/pack.mjs` | `npm run pack`: build or check a pack |
| `packs/example-dice/` | the example pack |
| `packs/<id>/` | the other packs of the starter collection, served as `packs/index.json` and `packs/<id>.pack.json` |
| `tests/packs.spec.mjs` | install, play, isolation, message checks, removing, the starter collection and the config flag |
