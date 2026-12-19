/* Higher or Lower (Hoger of lager): one thing shows its number, the next one hides it. Is it higher or lower? Mount
   Everest against the Matterhorn, India against Iceland, a blue whale against a giraffe. Every right answer adds to
   your streak and the hidden thing becomes the next one to beat; one wrong answer (or a few, with lives) ends it.

   Things come from js/data/facts.js (App.DATA.facts.groups). A run stays in one group for a few steps, then switches,
   so you keep comparing like with like. Two things are only compared when their values are far enough apart
   (group.ratio), so rounding never decides the answer. */
(function () {
  const T = App.T;
  const nl = () => App.lang === 'nl';
  const L2 = (pair) => (nl() ? pair[1] : pair[0]);
  const groups = () => (App.DATA && App.DATA.facts && App.DATA.facts.groups) || [];
  const fmt = (v, d) => Number(v).toLocaleString(App.locale, { maximumFractionDigits: v < 10 ? Math.max(d, 2) : d });
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const apart = (g, a, b) => Math.max(a[0], b[0]) / Math.min(a[0], b[0]) >= (g.ratio || 1.08);

  /** The whole run is fixed up front from the seed, so daily challenges, duels and races are the same for everyone:
      a list of steps { g (group index), a (item), b (item) }, chained: b of one step is a of the next in a group. */
  function buildRun(rng, len, steps) {
    const G = groups().map((g, gi) => ({ g, gi }));
    const out = [];
    let last = -1, guard = 0;
    while (out.length < len && guard++ < 500) {
      const pool = G.filter((x) => x.gi !== last && x.g.items.length >= 3);
      if (!pool.length) break;
      const { g, gi } = rng.pick(pool);
      last = gi;
      const items = rng.shuffle(g.items.slice());
      let a = items.shift();
      const run = Math.min(steps, len - out.length);
      for (let k = 0; k < run; k++) {
        const i = items.findIndex((b) => apart(g, a, b));
        if (i < 0) break;
        const b = items.splice(i, 1)[0];
        out.push({ g: gi, a, b });
        a = b;
      }
    }
    return out;
  }

  /* ---------- levels ---------- */
  // [streak needed, lives, steps per group]
  const LV = [
    [3, 3, 3], [4, 3, 3], [5, 3, 4], [5, 2, 3], [6, 3, 4], [6, 2, 4], [7, 3, 4], [7, 2, 4], [8, 3, 5], [8, 2, 4],
    [5, 1, 3], [9, 3, 5], [9, 2, 4], [10, 3, 5], [6, 1, 4], [10, 2, 5], [11, 3, 5], [7, 1, 4], [12, 3, 6], [12, 2, 5],
    [8, 1, 5], [13, 3, 6], [14, 2, 5], [9, 1, 5], [15, 3, 6], [15, 2, 6], [10, 1, 5], [18, 3, 6], [12, 1, 6], [20, 2, 6],
  ];
  const livesTxt = (n) => (n === 1 ? T('1 life', '1 leven') : T(n + ' lives', n + ' levens'));
  const levels = {
    count: LV.length,
    worlds: [[T('Warming up', 'Opwarmen'), 1], [T('On a roll', 'Op dreef'), 11], [T('Know-it-all', 'Betweter'), 21]],
    get: (n) => hlLevel(LV[Math.max(0, Math.min(LV.length - 1, n - 1))]),
    // endless: 3, 2 or 1 lives in turn, and every ring a longer streak; a run is 60 steps, so the streak stays below 42
    endless(k) {
      const lives = App.levels.cycle(k, [3, 2, 1]), top = { 3: [20, 42], 2: [15, 36], 1: [12, 30] }[lives];
      return hlLevel([Math.round(App.levels.grow(k, top[0], top[1], 25)), lives, App.levels.cycle(k, [5, 4])]);
    },
  };
  function hlLevel([need, lives, steps]) {
    return {
      options: { need, lives, steps },
      goal: T('Get ' + need + ' right with ' + livesTxt(lives), 'Heb er ' + need + ' goed met ' + livesTxt(lives)),
      pass: (r) => r.score >= need,
      stars: (r) => (r.score < need ? 0 : r.data && r.data.lost === 0 ? 3 : r.data && r.data.lost < lives - 1 ? 2 : 1),
      starsText: T('Three stars: no mistakes.', 'Drie sterren: zonder fouten.'),
    };
  }

  const TUNE = [
    { key: 'lives', name: T('Lives', 'Levens'), desc: T('Wrong answers you may give before the run ends.', 'Foute antwoorden die je mag geven voor de reeks stopt.'), min: 1, max: 5, step: 1, def: 1, restart: true },
    { key: 'steps', name: T('Steps per topic', 'Stappen per onderwerp'), desc: T('How many comparisons in a row stay on one topic.', 'Hoeveel vergelijkingen achter elkaar over één onderwerp gaan.'), min: 1, max: 8, step: 1, def: 4, restart: true },
    { key: 'time', name: T('Seconds to answer', 'Seconden om te antwoorden'), desc: T('0: take your time.', '0: neem je tijd.'), min: 0, max: 20, step: 1, def: 0, restart: true },
  ];

  const css = `
  .hl { width: min(100%, 560px); display: flex; flex-direction: column; gap: 12px; align-items: stretch; }
  .hl-topic { text-align: center; font-size: 13px; font-weight: 750; color: var(--muted); text-transform: uppercase; letter-spacing: .06em; }
  .hl-pair { display: grid; grid-template-columns: 1fr auto 1fr; gap: 10px; align-items: stretch; }
  .hl-vs { align-self: center; width: 38px; height: 38px; border-radius: 50%; display: grid; place-items: center; font-weight: 850; font-size: 13px; background: var(--ink); color: var(--bg); }
  .hl-card { padding: 18px 14px; border-radius: 20px; background: var(--surface); border: 2px solid var(--ill-ink); box-shadow: 0 5px 0 var(--ill-shadow); display: flex; flex-direction: column; gap: 8px; align-items: center; justify-content: center; text-align: center; min-height: 168px; }
  .hl-card .nm { font-size: clamp(16px, 4.2vw, 20px); font-weight: 750; line-height: 1.2; text-wrap: balance; }
  .hl-card .val { font-size: clamp(22px, 6vw, 30px); font-weight: 850; letter-spacing: -.02em; font-variant-numeric: tabular-nums; }
  .hl-card .val small { font-size: 13px; font-weight: 650; color: var(--muted); margin-left: 4px; letter-spacing: 0; }
  .hl-card .q { font-size: 42px; font-weight: 850; color: var(--muted); }
  .hl-card.b { background: color-mix(in srgb, var(--c-trivia, #E0679A) 12%, var(--surface)); }
  .hl-card.ok { border-color: var(--p-green); box-shadow: 0 0 0 3px var(--p-green), 0 5px 0 var(--ill-shadow); }
  .hl-card.bad { border-color: var(--p-red); box-shadow: 0 0 0 3px var(--p-red), 0 5px 0 var(--ill-shadow); }
  .hl-card .val.in { animation: pop .3s var(--ease); }
  .hl-btns { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .hl-btns .btn { min-height: 58px; font-size: 17px; }
  .hl-btns .btn svg { width: 20px; height: 20px; }
  .hl-msg { text-align: center; min-height: 22px; font-weight: 700; }
  .hl-msg.ok { color: var(--p-green); } .hl-msg.bad { color: var(--p-red); }
  .hl-time { height: 6px; border-radius: 3px; background: var(--surface-2); overflow: hidden; }
  .hl-time i { display: block; height: 100%; background: var(--accent); transform-origin: left; }
  @media (max-width: 420px) { .hl-pair { grid-template-columns: 1fr; } .hl-vs { justify-self: center; } .hl-card { min-height: 120px; } }
  @media (prefers-reduced-motion: reduce) { .hl-card .val.in { animation: none; } }
  `;

  const arrow = (up) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (up ? '<path d="M12 19V5M5 12l7-7 7 7"/>' : '<path d="M12 5v14M5 12l7 7 7-7"/>') + '</svg>';

  App.register({
    id: 'higher-lower', name: T('Higher or Lower', 'Hoger of lager'), cat: 'trivia',
    by: 'IAMichan', added: '2026-12-11',
    desc: T('Is the Rhine longer than the Seine? Is a hippo heavier than a giraffe? Keep your streak going.', 'Is de Rijn langer dan de Seine? Is een nijlpaard zwaarder dan een giraf? Houd je reeks zo lang mogelijk vol.'),
    tags: 'higher lower hoger lager compare vergelijken trivia quiz streak reeks',
    data: ['facts'],
    daily: true,
    score: { unit: 'points', better: 'max' },
    icon: '<rect x="3" y="5" width="8" height="14" rx="2"/><rect x="13" y="5" width="8" height="14" rx="2"/><path d="M17 9.5v5M15 11.5l2-2 2 2"/><path d="M7 9.5v5M5 12.5l2 2 2-2"/>',
    help: T(
      `<p>On the left you see something with its number: a height, a length, a population. On the right something else, with its number hidden.</p>
      <ul><li>Is the hidden number <b>higher</b> or <b>lower</b>? Tap your answer, or use the arrow keys.</li>
      <li>Right: your streak grows and the right-hand one becomes the next one to beat.</li>
      <li>Wrong: the run is over. In the levels you sometimes get a few lives.</li></ul>
      <p>A few comparisons in a row are about the same topic, then it switches. Two things are only compared when they are clearly apart.</p>`,
      `<p>Links zie je iets met zijn getal: een hoogte, een lengte, een aantal inwoners. Rechts iets anders, met het getal verborgen.</p>
      <ul><li>Is het verborgen getal <b>hoger</b> of <b>lager</b>? Tik je antwoord, of gebruik de pijltjestoetsen.</li>
      <li>Goed: je reeks groeit en de rechter wordt de volgende om te verslaan.</li>
      <li>Fout: de reeks is voorbij. In de levels krijg je soms een paar levens.</li></ul>
      <p>Een paar vergelijkingen achter elkaar gaan over hetzelfde onderwerp, dan wisselt het. Twee dingen worden alleen vergeleken als ze duidelijk verschillen.</p>`),
    controls: [
      { keys: 'Up', pad: 'dpad', touch: T('Tap Higher', 'Tik op Hoger'), do: T('Higher', 'Hoger') },
      { keys: 'Down', pad: 'dpad', touch: T('Tap Lower', 'Tik op Lager'), do: T('Lower', 'Lager') },
      { keys: 'Enter', pad: 'A', do: T('Next', 'Volgende') },
    ],
    css,
    levels,
    tune: TUNE,
    achievements: [
      { id: 'ten', name: T('On a roll', 'Op dreef'), desc: T('Get 10 right in a row.', 'Heb er 10 op rij goed.'), icon: 'flame', test: (e) => !!(e.data && e.data.best >= 10) },
      { id: 'twenty', name: T('Know-it-all', 'Betweter'), desc: T('Get 20 right in a row.', 'Heb er 20 op rij goed.'), icon: 'crown', test: (e) => !!(e.data && e.data.best >= 20) },
      { id: 'topics', name: T('All-rounder', 'Allrounder'), desc: T('Answer right on five different topics in one run.', 'Antwoord goed over vijf verschillende onderwerpen in één reeks.'), icon: 'globe', test: (e) => !!(e.data && e.data.topics >= 5) },
    ],
    mount(root, ctx) {
      const { h } = ctx;
      const level = ctx.mode === 'level';
      const need = level ? +ctx.option('need', 5) : 0;
      const maxLives = level ? +ctx.option('lives', 3) : ctx.mode === 'daily' || ctx.mode === 'duel' ? 1 : ctx.tune('lives');
      const steps = level ? +ctx.option('steps', 4) : ctx.mode === 'daily' || ctx.mode === 'duel' ? 4 : ctx.tune('steps');
      const limit = level || ctx.mode === 'daily' || ctx.mode === 'duel' ? 0 : ctx.tune('time');
      const run = buildRun(ctx.rng, 60, steps);
      if (!run.length) { root.append(ctx.placeholder({ title: T('No questions found', 'Geen vragen gevonden'), text: T('The question file did not load. Try again.', 'Het vragenbestand is niet geladen. Probeer het opnieuw.') })); return; }

      let si = 0, right = 0, streak = 0, best = 0, lives = maxLives, lost = 0, busy = false, done = false, deadline = 0;
      const topics = new Set();
      const bar = ctx.bar([{ key: 'p', label: T('Right', 'Goed'), value: 0, hl: true }, { key: 's', label: T('Streak', 'Reeks'), value: 0 }, maxLives > 1 ? { key: 'l', label: T('Lives', 'Levens'), value: maxLives } : null]);
      const topic = h('div', { class: 'hl-topic' });
      const cardA = h('div', { class: 'hl-card' });
      const cardB = h('div', { class: 'hl-card b', 'aria-live': 'polite' });
      const msg = h('div', { class: 'hl-msg', 'aria-live': 'polite' });
      const up = h('button', { class: 'btn primary', 'aria-keyshortcuts': 'ArrowUp', onclick: () => answer(true), html: arrow(true) + '<span>' + T('Higher', 'Hoger') + '</span>' });
      const down = h('button', { class: 'btn primary', 'aria-keyshortcuts': 'ArrowDown', onclick: () => answer(false), html: arrow(false) + '<span>' + T('Lower', 'Lager') + '</span>' });
      const btns = h('div', { class: 'hl-btns' }, up, down);
      const timeEl = limit ? h('div', { class: 'hl-time', 'aria-hidden': 'true' }, h('i')) : null;
      root.append(bar, h('div', { class: 'hl' }, topic, h('div', { class: 'hl-pair' }, cardA, h('div', { class: 'hl-vs' }, T('vs', 'of')), cardB), timeEl, btns, msg));

      const G = () => groups()[run[si].g];
      const name = (it) => cap(nl() ? it[2] : it[1]);
      const val = (g, it, fresh) => h('div', { class: 'val' + (fresh ? ' in' : '') }, fmt(it[0], g.d), h('small', null, L2(g.u)));
      function show() {
        const s = run[si], g = G();
        topic.textContent = L2(g.name);
        cardA.className = 'hl-card';
        cardA.replaceChildren(h('div', { class: 'nm' }, name(s.a)), val(g, s.a));
        cardB.className = 'hl-card b';
        cardB.replaceChildren(h('div', { class: 'nm' }, name(s.b)), h('div', { class: 'q', 'aria-label': T('hidden', 'verborgen') }, '?'));
        cardB.setAttribute('aria-label', T(name(s.b) + ': higher or lower than ' + fmt(s.a[0], g.d) + ' ' + L2(g.u) + '?', name(s.b) + ': hoger of lager dan ' + fmt(s.a[0], g.d) + ' ' + L2(g.u) + '?'));
        up.disabled = down.disabled = false;
        msg.textContent = ''; msg.className = 'hl-msg';
        busy = false;
        if (limit) {
          deadline = Date.now() + limit * 1000;
          const bar2 = timeEl.firstChild;
          bar2.style.transition = 'none'; bar2.style.transform = 'scaleX(1)';
          void bar2.offsetWidth;
          bar2.style.transition = 'transform ' + limit + 's linear'; bar2.style.transform = 'scaleX(0)';
        }
      }
      if (limit) ctx.interval(() => { if (!busy && !done && deadline && Date.now() >= deadline) answer(null); }, 200);
      function answer(higher) {
        if (busy || done) return;
        busy = true;
        up.disabled = down.disabled = true;
        const s = run[si], g = G();
        const isHigher = s.b[0] > s.a[0];
        const ok = higher === isHigher;
        cardB.replaceChildren(h('div', { class: 'nm' }, name(s.b)), val(g, s.b, true));
        cardB.classList.add(ok ? 'ok' : 'bad');
        if (ok) {
          right++; streak++; best = Math.max(best, streak); topics.add(g.id);
          ctx.sfx.good();
          msg.textContent = streak >= 5 && streak % 5 === 0 ? T(streak + ' in a row!', streak + ' op rij!') : T('Right!', 'Goed!');
          msg.className = 'hl-msg ok';
        } else {
          streak = 0; lives--; lost++;
          ctx.sfx.bad(); ctx.vibrate(30);
          msg.textContent = higher === null ? T('Time\'s up!', 'De tijd is op!') : isHigher ? T('Wrong: it is higher.', 'Fout: het is hoger.') : T('Wrong: it is lower.', 'Fout: het is lager.');
          msg.className = 'hl-msg bad';
        }
        bar.set('p', right); bar.set('s', streak); bar.set('l', lives);
        const over = lives <= 0 || (level && right >= need) || si + 1 >= run.length;
        ctx.timeout(() => {
          if (over) return end();
          si++;
          show();
        }, App.reducedMotion() ? 700 : ok ? 1100 : 1700);
      }
      function end() {
        if (done) return;
        done = true;
        const data = { best, lost, topics: topics.size };
        const title = level ? (right >= need ? T('Level complete', 'Level gehaald') : T('So close', 'Net niet')) : right >= 20 ? T('Know-it-all!', 'Betweter!') : right >= 10 ? T('On a roll', 'Op dreef') : right >= 5 ? T('Well done', 'Goed gedaan') : T('Better luck next time', 'Volgende keer beter');
        ctx.finish({ win: level ? right >= need : right >= 5, score: right, data, title,
          text: T(right + (right === 1 ? ' right answer' : ' right answers') + ', longest streak ' + best + '.', right + ' goed, langste reeks ' + best + '.'),
          stats: [[T('Right', 'Goed'), right], [T('Longest streak', 'Langste reeks'), best], [T('Topics', 'Onderwerpen'), topics.size]] });
      }
      ctx.input.on('up', () => answer(true));
      ctx.input.on('down', () => answer(false));
      show();
    },
  });
})();
