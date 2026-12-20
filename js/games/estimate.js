/* Estimate (Schatting): every question has a number as its answer. Nobody knows exactly how high the Matterhorn is,
   so you guess, and the closer you are, the more points you get (up to 100 a question). Alone, in the daily
   challenge, in duels and races, or with 2 to 8 players around one device who each guess in secret.

   Questions come from js/data/facts.js (App.DATA.facts): the groups (heights, lengths, populations…), the years and
   the loose facts. Points: a year loses 100 / yearTol points per year off; a number loses points by how many times too
   big or too small the guess is (a factor `factor` off is 0). Within 2% (or the exact year) is "spot on". */
(function () {
  const T = App.T;
  const nl = () => App.lang === 'nl';
  const L2 = (pair) => (nl() ? pair[1] : pair[0]);
  const facts = () => (App.DATA && App.DATA.facts) || { groups: [], years: [], misc: [] };
  const fmt = (v) => Number(v).toLocaleString(App.locale, { maximumFractionDigits: 3 });
  /** A typed number: Dutch writes 8.849 or 8849 for eight thousand and 42,2 for a decimal; English 8,849 and 42.2. */
  function parseNum(s) {
    s = String(s || '').trim().replace(/\s/g, '');
    if (!s) return NaN;
    s = nl() ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    return /^-?\d*\.?\d+$/.test(s) ? parseFloat(s) : NaN;
  }

  const THEMES = {
    mix: { groups: null, years: true, misc: true },
    years: { groups: [], years: true, misc: false },
    earth: { groups: ['mountains', 'buildings', 'rivers', 'people', 'area'], years: false, misc: false },
    sky: { groups: ['planets', 'orbits'], years: false, misc: false },
    life: { groups: ['animals'], years: false, misc: true },
  };
  const THEME_TXT = { mix: T('Mixed', 'Gemengd'), years: T('Years', 'Jaartallen'), earth: T('Our world', 'Onze wereld'), sky: T('Space', 'Ruimte'), life: T('Life and numbers', 'Leven en getallen') };

  /** The questions of a round: { q, a, unit, year, cat } with no more than two from one group. */
  function buildRound(rng, theme, n) {
    const F = facts(), th = THEMES[theme] || THEMES.mix, pool = [];
    for (const g of F.groups) {
      if (th.groups && !th.groups.includes(g.id)) continue;
      for (const it of g.items) pool.push({ q: L2(g.q).replace('{x}', nl() ? it[2] : it[1]), a: it[0], unit: L2(g.u), year: false, cat: g.id });
    }
    if (th.years) for (const y of F.years) pool.push({ q: nl() ? y[2] : y[1], a: y[0], unit: '', year: true, cat: 'years' });
    if (th.misc) for (const m of F.misc) pool.push({ q: nl() ? m[2] : m[1], a: m[0], unit: nl() ? m[4] : m[3], year: false, cat: 'misc' });
    rng.shuffle(pool);
    const out = [], per = {};
    const cap = theme === 'mix' ? (n > 10 ? 4 : 2) : n;
    for (const p of pool) {
      if (out.length >= n) break;
      if ((per[p.cat] || 0) >= cap && p.cat !== 'years') continue;
      if (p.cat === 'years' && theme === 'mix' && (per.years || 0) >= Math.ceil(n * 0.35)) continue;
      per[p.cat] = (per[p.cat] || 0) + 1;
      out.push(p);
    }
    // a small pool (or a strict cap): top up with whatever is left
    for (const p of pool) { if (out.length >= n) break; if (!out.includes(p)) out.push(p); }
    return out;
  }
  /** Points for a guess (0-100) and whether it is spot on. */
  function points(q, g, yearTol, factor) {
    if (!Number.isFinite(g)) return { p: 0, spot: false };
    if (q.year) {
      const d = Math.abs(Math.round(g) - q.a);
      return { p: Math.max(0, Math.round(100 - (d * 100) / yearTol)), spot: d === 0 };
    }
    if (g <= 0) return { p: 0, spot: false };
    const off = Math.abs(Math.log(g / q.a));
    if (off <= Math.log(1.02)) return { p: 100, spot: true };
    return { p: Math.max(0, Math.round(100 * (1 - off / Math.log(factor)))), spot: false };
  }

  /* ---------- levels ---------- */
  // [theme, questions, points needed]
  const LV = [
    ['mix', 5, 200], ['years', 5, 250], ['earth', 5, 220], ['sky', 5, 200], ['life', 5, 220], ['mix', 6, 300],
    ['years', 6, 330], ['earth', 6, 300], ['sky', 6, 300], ['life', 6, 300], ['mix', 8, 420], ['years', 8, 450],
    ['earth', 8, 430], ['sky', 8, 420], ['life', 8, 430], ['mix', 10, 550], ['years', 10, 600], ['earth', 10, 560],
    ['sky', 8, 480], ['life', 10, 560], ['mix', 10, 620], ['years', 10, 680], ['earth', 10, 640], ['mix', 12, 760],
    ['years', 12, 820], ['life', 12, 780], ['mix', 12, 820], ['earth', 12, 800], ['years', 15, 1050], ['mix', 15, 1050],
  ];
  const levels = {
    count: LV.length,
    worlds: [[T('First guesses', 'Eerste gokjes'), 1], [T('Good judge', 'Goed geschat'), 11], [T('Expert estimator', 'Schatmeester'), 21]],
    get(n) {
      const [theme, count, need] = LV[Math.max(0, Math.min(LV.length - 1, n - 1))];
      return {
        options: { theme, count },
        goal: T('Score ' + need + ' points in ' + count + ' questions (' + THEME_TXT[theme] + ')', 'Haal ' + need + ' punten in ' + count + ' vragen (' + THEME_TXT[theme] + ')'),
        pass: (r) => r.score >= need,
        stars: [need, Math.round(need + (count * 100 - need) * 0.3), Math.round(need + (count * 100 - need) * 0.55)],
      };
    },
  };

  const TUNE = [
    { key: 'count', name: T('Questions', 'Vragen'), desc: T('Questions in a round.', 'Vragen per ronde.'), min: 5, max: 20, step: 1, def: 10, restart: true },
    { key: 'yearTol', name: T('Year margin', 'Marge jaartallen'), desc: T('How many years off scores nothing.', 'Hoeveel jaar ernaast niets meer oplevert.'), min: 10, max: 100, step: 5, def: 25 },
    { key: 'factor', name: T('Number margin', 'Marge getallen'), desc: T('How many times too big or too small scores nothing.', 'Hoeveel keer te groot of te klein niets meer oplevert.'), min: 2, max: 10, step: 0.5, def: 4, fmt: (v) => '×' + v },
  ];

  const css = `
  .es { width: min(100%, 560px); display: flex; flex-direction: column; gap: 14px; align-items: stretch; }
  .es-card { position: relative; min-width: 0; padding: 22px 20px 20px; border-radius: 20px; background: var(--surface); border: 2px solid var(--ill-ink); box-shadow: 0 5px 0 var(--ill-shadow); display: flex; flex-direction: column; gap: 14px; }
  .es-chip { align-self: flex-start; font-size: 12px; font-weight: 750; padding: 3px 10px; border-radius: 99px; background: color-mix(in srgb, var(--c-trivia, #E0679A) 20%, var(--surface-2)); color: var(--ink); border: 1.5px solid var(--ill-ink); }
  .es-q { font-size: clamp(19px, 4.6vw, 24px); font-weight: 750; line-height: 1.25; letter-spacing: -.015em; margin: 0; text-wrap: balance; }
  .es-in { display: flex; gap: 8px; align-items: stretch; }
  .es-in label { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; padding: 0 14px; border-radius: 14px; border: 2px solid var(--ill-ink); background: var(--bg); min-height: 54px; }
  .es-in input { flex: 1; min-width: 0; width: 0; border: 0; background: none; font: inherit; font-size: 22px; font-weight: 750; color: var(--ink); font-variant-numeric: tabular-nums; outline: none; }
  .es-in label:focus-within { box-shadow: 0 0 0 3px var(--focus, var(--accent)); }
  .es-in .u { color: var(--muted); font-weight: 650; white-space: nowrap; }
  .es-in .btn { min-height: 54px; }
  .es-res { display: flex; flex-direction: column; gap: 10px; }
  .es-ans { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; }
  .es-ans b { font-size: 28px; letter-spacing: -.02em; font-variant-numeric: tabular-nums; }
  .es-ans span { color: var(--muted); }
  .es-pts { margin-left: auto; font-size: 22px; font-weight: 850; padding: 2px 12px; border-radius: 12px; background: var(--p-yellow); color: var(--ill-ink); border: 2px solid var(--ill-ink); font-variant-numeric: tabular-nums; }
  .es-pts.zero { background: var(--surface-2); color: var(--muted); }
  .es-gauge { position: relative; height: 38px; border-radius: 12px; background: var(--surface-2); border: 1.5px solid var(--line); overflow: hidden; }
  .es-gauge .zone { position: absolute; top: 0; bottom: 0; background: color-mix(in srgb, var(--p-green) 22%, transparent); }
  .es-gauge .mk { position: absolute; top: 4px; bottom: 4px; width: 0; }
  .es-gauge .mk::before { content: ""; position: absolute; top: 0; bottom: 0; left: -2px; width: 4px; border-radius: 2px; background: var(--c, var(--ink)); }
  .es-gauge .mk i { position: absolute; top: 50%; left: 6px; transform: translateY(-50%); font-style: normal; font-size: 11.5px; font-weight: 750; white-space: nowrap; color: var(--ink); }
  .es-gauge .mk.flip i { left: auto; right: 6px; }
  .es-gauge .mk.ans { --c: var(--p-green); }
  .es-list { display: flex; flex-direction: column; gap: 6px; }
  .es-row { display: grid; grid-template-columns: auto 1fr auto auto; align-items: center; gap: 10px; padding: 7px 10px; border-radius: 12px; background: var(--surface-2); }
  .es-row .av { width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; background: color-mix(in srgb, var(--pc) 22%, var(--surface)); box-shadow: 0 0 0 2px var(--pc); font-size: 15px; }
  .es-row .g { color: var(--muted); font-variant-numeric: tabular-nums; }
  .es-row b { font-variant-numeric: tabular-nums; min-width: 42px; text-align: right; }
  .es-cover { display: flex; flex-direction: column; align-items: center; gap: 10px; text-align: center; padding: 26px 16px; }
  .es-cover .av { width: 56px; height: 56px; border-radius: 50%; display: grid; place-items: center; font-size: 28px; background: color-mix(in srgb, var(--pc) 18%, var(--surface-2)); box-shadow: 0 0 0 3px var(--pc); }
  .es-cover h3 { margin: 0; font-size: 19px; }
  .es-cover p { margin: 0; color: var(--muted); }
  .es-spot { font-weight: 800; color: var(--accent); }
  `;

  App.register({
    id: 'estimate', name: T('Estimate', 'Schatting'), cat: 'trivia',
    by: 'IAMichan', added: '2026-12-11',
    desc: T('How high is the Matterhorn? Nobody knows exactly: guess, and the closer you get, the more points you score.', 'Hoe hoog is de Matterhorn? Niemand weet het precies: schat, en hoe dichterbij, hoe meer punten.'),
    tags: 'estimate schatten schatting guess gokken getallen numbers trivia quiz jaartallen wits and wagers',
    data: ['facts'],
    daily: true,
    score: { unit: 'points', better: 'max' },
    players: { min: 1, max: 8 },
    icon: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8" fill="currentColor"/><path d="M18 6l-4.6 4.6M18 6V3.5M18 6h2.5"/>',
    help: T(
      `<p>Every question has a number as its answer: a height, a length, a population or a year. You probably don't know it exactly, so you <b>estimate</b>.</p>
      <h3>Points</h3><ul>
      <li>Up to 100 points a question: the closer, the more.</li>
      <li>Numbers count by how many times too big or too small you are: half or double still scores, four times off scores nothing.</li>
      <li>Years count by how many years off you are: 25 years off scores nothing.</li>
      <li>Within 2% (or the exact year) is <b>spot on</b>.</li></ul>
      <h3>Together</h3><p>With 2 to 8 players on one device everyone guesses in turn, in secret. Then you see all the guesses and who was closest.</p>`,
      `<p>Elke vraag heeft een getal als antwoord: een hoogte, een lengte, een aantal inwoners of een jaartal. Je weet het waarschijnlijk niet precies, dus je <b>schat</b>.</p>
      <h3>Punten</h3><ul>
      <li>Tot 100 punten per vraag: hoe dichterbij, hoe meer.</li>
      <li>Getallen tellen naar hoeveel keer te groot of te klein je zit: de helft of het dubbele levert nog wat op, vier keer ernaast niets.</li>
      <li>Jaartallen tellen naar hoeveel jaar je ernaast zit: 25 jaar ernaast levert niets op.</li>
      <li>Binnen 2% (of precies het jaar) is <b>raak</b>.</li></ul>
      <h3>Samen</h3><p>Met 2 tot 8 spelers op één toestel schat iedereen om de beurt, in het geheim. Daarna zie je alle schattingen en wie er het dichtst bij zat.</p>`),
    controls: [
      { keys: 'Digits', touch: T('Tap the box and type', 'Tik op het vak en typ'), do: T('Type your estimate', 'Typ je schatting') },
      { keys: 'Enter', pad: 'A', touch: T('Tap Guess or Next question', 'Tik op Schatten of Volgende vraag'), do: T('Guess, next question', 'Schatten, volgende vraag') },
    ],
    css,
    levels,
    tune: TUNE,
    achievements: [
      { id: 'spot', name: T('Spot on', 'Raak'), desc: T('Estimate a number within 2%.', 'Schat een getal binnen 2%.'), icon: 'starFill', test: (e) => !!(e.data && e.data.spotNum > 0) },
      { id: 'year', name: T('Living calendar', 'Wandelende kalender'), desc: T('Name three years exactly in one round.', 'Noem in één ronde drie jaartallen precies.'), icon: 'clock', test: (e) => !!(e.data && e.data.spotYear >= 3) },
      { id: 'sharp', name: T('Sharp eye', 'Scherp oog'), desc: T('Score 800 points or more in a round of 10.', 'Haal 800 punten of meer in een ronde van 10.'), icon: 'crown', test: (e) => !!(e.data && e.data.count === 10 && e.score >= 800) },
      { id: 'never0', name: T('Always close', 'Altijd in de buurt'), desc: T('Score points on every question of a round of 10.', 'Haal punten bij elke vraag van een ronde van 10.'), icon: 'medal', test: (e) => !!(e.data && e.data.count === 10 && e.data.zeros === 0) },
    ],
    mount(root, ctx) {
      const { h } = ctx;
      const local = ctx.mode === 'local' && ctx.players && ctx.players.length >= 2;
      const players = local ? ctx.players : [{ name: App.profile.active().name, avatar: App.profile.active().avatar, color: App.profile.active().color }];
      const level = ctx.mode === 'level';
      const theme = level ? ctx.option('theme', 'mix') : 'mix';
      const count = level ? +ctx.option('count', 10) : ctx.mode === 'daily' || ctx.mode === 'duel' ? 10 : ctx.tune('count');
      const qs = buildRound(ctx.rng, theme, count);
      if (!qs.length) { root.append(ctx.placeholder({ title: T('No questions found', 'Geen vragen gevonden'), text: T('The question file did not load. Try again.', 'Het vragenbestand is niet geladen. Probeer het opnieuw.') })); return; }

      const score = players.map(() => 0), spotNum = players.map(() => 0), spotYear = players.map(() => 0), zeros = players.map(() => 0);
      let qi = 0, pi = 0, guesses = [], finished = false;
      const bar = ctx.bar([{ key: 'q', label: T('Question', 'Vraag'), value: '1/' + qs.length }, { key: 'p', label: local ? T('Leader', 'Koploper') : T('Points', 'Punten'), value: local ? '–' : 0, hl: !local }]);
      const box = h('div', { class: 'es' });
      root.append(bar, box);

      const avatar = (p) => (App.profile.art && App.profile.art(p.avatar)) || p.avatar || (p.name || '?').charAt(0);
      const chip = (q) => h('span', { class: 'es-chip' }, q.year ? T('Which year?', 'Welk jaar?') : q.unit ? T('Answer in ', 'Antwoord in ') + q.unit : T('A number', 'Een getal'));

      function ask() {
        const q = qs[qi];
        bar.set('q', (qi + 1) + '/' + qs.length);
        if (local) {
          // hand the device to the next player before showing the question
          const p = players[pi];
          const go = h('button', { class: 'btn primary', onclick: () => input(q) }, T('I\'m ready', 'Ik ben er klaar voor'));
          box.replaceChildren(h('div', { class: 'es-card es-cover', style: { '--pc': p.color || 'var(--accent)' } },
            h('div', { class: 'av' }, avatar(p)), h('h3', null, T(p.name + '\'s turn', p.name + ' is aan de beurt')),
            h('p', null, pi === 0 ? T('Question ' + (qi + 1) + ' of ' + qs.length + '. The others look away.', 'Vraag ' + (qi + 1) + ' van ' + qs.length + '. De anderen kijken even weg.') : T('Your guess stays secret until everyone has guessed.', 'Je schatting blijft geheim tot iedereen heeft geschat.')), go));
          setTimeout(() => go.focus({ preventScroll: true }), 30);
          return;
        }
        input(q);
      }
      function input(q) {
        const field = h('input', { type: 'text', inputmode: q.year || Number.isInteger(q.a) ? 'numeric' : 'decimal', autocomplete: 'off', enterkeyhint: 'done', 'aria-label': T('Your estimate', 'Jouw schatting'), placeholder: q.year ? T('year', 'jaar') : '0' });
        const send = h('button', { class: 'btn primary', type: 'submit' }, T('Guess', 'Schatten'));
        const form = h('form', { class: 'es-in', onsubmit: (e) => { e.preventDefault(); const g = parseNum(field.value); if (!Number.isFinite(g)) { ctx.sfx.bad(); field.focus(); ctx.toast(T('Type a number', 'Typ een getal')); return; } guess(q, g); } },
          h('label', null, field, q.unit ? h('span', { class: 'u' }, q.unit) : null), send);
        box.replaceChildren(h('div', { class: 'es-card' }, chip(q), h('p', { class: 'es-q' }, q.q), form));
        setTimeout(() => field.focus({ preventScroll: true }), 30);
      }
      function guess(q, g) {
        guesses[pi] = g;
        ctx.sfx.tap();
        if (local && pi < players.length - 1) { pi++; ask(); return; }
        reveal(q);
      }
      /** Where a value sits on a log scale around the answer (0..1), for the gauge. */
      function gaugePos(q, v) {
        if (q.year) return Math.max(0.02, Math.min(0.98, 0.5 + (v - q.a) / (ctx.tune('yearTol') * 2.4)));
        if (!(v > 0)) return 0.02;
        return Math.max(0.02, Math.min(0.98, 0.5 + Math.log(v / q.a) / (Math.log(ctx.tune('factor')) * 2.4)));
      }
      function reveal(q) {
        const res = players.map((_, i) => points(q, guesses[i], ctx.tune('yearTol'), ctx.tune('factor')));
        res.forEach((r, i) => { score[i] += r.p; if (r.spot) { if (q.year) spotYear[i]++; else spotNum[i]++; } if (!r.p) zeros[i]++; });
        if (!local) { bar.set('p', score[0]); ctx.live(score[0]); }
        else { const lead = score.indexOf(Math.max(...score)); bar.set('p', players[lead].name + ' ' + score[lead]); }
        const best = Math.max(...res.map((r) => r.p));
        if (best >= 90) ctx.sfx.good(); else if (best === 0) ctx.sfx.bad(); else ctx.sfx.tap();
        const ans = q.year ? String(q.a) : fmt(q.a) + (q.unit ? ' ' + q.unit : '');
        const zone = 0.5 - 0.5 / 2.4; // the green band: half the points or more
        const gauge = h('div', { class: 'es-gauge', 'aria-hidden': 'true' }, h('div', { class: 'zone', style: { left: zone * 100 + '%', right: zone * 100 + '%' } }),
          h('div', { class: 'mk ans', style: { left: '50%' } }, h('i', null, T('answer', 'antwoord'))),
          players.map((p, i) => { const x = gaugePos(q, guesses[i]); return h('div', { class: 'mk' + (x > 0.7 ? ' flip' : ''), style: { left: x * 100 + '%', '--c': local ? p.color : 'var(--accent)' } }, local ? null : h('i', null, T('you', 'jij'))); }));
        const next = h('button', { class: 'btn primary', onclick: () => { qi++; pi = 0; guesses = []; if (qi >= qs.length) end(); else ask(); } }, qi + 1 >= qs.length ? T('See the result', 'Bekijk de uitslag') : T('Next question', 'Volgende vraag'));
        let body;
        if (!local) {
          const r = res[0];
          body = h('div', { class: 'es-res' },
            h('div', { class: 'es-ans' }, h('b', null, ans), h('span', null, T('you: ', 'jij: ') + (q.year ? String(Math.round(guesses[0])) : fmt(guesses[0]))), h('span', { class: 'es-pts' + (r.p ? '' : ' zero') }, '+' + r.p)),
            r.spot ? h('div', { class: 'es-spot' }, T('Spot on!', 'Raak!')) : null, gauge);
        } else {
          const order = players.map((_, i) => i).sort((a, b) => res[b].p - res[a].p);
          body = h('div', { class: 'es-res' }, h('div', { class: 'es-ans' }, h('b', null, ans)), gauge,
            h('div', { class: 'es-list' }, order.map((i) => h('div', { class: 'es-row', style: { '--pc': players[i].color || 'var(--accent)' } },
              h('span', { class: 'av' }, avatar(players[i])), h('span', null, players[i].name, res[i].spot ? h('span', { class: 'es-spot' }, ' · ' + T('spot on', 'raak')) : null),
              h('span', { class: 'g' }, q.year ? String(Math.round(guesses[i])) : fmt(guesses[i])), h('b', null, '+' + res[i].p)))));
        }
        box.replaceChildren(h('div', { class: 'es-card' }, chip(q), h('p', { class: 'es-q' }, q.q), body, next));
        setTimeout(() => next.focus({ preventScroll: true }), 30);
      }
      function end() {
        if (finished) return;
        finished = true;
        const data = { count: qs.length, theme, spotNum: spotNum[0], spotYear: spotYear[0], zeros: zeros[0] };
        if (!local) {
          const pts = score[0], max = qs.length * 100;
          const title = pts >= max * 0.8 ? T('Sharp estimate!', 'Scherp geschat!') : pts >= max * 0.55 ? T('Well estimated', 'Goed geschat') : pts >= max * 0.3 ? T('Not bad', 'Niet slecht') : T('Way off', 'Er flink naast');
          ctx.finish({ win: pts >= max * 0.4, score: pts, data, title, text: T(pts + ' of ' + max + ' points.', pts + ' van de ' + max + ' punten.'),
            stats: [[T('Points', 'Punten'), pts], [T('Spot on', 'Raak'), spotNum[0] + spotYear[0]], [T('Questions', 'Vragen'), qs.length]] });
          return;
        }
        const ranking = players.map((_, i) => i).sort((a, b) => score[b] - score[a]);
        const top = score[ranking[0]], tied = ranking.filter((i) => score[i] === top);
        const winner = tied.length > 1 ? -1 : ranking[0];
        ctx.finish({
          win: true, winner, ranking, points: score.slice(), score: top,
          title: winner < 0 ? T('Draw', 'Gelijkspel') : T(players[winner].name + ' wins', players[winner].name + ' wint'),
          text: winner < 0 ? T(tied.map((i) => players[i].name).join(' and ') + ' share first place.', tied.map((i) => players[i].name).join(' en ') + ' delen de eerste plaats.') : T('The best estimator, with ' + top + ' points.', 'De beste schatter, met ' + top + ' punten.'),
          stats: ranking.map((i) => [players[i].name, score[i]]),
        });
      }
      ask();
    },
  });
})();
