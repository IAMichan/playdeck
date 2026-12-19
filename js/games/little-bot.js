/* Little Bot: a 2.5D isometric diorama puzzle game inspired by Mekorama.
   Tap walkable tiles to guide the little robot along shortest paths, rotate the 3D diorama
   in 90° steps to spot hidden stairs and tunnels, press colour-coded switches to toggle
   bridges, and drag or tap orange sliders and vertical lifts to ride across gaps and floors.
   Includes 30 handcrafted BFS-verified levels across 3 chapters, plus 8-way symmetric
   seeded variants for solo, daily and duel modes. */
(function (App) {
  'use strict';
  const T = App.T;

  /* ---------- constants & palette ---------- */
  const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // 0:N(-y), 1:E(+x), 2:S(+y), 3:W(-x)
  const STAIR_DIR = { '^': 0, '>': 1, v: 2, '<': 3 };
  const DIR_CHAR = ['^', '>', 'v', '<'];
  const ISO_Y = 0.54;
  const INK = '#231F2A';
  const CH_COL = [
    { top: '#2E9C9A', left: '#237D7B', right: '#1B6361', glow: '#64D9D6' }, // ch 0: Teal
    { top: '#7B5CC8', left: '#6245AB', right: '#4C338A', glow: '#B29AF0' }, // ch 1: Purple
  ];
  const DIFFS = [
    ['easy', T('Easy', 'Makkelijk')],
    ['normal', T('Normal', 'Normaal')],
    ['hard', T('Hard', 'Moeilijk')],
  ];

  /* The values players may change (App.tune in js/core/context.js). anim and swipe are feel settings (they never change a
     move); what a step or a lift shift costs and how far you can undo only change in the Sandbox. All apply at once. */
  const TUNE = [
    { key: 'step', name: T('Moves per step', 'Zetten per stap'), min: 0, max: 3, step: 1, def: 1 },
    { key: 'lift', name: T('Moves per lift shift', 'Zetten per liftschuif'), desc: T('What moving an orange slider or lift one place costs.', 'Wat het één plek verschuiven van een oranje schuif of lift kost.'), min: 0, max: 3, step: 1, def: 1 },
    { key: 'undo', name: T('Undo steps', 'Stappen terug'), desc: T('How many moves you can take back.', 'Hoeveel zetten je terug kunt nemen.'), min: 0, max: 60, step: 1, def: 60, fmt: (v) => (v ? String(v) : T('None', 'Geen')) },
    { key: 'anim', name: T('Animation speed', 'Animatiesnelheid'), desc: T('How quickly Little Bot walks, lifts glide and the view turns.', 'Hoe snel Robotje loopt, liften schuiven en het beeld draait.'), min: 0.5, max: 3, step: 0.1, def: 1, feel: true, fmt: (v) => `${Math.round(v * 100)}%` },
    { key: 'swipe', name: T('Swipe to turn', 'Vegen om te draaien'), desc: T('How far you drag sideways before the view turns.', 'Hoe ver je opzij sleept voordat het beeld draait.'), min: 16, max: 80, step: 2, def: 28, feel: true, fmt: (v) => `${v} px` },
  ];

  const css = `
  .lb-stage { position: relative; width: min(100%, 460px); aspect-ratio: 1; box-sizing: border-box;
    border: 2px solid var(--ill-ink); border-radius: 16px; overflow: hidden;
    background: #E8F3FA; box-shadow: inset 0 -4px 0 color-mix(in srgb, var(--ill-ink) 10%, transparent), 0 4px 0 var(--lb-sh, var(--ill-shadow));
    touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; outline: none; cursor: pointer; }
  [data-theme="dark"] .lb-stage { --lb-sh: rgba(0, 0, 0, .55); background: #182238; }
  .lb-stage:focus-visible { box-shadow: 0 0 0 3px var(--accent), 0 4px 0 var(--lb-sh, var(--ill-shadow)); }
  .lb-stage canvas { display: block; width: 100%; height: 100%; }
  .lb-stage.drag { cursor: grabbing; }
  .lb-title { font-size: 13px; font-weight: 620; color: var(--ink-2); letter-spacing: -.01em; text-align: center;
    padding: 4px 12px; border-radius: 99px; border: 1px solid var(--line); background: var(--surface); }
  .lb-ctrl { display: flex; gap: 6px; align-items: center; justify-content: center; flex-wrap: wrap; width: 100%; max-width: 460px; }
  .lb-rot { display: inline-flex; gap: 6px; }
  .lb-rot .btn { min-width: 44px; padding: 0 11px; }
  .lb-keys { font-size: 12px; color: var(--muted); text-align: center; max-width: 460px; line-height: 1.4; }
  @media (pointer: coarse) { .lb-keys { display: none; } }
  @media (max-width: 400px) { .lb-ctrl { gap: 5px; } .lb-ctrl .btn.sm { padding: 0 10px; font-size: 12.5px; } }
  `;

  /* ---------- 30 handcrafted BFS-verified levels (3 chapters × 10) ---------- */
  // Legend: '.' air, '~' water, 'G' grass, 'S' stone, 'K' brick, 'F' goal flag,
  //         '^','>','v','<' stairs ascending N,E,S,W,
  //         '1','2' toggle buttons (ch 0 Teal, ch 1 Purple),
  //         'a','A' Teal bridge (OFF/ON initially), 'b','B' Purple bridge (OFF/ON initially)
  const LEVELS = [
    // Chapter 1: Courtyard (1-10, easy)
    {
      name: T('First Steps', 'Eerste stapjes'), diff: 'easy', cam: 0, par: 8, start: [0, 4, 1],
      layers: [
        ['GGGGF', 'G~~~G', 'G~G~G', 'G~~~G', 'GGGGG'],
        ['.....', '.....', '..K..', '.....', '.....'],
      ],
      sliders: [],
    },
    {
      name: T('Up the Steps', 'De trap op'), diff: 'easy', cam: 0, par: 6, start: [0, 2, 1],
      layers: [
        ['~SSSS', '~SSSS', 'GGSSS', '~SSSS', '~SSSS'],
        ['...SF', '...SS', '..>SS', '...SS', '.....'],
      ],
      sliders: [],
    },
    {
      name: T('Behind the Tower', 'Achter de toren'), diff: 'easy', cam: 0, par: 11, start: [1, 4, 1],
      layers: [
        ['GGGGG', 'GKKKG', 'GKKKG', 'GKKKG', 'GGGGG'],
        ['..SSS', '.KKK^', '.KKK.', '.KKK.', '.....'],
        ['..S<.', '.KKK.', '.KFK.', '.KKK.', '.....'],
        ['.....', '.K.K.', '.....', '.K.K.', '.....'],
      ],
      sliders: [],
    },
    {
      name: T('Pond Viaduct', 'Vijverbrug'), diff: 'easy', cam: 0, par: 8, start: [0, 4, 1],
      layers: [
        ['~~~GF', '~S~GG', '~~~~~', 'GG~~~', 'GG~~~'],
        ['.....', '.SS<.', '.^...', '.....', '.....'],
      ],
      sliders: [],
    },
    {
      name: T('Teal Switch', 'Groene knop'), diff: 'easy', cam: 0, par: 6, start: [0, 2, 1],
      layers: [
        ['GG~GG', 'G1~GG', 'GGaGF', 'GG~GG', 'GG~GG'],
      ],
      sliders: [],
    },
    {
      name: T('Spiral Terrace', 'Spiraalterras'), diff: 'easy', cam: 0, par: 14, start: [0, 4, 1],
      layers: [
        ['SSSSS', 'SSSSS', 'SSSSS', 'SSSSS', 'GGGGG'],
        ['SSSSS', 'SSSSS', 'SSSSS', 'SSSS^', '.....'],
        ['SSS<.', 'SSSS.', 'SSSS.', '.....', '.....'],
        ['.....', '.vSS.', '.SF..', '.....', '.....'],
      ],
      sliders: [],
    },
    {
      name: T('Two Switches', 'Twee knoppen'), diff: 'easy', cam: 0, par: 8, start: [0, 4, 1],
      layers: [
        ['G2bGF', 'GG~GG', '~a~~~', 'GG~~~', 'G1~~~'],
      ],
      sliders: [],
    },
    {
      name: T('Under the Arch', 'Onder de boog'), diff: 'easy', cam: 0, par: 12, start: [0, 2, 1],
      layers: [
        ['~SSSS', '~S~SS', 'GGGGG', '~S~~S', '~S~~S'],
        ['..K.S', '..K.^', '.....', '..K..', '..K..'],
        ['..S<.', '..K..', '..K..', '..K..', '..F..'],
      ],
      sliders: [],
    },
    {
      name: T('Flip-Flop', 'Wisselbrug'), diff: 'easy', cam: 0, par: 6, start: [0, 2, 1],
      layers: [
        ['~GGG~', '~G1G~', 'GA~aF', '~GGG~', '~~~~~'],
      ],
      sliders: [],
    },
    {
      name: T('Courtyard Maze', 'Binnenplaats-doolhof'), diff: 'easy', cam: 0, par: 14, start: [0, 5, 1],
      layers: [
        ['SS~~SS', 'SS~~SS', 'SS~~SS', '~~~~SS', 'G1aaSS', 'GG~~SS'],
        ['SS.2SS', 'SSbSSS', 'SF..S.', '....^.', '......', '......'],
      ],
      sliders: [],
    },

    // Chapter 2: Bridges & Lifts (11-20, normal)
    {
      name: T('The Ferry', 'De veerboot'), diff: 'normal', cam: 0, par: 4, start: [0, 2, 1],
      layers: [
        ['G~~~G', 'G~~~G', 'G~~~F', 'G~~~G', 'G~~~G'],
      ],
      sliders: [{ x: 1, y: 2, z: 0, axis: 'x', max: 2, init: 0 }],
    },
    {
      name: T('Up & Away', 'Omhoog!'), diff: 'normal', cam: 0, par: 7, start: [0, 2, 1],
      layers: [
        ['~~SSS', '~~SSS', 'GG.SS', '~~SSS', '~~SSS'],
        ['~~SSS', '~~SSS', '...SS', '~~SSS', '~~SSS'],
        ['...SS', '...SF', '...SS', '...SS', '.....'],
      ],
      sliders: [{ x: 2, y: 2, z: 0, axis: 'z', max: 2, init: 0 }],
    },
    {
      name: T('Gap Closer', 'Bruggenbouwer'), diff: 'normal', cam: 0, par: 8, start: [0, 4, 1],
      layers: [
        ['GG~GF', 'GG~GG', 'GG~GG', 'GG~GG', 'GG~GG'],
        ['.....', '.....', 'KK.KK', '.....', '.....'],
      ],
      sliders: [{ x: 2, y: 0, z: 0, axis: 'y', max: 4, init: 4 }],
    },
    {
      name: T('Two Ferries', 'Twee pontjes'), diff: 'normal', cam: 0, par: 8, start: [0, 4, 1],
      layers: [
        ['~~~GF', '~~~GG', '~~S~~', 'GG~~~', 'GG~~~'],
      ],
      sliders: [
        { x: 0, y: 2, z: 0, axis: 'x', max: 1, init: 0 },
        { x: 2, y: 0, z: 0, axis: 'y', max: 1, init: 1 },
      ],
    },
    {
      name: T('Lift & Switch', 'Lift en knop'), diff: 'normal', cam: 0, par: 11, start: [0, 4, 1],
      layers: [
        ['SSS~~', 'SSS~F', 'S.SaG', 'GGS~G', 'GGS~~'],
        ['SSS..', 'S1S..', '.....', '.....', '.....'],
      ],
      sliders: [{ x: 1, y: 2, z: 0, axis: 'z', max: 1, init: 0 }],
    },
    {
      name: T('Drawbridge', 'Ophaalbrug'), diff: 'normal', cam: 0, par: 8, start: [0, 4, 1],
      layers: [
        ['GF~~SS', 'GG~~SS', '~~~~SS', 'GG~~SS', 'GG~~SS'],
      ],
      sliders: [{ x: 2, y: 0, z: 0, axis: 'y', max: 4, init: 2, cells: [[0, 0, 0], [1, 0, 0]] }],
    },
    {
      name: T('Double Deck', 'Dubbeldekker'), diff: 'normal', cam: 0, par: 10, start: [0, 4, 1],
      layers: [
        ['SSSSS', 'SS.SS', 'SSSSS', 'S.SSS', 'GGSSS'],
        ['SSSSS', 'SS.SS', 'SSSSS', 'S.SSS', '..SSS'],
        ['SSSSS', 'SS.SS', '.....', '..KKK', '..KKK'],
        ['.....', '...SF', '.....', '.....', '.....'],
      ],
      sliders: [
        { x: 1, y: 3, z: 0, axis: 'z', max: 1, init: 0 },
        { x: 2, y: 1, z: 1, axis: 'z', max: 2, init: 0 },
      ],
    },
    {
      name: T('Harbor Arch', 'Havenboog'), diff: 'normal', cam: 0, par: 12, start: [0, 3, 1],
      layers: [
        ['GG~~~S', 'GG~~~S', 'GG~~~S', 'GG~~~S', 'GG~~~S', '~~~~~~'],
        ['SF..SS', 'K....S', 'K....^', '......', '......', '......'],
      ],
      sliders: [
        { x: 2, y: 3, z: 0, axis: 'x', max: 2, init: 0 },
        { x: 2, y: 0, z: 1, axis: 'x', max: 1, init: 1 },
      ],
    },
    {
      name: T('Blockade', 'Blokkade'), diff: 'normal', cam: 0, par: 9, start: [0, 4, 1],
      layers: [
        ['SS~~S', 'SS~~S', 'SS~~S', 'GG~~S', 'GG~~S'],
        ['SS..F', '.>..S', '.....', '.....', '.....'],
      ],
      sliders: [{ x: 2, y: 1, z: 1, axis: 'x', max: 1, init: 1 }],
    },
    {
      name: T('Harbor Works', 'Havenwerken'), diff: 'normal', cam: 0, par: 11, start: [0, 5, 1],
      layers: [
        ['~~~SSS', '~~~S.S', '~~~SSS', 'GG~aSS', 'G1~~SS', 'GG~~~~'],
        ['....SS', '.....S', '....SS', '......', '......', '......'],
        ['...SF.', '......', '......', '......', '......', '......'],
      ],
      sliders: [
        { x: 2, y: 3, z: 0, axis: 'y', max: 1, init: 1 },
        { x: 4, y: 1, z: 0, axis: 'z', max: 2, init: 0 },
      ],
    },

    // Chapter 3: Clockwork Towers (21-30, hard)
    {
      name: T('Switchback Lift', 'Wissellift'), diff: 'hard', cam: 0, par: 17, start: [0, 4, 1],
      layers: [
        ['SS~~SS', 'SS~~SS', 'SS~~SS', 'GGSSS.', 'GG~~~~', '~~~~~~'],
        ['FS..SS', 'a.....', '1SA.SS', '......', '......', '......'],
      ],
      sliders: [
        { x: 5, y: 3, z: 0, axis: 'z', max: 1, init: 0 },
        { x: 3, y: 0, z: 1, axis: 'y', max: 2, init: 0 },
      ],
    },
    {
      name: T('Interlock', 'Kruispunt'), diff: 'hard', cam: 0, par: 11, start: [0, 5, 1],
      layers: [
        ['~~~GGF', '~~~GGG', '~~~~~~', '~~~~~~', 'GG~~~~', 'GG~~~~'],
      ],
      sliders: [
        { x: 2, y: 2, z: 0, axis: 'y', max: 2, init: 2 },
        { x: 1, y: 2, z: 0, axis: 'x', max: 2, init: 0 },
        { x: 3, y: 1, z: 0, axis: 'y', max: 1, init: 0 },
      ],
    },
    {
      name: T('Sky Bridge', 'Luchtbrug'), diff: 'hard', cam: 0, par: 14, start: [0, 5, 1],
      layers: [
        ['KK~~KK', 'KK~~KK', '~~~~~~', '~~~~~~', 'GG~~KK', 'GG~~KK'],
        ['KK..KK', 'KK..KK', '......', '......', '....KK', '....KK'],
        ['KK..KK', 'KK..KK', '......', '......', '....KK', '....KK'],
        ['SS..SF', 'SS..SS', '......', '......', '....SS', '....SS'],
      ],
      sliders: [
        { x: 1, y: 3, z: 0, axis: 'z', max: 3, init: 0 },
        { x: 1, y: 2, z: 3, axis: 'x', max: 1, init: 0 },
        { x: 2, y: 0, z: 3, axis: 'x', max: 1, init: 1 },
      ],
    },
    {
      name: T('Twin Channels', 'Dubbele kanalen'), diff: 'hard', cam: 0, par: 18, start: [0, 5, 1],
      layers: [
        ['G2~~GF', 'GG~~GG', '~A~~a~', 'GG~~GG', 'G1bbGG', 'GG~~GG'],
      ],
      sliders: [],
    },
    {
      name: T('The Gatehouse', 'Het poorthuis'), diff: 'hard', cam: 0, par: 13, start: [0, 2, 1],
      layers: [
        ['~SSSSS', '~SKKKS', 'GG.GG1', '~SKKKS', '~SSSSS', '~~~~~~'],
        ['.SKKKS', '.SKKKS', '......', '.SKKKS', '.SKKKS', '......'],
        ['...KKS', '...FK.', '...a..', '...KKS', '...KKS', '......'],
      ],
      sliders: [{ x: 2, y: 2, z: 0, axis: 'z', max: 2, init: 1 }],
    },
    {
      name: T('Ferry Relay', 'Pontestafette'), diff: 'hard', cam: 0, par: 11, start: [0, 5, 1],
      layers: [
        ['~~~~GF', '~~~~GG', '~~1~~~', '~~S~~~', 'GG~~a~', 'GG~~~~'],
      ],
      sliders: [
        { x: 0, y: 3, z: 0, axis: 'x', max: 1, init: 0 },
        { x: 3, y: 2, z: 0, axis: 'y', max: 2, init: 0 },
        { x: 4, y: 2, z: 0, axis: 'y', max: 1, init: 1 },
      ],
    },
    {
      name: T('Winding Citadel', 'Kronkelburcht'), diff: 'hard', cam: 0, par: 26, start: [0, 5, 1],
      layers: [
        ['SSSSSS', 'SKKKKS', 'SKKKKS', 'SKKKKS', 'SKKKKS', 'GGGGGG'],
        ['SSSSSS', 'SKKKKS', 'SKKKK^', 'SKKKK.', 'SKKKK.', '......'],
        ['SSS<..', 'SKKKK.', 'SKKKK.', 'SKKKK.', 'SKKKK.', '......'],
        ['......', '.KKKK.', '.KFFK.', 'vKKKK.', 'S.SSS.', 'S..SS.'],
      ],
      sliders: [{ x: 1, y: 5, z: 3, axis: 'x', max: 1, init: 1 }],
    },
    {
      name: T('Counterweight', 'Tegengewicht'), diff: 'hard', cam: 0, par: 28, start: [0, 5, 1],
      layers: [
        ['SS~~SS', 'SS~~S.', 'S.~~SS', 'SSaaSS', 'GG~~SS', 'GG~~SS'],
        ['SS..SS', '1S..2.', '......', '......', '......', '......'],
        ['FSb.SS', '......', '......', '......', '......', '......'],
      ],
      sliders: [
        { x: 1, y: 2, z: 0, axis: 'z', max: 1, init: 0 },
        { x: 5, y: 1, z: 0, axis: 'z', max: 2, init: 0 },
        { x: 3, y: 0, z: 2, axis: 'y', max: 1, init: 1 },
      ],
    },
    {
      name: T('Clockwork Vault', 'Klokwerkkluis'), diff: 'hard', cam: 0, par: 18, start: [0, 6, 1],
      layers: [
        ['SS~~~SS', 'SS~~~SS', 'SS~~~.S', '~~~1~b~', 'GG~SaGG', 'GG~~~2G', 'GG~~~GG'],
        ['FS...SS', 'SS...SS', '......S', '.......', '.......', '.......', '.......'],
      ],
      sliders: [
        { x: 2, y: 2, z: 0, axis: 'y', max: 3, init: 3 },
        { x: 2, y: 2, z: 0, axis: 'x', max: 2, init: 2 },
        { x: 5, y: 2, z: 0, axis: 'z', max: 1, init: 0 },
        { x: 2, y: 0, z: 1, axis: 'x', max: 2, init: 2 },
      ],
    },
    {
      name: T('Grand Automaton', 'Grote Automaat'), diff: 'hard', cam: 0, par: 33, start: [0, 6, 1],
      layers: [
        ['SS~~~SS', 'S.~KKSS', '1S~K~SS', '~b~S~SS', '~b~~~SS', 'GG~~~GG', 'GG~~~GG'],
        ['SS...SS', 'S.aSKSS', '...K.2S', '.....S^', '.......', '.......', '.......'],
        ['.......', '...>S..', '...K...', '.......', '.......', '.......', '.......'],
        ['.......', '.......', '...F...', '.......', '.......', '.......', '.......'],
      ],
      sliders: [
        { x: 2, y: 5, z: 0, axis: 'x', max: 2, init: 0 },
        { x: 1, y: 1, z: 0, axis: 'z', max: 1, init: 0 },
        { x: 4, y: 2, z: 2, axis: 'z', max: 1, init: 0 },
      ],
    },
  ];

  /* ---------- world simulation & symmetry ---------- */
  function transformLevel(lv, rot, flipX) {
    const H = lv.layers.length;
    const D = lv.layers[0].length;
    const W = lv.layers[0][0].length;
    const mapPt = (x, y) => {
      let nx = flipX ? W - 1 - x : x;
      let ny = y;
      let cw = W, cd = D;
      for (let r = 0; r < rot; r++) {
        const tx = cd - 1 - ny;
        const ty = nx;
        nx = tx; ny = ty;
        const tmp = cw; cw = cd; cd = tmp;
      }
      return [nx, ny];
    };
    const mapDir = (d) => {
      let nd = d;
      if (flipX && (nd === 1 || nd === 3)) nd = 4 - nd;
      return (nd + rot) % 4;
    };
    const nW = rot % 2 ? D : W;
    const nD = rot % 2 ? W : D;
    const layers = [];
    for (let z = 0; z < H; z++) {
      const grid = Array.from({ length: nD }, () => Array(nW).fill('.'));
      for (let y = 0; y < D; y++) {
        for (let x = 0; x < W; x++) {
          let ch = lv.layers[z][y][x];
          if (ch in STAIR_DIR) ch = DIR_CHAR[mapDir(STAIR_DIR[ch])];
          const [nx, ny] = mapPt(x, y);
          grid[ny][nx] = ch;
        }
      }
      layers.push(grid.map((row) => row.join('')));
    }
    const [sx, sy] = mapPt(lv.start[0], lv.start[1]);
    const sliders = (lv.sliders || []).map((s) => {
      const cells = s.cells || [[0, 0, 0]];
      const pts0 = cells.map(([cx, cy, cz]) => {
        const [tx, ty] = mapPt(s.x + cx, s.y + cy);
        return [tx, ty, s.z + cz];
      });
      if (s.axis === 'z') {
        const b = pts0[0];
        return {
          x: b[0], y: b[1], z: b[2], axis: 'z', max: s.max, init: s.init || 0,
          cells: pts0.map(([px, py, pz]) => [px - b[0], py - b[1], pz - b[2]]),
        };
      }
      const [x0, y0] = mapPt(s.x, s.y);
      const [x1, y1] = mapPt(s.x + (s.axis === 'x' ? 1 : 0), s.y + (s.axis === 'y' ? 1 : 0));
      const dx = x1 - x0, dy = y1 - y0;
      const axis = dx !== 0 ? 'x' : 'y';
      const sign = dx !== 0 ? dx : dy;
      let baseX = pts0[0][0], baseY = pts0[0][1];
      const baseZ = pts0[0][2];
      let init = s.init || 0;
      if (sign < 0) {
        if (axis === 'x') baseX -= s.max;
        else baseY -= s.max;
        init = s.max - init;
      }
      const nCells = pts0.map(([px, py, pz]) => [px - pts0[0][0], py - pts0[0][1], pz - pts0[0][2]]);
      return { x: baseX, y: baseY, z: baseZ, axis, max: s.max, init, cells: nCells };
    });
    return {
      name: lv.name, diff: lv.diff, par: lv.par,
      cam: (lv.cam + rot) % 4, start: [sx, sy, lv.start[2]], layers, sliders,
    };
  }

  function makeWorld(lv) {
    const H = lv.layers.length;
    const D = lv.layers[0].length;
    const W = lv.layers[0][0].length;
    const sliders = (lv.sliders || []).map((s, id) => ({
      id, x: s.x, y: s.y, z: s.z, axis: s.axis, max: s.max, init: s.init || 0,
      cells: s.cells || [[0, 0, 0]],
    }));
    return { W, D, H, layers: lv.layers, start: lv.start, sliders, par: lv.par, name: lv.name, diff: lv.diff, cam: lv.cam || 0 };
  }

  function sliderVoxels(s, pos) {
    const ox = s.axis === 'x' ? pos : 0;
    const oy = s.axis === 'y' ? pos : 0;
    const oz = s.axis === 'z' ? pos : 0;
    return s.cells.map(([cx, cy, cz]) => [s.x + cx + ox, s.y + cy + oy, s.z + cz + oz]);
  }

  function staticCell(w, x, y, z, sw) {
    if (x < 0 || x >= w.W || y < 0 || y >= w.D || z < 0) return { kind: 'void' };
    if (z >= w.H) return { kind: 'air' };
    const ch = w.layers[z][y][x];
    if (ch === '.') return { kind: 'air' };
    if (ch === '~') return { kind: 'water' };
    if (ch === 'F') return { kind: 'goal' };
    if (ch === '1') return { kind: 'btn', ch: 0 };
    if (ch === '2') return { kind: 'btn', ch: 1 };
    if (ch === 'a') return (sw & 1) ? { kind: 'bridge', ch: 0 } : { kind: 'air' };
    if (ch === 'A') return !(sw & 1) ? { kind: 'bridge', ch: 0 } : { kind: 'air' };
    if (ch === 'b') return (sw & 2) ? { kind: 'bridge', ch: 1 } : { kind: 'air' };
    if (ch === 'B') return !(sw & 2) ? { kind: 'bridge', ch: 1 } : { kind: 'air' };
    if (ch in STAIR_DIR) return { kind: 'stair', d: STAIR_DIR[ch] };
    return { kind: 'solid', mat: ch };
  }

  function cellAt(w, x, y, z, spos, sw, ignoreSlider) {
    if (x < 0 || x >= w.W || y < 0 || y >= w.D || z < 0) return { kind: 'void' };
    for (let i = 0; i < w.sliders.length; i++) {
      if (i === ignoreSlider) continue;
      const vox = sliderVoxels(w.sliders[i], spos[i]);
      for (let j = 0; j < vox.length; j++) {
        if (vox[j][0] === x && vox[j][1] === y && vox[j][2] === z) return { kind: 'slider', id: i };
      }
    }
    return staticCell(w, x, y, z, sw);
  }

  const isSolid = (c) => c.kind === 'solid' || c.kind === 'goal' || c.kind === 'btn' || c.kind === 'bridge' || c.kind === 'slider';
  const isAir = (c) => c.kind === 'air';

  function isFlatStand(w, x, y, z, spos, sw) {
    if (x < 0 || x >= w.W || y < 0 || y >= w.D || z < 1 || z > w.H) return false;
    return isAir(cellAt(w, x, y, z, spos, sw, -1)) && isSolid(cellAt(w, x, y, z - 1, spos, sw, -1));
  }

  function isStairStand(w, x, y, z, spos, sw) {
    if (x < 0 || x >= w.W || y < 0 || y >= w.D || z < 0 || z >= w.H) return false;
    const c = cellAt(w, x, y, z, spos, sw, -1);
    return c.kind === 'stair' && isAir(cellAt(w, x, y, z + 1, spos, sw, -1));
  }

  function walkStep(w, rx, ry, rz, dir, spos, sw) {
    const dx = DIRS[dir][0], dy = DIRS[dir][1];
    const nx = rx + dx, ny = ry + dy;
    const cur = cellAt(w, rx, ry, rz, spos, sw, -1);
    let tx = -1, ty = -1, tz = -1;
    if (cur.kind === 'stair') {
      if (dir === cur.d) {
        if (isFlatStand(w, nx, ny, rz + 1, spos, sw)) { tx = nx; ty = ny; tz = rz + 1; }
        else if (isStairStand(w, nx, ny, rz + 1, spos, sw) && cellAt(w, nx, ny, rz + 1, spos, sw, -1).d === cur.d) { tx = nx; ty = ny; tz = rz + 1; }
      } else if (dir === (cur.d + 2) % 4) {
        if (isFlatStand(w, nx, ny, rz, spos, sw)) { tx = nx; ty = ny; tz = rz; }
        else if (isStairStand(w, nx, ny, rz - 1, spos, sw) && cellAt(w, nx, ny, rz - 1, spos, sw, -1).d === cur.d) { tx = nx; ty = ny; tz = rz - 1; }
      }
    } else {
      if (isFlatStand(w, nx, ny, rz, spos, sw)) { tx = nx; ty = ny; tz = rz; }
      else if (isStairStand(w, nx, ny, rz, spos, sw) && cellAt(w, nx, ny, rz, spos, sw, -1).d === dir) { tx = nx; ty = ny; tz = rz; }
      else if (isStairStand(w, nx, ny, rz - 1, spos, sw) && cellAt(w, nx, ny, rz - 1, spos, sw, -1).d === (dir + 2) % 4 && isAir(cellAt(w, nx, ny, rz, spos, sw, -1))) { tx = nx; ty = ny; tz = rz - 1; }
    }
    if (tx < 0) return null;
    let nsw = sw;
    const below = cellAt(w, tx, ty, tz - 1, spos, sw, -1);
    if (isAir(cellAt(w, tx, ty, tz, spos, sw, -1)) && below.kind === 'btn') nsw ^= (1 << below.ch);
    return { rx: tx, ry: ty, rz: tz, sw: nsw, dir };
  }

  function slideStep(w, rx, ry, rz, spos, sw, sid, delta) {
    const s = w.sliders[sid];
    const np = spos[sid] + delta;
    if (np < 0 || np > s.max) return null;
    const adx = s.axis === 'x' ? delta : 0;
    const ady = s.axis === 'y' ? delta : 0;
    const adz = s.axis === 'z' ? delta : 0;
    const below = cellAt(w, rx, ry, rz - 1, spos, sw, -1);
    const riding = isAir(cellAt(w, rx, ry, rz, spos, sw, -1)) && below.kind === 'slider' && below.id === sid;
    const newVox = sliderVoxels(s, np);
    for (let i = 0; i < newVox.length; i++) {
      const vx = newVox[i][0], vy = newVox[i][1], vz = newVox[i][2];
      if (vx < 0 || vx >= w.W || vy < 0 || vy >= w.D || vz < 0 || vz >= w.H) return null;
      const occ = cellAt(w, vx, vy, vz, spos, sw, sid);
      if (occ.kind !== 'air' && occ.kind !== 'water') return null;
      if (!riding && vx === rx && vy === ry && vz === rz) return null;
    }
    let nrx = rx, nry = ry, nrz = rz;
    if (riding) {
      nrx = rx + adx; nry = ry + ady; nrz = rz + adz;
      if (nrx < 0 || nrx >= w.W || nry < 0 || nry >= w.D || nrz < 1 || nrz > w.H) return null;
      const occR = cellAt(w, nrx, nry, nrz, spos, sw, sid);
      if (occR.kind !== 'air') return null;
      for (let i = 0; i < newVox.length; i++) {
        if (newVox[i][0] === nrx && newVox[i][1] === nry && newVox[i][2] === nrz) return null;
      }
    }
    const nspos = spos.slice();
    nspos[sid] = np;
    return { rx: nrx, ry: nry, rz: nrz, spos: nspos, sw, riding };
  }

  /** Shortest walkable path from (rx,ry,rz) to (gx,gy,gz) given fixed slider positions and switches.
      A tap only walks: the route never presses a button on the way, or one tap on the flag would work every switch
      and solve the puzzle by itself. A button can still be the tile tapped, so pressing it stays the player's choice. */
  function findWalkPath(w, rx, ry, rz, gx, gy, gz, spos, sw) {
    if (rx === gx && ry === gy && rz === gz) return [];
    const key = (x, y, z) => `${x},${y},${z}`;
    const startK = key(rx, ry, rz);
    const prev = new Map([[startK, null]]);
    const q = [{ x: rx, y: ry, z: rz }];
    let head = 0;
    while (head < q.length) {
      const cur = q[head++];
      for (let d = 0; d < 4; d++) {
        const nxt = walkStep(w, cur.x, cur.y, cur.z, d, spos, sw);
        if (!nxt) continue;
        const isTarget = nxt.rx === gx && nxt.ry === gy && nxt.rz === gz;
        if (nxt.sw !== sw && !isTarget) continue;
        const k = key(nxt.rx, nxt.ry, nxt.rz);
        if (prev.has(k)) continue;
        prev.set(k, { from: key(cur.x, cur.y, cur.z), step: nxt });
        if (isTarget) {
          const out = [];
          let ck = k;
          while (ck && prev.get(ck)) {
            const p = prev.get(ck);
            out.push(p.step);
            ck = p.from;
          }
          out.reverse();
          return out;
        }
        q.push({ x: nxt.rx, y: nxt.ry, z: nxt.rz });
      }
    }
    return null;
  }

  function isGoalAt(w, rx, ry, rz, spos, sw) {
    return isAir(cellAt(w, rx, ry, rz, spos, sw, -1)) && cellAt(w, rx, ry, rz - 1, spos, sw, -1).kind === 'goal';
  }

  /* ---------- geometry helpers ---------- */
  function pip(px, py, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
      if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }

  function starThresholds(par) {
    const t3 = par + Math.floor(par / 8);
    const t2 = Math.round(t3 * 1.45) + 2;
    return [t3, t2];
  }


  /* ---------- Make: a diorama of your own (js/core/creator.js) ----------
     data: { v: 1, W, D, H, layers: [H × D strings of W tiles, legend as above], start: [x, y, z], cam: 0..3,
             sliders: [{ x, y, z, axis: 'x'|'y'|'z', max, init }] (one block each) }
     The check: the rules below, and a breadth-first search over every position, switch and slider proves the flag
     can be reached; the fewest moves it finds is the par. */
  const TILE_OK = /^[.~GSKF^>v<12aAbB]+$/;
  const MAX_SLIDERS = 4, MAX_STATES = 60000;
  const toLevel = (d) => ({ name: '★', diff: 'custom', par: 0, cam: (d.cam | 0) & 3, start: d.start.slice(), layers: d.layers.map((l) => l.slice()),
    sliders: d.sliders.map((s) => ({ x: s.x, y: s.y, z: s.z, axis: s.axis, max: s.max, init: s.init })) });
  /** Fewest moves (steps and slider shifts) from the start to the flag: { moves } or { moves: -1, gaveUp }. */
  function solveBot(d) {
    const w = makeWorld(toLevel(d));
    const n = w.sliders.length;
    const s0 = { rx: d.start[0], ry: d.start[1], rz: d.start[2], sw: 0, spos: w.sliders.map((s) => s.init) };
    const key = (st) => st.rx + ',' + st.ry + ',' + st.rz + ',' + st.sw + ',' + st.spos.join(',');
    const seen = new Set([key(s0)]);
    let layer = [s0];
    for (let depth = 1; layer.length; depth++) {
      const next = [];
      for (const st of layer) {
        const outs = [];
        for (let dir = 0; dir < 4; dir++) {
          const r = walkStep(w, st.rx, st.ry, st.rz, dir, st.spos, st.sw);
          if (r) outs.push({ rx: r.rx, ry: r.ry, rz: r.rz, sw: r.sw, spos: st.spos });
        }
        for (let i = 0; i < n; i++) for (const delta of [-1, 1]) {
          const r = slideStep(w, st.rx, st.ry, st.rz, st.spos, st.sw, i, delta);
          if (r) outs.push({ rx: r.rx, ry: r.ry, rz: r.rz, sw: st.sw, spos: r.spos });
        }
        for (const o of outs) {
          const k = key(o);
          if (seen.has(k)) continue;
          if (isGoalAt(w, o.rx, o.ry, o.rz, o.spos, o.sw)) return { moves: depth };
          seen.add(k);
          if (seen.size > MAX_STATES) return { moves: -1, gaveUp: true };
          next.push(o);
        }
      }
      layer = next;
    }
    return { moves: -1 };
  }
  const botCache = new Map();
  function solveBotCached(d) {
    const k = JSON.stringify([d.layers, d.start, d.sliders]);
    if (!botCache.has(k)) { if (botCache.size > 40) botCache.clear(); botCache.set(k, solveBot(d)); }
    return botCache.get(k);
  }
  const isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  /** Damaged data (from a link or the server): wrong types, sizes or tiles. */
  function botDamaged(d) {
    if (!d || typeof d !== 'object' || !isInt(d.W, 3, 8) || !isInt(d.D, 3, 8) || !isInt(d.H, 1, 6)) return true;
    if (!Array.isArray(d.layers) || d.layers.length !== d.H) return true;
    if (!d.layers.every((l) => Array.isArray(l) && l.length === d.D && l.every((r) => typeof r === 'string' && r.length === d.W && TILE_OK.test(r)))) return true;
    if (!Array.isArray(d.start) || d.start.length !== 3 || !isInt(d.start[0], 0, d.W - 1) || !isInt(d.start[1], 0, d.D - 1) || !isInt(d.start[2], 1, d.H)) return true;
    if (d.cam != null && !isInt(d.cam, 0, 3)) return true;
    if (!Array.isArray(d.sliders) || d.sliders.length > MAX_SLIDERS) return true;
    return !d.sliders.every((s) => s && typeof s === 'object' && isInt(s.x, 0, d.W - 1) && isInt(s.y, 0, d.D - 1) && isInt(s.z, 0, d.H - 1) && ['x', 'y', 'z'].includes(s.axis) && isInt(s.max, 1, 6) && isInt(s.init, 0, s.max));
  }
  function validBot(d) {
    if (botDamaged(d)) return [T('This diorama is damaged.', 'Dit diorama is beschadigd.')];
    const e = [];
    const flags = d.layers.join('').split('F').length - 1;
    if (!flags) e.push(T('Place the goal flag.', 'Zet de doelvlag neer.'));
    const w = makeWorld(toLevel(d));
    const spos = w.sliders.map((s) => s.init);
    const vox = new Set();
    w.sliders.forEach((s, i) => {
      for (let p = 0; p <= s.max; p++) {
        const [x, y, z] = sliderVoxels(s, p)[0];
        if (x < 0 || x >= d.W || y < 0 || y >= d.D || z < 0 || z >= d.H) { e.push(T(`Lift ${i + 1} runs off the diorama.`, `Lift ${i + 1} loopt buiten het diorama.`)); return; }
      }
      const [x, y, z] = sliderVoxels(s, s.init)[0];
      const c = staticCell(w, x, y, z, 0).kind;
      if (c !== 'air' && c !== 'water') e.push(T(`Lift ${i + 1} is inside a block.`, `Lift ${i + 1} zit in een blok.`));
      if (vox.has(x + ',' + y + ',' + z)) e.push(T(`Lift ${i + 1} is on top of another lift.`, `Lift ${i + 1} zit op een andere lift.`));
      vox.add(x + ',' + y + ',' + z);
    });
    const [sx, sy, sz] = d.start;
    if (!isFlatStand(w, sx, sy, sz, spos, 0) && !isStairStand(w, sx, sy, sz, spos, 0)) e.push(T('Little Bot needs a block to stand on at the start.', 'Robotje heeft aan het begin een blok nodig om op te staan.'));
    else if (isGoalAt(w, sx, sy, sz, spos, 0)) e.push(T('Little Bot starts on the flag. Move the flag or the start.', 'Robotje begint op de vlag. Verplaats de vlag of het begin.'));
    if (e.length) return e;
    const r = solveBotCached(d);
    if (r.moves < 0) e.push(r.gaveUp ? T('This diorama is too big for the solver to check. Use fewer lifts.', 'Dit diorama is te groot voor de oplosser. Gebruik minder liften.') : T('Little Bot can never reach the flag.', 'Robotje kan de vlag nooit bereiken.'));
    return e;
  }
  /* a small isometric picture of a diorama, for the editor preview and the gallery */
  const TILE_COL = { G: ['#4E9F5E', '#D9A86C', '#A8743F'], S: ['#B4BCC9', '#8E97A6', '#6F7887'], K: ['#D27A55', '#B05E3D', '#8C452A'], F: ['#B4BCC9', '#8E97A6', '#6F7887'],
    1: ['#64D9D6', '#237D7B', '#1B6361'], 2: ['#B29AF0', '#6245AB', '#4C338A'], a: ['#2E9C9A', '#237D7B', '#1B6361'], b: ['#7B5CC8', '#6245AB', '#4C338A'], '~': ['#7CC3E3', '#5BA6C8', '#4A8DB0'],
    stair: ['#E3C08F', '#C39A63', '#A07945'], lift: ['#EE8E33', '#C96E1E', '#A45814'] };
  function isoItems(d, cam, withLifts) {
    const items = [];
    const rot = (x, y) => { let u = x, v = y, w = d.W, dd = d.D; for (let r = 0; r < cam; r++) { const t = dd - 1 - v; v = u; u = t; const tmp = w; w = dd; dd = tmp; } return [u, v]; };
    for (let z = 0; z < d.H; z++) for (let y = 0; y < d.D; y++) for (let x = 0; x < d.W; x++) {
      const ch = d.layers[z][y][x];
      if (ch === '.') continue;
      const [u, v] = rot(x, y);
      items.push({ u, v, z, ch });
    }
    if (withLifts) d.sliders.forEach((s) => { const [u, v] = rot(s.x, s.y); items.push({ u, v, z: s.z, ch: 'lift' }); });
    const [bu, bv] = rot(d.start[0], d.start[1]);
    items.push({ u: bu, v: bv, z: d.start[2], ch: 'bot' });
    return items.sort((a, b) => a.u + a.v - (b.u + b.v) || a.z - b.z);
  }
  function isoSvg(d, size, cam) {
    const span = d.W + d.D, tw = (size * 0.92) / span * 2, th = tw * 0.5, zh = tw * 0.52;
    // centre the picture: u - v runs from -D to W (or the other way round when the view is turned a quarter)
    const ox = size / 2 - (((cam % 2 ? d.D - d.W : d.W - d.D) * tw) / 4), oy = (size - (span * th) / 2 - d.H * zh) / 2 + d.H * zh;
    const P = (u, v, z) => [ox + ((u - v) * tw) / 2, oy + ((u + v) * th) / 2 - z * zh];
    const poly = (pts, fill) => `<polygon points="${pts.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ')}" fill="${fill}" stroke="#231F2A" stroke-width="${(tw / 28).toFixed(2)}" stroke-linejoin="round"/>`;
    let out = '';
    for (const it of isoItems(d, cam, true)) {
      const { u, v, z, ch } = it;
      if (ch === 'bot') {
        const [x, y] = P(u + 0.5, v + 0.5, z);
        out += `<rect x="${(x - tw * 0.16).toFixed(1)}" y="${(y - zh * 0.75).toFixed(1)}" width="${(tw * 0.32).toFixed(1)}" height="${(zh * 0.7).toFixed(1)}" rx="${(tw * 0.06).toFixed(1)}" fill="#F2C641" stroke="#231F2A" stroke-width="${(tw / 28).toFixed(2)}"/>`;
        continue;
      }
      const flat = ch === '~' || ch in { a: 1, A: 1, b: 1, B: 1 };
      const top = flat ? z + (ch === '~' ? 0.8 : 1) : z + 1, bot = flat && ch !== '~' ? z + 0.8 : z;
      const key = ch in STAIR_DIR ? 'stair' : ch === 'A' ? 'a' : ch === 'B' ? 'b' : ch;
      const col = TILE_COL[key] || TILE_COL.S;
      out += poly([P(u, v + 1, top), P(u + 1, v + 1, top), P(u + 1, v + 1, bot), P(u, v + 1, bot)], col[1]);
      out += poly([P(u + 1, v, top), P(u + 1, v + 1, top), P(u + 1, v + 1, bot), P(u + 1, v, bot)], col[2]);
      out += poly([P(u, v, top), P(u + 1, v, top), P(u + 1, v + 1, top), P(u, v + 1, top)], col[0]);
      if (ch === 'F') { const [x, y] = P(u + 0.5, v + 0.5, top); out += `<path d="M${x.toFixed(1)} ${y.toFixed(1)}v${(-zh * 1.1).toFixed(1)}l${(tw * 0.3).toFixed(1)} ${(zh * 0.25).toFixed(1)}l${(-tw * 0.3).toFixed(1)} ${(zh * 0.25).toFixed(1)}" fill="#D6453D" stroke="#231F2A" stroke-width="${(tw / 28).toFixed(2)}"/>`; }
    }
    return out;
  }
  const thumbBot = (d) => `<rect x="0" y="0" width="48" height="48" rx="9" fill="#E8F3FA"/>` + isoSvg(d, 48, (d.cam | 0) & 3);

  const TOOLS = () => [
    ['G', T('Grass', 'Gras')], ['S', T('Stone', 'Steen')], ['K', T('Brick', 'Baksteen')], ['~', T('Water', 'Water')],
    ['stair', T('Stairs', 'Trap')], ['F', T('Flag', 'Vlag')], ['1', T('Teal button', 'Groene knop')], ['2', T('Purple button', 'Paarse knop')],
    ['A', T('Teal bridge (on)', 'Groene brug (aan)')], ['a', T('Teal bridge (off)', 'Groene brug (uit)')], ['B', T('Purple bridge (on)', 'Paarse brug (aan)')], ['b', T('Purple bridge (off)', 'Paarse brug (uit)')],
    ['bot', T('Little Bot', 'Robotje')], ['lift', T('Lift', 'Lift')], ['.', T('Eraser', 'Gum')],
  ];
  const TOOL_GLYPH = { G: '', S: '', K: '', '~': '≈', F: '⚑', 1: '●', 2: '●', A: '▬', a: '▭', B: '▬', b: '▭', bot: '🤖', lift: '⇕', '.': '✕', stair: '▲' };
  const ARROW = { '^': '↑', '>': '→', v: '↓', '<': '←' };
  function blankBot(n) {
    n = [5, 6, 7].includes(+n) ? +n : 5;
    const row = (c) => c.repeat(n);
    const ground = Array.from({ length: n }, () => row('G'));
    ground[n - 1] = 'G'.repeat(n - 1) + 'F';
    return { v: 1, W: n, D: n, H: 3, cam: 0, start: [0, 0, 1], sliders: [], layers: [ground, Array.from({ length: n }, () => row('.')), Array.from({ length: n }, () => row('.'))] };
  }
  function botEditor(root, ed) {
    const { h } = ed;
    const d = ed.data;
    let tool = ed.setting('mk-tool', 'G'), z = Math.min(ed.setting('mk-z', 0), d.H - 1), stairDir = '^', cam = (d.cam | 0) & 3, painting = null, selLift = -1;
    const preview = h('div', { class: 'mk-lb-prev', 'aria-hidden': 'true' });
    const grid = h('div', { class: 'mk-lb-grid', role: 'grid', 'aria-label': T('Floor', 'Verdieping') });
    grid.style.gridTemplateColumns = `repeat(${d.W}, 1fr)`;
    const cells = [];
    for (let y = 0; y < d.D; y++) for (let x = 0; x < d.W; x++) {
      const el = h('div', { class: 'mk-lb-c', role: 'button', tabindex: '0', 'aria-label': `${x + 1},${y + 1}` });
      ed.on(el, 'keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); apply(x, y, true); } });
      cells.push(el); grid.appendChild(el);
    }
    const cellOf = (e) => { const r = grid.getBoundingClientRect(), x = Math.floor(((e.clientX - r.left) / r.width) * d.W), y = Math.floor(((e.clientY - r.top) / r.height) * d.D); return x >= 0 && x < d.W && y >= 0 && y < d.D ? [x, y] : null; };
    ed.on(grid, 'pointerdown', (e) => { const c = cellOf(e); if (!c) return; e.preventDefault(); apply(c[0], c[1], true); });
    ed.on(grid, 'pointermove', (e) => { if (painting == null || !e.buttons) return; const c = cellOf(e); if (c) apply(c[0], c[1], false); });
    ed.on(window, 'pointerup', () => { painting = null; });
    const setTile = (x, y, ch) => { const r = d.layers[z][y]; if (r[x] === ch) return false; d.layers[z][y] = r.slice(0, x) + ch + r.slice(x + 1); return true; };
    const liftAt = (x, y) => d.sliders.findIndex((s) => s.x === x && s.y === y && s.z === z);
    function apply(x, y, first) {
      let changed = false;
      if (tool === 'bot') {
        if (!first) return;
        d.start = [x, y, z + 1]; changed = true;
      } else if (tool === 'lift') {
        if (!first) return;
        const i = liftAt(x, y);
        if (i >= 0) selLift = selLift === i ? -1 : i;
        else if (d.sliders.length >= MAX_SLIDERS) { App.toast(T(`At most ${MAX_SLIDERS} lifts`, `Maximaal ${MAX_SLIDERS} liften`)); return; }
        else { setTile(x, y, '.'); d.sliders.push({ x, y, z, axis: 'x', max: 1, init: 0 }); selLift = d.sliders.length - 1; changed = true; }
        renderLift();
      } else {
        let ch = tool === 'stair' ? stairDir : tool;
        const cur = d.layers[z][y][x];
        if (first) painting = cur === ch && ch !== '.' ? (ch in STAIR_DIR ? DIR_CHAR[(STAIR_DIR[ch] + 1) % 4] : '.') : ch; // tap again: turn stairs, or erase
        ch = painting;
        if (ch in STAIR_DIR && !first && cur in STAIR_DIR) return;
        if (ch in STAIR_DIR) stairDir = ch;
        changed = setTile(x, y, ch);
        if (ch === '.' && tool === '.') { const i = liftAt(x, y); if (i >= 0) { d.sliders.splice(i, 1); selLift = -1; changed = true; renderLift(); } }
      }
      if (changed) { ed.change(); render(); }
    }
    // floors
    const floors = h('div', { class: 'mk-lb-floors', role: 'group', 'aria-label': T('Floor', 'Verdieping') });
    const addFloor = ed.btn(T('Add', 'Toevoegen'), () => { d.layers.push(Array.from({ length: d.D }, () => '.'.repeat(d.W))); d.H++; z = d.H - 1; ed.change(); renderFloors(); render(); }, '', 'plus');
    addFloor.setAttribute('aria-label', T('Add a floor', 'Verdieping toevoegen'));
    const removeFloor = ed.btn(T('Remove', 'Weghalen'), () => {
      d.layers.pop(); d.H--; d.sliders = d.sliders.filter((s) => s.z < d.H); if (d.start[2] > d.H) d.start[2] = d.H; z = Math.min(z, d.H - 1); selLift = -1; ed.change(); renderFloors(); renderLift(); render();
    }, 'ghost', 'x');
    removeFloor.setAttribute('aria-label', T('Remove the top floor', 'Bovenste verdieping weghalen'));
    function renderFloors() {
      floors.replaceChildren(...d.layers.map((_, k) => h('button', { class: 'btn sm' + (k === z ? ' primary' : ''), 'aria-pressed': String(k === z), onclick: () => { z = k; ed.setSetting('mk-z', z); renderFloors(); render(); } }, String(k + 1))));
      addFloor.disabled = d.H >= 5;
      removeFloor.disabled = d.H <= 1;
    }
    // tools
    const pal = h('div', { class: 'mk-lb-pal' });
    function renderPal() {
      pal.replaceChildren(...TOOLS().map(([k, label]) => h('button', { class: 'mk-lb-tool t-' + (k === '.' ? 'air' : k === '~' ? 'water' : k) + (tool === k ? ' on' : ''), title: label, 'aria-label': label,
        onclick: () => { if (tool === 'stair' && k === 'stair') stairDir = DIR_CHAR[(STAIR_DIR[stairDir] + 1) % 4]; tool = k; ed.setSetting('mk-tool', k); renderPal(); } },
        h('i', null, k === 'stair' ? ARROW[stairDir] : TOOL_GLYPH[k]), h('small', null, label))));
    }
    // the selected lift
    const liftBox = ed.panel(null);
    liftBox.classList.add('mk-lb-lift');
    function renderLift() {
      const s = d.sliders[selLift];
      if (!s) { liftBox.replaceChildren(); liftBox.hidden = true; return; }
      liftBox.hidden = false;
      const dimOf = (a) => (a === 'x' ? d.W : a === 'y' ? d.D : d.H);
      const room = (a) => dimOf(a) - 1 - (a === 'x' ? s.x : a === 'y' ? s.y : s.z);
      liftBox.replaceChildren(
        h('h3', { class: 'mk-tool-h' }, T('Lift ', 'Lift ') + (selLift + 1)),
        ed.seg([['x', T('East–west', 'Oost–west')], ['y', T('North–south', 'Noord–zuid')], ['z', T('Up–down', 'Op–neer')]], s.axis, (v) => { s.axis = v; s.max = Math.max(1, Math.min(s.max, room(v))); s.init = Math.min(s.init, s.max); ed.change(); render(); renderLift(); }),
        h('div', { class: 'mk-lb-track' }, h('span', null, T('Track length ', 'Lengte rails ')), ed.choice([1, 2, 3, 4].map((v) => [v, String(v)]), s.max, (v) => { s.max = v; s.init = Math.min(s.init, v); ed.change(); render(); }, T('Track', 'Rails'))),
        ed.tools(ed.btn(T('Remove lift', 'Lift weghalen'), () => { d.sliders.splice(selLift, 1); selLift = -1; ed.change(); renderLift(); render(); }, 'ghost', 'x')));
    }
    const status = h('p', { class: 'mk-lb-status', 'aria-live': 'polite' });
    ed.onCheck((res) => {
      const rules = res.items.find((i) => i.id === 'rules');
      if (!rules || rules.state !== 'ok') { status.textContent = ''; status.hidden = true; return; }
      const r = solveBotCached(d);
      status.textContent = r.moves > 0 ? T(`Solvable in ${r.moves} moves: that is the par.`, `Oplosbaar in ${r.moves} zetten: dat is de par.`) : '';
      status.hidden = !status.textContent;
    });
    const rotBtn = ed.btn('↻', () => { cam = (cam + 1) & 3; d.cam = cam; ed.change(); render(); }, '', null);
    rotBtn.setAttribute('aria-label', T('Rotate the view', 'Draai het beeld'));
    function render() {
      preview.innerHTML = `<svg viewBox="0 0 240 240">${isoSvg(d, 240, cam)}</svg>`;
      const pathCells = new Set();
      d.sliders.forEach((s) => { for (let p = 0; p <= s.max; p++) { const [x, y, zz] = sliderVoxels({ x: s.x, y: s.y, z: s.z, axis: s.axis, cells: [[0, 0, 0]] }, p)[0]; if (zz === z) pathCells.add(x + ',' + y); } });
      for (let y = 0; y < d.D; y++) for (let x = 0; x < d.W; x++) {
        const el = cells[y * d.W + x], ch = d.layers[z][y][x], below = z > 0 ? d.layers[z - 1][y][x] : '.';
        const cls = ch === '.' ? (below !== '.' ? 'below' : 'air') : ch === '~' ? 'water' : ch in STAIR_DIR ? 'stair' : ch;
        const lift = liftAt(x, y);
        el.className = 'mk-lb-c t-' + cls + (pathCells.has(x + ',' + y) ? ' rail' : '') + (lift >= 0 ? ' lift' : '') + (lift >= 0 && lift === selLift ? ' sel' : '');
        const bot = d.start[0] === x && d.start[1] === y && d.start[2] === z + 1;
        el.textContent = (bot ? '🤖' : '') + (lift >= 0 ? '⇕' : ch in STAIR_DIR ? ARROW[ch] : ch === '.' ? '' : TOOL_GLYPH[ch] || '');
      }
    }
    root.append(h('div', { class: 'mk-lb' },
      h('div', { class: 'mk-lb-left' }, h('div', { class: 'mk-lb-prevwrap' }, preview, rotBtn), grid),
      h('div', { class: 'mk-lb-right' },
        ed.panel(T('Floors', 'Verdiepingen'),
          status,
          floors,
          ed.tools(addFloor, removeFloor)),
        ed.panel(T('Paint', 'Tekenen'),
          ed.hint(T('Paint each floor from above. Tap stairs again to turn them; the arrow points up the stairs.', 'Teken elke verdieping van bovenaf. Tik nog eens op een trap om hem te draaien; de pijl wijst de trap op.')),
          pal),
        liftBox)));
    renderFloors(); renderPal(); renderLift(); render();
  }
  const CREATE = {
    check: 'valid',
    sizes: [[5, '5×5'], [6, '6×6'], [7, '7×7']],
    blank: blankBot,
    editor: botEditor,
    validate: validBot,
    summary: (d) => { const r = botDamaged(d) ? null : solveBotCached(d); return `${d.W}×${d.D}×${d.H}` + (r && r.moves > 0 ? ' · par ' + r.moves : '') + (d.sliders && d.sliders.length ? T(` · ${d.sliders.length} lifts`, ` · ${d.sliders.length} liften`) : ''); },
    thumb: thumbBot,
    css: `
    .mk-lb { display: flex; flex-direction: column; gap: 16px; align-items: center; width: 100%; }
    .mk-lb-left { display: flex; flex-direction: column; gap: 14px; align-items: center; width: min(100%, 420px); }
    @container mk-stage (min-width: 740px) {
      .mk-lb { display: grid; grid-template-columns: minmax(0, 420px) minmax(240px, 300px); justify-content: center; align-items: start; gap: 22px; }
      .mk-lb-left { width: 100%; }
    }
    .mk-lb-prevwrap { position: relative; width: min(100%, 260px); }
    .mk-lb-prevwrap .btn { position: absolute; right: 4px; top: 4px; }
    .mk-lb-prev { aspect-ratio: 1; border: 2px solid var(--ill-ink); border-radius: 14px; background: #E8F3FA; }
    [data-theme="dark"] .mk-lb-prev { background: #182238; }
    .mk-lb-prev svg { width: 100%; height: 100%; display: block; }
    .mk-lb-floors { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 6px; }
    .mk-lb-floors .btn { justify-content: center; margin: 0; font-family: var(--round); font-weight: 850; }
    .mk-lb-grid { display: grid; gap: 3px; width: 100%; padding: 6px; box-sizing: border-box; border-radius: 12px; border: 2px solid var(--ill-ink); background: var(--surface-2); touch-action: none; user-select: none; -webkit-user-select: none; }
    .mk-lb-c { aspect-ratio: 1; border-radius: 6px; display: grid; place-items: center; font-size: clamp(13px, 4vw, 20px); font-weight: 800; color: #fff; cursor: pointer; border: 1.5px solid rgba(35, 31, 42, .35); box-sizing: border-box; text-shadow: 0 1px 0 rgba(0, 0, 0, .35); }
    .mk-lb-c.t-air { background: var(--surface); border-style: dashed; }
    .mk-lb-c.t-below { background: color-mix(in srgb, var(--muted) 22%, var(--surface)); border-style: dashed; }
    .mk-lb-c.rail { box-shadow: inset 0 0 0 3px #EE8E33; }
    .mk-lb-c.lift { background: #EE8E33; }
    .mk-lb-c.sel { outline: 3px solid var(--accent); outline-offset: 1px; }
    .mk-lb-pal { display: grid; grid-template-columns: repeat(auto-fill, minmax(66px, 1fr)); gap: 6px; width: 100%; }
    .mk-lb-tool { display: flex; flex-direction: column; align-items: center; gap: 3px; padding: 6px 3px; border-radius: 10px; border: 2px solid transparent; background: var(--surface-2); color: var(--ink); font: inherit; cursor: pointer; }
    .mk-lb-tool i { width: 28px; height: 28px; border-radius: 7px; display: grid; place-items: center; font-style: normal; font-weight: 800; color: #fff; border: 1.5px solid #231F2A; text-shadow: 0 1px 0 rgba(0, 0, 0, .35); }
    .mk-lb-tool small { font-size: 10.5px; line-height: 1.15; text-align: center; }
    .mk-lb-tool.on { border-color: var(--edge); background: var(--hi); color: var(--ill-ink); }
    .mk-lb-tool.t-air i { background: var(--surface); color: var(--ink); text-shadow: none; }
    .mk-lb-c.t-G, .mk-lb-tool.t-G i { background: #4E9F5E; }
    .mk-lb-c.t-S, .mk-lb-c.t-F, .mk-lb-tool.t-S i, .mk-lb-tool.t-F i { background: #8E97A6; }
    .mk-lb-c.t-K, .mk-lb-tool.t-K i { background: #C0603F; }
    .mk-lb-c.t-water, .mk-lb-tool.t-water i { background: #5BA6C8; }
    .mk-lb-c.t-stair, .mk-lb-tool.t-stair i { background: #C39A63; }
    .mk-lb-c.t-F, .mk-lb-tool.t-F i { color: #D6453D; text-shadow: none; }
    .mk-lb-c.t-1, .mk-lb-c.t-a, .mk-lb-c.t-A, .mk-lb-tool.t-1 i, .mk-lb-tool.t-a i, .mk-lb-tool.t-A i { background: #2E9C9A; }
    .mk-lb-c.t-2, .mk-lb-c.t-b, .mk-lb-c.t-B, .mk-lb-tool.t-2 i, .mk-lb-tool.t-b i, .mk-lb-tool.t-B i { background: #7B5CC8; }
    .mk-lb-c.t-a, .mk-lb-c.t-b, .mk-lb-tool.t-a i, .mk-lb-tool.t-b i { opacity: .55; border-style: dashed; }
    .mk-lb-tool.t-bot i { background: #F2C641; } .mk-lb-tool.t-lift i { background: #EE8E33; }
    .mk-lb-right { display: flex; flex-direction: column; gap: 14px; width: 100%; max-width: 420px; }
    .mk-lb-track { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 13px; font-weight: 650; }
    .mk-lb-status { margin: 0; font: 850 15px var(--round); color: var(--ink); }
    `,
  };

  /* ---------- register game ---------- */
  App.register({
    id: 'little-bot',
    name: T('Little Bot', 'Robotje'),
    cat: 'puzzle',
    by: 'IAMichan',
    added: '2026-12-08',
    changes: [{ by: 'IAMichan', date: '2026-12-08', what: T('Make your own levels in the editor and share them in the gallery.', 'Maak je eigen levels in de editor en deel ze in de galerij.') },
      { by: 'IAMichan', date: '2026-12-09', what: T('Play with the keyboard or a game controller; the help lists the controls.', 'Speel met toetsenbord of gamecontroller; de uitleg noemt de besturing.') },
      { by: 'IAMichan', date: '2026-12-09', what: T('Sandbox: play with what steps and lift shifts cost and how far you can undo. Under the gear: animation speed and how far you swipe to turn the view.', 'Zandbak: speel met wat stappen en liftschuiven kosten en hoe ver je terug kunt. Onder het tandwiel: animatiesnelheid en hoe ver je veegt om het beeld te draaien.') },
      { by: 'IAMichan', date: '2026-12-10', what: T('Tapping a tile only walks there: Little Bot no longer presses switches on the way, so one tap on the flag can no longer solve a puzzle by itself.', 'Tikken op een tegel laat Robotje er alleen heen lopen: onderweg drukt hij geen knoppen meer in, dus één tik op de vlag lost een puzzel niet meer vanzelf op.') }],
    desc: T('Guide a little robot across 3D dioramas with stairs, switches and sliding lifts.', 'Leid een robotje door 3D-diorama\'s met trappen, knoppen en schuifliften.'),
    tags: 'mekorama isometric 3d robot puzzle stairs lifts sliders bridges diorama robotje trappen liften schuiven',
    badge: T('New', 'Nieuw'),
    daily: true,
    score: { unit: 'moves', better: 'min' },
    icon: '<path d="M12 3v3"/><circle cx="12" cy="2.6" r="1.2"/><rect x="5" y="6" width="14" height="11" rx="2.5"/><rect x="7.5" y="9" width="9" height="5" rx="1.5"/><circle cx="12" cy="11.5" r="1.4"/><path d="M9 17v4M15 17v4M7.5 21h3M13.5 21h3"/>',
    art: (function () {
      const K = '#231F2A';
      const O = `stroke="${K}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;
      return `<rect x="1" y="1" width="46" height="46" rx="11" fill="#3A78C9" ${O}/>` +
        '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/>' +
        '<ellipse cx="24" cy="40.8" rx="15.5" ry="2.7" fill="rgba(35,31,42,.24)"/>' +
        // Isometric grass-stone block
        `<polygon points="24,22 39,29.5 24,37 9,29.5" fill="#4E9F5E" ${O}/>` +
        `<polygon points="9,29.5 24,37 24,42 9,34.5" fill="#D9A86C" ${O}/>` +
        `<polygon points="24,37 39,29.5 39,34.5 24,42" fill="#A8743F" ${O}/>` +
        // Red goal flag on right corner
        `<path d="M33 29.5V16.5" stroke="${K}" stroke-width="2" stroke-linecap="round"/>` +
        `<polygon points="33,16.5 41.5,19.5 33,22.8" fill="#D6453D" ${O}/>` +
        '<circle cx="35.6" cy="19.6" r="1.1" fill="#F2C641"/>' +
        // Cute yellow little robot on the isometric block
        `<path d="M17.5 27.5v3.3M22.5 28.5v3.3" stroke="${K}" stroke-width="2.4" stroke-linecap="round"/>` +
        `<path d="M20 12.2V9.2" stroke="${K}" stroke-width="2" stroke-linecap="round"/>` +
        `<circle cx="20" cy="8.2" r="2.1" fill="#D6453D" ${O}/>` +
        `<rect x="12.5" y="12.5" width="15" height="14.5" rx="3" fill="#F2C641" ${O}/>` +
        `<path d="M24.2 13.5h2.2a1 1 0 0 1 1 1v10.5a1 1 0 0 1-1 1h-2.2z" fill="#EE8E33"/>` +
        `<rect x="12.5" y="12.5" width="15" height="14.5" rx="3" fill="none" ${O}/>` +
        `<rect x="15" y="16" width="10" height="6.2" rx="2.2" fill="#22324F" ${O}/>` +
        '<circle cx="20.4" cy="19.1" r="2.2" fill="#FBF6EA"/>' +
        `<circle cx="20.9" cy="19.1" r="1.1" fill="${K}"/>` +
        '<circle cx="19.7" cy="18.3" r=".6" fill="#fff"/>';
    })(),
    bestLabel: (rec) => {
      const v = rec.get('stat:wins', 0);
      return v ? T(`${v} solved`, `${v} opgelost`) : null;
    },
    controls: [
      { keys: ['Arrows', 'WASD'], pad: 'dpad', touch: T('Tap a tile', 'Tik op een tegel'), do: T('Walk', 'Lopen') },
      { keys: ['Q', 'E'], pad: ['LT', 'RT'], touch: T('Swipe sideways or tap ↺ / ↻', 'Opzij vegen of tik op ↺ / ↻'), do: T('Turn the view', 'Beeld draaien') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Drag or tap an orange block', 'Sleep of tik op een oranje blok'), do: T('Move a slider', 'Schuif bewegen') },
      { keys: 'Tab', do: T('Next slider', 'Volgende schuif') },
      { keys: ['Z', 'U'], pad: 'LB', touch: T('Tap Undo', 'Tik op Ongedaan'), do: T('Undo', 'Ongedaan maken') },
      { keys: 'R', pad: 'X', touch: T('Tap Reset', 'Tik op Opnieuw'), do: T('Start over', 'Opnieuw beginnen') },
    ],
    help: T(
      `<p>Guide Little Bot across miniature 3D islands to reach the waving <b>red goal flag</b> in as few moves as possible.</p>
      <h3>Controls</h3><ul>
      <li><b>Walk</b>: tap or click any reachable tile and Little Bot walks the shortest path there, climbing stairs along the way. It never presses a switch on the way: tap the button itself to press it.</li>
      <li><b>Rotate view</b>: tap <b>↺ / ↻</b>, drag horizontally on the sky, or press <b>Q / E</b> to peek behind towers and arches.</li>
      <li><b>Sliders &amp; lifts</b>: drag the striped orange blocks along their metal rails, or tap a side (or tap while standing on one) to step it. Little Bot rides right along!</li>
      <li><b>Switches</b>: step onto a teal or purple button to toggle matching bridges on or off.</li></ul>
      <p>Every step or rail shift counts as <b>1 move</b>. On a keyboard, use the <b>arrow keys</b> (or WASD) to walk, <b>Q / E</b> to rotate, <b>Tab</b> to select a slider, <b>Space</b> to move it, <b>Z</b> to undo and <b>R</b> to reset.</p>
      <p>In <b>levels</b> you explore 30 handcrafted dioramas across 3 worlds. Finish close to par to earn 3 stars!</p>`,
      `<p>Leid Robotje over miniatuur-3D-eilanden naar de wapperende <b>rode doelvlag</b> in zo min mogelijk zetten.</p>
      <h3>Bediening</h3><ul>
      <li><b>Lopen</b>: tik of klik op een bereikbare tegel en Robotje loopt de kortste route erheen, inclusief trappen. Onderweg drukt hij nooit een knop in: tik op de knop zelf om hem in te drukken.</li>
      <li><b>Draaien</b>: tik op <b>↺ / ↻</b>, sleep horizontaal over de lucht of druk op <b>Q / E</b> om achter torens en bogen te kijken.</li>
      <li><b>Schuiven &amp; liften</b>: sleep de oranje blokken langs hun metalen rails, of tik op de zijkant (of terwijl je erop staat) om ze te verplaatsen. Robotje rijdt gewoon mee!</li>
      <li><b>Knoppen</b>: stap op een groene of paarse knop om bijbehorende bruggen in of uit te schakelen.</li></ul>
      <p>Elke stap of schuif telt als <b>1 zet</b>. Op een toetsenbord loop je met de <b>pijltjes</b> (of WASD), draai je met <b>Q / E</b>, kies je een schuif met <b>Tab</b>, verplaats je die met <b>Spatie</b>, maak je ongedaan met <b>Z</b> en herstart je met <b>R</b>.</p>
      <p>In de <b>levels</b> verken je 30 handgemaakte diorama's in 3 werelden. Blijf dicht bij par voor 3 sterren!</p>`
    ),
    css,
    tune: TUNE,
    levels: {
      count: LEVELS.length,
      endless: false, // hand-made levels: no endless ones
      get(k) {
        const lv = LEVELS[k - 1];
        const [t3, t2] = starThresholds(lv.par);
        return {
          options: { level: k },
          goal: `${lv.name} · par ${lv.par}`,
          stars: (r) => (r.score <= t3 ? 3 : r.score <= t2 ? 2 : 1),
          starsText: T(`Stars: 3★ ≤ ${t3} moves · 2★ ≤ ${t2} moves`, `Sterren: 3★ ≤ ${t3} zetten · 2★ ≤ ${t2} zetten`),
        };
      },
      worlds: [
        [T('Courtyard', 'Binnenplaats'), 1],
        [T('Bridges & Lifts', 'Bruggen & Liften'), 11],
        [T('Clockwork Towers', 'Klokwerktorens'), 21, 'attic'],
      ],
    },
    achievements: [
      { id: 'first', name: T('First footsteps', 'Eerste stapjes'), desc: T('Guide Little Bot to its first flag.', 'Leid Robotje naar zijn eerste vlag.'), icon: 'flag', test: () => App.records('little-bot').get('stat:wins', 0) >= 1 },
      { id: 'perfect', name: T('Right on par', 'Precies op par'), desc: T('Solve a diorama in the optimal number of moves.', 'Los een diorama op in het minimale aantal zetten.'), icon: 'starFill', test: (e) => e.win && e.data && e.data.moves <= e.data.par },
      { id: 'mechanic', name: T('Lift operator', 'Liftbediener'), desc: T('Solve a diorama with sliding lifts or ferries.', 'Los een diorama op met schuifliften of pontjes.'), icon: 'bolt', test: (e) => e.win && e.data && e.data.sliders > 0 },
      { id: 'architect', name: T('Master clockmaker', 'Meester-klokkenmaker'), desc: T('Complete a Hard diorama.', 'Voltooi een moeilijk diorama.'), icon: 'trophy', test: (e) => e.win && e.data && e.data.diff === 'hard' },
      { id: 'w25', name: T('Diorama explorer', 'Diorama-ontdekker'), desc: T('Solve 25 dioramas.', 'Los 25 diorama\'s op.'), icon: 'crown', test: () => App.records('little-bot').get('stat:wins', 0) >= 25 },
    ],

    create: CREATE,
    mount(root, ctx) {
      const { h } = ctx;
      const isLevel = ctx.mode === 'level';
      // Make: a diorama someone made; its par is the fewest moves the solver finds
      const custom = ctx.custom && !botDamaged(ctx.custom) ? ctx.custom : null;
      const diff = isLevel || custom ? null : ctx.option('lvl', 'normal');

      // Select puzzle deterministically from level number or seeded RNG + symmetry
      let baseIdx = 0, rot = 0, flipX = false;
      if (isLevel) {
        const k = Math.max(1, Math.min(LEVELS.length, +ctx.option('level', ctx.session.level || 1) || 1));
        baseIdx = k - 1;
      } else if (!custom) {
        const pool = LEVELS.map((lv, idx) => ({ lv, idx })).filter((x) => x.lv.diff === diff);
        const chosen = pool.length ? ctx.pick(pool) : { idx: 0 };
        baseIdx = chosen.idx;
        rot = ctx.rand(4);
        flipX = ctx.rand(2) === 1;
      }
      const puzzleKey = `${baseIdx}:${rot}:${flipX ? 1 : 0}`;
      const lvData = custom ? Object.assign(toLevel(custom), { par: Math.max(1, solveBotCached(custom).moves) })
        : (rot || flipX) ? transformLevel(LEVELS[baseIdx], rot, flipX) : LEVELS[baseIdx];
      const world = makeWorld(lvData);

      // Game state (with save/resume)
      const saved = ctx.load();
      const canResume = saved && saved.v === 1 && saved.key === puzzleKey && Array.isArray(saved.spos) && saved.spos.length === world.sliders.length;
      let rx = canResume ? saved.rx : world.start[0];
      let ry = canResume ? saved.ry : world.start[1];
      let rz = canResume ? saved.rz : world.start[2];
      let spos = canResume ? saved.spos.slice() : world.sliders.map((s) => s.init);
      let sw = canResume ? (saved.sw | 0) : 0;
      let moves = canResume ? (saved.moves | 0) : 0;
      let camIdx = canResume ? (saved.camIdx & 3) : world.cam;
      const hist = canResume && Array.isArray(saved.hist) ? saved.hist : [];
      let done = false;
      let t0 = 0;

      // Visual & animation state
      let camAngle = camIdx * (Math.PI / 2) + Math.PI / 4;
      let camFrom = camAngle, camTo = camAngle, camT = 1;
      let visRx = rx, visRy = ry, visRz = rz;
      let faceDir = 1;
      let walkQueue = [];
      let stepAnim = null; // { fx, fy, fz, tx, ty, tz, t, dur, step }
      let walkTarget = null; // [x, y, z]
      let badTap = null; // { x, y, z, t }
      const visSpos = spos.slice();
      const sliderDir = world.sliders.map((s) => (s.init >= s.max ? -1 : 1));
      let selSlider = world.sliders.length ? 0 : -1;
      let hoverHit = null;
      let winT = 0;
      const particles = [];
      let elapsed = 0;
      let pickList = [];
      let projCache = null;

      /* ---------- UI shell ---------- */
      const bar = ctx.bar([
        { key: 'm', label: T('Moves', 'Zetten'), value: moves, hl: true },
        { key: 'p', label: 'Par', value: world.par },
        { key: 'l', label: isLevel ? 'Level' : T('Puzzle', 'Puzzel'), value: isLevel ? `${baseIdx + 1}/${LEVELS.length}` : world.name },
      ]);

      const diffSeg = isLevel || custom ? null : ctx.optionSeg('lvl', DIFFS, 'normal');
      const newBtn = isLevel || ctx.locked ? null : ctx.btn(T('New puzzle', 'Nieuwe puzzel'), () => { ctx.clearSave(); ctx.restart(); }, 'ghost', 'restart');
      const titleBadge = isLevel ? h('div', { class: 'lb-title' }, world.name) : null;

      // Illustrated canvas stage (440x440 logical)
      const CW = 440, CH = 440;
      const cv = h('canvas');
      const stage = h('div', { class: 'lb-stage', tabindex: '0', 'aria-label': T('3D puzzle diorama', '3D-puzzeldiorama') }, cv);
      const g = cv.getContext('2d');
      const fitCanvas = () => {
        const dpr = Math.min(3, window.devicePixelRatio || 1);
        cv.width = CW * dpr; cv.height = CH * dpr;
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
      };
      fitCanvas();
      ctx.on(window, 'resize', fitCanvas);
      const ptOf = (e) => {
        const r = cv.getBoundingClientRect();
        return { x: ((e.clientX - r.left) / r.width) * CW, y: ((e.clientY - r.top) / r.height) * CH };
      };

      const rotateCam = (delta) => {
        camIdx = (camIdx + delta + 4) % 4;
        camFrom = camAngle;
        // shortest angular delta by ±pi/2
        camTo = camTo + delta * (Math.PI / 2);
        camT = 0;
        ctx.tone(delta > 0 ? 520 : 440, 0.05, 'sine', 0.03);
        saveState();
      };

      const rotLBtn = ctx.btn('↺', () => rotateCam(-1), '', null);
      rotLBtn.setAttribute('aria-label', T('Rotate left', 'Linksom draaien'));
      rotLBtn.title = T('Rotate left (Q)', 'Linksom draaien (Q)');
      const rotRBtn = ctx.btn('↻', () => rotateCam(1), '', null);
      rotRBtn.setAttribute('aria-label', T('Rotate right', 'Rechtsom draaien'));
      rotRBtn.title = T('Rotate right (E)', 'Rechtsom draaien (E)');
      const undoBtn = ctx.btn(T('Undo', 'Ongedaan'), () => doUndo(), '', 'undo');
      const resetBtn = ctx.btn(T('Reset', 'Opnieuw'), () => doReset(), 'ghost', 'restart');
      // like every game: the actions under the board; the difficulty lives behind the gear
      const ctrlRow = h('div', { class: 'g-row lb-ctrl' }, diffSeg, h('div', { class: 'lb-rot' }, rotLBtn, rotRBtn), undoBtn, resetBtn, newBtn);

      const topRow = titleBadge ? h('div', { class: 'g-row' }, titleBadge) : null;
      const hintLine = h('div', { class: 'lb-keys' },
        T('Click tiles to walk · drag orange sliders · Q/E rotate · Arrows move · Space slides · Z undo',
          'Klik tegels om te lopen · sleep oranje schuiven · Q/E draaien · Pijltjes lopen · Spatie schuift · Z ongedaan'));

      root.append(bar, topRow || '', stage, ctrlRow, hintLine);

      // the undo history holds at most as many moves as the Undo steps value (60 in the normal game)
      const trimHist = () => { while (hist.length > ctx.tune('undo')) hist.shift(); };
      function syncHud() {
        trimHist();
        bar.set('m', moves);
        undoBtn.disabled = done || hist.length === 0;
      }

      function saveState() {
        if (done) return;
        ctx.save({ v: 1, key: puzzleKey, rx, ry, rz, spos: spos.slice(), sw, moves, camIdx, hist: hist.slice(-40) });
      }

      function pushHist() {
        hist.push({ rx, ry, rz, spos: spos.slice(), sw, moves });
        trimHist();
      }

      function spawnBurst(wx, wy, wz, color, count) {
        for (let i = 0; i < count; i++) {
          const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
          particles.push({
            wx, wy, wz,
            vx: Math.cos(a) * (0.8 + Math.random() * 1.4),
            vy: Math.sin(a) * (0.8 + Math.random() * 1.4),
            vz: 1.6 + Math.random() * 1.8,
            c: color, t: 0, dur: 0.55 + Math.random() * 0.3,
          });
        }
      }

      function finishCurrentStepImmediately() {
        if (stepAnim) {
          rx = stepAnim.tx; ry = stepAnim.ty; rz = stepAnim.tz;
          visRx = rx; visRy = ry; visRz = rz;
          stepAnim = null;
        }
        walkQueue = [];
        walkTarget = null;
      }

      function doUndo() {
        trimHist();
        if (done || !hist.length) return;
        finishCurrentStepImmediately();
        const prev = hist.pop();
        rx = prev.rx; ry = prev.ry; rz = prev.rz;
        spos = prev.spos.slice();
        for (let i = 0; i < spos.length; i++) visSpos[i] = spos[i];
        sw = prev.sw;
        moves = prev.moves;
        visRx = rx; visRy = ry; visRz = rz;
        ctx.sfx.soft();
        syncHud();
        saveState();
      }

      function doReset() {
        if (done) return;
        finishCurrentStepImmediately();
        rx = world.start[0]; ry = world.start[1]; rz = world.start[2];
        spos = world.sliders.map((s) => s.init);
        for (let i = 0; i < spos.length; i++) {
          visSpos[i] = spos[i];
          sliderDir[i] = world.sliders[i].init >= world.sliders[i].max ? -1 : 1;
        }
        sw = 0; moves = 0; hist.length = 0;
        visRx = rx; visRy = ry; visRz = rz;
        ctx.clearSave();
        ctx.sfx.soft();
        syncHud();
      }

      function triggerWin() {
        if (done) return;
        done = true;
        walkQueue = [];
        walkTarget = null;
        ctx.clearSave();
        ctx.sfx.win();
        ctx.vibrate([15, 40, 25]);
        spawnBurst(rx + 0.5, ry + 0.5, rz + 0.4, '#F2C641', 14);
        spawnBurst(rx + 0.5, ry + 0.5, rz + 0.4, '#D6453D', 10);
        const time = t0 ? (performance.now() - t0) / 1000 : 0;
        ctx.setStat('wins', ctx.stat('wins', 0) + 1);
        syncHud();
        ctx.timeout(() => {
          const onPar = moves <= world.par;
          ctx.finish({
            win: true,
            score: moves,
            data: { moves, par: world.par, diff: world.diff, sliders: world.sliders.length, time },
            title: T('Goal reached!', 'Doel bereikt!'),
            text: onPar
              ? T(`Spot on! Reached the flag in ${moves} moves (par ${world.par}).`, `Precies op par! De vlag bereikt in ${moves} zetten (par ${world.par}).`)
              : T(`Reached the flag in ${moves} moves. Optimal is ${world.par}.`, `De vlag bereikt in ${moves} zetten. Optimaal is ${world.par}.`),
            stats: [
              [T('Moves', 'Zetten'), moves],
              ['Par', world.par],
              [T('Time', 'Tijd'), ctx.fmtTime(Math.round(time))],
            ],
          });
        }, 950);
      }

      function applyWalkStep(st) {
        const oldSw = sw;
        stepAnim = { fx: rx, fy: ry, fz: rz, tx: st.rx, ty: st.ry, tz: st.rz, t: 0, dur: 0.115 / ctx.tune('anim') };
        faceDir = st.dir;
        rx = st.rx; ry = st.ry; rz = st.rz;
        sw = st.sw;
        moves += ctx.tune('step');
        if (!t0) t0 = performance.now();
        ctx.tone(moves % 2 ? 490 : 550, 0.04, 'triangle', 0.035);
        if (sw !== oldSw) {
          const ch = (sw ^ oldSw) & 1 ? 0 : 1;
          ctx.tone(ch === 0 ? 740 : 880, 0.13, 'sine', 0.06);
          ctx.vibrate(10);
          spawnBurst(rx + 0.5, ry + 0.5, rz + 0.1, CH_COL[ch].glow, 8);
        }
        syncHud();
        if (isGoalAt(world, rx, ry, rz, spos, sw)) {
          walkQueue = [];
          walkTarget = null;
          saveState();
          // win triggers right when stepAnim completes!
        } else {
          saveState();
        }
      }

      function startWalkTo(gx, gy, gz) {
        if (done) return false;
        finishCurrentStepImmediately();
        const path = findWalkPath(world, rx, ry, rz, gx, gy, gz, spos, sw);
        if (!path || !path.length) return false;
        pushHist();
        walkQueue = path;
        walkTarget = [gx, gy, gz];
        applyWalkStep(walkQueue.shift());
        return true;
      }

      function stepKeyboardDir(d) {
        if (done) return;
        finishCurrentStepImmediately();
        const nxt = walkStep(world, rx, ry, rz, d, spos, sw);
        if (!nxt) {
          faceDir = d;
          ctx.sfx.bad();
          return;
        }
        pushHist();
        applyWalkStep(nxt);
      }

      function stepSliderPingPong(sid) {
        if (done || sid < 0 || sid >= world.sliders.length) return false;
        finishCurrentStepImmediately();
        selSlider = sid;
        let dir = sliderDir[sid];
        let res = slideStep(world, rx, ry, rz, spos, sw, sid, dir);
        if (!res) {
          dir = -dir;
          res = slideStep(world, rx, ry, rz, spos, sw, sid, dir);
        }
        if (!res) {
          ctx.sfx.bad();
          return false;
        }
        sliderDir[sid] = dir;
        pushHist();
        rx = res.rx; ry = res.ry; rz = res.rz;
        spos = res.spos;
        moves += ctx.tune('lift');
        if (!t0) t0 = performance.now();
        if (res.riding) { visRx = rx; visRy = ry; visRz = rz; }
        ctx.tone(330 + spos[sid] * 45, 0.065, 'square', 0.03);
        ctx.vibrate(8);
        syncHud();
        saveState();
        if (isGoalAt(world, rx, ry, rz, spos, sw)) triggerWin();
        return true;
      }

      /* ---------- 3D isometric projection ---------- */
      const cx = world.W / 2;
      const cy = world.D / 2;
      const span = (world.W + world.D) * 0.72;
      const tileScale = Math.max(34, Math.min(62, Math.min(346 / span, 304 / (span * ISO_Y + (world.H + 1.35) * 0.66))));
      const tileH = tileScale * 0.66;
      const ox = CW / 2;
      const oy = CH / 2 + (world.H - 0.5) * tileH * 0.42 + 12;

      function makeProj(theta) {
        const cs = Math.cos(theta), sn = Math.sin(theta);
        return {
          cs, sn,
          pt(px, py, pz) {
            const dx = px - cx, dy = py - cy;
            const u = dx * cs - dy * sn;
            const v = dx * sn + dy * cs;
            return [ox + u * tileScale, oy + v * tileScale * ISO_Y - pz * tileH];
          },
        };
      }

      /* ---------- drawing primitives ---------- */
      function drawPoly(pts, fill, stroke, lw) {
        g.beginPath();
        g.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
        g.closePath();
        if (fill) { g.fillStyle = fill; g.fill(); }
        if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 1.8; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); }
      }

      function drawBox(P, x, y, z, w, d, hgt, cols, opts) {
        const o = opts || {};
        const x1 = x + w, y1 = y + d, z1 = z + hgt;
        // 8 corners
        const t00 = P.pt(x, y, z1), t10 = P.pt(x1, y, z1), t11 = P.pt(x1, y1, z1), t01 = P.pt(x, y1, z1);
        const b00 = P.pt(x, y, z), b10 = P.pt(x1, y, z), b11 = P.pt(x1, y1, z), b01 = P.pt(x, y1, z);
        const sides = [];
        // +X face (normal +X, visible when sn > 0)
        if (P.sn > 0.001) sides.push({ poly: [t10, t11, b11, b10], isLeft: P.cs < 0, face: 'px' });
        else if (P.sn < -0.001) sides.push({ poly: [t01, t00, b00, b01], isLeft: P.cs > 0, face: 'nx' });
        // +Y face (normal +Y, visible when cs > 0)
        if (P.cs > 0.001) sides.push({ poly: [t01, t11, b11, b01], isLeft: P.sn > 0, face: 'py' });
        else if (P.cs < -0.001) sides.push({ poly: [t10, t00, b00, b10], isLeft: P.sn < 0, face: 'ny' });

        // Draw sides first, then top
        const stroke = o.stroke || INK;
        const lw = o.lw || 1.8;
        for (let i = 0; i < sides.length; i++) {
          const sd = sides[i];
          const col = sd.isLeft ? cols.left : cols.right;
          drawPoly(sd.poly, col, stroke, lw);
          if (o.grassLip) {
            // Cute green grass overhang along top edge of side face
            const lip = [
              sd.poly[0], sd.poly[1],
              [sd.poly[1][0] + (sd.poly[2][0] - sd.poly[1][0]) * 0.24, sd.poly[1][1] + (sd.poly[2][1] - sd.poly[1][1]) * 0.24],
              [sd.poly[0][0] + (sd.poly[3][0] - sd.poly[0][0]) * 0.24, sd.poly[0][1] + (sd.poly[3][1] - sd.poly[0][1]) * 0.24],
            ];
            drawPoly(lip, sd.isLeft ? '#3E8A4D' : '#31733E', stroke, 1.3);
          }
          if (o.brickLines) {
            const m1 = [(sd.poly[0][0] + sd.poly[3][0]) * 0.5, (sd.poly[0][1] + sd.poly[3][1]) * 0.5];
            const m2 = [(sd.poly[1][0] + sd.poly[2][0]) * 0.5, (sd.poly[1][1] + sd.poly[2][1]) * 0.5];
            g.beginPath(); g.moveTo(m1[0], m1[1]); g.lineTo(m2[0], m2[1]);
            g.strokeStyle = 'rgba(35,31,42,.28)'; g.lineWidth = 1.1; g.stroke();
          }
          if (o.sliderBolts) {
            const cxp = (sd.poly[0][0] + sd.poly[1][0] + sd.poly[2][0] + sd.poly[3][0]) * 0.25;
            const cyp = (sd.poly[0][1] + sd.poly[1][1] + sd.poly[2][1] + sd.poly[3][1]) * 0.25;
            g.beginPath(); g.arc(cxp, cyp, Math.max(2.6, tileScale * 0.085), 0, Math.PI * 2);
            g.fillStyle = '#FBF6EA'; g.fill();
            g.strokeStyle = INK; g.lineWidth = 1.4; g.stroke();
          }
          if (o.pickSide) o.pickSide(sd.poly);
        }
        const topPoly = [t00, t10, t11, t01];
        drawPoly(topPoly, cols.top, stroke, lw);
        if (o.pickTop) o.pickTop(topPoly);
        return { topPoly, sides };
      }

      function drawStair(P, x, y, z, dir, pickFn) {
        const cols = { top: '#F6EBD3', left: '#DFCEAE', right: '#C2AF8E' };
        const steps = 3;
        // Draw 3 stepped slabs from back to front of the stair
        const order = [];
        for (let i = 0; i < steps; i++) {
          const frac0 = i / steps, frac1 = (i + 1) / steps;
          const hgt = (i + 1) / steps;
          let sx = x, sy = y, sw = 1, sd = 1;
          if (dir === 0) { sy = y + 1 - frac1; sd = 1 / steps; } // ascends North (-y)
          else if (dir === 1) { sx = x + frac0; sw = 1 / steps; } // ascends East (+x)
          else if (dir === 2) { sy = y + frac0; sd = 1 / steps; } // ascends South (+y)
          else { sx = x + 1 - frac1; sw = 1 / steps; } // ascends West (-x)
          const k = (P.sn >= 0 ? 1 : -1) * (sx + sw * 0.5) + (P.cs >= 0 ? 1 : -1) * (sy + sd * 0.5);
          order.push({ sx, sy, sw, sd, hgt, k });
        }
        order.sort((a, b) => a.k - b.k);
        for (let i = 0; i < order.length; i++) {
          const st = order[i];
          drawBox(P, st.sx, st.sy, z, st.sw, st.sd, st.hgt, cols, {
            lw: 1.5,
            pickTop: (poly) => pickFn && pickFn(poly),
            pickSide: (poly) => pickFn && pickFn(poly),
          });
        }
      }

      function drawRail(P, s) {
        // Draw neat metallic guide rails spanning slider travel path
        const dx = s.axis === 'x' ? 1 : 0;
        const dy = s.axis === 'y' ? 1 : 0;
        const dz = s.axis === 'z' ? 1 : 0;
        const c = s.cells[0];
        const x0 = s.x + c[0] + 0.5, y0 = s.y + c[1] + 0.5, z0 = s.z + c[2] + (s.axis === 'z' ? 0.1 : 0.48);
        const x1 = x0 + dx * s.max, y1 = y0 + dy * s.max, z1 = z0 + dz * s.max + (s.axis === 'z' ? 0.8 : 0);
        const off = 0.16;
        const pairs = s.axis === 'x'
          ? [[0, -off, 0], [0, off, 0]]
          : s.axis === 'y'
            ? [[-off, 0, 0], [off, 0, 0]]
            : [[-off, -off, 0], [off, off, 0]];
        for (let i = 0; i < pairs.length; i++) {
          const a = P.pt(x0 + pairs[i][0], y0 + pairs[i][1], z0 + pairs[i][2]);
          const b = P.pt(x1 + pairs[i][0], y1 + pairs[i][1], z1 + pairs[i][2]);
          g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]);
          g.strokeStyle = INK; g.lineWidth = 4.6; g.lineCap = 'round'; g.stroke();
          g.strokeStyle = '#9BA3B4'; g.lineWidth = 2; g.stroke();
        }
        // End-stop dots
        const e0 = P.pt(x0, y0, z0), e1 = P.pt(x1, y1, z1);
        for (const ep of [e0, e1]) {
          g.beginPath(); g.arc(ep[0], ep[1], 3, 0, Math.PI * 2);
          g.fillStyle = '#525866'; g.fill();
          g.strokeStyle = INK; g.lineWidth = 1.4; g.stroke();
        }
      }

      function drawGoalFlag(P, x, y, z) {
        // Checkered diamond pad on top of goal block
        const pad = [
          P.pt(x + 0.14, y + 0.14, z + 0.01), P.pt(x + 0.86, y + 0.14, z + 0.01),
          P.pt(x + 0.86, y + 0.86, z + 0.01), P.pt(x + 0.14, y + 0.86, z + 0.01),
        ];
        drawPoly(pad, '#D6453D', INK, 1.4);
        const inner = [
          P.pt(x + 0.3, y + 0.3, z + 0.02), P.pt(x + 0.7, y + 0.3, z + 0.02),
          P.pt(x + 0.7, y + 0.7, z + 0.02), P.pt(x + 0.3, y + 0.7, z + 0.02),
        ];
        drawPoly(inner, '#F2C641', INK, 1.2);
        // Gentle pulse ring
        const pulse = (Math.sin(elapsed * 3.5) + 1) * 0.5;
        const ctr = P.pt(x + 0.5, y + 0.5, z + 0.02);
        g.beginPath();
        g.ellipse(ctr[0], ctr[1], tileScale * (0.28 + pulse * 0.07), tileScale * ISO_Y * (0.28 + pulse * 0.07), 0, 0, Math.PI * 2);
        g.strokeStyle = `rgba(242, 198, 65, ${(0.55 - pulse * 0.3).toFixed(2)})`;
        g.lineWidth = 2; g.stroke();
        // Flagpole on back-right corner so robot fits neatly on pad
        const fx = x + 0.78, fy = y + 0.24;
        const base = P.pt(fx, fy, z + 0.02);
        const top = P.pt(fx, fy, z + 1.05);
        g.beginPath(); g.moveTo(base[0], base[1]); g.lineTo(top[0], top[1]);
        g.strokeStyle = INK; g.lineWidth = 2.6; g.lineCap = 'round'; g.stroke();
        const wave = Math.sin(elapsed * 5) * 2.2;
        const fw = tileScale * 0.44, fh = tileScale * 0.28;
        const flagPts = [
          [top[0], top[1]],
          [top[0] + fw, top[1] + fh * 0.42 + wave],
          [top[0], top[1] + fh],
        ];
        drawPoly(flagPts, '#D6453D', INK, 1.8);
        g.beginPath(); g.arc(top[0] + fw * 0.32, top[1] + fh * 0.48 + wave * 0.35, 2.2, 0, Math.PI * 2);
        g.fillStyle = '#F2C641'; g.fill();
      }

      function drawButtonTop(P, x, y, z, ch) {
        const on = !!(sw & (1 << ch));
        const c = CH_COL[ch];
        const base = [
          P.pt(x + 0.16, y + 0.16, z + 0.01), P.pt(x + 0.84, y + 0.16, z + 0.01),
          P.pt(x + 0.84, y + 0.84, z + 0.01), P.pt(x + 0.16, y + 0.84, z + 0.01),
        ];
        drawPoly(base, '#231F2A', INK, 1.2);
        const bh = on ? 0.05 : 0.15;
        const ctr = P.pt(x + 0.5, y + 0.5, z + bh);
        const rX = tileScale * 0.25, rY = rX * ISO_Y;
        // Side skirt of button
        if (!on) {
          const ctr0 = P.pt(x + 0.5, y + 0.5, z + 0.03);
          g.beginPath(); g.ellipse(ctr0[0], ctr0[1], rX, rY, 0, 0, Math.PI * 2);
          g.fillStyle = c.right; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.6; g.stroke();
        }
        g.beginPath(); g.ellipse(ctr[0], ctr[1], rX, rY, 0, 0, Math.PI * 2);
        g.fillStyle = on ? c.glow : c.top; g.fill();
        g.strokeStyle = INK; g.lineWidth = 1.6; g.stroke();
      }

      function drawGhostBridge(P, x, y, z, ch) {
        const c = CH_COL[ch];
        const poly = [
          P.pt(x + 0.08, y + 0.08, z + 0.96), P.pt(x + 0.92, y + 0.08, z + 0.96),
          P.pt(x + 0.92, y + 0.92, z + 0.96), P.pt(x + 0.08, y + 0.92, z + 0.96),
        ];
        g.save();
        g.setLineDash([4, 4]);
        drawPoly(poly, `${c.top}24`, c.top, 1.6);
        g.restore();
      }

      function drawBot(P, bx, by, bz) {
        // Compute height adjustment if standing on a stair
        let zSurf = bz;
        if (!stepAnim) {
          const here = cellAt(world, Math.round(bx), Math.round(by), Math.round(bz), spos, sw, -1);
          if (here.kind === 'stair') zSurf = bz + 0.46;
        } else {
          const c0 = cellAt(world, stepAnim.fx, stepAnim.fy, stepAnim.fz, spos, sw, -1);
          const c1 = cellAt(world, stepAnim.tx, stepAnim.ty, stepAnim.tz, spos, sw, -1);
          const z0 = stepAnim.fz + (c0.kind === 'stair' ? 0.46 : 0);
          const z1 = stepAnim.tz + (c1.kind === 'stair' ? 0.46 : 0);
          zSurf = z0 + (z1 - z0) * stepAnim.t;
        }
        const walkHop = stepAnim ? Math.sin(stepAnim.t * Math.PI) * 0.2 : 0;
        const winHop = done ? Math.abs(Math.sin(winT * 8)) * 0.42 : 0;
        const idleBob = !stepAnim && !done ? Math.sin(elapsed * 3.2) * 0.025 : 0;
        const feet = P.pt(bx + 0.5, by + 0.5, zSurf);
        const bodyPt = P.pt(bx + 0.5, by + 0.5, zSurf + walkHop + winHop + idleBob);
        const sc = tileScale / 46;

        // Ground shadow
        const shScale = Math.max(0.55, 1 - (walkHop + winHop) * 0.7);
        g.beginPath();
        g.ellipse(feet[0], feet[1] + 1 * sc, 11 * sc * shScale, 6.2 * sc * shScale, 0, 0, Math.PI * 2);
        g.fillStyle = 'rgba(35,31,42,.26)';
        g.fill();

        const cxp = bodyPt[0], cyp = bodyPt[1];
        const stride = stepAnim ? Math.sin(stepAnim.t * Math.PI * 2) * 3.2 * sc : 0;

        // Stubby dark legs
        g.lineCap = 'round';
        g.strokeStyle = INK; g.lineWidth = 4.2 * sc;
        g.beginPath(); g.moveTo(cxp - 4.8 * sc, cyp - 5 * sc); g.lineTo(cxp - 4.8 * sc, cyp + 1.5 * sc - Math.max(0, stride)); g.stroke();
        g.beginPath(); g.moveTo(cxp + 4.8 * sc, cyp - 5 * sc); g.lineTo(cxp + 4.8 * sc, cyp + 1.5 * sc - Math.max(0, -stride)); g.stroke();

        // Antenna with wobbling red bobble
        const wob = (stepAnim ? Math.sin(stepAnim.t * Math.PI * 2) * 2.5 : Math.sin(elapsed * 2.6) * 1.1) * sc;
        g.beginPath(); g.moveTo(cxp, cyp - 23 * sc); g.lineTo(cxp + wob, cyp - 30 * sc);
        g.strokeStyle = INK; g.lineWidth = 2.2 * sc; g.stroke();
        g.beginPath(); g.arc(cxp + wob, cyp - 31.2 * sc, 3.2 * sc, 0, Math.PI * 2);
        g.fillStyle = '#D6453D'; g.fill();
        g.strokeStyle = INK; g.lineWidth = 1.8 * sc; g.stroke();

        // Rounded boxy yellow robot body
        const bw = 21 * sc, bh = 19 * sc, bx0 = cxp - bw / 2, by0 = cyp - 23.5 * sc, rad = 4.5 * sc;
        const roundRect = (x0, y0, w, hgt, r) => {
          g.beginPath();
          g.moveTo(x0 + r, y0); g.lineTo(x0 + w - r, y0); g.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + r);
          g.lineTo(x0 + w, y0 + hgt - r); g.quadraticCurveTo(x0 + w, y0 + hgt, x0 + w - r, y0 + hgt);
          g.lineTo(x0 + r, y0 + hgt); g.quadraticCurveTo(x0, y0 + hgt, x0, y0 + hgt - r);
          g.lineTo(x0, y0 + r); g.quadraticCurveTo(x0, y0, x0 + r, y0);
          g.closePath();
        };
        roundRect(bx0, by0, bw, bh, rad);
        g.fillStyle = '#F2C641'; g.fill();
        // Right-side shading band
        g.save();
        g.clip();
        g.fillStyle = '#EE8E33';
        g.fillRect(bx0 + bw * 0.72, by0, bw * 0.3, bh);
        g.fillStyle = 'rgba(255,255,255,.35)';
        g.fillRect(bx0, by0, bw, 3.2 * sc);
        g.restore();
        roundRect(bx0, by0, bw, bh, rad);
        g.strokeStyle = INK; g.lineWidth = 2 * sc; g.stroke();

        // Determine projected facing offset so the cyclops eye looks in the travel direction!
        const fdx = DIRS[faceDir][0], fdy = DIRS[faceDir][1];
        const lookU = fdx * P.cs - fdy * P.sn;
        const lookV = fdx * P.sn + fdy * P.cs;
        const eyeShiftX = Math.max(-2.6, Math.min(2.6, lookU * 2.8)) * sc;
        const eyeShiftY = Math.max(-1.2, Math.min(1.4, lookV * 1.4)) * sc;

        // Dark visor
        const vw = 14.5 * sc, vh = 8.4 * sc, vx0 = cxp - vw / 2 + eyeShiftX * 0.35, vy0 = by0 + 4.8 * sc;
        roundRect(vx0, vy0, vw, vh, 3 * sc);
        g.fillStyle = '#22324F'; g.fill();
        g.strokeStyle = INK; g.lineWidth = 1.6 * sc; g.stroke();

        // Expressive cyclops eye (with occasional cute blink)
        const blink = !done && !stepAnim && (elapsed % 4.3) > 4.16;
        const ex = cxp + eyeShiftX * 0.85, ey = vy0 + vh / 2 + eyeShiftY * 0.45;
        if (blink) {
          g.beginPath(); g.moveTo(ex - 2.6 * sc, ey); g.lineTo(ex + 2.6 * sc, ey);
          g.strokeStyle = '#FBF6EA'; g.lineWidth = 1.8 * sc; g.stroke();
        } else {
          g.beginPath(); g.arc(ex, ey, 3.2 * sc, 0, Math.PI * 2);
          g.fillStyle = '#FBF6EA'; g.fill();
          g.beginPath(); g.arc(ex + eyeShiftX * 0.35, ey + eyeShiftY * 0.25, 1.5 * sc, 0, Math.PI * 2);
          g.fillStyle = INK; g.fill();
          g.beginPath(); g.arc(ex - 1 * sc, ey - 1 * sc, 0.85 * sc, 0, Math.PI * 2);
          g.fillStyle = '#FFFFFF'; g.fill();
        }
      }

      /* ---------- backdrop ---------- */
      function drawBackdrop() {
        const dark = document.documentElement.dataset.theme === 'dark';
        const grad = g.createLinearGradient(0, 0, 0, CH);
        if (dark) {
          grad.addColorStop(0, '#162036');
          grad.addColorStop(1, '#22324F');
        } else {
          grad.addColorStop(0, '#D8ECFA');
          grad.addColorStop(0.65, '#EFF7FC');
          grad.addColorStop(1, '#FBF6EA');
        }
        g.fillStyle = grad;
        g.fillRect(0, 0, CW, CH);

        if (dark) {
          // Twinkling stars & crescent moon
          const stars = [[42, 46, 1.7], [116, 30, 1.3], [368, 42, 1.9], [398, 92, 1.4], [64, 118, 1.2], [326, 74, 1.3], [190, 26, 1.5]];
          for (let i = 0; i < stars.length; i++) {
            const tw = 0.55 + 0.45 * Math.sin(elapsed * 2.2 + i * 1.7);
            g.fillStyle = `rgba(242, 198, 65, ${tw.toFixed(2)})`;
            g.beginPath(); g.arc(stars[i][0], stars[i][1], stars[i][2], 0, Math.PI * 2); g.fill();
          }
          g.beginPath(); g.arc(386, 54, 13, 0, Math.PI * 2);
          g.fillStyle = '#F6EBD3'; g.fill();
          g.beginPath(); g.arc(392, 50, 11.5, 0, Math.PI * 2);
          g.fillStyle = '#18243C'; g.fill();
        } else {
          // Soft illustrated drifting clouds
          const drift = (elapsed * 4.5) % (CW + 120);
          const clouds = [[(drift + 40) % (CW + 120) - 60, 56, 1], [(drift * 0.65 + 290) % (CW + 120) - 60, 88, 0.78]];
          g.fillStyle = 'rgba(255, 255, 255, .78)';
          for (let i = 0; i < clouds.length; i++) {
            const x = clouds[i][0], y = clouds[i][1], s = clouds[i][2];
            g.beginPath();
            g.arc(x, y, 14 * s, 0, Math.PI * 2);
            g.arc(x + 15 * s, y - 4 * s, 17 * s, 0, Math.PI * 2);
            g.arc(x + 31 * s, y, 13 * s, 0, Math.PI * 2);
            g.fill();
          }
        }

        // Soft floating shadow beneath the entire diorama island
        g.beginPath();
        g.ellipse(ox, oy + (world.W + world.D) * 0.34 * tileScale * ISO_Y + 28, (world.W + world.D) * 0.34 * tileScale, (world.W + world.D) * 0.16 * tileScale, 0, 0, Math.PI * 2);
        g.fillStyle = dark ? 'rgba(0, 0, 0, .28)' : 'rgba(35, 31, 42, .09)';
        g.fill();
      }

      /* ---------- main render ---------- */
      function render() {
        drawBackdrop();
        const P = makeProj(camAngle);
        projCache = P;
        const sx = P.sn >= 0 ? 1 : -1;
        const sy = P.cs >= 0 ? 1 : -1;
        const sortKey = (x, y, z, bias) => sx * x + sy * y + z * 1.001 + (bias || 0);

        const items = [];
        // 1. Static blocks + ghost bridges
        for (let z = 0; z < world.H; z++) {
          for (let y = 0; y < world.D; y++) {
            for (let x = 0; x < world.W; x++) {
              const ch = world.layers[z][y][x];
              if (ch === '.') continue;
              const cell = staticCell(world, x, y, z, sw);
              if (cell.kind === 'air') {
                // Inactive toggle bridge -> draw ghost outline!
                if (ch === 'a' || ch === 'A') items.push({ kind: 'ghost', x, y, z, ch: 0, k: sortKey(x, y, z, -0.05) });
                else if (ch === 'b' || ch === 'B') items.push({ kind: 'ghost', x, y, z, ch: 1, k: sortKey(x, y, z, -0.05) });
                continue;
              }
              items.push({ kind: 'static', x, y, z, cell, k: sortKey(x, y, z, 0) });
            }
          }
        }
        // 2. Slider rails (behind sliders) + Sliders at visual interpolated positions
        for (let i = 0; i < world.sliders.length; i++) {
          const s = world.sliders[i];
          const mid = s.max * 0.5;
          const rxm = s.x + (s.axis === 'x' ? mid : 0);
          const rym = s.y + (s.axis === 'y' ? mid : 0);
          const rzm = s.z + (s.axis === 'z' ? mid : 0);
          items.push({ kind: 'rail', s, k: sortKey(rxm, rym, rzm, -0.45) });

          const vp = visSpos[i];
          const oxs = s.axis === 'x' ? vp : 0;
          const oys = s.axis === 'y' ? vp : 0;
          const ozs = s.axis === 'z' ? vp : 0;
          for (let j = 0; j < s.cells.length; j++) {
            const vx = s.x + s.cells[j][0] + oxs;
            const vy = s.y + s.cells[j][1] + oys;
            const vz = s.z + s.cells[j][2] + ozs;
            items.push({ kind: 'slider', id: i, x: vx, y: vy, z: vz, s, k: sortKey(vx, vy, vz, 0.01) });
          }
        }
        // 3. Little Bot (tie-breaker +0.15 so it draws cleanly above stairs & floor it stands on, yet behind walls in front)
        items.push({ kind: 'bot', x: visRx, y: visRy, z: visRz, k: sortKey(visRx, visRy, visRz, 0.15) });

        items.sort((a, b) => a.k - b.k);

        pickList = [];
        const MAT_COLS = {
          G: { top: '#4E9F5E', left: '#C99A62', right: '#A8743F' },
          S: { top: '#F6EBD3', left: '#DFCEAE', right: '#C2AF8E' },
          K: { top: '#E05A4F', left: '#C64038', right: '#9E2F29' },
          W: { top: '#D9A86C', left: '#BD884B', right: '#9A6B34' },
        };

        for (let i = 0; i < items.length; i++) {
          const it = items[i];
          if (it.kind === 'rail') {
            drawRail(P, it.s);
          } else if (it.kind === 'ghost') {
            drawGhostBridge(P, it.x, it.y, it.z, it.ch);
          } else if (it.kind === 'static') {
            const { x, y, z, cell } = it;
            if (cell.kind === 'water') {
              const wave = Math.sin(elapsed * 2.4 + x * 0.9 + y * 0.7) * 0.03;
              drawBox(P, x, y, z, 1, 1, 0.7 + wave, { top: '#3A78C9', left: '#2D62AA', right: '#234E8A' }, {
                pickSide: (poly) => pickList.push({ type: 'block', poly }),
                pickTop: (poly) => pickList.push({ type: 'block', poly }),
              });
              // Gentle animated water shimmer line
              const w1 = P.pt(x + 0.24, y + 0.35 + wave, z + 0.72 + wave);
              const w2 = P.pt(x + 0.72, y + 0.35 + wave, z + 0.72 + wave);
              g.beginPath(); g.moveTo(w1[0], w1[1]); g.lineTo(w2[0], w2[1]);
              g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1.6; g.lineCap = 'round'; g.stroke();
            } else if (cell.kind === 'stair') {
              const walkable = isStairStand(world, x, y, z, spos, sw);
              drawStair(P, x, y, z, cell.d, (poly) => {
                pickList.push(walkable ? { type: 'tile', stand: [x, y, z], sliderId: -1, poly } : { type: 'block', poly });
              });
            } else if (cell.kind === 'bridge') {
              const c = CH_COL[cell.ch];
              const walkable = isFlatStand(world, x, y, z + 1, spos, sw);
              drawBox(P, x, y, z + 0.62, 1, 1, 0.38, c, {
                pickSide: (poly) => pickList.push({ type: 'block', poly }),
                pickTop: (poly) => pickList.push(walkable ? { type: 'tile', stand: [x, y, z + 1], sliderId: -1, poly } : { type: 'block', poly }),
              });
            } else {
              const cols = cell.kind === 'goal' || cell.kind === 'btn' ? MAT_COLS.S : (MAT_COLS[cell.mat] || MAT_COLS.S);
              const walkable = isFlatStand(world, x, y, z + 1, spos, sw);
              drawBox(P, x, y, z, 1, 1, 1, cols, {
                grassLip: cell.mat === 'G',
                brickLines: cell.mat === 'K',
                pickSide: (poly) => pickList.push({ type: 'block', poly }),
                pickTop: (poly) => pickList.push(walkable ? { type: 'tile', stand: [x, y, z + 1], sliderId: -1, poly } : { type: 'block', poly }),
              });
              if (cell.kind === 'goal') drawGoalFlag(P, x, y, z + 1);
              else if (cell.kind === 'btn') drawButtonTop(P, x, y, z + 1, cell.ch);
            }
          } else if (it.kind === 'slider') {
            const active = (hoverHit && hoverHit.type === 'slider' && hoverHit.sliderId === it.id) || (drag && drag.mode === 'slider' && drag.sid === it.id);
            const selected = world.sliders.length > 0 && selSlider === it.id;
            const cols = active
              ? { top: '#FAD961', left: '#F29F46', right: '#D67B27' }
              : { top: '#F2C641', left: '#EE8E33', right: '#C96E1E' };
            const sxr = Math.round(it.x), syr = Math.round(it.y), szr = Math.round(it.z);
            const res = drawBox(P, it.x, it.y, it.z, 1, 1, 1, cols, {
              sliderBolts: true,
              lw: active ? 2.4 : 1.9,
              pickSide: (poly) => pickList.push({ type: 'slider', sliderId: it.id, isTop: false, stand: [sxr, syr, szr + 1], poly }),
              pickTop: (poly) => pickList.push({ type: 'slider', sliderId: it.id, isTop: true, stand: [sxr, syr, szr + 1], poly }),
            });
            // Directional rail indicator mark on top of slider
            const c0 = P.pt(it.x + 0.5, it.y + 0.5, it.z + 1.01);
            if (it.s.axis === 'z') {
              // Up/down diamond pips for vertical lift
              g.beginPath(); g.arc(c0[0], c0[1], Math.max(3, tileScale * 0.095), 0, Math.PI * 2);
              g.fillStyle = '#FBF6EA'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.4; g.stroke();
            } else {
              const adx = it.s.axis === 'x' ? 0.24 : 0;
              const ady = it.s.axis === 'y' ? 0.24 : 0;
              const pA = P.pt(it.x + 0.5 - adx, it.y + 0.5 - ady, it.z + 1.01);
              const pB = P.pt(it.x + 0.5 + adx, it.y + 0.5 + ady, it.z + 1.01);
              g.beginPath(); g.moveTo(pA[0], pA[1]); g.lineTo(pB[0], pB[1]);
              g.strokeStyle = INK; g.lineWidth = 2.2; g.lineCap = 'round'; g.stroke();
            }
            if (selected && stage.classList.contains('kb')) {
              drawPoly(res.topPoly, null, '#FFFFFF', 2.4);
            }
          } else if (it.kind === 'bot') {
            drawBot(P, it.x, it.y, it.z);
          }
        }

        // Hover highlight ring on walkable tile
        if (hoverHit && hoverHit.type === 'tile' && !drag && !done) {
          drawPoly(hoverHit.poly, 'rgba(255,255,255,.22)', 'rgba(255,255,255,.75)', 1.8);
        }
        // Active destination target ring
        if (walkTarget) {
          const [tx, ty, tz] = walkTarget;
          const isSt = cellAt(world, tx, ty, tz, spos, sw, -1).kind === 'stair';
          const ctr = P.pt(tx + 0.5, ty + 0.5, tz + (isSt ? 0.5 : 0.03));
          const r = tileScale * (0.24 + 0.05 * Math.sin(elapsed * 8));
          g.beginPath(); g.ellipse(ctr[0], ctr[1], r, r * ISO_Y, 0, 0, Math.PI * 2);
          g.strokeStyle = '#F2C641'; g.lineWidth = 2.6; g.stroke();
        }
        // Unreachable tap feedback
        if (badTap) {
          const a = Math.max(0, 1 - badTap.t / 0.35);
          const ctr = P.pt(badTap.x + 0.5, badTap.y + 0.5, badTap.z + 0.04);
          const r = tileScale * (0.14 + (1 - a) * 0.22);
          g.beginPath(); g.ellipse(ctr[0], ctr[1], r, r * ISO_Y, 0, 0, Math.PI * 2);
          g.strokeStyle = `rgba(214, 69, 61, ${a.toFixed(2)})`; g.lineWidth = 2.4; g.stroke();
        }
        // Celebration / switch sparkle particles
        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          const a = Math.max(0, 1 - p.t / p.dur);
          const pt = P.pt(p.wx, p.wy, p.wz);
          g.globalAlpha = a;
          g.fillStyle = p.c;
          g.strokeStyle = INK;
          g.lineWidth = 1.2;
          g.beginPath(); g.arc(pt[0], pt[1], 3.5 * a + 1.5, 0, Math.PI * 2); g.fill(); g.stroke();
          g.globalAlpha = 1;
        }
      }

      /* ---------- animation loop ---------- */
      ctx.loop((dt) => {
        elapsed += dt;
        if (done) winT += dt;

        // Smooth camera angle interpolation
        if (camT < 1) {
          camT = Math.min(1, camT + (dt * ctx.tune('anim')) / 0.22);
          const ease = 1 - (1 - camT) ** 3;
          camAngle = camFrom + (camTo - camFrom) * ease;
        }

        // Smooth slider interpolation (when not actively mid-drag)
        for (let i = 0; i < world.sliders.length; i++) {
          if (drag && drag.mode === 'slider' && drag.sid === i) continue;
          const diffP = spos[i] - visSpos[i];
          if (Math.abs(diffP) < 0.005) visSpos[i] = spos[i];
          else visSpos[i] += diffP * Math.min(1, dt * 18 * ctx.tune('anim'));
        }

        // Robot walking step interpolation
        if (stepAnim) {
          stepAnim.t = Math.min(1, stepAnim.t + dt / stepAnim.dur);
          const e = stepAnim.t;
          visRx = stepAnim.fx + (stepAnim.tx - stepAnim.fx) * e;
          visRy = stepAnim.fy + (stepAnim.ty - stepAnim.fy) * e;
          visRz = stepAnim.fz + (stepAnim.tz - stepAnim.fz) * e;
          if (stepAnim.t >= 1) {
            visRx = stepAnim.tx; visRy = stepAnim.ty; visRz = stepAnim.tz;
            stepAnim = null;
            if (isGoalAt(world, rx, ry, rz, spos, sw)) {
              triggerWin();
            } else if (walkQueue.length) {
              applyWalkStep(walkQueue.shift());
            } else {
              walkTarget = null;
            }
          }
        } else {
          // If riding a smoothly interpolating slider, follow its visual offset!
          const below = cellAt(world, rx, ry, rz - 1, spos, sw, -1);
          if (below.kind === 'slider' && isAir(cellAt(world, rx, ry, rz, spos, sw, -1))) {
            const sid = below.id, s = world.sliders[sid];
            const dVis = visSpos[sid] - spos[sid];
            visRx = rx + (s.axis === 'x' ? dVis : 0);
            visRy = ry + (s.axis === 'y' ? dVis : 0);
            visRz = rz + (s.axis === 'z' ? dVis : 0);
          } else {
            visRx = rx; visRy = ry; visRz = rz;
          }
        }

        if (badTap) {
          badTap.t += dt;
          if (badTap.t >= 0.35) badTap = null;
        }
        for (let i = particles.length - 1; i >= 0; i--) {
          const p = particles[i];
          p.t += dt;
          p.wx += p.vx * dt; p.wy += p.vy * dt; p.wz += p.vz * dt;
          p.vz -= 5.2 * dt;
          if (p.t >= p.dur) particles.splice(i, 1);
        }

        render();
      });

      /* ---------- pointer picking & dragging ---------- */
      function pickAt(mx, my) {
        for (let i = pickList.length - 1; i >= 0; i--) {
          if (pip(mx, my, pickList[i].poly)) return pickList[i];
        }
        return null;
      }

      let drag = null; // { pid, mode: 'slider'|'maybe'|'cam', sid?, downX, downY, startPos?, hit?, pushedHist?, moved?, rotated? }

      ctx.on(stage, 'pointerdown', (e) => {
        if (done || (e.button != null && e.button > 0) || drag) return;
        stage.classList.remove('kb');
        const p = ptOf(e);
        const hit = pickAt(p.x, p.y);
        if (hit && hit.type === 'slider') {
          finishCurrentStepImmediately();
          selSlider = hit.sliderId;
          drag = {
            pid: e.pointerId, mode: 'slider', sid: hit.sliderId, hit,
            downX: p.x, downY: p.y, startPos: spos[hit.sliderId],
            pushedHist: false, moved: false,
          };
          stage.classList.add('drag');
        } else {
          drag = {
            pid: e.pointerId, mode: 'maybe', hit,
            downX: p.x, downY: p.y, moved: false, rotated: false,
          };
        }
        try { stage.setPointerCapture(e.pointerId); } catch (_err) { /* synthetic */ }
        e.preventDefault();
      });

      ctx.on(stage, 'pointermove', (e) => {
        const p = ptOf(e);
        if (!drag) {
          hoverHit = pickAt(p.x, p.y);
          return;
        }
        if (e.pointerId !== drag.pid) return;
        const dx = p.x - drag.downX, dy = p.y - drag.downY;
        const dist = Math.hypot(dx, dy);

        if (drag.mode === 'slider') {
          if (dist >= 7) drag.moved = true;
          if (!drag.moved || !projCache) return;
          const sid = drag.sid, s = world.sliders[sid];
          const p0 = projCache.pt(s.x + 0.5, s.y + 0.5, s.z + 0.5);
          const p1 = projCache.pt(s.x + 0.5 + (s.axis === 'x' ? 1 : 0), s.y + 0.5 + (s.axis === 'y' ? 1 : 0), s.z + 0.5 + (s.axis === 'z' ? 1 : 0));
          const ax = p1[0] - p0[0], ay = p1[1] - p0[1];
          const len2 = Math.max(1, ax * ax + ay * ay);
          const want = Math.max(0, Math.min(s.max, drag.startPos + (dx * ax + dy * ay) / len2));
          const targetInt = Math.round(want);
          // Step logically toward targetInt
          while (spos[sid] !== targetInt) {
            const delta = Math.sign(targetInt - spos[sid]);
            const res = slideStep(world, rx, ry, rz, spos, sw, sid, delta);
            if (!res) break;
            if (!drag.pushedHist) { pushHist(); drag.pushedHist = true; }
            rx = res.rx; ry = res.ry; rz = res.rz;
            spos = res.spos;
            moves += ctx.tune('lift');
            sliderDir[sid] = delta;
            if (!t0) t0 = performance.now();
            ctx.tone(330 + spos[sid] * 45, 0.055, 'square', 0.028);
            ctx.vibrate(6);
            syncHud();
            saveState();
          }
          // Smooth visual clamp within valid neighbor range
          const canPlus = !!slideStep(world, rx, ry, rz, spos, sw, sid, 1);
          const canMinus = !!slideStep(world, rx, ry, rz, spos, sw, sid, -1);
          const lo = spos[sid] - (canMinus ? 0.45 : 0);
          const hi = spos[sid] + (canPlus ? 0.45 : 0);
          visSpos[sid] = Math.max(lo, Math.min(hi, want));
          if (isGoalAt(world, rx, ry, rz, spos, sw)) {
            drag = null; stage.classList.remove('drag');
            triggerWin();
          }
        } else if (drag.mode === 'maybe') {
          if (Math.abs(dx) > ctx.tune('swipe') && !drag.rotated) {
            drag.rotated = true;
            drag.moved = true;
            rotateCam(dx > 0 ? 1 : -1);
          } else if (dist > 12) {
            drag.moved = true;
          }
        }
      });

      const endDrag = (e) => {
        if (!drag || e.pointerId !== drag.pid) return;
        const d = drag;
        drag = null;
        stage.classList.remove('drag');
        if (done) return;

        if (d.mode === 'slider') {
          if (!d.moved) {
            // Quick tap on slider: if tapping TOP and robot isn't already on it and can walk onto it, walk there; else step slider!
            const below = cellAt(world, rx, ry, rz - 1, spos, sw, -1);
            const alreadyOn = below.kind === 'slider' && below.id === d.sid;
            if (d.hit.isTop && !alreadyOn && startWalkTo(d.hit.stand[0], d.hit.stand[1], d.hit.stand[2])) {
              return;
            }
            stepSliderPingPong(d.sid);
          }
        } else if (d.mode === 'maybe' && !d.moved) {
          if (d.hit && d.hit.type === 'tile') {
            const [tx, ty, tz] = d.hit.stand;
            if (tx === rx && ty === ry && tz === rz) return;
            if (!startWalkTo(tx, ty, tz)) {
              badTap = { x: tx, y: ty, z: tz, t: 0 };
              ctx.sfx.bad();
            }
          }
        }
      };

      ctx.on(stage, 'pointerup', endDrag);
      ctx.on(stage, 'pointercancel', endDrag);
      ctx.on(stage, 'lostpointercapture', endDrag);
      ctx.on(stage, 'pointerleave', () => { hoverHit = null; });

      /* ---------- keyboard controls ---------- */
      ctx.keys((e) => {
        if (done) return;
        const k = e.key;
        if (k === 'q' || k === 'Q') { e.preventDefault(); rotateCam(-1); return; }
        if (k === 'e' || k === 'E') { e.preventDefault(); rotateCam(1); return; }
        if (k === 'z' || k === 'Z' || k === 'u' || k === 'U') { e.preventDefault(); doUndo(); return; }
        if (k === 'r' || k === 'R') { e.preventDefault(); doReset(); return; }
        if (k === 'Tab' && world.sliders.length) {
          e.preventDefault();
          stage.classList.add('kb');
          selSlider = (selSlider + 1) % world.sliders.length;
          ctx.sfx.tap();
          return;
        }
        if ((k === ' ' || k === 'Enter') && world.sliders.length) {
          if (e.target && e.target.closest && e.target.closest('button, a, .choice, input, select')) return;
          e.preventDefault();
          stage.classList.add('kb');
          // Prefer slider robot is standing on if any
          const below = cellAt(world, rx, ry, rz - 1, spos, sw, -1);
          const sid = below.kind === 'slider' ? below.id : Math.max(selSlider, 0);
          stepSliderPingPong(sid);
          return;
        }
        // Camera-relative arrow / WASD movement:
        // At camIdx=0 (theta=45°): Up -> N(0), Right -> E(1), Down -> S(2), Left -> W(3)
        // As camera rotates +90° (camIdx+1), screen-relative direction shifts by -camIdx (mod 4)!
        const arrowMap = {
          ArrowUp: 0, w: 0, W: 0,
          ArrowRight: 1, d: 1, D: 1,
          ArrowDown: 2, s: 2, S: 2,
          ArrowLeft: 3, a: 3, A: 3,
        };
        if (k in arrowMap) {
          e.preventDefault();
          stage.classList.add('kb');
          const worldDir = (arrowMap[k] - camIdx + 4) % 4;
          stepKeyboardDir(worldDir);
        }
      });

      syncHud();
    },
  });
})(window.App);
