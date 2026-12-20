/* Paradox Paths: an isometric optical-illusion puzzle. A small traveller walks over the tops of stone blocks; in
   this world two tiles that *look* connected on screen *are* connected, however far apart they are in depth. Turn
   cranks and pull levers to rotate and slide parts of the building until an impossible path to the gate appears.
   Three chapters (I Turning, II Sliding, III Folding) of handmade levels, each proven solvable by the solver below,
   which also gives the hints and the par for the stars. */
(function (App) {
  'use strict';
  const T = App.T;

  /* ---------- the world ----------
     Blocks are unit cubes at integer cells (x, y, z), z up. The screen projection is isometric with the view along
     (1, 1, 1): the top face of (x, y, z) and of (x + 1, y + 1, z + 1) land on the same spot. So every top face has a
     screen key (u, w) = (x − y, x + y − 2z); of all blocks with the same key the one nearest the viewer (largest
     x + y + z) is the one you see. A visible top with nothing on it is a tile, and two tiles whose keys are diagonal
     neighbours are connected: that is the whole trick. */
  const DIRS = [[1, 1], [-1, 1], [-1, -1], [1, -1]]; // +x (down right), +y (down left), −x (up left), −y (up right)

  /** "0~2,0,0 5,1,2" → cells; a~b is a range. */
  function cells(s) {
    const out = [];
    for (const tok of String(s || '').trim().split(/\s+/)) {
      if (!tok) continue;
      const r = tok.split(',').map((p) => {
        const m = /^(-?\d+)~(-?\d+)$/.exec(p);
        return m ? [+m[1], +m[2]] : [+p, +p];
      });
      for (let x = r[0][0]; x <= r[0][1]; x++) for (let y = r[1][0]; y <= r[1][1]; y++) for (let z = r[2][0]; z <= r[2][1]; z++) out.push([x, y, z]);
    }
    return out;
  }
  const ck = (p) => p[0] + ',' + p[1] + ',' + p[2];
  const same = (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];

  /** Rotate offset o a quarter turn k times around axis a. */
  function rot(a, o, k) {
    let [x, y, z] = o;
    for (let i = 0; i < ((k % 4) + 4) % 4; i++) {
      if (a === 'z') [x, y] = [-y, x];
      else if (a === 'x') [y, z] = [-z, y];
      else [z, x] = [-x, z];
    }
    return [x, y, z];
  }
  /** The same, continuous (t quarter turns), for the animation. */
  function rotF(a, o, t) {
    const c = Math.cos((t * Math.PI) / 2), s = Math.sin((t * Math.PI) / 2);
    const [x, y, z] = o;
    if (a === 'z') return [x * c - y * s, x * s + y * c, z];
    if (a === 'x') return [x, y * c - z * s, y * s + z * c];
    return [x * c + z * s, y, -x * s + z * c];
  }

  /** A level definition → blocks, mechanisms and the things on top of them. */
  function build(L) {
    const blocks = [];
    const add = (p, g) => blocks.push({ p, g });
    cells(L.b).forEach((p) => add(p, -1));
    const groups = (L.m || []).map((m, gi) => {
      cells(m.b).forEach((p) => add(p, gi));
      const base = { h: m.h, s: m.s || 0, k: m.k || [] };
      return m.t === 'r' ? { ...base, t: 'r', a: m.a || 'z', p: m.p, n: 4 } : { ...base, t: 's', d: m.d, n: m.n || 2 };
    });
    const find = (q) => blocks.findIndex((b) => same(b.p, q));
    const at = (c) => find(c.split(',').map(Number));
    const deco = new Map(); // block → 'tree' | 'dome' | 'spire' | 'flag'
    for (const tok of String(L.d || '').trim().split(/\s+/)) {
      const [c, kind] = tok.split(':');
      if (!kind) continue;
      const i = at(c);
      if (i >= 0) deco.set(i, kind);
    }
    const list = (s) => String(s || '').trim().split(/\s+/).filter(Boolean).map(at).filter((i) => i >= 0);
    const keys = list(L.k); // the gate opens once every key is picked up
    const gems = list(L.j); // shards: optional, for the explorers
    const plates = new Map(); // block → the group it moves when the traveller steps on it
    for (const tok of String(L.pl || '').trim().split(/\s+/)) {
      const [c, gi] = tok.split(':');
      if (gi == null) continue;
      const i = at(c);
      if (i >= 0) plates.set(i, +gi);
    }
    const portals = []; // pairs of blocks: two portal tiles are neighbours, wherever they are
    const partner = new Map();
    for (const tok of String(L.w || '').trim().split(/\s+/)) {
      const [a, b] = tok.split('>');
      if (!b) continue;
      const i = at(a), j = at(b);
      if (i < 0 || j < 0) continue;
      partner.set(i, j);
      partner.set(j, i);
      portals.push([i, j]);
    }
    // the groups with a handle you can use; the others only move with a plate or a linked handle
    const handles = groups.map((G, i) => (G.h ? i : -1)).filter((i) => i >= 0);
    return { L, blocks, groups, deco, keys, gems, plates, portals, partner, handles, start: find(L.s), goal: find(L.g), gs0: groups.map((g) => g.s) };
  }

  /** The groups that move when group g is used: itself and the ones linked to it. */
  const moversOf = (B, g) => [g, ...B.groups[g].k];

  /** Where block i is in group states gs; f (0..1) moves the groups in set mv partly from gs to their next state. */
  function posOf(B, gs, i, mv, f) {
    const b = B.blocks[i];
    if (b.g < 0) return b.p;
    const G = B.groups[b.g];
    const s = gs[b.g];
    const anim = mv && mv.has(b.g) && f > 0;
    if (G.t === 'r') {
      const o = [b.p[0] - G.p[0], b.p[1] - G.p[1], b.p[2] - G.p[2]];
      const r = anim ? rotF(G.a, o, s + f) : rot(G.a, o, s);
      return [G.p[0] + r[0], G.p[1] + r[1], G.p[2] + r[2]];
    }
    const k = anim ? s + (G.n - 1 === s ? -s * f : f) : s; // the last stop slides back to the first
    return [b.p[0] + G.d[0] * k, b.p[1] + G.d[1] * k, b.p[2] + G.d[2] * k];
  }
  /** A point that moves with group g (its handle). */
  function movePt(B, gs, g, q, f) {
    const G = B.groups[g];
    const s = gs[g];
    if (G.t === 'r') {
      const c = [G.p[0] + 0.5, G.p[1] + 0.5, G.p[2] + 0.5];
      const r = rotF(G.a, [q[0] - c[0], q[1] - c[1], q[2] - c[2]], s + (f || 0));
      return [c[0] + r[0], c[1] + r[1], c[2] + r[2]];
    }
    const k = f > 0 ? s + (G.n - 1 === s ? -s * f : f) : s;
    return [q[0] + G.d[0] * k, q[1] + G.d[1] * k, q[2] + G.d[2] * k];
  }

  /** The world in group states gs: positions, whether it is possible (no two blocks in one cell) and the tiles. */
  function layout(B, gs) {
    const pos = B.blocks.map((_, i) => posOf(B, gs, i));
    const occ = new Map();
    let ok = true;
    pos.forEach((p, i) => {
      const k = ck(p);
      if (occ.has(k)) ok = false;
      occ.set(k, i);
    });
    const top = new Map(); // screen key → nearest block
    pos.forEach((p, i) => {
      const k = (p[0] - p[1]) + ':' + (p[0] + p[1] - 2 * p[2]);
      const d = p[0] + p[1] + p[2];
      const t = top.get(k);
      if (!t || d > t.d) top.set(k, { i, d });
    });
    const tile = new Map(); // block → screen key, only for visible tops that are free
    const at = new Map(); // screen key → block, the same the other way round
    for (const [k, t] of top) {
      const p = pos[t.i];
      if (occ.has(ck([p[0], p[1], p[2] + 1])) || B.deco.has(t.i)) continue;
      tile.set(t.i, k);
      at.set(k, t.i);
    }
    return { B, pos, ok, tile, at, occ };
  }
  const keyUW = (k) => k.split(':').map(Number);
  function neighbours(Lay, i) {
    const k = Lay.tile.get(i);
    if (k == null) return [];
    const [u, w] = keyUW(k);
    const out = [];
    for (const [du, dw] of DIRS) {
      const j = Lay.at.get(u + du + ':' + (w + dw));
      if (j != null) out.push(j);
    }
    const j = Lay.B.partner.get(i);
    if (j != null && Lay.tile.has(j)) out.push(j);
    return out;
  }
  /** Shortest walk from block a to block b (a list of blocks, a first), or null. A walk never crosses a plate: it
      can only end on one (stepping on a plate moves the building, so that is a move of its own). */
  function path(Lay, a, b) {
    if (a === b) return [a];
    const prev = new Map([[a, -1]]);
    const q = [a];
    while (q.length) {
      const c = q.shift();
      if (c !== a && Lay.B.plates.has(c)) continue;
      for (const n of neighbours(Lay, c)) {
        if (prev.has(n)) continue;
        prev.set(n, c);
        if (n === b) {
          const out = [b];
          let x = c;
          while (x !== -1) { out.unshift(x); x = prev.get(x); }
          return out;
        }
        q.push(n);
      }
    }
    return null;
  }
  /** Every tile you can walk to from a without stepping on a plate (a itself may be one). */
  function reach(Lay, a) {
    const seen = new Set([a]);
    const q = [a];
    while (q.length) for (const n of neighbours(Lay, q.shift())) if (!seen.has(n) && !Lay.B.plates.has(n)) { seen.add(n); q.push(n); }
    return seen;
  }
  /** The plates next to a set of tiles: the ones you could step on (also the one you stand on: step off and on). */
  function platesNear(Lay, comp) {
    const out = new Set();
    for (const q of comp) for (const n of neighbours(Lay, q)) if (n !== q && Lay.B.plates.has(n)) out.add(n);
    return [...out];
  }
  /** Using group g (and the ones linked to it) in states gs with the traveller on block p: the new states, or null
      when it can't be done (a block would run into another, or onto the traveller). */
  function operate(B, gs, g, p) {
    const n = gs.slice();
    for (const m of moversOf(B, g)) n[m] = (n[m] + 1) % B.groups[m].n;
    const Lay = layout(B, n);
    if (!Lay.ok) return null;
    const pp = Lay.pos[p];
    if (Lay.occ.has(ck([pp[0], pp[1], pp[2] + 1]))) return null;
    return n;
  }
  /** The keys in a set of tiles, as a bit mask. */
  function keysIn(B, comp) {
    let m = 0;
    B.keys.forEach((k, i) => { if (comp.has(k)) m |= 1 << i; });
    return m;
  }
  /** Fewest moves from (gs, p, keys in hand) to the open gate: { ops, n } or null. Walking is free; using a handle
      and stepping on a plate are moves. A handle op is { g, at, have }: use handle g standing on block at, with the
      keys in have picked up first; a plate op is { plate, g, have }: step on that plate. */
  function solve(B, gs, p, cap, have0) {
    const all = (1 << B.keys.length) - 1;
    const key = (s, q, h) => s.join('') + '|' + q + '|' + h;
    const seen = new Set();
    let frontier = [{ gs, p, h: have0 || 0, ops: [] }];
    let nodes = 0;
    for (let depth = 0; depth <= (cap || 24) && frontier.length; depth++) {
      const next = [];
      for (const st of frontier) {
        if (seen.has(key(st.gs, st.p, st.h))) continue;
        const Lay = layout(B, st.gs);
        const comp = reach(Lay, st.p);
        const h = st.h | keysIn(B, comp);
        if (comp.has(B.goal) && h === all) return { ops: st.ops, n: depth };
        for (const q of comp) { seen.add(key(st.gs, q, h)); seen.add(key(st.gs, q, st.h)); }
        if (++nodes > 60000) return null;
        for (const t of platesNear(Lay, comp)) {
          const g = B.plates.get(t);
          const n = operate(B, st.gs, g, t) || st.gs;
          if (!seen.has(key(n, t, h))) next.push({ gs: n, p: t, h, ops: st.ops.concat([{ plate: t, g, have: h }]) });
        }
        for (const q of comp) {
          // back on the plate you stand on means stepping on it again: a handle there is used before you walk away
          const hq = q === st.p && B.plates.has(q) ? st.h | keysIn(B, new Set([q])) : h;
          for (const g of B.handles) {
            const n = operate(B, st.gs, g, q);
            if (n && !seen.has(key(n, q, hq))) next.push({ gs: n, p: q, h: hq, ops: st.ops.concat([{ g, at: q, have: hq }]) });
          }
        }
      }
      frontier = next;
    }
    return null;
  }
  /** Every tile the traveller can ever stand on (for the test: every shard can be found). */
  function explore(B, limit) {
    const seen = new Set(), tiles = new Set();
    const q = [{ gs: B.gs0.slice(), p: B.start }];
    while (q.length && seen.size < (limit || 40000)) {
      const st = q.shift();
      const k = st.gs.join('') + '|' + st.p;
      if (seen.has(k)) continue;
      const Lay = layout(B, st.gs);
      const comp = reach(Lay, st.p);
      for (const c of comp) { seen.add(`${st.gs.join('')}|${c}`); tiles.add(c); }
      for (const t of platesNear(Lay, comp)) { tiles.add(t); q.push({ gs: operate(B, st.gs, B.plates.get(t), t) || st.gs, p: t }); }
      for (const c of comp) for (const g of B.handles) { const n = operate(B, st.gs, g, c); if (n) q.push({ gs: n, p: c }); }
    }
    return tiles;
  }

  /* ---------- levels ----------
     b: static blocks, s: start, g: gate (both on top of a block), m: mechanisms. A crank (t 'r') turns its blocks a
     quarter turn around axis a through cell p; a lever (t 's') slides its blocks by d per stop, n stops, and from the
     last stop back to the first. h: where the handle sits (it moves along). par: the fewest moves
     (tests/paradox-paths.spec.mjs runs the solver over every level). d: decorations ('x,y,z:tree'), whose block is no
     tile. */
  const LEVELS = [
    { n: T('Bridge', 'Brug'), par: 1, s: [0, 0, 0], g: [8, 0, 0],
      b: '0~2,0,0 6~8,0,0 0,0,-2~-1 8,0,-2~-1 4,0,-2~-1 1,-2,-3~1 9,2,-3~-1 3,1,0 3,2,0 3,2,-1 3,2,-2', j: '3,2,0', d: '1,-2,1:spire 9,2,-1:tree',
      m: [{ t: 'r', a: 'z', p: [4, 0, 0], b: '4,-1~1,0', h: [4.5, 0.5, -0.3] }] },
    { n: T('Second look', 'Kijk nog eens'), par: 1, s: [0, 0, 0], g: [7, 1, 1],
      b: '0~2,0,0 0,0,-2~-1 7,1,1 7,1,-2~0 5,1,-2~0 2,-2,-3~1 7,-1,-3~1 5,-1,1 5,-2,1 5,-2,0 5,-2,-1', j: '5,-2,1', d: '2,-2,1:spire 7,-1,1:tree',
      m: [{ t: 'r', a: 'z', p: [5, 1, 1], b: '5,0~2,1', h: [5.5, 1.5, 0.7] }] },
    { n: T('Carousel', 'Draaimolen'), par: 1, s: [1, 3, 0], g: [3, 8, 0],
      b: '3,6~8,0 3,3,-2~-1 3,8,-2~-1 0,1,-3~0 5,5,-3~-1 4,1,0 5,1,0 5,1,-1 5,1,-2', j: '5,1,0', d: '0,1,0:tree 5,5,-1:dome',
      m: [{ t: 'r', a: 'z', p: [3, 3, 0], b: '1~5,3,0', h: [3.5, 3.5, -0.3] }] },
    { n: T('Ride along', 'Rijd mee'), par: 2, s: [0, 0, 0], g: [3, 7, 0],
      b: '0~1,0,0 0,0,-2~-1 3,0,-2~-1 3,2,0 3,2,-2~-1 3,4,-2~-1 3,6~7,0 3,7,-2~-1 -1,-2,-3~1 5,2,-3~0 5,4,0 6,4,0 6,4,-1 6,4,-2', j: '6,4,0', d: '-1,-2,1:spire 5,2,0:tree',
      m: [
        { t: 'r', a: 'z', p: [3, 0, 0], b: '2~4,0,0', h: [3.5, 0.5, -0.3] },
        { t: 'r', a: 'z', p: [3, 4, 0], b: '2~4,4,0', h: [3.5, 4.5, -0.3] },
      ] },
    { n: T('Four winds', 'Vier winden'), par: 5, s: [0, 1, 0], g: [8, 4, 0],
      b: '-1~0,1,0 0,1,-3~-1 7~8,4,0 8,4,-3~-1 2,1,-3~-1 3,5,-2~0 5,1,-3~-1 5,4,-3~-1 0,-2,-3~1 6,-2,-3~0 2,4,1 1,4,1 1,4,0 1,4,-1', j: '1,4,1', d: '0,-2,1:spire 6,-2,0:dome',
      m: [
        { t: 'r', a: 'z', p: [2, 1, 0], b: '2,1,0 3,1,0 2,2,0', s: 2, h: [2.5, 1.5, -0.3] },
        { t: 'r', a: 'z', p: [3, 5, 1], b: '3,5,1 4,5,1 3,6,1', s: 2, h: [3.5, 5.5, 0.7] },
        { t: 'r', a: 'z', p: [5, 1, 0], b: '5,1,0 6,1,0 5,2,0', s: 0, h: [5.5, 1.5, -0.3] },
        { t: 'r', a: 'z', p: [5, 4, 0], b: '5,4,0 6,4,0 5,3,0', s: 1, h: [5.5, 4.5, -0.3] },
      ] },
    { n: T('Turnstiles', 'Draaihekken'), par: 6, s: [0, 1, 0], g: [8, 4, 0],
      b: '-1~0,1,0 0,1,-3~-1 7~8,4,0 8,4,-3~-1 3,2,-2~0 3,5,-2~0 6,2,-2~0 5,4,-3~-1 0,-2,-3~0 7,-1,-3~1 3,7,1 3,8,1 3,8,0 3,8,-1', j: '3,8,1', d: '0,-2,0:tree 7,-1,1:spire',
      m: [
        { t: 'r', a: 'z', p: [3, 2, 1], b: '3,2,1 3,3,1 3,1,1', s: 0, h: [3.5, 2.5, 0.7] },
        { t: 'r', a: 'z', p: [3, 5, 1], b: '3,5,1 3,6,1 3,4,1', s: 3, h: [3.5, 5.5, 0.7] },
        { t: 'r', a: 'z', p: [6, 2, 1], b: '6,2,1 6,3,1 6,1,1', s: 0, h: [6.5, 2.5, 0.7] },
        { t: 'r', a: 'z', p: [5, 4, 0], b: '5,4,0 6,4,0 5,3,0', s: 1, h: [5.5, 4.5, -0.3] },
      ] },
    { n: T('Clockwork', 'Uurwerk'), par: 7, s: [0, 1, 0], g: [8, 4, 0],
      b: '-1~0,1,0 0,1,-3~-1 7~8,4,0 8,4,-3~-1 2,1,-3~-1 2,4,-3~-1 5,1,-3~-1 5,4,-3~-1 1,-2,-3~2 6,-2,-3~0 1,5,0 1,6,0 1,6,-1 1,6,-2', j: '1,6,0', d: '1,-2,2:flag 6,-2,0:tree',
      m: [
        { t: 'r', a: 'z', p: [2, 1, 0], b: '2,1,0 3,1,0 2,0,0', s: 0, h: [2.5, 1.5, -0.3] },
        { t: 'r', a: 'z', p: [2, 4, 0], b: '2,4,0 3,4,0 2,3,0', s: 1, h: [2.5, 4.5, -0.3] },
        { t: 'r', a: 'z', p: [5, 1, 0], b: '5,1,0 6,1,0 4,1,0', s: 0, h: [5.5, 1.5, -0.3] },
        { t: 'r', a: 'z', p: [5, 4, 0], b: '5,4,0 6,4,0 5,5,0', s: 1, h: [5.5, 4.5, -0.3] },
      ] },
    // II · Sliding
    { n: T('Lift', 'Lift'), par: 1, s: [0, 0, 0], g: [6, 0, 2],
      b: '0~2,0,0 0,0,-3~-1 2,0,-3~-1 4~6,0,2 6,0,-3~1 1,-2,-3~2 7,-1,-3~2 3,-1,2 3,-2,2 3,-2,1 3,-2,0', j: '3,-2,2', d: '1,-2,2:spire 7,-1,2:flag',
      m: [{ t: 's', d: [0, 0, 1], n: 3, b: '3,0,0', h: [3.5, 1.3, 0.5] }] },
    { n: T('Drawer', 'Lade'), par: 2, s: [0, 0, 0], g: [6, 2, 0],
      b: '0~1,0,0 0,0,-2~-1 4~6,2,0 6,2,-2~-1 0,-2,-3~0 7,0,-3~0 2,3,0 2,4,0 2,4,-1 2,4,-2', j: '2,4,0', d: '0,-2,0:tree 7,0,0:dome',
      m: [{ t: 's', d: [0, 1, 0], n: 3, b: '2~3,0,0', h: [3.5, 1.3, 0.5] }] },
    { n: T('Up and over', 'Omhoog en over'), par: 2, s: [0, 0, 0], g: [8, 0, 2],
      b: '0~1,0,0 0,0,-3~-1 3,0,-3~2 5,0,-3~1 7~8,0,2 8,0,-3~1 1,-2,-3~1 10,0,-3~1 5,-2,2 5,-3,2 5,-3,1 5,-3,0', j: '5,-3,2', d: '1,-2,1:tree 10,0,1:spire',
      m: [
        { t: 's', d: [0, 0, 1], n: 3, b: '2,0,0', h: [2.5, 1.3, 0.5] },
        { t: 'r', a: 'z', p: [5, 0, 2], b: '5,-1~1,2', h: [5.5, 0.5, 1.6] },
      ] },
    { n: T('Crossing', 'Kruising'), par: 2, s: [0, 0, 0], g: [5, 3, 0],
      b: '0~1,0,0 0,0,-2~-1 3~5,3,0 5,3,-2~-1 4,0,-3~0 7,2,-3~-1 4,4,0 4,5,0 4,5,-1 4,5,-2', j: '4,5,0', d: '4,0,0:spire 7,2,-1:tree',
      m: [
        { t: 's', d: [0, 1, 0], n: 4, b: '2,0,0', h: [2.5, 0.5, -0.3] },
        { t: 's', d: [1, 0, 0], n: 3, s: 1, b: '1,2,0', h: [1.5, 2.5, -0.3] },
      ] },
    { n: T('Shelves', 'Planken'), par: 5, s: [-1, 1, 0], g: [6, 1, 2],
      b: '5~6,1,2 6,1,-3~1 2,0,0 2,0,-3~-1 -1~0,1,0 -1,1,-3~-1 2,-2,-3~1 6,-2,-3~0 3,3,0 3,4,0 3,4,-1 3,4,-2', j: '3,4,0', d: '2,-2,1:spire 6,-2,0:tree',
      m: [
        { t: 's', d: [0, 1, 0], n: 3, s: 2, b: '1,0,0', h: [1.5, 0.5, -0.3] },
        { t: 's', d: [0, 1, 0], n: 3, s: 2, b: '3,0,0', h: [3.5, 0.5, -0.3] },
      ] },
    { n: T('Tide', 'Getij'), par: 6, s: [-1, 0, 0], g: [8, 3, 2],
      b: '7~8,3,2 8,3,-3~1 2,0,0 2,0,-3~-1 4,2,0 4,2,-3~-1 -1~0,0,0 -1,0,-3~-1 1,-2,-3~0 5,-2,-3~1 1,4,0 1,5,0 1,5,-1 1,5,-2', j: '1,5,0', d: '1,-2,0:dome 5,-2,1:flag',
      m: [
        { t: 's', d: [0, 1, 0], n: 4, s: 2, b: '1,0,0', h: [1.5, 0.5, -0.3] },
        { t: 's', d: [0, 1, 0], n: 3, s: 2, b: '3,0,0', h: [3.5, 0.5, -0.3] },
        { t: 's', d: [0, 1, 0], n: 4, s: 1, b: '5,0,0', h: [5.5, 0.5, -0.3] },
      ] },
    { n: T('Sliding city', 'Schuivende stad'), par: 8, s: [-1, 0, 0], g: [8, 2, 1],
      b: '7~8,2,1 8,2,-3~0 2,2,0 2,2,-3~-1 4,2,0 4,2,-3~-1 -1~0,0,0 -1,0,-3~-1 2,-2,-3~2 7,-2,-3~0 3,-1,0 3,-2,0 3,-2,-1 3,-2,-2', j: '3,-2,0', d: '2,-2,2:spire 7,-2,0:tree',
      m: [
        { t: 's', d: [0, 1, 0], n: 3, s: 1, b: '1,0,0', h: [1.5, 0.5, -0.3] },
        { t: 's', d: [0, 1, 0], n: 3, s: 0, b: '3,0,0', h: [3.5, 0.5, -0.3] },
        { t: 's', d: [0, 1, 0], n: 3, s: 2, b: '5,0,0', h: [5.5, 0.5, -0.3] },
      ] },
    // III · Folding
    { n: T('Drawbridge', 'Ophaalbrug'), par: 1, s: [0, 0, 0], g: [8, 0, 0],
      b: '0~2,0,0 0,0,-2~-1 3,0,-2~-1 6~8,0,0 8,0,-2~-1 1,-2,-3~1 5,-2,-3~0 10,1,-3~-1 7,1,0 7,2,0 7,2,-1 7,2,-2', j: '7,2,0', d: '1,-2,1:spire 5,-2,0:dome 10,1,-1:tree',
      m: [{ t: 'r', a: 'y', p: [3, 0, 0], b: '3,0,0~2', h: [3.5, 1.4, 0.5] }] },
    { n: T('Folding stairs', 'Vouwtrap'), par: 2, s: [2, -2, 0], g: [4, 8, 2],
      b: '2,-2~0,0 2,-2,-2~-1 2,3,-2~-1 4,6,2 4,8,2 4,8,-2~1 4,6,-2~1 0,-1,-3~1 6,5,-3~1 5,6,2 6,6,2 6,6,1 6,6,0', j: '6,6,2', d: '0,-1,1:spire 6,5,1:flag',
      m: [
        { t: 'r', a: 'x', p: [2, 3, 0], b: '2,3,0~2', h: [3.4, 3.5, 0.5] },
        { t: 's', d: [1, 0, 0], n: 2, b: '3,7,2', h: [3.5, 8.3, 2.5] },
      ] },
    { n: T('Hinges', 'Scharnieren'), par: 3, s: [2, 2, 0], g: [5, 0, 2],
      b: '2,1~2,0 2,2,-3~-1 3~5,0,2 5,0,-3~1 0,-2,-3~1 7,-1,-3~2 0,1,0 0,2,0 0,2,-1 0,2,-2', j: '0,2,0', d: '0,-2,1:spire 7,-1,2:flag',
      m: [{ t: 'r', a: 'y', p: [2, 0, 0], s: 1, b: '2,0,0~2', h: [2.5, 1.4, 0.5] }] },
    { n: T('Folded world', 'Gevouwen wereld'), par: 3, s: [0, 0, 0], g: [10, 0, 2],
      b: '0~1,0,0 0,0,-3~-1 6,0,2 6,0,-3~1 8,0,-3~1 10,0,2 10,0,-3~1 0,-2,-3~1 4,-2,-3~0 9,-2,-3~2 12,1,-3~1 10,1,2 10,2,2 10,2,1 10,2,0', j: '10,2,2', d: '0,-2,1:spire 4,-2,0:tree 9,-2,2:dome 12,1,1:flag',
      m: [
        { t: 'r', a: 'y', p: [2, 0, 0], b: '2,0,0~2', h: [2.5, 1.4, 0.5] },
        { t: 's', d: [0, 0, 1], n: 3, b: '5,0,0', h: [5.5, 1.3, 0.5] },
        { t: 'r', a: 'z', p: [8, 0, 2], b: '8,-1~1,2', h: [8.5, 0.5, 1.6] },
      ] },
    { n: T('Paper towers', 'Papieren torens'), par: 5, s: [0, 0, 0], g: [10, 0, 0],
      b: '0~1,0,0 0,0,-3~-1 5,1,0 10,0,0 9,0,0 10,0,-3~-1 1,-4,-3~2 9,-4,-3~1 0,2,0 0,3,0 0,3,-1 0,3,-2', j: '0,3,0', d: '1,-4,2:spire 9,-4,1:flag',
      m: [
        { t: 'r', a: 'y', p: [2, 1, 0], b: '2,1,0~2', s: 0, h: [2.5, 2.4, 0.5] },
        { t: 'r', a: 'y', p: [6, 0, 0], b: '6,0,0~2', s: 1, h: [6.5, 1.4, 0.5] },
      ] },
    { n: T('Seesaw', 'Wip'), par: 6, s: [0, 0, 0], g: [10, 0, 0],
      b: '0~1,0,0 0,0,-3~-1 5,-1,2 5,-1,-3~1 10,0,0 9,0,0 10,0,-3~-1 2,-4,-3~1 9,-4,-3~2 4,1,0 4,2,0 4,2,-1 4,2,-2', j: '4,2,0', d: '2,-4,1:tree 9,-4,2:spire',
      m: [
        { t: 'r', a: 'y', p: [2, -1, 0], b: '2,-1,0~2', s: 0, h: [2.5, 0.3999999999999999, 0.5] },
        { t: 'r', a: 'y', p: [6, 0, 0], b: '6,0,0~2', s: 0, h: [6.5, 1.4, 0.5] },
      ] },
    { n: T('Origami', 'Origami'), par: 8, s: [0, 0, 0], g: [10, 0, 0],
      b: '0~1,0,0 0,0,-3~-1 5,-1,0 10,0,0 9,0,0 10,0,-3~-1 1,-4,-3~2 8,-4,-3~0 12,-4,-3~1 5,1,0 5,2,0 5,2,-1 5,2,-2', j: '5,2,0', d: '1,-4,2:spire 8,-4,0:dome 12,-4,1:flag',
      m: [
        { t: 'r', a: 'y', p: [2, -1, 0], b: '2,-1,0~2', s: 0, h: [2.5, 0.3999999999999999, 0.5] },
        { t: 'r', a: 'y', p: [6, 0, 0], b: '6,0,0~2', s: 2, h: [6.5, 1.4, 0.5] },
      ] },
    // IV · Secrets
    { n: T('Key', 'Sleutel'), par: 1, s: [4, -4, 0], g: [8, 0, 0], k: '4,3,0', j: '0,0,0',
      tip: T('The gate is locked. Find the key that floats somewhere in this level.', 'De poort zit op slot. Zoek de sleutel die ergens in dit level zweeft.'),
      b: '4,-4~-2,0 4,2~3,0 0~2,0,0 6~8,0,0 4,-4,-2~-1 4,3,-2~-1 0,0,-2~-1 8,0,-2~-1 1,-3,-3~1 9,3,-3~-1', d: '1,-3,1:spire 9,3,-1:tree',
      m: [{ t: 'r', a: 'z', p: [4, 0, 0], b: '4,-1~1,0', h: [4.5, 0.5, -0.3] }] },
    { n: T('Doorway', 'Doorgang'), par: 1, s: [0, 0, 0], g: [10, 0, 2], w: '2,0,0>5,0,2', j: '6,-2,2',
      tip: T('Two doorways of one colour lead to each other: walk onto one, then step through.', 'Twee doorgangen van dezelfde kleur leiden naar elkaar: loop op de ene en stap erdoor.'),
      b: '0~2,0,0 0,0,-2~-1 2,0,-2~-1 5~7,0,2 6,-2~-1,2 10,0,2 5,0,-1~1 10,0,-1~1 6,-2,0~1 -1,2,-3~0 9,3,-3~0', d: '-1,2,0:tree 9,3,0:spire',
      m: [{ t: 's', d: [0, 1, 0], n: 2, b: '8~9,-1,2', h: [8, -3, 1.6] }] },
    { n: T('Hidden door', 'Verborgen deur'), par: 2, s: [0, 0, 0], g: [8, 0, 0], k: '0,5,0', w: '1,-1,0>3,5,0', j: '1,-2,0',
      b: '0~2,0,0 1,-2~-1,0 0,0,-2~-1 1,-2,-2~-1 0~1,5,0 0,5,-2~-1 3,5,1 6~8,0,0 8,0,-2~-1 4,-3,-3~0 9,4,-3~-1', d: '3,5,1:lamp 4,-3,0:spire 9,4,-1:dome',
      m: [
        { t: 'r', a: 'z', p: [4, 0, 0], b: '4,-1~1,0', h: [4.5, 0.5, -0.3] },
        { t: 's', d: [-1, 0, 0], n: 2, b: '3,5,0', h: [3.5, 6.3, 0.2] },
      ] },
    { n: T('Compass', 'Kompas'), par: 2, s: [-1, 3, 0], g: [7, 3, 0], k: '3,-1,0 3,7,0', w: '4,7,0>9,-1,1', j: '10,-1,1',
      b: '-1~0,3,0 6~7,3,0 3,-1~0,0 3~4,7,0 3,6,0 -1,3,-2~-1 7,3,-2~-1 3,-1,-2~-1 3,7,-2~-1 9~10,-1,1 10,-1,-2~0 0,-1,-3~0 7,7,-3~-1', d: '0,-1,0:dome 7,7,-1:tree',
      m: [{ t: 'r', a: 'z', p: [3, 3, 0], b: '1~5,3,0', h: [3.5, 3.5, -0.3] }] },
    { n: T('Wandering door', 'Dwalende deur'), par: 4, s: [-3, 0, 2], g: [7, 3, 0], k: '3,-1,0 3,7,0', w: '-2,0,2>5,3,0', j: '-1,3,0',
      tip: T('This doorway rides on the crank. Where does it lead now?', 'Deze doorgang rijdt mee op de slinger. Waar komt hij nu uit?'),
      b: '-3~-2,0,2 -3,0,-1~1 6~7,3,0 3,-1~0,0 3,6~7,0 -1~0,3,0 7,3,-2~-1 3,-1,-2~-1 3,7,-2~-1 -1,3,-2~-1 0,-2,-3~0 8,6,-3~-1', d: '0,-2,0:spire 8,6,-1:tree',
      m: [{ t: 'r', a: 'z', p: [3, 3, 0], b: '3~5,3,0', h: [3.5, 3.5, -0.3] }] },
    // V · Machinery
    { n: T('Pressure', 'Druk'), par: 1, s: [0, 0, 0], g: [6, 0, 2], j: '5,-2,2', pl: '1,-1,0:0',
      tip: T('Step on the purple plate: it moves the purple part. A plate counts as a move.', 'Stap op de paarse plaat: die beweegt het paarse deel. Een plaat telt als zet.'),
      b: '0~2,0,0 1,-1,0 0,0,-3~-1 1,-1,-3~-1 2,0,-3~-1 4~6,0,2 5,-2~-1,2 6,0,-3~1 5,-2,-3~1 0,3,-3~0 8,-1,-3~1', d: '0,3,0:tree 8,-1,1:flag',
      m: [{ t: 's', d: [0, 0, 1], n: 3, b: '3,0,0' }] },
    { n: T('Chain', 'Ketting'), par: 4, s: [0, 0, 0], g: [14, 0, 0], k: '4,-3,0', j: '10,3,0',
      tip: T('A crank with a chain turns two bridges at once.', 'Een slinger met een ketting draait twee bruggen tegelijk.'),
      b: '0~2,0,0 6~8,0,0 12~14,0,0 4,-3~-2,0 10,2~3,0 0,0,-2~-1 7,0,-2~-1 14,0,-2~-1 4,-3,-2~-1 10,3,-2~-1 2,-3,-3~1 12,3,-3~0', d: '2,-3,1:spire 12,3,0:dome',
      m: [
        { t: 'r', a: 'z', p: [4, 0, 0], b: '4,-1~1,0', h: [4.5, 0.5, -0.3], k: [1] },
        { t: 'r', a: 'z', p: [10, 0, 0], b: '10,-1~1,0', s: 1 },
      ] },
    { n: T('Going up', 'Naar boven'), par: 2, s: [3, 3, 0], g: [3, -3, 2], k: '1,0,1', j: '5,-3,2', pl: '3,0,0:0',
      tip: T('The plate rides on the lift. Step off and on again to go further.', 'De plaat rijdt mee op de lift. Stap eraf en er weer op om verder te gaan.'),
      b: '3,1~3,0 3,3,-3~-1 1~2,0,1 1,0,-3~0 3,-3~-1,2 4~5,-3,2 3,-3,-3~1 5,-3,-3~1 0,3,-3~0 7,0,-3~0', d: '0,3,0:tree 7,0,0:dome',
      m: [{ t: 's', d: [0, 0, 1], n: 3, b: '3,0,0' }] },
    { n: T('Clock tower', 'Klokkentoren'), par: 3, s: [3, 3, 0], g: [7, -2, 2], k: '3,-4,2', j: '1,0,1', pl: '3,0,0:0',
      b: '3,1~3,0 3,3,-3~-1 1~2,0,1 1,0,-3~0 3,-4,2 3,-4,-3~1 5~7,-2,2 7,-2,-3~1 0,3,-3~0 9,0,-3~0', d: '0,3,0:dome 9,0,0:flag',
      m: [
        { t: 's', d: [0, 0, 1], n: 3, b: '3,0,0' },
        { t: 'r', a: 'z', p: [3, -2, 2], b: '3,-3~-1,2', h: [3.5, -1.5, 1.7] },
      ] },
    { n: T('Great machine', 'Grote machine'), par: 5, s: [3, 3, 0], g: [11, 5, 0], k: '3,-4,2 1,0,1', j: '11,0,0', pl: '3,0,0:0', w: '7,-2,2>12,2,0',
      tip: T('Everything at once. Take your time: the hint knows the way.', 'Alles tegelijk. Neem de tijd: de hint weet de weg.'),
      b: '3,1~3,0 3,3,-3~-1 1~2,0,1 1,0,-3~0 3,-4,2 3,-4,-3~1 5~7,-2,2 7,-2,-3~1 11,4~5,0 11,5,-3~-1 11,0,0 11,0,-3~-1 11,2,-3~-1 0,3,-3~0 13,-1,-3~0', d: '0,3,0:dome 13,-1,0:spire',
      m: [
        { t: 's', d: [0, 0, 1], n: 3, b: '3,0,0' },
        { t: 'r', a: 'z', p: [3, -2, 2], b: '3,-3~-1,2', h: [3.5, -1.5, 1.7], k: [2] },
        { t: 'r', a: 'z', p: [11, 2, 0], b: '11~12,2,0', s: 2 },
      ] },
  ];

  App.paradoxPaths = { cells, build, layout, neighbours, path, reach, platesNear, operate, solve, explore, posOf, movePt, moversOf, LEVELS };

  /* ---------- drawing ---------- */
  const W = 360, H = 440;
  const INK = '#231F2A';
  const WORLDS = [
    [T('I · Turning', 'I · Draaien'), 1],
    [T('II · Sliding', 'II · Schuiven'), 8],
    [T('III · Folding', 'III · Vouwen'), 15],
    [T('IV · Secrets', 'IV · Geheimen'), 22],
    [T('V · Machinery', 'V · Machinerie'), 27],
  ];
  const chapterOf = (n) => WORLDS.reduce((c, w, i) => (n >= w[1] ? i : c), 0);
  /* One palette per chapter: dawn, sea, dusk. sky top → bottom, haze (the mist the pillars fade into), the far and
     near towers on the horizon, the stone (top, left, right face) and the roofs of the little towers. */
  const SKIES = [
    { sky: ['#FFE9D2', '#F9C9B0', '#EFA99A'], haze: '#F6C3B2', sun: '#FFF4DF', far: '#F3C2AE', near: '#E9AB98',
      stone: ['#FFF7EC', '#F0D3B5', '#D2A98A'], roof: '#D9604B', leaf: '#7FAF6A', stars: false },
    { sky: ['#E4F6F0', '#B4DEDB', '#86BFC4'], haze: '#A9D3D3', sun: '#F7FFFC', far: '#A8D2D0', near: '#8DBDBF',
      stone: ['#F8F6EF', '#D3DFDA', '#A6BDBB'], roof: '#3F8E9B', leaf: '#5FA277', stars: false },
    { sky: ['#2E2A55', '#6B5C9E', '#C79BB8'], haze: '#9C82B5', sun: '#FFE9F1', far: '#7E6CA8', near: '#6A5895',
      stone: ['#F6F0FA', '#CFC3E3', '#9C8FC0'], roof: '#E58F65', leaf: '#6E9F86', stars: true },
    { sky: ['#E3F4DF', '#B5DDB4', '#7DB892'], haze: '#A6D2AE', sun: '#FBFFF2', far: '#9FCDA8', near: '#86B993',
      stone: ['#FBF8EE', '#DCDDC6', '#AEB89B'], roof: '#C2584E', leaf: '#4F9663', stars: false },
    { sky: ['#101B36', '#26386A', '#5A5F96'], haze: '#4A5486', sun: '#F4F1D8', far: '#2F3E70', near: '#26335F',
      stone: ['#F3F1EA', '#C9CCD9', '#9097B5'], roof: '#E2A54A', leaf: '#5E9C8A', stars: true, moon: true },
  ];
  const CRANK = ['#FFC27A', '#EE9850', '#C26F34'];
  const LEVER = ['#8FDCCF', '#58B5AA', '#3B8A82'];
  const PLATE = ['#E6D2FF', '#BB98EE', '#8C6BC8']; // parts moved by a pressure plate
  const PORTAL = ['#7FD3FF', '#FF8FC8', '#A6F07F']; // one colour per pair of doorways
  const GEM = ['#9BE7FF', '#4FB7E8', '#2B7FB8'];
  const BRASS = ['#FFE19A', '#E9B949', '#B98722'];

  const rgb = (c) => (c[0] === '#' ? [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)] : c.slice(4, -1).split(',').map(Number));
  const mixCache = new Map();
  /** a blended toward b by t, as a css colour (cached: the same few colours every frame). */
  function mix(a, b, t) {
    const k = a + b + Math.round(t * 50);
    let v = mixCache.get(k);
    if (!v) {
      const A = rgb(a), B2 = rgb(b), q = Math.round(t * 50) / 50;
      v = `rgb(${Math.round(A[0] + (B2[0] - A[0]) * q)},${Math.round(A[1] + (B2[1] - A[1]) * q)},${Math.round(A[2] + (B2[2] - A[2]) * q)})`;
      if (mixCache.size > 4000) mixCache.clear();
      mixCache.set(k, v);
    }
    return v;
  }
  /** A small seeded generator for the scenery only, so it never takes numbers from ctx.rng. */
  function scenery(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function poly(g, pts) {
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.closePath();
  }

  /** The sky, the sun and two rows of towers on the horizon, drawn once per level. */
  function paintBackdrop(g, pal, seed) {
    const R = scenery(seed);
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, pal.sky[0]);
    sky.addColorStop(0.55, pal.sky[1]);
    sky.addColorStop(1, pal.sky[2]);
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    if (pal.stars) {
      for (let i = 0; i < 70; i++) {
        const x = R() * W, y = R() * H * 0.5, r = 0.4 + R() * 1.1;
        g.fillStyle = `rgba(255,255,255,${0.25 + R() * 0.6 * (1 - y / (H * 0.5))})`;
        g.beginPath();
        g.arc(x, y, r, 0, Math.PI * 2);
        g.fill();
      }
    }
    const sx = W * (0.62 + R() * 0.22), sy = H * (0.12 + R() * 0.08);
    const halo = g.createRadialGradient(sx, sy, 8, sx, sy, 120);
    halo.addColorStop(0, 'rgba(255,255,255,.55)');
    halo.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = halo;
    g.fillRect(0, 0, W, H);
    g.fillStyle = pal.sun;
    g.globalAlpha = 0.9;
    g.save();
    if (pal.moon) { // a crescent: leave out a disc that bites the moon
      g.beginPath();
      g.rect(0, 0, W, H);
      g.arc(sx + 11, sy - 6, 23, 0, Math.PI * 2);
      g.clip('evenodd');
    }
    g.beginPath();
    g.arc(sx, sy, 26, 0, Math.PI * 2);
    g.fill();
    g.restore();
    g.globalAlpha = 1;
    // towers: a far row, faint, and a near row at the edges, each with a roof (dome, spire or battlement)
    const row = (n, base, hMin, hMax, col, edge) => {
      for (let i = 0; i < n; i++) {
        let x = edge ? (i % 2 ? W - 10 - R() * 70 : 10 + R() * 70) : (i + 0.15 + R() * 0.7) * (W / n);
        const w = 12 + R() * 22, hgt = hMin + R() * (hMax - hMin), top = base - hgt;
        x -= w / 2;
        g.fillStyle = col;
        g.fillRect(x, top, w, H - top);
        g.fillStyle = 'rgba(255,255,255,.14)';
        g.fillRect(x, top, w * 0.35, H - top);
        g.fillStyle = col;
        const kind = Math.floor(R() * 4);
        g.beginPath();
        if (kind === 0) g.arc(x + w / 2, top, w / 2, Math.PI, 0);
        else if (kind === 1) { g.moveTo(x - 1, top); g.lineTo(x + w / 2, top - w * (1.1 + R())); g.lineTo(x + w + 1, top); }
        else if (kind === 2) { for (let k = 0; k < 3; k++) g.rect(x + (k * w) / 2.5, top - 5, w / 5, 5); }
        else { g.rect(x + w * 0.3, top - w * 0.6, w * 0.4, w * 0.6); g.moveTo(x + w * 0.25, top - w * 0.6); g.lineTo(x + w / 2, top - w * 1.2); g.lineTo(x + w * 0.75, top - w * 0.6); }
        g.fill();
        // a few windows
        g.fillStyle = 'rgba(35,31,42,.12)';
        for (let k = 0; k < 3; k++) if (R() < 0.6) {
          const wy = top + 10 + k * 18;
          g.beginPath();
          g.arc(x + w / 2, wy, 2.4, Math.PI, 0);
          g.rect(x + w / 2 - 2.4, wy, 4.8, 5);
          g.fill();
        }
      }
    };
    row(9, H * 0.86, 50, 160, pal.far, false);
    row(4, H * 1.02, 90, 210, pal.near, true);
    // the mist at the bottom
    const mist = g.createLinearGradient(0, H * 0.5, 0, H);
    mist.addColorStop(0, 'rgba(255,255,255,0)');
    mist.addColorStop(1, mix(pal.haze, '#FFFFFF', 0.25));
    g.fillStyle = mist;
    g.fillRect(0, H * 0.5, W, H * 0.5);
  }

  const css = `
  .pp-wrap { position: relative; width: min(100%, 420px); border: 2px solid var(--ill-ink); border-radius: 16px; overflow: hidden;
    box-shadow: 0 4px 0 var(--ill-shadow); touch-action: manipulation; user-select: none; -webkit-user-select: none; }
  .pp-wrap canvas { display: block; width: 100%; height: auto; cursor: pointer; }
  .pp-mechs { display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; max-width: 420px; }
  .pp-mechs .btn { min-width: 92px; gap: 6px; }
  .pp-mechs .btn .pp-no { font-weight: 800; opacity: .7; }
  .pp-mechs .btn .pp-link { opacity: .7; }
  .pp-mechs .btn.sel { outline: 3px solid var(--accent); outline-offset: 2px; }
  .pp-mechs .btn.no { animation: pp-shake .3s; }
  .pp-msg { font-size: 13px; color: var(--muted); text-align: center; max-width: 420px; min-height: 1.4em; margin: 0; }
  @keyframes pp-shake { 25% { transform: translateX(-4px); } 75% { transform: translateX(4px); } }
  @media (prefers-reduced-motion: reduce) { .pp-mechs .btn.no { animation: none; } }
  `;

  const ROT_ICON = '<path d="M19 12a7 7 0 1 1-2.05-4.95"/><path d="M19 4v4h-4"/>';
  const SLIDE_ICON = '<path d="M4 12h16"/><path d="M8 8l-4 4 4 4"/><path d="M16 8l4 4-4 4"/>';

  App.register({
    id: 'paradox-paths',
    name: T('Paradox Paths', 'Paradoxpaden'),
    cat: 'puzzle',
    by: 'IAMichan',
    added: '2026-12-18',
    changes: [{ by: 'IAMichan', date: '2026-12-19', what: T('Two new chapters with keys, doorways, pressure plates, lifts and chained handles, ten new levels and a hidden shard in every level.', 'Twee nieuwe hoofdstukken met sleutels, doorgangen, drukplaten, liften en gekoppelde hendels, tien nieuwe levels en een verstopte scherf in elk level.') }],
    desc: T(
      'Turn and slide an impossible building until the paths line up: what looks connected, is.',
      'Draai en schuif aan een onmogelijk gebouw tot de paden aansluiten: wat verbonden lijkt, is het ook.'
    ),
    tags: 'isometric illusion impossible architecture escher optical rotate slide puzzle levels keys portals pressure plates gezichtsbedrog onmogelijk draaien schuiven sleutels portalen drukplaten monument valley',
    badge: T('New', 'Nieuw'),
    score: { unit: 'moves', better: 'min' },
    undo: true,
    hints: true,
    icon: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5"/><path d="M12 12v9"/>',
    art: (function () {
      const O = `stroke="${INK}" stroke-width="2" stroke-linejoin="round"`;
      // three blocks in an impossible L, with a little traveller on top
      const cube = (x, y, top, l, r) =>
        `<path d="M${x} ${y}l7 -4 7 4 -7 4z" fill="${top}" ${O}/>` +
        `<path d="M${x} ${y}l7 4v8l-7 -4z" fill="${l}" ${O}/>` +
        `<path d="M${x + 7} ${y + 4}l7 -4v8l-7 4z" fill="${r}" ${O}/>`;
      return (
        `<rect x="1" y="1" width="46" height="46" rx="11" fill="#3A78C9" ${O}/>` +
        `<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/>` +
        `<ellipse cx="24" cy="41.5" rx="15" ry="2.6" fill="rgba(35,31,42,.24)"/>` +
        cube(24, 14, '#FFF6EA', '#EBCDAF', '#CDA587') +
        cube(17, 18, '#FFF6EA', '#EBCDAF', '#CDA587') +
        cube(10, 22, '#FFF6EA', '#EBCDAF', '#CDA587') +
        cube(17, 26, '#F6B26B', '#DE8B45', '#B96B2F') +
        cube(24, 30, '#F6B26B', '#DE8B45', '#B96B2F') +
        `<path d="M30 8.5a2.5 2.5 0 0 1 2.5-2.5h0a2.5 2.5 0 0 1 2.5 2.5V14h-5z" fill="#F2C641" ${O}/>` +
        `<ellipse cx="17" cy="16.5" rx="2.6" ry="3.4" fill="#E4584B" ${O}/>` +
        `<circle cx="17" cy="11.6" r="2.2" fill="#FFF6EA" ${O}/>`
      );
    })(),
    help: T(
      `<p>Lead the traveller to the <b>golden gate</b>. Tap a tile to walk there.</p>
      <ul>
        <li>In this world, <b>what looks connected is connected</b>: if two tiles touch on screen, you can walk from one to the other, even when one is far behind or high above the other.</li>
        <li><b>Cranks</b> (round arrow) turn a part of the building a quarter turn. <b>Levers</b> (two arrows) slide a part to its next stop. Use the buttons under the picture or tap the handle in the picture.</li>
        <li>If you stand on a part that moves, you move along.</li>
        <li>A <b>key</b> floats above some tiles: a locked gate opens once you have picked up every key.</li>
        <li><b>Doorways</b> come in pairs of the same colour. Step into one and you come out of the other, as long as both can be seen.</li>
        <li>A <b>pressure plate</b> (purple) moves the purple parts when you step on it. You never walk across a plate by accident: tap it to step on.</li>
        <li>Some handles have a <b>chain</b>: they move a second part of the same colour at the same time.</li>
        <li><b>Shards</b> are hidden in every level. You don't need them for the gate, but can you find them all?</li>
        <li>Every turn, slide or plate counts as a move. Fewest moves gives three stars.</li>
      </ul>`,
      `<p>Breng de reiziger naar de <b>gouden poort</b>. Tik op een tegel om erheen te lopen.</p>
      <ul>
        <li>In deze wereld is <b>wat verbonden lijkt ook verbonden</b>: raken twee tegels elkaar op het scherm, dan kun je van de ene naar de andere lopen, ook als de een ver achter of hoog boven de ander ligt.</li>
        <li><b>Slingers</b> (rond pijltje) draaien een deel van het gebouw een kwartslag. <b>Hendels</b> (twee pijltjes) schuiven een deel naar de volgende stand. Gebruik de knoppen onder het plaatje of tik op de hendel in het plaatje.</li>
        <li>Sta je op een deel dat beweegt, dan beweeg je mee.</li>
        <li>Boven sommige tegels zweeft een <b>sleutel</b>: een gesloten poort gaat open zodra je alle sleutels hebt opgepakt.</li>
        <li><b>Doorgangen</b> horen in paren van dezelfde kleur bij elkaar. Stap je in de een, dan kom je uit de ander, zolang je ze allebei kunt zien.</li>
        <li>Een <b>drukplaat</b> (paars) beweegt de paarse delen als je erop stapt. Je loopt nooit per ongeluk over een plaat: tik erop om erop te stappen.</li>
        <li>Sommige hendels hebben een <b>ketting</b>: die bewegen tegelijk een tweede deel van dezelfde kleur.</li>
        <li>In elk level liggen <b>scherven</b> verstopt. Je hebt ze niet nodig voor de poort, maar vind jij ze allemaal?</li>
        <li>Elke draai, schuif of drukplaat telt als zet. Met de minste zetten krijg je drie sterren.</li>
      </ul>`
    ),
    credits: T('Inspired by the impossible architecture puzzles of Monument Valley and the drawings of M. C. Escher.', 'Geïnspireerd door de onmogelijke bouwwerken van Monument Valley en de tekeningen van M. C. Escher.'),
    controls: [
      { keys: 'Arrows', pad: 'dpad', touch: T('Tap a tile', 'Tik op een tegel'), do: T('Walk', 'Lopen') },
      { keys: ['1', '2', '3'], touch: T('Tap a handle or button', 'Tik op een hendel of knop'), do: T('Turn or slide that part', 'Dat deel draaien of schuiven') },
      { keys: 'Tab', pad: 'X', do: T('Choose a handle', 'Kies een hendel') },
      { keys: ['Space', 'Enter'], pad: 'A', do: T('Use the chosen handle', 'Gekozen hendel gebruiken') },
      { keys: 'W', touch: T('Tap the doorway you stand on', 'Tik op de doorgang waar je op staat'), do: T('Step through a doorway', 'Door een doorgang stappen') },
    ],
    tune: [
      { key: 'turn', name: T('Animation speed', 'Animatiesnelheid'), min: 0.5, max: 2.5, step: 0.1, def: 1, feel: true, fmt: (v) => Math.round(v * 100) + '%' },
      { key: 'walk', name: T('Walking speed', 'Loopsnelheid'), min: 0.5, max: 3, step: 0.1, def: 1, fmt: (v) => Math.round(v * 100) + '%' },
    ],
    levels: {
      count: LEVELS.length,
      endless: false, // hand-made levels: no endless ones
      worlds: WORLDS,
      get(n) {
        const L = LEVELS[n - 1];
        return {
          options: { stage: n },
          goal: T(`Reach the gate in ${L.par} ${L.par === 1 ? 'move' : 'moves'}`, `Bereik de poort in ${L.par} ${L.par === 1 ? 'zet' : 'zetten'}`),
          stars: (r) => (!r.win ? 0 : r.score <= L.par ? 3 : r.score <= L.par + 2 ? 2 : 1),
        };
      },
    },
    achievements: [
      { id: 'clean', name: T('Clear sight', 'Helder zicht'), desc: T('Reach a gate in the fewest moves without a hint.', 'Bereik een poort in de minste zetten zonder hint.'), icon: 'starFill',
        test: (e) => e.win && e.data && e.data.par != null && e.score <= e.data.par && !e.hints },
      { id: 'finale', name: T('Great machine', 'Grote machine'), desc: T('Finish the last level.', 'Speel het laatste level uit.'), icon: 'crown',
        test: (e) => e.win && e.mode === 'level' && e.level === LEVELS.length },
      { id: 'shards', name: T('Shard seeker', 'Scherfzoeker'), desc: T('Find every shard in a level and reach the gate.', 'Vind alle scherven in een level en bereik de poort.'), icon: 'gem',
        test: (e) => e.win && e.data && e.data.gemsTotal > 0 && e.data.gems === e.data.gemsTotal },
      { id: 'warp', name: T('Through the looking door', 'Door de spiegeldeur'), desc: T('Step through a doorway.', 'Stap door een doorgang.'), icon: 'sparkle',
        test: (e) => e.data && e.data.warps > 0 },
    ],
    tutorial: {
      options: { stage: 1 },
      steps: [
        { target: '.pp-wrap', text: T('Lead the traveller to the golden gate. The bridge is turned the wrong way.', 'Breng de reiziger naar de gouden poort. De brug staat verkeerd.') },
        { target: '.pp-mechs .btn', waitFor: 'turn', text: T('Tap the crank to turn the bridge a quarter turn.', 'Tik op de slinger om de brug een kwartslag te draaien.') },
        { target: '.pp-wrap', waitFor: 'walk', text: T('Now tap the gate to walk there.', 'Tik nu op de poort om erheen te lopen.') },
      ],
    },
    css,

    mount(root, ctx) {
      const { h } = ctx;
      const fixed = ctx.locked && ctx.session.options && 'stage' in ctx.session.options;
      const stage = Math.max(1, Math.min(LEVELS.length, fixed ? +ctx.option('stage', 1) : 1 + ctx.rand(LEVELS.length)));
      if (!fixed) ctx.option('stage', stage); // so a duel or race records the level
      const L = LEVELS[stage - 1];
      const B = build(L);
      const pal = SKIES[chapterOf(stage)];
      const calm = App.reducedMotion();
      const R = scenery(stage * 7919 + 13);
      const chapterName = String(WORLDS[chapterOf(stage)][0]).replace(/^[IV]+ · /, '');
      const t0 = performance.now();
      const ALL = (1 << B.keys.length) - 1;
      const GEMS = (1 << B.gems.length) - 1;
      const keyNo = new Map(B.keys.map((b, i) => [b, i]));
      const gemNo = new Map(B.gems.map((b, i) => [b, i]));
      const pairOf = new Map();
      B.portals.forEach(([a, b], i) => { pairOf.set(a, i); pairOf.set(b, i); });
      // what moves a group decides its colour: a crank (orange), a lever (teal) or a plate (purple)
      const driver = B.groups.map(() => null);
      for (const g of B.handles) for (const m of moversOf(B, g)) driver[m] = driver[m] || B.groups[g].t;
      for (const g of B.plates.values()) for (const m of moversOf(B, g)) driver[m] = driver[m] || 'p';
      const colOf = (g) => (driver[g] === 'r' ? CRANK : driver[g] === 's' ? LEVER : driver[g] === 'p' ? PLATE : B.groups[g].t === 'r' ? CRANK : LEVER);

      /* state */
      let gs = B.gs0.slice();
      let p = B.start;
      let moves = 0;
      let hints = 0;
      let have = 0; // keys picked up, a bit each
      let gems = 0; // shards found, a bit each
      let warps = 0;
      let done = false;
      let sel = 0; // which handle the keyboard has chosen (an index into B.handles)
      const undo = [];
      const saved = ctx.load();
      if (saved && (saved.v === 1 || saved.v === 2) && saved.stage === stage && Array.isArray(saved.gs) && saved.gs.length === gs.length && B.blocks[saved.p]) {
        gs = saved.gs.slice();
        p = saved.p;
        moves = saved.moves | 0;
        have = (saved.have | 0) & ALL;
        gems = (saved.gems | 0) & GEMS;
      }
      let Lay = layout(B, gs);
      let anim = null; // { g, mv, t, dur, from } while parts move (g: the handle or plate's group, mv: every group that moves)
      let walk = null; // { path, i, t } while walking
      let intro = calm ? 1 : 0; // the blocks rise into place
      let winT = -1; // the traveller goes through the gate
      let face = 1; // which way the traveller looks
      const ripples = []; // { i, t, ok }: a tap on a tile
      let trail = null; // { path, t }: the footsteps of the walk that was just chosen
      let hintMark = null; // { kind: 'tile' | 'knob', i, t }
      let kbd = false; // the keyboard is in use: show which handle is chosen
      let unlockT = -1; // when the gate opened
      const parts = []; // particles: { x, y, vx, vy, life, max, col, r, grav, star }
      const flyers = []; // a key or shard that was picked up, flying up and away: { kind, x, y, t }

      /* UI */
      const items = [
        { key: 'l', label: T('Level', 'Level'), value: stage + ' · ' + L.n },
        { key: 'm', label: T('Moves', 'Zetten'), value: moves, hl: true },
        { key: 'p', label: T('Par', 'Doel'), value: L.par },
      ];
      if (B.keys.length) items.push({ key: 'k', label: T('Keys', 'Sleutels'), value: '0/' + B.keys.length });
      if (B.gems.length) items.push({ key: 'j', label: T('Shards', 'Scherven'), value: '0/' + B.gems.length });
      const bar = ctx.bar(items);
      root.appendChild(bar);
      const cv = ctx.canvas(W, H);
      const g = cv.g;
      cv.wrap.classList.add('pp-wrap');
      cv.cv.setAttribute('role', 'img');
      cv.cv.setAttribute('aria-label', T('An impossible building of stone blocks with a small traveller and a golden gate.', 'Een onmogelijk bouwwerk van stenen blokken met een kleine reiziger en een gouden poort.'));
      const mechs = h('div', { class: 'pp-mechs' });
      const LINK_ICON = '<path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1"/><path d="M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1"/>';
      const btns = B.handles.map((gi, hi) => {
        const G = B.groups[gi];
        const b = h('button', { class: 'btn sm pp-mech', type: 'button', onclick: () => { sel = hi; use(gi); } });
        b.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${G.t === 'r' ? ROT_ICON : SLIDE_ICON}</svg>`;
        b.append(h('span', null, G.t === 'r' ? T('Crank', 'Slinger') : T('Lever', 'Hendel')), ' ', h('span', { class: 'pp-no' }, String(hi + 1)));
        if (G.k.length) {
          const s = h('span', { class: 'pp-link' });
          s.innerHTML = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">${LINK_ICON}</svg>`;
          b.append(s);
          b.title = T('Also moves a linked part', 'Beweegt ook een gekoppeld deel');
        }
        mechs.appendChild(b);
        return b;
      });
      const msg = h('p', { class: 'pp-msg', role: 'status', 'aria-live': 'polite' }, '');
      root.append(mechs, msg);
      const say = (t) => { msg.textContent = t; };
      say(L.tip || (B.handles.length ? T('Tap a tile to walk. Use the handles to change the building.', 'Tik op een tegel om te lopen. Verander het gebouw met de hendels.') : T('Tap a tile to walk.', 'Tik op een tegel om te lopen.')));

      /* camera: fit every state of every part */
      let scale = 30, ox = W / 2, oy = H / 2;
      (function fit() {
        let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
        const look = (q) => {
          for (const c of [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]]) {
            const X = q[0] + c[0] - (q[1] + c[1]);
            const Y = (q[0] + c[0] + q[1] + c[1]) / 2 - (q[2] + c[2]);
            x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y);
          }
        };
        const combos = [];
        const walkC = (i, acc) => {
          if (combos.length > 300) return;
          if (i === B.groups.length) { combos.push(acc.slice()); return; }
          for (let s = 0; s < B.groups[i].n; s++) { acc.push(s); walkC(i + 1, acc); acc.pop(); }
        };
        walkC(0, []);
        for (const c of combos) B.blocks.forEach((_, i) => look(posOf(B, c, i)));
        y0 -= 1.5; // room for the traveller, the gate and the decorations
        scale = Math.min(34, (W - 44) / (x1 - x0), (H - 56) / (y1 - y0));
        ox = W / 2 - ((x0 + x1) / 2) * scale;
        oy = H / 2 - ((y0 + y1) / 2) * scale + 8;
      })();
      const scr = (q) => [ox + (q[0] - q[1]) * scale, oy + ((q[0] + q[1]) / 2 - q[2]) * scale];
      const topC = (q) => scr([q[0] + 0.5, q[1] + 0.5, q[2] + 1]);
      // the level of the paths: blocks below it fade into the mist
      const walkZ = Math.min(...[...Lay.tile.keys()].map((i) => Lay.pos[i][2]));
      const fogOf = (z) => Math.max(0, Math.min(0.86, (walkZ - z - 0.4) / 3.4));

      /* the backdrop, painted once */
      const dpr = cv.cv.width / W;
      const back = document.createElement('canvas');
      back.width = cv.cv.width;
      back.height = cv.cv.height;
      const bg = back.getContext('2d');
      bg.setTransform(dpr, 0, 0, dpr, 0, 0);
      paintBackdrop(bg, pal, stage * 104729);
      const clouds = Array.from({ length: 5 }, () => ({ x: R() * (W + 120) - 60, y: 30 + R() * H * 0.45, s: 0.6 + R() * 0.8, v: 2 + R() * 5 }));
      const motes = Array.from({ length: 22 }, () => ({ x: R() * W, y: R() * H, r: 0.8 + R() * 1.6, v: 4 + R() * 9, ph: R() * 6.28 }));
      // a start for each block's rise into place, nearest last
      const rise = B.blocks.map((b) => (b.p[0] + b.p[1] + b.p[2]) * 0.035 + R() * 0.12);
      const riseMax = Math.max(...rise) + 0.5;

      /* where things are right now (with a part partly moved) */
      const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
      const easeOut = (t) => 1 - (1 - t) ** 3;
      const nowPos = (i) => (anim ? posOf(B, anim.from, i, anim.mv, ease(anim.t)) : Lay.pos[i]);
      const riseOf = (i) => {
        if (intro >= 1) return [0, 1];
        const t = Math.max(0, Math.min(1, (intro * riseMax - rise[i]) / 0.5));
        return [(1 - easeOut(t)) * 140, Math.min(1, t * 2.5)];
      };
      const handleAt = (i) => {
        const G = B.groups[i];
        return scr(anim && anim.mv.has(i) ? movePt(B, anim.from, i, G.h, ease(anim.t)) : movePt(B, gs, i, G.h, 0));
      };
      /** A step through a doorway: two tiles that are partners and do not touch on screen. */
      const isWarp = (a, b) => {
        if (B.partner.get(a) !== b) return false;
        const ka = Lay.tile.get(a), kb = Lay.tile.get(b);
        if (ka == null || kb == null) return true;
        const [u0, w0] = keyUW(ka), [u1, w1] = keyUW(kb);
        return !(Math.abs(u1 - u0) === 1 && Math.abs(w1 - w0) === 1);
      };
      /** [x, y, block, size]: size shrinks to nothing and grows back while stepping through a doorway. */
      const travellerXY = () => {
        if (walk) {
          const ia = walk.path[walk.i], ib = walk.path[Math.min(walk.i + 1, walk.path.length - 1)];
          const a = topC(Lay.pos[ia]);
          const b = topC(Lay.pos[ib]);
          const t = walk.t;
          if (ia !== ib && isWarp(ia, ib)) return t < 0.5 ? [a[0], a[1], ia, 1 - 2 * t] : [b[0], b[1], ib, 2 * t - 1];
          return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, t < 0.5 ? ia : ib, 1];
        }
        const q = topC(nowPos(p));
        const [dy] = riseOf(p);
        return [q[0], q[1] + dy, p, 1];
      };

      /* particles */
      function burst(x, y, cols, n, speed, opts) {
        if (calm) return;
        const o = opts || {};
        for (let k = 0; k < n; k++) {
          const a = o.up ? -Math.PI / 2 + (Math.random() - 0.5) * (o.spread || 2.4) : Math.random() * Math.PI * 2;
          const v = speed * (0.4 + Math.random() * 0.8);
          const life = (o.life || 0.9) * (0.6 + Math.random() * 0.6);
          parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, max: life, col: cols[k % cols.length], r: (o.r || 2.2) * (0.6 + Math.random() * 0.8), grav: o.grav == null ? 120 : o.grav, star: !!o.star });
        }
        if (parts.length > 400) parts.splice(0, parts.length - 400);
      }
      function drawParts(dt) {
        for (let k = parts.length - 1; k >= 0; k--) {
          const q = parts[k];
          q.life -= dt;
          if (q.life <= 0) { parts.splice(k, 1); continue; }
          q.vy += q.grav * dt;
          q.x += q.vx * dt;
          q.y += q.vy * dt;
          const a = Math.min(1, q.life / q.max * 1.6);
          g.globalAlpha = a;
          g.fillStyle = q.col;
          if (q.star) {
            const r = q.r * 1.6;
            g.beginPath();
            g.moveTo(q.x, q.y - r); g.lineTo(q.x + r * 0.3, q.y - r * 0.3); g.lineTo(q.x + r, q.y); g.lineTo(q.x + r * 0.3, q.y + r * 0.3);
            g.lineTo(q.x, q.y + r); g.lineTo(q.x - r * 0.3, q.y + r * 0.3); g.lineTo(q.x - r, q.y); g.lineTo(q.x - r * 0.3, q.y - r * 0.3);
            g.closePath();
            g.fill();
          } else {
            g.beginPath();
            g.arc(q.x, q.y, q.r, 0, Math.PI * 2);
            g.fill();
          }
        }
        g.globalAlpha = 1;
      }

      /* drawing */
      function drawCube(q, i, dy, alpha) {
        const b = B.blocks[i];
        const G = b.g >= 0 ? B.groups[b.g] : null;
        const col = G ? colOf(b.g) : pal.stone;
        const fog = G ? fogOf(q[2]) * 0.5 : fogOf(q[2]);
        const [x, y, z] = q;
        const P = (ax, ay, az) => { const s = scr([x + ax, y + ay, z + az]); s[1] += dy; return s; };
        const t0 = P(0, 0, 1), t1 = P(1, 0, 1), t2 = P(1, 1, 1), t3 = P(0, 1, 1), b1 = P(1, 0, 0), b2 = P(1, 1, 0), b3 = P(0, 1, 0);
        g.globalAlpha = alpha;
        g.lineWidth = 1;
        g.strokeStyle = `rgba(35,31,42,${0.42 * (1 - fog)})`;
        // left face (+y), with light from the top
        let gr = g.createLinearGradient(0, t3[1], 0, b3[1] + scale * 0.5);
        gr.addColorStop(0, mix(col[1], pal.haze, fog));
        gr.addColorStop(1, mix(mix(col[1], col[2], 0.45), pal.haze, Math.min(0.95, fog + 0.06)));
        poly(g, [t3, t2, b2, b3]);
        g.fillStyle = gr;
        g.fill();
        g.stroke();
        // right face (+x)
        gr = g.createLinearGradient(0, t1[1], 0, b1[1] + scale * 0.5);
        gr.addColorStop(0, mix(col[2], pal.haze, fog));
        gr.addColorStop(1, mix(mix(col[2], INK, 0.18), pal.haze, Math.min(0.95, fog + 0.06)));
        poly(g, [t1, t2, b2, b1]);
        g.fillStyle = gr;
        g.fill();
        g.stroke();
        // top, with a paving stone inset
        poly(g, [t0, t1, t2, t3]);
        g.fillStyle = mix(col[0], pal.haze, fog);
        g.fill();
        g.stroke();
        const c = [(t0[0] + t2[0]) / 2, (t0[1] + t2[1]) / 2];
        const k = 0.74;
        poly(g, [t0, t1, t2, t3].map((v) => [c[0] + (v[0] - c[0]) * k, c[1] + (v[1] - c[1]) * k]));
        g.fillStyle = mix(G ? mix(col[0], '#FFFFFF', 0.3) : mix(col[0], col[1], 0.22), pal.haze, fog);
        g.fill();
        // a bright edge where the top meets the faces
        g.strokeStyle = `rgba(255,255,255,${0.6 * (1 - fog)})`;
        g.lineWidth = 1.2;
        g.beginPath();
        g.moveTo(t3[0], t3[1] - 0.6);
        g.lineTo(t2[0], t2[1] - 0.6);
        g.lineTo(t1[0], t1[1] - 0.6);
        g.stroke();
        // marks on moving parts, so they don't rely on colour: a ring on a crank's, two lines on a lever's
        if (G && !B.plates.has(i) && !B.partner.has(i)) {
          g.strokeStyle = 'rgba(35,31,42,.38)';
          g.lineWidth = 1.4;
          g.beginPath();
          if (G.t === 'r') g.ellipse(c[0], c[1], scale * 0.2, scale * 0.1, 0, 0, Math.PI * 2);
          else {
            g.moveTo(c[0] - scale * 0.18, c[1] - scale * 0.045); g.lineTo(c[0] + scale * 0.18, c[1] - scale * 0.045);
            g.moveTo(c[0] - scale * 0.18, c[1] + scale * 0.055); g.lineTo(c[0] + scale * 0.18, c[1] + scale * 0.055);
          }
          g.stroke();
        }
        if (B.plates.has(i)) drawPlate(c, i);
        if (B.partner.has(i)) drawPortal(c, i);
        const d = B.deco.get(i);
        if (d) drawDeco(d, c, fog);
        if (i === B.goal) drawGate(c);
        if (keyNo.has(i) && !(have & (1 << keyNo.get(i)))) drawKey(c[0], c[1] - scale * 0.75, 1);
        if (gemNo.has(i) && !(gems & (1 << gemNo.get(i)))) drawGem(c[0], c[1] - scale * 0.6, 1, gemNo.get(i));
        g.globalAlpha = 1;
      }

      function drawPlate(c, i) {
        const [cx, cy] = c;
        const on = p === i && !walk;
        const rx = scale * 0.32, ry = scale * 0.16, depth = on ? 0.6 : 2.6;
        g.save();
        g.fillStyle = PLATE[2];
        g.beginPath();
        g.ellipse(cx, cy + 1, rx, ry, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = on ? PLATE[1] : PLATE[0];
        g.strokeStyle = INK;
        g.lineWidth = 1.2;
        g.beginPath();
        g.ellipse(cx, cy + 1 - depth, rx, ry, 0, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        // a dot in the middle, so it doesn't rely on colour
        g.fillStyle = 'rgba(35,31,42,.45)';
        g.beginPath();
        g.ellipse(cx, cy + 1 - depth, rx * 0.3, ry * 0.3, 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }

      function drawPortal(c, i) {
        const [cx, cy] = c;
        const t = performance.now() / 1000;
        const col = PORTAL[pairOf.get(i) % PORTAL.length];
        const live = Lay.tile.has(i) && Lay.tile.has(B.partner.get(i));
        const w = scale * 0.3, hh = scale * 0.95;
        g.save();
        g.globalAlpha *= live ? 1 : 0.55;
        // a glow on the floor
        let gr = g.createRadialGradient(cx, cy, 1, cx, cy, scale * 0.6);
        gr.addColorStop(0, col);
        gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr;
        g.globalAlpha *= live ? 0.8 : 0.3;
        g.beginPath();
        g.ellipse(cx, cy, scale * 0.6, scale * 0.3, 0, 0, Math.PI * 2);
        g.fill();
        g.globalAlpha /= live ? 0.8 : 0.3;
        // a standing doorway: a frame in the pair's colour, with a swirl of light inside while it works
        const arch = (ww, top) => {
          g.beginPath();
          g.moveTo(cx - ww, cy);
          g.lineTo(cx - ww, cy - top + ww);
          g.arc(cx, cy - top + ww, ww, Math.PI, 0);
          g.lineTo(cx + ww, cy);
          g.closePath();
        };
        arch(w + 3, hh + 3);
        g.fillStyle = col;
        g.strokeStyle = INK;
        g.lineWidth = 1.4;
        g.fill();
        g.stroke();
        arch(w * 0.68, hh * 0.84);
        gr = g.createLinearGradient(0, cy - hh, 0, cy);
        gr.addColorStop(0, live ? '#FFFFFF' : mix(col, INK, 0.5));
        gr.addColorStop(1, live ? col : mix(col, INK, 0.65));
        g.fillStyle = gr;
        g.fill();
        g.lineWidth = 1;
        g.stroke();
        if (live) {
          g.save();
          arch(w * 0.68, hh * 0.84);
          g.clip();
          g.strokeStyle = 'rgba(255,255,255,.9)';
          g.lineWidth = 1.3;
          const spin = calm ? 0 : t * 2.6;
          const my = cy - hh * 0.4;
          for (let k = 0; k < 2; k++) {
            g.beginPath();
            for (let s = 0; s <= 14; s++) {
              const a = spin + k * Math.PI + s * 0.38, rr = (s / 14) * w * 0.65;
              const x = cx + Math.cos(a) * rr, y = my + Math.sin(a) * rr * 1.5;
              s ? g.lineTo(x, y) : g.moveTo(x, y);
            }
            g.stroke();
          }
          g.restore();
        }
        g.restore();
      }

      function drawKey(x, y, a) {
        const t = performance.now() / 1000;
        const bob = calm ? 0 : Math.sin(t * 2.6 + x) * 2.5;
        const s = (scale / 30) * 1.35;
        g.save();
        g.globalAlpha *= a;
        const gl = g.createRadialGradient(x, y + bob, 1, x, y + bob, 16 * s);
        gl.addColorStop(0, 'rgba(255,226,120,.6)');
        gl.addColorStop(1, 'rgba(255,226,120,0)');
        g.fillStyle = gl;
        g.beginPath();
        g.arc(x, y + bob, 16 * s, 0, Math.PI * 2);
        g.fill();
        g.translate(x, y + bob);
        g.rotate(calm ? -0.5 : -0.5 + Math.sin(t * 1.7) * 0.15);
        g.fillStyle = BRASS[1];
        g.strokeStyle = INK;
        g.lineWidth = 1;
        // the bow, the shaft and two teeth
        g.beginPath();
        g.arc(-6 * s, 0, 4.2 * s, 0, Math.PI * 2);
        g.moveTo(-2 * s, -1.4 * s);
        g.rect(-2 * s, -1.4 * s, 10 * s, 2.8 * s);
        g.rect(4 * s, 1.4 * s, 1.8 * s, 2.8 * s);
        g.rect(6.6 * s, 1.4 * s, 1.6 * s, 2 * s);
        g.fill();
        g.stroke();
        g.fillStyle = BRASS[0];
        g.beginPath();
        g.arc(-6 * s, 0, 1.8 * s, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        g.restore();
      }

      function drawGem(x, y, a, n) {
        const t = performance.now() / 1000;
        const bob = calm ? 0 : Math.sin(t * 2.2 + n * 1.7) * 2.2;
        const s = scale / 30;
        const w = 6.5 * s, hh = 10.5 * s, turn = calm ? 1 : Math.cos(t * 1.8 + n);
        g.save();
        g.globalAlpha *= a;
        const gl = g.createRadialGradient(x, y + bob, 1, x, y + bob, 14 * s);
        gl.addColorStop(0, 'rgba(160,230,255,.6)');
        gl.addColorStop(1, 'rgba(160,230,255,0)');
        g.fillStyle = gl;
        g.beginPath();
        g.arc(x, y + bob, 14 * s, 0, Math.PI * 2);
        g.fill();
        // a crystal that turns: its width follows the turn
        const ww = w * (0.35 + 0.65 * Math.abs(turn));
        poly(g, [[x, y + bob - hh], [x + ww, y + bob], [x, y + bob + hh * 0.8], [x - ww, y + bob]]);
        g.fillStyle = GEM[1];
        g.strokeStyle = INK;
        g.lineWidth = 1.2;
        g.fill();
        g.stroke();
        poly(g, [[x, y + bob - hh], [x, y + bob + hh * 0.8], [x - ww, y + bob]]);
        g.fillStyle = GEM[0];
        g.fill();
        g.fillStyle = 'rgba(255,255,255,.85)';
        g.beginPath();
        g.arc(x - ww * 0.35, y + bob - hh * 0.3, 1.2 * s, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }

      function drawDeco(kind, c, fog) {
        const s = scale / 30;
        const [x, y] = c;
        g.save();
        g.lineWidth = 1.2;
        g.strokeStyle = `rgba(35,31,42,${0.5 * (1 - fog)})`;
        const st = (k) => mix(pal.stone[k], pal.haze, fog);
        if (kind === 'tree') {
          g.fillStyle = mix('#8A6A4A', pal.haze, fog);
          g.fillRect(x - 1.5 * s, y - 9 * s, 3 * s, 9 * s);
          for (const [dx, dy, r] of [[0, -16, 8], [-5, -11, 6], [5, -11, 6]]) {
            g.beginPath();
            g.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2);
            g.fillStyle = mix(pal.leaf, pal.haze, fog);
            g.fill();
            g.stroke();
          }
          g.fillStyle = 'rgba(255,255,255,.3)';
          g.beginPath();
          g.arc(x - 2.5 * s, y - 19 * s, 3 * s, 0, Math.PI * 2);
          g.fill();
        } else if (kind === 'dome') {
          g.beginPath();
          g.moveTo(x - 11 * s, y);
          g.ellipse(x, y, 11 * s, 5.5 * s, 0, Math.PI, 0, true);
          g.lineTo(x + 11 * s, y - 2 * s);
          g.ellipse(x, y - 2 * s, 11 * s, 13 * s, 0, 0, Math.PI, true);
          g.closePath();
          const gr = g.createLinearGradient(x - 11 * s, 0, x + 11 * s, 0);
          gr.addColorStop(0, st(0));
          gr.addColorStop(1, st(2));
          g.fillStyle = gr;
          g.fill();
          g.stroke();
          g.beginPath();
          g.moveTo(x, y - 15 * s);
          g.lineTo(x, y - 21 * s);
          g.stroke();
          g.beginPath();
          g.arc(x, y - 22 * s, 2 * s, 0, Math.PI * 2);
          g.fillStyle = mix(BRASS[1], pal.haze, fog);
          g.fill();
        } else if (kind === 'spire') {
          poly(g, [[x - 6 * s, y - 2 * s], [x + 6 * s, y - 2 * s], [x + 6 * s, y - 18 * s], [x - 6 * s, y - 18 * s]]);
          const gr = g.createLinearGradient(x - 6 * s, 0, x + 6 * s, 0);
          gr.addColorStop(0, st(0));
          gr.addColorStop(1, st(2));
          g.fillStyle = gr;
          g.fill();
          g.stroke();
          g.beginPath();
          g.arc(x, y - 11 * s, 2.2 * s, Math.PI, 0);
          g.rect(x - 2.2 * s, y - 11 * s, 4.4 * s, 5 * s);
          g.fillStyle = `rgba(35,31,42,${0.45 * (1 - fog)})`;
          g.fill();
          poly(g, [[x - 8 * s, y - 18 * s], [x + 8 * s, y - 18 * s], [x, y - 34 * s]]);
          g.fillStyle = mix(pal.roof, pal.haze, fog);
          g.fill();
          g.stroke();
        } else if (kind === 'flag') {
          const t = performance.now() / 1000;
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x, y - 30 * s);
          g.stroke();
          const wv = calm ? 0 : Math.sin(t * 3) * 2 * s;
          g.beginPath();
          g.moveTo(x, y - 30 * s);
          g.quadraticCurveTo(x + 7 * s, y - 28 * s + wv, x + 15 * s, y - 25 * s + wv);
          g.quadraticCurveTo(x + 7 * s, y - 23 * s - wv, x, y - 21 * s);
          g.closePath();
          g.fillStyle = mix(pal.roof, pal.haze, fog);
          g.fill();
          g.stroke();
        } else if (kind === 'lamp') {
          const t = performance.now() / 1000;
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x, y - 22 * s);
          g.lineWidth = 2;
          g.stroke();
          const fl = calm ? 1 : 0.85 + 0.15 * Math.sin(t * 9 + x);
          const gl = g.createRadialGradient(x, y - 25 * s, 1, x, y - 25 * s, 18 * s);
          gl.addColorStop(0, `rgba(255,214,120,${0.7 * fl})`);
          gl.addColorStop(1, 'rgba(255,214,120,0)');
          g.fillStyle = gl;
          g.beginPath();
          g.arc(x, y - 25 * s, 18 * s, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = '#FFE39A';
          g.lineWidth = 1.2;
          g.beginPath();
          g.rect(x - 3.5 * s, y - 29 * s, 7 * s, 8 * s);
          g.fill();
          g.stroke();
        }
        g.restore();
      }

      function drawGate(c) {
        const [cx, cy] = c;
        const t = performance.now() / 1000;
        const locked = have !== ALL;
        const pulse = calm ? 0.5 : 0.5 + 0.5 * Math.sin(t * 2.2);
        const w = scale * 0.36, hh = scale * 1.1;
        const opened = unlockT >= 0 ? Math.min(1, (performance.now() - unlockT) / 700) : 1;
        g.save();
        // light on the floor and a beam up into the sky (dim while the gate is locked)
        const glow = locked ? 0.12 : 0.55 * opened;
        let gr = g.createRadialGradient(cx, cy, 2, cx, cy, scale * 0.9);
        gr.addColorStop(0, `rgba(255,226,140,${glow + 0.2 * pulse})`);
        gr.addColorStop(1, 'rgba(255,226,140,0)');
        g.fillStyle = gr;
        g.beginPath();
        g.ellipse(cx, cy, scale * 0.9, scale * 0.45, 0, 0, Math.PI * 2);
        g.fill();
        if (!locked) {
          const beam = winT >= 0 ? 0.35 + 0.65 * Math.min(1, winT * 1.5) : (0.16 + 0.08 * pulse) * opened;
          gr = g.createLinearGradient(0, cy - hh * 4, 0, cy);
          gr.addColorStop(0, 'rgba(255,240,190,0)');
          gr.addColorStop(1, `rgba(255,240,190,${beam})`);
          g.fillStyle = gr;
          const bw = w * (winT >= 0 ? 1 + winT * 1.6 : 0.85);
          poly(g, [[cx - bw, cy], [cx - bw * 0.6, cy - hh * 4], [cx + bw * 0.6, cy - hh * 4], [cx + bw, cy]]);
          g.fill();
        }
        // the arch
        const arch = (ww, top) => {
          g.beginPath();
          g.moveTo(cx - ww, cy);
          g.lineTo(cx - ww, cy - top + ww);
          g.arc(cx, cy - top + ww, ww, Math.PI, 0);
          g.lineTo(cx + ww, cy);
          g.closePath();
        };
        arch(w + 3, hh + 3);
        g.fillStyle = mix(pal.stone[1], '#FFFFFF', 0.2);
        g.strokeStyle = INK;
        g.lineWidth = 1.4;
        g.fill();
        g.stroke();
        arch(w * 0.62, hh * 0.86);
        gr = g.createLinearGradient(0, cy - hh, 0, cy);
        if (locked) {
          gr.addColorStop(0, '#8C8496');
          gr.addColorStop(1, '#5D566A');
        } else {
          gr.addColorStop(0, '#FFF8D8');
          gr.addColorStop(1, '#F2C641');
        }
        g.fillStyle = gr;
        g.fill();
        g.lineWidth = 1;
        g.stroke();
        if (locked) {
          // bars and a padlock with a keyhole
          g.strokeStyle = INK;
          g.lineWidth = 1.4;
          g.beginPath();
          for (const f of [-0.33, 0, 0.33]) { g.moveTo(cx + w * 0.62 * f * 1.6, cy - hh * 0.8); g.lineTo(cx + w * 0.62 * f * 1.6, cy); }
          g.stroke();
          const ly = cy - hh * 0.42;
          g.lineWidth = 1.6;
          g.beginPath();
          g.arc(cx, ly - 3, 3.2, Math.PI, 0);
          g.stroke();
          g.fillStyle = BRASS[1];
          g.beginPath();
          g.rect(cx - 4.5, ly - 3, 9, 7.5);
          g.fill();
          g.lineWidth = 1.2;
          g.stroke();
          g.fillStyle = INK;
          g.beginPath();
          g.arc(cx, ly, 1.2, 0, Math.PI * 2);
          g.fill();
        }
        // sparkles rising from the gate
        if (!calm && !locked) {
          for (let k = 0; k < 5; k++) {
            const ph = (t * 0.6 + k / 5) % 1;
            const sx = cx + Math.sin(k * 2.1 + t) * w * 0.8, sy = cy - ph * hh * 2.2;
            g.fillStyle = `rgba(255,236,170,${(1 - ph) * 0.9})`;
            g.beginPath();
            g.arc(sx, sy, 1.6 * (1 - ph) + 0.6, 0, Math.PI * 2);
            g.fill();
          }
        }
        g.restore();
      }

      function drawTraveller(x, y, alpha, lift, size) {
        const t = performance.now() / 1000;
        const bob = walk && !calm ? Math.abs(Math.sin(t * 13)) * scale * 0.07 : calm ? 0 : Math.sin(t * 2) * 0.4;
        const s = (scale / 30) * 1.3;
        g.save();
        g.globalAlpha = alpha;
        // lantern light
        const lx = x + 8 * s * face, ly = y - 8 * s - bob;
        const gl = g.createRadialGradient(lx, ly, 1, lx, ly, 30 * s);
        gl.addColorStop(0, 'rgba(255,214,120,.45)');
        gl.addColorStop(1, 'rgba(255,214,120,0)');
        g.fillStyle = gl;
        g.beginPath();
        g.arc(lx, ly, 30 * s, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = 'rgba(35,31,42,.28)';
        g.beginPath();
        g.ellipse(x, y, 7 * s * size, 3.4 * s * size, 0, 0, Math.PI * 2);
        g.fill();
        g.translate(x, y - bob - lift);
        g.scale(face * size, size);
        g.strokeStyle = INK;
        g.lineWidth = 1.5;
        g.lineJoin = 'round';
        // cloak with a hood
        g.beginPath();
        g.moveTo(-6.5 * s, 0);
        g.quadraticCurveTo(-7 * s, -12 * s, -4 * s, -19 * s);
        g.quadraticCurveTo(0, -26 * s, 4 * s, -19 * s);
        g.quadraticCurveTo(7 * s, -12 * s, 6.5 * s, 0);
        g.closePath();
        const cg = g.createLinearGradient(-7 * s, 0, 7 * s, 0);
        cg.addColorStop(0, '#F0705F');
        cg.addColorStop(1, '#C8453B');
        g.fillStyle = cg;
        g.fill();
        g.stroke();
        // face in the hood
        g.beginPath();
        g.ellipse(1 * s, -17 * s, 3.3 * s, 3.6 * s, 0, 0, Math.PI * 2);
        g.fillStyle = '#FFF3E2';
        g.fill();
        g.fillStyle = INK;
        g.beginPath();
        g.arc(2.6 * s, -17.4 * s, 0.75 * s, 0, Math.PI * 2);
        g.fill();
        // scarf
        g.beginPath();
        g.moveTo(-4.5 * s, -12 * s);
        g.quadraticCurveTo(0, -10 * s, 4.5 * s, -12 * s);
        g.lineTo(4.5 * s, -10 * s);
        g.quadraticCurveTo(0, -8 * s, -4.5 * s, -10 * s);
        g.closePath();
        g.fillStyle = '#F2C641';
        g.fill();
        g.lineWidth = 1;
        g.stroke();
        const sw = walk && !calm ? Math.sin(t * 13) * 1.5 * s : 0;
        g.beginPath();
        g.moveTo(-4 * s, -11 * s);
        g.quadraticCurveTo(-8 * s, -9 * s + sw, -10 * s, -5 * s + sw);
        g.lineWidth = 2.2 * s;
        g.strokeStyle = '#F2C641';
        g.stroke();
        // lantern on a stick
        g.strokeStyle = INK;
        g.lineWidth = 1.2;
        g.beginPath();
        g.moveTo(4 * s, -6 * s);
        g.lineTo(8 * s, -12 * s);
        g.stroke();
        g.beginPath();
        g.roundRect ? g.roundRect(5.8 * s, -10.5 * s, 4.4 * s, 5 * s, 1.2 * s) : g.rect(5.8 * s, -10.5 * s, 4.4 * s, 5 * s);
        g.fillStyle = '#FFE39A';
        g.fill();
        g.stroke();
        g.restore();
      }

      function drawKnob(i) {
        const G = B.groups[i];
        const hi = B.handles.indexOf(i);
        const [x, y] = handleAt(i);
        const r = 13;
        const a = (anim && anim.mv.has(i) ? anim.from[i] + ease(anim.t) : gs[i]) * (Math.PI / 2);
        g.save();
        g.fillStyle = 'rgba(35,31,42,.28)';
        g.beginPath();
        g.ellipse(x, y + 3, r, r * 0.9, 0, 0, Math.PI * 2);
        g.fill();
        // a brass wheel with spokes (crank) or a plate with a slot (lever)
        const gr = g.createRadialGradient(x - 4, y - 4, 2, x, y, r);
        gr.addColorStop(0, BRASS[0]);
        gr.addColorStop(1, BRASS[1]);
        g.fillStyle = gr;
        g.strokeStyle = INK;
        g.lineWidth = 1.8;
        g.beginPath();
        g.arc(x, y, r, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        g.strokeStyle = BRASS[2];
        g.lineWidth = 2.4;
        if (G.t === 'r') {
          g.beginPath();
          for (let k = 0; k < 4; k++) {
            const aa = a + (k * Math.PI) / 2 + 0.4;
            g.moveTo(x + Math.cos(aa) * 3, y + Math.sin(aa) * 3);
            g.lineTo(x + Math.cos(aa) * (r - 3), y + Math.sin(aa) * (r - 3));
          }
          g.stroke();
          g.beginPath();
          g.arc(x, y, r - 3, 0, Math.PI * 2);
          g.lineWidth = 1.4;
          g.stroke();
        } else {
          // the slide direction on screen
          const d = G.d;
          const dx = (d[0] - d[1]), dyy = (d[0] + d[1]) / 2 - d[2];
          const len = Math.hypot(dx, dyy) || 1;
          const ux = dx / len, uy = dyy / len;
          g.beginPath();
          g.moveTo(x - ux * (r - 4), y - uy * (r - 4));
          g.lineTo(x + ux * (r - 4), y + uy * (r - 4));
          g.stroke();
          const stop = (anim && anim.mv.has(i) ? anim.from[i] + ease(anim.t) * (anim.from[i] === G.n - 1 ? -anim.from[i] : 1) : gs[i]) / Math.max(1, G.n - 1);
          const kx = x + ux * (r - 5) * (stop * 2 - 1), ky = y + uy * (r - 5) * (stop * 2 - 1);
          g.fillStyle = '#FFF8E6';
          g.strokeStyle = INK;
          g.lineWidth = 1.4;
          g.beginPath();
          g.arc(kx, ky, 3.6, 0, Math.PI * 2);
          g.fill();
          g.stroke();
        }
        if (G.k.length) { // a chain: this handle also moves a linked part
          g.strokeStyle = INK;
          g.fillStyle = '#FFF8E6';
          g.lineWidth = 1.3;
          for (const [dx, dy] of [[-r * 0.95, r * 0.6], [-r * 0.6, r * 0.95]]) {
            g.beginPath();
            g.ellipse(x + dx, y + dy, 3.4, 2.2, -Math.PI / 4, 0, Math.PI * 2);
            g.fill();
            g.stroke();
          }
        }
        // the number, so a crank can be told apart without colour, and pressed with the keyboard
        g.fillStyle = INK;
        g.beginPath();
        g.arc(x + r * 0.78, y - r * 0.78, 6.5, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#FFFFFF';
        g.font = '800 9px system-ui, sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(String(hi + 1), x + r * 0.78, y - r * 0.78 + 0.5);
        if (sel === hi && kbd) {
          g.strokeStyle = INK;
          g.setLineDash([3, 3]);
          g.lineWidth = 1.5;
          g.beginPath();
          g.arc(x, y, r + 5, 0, Math.PI * 2);
          g.stroke();
        }
        g.restore();
      }

      function rhombus(i, grow, color, width) {
        const q = Lay.pos[i];
        const [cx, cy] = topC(q);
        g.save();
        g.strokeStyle = color;
        g.lineWidth = width;
        const k = grow;
        poly(g, [[cx, cy - (scale / 2) * k], [cx + scale * k, cy], [cx, cy + (scale / 2) * k], [cx - scale * k, cy]]);
        g.stroke();
        g.restore();
      }

      let last = performance.now();
      function draw(now) {
        const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
        last = now;
        g.drawImage(back, 0, 0, W, H);
        const t = now / 1000;
        // clouds drift behind the building
        g.fillStyle = pal.stars ? 'rgba(255,255,255,.16)' : 'rgba(255,255,255,.5)';
        for (const c of clouds) {
          const x = ((c.x + (calm ? 0 : t * c.v) + 60) % (W + 120)) - 60;
          g.beginPath();
          g.ellipse(x, c.y, 26 * c.s, 8 * c.s, 0, 0, Math.PI * 2);
          g.ellipse(x - 14 * c.s, c.y + 2, 16 * c.s, 6 * c.s, 0, 0, Math.PI * 2);
          g.ellipse(x + 12 * c.s, c.y - 4 * c.s, 15 * c.s, 8 * c.s, 0, 0, Math.PI * 2);
          g.fill();
        }
        // painter's order: nearer cubes (larger x + y + z) last; the traveller stands one cell above its block
        const order = B.blocks.map((_, i) => {
          const q = nowPos(i);
          return { d: q[0] + q[1] + q[2], q, i };
        });
        const tr = travellerXY();
        const tq = nowPos(tr[2]);
        order.push({ d: tq[0] + tq[1] + tq[2] + 1.5, man: true });
        order.sort((a, b) => a.d - b.d || (a.man ? 1 : 0) - (b.man ? 1 : 0));
        for (const it of order) {
          if (it.man) {
            const show = intro >= 1 ? 1 : Math.max(0, (intro - 0.75) / 0.25);
            const wa = winT >= 0 ? Math.max(0, 1 - winT * 1.4) : 1;
            if (show > 0 && wa > 0 && tr[3] > 0.02) drawTraveller(tr[0], tr[1], show * wa, winT >= 0 ? winT * scale * 0.8 : 0, tr[3]);
          } else {
            const [dy, al] = riseOf(it.i);
            if (al > 0) drawCube(it.q, it.i, dy, al);
          }
        }
        // footsteps of the chosen walk, taps and hints
        if (trail) {
          const a = Math.max(0, 1 - (now - trail.t) / 1400);
          if (a > 0) {
            g.fillStyle = `rgba(255,255,255,${0.85 * a})`;
            for (let k = 1; k < trail.path.length; k++) {
              const [x, y] = topC(Lay.pos[trail.path[k]]);
              g.beginPath();
              g.ellipse(x, y, 3, 1.6, 0, 0, Math.PI * 2);
              g.fill();
            }
          } else trail = null;
        }
        for (let k = ripples.length - 1; k >= 0; k--) {
          const rp = ripples[k];
          const e = (now - rp.t) / 450;
          if (e >= 1) { ripples.splice(k, 1); continue; }
          rhombus(rp.i, 0.35 + e * 0.5, rp.ok ? `rgba(255,255,255,${1 - e})` : `rgba(214,69,61,${1 - e})`, 2.5);
        }
        if (hintMark && now - hintMark.t < 3200 && hintMark.kind === 'tile') {
          const a = 0.5 + 0.5 * Math.sin((now - hintMark.t) / 150);
          rhombus(hintMark.i, 0.55, `rgba(35,31,42,${0.35 + 0.6 * a})`, 3);
        }
        if (intro >= 1) {
          for (const i of B.handles) {
            drawKnob(i);
            if (hintMark && hintMark.kind === 'knob' && hintMark.i === i && now - hintMark.t < 3200) {
              const [x, y] = handleAt(i);
              const a = 0.5 + 0.5 * Math.sin((now - hintMark.t) / 150);
              g.strokeStyle = `rgba(35,31,42,${0.35 + 0.6 * a})`;
              g.lineWidth = 3;
              g.beginPath();
              g.arc(x, y, 20, 0, Math.PI * 2);
              g.stroke();
            }
          }
        }
        // keys and shards that were just picked up fly up to the counter
        for (let k = flyers.length - 1; k >= 0; k--) {
          const f = flyers[k];
          const e = (now - f.t) / 800;
          if (e >= 1) { flyers.splice(k, 1); continue; }
          const y = f.y - easeOut(e) * 70;
          if (f.kind === 'key') drawKey(f.x, y, 1 - e);
          else drawGem(f.x, y, 1 - e, f.n);
        }
        drawParts(dt);
        // dust in the light, in front of everything
        if (!calm) {
          for (const m of motes) {
            const y = ((m.y - t * m.v) % (H + 20) + H + 20) % (H + 20) - 10;
            const x = m.x + Math.sin(t * 0.7 + m.ph) * 8;
            g.fillStyle = `rgba(255,255,255,${0.25 + 0.25 * Math.sin(t * 1.3 + m.ph)})`;
            g.beginPath();
            g.arc(x, y, m.r, 0, Math.PI * 2);
            g.fill();
          }
        }
        // the title card: chapter and level name, fading in and out at the start
        const tc = (now - t0) / 1000;
        if (tc < 3.2) {
          const a = calm ? (tc < 2.6 ? 1 : Math.max(0, (3.2 - tc) / 0.6)) : Math.min(1, tc / 0.6) * Math.min(1, Math.max(0, (3.2 - tc) / 0.8));
          g.save();
          g.globalAlpha = a;
          g.textAlign = 'center';
          g.textBaseline = 'alphabetic';
          g.fillStyle = pal.stars ? 'rgba(255,255,255,.9)' : 'rgba(35,31,42,.75)';
          g.font = '700 11px system-ui, sans-serif';
          g.fillText(chapterName.toUpperCase() + '  ·  ' + stage, W / 2, 34);
          g.font = '800 22px system-ui, sans-serif';
          g.fillStyle = pal.stars ? '#FFFFFF' : INK;
          g.fillText(L.n, W / 2, 60);
          g.restore();
        }
        // a soft vignette
        const vg = g.createRadialGradient(W / 2, H * 0.45, H * 0.35, W / 2, H * 0.5, H * 0.8);
        vg.addColorStop(0, 'rgba(35,31,42,0)');
        vg.addColorStop(1, 'rgba(35,31,42,.16)');
        g.fillStyle = vg;
        g.fillRect(0, 0, W, H);
      }

      /* actions */
      const busy = () => !!anim || !!walk || done || intro < 1;
      // keys and taps that come while something moves wait their turn, so no press is lost
      const queue = [];
      const later = (fn) => { if (!done && queue.length < 24) queue.push(fn); };
      const count = (m) => { let n = 0; for (; m; m &= m - 1) n++; return n; };
      const refresh = () => {
        bar.set('m', moves);
        if (B.keys.length) bar.set('k', count(have) + '/' + B.keys.length);
        if (B.gems.length) bar.set('j', count(gems) + '/' + B.gems.length);
        btns.forEach((b, i) => b.classList.toggle('sel', kbd && sel === i));
        ctx.canUndo(undo.length > 0 && !done);
      };
      const store = () => { if (!done) ctx.save({ v: 2, stage, gs, p, moves, have, gems }); };
      const snapshot = () => ({ gs: gs.slice(), p, moves, have, gems });
      /** Start moving group g (and its linked groups) to states n: a handle or a plate. */
      function startMove(gi, n, kind) {
        undo.push(snapshot());
        hintMark = null;
        const G = B.groups[gi];
        if (kind === 'plate') {
          ctx.tone(196, 0.12, 'square', 0.03);
          ctx.tone(294, 0.25, 'triangle', 0.04);
        } else {
          ctx.tone(G.t === 'r' ? 220 : 262, 0.18, 'triangle', 0.05);
          ctx.tone(G.t === 'r' ? 330 : 392, 0.22, 'sine', 0.035);
        }
        const mv = new Set(moversOf(B, gi));
        const slow = [...mv].some((m) => B.groups[m].t === 'r');
        anim = { g: gi, mv, t: 0, dur: ((slow ? 0.62 : 0.5) / ctx.tune('turn')) * (calm ? 0.3 : 1), from: gs.slice() };
        gs = n;
        moves++;
        refresh();
      }
      function use(i) {
        if (!B.groups[i] || !B.groups[i].h) return;
        if (busy()) { later(() => use(i)); return; }
        const n = operate(B, gs, i, p);
        if (!n) {
          ctx.sfx.bad();
          ctx.vibrate(30);
          const b = btns[B.handles.indexOf(i)];
          if (b) {
            b.classList.remove('no');
            void b.offsetWidth;
            b.classList.add('no');
          }
          say(T('That part is blocked: something is in the way.', 'Dat deel zit vast: er staat iets in de weg.'));
          return;
        }
        startMove(i, n, 'handle');
        ctx.tutorialStep('turn');
      }
      /** The traveller stepped on a plate. */
      function press(t) {
        const gi = B.plates.get(t);
        const n = operate(B, gs, gi, p);
        const [x, y] = topC(Lay.pos[t]);
        if (!n) {
          ctx.tone(150, 0.12, 'square', 0.03);
          say(T('The plate clicks, but the purple part is blocked.', 'De plaat klikt, maar het paarse deel zit vast.'));
          return;
        }
        burst(x, y, [PLATE[0], PLATE[1], '#FFFFFF'], 10, 50, { grav: 0, life: 0.5, r: 1.8 });
        ctx.vibrate(15);
        startMove(gi, n, 'plate');
      }
      function endAnim() {
        // a puff of dust under every block that moved
        if (!calm) {
          B.blocks.forEach((b, i) => {
            if (b.g < 0 || !anim.mv.has(b.g)) return;
            const q = posOf(B, gs, i);
            const [x, y] = scr([q[0] + 0.5, q[1] + 0.5, q[2]]);
            burst(x, y, ['rgba(255,255,255,.8)', mix(pal.haze, '#FFFFFF', 0.5)], 3, 22, { grav: -10, life: 0.6, r: 2.4 });
          });
        }
        anim = null;
        Lay = layout(B, gs);
        store();
        ctx.tone(523, 0.08, 'sine', 0.04);
        ctx.tone(784, 0.12, 'sine', 0.025);
        arrive(p);
        if (p === B.goal) atGate();
      }
      /** The traveller is on block i: pick up what lies there. */
      function arrive(i) {
        const [x, y] = topC(Lay.pos[i]);
        if (keyNo.has(i) && !(have & (1 << keyNo.get(i)))) {
          have |= 1 << keyNo.get(i);
          flyers.push({ kind: 'key', x, y: y - scale * 0.75, t: performance.now() });
          burst(x, y - scale * 0.75, [BRASS[0], BRASS[1], '#FFFFFF'], 16, 70, { star: true, life: 0.8 });
          ctx.vibrate(20);
          if (have === ALL) {
            unlockT = performance.now();
            [659, 880, 1175].forEach((f, k) => ctx.timeout(() => ctx.tone(f, 0.25, 'sine', 0.05), k * 90));
            const gp = topC(Lay.pos[B.goal]);
            burst(gp[0], gp[1] - scale * 0.5, [BRASS[0], '#FFFFFF', '#FFF2B0'], 26, 90, { star: true, up: true, life: 1 });
            say(B.keys.length > 1 ? T('Every key found: the gate is open!', 'Alle sleutels gevonden: de poort is open!') : T('The key opens the gate!', 'De sleutel opent de poort!'));
          } else {
            ctx.tone(880, 0.15, 'sine', 0.05);
            ctx.tone(1320, 0.2, 'sine', 0.03);
            const found = count(have), total = B.keys.length;
            say(T(`A key! ${found} of ${total}.`, `Een sleutel! ${found} van ${total}.`));
          }
          refresh();
        }
        if (gemNo.has(i) && !(gems & (1 << gemNo.get(i)))) {
          const n = gemNo.get(i);
          gems |= 1 << n;
          flyers.push({ kind: 'gem', n, x, y: y - scale * 0.6, t: performance.now() });
          burst(x, y - scale * 0.6, [GEM[0], GEM[1], '#FFFFFF'], 14, 65, { star: true, life: 0.7 });
          ctx.tone(1047, 0.1, 'sine', 0.04);
          ctx.timeout(() => ctx.tone(1568, 0.18, 'sine', 0.03), 70);
          const found = count(gems), total = B.gems.length;
          say(gems === GEMS ? T('Every shard in this level found!', 'Alle scherven in dit level gevonden!') : T(`A shard! ${found} of ${total}.`, `Een scherf! ${found} van ${total}.`));
          refresh();
        }
      }
      function atGate() {
        if (have === ALL) win();
        else say(B.keys.length > 1 ? T('The gate is locked. Find every key first.', 'De poort zit op slot. Vind eerst alle sleutels.') : T('The gate is locked. Find the key first.', 'De poort zit op slot. Vind eerst de sleutel.'));
      }
      function go(target) {
        if (busy()) { later(() => go(target)); return; }
        const route = path(Lay, p, target);
        ripples.push({ i: target, t: performance.now(), ok: !!route });
        if (!route) {
          ctx.sfx.bad();
          say(T("You can't get there from here. Yet.", 'Daar kun je vanaf hier niet komen. Nog niet.'));
          return;
        }
        if (route.length < 2) return;
        ctx.sfx.tap();
        hintMark = null;
        trail = { path: route, t: performance.now() };
        walk = { path: route, i: 0, t: 0 };
      }
      function step(dir) {
        if (busy()) { later(() => step(dir)); return; }
        const k = Lay.tile.get(p);
        if (k == null) return;
        const [u, w] = keyUW(k);
        const j = Lay.at.get(u + dir[0] + ':' + (w + dir[1]));
        if (j != null) go(j);
        else ctx.sfx.bad();
      }
      /** Through the doorway the traveller stands on (Enter on a doorway, or a tap on its partner). */
      function warpHere() {
        const j = B.partner.get(p);
        if (j == null || !Lay.tile.has(p) || !Lay.tile.has(j)) return false;
        go(j);
        return true;
      }
      function win() {
        if (done) return;
        done = true;
        ctx.canUndo(false);
        ctx.clearSave();
        say(T('Through the gate!', 'Door de poort!'));
        [523, 659, 784, 1047].forEach((f, k) => ctx.timeout(() => ctx.tone(f, 0.3, 'sine', 0.05), k * 110));
        winT = calm ? 1 : 0;
        const gp = topC(Lay.pos[B.goal]);
        burst(gp[0], gp[1] - scale * 0.4, [BRASS[0], BRASS[1], '#FFFFFF', pal.roof, GEM[0]], 46, 140, { up: true, spread: 1.6, star: true, life: 1.3, grav: 160 });
        const allGems = B.gems.length > 0 && gems === GEMS;
        const found = count(gems), total = B.gems.length;
        const shardText = allGems ? T('Every shard found!', 'Alle scherven gevonden!') : T(`Shards: ${found} of ${total}.`, `Scherven: ${found} van ${total}.`);
        ctx.timeout(() => ctx.finish({
          win: true,
          score: moves,
          options: { stage },
          data: { par: L.par, hints, gems: found, gemsTotal: total, warps },
          text: (moves <= L.par ? T('In the fewest moves possible.', 'In het kleinst mogelijke aantal zetten.') : T(`The fewest is ${L.par}.`, `Het kan in ${L.par}.`)) +
            (total ? ` ${shardText}` : ''),
        }), calm ? 250 : 1300);
      }

      ctx.onUndo(() => {
        if (busy() || !undo.length) return;
        queue.length = 0;
        const u = undo.pop();
        gs = u.gs;
        p = u.p;
        moves = u.moves;
        have = u.have;
        gems = u.gems;
        Lay = layout(B, gs);
        store();
        refresh();
      });
      ctx.onHint(() => {
        if (busy()) return false;
        const r = solve(B, gs, p, 30, have);
        if (!r) return false;
        hints++;
        const now = performance.now();
        const comp = reach(Lay, p);
        const keyHere = (need) => B.keys.find((k, i) => (need & (1 << i)) && !(have & (1 << i)) && comp.has(k));
        const op = r.ops[0];
        const k = keyHere(op ? op.have : ALL);
        if (k != null) {
          hintMark = { kind: 'tile', i: k, t: now };
          say(T('Pick up the marked key first.', 'Pak eerst de gemarkeerde sleutel.'));
        } else if (!op) {
          hintMark = { kind: 'tile', i: B.goal, t: now };
          say(T('The way to the gate is open: walk there.', 'De weg naar de poort is open: loop erheen.'));
        } else if (op.plate != null) {
          hintMark = { kind: 'tile', i: op.plate, t: now };
          say(T('Step on the marked plate.', 'Stap op de gemarkeerde plaat.'));
        } else if (op.at !== p) {
          hintMark = { kind: 'tile', i: op.at, t: now };
          say(T('Walk to the marked tile first.', 'Loop eerst naar de gemarkeerde tegel.'));
        } else {
          hintMark = { kind: 'knob', i: op.g, t: now };
          const G = B.groups[op.g], no = B.handles.indexOf(op.g) + 1;
          say(G.t === 'r' ? T(`Turn crank ${no}.`, `Draai slinger ${no}.`) : T(`Pull lever ${no}.`, `Trek hendel ${no}.`));
        }
        return true;
      });

      /* input: a handle first, then the nearest visible tile */
      ctx.on(cv.cv, 'pointerdown', (e) => {
        kbd = false;
        refresh();
        if (done) return;
        const { x, y } = cv.pt(e);
        for (let k = B.handles.length - 1; k >= 0; k--) {
          const [hx, hy] = handleAt(B.handles[k]);
          if ((hx - x) ** 2 + (hy - y) ** 2 < 19 * 19) { sel = k; use(B.handles[k]); return; }
        }
        let best = null, bd = 1.05;
        for (const [i] of Lay.tile) {
          const [cx, cy] = topC(Lay.pos[i]);
          const d = Math.abs(x - cx) / scale + Math.abs(y - cy) / (scale / 2);
          if (d < bd) { bd = d; best = i; }
        }
        if (best == null) return;
        if (best === p && !busy() && warpHere()) return; // a tap on the doorway you stand on: through it
        go(best);
      });
      ctx.keys((e) => {
        const k = e.key;
        const dirs = { ArrowRight: DIRS[0], ArrowDown: DIRS[1], ArrowLeft: DIRS[2], ArrowUp: DIRS[3] };
        if (dirs[k]) { e.preventDefault(); kbd = true; step(dirs[k]); refresh(); return; }
        if (/^[1-9]$/.test(k) && +k <= B.handles.length) { e.preventDefault(); kbd = true; sel = +k - 1; use(B.handles[sel]); refresh(); return; }
        if ((k === 'Tab' || k === 'x' || k === 'X') && B.handles.length) { e.preventDefault(); kbd = true; sel = (sel + (e.shiftKey ? B.handles.length - 1 : 1)) % B.handles.length; refresh(); return; }
        // W while still walking waits its turn like an arrow: the doorway is checked where the traveller ends up
        if ((k === 'w' || k === 'W') && (busy() || B.partner.has(p))) { e.preventDefault(); if (busy()) later(warpHere); else warpHere(); return; }
        if ((k === ' ' || k === 'Enter') && B.handles.length && document.activeElement === document.body) { e.preventDefault(); kbd = true; use(B.handles[sel]); refresh(); }
      });

      if (!saved || saved.stage !== stage) ctx.timeout(() => arrive(p), 10);
      ctx.loop((dt, now) => {
        if (intro < 1) intro = Math.min(1, intro + dt / 1.6);
        if (winT >= 0 && winT < 1) winT = Math.min(1, winT + dt / 1.1);
        if (anim) {
          anim.t = Math.min(1, anim.t + dt / anim.dur);
          if (anim.t >= 1) endAnim();
        }
        if (walk) {
          const ia = walk.path[walk.i], ib = walk.path[Math.min(walk.i + 1, walk.path.length - 1)];
          const warping = ia !== ib && isWarp(ia, ib);
          walk.t += dt * 6 * ctx.tune('walk') * (calm ? 1.6 : 1) * (warping ? 0.4 : 1);
          const a = topC(Lay.pos[ia]), b = topC(Lay.pos[ib]);
          if (!warping && Math.abs(b[0] - a[0]) > 0.5) face = b[0] > a[0] ? 1 : -1;
          if (warping && !walk.puffed && walk.t >= 0.5) { // the traveller disappears into one doorway and comes out of the other
            walk.puffed = true;
            const col = PORTAL[pairOf.get(ia) % PORTAL.length];
            burst(a[0], a[1] - 8, [col, '#FFFFFF'], 14, 60, { grav: -30, life: 0.6 });
            burst(b[0], b[1] - 8, [col, '#FFFFFF'], 14, 60, { grav: -30, life: 0.6 });
            ctx.tone(740, 0.12, 'sine', 0.04);
            ctx.timeout(() => ctx.tone(1110, 0.18, 'sine', 0.03), 80);
            warps++;
          }
          while (walk && walk.t >= 1) {
            walk.i++;
            walk.t -= 1;
            walk.puffed = false;
            p = walk.path[walk.i];
            if (!calm) ctx.tone(660 + (walk.i % 2) * 110, 0.04, 'sine', 0.018);
            arrive(p);
            if (walk.i >= walk.path.length - 1) {
              walk = null;
              store();
              ctx.tutorialStep('walk');
              if (B.plates.has(p)) press(p);
              else if (p === B.goal) atGate();
            }
          }
        }
        if (!busy() && queue.length) queue.shift()();
        draw(now || performance.now());
      });
      refresh();
    },
  });
})(window.App);
