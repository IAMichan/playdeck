/* Peg Jump: a community game from Playdeck's starter collection (docs/game-packs.md).
   Peg solitaire on the 33-hole cross board. Tap a peg, then the empty hole two steps away (over another peg): the
   peg in between is removed. The round ends when no jump is left; one peg left is a win. */
Playdeck.register({
  mount(root, ctx) {
    const T = ctx.T;
    const N = 7;
    const inBoard = (r, c) => r >= 0 && r < N && c >= 0 && c < N && ((r >= 2 && r <= 4) || (c >= 2 && c <= 4));
    const DIRS = [[0, 2], [0, -2], [2, 0], [-2, 0]];
    const el = (tag, cls, text) => {
      const e = document.createElement(tag);
      if (cls) e.className = cls;
      if (text != null) e.textContent = text;
      return e;
    };
    const style = el('style');
    style.textContent = `
      .pj { width: 100%; max-width: 420px; display: flex; flex-direction: column; gap: 12px; text-align: center; }
      .pj h1 { margin: 0; font-size: 22px; }
      .pj .board { display: grid; grid-template-columns: repeat(7, 1fr); gap: 4px; padding: 10px; aspect-ratio: 1; }
      .pj .hole { border: 0; padding: 0; border-radius: 50%; background: color-mix(in srgb, var(--ink) 12%, var(--surface)); cursor: pointer; }
      .pj .hole.off { visibility: hidden; }
      .pj .hole.peg { background: var(--blue, var(--accent)); box-shadow: inset 0 -4px 0 rgba(0,0,0,.25); }
      .pj .hole.sel { background: var(--hi); outline: 3px solid var(--edge); }
      .pj .hole.to { outline: 3px dashed var(--ok); }
      .pj .row { display: flex; gap: 10px; justify-content: center; }
      .pj .msg { margin: 0; min-height: 1.4em; font-weight: 700; }
      .pj .best { margin: 0; color: var(--muted); }
    `;
    document.head.appendChild(style);

    const box = el('div', 'pj');
    const board = el('div', 'board pd-card');
    const msg = el('p', 'msg');
    const undo = el('button', 'pd-btn', T('Undo', 'Terug'));
    const row = el('div', 'row');
    row.append(undo);
    const bestEl = el('p', 'best');
    box.append(el('h1', null, T('Peg Jump', 'Pinnen springen')), board, msg, row, bestEl);
    root.append(box);

    const pegs = [];
    for (let r = 0; r < N; r++) { pegs.push([]); for (let c = 0; c < N; c++) pegs[r].push(inBoard(r, c) && !(r === 3 && c === 3)); }
    const history = [];
    let sel = null, over = false;
    const cells = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const b = el('button', 'hole');
      if (!inBoard(r, c)) { b.className = 'hole off'; b.tabIndex = -1; b.setAttribute('aria-hidden', 'true'); }
      b.addEventListener('click', () => tap(r, c));
      cells.push(b);
      board.append(b);
    }

    const count = () => pegs.flat().filter(Boolean).length;
    const jumpOk = (r, c, dr, dc) => pegs[r][c] && inBoard(r + dr, c + dc) && !pegs[r + dr][c + dc] && pegs[r + dr / 2][c + dc / 2];
    const anyMove = () => {
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) for (const [dr, dc] of DIRS) if (jumpOk(r, c, dr, dc)) return true;
      return false;
    };
    const showBest = () => { const b = ctx.storage.get('best', 0); bestEl.textContent = b ? T(`Best: ${b} left`, `Record: ${b} over`) : ''; };

    function draw() {
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        if (!inBoard(r, c)) continue;
        const b = cells[r * N + c];
        const target = sel && !pegs[r][c] && DIRS.some(([dr, dc]) => sel[0] + dr === r && sel[1] + dc === c && jumpOk(sel[0], sel[1], dr, dc));
        b.className = 'hole' + (pegs[r][c] ? ' peg' : '') + (sel && sel[0] === r && sel[1] === c ? ' sel' : '') + (target ? ' to' : '');
        b.setAttribute('aria-label', (pegs[r][c] ? T('Peg', 'Pin') : T('Hole', 'Gat')) + ` ${r + 1},${c + 1}`);
      }
      undo.disabled = over || !history.length;
      if (!over) msg.textContent = T(`${count()} pegs left`, `Nog ${count()} pinnen`);
    }

    function tap(r, c) {
      if (over) return;
      if (pegs[r][c]) {
        sel = sel && sel[0] === r && sel[1] === c ? null : [r, c];
        ctx.sound('soft');
        return draw();
      }
      if (!sel) return;
      const dr = r - sel[0], dc = c - sel[1];
      if (!DIRS.some(([a, b]) => a === dr && b === dc) || !jumpOk(sel[0], sel[1], dr, dc)) { ctx.sound('bad'); return; }
      history.push(pegs.map((x) => x.slice()));
      pegs[sel[0]][sel[1]] = false;
      pegs[sel[0] + dr / 2][sel[1] + dc / 2] = false;
      pegs[r][c] = true;
      sel = anyJumpFrom(r, c) ? [r, c] : null; // keep going with the same peg when it can
      ctx.sound('tap');
      ctx.vibrate(15);
      draw();
      if (!anyMove()) end();
    }
    const anyJumpFrom = (r, c) => DIRS.some(([dr, dc]) => jumpOk(r, c, dr, dc));

    undo.addEventListener('click', () => {
      if (over || !history.length) return;
      const prev = history.pop();
      for (let r = 0; r < N; r++) pegs[r] = prev[r];
      sel = null;
      ctx.sound('soft');
      draw();
    });

    function end() {
      over = true;
      sel = null;
      const left = count();
      const win = left === 1;
      const prev = ctx.storage.get('best', 0);
      if (!prev || left < prev) ctx.storage.set('best', left);
      msg.textContent = win
        ? (pegs[3][3] ? T('One peg, right in the middle. Perfect!', 'Eén pin, precies in het midden. Perfect!') : T('Only one peg left. You did it!', 'Nog maar één pin over. Gelukt!'))
        : T(`No jumps left: ${left} pegs remain.`, `Geen sprongen meer: er staan nog ${left} pinnen.`);
      ctx.sound(win ? 'win' : 'lose');
      draw();
      showBest();
      ctx.finish({ win, score: left });
    }

    showBest();
    draw();
  },
});
