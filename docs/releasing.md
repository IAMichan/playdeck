# CI, deploys and releases

Playdeck is continuously deployed: every merge to `main` goes live at https://playdeck.infaris.app once CI is green.
Version tags are optional snapshots on top of that, with release notes and a downloadable zip of the site.

## Workflows

| Workflow | When | What |
| --- | --- | --- |
| [CI](../.github/workflows/ci.yml) | every push to `main` and every pull request | Job **Controle en lint**: `node tools/check.mjs`, Biome, and a test build of `dist/`. Jobs **Tests (chromium)** and **Tests (webkit-mobile)**: all Playwright tests on desktop Chrome and on an iPhone profile in WebKit, split over parallel runners (chromium 2, webkit-mobile 4; the shared steps are in [`.github/actions/e2e`](../.github/actions/e2e/action.yml)) |
| Deploy | merge to `main` | Infaris Hosting runs `node tools/build.mjs` and publishes `dist/` once the required checks have passed; every pull request gets a preview link |
| [Preview build](../.github/workflows/preview.yml) | every pull request, also from forks | Job **Preview build**: `node tools/build.mjs`, uploads `dist/` with a `PREVIEW.md` as the artifact `playdeck-pr-<number>` (kept 7 days) and writes a job summary with how to try the pull request locally. Not a required check |
| [Live](../.github/workflows/live.yml) | after CI succeeds on `main`, once a day, by hand | Waits until the version of `main` is live, then runs the smoke tests (`chromium-live`, tag `@smoke`) against https://playdeck.infaris.app |
| [CodeQL](../.github/workflows/codeql.yml) | push to `main`, pull request, weekly | Job **Security analysis**: static analysis of the JavaScript and of the workflows |
| [Scorecard](../.github/workflows/scorecard.yml) | push to `main`, weekly | OpenSSF Scorecard of the project's security practices |
| [Release](../.github/workflows/release.yml) | tag `v*.*.*` | GitHub release with generated release notes and `playdeck-vX.Y.Z.zip` of `dist/` |

Dependabot ([`.github/dependabot.yml`](../.github/dependabot.yml)) updates the dev tools (npm) and the GitHub Actions
weekly, each as one grouped pull request.

### Required check names

Infaris Hosting only deploys to production once the checks it requires **by name** have passed: `Controle en lint`,
`Tests (chromium)` and `Tests (webkit-mobile)`. Do not rename these jobs without changing the Hosting configuration and
the branch ruleset at the same time; a rename silently blocks every deploy. The tests themselves run in the shard jobs
`Tests (chromium 1/3)`, `Tests (webkit-mobile 1/5)` and so on; `Tests (chromium)` and `Tests (webkit-mobile)` only
pass when every shard of their browser passed, so adding or removing shards needs no Hosting change.

The shared steps of a shard live in `.github/actions/e2e`. It caches the browser itself (`~/.cache/ms-playwright`) and
the browser's system packages as `.deb` files (`~/.cache/playwright-debs`), so a slow apt mirror no longer costs
minutes. A shard saves the packages cache when there is none yet for its runner image and Playwright version.

### Workflow security

- Every action is pinned to a full commit SHA with the version in a comment; Dependabot keeps them current.
- Every workflow defaults to read-only permissions (`contents: read`; Scorecard uses `read-all`, as its action requires);
  jobs that need more (CodeQL, Scorecard, Release) ask for it at job level.
- `actions/checkout` runs with `persist-credentials: false`.
- The Live workflow runs after CI through `workflow_run`. It only proceeds for a successful CI run of a push to `main`
  in this repository, checks out the default branch (never the triggering run's head SHA) and uses no secrets.

## How a change goes live

1. A pull request runs CI and gets a preview link from Infaris Hosting (see [Pull request previews](#pull-request-previews)).
2. The maintainer reviews and merges it into `main` (see [GOVERNANCE.md](../GOVERNANCE.md)).
3. CI runs again on `main`. When the required checks pass, Infaris Hosting builds `dist/` and deploys it.
4. The Live workflow waits until `sw.js` on the live site carries the new cache version, then runs the smoke tests on it.
5. Installed apps pick up the update the next time they check the service worker. Only files whose hash changed are
   downloaded.

Rolling back is a revert pull request; Infaris Hosting can also roll back to a previous release.

## Pull request previews

There are three ways to see a pull request running, from least to most effort for the reviewer:

| Option | Where | Works for | Needs |
|---|---|---|---|
| **Infaris Hosting preview** | a link that Infaris Hosting posts on the pull request | pull requests that Infaris Hosting builds | the Hosting Git integration of the production site; configured on Hosting, nothing in this repository |
| **Preview build artifact** | the [Preview build](../.github/workflows/preview.yml) run of the pull request: job summary and artifact `playdeck-pr-<number>` | every pull request, also from forks | the GitHub CLI or a browser download, then `npx serve dist` (any static server on `localhost` works) |
| **From source** | your own checkout | everything | `gh pr checkout <number> && npm start` |

The job summary of every Preview build run has both commands ready to copy, for example:

```bash
gh pr checkout 123 && npm start                                   # from source
gh run download <run-id> -R IAMichan/playdeck -n playdeck-pr-123 -D playdeck-pr-123 && npx serve playdeck-pr-123/dist
```

Why not a hosted preview for every fork? Deploying needs a token, and GitHub gives pull requests from forks no secrets
on `pull_request`. The alternative, `pull_request_target`, runs with secrets in the context of the base repository,
and building a fork's code there would hand that code the token. The Preview build therefore stays on `pull_request`
with read-only permissions, and any hosted preview comes from Infaris Hosting, which builds outside GitHub Actions.

A served artifact behaves like production, with two differences: `npx serve` does not send the security headers from
`dist/_headers` (the Content-Security-Policy still applies through the `<meta>` tag), and the online features may not
work from `localhost`, because the bundled key is meant for `playdeck.infaris.app` (see
[self-hosting.md](self-hosting.md)). Everything else, including offline play, works.

## Versions and releases

The live site is always the latest `main`. Tags mark versions for people who want a snapshot, want to self-host a known
state, or cite the project.

Version numbers follow [Semantic Versioning](https://semver.org) as it applies to a web app:

- **major**: a change that breaks saved progress, links or duel codes without a migration, or the self-hosting setup
  (for example a schema change that needs manual steps);
- **minor**: new games, modes or features;
- **patch**: fixes and small improvements.

To cut a release (maintainer only):

```bash
git switch main && git pull
# 1. in a pull request: set "version" in package.json to the new version, and add or update `version` and
#    `date-released` (YYYY-MM-DD) in CITATION.cff
# 2. after that pull request is merged:
git tag -a v1.1.0 -m "Playdeck 1.1.0"
git push origin v1.1.0
```

The Release workflow then runs `tools/check.mjs` and Biome, builds `dist/`, zips it and publishes a GitHub release.

### Release notes

Release notes are generated by GitHub from the titles of merged pull requests, grouped by label as configured in
[`.github/release.yml`](../.github/release.yml):

| Label | Section |
|---|---|
| `new-game` | New games |
| `enhancement` | New features and improvements |
| `bug` | Fixed |
| `documentation` | Documentation |
| any other | Other |
| `dependencies`, `skip-changelog` | left out |

So: write pull request titles that make sense to players, and label every pull request before merging.

### Other changelogs

- **In the app**: Settings → Changelog (`#/changelog`) lists every game with who added it and when, and every later
  change from the `changes` field of the game. The game's own settings show the same per game.
- **In the repository**: [CHANGELOG.md](../CHANGELOG.md) explains where to find what, and collects notable changes that
  are not about a single game (self-hosting, server migrations) in its Unreleased section until the next tag.

## Server changes

Schema changes are not deployed by CI. The maintainer applies `server/schema.sql` or a migration by hand, at the moment
its header says (usually right after the app version that uses it is deployed). See [server/README.md](../server/README.md#migrations).

## Repository settings

The docs and templates rely on a few GitHub settings that only the maintainer can change:

- **Labels** `new-game` and `skip-changelog` exist (Issues → Labels). GitHub silently skips a label that does not exist,
  both in the issue forms (`.github/ISSUE_TEMPLATE/new-game.yml`) and in the [release notes](#release-notes).
- **Private vulnerability reporting** is on (Settings → Code security). [SECURITY.md](../SECURITY.md), the issue
  template links and `/.well-known/security.txt` all point to its form.
- **Reported content** is on (Settings → Moderation options), so "Report to repository admins" works as described in
  [CODE_OF_CONDUCT.md](../CODE_OF_CONDUCT.md).
