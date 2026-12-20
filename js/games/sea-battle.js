/* Battleship: place your fleet and sink the other's.
   Phase 1 (place): the player to move places ship by ship ({ place: [k, r, c, v] }), first one, then the other.
   Phase 2 (shoot): take turns shooting ({ shot: i }); hit = go again.
   Both fleets live in the state (both devices apply the same moves); the view
   shows only the local player's fleet. */
(function () {
  const T = App.T;
  /* Fleets per variant. The chosen sea (size, fleet, islands) lives in the state; bind(s) sets the
     module variables below for the rules and the view (only one game is played at a time). */
  const FLEETS = {
    classic: { S: 10, fleet: [5, 4, 3, 3, 2], names: [T('Aircraft carrier', 'Vliegdekschip'), T('Battleship', 'Slagschip'), T('Cruiser', 'Kruiser'), T('Submarine', 'Onderzeeër'), T('Destroyer', 'Torpedojager')] },
    small: { S: 8, fleet: [4, 3, 2, 2], names: [T('Battleship', 'Slagschip'), T('Cruiser', 'Kruiser'), T('Destroyer', 'Torpedojager'), T('Patrol boat', 'Patrouilleboot')] },
    large: { S: 12, fleet: [5, 4, 4, 3, 3, 2, 2], names: [T('Aircraft carrier', 'Vliegdekschip'), T('Battleship', 'Slagschip'), T('Frigate', 'Fregat'), T('Cruiser', 'Kruiser'), T('Submarine', 'Onderzeeër'), T('Destroyer', 'Torpedojager'), T('Patrol boat', 'Patrouilleboot')] },
    fast: { S: 10, fleet: [3, 3, 2, 2, 2, 1, 1], names: [T('Cruiser', 'Kruiser'), T('Submarine', 'Onderzeeër'), T('Destroyer', 'Torpedojager'), T('Minesweeper', 'Mijnenveger'), T('Patrol boat', 'Patrouilleboot'), T('Dinghy', 'Sloep'), T('Mini sub', 'Duikboot')] },
  };
  let S = 10, N = 100, FLEET = FLEETS.classic.fleet, NAMES = FLEETS.classic.names, TOTAL = 17, ISL = new Set();
  function bind(s) {
    const f = FLEETS[(s && s.fk) || 'classic'] || FLEETS.classic;
    S = f.S; N = S * S; FLEET = f.fleet; NAMES = f.names; TOTAL = FLEET.reduce((a, b) => a + b, 0);
    ISL = new Set((s && s.isl) || []);
  }
  /* Sandbox values (tune, docs/game-contract.md). The rules are pure, so setup uses them (the islands) and copies the rest
     into the state (s.tn); a state without them (At your pace replays, older saves) plays with the defaults. */
  const pct = (d) => (v) => Math.round((v / d) * 100) + '%';
  const TUNE = [
    { key: 'again', name: T('Hit: shoot again', 'Raak: nog een keer'), desc: T('Off: after every shot it is the other player\'s turn.', 'Uit: na elk schot is de ander aan de beurt.'), min: 0, max: 1, step: 1, def: 1, restart: true, fmt: (v) => (v ? T('On', 'Aan') : T('Off', 'Uit')) },
    { key: 'land', name: T('Amount of land', 'Hoeveelheid land'), desc: T('How many island squares lie in the sea (with Islands).', 'Hoeveel eilandvakjes er in de zee liggen (bij Eilanden).'), min: 0.25, max: 2.5, step: 0.25, def: 1, restart: true, fmt: pct(1) },
    { key: 'err', name: T('Computer mistakes', 'Fouten van de computer'), desc: T('How often the computer fires carelessly. Above 100% even the hard computer slips up.', 'Hoe vaak de computer slordig schiet. Boven 100% vergist zelfs de moeilijke computer zich.'), min: 0, max: 2.2, step: 0.1, def: 1, restart: true, fmt: pct(1) },
  ];
  const TD = Object.fromEntries(TUNE.map((t) => [t.key, t.def]));
  const tn = (s, k) => (s && s.tn && s.tn[k] != null ? s.tn[k] : TD[k]);
  const tuneOf = (o) => Object.fromEntries(TUNE.map((t) => [t.key, Number.isFinite(o && o.tune && o.tune[t.key]) ? o.tune[t.key] : t.def]));
  const COLS = 'ABCDEFGHIJKL';
  const coord = (i) => COLS[i % S] + (Math.floor(i / S) + 1);

  const cellsOf = (pos, len) => { const [r, c, v] = pos, out = []; for (let k = 0; k < len; k++) out.push(v ? (r + k) * S + c : r * S + c + k); return out; };
  const inBounds = (pos, len) => { const [r, c, v] = pos; return r >= 0 && c >= 0 && (v ? r + len <= S && c < S : c + len <= S && r < S); };
  function blocked(ships, skip, touch) {
    const b = new Set(ISL);
    ships.forEach((p, k) => {
      if (k === skip || !p) return;
      for (const i of cellsOf(p, FLEET[k])) {
        if (!touch) { b.add(i); continue; }
        const r = Math.floor(i / S), c = i % S;
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const rr = r + dr, cc = c + dc; if (rr >= 0 && rr < S && cc >= 0 && cc < S) b.add(rr * S + cc); }
      }
    });
    return b;
  }
  /** Does ship k fit at pos, given the other ships? Ships may not touch, not even diagonally. */
  const fits = (ships, k, pos, touch = true) => inBounds(pos, FLEET[k]) && !cellsOf(pos, FLEET[k]).some((i) => blocked(ships, k, touch).has(i));
  function positions(ships, k, touch = true) {
    const bl = blocked(ships, k, touch), out = [];
    for (let r = 0; r < S; r++) for (let c = 0; c < S; c++) for (const v of [0, 1]) {
      const pos = [r, c, v];
      if (inBounds(pos, FLEET[k]) && !cellsOf(pos, FLEET[k]).some((i) => bl.has(i))) out.push(pos);
    }
    return out;
  }
  /** Fill a fleet randomly starting from the fixed ships (seeded rng). */
  function completeFleet(fixed, rng) {
    for (let attempt = 0; attempt < 400; attempt++) {
      const ships = fixed.slice();
      let ok = true;
      for (let k = fixed.length; k < FLEET.length; k++) {
        const ps = positions(ships, k);
        if (!ps.length) { ok = false; break; }
        ships[k] = rng.pick(ps);
      }
      if (ok) return ships;
    }
    return null;
  }
  const occupancy = (ships) => { const o = Array(N).fill(-1); ships.forEach((p, k) => p && cellsOf(p, FLEET[k]).forEach((i) => (o[i] = k))); return o; };
  /** Sunk ships of player `owner` (based on the other's shots). */
  const sunkOf = (s, owner) => s.fleets[owner].map((p, k) => cellsOf(p, FLEET[k]).every((i) => s.shots[1 - owner][i] === 2));
  const hitsOf = (s, p) => s.shots[p].reduce((a, v) => a + (v === 2 ? 1 : 0), 0);

  /** Islands: a few small patches of land where no ship lies and nobody shoots. */
  function islands(rng, land) {
    const want = Math.max(1, Math.round((S === 8 ? 4 : S === 12 ? 10 : 7) * land));
    for (let attempt = 0; attempt < 60; attempt++) {
      const land = new Set();
      let guard = 0;
      while (land.size < want && guard++ < 200) {
        let i = rng.int(N);
        const r0 = Math.floor(i / S), c0 = i % S;
        if (r0 === 0 || c0 === 0 || r0 === S - 1 || c0 === S - 1) continue;
        const size = Math.min(want - land.size, 2 + rng.int(3));
        land.add(i);
        for (let k = 1; k < size; k++) {
          const opts = [i - S, i + S, i - 1, i + 1].filter((j) => j >= 0 && j < N && Math.abs((j % S) - (i % S)) <= 1 && !land.has(j));
          if (!opts.length) break;
          i = rng.pick(opts);
          land.add(i);
        }
      }
      ISL = land;
      // both fleets must still fit
      const probe = App.makeRng(rng.int(1e9) + 1);
      if (completeFleet([], probe) && completeFleet([], probe)) { const out = [...land].sort((a, b) => a - b); ISL = new Set(); return out; }
    }
    ISL = new Set();
    return [];
  }

  const rules = {
    setup(rng, o) {
      const fk = FLEETS[o && o.fleet] ? o.fleet : 'classic';
      bind({ fk });
      const tune = tuneOf(o);
      const st = { fk, phase: 'place', turn: 0, fleets: [[], []], shots: [Array(N).fill(0), Array(N).fill(0)], tn: tune };
      if (o && o.sea === 'islands') st.isl = islands(rng, tune.land);
      return st;
    },
    moves(s) {
      bind(s);
      if (rules.result(s)) return [];
      const p = s.turn;
      if (s.phase === 'place') {
        const k = s.fleets[p].length;
        let ps = positions(s.fleets[p], k);
        if (!ps.length) ps = positions(s.fleets[p], k, false); // fallback, does not happen in practice
        return ps.map((pos) => ({ place: [k].concat(pos) }));
      }
      const out = [];
      for (let i = 0; i < N; i++) if (s.shots[p][i] === 0 && !ISL.has(i)) out.push({ shot: i });
      return out;
    },
    apply(s, m) {
      bind(s);
      const p = s.turn;
      if (m.place) {
        const fleets = [s.fleets[0].slice(), s.fleets[1].slice()];
        fleets[p].push(m.place.slice(1));
        let phase = s.phase, turn = p;
        if (fleets[p].length === FLEET.length) {
          if (fleets[1 - p].length < FLEET.length) turn = 1 - p;
          else { phase = 'shoot'; turn = 0; }
        }
        return Object.assign({}, s, { phase, turn, fleets, shots: s.shots });
      }
      const shots = [s.shots[0].slice(), s.shots[1].slice()];
      const hit = occupancy(s.fleets[1 - p])[m.shot] >= 0;
      shots[p][m.shot] = hit ? 2 : 1;
      return Object.assign({}, s, { turn: hit && tn(s, 'again') ? p : 1 - p, shots });
    },
    result(s) {
      if (s.phase !== 'shoot') return null;
      bind(s);
      for (const p of [0, 1]) if (hitsOf(s, p) === TOTAL) return { winner: p };
      return null;
    },
    score: (s, i) => (s.phase === 'shoot' ? (bind(s), sunkOf(s, 1 - i).filter(Boolean).length) : ''),
    ai(s, level, rng) {
      bind(s);
      const p = s.turn;
      if (s.phase === 'place') {
        const k = s.fleets[p].length;
        const full = completeFleet(s.fleets[p], rng);
        return full ? { place: [k].concat(full[k]) } : { place: [k].concat(rng.pick(positions(s.fleets[p], k, false))) };
      }
      return { shot: aim(s, level, rng) };
    },
  };

  /* ---------- AI: hunt and target, at level 2 with probability density ---------- */
  function aim(s, level, rng) {
    const p = s.turn, o = 1 - p, shots = s.shots[p];
    const sunk = sunkOf(s, o);
    const sunkCells = new Set(), water = new Set();
    s.fleets[o].forEach((pos, k) => { if (sunk[k]) cellsOf(pos, FLEET[k]).forEach((i) => sunkCells.add(i)); });
    // around sunk ships there is only water (ships don't touch)
    sunkCells.forEach((i) => { const r = Math.floor(i / S), c = i % S; for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const rr = r + dr, cc = c + dc; if (rr >= 0 && rr < S && cc >= 0 && cc < S) water.add(rr * S + cc); } });
    const open = [];
    for (let i = 0; i < N; i++) if (shots[i] === 0 && !ISL.has(i)) open.push(i);
    const hits = [];
    for (let i = 0; i < N; i++) if (shots[i] === 2 && !sunkCells.has(i)) hits.push(i);
    // diagonally next to a hit is also water
    hits.forEach((i) => { const r = Math.floor(i / S), c = i % S; for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) { const rr = r + dr, cc = c + dc; if (rr >= 0 && rr < S && cc >= 0 && cc < S) water.add(rr * S + cc); } });
    const smart = open.filter((i) => !water.has(i));
    const pool = smart.length ? smart : open;
    // Sandbox: err scales the chance of a careless shot (1 in the real game: the same draws)
    const e = tn(s, 'err');
    if (e > 1 && rng.chance((e - 1) / 4)) return rng.pick(open);
    const nb = (i) => { const r = Math.floor(i / S), c = i % S, out = []; if (r > 0) out.push(i - S); if (r < S - 1) out.push(i + S); if (c > 0) out.push(i - 1); if (c < S - 1) out.push(i + 1); return out.filter((j) => !ISL.has(j)); };

    if (level === 0) {
      if (hits.length && rng.chance(Math.max(0, 1 - 0.45 * e))) { const t = hits.flatMap(nb).filter((i) => shots[i] === 0); if (t.length) return rng.pick(t); }
      return rng.pick(open);
    }
    if (level === 1) {
      if (hits.length) {
        // hits in a line: extend that line
        let targets = [];
        if (hits.length >= 2) {
          const rows = new Set(hits.map((i) => Math.floor(i / S))), cols = new Set(hits.map((i) => i % S));
          if (rows.size === 1 || cols.size === 1) {
            const sorted = hits.slice().sort((a, b) => a - b), step = rows.size === 1 ? 1 : S;
            const a = sorted[0] - step, b = sorted[sorted.length - 1] + step;
            [a, b].forEach((i) => { if (i >= 0 && i < N && shots[i] === 0 && !ISL.has(i) && (step === S || Math.floor(i / S) === Math.floor(sorted[0] / S))) targets.push(i); });
          }
        }
        if (!targets.length) targets = hits.flatMap(nb).filter((i) => shots[i] === 0 && !water.has(i));
        if (targets.length) return rng.pick(targets);
      }
      const par = pool.filter((i) => (Math.floor(i / S) + (i % S)) % 2 === 0);
      return rng.pick(par.length ? par : pool);
    }
    // level 2: count per cell how many placements of the remaining ships can pass through it
    const left = FLEET.filter((_, k) => !sunk[k]);
    const heat = Array(N).fill(0);
    const bad = (i) => shots[i] === 1 || sunkCells.has(i) || water.has(i) || ISL.has(i);
    for (const len of left) {
      for (let r = 0; r < S; r++) for (let c = 0; c < S; c++) for (const v of [0, 1]) {
        const pos = [r, c, v];
        if (!inBounds(pos, len)) continue;
        const cs = cellsOf(pos, len);
        if (cs.some(bad)) continue;
        const nh = cs.reduce((a, i) => a + (shots[i] === 2 ? 1 : 0), 0);
        if (hits.length && !nh) continue;
        const w = hits.length ? Math.pow(30, nh) : 1;
        for (const i of cs) if (shots[i] === 0) heat[i] += w;
      }
    }
    let best = [], bv = 0;
    for (const i of pool) {
      let v = heat[i];
      if (!hits.length && (Math.floor(i / S) + (i % S)) % 2 === 1) v *= 0.85; // parity
      if (v > bv + 1e-9) { bv = v; best = [i]; } else if (Math.abs(v - bv) <= 1e-9) best.push(i);
    }
    return rng.pick(best.length ? best : pool);
  }

  /* ---------- levels ---------- */
  // [fleet, sea, computer, keep] with keep = at least this many own ships still afloat
  const LV = [];
  const add = (n, fleet, sea, ai, keep) => { for (let i = 0; i < n; i++) LV.push([fleet, sea, ai, keep || 0]); };
  add(3, 'small', 'open', '0'); add(4, 'classic', 'open', '0'); add(3, 'small', 'open', '1');
  add(3, 'classic', 'open', '1'); add(2, 'classic', 'open', '1', 2); add(2, 'fast', 'open', '1'); add(3, 'classic', 'islands', '0');
  add(3, 'classic', 'islands', '1'); add(1, 'classic', 'islands', '1', 3); add(3, 'small', 'islands', '1'); add(3, 'fast', 'islands', '1');
  add(3, 'large', 'open', '1'); add(1, 'large', 'open', '1', 4); add(2, 'large', 'islands', '1'); add(2, 'classic', 'open', '2');
  add(2, 'classic', 'open', '2'); add(1, 'small', 'open', '2'); add(1, 'fast', 'open', '2'); add(1, 'classic', 'islands', '2'); add(1, 'small', 'islands', '2', 2); add(2, 'large', 'open', '2'); add(1, 'large', 'islands', '2');
  const AI_TXT = { 0: T('easy', 'makkelijke'), 1: T('normal', 'normale'), 2: T('hard', 'moeilijke') };
  const FLEET_TXT = { classic: T('classic fleet', 'klassieke vloot'), small: T('small sea', 'kleine zee'), large: T('big sea', 'grote zee'), fast: T('fast fleet', 'snelle vloot') };
  const SHOTS3 = { classic: 50, small: 30, large: 80, fast: 60 };
  const levels = {
    count: LV.length,
    worlds: [[T('Coastguard', 'Kustwacht'), 1], [T('Open sea', 'Open zee'), 11], [T('Island realm', 'Eilandenrijk'), 21], [T('Ocean', 'Oceaan'), 31], [T('Admiral', 'Admiraal'), 39]],
    get(n) {
      const [fleet, sea, ai, keep] = LV[Math.max(0, Math.min(LV.length - 1, n - 1))];
      const where = ' (' + FLEET_TXT[fleet] + (sea === 'islands' ? T(', islands', ', eilanden') : '') + ')';
      const t3 = SHOTS3[fleet] + (sea === 'islands' ? -4 : 0);
      return {
        options: { fleet, sea, ai },
        goal: T('Beat the ' + AI_TXT[ai] + ' computer' + (keep ? ' with ' + keep + ' ships still afloat' : '') + where, (keep ? 'Win met nog ' + keep + ' schepen drijvend van de ' : 'Win van de ') + AI_TXT[ai] + ' computer' + where),
        pass: (r) => !!(r.win && (!keep || (r.data && r.data.left >= keep))),
        stars: (r) => (r.data && r.data.myShots <= t3 ? 3 : 2),
        starsText: T('Three stars: win with at most ' + t3 + ' shots.', 'Drie sterren: win met hoogstens ' + t3 + ' schoten.'),
      };
    },
  };

  /* ---------- extra facts for levels and achievements ---------- */
  let final = null;
  const seatOf = (info) => { const hs = info.players.map((p, i) => (p.ai || p.remote ? -1 : i)).filter((i) => i >= 0); return hs.length === 1 ? hs[0] : null; };
  function collect(ctx) {
    if (!final) return {};
    const { s, info } = final, r = info.result || {}, me = seatOf(info);
    bind(s);
    const vsAI = info.players.some((p) => p.ai);
    if (me == null || s.phase !== 'shoot') return { vsAI, fleet: s.fk || 'classic' };
    const myShots = s.shots[me].filter((v) => v).length, hits = s.shots[me].filter((v) => v === 2).length;
    const d = { vsAI, fleet: s.fk || 'classic', islands: !!(s.isl && s.isl.length), won: r.winner === me, myShots, hits, acc: myShots ? hits / myShots : 0, left: sunkOf(s, me).filter((x) => !x).length, ships: FLEET.length };
    if (vsAI) ctx.setStat('streak', d.won ? ctx.stat('streak', 0) + 1 : 0);
    return d;
  }

  const game = App.registerBoardGame({
    undo: false,
    id: 'sea-battle', name: T('Sea Battle', 'Zeeslag'), cat: 'board',
    by: 'IAMichan', added: '2026-12-07',
    changes: [{ by: 'IAMichan', date: '2026-12-09', what: T('Play with the keyboard or a game controller; the help lists the controls.', 'Speel met toetsenbord of gamecontroller; de uitleg noemt de besturing.') }, { by: 'IAMichan', date: '2026-12-09', what: T('Sandbox: play without an extra shot after a hit, with more or less land, and with the computer\'s mistakes.', 'Zandbak: speel zonder extra schot na raak, met meer of minder land en met de fouten van de computer.') }],
    desc: T('Hide your fleet and sink your opponent\'s.', 'Verstop je vloot en breng die van de ander tot zinken.'),
    tags: 'battleship ships schepen zeeslagje sea battle zeeslag',
    icon: '<path d="M3 15.5h18l-2.5 4h-13z"/><path d="M7 15.5V11h8l2 4.5M10 11V7.5h3V11"/><path d="M2.5 21c1.5 0 1.5-.8 3-.8s1.5.8 3 .8"/>',
    controls: [
      { keys: 'Arrows', pad: 'dpad', do: T('Choose a square', 'Kies een vak') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Tap a ship or a square', 'Tik op een schip of een vak'), do: T('Pick a ship, move it, or fire', 'Schip kiezen, verplaatsen of schieten') },
      { keys: 'R', pad: 'Y', touch: T('Tap the Rotate button', 'Tik op Draaien'), do: T('Rotate the selected ship', 'Gekozen schip draaien') },
    ],
    help: T(
      '<p>First place your fleet. In the classic game that\'s an aircraft carrier (5), battleship (4), cruiser (3), submarine (3) and destroyer (2). Ships may not touch each other, not even diagonally. Tap a ship to select it, tap a square to move it and use Rotate. Shuffle gives you a new random layout.</p><p>Then take turns firing at your opponent\'s sea. A hit? Then you go again. The first to sink all of the other player\'s ships wins.</p>'
      + '<h3>Variants</h3><ul><li><b>Small sea</b>: 8×8 with four ships (4, 3, 2, 2), a quick game.</li>'
      + '<li><b>Big sea</b>: 12×12 with seven ships (5, 4, 4, 3, 3, 2, 2).</li>'
      + '<li><b>Fast fleet</b>: 10×10 with seven small ships, including two one-square boats.</li>'
      + '<li><b>Islands</b>: both seas have the same islands. No ship lies there and you can\'t fire at them; ships may lie right next to an island.</li></ul>'
      + '<p>Playing together on one device, hand the device over after your turn so the other player can\'t see your fleet.</p>',
      '<p>Plaats eerst je vloot. Klassiek is dat een vliegdekschip (5), slagschip (4), kruiser (3), onderzeeër (3) en torpedojager (2). Schepen mogen elkaar niet raken, ook niet schuin. Tik op een schip om het te kiezen, tik op een vak om het te verplaatsen en gebruik Draaien. Met Schudden krijg je een nieuwe willekeurige opstelling.</p><p>Daarna schiet je om de beurt op de zee van de ander. Raak? Dan ben je nog een keer. Wie als eerste alle schepen van de ander laat zinken, wint.</p>'
        + '<h3>Varianten</h3><ul><li><b>Kleine zee</b>: 8×8 met vier schepen (4, 3, 2, 2), een snel potje.</li>'
        + '<li><b>Grote zee</b>: 12×12 met zeven schepen (5, 4, 4, 3, 3, 2, 2).</li>'
        + '<li><b>Snelle vloot</b>: 10×10 met zeven kleine schepen, waaronder twee bootjes van één vak.</li>'
        + '<li><b>Eilanden</b>: op beide zeeën liggen dezelfde eilanden. Daar ligt geen schip en daar schiet je niet op; schepen mogen wel tegen een eiland aan liggen.</li></ul>'
        + '<p>Samen op één toestel geef je het toestel na je beurt door, zodat de ander jouw vloot niet ziet.</p>'),
    options: [
      { key: 'fleet', label: T('Fleet', 'Vloot'), choices: [['classic', T('Classic', 'Klassiek')], ['small', T('Small', 'Klein')], ['large', T('Big', 'Groot')], ['fast', T('Fast', 'Snel')]], def: 'classic' },
      { key: 'sea', label: T('Sea', 'Zee'), choices: [['open', T('Open sea', 'Open zee')], ['islands', T('Islands', 'Eilanden')]], def: 'open' },
    ],
    levels,
    tune: TUNE,
    achievements: [
      { id: 'sharpshooter', name: T('Sharpshooter', 'Scherpschutter'), desc: T('Win with a hit rate of at least 55%.', 'Win met een trefkans van minstens 55%.'), icon: 'bolt', test: (e) => !!(e.data && e.data.won && e.data.acc >= 0.55) },
      { id: 'unscathed', name: T('Unscathed', 'Ongeschonden'), desc: T('Beat the computer without losing a ship.', 'Win van de computer zonder een schip te verliezen.'), icon: 'medal', test: (e) => !!(e.data && e.data.vsAI && e.data.won && e.data.left === e.data.ships) },
      { id: 'islands', name: T('Island hopper', 'Eilandhopper'), desc: T('Beat the computer in a game with islands.', 'Win een potje met eilanden van de computer.'), icon: 'globe', test: (e) => !!(e.data && e.data.vsAI && e.data.won && e.data.islands) },
      { id: 'big', name: T('Ocean hero', 'Oceaanheld'), desc: T('Beat the computer on the big sea.', 'Win op de grote zee van de computer.'), icon: 'trophy', test: (e) => !!(e.data && e.data.vsAI && e.data.won && e.data.fleet === 'large') },
      { id: 'fast', name: T('Mosquito hunter', 'Muggenjager'), desc: T('Beat the computer with the fast fleet.', 'Win met de snelle vloot van de computer.'), icon: 'flag', test: (e) => !!(e.data && e.data.vsAI && e.data.won && e.data.fleet === 'fast') },
      { id: 'admiral', name: T('Admiral', 'Admiraal'), desc: T('Beat the hard computer.', 'Win van de moeilijke computer.'), icon: 'crown', test: (e) => !!(e.data && e.data.vsAI && e.data.won && String(e.options && e.options.ai) === '2') },
      { id: 'streak', name: T('Fleet commander', 'Vlootvoogd'), desc: T('Beat the computer three times in a row.', 'Win drie keer op rij van de computer.'), icon: 'starFill', test: () => App.records('sea-battle').get('stat:streak', 0) >= 3 },
    ],
    players: { min: 2, max: 2 },
    rules,
    css: `
    .sea { width: 100%; display: flex; flex-wrap: wrap; gap: 14px 20px; justify-content: center; align-items: flex-start; }
    .sea-panel { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
    .sea-panel.main { flex: 1 1 300px; max-width: 420px; }
    .sea-panel.side { flex: 0 1 280px; max-width: 280px; }
    .sea-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 22px; }
    .sea-head b { font-size: 13px; font-weight: 620; color: var(--ink-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .sea-fleet { display: flex; gap: 5px; align-items: center; flex: none; }
    .sea-fleet i { display: block; height: 9px; border-radius: 2px 6px 6px 2px; border: 1.5px solid var(--ill-ink); box-shadow: inset 0 2px 0 rgba(255,255,255,.3); transition: opacity .3s, filter .3s; }
    .sea-fleet i.sunk { opacity: .35; filter: grayscale(1); }
    .sea-grid { position: relative; display: grid; grid-template-columns: repeat(10, 1fr); grid-template-rows: repeat(10, 1fr); gap: 0; padding: 7px; border-radius: 12px; aspect-ratio: 1;
      background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='28' height='18'%3E%3Cpath d='M2 6q3.5-3 7 0t7 0M16 15q3.5-3 7 0' fill='none' stroke='%238FB3E8' stroke-opacity='.22' stroke-width='1.3' stroke-linecap='round'/%3E%3C/svg%3E"), linear-gradient(#2A4370, #1E3256); background-size: 28px 18px, auto;
      border: 2px solid var(--ill-ink); box-shadow: inset 0 0 0 4px rgba(143, 179, 232, .12), 0 4px 0 var(--ill-shadow); }
    [data-theme="dark"] .sea-grid { box-shadow: inset 0 0 0 4px rgba(143, 179, 232, .12), 0 4px 0 rgba(0,0,0,.5); }
    .sea-c { position: relative; border: 0; padding: 0; border-radius: 0; background: transparent; display: grid; place-items: center; cursor: default; transition: background .15s; min-width: 0; min-height: 0;
      box-shadow: inset -1px -1px 0 rgba(143, 179, 232, .14); }
    .sea-c:nth-child(10n) { box-shadow: inset 0 -1px 0 rgba(143, 179, 232, .14); }
    .sea-c:nth-last-child(-n+10) { box-shadow: inset -1px 0 0 rgba(143, 179, 232, .14); }
    .sea-c.can { cursor: crosshair; }
    .sea-c.can:hover { background: rgba(242, 198, 65, .22); box-shadow: inset 0 0 0 2px var(--p-yellow); border-radius: 3px; }
    /* ships: hull as a shape in the cell, bow and stern at the ends */
    .sea-c.ship::before, .sea-c.sunk::before, .sea-c.ghost::before { content: ""; position: absolute; z-index: 0; background: var(--pc); border: 2px solid var(--ill-ink); pointer-events: none;
      background-image: radial-gradient(circle at 50% 50%, rgba(255,255,255,.55) 0 11%, rgba(35,31,42,.55) 12% 17%, transparent 18%); }
    .sea-c.hz::before { inset: 15% -1px; border-left: 0; border-right: 0; box-shadow: inset 0 3px 0 rgba(255,255,255,.28), inset 0 -3px 0 rgba(0,0,0,.14); }
    .sea-c.vt::before { inset: -1px 15%; border-top: 0; border-bottom: 0; box-shadow: inset 3px 0 0 rgba(255,255,255,.28), inset -3px 0 0 rgba(0,0,0,.14); }
    .sea-c.hz.h0::before { left: 9%; border-left: 2px solid var(--ill-ink); border-radius: 30% 0 0 30% / 50% 0 0 50%; }
    .sea-c.hz.h1::before { right: 4%; border-right: 2px solid var(--ill-ink); border-radius: 0 100% 100% 0 / 0 50% 50% 0; background-image: none; }
    .sea-c.vt.v0::before { top: 9%; border-top: 2px solid var(--ill-ink); border-radius: 50% 50% 0 0 / 30% 30% 0 0; }
    .sea-c.vt.v1::before { bottom: 4%; border-bottom: 2px solid var(--ill-ink); border-radius: 0 0 50% 50% / 0 0 100% 100%; background-image: none; }
    .sea-c.sunk::before { background-color: #6E6A72; filter: saturate(.3); }
    .sea-c.ghost::before { background: transparent; border-style: dashed; border-color: rgba(255,255,255,.55); box-shadow: none; }
    .sea-c.sel::before { border-color: var(--p-yellow) !important; filter: brightness(1.2); animation: sea-bob 1.2s ease-in-out infinite; }
    @keyframes sea-bob { 0%, 100% { translate: 0 0; } 50% { translate: 0 -6%; } }
    .sea-c.miss::after { content: ""; position: relative; z-index: 1; width: 74%; aspect-ratio: 1; background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cellipse cx='12' cy='15' rx='8' ry='3.4' fill='none' stroke='%23fff' stroke-opacity='.55' stroke-width='1.3'/%3E%3Cpath d='M8 13.5Q7 9 5.5 7.5M12 13V6M16 13.5Q17 9 18.5 7.5' fill='none' stroke='%23fff' stroke-width='1.6' stroke-linecap='round'/%3E%3Ccircle cx='12' cy='4.6' r='1.4' fill='%23fff'/%3E%3Ccircle cx='5' cy='6.4' r='1.1' fill='%23fff'/%3E%3Ccircle cx='19' cy='6.4' r='1.1' fill='%23fff'/%3E%3C/svg%3E") center / contain no-repeat; }
    .sea-c.hit::after { content: ""; position: relative; z-index: 1; width: 86%; aspect-ratio: 1; background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 1.5l2.3 5.2 5.4-2.3-2.1 5.4 5.2 2.2-5.2 2.3 2.1 5.4-5.4-2.2L12 22.5l-2.3-5-5.4 2.2 2.1-5.4L1.2 12l5.2-2.2-2.1-5.4 5.4 2.3z' fill='%23EE8E33' stroke='%23231F2A' stroke-width='1.4' stroke-linejoin='round'/%3E%3Ccircle cx='12' cy='12' r='4.3' fill='%23F2C641' stroke='%23231F2A' stroke-width='1.2'/%3E%3Ccircle cx='10.6' cy='10.6' r='1.2' fill='%23fff' fill-opacity='.7'/%3E%3C/svg%3E") center / contain no-repeat; }
    .sea-c.new.miss::after { animation: sea-splash .5s var(--ease); }
    .sea-c.new.hit::after { animation: sea-boom .5s var(--ease); }
    .sea-c.new { animation: sea-ring .8s ease-out; z-index: 2; }
    .sea-grid.place .sea-c { cursor: pointer; }
    .sea-grid.bad { animation: shake .3s; }
    .sea-tools { display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; }
    .sea-note { font-size: 13px; color: var(--muted); text-align: center; max-width: 420px; margin: 0 auto; }
    .sea-note b { color: var(--ink); }
    .sea-cover { width: 100%; max-width: 420px; padding: 34px 22px; border-radius: 18px; border: 1px solid var(--line); background: var(--surface); box-shadow: var(--shadow); display: flex; flex-direction: column; align-items: center; gap: 10px; text-align: center; animation: sheet .3s var(--ease); }
    .sea-cover .av { width: 64px; height: 64px; border-radius: 50%; display: grid; place-items: center; font-size: 32px; background: color-mix(in srgb, var(--pc) 18%, var(--surface-2)); box-shadow: 0 0 0 3px var(--pc); }
    .sea-cover h3 { margin: 6px 0 0; font-size: 20px; letter-spacing: -.02em; }
    .sea-cover p { margin: 0; color: var(--muted); font-size: 14px; }
    .sea-cover .btn { margin-top: 8px; }
    @keyframes sea-splash { 0% { transform: scale(.3) translateY(30%); opacity: 0; } 60% { transform: scale(1.15); opacity: 1; } 100% { transform: none; } }
    @keyframes sea-boom { 0% { transform: scale(.2) rotate(-30deg); } 55% { transform: scale(1.3) rotate(8deg); } 100% { transform: none; } }
    @keyframes sea-ring { from { box-shadow: inset 0 0 0 3px rgba(255,255,255,.9); } to { box-shadow: inset 0 0 0 3px rgba(255,255,255,0); } }
    .sea-c.land { margin: 7%; border-radius: 34%; background: radial-gradient(circle at 35% 30%, rgba(255,255,255,.35) 0 14%, transparent 15%), #DDBB7C; box-shadow: inset 0 0 0 1.5px var(--ill-ink), inset 0 -3px 0 rgba(120, 80, 30, .35), 0 0 0 3px rgba(221, 187, 124, .25); cursor: default !important; }
    .sea-c.land::after { content: ""; position: absolute; right: 18%; top: 16%; width: 38%; aspect-ratio: 1; border-radius: 50% 50% 50% 10%; background: #4E9F5E; box-shadow: inset 0 0 0 1.5px var(--ill-ink); }
    .sea-grid.s12 { padding: 5px; }
    .sea-note small { display: block; color: var(--muted); font-size: 12px; margin-top: 2px; }
    @media (max-width: 600px) { .sea-panel.side { flex-basis: 220px; max-width: 64%; } .sea-c.hz::before, .sea-c.vt::before { border-width: 1.5px; } }
    `,
    view: {
      mount(el, api) {
        const { h, toast, sfx } = api.ctx;
        bind(api.state);
        final = null;
        const root = h('div', { class: 'sea' });
        const note = h('div', { class: 'sea-note' });
        el.append(root, note);
        // keys and controller: move over the main sea, Enter/A taps a square, R/Y turns the selected ship
        api.ctx.input.grid(root, '.sea-panel.main .sea-c', { cols: () => S });
        api.ctx.input.on('tertiary', () => { const b = root.querySelector('.sea-tools .btn'); if (!b || b.disabled) return false; b.click(); }, { keys: { r: 'tertiary' } });
        let viewer = null, coverTimer = null, coverFor = null;
        let draft = null, sel = null, queued = false, submitting = false;
        let prevS = null, lastInfo = null, lastNote = '';

        const seatFixed = (info) => {
          if (info.localSeat != null) return info.localSeat;
          const humans = info.players.map((p, i) => (p.ai ? -1 : i)).filter((i) => i >= 0);
          return humans.length === 1 ? humans[0] : null;
        };

        function grid(cls) {
          const g = h('div', { class: 'sea-grid board s' + S + ' ' + (cls || ''), style: { gridTemplateColumns: 'repeat(' + S + ', 1fr)', gridTemplateRows: 'repeat(' + S + ', 1fr)' } });
          g._cells = api.ctx.range(N).map((i) => g.appendChild(h('button', { class: 'sea-c' + (ISL.has(i) ? ' land' : ''), 'aria-label': coord(i) + (ISL.has(i) ? T(', island', ', eiland') : '') })));
          return g;
        }
        function paintShips(g, ships, color, cls) {
          g.style.setProperty('--pc', color);
          ships.forEach((pos, k) => {
            if (!pos) return;
            const cs = cellsOf(pos, FLEET[k]);
            cs.forEach((i, j) => {
              const c = g._cells[i];
              c.classList.add(cls || 'ship', pos[2] ? 'vt' : 'hz');
              if (j === 0) c.classList.add(pos[2] ? 'v0' : 'h0');
              if (j === cs.length - 1) c.classList.add(pos[2] ? 'v1' : 'h1');
            });
          });
        }
        function paintShots(g, shots, prevShots) {
          shots.forEach((v, i) => {
            const c = g._cells[i];
            if (v === 1) c.classList.add('miss');
            if (v === 2) c.classList.add('hit');
            if (v && prevShots && !prevShots[i]) c.classList.add('new');
          });
        }
        function fleetBar(s, owner, info) {
          const sunk = s.phase === 'shoot' ? sunkOf(s, owner) : FLEET.map(() => false);
          return h('div', { class: 'sea-fleet', 'aria-label': (() => { const n = sunk.filter((x) => !x).length; return T(n + (n === 1 ? ' ship left' : ' ships left'), n + ' schepen over'); })() },
            FLEET.map((len, k) => h('i', { class: sunk[k] ? 'sunk' : '', title: NAMES[k] + (sunk[k] ? T(' (sunk)', ' (gezonken)') : ''), style: { width: len * 7 + 'px', background: info.players[owner].color } })));
        }

        function cover(s, info) {
          const p = info.players[s.turn];
          const sub = s.phase === 'place' ? T('Place your fleet now. The other player looks away for a moment.', 'Jij plaatst nu je vloot. De ander kijkt even weg.') : lastNote || T('It\'s your turn.', 'Jij bent aan de beurt.');
          root.replaceChildren(h('div', { class: 'sea-cover', style: { '--pc': p.color } },
            h('div', { class: 'av' }, App.profile.art(p.avatar) || p.name.charAt(0)),
            h('h3', null, T('Hand the device to ', 'Geef het toestel aan ') + p.name),
            h('p', null, sub),
            h('button', { class: 'btn primary', onclick: () => { viewer = s.turn; coverFor = null; draw(); } }, T('I\'m ', 'Ik ben ') + p.name)));
          note.textContent = '';
        }

        function submit() {
          if (submitting) return;
          submitting = true;
          const seat = api.state.turn;
          for (let k = api.state.fleets[seat].length; k < FLEET.length && api.state.turn === seat && api.state.phase === 'place'; k++) {
            const want = JSON.stringify({ place: [k].concat(draft[k]) });
            const m = api.legal().find((x) => JSON.stringify(x) === want);
            if (!m || !api.move(m)) break;
          }
          submitting = false;
          queued = false; draft = null; sel = null;
          draw();
        }

        function placeView(s, info, seat, canAct) {
          const done = s.fleets[seat].length === FLEET.length;
          const other = info.players[1 - seat];
          const g = grid('place');
          if (done) {
            paintShips(g, s.fleets[seat], info.players[seat].color);
            root.replaceChildren(h('div', { class: 'sea-panel main' }, h('div', { class: 'sea-head' }, h('b', null, T('Your fleet', 'Jouw vloot'))), g));
            note.replaceChildren(h('b', null, other.name), T(' is placing their fleet…', ' plaatst de vloot…'));
            return;
          }
          // ships already placed (e.g. after Undo) are fixed
          const fixed = s.fleets[seat];
          if (!draft || fixed.some((p, k) => JSON.stringify(p) !== JSON.stringify(draft[k]))) { draft = completeFleet(fixed.slice(), api.ctx.rng); sel = null; }
          paintShips(g, draft, info.players[seat].color);
          if (sel != null) cellsOf(draft[sel], FLEET[sel]).forEach((i) => g._cells[i].classList.add('sel'));
          const occ = occupancy(draft);
          g._cells.forEach((c, i) => {
            c.onclick = () => {
              if (queued || ISL.has(i)) return;
              if (occ[i] >= 0 && occ[i] < fixed.length) return;
              if (occ[i] >= 0 && occ[i] !== sel) { sel = occ[i]; return draw(); }
              if (occ[i] >= 0 && occ[i] === sel) { sel = null; return draw(); }
              if (sel == null) return;
              const pos = [Math.floor(i / S), i % S, draft[sel][2]];
              // if it doesn't fit from here, try shifting the ship so the cell falls within it
              const len = FLEET[sel], tries = [pos];
              for (let d = 1; d < len; d++) tries.push(pos[2] ? [pos[0] - d, pos[1], 1] : [pos[0], pos[1] - d, 0]);
              const ok = tries.find((t) => fits(draft, sel, t));
              if (!ok) { g.classList.remove('bad'); void g.offsetWidth; g.classList.add('bad'); sfx.bad(); return; }
              draft[sel] = ok; sfx.tap(); draw();
            };
          });
          const rotate = () => {
            if (sel == null) { toast(T('Pick a ship first', 'Kies eerst een schip')); return; }
            const [r, c, v] = draft[sel], len = FLEET[sel];
            const opts = [[r, c, 1 - v]];
            for (let d = 1; d < len; d++) opts.push(v ? [r, c - d, 0] : [r - d, c, 1]);
            const ok = opts.find((t) => fits(draft, sel, t));
            if (!ok) { g.classList.remove('bad'); void g.offsetWidth; g.classList.add('bad'); sfx.bad(); return; }
            draft[sel] = ok; sfx.tap(); draw();
          };
          const tools = h('div', { class: 'sea-tools' },
            h('button', { class: 'btn sm', onclick: rotate, disabled: queued || sel == null }, T('Rotate', 'Draaien')),
            h('button', { class: 'btn sm', onclick: () => { draft = completeFleet(fixed.slice(), api.ctx.rng); sel = null; draw(); }, disabled: queued }, T('Shuffle', 'Schudden')),
            queued ? h('button', { class: 'btn sm', onclick: () => { queued = false; draw(); } }, T('Edit', 'Aanpassen'))
              : h('button', { class: 'btn sm primary', onclick: () => { if (canAct) submit(); else { queued = true; sel = null; draw(); } } }, T('Done', 'Klaar')));
          root.replaceChildren(h('div', { class: 'sea-panel main' }, h('div', { class: 'sea-head' }, h('b', null, T('Place your fleet', 'Plaats je vloot')), fleetBar(s, seat, info)), g, tools));
          if (queued) note.replaceChildren(T('Your fleet is ready. ', 'Je vloot staat klaar. '), h('b', null, other.name), T(' is still placing…', ' plaatst nog…'));
          else note.textContent = canAct || s.turn !== seat ? T('Tap a ship, then a square to move it.', 'Tik op een schip en daarna op een vak om het te verplaatsen.') : '';
          if (!canAct && s.turn !== seat && !queued) note.replaceChildren(h('b', null, other.name), T(' is placing their fleet. Get yours ready.', ' plaatst de vloot. Zet de jouwe vast klaar.'));
        }

        function shootView(s, info, seat, canAct, over) {
          const opp = 1 - seat;
          const target = grid(canAct ? 'aim' : '');
          // the other's sunk ships are public; at the end we show the rest as ghosts
          const sunk = sunkOf(s, opp);
          paintShips(target, s.fleets[opp].map((p, k) => (sunk[k] ? p : null)), info.players[opp].color, 'sunk');
          if (over) paintShips(target, s.fleets[opp].map((p, k) => (sunk[k] ? null : p)), info.players[opp].color, 'ghost');
          paintShots(target, s.shots[seat], prevS && prevS.shots[seat]);
          target._cells.forEach((c, i) => {
            if (canAct && s.shots[seat][i] === 0 && !ISL.has(i)) { c.classList.add('can'); c.onclick = () => api.move({ shot: i }); } else c.disabled = true;
          });
          const own = grid('own');
          paintShips(own, s.fleets[seat], info.players[seat].color);
          paintShots(own, s.shots[opp], prevS && prevS.shots[opp]);
          own._cells.forEach((c) => (c.disabled = true));
          root.replaceChildren(
            h('div', { class: 'sea-panel main' }, h('div', { class: 'sea-head' }, h('b', null, T(info.players[opp].name + '\'s sea', 'Zee van ' + info.players[opp].name)), fleetBar(s, opp, info)), target),
            h('div', { class: 'sea-panel side' }, h('div', { class: 'sea-head' }, h('b', null, T('Your fleet', 'Jouw vloot')), fleetBar(s, seat, info)), own));
          if (over) note.textContent = lastNote;
          else if (canAct) note.replaceChildren(lastNote ? lastNote + ' ' : '', h('b', null, T('Your turn.', 'Jij bent aan zet.')));
          else note.replaceChildren(lastNote ? lastNote + ' ' : '', h('b', null, info.players[s.turn].name), T('\'s turn.', ' is aan zet.'));
        }

        function describe(s, info) {
          // what did the last move do?
          const m = info.last;
          if (!m || m.shot == null || !prevS || prevS === s || prevS.phase !== 'shoot') return;
          const shooter = prevS.turn, owner = 1 - shooter;
          if (s.shots[shooter][m.shot] === prevS.shots[shooter][m.shot]) return;
          const name = info.players[shooter].name;
          const hit = s.shots[shooter][m.shot] === 2;
          const before = sunkOf(prevS, owner), after = sunkOf(s, owner);
          const k = after.findIndex((x, j) => x && !before[j]);
          if (k >= 0) { lastNote = T(name + ' sinks the ' + NAMES[k].toLowerCase() + ' at ' + coord(m.shot) + '!', name + ' laat de ' + NAMES[k].toLowerCase() + ' zinken op ' + coord(m.shot) + '!'); sfx.good(); }
          else lastNote = name + (hit ? T(' hits at ', ' schiet raak op ') : T(' misses at ', ' schiet mis op ')) + coord(m.shot) + '.';
          if (hit) api.ctx.vibrate && api.ctx.vibrate(20);
        }

        function draw() {
          const s = api.state, info = lastInfo;
          if (!info) return;
          bind(s);
          const over = !!info.result;
          let seat = seatFixed(info);
          if (seat == null) {
            // together on one device
            if (!over && viewer !== s.turn) {
              if (coverFor !== s.turn) {
                clearTimeout(coverTimer);
                coverFor = s.turn;
                if (viewer == null) { coverTimer = null; }
                else coverTimer = setTimeout(() => { coverTimer = null; viewer = null; draw(); }, info.last && info.last.place ? 250 : 1300);
              }
              if (!coverTimer || viewer == null) return cover(s, info);
            }
            seat = viewer == null ? s.turn : viewer;
          }
          const canAct = info.myTurn && seat === s.turn && !over;
          if (s.phase === 'place') placeView(s, info, seat, canAct);
          else shootView(s, info, seat, canAct, over);
          if (queued && canAct && s.phase === 'place' && !submitting) submit();
        }
        api.ctx.cleanup(() => clearTimeout(coverTimer));

        return {
          render(s, info) {
            bind(s);
            lastInfo = info;
            if (info.over) final = { s, info };
            if (s !== prevS) {
              describe(s, info);
              if (!info.last && prevS && s !== prevS) lastNote = '';
            }
            draw();
            prevS = s;
          },
        };
      },
    },
  });

  /* Pass extra facts to the game on finish (levels and achievements read them as data). */
  const mount0 = game.mount;
  game.mount = function (root, ctx) {
    const c = Object.create(ctx);
    c.finish = (o) => ctx.finish(Object.assign({}, o, { data: Object.assign({}, o && o.data, collect(ctx)) }));
    return mount0.call(this, root, c);
  };
})();
