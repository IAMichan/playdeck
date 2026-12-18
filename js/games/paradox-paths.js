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

  /** A level definition → blocks and mechanisms. */
  function build(L) {
    const blocks = [];
    const add = (p, g) => blocks.push({ p, g });
    cells(L.b).forEach((p) => add(p, -1));
    const groups = (L.m || []).map((m, gi) => {
      cells(m.b).forEach((p) => add(p, gi));
      return m.t === 'r'
        ? { t: 'r', a: m.a || 'z', p: m.p, n: 4, h: m.h, s: m.s || 0 }
        : { t: 's', d: m.d, n: m.n || 2, h: m.h, s: m.s || 0 };
    });
    const find = (q) => blocks.findIndex((b) => same(b.p, q));
    const deco = new Map(); // block → 'tree' | 'dome' | 'spire' | 'flag'
    for (const tok of String(L.d || '').trim().split(/\s+/)) {
      const [c, kind] = tok.split(':');
      if (!kind) continue;
      const i = find(c.split(',').map(Number));
      if (i >= 0) deco.set(i, kind);
    }
    return { L, blocks, groups, deco, start: find(L.s), goal: find(L.g), gs0: groups.map((g) => g.s) };
  }

  /** Where block i is in group states gs; f (0..1) moves group fg partly from gs[fg] to its next state. */
  function posOf(B, gs, i, fg, f) {
    const b = B.blocks[i];
    if (b.g < 0) return b.p;
    const G = B.groups[b.g];
    const s = gs[b.g];
    const anim = fg === b.g && f > 0;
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
    return { pos, ok, tile, at, occ };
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
    return out;
  }
  /** Shortest walk from block a to block b (a list of blocks, a first), or null. */
  function path(Lay, a, b) {
    if (a === b) return [a];
    const prev = new Map([[a, -1]]);
    const q = [a];
    while (q.length) {
      const c = q.shift();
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
  function reach(Lay, a) {
    const seen = new Set([a]);
    const q = [a];
    while (q.length) for (const n of neighbours(Lay, q.shift())) if (!seen.has(n)) { seen.add(n); q.push(n); }
    return seen;
  }
  /** Turning group g in states gs with the traveller on block p: the new states, or null when it can't be done
      (a block would run into another, or onto the traveller). */
  function operate(B, gs, g, p) {
    const n = gs.slice();
    n[g] = (n[g] + 1) % B.groups[g].n;
    const Lay = layout(B, n);
    if (!Lay.ok) return null;
    const pp = Lay.pos[p];
    if (Lay.occ.has(ck([pp[0], pp[1], pp[2] + 1]))) return null;
    return n;
  }
  /** Fewest turns from (gs, p) to the gate: { ops: [{ g, at }], n } or null. Walking is free. */
  function solve(B, gs, p, cap) {
    const key = (s, q) => s.join('') + '|' + q;
    const seen = new Set();
    let frontier = [{ gs, p, ops: [] }];
    let nodes = 0;
    for (let depth = 0; depth <= (cap || 24) && frontier.length; depth++) {
      const next = [];
      for (const st of frontier) {
        if (seen.has(key(st.gs, st.p))) continue;
        const Lay = layout(B, st.gs);
        const comp = reach(Lay, st.p);
        if (comp.has(B.goal)) return { ops: st.ops, n: st.ops.length };
        for (const q of comp) seen.add(key(st.gs, q));
        if (++nodes > 60000) return null;
        for (const q of comp) {
          for (let g = 0; g < B.groups.length; g++) {
            const n = operate(B, st.gs, g, q);
            if (n && !seen.has(key(n, q))) next.push({ gs: n, p: q, ops: st.ops.concat([{ g, at: q }]) });
          }
        }
      }
      frontier = next;
    }
    return null;
  }

  /* ---------- levels ----------
     b: static blocks, s: start, g: gate (both on top of a block), m: mechanisms. A crank (t 'r') turns its blocks a
     quarter turn around axis a through cell p; a lever (t 's') slides its blocks by d per stop, n stops, and from the
     last stop back to the first. h: where the handle sits (it moves along). par: the fewest moves
     (tests/paradox-paths.spec.mjs runs the solver over every level). d: decorations ('x,y,z:tree'), whose block is no
     tile. */
  const LEVELS = [
    { n: T('Bridge', 'Brug'), par: 1, s: [0, 0, 0], g: [8, 0, 0],
      b: '0~2,0,0 6~8,0,0 0,0,-2~-1 8,0,-2~-1 4,0,-2~-1 1,-2,-3~1 9,2,-3~-1', d: '1,-2,1:spire 9,2,-1:tree',
      m: [{ t: 'r', a: 'z', p: [4, 0, 0], b: '4,-1~1,0', h: [4.5, 0.5, -0.3] }] },
    { n: T('Second look', 'Kijk nog eens'), par: 1, s: [0, 0, 0], g: [7, 1, 1],
      b: '0~2,0,0 0,0,-2~-1 7,1,1 7,1,-2~0 5,1,-2~0 2,-2,-3~1 7,-1,-3~1', d: '2,-2,1:spire 7,-1,1:tree',
      m: [{ t: 'r', a: 'z', p: [5, 1, 1], b: '5,0~2,1', h: [5.5, 1.5, 0.7] }] },
    { n: T('Carousel', 'Draaimolen'), par: 1, s: [1, 3, 0], g: [3, 8, 0],
      b: '3,6~8,0 3,3,-2~-1 3,8,-2~-1 0,1,-3~0 5,5,-3~-1', d: '0,1,0:tree 5,5,-1:dome',
      m: [{ t: 'r', a: 'z', p: [3, 3, 0], b: '1~5,3,0', h: [3.5, 3.5, -0.3] }] },
    { n: T('Ride along', 'Rijd mee'), par: 2, s: [0, 0, 0], g: [3, 7, 0],
      b: '0~1,0,0 0,0,-2~-1 3,0,-2~-1 3,2,0 3,2,-2~-1 3,4,-2~-1 3,6~7,0 3,7,-2~-1 -1,-2,-3~1 5,2,-3~0', d: '-1,-2,1:spire 5,2,0:tree',
      m: [
        { t: 'r', a: 'z', p: [3, 0, 0], b: '2~4,0,0', h: [3.5, 0.5, -0.3] },
        { t: 'r', a: 'z', p: [3, 4, 0], b: '2~4,4,0', h: [3.5, 4.5, -0.3] },
      ] },
    { n: T('Four winds', 'Vier winden'), par: 5, s: [0, 1, 0], g: [8, 4, 0],
      b: '-1~0,1,0 0,1,-3~-1 7~8,4,0 8,4,-3~-1 2,1,-3~-1 3,5,-2~0 5,1,-3~-1 5,4,-3~-1 0,-2,-3~1 6,-2,-3~0', d: '0,-2,1:spire 6,-2,0:dome',
      m: [
        { t: 'r', a: 'z', p: [2, 1, 0], b: '2,1,0 3,1,0 2,2,0', s: 2, h: [2.5, 1.5, -0.3] },
        { t: 'r', a: 'z', p: [3, 5, 1], b: '3,5,1 4,5,1 3,6,1', s: 2, h: [3.5, 5.5, 0.7] },
        { t: 'r', a: 'z', p: [5, 1, 0], b: '5,1,0 6,1,0 5,2,0', s: 0, h: [5.5, 1.5, -0.3] },
        { t: 'r', a: 'z', p: [5, 4, 0], b: '5,4,0 6,4,0 5,3,0', s: 1, h: [5.5, 4.5, -0.3] },
      ] },
    { n: T('Turnstiles', 'Draaihekken'), par: 6, s: [0, 1, 0], g: [8, 4, 0],
      b: '-1~0,1,0 0,1,-3~-1 7~8,4,0 8,4,-3~-1 3,2,-2~0 3,5,-2~0 6,2,-2~0 5,4,-3~-1 0,-2,-3~0 7,-1,-3~1', d: '0,-2,0:tree 7,-1,1:spire',
      m: [
        { t: 'r', a: 'z', p: [3, 2, 1], b: '3,2,1 3,3,1 3,1,1', s: 0, h: [3.5, 2.5, 0.7] },
        { t: 'r', a: 'z', p: [3, 5, 1], b: '3,5,1 3,6,1 3,4,1', s: 3, h: [3.5, 5.5, 0.7] },
        { t: 'r', a: 'z', p: [6, 2, 1], b: '6,2,1 6,3,1 6,1,1', s: 0, h: [6.5, 2.5, 0.7] },
        { t: 'r', a: 'z', p: [5, 4, 0], b: '5,4,0 6,4,0 5,3,0', s: 1, h: [5.5, 4.5, -0.3] },
      ] },
    { n: T('Clockwork', 'Uurwerk'), par: 7, s: [0, 1, 0], g: [8, 4, 0],
      b: '-1~0,1,0 0,1,-3~-1 7~8,4,0 8,4,-3~-1 2,1,-3~-1 2,4,-3~-1 5,1,-3~-1 5,4,-3~-1 1,-2,-3~2 6,-2,-3~0', d: '1,-2,2:flag 6,-2,0:tree',
      m: [
        { t: 'r', a: 'z', p: [2, 1, 0], b: '2,1,0 3,1,0 2,0,0', s: 0, h: [2.5, 1.5, -0.3] },
        { t: 'r', a: 'z', p: [2, 4, 0], b: '2,4,0 3,4,0 2,3,0', s: 1, h: [2.5, 4.5, -0.3] },
        { t: 'r', a: 'z', p: [5, 1, 0], b: '5,1,0 6,1,0 4,1,0', s: 0, h: [5.5, 1.5, -0.3] },
        { t: 'r', a: 'z', p: [5, 4, 0], b: '5,4,0 6,4,0 5,5,0', s: 1, h: [5.5, 4.5, -0.3] },
      ] },
    // II · Sliding
    { n: T('Lift', 'Lift'), par: 1, s: [0, 0, 0], g: [6, 0, 2],
      b: '0~2,0,0 0,0,-3~-1 2,0,-3~-1 4~6,0,2 6,0,-3~1 1,-2,-3~2 7,-1,-3~2', d: '1,-2,2:spire 7,-1,2:flag',
      m: [{ t: 's', d: [0, 0, 1], n: 3, b: '3,0,0', h: [3.5, 1.3, 0.5] }] },
    { n: T('Drawer', 'Lade'), par: 2, s: [0, 0, 0], g: [6, 2, 0],
      b: '0~1,0,0 0,0,-2~-1 4~6,2,0 6,2,-2~-1 0,-2,-3~0 7,0,-3~0', d: '0,-2,0:tree 7,0,0:dome',
      m: [{ t: 's', d: [0, 1, 0], n: 3, b: '2~3,0,0', h: [3.5, 1.3, 0.5] }] },
    { n: T('Up and over', 'Omhoog en over'), par: 2, s: [0, 0, 0], g: [8, 0, 2],
      b: '0~1,0,0 0,0,-3~-1 3,0,-3~2 5,0,-3~1 7~8,0,2 8,0,-3~1 1,-2,-3~1 10,0,-3~1', d: '1,-2,1:tree 10,0,1:spire',
      m: [
        { t: 's', d: [0, 0, 1], n: 3, b: '2,0,0', h: [2.5, 1.3, 0.5] },
        { t: 'r', a: 'z', p: [5, 0, 2], b: '5,-1~1,2', h: [5.5, 0.5, 1.6] },
      ] },
    { n: T('Crossing', 'Kruising'), par: 2, s: [0, 0, 0], g: [5, 3, 0],
      b: '0~1,0,0 0,0,-2~-1 3~5,3,0 5,3,-2~-1 4,0,-3~0 7,2,-3~-1', d: '4,0,0:spire 7,2,-1:tree',
      m: [
        { t: 's', d: [0, 1, 0], n: 4, b: '2,0,0', h: [2.5, 0.5, -0.3] },
        { t: 's', d: [1, 0, 0], n: 3, s: 1, b: '1,2,0', h: [1.5, 2.5, -0.3] },
      ] },
    { n: T('Shelves', 'Planken'), par: 5, s: [-1, 1, 0], g: [6, 1, 2],
      b: '5~6,1,2 6,1,-3~1 2,0,0 2,0,-3~-1 -1~0,1,0 -1,1,-3~-1 2,-2,-3~1 6,-2,-3~0', d: '2,-2,1:spire 6,-2,0:tree',
      m: [
        { t: 's', d: [0, 1, 0], n: 3, s: 2, b: '1,0,0', h: [1.5, 0.5, -0.3] },
        { t: 's', d: [0, 1, 0], n: 3, s: 2, b: '3,0,0', h: [3.5, 0.5, -0.3] },
      ] },
    { n: T('Tide', 'Getij'), par: 6, s: [-1, 0, 0], g: [8, 3, 2],
      b: '7~8,3,2 8,3,-3~1 2,0,0 2,0,-3~-1 4,2,0 4,2,-3~-1 -1~0,0,0 -1,0,-3~-1 1,-2,-3~0 5,-2,-3~1', d: '1,-2,0:dome 5,-2,1:flag',
      m: [
        { t: 's', d: [0, 1, 0], n: 4, s: 2, b: '1,0,0', h: [1.5, 0.5, -0.3] },
        { t: 's', d: [0, 1, 0], n: 3, s: 2, b: '3,0,0', h: [3.5, 0.5, -0.3] },
        { t: 's', d: [0, 1, 0], n: 4, s: 1, b: '5,0,0', h: [5.5, 0.5, -0.3] },
      ] },
    { n: T('Sliding city', 'Schuivende stad'), par: 8, s: [-1, 0, 0], g: [8, 2, 1],
      b: '7~8,2,1 8,2,-3~0 2,2,0 2,2,-3~-1 4,2,0 4,2,-3~-1 -1~0,0,0 -1,0,-3~-1 2,-2,-3~2 7,-2,-3~0', d: '2,-2,2:spire 7,-2,0:tree',
      m: [
        { t: 's', d: [0, 1, 0], n: 3, s: 1, b: '1,0,0', h: [1.5, 0.5, -0.3] },
        { t: 's', d: [0, 1, 0], n: 3, s: 0, b: '3,0,0', h: [3.5, 0.5, -0.3] },
        { t: 's', d: [0, 1, 0], n: 3, s: 2, b: '5,0,0', h: [5.5, 0.5, -0.3] },
      ] },
    // III · Folding
    { n: T('Drawbridge', 'Ophaalbrug'), par: 1, s: [0, 0, 0], g: [8, 0, 0],
      b: '0~2,0,0 0,0,-2~-1 3,0,-2~-1 6~8,0,0 8,0,-2~-1 1,-2,-3~1 5,-2,-3~0 10,1,-3~-1', d: '1,-2,1:spire 5,-2,0:dome 10,1,-1:tree',
      m: [{ t: 'r', a: 'y', p: [3, 0, 0], b: '3,0,0~2', h: [3.5, 1.4, 0.5] }] },
    { n: T('Folding stairs', 'Vouwtrap'), par: 2, s: [2, -2, 0], g: [4, 8, 2],
      b: '2,-2~0,0 2,-2,-2~-1 2,3,-2~-1 4,6,2 4,8,2 4,8,-2~1 4,6,-2~1 0,-1,-3~1 6,5,-3~1', d: '0,-1,1:spire 6,5,1:flag',
      m: [
        { t: 'r', a: 'x', p: [2, 3, 0], b: '2,3,0~2', h: [3.4, 3.5, 0.5] },
        { t: 's', d: [1, 0, 0], n: 2, b: '3,7,2', h: [3.5, 8.3, 2.5] },
      ] },
    { n: T('Hinges', 'Scharnieren'), par: 3, s: [2, 2, 0], g: [5, 0, 2],
      b: '2,1~2,0 2,2,-3~-1 3~5,0,2 5,0,-3~1 0,-2,-3~1 7,-1,-3~2', d: '0,-2,1:spire 7,-1,2:flag',
      m: [{ t: 'r', a: 'y', p: [2, 0, 0], s: 1, b: '2,0,0~2', h: [2.5, 1.4, 0.5] }] },
    { n: T('Folded world', 'Gevouwen wereld'), par: 3, s: [0, 0, 0], g: [10, 0, 2],
      b: '0~1,0,0 0,0,-3~-1 6,0,2 6,0,-3~1 8,0,-3~1 10,0,2 10,0,-3~1 0,-2,-3~1 4,-2,-3~0 9,-2,-3~2 12,1,-3~1', d: '0,-2,1:spire 4,-2,0:tree 9,-2,2:dome 12,1,1:flag',
      m: [
        { t: 'r', a: 'y', p: [2, 0, 0], b: '2,0,0~2', h: [2.5, 1.4, 0.5] },
        { t: 's', d: [0, 0, 1], n: 3, b: '5,0,0', h: [5.5, 1.3, 0.5] },
        { t: 'r', a: 'z', p: [8, 0, 2], b: '8,-1~1,2', h: [8.5, 0.5, 1.6] },
      ] },
    { n: T('Paper towers', 'Papieren torens'), par: 5, s: [0, 0, 0], g: [10, 0, 0],
      b: '0~1,0,0 0,0,-3~-1 5,1,0 10,0,0 9,0,0 10,0,-3~-1 1,-4,-3~2 9,-4,-3~1', d: '1,-4,2:spire 9,-4,1:flag',
      m: [
        { t: 'r', a: 'y', p: [2, 1, 0], b: '2,1,0~2', s: 0, h: [2.5, 2.4, 0.5] },
        { t: 'r', a: 'y', p: [6, 0, 0], b: '6,0,0~2', s: 1, h: [6.5, 1.4, 0.5] },
      ] },
    { n: T('Seesaw', 'Wip'), par: 6, s: [0, 0, 0], g: [10, 0, 0],
      b: '0~1,0,0 0,0,-3~-1 5,-1,2 5,-1,-3~1 10,0,0 9,0,0 10,0,-3~-1 2,-4,-3~1 9,-4,-3~2', d: '2,-4,1:tree 9,-4,2:spire',
      m: [
        { t: 'r', a: 'y', p: [2, -1, 0], b: '2,-1,0~2', s: 0, h: [2.5, 0.3999999999999999, 0.5] },
        { t: 'r', a: 'y', p: [6, 0, 0], b: '6,0,0~2', s: 0, h: [6.5, 1.4, 0.5] },
      ] },
    { n: T('Origami', 'Origami'), par: 8, s: [0, 0, 0], g: [10, 0, 0],
      b: '0~1,0,0 0,0,-3~-1 5,-1,0 10,0,0 9,0,0 10,0,-3~-1 1,-4,-3~2 8,-4,-3~0 12,-4,-3~1', d: '1,-4,2:spire 8,-4,0:dome 12,-4,1:flag',
      m: [
        { t: 'r', a: 'y', p: [2, -1, 0], b: '2,-1,0~2', s: 0, h: [2.5, 0.3999999999999999, 0.5] },
        { t: 'r', a: 'y', p: [6, 0, 0], b: '6,0,0~2', s: 2, h: [6.5, 1.4, 0.5] },
      ] },
  ];

  App.paradoxPaths = { cells, build, layout, neighbours, path, reach, operate, solve, posOf, movePt, LEVELS };

  /* ---------- drawing ---------- */
  const W = 360, H = 440;
  const INK = '#231F2A';
  const WORLDS = [
    [T('I · Turning', 'I · Draaien'), 1],
    [T('II · Sliding', 'II · Schuiven'), 8],
    [T('III · Folding', 'III · Vouwen'), 15],
  ];
  const chapterOf = (n) => (n >= 15 ? 2 : n >= 8 ? 1 : 0);
  /* One palette per chapter: dawn, sea, dusk. sky top → bottom, haze (the mist the pillars fade into), the far and
     near towers on the horizon, the stone (top, left, right face) and the roofs of the little towers. */
  const SKIES = [
    { sky: ['#FFE9D2', '#F9C9B0', '#EFA99A'], haze: '#F6C3B2', sun: '#FFF4DF', far: '#F3C2AE', near: '#E9AB98',
      stone: ['#FFF7EC', '#F0D3B5', '#D2A98A'], roof: '#D9604B', leaf: '#7FAF6A', stars: false },
    { sky: ['#E4F6F0', '#B4DEDB', '#86BFC4'], haze: '#A9D3D3', sun: '#F7FFFC', far: '#A8D2D0', near: '#8DBDBF',
      stone: ['#F8F6EF', '#D3DFDA', '#A6BDBB'], roof: '#3F8E9B', leaf: '#5FA277', stars: false },
    { sky: ['#2E2A55', '#6B5C9E', '#C79BB8'], haze: '#9C82B5', sun: '#FFE9F1', far: '#7E6CA8', near: '#6A5895',
      stone: ['#F6F0FA', '#CFC3E3', '#9C8FC0'], roof: '#E58F65', leaf: '#6E9F86', stars: true },
  ];
  const CRANK = ['#FFC27A', '#EE9850', '#C26F34'];
  const LEVER = ['#8FDCCF', '#58B5AA', '#3B8A82'];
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
    g.beginPath();
    g.arc(sx, sy, 26, 0, Math.PI * 2);
    g.fill();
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
    desc: T(
      'Turn and slide an impossible building until the paths line up: what looks connected, is.',
      'Draai en schuif aan een onmogelijk gebouw tot de paden aansluiten: wat verbonden lijkt, is het ook.'
    ),
    tags: 'isometric illusion impossible architecture escher optical rotate slide puzzle levels gezichtsbedrog onmogelijk draaien schuiven',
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
        <li>Every turn or slide counts as a move. Fewest moves gives three stars.</li>
      </ul>`,
      `<p>Breng de reiziger naar de <b>gouden poort</b>. Tik op een tegel om erheen te lopen.</p>
      <ul>
        <li>In deze wereld is <b>wat verbonden lijkt ook verbonden</b>: raken twee tegels elkaar op het scherm, dan kun je van de ene naar de andere lopen, ook als de een ver achter of hoog boven de ander ligt.</li>
        <li><b>Slingers</b> (rond pijltje) draaien een deel van het gebouw een kwartslag. <b>Hendels</b> (twee pijltjes) schuiven een deel naar de volgende stand. Gebruik de knoppen onder het plaatje of tik op de hendel in het plaatje.</li>
        <li>Sta je op een deel dat beweegt, dan beweeg je mee.</li>
        <li>Elke draai of schuif telt als zet. Met de minste zetten krijg je drie sterren.</li>
      </ul>`
    ),
    credits: T('Inspired by the impossible architecture puzzles of Monument Valley and the drawings of M. C. Escher.', 'Geïnspireerd door de onmogelijke bouwwerken van Monument Valley en de tekeningen van M. C. Escher.'),
    controls: [
      { keys: 'Arrows', pad: 'dpad', touch: T('Tap a tile', 'Tik op een tegel'), do: T('Walk', 'Lopen') },
      { keys: ['1', '2', '3'], touch: T('Tap a handle or button', 'Tik op een hendel of knop'), do: T('Turn or slide that part', 'Dat deel draaien of schuiven') },
      { keys: 'Tab', pad: 'X', do: T('Choose a handle', 'Kies een hendel') },
      { keys: ['Space', 'Enter'], pad: 'A', do: T('Use the chosen handle', 'Gekozen hendel gebruiken') },
    ],
    tune: [
      { key: 'turn', name: T('Animation speed', 'Animatiesnelheid'), min: 0.5, max: 2.5, step: 0.1, def: 1, feel: true, fmt: (v) => Math.round(v * 100) + '%' },
      { key: 'walk', name: T('Walking speed', 'Loopsnelheid'), min: 0.5, max: 3, step: 0.1, def: 1, fmt: (v) => Math.round(v * 100) + '%' },
    ],
    levels: {
      count: LEVELS.length,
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
      { id: 'finale', name: T('Folded world', 'Gevouwen wereld'), desc: T('Finish the last level.', 'Speel het laatste level uit.'), icon: 'crown',
        test: (e) => e.win && e.mode === 'level' && e.level === LEVELS.length },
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

      /* state */
      let gs = B.gs0.slice();
      let p = B.start;
      let moves = 0;
      let hints = 0;
      let done = false;
      let sel = 0;
      const undo = [];
      const saved = ctx.load();
      if (saved && saved.v === 1 && saved.stage === stage && Array.isArray(saved.gs) && saved.gs.length === gs.length && B.blocks[saved.p]) {
        gs = saved.gs.slice();
        p = saved.p;
        moves = saved.moves | 0;
      }
      let Lay = layout(B, gs);
      let anim = null; // { g, t, dur, from } while a part moves
      let walk = null; // { path, i, t } while walking
      let intro = calm ? 1 : 0; // the blocks rise into place
      let winT = -1; // the traveller goes through the gate
      let face = 1; // which way the traveller looks
      const ripples = []; // { i, t, ok }: a tap on a tile
      let trail = null; // { path, t }: the footsteps of the walk that was just chosen
      let hintMark = null; // { kind: 'tile' | 'knob', i, t }
      let kbd = false; // the keyboard is in use: show which handle is chosen

      /* UI */
      const bar = ctx.bar([
        { key: 'l', label: T('Level', 'Level'), value: stage + ' · ' + L.n },
        { key: 'm', label: T('Moves', 'Zetten'), value: moves, hl: true },
        { key: 'p', label: T('Par', 'Doel'), value: L.par },
      ]);
      root.appendChild(bar);
      const cv = ctx.canvas(W, H);
      const g = cv.g;
      cv.wrap.classList.add('pp-wrap');
      cv.cv.setAttribute('role', 'img');
      cv.cv.setAttribute('aria-label', T('An impossible building of stone blocks with a small traveller and a golden gate.', 'Een onmogelijk bouwwerk van stenen blokken met een kleine reiziger en een gouden poort.'));
      const mechs = h('div', { class: 'pp-mechs' });
      const btns = B.groups.map((G, i) => {
        const b = h('button', { class: 'btn sm pp-mech', type: 'button', onclick: () => { sel = i; use(i); } });
        b.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${G.t === 'r' ? ROT_ICON : SLIDE_ICON}</svg>`;
        b.append(h('span', null, G.t === 'r' ? T('Crank', 'Slinger') : T('Lever', 'Hendel')), h('span', { class: 'pp-no' }, String(i + 1)));
        b.setAttribute('aria-label', (G.t === 'r' ? T('Turn crank ', 'Draai slinger ') : T('Pull lever ', 'Trek hendel ')) + (i + 1));
        mechs.appendChild(b);
        return b;
      });
      const msg = h('p', { class: 'pp-msg', role: 'status', 'aria-live': 'polite' }, '');
      root.append(mechs, msg);
      const say = (t) => { msg.textContent = t; };
      say(B.groups.length ? T('Tap a tile to walk. Use the handles to change the building.', 'Tik op een tegel om te lopen. Verander het gebouw met de hendels.') : T('Tap a tile to walk.', 'Tik op een tegel om te lopen.'));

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
      const nowPos = (i) => (anim ? posOf(B, anim.from, i, anim.g, ease(anim.t)) : Lay.pos[i]);
      const riseOf = (i) => {
        if (intro >= 1) return [0, 1];
        const t = Math.max(0, Math.min(1, (intro * riseMax - rise[i]) / 0.5));
        return [(1 - easeOut(t)) * 140, Math.min(1, t * 2.5)];
      };
      const handleAt = (i) => {
        const G = B.groups[i];
        return scr(anim && anim.g === i ? movePt(B, anim.from, i, G.h, ease(anim.t)) : movePt(B, gs, i, G.h, 0));
      };
      const travellerXY = () => {
        if (walk) {
          const a = topC(Lay.pos[walk.path[walk.i]]);
          const b = topC(Lay.pos[walk.path[Math.min(walk.i + 1, walk.path.length - 1)]]);
          const t = walk.t;
          return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, t < 0.5 ? walk.path[walk.i] : walk.path[walk.i + 1]];
        }
        const q = topC(nowPos(p));
        const [dy] = riseOf(p);
        return [q[0], q[1] + dy, p];
      };

      /* drawing */
      function drawCube(q, i, dy, alpha) {
        const b = B.blocks[i];
        const G = b.g >= 0 ? B.groups[b.g] : null;
        const col = G ? (G.t === 'r' ? CRANK : LEVER) : pal.stone;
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
        if (G) {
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
        const d = B.deco.get(i);
        if (d) drawDeco(d, c, fog);
        if (i === B.goal) drawGate(c);
        g.globalAlpha = 1;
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
        }
        g.restore();
      }

      function drawGate(c) {
        const [cx, cy] = c;
        const t = performance.now() / 1000;
        const pulse = calm ? 0.5 : 0.5 + 0.5 * Math.sin(t * 2.2);
        const w = scale * 0.36, hh = scale * 1.1;
        g.save();
        // light on the floor and a beam up into the sky
        let gr = g.createRadialGradient(cx, cy, 2, cx, cy, scale * 0.9);
        gr.addColorStop(0, `rgba(255,226,140,${0.55 + 0.2 * pulse})`);
        gr.addColorStop(1, 'rgba(255,226,140,0)');
        g.fillStyle = gr;
        g.beginPath();
        g.ellipse(cx, cy, scale * 0.9, scale * 0.45, 0, 0, Math.PI * 2);
        g.fill();
        const beam = winT >= 0 ? 0.35 + 0.65 * Math.min(1, winT * 1.5) : 0.16 + 0.08 * pulse;
        gr = g.createLinearGradient(0, cy - hh * 4, 0, cy);
        gr.addColorStop(0, 'rgba(255,240,190,0)');
        gr.addColorStop(1, `rgba(255,240,190,${beam})`);
        g.fillStyle = gr;
        const bw = w * (winT >= 0 ? 1 + winT * 1.6 : 0.85);
        poly(g, [[cx - bw, cy], [cx - bw * 0.6, cy - hh * 4], [cx + bw * 0.6, cy - hh * 4], [cx + bw, cy]]);
        g.fill();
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
        gr.addColorStop(0, '#FFF8D8');
        gr.addColorStop(1, '#F2C641');
        g.fillStyle = gr;
        g.fill();
        g.lineWidth = 1;
        g.stroke();
        // sparkles rising from the gate
        if (!calm) {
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

      function drawTraveller(x, y, alpha, lift) {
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
        g.ellipse(x, y, 7 * s, 3.4 * s, 0, 0, Math.PI * 2);
        g.fill();
        g.translate(x, y - bob - lift);
        g.scale(face, 1);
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
        const [x, y] = handleAt(i);
        const r = 13;
        const a = (anim && anim.g === i ? anim.from[i] + ease(anim.t) : gs[i]) * (Math.PI / 2);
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
          const stop = (anim && anim.g === i ? anim.from[i] + ease(anim.t) * (anim.from[i] === G.n - 1 ? -anim.from[i] : 1) : gs[i]) / Math.max(1, G.n - 1);
          const kx = x + ux * (r - 5) * (stop * 2 - 1), ky = y + uy * (r - 5) * (stop * 2 - 1);
          g.fillStyle = '#FFF8E6';
          g.strokeStyle = INK;
          g.lineWidth = 1.4;
          g.beginPath();
          g.arc(kx, ky, 3.6, 0, Math.PI * 2);
          g.fill();
          g.stroke();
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
        g.fillText(String(i + 1), x + r * 0.78, y - r * 0.78 + 0.5);
        if (sel === i && kbd) {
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

      function draw(now) {
        g.drawImage(back, 0, 0, W, H);
        const t = now / 1000;
        // clouds drift behind the building
        g.fillStyle = 'rgba(255,255,255,.5)';
        for (const c of clouds) {
          const x = ((c.x + (calm ? 0 : t * c.v) + 60) % (W + 120)) - 60;
          g.beginPath();
          g.ellipse(x, c.y, 26 * c.s, 8 * c.s, 0, 0, Math.PI * 2);
          g.ellipse(x - 14 * c.s, c.y + 2, 16 * c.s, 6 * c.s, 0, 0, Math.PI * 2);
          g.ellipse(x + 12 * c.s, c.y - 4 * c.s, 15 * c.s, 8 * c.s, 0, 0, Math.PI * 2);
          g.fill();
        }
        // painter's order: nearer cubes (larger x + y + z) last; the traveller stands one cell above its block
        const items = B.blocks.map((_, i) => {
          const q = nowPos(i);
          return { d: q[0] + q[1] + q[2], q, i };
        });
        const tr = travellerXY();
        const tq = nowPos(tr[2]);
        items.push({ d: tq[0] + tq[1] + tq[2] + 1.5, man: true });
        items.sort((a, b) => a.d - b.d || (a.man ? 1 : 0) - (b.man ? 1 : 0));
        for (const it of items) {
          if (it.man) {
            const show = intro >= 1 ? 1 : Math.max(0, (intro - 0.75) / 0.25);
            const wa = winT >= 0 ? Math.max(0, 1 - winT * 1.4) : 1;
            if (show > 0 && wa > 0) drawTraveller(tr[0], tr[1], show * wa, winT >= 0 ? winT * scale * 0.8 : 0);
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
          for (let i = 0; i < B.groups.length; i++) {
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
      const refresh = () => {
        bar.set('m', moves);
        btns.forEach((b, i) => b.classList.toggle('sel', kbd && sel === i));
        ctx.canUndo(undo.length > 0 && !done);
      };
      const store = () => { if (!done) ctx.save({ v: 1, stage, gs, p, moves }); };
      function use(i) {
        if (!B.groups[i]) return;
        if (busy()) { later(() => use(i)); return; }
        const n = operate(B, gs, i, p);
        if (!n) {
          ctx.sfx.bad();
          ctx.vibrate(30);
          const b = btns[i];
          b.classList.remove('no');
          void b.offsetWidth;
          b.classList.add('no');
          say(T('That part is blocked: something is in the way.', 'Dat deel zit vast: er staat iets in de weg.'));
          return;
        }
        undo.push({ gs: gs.slice(), p, moves });
        hintMark = null;
        const G = B.groups[i];
        ctx.tone(G.t === 'r' ? 220 : 262, 0.18, 'triangle', 0.05);
        ctx.tone(G.t === 'r' ? 330 : 392, 0.22, 'sine', 0.035);
        anim = { g: i, t: 0, dur: ((G.t === 'r' ? 0.62 : 0.5) / ctx.tune('turn')) * (calm ? 0.3 : 1), from: gs.slice() };
        gs = n;
        moves++;
        refresh();
        ctx.tutorialStep('turn');
      }
      function endAnim() {
        anim = null;
        Lay = layout(B, gs);
        store();
        ctx.tone(523, 0.08, 'sine', 0.04);
        ctx.tone(784, 0.12, 'sine', 0.025);
        if (p === B.goal) win();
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
      function win() {
        if (done) return;
        done = true;
        ctx.canUndo(false);
        ctx.clearSave();
        say(T('Through the gate!', 'Door de poort!'));
        [523, 659, 784, 1047].forEach((f, k) => ctx.timeout(() => ctx.tone(f, 0.3, 'sine', 0.05), k * 110));
        winT = calm ? 1 : 0;
        ctx.timeout(() => ctx.finish({
          win: true,
          score: moves,
          options: { stage },
          data: { par: L.par, hints },
          text: moves <= L.par ? T('In the fewest moves possible.', 'In het kleinst mogelijke aantal zetten.') : T(`The fewest is ${L.par}.`, `Het kan in ${L.par}.`),
        }), calm ? 250 : 1300);
      }

      ctx.onUndo(() => {
        if (busy() || !undo.length) return;
        queue.length = 0;
        const u = undo.pop();
        gs = u.gs;
        p = u.p;
        moves = u.moves;
        Lay = layout(B, gs);
        store();
        refresh();
      });
      ctx.onHint(() => {
        if (busy()) return false;
        const r = solve(B, gs, p, 30);
        if (!r) return false;
        hints++;
        if (!r.ops.length) {
          hintMark = { kind: 'tile', i: B.goal, t: performance.now() };
          say(T('The way to the gate is open: walk there.', 'De weg naar de poort is open: loop erheen.'));
        } else if (r.ops[0].at !== p) {
          hintMark = { kind: 'tile', i: r.ops[0].at, t: performance.now() };
          say(T('Walk to the marked tile first.', 'Loop eerst naar de gemarkeerde tegel.'));
        } else {
          hintMark = { kind: 'knob', i: r.ops[0].g, t: performance.now() };
          const G = B.groups[r.ops[0].g];
          say(G.t === 'r' ? T(`Turn crank ${r.ops[0].g + 1}.`, `Draai slinger ${r.ops[0].g + 1}.`) : T(`Pull lever ${r.ops[0].g + 1}.`, `Trek hendel ${r.ops[0].g + 1}.`));
        }
        return true;
      });

      /* input: a handle first, then the nearest visible tile */
      ctx.on(cv.cv, 'pointerdown', (e) => {
        kbd = false;
        refresh();
        if (done) return;
        const { x, y } = cv.pt(e);
        for (let i = B.groups.length - 1; i >= 0; i--) {
          const [hx, hy] = handleAt(i);
          if ((hx - x) ** 2 + (hy - y) ** 2 < 19 * 19) { sel = i; use(i); return; }
        }
        let best = null, bd = 1.05;
        for (const [i] of Lay.tile) {
          const [cx, cy] = topC(Lay.pos[i]);
          const d = Math.abs(x - cx) / scale + Math.abs(y - cy) / (scale / 2);
          if (d < bd) { bd = d; best = i; }
        }
        if (best != null) go(best);
      });
      ctx.keys((e) => {
        const k = e.key;
        const dirs = { ArrowRight: DIRS[0], ArrowDown: DIRS[1], ArrowLeft: DIRS[2], ArrowUp: DIRS[3] };
        if (dirs[k]) { e.preventDefault(); kbd = true; step(dirs[k]); refresh(); return; }
        if (/^[1-9]$/.test(k) && +k <= B.groups.length) { e.preventDefault(); kbd = true; sel = +k - 1; use(sel); refresh(); return; }
        if ((k === 'Tab' || k === 'x' || k === 'X') && B.groups.length) { e.preventDefault(); kbd = true; sel = (sel + (e.shiftKey ? B.groups.length - 1 : 1)) % B.groups.length; refresh(); return; }
        if ((k === ' ' || k === 'Enter') && B.groups.length && document.activeElement === document.body) { e.preventDefault(); kbd = true; use(sel); refresh(); }
      });

      ctx.loop((dt, now) => {
        if (intro < 1) intro = Math.min(1, intro + dt / 1.6);
        if (winT >= 0 && winT < 1) winT = Math.min(1, winT + dt / 1.1);
        if (anim) {
          anim.t = Math.min(1, anim.t + dt / anim.dur);
          if (anim.t >= 1) endAnim();
        }
        if (walk) {
          walk.t += dt * 6 * ctx.tune('walk') * (calm ? 1.6 : 1);
          const a = topC(Lay.pos[walk.path[walk.i]]), b = topC(Lay.pos[walk.path[Math.min(walk.i + 1, walk.path.length - 1)]]);
          if (Math.abs(b[0] - a[0]) > 0.5) face = b[0] > a[0] ? 1 : -1;
          while (walk && walk.t >= 1) {
            walk.i++;
            walk.t -= 1;
            p = walk.path[walk.i];
            if (!calm) ctx.tone(660 + (walk.i % 2) * 110, 0.04, 'sine', 0.018);
            if (walk.i >= walk.path.length - 1) {
              walk = null;
              store();
              ctx.tutorialStep('walk');
              if (p === B.goal) win();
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
