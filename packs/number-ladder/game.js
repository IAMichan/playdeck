/* Number Ladder: a community game from Playdeck's starter collection (docs/game-packs.md).
   Ten numbers from 1 to 999 come one at a time. Put each on an empty rung so that, from top to bottom, the ladder
   goes from small to large. A number that has no rung left between its neighbours ends the round. */
Playdeck.register({
  mount(root, ctx) {
    const T = ctx.T;
    const RUNGS = 10, MAX = 999;
    const el = (tag, cls, text) => {
      const e = document.createElement(tag);
      if (cls) e.className = cls;
      if (text != null) e.textContent = text;
      return e;
    };
    const style = el('style');
    style.textContent = `
      .nl { width: 100%; max-width: 420px; display: flex; flex-direction: column; gap: 12px; text-align: center; }
      .nl h1 { margin: 0; font-size: 22px; }
      .nl .now { display: flex; align-items: center; justify-content: center; gap: 12px; }
      .nl .now b { font-size: 44px; min-width: 3ch; }
      .nl .now small { color: var(--muted); }
      .nl .ladder { display: flex; flex-direction: column; gap: 6px; }
      .nl .rung { display: flex; align-items: center; gap: 10px; font: inherit; font-weight: 800; font-size: 20px; min-height: 42px; padding: 4px 12px;
        border: 2px solid var(--edge); border-radius: 12px; background: var(--surface); color: var(--ink); cursor: pointer; }
      .nl .rung small { color: var(--muted); font-size: 13px; width: 2ch; text-align: right; }
      .nl .rung span { flex: 1; text-align: center; }
      .nl .rung.ok { background: color-mix(in srgb, var(--ok) 22%, var(--surface)); }
      .nl .rung.filled { cursor: default; }
      .nl .rung:disabled:not(.filled) { opacity: .45; cursor: default; }
      .nl .msg { margin: 0; min-height: 1.4em; font-weight: 700; }
      .nl .best { margin: 0; color: var(--muted); }
    `;
    document.head.appendChild(style);

    const box = el('div', 'nl');
    const now = el('div', 'now pd-card');
    const numEl = el('b', null, '');
    const leftEl = el('small');
    now.append(numEl, leftEl);
    const ladder = el('div', 'ladder');
    const msg = el('p', 'msg', T('Tap a rung for this number.', 'Tik een sport aan voor dit getal.'));
    const best = ctx.storage.get('best', 0);
    const bestEl = el('p', 'best', best ? T(`Best: ${best} of ${RUNGS} placed`, `Record: ${best} van ${RUNGS} geplaatst`) : '');
    box.append(el('h1', null, T('Number Ladder', 'Getallenladder')), now, ladder, msg, bestEl);
    root.append(box);

    const slots = new Array(RUNGS).fill(null);
    const used = new Set();
    let current = 0, placed = 0, over = false;

    const draw = () => {
      const fit = fits(current);
      ladder.replaceChildren(...slots.map((v, i) => {
        const b = el('button', 'rung' + (v != null ? ' filled' : '') + (over && placed === RUNGS ? ' ok' : ''));
        b.append(el('small', null, String(i + 1)), el('span', null, v == null ? '·' : String(v)));
        b.disabled = over || v != null || !fit.includes(i);
        b.setAttribute('aria-label', v == null ? T(`Rung ${i + 1}, empty`, `Sport ${i + 1}, leeg`) : T(`Rung ${i + 1}: ${v}`, `Sport ${i + 1}: ${v}`));
        b.addEventListener('click', () => place(i));
        return b;
      }));
      numEl.textContent = over ? '' : String(current);
      leftEl.textContent = T(`${RUNGS - placed} to go`, `nog ${RUNGS - placed}`);
    };

    /** The empty rungs where n keeps the ladder in order. */
    function fits(n) {
      const out = [];
      for (let i = 0; i < RUNGS; i++) {
        if (slots[i] != null) continue;
        let lo = 0, hi = MAX + 1;
        for (let j = i - 1; j >= 0; j--) if (slots[j] != null) { lo = slots[j]; break; }
        for (let j = i + 1; j < RUNGS; j++) if (slots[j] != null) { hi = slots[j]; break; }
        if (n > lo && n < hi) out.push(i);
      }
      return out;
    }

    function next() {
      do current = 1 + ctx.rand(MAX); while (used.has(current));
      used.add(current);
      if (!fits(current).length) return end(false);
      draw();
    }

    function place(i) {
      if (over || !fits(current).includes(i)) return;
      slots[i] = current;
      placed++;
      ctx.sound('tap');
      if (placed === RUNGS) return end(true);
      msg.textContent = T('Where does this one go?', 'Waar moet deze heen?');
      next();
    }

    function end(win) {
      over = true;
      const prev = ctx.storage.get('best', 0);
      if (placed > prev) ctx.storage.set('best', placed);
      if (win) {
        msg.textContent = T('The whole ladder is in order!', 'De hele ladder staat op volgorde!');
        ctx.sound('win');
      } else {
        msg.textContent = T(`${current} has no place left. ${placed} of ${RUNGS} placed.`, `${current} past nergens meer. ${placed} van ${RUNGS} geplaatst.`);
        ctx.sound('lose');
        ctx.vibrate(60);
      }
      draw();
      ctx.finish({ win, score: placed });
    }

    next();
  },
});
