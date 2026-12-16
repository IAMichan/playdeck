## What changes?

<!-- Briefly: what and why. For UI: a screenshot (phone and desktop). The title becomes a line in the release notes, so write it for players. -->

Closes #

## Checked

- [ ] Up to date with `main` and `node tools/check.mjs` passes
- [ ] `npm run lint` and `npm test` pass locally (or I'll let CI check it)
- [ ] Works offline, on a phone screen (360 px) and in light and dark mode
- [ ] All visible text uses `App.T('English', 'Nederlands')`
- [ ] No external scripts, fonts, trackers or network requests (the app must work offline)
- [ ] All randomness goes through `ctx.rng`
- [ ] New game: `by` and `added` are set, and I opened or linked a New game issue
- [ ] Changed an existing game? Added a line to its `changes` (see CONTRIBUTING.md)
- [ ] Changed something players notice outside one game? Added a line to `NEWS` in `js/shell/credits.js` (What's new)
- [ ] New behaviour has a test in `tests/` (every game is smoke-tested automatically)
- [ ] Docs updated (README, `docs/`, `server/README.md`) if commands, the contract or the server changed
- [ ] Bundled content (word lists, sounds, images) is my own or under an MIT-compatible licence and credited

<!-- Maintainer: label this PR new-game / enhancement / bug / documentation (or skip-changelog) for the release notes. -->
