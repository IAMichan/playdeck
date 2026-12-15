# Accessibility and display

Settings → **Accessibility and display** holds the settings below. They belong to the device, like the theme: they
are stored under `playdeck:display` in localStorage, never synced to the cloud (`js/core/cloud.js`), and kept when you
clear your progress. Sound and Vibration (haptics) have their own switches higher up in Settings.

| Setting | Values | What it does |
|---|---|---|
| Colour-blind friendly | off / on | A symbol on pieces whose colour carries meaning, and orange/blue instead of green/yellow for letter hints |
| High contrast | off / on | Darker secondary text, stronger lines and outlines, in light and dark |
| Text size | Default, Large, Larger, Largest (100, 115, 130, 145 %) | Scales the text of the menus and of most games |
| Reduce motion | System / On / Off | System follows the device (`prefers-reduced-motion`); On and Off override it |
| Keep screen on | off / on | The screen doesn't dim or lock while a game is open (only where the browser has the Screen Wake Lock API) |

Every game also has a **fullscreen** button in its top bar (on a phone in the menu behind More, ⋯, with Keep screen
on, How to play, Game settings, the referee and the cloud status: the bar keeps Back, the name, Undo, Hint and
Restart, each a full tap target). It works in every browser: the page goes into a game-only
mode (`html[data-fs]`: no top bar, the stage gets the whole screen, a small button in the corner and Esc bring it back),
and where the browser has the Fullscreen API (with the `webkit` names as a fallback) it also hides the browser's own
bars. Safari on iPhone has no Fullscreen API for pages, so there only the game-only mode applies; adding Playdeck to
the Home Screen hides Safari's bars too. Leaving the games also leaves full screen.

**A phone on its side** (or any game in full screen) has little height, so the shell fits the game to the screen
(`js/shell/fit.js`, loaded with the first game): the top bar gets slimmer, nothing sits under the notch, and when the
game doesn't fit it puts the play area (the largest child of the stage, if it isn't a setup menu) on the left, as large
as the height allows, with the bars, buttons and keyboards in a column beside it (`.stage[data-split]`). A game without
one play area gets two balanced columns (`.stage[data-cols]`); upright in full screen, the widest stage that fits.
When even the narrowest play area is too tall (a board with a smallest size, a card table), the play area is scaled
down (`[data-scaled]`, `[data-shrunk]`, not below 0.55, or 0.7 with much text), and a stage with one wrapper is fitted
inside that wrapper. A game with its own landscape layout (`@media (orientation: landscape) and (max-height: 600px)`)
marks an element with `data-fit-self` and the shell leaves its stage alone: Murderdoku, Klaverjas, Reaction Duel and
Snack Tycoon do so. The score tiles show label and number on one line on a phone on its side.
Where none of this helps (a setup menu, a canvas that sets its own height) the page scrolls as before, and a layout
that would push the game wider than the screen is dropped. Games need nothing for this: keep the play area a direct
child of the stage and let it follow the stage's width.

Next to the fullscreen button, a **keep screen on** button
toggles the same Keep screen on setting (hidden on phones narrower than 420 px for lack of room, and where the browser
has no Screen Wake Lock). A game's Settings dialog always has both as buttons.

## How it works

`js/core/display.js` runs in `<head>` right after `js/boot.js`, before the first paint, so nothing flashes. It sets
attributes on `<html>` that `css/a11y.css` styles:

| Attribute | Set when |
|---|---|
| `data-cb="on"` | colour-blind friendly is on |
| `data-contrast="more"` | high contrast is on |
| `data-text="1"`…`"3"` | a larger text size; `--pd-ts` is then 1.15, 1.3 or 1.45 |
| `data-motion="reduce"` / `"full"` | Reduce motion is On / Off (absent for System) |

Two settings also rewrite the app's own CSS in place (CSSOM), including the CSS a game adds when it opens:

- **Text size**: every font size between 6 and 24 px (in `font-size`, `line-height` and the `font` shorthand) becomes
  `calc(<size> * var(--pd-ts, 1))`. Larger text is left alone: it is already easy to read and usually sits in a fixed
  spot (letters on a tile, a score). Canvas text and inline styles don't scale. Buttons grow with their text and
  setting rows wrap, so nothing runs past the edge of a 360 px screen.
- **Reduce motion**: every `@media (prefers-reduced-motion: reduce)` block follows the setting (always on, never on,
  or the device), so the existing reduced-motion rules of the shell and the games honour the override without changes.

The API, on `App` (available before any other script):

| | |
|---|---|
| `App.display.get()` / `.set(patch)` / `.on(fn)` | read, change (saves and applies at once) and follow the settings |
| `App.reducedMotion()` | the one check for motion in scripts: confetti, smooth scrolling, game animations |
| `App.wake.hold()` | keeps the screen on until the returned `release()` is called; one shared lock for everyone, asked for again when the page becomes visible |
| `App.fullscreen` | `supported()` (always true), `active()`, `enter()`, `exit()`, `toggle()` |

## Colour-blind friendly mode, game by game

Symbols come from one shared set of twelve (`--cb-0` … `--cb-11` in `css/a11y.css`: circle, cross, triangle, square,
diamond, star, plus, heart, ring, hexagon, moon, bolt), drawn in dark ink with a paper halo so they read on every piece
colour. A piece gets its symbol from `data-sym="<index>"` (which sets `--cb`) or from a rule in `css/a11y.css`.

| Game | What changes |
|---|---|
| Codebreaker | Every colour has its own symbol on the pegs and in the palette (`data-sym` = colour index) |
| Four in a Row, Reversi | A symbol per player on the discs, the drop arrow and the player chips |
| Sequence | A symbol per pad |
| Lights Out | A dot on a lit light, a diamond on the second (red) state |
| Word Spies | The team symbol in a corner of revealed cards and the key card |
| Word Hunt, Letter Lock, keyboards | Right letter orange, wrong place blue (the high-contrast palette of common word games) |

Already readable without colour, so unchanged: Gem Swap (each gem has its own shape), Link Up (numbered dots), Dots and
Boxes (initials in claimed boxes), Sea Battle (splash and explosion marks), Pool (numbers and stripes), Crazy Eights and
the other card games (suit symbols), Merge Tiles and Double Up (numbers), Checkers (light and dark pieces, crowns),
Memory (pictures), Transit (station shapes), Minesweeper (digits), Tic-tac-toe (X and O). In Block Fit the colours are
decoration only.

### Adding it to a game

1. Prefer a second channel in the game itself: a shape, number or letter.
2. Otherwise add `data-sym="<index>"` to the coloured element (via `h(…, { 'data-sym': i })` or `el.dataset.sym = i`)
   and add its selector to the symbol rule at the top of `css/a11y.css`, under `:root[data-cb="on"]`. The rule
   uses `!important` because piece colours are often an inline `background`.
3. Use `App.reducedMotion()` for motion in scripts and `App.wake.hold()` to keep the screen on.

## Tests

`tests/display.spec.mjs` toggles every setting and checks the attributes and their effect across a reload, the motion
override in CSS and for confetti, the symbols in Codebreaker and Four in a Row, the orange/blue keyboard, that the
largest text doesn't scroll sideways at 360 px (home, Settings and a game, in English and Dutch), the fullscreen button
(with a stubbed `requestFullscreen`, and without the API), the side-by-side layout on a phone on its side, the keep-screen-on buttons and the shared wake lock (with a stubbed
`navigator.wakeLock`), and the contrast of muted text with high contrast in light and dark.
