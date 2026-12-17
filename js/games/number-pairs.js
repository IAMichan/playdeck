/* Number Pairs: cross out pairs of equal digits or digits that make 10, when nothing but crossed-out squares lies between
   them: side by side, above each other, diagonally, or from the end of one row to the start of the next. Stuck? Add
   copies every digit that is left to the end, a few times per round.
   Every round can be cleared without Add: it is built backwards from an empty board by putting pairs down side by side
   (in reading order) at random places, so crossing them out in the reverse order always works.
   The rules are exposed as App.numberPairsRules for the tests (tests/number-pairs.spec.mjs). */
(function (App) {
  'use strict';
  const T = App.T;

  /* ---------- rules ----------
     A board is a flat list of cells { d, id, alive, p } read row by row with `cols` per row; p = the pair it was dealt in. */
  const matchDigits = (a, b) => a === b || a + b === 10;
  /** Can cells i and j be crossed out together? Returns the way ('line', 'col', 'diag') or null. */
  function link(cells, cols, i, j) {
    if (i === j) return null;
    if (i > j) [i, j] = [j, i];
    const a = cells[i], b = cells[j];
    if (!a || !b || !a.alive || !b.alive || !matchDigits(a.d, b.d)) return null;
    const clear = (from, step) => { for (let k = from + step; k < j; k += step) if (cells[k].alive) return false; return true; };
    // in reading order: side by side, or across the end of a row, with only crossed-out cells between
    if (clear(i, 1)) return 'line';
    const ri = Math.floor(i / cols), ci = i % cols, rj = Math.floor(j / cols), cj = j % cols;
    if (ci === cj && clear(i, cols)) return 'col';
    if (rj - ri === Math.abs(cj - ci) && clear(i, cols + Math.sign(cj - ci))) return 'diag';
    return null;
  }
  /** Every pair that can be crossed out now: [[i, j], ...]. */
  function pairs(cells, cols) {
    const out = [];
    for (let i = 0; i < cells.length; i++) {
      if (!cells[i].alive) continue;
      for (let j = i + 1; j < cells.length; j++) if (cells[j].alive && link(cells, cols, i, j)) out.push([i, j]);
    }
    return out;
  }
  /** Drop rows in which everything is crossed out; returns how many went. */
  function dropRows(cells, cols) {
    let n = 0;
    for (let r = Math.ceil(cells.length / cols) - 1; r >= 0; r--) {
      const row = cells.slice(r * cols, r * cols + cols);
      if (row.length && row.every((c) => !c.alive)) { cells.splice(r * cols, row.length); n++; }
    }
    return n;
  }
  /** Copy every digit that is left to the end of the board. */
  function addCopies(cells, nextId) {
    const left = cells.filter((c) => c.alive).map((c) => ({ d: c.d, id: nextId++, alive: true, p: -1 }));
    cells.push(...left);
    return nextId;
  }
  /** A round of n pairs, built backwards: each pair goes down side by side somewhere in the row of digits so far. */
  function deal(rng, n) {
    const seq = [];
    for (let p = 0; p < n; p++) {
      const a = 1 + rng.int(9), b = rng.chance(0.45) ? a : 10 - a;
      const at = rng.int(seq.length + 1);
      seq.splice(at, 0, { d: a, p }, { d: b, p });
    }
    return seq.map((c, i) => ({ d: c.d, id: i, alive: true, p: c.p }));
  }

  const DIFF = { easy: 12, normal: 18, hard: 26 };
  const TUNE = [
    { key: 'more', name: T('Pairs', 'Paren'), desc: T('More or fewer pairs than the difficulty gives.', 'Meer of minder paren dan de moeilijkheid geeft.'), min: -6, max: 14, step: 1, def: 0, restart: true, fmt: (v) => (v > 0 ? '+' + v : String(v)) },
    { key: 'adds', name: T('Adds', 'Aanvullingen'), desc: T('How often you may copy the digits that are left.', 'Hoe vaak je de overgebleven cijfers mag kopiëren.'), min: 0, max: 9, step: 1, def: 4, restart: true },
    { key: 'cols', name: T('Digits per row', 'Cijfers per rij'), min: 6, max: 10, step: 1, def: 9, restart: true },
  ];

  /* levels: three worlds of ten, bigger rounds and fewer adds; stars for not needing Add */
  function pairsLevel(n) {
    const w = Math.floor((n - 1) / 10), i = (n - 1) % 10;
    return levelCfg({ pairs: [8, 16, 24][w] + i, adds: [5, 4, 3][w] });
  }
  function levelCfg(o) {
    return {
      options: o,
      goal: T('Clear ' + o.pairs * 2 + ' digits', 'Wis ' + o.pairs * 2 + ' cijfers') + (o.adds ? T(' · ' + o.adds + ' adds', ' · ' + o.adds + ' keer aanvullen') : ''),
      stars: (r) => { if (!r.win) return 0; const u = (r.data && r.data.addsUsed) || 0; return u === 0 ? 3 : u <= 1 ? 2 : 1; },
      starsText: T('Stars: 3★ without Add · 2★ with one Add', 'Sterren: 3★ zonder aanvullen · 2★ met één keer aanvullen'),
    };
  }
  const pairsEndless = (k) => levelCfg({ pairs: Math.round(App.levels.grow(k, 34, 56, 30)), adds: 3 });

  /* digit tiles: one tint per pair that makes 10 (1 and 9, 2 and 8 …), the digit itself carries the meaning */
  const TINT = ['', '#F6C9C2', '#F9D9B5', '#D7E9C6', '#C9DCF2', '#E2D5F5', '#C9DCF2', '#D7E9C6', '#F9D9B5', '#F6C9C2'];

  const css = `
  .np-wrap { width: min(100%, 460px); display: flex; flex-direction: column; gap: 12px; align-items: center; }
  .np-board { --np-sh: var(--ill-shadow); width: 100%; box-sizing: border-box; padding: clamp(6px, 2vw, 10px); border-radius: 16px; border: 2px solid var(--ill-ink);
    background: var(--p-cream); box-shadow: 0 4px 0 var(--np-sh), inset 0 -4px 0 rgba(35, 31, 42, .08); }
  [data-theme="dark"] .np-board { --np-sh: rgba(0, 0, 0, .6); }
  .np-grid { display: grid; gap: clamp(3px, 1vw, 5px); }
  .np-c { position: relative; aspect-ratio: 1; border-radius: 10px; border: 2px solid var(--ill-ink); padding: 0; margin: 0; background: var(--tc, #FBF6EA); color: #231F2A;
    font: 900 clamp(17px, 5.4vw, 24px)/1 var(--round); font-variant-numeric: tabular-nums; box-shadow: 0 3px 0 var(--ill-ink); cursor: pointer; transition: transform .1s, box-shadow .1s; -webkit-tap-highlight-color: transparent; }
  .np-c:active:not(.x) { transform: translateY(2px); box-shadow: 0 1px 0 var(--ill-ink); }
  .np-c.x { background: transparent; border: 2px dashed rgba(35, 31, 42, .18); box-shadow: none; cursor: default; }
  .np-c.sel { background: var(--p-yellow); transform: translateY(-3px); box-shadow: 0 5px 0 var(--ill-ink); }
  .np-c.hint { animation: np-hint .7s ease-in-out 3; box-shadow: 0 3px 0 var(--ill-ink), 0 0 0 3px var(--p-green); }
  .np-c.pop { animation: np-pop .2s ease-in forwards; }
  .np-c.bad { animation: np-shake .28s; }
  .np-c.new { animation: pop .25s var(--ease); }
  @keyframes np-pop { to { transform: scale(.3) rotate(-15deg); opacity: 0; } }
  @keyframes np-hint { 50% { transform: translateY(-4px); } }
  @keyframes np-shake { 25% { transform: translateX(-4px); } 75% { transform: translateX(4px); } }
  .np-tools { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; }
  .np-add b { display: inline-grid; place-items: center; min-width: 22px; height: 22px; margin-left: 4px; border-radius: 99px; background: var(--ink); color: var(--surface); font: 850 12.5px var(--round); }
  .np-msg { font-size: 13px; color: var(--muted); text-align: center; min-height: 1.3em; max-width: 440px; }
  @media (prefers-reduced-motion: reduce) { .np-c.pop, .np-c.hint, .np-c.bad, .np-c.new { animation: none; } }
  `;

  const O = 'stroke="#231F2A" stroke-width="2" stroke-linejoin="round"';
  const tile = (x, y, d, fill, rot) => `<g transform="rotate(${rot} ${x + 8} ${y + 8})"><rect x="${x}" y="${y + 2.2}" width="16" height="16" rx="3.6" fill="#231F2A"/><rect x="${x}" y="${y}" width="16" height="16" rx="3.6" fill="${fill}" ${O}/>` +
    `<text x="${x + 8}" y="${y + 12.6}" text-anchor="middle" font-family="Nunito, system-ui, sans-serif" font-weight="900" font-size="12.5" fill="#231F2A">${d}</text></g>`;
  const art = `<rect x="1" y="1" width="46" height="46" rx="11" fill="#7B5CC8" ${O}/>` +
    '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/>' +
    '<ellipse cx="24" cy="41.5" rx="16" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
    tile(6, 9, 3, '#D7E9C6', -6) + tile(26, 9, 7, '#D7E9C6', 6) + tile(16, 22, 5, '#F2C641', 0) +
    '<path d="M21.5 13.5h5" stroke="#FBF6EA" stroke-width="2" stroke-linecap="round"/><path d="M24 11v5" stroke="#FBF6EA" stroke-width="2" stroke-linecap="round"/>';

  App.numberPairsRules = { link, pairs, dropRows, addCopies, deal };

  App.register({
    id: 'number-pairs',
    name: T('Number Pairs', 'Getallenparen'),
    cat: 'logic',
    by: 'IAMichan',
    added: '2026-12-16',
    desc: T('Cross out pairs of equal digits or digits that make ten until the page is empty.', 'Streep paren van gelijke cijfers of cijfers die samen tien zijn weg tot het blad leeg is.'),
    tags: 'numbers digits ten pairs cijfers tien paren wegstrepen take ten logic',
    icon: '<rect x="3" y="7" width="8" height="10" rx="2"/><rect x="13" y="7" width="8" height="10" rx="2"/><path d="M6 10.5h2l-1 4M16 10h1.5v4.5"/>',
    art,
    score: { unit: 'points', better: 'max' },
    daily: true,
    hints: { max: 3 },
    tune: TUNE,
    bestLabel: (rec) => { const v = rec.get('stat:wins', 0); return v ? T(v + ' cleared', v + ' gewist') : null; },
    controls: [
      { keys: 'Arrows', pad: 'dpad', do: T('Choose a digit', 'Kies een cijfer') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Tap two digits', 'Tik op twee cijfers'), do: T('Pick a digit, then its partner', 'Kies een cijfer en dan zijn partner') },
      { keys: 'A', pad: 'Y', touch: T('Tap Add', 'Tik op Aanvullen'), do: T('Copy the digits that are left', 'Kopieer de overgebleven cijfers') },
    ],
    help: T(`<p>Cross out two digits at a time: two <b>equal</b> digits (4 and 4) or two digits that make <b>ten</b> (3 and 7). Tap one, then the other.</p>
      <p>They must see each other: side by side, above each other or diagonally, with nothing but crossed-out squares between them. The end of a row also touches the start of the next row.</p>
      <p>A row that is completely crossed out disappears. Stuck? <b>Add</b> copies every digit that is left to the end, but only a few times per round. Clear every digit to win; when no pair is left and you can't add any more, the round is over.</p>
      <p>Every round can be cleared without Add, if you find the right order.</p>
      <h3>Points</h3><ul><li>10 for each pair, 40 for each row that disappears.</li><li>Clearing the page: 300, plus 100 for every Add you did not use.</li></ul>`,
    `<p>Streep steeds twee cijfers weg: twee <b>gelijke</b> cijfers (4 en 4) of twee cijfers die samen <b>tien</b> zijn (3 en 7). Tik het ene aan en dan het andere.</p>
      <p>Ze moeten elkaar kunnen zien: naast elkaar, boven elkaar of schuin, met alleen weggestreepte vakjes ertussen. Het eind van een rij raakt ook het begin van de volgende rij.</p>
      <p>Een rij die helemaal is weggestreept verdwijnt. Vast? <b>Aanvullen</b> kopieert alle overgebleven cijfers naar het eind, maar maar een paar keer per ronde. Wis alle cijfers om te winnen; is er geen paar meer en kun je niet meer aanvullen, dan is de ronde voorbij.</p>
      <p>Elke ronde kan zonder aanvullen leeg, als je de goede volgorde vindt.</p>
      <h3>Punten</h3><ul><li>10 per paar, 40 per rij die verdwijnt.</li><li>Het blad leeg: 300, plus 100 voor elke keer aanvullen die je niet gebruikte.</li></ul>`),
    levels: {
      count: 30,
      get: pairsLevel,
      endless: (k) => pairsEndless(k),
      worlds: [[T('Warm-up', 'Opwarmen'), 1], [T('Full page', 'Vol blad'), 11], [T('Number maze', 'Cijferdoolhof'), 21]],
    },
    achievements: [
      { id: 'pure', name: T('No help needed', 'Geen hulp nodig'), desc: T('Clear a page of 30 pairs or more without Add.', 'Maak een blad van 30 paren of meer leeg zonder aanvullen.'), icon: 'star', test: (e) => e.win && e.data && e.data.pairs >= 30 && e.data.addsUsed === 0 },
      { id: 'far', name: T('Long distance', 'Over grote afstand'), desc: T('Cross out a pair with 8 crossed-out squares between them.', 'Streep een paar weg met 8 weggestreepte vakjes ertussen.'), icon: 'bolt', test: (e) => e.data && e.data.far >= 8 },
      { id: 'rows3', name: T('Clean sweep', 'Schoon schip'), desc: T('Make two rows disappear with one pair.', 'Laat met één paar twee rijen verdwijnen.'), icon: 'flame', test: (e) => e.data && e.data.maxRows >= 2 },
    ],
    tutorial: {
      options: { level: 'easy' },
      seed: 5,
      steps: [
        { target: '.np-board', text: T('Cross out pairs: two equal digits, or two that make ten, like 3 and 7.', 'Streep paren weg: twee gelijke cijfers, of twee die samen tien zijn, zoals 3 en 7.') },
        { target: '.np-board', waitFor: 'pair', text: T('They must touch, or have only crossed-out squares between them. Tap two that fit.', 'Ze moeten elkaar raken, of alleen weggestreepte vakjes ertussen hebben. Tik op twee die passen.') },
        { target: '.np-add', text: T('Stuck? Add copies every digit that is left to the end. Clear the page to win!', 'Vast? Aanvullen kopieert alle overgebleven cijfers naar het eind. Maak het blad leeg om te winnen!') },
      ],
    },
    css,

    mount(root, ctx) {
      const { h } = ctx;
      const lvl = ctx.mode === 'level';
      const free = !lvl && !ctx.locked;
      const diff = lvl ? 'normal' : ctx.option('level', 'normal');
      const P = lvl ? Math.max(4, +ctx.option('pairs', 12)) : Math.max(4, (DIFF[diff] || 18) + (free ? ctx.tune('more') : 0));
      const ADDS = lvl ? +ctx.option('adds', 4) : free ? ctx.tune('adds') : 4;
      const C = lvl ? 9 : free ? ctx.tune('cols') : 9;

      const cells = deal(ctx.rng, P);
      let nextId = cells.length, addsLeft = ADDS, score = 0, sel = -1, over = false, busy = false, far = 0, maxRows = 0;
      const total = cells.length;

      const bar = ctx.bar([{ key: 's', label: 'Score', value: 0, hl: true }, { key: 'l', label: T('Digits left', 'Cijfers over'), value: total }, { key: 'a', label: T('Adds', 'Aanvullen'), value: addsLeft }]);
      root.append(bar);
      if (!lvl && !ctx.locked) root.append(h('div', { class: 'g-row' }, ctx.optionSeg('level', [['easy', T('Easy', 'Makkelijk')], ['normal', T('Normal', 'Normaal')], ['hard', T('Hard', 'Moeilijk')]], 'normal')));
      const grid = h('div', { class: 'np-grid', style: { gridTemplateColumns: `repeat(${C}, 1fr)` } });
      const board = h('div', { class: 'np-board', role: 'group', 'aria-label': T('Digits', 'Cijfers') }, grid);
      const addBtn = h('button', { type: 'button', class: 'btn np-add', onclick: () => add() }, T('Add', 'Aanvullen'), h('b', null, String(addsLeft)));
      const msg = h('div', { class: 'np-msg', 'aria-live': 'polite' });
      root.append(h('div', { class: 'np-wrap' }, board, h('div', { class: 'np-tools' }, addBtn), msg));

      let els = [];
      function render(fresh) {
        els = cells.map((c, i) => {
          const r = Math.floor(i / C) + 1, k = (i % C) + 1;
          const el = h('button', { type: 'button', class: 'np-c' + (c.alive ? '' : ' x') + (i === sel ? ' sel' : '') + (fresh && fresh.has(c.id) ? ' new' : ''), 'data-i': i,
            'aria-label': T('Row ' + r + ', column ' + k + ': ', 'Rij ' + r + ', kolom ' + k + ': ') + (c.alive ? c.d : T('crossed out', 'weggestreept')), 'aria-pressed': String(i === sel) }, c.alive ? String(c.d) : '');
          if (c.alive) el.style.setProperty('--tc', TINT[c.d]);
          return el;
        });
        grid.replaceChildren(...els);
        const left = cells.filter((c) => c.alive).length;
        bar.set('s', App.fmtNum(score)); bar.set('l', left); bar.set('a', addsLeft);
        addBtn.lastChild.textContent = String(addsLeft);
        addBtn.disabled = over || addsLeft <= 0;
        ctx.canHint(!over);
      }

      const wait = (ms) => new Promise((res) => ctx.timeout(res, App.reducedMotion() ? 20 : ms));
      async function tap(i) {
        if (over || busy) return;
        const c = cells[i];
        if (!c || !c.alive) return;
        clearHint();
        if (sel < 0) { sel = i; ctx.sfx.tap(); render(); return; }
        if (sel === i) { sel = -1; render(); return; }
        const way = link(cells, C, sel, i);
        if (!way) {
          const why = !matchDigits(cells[sel].d, c.d) ? T(cells[sel].d + ' and ' + c.d + ' are not equal and do not make ten.', cells[sel].d + ' en ' + c.d + ' zijn niet gelijk en ook samen geen tien.')
            : T('These two can’t see each other: something is in between.', 'Deze twee kunnen elkaar niet zien: er zit iets tussen.');
          msg.textContent = why;
          ctx.sfx.bad();
          const el = els[i]; el.classList.remove('bad'); void el.offsetWidth; el.classList.add('bad');
          // the tapped digit becomes the new pick
          sel = i; render();
          return;
        }
        busy = true;
        const a = Math.min(sel, i), b = Math.max(sel, i);
        let gap = 0;
        if (way === 'line') gap = b - a - 1; else gap = Math.round((b - a) / (way === 'col' ? C : C + Math.sign((b % C) - (a % C)))) - 1;
        far = Math.max(far, gap);
        els[a].classList.add('pop'); els[b].classList.add('pop');
        ctx.tone(520 + c.d * 30, 0.07, 'triangle', 0.05);
        ctx.vibrate(10);
        await wait(190);
        cells[a].alive = false; cells[b].alive = false;
        sel = -1;
        score += 10;
        const rows = dropRows(cells, C);
        if (rows) { score += 40 * rows; maxRows = Math.max(maxRows, rows); ctx.tone(880, 0.1, 'triangle', 0.06); msg.textContent = rows === 1 ? T('A row disappears!', 'Een rij verdwijnt!') : T(rows + ' rows disappear!', rows + ' rijen verdwijnen!'); }
        else msg.textContent = '';
        render();
        busy = false;
        ctx.tutorialStep('pair');
        check();
      }

      function add() {
        if (over || busy || addsLeft <= 0) return;
        clearHint();
        const before = nextId;
        nextId = addCopies(cells, nextId);
        addsLeft--; sel = -1;
        const fresh = new Set();
        for (let k = before; k < nextId; k++) fresh.add(k);
        ctx.sfx.soft();
        msg.textContent = T('The digits that were left are copied to the end.', 'De overgebleven cijfers staan nu ook aan het eind.');
        render(fresh);
        const last = els[els.length - 1];
        if (last && last.scrollIntoView) last.scrollIntoView({ block: 'nearest', behavior: App.reducedMotion() ? 'auto' : 'smooth' });
        check();
      }

      function check() {
        if (!cells.some((c) => c.alive)) return win();
        if (pairs(cells, C).length) return;
        if (addsLeft > 0) { msg.textContent = T('No pairs left: tap Add.', 'Geen paren meer: tik op Aanvullen.'); return; }
        over = true; render();
        ctx.sfx.lose();
        const left = cells.filter((c) => c.alive).length;
        ctx.timeout(() => ctx.finish({
          win: false, score, data: data(),
          title: T('No pairs left', 'Geen paren meer'),
          text: T(left + (left === 1 ? ' digit was' : ' digits were') + ' left.', 'Er bleven ' + left + (left === 1 ? ' cijfer' : ' cijfers') + ' over.'),
          stats: [['Score', App.fmtNum(score)], [T('Digits left', 'Cijfers over'), left], [T('Adds used', 'Aangevuld'), ADDS - addsLeft]],
        }), 500);
      }
      const data = () => ({ pairs: P, addsUsed: ADDS - addsLeft, far, maxRows });
      function win() {
        over = true;
        score += 300 + 100 * addsLeft;
        render();
        ctx.setStat('wins', ctx.stat('wins', 0) + 1);
        ctx.timeout(() => ctx.finish({
          win: true, score, data: data(),
          title: ADDS - addsLeft === 0 ? T('Cleared without help', 'Leeg zonder hulp') : T('Page cleared', 'Blad leeg'),
          text: T('You crossed out all ' + total + ' digits' + (ADDS - addsLeft ? ' with ' + (ADDS - addsLeft) + (ADDS - addsLeft === 1 ? ' add.' : ' adds.') : ' without adding any.'),
            'Je streepte alle ' + total + ' cijfers weg' + (ADDS - addsLeft ? ' en vulde ' + (ADDS - addsLeft) + ' keer aan.' : ' zonder aan te vullen.')),
          stats: [['Score', App.fmtNum(score)], [T('Pairs', 'Paren'), P], [T('Adds used', 'Aangevuld'), ADDS - addsLeft]],
        }), 450);
      }

      // hints: the pair dealt last that is still there and free (that order always clears the page), else any pair
      let hinted = [];
      function clearHint() { hinted.forEach((k) => { const el = els[k]; if (el) el.classList.remove('hint'); }); hinted = []; }
      ctx.onHint(() => {
        if (over || busy) return false;
        const all = pairs(cells, C);
        if (!all.length) { msg.textContent = addsLeft ? T('No pairs left: tap Add.', 'Geen paren meer: tik op Aanvullen.') : T('No pairs left.', 'Geen paren meer.'); return false; }
        const dealt = all.filter(([i, j]) => cells[i].p >= 0 && cells[i].p === cells[j].p).sort((x, y) => cells[y[0]].p - cells[x[0]].p);
        const [i, j] = dealt[0] || all[0];
        sel = -1; render(); clearHint();
        els[i].classList.add('hint'); els[j].classList.add('hint'); hinted = [i, j];
        msg.textContent = T('Try ' + cells[i].d + ' and ' + cells[j].d + '.', 'Probeer ' + cells[i].d + ' en ' + cells[j].d + '.');
        return true;
      });

      ctx.on(grid, 'click', (e) => { const el = e.target.closest('.np-c'); if (el) tap(+el.dataset.i); });
      ctx.input.grid(grid, '.np-c', { cols: C });
      ctx.keys((e) => { if ((e.key === 'a' || e.key === 'A' || e.key === 'GamepadY') && !e.ctrlKey && !e.metaKey) { e.preventDefault(); add(); } });
      msg.textContent = T('Tap two equal digits, or two that make ten.', 'Tik op twee gelijke cijfers, of twee die samen tien zijn.');
      render();
    },
  });
})(window.App);
