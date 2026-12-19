# Changelog

Playdeck is continuously deployed: every merge to `main` goes live at https://playdeck.infaris.app. There are three
places to see what changed:

- **In the app**: Settings → Changelog (`#/changelog`) shows every game with who added it and when, and every later
  change to a game (from the `by`, `added` and `changes` fields of the game files). Each game's own settings show its
  history too.
- **GitHub Releases**: every version tag (`v*.*.*`) gets a [release](https://github.com/IAMichan/playdeck/releases) with
  notes generated from the merged pull requests, grouped by label (see [docs/releasing.md](docs/releasing.md)).
- **This file**: changes that matter to people who self-host or contribute (server migrations, configuration, tooling,
  the game contract), which neither of the above shows well. Format based on
  [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow [Semantic Versioning](https://semver.org).

## [Unreleased]

### Added

- A share image per game (`og/<id>.jpg`, `node tools/og.mjs --missing` for a new game): the game pages, their
  structured data and the welcome page's game list use it, and `sitemap.xml` lists it as an image sitemap. Every game
  page answers a few common questions (free, offline, players, online, phone) as text and `FAQPage` data. The frames
  that only run inside the app (`/sandbox`, `/pack`, `/pack-fetch`, `/clip-view`) are sent with
  `X-Robots-Tag: noindex, nofollow`; the start page has its hreflang and every page allows full snippets.
- Admin page (`#/admin`, `js/shell/admin.js`, `css/admin.css`) for accounts in the new table `sk_admins`: devices
  per day, the most played games (opened, finished, won, minutes), categories, modes, hours, what people search for and
  find nothing for, device, language, screens, and from the server the daily challenge, Online, At your pace, thumbs,
  the gallery with its reports, Build with AI and the weekly growth table. Settings shows a link for admins. Behind it,
  anonymous usage counts (`js/core/usage.js`, loaded while idle): totals per day, kind and key, without a player, account,
  device id or IP address, not counted with Do Not Track or Global Privacy Control. Run
  `server/migrations/2026-12-admin.sql`, expose `sk_usage_add`, `sk_is_admin` and `sk_admin_stats`, and add an admin
  (see [server/README.md](server/README.md#admin-page)).
- *What's new* (`#/changelog`, the old Changelog, also opened from the message after an update) now lists the changes
  to the app itself, not only new games and changes to games: `NEWS` in `js/shell/credits.js`, one line per change in
  English and Dutch (see [CONTRIBUTING.md](CONTRIBUTING.md#improving-an-existing-game)). What came after a player's
  last look is marked New (`news-seen`, kept per device).
- Game Studio (`#/studio`) shows illustrated tiles in the style of the game icons instead of emoji: on the template
  cards (new in `js/shell/uiart.js`: gift, puzzle, target, quiz; the arcade template uses rocket, each template's `art`
  in `js/packs/studio.js`) and on a draft's pill while it still has its template's icon.
- Saved groups of players on one device (`js/shell/party.js`, `S.party.groups`): every player picker (Who's playing,
  Game night, Take turns, Tournament) can save the chosen profiles and guests as a group ("Family", "Friday club") and
  fills a group in with one tap; changes can be saved to the group, and groups can be renamed and deleted. The group
  used last is on by default in the next picker, except when a game passes the players of the round before. Stored
  under `player-groups` (synced and backed up like the other keys); a member whose profile was deleted comes back as
  a guest. Profile → Groups lists the player groups too (`playerGroupsSec` in `js/shell/screens.js`), to make, change
  (name, icon and players) and delete them there. 13 new illustrated icons in the style of the game icons
  (`js/shell/uiart.js`: heart, pizza, cake, tent, beach, car, ball, coffee, popcorn, cat, rocket, ghost, crown) make
  up `S.PLAYER_GROUP_ICONS` with five existing ones; a new group gets one no other group has yet. Online groups can pick
  the 13 new icons too (`S.GROUP_ICONS`); no server change, as `sk_groups.icon` takes any 1 to 12 letters a-z, and a
  device without the update shows the default icon for them.
- A calmer top bar in a game (`js/shell/chrome.js`, `css/play.css`): on a phone (below 720 px) it keeps Back, the
  game's name, Undo, Hint and Restart, at a full tap target, and puts the referee, the cloud status, Keep screen on,
  Full screen, How to play and Game settings in a menu behind More (⋯, `S.openGameMenu`); a dot on More shows changes
  waiting, offline or a failed sync. Wider screens show everything, in two groups: playing, then screen and app.
- Better replays of games that are not board games (`js/core/clip.js`, `js/shell/replay.js`): the stage is recorded
  20 times a second and on every keystroke in a field, canvas video at 60 frames a second; taps, drags and keys are
  recorded and drawn over the replay (a finger or pointer, ripples, the keys pressed); the game's sounds are recorded
  (`App.audio()`, a master gain in `js/core/feedback.js` that every `App.tone` goes through). Settings → Replays adds
  *Camera in replays* and *Microphone in replays* (off by default, per device: `clip:cam`, `clip:mic`); switching one
  on asks the browser's permission, and while they record a badge on screen shows it and stops it with a tap. Playback
  follows the camera, sound or canvas video as its clock, so nothing drifts apart, with ±5 s buttons, a sound button,
  slow motion (¼×) and a switch between *Screen*, *Both* and *Camera* (a tap on the small picture swaps them); the
  sound is drawn as a wave under the time line, and a tap on it goes there. Clip format version 2 (`i`: input,
  `a`: camera and sound); version 1 clips still play. *Game sounds in replays* (`clip:sound`) in Settings, and
  each game's own settings can record camera, microphone and game sounds differently from all games
  (`clip:cam:<game id>` and so on, `App.clips.want`).
- Look back during a round (the referee): a button in the top bar of every game opens the round so far, from 10
  seconds back, while the game holds (`ctx.hold()`: every `ctx.loop` and `ctx.timer` and the play clock wait; not
  against others over a network). Board games show their moves so far (`ctx.onReferee`, set by
  `js/core/turnbased.js`), other games their clip so far (`peek()` in `js/core/clip.js`).
- A starter collection of community games, so the Community games section is never empty: six new packs by the
  Playdeck team in `packs/` (Number Ladder, Peg Jump, Last Match, Sum Snap, Star Catch and Odd One Out) next to the
  Pig Dice example. The build now writes every pack in `packs/` to `dist/packs/<id>.pack.json` with a list in
  `dist/packs/index.json` (`tools/pack.mjs`, `starterFiles()`; `npm start` serves the same files), and the app shows
  the ones a player hasn't installed on the home screen and under *To get you started* in `#/packs`. Installing one
  still goes through the consent dialog and runs in the sandboxed frame. See
  [docs/game-packs.md](docs/game-packs.md#the-starter-collection).
- Replays for every game, not only board games. `js/core/clip.js` records a round as it was on screen (the stage as
  HTML, the playing field canvas as a video) and keeps finished rounds in IndexedDB (new store `clips`, database
  version 2); `#/replay/clip/<id>` plays them back. A game can turn it off with `replay: false` in `App.register`
  (see [docs/game-contract.md](docs/game-contract.md#board-games)).

- A German dictionary for word games (`js/data/dict-de.js`, about 1,800 common words of 3 to 7 letters, no ß), shared
  data like the English and Dutch ones. Word Swipe uses it, so its puzzles are in English, Dutch or German, following
  the app language.
- Full screen in every game on every device, also Safari on iPhone: the fullscreen button now always shows and puts
  the page into a game-only mode (`html[data-fs]`, a small button in the corner to come back), plus the Fullscreen API
  where the browser has it. A phone on its side fits the game to the screen (`js/shell/fit.js`, loaded with the first
  game): the play area beside its bars and buttons, scaled down where it must, a slimmer top bar, nothing under the
  notch; card tables, Murderdoku, Reaction Duel, Dice Five and the pass-the-phone screens got their own landscape
  layout. See
  [docs/accessibility.md](docs/accessibility.md).
- Sticker book (`#/stickers`, `js/core/collection.js` and `js/shell/stickers.js`): every game has a sticker in three
  tiers: bronze for playing a round, silver for a win or a cleared level, gold for 10 wins (or 15 cleared levels in a
  game with levels). Stickers come from the stats and level stars a profile already has, so returning players keep
  what they earned, and a new game gets its sticker automatically. Collecting unlocks avatar frames and app colours
  (cosmetic only, per profile, synced and backed up with the rest of the profile), and four achievements. A card on
  the home screen and the profile shows the count and the next reward; the end screen names a new or better sticker
  and celebrates an unlock. Rounds now return `stickers` from `App.progress.record` (see
  [docs/game-contract.md](docs/game-contract.md#sticker-book)). The sticker code loads while idle after the start
  (`App.loadStickers` in `js/core/loader.js`), so the startup stays within its 1104 kB budget; only the chosen colour
  and frame are applied at the start (`js/core/profile.js`), and rounds finished before the code is in still earn their
  stickers and are announced once it loads.
- Board games can have a score and a daily challenge: `App.registerBoardGame` now takes `score`, `daily`, `duel` and
  `bestLabel`, plus `rules.points(state, seat)`. Rounds against the computer then finish with a score (records,
  leaderboards, duels, ghost duels via `ctx.live`), and the daily challenge and duels play straight against the
  computer with the fixed seed and options, skipping the setup screen. Rounds with other players never get a score.
  Mill and Cannon Clash use it. See [docs/game-contract.md](docs/game-contract.md#board-games).
- 'You might like this too' on the home screen instead of a hand-picked featured game (`js/shell/suggest.js`): a game
  you have not played yet, picked from your taste (the games you liked, played and starred, compared by category, tags
  and how they are played), from games that players who liked yours also liked (`sk_game_related`), and from what
  everyone thinks. It learns per player: a thumbs up or down on a suggested game, or playing it often or ignoring it,
  moves the mix towards the signals that predicted it. The `featured` field is gone from the game contract.
  **Self-hosting:** run `server/migrations/2026-12-suggestions.sql` and expose `sk_game_related` (anon, authenticated).
- Game contract: `multiplayer: { nearbyOnly: true }` for fast real-time games that only work over a direct connection.
  The room screen then only offers Nearby, `#/online/<id>` goes to `#/nearby/<id>`, the Online game list leaves the
  game out, and `App.netRange(game).nearbyOnly` is `true` (also on the static game pages). See
  [docs/multiplayer.md](docs/multiplayer.md). Inkland is the first game that uses it.
- Growing together (`js/shell/grow.js`, `css/grow.css`, loaded while idle): after a game night, a tournament, a duel
  or a Nearby game a card offers to make a group with the people you just played with, with a big QR code and the code
  so everyone joins on their own phone ("Not now" hides it for two weeks). Making or joining a group with the default
  name "Player" first asks for the name and avatar the group sees. The Invite button of a group shows the same QR code.
- Notifications for groups and makers: someone in your group passed you this week, the winner of the week (Monday),
  and in the evening when others in your group already did today's daily challenge; a creation reached its first 1,
  5, 10, 25… players or likes. A switch per group and one for your creations (Make). The home screen shows how often
  your creations were played and liked since you last opened Make, and solving someone's creation offers "Make your
  own version". **Self-hosting:** run `server/migrations/2026-12-growth.sql`, expose `sk_push_prefs`, `sk_push_pref`
  (authenticated) and `sk_push_groups` (anon), and deploy `turn-push` again.
- `npm run growth` (`tools/growth.mjs`): anonymous weekly numbers from the server (new and returning players, daily
  challenge players, groups and joins, online games, creations, plays and likes) through `sk_growth`, which only the
  owner can run.
- Pages per situation for search and sharing: Playdeck for a game night (`/for/game-night/`, `/nl/voor/spelavond/`)
  and in the classroom (`/for/classroom/`, `/nl/voor/klas/`), with steps, fitting games and a button that opens the
  right screen. The welcome page links to them and shows tiles for Groups and Make.
- Setup wizard for games: `ctx.wizard({ steps, done, remember })` in `js/core/context.js` sets up a game one question
  per screen (progress track, Back/Next, an overview with Change and the start button), with `check()` per step to stop
  at a problem and `remember` to open on the overview for returning players. `ctx.cards()` gives big choice cards with a
  line of explanation. Used by How well do you know each other?, Imposter, Hot potato, Explain it and Werewolves. Both
  live in `js/core/wizard.js` and `css/wizard.css`, which load while idle after the start or on first use (until then
  they return a placeholder), so they stay out of the startup budget in `tools/check.mjs`. See [docs/game-contract.md](docs/game-contract.md).
- Icons for games made with AI: in the studio (a suggestion, the menu, or the My games dialog) the AI draws a tile in
  the style of the built-in game tiles (one credit, `{ icon: true }` to `game-builder`, new
  `server/functions/game-builder/icon.js`, which rebuilds the SVG from an allowlist), or the player picks an emoji or a
  photo. It shows in My games and goes into the gallery with the game: the content check reads it and the ticket covers
  it. A photo stays on the device. **Self-hosting:** run `server/migrations/2026-12-ai-gallery-icon.sql`, expose the new
  `sk_ai_publish` with six arguments, and deploy `game-builder` again.
- Explained hints: `hints: { explain: true }` and `App.hintCoach(ctx, …)` in `js/shell/assist.js` turn a hint into
  three taps (where to look, why, fill it in), counted once, announced through an `aria-live` region and switchable per
  game behind the gear ("Explain hints"). Sudoku, Binairo and Kakuro have logical step finders behind it (from singles to
  X-wings, no three in a row to trying a line's options, the last square of a sum to crossing sums), tested on whole
  generated puzzles in `tests/hint-steps.spec.mjs`. `App.validateGame` accepts `hints.explain`. See
  [docs/game-contract.md](docs/game-contract.md#zen-mode-undo-and-hint).
- What players think: a thumbs up or down per game after a round and in the game's settings, with the totals for
  everyone from the first vote on as percentages (once you voted, in each thumb button; 👍 and 👎 on the game
  cards) and a "Most liked" chip (games with 10 or more votes) on the home screen; 1 to 5 stars and up to 3
  quick tags for gallery creations (only after playing them), shown as average and count and sortable as "Best rated";
  and a level of the week picked by the server from the gallery, featured on the home screen and in Make and the
  gallery, with a +50 XP bonus the first time you finish it that week and a "Weekly regular" achievement. Votes cast
  offline wait in a queue; without a server, or on an older one, everything stays hidden. New: `js/shell/votes.js`
  and `css/votes.css` (loaded while idle after the start). **Server migration:** apply
  `server/migrations/2026-12-ratings.sql` (sk_creation_rate, sk_game_vote, sk_game_votes, sk_level_week and the
  rating columns in sk_gallery and sk_creation_get).
- Toepen (`js/games/toepen.js`, cards): the Dutch pub card game for 2 to 6 players with knocking, folding and white
  and dirty laundry, computer opponents, 30 levels, Nearby, Online and At your pace through `App.registerBoardGame`.
  The rules follow the common Dutch rules (pagat.com, nl.wikipedia.org): knocking over a knock, no knock for more
  than you can still lose, armoede counting as a knock, laundry as often as the stock lasts with a caught bluff
  played open, and the winner of a deal dealing the next one.
- Klaverjas (`js/games/klaverjassen.js`, cards): the Dutch partnership trick-taking game for four seats in two
  teams. Amsterdam and Rotterdam rules, forced or free trump, the trump order J 9 A 10 K Q 8 7, roem (runs, stuk,
  four of a kind), pit and going nat, and a score sheet over 4, 8 or 16 rounds or to 1500. Solo is you and a computer
  partner against two computers (three strengths); Nearby, Online and At your pace seat two to four people and the
  computer fills the empty seats inside the pure rules, so every device and replay sees the same game. 30 levels,
  a tutorial, tune values and achievements. The settings dialog knows the option names `trump`, `match` and `bots`.
- Game: How well do you know each other? (`know-each-other`), a party game for 2 to 8 players: one player answers a
  question about themselves in secret, the others guess. 171 questions in English and Dutch in theme packs (family,
  friends, couples, colleagues, kids) in the new shared data file `js/data/know-each-other.js`. The first game that
  offers all three ways to play together from one file: `players` (pass the phone), `multiplayer` without
  `devicesOnly` (`ctx.multiplayer`, Nearby and Online) and a `tv` contract for the big screen.
- Two traditional board games: Backgammon (hitting, the bar, bearing off, gammons and backgammons, an optional
  doubling cube with the Crawford rule, matches to 1, 3, 5 or 7) and Ludo (2 to 4 players, a 6 to leave the yard,
  captures, optional safe squares and three-sixes rule, computers in any empty seat). Both have a computer opponent
  at three levels, 24 levels, achievements, tune values and Nearby, Online and At your pace through
  `App.registerBoardGame`; their dice come from the seed and a roll counter, so replays and At your pace replay
  exactly. Tests in `tests/backgammon-ludo.spec.mjs`.
- Go and Dominoes. Go: 9×9, 13×13 or 19×19, captures, ko (or superko), no suicide, passing, marking dead stones,
  area scoring with komi, handicap stones, a Monte-Carlo computer opponent and twelve puzzle levels. Dominoes: a
  double-six set, the draw or block game for 2 to 4 players, computer players and scoring to a target. Both play on
  one device, Nearby, Online and At your pace. Tests in `tests/go-dominoes.spec.mjs`.
- Board games: `rules.ai(state, level, rng, ctl)` may return a Promise, so a computer can think in small time slices
  without freezing the page; the engine ignores the answer once the round was left or restarted (`ctl.cancelled`).
  Synchronous AIs work as before (see the top of `js/core/turnbased.js`).
- Two tile games. **Tile Match** (`js/games/tile-match.js`, puzzle): matching solitaire on seven stacked layouts
  (56 to 144 tiles), with deals that can always be cleared (built in reverse from an empty board), Shuffle, Hint and
  Undo, Zen, a daily puzzle, 36 levels and a tutorial. **Tile Rummy** (`js/games/tile-rummy.js`, board): rummy with
  number tiles 1 to 13 in four colours plus jokers, runs and groups, a first play of 30 and free rearranging of the
  table, for 2 to 4 players against up to three computers (three strengths, the hardest rebuilds the whole table),
  together on one device with a cover between turns, Nearby, Online and At your pace, and 30 levels. Both expose their
  rules (`App.tileMatchRules`, `App.tileRummyRules`) for `tests/tile-games.spec.mjs`.
- Build with AI: games are built on a game kit (`server/functions/game-builder/kit.js`) that does the screen, loop,
  controls (keys, touch buttons, gamepad), sound, start, pause and game over screens, best score and effects; the
  model writes only the game. The prompt has the kit's API, game design rules and notes per genre. The function now
  rejects JavaScript that doesn't compile (with the line) and checks the kit tag, so the model fixes it before the
  player sees it, and the app sends a new game that breaks within 15 seconds back to the AI once by itself. Deploy the
  function again (`infaris-guard hosting dev push --file server/infaris.toml`); nothing else changes.

- Build with AI: "Add to My games" (a button above the game, a chip in the chat and an item in the menu) puts the
  version that is playing on the home screen, in a new "My games" section, as a copy that stays the same until the
  player taps *Update* after a change. It plays at `#/my/<id>` in the same sandbox, and a finished round gives a little
  XP (5, plus 3 for a win, at most 30 a day, none for a round under 2 seconds) and keeps the best score. That XP counts
  for the player's level but stays off leaderboards, like community games. The startup budget in `tools/check.mjs` is
  now 1048 kB for this section.

- Build with AI: publish a game in the gallery after three tests: a test run in the sandbox (`sandbox.html` probe
  mode: it starts, shows something, responds to input, no errors), the maker played that version to the end, and an
  AI content check in the `game-builder` function (`{ review: true }`, one credit) that returns a signed ticket.
  The gallery shows AI games with the tests they passed, plays them in the builder's sandbox and lets players make
  their own copy. Needs migration `server/migrations/2026-12-ai-gallery.sql`, the exposed functions `sk_ai_publish`
  (authenticated) and `sk_ai_game` (anon, authenticated), and the same secret as `PUBLISH_SECRET` on the function and
  in `sk_ai_keys` (see [server/README.md](server/README.md#game-builder-setup)). The startup budget in
  `tools/check.mjs` is now 1044 kB (was 1040 kB) for the gallery's AI filter, cards and detail page; playing and
  remixing load with the builder.
- Make: the editor screen is a workbench, with the game's editor beside one card for the name, the check and
  Publish, Test and Share (under it on a phone). Editors get `ed.panel(heading, ...kids)`, `ed.tools(...buttons)` and
  `ed.hint(text)` to group their tools in cards, and `.mk-stage` is a container named `mk-stage` for side-by-side
  layouts (see "Make your own" in docs/game-contract.md). Every built-in editor uses them.

- Tutorials: a game can declare an optional `tutorial` (steps with bilingual text, an optional `target` with a coach
  mark and an optional `waitFor`, plus fixed `options` and `seed` for the practice round). The first open offers
  "Show me" or "Skip"; the help dialog replays it; completion is remembered per profile. New `ctx.tutorialStep(name)`,
  checked by `App.validateGame`, and a commented example in the `tools/new-game.mjs` templates. Sudoku, Murderdoku,
  Nonogram, Minesweeper, Word Hunt, Chess Puzzles, Solitaire, Block Fit and Link Up have one. New:
  `js/core/tutorial.js` (on demand), `js/shell/tutorial.js`. See [docs/game-contract.md](docs/game-contract.md#tutorials).
- Settings → Backup and transfer: export all profiles to a versioned JSON file (download or Web Share, no secrets),
  import with checking, a preview and merge or replace, a snapshot before every import to undo it, and transfer
  between two devices over Nearby (QR pairing, WebRTC). New: `js/core/backup.js`, `js/shell/backup-ui.js` (both on
  demand), `js/shell/backup.js`. See [docs/architecture.md](docs/architecture.md#backup-and-transfer).
- Community games (game packs): players can install games that are not part of Playdeck from a file or an https
  address (or a `?pack=<address>` link), after a consent screen. They are listed under Community games on the home
  screen, work offline (kept in their own IndexedDB database) and can be updated and removed. A pack runs in
  `pack.html`, a sandboxed frame with an opaque origin and no network, and talks to the app only through checked,
  rate-limited messages; it gives a little XP and the achievement Explorer, nothing else. The app's own
  Content-Security-Policy is unchanged: `pack.html` and `pack-fetch.html` (downloads) get their own policies in
  `_headers`. New: `js/shell/packs.js`, `js/packs/` and `css/packs.css` (loaded on demand), `tools/pack.mjs`
  (`npm run pack <id>`), the example `packs/example-dice/` and `npm start` serving `packs/` for development.
  Self-hosters can turn it off with `packs: false` in `js/config.js`. See [docs/game-packs.md](docs/game-packs.md).
- Tournaments (`#/tournament`, under Together): 3 to 16 players on one device, as knockout with byes, round robin or
  mixed (a different game every round), seeded at random or by Playdeck level. Matches played in the app fill in their
  own result from `ctx.finish`; matches played in real life are entered by hand. The tournament is saved on the device
  (key `tournament`, not synced) and continues from the home screen; a podium with confetti and a share image at the
  end. A tournament across several devices is left for later.
- Replays for every board game (`App.registerBoardGame`): the engine records seed, options, players and moves of
  each finished round and keeps the last 5 per game, 20 in total (`App.replays`, per profile, not synced). *Watch
  replay* on the end screen and `#/replay` open a viewer with play/pause, step, scrubber and speed in the game's own
  view (mode `'replay'`); a replay is shared as a link and QR code (`#/replay/<code>`, `R1.` + base64url + checksum,
  at most 6000 characters, checked field by field and replayed through the game's rules). Opt out with
  `replay: false`.
- New files, loaded on demand (precached in `sw.js`, not in `index.html`): `js/shell/tournament.js`,
  `js/shell/replay.js`, `css/tournament.css`, `css/replay.css`.
- Weekly event (`#/event`, a card on home): five games around a theme with one goal each, seeded by ISO week (offline,
  the same for everyone), +40 XP per goal, +150 XP and a theme badge for all five, with a countdown to Monday. Seasons of
  8 weeks with a tier track on the profile (titles and badges only). New: `js/core/events.js`, `js/shell/event.js`.
- Zen mode: contract field `zen` and `ctx.zen`; a relaxed solo round without clock, losing or records (XP still
  counts), switched on behind the gear. In Sudoku, Kakuro, Solitaire, Nonogram, Binairo, Lights Out, Sliding puzzle,
  Word search and Link-up.
- Statistics per game (`#/stats`, `#/stats/<game>`, from the gear and the profile): win rate, best/average/median,
  streaks, a chart with a table version and a breakdown per difficulty. The last 100 rounds per game are kept per
  profile (`js/core/history.js`); `js/shell/stats.js` loads on demand.
- Undo and Hint as contract options (`undo`, `hints: { max, cost }`) with `ctx.onUndo/canUndo/onHint/canHint`: the
  shell shows them in the top bar with Ctrl/Cmd+Z and H, and exposes `App.view.undo()/hint()`. Sudoku, Kakuro,
  Solitaire and Binairo use them. New: `js/shell/assist.js`, `css/play.css`.
- Livelier playing together. **Reactions**: a React button in every Nearby and Online room and game, with eight emoji
  and eight bilingual phrases (no free text), floating bubbles at the sender's seat, read out for screen readers,
  rate-limited on both ends and mutable per device in the new room menu. **Spectators**: extra devices watch a Nearby
  or Online room without a seat (Online: Watch with the room code, `#/watch/<code>`; Nearby: Add a spectator), also
  when joining mid-round; the host can turn them off. **Big screen** (`#/tv`, "Show on big screen"): a TV or laptop
  hosts the room without a seat and shows the board, standings and reactions while the phones play, with their own
  big-screen layouts for Quiz, Imposter and Explain It. New: `js/core/social.js`, `js/shell/tv.js` (loaded on first
  use), the optional `tv` field in the game contract, and the migration `server/migrations/2026-12-party-spectators.sql`
  (`sk_party_remove`: expose it for `authenticated`; without it everything works, a removed member's server membership
  just stays until they leave). Docs: [docs/multiplayer.md](docs/multiplayer.md#reactions).
- Accessibility and display settings (Settings, stored per device and never synced): colour-blind friendly mode
  (symbols on Codebreaker pegs, Four in a Row and Reversi discs, Sequence pads, Lights Out and Word Spies cards; orange
  and blue instead of green and yellow in Word Hunt, Letter Lock and the on-screen keyboards), high contrast, four
  text sizes, reduce motion (System/On/Off, overriding `prefers-reduced-motion`) and keep the screen on during
  games. Fullscreen and keep-screen-on buttons in the top bar of every game (hidden where the browser can't, e.g.
  iPhone Safari) and in a game's Settings dialog.
  New: `js/core/display.js` (in `<head>`, before the first paint), `js/shell/display-settings.js`, `css/a11y.css`,
  `docs/accessibility.md`. For game makers: `App.reducedMotion()` replaces `matchMedia('(prefers-reduced-motion…)')`,
  `App.wake.hold()` is the one shared screen wake lock (now used by QR codes, Hot Potato, Who Am I, Werewolves,
  Explain It and Build with AI), and `data-sym` marks a piece for colour-blind symbols.
- Keyboard and game controller: every screen and game can be used with the keys or a standard controller (d-pad,
  A, B, Start). New `js/core/input.js` (controller polling and `ctx.input` with `grid()`, `on()` and `buttons()`) and
  `js/shell/controls.js` (the game menu on Escape / Start / B, arrow keys between buttons, LB / RB for Undo and Hint).
  New optional contract field `controls` (`{ keys, pad, do }` rows, checked by `validateGame`), shown as a bilingual
  Controls section in each game's help. See docs/game-contract.md (Keyboard and controller).
- Build with AI (`#/build`, from the Make tab): describe a game in a chat, or add a photo of a drawing, and an AI model
  writes it; play it right away and keep asking for changes. Every change is a version to go back to; games stay on
  the device and can be downloaded as an HTML file. Works on phones (chat and game as tabs, the composer above the
  keyboard) and side by side on wider screens. New: `js/builder/`, `css/builder.css` (both loaded on demand),
  `sandbox.html` (the sandboxed player, with its own Content-Security-Policy in `_headers`), the public edge function
  `server/functions/game-builder` and the migration
  `server/migrations/2026-12-ai-builder.sql` (daily credits: expose `sk_ai_quota` and `sk_ai_take`). Set
  `builder.url` in `js/config.js` and add the function's address to `connect-src` after deploying; see
  [server/README.md](server/README.md#game-builder-setup).
- Build with AI works with free models: Gemini, OpenRouter, Cloudflare Workers AI and Groq, plus Claude as a paid
  option. When a model is busy or out of credits, the next one takes over within the same message. Players can pick a
  model under AI model in the menu (Automatic by default); the reply shows which model answered. Secrets:
  `GEMINI_API_KEY`, `OPENROUTER_API_KEY`, `CLOUDFLARE_API_TOKEN` (with `CLOUDFLARE_ACCOUNT_ID`), `GROQ_API_KEY`,
  `ANTHROPIC_API_KEY`, each optional.
- Translations without touching JavaScript: languages besides English and Dutch come from `locales/<lang>.json`, keyed
  by the English text of each `T()` call (monolingual JSON, ready for Weblate). `npm run i18n` (`tools/i18n.mjs`)
  generates the template `locales/en.json` and the Dutch context `locales/nl.json`, reports coverage, obsolete keys
  and texts that can't be translated; `tools/check.mjs` fails when the template is out of date. The build generates
  `locales/index.js` and `locales/<lang>.js`, which `js/boot.js` loads before any `T()` runs; the service worker
  precaches them. Settings lists a language from 60 % translated (`?lang=<code>` or the `playdeck.devLangs` flag shows
  the others). New: `App.baseLang`, `App.i18n`. A first German catalog (`locales/de.json`) translates the shell. See
  [docs/translating.md](docs/translating.md).
- **Groups:** make a group for your family, class or friends, pick one of the drawn icons for it (a new house icon
  among them) and share its code or invite link. Everyone joins on their
  own device and the group gets its own leaderboards: XP this week, all-time XP and today's daily challenges. Works
  without signing in. Server: `server/migrations/2026-12-groups.sql` (run it, then expose the `sk_group_*` functions).
  Groups show up throughout the app: a Groups card under Together and on the home screen (`#/groups`), a tab per group
  in the daily challenge leaderboards, your place in each group after a daily challenge, your groups on the Friends
  screen, and group members as opponents At your pace. Tap someone in a group to challenge them or add them as a friend.
- Static pages for search engines, generated from the games by `tools/pages.mjs` (no JavaScript, own title, canonical,
  `hreflang` and JSON-LD): `/games/` and `/games/<id>/` in English, `/nl/spellen/` and `/nl/spellen/<id>/` in Dutch, a
  noindex `/404.html` and `/llms.txt`. `sitemap.xml` now lists all of them with their language alternates. Styles in
  `css/page.css`.
- A `?lang=en` / `?lang=nl` query parameter opens the app in that language, remembers it and is removed from the
  address. The static pages use it on their Play buttons.
- `id` in `manifest.webmanifest`, and a short name and description for each app shortcut.
- Documentation for contributors and self-hosters: [docs/](docs/README.md) (architecture, game contract, multiplayer,
  testing, releasing, self-hosting), [server/README.md](server/README.md) and [tools/README.md](tools/README.md).
- Community files: [SUPPORT.md](SUPPORT.md), [GOVERNANCE.md](GOVERNANCE.md), [CITATION.cff](CITATION.cff),
  `.github/CODEOWNERS`, and issue forms for new games, documentation and questions.
- Release notes get "New games" and "Documentation" sections; dependency updates are left out.
- `npm run new-game`: a short wizard that creates a working game (name, Dutch name, kind, category, one sentence), finds
  your GitHub username for the credits and opens the app on the new game. The arguments of `tools/new-game.mjs` still work.
- `tools/readme.mjs` (`npm run readme`) generates the games badge, the counts and the Games table in `README.md`;
  `tools/check.mjs` fails when they are out of date. Nobody has to edit them by hand any more.
- Contributor tooling: a dev container for GitHub Codespaces and VS Code (`.devcontainer/`), `npm run doctor`
  (`tools/doctor.mjs`) to check Node, the dev tools, the Playwright browsers and the ports, starter tasks in
  [docs/good-first-issues.md](docs/good-first-issues.md) with `tools/issues.mjs` to turn them into GitHub issues
  (dry run by default), and a **Preview build** workflow that attaches the built `dist/` to every pull request.
- Automated accessibility checks: `tests/a11y.spec.mjs` runs axe-core (WCAG 2.1 A/AA) on the shell screens in both
  themes and on every game, with known problems in `tests/a11y-allowlist.mjs` (new dev dependency
  `@axe-core/playwright`; `npm run test:a11y`). See [docs/testing.md](docs/testing.md#accessibility).

### Changed

- App updates never reload in the background any more (`js/shell/main.js`): iOS freezes a hidden app, above all one
  on the Home Screen, and a reload then got the page but none of its styles and scripts, which stayed so when the
  player came back. A new version found while hidden now loads when the app is back in view, or waits with its
  Update button.
- Camera and microphone in replays work in every game, board games included: with either switched on, a board game
  round is recorded as a clip too (`js/core/clip.js`), *Watch replay* opens that clip, and *Replays* lists the round
  once (the moves stay saved for share links). A board game's own settings now have the *Replay* rows as well.
- Camera and microphone in replays of community games and games made with AI too (`App.clips.framed`,
  `S.frameClip`); *Watch replay* on their end screen or in a toast, and *Replays* lists them by name.
- Replays of community games and games made with AI show their screen too: the app sends their sandboxed frame a
  recorder (`frameRecorder` in `js/core/clip.js`, run by `pack.html` and `sandbox.html`) that posts the page,
  styles, taps, keys and canvas video through its own `MessageChannel`; the app checks and caps every message, and
  the replay shows that screen in the new `clip-view.html`, a sandboxed frame with its own policy
  (`script-src 'nonce-pdclipview'`, no network; `tools/headers.mjs`, checked by `tools/check.mjs`) that runs nothing
  of the recording and cleans it. Where a server doesn't serve it without `.html` (a self-hosted copy), the replay
  loads `clip-view.html` by its full name, and shows a note if that doesn't come up either.
- Replays of games in a sandboxed frame have the game's own sounds: `pack.html` and `sandbox.html` tap the frame's
  Web Audio before the game runs, and the recorder plays every sound node that reaches the speakers into a sound
  recording of its own (`body.ga`), checked like the rest. The replay plays it with the camera and microphone, under
  the same speaker button, and the loudness under the time line shows both. *Game sounds* in the replay settings
  switches it off.
- Build with AI: the studio records the rounds played there too. AI games no longer show a toast after every round:
  the bar of the game has a button to the last round's replay, and a toast that has something to say (a new best,
  XP) offers the replay as well.
- Escape closes only the dialog on top: an invite opened from a result screen leaves the result open. A new group
  opens its page with the invite on top.
- The profile page is calmer: one header with your level and a one-tap switch between players on this device, and
  three tabs (Overview, Groups, Achievements) instead of one long page. The family leaderboard moved to Groups as
  "This device"; the less used stats sit behind "More stats". Leaderboards show places 1 to 3 as gold, silver and
  bronze badges, and streaks and stars use the drawn icons instead of emoji.
- **Drawn avatars:** the 16 player animals, the guests of game night and the computer players are now drawn in the
  style of the game icons instead of shown as emoji, everywhere: profile, leaderboards, groups, friends, duels and the
  games. A player's choice is still stored as the same emoji, so existing profiles and older versions keep working.
  The drawings load after the first screen, so they don't slow down the start; until then the emoji shows.
- The startup budget in `tools/check.mjs` is now 1104 kB (was 1100 kB): the faster home screen, games that load on
  touch, the level-up moment on the results screen and later fixes took startup to about 1101 kB.
- The startup budget in `tools/check.mjs` is now 1068 kB (was 1048 kB): explained hints and the loader for game votes
  and gallery ratings start with the app.
- The startup budget in `tools/check.mjs` is now 1040 kB (was 900 kB): accessibility and display settings, the
  keyboard and controller layer, tutorials, backup, events, Zen, Undo and Hint. Reactions and spectators
  (`js/core/social.js`) and the QR library (`js/vendor/qrcode.js`) no longer load at startup but while idle or on first
  use; `App.qr.svg()` returns a placeholder until then and `App.qr.ready()` waits for the library. New
  `App.loadScript(src)`. See [docs/architecture.md](docs/architecture.md#lazy-loading).
- The board game template of `tools/new-game.mjs --board` follows the contract of `App.registerBoardGame` (`result`,
  `view.mount`); before, the generated game did not show its board.
- **Self-hosting:** unknown paths now get a real 404 with `404.html` instead of the app. `tools/serve.mjs` no longer falls
  back to `index.html`, and a host must serve `404.html` for unknown paths and the generated folders as
  `<folder>/index.html` (see [docs/self-hosting.md](docs/self-hosting.md)).
- The service worker only serves the start page as the app; other pages (the static pages, `over/`, unknown addresses)
  come from the network, with an offline copy or else the same game in the app. Tabs that an older service worker
  showed as the app at such an address are reloaded once when the new one takes over.
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) now contains the full Contributor Covenant 2.1.
- [SECURITY.md](SECURITY.md) has a scope, response targets, a disclosure policy and a safe harbour statement.
- Accessibility fixes in the shell: `ctx.seg()` is a group of toggle buttons with `aria-pressed` instead of a tablist
  without tabs; the profile chip, the daily steps on the home screen and the language button of the welcome page are
  named by their visible text; better contrast for the offline sync status (light theme) and the play mode cards (dark
  theme).

### Server

The schema in `server/schema.sql` already includes everything below. Databases created before these changes need the
migration once (see [server/README.md](server/README.md#migrations)):

- `2026-12-english-game-ids.sql`: English game ids (only for databases that stored the old Dutch ids).
- `2026-12-creations.sql`: Make and the gallery.
- `2026-12-leaderboards-signed-in.sql`: only signed-in players on leaderboards.
- `2026-12-realtime-background-moves.sql`: Realtime and moves sent from the background.
- `2026-12-growth.sql`: group and maker notifications, notification settings and `sk_growth` (run after the groups and
  creations migrations).

[Unreleased]: https://github.com/IAMichan/playdeck/commits/main
