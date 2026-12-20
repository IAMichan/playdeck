/* Tile Match: tile-matching solitaire on stacked layouts. Remove the board two matching tiles at a time; a tile can
   only be taken when nothing lies on it and its left or right side is open.
   Every deal can be cleared: the pairs are placed in reverse from an empty board (pairOrder), so there is always at
   least one order that removes everything. Shuffle deals the remaining tiles again the same way.
   The rules are exposed as App.tileMatchRules for the tests (tests/tile-games.spec.mjs). */
(function (App) {
  'use strict';
  const T = App.T;

  /* ---------- layouts ----------
     Positions are [x, y, z] in half-tile units: a tile covers x..x+2 and y..y+2 on layer z, so a tile can sit
     half a tile off (the tortoise's head and tail, or a top tile across four below). */
  function rect(out, z, x0, y0, cols, rows) {
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.push([x0 + c * 2, y0 + r * 2, z]);
    return out;
  }
  /** One row of tiles from column c0 to c1 (inclusive) on row r of layer z. */
  const row = (out, z, r, c0, c1) => rect(out, z, c0 * 2, r * 2, c1 - c0 + 1, 1);
  const LAYOUTS = {
    // the classic stepped pyramid with a head and a tail: 144 tiles
    tortoise() {
      const o = [];
      [[0, 1, 12], [1, 3, 10], [2, 2, 11], [3, 1, 12], [4, 1, 12], [5, 2, 11], [6, 3, 10], [7, 1, 12]].forEach(([r, a, b]) => row(o, 0, r, a, b));
      o.push([0, 7, 0], [26, 7, 0], [28, 7, 0]);
      rect(o, 1, 8, 2, 6, 6); rect(o, 2, 10, 4, 4, 4); rect(o, 3, 12, 6, 2, 2);
      o.push([13, 7, 4]);
      return o;
    },
    // a walled castle with four towers and a keep: 144 tiles
    fortress() {
      const o = [];
      rect(o, 0, 0, 0, 12, 7); // 84
      row(o, 1, 0, 0, 11); row(o, 1, 6, 0, 11); // 24
      rect(o, 1, 0, 2, 1, 5); rect(o, 1, 22, 2, 1, 5); // 10
      rect(o, 2, 0, 0, 2, 1); rect(o, 2, 20, 0, 2, 1); rect(o, 2, 0, 12, 2, 1); rect(o, 2, 20, 12, 2, 1); // towers: 8
      rect(o, 1, 8, 4, 4, 3); // keep: 12
      rect(o, 2, 10, 6, 2, 2); // 4
      o.push([10, 7, 3], [12, 7, 3]); // 2
      return o; // 84 + 24 + 10 + 8 + 12 + 4 + 2 = 144
    },
    // two wings around a body: 118 tiles
    butterfly() {
      const o = [];
      // left wing
      [[0, 0, 3], [1, 0, 4], [2, 1, 5], [3, 2, 5], [4, 1, 5], [5, 0, 4], [6, 0, 3]].forEach(([r, a, b]) => row(o, 0, r, a, b));
      // right wing (mirror around column 6.5 → columns 8..13)
      [[0, 10, 13], [1, 9, 13], [2, 8, 12], [3, 8, 12], [4, 8, 12], [5, 9, 13], [6, 10, 13]].forEach(([r, a, b]) => row(o, 0, r, a, b));
      // body
      rect(o, 0, 12, 0, 1, 7);
      rect(o, 1, 12, 1, 1, 5); rect(o, 2, 12, 2, 1, 3);
      // upper layers of the wings
      [[1, 1, 3], [2, 2, 4], [3, 3, 4], [4, 2, 4], [5, 1, 3]].forEach(([r, a, b]) => row(o, 1, r, a, b));
      [[1, 10, 12], [2, 9, 11], [3, 9, 10], [4, 9, 11], [5, 10, 12]].forEach(([r, a, b]) => row(o, 1, r, a, b));
      [[2, 3, 3], [3, 3, 4], [4, 3, 3]].forEach(([r, a, b]) => row(o, 2, r, a, b));
      [[2, 10, 10], [3, 9, 10], [4, 10, 10]].forEach(([r, a, b]) => row(o, 2, r, a, b));
      o.push([7, 7, 3], [19, 7, 3]);
      return o;
    },
    // a long deck between two pylons: 144 tiles
    bridge() {
      const o = [];
      rect(o, 0, 0, 0, 14, 5); // 70
      rect(o, 1, 0, 2, 14, 3); // 42
      rect(o, 2, 2, 2, 2, 3); rect(o, 2, 22, 2, 2, 3); // pylons: 12
      rect(o, 3, 2, 2, 2, 3); rect(o, 3, 22, 2, 2, 3); // 12
      rect(o, 4, 3, 3, 1, 2); rect(o, 4, 23, 3, 1, 2); // 4
      rect(o, 2, 11, 3, 2, 2); // 4
      return o;
    },
    // a diamond, narrow enough for a phone: 64 tiles
    diamond() {
      const o = [];
      [[0, 3, 4], [1, 2, 5], [2, 1, 6], [3, 0, 7], [4, 1, 6], [5, 2, 5], [6, 3, 4]].forEach(([r, a, b]) => row(o, 0, r, a, b)); // 32
      [[1, 3, 4], [2, 2, 5], [3, 1, 6], [4, 2, 5], [5, 3, 4]].forEach(([r, a, b]) => row(o, 1, r, a, b)); // 18
      [[2, 3, 4], [3, 2, 5], [4, 3, 4]].forEach(([r, a, b]) => row(o, 2, r, a, b)); // 8
      rect(o, 3, 6, 6, 2, 1); // 2
      rect(o, 0, 0, 0, 1, 1); rect(o, 0, 14, 0, 1, 1); rect(o, 0, 0, 12, 1, 1); rect(o, 0, 14, 12, 1, 1); // 4 corners
      return o;
    },
    // a stepped pyramid for small screens: 56 tiles
    pyramid() {
      const o = [];
      rect(o, 0, 0, 0, 6, 6); rect(o, 1, 2, 2, 4, 4); rect(o, 2, 4, 4, 2, 2);
      return o; // 36 + 16 + 4
    },
    // a plus sign with a tower in the middle: 64 tiles
    crossroads() {
      const o = [];
      rect(o, 0, 4, 0, 3, 9); rect(o, 0, 0, 6, 2, 3); rect(o, 0, 10, 6, 2, 3); // 27 + 6 + 6 = 39
      rect(o, 1, 4, 2, 3, 2); rect(o, 1, 4, 12, 3, 2); rect(o, 1, 4, 6, 3, 3); // 6 + 6 + 9 = 21
      rect(o, 2, 5, 7, 2, 2); // 4
      return o;
    },
  };

  /* ---------- the board: neighbours and the free-tile rule ---------- */
  /** Static neighbour lists of a layout: above (any higher tile overlapping), below, left and right (same layer,
      directly beside it with some vertical overlap), plus how far a row reaches to each side. */
  function board(pos) {
    const n = pos.length, above = [], below = [], left = [], right = [];
    for (let i = 0; i < n; i++) { above.push([]); below.push([]); left.push([]); right.push([]); }
    for (let i = 0; i < n; i++) {
      const [x, y, z] = pos[i];
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        const [X, Y, Z] = pos[j];
        const ox = Math.abs(X - x) < 2, oy = Math.abs(Y - y) < 2;
        if (Z > z && ox && oy) above[i].push(j);
        if (Z < z && ox && oy) below[i].push(j);
        if (Z === z && oy && X === x - 2) left[i].push(j);
        if (Z === z && oy && X === x + 2) right[i].push(j);
      }
    }
    const reach = (nb) => pos.map((_, i) => { const seen = new Set(), st = nb[i].slice(); while (st.length) { const j = st.pop(); if (!seen.has(j)) { seen.add(j); st.push(...nb[j]); } } return [...seen]; });
    return { pos, n, above, below, left, right, lreach: reach(left), rreach: reach(right) };
  }
  /** A tile is free when it is still there, nothing lies on it, and its left or its right side is open. */
  function isFree(B, alive, i) {
    if (!alive[i]) return false;
    if (B.above[i].some((j) => alive[j])) return false;
    return !B.left[i].some((j) => alive[j]) || !B.right[i].some((j) => alive[j]);
  }

  /* ---------- tiles ----------
     Faces 0-26: three suits (circles, leaves, stars) of 1 to 9; 27-30: the four winds; 31-33: moon, flame and gem;
     34-37: four flowers; 38-41: four seasons. A full set has four of each of 0-33 and one of each of 34-41: 144.
     Flowers match any flower and seasons any season. */
  const NFACE = 42;
  const key = (f) => (f >= 38 ? 38 : f >= 34 ? 34 : f);
  const matches = (a, b) => key(a) === key(b);
  /** Groups of four faces that make two matching pairs. */
  const QUADS = [];
  for (let f = 0; f < 34; f++) QUADS.push([f, f, f, f]);
  QUADS.push([34, 35, 36, 37], [38, 39, 40, 41]);

  /** Places pairs in reverse from an empty board (the last pair to remove first), so the board can always be
      cleared: every pair is free at the moment it is put down, with only the pairs put down before it (removed after
      it) around it. Returns the pairs in removal order, or null. `subset` limits it to the tiles still there. */
  function pairOrder(B, rng, subset) {
    const P = subset || B.pos.map((_, i) => i);
    const inP = new Uint8Array(B.n); P.forEach((i) => (inP[i] = 1));
    for (let attempt = 0; attempt < 60; attempt++) {
      const placed = new Uint8Array(B.n);
      const pairs = [];
      let left = P.length, ok = true;
      const canPlace = (i) => !placed[i] && B.below[i].every((j) => !inP[j] || placed[j]) && !B.above[i].some((j) => placed[j]);
      const freeIn = (i) => !B.above[i].some((j) => placed[j]) && (!B.left[i].some((j) => placed[j]) || !B.right[i].some((j) => placed[j]));
      const dead = (i) => !placed[i] && (B.above[i].some((j) => placed[j]) || (B.lreach[i].some((j) => placed[j]) && B.rreach[i].some((j) => placed[j])));
      const near = (i) => [i].concat(B.lreach[i], B.rreach[i], B.below[i]);
      const breaks = (a, b) => near(a).concat(near(b)).some((j) => inP[j] && dead(j));
      while (left > 0) {
        const cands = rng.shuffle(P.filter((i) => canPlace(i) && freeIn(i)));
        let done = false;
        for (let a = 0; a < cands.length && !done; a++) {
          const p = cands[a];
          placed[p] = 1;
          const qs = rng.shuffle(P.filter((i) => canPlace(i)));
          for (const q of qs) {
            placed[q] = 1;
            if (freeIn(p) && freeIn(q) && !breaks(p, q)) { pairs.push([p, q]); done = true; break; }
            placed[q] = 0;
          }
          if (!done) placed[p] = 0;
          if (a > 12) break;
        }
        if (!done) { ok = false; break; }
        left -= 2;
      }
      if (ok) return pairs.reverse();
    }
    return null;
  }

  /** A new deal: faces for every tile so the board can be cleared. diff 'easy' keeps the two pairs of a kind close
      together in the solution; 'normal' and 'hard' spread them out. */
  function deal(B, rng, diff) {
    const order = pairOrder(B, rng);
    if (!order) return null;
    const need = order.length;
    const quads = rng.shuffle(QUADS.slice());
    const facePairs = [];
    for (const q of quads) {
      if (facePairs.length >= need) break;
      const f = q[0] === q[1] ? q.slice() : rng.shuffle(q.slice());
      facePairs.push([[f[0], f[1]], [f[2], f[3]]]);
    }
    let list;
    if (diff === 'easy') list = facePairs.flat();
    else {
      list = rng.shuffle(facePairs.flat());
    }
    list = list.slice(0, need);
    const faces = new Array(B.n).fill(-1);
    order.forEach(([a, b], k) => { faces[a] = list[k][0]; faces[b] = list[k][1]; });
    return { faces, order };
  }

  /** Faces in matching pairs for the tiles still on the board, so they can be dealt again. */
  function pairUp(faces, idx) {
    const by = {};
    idx.forEach((i) => (by[key(faces[i])] = by[key(faces[i])] || []).push(faces[i]));
    const out = [];
    Object.values(by).forEach((l) => { for (let k = 0; k + 1 < l.length; k += 2) out.push([l[k], l[k + 1]]); });
    return out;
  }
  /** Shuffle the tiles still on the board so they can be cleared again (when the positions allow it at all). */
  function reshuffle(B, faces, alive, rng) {
    const idx = [];
    alive.forEach((a, i) => { if (a) idx.push(i); });
    const out = faces.slice();
    const order = pairOrder(B, rng, idx);
    if (order) {
      const pairs = rng.shuffle(pairUp(faces, idx));
      order.forEach(([a, b], k) => { const p = rng.shuffle(pairs[k].slice()); out[a] = p[0]; out[b] = p[1]; });
      return { faces: out, sure: true };
    }
    const f = rng.shuffle(idx.map((i) => faces[i]));
    idx.forEach((i, k) => (out[i] = f[k]));
    return { faces: out, sure: false };
  }
  /** Every pair of matching free tiles. */
  function freePairs(B, faces, alive) {
    const by = {};
    for (let i = 0; i < B.n; i++) if (isFree(B, alive, i)) (by[key(faces[i])] = by[key(faces[i])] || []).push(i);
    const out = [];
    Object.values(by).forEach((l) => { for (let a = 0; a < l.length; a++) for (let b = a + 1; b < l.length; b++) out.push([l[a], l[b]]); });
    return out;
  }
  /** Can the board still be cleared from here? Depth-first search within a budget of positions: true, false, or
      null when the budget ran out. A kind whose remaining tiles are all free is always safe to take first. */
  function solvable(B, faces, alive0, budget) {
    const alive = alive0.slice(), count = {}, memo = new Set();
    let left = 0, nodes = 0;
    alive.forEach((a, i) => { if (a) { left++; count[key(faces[i])] = (count[key(faces[i])] || 0) + 1; } });
    function go() {
      if (left === 0) return true;
      if (++nodes > budget) return null;
      const id = alive.map((a) => (a ? 1 : 0)).join('');
      if (memo.has(id)) return false;
      const by = {};
      for (let i = 0; i < B.n; i++) if (isFree(B, alive, i)) (by[key(faces[i])] = by[key(faces[i])] || []).push(i);
      let moves = [];
      for (const k in by) {
        const l = by[k];
        if (l.length < 2) continue;
        if (l.length === count[k]) { moves = [[l[0], l[1]]]; break; }
        for (let a = 0; a < l.length; a++) for (let b = a + 1; b < l.length; b++) moves.push([l[a], l[b]]);
      }
      let unknown = false;
      for (const [a, b] of moves) {
        alive[a] = alive[b] = false; left -= 2; count[key(faces[a])] -= 2;
        const r = go();
        alive[a] = alive[b] = true; left += 2; count[key(faces[a])] += 2;
        if (r === true) return true;
        if (r === null) { unknown = true; break; }
      }
      if (unknown) return null;
      memo.add(id);
      return false;
    }
    return go();
  }
  /** The pair to show as a hint: one after which the board can still be cleared, if the search finds one. */
  function hintPair(B, faces, alive) {
    const pairs = freePairs(B, faces, alive);
    if (!pairs.length) return null;
    let maybe = null;
    for (const [a, b] of pairs) {
      const next = alive.slice();
      next[a] = next[b] = false;
      const r = solvable(B, faces, next, 2500);
      if (r === true) return [a, b];
      if (r === null && !maybe) maybe = [a, b];
    }
    return maybe || pairs[0];
  }

  /* ---------- tile art (viewBox 0 0 40 52) ---------- */
  const INK = '#231F2A', CREAM = '#FFFCF3';
  const SUIT_COL = ['#2F68B5', '#3E8E4F', '#D6453D'];
  const sk = (w) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
  const fx = (n) => +n.toFixed(2);
  function starPath(cx, cy, R, r, n) {
    const p = [];
    for (let i = 0; i < n * 2; i++) {
      const a = (-90 + (i * 180) / n) * Math.PI / 180, q = i % 2 ? r : R;
      p.push(fx(cx + q * Math.cos(a)) + ' ' + fx(cy + q * Math.sin(a)));
    }
    return 'M' + p.join('L') + 'z';
  }
  const SUIT_SYM = [
    `<circle cx="20" cy="38.5" r="7.2" fill="${SUIT_COL[0]}" ${sk(1.7)}/><circle cx="20" cy="38.5" r="2.6" fill="${CREAM}" ${sk(1.3)}/>`,
    `<path d="M12.6 46c-.4-9.6 5.4-15 14.8-15.4.4 9.6-5.4 15-14.8 15.4z" fill="${SUIT_COL[1]}" ${sk(1.7)}/><path d="M14.6 44l9.6-9.6" fill="none" stroke="${CREAM}" stroke-width="1.5" stroke-linecap="round"/>`,
    `<path d="${starPath(20, 39, 8.6, 3.9, 5)}" fill="${SUIT_COL[2]}" ${sk(1.7)}/>`,
  ];
  const digit = (n, col) => `<text x="20" y="25.5" text-anchor="middle" font-family="Nunito, ui-rounded, system-ui, sans-serif" font-weight="900" font-size="23" fill="${col}" stroke="${INK}" stroke-width="1.5" paint-order="stroke">${n}</text>`;
  const disc = (col) => `<circle cx="20" cy="26" r="13.5" fill="${col}" ${sk(1.8)}/>`;
  const petals = (n, col) => {
    let s = '';
    for (let i = 0; i < n; i++) s += `<ellipse cx="20" cy="16.4" rx="${n > 5 ? 2.9 : 3.6}" ry="6" fill="${col}" ${sk(1.4)} transform="rotate(${fx((360 / n) * i)} 20 22.5)"/>`;
    return s + `<circle cx="20" cy="22.5" r="3.4" fill="#F2C641" ${sk(1.4)}/>`;
  };
  const stem = `<path d="M20 29v15" fill="none" ${sk(2.2)}/><path d="M20 29v15" fill="none" stroke="#4E9F5E" stroke-width="1.2" stroke-linecap="round"/><path d="M20 39c3.4-.2 6-2 6.6-5-3.4 0-6 1.8-6.6 5z" fill="#4E9F5E" ${sk(1.3)}/>`;
  const FLOWER_FRAME = `<rect x="3.5" y="3.5" width="33" height="45" rx="5" fill="none" stroke="#C2417A" stroke-width="2" stroke-dasharray="4 3"/>`;
  const SEASON_FRAME = `<rect x="3.5" y="3.5" width="33" height="45" rx="5" fill="none" stroke="#C7651C" stroke-width="2.4" stroke-dasharray=".1 4" stroke-linecap="round"/>`;
  function faceArt(f) {
    if (f < 27) { const s = (f / 9) | 0; return digit((f % 9) + 1, SUIT_COL[s]) + SUIT_SYM[s]; }
    if (f < 31) return disc('#7B5CC8') + `<path d="M20 15.4l7.4 8.8h-4.6v11.2h-5.6V24.2h-4.6z" fill="${CREAM}" ${sk(1.6)} transform="rotate(${(f - 27) * 90} 20 26)"/>`;
    if (f === 31) return disc('#22324F') + `<path d="M23.6 16.2a10 10 0 1 0 5.2 15.6 8 8 0 1 1-5.2-15.6z" fill="#F2C641" ${sk(1.5)}/>`;
    if (f === 32) return `<path d="M20 9.5c2.6 6 10.6 9.4 10.6 18.6a10.6 10.6 0 0 1-21.2 0c0-4.6 2.4-7.4 5-9.6.2 3.4 1.2 5.6 3.2 6.4-.8-6 .4-11 2.4-15.4z" fill="#EE8E33" ${sk(1.8)}/><path d="M20 26c1.6 3 4.4 4.4 4.4 7.6a4.4 4.4 0 0 1-8.8 0c0-2.6 2-4.6 4.4-7.6z" fill="#F2C641" ${sk(1.3)}/>`;
    if (f === 33) return `<path d="M9 21l5.4-7.6h11.2L31 21 20 39z" fill="#2E9C9A" ${sk(1.8)}/><path d="M9 21h22M16.6 21L20 39l3.4-18M14.4 13.4l2.2 7.6L20 13.4l3.4 7.6 2.2-7.6" fill="none" ${sk(1.2)}/><path d="M12.4 19.4l2.6-3.6" stroke="rgba(255,255,255,.7)" stroke-width="1.6" stroke-linecap="round"/>`;
    if (f < 38) {
      const k = f - 34, pink = '#E0679A';
      if (k === 3) return FLOWER_FRAME + stem + `<path d="M13.2 15.6l3.4 4 3.4-6 3.4 6 3.4-4v9.2a6.8 6.8 0 0 1-13.6 0z" fill="${pink}" ${sk(1.5)}/>`;
      return FLOWER_FRAME + stem + petals([4, 5, 6][k], pink);
    }
    const k = f - 38;
    if (k === 0) return SEASON_FRAME + `<path d="M20 42V27" fill="none" ${sk(2.4)}/><path d="M20 30c-1-5.4-5.4-8.6-10.6-8.4.6 5.4 4.8 8.8 10.6 8.4zM20 27c.6-5.8 5-9.4 10.6-9.6-.2 5.8-4.6 9.6-10.6 9.6z" fill="#4E9F5E" ${sk(1.6)}/><path d="M11 42.5h18" ${sk(2.2)}/>`;
    if (k === 1) {
      let rays = '';
      for (let i = 0; i < 8; i++) rays += `<path d="M20 11.6v4.4" ${sk(2.2)} transform="rotate(${i * 45} 20 26)"/>`;
      return SEASON_FRAME + rays + `<circle cx="20" cy="26" r="7.6" fill="#F2C641" ${sk(1.8)}/>`;
    }
    if (k === 2) return SEASON_FRAME + `<path d="M20 34v9" ${sk(2)}/><path d="${starPath(20, 25, 11.5, 5.4, 5)}" fill="#EE8E33" ${sk(1.7)}/><path d="M20 34V22" fill="none" stroke="${INK}" stroke-width="1.2" stroke-linecap="round"/>`;
    let flake = '';
    for (let i = 0; i < 3; i++) flake += `<g transform="rotate(${i * 60} 20 26)"><path d="M20 13v26M17 15.6l3 2.6 3-2.6M17 36.4l3-2.6 3 2.6" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 13v26M17 15.6l3 2.6 3-2.6M17 36.4l3-2.6 3 2.6" fill="none" stroke="#7FB3E6" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></g>`;
    return SEASON_FRAME + flake;
  }
  const SUIT_NAME = [T('Circles', 'Cirkels'), T('Leaves', 'Bladeren'), T('Stars', 'Sterren')];
  const OTHER_NAME = [T('North wind', 'Noordenwind'), T('East wind', 'Oostenwind'), T('South wind', 'Zuidenwind'), T('West wind', 'Westenwind'),
    T('Moon', 'Maan'), T('Flame', 'Vlam'), T('Gem', 'Edelsteen'),
    T('Flower: four petals', 'Bloem: vier blaadjes'), T('Flower: five petals', 'Bloem: vijf blaadjes'), T('Flower: six petals', 'Bloem: zes blaadjes'), T('Flower: tulip', 'Bloem: tulp'),
    T('Season: spring', 'Seizoen: lente'), T('Season: summer', 'Seizoen: zomer'), T('Season: autumn', 'Seizoen: herfst'), T('Season: winter', 'Seizoen: winter')];
  const faceName = (f) => (f < 27 ? SUIT_NAME[(f / 9) | 0] + ' ' + ((f % 9) + 1) : OTHER_NAME[f - 27]);

  /* ---------- layouts, difficulties and levels ---------- */
  const LAYOUT_NAME = {
    crossroads: T('Crossroads', 'Kruispunt'), pyramid: T('Pyramid', 'Piramide'), diamond: T('Diamond', 'Ruit'), butterfly: T('Butterfly', 'Vlinder'),
    bridge: T('Bridge', 'Brug'), fortress: T('Fortress', 'Burcht'), tortoise: T('Tortoise', 'Schildpad'),
  };
  const ORDER = ['crossroads', 'pyramid', 'diamond', 'butterfly', 'bridge', 'fortress', 'tortoise'];
  const BOARDS = {};
  const boardOf = (id) => BOARDS[id] || (BOARDS[id] = board(LAYOUTS[id]()));
  const SIZE = { crossroads: 64, pyramid: 56, diamond: 64, butterfly: 118, bridge: 144, fortress: 144, tortoise: 144 };
  const LAYOUT_CHOICES = ORDER.map((id) => [id, LAYOUT_NAME[id] + ' · ' + SIZE[id]]);
  const DIFFS = [['easy', T('Easy', 'Makkelijk')], ['normal', T('Normal', 'Normaal')], ['hard', T('Hard', 'Moeilijk')]];
  // shuffles per round, whether blocked tiles are shaded, and seconds per tile for 3 and 2 stars in the levels
  const DIFF = { easy: { shuffles: 3, dim: true, s3: 4.5, s2: 8 }, normal: { shuffles: 2, dim: true, s3: 5, s2: 9 }, hard: { shuffles: 1, dim: false, s3: 5.5, s2: 10 } };
  const LV_LAYOUTS = ['crossroads', 'pyramid', 'diamond', 'crossroads', 'pyramid', 'diamond', 'butterfly', 'bridge', 'butterfly', 'fortress', 'bridge', 'tortoise'];
  const levels = {
    count: 36,
    worlds: [[T('Easy', 'Makkelijk'), 1], [T('Normal', 'Normaal'), 13], [T('Hard', 'Moeilijk'), 25]],
    get(n) {
      n = Math.max(1, Math.min(36, n));
      const diff = ['easy', 'normal', 'hard'][((n - 1) / 12) | 0], layout = LV_LAYOUTS[(n - 1) % 12], D = DIFF[diff], tiles = SIZE[layout];
      const t3 = Math.round(tiles * D.s3), t2 = Math.round(tiles * D.s2);
      return {
        options: { layout, level: diff },
        goal: T('Clear the ', 'Ruim de ') + LAYOUT_NAME[layout].toLowerCase() + T(' (' + tiles + ' tiles)', ' op (' + tiles + ' tegels)'),
        stars: [t2 * 2, t2, t3],
        starsText: T('Stars: 2★ within ' + App.fmtTime(t2) + ', 3★ within ' + App.fmtTime(t3) + '.', 'Sterren: 2★ binnen ' + App.fmtTime(t2) + ', 3★ binnen ' + App.fmtTime(t3) + '.'),
      };
    },
  };

  const TUNE = [
    { key: 'shuffle', name: T('Shuffle penalty', 'Straf voor schudden'), desc: T('Seconds added to your time for every shuffle.', 'Seconden die bij je tijd komen voor elke keer schudden.'), min: 0, max: 120, step: 5, def: 30, fmt: (v) => v + ' s' },
    { key: 'hint', name: T('Hint penalty', 'Straf voor een hint'), desc: T('Seconds added to your time for every hint.', 'Seconden die bij je tijd komen voor elke hint.'), min: 0, max: 60, step: 5, def: 15, fmt: (v) => v + ' s' },
    { key: 'extra', name: T('Extra shuffles', 'Extra keer schudden'), desc: T('Shuffles on top of what the difficulty gives.', 'Keer schudden bovenop wat de moeilijkheid geeft.'), min: 0, max: 5, step: 1, def: 0, restart: true },
    { key: 'depth', name: T('Tile depth', 'Dikte van de tegels'), desc: T('How thick the tiles look.', 'Hoe dik de tegels eruitzien.'), min: 0.5, max: 1.6, step: 0.1, def: 1, feel: true, fmt: (v) => Math.round(v * 100) + '%' },
  ];

  App.tileMatchRules = { LAYOUTS, ORDER, SIZE, board, boardOf, isFree, matches, pairOrder, deal, reshuffle, freePairs, solvable, hintPair, faceName, NFACE };

  App.register({
    id: 'tile-match',
    name: T('Tile Match', 'Tegels Matchen'),
    cat: 'puzzle',
    by: 'IAMichan',
    added: '2026-12-09',
    desc: T('Clear stacked tiles two by two: only free tiles can be matched.', 'Ruim gestapelde tegels twee aan twee op: alleen vrije tegels mogen weg.'),
    tags: 'tiles tegels match matchen solitaire stapel shanghai patience pairs paren mahjong mahjongg',
    icon: '<path d="M8 10H5a1.5 1.5 0 0 0-1.5 1.5v7A1.5 1.5 0 0 0 5 20h5a1.5 1.5 0 0 0 1.5-1.5V15"/><path d="M16 10h3a1.5 1.5 0 0 1 1.5 1.5v7A1.5 1.5 0 0 1 19 20h-5a1.5 1.5 0 0 1-1.5-1.5V15"/><rect x="8" y="4" width="8" height="11" rx="1.5"/><circle cx="12" cy="9.5" r="1.8"/>',
    /* Illustrated tile: a selected tile lying on two others, its matching star on the one below. */
    art: (function () {
      const K = '#231F2A', O = `stroke="${K}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;
      const S = `stroke="${K}" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"`;
      const t = (x, y, face) => `<rect x="${x + 2.6}" y="${y + 2.6}" width="14" height="18" rx="2.6" fill="#E2CFA4" ${O}/>` +
        `<rect x="${x}" y="${y}" width="14" height="18" rx="2.6" fill="${face}" ${O}/>` +
        `<path d="M${x + 2.4} ${y + 2.6}h4" stroke="rgba(255,255,255,.9)" stroke-width="1.4" stroke-linecap="round"/>`;
      const st = (x, y, R) => `<path d="${starPath(x, y, R, R * 0.45, 5)}" fill="#D6453D" ${S}/>`;
      return `<rect x="1" y="1" width="46" height="46" rx="11" fill="#3A78C9" ${O}/>` +
        `<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/>` +
        `<ellipse cx="24" cy="42.5" rx="17" ry="2.6" fill="rgba(35,31,42,.24)"/>` +
        t(5.5, 21, CREAM) + `<circle cx="12.5" cy="33" r="3.6" fill="#2F68B5" ${S}/><circle cx="12.5" cy="33" r="1.3" fill="${CREAM}" ${S}/>` +
        t(25.5, 21, CREAM) + st(32.5, 32.6, 4.8) +
        t(15.5, 6, '#F7D86A') + st(22.5, 15.6, 5.6);
    })(),
    help: T(
      '<p>Clear the board by removing matching tiles two at a time. Tap a tile, then a second tile with the same picture.</p>'
      + '<h3>Free tiles</h3><p>A tile is <b>free</b> when nothing lies on top of it and its left or right side is open. Only free tiles can be taken. On Easy and Normal the tiles that are still blocked are shaded.</p>'
      + '<h3>The tiles</h3><ul><li>Circles, leaves and stars from 1 to 9: same symbol and same number.</li><li>Four winds (arrows), the moon, the flame and the gem: the same picture.</li>'
      + '<li><b>Flowers</b> (dashed pink frame) match any other flower, and <b>seasons</b> (dotted orange frame) any other season.</li></ul>'
      + '<h3>Help</h3><p>Every deal can be cleared, but a careless choice can leave you stuck. <b>Hint</b> shows a pair that keeps the board solvable, <b>Undo</b> takes back a pair and <b>Shuffle</b> deals the remaining tiles again so they can be cleared once more. Hints and shuffles add seconds to your time. Use <b>Zoom</b> on a small screen and drag the board to look around.</p>'
      + '<p>In the levels you clear every layout on Easy, Normal and Hard. Zen mode has no clock and as many shuffles as you like.</p>',
      '<p>Ruim het bord op door steeds twee gelijke tegels weg te halen. Tik op een tegel en dan op een tweede tegel met dezelfde afbeelding.</p>'
      + '<h3>Vrije tegels</h3><p>Een tegel is <b>vrij</b> als er niets op ligt en zijn linker- of rechterkant open is. Alleen vrije tegels mogen weg. Bij Makkelijk en Normaal zijn de tegels die nog vastzitten donkerder.</p>'
      + '<h3>De tegels</h3><ul><li>Cirkels, bladeren en sterren van 1 tot 9: hetzelfde symbool en hetzelfde getal.</li><li>Vier windrichtingen (pijlen), de maan, de vlam en de edelsteen: dezelfde afbeelding.</li>'
      + '<li><b>Bloemen</b> (gestreepte roze rand) passen bij elke andere bloem, en <b>seizoenen</b> (gestippelde oranje rand) bij elk ander seizoen.</li></ul>'
      + '<h3>Hulp</h3><p>Elk spel is op te lossen, maar met een onhandige keuze kun je vast komen te zitten. <b>Hint</b> wijst een paar aan waarna het bord nog op te lossen is, <b>Ongedaan</b> haalt een paar terug en <b>Schudden</b> deelt de overgebleven tegels opnieuw zodat ze weer op te lossen zijn. Hints en schudden tellen seconden bij je tijd op. Gebruik <b>Zoom</b> op een klein scherm en sleep het bord om rond te kijken.</p>'
      + '<p>In de levels ruim je elke vorm op bij Makkelijk, Normaal en Moeilijk. Zen heeft geen klok en zo vaak schudden als je wilt.</p>'),
    controls: [
      { keys: 'Arrows', pad: 'dpad', do: T('Move between the tiles you can reach', 'Ga naar de tegels die je kunt pakken') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Tap a tile', 'Tik op een tegel'), do: T('Pick a tile', 'Tegel kiezen') },
      { keys: 'S', pad: 'X', touch: T('Tap Shuffle', 'Tik op Schudden'), do: T('Shuffle', 'Schudden') },
      { keys: 'Z', pad: 'Y', touch: T('Tap Zoom', 'Tik op Zoom'), do: T('Zoom', 'Zoomen') },
      { keys: 'Ctrl+Z', pad: 'LB', touch: T('Tap the Undo button', 'Tik op Ongedaan maken'), do: T('Undo', 'Ongedaan maken') },
      { keys: 'H', pad: 'RB', touch: T('Tap the Hint button', 'Tik op Hint'), do: T('Hint', 'Hint') },
    ],
    tutorial: {
      options: { layout: 'pyramid', level: 'easy' },
      seed: 2026,
      steps: [
        { target: '.tm-scroll', text: T('Clear the board two matching tiles at a time. Only free tiles count: nothing on top and an open left or right side.', 'Ruim het bord op met steeds twee gelijke tegels. Alleen vrije tegels tellen: niets erop en links of rechts open.') },
        { target: '.tm-scroll', waitFor: 'match', text: T('The shaded tiles are blocked. Tap a bright tile and then a second bright tile with the same picture.', 'De donkere tegels zitten vast. Tik op een lichte tegel en dan op een tweede lichte tegel met dezelfde afbeelding.') },
        { target: '.tm-tools', text: T('Stuck? Hint shows a safe pair, Undo takes one back and Shuffle deals the rest again. Now clear the pyramid!', 'Vast? Hint wijst een veilig paar aan, Ongedaan haalt er een terug en Schudden deelt de rest opnieuw. Ruim nu de piramide op!') },
      ],
    },
    score: { unit: 'time', better: 'min' },
    daily: true,
    zen: { hide: ['t'] },
    undo: true,
    hints: { cost: T('Adds seconds to your time', 'Telt seconden bij je tijd op') },
    levels,
    tune: TUNE,
    achievements: [
      { id: 'tortoise', name: T('Slow and steady', 'Rustig aan'), desc: T('Clear the Tortoise.', 'Ruim de schildpad op.'), icon: 'flag', test: (e) => !!(e.win && e.data && e.data.layout === 'tortoise') },
      { id: 'fast', name: T('Quick hands', 'Snelle handen'), desc: T('Clear a 144-tile layout within 6 minutes.', 'Ruim een vorm van 144 tegels op binnen 6 minuten.'), icon: 'bolt', test: (e) => !!(e.win && e.mode !== 'zen' && e.data && e.data.tiles === 144 && e.score <= 360) },
      { id: 'pure', name: T('No help needed', 'Geen hulp nodig'), desc: T('Clear a board without hints, shuffles or Undo.', 'Ruim een bord op zonder hints, schudden of Ongedaan.'), icon: 'starFill', test: (e) => !!(e.win && e.data && !e.data.shuffles && !e.data.undos && !e.hints) },
      { id: 'hard', name: T('Tile master', 'Tegelmeester'), desc: T('Clear a 144-tile layout on Hard.', 'Ruim een vorm van 144 tegels op bij Moeilijk.'), icon: 'crown', test: (e) => !!(e.win && e.data && e.data.diff === 'hard' && e.data.tiles === 144) },
      { id: 'tour', name: T('World tour', 'Wereldreis'), desc: T('Clear all seven layouts.', 'Ruim alle zeven vormen op.'), icon: 'trophy', test: (e) => !!(e.data && e.data.layouts >= 7) },
      { id: 'zen', name: T('Quiet mind', 'Rust in je hoofd'), desc: T('Clear a board in Zen mode.', 'Ruim een bord op in Zen.'), icon: 'sparkle', test: (e) => !!(e.win && e.mode === 'zen') },
    ],
    css: `
    .tm { width: 100%; max-width: 1000px; display: flex; flex-direction: column; align-items: center; gap: 10px; }
    .tm-scroll { width: 100%; overflow: auto; border-radius: 18px; border: 2px solid var(--ill-ink); box-shadow: 0 3px 0 var(--ill-ink);
      background: radial-gradient(color-mix(in srgb, var(--ink) 7%, transparent) 1px, transparent 1.4px) 0 0 / 14px 14px, color-mix(in srgb, var(--c-puzzle) 14%, var(--surface));
      overscroll-behavior: contain; position: relative; }
    .tm-scroll.zoomed { cursor: grab; }
    /* isolate: tiles get z-index 1..n (n up to 144) for their draw order; keep that stacking inside the board so it never rises above dialogs (z-index 100) */
    .tm-board { position: relative; margin: 0 auto; isolation: isolate; }
    .tm-t { position: absolute; padding: 0; margin: 0; border: 1.5px solid ${INK}; border-radius: calc(var(--u) * .3); background: ${CREAM}; color: ${INK}; cursor: pointer;
      box-shadow: var(--sd) var(--sd) 0 0 #E2CFA4, var(--sd) var(--sd) 0 1.5px ${INK}; transition: transform .12s var(--ease), filter .15s, background .12s; -webkit-tap-highlight-color: transparent; }
    .tm-t svg { width: 100%; height: 100%; display: block; pointer-events: none; }
    .tm-t:disabled { cursor: default; }
    .tm.dim .tm-t.blk { filter: brightness(.8) saturate(.55); }
    .tm-t.sel { background: #F7D86A; transform: translate(-1px, -3px); box-shadow: var(--sd) calc(var(--sd) + 3px) 0 0 #E2CFA4, var(--sd) calc(var(--sd) + 3px) 0 1.5px ${INK}; }
    .tm-t.hint { animation: tm-hint .8s ease-in-out 4; background: #FBE7A1; }
    .tm-t.no { animation: tm-no .3s; }
    .tm-t.out { animation: tm-out .24s ease-in forwards; pointer-events: none; }
    .tm-t[hidden] { display: none; }
    .tm-t:focus-visible { outline: 3px solid var(--ink); outline-offset: 2px; z-index: 99999 !important; }
    .tm-tools { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; }
    .tm-note { font-size: 14px; color: var(--muted); text-align: center; min-height: 20px; max-width: 520px; }
    .tm-note b { color: var(--ink); }
    .tm-stuck { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 12px 16px; border: 2px solid var(--ill-ink); border-radius: 16px; background: var(--surface); box-shadow: 0 3px 0 var(--ill-ink); }
    .tm-stuck b { font-size: 15.5px; }
    .tm-stuck div { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; }
    .tm-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
    @keyframes tm-hint { 0%, 100% { transform: none; } 50% { transform: translateY(-4px); } }
    @keyframes tm-no { 25% { transform: translateX(-3px); } 75% { transform: translateX(3px); } }
    @keyframes tm-out { to { transform: translateY(-10px) scale(.85); opacity: 0; } }
    @media (prefers-reduced-motion: reduce) { .tm-t, .tm-t.hint, .tm-t.no, .tm-t.out { animation: none; transition: none; } }
    `,

    mount(root, ctx) {
      const { h } = ctx;
      const layoutId = (() => { const v = ctx.option('layout', ctx.mode === 'daily' ? 'butterfly' : 'tortoise'); return LAYOUTS[v] ? v : 'tortoise'; })();
      const diff = (() => { const v = ctx.option('level', 'normal'); return DIFF[v] ? v : 'normal'; })();
      const D = DIFF[diff], B = boardOf(layoutId), n = B.n;
      const shuffleMax = ctx.zen ? Infinity : D.shuffles + ctx.tune('extra');

      // ----- state -----
      let faces, alive, sel = null, over = false, shuffles = 0, hintsUsed = 0, undos = 0, penalty = 0;
      const history = [];
      const saved = ctx.load();
      if (saved && saved.v === 1 && saved.L === layoutId && saved.D === diff && Array.isArray(saved.f) && saved.f.length === n && typeof saved.a === 'string' && saved.a.length === n) {
        faces = saved.f.slice(); alive = saved.a.split('').map((c) => c === '1');
        shuffles = saved.sh || 0; hintsUsed = saved.hi || 0; undos = saved.un || 0; penalty = saved.pen || 0;
      } else {
        const d = deal(B, ctx.rng, diff);
        faces = d.faces; alive = new Array(n).fill(true);
      }
      const leftCount = () => alive.filter(Boolean).length;

      // ----- UI -----
      const bar = ctx.bar([
        { key: 't', label: T('Time', 'Tijd'), value: '0:00', hl: true },
        { key: 'n', label: T('Tiles', 'Tegels'), value: leftCount() },
        { key: 'p', label: T('Pairs', 'Paren'), value: 0 },
        { key: 's', label: T('Shuffles', 'Schudden'), value: ctx.zen ? '∞' : shuffleMax },
      ]);
      const timer = ctx.timer((sec) => bar.set('t', ctx.fmtTime(sec + penalty)));
      if (saved && saved.t) timer.reset(saved.t);
      const opts = h('div', { class: 'g-row' }, ctx.optionSeg('layout', LAYOUT_CHOICES, ctx.mode === 'daily' ? 'butterfly' : 'tortoise'), ctx.optionSeg('level', DIFFS, 'normal'));
      const sprite = h('div', { html: '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' + Array.from({ length: NFACE }, (_, f) => `<symbol id="tm-f${f}" viewBox="0 0 40 52">${faceArt(f)}</symbol>`).join('') + '</defs></svg>' });
      const boardEl = h('div', { class: 'tm-board', role: 'group', 'aria-label': T('Tiles', 'Tegels') + ': ' + LAYOUT_NAME[layoutId] });
      const scroll = h('div', { class: 'tm-scroll' }, boardEl);
      const note = h('div', { class: 'tm-note' });
      const live = h('div', { class: 'tm-sr', 'aria-live': 'polite' });
      const shuffleBtn = ctx.btn(T('Shuffle', 'Schudden'), () => shuffle(), 'tm-shuffle', 'restart');
      const zoomBtn = ctx.btn(T('Zoom', 'Zoom'), () => zoomStep(), 'tm-zoom', 'search');
      const tools = h('div', { class: 'tm-tools' }, shuffleBtn, zoomBtn);
      const wrap = h('div', { class: 'tm' + (D.dim ? ' dim' : '') }, sprite, scroll, note, tools, live);
      root.append(bar, opts, wrap);

      const els = B.pos.map((p, i) => {
        const el = h('button', { type: 'button', class: 'tm-t', html: '<svg viewBox="0 0 40 52" aria-hidden="true"><use href="#tm-f0"/></svg>', onclick: () => pick(i) });
        el._f = -1;
        boardEl.appendChild(el);
        return el;
      });
      // draw order: lower layers first, and within a layer from the top left, so a tile's side lies under its neighbour
      const drawOrder = B.pos.map((p, i) => i).sort((a, b) => B.pos[a][2] - B.pos[b][2] || B.pos[a][0] - B.pos[b][0] || B.pos[a][1] - B.pos[b][1]);
      drawOrder.forEach((i, k) => (els[i].style.zIndex = k + 1));

      // ----- size and zoom -----
      const maxX = Math.max(...B.pos.map((p) => p[0])) + 2, maxY = Math.max(...B.pos.map((p) => p[1])) + 2, maxZ = Math.max(...B.pos.map((p) => p[2]));
      const ZOOMS = [1, 1.6, 2.3];
      let zoom = 0, fitU = 20, lastW = 0, viewH = 400;
      function place() {
        const u = fitU * ZOOMS[zoom], vy = u * 1.3, dz = u * 0.22, sd = Math.max(1.5, u * 0.16 * ctx.tune('depth')), pad = u * 0.5;
        boardEl.style.setProperty('--u', u + 'px');
        boardEl.style.setProperty('--sd', sd + 'px');
        boardEl.style.width = Math.ceil(maxX * u + maxZ * dz + sd + pad * 2 + 2) + 'px';
        boardEl.style.height = Math.ceil(maxY * vy + maxZ * dz + sd + pad * 2 + 4) + 'px';
        B.pos.forEach(([x, y, z], i) => {
          const s = els[i].style;
          s.left = (pad + maxZ * dz + x * u - z * dz) + 'px';
          s.top = (pad + maxZ * dz + y * vy - z * dz + 3) + 'px';
          s.width = (2 * u - 1) + 'px';
          s.height = (2 * vy - 1) + 'px';
        });
      }
      function fit() {
        const w = scroll.clientWidth;
        if (!w) return;
        lastW = w;
        const top = scroll.getBoundingClientRect().top + window.scrollY;
        const availH = Math.max(230, window.innerHeight - Math.max(0, top - window.scrollY) - 120);
        const uw = (w - 6) / (maxX + maxZ * 0.22 + 1.3), uh = availH / (maxY * 1.3 + maxZ * 0.22 + 1.4);
        fitU = Math.max(9, Math.min(34, uw, uh));
        viewH = availH;
        place();
        zoomHeight();
      }
      /** Zoomed in, the board scrolls inside a frame as tall as the screen allows. */
      const zoomHeight = () => (scroll.style.height = zoom ? Math.ceil(Math.min(parseFloat(boardEl.style.height) + 4, Math.max(viewH, 300))) + 'px' : '');
      function zoomStep() {
        const cx = (scroll.scrollLeft + scroll.clientWidth / 2) / Math.max(1, scroll.scrollWidth), cy = (scroll.scrollTop + scroll.clientHeight / 2) / Math.max(1, scroll.scrollHeight);
        zoom = (zoom + 1) % ZOOMS.length;
        place();
        zoomHeight();
        scroll.classList.toggle('zoomed', zoom > 0);
        scroll.scrollLeft = cx * scroll.scrollWidth - scroll.clientWidth / 2;
        scroll.scrollTop = cy * scroll.scrollHeight - scroll.clientHeight / 2;
        zoomBtn.setAttribute('aria-label', T('Zoom', 'Zoom') + ' ' + Math.round(ZOOMS[zoom] * 100) + '%');
        zoomBtn.lastChild.textContent = zoom ? Math.round(ZOOMS[zoom] * 100) + '%' : T('Zoom', 'Zoom');
      }
      // drag to look around while zoomed in (mouse; touch scrolls natively)
      let drag = null;
      ctx.on(scroll, 'pointerdown', (e) => { if (zoom && e.pointerType === 'mouse') drag = { x: e.clientX, y: e.clientY, l: scroll.scrollLeft, t: scroll.scrollTop, moved: false }; });
      ctx.on(window, 'pointermove', (e) => {
        if (!drag) return;
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (Math.abs(dx) + Math.abs(dy) > 6) drag.moved = true;
        scroll.scrollLeft = drag.l - dx; scroll.scrollTop = drag.t - dy;
      });
      ctx.on(window, 'pointerup', () => { if (drag && drag.moved) { const stop = (ev) => { ev.stopPropagation(); ev.preventDefault(); }; scroll.addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => scroll.removeEventListener('click', stop, { capture: true }), 0); } drag = null; });
      if (window.ResizeObserver) {
        // fit() changes the layout: in the next frame, not inside the observer (WebKit reports a "ResizeObserver loop")
        const ro = new ResizeObserver(() => requestAnimationFrame(() => { if (scroll.isConnected && scroll.clientWidth !== lastW) fit(); }));
        ro.observe(scroll);
        ctx.cleanup(() => ro.disconnect());
      }
      ctx.on(window, 'resize', () => fit());

      // ----- drawing -----
      let hinted = null, hintTimer = null;
      function render() {
        const covered = (i) => B.above[i].some((j) => alive[j]);
        let free = 0;
        for (let i = 0; i < n; i++) {
          const el = els[i];
          if (!alive[i]) { el.classList.remove('sel', 'hint'); if (!el.hidden && !el.classList.contains('out')) el.hidden = true; continue; }
          el.hidden = false; el.classList.remove('out');
          if (el._f !== faces[i]) { el.firstChild.firstChild.setAttribute('href', '#tm-f' + faces[i]); el._f = faces[i]; }
          const f = isFree(B, alive, i), cov = covered(i);
          if (f) free++;
          el.classList.toggle('blk', !f);
          el.classList.toggle('sel', sel === i);
          el.classList.toggle('hint', !!(hinted && hinted.includes(i)));
          el.disabled = cov || over;
          el.setAttribute('aria-hidden', cov ? 'true' : 'false');
          el.setAttribute('aria-label', faceName(faces[i]) + (f ? '' : T(', blocked', ', zit vast')));
          el.setAttribute('aria-pressed', sel === i ? 'true' : 'false');
        }
        const pairs = freePairs(B, faces, alive).length;
        bar.set('n', leftCount());
        bar.set('p', pairs);
        bar.set('s', ctx.zen ? '∞' : Math.max(0, shuffleMax - shuffles));
        ctx.canUndo(history.length > 0 && !over);
        ctx.canHint(!over && pairs > 0);
        shuffleBtn.disabled = over || (!ctx.zen && shuffles >= shuffleMax) || leftCount() < 4;
        if (!over && leftCount() && !pairs) stuck();
        else if (!over) note.replaceChildren(sel != null ? h('span', null, h('b', null, faceName(faces[sel])), T(': now pick its match.', ': kies nu de tegel die erbij hoort.')) : T('Pick two free tiles with the same picture.', 'Kies twee vrije tegels met dezelfde afbeelding.'));
        return free;
      }
      function say(t) { live.textContent = ''; ctx.timeout(() => (live.textContent = t), 30); }
      function snapshot() { history.push({ a: alive.slice(), f: faces.slice() }); if (history.length > 200) history.shift(); }
      function save() {
        if (over) return;
        ctx.save({ v: 1, L: layoutId, D: diff, f: faces, a: alive.map((x) => (x ? 1 : 0)).join(''), t: timer.get(), sh: shuffles, hi: hintsUsed, un: undos, pen: penalty });
      }
      function clearHint() { hinted = null; if (hintTimer) clearTimeout(hintTimer); hintTimer = null; }

      function pick(i) {
        if (over || !alive[i]) return;
        if (!isFree(B, alive, i)) {
          ctx.sfx.bad();
          const el = els[i];
          el.classList.remove('no'); void el.offsetWidth; el.classList.add('no');
          say(faceName(faces[i]) + T(' is blocked.', ' zit vast.'));
          note.replaceChildren(T('That tile is blocked: something lies on it, or both its sides are closed.', 'Die tegel zit vast: er ligt iets op, of beide kanten zijn dicht.'));
          return;
        }
        timer.start();
        if (sel === i) { sel = null; render(); return; }
        if (sel != null && matches(faces[sel], faces[i])) {
          const a = sel, b = i;
          snapshot();
          alive[a] = alive[b] = false; sel = null; clearHint();
          [a, b].forEach((k) => { if (App.reducedMotion()) els[k].hidden = true; else { els[k].classList.add('out'); ctx.timeout(() => { if (!alive[k]) els[k].hidden = true; }, 260); } });
          ctx.sfx.good();
          ctx.tutorialStep('match');
          say(T('Matched ', 'Weg: ') + faceName(faces[a]) + T(' and ', ' en ') + faceName(faces[b]) + '. ' + leftCount() + T(' tiles left.', ' tegels over.'));
          render();
          if (!leftCount()) return win();
          save();
          return;
        }
        sel = i;
        ctx.sfx.tap();
        ctx.tutorialStep('pick');
        render();
      }
      function undo() {
        if (over || !history.length) return;
        const s = history.pop();
        alive = s.a; faces = s.f; sel = null; clearHint(); undos++;
        els.forEach((el) => el.classList.remove('out'));
        render(); save();
      }
      ctx.onUndo(undo);
      ctx.onHint(() => {
        if (over) return false;
        const p = hintPair(B, faces, alive);
        if (!p) return false;
        clearHint();
        hinted = p; sel = null; hintsUsed++;
        if (!ctx.zen) penalty += ctx.tune('hint');
        hintTimer = ctx.timeout(() => { hinted = null; render(); }, 3400);
        timer.start();
        say(T('Hint: ', 'Hint: ') + faceName(faces[p[0]]) + T(' and ', ' en ') + faceName(faces[p[1]]) + '.');
        render(); save();
        // bring the pair into view when zoomed in
        if (zoom) els[p[0]].scrollIntoView({ block: 'nearest', inline: 'nearest' });
      });
      function shuffle() {
        if (over || leftCount() < 4) return;
        if (!ctx.zen && shuffles >= shuffleMax) return;
        snapshot();
        let r = reshuffle(B, faces, alive, ctx.rng);
        for (let k = 0; k < 8 && !freePairs(B, r.faces, alive).length; k++) r = reshuffle(B, faces, alive, ctx.rng);
        faces = r.faces; sel = null; clearHint(); shuffles++;
        if (!ctx.zen) penalty += ctx.tune('shuffle');
        ctx.sfx.tap();
        timer.start();
        say(T('Shuffled.', 'Geschud.'));
        render(); save();
        if (!r.sure && !freePairs(B, faces, alive).length) note.replaceChildren(T('These tiles can no longer be cleared in this position.', 'Deze tegels zijn in deze stand niet meer op te ruimen.'));
      }
      function stuck() {
        const canShuffle = (ctx.zen || shuffles < shuffleMax) && leftCount() >= 4;
        const box = h('div', { class: 'tm-stuck', role: 'status' }, h('b', null, T('No pairs left to take', 'Geen paren meer om te pakken')),
          h('div', null,
            history.length ? ctx.btn(T('Undo', 'Ongedaan'), undo, '', 'undo') : null,
            canShuffle ? ctx.btn(T('Shuffle', 'Schudden'), shuffle, 'primary', 'restart') : null,
            !canShuffle ? ctx.btn(T('Stop', 'Stoppen'), lose, 'ghost', 'flag') : null));
        note.replaceChildren(box);
        say(T('No pairs left to take.', 'Geen paren meer om te pakken.'));
      }
      function data() {
        let layouts = ctx.stat('layouts', []);
        if (!Array.isArray(layouts)) layouts = [];
        return { layout: layoutId, diff, tiles: n, shuffles, undos, hints: hintsUsed, left: leftCount(), layouts: layouts.length };
      }
      function win() {
        over = true; timer.stop(); ctx.clearSave();
        const t = Math.max(1, timer.get()), score = t + penalty;
        let layouts = ctx.stat('layouts', []);
        if (!Array.isArray(layouts)) layouts = [];
        if (!layouts.includes(layoutId)) { layouts = layouts.concat(layoutId); ctx.setStat('layouts', layouts); }
        ctx.setStat('cleared', ctx.stat('cleared', 0) + 1);
        render();
        note.replaceChildren(h('b', null, T('Board cleared!', 'Bord opgeruimd!')));
        const stats = [[T('Layout', 'Vorm'), LAYOUT_NAME[layoutId]], [T('Time', 'Tijd'), ctx.fmtTime(t)]];
        if (penalty) stats.push([T('Penalty', 'Straftijd'), '+' + ctx.fmtTime(penalty)]);
        stats.push([T('Shuffles', 'Schudden'), shuffles], ['Hints', hintsUsed]);
        ctx.timeout(() => ctx.finish({ win: true, score, title: T('Board cleared', 'Bord opgeruimd'), text: T(LAYOUT_NAME[layoutId] + ' in ' + ctx.fmtTime(score) + '.', LAYOUT_NAME[layoutId] + ' in ' + ctx.fmtTime(score) + '.'), stats, data: Object.assign(data(), { layouts: layouts.length }) }), 450);
      }
      function lose() {
        if (over) return;
        over = true; timer.stop(); ctx.clearSave();
        render();
        ctx.finish({ win: false, title: T('Stuck', 'Vast'), text: T(leftCount() + ' tiles left. Try again: Hint shows pairs that keep the board solvable.', 'Nog ' + leftCount() + ' tegels. Probeer het nog eens: Hint wijst paren aan waarna het bord op te lossen blijft.'), stats: [[T('Tiles left', 'Tegels over'), leftCount()]], data: data() });
      }

      // ----- keyboard and controller -----
      const reachable = () => els.filter((el, i) => alive[i] && !el.disabled && !el.hidden);
      const center = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
      ctx.input.on((a) => {
        const dirs = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
        if (a.action === 'secondary') { shuffle(); return; }
        if (a.action === 'tertiary') { zoomStep(); return; }
        const d = dirs[a.action];
        if (!d) return false;
        const list = reachable();
        if (!list.length) return false;
        const cur = list.includes(document.activeElement) ? document.activeElement : null;
        if (!cur) { list[0].focus(); return; }
        const [cx, cy] = center(cur);
        let best = null, bv = Infinity;
        for (const el of list) {
          if (el === cur) continue;
          const [x, y] = center(el), dx = x - cx, dy = y - cy;
          const along = dx * d[0] + dy * d[1], across = Math.abs(dx * d[1]) + Math.abs(dy * d[0]);
          if (along <= 2) continue;
          const v = along + across * 2.2;
          if (v < bv) { bv = v; best = el; }
        }
        if (best) { best.focus(); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
      }, { keys: { s: 'secondary', z: 'tertiary' } });

      render();
      requestAnimationFrame(fit);
      fit();
      if (saved && saved.t) timer.start();
    },
  });
})(window.App);
