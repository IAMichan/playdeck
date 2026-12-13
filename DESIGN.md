---
name: Playdeck
description: Dozens of games in one offline app, drawn as a box of outlined, hard-shadowed toys on warm paper.
colors:
  game-yellow: "#F2C641"
  ink: "#231F2A"
  ink-soft: "#4A4352"
  muted: "#6B6257"
  paper: "#F4ECDD"
  paper-card: "#FFFCF5"
  paper-sunk: "#F7F0E2"
  paper-deep: "#E8DDC8"
  line: "#E3D7C1"
  line-strong: "#CDBFA6"
  cat-logic: "#7B5CC8"
  cat-puzzle: "#3A78C9"
  cat-words: "#4E9F5E"
  cat-arcade: "#D6453D"
  cat-board: "#EE8E33"
  cat-cards: "#2E9C9A"
  cat-trivia: "#E0679A"
  ok: "#3E8E4F"
  bad: "#D6453D"
  warn: "#E07A1F"
  badge-pink: "#BD4378"
  night: "#131117"
  night-card: "#2A2531"
  night-sunk: "#211D27"
  night-deep: "#3A3443"
  night-ink: "#F6EEE0"
  night-ink-soft: "#D9CFBF"
  night-muted: "#A69C8E"
  night-line-strong: "#4C4555"
  night-edge: "#0B0910"
  night-ok: "#6CC27D"
  night-bad: "#F07A72"
  night-warn: "#F3A04D"
  night-logic-text: "#A78BF0"
typography:
  display:
    fontFamily: "Nunito, ui-rounded, SF Pro Rounded, Inter, system-ui, sans-serif"
    fontSize: "clamp(30px, 6vw, 44px)"
    fontWeight: 850
    lineHeight: 1.05
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "Nunito, ui-rounded, SF Pro Rounded, Inter, system-ui, sans-serif"
    fontSize: "24px"
    fontWeight: 900
    lineHeight: 1.1
    letterSpacing: "-0.01em"
  section:
    fontFamily: "Nunito, ui-rounded, SF Pro Rounded, Inter, system-ui, sans-serif"
    fontSize: "20px"
    fontWeight: 850
    lineHeight: 1.2
    letterSpacing: "-0.005em"
  title:
    fontFamily: "Nunito, ui-rounded, SF Pro Rounded, Inter, system-ui, sans-serif"
    fontSize: "16.5px"
    fontWeight: 800
    lineHeight: 1.2
  body:
    fontFamily: "Inter, SF Pro Text, ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "Nunito, ui-rounded, SF Pro Rounded, Inter, system-ui, sans-serif"
    fontSize: "12.5px"
    fontWeight: 750
    lineHeight: 1.2
  caption:
    fontFamily: "Inter, SF Pro Text, ui-sans-serif, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.3
rounded:
  xs: "10px"
  sm: "13px"
  tile: "14px"
  md: "16px"
  lg: "20px"
  xl: "22px"
  pill: "99px"
spacing:
  xs: "6px"
  sm: "10px"
  md: "14px"
  gutter: "20px"
  section: "30px"
components:
  button-primary:
    backgroundColor: "{colors.game-yellow}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    height: "42px"
  button-secondary:
    backgroundColor: "{colors.paper-card}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    height: "42px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    height: "42px"
  button-ghost-hover:
    backgroundColor: "{colors.paper-sunk}"
  button-sm:
    rounded: "{rounded.xs}"
    height: "34px"
  button-lg:
    rounded: "15px"
    height: "52px"
  today-card:
    backgroundColor: "{colors.game-yellow}"
    textColor: "{colors.ink}"
    rounded: "{rounded.xl}"
    padding: "16px 16px 14px"
  today-go:
    backgroundColor: "{colors.ink}"
    textColor: "#FBF6EA"
    rounded: "{rounded.sm}"
  game-card:
    backgroundColor: "{colors.paper-card}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "16px"
  game-tile:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    width: "90px"
  shelf-box:
    backgroundColor: "{colors.paper-card}"
    rounded: "{rounded.md}"
    padding: "12px 14px 4px"
  mode-card:
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "9px 16px 9px 9px"
  together-card:
    textColor: "{colors.paper-card}"
    rounded: "{rounded.lg}"
    padding: "14px"
  chip:
    backgroundColor: "{colors.paper-card}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    height: "36px"
  chip-active:
    backgroundColor: "{colors.game-yellow}"
    textColor: "{colors.ink}"
  search-input:
    backgroundColor: "{colors.paper-card}"
    textColor: "{colors.ink}"
    rounded: "15px"
    height: "50px"
  tabbar:
    backgroundColor: "{colors.paper-card}"
    rounded: "{rounded.xl}"
    padding: "6px"
  tab:
    textColor: "{colors.muted}"
    rounded: "15px"
  tab-active:
    backgroundColor: "{colors.game-yellow}"
    textColor: "{colors.ink}"
  badge:
    backgroundColor: "{colors.badge-pink}"
    textColor: "#FFFFFF"
    rounded: "{rounded.pill}"
    height: "22px"
  placeholder:
    backgroundColor: "{colors.paper-sunk}"
    textColor: "{colors.ink-soft}"
    rounded: "{rounded.md}"
    padding: "16px 18px"
  placeholder-big:
    backgroundColor: "{colors.paper-sunk}"
    textColor: "{colors.ink-soft}"
    rounded: "{rounded.md}"
    padding: "36px 22px 32px"
---

# Design System: Playdeck

## Overview

**Creative North Star: "The Toy Box on the Kitchen Table"**

Every surface in Playdeck is a toy you could pick up: a flat, saturated object with a 2px ink outline, sitting on a hard ink ledge that it sinks into when pressed. The ground is warm paper with a faint dot grid in light mode and an aubergine night in dark mode. The language is taken directly from the illustrated game icons (one object on a coloured 48-unit tile, ink outline, light diagonal highlight, soft ground shadow), and the shell is drawn to match them rather than the other way round.

Density is phone-first and generous: one column with a 20px gutter, a 1080px cap on desktop, horizontal shelves you flick through instead of endless grids, and a fixed toy tab bar at the bottom. Colour carries meaning: seven category colours identify game families everywhere, game-yellow marks the one thing that is selected or happening today, and ink does all structural work (outlines, shadows, text).

The toy look is a binding brand commitment (PRODUCT.md): dark outlines, hard shadows underneath, illustrated tiles, saturated category colours, a warm paper light theme and a dark theme.

**Key Characteristics:**
- 2px ink outline on every interactive surface; 2.5px on modals.
- Hard, unblurred ink shadow straight down (2, 3 or 5px) as the only depth cue; pressing removes it.
- Rounded display face (Nunito, self-hosted) for headings, labels, buttons and numbers; a neutral system sans for running text.
- Saturated category colours shared between icons, chips, shelves and mode cards.
- Game-yellow as the single "selected / today" highlight.
- Paper with an 18px dot grid as the page ground.

## Colors

A warm paper-and-ink base with a toy-box set of saturated hues, each with a fixed job.

### Primary
- **Game Yellow** (game-yellow): the one highlight. Primary buttons, the active chip, the active tab, selected segment and option, the current level tile, and the full fill of the Vandaag card. Its text is always ink. Tints of it (22 to 30% over paper-card) mark "you" rows and highlighted stats.

### Secondary
Category colours, one per game family, used for icon tiles, chip swatches and tints, shelf headings and mode cards. They stay identical in dark mode.
- **Logic Violet** (cat-logic): logic games; also the second line of the home greeting (night-logic-text in dark mode for contrast).
- **Puzzle Blue** (cat-puzzle): puzzles; the Gallery mode.
- **Words Green** (cat-words): word games; the Nearby mode.
- **Arcade Red** (cat-arcade): arcade; the Friends mode.
- **Board Orange** (cat-board): board games; the At-your-pace mode.
- **Cards Teal** (cat-cards): card games; the Game night mode.
- **Trivia Pink** (cat-trivia): trivia.

### Tertiary
- **Win Green** (ok; night-ok in dark), **Loss Red** (bad; night-bad), **Warning Orange** (warn; night-warn): results, check marks, notification dots and error text.
- **Badge Pink** (badge-pink): the "New"-style badge fill, deliberately darker than trivia pink so white text reaches 4.5:1.

### Neutral
- **Ink** (ink): every outline and hard shadow (`--edge`), all primary text, and the inverse button inside the Vandaag card. In dark mode text becomes night-ink and edges become night-edge.
- **Ink Soft** (ink-soft) and **Muted Taupe** (muted): secondary text, tab labels at rest, tile captions.
- **Paper** (paper): page ground, under an 18px dot grid of 7% ink.
- **Card Paper** (paper-card): every raised surface: cards, buttons, chips, search, tab bar.
- **Sunk Paper** (paper-sunk) and **Deep Paper** (paper-deep): wells, segmented controls, empty progress bars, locked states.
- **Line** (line) and **Line Strong** (line-strong): hairline row dividers and dashed separators, never outlines of raised objects.
- **Night set** (night, night-card, night-sunk, night-deep, night-line-strong): the dark theme's aubergine ground and surfaces; the dot grid drops to 5% white.

### Named Rules
**The One Yellow Field Rule.** On the home screen the Vandaag card is the only surface fully filled with game-yellow, with ink text in both themes. Elsewhere yellow appears only on the single selected item in a group.

**The Colour Means Family Rule.** A category colour always identifies the same game family; modes borrow a category colour through `--m` and never invent new hues.

**The Ink Does Structure Rule.** Outlines and shadows are always ink (`--edge`), never a darker tint of the fill.

## Typography

**Display Font:** Nunito (self-hosted variable woff2, weights 200 to 1000, latin and latin-ext), falling back to ui-rounded / SF Pro Rounded, then the body stack.
**Body Font:** Inter, SF Pro Text, system-ui stack (Inter is not shipped; most devices render the system face).

**Character:** A chunky, friendly rounded face at heavy weights (750 to 900) does all the talking that has to feel like a toy; a quiet system sans carries descriptions and small print so long text stays easy to read.

### Hierarchy
- **Display** (850, clamp(30px, 6vw, 44px), 1.05, -0.03em): the home greeting, two lines, second line in Logic Violet.
- **Headline** (900, 24px, 1.1): the Vandaag card title; modal titles (850); the suggestion card title (850, 24 to 28px).
- **Section** (850, 20px, 1.2): home section headings, sentence case. Shelf headings use 850 17px with a category swatch.
- **Title** (800, 15 to 16.5px): game card names, mode card names, me-chip name. Together cards use 850 18px.
- **Body** (400, 15px, 1.45): descriptions and running text in the system sans.
- **Label** (750, 11 to 14px, rounded): tile names (12.5px, two-line clamp, balanced), tab labels (11px; 13.5px on desktop), buttons, chips (700), "more" links (14px).
- **Caption** (400 to 600, 11 to 12.5px, system sans, muted): tile subtitles, mode subtitles, scores; numbers use tabular figures.

### Named Rules
**The Rounded Voice Rule.** Headings, buttons, chips, tab labels, tile names and every displayed number use the rounded face; the system sans is reserved for sentences and captions.

**The Heavy Weight Rule.** Rounded text sits at 750 or heavier; lighter weights of Nunito are not used.

## Layout

One centred column (max 1080px, 20px side gutter) on every width; a desktop is a bigger phone. Horizontal rows (shelves, mode row, chips) bleed to the screen edge with negative 20px margins, scroll-snap at `proximity`, hide their scrollbar, and get 30px square arrow buttons only for a fine pointer.

Home order: greeting row (greeting left, who-is-playing chip right; stacked below 560px), the Vandaag card, Verder spelen, the suggestion card ('Misschien vind je deze ook leuk', picked from the games you played), the play modes, then category shelves. From 900px the Vandaag card and the side column sit in a 1.08 : 1 two-column grid, and the mode row becomes a three-column grid. Game grids use `auto-fill, minmax(232px, 1fr)`, two columns below 520px.

Spacing rhythm: 6px between tiles and chips, 10 to 14px between cards and stacked blocks, 30px above a section heading with 12px below it. Screens with the tab bar reserve 84px plus the safe-area inset at the bottom.

## Elevation & Depth

Depth is a physical ledge, not light. Every raised object has a hard, unblurred ink shadow straight down; there is no ambient glow at rest. Hovering lifts the object 1 to 2px and deepens the ledge; pressing pushes it 2 to 3px down and removes the shadow entirely, so it sits flat on the page. Floating layers (modals, the tab bar, dropdown menus) add one soft drop below the ledge to separate them from the page.

### Shadow Vocabulary
- **Ledge small** (`box-shadow: 0 2px 0 var(--edge)`): chips, small buttons, icon buttons, segmented controls, stats, the active tab.
- **Ledge** (`box-shadow: 0 3px 0 var(--edge)`): default for cards, buttons, shelf boxes, mode cards, search.
- **Ledge raised** (`box-shadow: 0 5px 0 var(--edge)`): hover state of cards and buttons; resting state of the Vandaag card.
- **Floating** (`box-shadow: 0 6px 0 var(--edge), 0 24px 48px -16px rgba(35, 31, 42, .35)`): modals (dark: `0 24px 64px -16px rgba(0,0,0,.8)` for the soft part).
- **Dock** (`box-shadow: 0 5px 0 var(--edge), 0 18px 40px -18px rgba(35, 31, 42, .45)`): the tab bar.
- **Focus halo** (`box-shadow: 0 0 0 4px var(--accent-soft), 0 3px 0 var(--edge)`): search and text inputs on focus.
- **Illustration drop** (`filter: drop-shadow(0 2px 0 rgba(35, 31, 42, .28))`): illustrated UI icons; 60% black in dark mode.

### Named Rules
**The Sink On Press Rule.** Every pressable surface translates down by its shadow depth and drops its shadow on `:active`.

**The No Blur At Rest Rule.** Blurred shadows appear only under floating layers, always paired with the hard ledge.

## Shapes

Soft, chunky rounded rectangles with a uniform 2px ink outline. Radius grows with size: 10px for small buttons and icon buttons, 13px for buttons, stats and segmented controls, 14px for tiles and recent items, 16px for cards and mode cards, 22px for the Vandaag card, the tab bar and modals (top corners only as a bottom sheet below 520px). Chips, badges, pills and progress bars are fully round. Illustrated icon tiles are 46-unit squares with an 11-unit corner inside a 48-unit viewBox, and carry their own outline. Locked or not-yet-earned things switch to a dashed outline without a shadow. Separators inside surfaces are dashed `line` strokes.

## Components

### Buttons
Tactile, chunky and sinkable.
- **Shape:** gently rounded (13px); small 10px, large 15px.
- **Primary:** game-yellow fill, ink text, 2px ink outline, ledge shadow, rounded label at 750, 42px tall (34px small, 52px large).
- **Secondary:** card-paper fill with the same outline and ledge.
- **Hover / Active:** lift 1px to the raised ledge; on press sink 3px and lose the shadow. Primary brightens slightly (brightness 1.04) instead of changing colour.
- **Ghost:** no outline or shadow; sunk-paper fill on hover.
- **Danger:** Arcade Red fill with white text, ink outline.
- **Inside the Vandaag card:** the go button inverts to ink with paper text and a translucent ink ledge; when the day is done it becomes card-paper.

### Chips
- **Style:** 36px pill, card-paper fill, 2px ink outline, small ledge, rounded 700 label. Category chips are tinted 18% of their colour and carry a 10px square swatch with an ink ring; counts sit in a round ink-tinted pill.
- **State:** the active chip turns game-yellow. Press sinks 2px.

### Cards / Containers
- **Corner Style:** 16px for game and suggestion cards; 22px for the Vandaag card.
- **Background:** card-paper; mode cards are a 13% tint of their mode colour; together cards are 80% mode colour mixed with ink, with paper text and a soft white diagonal highlight.
- **Shadow Strategy:** ledge at rest, raised ledge on hover, flat on press (see Elevation & Depth).
- **Border:** 2px ink.
- **Internal Padding:** 14 to 16px.

### Inputs / Fields
- **Style:** 50px search field, 15px radius, card-paper fill, 2px ink outline with ledge, search icon on the left in ink-soft, a keycap hint with its own tiny ledge.
- **Focus:** outline stays ink; a 4px game-yellow halo (22% alpha) is added around the ledge.
- **Searching:** with text in the field the keycap gives way to a 32px clear button (sunk paper, ink outline, small ledge); Escape clears too. A muted rounded line under the chips counts the matches and is read out as you type. Nothing found offers Clear search and Surprise me right in the placeholder.

### Navigation
- **Tab bar:** a floating card-paper dock, 2px ink outline, 22px radius, dock shadow, inset 10px from the screen edges on phones and centred with a 20px radius from 720px. Three tabs (Play, Together, Me) and a search button; today's challenge lives on Play (the Vandaag card, with a done/total count on the Play tab) and opens `#/daily` as a sub-screen, line icon over a 750 11px rounded label on phones, icon beside a 13.5px label on desktop. Rest state is muted; hover is ink; the active tab sits on a game-yellow pill with ink outline and small ledge. The pill is one object that glides with a slight overshoot to the tab you pick, and the new tab's icon pops; a light haptic tick confirms the switch (both off under reduced motion or with haptics off). A red dot with a surface ring marks pending turns. Hidden inside games, sub-screens and the welcome page. Tab screens share one layout (`S.tabPage`): the app top bar and a Play-style heading, never a back button; Together groups its mode cards by how the group sits (one device, everyone their own phone, apart) with the party games under one device.
- **Top bar:** translucent paper; gains a 2px ink bottom rule once scrolled. Icon buttons are 12px-radius toys with a small ledge. On the home screen a search button jumps to the search field and opens the keyboard; the `/` keycap in the field only shows with a fine pointer.
- **Surprise me:** a floating card-paper slot (floating shadow over a 38% ink veil) runs through game tiles, slowing like a wheel, and lands on the pick with a pop before the game opens. A tap or Escape skips it; reduced motion opens the game directly.

### Vandaag Card (signature)
The day's committed field: game-yellow over the dot grid with a white diagonal sheen, 22px radius, raised ledge. A title and challenge line sit left, a card-paper streak badge (flame, number at 900) right. Below, the three daily games form a path of 66px illustrated tiles joined by a dashed ink line; finished steps get a round green or red result mark, the next one is scaled up 10% with an ink "Now" tag. A full-width ink go button follows, and a dashed-rule strip at the bottom shows the week's tasks as ringed dots.

### Game Tiles and Shelves (signature)
A tile is the illustrated 66px game icon with no frame of its own, a two-line rounded name and a muted caption, 90px wide. On hover the icon lifts 3px and tilts -3 degrees; on press it drops and shrinks to 96%. Shelves are rows of tiles under a 17px heading with a round category swatch. "Verder spelen" wraps its shelf in a card-paper box with outline and ledge.

### Mode Cards
A row of outlined cards, each tinted with its mode's colour, holding a 44px illustrated icon, a 15px title and a muted subtitle; a red count badge with an ink ring sits on the corner. A horizontal scroller on phones, a three-column grid from 900px. The Together screen shows the same modes as larger ink-mixed colour cards, the first spanning the full width.

### Badges
22px pill in badge-pink with white 800 text, ink outline and small ledge; 18px without a ledge when pinned to a tile.

### Placeholders
Every empty list, offline or not-set-up feature, and error message uses one component: `S.placeholder()` (`js/shell/uiart.js`; `ctx.placeholder()` inside a game). A sunk well (paper-sunk with the dot grid) with a 2px dashed line-strong edge, so it reads as an empty spot rather than a raised object. An illustrated tile sits tilted in its own dashed slot, as if something still has to be put there, and bobs gently (still under reduced motion). Next to it a 16px rounded title, a line of running text and optional buttons. Inline by default, inside a section or list; `big` centres it for a whole page or grid. Errors (`alert`) get role="alert" and a red-tinted edge. Loading states are not placeholders: they stay a single muted line.

## Do's and Don'ts

### Do:
- **Do** give every raised, pressable surface a 2px ink outline and a hard ink ledge (2, 3 or 5px), and make it sink and lose the ledge on press.
- **Do** take colours from the category set and game-yellow; mix tints with `color-mix` over card-paper (13 to 30%).
- **Do** keep text on game-yellow in ink in both themes.
- **Do** draw new icons and illustrations as the game icons are drawn: a coloured tile, one object, a 2px #231F2A outline, a light diagonal highlight and a soft ground shadow.
- **Do** set headings, labels, buttons and numbers in the rounded face at 750 or heavier, with tabular figures for scores and counts.
- **Do** lay rows out as horizontal, edge-bleeding shelves on phones so the screen holds 100 to 200 games without changing layout.
- **Do** switch locked or unearned items to a dashed outline with no shadow.

### Don't:
- **Don't** use blurred or ambient shadows on resting surfaces; soft shadow only accompanies the ledge on floating layers.
- **Don't** fill a second surface on the same screen with game-yellow next to the Vandaag card.
- **Don't** outline raised objects with the `line` colours or a darker tint of their fill; outlines are ink.
- **Don't** use light weights of the rounded face or set running text in it.
- **Don't** introduce colours outside the category set, game-yellow, the status colours and the paper/night neutrals.
- **Don't** put white text on trivia pink; use badge-pink.
