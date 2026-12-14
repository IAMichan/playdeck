/* Last Match: a community game from Playdeck's starter collection (docs/game-packs.md).
   A take-away game against the computer: take 1, 2 or 3 matches per turn; whoever takes the last match loses.
   The computer knows the trick (leave a pile of 1, 5, 9, 13, …) but slips up now and then, more often early on. */
Playdeck.register({
  mount(root, ctx) {
    const T = ctx.T;
    const el = (tag, cls, text) => {
      const e = document.createElement(tag);
      if (cls) e.className = cls;
      if (text != null) e.textContent = text;
      return e;
    };
    const style = el('style');
    style.textContent = `
      .lm { width: 100%; max-width: 440px; display: flex; flex-direction: column; gap: 12px; text-align: center; }
      .lm h1 { margin: 0; font-size: 22px; }
      .lm .pile { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; min-height: 120px; align-content: center; }
      .lm .m { width: 10px; height: 56px; border-radius: 3px; background: color-mix(in srgb, var(--orange, #e8a33d) 70%, var(--surface));
        position: relative; transition: opacity .25s, transform .25s; }
      .lm .m::before { content: ''; position: absolute; top: -6px; left: -3px; width: 16px; height: 16px; border-radius: 50%; background: var(--red, var(--accent)); }
      .lm .m.pick { opacity: .35; transform: translateY(-8px); }
      .lm .m.gone { opacity: 0; transform: translateY(-20px); }
      .lm .count { font-size: 18px; font-weight: 800; margin: 0; }
      .lm .row { display: flex; gap: 10px; justify-content: center; }
      .lm .row .pd-btn { flex: 1; }
      .lm .msg { margin: 0; min-height: 2.8em; font-weight: 700; }
      .lm .score { margin: 0; color: var(--muted); }
    `;
    document.head.appendChild(style);

    const box = el('div', 'lm');
    const pileEl = el('div', 'pile pd-card');
    const countEl = el('p', 'count');
    countEl.setAttribute('aria-live', 'polite');
    const msg = el('p', 'msg');
    const row = el('div', 'row');
    const takes = [1, 2, 3].map((n) => {
      const b = el('button', 'pd-btn' + (n === 1 ? ' primary' : ''), T(`Take ${n}`, `Pak ${n}`));
      b.addEventListener('click', () => human(n));
      row.append(b);
      return b;
    });
    const wins = ctx.storage.get('wins', 0), games = ctx.storage.get('games', 0);
    const scoreEl = el('p', 'score', games ? T(`You won ${wins} of ${games} games`, `Je won ${wins} van ${games} potjes`) : '');
    box.append(el('h1', null, T('Last Match', 'Laatste lucifer')), pileEl, countEl, msg, row, scoreEl);
    root.append(box);

    const total = 17 + ctx.rand(9); // 17 to 25
    let left = total, busy = false, over = false, turns = 0;
    const sticks = [];
    for (let i = 0; i < total; i++) { const m = el('div', 'm'); sticks.push(m); pileEl.append(m); }
    pileEl.setAttribute('aria-hidden', 'true');

    function draw() {
      countEl.textContent = T(`${left} matches left`, `Nog ${left} lucifers`);
      takes.forEach((b, i) => { b.disabled = busy || over || i + 1 > left; });
    }
    function remove(n) {
      for (let i = 0; i < n; i++) sticks[total - left + i].classList.add('gone');
      left -= n;
    }

    function human(n) {
      if (busy || over || n > left) return;
      remove(n);
      turns++;
      ctx.sound('tap');
      if (left === 0) return end(false);
      busy = true;
      msg.textContent = T('The computer is thinking…', 'De computer denkt na…');
      draw();
      setTimeout(computer, 700);
    }

    function computer() {
      let n = (left - 1) % 4; // the winning move: leave 1 more than a multiple of 4
      const slip = turns <= 2 ? 0.45 : 0.15;
      if (n === 0 || ctx.rng() < slip) n = 1 + ctx.rand(Math.min(3, left));
      n = Math.max(1, Math.min(n, 3, left));
      for (let i = 0; i < n; i++) sticks[total - left + i].classList.add('pick');
      setTimeout(() => {
        remove(n);
        ctx.sound('soft');
        busy = false;
        if (left === 0) return end(true);
        msg.textContent = T(`The computer took ${n}. Your turn.`, `De computer pakte er ${n}. Jij bent.`);
        if (left === 1) msg.textContent = T('Only one left, and it is yours. Oops.', 'Nog maar één, en die is voor jou. Oei.');
        draw();
      }, 450);
    }

    function end(win) {
      over = true;
      ctx.storage.set('games', ctx.storage.get('games', 0) + 1);
      if (win) ctx.storage.set('wins', ctx.storage.get('wins', 0) + 1);
      msg.textContent = win ? T('The computer had to take the last match. You win!', 'De computer moest de laatste pakken. Jij wint!')
        : T('You took the last match. The computer wins.', 'Jij pakte de laatste lucifer. De computer wint.');
      ctx.sound(win ? 'win' : 'lose');
      draw();
      ctx.finish({ win, score: win ? 1 : 0 });
    }

    msg.textContent = T('You start. Take 1, 2 or 3.', 'Jij begint. Pak er 1, 2 of 3.');
    draw();
  },
});
