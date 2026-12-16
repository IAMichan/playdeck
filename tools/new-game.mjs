#!/usr/bin/env node
/* Make a new game. The easy way: run it without arguments and answer a few questions.

     npm run new-game

   Or in one go:

     node tools/new-game.mjs <id> "<English name>" <category> ["<Dutch name>"] [--multiplayer | --board] [--by <github-username>]

   It creates js/games/<id>.js from a working template, adds the id to js/games/registry.js and brings README.md up to
   date (tools/readme.mjs: the games badge, the counts and the Games table). Your GitHub username goes into `by` for the
   credits: from --by, `git config github.user`, the GitHub CLI or the owner of your fork, in that order.
   Flags:
     --multiplayer   2–6 player Online + Offline (Nearby) game using ctx.multiplayer({...})
     --board         2–4 player turn-based game using App.registerBoardGame({...})
     --by <user>     GitHub username for the credits
     --start         start the app afterwards and open the new game in the browser (the wizard asks)
   Categories: logic, puzzle, words, arcade, board, cards, trivia.
   All texts in the templates are T('English', 'Nederlands') (see js/core/i18n.js). */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const USAGE = 'Usage: npm run new-game   (asks a few questions)\n'
  + '   or: node tools/new-game.mjs <id> "<English name>" <category> ["<Dutch name>"] [--arcade | --puzzle | --multiplayer | --board | --pack] [--by <github-username>] [--start]';
const CATS = {
  logic: 'logic puzzles (Sudoku, Minesweeper)', puzzle: 'puzzles (2048, sliding puzzle)', words: 'word games', arcade: 'action and reflexes',
  board: 'board games (chess, four in a row)', cards: 'card games', trivia: 'quizzes and party games',
};
const KINDS = {
  arcade: 'arcade (Playdeck Harness): canvas, touch+keyboard controls, HUD, particles, daily & duels',
  puzzle: 'puzzle (Playdeck Harness): DOM grid, seeded deals, score, daily & duels',
  solo: 'solo (low-level): plain mount(root, ctx) with score, daily challenge and duels',
  multiplayer: '2–6 players, each on their own phone (online or offline)',
  board: '2–4 players taking turns, with a computer opponent',
  pack: 'community game pack (packs/<id>/): standalone shareable .pack.json with Playdeck Harness',
};
const USER_RE = /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/;
const fail = (msg) => { console.error(msg); process.exit(1); };
const slug = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').replace(/^[^a-z]+/, '');
const run = (cmd, args) => { try { return execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 4000 }).trim(); } catch { return ''; } };

/** The contributor's GitHub username, or '' when there is no good guess. */
function guessUser() {
  const configured = run('git', ['config', '--get', 'github.user']);
  if (USER_RE.test(configured)) return configured;
  const gh = run('gh', ['api', 'user', '--jq', '.login']);
  if (USER_RE.test(gh)) return gh;
  // a fork: git@github.com:<you>/playdeck.git or https://github.com/<you>/playdeck(.git). The main repository's owner
  // is no guess: anyone can clone that.
  const owner = (/github\.com[:/]([^/]+)\//.exec(run('git', ['remote', 'get-url', 'origin'])) || [])[1];
  const upstream = (/github\.com[:/]([^/]+)\//.exec(JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).repository?.url || '') || [])[1];
  return owner && USER_RE.test(owner) && owner.toLowerCase() !== (upstream || '').toLowerCase() ? owner : '';
}

const argv = process.argv.slice(2);
const takeFlag = (flag) => { const i = argv.indexOf(flag); if (i < 0) return false; argv.splice(i, 1); return true; };
if (takeFlag('--help') || takeFlag('-h')) { console.log(USAGE); process.exit(0); }
const multiplayerFlag = takeFlag('--multiplayer');
const boardFlag = takeFlag('--board');
const arcadeFlag = takeFlag('--arcade');
const puzzleFlag = takeFlag('--puzzle');
const packFlag = takeFlag('--pack');
let start = takeFlag('--start');
const byAt = argv.indexOf('--by');
const byArg = byAt >= 0 ? argv.splice(byAt, 2)[1] : null;
const modeFlags = [multiplayerFlag, boardFlag, arcadeFlag, puzzleFlag, packFlag].filter(Boolean).length;
if (modeFlags > 1) fail('Choose only one of --arcade, --puzzle, --multiplayer, --board, or --pack.');

let id, name, cat, nlName, kind, by, desc = '', nlDesc = '';
const exists = (i) => (kind === 'pack' || packFlag ? existsSync(join(root, 'packs', i)) : existsSync(join(root, 'js/games', i + '.js')));

if (argv.length) {
  kind = packFlag ? 'pack' : arcadeFlag ? 'arcade' : puzzleFlag ? 'puzzle' : multiplayerFlag ? 'multiplayer' : boardFlag ? 'board' : 'solo';
  [id, name, cat = kind === 'board' ? 'board' : kind === 'arcade' ? 'arcade' : 'puzzle', nlName = name] = argv;
  if (!id || !/^[a-z][a-z0-9-]*$/.test(id) || !name) fail(USAGE);
  by = byArg || guessUser();
} else {
  if (!process.stdin.isTTY) fail(USAGE);
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  rl.on('SIGINT', () => { console.log('\nStopped, nothing was created.'); process.exit(130); });
  const ask = async (question, def = '') => (await rl.question(def ? `${question} [${def}] ` : `${question} `)).trim() || def;
  const choose = async (question, options, def) => {
    const keys = Object.keys(options);
    console.log(`\n${question}`);
    keys.forEach((k, i) => console.log(`  ${i + 1}. ${k.padEnd(12)} ${options[k]}`));
    for (;;) {
      const a = (await ask('Number or name:', String(keys.indexOf(def) + 1))).toLowerCase();
      const k = keys[Number(a) - 1] || keys.find((x) => x === a);
      if (k) return k;
      console.log(`  Pick 1 to ${keys.length}.`);
    }
  };
  console.log('A new Playdeck game. Press Enter to take the suggestion in [brackets].\n');
  while (!name) name = await ask('Name of the game (English):');
  nlName = await ask('Dutch name:', name);
  for (let suggestion = slug(name); ;) {
    id = (await ask('Id (lowercase letters, digits and -, also the file name):', suggestion)).toLowerCase();
    if (!/^[a-z][a-z0-9-]*$/.test(id)) { console.log('  Use lowercase letters, digits and -, starting with a letter.'); suggestion = slug(id); continue; }
    if (exists(id)) { console.log(`  js/games/${id}.js already exists. Pick another id.`); suggestion = ''; continue; }
    break;
  }
  kind = packFlag ? 'pack' : arcadeFlag ? 'arcade' : puzzleFlag ? 'puzzle' : multiplayerFlag ? 'multiplayer' : boardFlag ? 'board' : await choose('What kind of game?', KINDS, 'arcade');
  cat = await choose('Which category?', CATS, kind === 'board' ? 'board' : kind === 'arcade' ? 'arcade' : 'puzzle');
  desc = await ask('\nWhat is it, in one sentence (English)? Enter to fill it in later:');
  nlDesc = desc ? await ask('And in Dutch? Enter to fill it in later:') : '';
  by = byArg || guessUser();
  if (!by) {
    const answer = await ask('\nYour GitHub username, for the credits (Enter to fill it in later):');
    if (answer && !USER_RE.test(answer)) console.log(`  "${answer}" is not a GitHub username; fill in "by" in the file later.`);
    else if (answer) {
      by = answer;
      try { execFileSync('git', ['config', 'github.user', by], { cwd: root, stdio: 'ignore' }); console.log('  Saved for next time (git config github.user).'); } catch { /* not a git checkout */ }
    }
  } else console.log(`\nCredits go to GitHub user ${by}.`);
  if (!start) start = !/^n/i.test(await ask('Start the app and open your game now? (Y/n)', 'Y'));
  rl.close();
}

if (!Object.hasOwn(CATS, cat)) fail('Category must be one of: ' + Object.keys(CATS).join(', '));
if (exists(id)) fail(kind === 'pack' ? `packs/${id}/ already exists` : `js/games/${id}.js already exists`);
if (by && !USER_RE.test(by)) fail(`"${by}" is not a GitHub username`);
nlName = nlName || name;
desc = desc || { arcade: 'Fast arcade action with the Playdeck harness.', puzzle: 'Logic & grid puzzle with the Playdeck harness.', solo: 'Short one-sentence description.', multiplayer: 'Play together with 2–6 players, online or offline.', board: 'Turn-based game for 2–4 players.', pack: 'Community game powered by the Playdeck harness.' }[kind];
nlDesc = nlDesc || { arcade: 'Snelle arcade-actie met het Playdeck-harnas.', puzzle: 'Logica- en rasterpuzzel met het Playdeck-harnas.', solo: 'Korte omschrijving van één zin.', multiplayer: 'Speel samen met 2–6 spelers, online of offline.', board: 'Beurtspel voor 2–4 spelers.', pack: 'Communityspel met het Playdeck-harnas.' }[kind];
const file = join(root, 'js/games', id + '.js');
const added = new Date().toISOString().slice(0, 10);
const q = (s) => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
const byCode = `'${by || 'your-github-name'}'`;
/* Every game has an illustrated tile (art, viewBox 0 0 48 48): the category colour, a light diagonal highlight, a soft
   ground shadow and one large object with a 2px ink outline. The template starts with the tile and a placeholder object
   (data-placeholder); tools/check.mjs warns until it is replaced. Examples: js/shell/gameart.js and the art of js/games/*.js. */
const TILE = { logic: '#7B5CC8', puzzle: '#3A78C9', words: '#4E9F5E', arcade: '#D6453D', board: '#EE8E33', cards: '#2E9C9A', trivia: '#E0679A' };
const artCode = `'<rect x="1" y="1" width="46" height="46" rx="11" fill="${TILE[cat]}" stroke="#231F2A" stroke-width="2"/>' +
      '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/><ellipse cx="24" cy="41" rx="14" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
      '<rect data-placeholder="" x="12" y="10" width="24" height="28" rx="5" fill="#FBF6EA" stroke="#231F2A" stroke-width="2"/>'`;


const soloTemplate = () => `/* ${name}. See docs/game-contract.md for the contract and all ctx functions. */
(function (App) {
  'use strict';
  const T = App.T; // T('English', 'Nederlands'): every visible text in both languages
  App.register({
    id: '${id}',
    name: T('${q(name)}', '${q(nlName)}'),
    cat: '${cat}',
    by: ${byCode}, // your GitHub username (or a list): shown in the credits and the changelog
    added: '${added}', // the day the game was added
    // changes: [{ by: 'github-name', date: 'YYYY-MM-DD', what: T('What changed', 'Wat er veranderde') }], // later changes, oldest first
    desc: T('${q(desc)}', '${q(nlDesc)}'),
    icon: '<rect x="4" y="4" width="16" height="16" rx="3"/>',
    // illustrated tile (viewBox 0 0 48 48): replace the placeholder with one large object in the house style
    art: ${artCode},
    help: T('<p>Explain in a few sentences how the game works.</p>', '<p>Leg hier in een paar zinnen uit hoe het spel werkt.</p>'),
    // A guided first round, offered on the first open (js/core/tutorial.js). Each step: text, an optional target
    // (CSS selector inside root) to put a spotlight on, and an optional waitFor: an event your game reports with
    // ctx.tutorialStep(name), or a function (root) → true once the player did it. options/seed fix the practice round.
    // tutorial: {
    //   options: { level: 'easy' },
    //   seed: 1,
    //   steps: [
    //     { target: '.${id}-btn', text: T('Tap this button to play.', 'Tik op deze knop om te spelen.'), waitFor: 'tap' },
    //     { text: T('Keep tapping until you reach the target. Good luck!', 'Blijf tikken tot je het doel haalt. Succes!') },
    //   ],
    // },
    score: { unit: 'points', better: 'max' }, // omit if there is no score
    daily: true,                                // part of the daily challenge (requires score + ctx.rng)
    // values players may change, each within a range you tested; read them with ctx.tune(key). Without feel they only
    // change in the Sandbox (#/${id}/sandbox), where nothing counts. See "Tune" in docs/game-contract.md.
    tune: [
      { key: 'extra', name: T('Extra taps', 'Extra tikken'), min: 0, max: 20, step: 1, def: 0, restart: true },
    ],
    css: \`.${id}-btn { font-size: 32px; padding: 24px 32px; }\`,

    mount(root, ctx) {
      const { h } = ctx;
      const level = ctx.option('level', 'normal');
      let taps = 0;
      const target = 5 + ctx.rand(5) + ctx.tune('extra'); // always use ctx.rng: that makes daily and duels work
      const info = h('p', { class: 'g-msg' }, T('Tap ' + target + ' times.', 'Tik ' + target + ' keer.'));
      const btn = h('button', { class: 'btn ${id}-btn', onclick: () => {
        taps++;
        ctx.sfx.tap();
        ctx.tutorialStep('tap'); // tells a running tutorial the player did this step (a no-op otherwise)
        if (taps === target) ctx.finish({ win: true, score: target, options: ctx.options });
      } }, T('Tap', 'Tik'));
      root.append(ctx.optionSeg('level', [['easy', T('Easy', 'Makkelijk')], ['normal', T('Normal', 'Normaal')], ['hard', T('Hard', 'Moeilijk')]], 'normal'), info, btn);
    },
  });
})(window.App);
`;

const multiplayerTemplate = () => `/* ${name}: a 2–6 player Online + Offline (Nearby) multiplayer game using ctx.multiplayer(). */
(function (App) {
  'use strict';
  const T = App.T;
  App.register({
    id: '${id}',
    name: T('${q(name)}', '${q(nlName)}'),
    cat: '${cat}',
    by: ${byCode},
    added: '${added}',
    desc: T('${q(desc)}', '${q(nlDesc)}'),
    icon: '<circle cx="8" cy="9" r="3"/><circle cx="16" cy="9" r="3"/><path d="M4 19c0-2.5 2-4 4-4s4 1.5 4 4M12 19c0-2.5 2-4 4-4s4 1.5 4 4"/>',
    // illustrated tile (viewBox 0 0 48 48): replace the placeholder with one large object in the house style
    art: ${artCode},
    help: T('<p>Everyone plays on their own device. Host a room online or offline (Nearby) and invite up to 6 players.</p>', '<p>Iedereen speelt op een eigen toestel. Maak een kamer online of offline (Dichtbij) en nodig tot 6 spelers uit.</p>'),
    online: true,
    setup: true,
    surprise: false,
    multiplayer: { min: 2, max: 6, devicesOnly: true },
    // only played with other devices, so no Sandbox: feel settings only (see "Tune" in docs/game-contract.md)
    tune: [
      { key: 'buzz', name: T('Vibration', 'Trillen'), min: 0, max: 1, step: 1, def: 1, feel: true, fmt: (v) => (v ? T('On', 'Aan') : T('Off', 'Uit')) },
    ],
    css: \`.${id}-board { display: flex; flex-direction: column; gap: 12px; }
.${id}-list { display: flex; flex-direction: column; gap: 6px; }
.${id}-row { display: flex; justify-content: space-between; align-items: center; padding: 10px 12px; border-radius: var(--r-sm); background: var(--surface); border: 1px solid var(--line); }
.${id}-row.me { border-color: var(--accent); }\`,

    mount(root, ctx) {
      const { h, put } = ctx;
      let offMsg = null;

      // Drop-in multiplayer lobby + Online & Offline (Nearby) connection for 2–6 players
      const mp = ctx.multiplayer({
        min: 2,
        max: 6,
        options: [
          { key: 'goal', label: T('Target', 'Doel'), choices: [['10', '10'], ['20', '20'], ['30', '30']], def: '10' },
        ],
        onStart(room, stage, info) {
          if (offMsg) { offMsg(); offMsg = null; }
          const goal = Number((info.options && info.options.goal) || 10);
          const scores = room.players.map(() => 0);
          let done = false;

          const listEl = h('div', { class: '${id}-list' });
          const render = () => {
            put(listEl, room.players.map((p, i) =>
              h('div', { class: '${id}-row' + (i === room.seat ? ' me' : '') },
                h('b', null, p.name + (i === room.seat ? T(' (you)', ' (jij)') : '')),
                h('span', null, scores[i] + ' / ' + goal))));
          };

          const checkWin = (seat) => {
            if (done || scores[seat] < goal) return;
            done = true;
            const win = seat === room.seat;
            const winner = room.players[seat] ? room.players[seat].name : '?';
            ctx.finish({
              win,
              title: win ? T('You win!', 'Jij wint!') : T(winner + ' wins!', winner + ' wint!'),
              again: room.host ? T('Back to lobby', 'Terug naar lobby') : T('Wait for next round', 'Wacht op volgende ronde'),
              onAgain: () => { ctx.finishedReset(); mp.showLobby(); },
            });
          };

          offMsg = room.onMessage((msg, fromSeat) => {
            if (done || !msg || msg.t !== 'tap') return;
            scores[fromSeat] = (scores[fromSeat] || 0) + 1;
            render();
            checkWin(fromSeat);
          });

          const btn = h('button', {
            class: 'btn primary block',
            onclick: () => {
              if (done) return;
              scores[room.seat]++;
              ctx.sfx.tap();
              if (ctx.tune('buzz')) ctx.vibrate(8);
              room.send({ t: 'tap' });
              render();
              checkWin(room.seat);
            },
          }, T('Tap!', 'Tik!'));

          put(stage, h('div', { class: '${id}-board' }, listEl, btn));
          render();
        },
        onStop() {
          if (offMsg) { offMsg(); offMsg = null; }
        },
      });
    },
  });
})(window.App);
`;

const boardTemplate = () => `/* ${name}: a turn-based game for 2–4 players. App.registerBoardGame gives it a computer opponent,
   playing together on one device, Nearby, Online and At your pace. See "Board games" in docs/game-contract.md;
   js/games/tic-tac-toe.js is a complete example. */
(function (App) {
  'use strict';
  const T = App.T; // T('English', 'Nederlands'): every visible text in both languages
  App.registerBoardGame({
    id: '${id}',
    name: T('${q(name)}', '${q(nlName)}'),
    cat: '${cat}',
    by: ${byCode}, // your GitHub username (or a list): shown in the credits and the changelog
    added: '${added}', // the day the game was added
    desc: T('${q(desc)}', '${q(nlDesc)}'),
    icon: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M12 4v16M4 12h16"/>',
    // illustrated tile (viewBox 0 0 48 48): replace the placeholder with one large object in the house style
    art: ${artCode},
    help: T('<p>Take turns claiming squares. Whoever has the most squares when the board is full wins.</p>', '<p>Claim om beurten vakjes. Wie de meeste vakjes heeft als het bord vol is, wint.</p>'),
    players: { min: 2, max: 4 },
    // values players may change; rules get them as options.tune (the defaults, or the Sandbox values in the Sandbox).
    // See "Tune" in docs/game-contract.md and the top of js/core/turnbased.js.
    tune: [
      { key: 'size', name: T('Board size', 'Bordgrootte'), min: 3, max: 6, step: 1, def: 3, restart: true },
    ],
    css: \`.${id}-grid { display: grid; gap: 8px; width: min(100%, 360px); }
.${id}-cell { aspect-ratio: 1; min-width: 0; padding: 0; font-size: 24px; font-weight: 800; }\`,

    rules: {
      // the state is plain JSON; state.turn is the player to move
      setup(rng, options, n) {
        const size = (options.tune && options.tune.size) || 3;
        return { board: Array(size * size).fill(-1), size, turn: 0, n };
      },
      moves(s) { return s.board.map((v, i) => (v < 0 ? i : -1)).filter((i) => i >= 0); },
      apply(s, m) {
        const board = s.board.slice();
        board[m] = s.turn;
        return Object.assign({}, s, { board, turn: (s.turn + 1) % s.n });
      },
      result(s) { // null while the game is on, otherwise { winner: index } or { winner: -1 } for a draw
        if (s.board.includes(-1)) return null;
        const counts = Array(s.n).fill(0);
        s.board.forEach((v) => { if (v >= 0) counts[v]++; });
        const best = Math.max(...counts);
        const winners = counts.map((c, i) => (c === best ? i : -1)).filter((i) => i >= 0);
        return { winner: winners.length === 1 ? winners[0] : -1 };
      },
      score(s, player) { return s.board.filter((v) => v === player).length; }, // shown next to each player
      evaluate(s, me) { return s.board.reduce((acc, v) => acc + (v === me ? 1 : v >= 0 ? -1 : 0), 0); }, // for the computer
    },

    view: {
      mount(el, api) {
        const { h, put } = api.ctx;
        const grid = h('div', { class: '${id}-grid' });
        el.append(grid);
        return {
          render(s, info) {
            grid.style.gridTemplateColumns = 'repeat(' + s.size + ', minmax(0, 1fr))';
            put(grid, s.board.map((owner, i) =>
              h('button', {
                class: 'btn ${id}-cell',
                disabled: info.over || !info.myTurn || owner >= 0,
                onclick: () => api.move(i),
              }, owner >= 0 ? String(owner + 1) : '')));
          },
        };
      },
    },
  });
})(window.App);
`;
const arcadeTemplate = () => `/* ${name} — built with the Playdeck Game Harness (App.registerGame, js/core/harness.js).
   Gets responsive HiDPI canvas, HUD, touch+keyboard controls, particles, daily, duels & Sandbox automatically. */
(function (App) {
  'use strict';
  const T = App.T;
  App.registerGame({
    id: '${id}',
    name: T('${q(name)}', '${q(nlName)}'),
    cat: '${cat}',
    by: ${byCode},
    added: '${added}',
    desc: T('${q(desc)}', '${q(nlDesc)}'),
    art: ${artCode},
    help: T('<p>Catch golden stars and dodge falling meteors. Use arrows, touch buttons or drag on screen.</p>', '<p>Vang gouden sterren en ontwijk vallende meteoren. Gebruik pijltjes, knoppen of sleep op het scherm.</p>'),
    daily: true,
    width: 400,
    height: 540,
    controls: 'lr',
    buttons: { action: '⚡' },
    background: '#1B1D36',
    init(g) {
      g.lives = 3;
      g.level = 1;
      this.x = g.width / 2;
      this.items = [];
      this.spawn = 0;
    },
    update(dt, g) {
      const speed = 260 * (1 + (g.level - 1) * 0.08);
      if (g.down('left')) this.x -= speed * dt;
      if (g.down('right')) this.x += speed * dt;
      if (g.pointer.down) this.x += g.clamp(g.pointer.x - this.x, -speed * dt, speed * dt);
      this.x = g.clamp(this.x, 28, g.width - 28);
      this.spawn -= dt;
      if (this.spawn <= 0) {
        this.spawn = Math.max(0.3, 0.85 - g.level * 0.06);
        const bad = g.rng() < 0.3;
        this.items.push({ x: 26 + g.rng() * (g.width - 52), y: -20, bad, vy: 150 + g.rng() * 90 });
      }
      for (let i = this.items.length - 1; i >= 0; i--) {
        const it = this.items[i];
        it.y += it.vy * dt;
        if (g.hit({ x: this.x, y: g.height - 56, r: 22 }, { x: it.x, y: it.y, r: 16 })) {
          this.items.splice(i, 1);
          if (it.bad) {
            g.lives--;
            g.sfx('hit');
            g.shake(8, 0.25);
            g.vibrate(40);
            if (g.lives <= 0) return g.lose();
          } else {
            g.addScore(10, it.x, it.y);
            g.sfx('coin');
            g.burst(it.x, it.y, { color: ['#F2C641', '#FFFFFF'] });
            g.level = 1 + Math.floor(g.score / 50);
          }
          continue;
        }
        if (it.y > g.height + 30) this.items.splice(i, 1);
      }
    },
    draw(c, g) {
      for (const it of this.items) g.emoji(it.bad ? '☄️' : '⭐', it.x, it.y, 28);
      g.emoji('🚀', this.x, g.height - 56, 36);
    },
  });
})(window.App);
`;

const puzzleTemplate = () => `/* ${name} — DOM puzzle built with the Playdeck Game Harness (App.registerGame, js/core/harness.js). */
(function (App) {
  'use strict';
  const T = App.T;
  App.registerGame({
    id: '${id}',
    name: T('${q(name)}', '${q(nlName)}'),
    cat: '${cat}',
    by: ${byCode},
    added: '${added}',
    desc: T('${q(desc)}', '${q(nlDesc)}'),
    art: ${artCode},
    help: T('<p>Tap a tile to flip it and its neighbours. Turn every tile golden in as few moves as possible.</p>', '<p>Tik op een tegel om die en zijn buren om te draaien. Maak alle tegels goud in zo min mogelijk zetten.</p>'),
    score: { unit: 'moves', better: 'min' },
    daily: true,
    dom: true,
    controls: 'none',
    tune: [{ key: 'size', name: T('Grid size', 'Rastergrootte'), min: 3, max: 5, step: 1, def: 4, restart: true }],
    css: \`.${id}-grid { display: grid; gap: 8px; max-width: 300px; margin: 8px auto; }
.${id}-cell { aspect-ratio: 1; font-size: 22px; padding: 0; }
.${id}-cell.on { background: var(--hi); color: var(--hi-ink); }\`,
    init(g) {
      const N = g.tune('size') || 4;
      const grid = Array(N * N).fill(true);
      const flip = (idx) => {
        const r = Math.floor(idx / N), c = idx % N;
        [[r, c], [r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].forEach(([rr, cc]) => {
          if (rr >= 0 && rr < N && cc >= 0 && cc < N) grid[rr * N + cc] = !grid[rr * N + cc];
        });
      };
      for (let i = 0; i < N + 2; i++) flip(g.rand(N * N));
      if (grid.every(Boolean)) flip(0);
      const board = g.ctx.h('div', { class: '${id}-grid', style: { gridTemplateColumns: 'repeat(' + N + ', 1fr)' } });
      g.root.appendChild(board);
      const draw = () => {
        board.replaceChildren(...grid.map((on, i) => g.ctx.h('button', {
          type: 'button',
          class: 'btn ${id}-cell' + (on ? ' on' : ''),
          onclick: () => {
            if (g.finished) return;
            flip(i);
            g.score++;
            g.sfx('tap');
            draw();
            if (grid.every(Boolean)) { g.sfx('win'); g.win(); }
          },
        }, on ? '✨' : '')));
      };
      draw();
    },
  });
})(window.App);
`;

if (kind === 'pack') {
  const dir = join(root, 'packs', id);
  mkdirSync(dir, { recursive: true });
  const manifest = {
    id,
    name: { en: name, nl: nlName },
    desc: { en: desc, nl: nlDesc },
    cat,
    version: '1.0.0',
    author: by || 'Playdeck creator',
    license: 'MIT',
    icon: cat === 'arcade' ? '🚀' : cat === 'trivia' ? '🧠' : '🎮',
  };
  writeFileSync(join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  writeFileSync(join(dir, 'game.js'), `/* ${name}: community game pack powered by the Playdeck Harness (pack.html). */
Playdeck.game({
  title: (T) => T('${q(name)}', '${q(nlName)}'),
  icon: '${manifest.icon}',
  howTo: (T) => T('${q(desc)}', '${q(nlDesc)}'),
  width: 400,
  height: 520,
  controls: 'lr',
  init(g) {
    g.lives = 3;
    this.x = g.width / 2;
    this.stars = [];
    this.spawn = 0;
  },
  update(dt, g) {
    if (g.down('left')) this.x -= 260 * dt;
    if (g.down('right')) this.x += 260 * dt;
    if (g.pointer.down) this.x += g.clamp(g.pointer.x - this.x, -260 * dt, 260 * dt);
    this.x = g.clamp(this.x, 26, g.width - 26);
    this.spawn -= dt;
    if (this.spawn <= 0) {
      this.spawn = 0.7;
      this.stars.push({ x: 24 + g.rng() * (g.width - 48), y: -20, bad: g.rng() < 0.28, vy: 170 + g.rng() * 80 });
    }
    for (let i = this.stars.length - 1; i >= 0; i--) {
      const s = this.stars[i];
      s.y += s.vy * dt;
      if (g.hit({ x: this.x, y: g.height - 52, r: 22 }, { x: s.x, y: s.y, r: 16 })) {
        this.stars.splice(i, 1);
        if (s.bad) { g.lives--; g.sfx('hit'); g.shake(8, 0.2); if (g.lives <= 0) return g.lose(); }
        else { g.addScore(10, s.x, s.y); g.sfx('coin'); g.burst(s.x, s.y); }
        continue;
      }
      if (s.y > g.height + 24) this.stars.splice(i, 1);
    }
  },
  draw(c, g) {
    for (const s of this.stars) g.emoji(s.bad ? '☄️' : '⭐', s.x, s.y, 26);
    g.emoji('${manifest.icon}', this.x, g.height - 52, 34);
  },
});
`);
  const { buildPack } = await import('./pack.mjs');
  const built = buildPack(id);
  if (built.errors.length) fail('Pack validation failed:\n' + built.errors.join('\n'));
  const distDir = join(dir, 'dist');
  mkdirSync(distDir, { recursive: true });
  writeFileSync(join(distDir, id + '.pack.json'), built.text + '\n');
  console.log(`\nDone! Created community pack packs/${id}/ + packs/${id}/dist/${id}.pack.json (${Math.max(1, Math.round(built.text.length / 1024))} kB).`);
  console.log(`Test locally: npm start, then open http://localhost:3000/?pack=http://localhost:3000/packs/${id}/`);
  process.exit(0);
}

writeFileSync(file, { arcade: arcadeTemplate, puzzle: puzzleTemplate, solo: soloTemplate, multiplayer: multiplayerTemplate, board: boardTemplate }[kind]());

const regFile = join(root, 'js/games/registry.js');
writeFileSync(regFile, readFileSync(regFile, 'utf8').replace(/\n\];/, `\n  '${id}',\n];`));

// README.md: games badge, counts and the Games table, generated from the games (tools/check.mjs fails when stale)
let readmeNote = 'brought README.md up to date';
try { const { updateReadme } = await import('./readme.mjs'); updateReadme(); }
catch (e) { readmeNote = `could not update README.md (${e.message}); run node tools/readme.mjs`; }
// locales/en.json and nl.json: the translation template, generated from the T() texts (tools/check.mjs fails when stale)
try { const { writeTemplate } = await import('./i18n.mjs'); writeTemplate(); readmeNote += ' and the translation template (locales/)'; }
catch (e) { readmeNote += `; could not update locales/en.json (${e.message}), run npm run i18n`; }

const url = `http://localhost:3000/#/${id}`;
console.log(`
Done! Created js/games/${id}.js (${kind}), added it to js/games/registry.js and ${readmeNote}.

Next:
  1. Build your game in mount() in js/games/${id}.js${kind === 'board' ? ' (rules and view)' : ''}. Every field and ctx function: docs/game-contract.md
     Draw its illustrated tile in art: replace the placeholder object (docs/game-contract.md, "Illustrated tile")
  2. ${start ? 'Your game is open at' : 'npm start, then open'} ${url}
  3. npm run check  (tells you exactly what is missing), then open a pull request`);
if (!by) console.log(`\nFill in "by" in js/games/${id}.js with your GitHub username, so you get the credits.`);

if (start) {
  console.log('\nStarting the app (Ctrl+C to stop)…');
  const server = spawn(process.execPath, [join(root, 'tools/serve.mjs')], { stdio: 'inherit' });
  server.on('exit', (code) => process.exit(code ?? 0));
  setTimeout(() => {
    const [cmd, args] = process.platform === 'darwin' ? ['open', [url]] : process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : ['xdg-open', [url]];
    spawn(cmd, args, { stdio: 'ignore', detached: true }).on('error', () => console.log(`Open ${url} in your browser.`)).unref();
  }, 700);
}
