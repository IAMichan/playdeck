# The game contract and `ctx`

Every game is one file, `js/games/<id>.js`, that calls `App.register({...})` (or `App.registerBoardGame({...})` for a
turn-based board game). The shell does everything around it: the home screen card, help, settings, the end screen,
XP, records, achievements, daily challenge, duels, levels, leaderboards and offline caching.

The contract is enforced in two places:

- `App.validateGame` in [`js/core/registry.js`](../js/core/registry.js) checks every field at runtime. A game that
  breaks the contract is not registered, and the rest of the app keeps working.
- [`tools/check.mjs`](../tools/check.mjs) checks the registry, the credits fields (`by`, `added`, `changes`), the
  performance budget and that every game registers in the sandbox used for lazy loading.

Contents: [Adding a game](#adding-a-game) · [The contract](#the-contract) · [Lazy loading rules](#lazy-loading-rules) ·
[ctx](#ctx-in-short) · [Tune and the Sandbox](#tune-feel-settings-and-the-sandbox) · [Levels](#levels) · [Tutorials](#tutorials) · [Board games](#board-games) · [Make your own](#make-your-own-editor-and-gallery) ·
[Weekly tasks, family leaderboard and share images](#weekly-tasks-family-leaderboard-and-share-images) ·
[Languages](#languages) · [Quality rules](#quality-rules)

For 2 to 6 devices playing together, see [multiplayer.md](multiplayer.md).

## Adding a game

```bash
npm run new-game                                                    # asks a few questions

node tools/new-game.mjs <id> "<English name>" <category> ["<Dutch name>"] [--multiplayer | --board] [--by <github-username>] [--start]
node tools/new-game.mjs spaceship "Spaceship" arcade                # solo game
node tools/new-game.mjs heist "Heist" logic --multiplayer           # 2–6 player Online + Offline room game
node tools/new-game.mjs hex "Hex" board --board                     # 2–4 player turn-based board game
```

1. `tools/new-game.mjs` creates `js/games/<id>.js` from a working template, adds the id to the end of
   `js/games/registry.js` and brings `README.md` up to date (`tools/readme.mjs`). Your GitHub username goes into `by`
   (from `--by`, `git config github.user`, the GitHub CLI or the owner of your fork) and today's date into `added`.
2. Build the game in `mount(root, ctx)`.
3. Run `node tools/check.mjs`. The game shows up on the home screen, works offline and automatically gets XP,
   records, achievements and (with `score`) duels and leaderboards. `tests/games.spec.mjs` smoke-tests it in
   Chromium and WebKit without any extra work.

Categories (`cat`) are internal keys: `logic`, `puzzle`, `words`, `arcade`, `board`, `cards`, `trivia`. Display them
with `App.catLabel(cat)`. A new category is one line in `App.CATS` (`js/core/registry.js`) plus a colour in
`css/app.css`.

## The contract

```js
const T = App.T;                // every user-visible string: T('English', 'Nederlands')
App.register({
  id: 'mygame',                 // required: lowercase letters, digits, -
  name: T('My game', 'Mijn spel'),  // required
  cat: 'puzzle',                // required: logic | puzzle | words | arcade | board | cards | trivia
                                //   (internal keys; display with App.catLabel(cat))
  desc: T('One sentence.', 'Eén zin.'),  // required
  by: 'your-github-name',       // required by tools/check.mjs: your GitHub username, or a list of them
  added: '2026-12-07',          // required by tools/check.mjs: the day the game was added
                                //   → shown with the game, in the changelog (#/changelog) and the credits (#/credits)
  icon: '<path d="…"/>',        // required: SVG content, viewBox 0 0 24 24, stroke 1.8
  art: '<rect .../>',           // required by tools/check.mjs: the illustrated tile, viewBox 0 0 48 48 (or an entry in
                                //   js/shell/gameart.js). See "Illustrated tile" below.
  mount(root, ctx) {},          // required: build the game in root

  help: T('<p>Rules…</p>', '<p>Regels…</p>'),  // how to play (shown automatically the first time)
  controls: [                   // keyboard, controller and touch, shown as 'Controls' under the help; see Keyboard and controller
    { keys: 'Arrows', pad: 'dpad', do: T('Choose a square', 'Kies een vakje') },  // focus only: no touch
    { keys: 'F', pad: 'X', touch: T('Tap and hold', 'Tik en houd vast'), do: T('Place a flag', 'Vlag zetten') },  // pad X now presses F
  ],
  css: '.mygame { … }',         // own CSS, only loaded when the game opens; prefix your classes
  tags: 'search words',
  badge: T('New', 'Nieuw'),
  order: 10,                    // position on the home screen (default: the order in js/games/registry.js)
  preview() { … },              // optional illustration for the 'You might like this too' card on the home screen
  score: { unit: 'time' | 'points' | 'moves', better: 'min' | 'max' },  // → records, duels, leaderboards
  daily: true,                  // takes part in the daily challenge (requires score)
  duel: false,                  // turn duels off (on whenever there is a score)
  players: { min: 2, max: 4 },  // players on one device; they are then in ctx.players
  multiplayer: { min: 2, max: 6, devicesOnly: true }, // custom 2–6p Online + Offline game using ctx.multiplayer()
                                //   nearbyOnly: true → only over Nearby (real time that needs a direct connection)
  online: false,                // no Nearby/Online: on by default for board games and games with players.max >= 2
  computer: true,               // has its own computer opponent (board games always do); shown on the game's web page
  async: false,                 // turn off At your pace for a board game
  setup: true,                  // the game picks its own players; otherwise the shell shows 'Play together'
  surprise: false,              // needs other players or devices: left out of 'Surprise me' on the home screen
  zen: { hide: ['t'] },         // offers Zen mode (true, or the bar keys to hide; default ['time']), see Zen mode below
  undo: true,                   // the shell shows Undo in the top bar (Ctrl/Cmd+Z); register it with ctx.onUndo
  hints: { max: 3, cost: T('Costs a star', 'Kost een ster') }, // or true: Hint in the top bar (H), via ctx.onHint
                                //   explain: true → explained hints with App.hintCoach, see "Zen mode, Undo and Hint"
  tv: { min, max, options, screen(stage, room, info, api), phone(stage, room, info, api) }, // big screen layout, see multiplayer.md
  // ctx.finish in mode 'local': pass winner (index, -1 = draw) and preferably ranking and points,
  // so the game counts towards game night. Games with a score automatically take part as a race (2–6p Nearby/Online).
  bestLabel: (rec) => T(rec.get('stat:wins', 0) + ' won', rec.get('stat:wins', 0) + ' gewonnen'),   // line on the card
  achievements: [{ id: 'fast', name: T('Fast', 'Snel'), desc: T('Win in under 1 minute', 'Win onder 1 minuut'), icon: 'bolt', test: (ev) => ev.win && ev.score < 60 }],
  // ev = { game, mode, win, score, hints, options, level?, levelStars?, data? }; data = ctx.finish({ data })
  levels: {                     // level map with stars and unlocking (#/<id>/levels), see Levels below
    count: 60,
    worlds: [[T('Beginner', 'Begin'), 1], [T('Advanced', 'Gevorderd'), 21], [T('Expert', 'Expert'), 41]],
    get: (n) => ({ options: { level: n < 20 ? 'easy' : 'hard' }, goal: T('Solve within 3 minutes', 'Los op binnen 3 minuten'), stars: [300, 180, 120] }),
  },
  credits: T('Sounds by …', 'Geluiden van …'),  // optional thanks: inspiration, sounds, word lists by others
  changes: [                    // optional: every change to the game after it was added, oldest first
    { by: 'your-github-name', date: '2026-12-09', what: T('Added a hard mode', 'Moeilijke stand toegevoegd') },
  ],                            //   → shown in the game's settings (gear at the top), the changelog and the credits
  needs: ['chess'],             // only if your file uses another game's file (App.chess): that one loads first
  data: ['dict-nl'],            // shared data files your game reads (js/data/<name>.js → App.DATA['dict-nl']), loaded first;
                                //   list new ones in PLAYDECK_DATA in js/games/registry.js
  tune: [                       // required by tools/check.mjs: values players may change, each within a range you tested,
    { key: 'speed', name: T('Speed', 'Snelheid'), min: 0.5, max: 2, step: 0.1, def: 1 },   // only in the Sandbox
    { key: 'sens', name: T('Sensitivity', 'Gevoeligheid'), min: 0.5, max: 2, def: 1, feel: true },  // in every mode
  ],                            //   read with ctx.tune('speed'); see "Tune: feel settings and the Sandbox" below
  create: { … },                // Make: an editor for players' own puzzles and maps, see below
  tutorial: { steps: [ … ] },   // a guided first round with coach marks, see Tutorials below
});
```

Unknown fields are rejected, so a typo in a field name shows up as a console error and a failing smoke test.

Every game automatically gets achievements for playing and winning, and with `levels` also for levels and stars.

## Illustrated tile

Every game has an illustrated tile (`art`): the home screen, shelves, cards and share images show it instead of the
line icon. `npm run check` fails for a game without one, and warns while the template's placeholder object
(`data-placeholder`) is still in it. Draw it in the same style as the other games:

- SVG content for viewBox `0 0 48 48`.
- The tile: `<rect x="1" y="1" width="46" height="46" rx="11">` in the category colour (logic #7B5CC8, puzzle #3A78C9,
  words #4E9F5E, arcade #D6453D, board #EE8E33, cards #2E9C9A, trivia #E0679A) with a 2px ink outline (#231F2A).
- A light diagonal highlight (`<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/>`) and a soft
  ground shadow (an ellipse with ry 2.6 in `rgba(35,31,42,.24)`) under the object.
- One large, flat object that says what the game is, with a 2px ink outline, saturated colours, a thickness edge
  underneath where it fits (a darker copy 2 to 3 units lower) and a white glint. No text beyond a letter or digit.
- It must read at 44px: check it next to the other tiles in its category.

Examples: `js/shell/gameart.js` (with helpers for cards, letter tiles and pieces) and the `art` of
`js/games/word-swipe.js`, `js/games/planet-drop.js` and `js/games/dice-five.js`.

## Lazy loading rules

The build (`tools/meta.mjs`) runs every game once in a sandbox and writes the data fields above into
`js/games/meta.js`. The app starts on that alone and only loads `js/games/<id>.js` when the game opens
(`js/core/loader.js`). So:

- Keep `name`, `desc`, `levels.count`/`worlds` and `achievements` (without `test`) plain data that does not depend on
  anything outside your file.
- Don't read another game's file at load time without listing it in `needs`.
- Put large data (word lists, puzzle banks) in `js/data/<name>.js` and list it in `data` and in `PLAYDECK_DATA`.

`tools/check.mjs` enforces a performance budget: at most 300 kB per game file, at most 8 kB per game in
`js/games/meta.js`, and at most 900 kB of scripts and CSS before the first screen.

`js/games/meta.js` is generated, never committed (it is in `.gitignore`). Without it (for example with `npx serve .`)
the loader simply loads every game at startup.

## ctx in short

`ctx` ([`js/core/context.js`](../js/core/context.js)) is the only API a game uses.

| Part | What |
|---|---|
| `ctx.rng`, `ctx.rand(n)`, `ctx.pick(a)`, `ctx.shuffle(a)` | **Seeded** randomness. Never use `Math.random()` for game content, or daily challenges and duels break. |
| `ctx.mode`, `ctx.session` | `solo`, `daily`, `duel`, `level`, `local`, `nearby`, `online`, `async` (At your pace), `custom` (a creation from Make), `replay` (board games only, handled by the engine) |
| `ctx.tune(key)`, `ctx.sandbox` | A value from the game's `tune` list, always within its range. `ctx.sandbox` is true in the Sandbox (a solo round where nothing counts). See below. |
| `ctx.players` | The players on one device when the game declares `players` |
| `ctx.multiplayer(cfg)` | **Drop-in 2–6 player Online + Offline component**: renders host/join/QR/code/lobby UI and passes a unified `room` to `onStart(room, stage, info)`. See [multiplayer.md](multiplayer.md). |
| `ctx.room`, `ctx.net` | Unified room object (and transport) in shell-launched Nearby/Online games |
| `ctx.custom` | The data of a player's own creation to play (Make), or `null` |
| `ctx.option(key, def)` / `ctx.optionSeg(key, [[v, label]], def)` | Settings (difficulty, size) as a compact choice button. Fixed in daily/duel/level; changing one restarts the game. |
| `ctx.finish({ win, score, hints?, title?, text?, stats?, shareGrid?, data? })` | Always call at the end. The shell handles sound, confetti, XP, records, duel, daily, weekly tasks and the end screen. `shareGrid` (an array of emoji rows) goes into the share text and the share image. |
| `ctx.bar([...])`, `ctx.choice()`, `ctx.seg()`, `ctx.btn()`, `ctx.toggle()`, `ctx.timer()` | UI building blocks in the house style. `choice` for settings (drop-down menu; put them together in one `g-row`), `seg` for buttons used during play (e.g. Fill/Cross) |
| `ctx.wizard({ steps, done, remember })`, `ctx.cards()` | Step-by-step setup for games with several choices before the start (party games: players, theme, rounds). One question per screen with a progress track, Back/Next, then an overview with Change per row and the start button. Each step: `{ label, title, hint?, body: () => Node, summary: () => text | lines, check?: () => problem | null }`; a step without `body` only shows in the overview. `summary` may return a list (one line each, e.g. per team), an item being text or `[main, detail]` with the detail smaller under it. `check` returns what is wrong (e.g. a team with one player): Next, a later step on the track and Start stop at that step and say why, and the message goes away once it is fixed (see js/games/explain-it.js). `hint` may be a function. `remember: 'setup'` opens the overview directly once a game was started, so regulars start in one tap. `ctx.cards([[value, label, desc], ...], value, onChange, label)`: big choice cards with a line of explanation, for a wizard step. Example: js/games/know-each-other.js. Both come from js/core/wizard.js, which loads after the start: until it is there they return a placeholder that becomes the real element, so append the result and do not read into it right away. |
| `ctx.settings(rows)` / `App.settingsCard(rows)` | Settings card for a start or lobby screen: one row per setting, name left, control right. `rows` holds `[label, control]` pairs or `ctx.choice`/`ctx.optionSeg` controls (name from their label). Not for the in-game `g-row`: those move behind the gear in levels. |
| `ctx.canvas(w, h)`, `ctx.loop(fn)`, `ctx.swipe(el, fn)`, `ctx.keys(fn)` | For arcade games. In full screen the shell shows the canvas from edge to edge: the scene keeps its size and shape, in the middle, and what the game draws over the whole width or height of it (`fillRect`, `clearRect`, `drawImage`: a sky, a table, a floor) is carried on to the edges of the screen (js/shell/fit.js). Hints under the game (a class ending in `-hint`) step aside there. A game that draws more of its world for the shape of the screen sets `wrap.dataset.fill = 'own'` and does it itself with `resize(w, h)`, which `ctx.canvas` also returns (js/games/spiral-bounce.js). |
| `ctx.input.grid()`, `ctx.input.on()`, `ctx.input.buttons()` | Keyboard and controller, see below |
| `ctx.on()`, `ctx.interval()`, `ctx.timeout()`, `ctx.cleanup()` | Cleaned up automatically on leaving or restarting |
| `ctx.save(state)`, `ctx.load()`, `ctx.clearSave()` | Resume a game (separate per mode) |
| `ctx.live(score)`, `ctx.elapsed()` | Live score for ghost duels. Games with a `points` score whose highlighted bar item (`hl: true`) shows the score report it automatically; others call `ctx.live` when the score changes. |
| `ctx.setting()`, `ctx.stat()`, `ctx.best()` | Per-game storage within the active profile |
| `ctx.sfx.tap/good/bad/win`, `ctx.vibrate()`, `ctx.toast()` | Feedback |
| `ctx.tutorialStep(name)` | Tell a running tutorial that the player did a step (`waitFor: name`); a no-op otherwise |
| `ctx.onUndo(fn)`, `ctx.canUndo(bool)` | With `undo: true`: the shell's Undo button and Ctrl/Cmd+Z call `fn`; tell it when there is something to undo |
| `ctx.onHint(fn)`, `ctx.canHint(bool)`, `ctx.hintsUsed` | With `hints`: the Hint button and H call `fn`; return `false` when there was no hint to give (not counted). Counted hints go into `ctx.finish` when you pass no `hints` yourself |
| `ctx.zen` | `true` in a Zen round: drop time limits, move limits and fail states (see Zen mode) |
| `ctx.h`, `ctx.svg`, `ctx.icon`, `ctx.put(el, ...kids)` | DOM helpers (`js/core/dom.js`) |
| `ctx.placeholder({ art, title, text, actions, big, alert })` | The shared placeholder for something empty, missing or damaged, e.g. a custom level that no longer validates (`S.placeholder` in `js/shell/uiart.js`) |

## Keyboard and controller

Every game should be playable with a keyboard and a game controller. A controller needs no code of its own:
`js/core/input.js` turns its buttons into key presses (d-pad and left stick → arrow keys, A → Enter, B → Escape, the
other buttons → `GamepadX`, `GamepadLB` … or the key the game's `controls` gives them). So a game that works with the
keyboard works with a controller.

- **Grid games**: `ctx.input.grid(boardEl, '.cell', { cols })` moves a focus ring with the arrow keys and presses the
  cell as a tap would on Enter / Space / A. `secondary(cell)` (X, or key `x`) defaults to a right-click; `keys: { f:
  'secondary', ' ': false }` changes which keys do what, `false` leaves a key to the game.
- **Actions**: `ctx.input.on('undo', fn)` (also `confirm`, `back`, `secondary`, `tertiary`, `prev`, `next`, `hint`,
  directions); `opts.keys` maps extra keys. Return `false` when you did not use the key.
- **Arcade games**: `const b = ctx.input.buttons({ left: ['ArrowLeft', 'a'], fire: [' '] })`, then `b.held('left')` and
  `b.pressed('fire')` in `ctx.loop`.
- Call `e.preventDefault()` on every key your game uses (also Escape): keys nobody used go to the shell. Escape / B /
  Start open the game menu (Continue, How to play, Settings, Restart, Leave), LB / RB press the Undo and Hint buttons
  made with `ctx.btn(…, 'undo' | 'bulb')`, and in games without arrow keys of their own the arrows move the focus
  between buttons.
- Nothing reacts while a field has focus or a dialog is open.
- `controls`: one row per control, `{ keys, pad, touch, do }`. `keys` and `pad` are a string or a list (`pad`: `dpad`, `stick`,
  `A`, `B`, `X`, `Y`, `LB`, `RB`, `LT`, `RT`, `Start`, `Select`), `do` says what it does. A pad button in a row presses
  that row's first key (or, with as many buttons as keys, each button its own key). `touch` is a short text for phones
  and tablets (for example `T('Drag', 'Sleep')`, at most 48 characters); a row may have only `touch`. A game with `controls` needs `touch` in at least one
  row (`tools/check.mjs`): the help shows a tab per device and opens on Touch on a phone. Rows that only move the
  keyboard focus get no `touch`. Write keys as `Left`, `Arrows`, `Space` and so on (`ArrowLeft` works too). Without
  `controls` the help shows general controls.

## Tune: feel settings and the Sandbox

Every game lists the values players may change in `tune` (required by `tools/check.mjs`, with at least one Sandbox
value). The shell builds all the screens; the game only reads the values with `ctx.tune(key)`.

```js
tune: [
  { key: 'sens', name: T('Sensitivity', 'Gevoeligheid'), desc: T('How far …', 'Hoe ver …'),
    min: 0.5, max: 2, step: 0.05, def: 1, feel: true, fmt: (v) => Math.round(v * 100) + '%' },
  { key: 'grav', name: T('Gravity', 'Zwaartekracht'), min: 300, max: 2600, step: 50, def: 1400 },
  { key: 'size', name: T('Board size', 'Bordgrootte'), min: 6, max: 14, step: 1, def: 9, restart: true },
],
```

| Field | What |
|---|---|
| `key` | Letters and digits, unique. `ctx.tune(key)` returns the value. |
| `name`, `desc?` | Shown with the slider, in both languages with `T()`. |
| `min`, `max`, `def`, `step?` | The range and the default (the value the game had before). `ctx.tune()` never returns anything outside the range or off the step, also when storage holds something else. |
| `feel?` | `true`: a **feel setting**. It sits under the gear in every mode, also in daily challenges, duels and levels, so it may only change how the game *feels* (sensitivity, smoothing, animation speed, sound), never how hard it is or what the score means. |
| `restart?` | `true`: the value is read once (size, count, layout); changing it starts a new round. Without it the value must apply at once: read it where you use it (every frame, every move), not once at the start. |
| `fmt?` | `(value) => text` next to the slider, e.g. a percentage of the default or a unit. |

**The Sandbox** (`#/<id>/sandbox`, from the gear: *Sandbox*) is a solo round (`ctx.mode` is `'solo'`, `ctx.sandbox` is
`true`) with every value on a slider above the game. Its values are a separate copy, so the normal game never changes.
Nothing counts there: the shell skips records, XP, achievements, weekly tasks and duels, `ctx.setBest` and `ctx.setStat`
do nothing, and the save is separate. A game that writes progress itself (`App.records(...).set`) must check
`ctx.sandbox` first.

Rules for choosing values (`tests/tune.spec.mjs` plays every game with all values at the minimum, the maximum and mixed):

- **Nothing may break.** Pick ranges the game handles at every combination: no crashes, no endless loops, no
  unsolvable or unwinnable states that freeze the game, no physics that tunnel through walls, nothing off the screen or
  too slow to render. When a value has a limit in the code (a step size, a grid that must fit, a generator that must
  find a solution), stay inside it. Test the extremes yourself.
- **Interesting, not exhaustive.** Three to eight values that visibly change how the game plays: speeds, gravity, time
  limits, lives, counts, sizes, the computer's strength, how forgiving it is. Not internal details nobody notices.
- **The default is the real game.** `def` is exactly the value the game used before, so normal play is unchanged.
- **Feel only when it truly is.** If it can make the game easier or harder, it is not `feel`.
- Values that are fixed by daily challenges, duels or levels (`ctx.option`) stay options; `tune` is for what was a
  constant in the code.

## Levels

A game takes part in levels by passing `levels` (full description in [`js/core/levels.js`](../js/core/levels.js)):

```js
levels: {
  count: 60,                                   // number of levels
  get(n) → {                                   // n = 1..count, must always return the same for the same n
    options: { level: 'hard', ... },           // fixed options (as in the daily challenge, via ctx.option)
    goal?: 'Solve within 3 minutes',           // short task, shown in the bar and on the map
    pass?(res) → boolean,                      // passed? (default: res.win). res = { win, score, hints, draw, data }
    stars?: [one, two, three] | (res) → 0..3,  // thresholds for res.score in the direction of game.score.better
  },
  worlds?: [['Start', 1], ['Advanced', 21, 'attic']], // optional chapters on the level map; the third item picks a scene
}
```

**Endless levels.** Add `endless(k, n)` and the levels never run out: after the `count` fixed levels, level `count + k`
comes from `endless(k, n)` (same shape as `get`). Generate it from `k` alone, so it is the same for everyone, and make
it a little harder as `k` grows, without a last level and without becoming impossible:

```js
levels: {
  count: 60, get: snakeLevel,
  endless: (k, n) => ({                                         // k = 1, 2, 3 … after level 60
    options: {
      var: App.levels.cycle(k, ['gold', 'portal', 'shrink']),  // variety: a rotation of variants
      speed: Math.round(App.levels.grow(k, 4, 8, 25)),          // from 4, rising towards 8 (halfway after 25 levels)
    },
    goal: …, stars: …,
  }),
}
```

`App.levels.grow(k, from, to, half)` rises from `from` towards `to` and never reaches it, so a number keeps going up
but stays playable; `App.levels.cycle(k, list)` rotates variants and `App.levels.tier(k, size)` counts rings of `size`
levels (a boss every ring, for example). The level map shows the fixed worlds, then chapters of ten endless levels
(*Endless 1*, *Endless 2* …, the last few only).

A game with levels but no `endless` of its own still gets endless levels (`App.levels.fill`, called by
`App.register`): its hardest fixed levels again, each with its own seed, so a new board, deal or puzzle. Every ring of ten
the pool narrows towards the very last level and the bar rises: from *Endless 2* you need the base level's two-star mark
to pass, from *Endless 4* its three-star mark. Board games with the 30 standard levels get them this way too. Your own
`endless` is better when the game has numbers that can keep rising (Color Sort, Higher or Lower and Timeline have one). Pass
`endless: false` for hand-made levels that would only come back the same: Mini Golf, Little Bot, Alchemy, Chess
Puzzles, Ricochet, Paradox Paths and Detective do.

In a level `ctx.mode === 'level'`, `ctx.session.level` is the number, and `ctx.rng` and the options are fixed, so level
n is the same for everyone. Board games get 30 standard levels against an ever stronger computer unless they pass their
own `levels` (or `levels: false`).

## Tutorials

Instead of (or next to) the `help` text, a game can teach itself with a short guided first round. The first time a
player opens the game (solo), the shell offers "Show me" or "Skip" instead of the help dialog; the help dialog then has
"Show me how" to play it again. "Show me" starts a **practice round**: the tutorial's `options` and `seed` are fixed,
nothing is saved over the player's own game, and the end of the round does not count for records, XP or daily results.
Whether a profile finished or skipped the tutorial is stored per profile (`tut:<game>`).

```js
tutorial: {
  options: { level: 'easy', var: 'mini' },   // optional: fixed options for the practice round (locked, as in a daily)
  seed: 2026,                                // optional: the same puzzle every time, so every step fits
  steps: [                                   // 1 to 12 steps
    { target: '.sd.board', text: T('Fill every row, column and box…', 'Vul elke rij, kolom en vak…') },
    { target: '.sd.board > div:not(.given)', waitFor: 'select', text: T('Tap an empty cell.', 'Tik op een leeg vakje.') },
    { target: (root) => root.querySelector('.sd-pad'), waitFor: (root) => root.querySelector('.err, .flash'),
      text: T('Now tap a number.', 'Tik nu op een cijfer.') },
  ],
},
```

- `text`: plain text in both languages (no HTML), one or two short sentences.
- `target` (optional): a CSS selector inside the game's root (the first match) or a function `(root) → element`. It is
  looked up again while the step is shown, so a board that redraws is fine. Without a target the bubble sits at the
  bottom of the screen.
- `waitFor` (optional): the step waits until the player really does the move. Either an event name that the game
  reports with `ctx.tutorialStep(name)` (letters, digits, `-`, `_`, `:`), or a predicate `(root) → truthy` checked a few
  times per second. Without `waitFor` the step has a Next button.

The coach marks ([`js/core/tutorial.js`](../js/core/tutorial.js), loaded the first time a tutorial starts) dim the
screen around a spotlight on the target, with a speech bubble in the toy style. They are accessible: the bubble is a
labelled non-modal dialog, each step is announced in a polite live region, focus goes to Next or into the control the
player has to use and back where it was at the end, Escape or "Skip tutorial" ends it, and nothing moves with
`prefers-reduced-motion`. `App.validateGame` checks the spec (unknown fields are rejected), and `tests/tutorial.spec.mjs`
checks that every tutorial is valid and that its first target exists. Sudoku (`js/games/sudoku.js`) is a short,
complete example; `tools/new-game.mjs` puts a commented one in every new game.

## Board games

Turn-based games use `App.registerBoardGame` and only supply rules and a view. That gives them for free: playing
against the computer (minimax with alpha-beta based on `evaluate`), together on one device, 2–6 player Nearby and
Online, and At your pace.

```js
App.registerBoardGame({
  id, name, cat, desc, icon, help?, tutorial?, css?, players: { min, max },
  options?: [{ key, label, choices: [[value, label]], def }],
  rules: {
    setup(rng, options, nPlayers) → state        // JSON-serializable, with state.turn (index of the player to move)
    moves(state) → move[]                         // legal moves of the player to move
    apply(state, move) → state                    // pure: return a new state
    result(state) → null | { winner: index | -1 } // -1 = draw
    evaluate?(state, player) → number             // for the default AI (minimax)
    ai?(state, level, rng, ctl) → move | Promise  // custom AI (overrides minimax); an AI that thinks in time
                                                  // slices returns a Promise and stops once ctl.cancelled (Go)
    autoPass?: true                               // with no moves the turn passes automatically (Reversi)
    pass?(state) → state                          // how a turn is passed
    valid?(state, move) → bool                    // for games with too many moves to enumerate
    points?(state, seat) → number                 // with score: the score of seat in a round against the computer
  },
  view: { mount(el, api) → { render(state, info) } },
  undo?: false                                    // no 'Undo' against the computer (hidden information)
  score?, daily?, duel?, bestLabel?               // as in App.register: see "Score and daily challenge" below
});
```

**Score and daily challenge.** A board game with `score` and `rules.points` gets records, leaderboards and duels for
its rounds against the computer: the engine finishes such a round with `score: rules.points(state, mySeat)` (and
reports it with `ctx.live` after every move, for ghost duels), win or lose. With `daily: true` it is also in the daily
challenge. A daily challenge or duel skips the setup screen and plays straight against the computer with the fixed seed
and options; the computer's level is the option `ai` (default `'1'`, normal). Rounds together on one device or with
other devices never get a score. Make the points reward how well you won (pieces or health left, fewer moves), so two
wins are not the same score. Without `bestLabel` the card shows how often you beat the computer.

`api.move(m)` makes a move for the player to move (if that player is local), `api.legal(state)` returns the legal
moves and `api.ctx` is the regular game context.

At your pace replays a game from the seed using the list of moves stored on the server. That is why `setup` and `apply`
must be deterministic and moves small and JSON-serializable (at most 2 kB per move). Games with too many possible moves
to enumerate (such as Word Board, `js/games/word-board.js`) supply `rules.valid(state, move)`. If a game should not be
playable At your pace, pass `async: false`.

**Replays** come for free as well. The engine records the seed, the options, the players and every move of a finished
round and keeps the last 5 per game (20 in total) in `App.replays`, per profile. The end screen offers *Watch replay*;
the viewer (`js/shell/replay.js`, `#/replay`) rebuilds every position with `setup` and `apply`, checks each move with
`moves`/`valid`, and draws it with the game's own `view` in mode `'replay'`: `api.myTurn()` is always false,
`api.move()` does nothing and `info.replay` is true. A board game needs to do nothing, as long as its view draws a
position from `render(state, info)` alone (it should, for At your pace). A game whose replays would give away hidden
information or that cannot be replayed from its moves passes `replay: false` to `App.registerBoardGame`. Share links
carry the moves, so they use the same rules as At your pace: deterministic `setup`/`apply`, small JSON moves. With the camera or microphone switched on, a board game round is recorded as a clip as well (below), so its replay shows the player too; the end screen then opens that clip, the moves stay saved, and *Replays* lists the round once.

Every **other game** gets replays too, without any code: the shell records the round as it was on screen
([`js/core/clip.js`](../js/core/clip.js), started by `js/shell/view.js`). The stage is saved as HTML every time it
changes (at most 20 times a second, and on every keystroke in a field), the largest canvas as a video
(`canvas.captureStream` and `MediaRecorder`; where that is missing, as pictures a few times a second) and smaller
canvases as pictures. Taps, drags and keys are recorded too, so the replay shows a finger or pointer and the typing,
and so is the sound of `App.tone`/`App.sfx` (sounds a game makes some other way are not in the replay). Camera and
microphone are only recorded when the player switched them on in Settings (or in the game's own settings), with a badge on screen while they run: a tap hides it for that round and stops nothing (the camera and microphone are switched off in Settings or the game's settings only), and the player can drag it anywhere or hide it for good in Settings. The camera and microphone are on only while a game is open: between rounds of the same game they are switched off, and they stop for real as soon as the player leaves the game (the home screen, Settings, any other page) or switches them off in Settings. A round that ends with
`ctx.finish()` is kept (the last 5 per game, 20 in total, only on this device in IndexedDB); one that is left halfway
is thrown away. The end screen and the level screen offer *Watch replay* (`#/replay/clip/<id>`), which plays the
recording back read-only with the game's own CSS. Clips can't be shared as a link. To make this work well, keep what
the player sees in the stage (`root`) and draw a playing field on one canvas. A game whose replay would give
something away passes `replay: false` to `App.register`.

Games that run in a sandboxed frame, community games ([game-packs.md](game-packs.md)) and games made with AI, are
recorded too, through `App.clips.framed()` (or `S.frameClip()`, which loads js/core/clip.js first), a round from the
game being ready to its finish or game over. The app can't look into the frame, so it sends the frame a recorder
(`frameRecorder`, run by `pack.html` and `sandbox.html`) with a `MessageChannel` port: it posts the frame's page
the way a stage is recorded (snapshots without scripts, styles, taps and keys, the largest canvas as a video). Every
message is checked and capped, as the game can post anything there too; the replay shows that screen only in
`clip-view.html`, a sandboxed frame that runs no script of the recording and cleans what it shows (body `fr: 1`,
`c`: the styles over time). The camera and microphone are recorded by the app, as for every game. Their clips carry
the game's name and route (`meta.x`, `n`, `go`). The studio of Build with AI, where a game is made, records nothing.

During a round the player can **look back** (the referee button in the top bar): the shell shows the round so far and
holds the game meanwhile with `ctx.hold(true)`, which makes every `ctx.loop` wait, skips every `ctx.interval` and stops every `ctx.timer` and
the play clock. A game that runs its own `requestAnimationFrame` or `setInterval` reads `ctx.held` and stands still
while it is true. Against others over a network the game is not held.

The full contract is in the header of [`js/core/turnbased.js`](../js/core/turnbased.js);
[`js/games/tic-tac-toe.js`](../js/games/tic-tac-toe.js) is a complete, short example.

## Make your own (editor and gallery)

A game can let players build their own puzzles, levels or maps by adding a `create` block to `App.register`. The shell
then gives it everything else: a draft on the device, a live checklist, Test, a share link, publishing to the gallery,
likes, reports and a leaderboard per creation ([`js/shell/make.js`](../js/shell/make.js), routes `#/make`,
`#/gallery`, `#/c/<code>`).

```js
create: {
  check: 'unique',        // how Playdeck proves a creation works before it can be shared:
                          //   'unique'  the game's solver finds exactly one solution (logic puzzles)
                          //   'beaten'  the maker played it to the end in Test (maps and levels)
                          //   'valid'   the rules are enough (word lists, quiz questions)
  sizes: [[6, '6×6'], ...],          // optional: what to pick when starting (passed to blank)
  blank(size) { return { ... } },    // a new creation: plain JSON, at most 16 kB
  editor(el, ed) { ... },            // build the editor; ed is a ctx (seg, btn, on, canvas, ...) plus
                                     //   ed.data (mutate it), ed.change() after every change,
                                     //   ed.reset(data) to replace it, ed.onCheck(fn) for every check result;
                                     //   lay the tools out with ed.panel(heading, ...kids) (a card),
                                     //   ed.tools(...buttons) (an even grid) and ed.hint(text), see below
  validate(data) { return [] },      // rule errors in words for the maker (also guards against damaged data)
  solve(data) { return { count } },  // 'unique' only: count up to 2; optional msg and at (cells) for the editor
  texts(data) { return [...] },      // optional: every text the maker typed, checked for bad language
  summary(data), thumb(data),        // optional: one line and a 48×48 SVG for the gallery
  options(data),                     // optional: options to lock while playing (e.g. { level: 'hard' })
  css: '...',                        // optional: styles for the editor
}
```

In `mount`, play `ctx.custom` (the creation's data) instead of a generated round when it is set; `ctx.mode` is then
`'custom'` and nothing is saved. [`js/games/murderdoku.js`](../js/games/murderdoku.js) is the full example. The generic
check (`App.creator.check` in [`js/core/creator.js`](../js/core/creator.js)) runs size, name, texts, `validate` and then
the proof of its kind; `tests/make.spec.mjs` opens the editor of every game that has one.

The editor screen is a workbench: your editor fills `.mk-stage` on the left, and the shell puts the name, the checklist
and Publish, Test and Share in a card beside it (under it on a phone). Keep the board or canvas prominent and group
every other control in `ed.panel(heading, ...kids)` cards: a bold status line, an `ed.hint(text)`, buttons in
`ed.tools(...)` (a `ghost` button there gets a dashed outline, for Clear and the like) and segmented controls and
toggles. `.mk-stage` is a container named `mk-stage`, so put the board and the panels side by side with
`@container mk-stage (min-width: 740px)` rather than a media query; [`js/games/sudoku.js`](../js/games/sudoku.js) shows
the pattern.

Publishing to the gallery needs the online server; see [server/README.md](../server/README.md#make-and-gallery).

## Zen mode, Undo and Hint

- **Zen** (`zen` in the contract): a relaxed solo round, switched on per game and profile behind the gear (not in
  levels, daily, duels or multiplayer). The shell hides the bar items with the key `time` (or the keys in `zen.hide`),
  mutes sound effects unless 'Sounds in Zen' is on, shows a banner, and on finishing gives XP but never touches records,
  leaderboards or duels (`ctx.setBest` returns false; the round counts as mode `zen`). The game reads `ctx.zen` to drop
  its clock, time and move limits and ways to lose. In: Sudoku, Kakuro, Solitaire, Nonogram, Binairo, Lights Out,
  Sliding puzzle, Word search, Link-up.
- **Undo and Hint** (`undo`, `hints`): the shell draws the buttons in the top bar, with Ctrl/Cmd+Z and H. Other code
  (keyboard and gamepad layers) uses `App.view.undo()`, `App.view.hint()`, `App.view.canUndo()`, `App.view.canHint()`
  and `App.view.state()`. `hints.max` caps the hints per round (the button shows how many are left); `hints.cost` is
  shown in its tooltip. In: Sudoku and Kakuro (both), Solitaire (Undo), Binairo (Hint). Still with their own buttons:
  Merge tiles, Little bot, Alchemy, Chess puzzles, Draw & guess, Word board and the editors in Make.
- **Explained hints** (`hints: { explain: true }` and `App.hintCoach` in [`js/shell/assist.js`](../js/shell/assist.js)):
  a hint that teaches instead of just giving the answer. The first tap marks where to look with a short nudge ("Look at
  box 5: where can the 7 go?"), the second explains the deduction and marks the cells that prove it, the third applies
  it. Only the first tap counts as a hint, so hint counting, stars and XP stay as they were; with `hints.max` the
  follow-up taps still work after the last hint. The text goes to an `aria-live` region; marked cells get
  `data-hx="zone" | "why" | "goal"` (stripes, a dashed ring and a thick ring, so they read without colour, with stronger
  lines in high contrast and no pulse with reduced motion). Players can switch it off per game behind the gear
  ("Explain hints", on by default); a hint then applies the step at once.

  ```js
  const coach = App.hintCoach(ctx, {
    cell: (i) => cells[i],                 // the element of cell i on the .board
    key: () => grid.join(),                // changes whenever the board changes: an open hint closes
    find: () => myStepFinder(grid),        // the easiest logical step, or null: { name, nudge, text, zone, why, goal, apply }
    reveal: () => ({ goal: [i], apply }),  // the plain reveal when find() has nothing (the hint says so honestly)
    counted: () => { myHints++; },         // optional: once per counted hint, before anything is applied
    allow: () => true,                     // optional: false refuses a new hint (say why yourself)
  });
  ctx.onHint(coach.hint);                  // put coach.el under the board and call coach.check() from render()
  ```

  A step finder works on what is on the board, never on the solution, and must never claim a wrong deduction: a wrong
  entry on the board comes first as its own hint ("A mistake"). In: Sudoku (singles, pointing pair, box-line reduction,
  naked pair and triple, hidden pair, X-wing), Binairo (no three in a row, equal numbers, no twin lines, trying the
  options of one line) and Kakuro (last square, unique sum, required digit, crossing sums, narrowing down).
  `tests/hint-steps.spec.mjs` walks whole generated puzzles through each finder.

## Statistics

`App.progress.record` also keeps the last 100 rounds per game per profile (`js/core/history.js`, `hist:<game>`:
time, win, score, hints, mode, options). `#/stats/<game>` (from the gear and the profile) shows played, won, win rate,
best/average/median, streaks, a chart of recent scores with a table version, and a breakdown per difficulty. Older
rounds count from the totals and the records you already had. Zen rounds count as played, never for scores or streaks.

## Weekly event and seasons

Next to the three weekly tasks there is one **weekly event** (`js/core/events.js`, `App.events`): five games around a
theme (puzzle, words, arcade, brain, grand tour) with one goal each (play n times, win, win twice in a row, win
without hints), picked from a seed per ISO week, so it is the same everywhere without a server. Only solo-friendly
games with a score take part. A goal gives +40 XP, all five +150 XP and the theme's badge; progress is per profile
under `event:<YYYY-Www>`. Completed events and goals fill the **season** track (8 weeks, tiers Rookie to Legend),
shown on the event screen and the profile; seasons give titles and badges only. The home screen shows the event card
with a countdown to Monday; `#/event` has the details.

## Sticker book

Every game gets a sticker without doing anything (`js/core/collection.js`, `App.collection`): it is derived from
`App.games`, the profile's stats and its level stars, so there is nothing to add to a game file. Tiers: **bronze**
for a finished round, **silver** for a win (`ctx.finish({ win: true })`) or a cleared level, **gold** for 10 wins, or
for 15 cleared levels (all of them, with fewer) in a game with `levels`. A game that never reports a win can only
get bronze, so finish with `win` where winning makes sense. Players who played before get their stickers at once
(backfill from the stats), without announcements.

`App.progress.record` returns `stickers` (null when nothing changed): `{ got: [{ game, tier, was }], unlocks,
count, total, next }`. The end screen shows it (`S.stickerLine` in `js/shell/results.js`); screens without an end
screen of their own get a toast through `S.weekToast`. Sticker counts unlock cosmetic rewards only
(`App.collection.UNLOCKS`): avatar frames (`.avatar.fr-<id>`) and app colours (`<html data-accent>`, which swaps
`--hi`; every colour keeps its ink at 7:1 or more in light and dark). Four achievements count stickers, full category
sets and gold. Stored per profile under `stickers` (`{ seen, n, frame, theme }`), so cloud sync and backups carry
it. None of it is in the startup: `js/core/collection.js` and then `js/shell/stickers.js` with `css/stickers.css` (the
screen `#/stickers`, the home card, the end-screen note) load while idle (`App.loadStickers()`), and only the chosen colour
and frame are applied at the start (`App.profile.look` in `js/core/profile.js`). Check `App.collection` before using it.
A round finished before it loaded has no `stickers` in its result; it still earns them (they come from the stats), and
they are announced in a toast once the code is in (`App.collection.catchUp`).

## Weekly tasks, family leaderboard and share images

- **Weekly tasks** (`App.progress.weeklyQuests`, `weekState` in `js/core/progress.js`): every Monday three tasks,
  picked from a seed per week, so everyone gets the same ones without a server (for example "Play Sudoku 3 times",
  "Win 2 games on Hard", "Play 3 games with others"). Every finished round counts automatically via
  `App.progress.record`; a task gives +60 XP, all three another +100 XP. Progress is stored per profile under
  `week:<monday>`. Shown on the home screen, the daily challenge screen and the end screen.
- **Family leaderboard** (`App.progress.familyBoard`): all profiles on this device ranked by XP, on the profile screen.
- **Share image** (`js/core/sharecard.js`): the end screen and the daily challenge screen can share a result as a PNG
  card with the game's art, score and (with `shareGrid`) an emoji grid. Without file sharing the image is shown to save
  or copy.

## Languages

English is the default language; Dutch can be selected in Settings. The choice is stored on the device and switching
reloads the app, so every text is built again in the new language. The core is
[`js/core/i18n.js`](../js/core/i18n.js), which is loaded before everything else except `js/config.js` and
`js/core/legacy.js`:

- `App.T('English', 'Nederlands')` returns the text for the active language. Every user-visible string in the app and
  in the games is written this way, so each text sits right next to its translation.
- `App.lang` is `'en'` or `'nl'`; `App.locale` (`'en-GB'` or `'nl-NL'`) is for numbers and dates.
- Category keys (`logic`, `puzzle`, …) are internal; show them with `App.catLabel(cat)`.
- Games with word lists or questions carry real content for both languages and pick it by `App.lang`.
- Ids, storage keys and option values are English and never shown. Renaming a stored id or option value? Add it to the
  maps in [`js/core/legacy.js`](../js/core/legacy.js) so existing progress, links and duel codes keep working.

Other languages don't change the code: they are translation files in `locales/`, keyed by the English text of each
`T()` call ([translating.md](translating.md)). For that to work, keep each sentence whole in one `T()` call and put
numbers and names inside it (`` T(`${n} solved`, `${n} opgelost`) `` becomes the key `"{n} solved"`), and run
`npm run i18n` after changing texts. `App.lang` can then also be `'de'` and so on: pick content that only exists in
English and Dutch with `App.lang === 'nl'` or `App.baseLang`.

## Quality rules

- UI text is in English and Dutch via `App.T`; short and direct.
- Only colours from the CSS variables (`--ink`, `--surface`, `--accent` …), so light and dark both look right.
- Colour never carries meaning on its own: give pieces a shape, number or letter too, or add `data-sym="<index>"` and a
  rule in `css/a11y.css` so colour-blind mode shows a symbol ([accessibility.md](accessibility.md)).
- Motion: check `App.reducedMotion()` in scripts (not `matchMedia`); `@media (prefers-reduced-motion: reduce)` blocks
  in your CSS follow the player's setting automatically. Keep the screen on with `App.wake.hold()` (returns release).
- Works with mouse, touch and keyboard; no hover-dependent controls.
- Playable at 360 px wide.
- All randomness through `ctx.rng`, so daily challenges, duels, levels and races are the same for everyone.
- No network requests in games; online goes exclusively through `ctx.net`/`ctx.room`/`App.online`.
- No external scripts, fonts or images: the Content-Security-Policy only allows the site's own files and the app must
  work fully offline.
