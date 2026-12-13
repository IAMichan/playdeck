/* Sum Snap: a community game from Playdeck's starter collection (docs/game-packs.md).
   A 4×4 grid of digits and a target. Tap tiles until they add up to the target exactly: they snap away and new ones
   drop in. Go over and the selection resets. 60 seconds; each hit adds a point, a hit with 4 or more tiles adds two. */
Playdeck.register({
  mount(root, ctx) {
    const T = ctx.T;
    const SIZE = 16, SECONDS = 60;
    const el = (tag, cls, text) => {
      const e = document.createElement(tag);
      if (cls) e.className = cls;
      if (text != null) e.textContent = text;
      return e;
    };
    const style = el('style');
    style.textContent = `
      .ss { width: 100%; max-width: 400px; display: flex; flex-direction: column; gap: 12px; text-align: center; }
      .ss h1 { margin: 0; font-size: 22px; }
      .ss .top { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
      .ss .top b { display: block; font-size: 28px; }
      .ss .top small { color: var(--muted); }
      .ss .target b { color: var(--red, var(--accent)); font-size: 34px; }
      .ss .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
      .ss .t { font: inherit; font-size: 28px; font-weight: 900; aspect-ratio: 1; border: 2px solid var(--edge); border-radius: 14px;
        background: var(--surface); color: var(--ink); box-shadow: 0 3px 0 var(--edge); cursor: pointer; }
      .ss .t.on { background: var(--hi); color: var(--hi-ink); transform: translateY(2px); box-shadow: 0 1px 0 var(--edge); }
      .ss .t.new { animation: ss-in .25s ease-out; }
      @keyframes ss-in { from { transform: scale(.6); opacity: 0; } }
      .ss .sum { margin: 0; min-height: 1.4em; font-weight: 700; }
      .ss .bar { height: 8px; border-radius: 4px; background: var(--line); overflow: hidden; }
      .ss .bar i { display: block; height: 100%; background: var(--green, var(--accent)); transition: width 1s linear; }
      .ss .best { margin: 0; color: var(--muted); }
      .ss .go { align-self: center; }
    `;
    document.head.appendChild(style);

    const box = el('div', 'ss');
    const top = el('div', 'top');
    const stat = (label, cls) => { const s = el('div', 'pd-card ' + (cls || '')); const b = el('b', null, '0'); s.append(b, el('small', null, label)); top.append(s); return b; };
    const scoreEl = stat(T('Score', 'Score'));
    const targetEl = stat(T('Target', 'Doel'), 'target');
    const timeEl = stat(T('Seconds', 'Seconden'));
    const bar = el('div', 'bar');
    const fill = el('i');
    bar.append(fill);
    const grid = el('div', 'grid');
    const sumEl = el('p', 'sum');
    sumEl.setAttribute('aria-live', 'polite');
    const bestEl = el('p', 'best');
    const go = el('button', 'pd-btn primary go', T('Start', 'Start'));
    box.append(el('h1', null, T('Sum Snap', 'Somsnap')), top, bar, grid, sumEl, go, bestEl);
    root.append(box);

    const digit = () => 1 + ctx.rand(9);
    const tiles = Array.from({ length: SIZE }, digit);
    const picked = new Set();
    let target = 0, score = 0, left = SECONDS, timer = null, running = false;
    const buttons = tiles.map((_, i) => {
      const b = el('button', 't');
      b.addEventListener('click', () => tap(i));
      grid.append(b);
      return b;
    });
    const showBest = () => { const b = ctx.storage.get('best', 0); bestEl.textContent = b ? T(`Best: ${b}`, `Record: ${b}`) : ''; };

    /** A new target that some 2 to 4 of the current tiles can make. */
    function newTarget() {
      const n = 2 + ctx.rand(3);
      const idx = ctx.shuffle(tiles.map((_, i) => i)).slice(0, n);
      target = idx.reduce((s, i) => s + tiles[i], 0);
    }
    const sum = () => [...picked].reduce((s, i) => s + tiles[i], 0);

    function draw(fresh) {
      buttons.forEach((b, i) => {
        b.textContent = running ? String(tiles[i]) : '?';
        b.className = 't' + (picked.has(i) ? ' on' : '') + (fresh && fresh.has(i) ? ' new' : '');
        b.disabled = !running;
        b.setAttribute('aria-pressed', picked.has(i) ? 'true' : 'false');
      });
      scoreEl.textContent = String(score);
      targetEl.textContent = running ? String(target) : '–';
      timeEl.textContent = String(left);
      fill.style.width = (left / SECONDS) * 100 + '%';
      sumEl.textContent = running ? (picked.size ? T(`Sum: ${sum()}`, `Som: ${sum()}`) : T('Tap tiles to add them up.', 'Tik tegels aan om ze op te tellen.')) : '';
    }

    function tap(i) {
      if (!running) return;
      if (picked.has(i)) { picked.delete(i); ctx.sound('soft'); return draw(); }
      picked.add(i);
      const s = sum();
      if (s === target) {
        const fresh = new Set(picked);
        score += picked.size >= 4 ? 2 : 1;
        fresh.forEach((j) => { tiles[j] = digit(); });
        picked.clear();
        ctx.sound('good');
        ctx.vibrate(20);
        newTarget();
        return draw(fresh);
      }
      if (s > target) {
        picked.clear();
        ctx.sound('bad');
        ctx.vibrate(40);
        draw();
        sumEl.textContent = T('Too much! Start again.', 'Te veel! Begin opnieuw.');
        return;
      }
      ctx.sound('tap');
      draw();
    }

    function start() {
      running = true;
      go.remove();
      newTarget();
      draw();
      timer = setInterval(() => {
        left--;
        if (left <= 5 && left > 0) ctx.sound('tap');
        if (left <= 0) return end();
        draw();
      }, 1000);
    }

    function end() {
      clearInterval(timer);
      running = false;
      left = 0;
      picked.clear();
      draw();
      const prev = ctx.storage.get('best', 0);
      const record = score > prev;
      if (record) ctx.storage.set('best', score);
      sumEl.textContent = record && prev ? T(`Time! ${score} points, a new record.`, `Tijd! ${score} punten, een nieuw record.`) : T(`Time! ${score} points.`, `Tijd! ${score} punten.`);
      ctx.sound(score >= 10 ? 'win' : 'lose');
      showBest();
      ctx.finish({ win: score >= 10, score });
    }

    go.addEventListener('click', start);
    showBest();
    draw();
  },
});
