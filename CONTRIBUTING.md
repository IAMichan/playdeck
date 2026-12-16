# Contributing to Playdeck

Great that you want to help! New games, levels, improvements, translations, tests, docs and bug fixes are all welcome.
This page explains how to get set up and what a good pull request looks like.

**Contents:** [Ways to contribute](#ways-to-contribute) · [Your first contribution](#your-first-contribution) ·
[Before you start](#before-you-start) · [Setup](#setup) ·
[Project layout](#project-layout) · [A new game](#a-new-game) · [Improving an existing game](#improving-an-existing-game) ·
[Content and assets](#content-and-assets) · [Languages](#languages) · [Tests and lint](#tests-and-lint) ·
[Opening a pull request](#opening-a-pull-request) · [Review, merge and deploy](#review-merge-and-deploy) ·
[Labels](#labels) · [Questions](#questions) · [Code of conduct](#code-of-conduct)

## Ways to contribute

- **Play and report.** Bugs and ideas through the [issue forms](https://github.com/IAMichan/playdeck/issues/new/choose)
  or in the app (Settings → Ideas and bugs).
- **Build a new game.** Propose it first with the [New game form](https://github.com/IAMichan/playdeck/issues/new?template=new-game.yml).
- **Improve a game**: levels, a better computer opponent, a new mode, a redesign.
- **Improve the Dutch or English texts**, or the word lists and quiz questions.
- **Write tests or docs.** The [docs](docs/README.md) and this page are part of the repository too.
- **Pick up an issue** labelled [good first issue](https://github.com/IAMichan/playdeck/labels/good%20first%20issue) or
  [help wanted](https://github.com/IAMichan/playdeck/labels/help%20wanted). Say in the issue that you're on it, so
  nobody else starts the same work.

## Your first contribution

New here? [docs/good-first-issues.md](docs/good-first-issues.md) lists small, well-scoped tasks: an accessibility fix in
one game, keyboard support, achievements, a missing test or a docs gap. Each one names the files to look at and when
it is done. The maintainer turns them into issues labelled
[good first issue](https://github.com/IAMichan/playdeck/labels/good%20first%20issue); comment on the one you pick, so
nobody else starts the same work.

The quickest way to start is a [Codespace](https://codespaces.new/IAMichan/playdeck?quickstart=1) (see [Setup](#setup)):
no installs, and the tests run in it. A typical first pull request touches one game file and
`tests/a11y-allowlist.mjs` or one spec, and is reviewed within a week.

## Before you start

- **New game or large change?** Open an issue first (New game form, or the idea form). A short discussion avoids two
  people building the same game and saves you from rework. Small fixes can go straight to a pull request.
- Playdeck's principles: works offline, no ads or trackers, no runtime dependencies, every text in English and Dutch,
  playable on a 360 px phone, adding a game is one file. A change that conflicts with one of these will most likely not
  be merged; see [GOVERNANCE.md](GOVERNANCE.md).

## Setup

Requirements: [Node.js](https://nodejs.org) 22 or newer and git.

```bash
git clone https://github.com/IAMichan/playdeck.git && cd playdeck   # or your fork
npm ci                      # dev tools only: Biome, Playwright and axe-core
npm run doctor              # checks Node, the dev tools, the Playwright browsers and the ports; prints fixes
npm start                   # http://localhost:3000
```

**No local setup?** [![Open in GitHub Codespaces](https://github.com/codespaces/badge.svg)](https://codespaces.new/IAMichan/playdeck?quickstart=1)
opens the repository (or your fork: open the Codespace from your fork's Code button) in a browser-based VS Code with
Node.js 22, the dev tools, Chromium for the tests and the Biome and Playwright extensions installed. Run `npm start`;
port 3000 opens as a preview. The same setup works locally in VS Code with the Dev Containers extension
([`.devcontainer/devcontainer.json`](.devcontainer/devcontainer.json)).

The app itself has no build step and no dependencies: plain JavaScript files in the browser. `npm start` runs
`tools/serve.mjs`, a small server that behaves like the production host and generates the cache version, the game
metadata and the welcome page on every request, so you only have to reload. Open the app in a private window (or clear
the site data) if you want to see the welcome page a new visitor gets.

Working from a fork: add the original as `upstream` (`git remote add upstream https://github.com/IAMichan/playdeck.git`)
and read `origin/main` below as `upstream/main`.

## Project layout

```
index.html, sw.js, manifest.webmanifest   the page, the service worker (offline) and the PWA manifest
js/core/        building blocks: registry and contract, ctx, storage, progress, multiplayer, online
js/shell/       screens: home, game view, results, lobby, settings, Make, ...
js/games/       registry.js (the list of games) and one file per game
js/data/        shared word lists
css/            styles; tools/ dev and build scripts; tests/ Playwright tests; server/ online backend
```

The full map, one line per file, is in [docs/architecture.md](docs/architecture.md#folder-map).

## A new game

```bash
npm run new-game
```

It asks for the name (English and Dutch), the kind of game (solo, 2–6 phones, or a board game with a computer
opponent), the category and one sentence about it. Then it creates `js/games/<id>.js` from a working template, adds the
game to the end of `js/games/registry.js`, brings `README.md` up to date (the games badge, the counts and the Games
table) and opens the app on your new game. Your GitHub username goes into `by` and today's date into `added`: that is
how you get the credits with your game, in the changelog and on the credits page. The username comes from
`git config github.user`, the GitHub CLI or the owner of your fork; when none of these knows it, the tool asks once.

Without questions, in one go:

```bash
node tools/new-game.mjs spaceship "Spaceship" arcade                 # solo game
node tools/new-game.mjs heist "Heist" logic --multiplayer            # 2–6 player Online + Offline room game
node tools/new-game.mjs hex "Hex" board "Hex" --board --by your-name # board game, with a Dutch name and your username
```

Categories are `logic`, `puzzle`, `words`, `arcade`, `board`, `cards` and `trivia`; add `--start` to open the app.

Then build the game in `mount(root, ctx)`. Everything you need:

- [docs/game-contract.md](docs/game-contract.md): every field of `App.register`, all of `ctx`, levels, board games,
  Make, and the quality rules (house style, 360 px, keyboard and touch, `ctx.rng` for all randomness).
- [docs/multiplayer.md](docs/multiplayer.md): `ctx.multiplayer()` and the room API for games on several devices.
- [docs/game-packs.md](docs/game-packs.md): not sure yet whether your game belongs in the core? Make it a game pack in
  `packs/<id>/` first; players can install it as a community game, and it can be promoted to core later.
- Good examples: `js/games/tic-tac-toe.js` (a short board game), `js/games/murderdoku.js` (levels, daily, and a Make
  editor) and `js/games/escape-room.js` (2–6 devices with secret roles).

Run `npm run check`: it tells you exactly what is missing. The Games table in `README.md` follows your game's `name`
and `desc`; after changing those, run `npm run readme` (the check reminds you). Your game is smoke-tested automatically
in Chromium and WebKit by `tests/games.spec.mjs`.

## Improving an existing game

Changed how a game plays or looks (a new mode, levels, a better computer opponent, a redesign)? Add a line at the
end of `changes` in that game's file, so your name shows up with the game:

```js
changes: [
  { by: 'your-github-name', date: '2026-12-09', what: T('Added a hard mode', 'Moeilijke stand toegevoegd') },
],
```

`by` is your GitHub username (or a list), `date` the day of the change and `what` one short sentence in both
languages. Each pull request gets its own line, so a game that has been improved often can have a long list: the
game's settings (the gear at the top of the game) show all of it as a timeline. Small fixes such as a typo or a
one-line bug fix don't need a line. `node tools/check.mjs` checks the format.

Changed something players notice outside a single game (a screen, the menus, replays, profiles, updates)? Add one
short line in both languages at the top of `NEWS` in `js/shell/credits.js`, dated the day it goes live. Together with
the games' `changes` it makes up *What's new* (Settings → What's new, and the link after an update), which marks
what is new since a player last looked.

Changing a stored id or option value? Add the old value to the maps in `js/core/legacy.js`, so existing progress, links
and duel codes keep working. Changing how a puzzle is generated changes the daily challenge and levels for everyone, so
say so in the pull request.

## Content and assets

Games ship word lists, questions, puzzles, sounds and art. Only add content that:

- you made yourself (you then license it under the project's [MIT license](LICENSE)), or
- carries a licence compatible with MIT and allows redistribution, such as CC0, CC BY, MIT or Apache-2.0.

Share-alike content (such as CC BY-SA) cannot be relicensed under MIT. It is only accepted when it keeps its own licence
and attribution, listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md), as the Dutch word lists built from wordfreq
data (CC BY-SA 4.0) do; preferably as a separate data file in `js/data/`. Ask in the issue before adding any.

Credit work by others in the game's `credits` field, and list bundled third-party code or data files in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Large data belongs in `js/data/<name>.js` (listed in `PLAYDECK_DATA` in
`js/games/registry.js`), not in the game file. Word lists and questions must be family-friendly. No external images,
fonts, sounds or scripts: everything ships with the app so it works offline. Sounds are made with WebAudio, art is inline
SVG.

## Languages

English is the default language and Dutch can be selected in Settings. All UI text is written as
`App.T('English', 'Nederlands')` (see `js/core/i18n.js`), so every text sits next to its translation:

```js
const T = App.T;
ctx.toast(T('Well done!', 'Goed gedaan!'));
ctx.finish({ win: true, score, title: T(`${n} solved`, `${n} opgelost`) });
```

- Wrap every user-visible string, including help, achievements, level goals, labels, toasts and aria-labels.
- Ids, storage keys, option values and category keys (`logic`, `puzzle`, …) are English and never shown directly;
  categories are displayed with `App.catLabel(cat)`.
- Use `App.locale` for numbers and dates.
- Word games and quizzes need real content in both languages, chosen by `App.lang`.
- Don't speak Dutch? Write the English text and put the English text in the Dutch slot too, and say so in the pull
  request; the maintainer will translate it. Improvements to existing translations are very welcome.
- Commit messages, pull requests, issues, code comments and docs are written in English.
- Added or changed texts? Run `npm run i18n` and commit `locales/en.json` and `locales/nl.json` (the template for
  other languages; `node tools/check.mjs` fails when they are out of date). Keep each sentence whole in one `T()` call,
  with numbers and names inside it (`` T(`${n} solved`, `${n} opgelost`) ``), so it can be translated.
- **Translating into another language** needs no code at all: see [docs/translating.md](docs/translating.md) (via
  Weblate or a pull request on `locales/<code>.json`).

## Tests and lint

```bash
node tools/check.mjs                                   # syntax, registry, credits, offline cache, budget (seconds)
npm run lint                                           # Biome (CI runs: npx biome ci .)
npx playwright install chromium webkit                 # once
npx playwright test --project=chromium                 # all tests in Chromium
npm run test:a11y                                      # accessibility checks (axe) of the shell and every game
npx playwright test --project=webkit-mobile            # all tests on an iPhone profile in WebKit (Safari)
npx playwright test tests/daily.spec.mjs               # one file
npx playwright test tests/games.spec.mjs -g "sudoku"   # one test by name
npm test                                               # everything, both browsers
npm run ci                                             # check + Biome + all tests, like CI
```

- Every game gets a smoke test for free. **New behaviour** (a mode, the editor, the online part, a shell screen)
  **needs a spec** in `tests/`; a bug fix preferably comes with a test that fails without it.
- Tests run against `tools/serve.mjs` on port 4173 and must not call real external services.
- `tests/a11y.spec.mjs` checks every screen and game for WCAG 2.1 A/AA problems. A new violation fails the test: fix it,
  or, when the fix is too big for your pull request, add it to `tests/a11y-allowlist.mjs` with a reason.
- Something not working? `npm run doctor` tells you what is missing and how to fix it.
- More: [docs/testing.md](docs/testing.md) (projects, `@local` and `@chromium-only` tags, helpers, live tests).

Biome only lints (the formatter is off). Follow the style of the file you're in: 2 spaces, single quotes, semicolons,
`'use strict'` in an IIFE per file (see `.editorconfig` and `biome.json`).

You don't need to update the service worker's cache version or hashes: they aren't stored in the repository but
computed during the build (`tools/version.mjs`, `tools/hashes.mjs`). Leave `const VERSION = 'dev';` and
`const HASHES = {};` in `sw.js`.

## Opening a pull request

```bash
git switch -c my-change
# ... work, commit ...
git fetch origin && git rebase origin/main   # update with main, so the pull request stays mergeable
node tools/check.mjs && npm run lint && npx playwright test --project=chromium
git push -u origin my-change
```

- **Commit messages**: one line in the imperative, in English, saying what changes for the player or the code, for
  example `Add a hard mode to Sudoku` or `Letter Lock: proofread the Dutch word list`. Prefix with the game name when
  the change is about one game. Add a body when the why isn't obvious.
- **Pull request title**: written for players, because it becomes a line in the release notes.
- **Description**: what and why, `Closes #123` for the issue it solves, and for UI changes a screenshot on a phone and
  on desktop (light or dark). The [template](.github/PULL_REQUEST_TEMPLATE.md) has a checklist.
- **Small and about one topic.** A new game and a shell change are two pull requests.
- **Docs**: update the README, `docs/` or `server/README.md` when you change a command, the contract or the server.
- Draft pull requests are welcome for early feedback.

### Avoiding merge conflicts

- Keep a pull request small and about one topic; the shorter it stays open, the smaller the chance of conflicts.
- Update your branch with **`npm run sync`** before asking for review and when GitHub reports a conflict. It merges
  `origin/main` and solves the conflicts every new game causes by itself: it keeps both lines in
  `js/games/registry.js` and `CHANGELOG.md` and rebuilds `README.md`, `locales/en.json` and `locales/nl.json` from the
  merged code. Only a real conflict is left for you; solve it, `git add` it and run `npm run sync` again.
- On GitHub, the workflow *Sync PRs with main* does the same after every merge to `main` for each open pull request from
  this repository that conflicts with it, and starts CI on the result. Pull before you go on working on such a branch.
- Don't change code your pull request doesn't need: no reformatting, renaming or cleanup in files you don't otherwise
  touch.
- Generated values (cache version, hashes, game metadata, the game cards on the welcome page) are never committed, so
  they can't conflict.

## Review, merge and deploy

1. CI runs on every pull request: **Controle en lint** (`tools/check.mjs`, Biome, a test build), **Tests (chromium)**
   and **Tests (webkit-mobile)** (every game on desktop and on an iPhone profile, a Nearby match between two browsers
   without internet, offline mode, accessibility, and more), **Security analysis** (CodeQL) and **Preview build** (the
   built site as a download, with a one-line way to try it; see its job summary). Infaris Hosting adds a preview link.
2. The maintainer reviews, usually within a week. Expect questions or small change requests; push new commits to the
   same branch.
3. The maintainer labels the pull request (see below) and merges it.
4. After the merge, Infaris Hosting deploys `main` to https://playdeck.infaris.app automatically once the required checks
   pass, and the **Live** workflow tests the real site. Your change is live within minutes.

Details: [docs/releasing.md](docs/releasing.md). Who decides what: [GOVERNANCE.md](GOVERNANCE.md).

## Labels

| Label | Used for | Release notes section |
|---|---|---|
| `new-game` | proposals and pull requests for a new game | New games |
| `enhancement` | ideas, features and improvements | New features and improvements |
| `bug` | something doesn't work | Fixed |
| `documentation` | README, `docs/`, comments | Documentation |
| `question` | questions (issues only) | |
| `good first issue` | a good start for new contributors | |
| `help wanted` | the maintainer would welcome a pull request | |
| `dependencies` | Dependabot updates | left out |
| `skip-changelog` | changes not worth a line in the release notes | left out |

The issue forms set `bug`, `enhancement`, `new-game`, `documentation` and `question` automatically. Pull requests are
labelled by the maintainer before merging, because the labels decide where the pull request appears in the release
notes ([`.github/release.yml`](.github/release.yml)).

## Questions

Ask with the [question form](https://github.com/IAMichan/playdeck/issues/new?template=question.yml), or in the issue or
pull request you're working on. See [SUPPORT.md](SUPPORT.md) for all the ways to get help. Security problems go
privately through [SECURITY.md](SECURITY.md), never in a public issue.

## Code of conduct

In short: be kind and respectful, assume good intentions and give constructive feedback. Harassment, discrimination
and personal attacks are not tolerated, in issues, pull requests or anywhere the project is represented. The full
text, and how to report a problem, is in the [code of conduct](CODE_OF_CONDUCT.md).

## License

By contributing you agree that your contribution is licensed under the [MIT license](LICENSE) of the project.
