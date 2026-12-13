/* Hidden Army: a turn-based game for 2–4 players. App.registerBoardGame gives it a computer opponent,
   playing together on one device, Nearby, Online and At your pace. See "Board games" in docs/game-contract.md;
   js/games/tic-tac-toe.js is a complete example. */
(function (App) {
  'use strict';
  const T = App.T; // T('English', 'Nederlands'): every visible text in both languages
  App.registerBoardGame({
    id: 'hidden-army',
    name: T('Hidden Army', 'Verborgen leger'),
    cat: 'board',
    by: 'IAMichan', // your GitHub username (or a list): shown in the credits and the changelog
    added: '2026-12-13', // the day the game was added
    desc: T('Turn-based game for 2–4 players.', 'Beurtspel voor 2–4 spelers.'),
    icon: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M12 4v16M4 12h16"/>',
    // illustrated tile (viewBox 0 0 48 48): replace the placeholder with one large object in the house style
    art: '<rect x="1" y="1" width="46" height="46" rx="11" fill="#EE8E33" stroke="#231F2A" stroke-width="2"/>' +
      '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/><ellipse cx="24" cy="41" rx="14" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
      '<rect data-placeholder="" x="12" y="10" width="24" height="28" rx="5" fill="#FBF6EA" stroke="#231F2A" stroke-width="2"/>',
    help: T('<p>Take turns claiming squares. Whoever has the most squares when the board is full wins.</p>', '<p>Claim om beurten vakjes. Wie de meeste vakjes heeft als het bord vol is, wint.</p>'),
    players: { min: 2, max: 4 },
    // values players may change; rules get them as options.tune (the defaults, or the Sandbox values in the Sandbox).
    // See "Tune" in docs/game-contract.md and the top of js/core/turnbased.js.
    tune: [
      { key: 'size', name: T('Board size', 'Bordgrootte'), min: 3, max: 6, step: 1, def: 3, restart: true },
    ],
    css: `.hidden-army-grid { display: grid; gap: 8px; width: min(100%, 360px); }
.hidden-army-cell { aspect-ratio: 1; min-width: 0; padding: 0; font-size: 24px; font-weight: 800; }`,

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
        const grid = h('div', { class: 'hidden-army-grid' });
        el.append(grid);
        return {
          render(s, info) {
            grid.style.gridTemplateColumns = 'repeat(' + s.size + ', minmax(0, 1fr))';
            put(grid, s.board.map((owner, i) =>
              h('button', {
                class: 'btn hidden-army-cell',
                disabled: info.over || !info.myTurn || owner >= 0,
                onclick: () => api.move(i),
              }, owner >= 0 ? String(owner + 1) : '')));
          },
        };
      },
    },
  });
})(window.App);
