/* Timeline (Tijdlijn): put events in order without seeing their years. One card lies on the table with its year; you
   draw the next event and tap where it goes in the line. Right: it stays. Wrong: it slides to its real place and you
   lose a life. How long can you keep the line going? Alone (with the daily challenge, duels and races), or 2 to 6
   players around one device who take turns on one shared line, a point for every card placed right.

   Events come from js/data/facts.js (App.DATA.facts.years). A place is right when the year lies between the
   neighbours' years, ends included (two events in the same year may go either way round). */
(function () {
  const T = App.T;
  const events = () => ((App.DATA && App.DATA.facts && App.DATA.facts.years) || []).map((e) => ({ y: e[0], t: App.lang === 'nl' ? e[2] : e[1] }));

  /* ---------- levels ---------- */
  // [cards to place right, lives, era: 'all' | 'old' (before 1900) | 'new' (from 1900)]
  const LV = [
    [3, 3, 'all'], [4, 3, 'new'], [4, 3, 'old'], [5, 3, 'all'], [6, 3, 'new'], [6, 3, 'old'], [7, 3, 'all'], [8, 3, 'new'],
    [5, 2, 'all'], [8, 3, 'all'], [6, 2, 'new'], [9, 3, 'all'], [7, 2, 'old'], [10, 3, 'all'], [8, 2, 'new'], [11, 3, 'all'],
    [6, 1, 'all'], [12, 3, 'all'], [10, 2, 'all'], [13, 3, 'all'], [8, 1, 'new'], [14, 3, 'all'], [12, 2, 'all'], [16, 3, 'all'],
    [10, 1, 'all'], [18, 3, 'all'], [14, 2, 'all'], [20, 3, 'all'], [12, 1, 'all'], [24, 3, 'all'],
  ];
  const ERA_TXT = { all: '', old: T(' before 1900', ' van voor 1900'), new: T(' from 1900 on', ' vanaf 1900') };
  const livesTxt = (n) => (n === 1 ? T('1 life', '1 leven') : T(n + ' lives', n + ' levens'));
  const levels = {
    count: LV.length,
    worlds: [[T('Leafing through history', 'Bladeren door de geschiedenis'), 1], [T('History buff', 'Geschiedenisfan'), 11], [T('Time traveller', 'Tijdreiziger'), 21]],
    get: (n) => tlLevel(LV[Math.max(0, Math.min(LV.length - 1, n - 1))]),
    // endless: 3, 2 or 1 lives in turn, and every ring more events; the deck holds 54, so the line stays below 44
    endless(k) {
      const lives = App.levels.cycle(k, [3, 2, 1]), top = { 3: [24, 44], 2: [16, 38], 1: [12, 32] }[lives];
      return tlLevel([Math.round(App.levels.grow(k, top[0], top[1], 25)), lives, 'all']);
    },
  };
  function tlLevel([need, lives, era]) {
    return {
      options: { need, lives, era },
      goal: T('Place ' + need + ' events right with ' + livesTxt(lives) + ERA_TXT[era], 'Leg ' + need + ' gebeurtenissen goed met ' + livesTxt(lives) + ERA_TXT[era]),
      pass: (r) => r.score >= need,
      stars: (r) => (r.score < need ? 0 : r.data && r.data.lost === 0 ? 3 : r.data && r.data.lost < lives - 1 ? 2 : 1),
      starsText: T('Three stars: no mistakes.', 'Drie sterren: zonder fouten.'),
    };
  }

  const TUNE = [
    { key: 'lives', name: T('Lives', 'Levens'), desc: T('Mistakes you may make before the line breaks.', 'Fouten die je mag maken voor de tijdlijn breekt.'), min: 1, max: 6, step: 1, def: 3, restart: true },
    { key: 'start', name: T('Cards on the table', 'Kaarten op tafel'), desc: T('Events that lie open at the start.', 'Gebeurtenissen die aan het begin al open liggen.'), min: 1, max: 4, step: 1, def: 1, restart: true },
    { key: 'turns', name: T('Turns together', 'Beurten samen'), desc: T('Cards per player when you play together.', 'Kaarten per speler als je samen speelt.'), min: 3, max: 12, step: 1, def: 6, restart: true },
  ];

  const css = `
  .tl { width: min(100%, 560px); display: flex; flex-direction: column; gap: 12px; }
  .tl-hand { position: sticky; top: 6px; z-index: 3; padding: 14px 16px; border-radius: 18px; background: var(--surface); border: 2px solid var(--ill-ink); box-shadow: 0 5px 0 var(--ill-shadow); display: flex; gap: 12px; align-items: center; }
  .tl-hand .who { font-size: 12px; font-weight: 750; color: var(--muted); }
  .tl-hand p { margin: 2px 0 0; font-size: 17px; font-weight: 750; line-height: 1.25; text-wrap: balance; }
  .tl-hand .yr { flex: none; width: 64px; height: 64px; border-radius: 14px; display: grid; place-items: center; font-size: 22px; font-weight: 850; background: var(--p-yellow); color: var(--ill-ink); border: 2px solid var(--ill-ink); box-shadow: 0 3px 0 rgba(35,31,42,.25); }
  .tl-hand .yr.q { font-size: 30px; }
  .tl-line { position: relative; display: flex; flex-direction: column; padding-left: 26px; }
  .tl-line::before { content: ""; position: absolute; left: 10px; top: 6px; bottom: 6px; width: 4px; border-radius: 2px; background: var(--line-2); }
  .tl-ev { position: relative; display: flex; align-items: center; gap: 12px; padding: 10px 12px; border-radius: 14px; background: var(--surface); border: 1.5px solid var(--line); }
  .tl-ev::before { content: ""; position: absolute; left: -22px; top: 50%; width: 12px; height: 12px; margin-top: -6px; border-radius: 50%; background: var(--surface); border: 3px solid var(--ink); }
  .tl-ev b { flex: none; min-width: 52px; font-size: 17px; font-variant-numeric: tabular-nums; }
  .tl-ev span { font-size: 14.5px; line-height: 1.3; }
  .tl-ev.ok { border-color: var(--p-green); animation: pop .3s var(--ease); }
  .tl-ev.ok::before { border-color: var(--p-green); background: var(--p-green); }
  .tl-ev.bad { border-color: var(--p-red); animation: tlShake .4s; }
  .tl-ev.bad::before { border-color: var(--p-red); background: var(--p-red); }
  .tl-ev .mark { margin-left: auto; flex: none; font-weight: 800; font-size: 13px; }
  .tl-ev.ok .mark { color: var(--p-green); } .tl-ev.bad .mark { color: var(--p-red); }
  .tl-gap { position: relative; height: 12px; border: 0; background: none; padding: 0; margin: 0; cursor: default; }
  .tl-line.placing .tl-gap { height: 40px; cursor: pointer; }
  .tl-line.placing .tl-gap::after { content: attr(data-label); position: absolute; inset: 5px 0; border-radius: 12px; border: 2px dashed var(--line-2); display: grid; place-items: center; font-size: 12.5px; font-weight: 700; color: var(--muted); transition: background .15s, border-color .15s; }
  .tl-line.placing .tl-gap:hover::after, .tl-line.placing .tl-gap:focus-visible::after { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 10%, transparent); color: var(--ink); }
  .tl-lives { display: inline-flex; gap: 3px; }
  .tl-lives i { width: 14px; height: 14px; border-radius: 50%; background: var(--p-red); border: 2px solid var(--ill-ink); }
  .tl-lives i.off { background: var(--surface-2); border-color: var(--line-2); }
  .tl-score { display: flex; flex-wrap: wrap; gap: 6px; }
  .tl-score span { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 99px; background: var(--surface-2); font-size: 13px; font-weight: 650; }
  .tl-score span.now { box-shadow: 0 0 0 2px var(--pc, var(--accent)); background: var(--surface); }
  .tl-next { display: flex; justify-content: center; }
  @keyframes tlShake { 0%,100% { translate: 0 0; } 25%,75% { translate: -5px 0; } 50% { translate: 5px 0; } }
  @media (prefers-reduced-motion: reduce) { .tl-ev.ok, .tl-ev.bad { animation: none; } }
  `;

  App.register({
    id: 'timeline', name: T('Timeline', 'Tijdlijn'), cat: 'trivia',
    by: 'IAMichan', added: '2026-12-11',
    desc: T('Which came first? Put moon landings, inventions and kings in order without seeing the years.', 'Wat was er eerst? Leg maanlandingen, uitvindingen en koningen op volgorde zonder de jaartallen te zien.'),
    tags: 'timeline tijdlijn geschiedenis history jaartallen years order volgorde trivia',
    data: ['facts'],
    daily: true,
    score: { unit: 'points', better: 'max' },
    players: { min: 1, max: 6 },
    icon: '<path d="M4 12h16"/><circle cx="6" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="18" cy="12" r="2"/><rect x="3.5" y="3.5" width="5" height="5" rx="1"/><rect x="15.5" y="15.5" width="5" height="5" rx="1"/><path d="M9.5 18h3"/>',
    help: T(
      `<p>Put events in the right order, without seeing their years.</p>
      <ul><li>One event lies on the table with its year.</li>
      <li>You get a new event at the top. Tap the place in the line where it belongs: before, between or after the others.</li>
      <li>Right: it stays and you score a point. Wrong: it slides to where it belongs and you lose a life.</li>
      <li>The more cards on the table, the harder it gets. How far can you go?</li></ul>
      <h3>Together</h3><p>With 2 to 6 players on one device you take turns on one shared line. Every card placed right is a point; the most points win.</p>`,
      `<p>Leg gebeurtenissen op de goede volgorde, zonder hun jaartal te zien.</p>
      <ul><li>Eén gebeurtenis ligt met jaartal op tafel.</li>
      <li>Bovenaan krijg je een nieuwe gebeurtenis. Tik de plek in de tijdlijn waar hij hoort: ervoor, ertussen of erna.</li>
      <li>Goed: hij blijft liggen en je krijgt een punt. Fout: hij schuift naar zijn echte plek en je verliest een leven.</li>
      <li>Hoe meer kaarten op tafel, hoe moeilijker het wordt. Hoe ver kom jij?</li></ul>
      <h3>Samen</h3><p>Met 2 tot 6 spelers op één toestel leggen jullie om de beurt op één gedeelde tijdlijn. Elke goed gelegde kaart is een punt; de meeste punten winnen.</p>`),
    controls: [
      { keys: ['Arrows', 'Tab'], pad: 'dpad', do: T('Choose a place', 'Kies een plek') },
      { keys: 'Enter', pad: 'A', touch: T('Tap the place where it belongs', 'Tik op de plek waar hij hoort'), do: T('Place the card here', 'Leg de kaart hier') },
    ],
    css,
    levels,
    tune: TUNE,
    achievements: [
      { id: 'ten', name: T('History buff', 'Geschiedenisfan'), desc: T('Place 10 events right in one game.', 'Leg 10 gebeurtenissen goed in één spel.'), icon: 'medal', test: (e) => !!(e.data && e.data.solo && e.score >= 10) },
      { id: 'twenty', name: T('Time traveller', 'Tijdreiziger'), desc: T('Place 20 events right in one game.', 'Leg 20 gebeurtenissen goed in één spel.'), icon: 'crown', test: (e) => !!(e.data && e.data.solo && e.score >= 20) },
      { id: 'clean', name: T('Flawless', 'Foutloos'), desc: T('Place 8 events right without a single mistake.', 'Leg 8 gebeurtenissen goed zonder één fout.'), icon: 'starFill', test: (e) => !!(e.data && e.data.solo && e.data.firstMiss >= 8) },
      { id: 'tight', name: T('Tight fit', 'Precies passend'), desc: T('Place an event between two cards less than 5 years apart.', 'Leg een gebeurtenis tussen twee kaarten die minder dan 5 jaar uit elkaar liggen.'), icon: 'bolt', test: (e) => !!(e.data && e.data.tight) },
    ],
    mount(root, ctx) {
      const { h } = ctx;
      const local = ctx.mode === 'local' && ctx.players && ctx.players.length >= 2;
      const players = local ? ctx.players : null;
      const level = ctx.mode === 'level';
      const need = level ? +ctx.option('need', 5) : 0;
      const era = level ? ctx.option('era', 'all') : 'all';
      const maxLives = level ? +ctx.option('lives', 3) : ctx.tune('lives');
      let deck = events();
      if (era === 'old') deck = deck.filter((e) => e.y < 1900);
      if (era === 'new') deck = deck.filter((e) => e.y >= 1900);
      ctx.shuffle(deck);
      if (deck.length < 3) { root.append(ctx.placeholder({ title: T('No events found', 'Geen gebeurtenissen gevonden'), text: T('The question file did not load. Try again.', 'Het vragenbestand is niet geladen. Probeer het opnieuw.') })); return; }

      const startN = Math.min(ctx.tune('start'), deck.length - 2);
      const line = deck.splice(0, startN).sort((a, b) => a.y - b.y).map((e) => ({ e, st: '' }));
      const turns = local ? players.length * ctx.tune('turns') : Infinity;
      let lives = maxLives, right = 0, lost = 0, firstMiss = -1, turn = 0, cur = null, busy = false, tight = false, done = false;
      const pts = local ? players.map(() => 0) : null;

      const bar = ctx.bar(local ? [{ key: 'c', label: T('Cards', 'Kaarten'), value: '0/' + turns }] : [{ key: 'p', label: T('Right', 'Goed'), value: 0, hl: true }, { key: 'l', label: T('Lives', 'Levens'), value: '' }]);
      const handEl = h('div', { class: 'tl-hand', 'aria-live': 'polite' });
      const lineEl = h('div', { class: 'tl-line', role: 'group', 'aria-label': T('Timeline', 'Tijdlijn') });
      const scoreEl = local ? h('div', { class: 'tl-score' }) : null;
      const nextEl = h('div', { class: 'tl-next' });
      root.append(bar, h('div', { class: 'tl' }, scoreEl, handEl, lineEl, nextEl));

      const livesEl = () => h('span', { class: 'tl-lives', role: 'img', 'aria-label': livesTxt(lives) }, Array.from({ length: maxLives }, (_, i) => h('i', { class: i < lives ? '' : 'off' })));
      function drawBar() {
        if (local) {
          bar.set('c', Math.min(turn, turns) + '/' + turns);
          scoreEl.replaceChildren(...players.map((p, i) => h('span', { class: i === turn % players.length && !done ? 'now' : '', style: { '--pc': p.color } }, p.name, h('b', null, String(pts[i])))));
        } else {
          bar.set('p', right);
          const l = bar.querySelector && bar.querySelector('[data-key="l"] .v, [data-key="l"] b');
          if (l) l.replaceChildren(livesEl()); else bar.set('l', lives + '/' + maxLives);
        }
      }
      function drawLine(placing) {
        lineEl.className = 'tl-line' + (placing ? ' placing' : '');
        const kids = [];
        const gap = (i) => {
          const before = line[i - 1], after = line[i];
          const label = !before ? T('Before ', 'Voor ') + after.e.y : !after ? T('After ', 'Na ') + before.e.y : T('Between ' + before.e.y + ' and ' + after.e.y, 'Tussen ' + before.e.y + ' en ' + after.e.y);
          return h('button', { class: 'tl-gap', type: 'button', 'data-label': placing ? label : '', 'aria-label': label, tabindex: placing ? 0 : -1, disabled: !placing, onclick: () => place(i) });
        };
        line.forEach((x, i) => {
          kids.push(gap(i));
          kids.push(h('div', { class: 'tl-ev' + (x.st ? ' ' + x.st : '') }, h('b', null, String(x.e.y)), h('span', null, x.e.t), x.st === 'ok' ? h('span', { class: 'mark' }, '✓') : x.st === 'bad' ? h('span', { class: 'mark' }, '✗') : null));
        });
        kids.push(gap(line.length));
        lineEl.replaceChildren(...kids);
      }
      function draw() {
        if (done) return;
        if (!deck.length || turn >= turns) return end();
        cur = deck.shift();
        const who = local ? players[turn % players.length] : null;
        handEl.replaceChildren(h('div', { class: 'yr q', 'aria-hidden': 'true' }, '?'),
          h('div', null, h('div', { class: 'who' }, who ? T(who.name + ', where does this go?', who.name + ', waar hoort dit?') : T('Where does this go?', 'Waar hoort dit?')), h('p', null, cur.t)));
        line.forEach((x) => (x.st = ''));
        drawLine(true);
        drawBar();
        nextEl.replaceChildren();
        busy = false;
        const first = lineEl.querySelector('.tl-gap');
        if (first && !navigator.maxTouchPoints) setTimeout(() => first.focus({ preventScroll: true }), 30);
      }
      function place(i) {
        if (busy || done || !cur) return;
        busy = true;
        const lo = i > 0 ? line[i - 1].e.y : -Infinity, hi = i < line.length ? line[i].e.y : Infinity;
        const ok = cur.y >= lo && cur.y <= hi;
        const p = turn % (local ? players.length : 1);
        let at = i;
        if (ok) {
          if (Number.isFinite(lo) && Number.isFinite(hi) && hi - lo < 5) tight = true;
          right++;
          if (local) pts[p]++;
          ctx.sfx.good();
        } else {
          at = line.findIndex((x) => x.e.y > cur.y);
          if (at < 0) at = line.length;
          lost++;
          if (firstMiss < 0) firstMiss = right;
          if (!local) lives--;
          ctx.sfx.bad(); ctx.vibrate(30);
        }
        line.splice(at, 0, { e: cur, st: ok ? 'ok' : 'bad' });
        handEl.replaceChildren(h('div', { class: 'yr' }, String(cur.y)), h('div', null, h('div', { class: 'who' }, ok ? T('Right!', 'Goed!') : T('Not quite: it was ' + cur.y + '.', 'Net niet: het was ' + cur.y + '.')), h('p', null, cur.t)));
        cur = null;
        turn++;
        drawLine(false);
        drawBar();
        if (!local) ctx.live(right);
        const placed = lineEl.querySelectorAll('.tl-ev')[at];
        if (placed && placed.scrollIntoView) placed.scrollIntoView({ block: 'nearest', behavior: App.reducedMotion() ? 'auto' : 'smooth' });
        const over = (!local && lives <= 0) || (level && right >= need) || !deck.length || turn >= turns;
        const btn = h('button', { class: 'btn primary', onclick: () => (over ? end() : draw()) }, over ? T('See the result', 'Bekijk de uitslag') : T('Next card', 'Volgende kaart'));
        nextEl.replaceChildren(btn);
        setTimeout(() => btn.focus({ preventScroll: true }), 30);
      }
      function end() {
        if (done) return;
        done = true;
        handEl.replaceChildren();
        nextEl.replaceChildren();
        drawLine(false);
        drawBar();
        if (!local) {
          const data = { solo: true, lost, firstMiss: firstMiss < 0 ? right : firstMiss, tight, era };
          const title = level ? (right >= need ? T('Level complete', 'Level gehaald') : T('So close', 'Net niet')) : right >= 20 ? T('Time traveller!', 'Tijdreiziger!') : right >= 10 ? T('History buff', 'Geschiedenisfan') : right >= 5 ? T('Well done', 'Goed gedaan') : T('Back to school', 'Terug naar school');
          ctx.finish({ win: level ? right >= need : right >= 5, score: right, data, title, text: T(right + (right === 1 ? ' event' : ' events') + ' placed right.', right + (right === 1 ? ' gebeurtenis' : ' gebeurtenissen') + ' goed gelegd.'),
            stats: [[T('Right', 'Goed'), right], [T('Mistakes', 'Fouten'), lost], [T('On the table', 'Op tafel'), line.length]] });
          return;
        }
        const ranking = players.map((_, i) => i).sort((a, b) => pts[b] - pts[a]);
        const top = pts[ranking[0]], tied = ranking.filter((i) => pts[i] === top);
        const winner = tied.length > 1 ? -1 : ranking[0];
        ctx.finish({
          win: true, winner, ranking, points: pts.slice(), score: top, data: { solo: false, tight },
          title: winner < 0 ? T('Draw', 'Gelijkspel') : T(players[winner].name + ' wins', players[winner].name + ' wint'),
          text: winner < 0 ? T(tied.map((i) => players[i].name).join(' and ') + ' share first place.', tied.map((i) => players[i].name).join(' en ') + ' delen de eerste plaats.') : T('With ' + top + ' cards placed right.', 'Met ' + top + ' kaarten goed gelegd.'),
          stats: ranking.map((i) => [players[i].name, pts[i]]),
        });
      }
      draw();
    },
  });
})();
