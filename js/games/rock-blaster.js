/* Rock Blaster: fly a little rocket through a field of drifting rocks and blast them to gravel. Big rocks split in two,
   then in two again; every cleared wave brings more and faster rocks, and from wave 3 now and then a saucer that shoots
   back. On a phone the left half of the field is a floating stick (turn and thrust) and the right half the trigger.
   Every rock carries its own seed (from ctx.rng), so its shape, its pieces and its power-up are the same for everyone in
   a daily challenge or a duel, whenever it is hit. */
(function (App) {
  'use strict';
  const T = App.T;
  const W = 420, H = 540, TAU = Math.PI * 2, K = '#231F2A';
  const STEP = 1 / 120; // physics sub-step: at the top speeds of the Sandbox nothing moves more than ~9 px per step
  const SHIP_R = 10, VMAX = 360, TURN_KEY = 4.6, TURN_STICK = 10;
  const SHOT_V = 560, SHOT_LIFE = 0.58, ESHOT_V = 230;
  const EXTRA = 10000, COMBO_T = 1.3, COMBO_STEPS = [6, 14, 24, 36]; // extra rockets at 10,000, 30,000, 60,000 …; hits for ×2 … ×5
  const SIZE = { 4: { r: 60, pts: 1000, v: 0.5, drop: 4 }, 3: { r: 38, pts: 20, v: 1, drop: 1.5 }, 2: { r: 23, pts: 50, v: 1.45, drop: 1 }, 1: { r: 13, pts: 100, v: 1.95, drop: 0.6 } }; // 4: the boss rock (levels)
  // difficulty: rock speed, rocks per wave, how badly the saucer aims and how long it reloads
  const DIFF = {
    easy: { speed: 0.78, rocks: -1, aim: 0.42, reload: 2.1 },
    normal: { speed: 1, rocks: 0, aim: 0.24, reload: 1.5 },
    hard: { speed: 1.22, rocks: 1, aim: 0.1, reload: 1.05 },
  };
  const ROCK = [
    { f: '#B08A6A', d: '#8A6748', l: '#D8B896' },
    { f: '#9A8BB0', d: '#76688C', l: '#C3B7D6' },
    { f: '#C98466', d: '#A1624A', l: '#EAB096' },
    { f: '#8FA58C', d: '#6D836B', l: '#BACDB6' },
  ];
  const KINDS = ['shield', 'triple', 'rapid'];
  const POWER = { shield: { col: '#3A78C9', dur: 8 }, triple: { col: '#EE8E33', dur: 10 }, rapid: { col: '#7B5CC8', dur: 10 } };
  const PNAME = { shield: T('Shield', 'Schild'), triple: T('Triple shot', 'Drievoudig schot'), rapid: T('Rapid fire', 'Snelvuur') };

  /* Sandbox values (docs/game-contract.md). Tested at every extreme: the physics runs in steps of 1/120 s, so even the
     fastest rocks (rock speed 2 on Hard in a late wave) and the fastest rocket can't pass through each other or a shot. */
  const pct = (d) => (v) => `${Math.round((v / d) * 100)}%`;
  const TUNE = [
    { key: 'rock', name: T('Rock speed', 'Snelheid van de rotsen'), min: 0.4, max: 2, step: 0.05, def: 1, fmt: pct(1) },
    { key: 'thrust', name: T('Thrust', 'Stuwkracht'), desc: T('How hard the rocket speeds up.', 'Hoe hard de raket optrekt.'), min: 150, max: 900, step: 10, def: 420, fmt: pct(420) },
    { key: 'fire', name: T('Fire rate', 'Vuursnelheid'), desc: T('Shots per second while you hold fire.', 'Schoten per seconde als je blijft vuren.'), min: 2, max: 12, step: 0.5, def: 5, fmt: (v) => T(`${v} per second`, `${String(v).replace('.', ',')} per seconde`) },
    { key: 'lives', name: T('Rockets', 'Raketten'), desc: T('How many rockets you start with.', 'Met hoeveel raketten je begint.'), min: 1, max: 9, step: 1, def: 3, restart: true },
    { key: 'drop', name: T('Power-up chance', 'Kans op een power-up'), desc: T('How often a broken rock leaves a power-up behind.', 'Hoe vaak een kapotte rots een power-up achterlaat.'), min: 0, max: 0.5, step: 0.01, def: 0.05, fmt: (v) => `${Math.round(v * 100)}%` },
    { key: 'stick', name: T('Stick reach', 'Bereik van de stick'), desc: T('How far you drag your thumb for full thrust.', 'Hoe ver je je duim sleept voor vol gas.'), min: 30, max: 110, step: 2, def: 56, feel: true, fmt: pct(56) },
  ];

  /* 36 levels in four worlds. Each level fixes the difficulty, the number of waves, the rocks per wave and their speed,
     the saucers, armoured rocks (they take three hits; metal bands show how many are left) and the rockets you get.
     The last level of every world ends with a boss rock: a giant that takes many hits and breaks into three big rocks.
     Clear every wave to pass; the fewer rockets you lose, the more stars. Tuned with a bot that plays the real game with
     a human's handicaps (it sees everything a quarter of a second late, aims a little off and fires at most four shots a
     second): it passes every level of the first world, about 70 to 90% of the last levels of the middle worlds and 30 to
     50% of the last levels of the fourth. */
  const BOSS = [0, 8, 12, 16, 24];
  function rockLevel(n) {
    const w = Math.floor((n - 1) / 9), i = (n - 1) % 9, last = i === 8;
    const o = { level: 'normal', waves: 1, rocks: 2, add: 1, speed: 1, saucer: 0, armor: 0, boss: 0, lives: 3 };
    if (w === 0) { o.level = i < 3 ? 'easy' : 'normal'; o.waves = 1 + Math.floor(i / 3); o.rocks = 2 + Math.floor(i / 2); o.speed = 0.95 + i * 0.06; }
    else if (w === 1) { o.saucer = i < 3 ? 1 : 2; o.waves = 2 + Math.floor(i / 3); o.rocks = 3 + Math.floor(i / 2); o.speed = 1.1 + i * 0.03; }
    else if (w === 2) { o.level = last ? 'hard' : 'normal'; o.armor = 1 + Math.floor(i / 2); o.waves = 2 + Math.floor(i / 3); o.rocks = 4 + Math.floor(i / 3); o.speed = 1.15 + i * 0.025; o.saucer = i < 3 ? 0 : i % 3 === 2 ? 2 : 1; }
    else { o.level = 'hard'; o.waves = 3 + Math.floor(i / 4); o.rocks = 4 + Math.floor(i / 3); o.speed = 1.25 + i * 0.02; o.saucer = i % 2 ? 2 : 1; o.armor = 1 + Math.floor(i / 3); o.lives = i >= 6 ? 2 : 3; }
    o.speed = Math.round(o.speed * 100) / 100;
    if (last) { o.boss = BOSS[w + 1]; o.waves = Math.max(o.waves, w + 1); }
    if (n > 36) { // endless (after 36): more waves, rocks, armour and speed every level, towards a playable limit; a boss every 9th
      const G = App.levels, k = n - 36;
      Object.assign(o, { level: 'hard', saucer: k % 3 ? 2 : 1, waves: Math.round(G.grow(k, 4, 7, 30)), rocks: Math.round(G.grow(k, 5, 8, 30)),
        armor: Math.round(G.grow(k, 2, 5, 30)), speed: Math.round(G.grow(k, 1.45, 1.8, 40) * 100) / 100, lives: k % 2 ? 3 : 2, boss: k % 9 === 0 ? 24 + 2 * G.tier(k, 9) : 0 });
      o.boss = Math.min(o.boss, 40);
    }
    const parts = [o.waves === 1 ? T('Clear the wave', 'Ruim de golf op') : T('Clear ' + o.waves + ' waves', 'Ruim ' + o.waves + ' golven op')];
    if (o.boss) parts.push(T('boss rock', 'reuzenrots'));
    else if (o.armor) parts.push(T('armoured rocks', 'gepantserde rotsen'));
    else if (o.saucer) parts.push(T('saucers', 'schotels'));
    if (o.lives < 3) parts.push(T(o.lives + ' rockets', o.lives + ' raketten'));
    return {
      options: o,
      goal: parts.join(' · '),
      stars: (r) => { const lost = r.data ? r.data.lost : 9; return lost === 0 ? 3 : lost <= 1 ? 2 : 1; },
      starsText: T('Stars: 3★ without losing a rocket · 2★ losing one', 'Sterren: 3★ zonder een raket te verliezen · 2★ als je er één verliest'),
    };
  }

  const css = `
  .rkb-wrap { max-width: min(480px, calc((100vh - 240px) * ${W} / ${H} + 20px)); min-width: min(100%, 260px); border: 2px solid var(--ill-ink); border-radius: 14px; background: #1B2340; box-shadow: 0 4px 0 var(--rkb-sh); --rkb-sh: var(--ill-shadow); touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
  [data-theme="dark"] .rkb-wrap { --rkb-sh: rgba(0, 0, 0, .6); }
  .rkb-wrap canvas { touch-action: none; }
  .rkb-wrap .overlay { cursor: pointer; background: rgba(20, 24, 40, .35); backdrop-filter: none; }
  .rkb-wrap .overlay > div { background: var(--p-paper); color: var(--ill-ink); border: 2px solid var(--ill-ink); border-radius: 14px; padding: 14px 22px; box-shadow: 0 4px 0 rgba(0, 0, 0, .4); animation: pop .3s; max-width: 84%; }
  .rkb-wrap .overlay p { color: #5b5560; }
  .rkb-hint { font-size: 13px; color: var(--muted); text-align: center; max-width: 480px; }
  `;

  /* The tile: a rocket firing at a big rock that is already chipping. */
  const ART = (() => {
    const O = `stroke="${K}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;
    const S = `stroke="${K}" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"`;
    const O2 = `stroke="${K}" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"`;
    const S2 = `stroke="${K}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"`;
    const N = 'stroke="none"', HL = 'rgba(255,255,255,.55)';
    const rock = 'M18.5 26l5-8 9.5-1.2 7.5 5.5 1 9.8-5.5 6.6-10.2.5-6.8-5.2z';
    return `<rect x="1" y="1" width="46" height="46" rx="11" fill="#D6453D" ${O}/>` +
      `<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)" ${N}/>` +
      `<ellipse cx="29.5" cy="42" rx="12" ry="2.6" fill="rgba(35,31,42,.24)" ${N}/>` +
      `<circle cx="9" cy="33" r="1" fill="#FBF6EA" ${N}/><circle cx="13" cy="40" r=".8" fill="#FBF6EA" ${N}/><circle cx="25" cy="7" r=".9" fill="#FBF6EA" ${N}/>` +
      `<path d="${rock}" fill="#8A6748" ${N}/>` +
      `<path d="M20 26.2l4.4-7 8.4-1 6.4 4.8c-1.4 7.2-8 12.4-16 11.2z" fill="#B08A6A" ${N}/>` +
      `<path d="${rock}" fill="none" ${O}/>` +
      `<ellipse cx="32.4" cy="24.4" rx="3.4" ry="2.8" fill="#8A6748" ${S}/>` +
      `<ellipse cx="25" cy="30.6" rx="2.2" ry="1.9" fill="#8A6748" ${S}/>` +
      `<ellipse cx="36" cy="33" rx="1.8" ry="1.5" fill="#6E513A" ${N}/>` +
      `<path d="M22 23.6l3-4.4" fill="none" stroke="${HL}" stroke-width="1.6" stroke-linecap="round"/>` +
      `<path d="M41.6 12.6l3.2-1 .4 3.2-2.8 1z" fill="#B08A6A" ${S}/><path d="M36.4 9.6l2.4-.4v2.4l-2.2.4z" fill="#D8B896" ${S}/>` +
      `<path d="M40 17.5l2.6-1.6M38.2 15.4l.8-2.4" fill="none" stroke="#FBF6EA" stroke-width="1.4" stroke-linecap="round"/>` +
      `<rect x="16.6" y="18.4" width="5.6" height="2.8" rx="1.4" transform="rotate(40 19.4 19.8)" fill="#F2C641" ${S}/>` +
      `<g transform="translate(8 10) rotate(40) scale(.62)">` +
      `<path d="M-10 -4L-19 0L-10 4z" fill="#F2C641" ${O2}/>` +
      `<path d="M-2 -5.5L-11 -11L-10 -4z" fill="#3A78C9" ${O2}/><path d="M-2 5.5L-11 11L-10 4z" fill="#3A78C9" ${O2}/>` +
      `<path d="M-10 -5.8H3Q12 -5.8 16 0Q12 5.8 3 5.8H-10Q-12 0 -10 -5.8z" fill="#FBF6EA" ${O2}/>` +
      `<path d="M9 -4.9Q13.5 -3.6 16 0Q13.5 3.6 9 4.9z" fill="#F2C641" ${O2}/>` +
      `<circle cx="1" cy="0" r="3" fill="#8FD3EA" ${S2}/></g>`;
  })();

  App.register({
    id: 'rock-blaster',
    name: T('Rock Blaster', 'Rotsenknaller'),
    cat: 'arcade',
    by: 'IAMichan',
    added: '2026-12-10',
    badge: T('New', 'Nieuw'),
    desc: T('Steer a little rocket through drifting rocks and blast them to gravel, wave after wave.', 'Stuur een raketje tussen zwevende rotsen door en knal ze tot grind, golf na golf.'),
    tags: 'space ruimte rocks rotsen asteroid planetoïde meteor meteoriet shooter schieten rocket raket ufo schotel saucer blaster asteroids',
    icon: '<path d="M11.5 9.5l3.5-4.5h4.5l2.5 3.5V14l-2.5 3H15l-3.5-3z"/><path d="M10 14.5L6.8 21.6 5.6 18.4 2.4 17.2z"/><path d="M11.6 12.6l.6-.6"/>',
    art: ART,
    score: { unit: 'points', better: 'max' },
    daily: true,
    css,
    tune: TUNE,
    changes: [{ by: 'IAMichan', date: '2026-12-11', what: T('36 levels in four worlds, with saucers, armoured rocks and a boss rock at the end of every world.', '36 levels in vier werelden, met schotels, gepantserde rotsen en een reuzenrots aan het eind van elke wereld.') },
      { by: 'IAMichan', date: '2026-12-11', what: T('Endless levels after the last level, each a little harder.', 'Eindeloze levels na het laatste level, telkens iets moeilijker.') }],
    levels: {
      count: 36,
      get: rockLevel,
      endless: (k, n) => rockLevel(n),
      worlds: [[T('Asteroid Belt', 'Planetoïdengordel'), 1], [T('Saucer Alley', 'Schotelsteeg'), 10], [T('Iron Field', 'IJzerveld'), 19], [T('Meteor Storm', 'Meteorenstorm'), 28]],
    },
    bestLabel: (rec) => { const v = rec.get('best:score', null); return v ? T(`Best ${v}`, `Record ${v}`) : null; },
    controls: [
      { keys: ['Left', 'Right', 'A', 'D'], pad: 'dpad', touch: T('Drag on the left half', 'Sleep op de linkerhelft'), do: T('Turn', 'Draaien') },
      { keys: ['Up', 'W'], pad: 'dpad', touch: T('Drag further on the left half', 'Sleep verder op de linkerhelft'), do: T('Thrust', 'Gas geven') },
      { keys: ['Down', 'S'], pad: 'dpad', do: T('Brake', 'Remmen') },
      { keys: 'Space', pad: 'A', touch: T('Hold the right half', 'Houd de rechterhelft ingedrukt'), do: T('Fire (hold to keep firing)', 'Vuren (vasthouden om te blijven vuren)') },
      { keys: 'P', pad: 'X', touch: T('Tap How to play or Settings', 'Tik op Uitleg of Instellingen'), do: T('Pause', 'Pauze') },
    ],
    help: T(`<p>Fly your little rocket through a field of drifting rocks and blast them to gravel. A big rock breaks into two medium ones, a medium one into two small ones. Clear every rock and the next wave comes in: more rocks, and faster.</p>
      <ul><li><b>Phone</b>: put your left thumb anywhere on the left half and drag. The rocket turns that way, and the further you drag, the harder it thrusts. Hold your right thumb anywhere on the right half to fire.</li><li><b>Keyboard</b>: arrows or WASD to turn and thrust, down to brake, Space to fire, P to pause.</li><li>The rocket and the rocks wrap around the edges of the screen.</li><li>Quick hits in a row build a <b>combo</b>: up to five times the points.</li><li>Now and then a rock leaves a power-up behind: a <b>shield</b>, <b>triple shot</b> or <b>rapid fire</b>. Fly through it or shoot it to pick it up.</li><li>From wave 3 a <b>saucer</b> drops by now and then and shoots at you. It is worth 500 points.</li><li>You have 3 rockets and get an extra one at 10,000, 30,000 and 60,000 points, and so on (5 at most).</li><li>In the <b>levels</b> you clear a set number of waves. Some rocks are <b>armoured</b>: metal bands show the hits they still take. At the end of every world waits a <b>boss rock</b>.</li></ul>
      <p><b>Easy</b>: fewer and slower rocks and a saucer that aims badly. <b>Hard</b>: the other way round. Rather play with one thumb? Turn on auto-fire behind the gear.</p>`,
    `<p>Vlieg met je raketje door een veld vol zwevende rotsen en knal ze tot grind. Een grote rots breekt in twee middelgrote, een middelgrote in twee kleintjes. Ruim alle rotsen op en de volgende golf komt eraan: meer rotsen, en sneller.</p>
      <ul><li><b>Telefoon</b>: zet je linkerduim ergens op de linkerhelft en sleep. De raket draait die kant op, en hoe verder je sleept, hoe harder hij gas geeft. Houd je rechterduim ergens op de rechterhelft om te vuren.</li><li><b>Toetsenbord</b>: pijltjes of WASD om te draaien en gas te geven, omlaag om te remmen, spatie om te vuren, P voor pauze.</li><li>De raket en de rotsen komen aan de andere kant van het scherm weer tevoorschijn.</li><li>Snelle treffers achter elkaar bouwen een <b>combo</b> op: tot vijf keer zoveel punten.</li><li>Soms laat een rots een power-up achter: een <b>schild</b>, een <b>drievoudig schot</b> of <b>snelvuur</b>. Vlieg erdoorheen of schiet erop om hem te pakken.</li><li>Vanaf golf 3 komt er af en toe een <b>schotel</b> langs die op je schiet. Die is 500 punten waard.</li><li>Je hebt 3 raketten en krijgt er eentje bij op 10.000, 30.000 en 60.000 punten, enzovoort (hooguit 5).</li><li>In de <b>levels</b> ruim je een vast aantal golven op. Sommige rotsen zijn <b>gepantserd</b>: metalen banden tonen hoeveel treffers ze nog kunnen hebben. Aan het eind van elke wereld wacht een <b>reuzenrots</b>.</li></ul>
      <p><b>Makkelijk</b>: minder en tragere rotsen en een schotel die slecht mikt. <b>Moeilijk</b>: andersom. Liever met één duim spelen? Zet automatisch vuren aan onder het tandwiel.</p>`),
    achievements: [
      { id: 'wave5', name: T('Rock Hopper', 'Rotsspringer'), desc: T('Reach wave 5.', 'Haal golf 5.'), icon: 'flag', test: (e) => e.data && e.data.wave >= 5 },
      { id: 'wave10', name: T('Deep Space', 'Diep in de ruimte'), desc: T('Reach wave 10.', 'Haal golf 10.'), icon: 'star', test: (e) => e.data && e.data.wave >= 10 },
      { id: 'p25000', name: T('Gravel Factory', 'Grindfabriek'), desc: T('Score 25,000 points in one game.', 'Haal 25.000 punten in één potje.'), icon: 'trophy', test: (e) => e.score >= 25000 },
      { id: 'clean', name: T('Not a Scratch', 'Geen schrammetje'), desc: T('Clear a wave without being hit.', 'Ruim een golf op zonder geraakt te worden.'), icon: 'medal', test: (e) => e.data && e.data.clean >= 1 },
      { id: 'saucers', name: T('Saucer Smasher', 'Schotelbreker'), desc: T('Shoot down 3 saucers in one game.', 'Schiet 3 schotels neer in één potje.'), icon: 'bolt', test: (e) => e.data && e.data.saucers >= 3 },
      { id: 'combo', name: T('Chain Reaction', 'Kettingreactie'), desc: T('Reach a ×5 combo.', 'Haal een combo van ×5.'), icon: 'flame', test: (e) => e.data && e.data.mult >= 5 },
      { id: 'boss', name: T('Giant Slayer', 'Reuzendoder'), desc: T('Break a boss rock.', 'Breek een reuzenrots.'), icon: 'crown', test: (e) => e.data && e.data.bosses >= 1 },
      { id: 'storm', name: T('Eye of the Storm', 'Oog van de storm'), desc: T('Pass level 36.', 'Haal level 36.'), icon: 'trophy', test: (e) => e.mode === 'level' && e.win && e.level === 36 },
    ],

    mount(root, ctx) {
      const { h } = ctx;
      const isLevel = ctx.mode === 'level';
      const lv = ctx.option('level', 'normal');
      const D = DIFF[lv] || DIFF.normal;
      const bestKey = lv === 'normal' ? 'score' : `score:${lv}`;
      const best = isLevel ? 0 : ctx.best(bestKey) || 0;
      // a level (rockLevel): fixed waves, rocks, saucers, armour, boss and rockets
      const LV = isLevel ? { waves: +ctx.option('waves', 1), rocks: +ctx.option('rocks', 3), add: +ctx.option('add', 1), speed: +ctx.option('speed', 1), saucer: +ctx.option('saucer', 0), armor: +ctx.option('armor', 0), boss: +ctx.option('boss', 0), lives: +ctx.option('lives', 3) } : null;
      const LIVES0 = isLevel ? LV.lives : ctx.tune('lives');
      const hearts = (n) => (n <= 0 ? '–' : `♥ ${n}`);
      const bar = ctx.bar([
        { key: 's', label: 'Score', value: 0, hl: true },
        { key: 'w', label: T('Wave', 'Golf'), value: isLevel ? '1/' + LV.waves : 1 },
        { key: 'l', label: T('Lives', 'Levens'), value: hearts(LIVES0) },
        isLevel ? null : { key: 'b', label: T('Best', 'Record'), value: best || '–' },
      ].filter(Boolean));
      root.appendChild(bar);
      let autoFire = ctx.setting('fire', 'hold') === 'auto';
      const fireChoice = ctx.choice([['hold', T('Hold to fire', 'Vasthouden om te vuren')], ['auto', T('Auto-fire', 'Automatisch vuren')]], autoFire ? 'auto' : 'hold', (v) => { autoFire = v === 'auto'; ctx.setSetting('fire', v); }, T('Firing', 'Vuren'));
      const levelSeg = !isLevel && (!ctx.locked || 'level' in ctx.session.options) ? ctx.optionSeg('level', [['easy', T('Easy', 'Makkelijk')], ['normal', T('Normal', 'Normaal')], ['hard', T('Hard', 'Moeilijk')]], 'normal') : null;
      root.appendChild(h('div', { class: 'g-row' }, levelSeg, fireChoice));
      const { wrap, cv, g, pt } = ctx.canvas(W, H);
      wrap.classList.add('rkb-wrap');
      const touch = matchMedia('(pointer: coarse)').matches;
      root.appendChild(h('div', { class: 'rkb-hint' }, touch
        ? T('Left thumb: drag to steer and thrust · right thumb: hold to fire', 'Linkerduim: sleep om te sturen en gas te geven · rechterduim: vasthouden om te vuren')
        : T('Arrows or WASD to fly · Space to fire · P pauses', 'Pijltjes of WASD om te vliegen · spatie om te vuren · P pauzeert')));

      /* ---------- randomness: all derived from ctx.rng ---------- */
      const layoutSeed = ctx.rng.int(2 ** 30); // the rocks of wave n: App.makeRng(layoutSeed + n * 7919)
      const fx = App.makeRng(ctx.rng.int(2 ** 30)); // only looks: sparks, flicker, shake
      let waveR = App.makeRng(layoutSeed); // the saucer of this wave

      /* ---------- state ---------- */
      let state = 'ready', time = 0, score = 0, wave = 0, lives = LIVES0, nextLife = EXTRA, lifeN = 1;
      let rocks = [], shots = [], eshots = [], parts = [], chunks = [], pups = [], pops = [], rings = [], saucer = null;
      let fireCD = 0, combo = 0, comboT = 0, mult = 1, bestMult = 1, hitInWave = false, cleanWaves = 0, saucers = 0, rocksHit = 0;
      let between = 0, waveT = 0, nextSaucer = 99, shake = 0, thrustSnd = 0, humSnd = 0, over = false;
      let lost = 0, bosses = 0, cleared = 0;
      const banner = { text: '', sub: '', t: 0 };
      const power = { shield: 0, triple: 0, rapid: 0 };
      const ship = { x: W / 2, y: H / 2, a: -Math.PI / 2, vx: 0, vy: 0, alive: true, inv: 0, respawn: 0, wait: 0, thr: 0, flash: 0 };
      const stars = Array.from({ length: 80 }, () => ({ x: fx.next() * W, y: fx.next() * H, r: 0.5 + fx.next() * 1.3, tw: fx.next() * TAU }));

      const wrapV = (v, L) => (v < 0 ? v + L : v >= L ? v - L : v);
      const wd = (d, L) => (d > L / 2 ? d - L : d < -L / 2 ? d + L : d); // shortest delta across the wrap
      const dist2 = (a, b) => { const dx = wd(a.x - b.x, W), dy = wd(a.y - b.y, H); return dx * dx + dy * dy; };
      const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

      /* ---------- rocks ---------- */
      function makeRock(size, x, y, seed, f, base, col) {
        const r = App.makeRng(seed), S = SIZE[size];
        const n = size === 4 ? 15 + r.int(3) : size === 3 ? 11 + r.int(3) : size === 2 ? 9 + r.int(3) : 7 + r.int(2);
        const pts = [];
        for (let i = 0; i < n; i++) { const a = (i / n) * TAU + (r.next() - 0.5) * (TAU / n) * 0.6; pts.push([Math.cos(a), Math.sin(a), 0.8 + r.next() * 0.24]); }
        const craters = [];
        for (let i = 0, m = size === 1 ? 1 : size === 2 ? 2 : size === 3 ? 3 : 5; i < m; i++) { const a = r.next() * TAU, d = r.next() * 0.42; craters.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, s: 0.14 + r.next() * 0.11 }); }
        const dir = r.next() * TAU, sp = (32 + r.next() * 30) * S.v * f;
        const c = r.int(ROCK.length);
        return {
          x, y, size, R: S.r, pts, craters, f,
          vx: (base ? base[0] * 0.4 : 0) + Math.cos(dir) * sp, vy: (base ? base[1] * 0.4 : 0) + Math.sin(dir) * sp,
          a: r.next() * TAU, va: (r.next() - 0.5) * (2.6 / size), col: col == null ? c : col,
          kids: size === 4 ? [r.int(2 ** 30), r.int(2 ** 30), r.int(2 ** 30)] : [r.int(2 ** 30), r.int(2 ** 30)], drop: r.next(), kind: KINDS[r.int(3)],
          hp: 1, hp0: 1, hit: 0, cool: 0,
        };
      }
      function startWave() {
        wave++; waveT = 0; hitInWave = false;
        bar.set('w', isLevel ? wave + '/' + LV.waves : wave);
        const r = App.makeRng(layoutSeed + wave * 7919);
        waveR = App.makeRng(layoutSeed + wave * 104729);
        const f = isLevel ? LV.speed : 1 + Math.min(1, (wave - 1) * 0.08);
        const bossWave = isLevel && LV.boss > 0 && wave === LV.waves;
        // levels: the rocks of the level, and on a boss wave the boss with two big rocks
        const n = isLevel ? (bossWave ? 2 : Math.max(1, Math.min(12, LV.rocks + (wave - 1) * LV.add))) : Math.max(2, Math.min(12, 3 + wave + D.rocks));
        for (let i = 0; i < n + (bossWave ? 1 : 0); i++) {
          const edge = r.int(4), t = r.next();
          const x = edge === 0 || edge === 2 ? t * W : edge === 1 ? W - 1 : 0;
          const y = edge === 1 || edge === 3 ? t * H : edge === 2 ? H - 1 : 0;
          const boss = bossWave && i === 0;
          const rk = makeRock(boss ? 4 : 3, x, y, r.int(2 ** 30), f);
          if (boss) { rk.hp = rk.hp0 = LV.boss; rk.va *= 0.4; }
          else if (isLevel && i < LV.armor) rk.hp = rk.hp0 = 3;
          if (ship.alive && dist2(rk, ship) < (170 + (boss ? 40 : 0)) ** 2) { rk.x = wrapV((rk.x + W / 2) % W, W); rk.y = wrapV((rk.y + H / 2) % H, H); }
          rocks.push(rk);
        }
        // a saucer drops by on every third wave and on the odd waves from 7; anyone who lingers gets one after 40 s.
        // Levels: no saucer, one per wave, or one every 12 s.
        const planned = isLevel ? (LV.saucer ? (LV.saucer === 2 ? 3 : 5) + waveR.next() * 3 : 0)
          : wave >= 3 && wave % 3 === 0 ? 4 + waveR.next() * 4 : wave >= 7 && wave % 2 === 1 ? 8 + waveR.next() * 6 : 0;
        nextSaucer = planned || (isLevel ? 1e9 : 40);
        const sub = bossWave ? T('A boss rock! Keep hitting it', 'Een reuzenrots! Blijf raak schieten') : planned ? T('Watch out: a saucer is coming', 'Pas op: er komt een schotel') : isLevel && LV.armor && wave === 1 ? T('Armoured rocks take three hits', 'Gepantserde rotsen kunnen drie treffers hebben') : wave === 1 ? T('Blast every rock', 'Knal alle rotsen kapot') : '';
        showBanner(isLevel ? T(`Wave ${wave} of ${LV.waves}`, `Golf ${wave} van ${LV.waves}`) : T(`Wave ${wave}`, `Golf ${wave}`), sub);
        [392, 523, 659].forEach((fq, i) => ctx.timeout(() => ctx.tone(fq, 0.1, 'triangle', 0.05), i * 90));
      }
      function waveClear() {
        between = 2.4;
        const clean = !hitInWave;
        if (clean) cleanWaves++;
        const bonus = 50 * wave + (clean ? 100 * wave : 0);
        addScore(bonus, W / 2, H / 2 + 34, true);
        if (isLevel) {
          cleared++;
          if (cleared >= LV.waves) { levelDone(clean); return; }
        }
        showBanner(T(`Wave ${wave} cleared`, `Golf ${wave} opgeruimd`), clean ? T(`Not a scratch: +${bonus}`, `Geen schrammetje: +${bonus}`) : T(`Bonus +${bonus}`, `Bonus +${bonus}`));
        ctx.sfx.good();
      }
      function showBanner(text, sub) { banner.text = text; banner.sub = sub || ''; banner.t = 2.2; }

      /* ---------- score ---------- */
      function addScore(n, x, y, quiet) {
        score += n;
        bar.set('s', score);
        if (best && score > best) bar.set('b', score);
        if (!quiet) pops.push({ x, y, text: `+${n}`, life: 0.9, big: mult > 1 });
        while (score >= nextLife) {
          lifeN++; nextLife += EXTRA * lifeN;
          if (lives >= Math.max(5, LIVES0)) continue; // a full hangar: no more than 5 rockets (or the Sandbox start)
          lives++;
          bar.set('l', hearts(lives));
          pops.push({ x: W / 2, y: H / 2 + 70, text: T('Extra rocket!', 'Extra raket!'), life: 1.6, big: true });
          [523, 784, 1047].forEach((fq, i) => ctx.timeout(() => ctx.tone(fq, 0.12, 'sine', 0.06), i * 80));
        }
      }
      function hitCombo() {
        combo++; comboT = COMBO_T;
        const m = 1 + COMBO_STEPS.filter((n) => combo >= n).length;
        if (m > mult) { mult = m; bestMult = Math.max(bestMult, m); ctx.tone(700 + m * 120, 0.08, 'triangle', 0.05); }
      }

      /* ---------- effects (fx rng: looks only) ---------- */
      function burst(x, y, n, cols, sp, life, size) {
        for (let i = 0; i < n && parts.length < 500; i++) {
          const a = fx.next() * TAU, v = sp * (0.25 + fx.next() * 0.75), l = life * (0.6 + fx.next() * 0.4);
          parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: l, max: l, col: cols[fx.int(cols.length)], s: size * (0.6 + fx.next() * 0.6) });
        }
      }
      function debris(x, y, n, col, sp, size) {
        for (let i = 0; i < n && chunks.length < 160; i++) {
          const a = fx.next() * TAU, v = sp * (0.3 + fx.next() * 0.7), k = 3 + fx.int(2), pts = [];
          for (let j = 0; j < k; j++) { const b = (j / k) * TAU; pts.push([Math.cos(b) * (0.7 + fx.next() * 0.5), Math.sin(b) * (0.7 + fx.next() * 0.5)]); }
          chunks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, a: fx.next() * TAU, va: (fx.next() - 0.5) * 12, s: size * (0.6 + fx.next() * 0.7), pts, col, life: 0.8 + fx.next() * 0.5 });
        }
      }
      const addShake = (v) => { shake = Math.min(14, shake + v); };

      /** A hit on rock i: armour and the boss lose a band first (a short cooldown for the shield), then the rock breaks. */
      function hitRock(i, viaShip) {
        const rk = rocks[i];
        if (rk.hp > 1) {
          if (viaShip && rk.cool > 0) return;
          rk.hp--; rk.hit = 0.15; rk.cool = 0.8;
          hitCombo();
          addScore(10 * mult, rk.x, rk.y);
          burst(rk.x, rk.y, 6, ['#FBF6EA', '#CFC6B4', '#F2C641'], 120, 0.3, 2);
          addShake(rk.size === 4 ? 2 : 1.2);
          ctx.tone(rk.size === 4 ? 120 : 260, 0.07, 'square', 0.03);
          return;
        }
        breakRock(i, viaShip);
      }
      function breakRock(i, viaShip) {
        const rk = rocks[i];
        rocks.splice(i, 1);
        if (rk.size === 4) { bosses++; addShake(14); ctx.sfx.good(); ctx.vibrate([20, 30, 40]); }
        rocksHit++;
        hitCombo();
        addScore(SIZE[rk.size].pts * mult, rk.x, rk.y);
        const col = ROCK[rk.col];
        debris(rk.x, rk.y, rk.size * 3 + 2, col, 70 + rk.size * 25, rk.size >= 3 ? 6 : rk.size === 2 ? 4.5 : 3.2);
        burst(rk.x, rk.y, rk.size * 6, [col.l, col.f, '#FBF6EA'], 90 + rk.size * 30, 0.5, 2.6);
        rings.push({ x: rk.x, y: rk.y, r: rk.R * 0.5, max: rk.R * 1.6, life: 0.35 });
        addShake(rk.size === 3 ? 5 : rk.size === 2 ? 2.5 : 1);
        ctx.tone(rk.size === 3 ? 95 : rk.size === 2 ? 140 : 210, 0.16, 'sawtooth', 0.045);
        ctx.tone(rk.size === 3 ? 150 : rk.size === 2 ? 230 : 330, 0.1, 'triangle', 0.05);
        if (rk.size === 3) ctx.vibrate(10);
        if (rk.size > 1) for (let k = 0; k < rk.kids.length; k++) {
          const c = makeRock(rk.size - 1, rk.x, rk.y, rk.kids[k], rk.f, [rk.vx, rk.vy], rk.col);
          c.x = wrapV(rk.x + Math.cos(c.a) * rk.R * 0.35, W); c.y = wrapV(rk.y + Math.sin(c.a) * rk.R * 0.35, H);
          rocks.push(c);
        }
        if (rk.drop < ctx.tune('drop') * SIZE[rk.size].drop) pups.push({ x: rk.x, y: rk.y, vx: rk.vx * 0.3, vy: rk.vy * 0.3, kind: rk.kind, life: 9, ph: rk.drop * 40 });
        if (viaShip) ctx.tone(500, 0.08, 'sine', 0.04);
      }
      function killSaucer() {
        const s = saucer;
        saucer = null; saucers++;
        hitCombo();
        addScore(500 * mult, s.x, s.y);
        burst(s.x, s.y, 30, ['#2E9C9A', '#BFE3F2', '#F2C641', '#FBF6EA'], 180, 0.7, 3);
        debris(s.x, s.y, 8, { f: '#2E9C9A', d: '#1F6F6E', l: '#BFE3F2' }, 140, 4.5);
        rings.push({ x: s.x, y: s.y, r: 8, max: 50, life: 0.45 });
        addShake(7);
        ctx.sfx.good(); ctx.tone(120, 0.3, 'sawtooth', 0.05); ctx.vibrate(20);
      }
      function collect(i) {
        const p = pups[i];
        pups.splice(i, 1);
        power[p.kind] = POWER[p.kind].dur;
        pops.push({ x: p.x, y: p.y - 10, text: PNAME[p.kind], life: 1.2, big: true });
        burst(p.x, p.y, 14, [POWER[p.kind].col, '#FBF6EA'], 120, 0.5, 2.4);
        [660, 880, 1175].forEach((fq, k) => ctx.timeout(() => ctx.tone(fq, 0.08, 'sine', 0.05), k * 60));
      }

      /* ---------- the rocket ---------- */
      function killShip() {
        if (!ship.alive || ship.inv > 0 || power.shield > 0) return;
        ship.alive = false; lives--; lost++; hitInWave = true;
        combo = 0; comboT = 0; mult = 1;
        for (const k of KINDS) power[k] = 0;
        bar.set('l', hearts(lives));
        burst(ship.x, ship.y, 40, ['#F2C641', '#EE8E33', '#D6453D', '#FBF6EA'], 220, 0.9, 3.2);
        debris(ship.x, ship.y, 4, { f: '#FBF6EA', d: '#CFC6B4', l: '#fff' }, 110, 5);
        debris(ship.x, ship.y, 3, { f: '#3A78C9', d: '#2A5A99', l: '#8FB5E8' }, 110, 4);
        rings.push({ x: ship.x, y: ship.y, r: 6, max: 70, life: 0.5 });
        addShake(14);
        ctx.sfx.bad(); ctx.tone(70, 0.5, 'sawtooth', 0.06); ctx.vibrate([30, 40, 30]);
        if (lives <= 0) gameOver();
        else { ship.respawn = 1.6; ship.wait = 0; }
      }
      function respawn() {
        // wait a moment longer (at most 2 s) while a rock drifts through the middle
        if (ship.wait < 2 && rocks.some((rk) => dist2(rk, { x: W / 2, y: H / 2 }) < (rk.R + 60) ** 2)) { ship.respawn = 0.25; ship.wait += 0.25; return; }
        Object.assign(ship, { x: W / 2, y: H / 2, a: -Math.PI / 2, vx: 0, vy: 0, alive: true, inv: 2.6, thr: 0 });
        ctx.tone(440, 0.1, 'sine', 0.05); ctx.timeout(() => ctx.tone(660, 0.12, 'sine', 0.05), 90);
      }
      function fire() {
        const rate = ctx.tune('fire') * (power.rapid > 0 ? 2.2 : 1);
        fireCD = 1 / rate;
        const spread = power.triple > 0 ? [-0.17, 0, 0.17] : [0];
        for (const d of spread) {
          const a = ship.a + d;
          shots.push({ x: wrapV(ship.x + Math.cos(a) * 16, W), y: wrapV(ship.y + Math.sin(a) * 16, H), vx: Math.cos(a) * SHOT_V + ship.vx * 0.6, vy: Math.sin(a) * SHOT_V + ship.vy * 0.6, life: SHOT_LIFE });
        }
        ship.flash = 0.07;
        ship.vx -= Math.cos(ship.a) * 3; ship.vy -= Math.sin(ship.a) * 3; // a little recoil
        ctx.tone(power.rapid > 0 ? 1180 : 920, 0.04, 'square', 0.016);
      }

      /* ---------- input ---------- */
      const keys = ctx.input ? ctx.input.buttons({ left: ['ArrowLeft', 'a'], right: ['ArrowRight', 'd'], up: ['ArrowUp', 'w'], down: ['ArrowDown', 's'], fire: [' ', 'Enter'], pause: ['p'] }) : null;
      const held = (k) => !!(keys && keys.held(k));
      const stick = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
      const firing = new Set();
      const release = () => { stick.id = null; firing.clear(); };
      ctx.on(cv, 'pointerdown', (e) => {
        e.preventDefault();
        if (state !== 'play') return;
        try { cv.setPointerCapture(e.pointerId); } catch (_e) { /* not supported */ }
        const p = pt(e);
        if (p.x < W / 2 && stick.id == null) { stick.id = e.pointerId; stick.ox = stick.x = p.x; stick.oy = stick.y = p.y; }
        else if (p.x >= W / 2) firing.add(e.pointerId);
      });
      ctx.on(cv, 'pointermove', (e) => {
        if (e.pointerId !== stick.id) return;
        const p = pt(e);
        stick.x = p.x; stick.y = p.y;
        // the base follows a thumb that slides far beyond the reach, so the stick never runs out
        const dx = stick.x - stick.ox, dy = stick.y - stick.oy, d = Math.hypot(dx, dy), max = ctx.tune('stick') * 1.3;
        if (d > max) { stick.ox = stick.x - (dx / d) * max; stick.oy = stick.y - (dy / d) * max; }
      });
      const up = (e) => { if (e.pointerId === stick.id) stick.id = null; firing.delete(e.pointerId); };
      ctx.on(cv, 'pointerup', up);
      ctx.on(cv, 'pointercancel', up);
      ctx.on(cv, 'lostpointercapture', up);
      ctx.on(cv, 'contextmenu', (e) => e.preventDefault());

      function control(dt) {
        let thr = held('up') ? 1 : 0;
        const turn = (held('right') ? 1 : 0) - (held('left') ? 1 : 0);
        if (turn) ship.a += turn * TURN_KEY * dt;
        if (stick.id != null) {
          // the stick: the rocket turns towards where you drag; past the inner ring it thrusts, harder the further you go
          const dx = stick.x - stick.ox, dy = stick.y - stick.oy, m = Math.min(1, Math.hypot(dx, dy) / ctx.tune('stick'));
          if (m > 0.18) {
            const diff = angDiff(Math.atan2(dy, dx), ship.a), step = TURN_STICK * dt;
            ship.a += Math.max(-step, Math.min(step, diff));
            const al = Math.max(0, Math.cos(diff));
            thr = Math.max(thr, Math.max(0, Math.min(1, (m - 0.42) / 0.58)) * al * al);
          }
        }
        ship.thr = thr;
        const acc = ctx.tune('thrust') * thr;
        ship.vx += Math.cos(ship.a) * acc * dt; ship.vy += Math.sin(ship.a) * acc * dt;
        const damp = Math.exp(-(held('down') ? 3 : 0.55) * dt);
        ship.vx *= damp; ship.vy *= damp;
        const sp = Math.hypot(ship.vx, ship.vy);
        if (sp > VMAX) { ship.vx *= VMAX / sp; ship.vy *= VMAX / sp; }
        ship.x = wrapV(ship.x + ship.vx * dt, W); ship.y = wrapV(ship.y + ship.vy * dt, H);
        if (ship.inv > 0) ship.inv -= dt;
        if (ship.flash > 0) ship.flash -= dt;
        if (thr > 0.05 && fx.next() < thr * 0.9) {
          const a = ship.a + Math.PI + (fx.next() - 0.5) * 0.5, l = 0.25 + fx.next() * 0.2;
          parts.push({ x: ship.x - Math.cos(ship.a) * 14, y: ship.y - Math.sin(ship.a) * 14, vx: Math.cos(a) * 120 + ship.vx * 0.5, vy: Math.sin(a) * 120 + ship.vy * 0.5, life: l, max: l, col: fx.next() < 0.5 ? '#F2C641' : '#EE8E33', s: 2 + fx.next() * 2 });
        }
      }

      /* ---------- overlay and pause ---------- */
      const ov = h('div', { class: 'overlay' });
      const showOverlay = (title, text) => { ov.replaceChildren(h('div', null, h('h3', null, title), h('p', null, text))); if (!ov.parentNode) wrap.appendChild(ov); };
      showOverlay(T('Tap to start', 'Tik om te starten'), touch
        ? T('Left thumb: drag to steer and thrust. Right thumb: hold to fire.', 'Linkerduim: sleep om te sturen en gas te geven. Rechterduim: vasthouden om te vuren.')
        : T('Arrows or WASD to fly, Space to fire.', 'Pijltjes of WASD om te vliegen, spatie om te vuren.'));
      ctx.on(ov, 'pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); begin(); });
      function begin() {
        if (state === 'ready') { state = 'play'; ov.remove(); ctx.sfx.tap(); startWave(); }
        else if (state === 'paused') { state = 'play'; ov.remove(); }
      }
      function pause() {
        if (state !== 'play' || over) return;
        state = 'paused'; release();
        showOverlay(T('Paused', 'Pauze'), T('Tap to continue', 'Tik om verder te gaan'));
      }
      ctx.on(document, 'visibilitychange', () => { if (document.hidden) pause(); });
      ctx.on(window, 'blur', pause);
      const unhold = App.wake && App.wake.hold ? App.wake.hold() : null;
      if (unhold) ctx.cleanup(unhold);

      function levelDone(clean) {
        over = true;
        showBanner(T('Level cleared!', 'Level gehaald!'), clean ? T('Not a scratch', 'Geen schrammetje') : '');
        ctx.sfx.good();
        ctx.timeout(() => {
          state = 'over';
          ctx.finish({
            win: true, score,
            data: { wave, clean: cleanWaves, saucers, mult: bestMult, rocks: rocksHit, lost, bosses },
            title: T('Level cleared', 'Level gehaald'),
            text: lost ? T(`You lost ${lost} ${lost === 1 ? 'rocket' : 'rockets'} on the way.`, `Je verloor onderweg ${lost} ${lost === 1 ? 'raket' : 'raketten'}.`) : T('Without losing a single rocket.', 'Zonder ook maar één raket te verliezen.'),
            stats: [['Score', score], [T('Waves', 'Golven'), cleared], [T('Rocks', 'Rotsen'), rocksHit], [T('Rockets lost', 'Raketten kwijt'), lost]],
          });
        }, 1500);
      }
      function gameOver() {
        over = true;
        if (isLevel) {
          ctx.timeout(() => {
            state = 'over';
            ctx.finish({
              win: false, score,
              data: { wave, clean: cleanWaves, saucers, mult: bestMult, rocks: rocksHit, lost, bosses },
              title: T('Out of rockets', 'Geen raketten meer'),
              text: T(`You cleared ${cleared} of ${LV.waves} ${LV.waves === 1 ? 'wave' : 'waves'}.`, `Je ruimde ${cleared} van ${LV.waves} ${LV.waves === 1 ? 'golf' : 'golven'} op.`),
              stats: [['Score', score], [T('Waves', 'Golven'), cleared + '/' + LV.waves], [T('Rocks', 'Rotsen'), rocksHit]],
            });
          }, 1700);
          return;
        }
        ctx.setBest(bestKey, score, 'max');
        ctx.timeout(() => {
          state = 'over';
          ctx.finish({
            win: score > 0 ? true : undefined, score,
            data: { wave, clean: cleanWaves, saucers, mult: bestMult, rocks: rocksHit, lost, bosses },
            title: best && score > best ? T('New best', 'Nieuw record') : T('Out of rockets', 'Geen raketten meer'),
            text: T(`You reached wave ${wave} and blasted ${rocksHit} ${rocksHit === 1 ? 'rock' : 'rocks'}.`, `Je haalde golf ${wave} en knalde ${rocksHit} ${rocksHit === 1 ? 'rots' : 'rotsen'} kapot.`),
            stats: [['Score', score], [T('Wave', 'Golf'), wave], [T('Rocks', 'Rotsen'), rocksHit], [T('Saucers', 'Schotels'), saucers], [T('Best combo', 'Beste combo'), `×${bestMult}`]],
          });
        }, 1700);
      }

      /* ---------- the saucer ---------- */
      function spawnSaucer() {
        const left = waveR.next() < 0.5;
        saucer = { x: left ? -24 : W + 24, y0: 70 + waveR.next() * (H - 140), dir: left ? 1 : -1, t: 0, reload: 1 + waveR.next() * 0.6, y: 0 };
        saucer.y = saucer.y0;
        showBanner(T('Saucer!', 'Schotel!'), T('Worth 500 points', '500 punten waard'));
        ctx.tone(880, 0.12, 'sine', 0.05); ctx.timeout(() => ctx.tone(660, 0.12, 'sine', 0.05), 120);
      }
      function moveSaucer(dt) {
        const s = saucer;
        s.t += dt;
        s.x += s.dir * 72 * D.speed * dt;
        s.y = wrapV(((s.y0 + Math.sin(s.t * 1.7) * 46) % H + H) % H, H);
        if (s.x < -40 || s.x > W + 40) { saucer = null; return; }
        s.reload -= dt;
        if (s.reload <= 0 && ship.alive && !over) {
          s.reload = D.reload * (0.8 + waveR.next() * 0.5);
          const err = D.aim * Math.max(0.45, 1 - (wave - 3) * 0.07);
          const a = Math.atan2(wd(ship.y - s.y, H), wd(ship.x - s.x, W)) + (waveR.next() - 0.5) * 2 * err;
          eshots.push({ x: s.x, y: s.y, vx: Math.cos(a) * ESHOT_V, vy: Math.sin(a) * ESHOT_V, life: 2.4 });
          ctx.tone(520, 0.07, 'square', 0.02);
        }
        humSnd -= dt;
        if (humSnd <= 0) { humSnd = 0.32; ctx.tone(Math.floor(s.t * 3) % 2 ? 330 : 294, 0.2, 'sine', 0.018); }
      }

      /* ---------- one physics step ---------- */
      function step(dt) {
        time += dt;
        const playing = state === 'play' && !over;
        if (ship.alive && playing) {
          control(dt);
          fireCD -= dt;
          const want = firing.size > 0 || held('fire') || autoFire;
          if (want && fireCD <= 0) fire();
          if (fireCD < 0) fireCD = 0;
          if (ship.thr > 0.05) { thrustSnd -= dt; if (thrustSnd <= 0) { thrustSnd = 0.11; ctx.tone(60 + fx.int(25), 0.1, 'sawtooth', 0.012 + ship.thr * 0.012); } }
        } else if (!ship.alive && !over && ship.respawn > 0) {
          ship.respawn -= dt;
          if (ship.respawn <= 0) respawn();
        }
        for (const k of KINDS) if (power[k] > 0) { power[k] -= dt; if (power[k] <= 0) { power[k] = 0; ctx.tone(300, 0.12, 'triangle', 0.04); } }
        if (comboT > 0) { comboT -= dt; if (comboT <= 0) { combo = 0; mult = 1; } }

        // rocks: their speed is read every step, so the Sandbox slider applies at once
        const rs = ctx.tune('rock') * D.speed;
        for (const rk of rocks) { rk.x = wrapV(rk.x + rk.vx * rs * dt, W); rk.y = wrapV(rk.y + rk.vy * rs * dt, H); rk.a += rk.va * dt; if (rk.hit > 0) rk.hit -= dt; if (rk.cool > 0) rk.cool -= dt; }
        for (const s of shots) { s.x = wrapV(s.x + s.vx * dt, W); s.y = wrapV(s.y + s.vy * dt, H); s.life -= dt; }
        for (const s of eshots) { s.x = wrapV(s.x + s.vx * dt, W); s.y = wrapV(s.y + s.vy * dt, H); s.life -= dt; }
        for (const p of pups) { p.x = wrapV(p.x + p.vx * dt, W); p.y = wrapV(p.y + p.vy * dt, H); p.life -= dt; }
        if (saucer) moveSaucer(dt);

        // shots against rocks, the saucer and power-ups
        for (const s of shots) {
          if (s.life <= 0) continue;
          for (let i = 0; i < rocks.length; i++) {
            const rk = rocks[i], rr = rk.R * 0.92 + 3;
            if (dist2(s, rk) < rr * rr) { s.life = 0; hitRock(i); break; }
          }
          if (s.life > 0 && saucer && dist2(s, saucer) < 18 * 18) { s.life = 0; killSaucer(); }
          if (s.life > 0) for (let i = 0; i < pups.length; i++) if (dist2(s, pups[i]) < 15 * 15) { s.life = 0; collect(i); break; }
        }
        shots = shots.filter((s) => s.life > 0);
        eshots = eshots.filter((s) => s.life > 0);
        pups = pups.filter((p) => p.life > 0);

        // the rocket against everything else
        if (ship.alive && playing) {
          const shielded = power.shield > 0;
          for (let i = 0; i < rocks.length; i++) {
            const rk = rocks[i], rr = rk.R * 0.86 + (shielded ? 18 : SHIP_R);
            if (dist2(ship, rk) < rr * rr) {
              if (shielded) { hitRock(i, true); addShake(3); break; }
              if (ship.inv <= 0) { killShip(); break; }
            }
          }
          if (ship.alive) for (const s of eshots) if (dist2(ship, s) < (shielded ? 20 : SHIP_R) ** 2) {
            if (shielded) { s.life = 0; burst(s.x, s.y, 8, ['#E0679A', '#BFE3F2'], 90, 0.3, 2); ctx.tone(700, 0.05, 'triangle', 0.04); } else if (ship.inv <= 0) { s.life = 0; killShip(); }
          }
          if (ship.alive && saucer && dist2(ship, saucer) < (shielded ? 34 : 26) ** 2) { if (shielded) killSaucer(); else if (ship.inv <= 0) killShip(); }
          if (ship.alive) for (let i = 0; i < pups.length; i++) if (dist2(ship, pups[i]) < 24 * 24) { collect(i); break; }
        }

        // the course of the waves
        if (playing) {
          if (between > 0) { between -= dt; if (between <= 0) startWave(); }
          else if (wave > 0) {
            waveT += dt;
            if (!saucer && waveT >= nextSaucer) { spawnSaucer(); nextSaucer = waveT + (isLevel ? (LV.saucer === 2 ? 12 : 1e9) : 25); }
            if (!rocks.length) waveClear();
          }
        }

        // effects
        for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - 1.8 * dt; p.vy *= 1 - 1.8 * dt; p.life -= dt; }
        parts = parts.filter((p) => p.life > 0);
        for (const c of chunks) { c.x += c.vx * dt; c.y += c.vy * dt; c.a += c.va * dt; c.life -= dt; }
        chunks = chunks.filter((c) => c.life > 0);
        for (const p of pops) { p.y -= 34 * dt; p.life -= dt; }
        pops = pops.filter((p) => p.life > 0);
        for (const r of rings) { r.life -= dt; r.r += (r.max - r.r) * Math.min(1, dt * 12); }
        rings = rings.filter((r) => r.life > 0);
        if (banner.t > 0) banner.t -= dt;
        shake = Math.max(0, shake - dt * 30);
      }

      ctx.loop((dt) => {
        if (state === 'play' && document.querySelector('.modal-bg')) pause(); // the game menu or the gear is open
        if (keys) {
          if (keys.pressed('pause')) { if (state === 'play') pause(); else begin(); }
          if (keys.pressed('fire') && (state === 'ready' || state === 'paused')) begin();
        }
        if (state === 'play' || state === 'over') {
          const n = Math.max(1, Math.ceil(dt / STEP));
          for (let i = 0; i < n; i++) step(dt / n);
        }
        draw();
      });

      /* ---------- drawing ---------- */
      const rm = () => App.reducedMotion();
      /** Draws fn at (x, y) and again on the other side of every edge it overlaps. */
      function around(x, y, r, fn) {
        fn(x, y);
        const ex = x < r ? W : x > W - r ? -W : 0, ey = y < r ? H : y > H - r ? -H : 0;
        if (ex) fn(x + ex, y);
        if (ey) fn(x, y + ey);
        if (ex && ey) fn(x + ex, y + ey);
      }
      const circle = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); };
      const rrect = (x, y, w, hh, r) => { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, hh, r); else g.rect(x, y, w, hh); };
      function text(s, x, y, size, fill, align) {
        g.font = `800 ${size}px system-ui, sans-serif`; g.textAlign = align || 'center'; g.lineJoin = 'round';
        g.lineWidth = Math.max(3, size / 4.5); g.strokeStyle = K; g.strokeText(s, x, y);
        g.fillStyle = fill; g.fillText(s, x, y);
      }

      function drawBack() {
        g.fillStyle = '#1B2340'; g.fillRect(0, 0, W, H);
        g.fillStyle = 'rgba(123, 92, 200, .10)'; circle(80, 150, 130); g.fill();
        g.fillStyle = 'rgba(46, 156, 154, .08)'; circle(W - 70, H - 190, 150); g.fill();
        // a far planet with a ring and a little moon, in muted colours so they never look like rocks
        g.lineWidth = 2; g.strokeStyle = 'rgba(12, 14, 28, .55)';
        g.fillStyle = '#323A66'; circle(W - 40, H - 30, 64); g.fill(); g.stroke();
        g.fillStyle = 'rgba(255, 255, 255, .06)'; circle(W - 58, H - 48, 40); g.fill();
        g.strokeStyle = 'rgba(190, 180, 230, .22)'; g.lineWidth = 5; g.beginPath(); g.ellipse(W - 40, H - 30, 104, 20, -0.35, Math.PI * 0.95, Math.PI * 2.05); g.stroke();
        g.fillStyle = '#3B416E'; g.strokeStyle = 'rgba(12, 14, 28, .55)'; g.lineWidth = 2; circle(W * 0.64, 60, 13); g.fill(); g.stroke();
        const still = rm();
        for (const s of stars) {
          const a = still ? 0.55 : 0.35 + 0.35 * Math.sin(time * 1.6 + s.tw);
          g.fillStyle = `rgba(251, 246, 234, ${a})`; circle(s.x, s.y, s.r); g.fill();
        }
      }
      function rockPath(rk, x, y) {
        const c = Math.cos(rk.a), s = Math.sin(rk.a), R = rk.R;
        g.beginPath();
        rk.pts.forEach((p, i) => { const px = x + (p[0] * c - p[1] * s) * p[2] * R, py = y + (p[0] * s + p[1] * c) * p[2] * R; if (i) g.lineTo(px, py); else g.moveTo(px, py); });
        g.closePath();
      }
      function drawRock(rk, x, y) {
        const col = ROCK[rk.col], R = rk.R, c = Math.cos(rk.a), s = Math.sin(rk.a);
        g.fillStyle = 'rgba(8, 10, 24, .35)'; circle(x + 3, y + 5, R * 0.92); g.fill(); // soft shadow on the dark sky
        rockPath(rk, x, y);
        g.fillStyle = col.d; g.fill();
        g.save(); g.clip();
        // the lit side stays top-left while the rock spins
        g.fillStyle = col.f; circle(x - R * 0.2, y - R * 0.22, R * 0.95); g.fill();
        for (const cr of rk.craters) {
          const cx = x + (cr.x * c - cr.y * s) * R, cy = y + (cr.x * s + cr.y * c) * R, r = cr.s * R;
          // a crater: lit on its lower right inner wall, in shadow at the top left
          g.fillStyle = col.l; circle(cx, cy, r); g.fill();
          g.fillStyle = col.d; circle(cx - r * 0.18, cy - r * 0.18, r * 0.86); g.fill();
        }
        g.restore();
        rockPath(rk, x, y);
        g.strokeStyle = K; g.lineWidth = rk.size === 1 ? 2 : 2.5; g.lineJoin = 'round'; g.stroke();
        g.strokeStyle = 'rgba(255, 255, 255, .5)'; g.lineWidth = rk.size === 1 ? 1.6 : 2.2; g.lineCap = 'round';
        g.beginPath(); g.arc(x - R * 0.1, y - R * 0.1, R * 0.58, Math.PI * 1.08, Math.PI * 1.38); g.stroke();
        if (rk.hp0 > 1 && rk.size < 4) {
          // armour: one metal band with rivets per hit it still takes (a shape, not only a colour)
          for (let b = 0; b < rk.hp - 1; b++) {
            const a = rk.a + b * (Math.PI / 2), ca = Math.cos(a), sa = Math.sin(a), L = R * 0.78;
            g.strokeStyle = K; g.lineWidth = 7; g.beginPath(); g.moveTo(x - ca * L, y - sa * L); g.lineTo(x + ca * L, y + sa * L); g.stroke();
            g.strokeStyle = '#C9CED8'; g.lineWidth = 4; g.beginPath(); g.moveTo(x - ca * L, y - sa * L); g.lineTo(x + ca * L, y + sa * L); g.stroke();
            g.fillStyle = K;
            for (const t of [-0.5, 0, 0.5]) { circle(x + ca * L * t, y + sa * L * t, 1.6); g.fill(); }
          }
        }
        if (rk.hit > 0) { g.globalAlpha = Math.min(1, rk.hit * 6) * 0.55; rockPath(rk, x, y); g.fillStyle = '#FBF6EA'; g.fill(); g.globalAlpha = 1; }
      }
      function drawBossBar() {
        const b = rocks.find((rk) => rk.size === 4);
        if (!b) return;
        const w = 160, x = (W - w) / 2, y = H - 26;
        g.fillStyle = 'rgba(12, 14, 28, .6)'; rrect(x - 6, y - 6, w + 12, 20, 10); g.fill();
        g.fillStyle = 'rgba(255, 255, 255, .2)'; rrect(x, y, w, 8, 4); g.fill();
        g.fillStyle = '#F2C641'; rrect(x, y, Math.max(4, (w * b.hp) / b.hp0), 8, 4); g.fill();
        g.font = '800 11px system-ui, sans-serif'; g.textAlign = 'center'; g.fillStyle = '#FBF6EA'; g.fillText(T(`Boss rock ${b.hp}/${b.hp0}`, `Reuzenrots ${b.hp}/${b.hp0}`), W / 2, y - 9);
      }
      function drawShip(x, y) {
        const blink = ship.inv > 0 ? (rm() ? 0.6 : 0.4 + 0.6 * (Math.floor(ship.inv * 10) % 2)) : 1;
        g.save(); g.translate(x, y); g.rotate(ship.a); g.scale(1.15, 1.15); g.globalAlpha = blink;
        g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = K;
        if (ship.thr > 0.02) {
          const len = 6 + ship.thr * 15 * (0.8 + fx.next() * 0.4);
          g.lineWidth = 1.6; g.fillStyle = '#EE8E33';
          g.beginPath(); g.moveTo(-10, -4.2); g.lineTo(-10 - len, 0); g.lineTo(-10, 4.2); g.closePath(); g.fill(); g.stroke();
          g.fillStyle = '#F2C641'; g.beginPath(); g.moveTo(-10, -2.2); g.lineTo(-10 - len * 0.55, 0); g.lineTo(-10, 2.2); g.closePath(); g.fill();
        }
        g.lineWidth = 2; g.fillStyle = '#3A78C9';
        for (const sg of [-1, 1]) { g.beginPath(); g.moveTo(-2, sg * 5.5); g.lineTo(-11, sg * 11); g.lineTo(-10, sg * 4); g.closePath(); g.fill(); g.stroke(); }
        g.beginPath(); g.moveTo(-10, -5.8); g.lineTo(3, -5.8); g.quadraticCurveTo(12, -5.8, 16, 0); g.quadraticCurveTo(12, 5.8, 3, 5.8); g.lineTo(-10, 5.8); g.quadraticCurveTo(-12, 0, -10, -5.8); g.closePath();
        g.fillStyle = '#FBF6EA'; g.fill();
        g.save(); g.clip();
        g.fillStyle = '#D6453D'; g.fillRect(9, -8, 10, 16);
        g.fillStyle = 'rgba(35, 31, 42, .14)'; g.fillRect(-13, 2.6, 32, 6);
        g.restore();
        g.stroke();
        g.fillStyle = '#8FD3EA'; circle(1, 0, 3); g.fill(); g.lineWidth = 1.6; g.stroke();
        g.fillStyle = 'rgba(255, 255, 255, .85)'; circle(0, -1.1, 1); g.fill();
        if (ship.flash > 0) {
          g.fillStyle = '#FBF6EA'; circle(19, 0, 5); g.fill();
          g.fillStyle = '#F2C641'; circle(19, 0, 3.2); g.fill();
        }
        g.restore();
        if (power.shield > 0) {
          const end = power.shield < 2 && !rm() && Math.floor(power.shield * 8) % 2 === 0;
          g.fillStyle = 'rgba(143, 211, 234, .16)'; circle(x, y, 20); g.fill();
          g.strokeStyle = end ? 'rgba(143, 211, 234, .35)' : 'rgba(143, 211, 234, .9)'; g.lineWidth = 2.5;
          g.setLineDash([7, 5]); g.lineDashOffset = rm() ? 0 : -time * 20; circle(x, y, 20); g.stroke(); g.setLineDash([]);
        } else if (ship.inv > 0) {
          g.strokeStyle = 'rgba(251, 246, 234, .35)'; g.lineWidth = 1.5; g.setLineDash([3, 4]); circle(x, y, 17); g.stroke(); g.setLineDash([]);
        }
      }
      function drawSaucer(x, y) {
        g.lineJoin = 'round'; g.strokeStyle = K; g.lineWidth = 2;
        g.fillStyle = 'rgba(242, 198, 65, .14)'; g.beginPath(); g.ellipse(x, y + 10, 16, 5, 0, 0, TAU); g.fill();
        g.fillStyle = '#BFE3F2'; g.beginPath(); g.ellipse(x, y - 3, 9, 8.5, 0, Math.PI, TAU); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = '#2E9C9A'; g.beginPath(); g.ellipse(x, y + 1, 20, 7, 0, 0, TAU); g.fill(); g.stroke();
        g.fillStyle = 'rgba(35, 31, 42, .22)'; g.beginPath(); g.ellipse(x, y + 1, 20, 7, 0, 0.1, Math.PI - 0.1); g.fill();
        for (let i = -2; i <= 2; i++) {
          const on = (Math.floor(time * 6) + i + 2) % 2 === 0;
          g.fillStyle = on ? '#F2C641' : '#6B5A2A'; circle(x + i * 7, y + 1.5, 1.9); g.fill();
        }
        g.strokeStyle = 'rgba(255, 255, 255, .8)'; g.lineWidth = 1.5; g.lineCap = 'round';
        g.beginPath(); g.arc(x, y - 3, 5.5, Math.PI * 1.15, Math.PI * 1.45); g.stroke();
      }
      function powerIcon(kind, x, y, s) {
        g.save(); g.translate(x, y); g.scale(s, s);
        g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = K; g.lineWidth = 1.4; g.fillStyle = '#FBF6EA';
        if (kind === 'shield') {
          g.beginPath(); g.moveTo(0, -7); g.lineTo(6, -4.5); g.quadraticCurveTo(6, 3.5, 0, 7); g.quadraticCurveTo(-6, 3.5, -6, -4.5); g.closePath(); g.fill(); g.stroke();
        } else if (kind === 'triple') {
          for (const d of [-0.5, 0, 0.5]) { g.save(); g.translate(0, 6); g.rotate(d); rrect(-1.8, -13, 3.6, 7.5, 1.8); g.fill(); g.stroke(); g.restore(); }
        } else {
          g.beginPath(); g.moveTo(1.8, -7.5); g.lineTo(-4.5, 1); g.lineTo(-0.4, 1); g.lineTo(-1.8, 7.5); g.lineTo(4.5, -1); g.lineTo(0.4, -1); g.closePath(); g.fill(); g.stroke();
        }
        g.restore();
      }
      function drawPower(p, x, y) {
        const fade = p.life < 2.5 && (rm() ? p.life < 1 : Math.floor(p.life * 8) % 2 === 0);
        const b = rm() ? 0 : Math.sin(time * 3 + p.ph) * 2;
        g.globalAlpha = fade ? 0.45 : 1;
        g.fillStyle = 'rgba(251, 246, 234, .18)'; circle(x, y + b, 17); g.fill();
        g.fillStyle = POWER[p.kind].col; g.strokeStyle = K; g.lineWidth = 2; circle(x, y + b, 12.5); g.fill(); g.stroke();
        powerIcon(p.kind, x, y + b, 1);
        g.globalAlpha = 1;
      }
      function drawShot(s, x, y, enemy) {
        g.save(); g.translate(x, y);
        g.strokeStyle = K; g.lineWidth = 1.5; g.lineJoin = 'round';
        if (enemy) {
          g.rotate(time * 8); g.fillStyle = '#E0679A';
          g.beginPath(); g.moveTo(0, -5.5); g.lineTo(5.5, 0); g.lineTo(0, 5.5); g.lineTo(-5.5, 0); g.closePath(); g.fill(); g.stroke();
          g.fillStyle = '#FBF6EA'; circle(0, 0, 1.5); g.fill();
        } else {
          g.rotate(Math.atan2(s.vy, s.vx)); g.fillStyle = '#F2C641';
          rrect(-5.5, -2.3, 11, 4.6, 2.3); g.fill(); g.stroke();
        }
        g.restore();
      }
      function drawHud() {
        // power-ups, top left: icon, a timer bar and the seconds left
        let y = 12;
        for (const k of KINDS) {
          if (power[k] <= 0) continue;
          const f = power[k] / POWER[k].dur;
          g.fillStyle = 'rgba(12, 14, 28, .6)'; rrect(8, y, 110, 26, 13); g.fill();
          g.fillStyle = POWER[k].col; g.strokeStyle = K; g.lineWidth = 2; circle(21, y + 13, 10); g.fill(); g.stroke();
          powerIcon(k, 21, y + 13, 0.78);
          g.fillStyle = 'rgba(255, 255, 255, .2)'; rrect(36, y + 9, 56, 8, 4); g.fill();
          g.fillStyle = '#FBF6EA'; rrect(36, y + 9, Math.max(4, 56 * f), 8, 4); g.fill();
          g.font = '800 13px system-ui, sans-serif'; g.textAlign = 'left'; g.fillStyle = '#FBF6EA'; g.fillText(String(Math.ceil(power[k])), 97, y + 18);
          y += 31;
        }
        // combo, top right
        if (combo >= 2) {
          if (mult > 1) text(`×${mult}`, W - 14, 38, 26, '#F2C641', 'right');
          g.font = '700 12px system-ui, sans-serif'; g.textAlign = 'right'; g.fillStyle = 'rgba(251, 246, 234, .85)';
          g.fillText(T(`${combo} in a row`, `${combo} op rij`), W - 14, 54);
          g.fillStyle = 'rgba(255, 255, 255, .2)'; rrect(W - 74, 60, 60, 5, 2.5); g.fill();
          g.fillStyle = '#F2C641'; rrect(W - 74, 60, Math.max(3, 60 * (comboT / COMBO_T)), 5, 2.5); g.fill();
        }
        if (banner.t > 0) {
          g.globalAlpha = Math.min(1, banner.t / 0.4, (2.2 - banner.t) / 0.2 + 0.2);
          text(banner.text, W / 2, H / 2 - 50, 32, '#FBF6EA');
          if (banner.sub) text(banner.sub, W / 2, H / 2 - 22, 15, '#F2C641');
          g.globalAlpha = 1;
        }
      }
      function drawGuides() {
        if (!touch || state !== 'play') return;
        const reach = ctx.tune('stick');
        g.lineWidth = 2;
        if (stick.id != null) {
          g.fillStyle = 'rgba(251, 246, 234, .07)'; g.strokeStyle = 'rgba(251, 246, 234, .4)'; circle(stick.ox, stick.oy, reach); g.fill(); g.stroke();
          g.setLineDash([4, 5]); g.strokeStyle = 'rgba(251, 246, 234, .3)'; circle(stick.ox, stick.oy, reach * 0.42); g.stroke(); g.setLineDash([]);
          const dx = stick.x - stick.ox, dy = stick.y - stick.oy, d = Math.hypot(dx, dy), k = d > reach ? reach / d : 1;
          g.fillStyle = 'rgba(251, 246, 234, .45)'; g.strokeStyle = 'rgba(251, 246, 234, .8)'; circle(stick.ox + dx * k, stick.oy + dy * k, 15); g.fill(); g.stroke();
        } else {
          g.strokeStyle = 'rgba(251, 246, 234, .16)'; circle(70, H - 78, 38); g.stroke();
          g.fillStyle = 'rgba(251, 246, 234, .12)'; circle(70, H - 78, 14); g.fill();
          g.font = '700 12px system-ui, sans-serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(251, 246, 234, .3)'; g.fillText(T('Steer', 'Sturen'), 70, H - 28);
        }
        if (!autoFire) {
          const on = firing.size > 0;
          g.strokeStyle = on ? 'rgba(242, 198, 65, .6)' : 'rgba(251, 246, 234, .16)'; circle(W - 70, H - 78, 32); g.stroke();
          g.beginPath(); g.moveTo(W - 70, H - 100); g.lineTo(W - 70, H - 56); g.moveTo(W - 92, H - 78); g.lineTo(W - 48, H - 78); g.stroke();
          g.font = '700 12px system-ui, sans-serif'; g.textAlign = 'center'; g.fillStyle = on ? 'rgba(242, 198, 65, .7)' : 'rgba(251, 246, 234, .3)'; g.fillText(T('Fire', 'Vuren'), W - 70, H - 28);
        }
      }
      function draw() {
        g.save();
        if (shake > 0.3 && !rm()) g.translate((fx.next() - 0.5) * shake, (fx.next() - 0.5) * shake);
        drawBack();
        for (const p of pups) around(p.x, p.y, 20, (x, y) => drawPower(p, x, y));
        for (const rk of rocks) around(rk.x, rk.y, rk.R + 6, (x, y) => drawRock(rk, x, y));
        for (const c of chunks) {
          const col = c.col;
          g.save(); g.translate(c.x, c.y); g.rotate(c.a); g.globalAlpha = Math.min(1, c.life * 2.5);
          g.beginPath(); c.pts.forEach((p, i) => (i ? g.lineTo(p[0] * c.s, p[1] * c.s) : g.moveTo(p[0] * c.s, p[1] * c.s))); g.closePath();
          g.fillStyle = col.f; g.fill(); g.strokeStyle = K; g.lineWidth = 1.5; g.lineJoin = 'round'; g.stroke();
          g.restore();
        }
        for (const r of rings) { g.strokeStyle = `rgba(251, 246, 234, ${(r.life / 0.45) * 0.7})`; g.lineWidth = 3; circle(r.x, r.y, r.r); g.stroke(); }
        if (saucer) around(saucer.x, saucer.y, 24, drawSaucer);
        for (const s of eshots) drawShot(s, s.x, s.y, true);
        for (const s of shots) drawShot(s, s.x, s.y, false);
        if (ship.alive) around(ship.x, ship.y, 22, drawShip);
        for (const p of parts) { g.globalAlpha = Math.max(0, p.life / p.max); g.fillStyle = p.col; circle(p.x, p.y, p.s); g.fill(); }
        g.globalAlpha = 1;
        for (const p of pops) {
          g.globalAlpha = Math.min(1, p.life * 2.5);
          text(p.text, p.x, p.y, p.big ? 17 : 14, p.big ? '#F2C641' : '#FBF6EA');
        }
        g.globalAlpha = 1;
        g.restore();
        drawGuides();
        drawHud();
        drawBossBar();
      }
      draw();
    },
  });
})(window.App);
