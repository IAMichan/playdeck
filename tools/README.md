# Tools

Node.js scripts for development, checks and the build. They need Node 22 or newer and no `npm install`, except the
artwork tools marked below, which drive a headless browser through Playwright (`npm ci` first). None of them is part of
the published site.

| Tool | Run | What it does |
|---|---|---|
| [`serve.mjs`](serve.mjs) | `npm start` or `node tools/serve.mjs [port]` | Dev and test server on port 3000 (the tests use 4173). Mimics the production host (Cloudflare-style static assets on Infaris Hosting): `/index.html` redirects to `/`, a folder without `/` gets one, and every generated file (cache version in `sw.js`, the games in `index.html`, `js/games/meta.js`, the static pages, `robots.txt`, `sitemap.xml`, `security.txt`, the language files in `locales/`, the security headers) is produced on the fly, so you only have to reload |
| [`build.mjs`](build.mjs) | `npm run build` or `node tools/build.mjs` | Copies only the site files into `dist/` and writes the generated files (see below). This is what Infaris Hosting runs and publishes |
| [`check.mjs`](check.mjs) | `npm run check` or `node tools/check.mjs` | Pre-pull-request checks: syntax, registry vs. game files, credits fields, offline precache, lazy loading, `needs`/`data`, performance budget, repository values of `sw.js`, a static page per game and language with a unique title, `help` limited to the allowed HTML, a label and colour per category, the games list and counts in `README.md`, the translation template in `locales/`. Changes no files |
| [`doctor.mjs`](doctor.mjs) | `npm run doctor` or `node tools/doctor.mjs [--no-port]` | Checks that this machine is ready: the Node.js version, the dev tools in their pinned versions, the Playwright browsers, and that port 3000 and the test port (4173 or `TEST_PORT`) are free. Prints a fix for every problem; exit code 1 when something must be fixed. The dev container runs it after setup |
| [`issues.mjs`](issues.mjs) | `node tools/issues.mjs [--only 2,5] [--body]` (dry run) or `--create [--create-labels]` | Turns the starter tasks in `docs/good-first-issues.md` into GitHub issues with their labels through the GitHub CLI. Prints only, unless `--create` is given; skips titles that already exist. Maintainers only |
| [`new-game.mjs`](new-game.mjs) | `npm run new-game` (asks a few questions) or `node tools/new-game.mjs <id> "<Name>" <category> ["<Dutch name>"] [--multiplayer \| --board] [--by <user>] [--start]` | Creates `js/games/<id>.js` from a working template, adds it to `js/games/registry.js`, updates `README.md` and can open the app on the new game |
| [`pack.mjs`](pack.mjs) | `npm run pack <id> [-- --check]` or `npm run pack -- --file <path>` | Builds a community game from `packs/<id>/` (`manifest.json` + `game.js`) into `packs/<id>/dist/<id>.pack.json`, or only checks it, with the same rules as the app (`js/packs/rules.js`). See [docs/game-packs.md](../docs/game-packs.md) |
| [`readme.mjs`](readme.mjs) | `npm run readme` or `node tools/readme.mjs [--check]` | Generates the games badge, the counts and the Games table in `README.md` from the games |
| [`sync.mjs`](sync.mjs) | `npm run sync` or `node tools/sync.mjs [<ref>] [--no-fetch]` | Merges `origin/main` into your branch and solves the conflicts new games cause by itself (both lines of the registry and the changelog, the generated `README.md` and `locales/en.json`/`nl.json` rebuilt); stops on a real conflict. Also run for every conflicting pull request by `.github/workflows/sync-prs.yml` |
| [`i18n.mjs`](i18n.mjs) | `npm run i18n` or `node tools/i18n.mjs [--check \| --missing <lang> \| --ambiguous]` | Extracts every `T()` text from `js/` into `locales/en.json` (the translation template) and `locales/nl.json` (Dutch context), prints the coverage per language, obsolete keys and untranslatable calls; builds `locales/index.js` and `locales/<lang>.js` for the build and `serve.mjs`. See [docs/translating.md](../docs/translating.md) |
| [`version.mjs`](version.mjs) | `node tools/version.mjs` | Prints the service worker cache version: a hash of all site files (`pd-…`). Used by the build, the dev server and the Live workflow |
| [`hashes.mjs`](hashes.mjs) | `node tools/hashes.mjs` | One hash per file of the offline cache, which the build writes into `sw.js` (`HASHES`) so an update only downloads changed files. Run on its own it prints them |
| [`meta.mjs`](meta.mjs) | `node tools/meta.mjs` | Runs every game once in a sandbox and produces the metadata the app starts on (`js/games/meta.js`, written by the build and served by `serve.mjs`), for lazy loading. Run on its own it prints the size |
| [`seo.mjs`](seo.mjs) | `node tools/seo.mjs` | Fills the welcome page with the real games (plain HTML and structured data) and generates `robots.txt`; the entry point for everything generated for search engines. Run on its own it lists every game |
| [`catalog.mjs`](catalog.mjs) | `node tools/catalog.mjs` | The games as the app registers them, in English and Dutch (runs the real core in a sandbox), for the welcome page and the static pages |
| [`pages.mjs`](pages.mjs) | `node tools/pages.mjs` | Static, script-free pages for search engines: a page per game in English (`/games/<id>/`) and Dutch (`/nl/spellen/<id>/`), the two hubs, `404.html`, `sitemap.xml` and `llms.txt` |
| [`headers.mjs`](headers.mjs) | imported | Security headers (`dist/_headers`) and `/.well-known/security.txt`, shared by the build and the dev server |
| [`logo.mjs`](logo.mjs) | imported | The Playdeck logo as SVG, used by `icons.mjs` and `og.mjs` |
| [`icons.mjs`](icons.mjs) | `npm run icons` | Regenerates the app icons in `icons/` and the logo in `js/shell/uiart.js`. Needs Playwright |
| [`og.mjs`](og.mjs) | `npm run og`, or `node tools/og.mjs <id> …` / `--missing` | Regenerates the share images (1200×630): `icons/og.png` for the start page and one `og/<id>.jpg` per game, which its pages, structured data and the image sitemap use. Needs Playwright |

## Generated files

These are generated at build and serve time and are never committed, so pull requests don't conflict on them:

| File | Generated by | In the repository |
|---|---|---|
| `VERSION` and `HASHES` in `sw.js` | `version.mjs`, `hashes.mjs` | `'dev'` and `{}` (`check.mjs` fails otherwise) |
| `js/games/meta.js` | `meta.mjs` | absent (`.gitignore`) |
| `locales/index.js`, `locales/<lang>.js` | `i18n.mjs` | absent (`.gitignore`) |
| game cards, tiles and structured data in `index.html` | `seo.mjs` | empty markers (`check.mjs` fails otherwise) |
| `robots.txt` | `seo.mjs` | absent |
| static game pages, `404.html`, `sitemap.xml`, `llms.txt` | `pages.mjs` | absent |
| `_headers`, `.well-known/security.txt` | `headers.mjs` | absent |
| `packs/<id>/dist/<id>.pack.json` | `pack.mjs` | absent (`.gitignore`); `packs/` is never part of the build |

`locales/en.json` and `locales/nl.json` are generated by `i18n.mjs` too, but committed, because Weblate and translators
read them: run `npm run i18n` after changing texts (`check.mjs` fails when they are out of date).

The artwork in `icons/`, `og/` and `js/shell/uiart.js` is generated too, but committed: regenerate it with `npm run icons`
and `npm run og` when the logo or the games change a lot. A new game gets its share image with
`node tools/og.mjs --missing` (`check.mjs` warns while it is missing; until then its pages use `icons/og.png`).

See [docs/architecture.md](../docs/architecture.md#build-and-publish) for how these fit together.
