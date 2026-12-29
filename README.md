<img src="icons/icon.svg" alt="Playdeck logo" width="96" align="right">

# Playdeck

[![CI](https://github.com/IAMichan/playdeck/actions/workflows/ci.yml/badge.svg)](https://github.com/IAMichan/playdeck/actions/workflows/ci.yml)
[![Live](https://github.com/IAMichan/playdeck/actions/workflows/live.yml/badge.svg)](https://github.com/IAMichan/playdeck/actions/workflows/live.yml)
[![CodeQL](https://github.com/IAMichan/playdeck/actions/workflows/codeql.yml/badge.svg)](https://github.com/IAMichan/playdeck/actions/workflows/codeql.yml)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/IAMichan/playdeck/badge)](https://scorecard.dev/viewer/?uri=github.com/IAMichan/playdeck)
[![Website](https://img.shields.io/website?url=https%3A%2F%2Fplaydeck.infaris.app&label=playdeck.infaris.app)](https://playdeck.infaris.app)
[![License: MIT](https://img.shields.io/github/license/IAMichan/playdeck)](LICENSE)
<br>
[![Games](https://img.shields.io/badge/games-157-E5382B)](#games)
[![PWA](https://img.shields.io/badge/PWA-works_offline-5A0FC8?logo=pwa)](https://playdeck.infaris.app)
[![No dependencies](https://img.shields.io/badge/runtime_dependencies-0-brightgreen)](package.json)
[![Tested with Playwright](https://img.shields.io/badge/tested_with-Playwright-2EAD33?logo=playwright)](tests)
[![Biome](https://img.shields.io/badge/lint-Biome-60A5FA?logo=biome)](biome.json)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen)](CONTRIBUTING.md)

**Free, open-source browser games that work offline: 157 puzzle, word, party, arcade, board and card games in one
installable web app, to play alone, together on one device, with someone next to you without internet, or online with
friends.**

**Play now: https://playdeck.infaris.app** · No account, no ads, no trackers · [MIT license](LICENSE)

[![Playdeck: a grid of game tiles next to the Playdeck logo](icons/og.png)](https://playdeck.infaris.app)

## Contents

- **Use it**: [Features](#features) · [Games](#games) · [Quick start](#quick-start)
- **Build on it**: [Adding a game](#adding-a-game) · [The game contract](#the-game-contract) ·
  [Playing together](#playing-together) · [Make your own](#make-your-own) · [Languages](#languages) ·
  [Project layout](#project-layout)
- **Run it**: [Online server](#online-server) · [Welcome page and SEO](#welcome-page-and-seo) · [CI/CD](#cicd) ·
  [Self-hosting](#self-hosting)
- **More**: [Documentation](#documentation) · [Contributing](#contributing) ·
  [Community and support](#community-and-support) · [License](#license)

## Features

- **157 games in seven categories**: logic, puzzle, words, trivia, arcade, board and cards. Sudoku, Murderdoku,
  Nonogram, Solitaire, Chess, Four in a Row, Word Hunt, Snake, Pool and many more.
- **Works offline.** Install it from the browser (Add to Home Screen / Install app); after the first visit every game
  runs without a connection.
- **Daily challenge**: the same puzzle for everyone each day (116 games), with a streak and a shareable result.
- **Duels**: play a round and challenge someone with a link or QR code. They get exactly the same puzzle.
- **Levels**: over 5,400 fixed levels with stars and unlocking, in 137 games, then endless levels that keep getting harder in 130 of them.
- **Play together**: taking turns or split screen on one device, game night for 2 to 8 players, **Nearby** for 2 to 6
  devices over WebRTC without internet (pair by QR code, works on a phone's hotspot), **Online** rooms with friends,
  and **At your pace**: turn-based games where each player moves whenever it suits them, with a push notification.
- **Tournaments** for game night on one device: 3 to 16 players, knockout (with byes), round robin or mixed (a
  different game every round). Results fill in from the game, or enter them for matches played in real life. A
  bracket or standings that fit a phone and scale up on a TV, saved so you can continue later, and a podium to share.
- **Replays**: every finished board game is saved (the last few per game). Watch it again move by move in the game's
  own view, with play, step, scrubber and speed, and share it as a link or QR code.
- **Livelier together**: quick reactions (emoji and short phrases, no free text) in every room, **spectators** who
  watch a Nearby or Online game without a seat, and a **big screen** mode: a TV or laptop shows the board and the
  scores while the phones are the players, with private views for Quiz, Imposter and Explain It.
- **Groups** for family, class or friends: your own weekly leaderboard, offered right after a game night, tournament
  or duel with one QR code for everyone at the table. Optional notifications when someone passes you, for the winner
  of the week and when the others already did today's challenge.
- **Make your own**: build puzzles, levels and maps in 35 games, test them, and share them in the gallery. Makers see
  how often their creations are played and liked, with a notification for the first players and likes.
- **Build with AI**: describe a game in a chat (or photograph a drawing), play it a minute later, and keep asking for
  changes. Games run in a sandbox without network access and stay on your device.
- **Progress that keeps you playing**: XP and levels, streaks, achievements, rivals, weekly tasks, several profiles
  per device and a family leaderboard. Optional sign-in syncs progress between devices.
- **Learn by playing**: popular games (Sudoku, Murderdoku, Nonogram, Minesweeper, Word Hunt, Chess Puzzles, Solitaire,
  Block Fit, Link Up) offer a guided practice round on the first open, with coach marks on the real board; replay it
  any time from the game's help.
- **Backup without an account**: save every profile's progress to a file (or share it), restore it with a preview and
  a choice to merge or replace (with undo), or move it to another device offline by scanning two QR codes (Nearby).
- **English and Dutch**, light and dark mode, mouse, touch, keyboard and game controller (every game lists its controls
  in its help), playable on a 360 px phone.
- **Accessibility and display** (Settings, per device): colour-blind friendly symbols and orange/blue letter hints,
  high contrast, four text sizes, reduce motion (System/On/Off), full screen in every game and keeping the screen
  on while you play. See [docs/accessibility.md](docs/accessibility.md).
- **Plain JavaScript**: no framework, no bundler, no runtime dependencies. Adding a game is one file.

## Games

The list below, the games badge and the counts in the Features list are generated from
[`js/games/registry.js`](js/games/registry.js) and each game's `name`, `cat` and `desc` by `tools/readme.mjs`
(`tools/new-game.mjs` runs it for you, and `tools/check.mjs` fails when they are out of date). "Also" shows what a game
supports besides solo play; games with a score also get duels, leaderboards and 2–6 player races.

<!-- games:start (generated by tools/readme.mjs: edit the games, not this table) -->

### Logic (23)

| Game | What it is | Also |
|---|---|---|
| [Murderdoku](js/games/murderdoku.js) | Place every suspect and unmask the murderer. | daily · 100 levels + endless · Make |
| [Escape room](js/games/escape-room.js) | 2 to 6 players, each on their own phone. Split up, share clues, escape in time. Is one of you a saboteur? | 2–6 devices · Make |
| [Sudoku](js/games/sudoku.js) | The classic, with notes, hints and four levels. | daily · 80 levels + endless · Make |
| [Binairo](js/games/binairo.js) | Fill the grid with zeros and ones following three rules. | daily · 60 levels + endless · Make |
| [Nonogram](js/games/nonogram.js) | Fill in squares based on the numbers along the edges. | daily · 80 levels + endless · Make |
| [Kakuro](js/games/kakuro.js) | Cross sums: fill the white cells so every run adds up to its clue, without repeating a digit. | daily · 40 levels + endless · Make |
| [Codebreaker](js/games/codebreaker.js) | Crack the secret colour code in as few guesses as possible. | daily · 60 levels + endless · Make |
| [Alchemy](js/games/alchemy.js) | Combine Water, Fire, Earth and Air to discover 120 elements. | daily · 24 levels · Make |
| [Lights Out](js/games/lights-out.js) | Each tap toggles a light and its neighbours. Turn them all off. | daily · 60 levels + endless · Make |
| [Transit](js/games/transit.js) | Draw metro lines and get every passenger home on time. | daily · Make |
| [Minesweeper](js/games/minesweeper.js) | Avoid the mines, using the numbers as clues. | daily · 60 levels + endless · Make |
| [Werewolves](js/games/werewolves.js) | The phone narrates, the werewolves hunt at night. Unmask them before the village is gone. | 5–16 players |
| [Pipe Link](js/games/pipe-link.js) | Turn the pipe tiles until water from the pump reaches every pipe. | daily · 60 levels + endless |
| [Snack Tycoon](js/games/snack-tycoon.js) | Grow a lemonade stand into a snack empire: read the forecast, set your prices and expand in time. | daily · 30 levels + endless |
| [Detective](js/games/detective.js) | Question suspects, catch their lies and unmask the culprit in hand-written mystery cases. | 4 levels |
| [Crowns](js/games/crowns.js) | One crown in every row, column and colour, and no two may touch. | daily · 80 levels + endless · Make |
| [Bridges](js/games/bridges.js) | Join numbered islands with bridges until every island has its number and all form one group. | daily · 80 levels + endless · Make |
| [Number Pairs](js/games/number-pairs.js) | Cross out pairs of equal digits or digits that make ten until the page is empty. | daily · 30 levels + endless |
| [Arrow Out](js/games/arrow-out.js) | Tap the blocks out of the board along their arrows, in the right order, without bumping. | daily · 60 levels + endless |
| [Rolling Path](js/games/roll-path.js) | Slide the track tiles around until the ball can roll from the start to the hole. | daily · 60 levels + endless |
| [Slide Out](js/games/slide-out.js) | Slide the crates aside until the red crate can leave the tray. | daily · 60 levels + endless |
| [Tangram](js/games/tangram.js) | Turn, flip and slide the seven classic pieces to fill a silhouette exactly. | daily · 43 levels + endless |
| [One Stroke](js/games/one-stroke.js) | Draw one line from the start through every open square, each exactly once. | daily · 60 levels + endless |

### Puzzle (24)

| Game | What it is | Also |
|---|---|---|
| [Link Up](js/games/link-up.js) | Join every pair of dots and fill the whole board with lines. | daily · 60 levels + endless · Make |
| [Double Up](js/games/double-up.js) | Slide matching tiles together until you reach 2048. | daily · 60 levels + endless |
| [Block Fit](js/games/block-fit.js) | Drop blocks on the board and clear full rows and columns. | daily · 36 levels + endless · Make |
| [Merge](js/games/merge-tiles.js) | Slide the board and melt equal orbs together into ever bigger numbers. | daily · 24 levels + endless |
| [Gem Swap](js/games/gem-swap.js) | Swap gems to make rows of three and set off chain reactions. | daily · 40 levels + endless |
| [Sliding Puzzle](js/games/sliding-puzzle.js) | Slide the tiles back into order. | daily · 60 levels + endless · Make |
| [Little Bot](js/games/little-bot.js) | Guide a little robot across 3D dioramas with stairs, switches and sliding lifts. | daily · 30 levels · Make |
| [Memory](js/games/memory.js) | Turn over cards and find all the pairs. | daily · 60 levels + endless · 1–4 players · Make |
| [Tile Match](js/games/tile-match.js) | Clear stacked tiles two by two: only free tiles can be matched. | daily · 36 levels + endless |
| [Bubble Pop](js/games/bubble-pop.js) | Bounce bubbles off the walls, pop three of a colour and drop whole clusters. | daily · 40 levels + endless |
| [Planet Drop](js/games/planet-drop.js) | Drop space pebbles into a jar and melt them together into moons, planets and finally a sun. | daily · 18 levels + endless |
| [Color Sort](js/games/color-sort.js) | Pour the balls from tube to tube until every tube holds one colour. | daily · 60 levels + endless |
| [Hex Merge](js/games/hex-merge.js) | Place numbered hexes and melt three of a kind into the next number, chain after chain. | daily · 20 levels + endless |
| [Number Chain](js/games/number-chain.js) | Drag a chain through equal and double numbers and melt it into one big tile. | daily · 20 levels + endless |
| [Drop Merge](js/games/drop-merge.js) | Drop numbered blocks into a well and melt equal ones into ever bigger numbers. | daily · 20 levels + endless |
| [Reach 20](js/games/reach-twenty.js) | Drag equal blocks together to count up to 20 before the rising rows reach the top. | daily · 20 levels + endless |
| [Dice Trio](js/games/dice-trio.js) | Put dice on the board: three alike merge into a higher die, three sixes make a star. | daily · 30 levels + endless |
| [Shelf Sort](js/games/shelf-sort.js) | Move goods between shelves: three of a kind on one shelf are sold and the layer behind moves forward. | daily · 40 levels + endless |
| [Hex Stack](js/games/hex-stack.js) | Place stacks of hex tiles so equal colours slide together, and clear ten of a kind. | daily · 30 levels + endless |
| [Hex Fit](js/games/hex-fit.js) | Fill a honeycomb shape completely with the hexagon pieces you are given. | daily · 40 levels + endless |
| [Sand Drop](js/games/sand-drop.js) | Falling blocks of coloured sand crumble as they land: pour one colour from wall to wall to clear it. | daily · 30 levels + endless |
| [Paint Roll](js/games/paint-roll.js) | Roll the paint ball through the maze until every square of the floor is painted. | daily · 60 levels + endless |
| [Color Blast](js/games/color-blast.js) | Tap groups of coloured blocks to pop them; big groups leave rockets and bombs behind. | daily · 30 levels + endless |
| [Paradox Paths](js/games/paradox-paths.js) | Turn and slide an impossible building until the paths line up: what looks connected, is. | 31 levels |

### Words (14)

| Game | What it is | Also |
|---|---|---|
| [Word Hunt](js/games/word-hunt.js) | Find the five-letter word in six tries. | daily · 60 levels + endless · Make |
| [Hangman](js/games/hangman.js) | Guess the word letter by letter before the gallows is finished. | daily · 60 levels + endless · 1–2 players · Make |
| [Letter Lock](js/games/letter-lock.js) | Crack the five-letter combination in six tries. Every dial tells you a little more. | daily · Make |
| [Word Search](js/games/word-search.js) | Find all the hidden words around a theme. | daily · 60 levels + endless · Make |
| [Word Duel](js/games/word-duel.js) | Seven letters, ninety seconds: make as many words as you can. | daily · 60 levels + endless · 1–6 players · Make |
| [Word Board](js/games/word-board.js) | Place letters on the board and cross words with your opponent. | 30 levels + endless · vs computer · Nearby & Online · At your pace |
| [Word Swipe](js/games/word-swipe.js) | Swipe across the letters in the wheel and fill the crossword with every word they make. | daily · 60 levels + endless |
| [Draw & Guess](js/games/draw-guess.js) | One draws, the others guess. Around one device or on two. | 2–8 players · Make |
| [Word Spies](js/games/word-spies.js) | Two teams, one hint word at a time. Find your agents, avoid the traitor. | 2–8 players · Make |
| [Imposter](js/games/imposter.js) | Everyone knows the secret word, except the imposter. Say one word each, then point at the faker. | 3–12 players |
| [Hot Potato](js/games/hot-potato.js) | Say a word that fits the card and pass the phone before the potato blows! | 2–12 players |
| [Explain It](js/games/explain-it.js) | Teams race the clock: explain five words without saying them, your team shouts the answers. | 4–16 players |
| [Word Groups](js/games/word-groups.js) | Sort sixteen words into four hidden groups of four, with only a few mistakes allowed. | daily · 60 levels + endless · Make |
| [Same Page](js/games/same-page.js) | One clue, one scale between two opposites: can your group find the hidden spot the clue giver has in mind? | 2–12 players |

### Arcade (44)

| Game | What it is | Also |
|---|---|---|
| [Snake](js/games/snake.js) | Eat, grow and don't hit yourself. Faster and faster. | daily · 60 levels + endless · Make |
| [Tower Stack](js/games/tower-stack.js) | Tap at the right moment and stack your tower to the clouds. | daily · 36 levels + endless |
| [Sky Hopper](js/games/sky-hopper.js) | Tap to stay in the air and fly through the gaps. | daily · 40 levels + endless · Make |
| [Brick Breaker](js/games/brick-breaker.js) | Bounce the ball off the bricks and clear every level. | daily · 60 levels + endless · Make |
| [Scrap Climb](js/games/scrap-climb.js) | Climb a wobbly tower of junk with nothing but a plunger on a stick. | Make |
| [Ricochet](js/games/ricochet.js) | Clear every block in a single shot with clever angled bounces. | daily · 40 levels · Make |
| [Table Tennis](js/games/table-tennis.js) | Fast back and forth. Against the computer or together on one screen. | 50 levels + endless · 2 players · vs computer |
| [Hoops](js/games/hoops.js) | Flick the ball into the basket. As many points as you can in 60 seconds. | daily · 40 levels + endless · vs computer |
| [Darts](js/games/darts.js) | Steady hand, sharp aim. Play 301, 501 or Around the clock, against the computer, together or online. | daily · 40 levels + endless · 1–4 players · vs computer |
| [Blaster Duel](js/games/blaster-duel.js) | Two screens face to face: your shots fly off your screen and onto theirs. | 2 players · vs computer |
| [Sequence](js/games/sequence.js) | Remember the sequence of lights and tones. One longer every round. | daily · 60 levels + endless |
| [Reflex](js/games/reflex.js) | Wait for green and tap as fast as you can. | daily · 60 levels + endless |
| [Reaction Duel](js/games/reaction-duel.js) | 2 to 4 players around one screen: who taps right first? | 50 levels + endless · 2–4 players |
| [Schwazi](js/games/schwazi.js) | Everyone puts a finger on the screen: who gets picked? |  |
| [Rock Blaster](js/games/rock-blaster.js) | Steer a little rocket through drifting rocks and blast them to gravel, wave after wave. | daily · 36 levels + endless |
| [Mini Golf](js/games/mini-golf.js) | Putt past windmills, bumpers, sand and water on 18 cheerful holes, alone or with up to 4 players. | daily · 18 levels · 1–4 players |
| [Air Hockey](js/games/air-hockey.js) | Smash the puck into the slot. Against the computer or together on one screen. | daily · 30 levels + endless · 2 players · vs computer |
| [Spin Throw](js/games/spin-throw.js) | Throw darts into a spinning target, but never hit a dart that is already there. | daily |
| [Inkland](js/games/inkland.js) | Leave your land, draw a loop and claim everything inside. Cut the others off before they cut you. | daily · 2 players · vs computer |
| [Blob Arena](js/games/blob-arena.js) | Eat, grow and outsmart: a big blob arena, alone against computer blobs or with friends on their own phones. | daily · 15 levels + endless · vs computer |
| [Food Chain](js/games/food-chain.js) | Start as a tiny ant and eat your way up through 31 animals in a garden, a sea, a snowfield and a desert. Every animal has its own power: fly, dig, dive or tunnel. | daily · 30 levels + endless |
| [Rooftop Run](js/games/rooftop-run.js) | Leap from roof to roof, grab the coins and run as far as you can, from sunrise into the night. | daily · 30 levels + endless |
| [Spiral Bounce](js/games/spiral-bounce.js) | Turn the tower and let the ball bounce down through the gaps. Stay off the red! | daily · 24 levels + endless |
| [Rope Rider](js/games/rope-rider.js) | Hold to throw a rope at a hook, let go to fly, and swing your way across the water. | daily · 30 levels + endless |
| [Berry Maze](js/games/berry-maze.js) | Guide a hedgehog through the hedges, eat every berry and outsmart the foxes. | daily · 30 levels + endless |
| [Stunt Rider](js/games/stunt-rider.js) | Race a motorbike over hills and ramps in four maps, flip in the air and beat the other riders to the flag. | daily · 40 levels + endless |
| [Badger Blast](js/games/badger-blast.js) | Drop fuse bombs, blow open the crates and clear the garden of beetles and wasps. | daily · 30 levels + endless |
| [Waddle Way](js/games/waddle-way.js) | Hop a duckling across busy roads, rivers and railway tracks, one row at a time. | daily · 30 levels + endless |
| [Block Drop](js/games/block-drop.js) | Toy blocks rain from a cloud: turn them, slide them and fill whole rows to clear the well. | daily · 40 levels + endless |
| [Tower Watch](js/games/tower-watch.js) | Build towers along the winding path and keep the critters away from the castle gate. | daily · 30 levels + endless · Make |
| [Cloud Jumper](js/games/cloud-jumper.js) | Bounce a balloon frog up from cloud to cloud, as high as you dare. | daily · 30 levels + endless |
| [Marble Chain](js/games/marble-chain.js) | Shoot marbles into the rolling chain and pop three of a colour before it reaches the hole. | daily · 40 levels + endless |
| [Stick Span](js/games/stick-span.js) | Hold to grow a stick and drop it as a bridge to the next pillar. | daily · 40 levels + endless |
| [Zigzag](js/games/zigzag.js) | Tap to turn the rolling ball at every corner of a narrow path in the sky. | daily · 40 levels + endless |
| [Balloon Guard](js/games/balloon-guard.js) | Guard a rising balloon by pushing everything out of its way with your shield. | daily · 40 levels + endless |
| [Fill the Glass](js/games/fill-glass.js) | Hold to pour and let go in time to fill each glass to the line without spilling. | daily · 40 levels + endless |
| [Shatter](js/games/shatter.js) | Glide down a glass hall and throw metal balls to shatter every pane before you crash into it. | daily · 30 levels + endless |
| [Bounce Shot](js/games/bounce-shot.js) | Aim one bouncing shot off the walls to knock over every cardboard robot, with as few shots as you can. | daily · 40 levels + endless |
| [Lava Dash](js/games/lava-dash.js) | Steer a rolling ball over floating stone tiles, jump the gaps and never touch the lava. | daily · 30 levels + endless |
| [Draw the Road](js/games/draw-road.js) | Draw a road with a little ink and watch the car drive it over gaps and hills to the flag. | daily · 30 levels + endless |
| [Crossroads](js/games/crossroads.js) | Switch the traffic lights at a busy junction and get every car, bus and bike across without a crash. | daily · 30 levels + endless |
| [Bottle Flip](js/games/bottle-flip.js) | Hold, let go and flip a water bottle from table to chair to shelf: it has to land upright. | daily · 30 levels + endless |
| [Twin Balls](js/games/twin-balls.js) | Steer two balls at once, one with each hand: collect the circles and dodge the squares. | daily · 30 levels + endless |
| [Sumo Ring](js/games/sumo-ring.js) | Push the other balls off a shrinking platform in the sky. Last one standing wins. | daily · 30 levels + endless · 2 players · vs computer |

### Board (29)

| Game | What it is | Also |
|---|---|---|
| [Tic-Tac-Toe](js/games/tic-tac-toe.js) | Three in a row. Against the computer or together. | 55 levels + endless · vs computer · Nearby & Online · At your pace |
| [Four in a Row](js/games/four-in-a-row.js) | Drop discs and get four in a row. | 53 levels + endless · vs computer · Nearby & Online · At your pace |
| [Reversi](js/games/reversi.js) | Trap discs and flip them to your colour. | 61 levels + endless · vs computer · Nearby & Online · At your pace |
| [Chess](js/games/chess.js) | The classic strategy game: checkmate the other king. | 30 levels + endless · vs computer · Nearby & Online · At your pace |
| [Checkers](js/games/checkers.js) | Jump diagonally over your opponent's pieces and crown your own. | 30 levels + endless · vs computer · Nearby & Online · At your pace |
| [Mancala](js/games/mancala.js) | Sow seeds around the board and fill your store. | 30 levels + endless · vs computer · Nearby & Online · At your pace |
| [Chess Puzzles](js/games/chess-puzzles.js) | Find the winning checkmate in 1, 2 or 3 moves. | daily · 45 levels · Make |
| [Dots and Boxes](js/games/dots-and-boxes.js) | Draw lines and close the most boxes. | 45 levels + endless · vs computer · Nearby & Online · At your pace |
| [Sea Battle](js/games/sea-battle.js) | Hide your fleet and sink your opponent's. | 47 levels + endless · vs computer · Nearby & Online · At your pace |
| [Pool](js/games/pool.js) | Eight-ball on a felt table. Pocket your group, then the black. | 30 levels + endless · vs computer · Nearby & Online · At your pace |
| [Dice Five](js/games/dice-five.js) | Roll five dice up to three times a turn and fill all thirteen rows for the highest score. | daily · 2–6 players |
| [Backgammon](js/games/backgammon.js) | Race your fifteen checkers home and bear them off, hitting your opponent on the way. | 24 levels + endless · vs computer · Nearby & Online · At your pace |
| [Ludo](js/games/ludo.js) | Roll a six to leave your yard, race your tokens around the cross and send others back home. | 24 levels + endless · vs computer · Nearby & Online · At your pace |
| [Go](js/games/go.js) | Surround territory with your stones; capture what you enclose. | 30 levels + endless · vs computer · Nearby & Online · At your pace |
| [Dominoes](js/games/dominoes.js) | Match the ends of the line and be the first to play all your tiles. | 30 levels + endless · vs computer · Nearby & Online · At your pace |
| [Tile Rummy](js/games/tile-rummy.js) | Lay down runs and groups of number tiles and rearrange the table. Empty your rack first! | 30 levels + endless · vs computer · Nearby & Online · At your pace |
| [Cannon Clash](js/games/cannon-clash.js) | Artillery duel on hills you blow to bits. Mind the wind! | daily · 24 levels + endless · vs computer · Nearby & Online · At your pace |
| [Mill](js/games/mill.js) | Line up three to make a mill and take your opponent's pieces. | daily · 30 levels + endless · vs computer · Nearby & Online · At your pace |
| [Bluff Dice](js/games/liars-dice.js) | Bid on all the dice under the cups, or call Bluff! The last player with dice wins. | daily · 30 levels + endless · vs computer · Nearby & Online · At your pace |
| [Mexxen](js/games/mexxen.js) | Shake the cup, beat the lowest throw and hope for Mex: the Dutch dice game for 2 to 12 players. | daily · 2–12 players · vs computer |
| [Keezen](js/games/keezen.js) | The Dutch partnership marble game with cards: race your marbles home together with your partner. | 20 levels + endless · vs computer · Nearby & Online · At your pace |
| [Hidden Army](js/games/hidden-army.js) | Hide your animal army, unmask the other side and capture their Egg. | 30 levels + endless · vs computer · Nearby & Online · At your pace |
| [Sixteen Soldiers](js/games/sixteen-soldiers.js) | Sixteen soldiers each on a board with two triangles: jump over the other side's soldiers until none are left. | daily · 30 levels + endless · vs computer · Nearby & Online · At your pace |
| [Breakthrough](js/games/breakthrough.js) | March your pawns forwards and be the first to break through to the far row. | daily · 30 levels + endless · vs computer · Nearby & Online · At your pace |
| [Lines of Action](js/games/lines-of-action.js) | Move as far as there are pieces on the line and link all your pieces into one group. | daily · 30 levels + endless · vs computer · Nearby & Online · At your pace |
| [Amazons](js/games/amazons.js) | Move like a queen, then shoot an arrow that burns a square for good: the last one who can move wins. | daily · 30 levels + endless · vs computer · Nearby & Online · At your pace |
| [Dodgem](js/games/dodgem.js) | Race your cars across the little board before your opponent, but never box them in. | daily · 30 levels + endless · vs computer · Nearby & Online · At your pace |
| [Gomoku](js/games/gomoku.js) | Place stones on a big board and be the first to get five in a row. | daily · 30 levels + endless · vs computer · Nearby & Online · At your pace |
| [Flick Football](js/games/flick-football.js) | Take turns flicking one of your discs to knock the ball into the other goal. | 30 levels + endless · vs computer · Nearby & Online · At your pace |

### Cards (17)

| Game | What it is | Also |
|---|---|---|
| [Crazy Eights](js/games/crazy-eights.js) | The classic card game: who gets rid of their cards first? | 45 levels + endless · vs computer · Nearby & Online · At your pace |
| [Solitaire](js/games/solitaire.js) | Classic Klondike: build up every suit in order. | daily · 60 levels + endless |
| [Toepen](js/games/toepen.js) | The Dutch pub card game: only the last trick counts, so knock, bluff or fold. | 30 levels + endless · vs computer · Nearby & Online · At your pace |
| [Klaverjas](js/games/klaverjassen.js) | The Dutch partnership card game: win tricks and roem with your partner. | 30 levels + endless · vs computer · Nearby & Online · At your pace |
| [Twenty-One](js/games/blackjack.js) | Beat the dealer to 21 without going bust and grow your stack of chips. | daily |
| [Hearts](js/games/hearts.js) | Four players, 52 cards: dodge every heart and the queen of spades, or take them all and shoot the moon. | 30 levels + endless · vs computer · Nearby & Online · At your pace |
| [FreeCell](js/games/freecell.js) | Every card face up, four free cells: almost every deal can be solved, if you plan ahead. | daily · 30 levels + endless |
| [Pyramid](js/games/pyramid.js) | Clear the pyramid of cards by pairing two cards that add up to 13. Every deal can be won. | daily · 30 levels + endless |
| [President](js/games/president.js) | Get rid of your cards first and become President. Last one out is the Peasant and hands over their best cards. | 30 levels + endless · vs computer · Nearby & Online · At your pace |
| [Cheat](js/games/cheat.js) | The bluffing card game: play your cards face down and lie with a straight face. | 30 levels + endless · vs computer · Nearby & Online · At your pace |
| [Spider Solitaire](js/games/spider.js) | Two decks, ten columns: build runs from king to ace and clear the table. | daily · 60 levels + endless |
| [Gin Rummy](js/games/gin-rummy.js) | Two players, ten cards each: build sets and runs, knock with little deadwood, or go gin. | daily · 30 levels + endless · vs computer · Nearby & Online · At your pace |
| [Sevens](js/games/sevens.js) | Build the suits up and down from the sevens, and hold back the cards the others need. | daily · 30 levels + endless · vs computer · Nearby & Online · At your pace |
| [Ninety-Nine](js/games/ninety-nine.js) | Add your card to the total on the table, but never go over 99: whoever gets stuck loses a token. | daily · 30 levels + endless · vs computer · Nearby & Online · At your pace |
| [Goofspiel](js/games/goofspiel.js) | Bid in secret for the prize cards: no luck in your hand, only nerve and a sharp mind. | daily · 30 levels + endless · vs computer · Nearby & Online · At your pace |
| [Go Fish](js/games/go-fish.js) | Ask the others for the cards you need, go fish in the pond and collect the most books of four. | daily · 30 levels + endless · vs computer · Nearby & Online · At your pace |
| [Durak](js/games/durak.js) | The Russian classic: attack, beat with trumps, and whatever you do, don't be the last one holding cards. | daily · 30 levels + endless · vs computer · Nearby & Online · At your pace |

### Trivia (6)

| Game | What it is | Also |
|---|---|---|
| [Quiz](js/games/quiz.js) | Ten questions, fifteen seconds each. Fast and right = lots of points. | daily · 60 levels + endless · 1–8 players · Make |
| [Who am I?](js/games/who-am-i.js) | Phone on your forehead, the others give hints: tilt down when you guess it. | 2–8 players · Make |
| [How well do you know each other?](js/games/know-each-other.js) | One player answers a question about themselves in secret, the others guess. Who knows who best? | 2–8 players |
| [Estimate](js/games/estimate.js) | How high is the Matterhorn? Nobody knows exactly: guess, and the closer you get, the more points you score. | daily · 30 levels + endless · 1–8 players |
| [Timeline](js/games/timeline.js) | Which came first? Put moon landings, inventions and kings in order without seeing the years. | daily · 30 levels + endless · 1–6 players |
| [Higher or Lower](js/games/higher-lower.js) | Is the Rhine longer than the Seine? Is a hippo heavier than a giraffe? Keep your streak going. | daily · 30 levels + endless |

<!-- games:end -->

## Quick start

**Play**: open https://playdeck.infaris.app. Nothing to install.

**Run it locally** (Node.js 22 or newer; no `npm install` needed to run the app):

```bash
git clone https://github.com/IAMichan/playdeck.git && cd playdeck
npm start                                # http://localhost:3000
```

**Or in the browser, with nothing to install:**
[![Open in GitHub Codespaces](https://github.com/codespaces/badge.svg)](https://codespaces.new/IAMichan/playdeck?quickstart=1)
The dev container ([`.devcontainer/`](.devcontainer/devcontainer.json)) has Node.js 22, the dev tools and Chromium for
the tests ready; run `npm start` and open the forwarded port 3000.

**Check and test** (the dev tools are the only dependencies):

```bash
node tools/check.mjs                     # syntax, registry, credits, offline cache, performance budget
npm ci                                   # Biome and Playwright
npm run doctor                           # is everything in place? prints a fix for what isn't
npm run lint                             # Biome
npx playwright install chromium webkit   # once
npm test                                 # Playwright: every game on desktop Chrome and an iPhone profile (WebKit)
```

`npm run build` writes the publishable site to `dist/`. More: [docs/testing.md](docs/testing.md) and
[tools/README.md](tools/README.md).

## Adding a game

```bash
npm run new-game
```

1. Answer a few questions: the name (English and Dutch), the kind of game (solo, 2–6 phones, or a board game with a
   computer opponent), the category and one sentence about it. You get a working game in `js/games/<id>.js`, it is
   added to the home screen and to this README, your GitHub username goes into the credits, and the app opens on your
   new game.
2. Build the game in `mount(root, ctx)` (see [the game contract](#the-game-contract)).
3. Run `npm run check` and open a pull request. The game works offline and automatically gets XP, records,
   achievements and (with `score`) duels and leaderboards. It is smoke-tested in CI without writing a test.

In one go, without questions: `node tools/new-game.mjs spaceship "Spaceship" arcade` (add `--multiplayer` or `--board`
for the other kinds, `--by <github-username>` and `--start`).

Please [propose a new game](https://github.com/IAMichan/playdeck/issues/new?template=new-game.yml) before you start, and
read [CONTRIBUTING.md](CONTRIBUTING.md).

## The game contract

Every game is one file that calls `App.register({...})`. The required fields are `id`, `name`, `cat`, `desc`, `icon`
and `mount(root, ctx)`; `tools/check.mjs` also requires `by` (your GitHub username) and `added` (the date). Optional
fields switch features on: `score` (records, duels, leaderboards), `daily`, `levels`, `players`, `multiplayer`,
`achievements`, `create` (Make), `tutorial` (a guided first round), `changes` (credits for later improvements) and
more.

```js
const T = App.T; // every visible text in English and Dutch
App.register({
  id: 'mygame', name: T('My game', 'Mijn spel'), cat: 'puzzle', desc: T('One sentence.', 'Eén zin.'),
  by: 'your-github-name', added: '2026-12-07', icon: '<path d="…"/>',
  score: { unit: 'points', better: 'max' }, daily: true,
  mount(root, ctx) {
    const target = 5 + ctx.rand(5);         // all randomness through the seeded ctx.rng
    // ... build the game in root ...
    ctx.finish({ win: true, score: 42 });   // the shell handles XP, records, duel, daily and the end screen
  },
});
```

`ctx` is the only API a game uses: seeded randomness, options, UI building blocks in the house style, canvas and game
loop helpers, timers that clean up after themselves, save and resume, sound and haptics. Turn-based games use
`App.registerBoardGame` and only supply rules and a view; the engine adds the computer opponent, Nearby, Online and At
your pace. Games load lazily: the app starts on generated metadata and loads a game file when it opens.

The full contract, every `ctx` function, levels, board games and the quality rules:
**[docs/game-contract.md](docs/game-contract.md)**.

## Playing together

One room engine (`js/core/room.js`) works the same over **Nearby** (a star of WebRTC data channels paired by QR code,
no internet required) and **Online** (room codes, `#/join/<code>` links and Join QR codes). Games with a score get 2–6
player races and board games get Nearby and Online without any networking code; custom real-time games drop in
`ctx.multiplayer({...})` (see `js/games/escape-room.js`). Details: **[docs/multiplayer.md](docs/multiplayer.md)**.

## Make your own

A game can let players build their own puzzles, levels or maps by adding a `create` block. The shell adds drafts, a
live checklist that proves a creation works (a unique solution, beaten in Test, or valid by the rules), a share link,
the gallery, likes, reports and a leaderboard per creation. `js/games/murderdoku.js` is the full example; see
[docs/game-contract.md](docs/game-contract.md#make-your-own-editor-and-gallery).

### Build with AI

`#/build` (from the Make tab) is a chat with an AI model that writes a complete game as one HTML file and changes it
on request. The app streams the answer from the public edge function
[`server/functions/game-builder`](server/functions/game-builder/), which holds the API keys, uses free models (Gemini,
OpenRouter, Cloudflare Workers AI, Groq) and optionally Claude, switches to the next model when one is out of credits,
and spends one daily credit per message; the app itself has no key. Players can pick a model in the menu. Every change is a version to go back to. The game runs in
[`sandbox.html`](sandbox.html), a sandboxed frame without network access, and reports its score and errors back
(one tap sends an error to the AI to fix). Setup: [server/README.md](server/README.md#game-builder-setup).

### Community games (game packs)

Try games that are not (yet) part of Playdeck: install a game pack from a file or an https address (or a
`?pack=<address>` link) after a consent screen, and it appears under **Community games** on the home screen and keeps
working offline. A pack runs in [`pack.html`](pack.html), a sandboxed frame with an opaque origin and no network: it
can't see your progress, profiles, account or other games, and it gives only a little XP. Make one in `packs/<id>/`
(`packs/example-dice/` is the example), try it with `npm start` and `?pack=http://localhost:3000/packs/<id>/`, and
build it with `npm run pack <id>`. See [docs/game-packs.md](docs/game-packs.md), including how a pack becomes a core game.

## Languages

English is the default; Dutch can be chosen in Settings. Every visible text is written as
`App.T('English', 'Nederlands')` ([`js/core/i18n.js`](js/core/i18n.js)), so each text sits next to its translation,
and word games carry real content for both languages. See
[docs/game-contract.md](docs/game-contract.md#languages) and [CONTRIBUTING.md](CONTRIBUTING.md#languages).

**Other languages** are translation files in [`locales/`](locales) (JSON keyed by the English text, ready for
Weblate), so anyone can translate Playdeck without touching JavaScript. A language shows up in Settings from 60 %
translated; any language opens with `?lang=<code>`. German translates the app around the games so far. How to
translate, the file format and how to add a language: **[docs/translating.md](docs/translating.md)**.

## Project layout

```
index.html               welcome page and app shell; loads core → games/registry.js → loader → shell
sw.js                    service worker: the whole app offline
css/                     design tokens, shell, toy style, welcome page
js/core/                 building blocks, no screens: contract, ctx, storage, progress, board game engine, multiplayer, online
js/shell/                screens: home, game view, results, daily, profile, game night, tournaments, replays, lobby, At your pace, Make, settings
js/games/registry.js     THE list of games (one line per game)
js/games/<id>.js         one file per game
js/data/                 shared word lists
server/                  database schema, migrations and edge functions for the online part
tools/                   dev server, checks, build, game scaffold, artwork
tests/                   Playwright end-to-end tests
docs/                    documentation
```

Every file, the startup order, the service worker and the build: **[docs/architecture.md](docs/architecture.md)**.

## Online server

The online features (Online rooms, friends, leaderboards, At your pace, the gallery, cloud sync, push notifications)
use a PostgreSQL database with a Data API, an auth provider and two small edge functions on Infaris Hosting. All rules
live in the database as Row Level Security, `js/config.js` only holds public values, and the app works without any of
it. Signing in is never required. Schema, functions per role, migrations, push and Realtime:
**[server/README.md](server/README.md)**.

`npm run growth` prints anonymous weekly numbers from the server (new and returning players, daily challenge
players, groups, online games, creations, plays and likes; `npm run growth -- 26` for 26 weeks, `-- --json` for the raw data), so you can see whether a change
brings people back. It runs `sk_growth` through `infaris-guard hosting db sql` as the database owner; set
`PLAYDECK_DB` or pass `--db <databaseId>` for your own database, and `PLAYDECK_ORG` or `--org <workspaceId>` when the
database is not in your active workspace.

## Welcome page and SEO

New visitors to `/` first see the welcome page (`#welcome` in `index.html`, `js/shell/welcome.js`, `css/welcome.css`);
anyone who has played before or installed the app goes straight to the home screen. `#/welcome` always opens it, also via
Settings and the footer of the home screen. Its English text is plain HTML in `index.html`; the Dutch texts are in
`js/shell/welcome.js`, keyed by the `data-i18n` / `data-i18n-attr` attributes, so a change to the welcome copy needs both.
The NL/EN button switches language.

Every app route is a hash route (`#/sudoku`), which search engines see as one page. So the build also writes plain,
crawlable pages from the games themselves:

| URL | What |
| --- | --- |
| `/` | the welcome page, in English (Dutch is applied in the browser) |
| `/games/`, `/nl/spellen/` | every game by category, in English and Dutch |
| `/games/<id>/`, `/nl/spellen/<id>/` | one page per game: description, how to play (the game's `help`), facts, achievements, makers, related games and a **Play** button |
| `/for/game-night/`, `/nl/voor/spelavond/`, `/for/classroom/`, `/nl/voor/klas/` | Playdeck per situation: steps, fitting games and a button that opens the right screen (game night, Groups). The texts are in `USES` in `tools/pages.mjs` |
| `/sitemap.xml`, `/robots.txt`, `/llms.txt` | every page with its language alternates; a plain-text summary for answer engines |
| `/404.html` | a noindex "page not found" for unknown addresses |

- `tools/catalog.mjs` runs the real core once per language, so names, descriptions, help and category labels (`App.CATS`)
  are exactly what the app shows. `tools/pages.mjs` renders the pages; `tools/seo.mjs` fills the welcome page (game cards,
  tiles, structured data, the number of games). None of it is in the repository: `tools/build.mjs` writes it into `dist/`
  and `npm start` (`tools/serve.mjs`) serves the same output on the fly, including real 404s.
- The static pages run no JavaScript, use the site's Content-Security-Policy and style (`css/page.css`), and each has its
  own title, description, canonical URL, `hreflang` pair (en, nl, x-default), Open Graph tags and JSON-LD (VideoGame,
  BreadcrumbList; the hubs an ItemList).
- **Play** opens the game in the app in the language of the page: `/?lang=en#/<id>` or `/?lang=nl#/<id>`. `?lang=`
  switches the app's language, remembers it and is removed from the address. The brand and breadcrumb link to `/` itself.
- Game cards on the welcome page link to their static page (for search engines and new tabs); a normal click plays the
  game in the app. The service worker only serves `/` from its cache; static pages come from the network, with an
  offline copy or else the same game in the app.
- `help` may only use `p`, `h3`, `h4`, `ul`, `ol`, `li`, `b`, `strong`, `i`, `em`, `br`, `code`, `kbd` (and
  `style="color:var(--…)"`): `node tools/check.mjs` fails otherwise, and also when a page is missing or the games list
  in this README is out of date.
- Every game has its own share image, `og/<id>.jpg` (its illustration, made by `tools/og.mjs`), used for `og:image`,
  the structured data and the image sitemap; `npm run og` regenerates them and the general `icons/og.png`, and
  `node tools/og.mjs --missing` only makes the ones a new game still lacks. Each game page also answers a few common
  questions (free, offline, players, online, phone) from the game's own facts, as visible text and `FAQPage` data.
- The frames that only run inside the app (`/sandbox`, `/pack`, `/pack-fetch`, `/clip-view`) are sent with
  `X-Robots-Tag: noindex`. `/over/` redirects to the welcome page.

## CI/CD

| Workflow | When | What |
| --- | --- | --- |
| [CI](.github/workflows/ci.yml) | every pull request and push to `main` | `check.mjs`, Biome, a test build, and Playwright: all games on desktop (Chromium) and iPhone (WebKit), a Nearby match between two browsers without internet, offline mode |
| Deploy | merge to `main` | Infaris Hosting runs `node tools/build.mjs` and deploys `dist/` once CI is green (check, Chromium and WebKit); every pull request gets a preview link |
| [Preview build](.github/workflows/preview.yml) | every pull request, also from forks | builds `dist/` and attaches it to the run, with a one-line way to try the pull request locally |
| [Live](.github/workflows/live.yml) | after every deploy and once a day | waits until the new version is live and runs a small smoke test on https://playdeck.infaris.app |
| [CodeQL](.github/workflows/codeql.yml) | push, pull request, weekly | security analysis of the JavaScript and the workflows |
| [Scorecard](.github/workflows/scorecard.yml) | push to `main`, weekly | OpenSSF security score of the project |
| [Release](.github/workflows/release.yml) | tag `v*.*.*` | GitHub release with release notes and a zip of the site |

Dependabot keeps the dev tools and actions up to date. The service worker's cache version is a hash of all site files
that the build writes into `dist/sw.js`; in the repository it stays `'dev'`, so pull requests don't conflict on it.
Versions, releases and release notes: **[docs/releasing.md](docs/releasing.md)**.

## Self-hosting

Playdeck works without a server: run `node tools/build.mjs`, publish `dist/` on any static host over HTTPS, and empty
`online.url` in `js/config.js`; everything except the online features keeps working. The bundled key only works from
playdeck.infaris.app. For online play on your own installation you need PostgreSQL with a PostgREST-style Data API and
JWT auth with anonymous accounts. Step by step: **[docs/self-hosting.md](docs/self-hosting.md)**.

## Documentation

| | |
|---|---|
| [docs/game-contract.md](docs/game-contract.md) | the game contract, `ctx`, levels, board games, Make, languages, quality rules |
| [docs/multiplayer.md](docs/multiplayer.md) | ways to play together, the room engine, Nearby, At your pace |
| [docs/game-packs.md](docs/game-packs.md) | community games: making a pack, its `ctx`, the security model, promoting it to core |
| [docs/architecture.md](docs/architecture.md) | every file, startup, routes, lazy loading, offline, build, online stack |
| [docs/testing.md](docs/testing.md) | checks, Playwright projects and tags, helpers, test policy |
| [docs/releasing.md](docs/releasing.md) | CI, deploys, versions and release notes |
| [docs/self-hosting.md](docs/self-hosting.md) | running your own copy |
| [server/README.md](server/README.md) | database, functions, migrations, edge functions |
| [tools/README.md](tools/README.md) | every dev and build script |
| [CHANGELOG.md](CHANGELOG.md) | where to find what changed (in the app, in releases, for self-hosters) |
| [CONCEPT.md](CONCEPT.md) | the original product idea (its architecture and phases sections are historical) |

## Contributing

New games, levels, translations, tests and fixes are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md): setup, how
to add or improve a game, tests, commit and pull request conventions, and how review and deploys work. In short: open an
issue before a new game or a large change, keep all randomness in `ctx.rng`, write every text in English and Dutch with
`App.T`, add no external requests, and run `node tools/check.mjs` before you open a pull request.

Looking for a place to start? See the issues labelled
[good first issue](https://github.com/IAMichan/playdeck/labels/good%20first%20issue) and the starter tasks in
[docs/good-first-issues.md](docs/good-first-issues.md).

## Community and support

- Questions, bugs and ideas: [SUPPORT.md](SUPPORT.md) and the [issue forms](https://github.com/IAMichan/playdeck/issues/new/choose).
  In the app: Settings → Ideas and bugs.
- Security problems: privately, see [SECURITY.md](SECURITY.md).
- Code of conduct: [Contributor Covenant 2.1](CODE_OF_CONDUCT.md).
- Who decides what: [GOVERNANCE.md](GOVERNANCE.md). Citing Playdeck: [CITATION.cff](CITATION.cff).

## License

MIT, see [LICENSE](LICENSE). Third-party code and word lists are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
