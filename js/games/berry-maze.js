/* Berry Maze: a hedgehog eats every berry in a hedge maze at night while foxes hunt it. A lantern turns the tables
   for a few seconds: the foxes get scared and the hedgehog can chase them back to their burrow.
   Every maze is generated from ctx.rng (mirrored, with loops and no dead ends), so daily challenges, duels and
   levels get the same maze for everyone. */
(function (App) {
  'use strict';
  const T = App.T;
  const css = `
  .bm-wrap { max-width: min(430px, calc((100vh - 250px) * 360 / 408 + 20px)); min-width: min(100%, 260px); padding: 9px; border: 2px solid var(--ill-ink); border-radius: 16px; background: var(--p-wood); box-shadow: 0 4px 0 var(--bm-sh); --bm-sh: var(--ill-shadow); user-select: none; -webkit-user-select: none; touch-action: none; }
  [data-theme="dark"] .bm-wrap { --bm-sh: rgba(0, 0, 0, .6); }
  .bm-wrap canvas { border: 2px solid var(--ill-ink); border-radius: 8px; }
  .bm-wrap .overlay { inset: 9px; border-radius: 8px; background: rgba(35, 31, 42, .28); backdrop-filter: none; }
  .bm-wrap .overlay > div { background: var(--p-paper); color: var(--ill-ink); border: 2px solid var(--ill-ink); border-radius: 14px; padding: 14px 22px; box-shadow: 0 4px 0 rgba(0, 0, 0, .35); animation: pop .3s; }
  .bm-wrap .overlay p { color: #5b5560; }
  .bm-pad { display: grid; grid-template-columns: repeat(3, 58px); grid-template-rows: repeat(2, 50px); gap: 8px; justify-content: center; --bm-sh: var(--ill-shadow); }
  [data-theme="dark"] .bm-pad { --bm-sh: rgba(0, 0, 0, .6); }
  .bm-pad button { border: 2px solid var(--ill-ink); background: var(--p-cream); border-radius: 12px; color: var(--ill-ink); display: grid; place-items: center; cursor: pointer; touch-action: none; box-shadow: 0 4px 0 var(--bm-sh); transition: transform .06s, box-shadow .06s; }
  .bm-pad button:active { transform: translateY(3px); box-shadow: 0 1px 0 var(--bm-sh); }
  .bm-pad button svg { width: 24px; height: 24px; fill: none; stroke: currentColor; stroke-width: 2.6; stroke-linecap: round; stroke-linejoin: round; }
  .bm-pad .up { grid-column: 2; grid-row: 1; }
  .bm-pad .left { grid-column: 1; grid-row: 2; }
  .bm-pad .down { grid-column: 2; grid-row: 2; }
  .bm-pad .right { grid-column: 3; grid-row: 2; }
  .bm-hint { font-size: 13px; color: var(--muted); text-align: center; }
  `;
  const COLS = 15, ROWS = 17, C = 24, W = COLS * C, H = ROWS * C, HX = (COLS - 1) / 2;
  const DEN = { x: HX, y: 7 }, SPAWN = { x: HX, y: ROWS - 2 };
  const LANTERNS = [[1, 1], [COLS - 2, 1], [1, ROWS - 2], [COLS - 2, ROWS - 2]];
  const DIRS = { up: [0, -1], left: [-1, 0], down: [0, 1], right: [1, 0] };
  const ORDER = ['up', 'left', 'down', 'right'];
  const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };
  const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right' };
  const CORNERS = [[COLS, -2], [-1, -2], [COLS, ROWS + 1], [-1, ROWS + 1]];
  const FOX_COLORS = ['#EE8E33', '#D6453D', '#C9A27A', '#9AA3AD'];
  const INK = '#231F2A';
  const PSPEED = 5.5, FSPEED = 4.6;
  const DIFF = { easy: { fox: 0.85, n: 3 }, normal: { fox: 1, n: 4 }, hard: { fox: 1.08, n: 4 } };

  /* Sandbox values (docs/game-contract.md). Speeds are in cells per second; movement steps through whole cells, so
     no speed can pass through a hedge. */
  const pct = (d) => (v) => Math.round((v / d) * 100) + '%';
  const TUNE = [
    { key: 'pspeed', name: T('Hedgehog speed', 'Snelheid egel'), min: 3, max: 8, step: 0.25, def: PSPEED, fmt: pct(PSPEED) },
    { key: 'fspeed', name: T('Fox speed', 'Snelheid vossen'), min: 0.5, max: 1.5, step: 0.05, def: 1, fmt: pct(1) },
    { key: 'fright', name: T('Lantern time', 'Lantaarntijd'), desc: T('How long the foxes stay scared after a lantern.', 'Hoe lang de vossen bang blijven na een lantaarn.'), min: 2, max: 15, step: 0.5, def: 7, fmt: (v) => v + ' s' },
    { key: 'lives', name: T('Lives', 'Levens'), min: 1, max: 9, step: 1, def: 3, restart: true },
    { key: 'loops', name: T('Extra openings', 'Extra doorgangen'), desc: T('How open the maze is.', 'Hoe open het doolhof is.'), min: 0, max: 0.5, step: 0.02, def: 0.12, restart: true, fmt: (v) => Math.round(v * 100) + '%' },
  ];

  /* ---------- the maze ---------- */
  /** A maze of COLS × ROWS cells (1 = hedge): a random spanning tree on the left half, mirrored, then every dead end
      opened up and some extra walls removed, so there is always a way around a fox. */
  function makeMaze(rnd, loops) {
    const wall = new Array(COLS * ROWS).fill(1);
    const open = (x, y) => { wall[y * COLS + x] = 0; wall[y * COLS + (COLS - 1 - x)] = 0; };
    const inRoom = (x, y) => x >= 1 && x <= HX && y >= 1 && y <= ROWS - 2;
    const seen = new Set([DEN.x + ',' + DEN.y]), stack = [[DEN.x, DEN.y]];
    open(DEN.x, DEN.y);
    while (stack.length) {
      const [x, y] = stack[stack.length - 1];
      const nb = [[2, 0], [-2, 0], [0, 2], [0, -2]].filter(([dx, dy]) => inRoom(x + dx, y + dy) && !seen.has(x + dx + ',' + (y + dy)));
      if (!nb.length) { stack.pop(); continue; }
      const [dx, dy] = nb[Math.floor(rnd() * nb.length)];
      open(x + dx / 2, y + dy / 2); open(x + dx, y + dy);
      seen.add(x + dx + ',' + (y + dy)); stack.push([x + dx, y + dy]);
    }
    const isWall = (x, y) => x < 0 || y < 0 || x >= COLS || y >= ROWS || wall[y * COLS + x] === 1;
    const inner = (x, y) => x >= 1 && y >= 1 && x <= COLS - 2 && y <= ROWS - 2;
    // no dead ends
    for (let y = 1; y < ROWS - 1; y += 2) {
      for (let x = 1; x <= HX; x += 2) {
        const exits = ORDER.filter((d) => !isWall(x + DIRS[d][0], y + DIRS[d][1]));
        if (exits.length > 1) continue;
        const shut = ORDER.filter((d) => { const [dx, dy] = DIRS[d]; return isWall(x + dx, y + dy) && inner(x + dx * 2, y + dy * 2); });
        if (shut.length) { const [dx, dy] = DIRS[shut[Math.floor(rnd() * shut.length)]]; open(x + dx, y + dy); }
      }
    }
    // extra loops: walls between two cells, never the pillars between four
    for (let y = 1; y < ROWS - 1; y++) {
      for (let x = 1; x <= HX; x++) {
        if ((x % 2) === (y % 2) || !isWall(x, y)) continue;
        if (rnd() < loops) open(x, y);
      }
    }
    return wall;
  }

  /* ---------- levels: three worlds of ten, then endless ---------- */
  function mazeLevel(n, k) {
    let o;
    if (k) o = { diff: 'hard', foxes: 4, stage: Math.round(App.levels.grow(k, 6, 14, 20)) };
    else {
      const w = Math.floor((n - 1) / 10), i = (n - 1) % 10;
      o = [{ diff: 'easy', foxes: i < 4 ? 2 : 3 }, { diff: 'normal', foxes: i < 3 ? 3 : 4 }, { diff: 'hard', foxes: 4 }][w];
      o.stage = 1 + i + w * 2;
    }
    return {
      options: o,
      goal: T('Eat every berry', 'Eet alle bessen') + ' · ' + T(o.foxes + ' foxes', o.foxes + ' vossen'),
      stars: (r) => (r.data && r.data.lost === 0 ? 3 : r.data && r.data.lost === 1 ? 2 : 1),
      starsText: T('Stars: 3★ without being caught · 2★ caught once', 'Sterren: 3★ zonder gepakt te worden · 2★ één keer gepakt'),
    };
  }

  /* ---------- drawing ---------- */
  function drawMaze(wall) {
    const dpr = Math.min(3, devicePixelRatio || 1);
    const off = document.createElement('canvas');
    off.width = W * dpr; off.height = H * dpr;
    const g = off.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    // sandy paths with a few pebbles
    g.fillStyle = '#E3CF9E'; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(120, 82, 40, .18)';
    for (let i = 0; i < 70; i++) { g.beginPath(); g.arc((i * 97) % W, (i * 61) % H, 1 + (i % 3) * 0.4, 0, 7); g.fill(); }
    const isWall = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS && wall[y * COLS + x] === 1;
    // hedges: an ink layer, then the green on top, joined to their neighbours
    const shape = (grow) => {
      g.beginPath();
      for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
          if (!isWall(x, y)) continue;
          const px = x * C, py = y * C, m = 3 - grow;
          g.roundRect(px + m, py + m, C - m * 2, C - m * 2, 6);
          if (isWall(x + 1, y)) g.rect(px + C / 2, py + m, C, C - m * 2);
          if (isWall(x, y + 1)) g.rect(px + m, py + C / 2, C - m * 2, C);
        }
      }
    };
    g.fillStyle = 'rgba(35, 31, 42, .25)'; g.save(); g.translate(0, 3); shape(0); g.fill(); g.restore();
    g.fillStyle = INK; shape(2); g.fill();
    g.fillStyle = '#4E9F5E'; shape(0); g.fill();
    // leaves: small light and dark dots on the hedges
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (!isWall(x, y)) continue;
        const s = (x * 7 + y * 13) % 5;
        g.fillStyle = 'rgba(255, 255, 255, .22)'; g.beginPath(); g.arc(x * C + 7 + s, y * C + 8, 2.4, 0, 7); g.fill();
        g.fillStyle = 'rgba(20, 60, 30, .3)'; g.beginPath(); g.arc(x * C + 15 - s, y * C + 15, 2.2, 0, 7); g.fill();
      }
    }
    // the foxes' burrow
    const bx = DEN.x * C + C / 2, by = DEN.y * C + C / 2;
    g.fillStyle = '#8A6238'; g.strokeStyle = INK; g.lineWidth = 2;
    g.beginPath(); g.ellipse(bx, by + 3, C * 0.55, C * 0.4, 0, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#2B2117'; g.beginPath(); g.ellipse(bx, by + 4, C * 0.36, C * 0.24, 0, 0, 7); g.fill();
    return off;
  }
  function drawBerry(g, x, y) {
    g.fillStyle = '#B8323F'; g.strokeStyle = INK; g.lineWidth = 1.2;
    g.beginPath(); g.arc(x, y, 3.4, 0, 7); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255, 255, 255, .7)'; g.beginPath(); g.arc(x - 1.1, y - 1.1, 1, 0, 7); g.fill();
  }
  function drawLantern(g, x, y, t, calm) {
    const p = calm ? 0 : Math.sin(t * 5);
    g.fillStyle = 'rgba(242, 198, 65, .28)'; g.beginPath(); g.arc(x, y, 10 + p * 2, 0, 7); g.fill();
    g.strokeStyle = INK; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(x - 3, y - 7); g.quadraticCurveTo(x, y - 11, x + 3, y - 7); g.stroke();
    g.fillStyle = '#F2C641'; g.beginPath(); g.roundRect(x - 5, y - 7, 10, 13, 3); g.fill(); g.stroke();
    g.fillStyle = '#FBF6EA'; g.beginPath(); g.ellipse(x, y, 2.2, 3.4, 0, 0, 7); g.fill();
    g.fillStyle = INK; g.fillRect(x - 5, y + 5, 10, 2.2);
  }
  function drawPear(g, x, y) {
    g.strokeStyle = INK; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(x, y - 6); g.lineTo(x + 1.5, y - 10); g.stroke();
    g.fillStyle = '#A8C94A';
    g.beginPath(); g.arc(x, y + 2.5, 6, 0, 7); g.arc(x, y - 3, 3.6, 0, 7); g.fill();
    g.beginPath(); g.arc(x, y + 2.5, 6, -1.1, Math.PI + 1.1); g.stroke();
    g.beginPath(); g.arc(x, y - 3, 3.6, Math.PI + 0.6, -0.6); g.stroke();
    g.fillStyle = 'rgba(255, 255, 255, .55)'; g.beginPath(); g.arc(x - 2.4, y + 1, 1.4, 0, 7); g.fill();
  }
  /** The hedgehog, drawn facing right and turned to its direction. */
  function drawHog(g, x, y, dir, t, moving, caught) {
    g.save(); g.translate(x, y);
    if (dir === 'left') g.scale(-1, 1); else if (dir === 'up') g.rotate(-Math.PI / 2); else if (dir === 'down') g.rotate(Math.PI / 2);
    if (caught) { g.rotate(caught * 8); g.scale(1 - caught * 0.6, 1 - caught * 0.6); }
    const r = 9.5, bob = moving ? Math.sin(t * 22) * 0.8 : 0;
    g.fillStyle = 'rgba(35, 31, 42, .25)'; g.beginPath(); g.ellipse(0, r - 1, r, 3, 0, 0, 7); g.fill();
    // spines along the back
    g.beginPath();
    const n = 13;
    for (let i = 0; i <= n; i++) {
      const a = Math.PI * 0.42 + (i / n) * Math.PI * 1.16, q = i % 2 ? r * 0.85 : r * 1.28;
      g.lineTo(Math.cos(a) * q - 1, Math.sin(a) * q + bob);
    }
    g.closePath(); g.fillStyle = '#6B4A2F'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.6; g.lineJoin = 'round'; g.stroke();
    // face
    g.fillStyle = '#E8CFA0';
    g.beginPath(); g.moveTo(-1, -r * 0.8 + bob); g.quadraticCurveTo(r * 1.05, -r * 0.45 + bob, r * 1.05, bob); g.quadraticCurveTo(r * 1.05, r * 0.45 + bob, -1, r * 0.8 + bob); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = INK; g.beginPath(); g.arc(r * 1.05, bob, 2.1, 0, 7); g.fill();
    g.beginPath(); g.arc(r * 0.45, -r * 0.28 + bob, 1.7, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(r * 0.45 + 0.5, -r * 0.28 - 0.6 + bob, 0.6, 0, 7); g.fill();
    g.fillStyle = 'rgba(224, 103, 154, .5)'; g.beginPath(); g.arc(r * 0.4, r * 0.28 + bob, 1.8, 0, 7); g.fill();
    g.restore();
  }
  /** A fox head with ears; looks in its direction. Scared foxes turn blue with a wobbly mouth (and flash white near
      the end), so the change never rests on colour alone. */
  function drawFox(g, x, y, i, dir, scared, flash, peek) {
    const [dx, dy] = dir ? DIRS[dir] : [0, 0];
    g.save(); g.translate(x, y);
    if (peek) { g.translate(0, 4); g.scale(0.72, 0.72); }
    const body = scared ? (flash ? '#FBF6EA' : '#5E7FA8') : FOX_COLORS[i % 4];
    g.strokeStyle = INK; g.lineWidth = 1.6; g.lineJoin = 'round';
    g.fillStyle = 'rgba(35, 31, 42, .25)'; g.beginPath(); g.ellipse(0, 10, 9, 2.6, 0, 0, 7); g.fill();
    g.fillStyle = body;
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 8.5, -3); g.lineTo(s * 6.5, -12.5); g.lineTo(s * 1.5, -6.5); g.closePath(); g.fill(); g.stroke(); }
    g.fillStyle = INK; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 6.8, -5); g.lineTo(s * 6.4, -9.5); g.lineTo(s * 3.8, -6.2); g.closePath(); g.fill(); }
    g.fillStyle = body; g.beginPath(); g.ellipse(0, 0, 9.5, 8.6, 0, 0, 7); g.fill(); g.stroke();
    g.fillStyle = scared ? '#C9D6E8' : '#FBF6EA';
    g.beginPath(); g.moveTo(-7, 1.5); g.quadraticCurveTo(0, 0, 7, 1.5); g.lineTo(0, 9); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = INK; g.beginPath(); g.arc(0, 7.4, 1.8, 0, 7); g.fill();
    if (scared) {
      g.beginPath(); g.arc(-3.4, -2, 1.2, 0, 7); g.arc(3.4, -2, 1.2, 0, 7); g.fill();
      g.lineWidth = 1.2; g.beginPath(); g.moveTo(-4, 4.6); for (let k = 1; k <= 4; k++) g.lineTo(-4 + k * 2, k % 2 ? 3.4 : 4.6); g.stroke();
    } else {
      g.fillStyle = '#fff';
      g.beginPath(); g.arc(-3.6, -2, 2.6, 0, 7); g.fill(); g.stroke();
      g.beginPath(); g.arc(3.6, -2, 2.6, 0, 7); g.fill(); g.stroke();
      g.fillStyle = INK;
      g.beginPath(); g.arc(-3.6 + dx * 1.1, -2 + dy * 1.1, 1.2, 0, 7); g.arc(3.6 + dx * 1.1, -2 + dy * 1.1, 1.2, 0, 7); g.fill();
    }
    g.restore();
  }

  App.register({
    id: 'berry-maze', name: T('Berry Maze', 'Bessendoolhof'), cat: 'arcade',
    by: 'IAMichan', added: '2026-12-12',
    desc: T('Guide a hedgehog through the hedges, eat every berry and outsmart the foxes.', 'Loods een egel door de heggen, eet alle bessen en wees de vossen te slim af.'),
    tags: 'maze chase hedgehog fox berries dots pac-man pacman',
    daily: true,
    score: { unit: 'points', better: 'max' },
    icon: '<path d="M4 4h16v16H4zM9 4v6M4 14h5M15 9v11M15 9h-2"/><circle cx="11.5" cy="15.5" r="1.3"/><circle cx="18" cy="6.5" r=".6"/>',
    bestLabel: (s) => { const v = s.get('best:score', null); return v ? v + T(' points', ' punten') : null; },
    controls: [
      { keys: ['Arrows', 'WASD'], pad: 'dpad', touch: T('Swipe or tap the arrows', 'Vegen of tik op de pijlen'), do: T('Steer', 'Sturen') },
      { keys: ['Space', 'P'], pad: 'A', touch: T('Tap to start or continue', 'Tik om te starten of verder te gaan'), do: T('Start or pause', 'Starten of pauze') },
    ],
    help: T(`<p>Steer the hedgehog through the hedge maze and eat every berry. Then a new maze grows, and the foxes get a little faster.</p>
      <ul><li>Swipe, use the arrow keys or WASD, or tap the arrows. You can choose your next turn early: the hedgehog takes it at the first opening.</li>
      <li>A fox that catches you costs a life.</li>
      <li>Grab a <b>lantern</b> in a corner: for a few seconds the foxes turn blue and scared. Catch them then for 200, 400, 800 and 1600 points. When they flash white, they are about to recover.</li>
      <li>A <b>pear</b> sometimes appears where you started. It's worth extra points.</li></ul>
      <p>A berry is 10 points, a lantern 50. In the <b>levels</b> you clear one maze; you get three stars if no fox catches you.</p>`,
    `<p>Stuur de egel door het heggendoolhof en eet alle bessen op. Dan groeit er een nieuw doolhof en worden de vossen iets sneller.</p>
      <ul><li>Veeg, gebruik de pijltjes of WASD, of tik op de pijlen. Je kunt je volgende afslag alvast kiezen: de egel neemt hem bij de eerste opening.</li>
      <li>Een vos die je pakt kost een leven.</li>
      <li>Pak een <b>lantaarn</b> in een hoek: een paar seconden worden de vossen blauw en bang. Vang ze dan voor 200, 400, 800 en 1600 punten. Knipperen ze wit, dan zijn ze bijna weer de oude.</li>
      <li>Soms verschijnt er een <b>peer</b> waar je begon. Die levert extra punten op.</li></ul>
      <p>Een bes is 10 punten, een lantaarn 50. In de <b>levels</b> maak je één doolhof leeg; zonder dat een vos je pakt krijg je drie sterren.</p>`),
    css,
    tune: TUNE,
    levels: {
      count: 30,
      get: mazeLevel,
      endless: (k, n) => mazeLevel(n, k),
      worlds: [[T('Garden Path', 'Tuinpad'), 1], [T('Moonlit Hedges', 'Heggen bij maanlicht'), 11], [T('Fox Woods', 'Vossenbos'), 21]],
    },
    achievements: [
      { id: 'combo4', name: T('Fox Chaser', 'Vossenjager'), desc: T('Catch all four foxes with one lantern.', 'Vang alle vier de vossen met één lantaarn.'), icon: 'bolt', test: (e) => e.data && e.data.combo >= 4 },
      { id: 'maze3', name: T('Hedge Walker', 'Heggenloper'), desc: T('Clear three mazes in one game.', 'Maak drie doolhoven leeg in één potje.'), icon: 'chart', test: (e) => e.data && e.data.cleared >= 3 },
      { id: 'clean', name: T('Untouchable', 'Onaantastbaar'), desc: T('Clear a maze without being caught.', 'Maak een doolhof leeg zonder gepakt te worden.'), icon: 'starFill', test: (e) => e.data && e.data.clean },
      { id: 's10k', name: T('Berry Feast', 'Bessenfeest'), desc: T('Score 10,000 points in one game.', 'Haal 10.000 punten in één potje.'), icon: 'trophy', test: (e) => e.mode !== 'level' && e.score >= 10000 },
      { id: 'berries2000', name: T('Berry Picker', 'Bessenplukker'), desc: T('Eat 2,000 berries in total.', 'Eet in totaal 2.000 bessen.'), icon: 'crown', test: () => App.records('berry-maze').get('stat:berries', 0) >= 2000 },
    ],
    mount(root, ctx) {
      const { h } = ctx;
      const lvl = ctx.mode === 'level';
      const diff = ctx.option('diff', 'normal');
      const D = DIFF[diff] || DIFF.normal;
      const nFoxes = lvl ? ctx.option('foxes', 4) : D.n;
      let stage = lvl ? ctx.option('stage', 1) : 1;
      const best = ctx.best('score') || 0;
      const lives0 = ctx.tune('lives');
      let lives = lives0;
      const bar = ctx.bar([
        { key: 's', label: 'Score', value: 0, hl: true },
        { key: 'l', label: T('Lives', 'Levens'), value: lives },
        lvl ? { key: 'b', label: T('Berries', 'Bessen'), value: '–' } : { key: 'b', label: T('Maze', 'Doolhof'), value: 1 },
      ]);
      root.appendChild(bar);
      if (!lvl) root.appendChild(h('div', { class: 'g-row' }, ctx.optionSeg('diff', [['easy', T('Easy', 'Makkelijk')], ['normal', T('Normal', 'Normaal')], ['hard', T('Hard', 'Moeilijk')]], 'normal')));
      const { wrap, cv, g } = ctx.canvas(W, H);
      wrap.classList.add('bm-wrap');
      const calm = App.reducedMotion();
      const rnd = () => ctx.rng.next();

      // state
      let wall, mazeImg, food, foodLeft, foodTotal, pear = null, pearsShown = 0;
      let score = 0, state = 'ready', stateT = 0, t = 0, playT = 0, fright = 0, chain = 0, combo = 0, bestCombo = 0;
      let cleared = 0, lost = 0, lostThisMaze = 0, clean = false, berries = 0, foxesCaught = 0, phaseT = 0;
      const floats = [];
      const hog = { x: SPAWN.x, y: SPAWN.y, tx: SPAWN.x, ty: SPAWN.y, p: 0, dir: null, face: 'left' };
      let want = null;
      const foxes = Array.from({ length: nFoxes }, (_, i) => ({ i, x: DEN.x, y: DEN.y, tx: DEN.x, ty: DEN.y, p: 0, dir: null, mode: 'wait', wait: 0, scared: false }));

      const open = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS && wall[y * COLS + x] === 0;
      const canGo = (e, d) => open(e.x + DIRS[d][0], e.y + DIRS[d][1]);
      const pos = (e) => ({ x: (e.x + (e.tx - e.x) * e.p) * C + C / 2, y: (e.y + (e.ty - e.y) * e.p) * C + C / 2 });
      const set = (e, d) => { e.dir = d; if (d) { e.tx = e.x + DIRS[d][0]; e.ty = e.y + DIRS[d][1]; } else { e.tx = e.x; e.ty = e.y; e.p = 0; } };

      function newMaze() {
        wall = makeMaze(rnd, ctx.tune('loops'));
        mazeImg = drawMaze(wall);
        food = new Uint8Array(COLS * ROWS); // 1 berry, 2 lantern
        foodLeft = 0;
        for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
          if (!open(x, y) || (x === SPAWN.x && y === SPAWN.y) || (x === DEN.x && y === DEN.y)) continue;
          food[y * COLS + x] = 1; foodLeft++;
        }
        for (const [x, y] of LANTERNS) if (open(x, y)) { if (!food[y * COLS + x]) foodLeft++; food[y * COLS + x] = 2; }
        foodTotal = foodLeft; pear = null; pearsShown = 0; lostThisMaze = 0;
        showFood();
        resetActors();
      }
      function resetActors() {
        Object.assign(hog, { x: SPAWN.x, y: SPAWN.y, tx: SPAWN.x, ty: SPAWN.y, p: 0, dir: null, face: 'left' });
        want = null; fright = 0; chain = 0; phaseT = 0;
        foxes.forEach((f, i) => Object.assign(f, { x: DEN.x, y: DEN.y, tx: DEN.x, ty: DEN.y, p: 0, dir: null, mode: 'wait', wait: 1 + i * 2.6, scared: false }));
      }
      const showFood = () => { if (lvl) bar.set('b', foodLeft); };

      // speeds (read live, so the Sandbox sliders apply at once)
      const hogSpeed = () => ctx.tune('pspeed') * (1 + Math.min(0.12, (stage - 1) * 0.02));
      const foxSpeed = (f) => FSPEED * D.fox * (1 + Math.min(0.18, (stage - 1) * 0.03)) * ctx.tune('fspeed') * (f.scared ? 0.55 : 1);
      const frightTime = () => ctx.tune('fright') * Math.max(0.35, 1 - (stage - 1) * 0.07);

      // overlay
      const ov = h('div', { class: 'overlay' });
      const showOverlay = (title, text) => { ov.replaceChildren(h('div', null, h('h3', null, title), h('p', null, text))); if (!ov.parentNode) wrap.appendChild(ov); };
      const hideOverlay = () => ov.remove();
      const touch = matchMedia('(pointer: coarse)').matches;
      showOverlay(T('Tap to start', 'Tik om te starten'), touch ? T('Swipe to steer', 'Swipe om te sturen') : T('Arrow keys or WASD to steer', 'Pijltjes of WASD om te sturen'));
      ctx.on(ov, 'pointerup', (e) => { e.stopPropagation(); go(); });
      function go() { if (state === 'ready' || state === 'paused') { state = 'play'; hideOverlay(); ctx.sfx.tap(); } }
      function pause() { if (state !== 'play') return; state = 'paused'; showOverlay(T('Paused', 'Pauze'), T('Tap to continue', 'Tik om verder te gaan')); }
      ctx.on(document, 'visibilitychange', () => { if (document.hidden) pause(); });
      ctx.on(window, 'blur', pause);

      function steer(d) {
        if (state === 'ready' || state === 'paused') go();
        want = d;
        // turn around at once, also halfway between two cells
        if (hog.dir && d === OPP[hog.dir]) { [hog.x, hog.tx] = [hog.tx, hog.x]; [hog.y, hog.ty] = [hog.ty, hog.y]; hog.p = 1 - hog.p; hog.dir = d; hog.face = d; }
      }
      ctx.keys((e) => {
        if (e.key === ' ' || e.key === 'p' || e.key === 'P') { e.preventDefault(); if (state === 'play') pause(); else go(); return; }
        const d = KEYS[e.key];
        if (d) { e.preventDefault(); steer(d); }
      });
      let sx = 0, sy = 0, down = false;
      ctx.on(cv, 'pointerdown', (e) => { down = true; sx = e.clientX; sy = e.clientY; if (state === 'ready' || state === 'paused') go(); });
      ctx.on(cv, 'pointermove', (e) => {
        if (!down) return;
        const dx = e.clientX - sx, dy = e.clientY - sy;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
        steer(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
        sx = e.clientX; sy = e.clientY;
      });
      ctx.on(window, 'pointerup', () => (down = false));
      ctx.on(window, 'pointercancel', () => (down = false));
      if (touch) {
        const arrow = { up: 'M6 15l6-6 6 6', down: 'M6 9l6 6 6-6', left: 'M15 6l-6 6 6 6', right: 'M9 6l6 6-6 6' };
        root.appendChild(h('div', { class: 'bm-pad' }, Object.keys(arrow).map((d) => {
          const b = h('button', { class: d, 'aria-label': { up: T('Up', 'Omhoog'), down: T('Down', 'Omlaag'), left: T('Left', 'Links'), right: T('Right', 'Rechts') }[d], html: `<svg viewBox="0 0 24 24"><path d="${arrow[d]}"/></svg>` });
          ctx.on(b, 'pointerdown', (e) => { e.preventDefault(); steer(d); });
          return b;
        })));
      } else root.appendChild(h('div', { class: 'bm-hint' }, T('Arrow keys or WASD · space pauses', 'Pijltjes of WASD · spatie pauzeert')));

      const addScore = (n, x, y) => { score += n; bar.set('s', score); if (x != null) floats.push({ x, y, n, t: 0 }); };

      /* ---------- moving ---------- */
      function hogArrive() {
        eat(hog.x, hog.y);
        if (want && canGo(hog, want)) set(hog, want);
        else if (!hog.dir || !canGo(hog, hog.dir)) set(hog, null);
        else set(hog, hog.dir);
        if (hog.dir) hog.face = hog.dir;
      }
      function moveHog(dt) {
        if (!hog.dir) { if (want && canGo(hog, want)) { set(hog, want); hog.face = want; } else return; }
        hog.p += hogSpeed() * dt;
        while (hog.p >= 1 && hog.dir) { hog.p -= 1; hog.x = hog.tx; hog.y = hog.ty; hogArrive(); }
      }
      function foxTarget(f) {
        if (!fright && (phaseT < 5 || (phaseT >= 25 && phaseT < 30) || (phaseT >= 50 && phaseT < 54))) return CORNERS[f.i];
        const hx = hog.x, hy = hog.y, [ddx, ddy] = hog.dir ? DIRS[hog.dir] : [0, 0];
        if (f.i === 1) return [hx + ddx * 4, hy + ddy * 4];
        if (f.i === 2) return (f.x - hx) ** 2 + (f.y - hy) ** 2 > 36 ? [hx, hy] : CORNERS[2];
        if (f.i === 3) return [hx - ddx * 3, hy - ddy * 3];
        return [hx, hy];
      }
      function foxArrive(f) {
        let opts = ORDER.filter((d) => canGo(f, d) && d !== OPP[f.dir]);
        if (!opts.length) opts = ORDER.filter((d) => canGo(f, d));
        if (!opts.length) return set(f, null);
        if (f.scared || (f.i === 3 && rnd() < 0.35)) return set(f, opts[Math.floor(rnd() * opts.length)]);
        const [gx, gy] = foxTarget(f);
        let bestD = null, bestV = Infinity;
        for (const d of opts) { const nx = f.x + DIRS[d][0], ny = f.y + DIRS[d][1], v = (nx - gx) ** 2 + (ny - gy) ** 2; if (v < bestV) { bestV = v; bestD = d; } }
        set(f, bestD);
      }
      function moveFox(f, dt) {
        if (f.mode === 'wait' || f.mode === 'gone') {
          f.wait -= dt;
          if (f.wait <= 0) { f.mode = 'out'; f.scared = false; f.dir = null; foxArrive(f); }
          return;
        }
        if (!f.dir) foxArrive(f);
        if (!f.dir) return;
        f.p += foxSpeed(f) * dt;
        while (f.p >= 1 && f.dir) { f.p -= 1; f.x = f.tx; f.y = f.ty; foxArrive(f); }
      }

      function eat(x, y) {
        const c = y * COLS + x, k = food[c];
        if (k) {
          food[c] = 0; foodLeft--; showFood();
          if (k === 1) { addScore(10); berries++; ctx.tone(660 + (berries % 2) * 90, 0.04, 'triangle', 0.025); }
          else {
            addScore(50, x * C + C / 2, y * C + C / 2);
            fright = frightTime(); chain = 0; combo = 0;
            foxes.forEach((f) => { if (f.mode === 'out') { f.scared = true; if (f.dir) { [f.x, f.tx] = [f.tx, f.x]; [f.y, f.ty] = [f.ty, f.y]; f.p = 1 - f.p; f.dir = OPP[f.dir]; } } });
            ctx.tone(330, 0.2, 'sine', 0.05); ctx.vibrate(10);
          }
          const eaten = foodTotal - foodLeft;
          if (!pear && ((pearsShown === 0 && eaten >= foodTotal * 0.35) || (pearsShown === 1 && eaten >= foodTotal * 0.7))) { pearsShown++; pear = { life: 9 }; }
          if (!foodLeft) clearMaze();
        }
        if (pear && x === SPAWN.x && y === SPAWN.y) {
          addScore(100 * Math.min(stage, 10), x * C + C / 2, y * C + C / 2); pear = null;
          ctx.tone(880, 0.12, 'sine', 0.05);
        }
      }

      function clearMaze() {
        cleared++;
        if (!lostThisMaze) clean = true;
        state = 'clear'; stateT = 0;
        ctx.sfx.good();
      }
      function caught() {
        lives--; lost++; lostThisMaze++;
        bar.set('l', lives);
        state = 'caught'; stateT = 0;
        ctx.sfx.bad(); ctx.vibrate([20, 40, 20]);
      }
      function finish() {
        state = 'over';
        ctx.setStat('berries', ctx.stat('berries', 0) + berries);
        const data = { cleared, lost, combo: bestCombo, clean, foxes: foxesCaught, time: Math.round(playT) };
        const stats = [['Score', score], [T('Mazes cleared', 'Doolhoven leeg'), cleared], [T('Foxes caught', 'Vossen gevangen'), foxesCaught]];
        if (lvl) {
          const won = cleared > 0;
          return ctx.finish({
            win: won, score, data, stats,
            title: won ? T('Maze cleared', 'Doolhof leeg') : T('Caught', 'Gepakt'),
            text: won ? (lost ? T(`The foxes caught you ${lost}×.`, `De vossen pakten je ${lost}×.`) : T('Not a single fox caught you.', 'Geen enkele vos kreeg je te pakken.')) : T(`${foodLeft} berries were left.`, `Er waren nog ${foodLeft} bessen over.`),
          });
        }
        ctx.setBest('score', score, 'max');
        ctx.finish({
          win: cleared > 0, score, data, stats,
          title: score > best && best ? T('New best', 'Nieuw record') : T('Caught', 'Gepakt'),
          text: cleared ? T(`You cleared ${cleared} ${cleared === 1 ? 'maze' : 'mazes'}.`, `Je maakte ${cleared} ${cleared === 1 ? 'doolhof' : 'doolhoven'} leeg.`) : T('Eat every berry to reach the next maze.', 'Eet alle bessen op om naar het volgende doolhof te gaan.'),
        });
      }

      function hits() {
        const hp = pos(hog);
        for (const f of foxes) {
          if (f.mode !== 'out') continue;
          const fp = pos(f);
          if ((fp.x - hp.x) ** 2 + (fp.y - hp.y) ** 2 > (C * 0.62) ** 2) continue;
          if (f.scared) {
            const pts = 200 * 2 ** Math.min(chain, 3);
            chain++; combo++; bestCombo = Math.max(bestCombo, combo); foxesCaught++;
            addScore(pts, fp.x, fp.y);
            Object.assign(f, { mode: 'gone', wait: 4, scared: false, x: DEN.x, y: DEN.y, tx: DEN.x, ty: DEN.y, p: 0, dir: null });
            ctx.tone(520 + chain * 160, 0.12, 'square', 0.04);
          } else return caught();
        }
      }

      let pal = 0;
      ctx.loop((rawDt) => {
        if (document.querySelector('.modal-bg')) pause(); // help or settings open (touch has no pause key)
        const dt = Math.min(rawDt, 0.05);
        t += dt;
        if (state === 'play') {
          playT += dt;
          if (fright > 0) { fright -= dt; if (fright <= 0) { fright = 0; foxes.forEach((f) => (f.scared = false)); } } else phaseT += dt;
          if (pear && (pear.life -= dt) <= 0) pear = null;
          moveHog(dt);
          if (state === 'play') { foxes.forEach((f) => moveFox(f, dt)); hits(); }
        } else if (state === 'caught') {
          stateT += dt;
          if (stateT > 1.4) {
            if (lives <= 0) finish();
            else { resetActors(); state = 'play'; }
          }
        } else if (state === 'clear') {
          stateT += dt;
          if (stateT > 1.3) {
            if (lvl) finish();
            else { stage++; bar.set('b', stage); newMaze(); state = 'play'; ctx.toast(T(`Maze ${stage}`, `Doolhof ${stage}`)); }
          }
        }
        for (const fl of floats) fl.t += dt;
        while (floats.length && floats[0].t > 1) floats.shift();
        draw();
      });

      function draw() {
        g.drawImage(mazeImg, 0, 0, W, H);
        for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
          const k = food[y * COLS + x];
          if (k === 1) drawBerry(g, x * C + C / 2, y * C + C / 2);
          else if (k === 2) drawLantern(g, x * C + C / 2, y * C + C / 2 + 1, t, calm);
        }
        if (pear && (pear.life > 2 || Math.floor(t * 8) % 2 === 0)) drawPear(g, SPAWN.x * C + C / 2, SPAWN.y * C + C / 2);
        const flash = fright > 0 && fright < 2 && Math.floor(t * 6) % 2 === 0;
        for (const f of foxes) {
          if (f.mode === 'gone') continue;
          const p = pos(f);
          drawFox(g, p.x, p.y, f.i, f.dir, f.scared, flash, f.mode === 'wait');
        }
        const hp = pos(hog);
        drawHog(g, hp.x, hp.y, hog.face, t, state === 'play' && !!hog.dir, state === 'caught' ? Math.min(1, stateT / 1.2) : 0);
        // night: a soft dark vignette, lighter during a lantern
        if (!pal) { pal = g.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.75); pal.addColorStop(0, 'rgba(20, 24, 48, 0)'); pal.addColorStop(1, 'rgba(20, 24, 48, .35)'); }
        g.fillStyle = pal; g.fillRect(0, 0, W, H);
        if (fright > 0 && !calm) { g.fillStyle = `rgba(242, 198, 65, ${0.06 + 0.04 * Math.sin(t * 6)})`; g.fillRect(0, 0, W, H); }
        g.font = '800 12px system-ui, sans-serif'; g.textAlign = 'center'; g.lineWidth = 3; g.lineJoin = 'round';
        for (const fl of floats) {
          const y = fl.y - 6 - fl.t * 18;
          g.globalAlpha = 1 - fl.t; g.strokeStyle = INK; g.strokeText(fl.n, fl.x, y); g.fillStyle = '#FBF6EA'; g.fillText(fl.n, fl.x, y);
        }
        g.globalAlpha = 1;
        if (state === 'clear' && Math.floor(stateT * 6) % 2 === 0) { g.fillStyle = 'rgba(251, 246, 234, .25)'; g.fillRect(0, 0, W, H); }
      }

      newMaze();
      draw();
    },
  });
})(App);
