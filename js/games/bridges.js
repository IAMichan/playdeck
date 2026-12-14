/* Bridges: islands with a number sit in a sea. Join them with straight bridges, up, down, left or right: at most two
   between a pair, no bridge crosses another bridge or an island, every island gets exactly as many bridges as its
   number, and together they form one group.
   Puzzles are generated from ctx.rng: a random connected network of islands and bridges is grown on the grid, the
   numbers are its bridge counts, and only networks the solver proves have exactly one solution are kept (a bounded
   number of tries, so it never hangs). The hint finder (App.hintCoach) reasons from the bridges on the board alone. */
(function (App) {
  'use strict';
  const T = App.T;
  const SIZES = [[7, '7×7'], [9, '9×9'], [11, '11×11'], [13, '13×13'], [15, '15×15']];
  const DIFF = { easy: 11, normal: 15, hard: 20 }; // islands per 100 squares
  const R = 0.36; // island radius in squares

  /* ---------- the puzzle: islands [[row, col, value], ...] on an n×n grid ---------- */
  /** Every pair of islands that see each other over open sea (an edge), which edges cross, and per island its edges. */
  function graph(n, isl) {
    const N = n * n, at = new Int16Array(N).fill(-1);
    isl.forEach(([r, c], i) => { at[r * n + c] = i; });
    const edges = [], adj = isl.map(() => []), dir = isl.map(() => [-1, -1, -1, -1]); // dir: up, right, down, left
    const hAt = new Int16Array(N).fill(-1), vAt = new Int16Array(N).fill(-1);
    isl.forEach(([r, c], i) => {
      for (const [dr, dc, d, od] of [[0, 1, 1, 3], [1, 0, 2, 0]]) {
        const cells = [];
        let rr = r + dr, cc = c + dc;
        while (rr < n && cc < n && at[rr * n + cc] < 0) { cells.push(rr * n + cc); rr += dr; cc += dc; }
        if (rr >= n || cc >= n) continue;
        const j = at[rr * n + cc], e = edges.length;
        edges.push({ a: i, b: j, h: dr === 0, cells });
        adj[i].push(e); adj[j].push(e); dir[i][d] = e; dir[j][od] = e;
        cells.forEach((x) => { (dr === 0 ? hAt : vAt)[x] = e; });
      }
    });
    const cross = edges.map(() => []);
    for (let x = 0; x < N; x++) if (hAt[x] >= 0 && vAt[x] >= 0) { cross[hAt[x]].push(vAt[x]); cross[vAt[x]].push(hAt[x]); }
    return { n, isl, at, edges, adj, dir, cross, hAt, vAt };
  }
  const other = (G, e, i) => (G.edges[e].a === i ? G.edges[e].b : G.edges[e].a);

  /** Count the solutions (up to 2) with bounds per edge: island sums, no crossings, one connected group. Gives up (-1)
      after `budget` search nodes. */
  function solve(n, isl, budget) {
    budget = budget || 30000;
    const G = graph(n, isl), E = G.edges.length, I = isl.length, v = isl.map((x) => x[2]);
    const par = new Int16Array(I);
    const find = (x) => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
    function connected(hi) {
      if (I < 2) return true;
      for (let i = 0; i < I; i++) par[i] = i;
      let k = I;
      for (let e = 0; e < E; e++) if (hi[e] > 0) { const a = find(G.edges[e].a), b = find(G.edges[e].b); if (a !== b) { par[a] = b; k--; } }
      return k === 1;
    }
    function propagate(lo, hi) {
      let changed = true;
      while (changed) {
        changed = false;
        for (let i = 0; i < I; i++) {
          let sl = 0, sh = 0;
          for (const e of G.adj[i]) { sl += lo[e]; sh += hi[e]; }
          if (v[i] < sl || v[i] > sh) return false;
          if (sl === sh) continue;
          for (const e of G.adj[i]) {
            const nl = Math.max(lo[e], v[i] - (sh - hi[e])), nh = Math.min(hi[e], v[i] - (sl - lo[e]));
            if (nl > nh) return false;
            if (nl !== lo[e] || nh !== hi[e]) { sl += nl - lo[e]; sh += nh - hi[e]; lo[e] = nl; hi[e] = nh; changed = true; }
          }
        }
        for (let e = 0; e < E; e++) {
          if (!lo[e]) continue;
          for (const f of G.cross[e]) { if (lo[f]) return false; if (hi[f]) { hi[f] = 0; changed = true; } }
        }
      }
      // a group of islands that can no longer reach the rest (a finished group included) is a dead end
      return connected(hi);
    }
    let count = 0, nodes = 0, aborted = false;
    const sols = [];
    const lo0 = new Int8Array(E), hi0 = new Int8Array(E);
    G.edges.forEach((ed, e) => { hi0[e] = Math.min(2, v[ed.a], v[ed.b]); });
    (function search(lo, hi) {
      if (count >= 2 || aborted) return;
      if (++nodes > budget) { aborted = true; return; }
      if (!propagate(lo, hi)) return;
      let best = -1, bs = 99; // branch on an open edge of the island with the fewest open edges
      for (let i = 0; i < I; i++) {
        let open = 0, first = -1;
        for (const e of G.adj[i]) if (lo[e] < hi[e]) { open++; if (first < 0) first = e; }
        if (open && open < bs) { bs = open; best = first; if (open === 1) break; }
      }
      if (best < 0) { count++; sols.push(Array.from(lo)); return; }
      for (let x = hi[best]; x >= lo[best]; x--) {
        const l = lo.slice(), h = hi.slice();
        l[best] = h[best] = x;
        search(l, h);
        if (count >= 2 || aborted) return;
      }
    })(lo0, hi0);
    return { count: aborted && count < 2 ? -1 : count, sols, nodes };
  }

  /** A random connected network: islands grow out of existing ones in a straight line over open sea, then a few extra
      bridges close loops. The numbers are the bridge counts. */
  function network(n, rng, k, dbl, loops, maxLen) {
    const N = n * n, occ = new Int8Array(N); // 0 sea, 1 island, 2 bridge
    const isl = [], br = [];
    const D = [[0, 1], [1, 0], [0, -1], [-1, 0]];
    const free = (r, c) => r >= 0 && c >= 0 && r < n && c < n && occ[r * n + c] === 0;
    const lonely = (r, c) => D.every(([dr, dc]) => { const rr = r + dr, cc = c + dc; return rr < 0 || cc < 0 || rr >= n || cc >= n || occ[rr * n + cc] !== 1; });
    const r0 = rng.int(n), c0 = rng.int(n);
    occ[r0 * n + c0] = 1; isl.push([r0, c0]);
    const span = Math.max(1, Math.min(maxLen - 1, n - 3));
    for (let fails = 0; isl.length < k && fails < k * 40;) {
      const i = rng.int(isl.length), [dr, dc] = D[rng.int(4)], L = 2 + rng.int(span);
      const [r, c] = isl[i], tr = r + dr * L, tc = c + dc * L;
      let ok = free(tr, tc) && lonely(tr, tc);
      for (let s = 1; ok && s < L; s++) ok = free(r + dr * s, c + dc * s);
      if (!ok) { fails++; continue; }
      for (let s = 1; s < L; s++) occ[(r + dr * s) * n + c + dc * s] = 2;
      occ[tr * n + tc] = 1; isl.push([tr, tc]);
      br.push([i, isl.length - 1, rng.next() < dbl ? 2 : 1]);
    }
    const key = (a, b) => (a < b ? a + ',' + b : b + ',' + a), has = new Set(br.map(([a, b]) => key(a, b)));
    const idx = new Map(isl.map(([r, c], i) => [r * n + c, i]));
    isl.forEach(([r, c], i) => {
      for (const [dr, dc] of [[0, 1], [1, 0]]) {
        let rr = r + dr, cc = c + dc;
        const path = [];
        while (rr < n && cc < n && occ[rr * n + cc] === 0) { path.push(rr * n + cc); rr += dr; cc += dc; }
        if (rr >= n || cc >= n || occ[rr * n + cc] !== 1 || !path.length) continue;
        const j = idx.get(rr * n + cc);
        if (has.has(key(i, j)) || rng.next() >= loops) continue;
        path.forEach((x) => { occ[x] = 2; });
        br.push([i, j, rng.next() < dbl ? 2 : 1]); has.add(key(i, j));
      }
    });
    const v = isl.map(() => 0);
    br.forEach(([a, b, m]) => { v[a] += m; v[b] += m; });
    return isl.map(([r, c], i) => [r, c, v[i]]).sort((x, y) => x[0] * n + x[1] - (y[0] * n + y[1]));
  }

  /** Can the hint finder solve it from an empty board? Then every hint has a real reason. */
  function stepSolvable(n, isl, sol) {
    const G = graph(n, isl), cur = new Array(G.edges.length).fill(0);
    for (let k = 0; k < 4 * G.edges.length + 4; k++) {
      const s = findStep(G, cur);
      if (!s) break;
      s.add.forEach(([e, x]) => { cur[e] = x; });
    }
    return cur.every((x, e) => x === sol[e]);
  }

  /** A puzzle with exactly one solution: { isl, sol }. o: { dens (islands per 100 squares), dbl, loops (%), len }.
      Deterministic from rng, with a bounded number of tries; puzzles the hint finder can solve are preferred. */
  function generate(n, rng, o) {
    o = Object.assign({ dens: 15, dbl: 35, loops: 25, len: 6 }, o || {});
    const k0 = Math.max(3, Math.round((n * n * o.dens) / 100));
    let fallback = null;
    for (let t = 0; t < 120; t++) {
      const k = Math.max(3, Math.round(k0 * (1 - Math.floor(t / 30) * 0.2)));
      const isl = network(n, rng, k, o.dbl / 100, o.loops / 100, o.len);
      if (isl.length < Math.max(3, Math.floor(k * 0.7))) continue;
      const r = solve(n, isl, 6000);
      if (r.count !== 1) continue;
      if (stepSolvable(n, isl, r.sols[0])) return { isl, sol: r.sols[0] };
      if (!fallback) fallback = { isl, sol: r.sols[0] };
      if (t >= 40) break;
    }
    if (fallback) return fallback;
    const isl = [[1, 1, 2], [1, 4, 3], [4, 4, 1]]; // never needed in practice: a tiny puzzle that is always unique
    return { isl, sol: solve(n, isl).sols[0] };
  }

  /* ---------- Explained hints: the easiest sound step (App.hintCoach in js/shell/assist.js) ----------
     From the bridges on the board alone (treated as a lower bound): only one neighbour left, every bridge it can get,
     not enough room elsewhere, and the same three once bridges that would cut a finished group off from the rest are
     ruled out (a 1 next to a 1, a 2 next to a 2 …). Returns { rule, kind, i, add: [[edge, count]], cut } or null. */
  function findStep(G, cur) {
    const I = G.isl.length, v = G.isl.map((x) => x[2]);
    const need = v.map((x, i) => x - G.adj[i].reduce((s, e) => s + cur[e], 0));
    const caps = G.edges.map((ed, e) => (G.cross[e].some((f) => cur[f] > 0) ? cur[e] : cur[e] + Math.max(0, Math.min(2 - cur[e], need[ed.a], need[ed.b]))));
    function rules(cap, kind) {
      for (const rule of ['one', 'full', 'least']) {
        for (let i = 0; i < I; i++) {
          if (need[i] <= 0) continue;
          const open = G.adj[i].filter((e) => cap[e] > cur[e]);
          const room = open.reduce((s, e) => s + cap[e] - cur[e], 0);
          if (room < need[i]) continue; // a mistake somewhere: that is a hint of its own
          if (rule === 'one' && open.length === 1) return { rule, kind, i, need: need[i], room, add: [[open[0], cur[open[0]] + need[i]]], cap };
          if (rule === 'full' && room === need[i]) return { rule, kind, i, need: need[i], room, add: open.map((e) => [e, cap[e]]), cap };
          if (rule === 'least') {
            const add = [];
            for (const e of open) { const m = need[i] - (room - (cap[e] - cur[e])); if (m > 0) add.push([e, cur[e] + m]); }
            if (add.length) return { rule, kind, i, need: need[i], room, add, cap };
          }
        }
      }
      return null;
    }
    const s = rules(caps, 'plain');
    if (s) return s;
    const iso = caps.slice(), cut = [];
    for (let e = 0; e < G.edges.length; e++) {
      if (caps[e] <= cur[e]) continue;
      const { a, b } = G.edges[e], x = caps[e];
      if (need[a] !== x - cur[e] || need[b] !== x - cur[e]) continue;
      const c2 = cur.slice(); c2[e] = x;
      const seen = new Set([a]), st = [a];
      let closed = true;
      while (st.length) {
        const k = st.pop();
        if (v[k] !== G.adj[k].reduce((t, f) => t + c2[f], 0)) closed = false;
        for (const f of G.adj[k]) if (c2[f]) { const o = other(G, f, k); if (!seen.has(o)) { seen.add(o); st.push(o); } }
      }
      if (closed && seen.size < I) { iso[e] = x - 1; cut.push(e); }
    }
    if (!cut.length) return null;
    const t = rules(iso, 'iso');
    if (!t) return null;
    t.cut = cut.filter((e) => G.edges[e].a === t.i || G.edges[e].b === t.i);
    if (!t.cut.length) t.cut = cut.filter((e) => t.add.some(([f]) => G.cross[f].includes(e) || G.edges[f].a === G.edges[e].a || G.edges[f].b === G.edges[e].b));
    return t;
  }
  const nBr = (k) => (k === 1 ? T('1 bridge', '1 brug') : T(`${k} bridges`, `${k} bruggen`));
  /** Words for a step: { name, nudge, text, zone, why, goal }. */
  function stepWords(G, cur, s) {
    const v = G.isl[s.i][2], nbs = G.adj[s.i].map((e) => other(G, e, s.i));
    const goal = [s.i, ...s.add.map(([e]) => other(G, e, s.i))];
    const why = G.adj[s.i].filter((e) => !s.add.some(([f]) => f === e)).map((e) => other(G, e, s.i));
    const fresh = G.adj[s.i].every((e) => !cur[e]);
    let name, text;
    const nudge = T(`Look at this ${v}: where can its bridges still go?`, `Kijk naar deze ${v}: waar kunnen zijn bruggen nog heen?`);
    if (s.rule === 'one') {
      name = T('Only one neighbour left', 'Nog maar één buur over');
      text = T(`This ${v} still needs ${nBr(s.need)} and can only reach one neighbour, so they all go there.`, `Deze ${v} heeft nog ${nBr(s.need)} nodig en kan nog maar bij één buur komen, dus die gaan allemaal daarheen.`);
    } else if (s.rule === 'full') {
      name = T('Every bridge it can get', 'Alle bruggen die kunnen');
      const k = s.add.length;
      if (fresh && s.add.every(([e]) => s.cap[e] === 2) && v === 2 * k) {
        text = v === 8 ? T('An 8 needs two bridges every way: four neighbours, two bridges each.', 'Een 8 heeft in elke richting twee bruggen nodig: vier buren, elk twee bruggen.')
          : T(`This ${v} has ${k} neighbours and at most two bridges go to each, so it needs two bridges to every one of them.`, `Deze ${v} heeft ${k} buren en naar elke buur gaan hooguit twee bruggen, dus hij heeft er naar elke buur twee nodig.`);
      } else text = T(`This ${v} still needs ${nBr(s.need)}, and its neighbours have room for exactly that many, so it gets every bridge it can.`, `Deze ${v} heeft nog ${nBr(s.need)} nodig, en zijn buren hebben precies zoveel plek, dus hij krijgt alle bruggen die kunnen.`);
    } else {
      name = T('Not enough room elsewhere', 'Elders te weinig plek');
      if (s.add.length === 1) {
        const [e, x] = s.add[0], rest = s.room - (s.cap[e] - cur[e]);
        text = T(`This ${v} still needs ${nBr(s.need)}. Its other neighbours can take at most ${rest}, so at least ${nBr(x - cur[e])} must go to the marked one.`,
          `Deze ${v} heeft nog ${nBr(s.need)} nodig. Zijn andere buren kunnen er hooguit ${rest} hebben, dus minstens ${nBr(x - cur[e])} moet naar de gemarkeerde buur.`);
      } else {
        text = T(`This ${v} still needs ${nBr(s.need)}. Leave out any one neighbour and the others don't have enough room, so each marked neighbour gets at least one more bridge.`,
          `Deze ${v} heeft nog ${nBr(s.need)} nodig. Laat je één buur weg, dan hebben de andere niet genoeg plek, dus elke gemarkeerde buur krijgt minstens één brug erbij.`);
      }
    }
    if (s.kind === 'iso') {
      const e = (s.cut || [])[0], ed = e != null ? G.edges[e] : null;
      const va = ed ? G.isl[ed.a][2] : 0, vb = ed ? G.isl[ed.b][2] : 0;
      name = T('Don’t cut off', 'Niet afsluiten');
      let why1;
      if (ed && va === 1 && vb === 1) why1 = T('A 1 next to a 1 cannot connect: the two would be cut off from the rest.', 'Een 1 naast een 1 kan niet verbinden: samen zouden ze afgesloten zijn van de rest.');
      else if (ed && va === 2 && vb === 2 && s.cap[e] === 1) why1 = T('Two 2s cannot share a double bridge: the pair would be cut off from the rest.', 'Twee tweeën kunnen geen dubbele brug delen: dan zitten ze samen afgesloten van de rest.');
      else why1 = T('Filling up the bridge to the striped island would close off a finished group from the rest, and all islands must form one group.', 'De brug naar het gestreepte eiland helemaal vullen zou een afgemaakte groep afsluiten van de rest, en alle eilanden moeten één groep vormen.');
      text = why1 + ' ' + T('So: ', 'Dus: ') + text.charAt(0).toLowerCase() + text.slice(1);
      if (ed) why.push(ed.a === s.i ? ed.b : ed.a);
    }
    return { name, nudge, text, zone: [s.i, ...nbs], why, goal };
  }

  /* ---------- levels: five worlds, one per board size ---------- */
  const BASE = { 7: 45, 9: 80, 11: 130, 13: 200, 15: 280 }; // three-star time at 15 islands per 100 squares
  const LV_SIZES = [7, 9, 11, 13, 15];
  const levelSpec = (k) => ({ size: LV_SIZES[Math.floor((k - 1) / 16)], dens: 11 + Math.round((((k - 1) % 16) * 8) / 15) });
  /* Endless levels (after the fixed 80): 11×11, 13×13 and 15×15 in turn, with more and more islands (towards 23 per
     100 squares, halfway after 40 levels). */
  const endlessSpec = (k) => ({ size: App.levels.cycle(k, [11, 13, 15]), dens: Math.round(App.levels.grow(k, 16, 23, 40)) });
  function bridgesLevel(L) {
    const s = L.size, t3 = Math.round((BASE[s] * L.dens) / 15 / 5) * 5;
    return {
      options: { size: s, dens: L.dens },
      goal: T(`Connect every island on ${s}×${s}`, `Verbind elk eiland op ${s}×${s}`),
      stars: (r) => (r.hints ? 1 : r.score <= t3 ? 3 : r.score <= t3 * 2 ? 2 : 1),
      starsText: T('Stars without hints: ', 'Sterren zonder hints: ') + '3★ ≤ ' + App.fmtTime(t3) + ' · 2★ ≤ ' + App.fmtTime(t3 * 2),
    };
  }

  /* ---------- Sandbox values: all read when a puzzle is generated (restart) ---------- */
  const TUNE = [
    { key: 'isl', name: T('Islands', 'Eilanden'), desc: T('More or fewer islands than usual for the board and difficulty.', 'Meer of minder eilanden dan gewoonlijk voor het bord en de moeilijkheid.'), min: -30, max: 40, step: 10, def: 0, restart: true, fmt: (x) => (x > 0 ? '+' : '') + x + '%' },
    { key: 'dbl', name: T('Double bridges', 'Dubbele bruggen'), desc: T('How often the puzzle is built with a double bridge.', 'Hoe vaak de puzzel met een dubbele brug wordt gebouwd.'), min: 10, max: 60, step: 5, def: 35, restart: true, fmt: (x) => x + '%' },
    { key: 'loops', name: T('Loops', 'Rondjes'), desc: T('Extra bridges that close a loop between islands.', 'Extra bruggen die een rondje tussen eilanden sluiten.'), min: 0, max: 60, step: 5, def: 25, restart: true, fmt: (x) => x + '%' },
    { key: 'len', name: T('Longest bridge', 'Langste brug'), desc: T('How far apart two joined islands may be, in squares.', 'Hoe ver twee verbonden eilanden uit elkaar mogen liggen, in vakjes.'), min: 4, max: 10, step: 1, def: 6, restart: true },
  ];

  const css = `
  .br-wrap { display: flex; flex-direction: column; align-items: center; gap: 8px; width: 100%; }
  .br-board { position: relative; width: min(100%, 520px); aspect-ratio: 1; box-sizing: border-box; padding: clamp(4px, 1.6vw, 10px); border: 2px solid var(--ill-ink); border-radius: 16px;
    background: color-mix(in srgb, var(--p-blue) 26%, var(--p-paper)); box-shadow: inset 0 -4px 0 color-mix(in srgb, var(--ill-ink) 10%, transparent), 0 4px 0 var(--br-sh, var(--ill-shadow));
    touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; outline: none; cursor: pointer; }
  [data-theme="dark"] .br-board { --br-sh: rgba(0, 0, 0, .55); background: color-mix(in srgb, var(--p-blue) 30%, var(--p-navy)); }
  .br-board:focus-visible { box-shadow: 0 0 0 3px var(--accent), 0 4px 0 var(--br-sh, var(--ill-shadow)); }
  .br-board svg { display: block; width: 100%; height: 100%; overflow: visible; }
  .br-dot { fill: color-mix(in srgb, var(--ill-ink) 16%, transparent); }
  .br-wave { fill: none; stroke: color-mix(in srgb, var(--p-paper) 55%, transparent); stroke-width: .05; stroke-linecap: round; }
  .br-bo { stroke: var(--ill-ink); stroke-width: .2; stroke-linecap: round; }
  .br-bi { stroke: var(--p-wood); stroke-width: .1; stroke-linecap: round; }
  .br-pre { stroke: var(--ill-ink); stroke-width: .07; stroke-dasharray: .14 .1; stroke-linecap: round; opacity: .7; }
  .br-bad .br-bi { stroke: var(--p-red); }
  .br-isl .br-sh { fill: var(--ill-ink); }
  .br-isl .br-ic { fill: color-mix(in srgb, var(--p-yellow) 55%, var(--p-paper)); stroke: var(--ill-ink); stroke-width: .07; transition: fill .2s; }
  .br-isl text { font-size: .42px; font-weight: 900; fill: var(--ill-ink); text-anchor: middle; dominant-baseline: central; pointer-events: none; font-variant-numeric: tabular-nums; }
  .br-isl .br-ok { display: none; }
  .br-isl.ok .br-ic { fill: color-mix(in srgb, var(--p-green) 70%, var(--p-paper)); }
  .br-isl.ok .br-ok { display: inline; }
  .br-ok circle { fill: var(--p-green); stroke: var(--ill-ink); stroke-width: .045; }
  .br-ok path { fill: none; stroke: #fff; stroke-width: .05; stroke-linecap: round; stroke-linejoin: round; }
  .br-isl.over .br-ic { fill: color-mix(in srgb, var(--p-red) 45%, var(--p-paper)); stroke-dasharray: .1 .07; stroke-width: .09; }
  .br-isl .br-hx, .br-isl .br-sel, .br-isl .br-cur { fill: none; pointer-events: none; }
  .br-isl .br-sel { stroke: var(--ill-ink); stroke-width: .07; stroke-dasharray: .12 .08; opacity: 0; }
  .br-isl.sel .br-sel { opacity: 1; }
  .br-isl .br-cur { stroke: var(--accent); stroke-width: .08; opacity: 0; }
  .br-board.kb .br-isl.cur .br-cur { opacity: 1; }
  .br-isl.pop { animation: br-pop .38s var(--ease); transform-box: fill-box; transform-origin: center; }
  .br-isl[data-hx] .br-hx { stroke: var(--ill-ink); }
  .br-isl[data-hx="zone"] .br-hx { fill: color-mix(in srgb, var(--p-yellow) 40%, transparent); stroke-width: .03; stroke-dasharray: .06 .06; }
  .br-isl[data-hx="why"] .br-hx { fill: color-mix(in srgb, var(--p-yellow) 30%, transparent); stroke-width: .07; stroke-dasharray: .13 .08; }
  .br-isl[data-hx="goal"] .br-hx { fill: color-mix(in srgb, var(--p-yellow) 65%, transparent); stroke-width: .11; animation: br-hx 1.1s ease-in-out 2; transform-box: fill-box; transform-origin: center; }
  :root[data-contrast="more"] .br-isl[data-hx] .br-hx { stroke-width: .12; }
  .br-board.won .br-isl { animation: br-wave .6s var(--ease) both; animation-delay: var(--d); transform-box: fill-box; transform-origin: center; }
  .br-status { margin: 0; font-size: 13px; color: var(--muted); text-align: center; min-height: 1.3em; }
  .br-keys { font-size: 12px; color: var(--muted); text-align: center; max-width: 520px; }
  @media (pointer: coarse) { .br-keys { display: none; } }
  @keyframes br-pop { 0% { transform: scale(1); } 45% { transform: scale(1.22); } 100% { transform: scale(1); } }
  @keyframes br-wave { 0%, 100% { transform: translateY(0); } 40% { transform: translateY(-.12px) scale(1.15); } }
  @keyframes br-hx { 50% { transform: scale(1.12); } }
  @media (prefers-reduced-motion: reduce) { .br-isl.pop, .br-board.won .br-isl, .br-isl[data-hx="goal"] .br-hx { animation: none !important; } }
  `;

  /* ---------- drawing ---------- */
  const ctr = (n, i) => [(i % n) + 0.5, ((i / n) | 0) + 0.5];
  /** The SVG for the bridges of an edge with k bridges (k = 1 or 2). */
  function bridgeSvg(G, e, k, cls) {
    const ed = G.edges[e], [ar, ac] = G.isl[ed.a], [br, bc] = G.isl[ed.b];
    const x1 = ac + 0.5, y1 = ar + 0.5, x2 = bc + 0.5, y2 = br + 0.5;
    const seg = (o) => (ed.h ? `M${(x1 + R).toFixed(2)} ${(y1 + o).toFixed(2)}H${(x2 - R).toFixed(2)}` : `M${(x1 + o).toFixed(2)} ${(y1 + R).toFixed(2)}V${(y2 - R).toFixed(2)}`);
    const d = k === 2 ? seg(-0.12) + seg(0.12) : seg(0);
    if (cls === 'pre') return `<path class="br-pre" d="${d}"/>`;
    return `<g class="br-b${cls ? ' ' + cls : ''}" data-e="${e}"><path class="br-bo" d="${d}"/><path class="br-bi" d="${d}"/></g>`;
  }
  function islandSvg(n, [r, c, v], i) {
    const x = c + 0.5, y = r + 0.5;
    return `<g class="br-isl" data-i="${i}" style="--d:${((r + c) * 0.03).toFixed(2)}s">` +
      `<circle class="br-hx" cx="${x}" cy="${y}" r="${R + 0.1}"/>` +
      `<circle class="br-sh" cx="${x}" cy="${y + 0.06}" r="${R}"/><circle class="br-ic" cx="${x}" cy="${y}" r="${R}"/>` +
      `<text x="${x}" y="${y + 0.01}">${v}</text>` +
      `<g class="br-ok"><circle cx="${x + 0.27}" cy="${y - 0.27}" r=".14"/><path d="M${x + 0.2} ${y - 0.27}l.05 .06l.1-.12"/></g>` +
      `<circle class="br-sel" cx="${x}" cy="${y}" r="${R + 0.09}"/><circle class="br-cur" cx="${x}" cy="${y}" r="${R + 0.06}"/></g>`;
  }
  function seaSvg(n) {
    let s = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) s += `<circle class="br-dot" cx="${c + 0.5}" cy="${r + 0.5}" r=".045"/>`;
    return s;
  }

  /* ---------- Make: a puzzle of your own (js/core/creator.js) ----------
     data: { v: 1, n: 7..15 (odd), isl: [[row, col, value 1..8], ...] }
     The check: the rules, and the solver finds exactly one way to build the bridges. */
  const MK_SIZES = SIZES;
  const damaged = () => [T('This puzzle is damaged.', 'Deze puzzel is beschadigd.')];
  function validateData(d) {
    if (!d || typeof d !== 'object' || !SIZES.some(([s]) => s === d.n)) return [T('The board must be 7×7 to 15×15.', 'Het bord moet 7×7 tot 15×15 zijn.')];
    if (!Array.isArray(d.isl) || d.isl.length > d.n * d.n) return damaged();
    const seen = new Set();
    for (const x of d.isl) {
      if (!Array.isArray(x) || x.length !== 3 || !x.every(Number.isInteger) || x[0] < 0 || x[1] < 0 || x[0] >= d.n || x[1] >= d.n || x[2] < 1 || x[2] > 8) return damaged();
      const k = x[0] * d.n + x[1];
      if (seen.has(k)) return damaged();
      seen.add(k);
    }
    const e = [];
    if (d.isl.length < 2) e.push(T('Place at least 2 islands.', 'Zet minstens 2 eilanden neer.'));
    if (d.isl.some(([r, c]) => (r + 1 < d.n && seen.has((r + 1) * d.n + c)) || (c + 1 < d.n && seen.has(r * d.n + c + 1)))) e.push(T('Islands may not touch: leave sea between them.', 'Eilanden mogen elkaar niet raken: laat er zee tussen.'));
    const total = d.isl.reduce((s, x) => s + x[2], 0);
    if (total % 2) e.push(T('The numbers add up to an odd total, so the bridges can never match: every bridge counts for two islands.', 'De getallen tellen op tot een oneven totaal, dus de bruggen kloppen nooit: elke brug telt voor twee eilanden.'));
    return e;
  }
  const solveMemo = new Map();
  function solveData(d) {
    const key = d.n + ':' + JSON.stringify(d.isl);
    if (!solveMemo.has(key)) { if (solveMemo.size > 40) solveMemo.clear(); solveMemo.set(key, solve(d.n, d.isl, 60000)); }
    const r = solveMemo.get(key), out = { count: r.count, solution: r.sols[0] || null };
    if (r.count === 2) {
      const G = graph(d.n, d.isl), at = new Set();
      r.sols[0].forEach((x, e) => { if (x !== r.sols[1][e]) { at.add(G.edges[e].a); at.add(G.edges[e].b); } });
      out.at = [...at];
      out.msg = T('The bridges can be built in more than one way: the marked islands can go either way. Add an island or change a number.', 'De bruggen kunnen op meer dan één manier: de gemarkeerde eilanden kunnen alle kanten op. Voeg een eiland toe of verander een getal.');
    }
    if (r.count === -1) out.msg = T('This puzzle is too hard for the checker to prove. Add an island or change a number.', 'Deze puzzel is te lastig voor de controle. Voeg een eiland toe of verander een getal.');
    return out;
  }
  function editor(root, ed) {
    const { h } = ed;
    const d = ed.data, n = d.n;
    let tool = 1, cur = -1, sol = null, at = [], showSol = false;
    const board = h('div', { class: 'br-board br-mk-board', tabindex: '0', 'aria-label': T('Puzzle editor', 'Puzzel-editor') });
    const status = h('p', { class: 'br-mk-status', 'aria-live': 'polite' });
    const changed = () => { sol = null; at = []; ed.change(); render(); };
    const islAt = (cell) => d.isl.findIndex(([r, c]) => r * n + c === cell);
    function put(cell) {
      const i = islAt(cell);
      if (tool === 0) { if (i >= 0) { d.isl.splice(i, 1); changed(); } return; }
      if (i >= 0 && d.isl[i][2] === tool) d.isl.splice(i, 1);
      else if (i >= 0) d.isl[i][2] = tool;
      else d.isl.push([(cell / n) | 0, cell % n, tool]);
      d.isl.sort((x, y) => x[0] * n + x[1] - (y[0] * n + y[1]));
      ed.sfx.tap(); changed();
    }
    const cellAt = (e) => {
      const svg = board.querySelector('svg'), r = svg.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * n, y = ((e.clientY - r.top) / r.height) * n;
      return x < 0 || y < 0 || x >= n || y >= n ? -1 : (y | 0) * n + (x | 0);
    };
    ed.on(board, 'pointerdown', (e) => {
      if (e.button > 0) return;
      const cell = cellAt(e);
      if (cell < 0) return;
      e.preventDefault(); board.classList.remove('kb'); cur = cell;
      put(cell);
    });
    ed.keys((e) => {
      if (document.activeElement !== board) return;
      const dir = { ArrowUp: -n, ArrowDown: n, ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (dir != null) {
        e.preventDefault(); board.classList.add('kb');
        if (cur < 0) cur = 0;
        else { const nx = cur + dir; if (nx >= 0 && nx < n * n && (Math.abs(dir) === n || ((nx / n) | 0) === ((cur / n) | 0))) cur = nx; }
        render();
      } else if (/^[1-8]$/.test(e.key) && cur >= 0) { e.preventDefault(); tool = +e.key; toolSeg.children[tool - 1].click(); put(cur); }
      else if ((e.key === 'Delete' || e.key === 'Backspace' || e.key === '0') && cur >= 0) { e.preventDefault(); const i = islAt(cur); if (i >= 0) { d.isl.splice(i, 1); changed(); } }
      else if ((e.key === 'Enter' || e.key === ' ') && cur >= 0) { e.preventDefault(); put(cur); }
    });
    const toolSeg = ed.seg([1, 2, 3, 4, 5, 6, 7, 8].map((k) => [k, String(k)]).concat([[0, T('Erase', 'Gum')]]), tool, (x) => { tool = +x; });
    const solBtn = ed.toggle(T('Show solution', 'Toon oplossing'), showSol, (x) => { showSol = x; render(); });
    function render() {
      const G = graph(n, d.isl);
      let s = seaSvg(n);
      if (showSol && sol && sol.length === G.edges.length) sol.forEach((k, e) => { if (k) s += bridgeSvg(G, e, k, 'br-mk-sol'); });
      s += d.isl.map((x, i) => islandSvg(n, x, i)).join('');
      if (cur >= 0) { const [cx, cy] = ctr(n, cur); s += `<rect class="br-mk-cur" x="${cx - 0.46}" y="${cy - 0.46}" width=".92" height=".92" rx=".16"/>`; }
      board.innerHTML = `<svg viewBox="0 0 ${n} ${n}" role="img" aria-label="${T('Islands', 'Eilanden')}">${s}</svg>`;
      at.forEach((i) => { const g = board.querySelector(`.br-isl[data-i="${i}"]`); if (g) g.setAttribute('data-hx', 'goal'); });
      solBtn.classList.toggle('off', !sol);
      const k = d.isl.length;
      status.textContent = T(`${k} ${k === 1 ? 'island' : 'islands'}`, `${k} ${k === 1 ? 'eiland' : 'eilanden'}`);
    }
    ed.onCheck((res) => {
      sol = res.solve && res.solve.count >= 1 ? res.solve.solution : null;
      at = res.solve && res.solve.count === 2 && res.solve.at ? res.solve.at : [];
      render();
    });
    const gen = () => {
      const p = generate(n, App.makeRng(App.randomSeed()), { dens: 15 });
      d.isl = p.isl; ed.data.isl = p.isl; changed();
    };
    root.append(h('div', { class: 'br-mk' },
      h('div', { class: 'br-mk-main' }, board),
      h('div', { class: 'br-mk-side' },
        ed.panel(T('Islands', 'Eilanden'),
          status,
          ed.hint(T('Pick a number, then tap the sea to place an island. Tap an island to give it the chosen number; tap it again to remove it. Every island needs sea around it.', 'Kies een getal en tik op de zee om een eiland te zetten. Tik op een eiland om zijn getal te veranderen in het gekozen getal; tik je nog een keer, dan verdwijnt het. Elk eiland heeft zee om zich heen nodig.')),
          toolSeg,
          solBtn),
        ed.panel(T('Board', 'Bord'),
          ed.tools(
            ed.btn(T('Make one for me', 'Maak er een'), gen, '', 'restart'),
            ed.btn(T('Clear', 'Wissen'), () => { d.isl = []; ed.data.isl = d.isl; changed(); }, 'ghost', 'erase'))))));
    render();
  }
  function thumb(d) {
    if (!d || !SIZES.some(([s]) => s === d.n) || !Array.isArray(d.isl)) return '';
    const s = 44 / d.n;
    let out = '<rect x="1" y="1" width="46" height="46" rx="7" fill="#86BDE8" stroke="#231F2A" stroke-width="2"/>';
    d.isl.forEach((x) => {
      if (!Array.isArray(x)) return;
      out += `<circle cx="${(2 + x[1] * s + s / 2).toFixed(2)}" cy="${(2 + x[0] * s + s / 2).toFixed(2)}" r="${(s * 0.38).toFixed(2)}" fill="#F2C641" stroke="#231F2A" stroke-width=".8"/>`;
    });
    return out;
  }
  const CREATE = {
    check: 'unique',
    sizes: MK_SIZES,
    blank: (n) => ({ v: 1, n: SIZES.some(([s]) => s === +n) ? +n : 9, isl: [] }),
    editor,
    validate: validateData,
    solve: solveData,
    summary: (d) => T(`${d.n}×${d.n} · ${d.isl.length} islands`, `${d.n}×${d.n} · ${d.isl.length} eilanden`),
    thumb,
    css: `
    .br-mk { display: flex; flex-direction: column; align-items: center; gap: 16px; width: 100%; }
    .br-mk-main { display: flex; justify-content: center; width: 100%; max-width: 520px; }
    .br-mk-side { display: flex; flex-direction: column; gap: 14px; width: 100%; max-width: 520px; }
    .br-mk-status { margin: 0; font: 850 15px var(--round); color: var(--ink); font-variant-numeric: tabular-nums; }
    .br-mk-side .seg { flex-wrap: wrap; }
    .br-mk-side .seg button { white-space: nowrap; min-width: 2.2em; }
    .br-mk-side .toggle.off { opacity: .45; pointer-events: none; }
    .br-mk-board .br-mk-sol { opacity: .5; }
    .br-mk-board .br-mk-cur { fill: none; stroke: var(--accent); stroke-width: .07; opacity: 0; }
    .br-mk-board.kb .br-mk-cur { opacity: 1; }
    @container mk-stage (min-width: 740px) {
      .br-mk { display: grid; grid-template-columns: minmax(0, 520px) minmax(240px, 300px); justify-content: center; align-items: start; gap: 22px; }
    }
    `,
  };
  function fromData(d) { return validateData(d).length ? null : { n: d.n, isl: d.isl.map((x) => x.slice()) }; }

  App.register({
    id: 'bridges',
    name: T('Bridges', 'Bruggen'),
    cat: 'logic',
    by: 'IAMichan',
    added: '2026-12-13',
    desc: T('Join numbered islands with bridges until every island has its number and all form one group.', 'Verbind genummerde eilanden met bruggen tot elk eiland zijn getal heeft en alles één groep is.'),
    tags: 'hashi hashiwokakero islands bridges logic eilanden bruggen',
    badge: T('New', 'Nieuw'),
    icon: '<circle cx="5.5" cy="7" r="3"/><circle cx="18.5" cy="7" r="3"/><circle cx="18.5" cy="18" r="3"/><path d="M8.5 5.8h7M8.5 8.2h7M18.5 10v5"/>',
    art: (function () {
      const K = '#231F2A', O = `stroke="${K}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;
      const plank = (y) => `<path d="M17 ${y}H31" stroke="${K}" stroke-width="5" stroke-linecap="round"/><path d="M17 ${y}H31" stroke="#A8743F" stroke-width="2.4" stroke-linecap="round"/>`;
      const island = (x) => `<circle cx="${x}" cy="26.6" r="7.4" fill="${K}"/><circle cx="${x}" cy="24" r="7.4" fill="#F2C641" ${O}/>` +
        `<path d="M${x - 4.2} ${22.4}a4.6 4.6 0 0 1 3-3" fill="none" stroke="rgba(255,255,255,.7)" stroke-width="1.6" stroke-linecap="round"/>` +
        `<text x="${x}" y="27.4" font-family="system-ui, sans-serif" font-size="10" font-weight="900" text-anchor="middle" fill="${K}">2</text>`;
      return `<rect x="1" y="1" width="46" height="46" rx="11" fill="#7B5CC8" ${O}/>` +
        '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/>' +
        '<ellipse cx="24" cy="42" rx="17" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
        `<rect x="4.5" y="12" width="39" height="27" rx="8" fill="#3A78C9" ${O}/><rect x="4.5" y="9.5" width="39" height="27" rx="8" fill="#86BDE8" ${O}/>` +
        '<path d="M9 33.5q2-1.6 4 0t4 0M33 15q2-1.6 4 0t4 0" fill="none" stroke="rgba(255,255,255,.75)" stroke-width="1.3" stroke-linecap="round"/>' +
        plank(21.2) + plank(26.8) + island(12.5) + island(35.5);
    })(),
    help: T(`<p>Every island shows how many bridges it needs. Build bridges between islands, straight across the sea: up, down, left or right.</p>
      <ul><li>At most <b>two</b> bridges between the same pair of islands.</li>
      <li>Bridges never cross each other or run over an island.</li>
      <li>Every island gets exactly its number of bridges.</li>
      <li>All islands together form <b>one group</b>: you can walk from any island to any other.</li></ul>
      <p>Drag from an island towards a neighbour to build a bridge, or tap an island and then its neighbour. Do it again for a double bridge; a third time takes them away. Tapping a bridge does the same. An island with all its bridges gets a tick; one with too many gets a dashed edge.</p>
      <p><b>Hint</b> first shows where to look, then explains the reasoning, then builds the bridge. In the <b>levels</b> the sea grows from 7×7 to 15×15.</p>`,
    `<p>Elk eiland laat zien hoeveel bruggen het nodig heeft. Bouw bruggen tussen eilanden, recht over de zee: omhoog, omlaag, links of rechts.</p>
      <ul><li>Hooguit <b>twee</b> bruggen tussen hetzelfde paar eilanden.</li>
      <li>Bruggen kruisen elkaar nooit en lopen niet over een eiland.</li>
      <li>Elk eiland krijgt precies zijn getal aan bruggen.</li>
      <li>Alle eilanden samen vormen <b>één groep</b>: je kunt van elk eiland naar elk ander lopen.</li></ul>
      <p>Sleep van een eiland naar een buur om een brug te bouwen, of tik op een eiland en dan op zijn buur. Nog een keer geeft een dubbele brug; een derde keer haalt ze weg. Op een brug tikken doet hetzelfde. Een eiland met al zijn bruggen krijgt een vinkje; een eiland met te veel krijgt een gestippelde rand.</p>
      <p><b>Hint</b> wijst eerst aan waar je moet kijken, legt dan de redenering uit en bouwt daarna de brug. In de <b>levels</b> groeit de zee van 7×7 tot 15×15.</p>`),
    controls: [
      { keys: 'Arrows', pad: 'dpad', do: T('Go to the next island that way', 'Naar het volgende eiland die kant op') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Tap an island, then a neighbour', 'Tik op een eiland, dan op een buur'), do: T('Pick an island; then the arrows build bridges', 'Eiland kiezen; daarna bouwen de pijltjes bruggen') },
      { keys: 'Shift+Arrows', touch: T('Drag from an island to a neighbour', 'Sleep van een eiland naar een buur'), do: T('Build a bridge that way: one, two, none', 'Brug die kant op: één, twee, geen') },
      { keys: 'Esc', do: T('Stop building', 'Stoppen met bouwen') },
    ],
    tutorial: {
      options: { size: 7, level: 'easy' },
      seed: 2026,
      steps: [
        { target: '.br-isl', text: T('Each island shows how many bridges it needs.', 'Elk eiland laat zien hoeveel bruggen het nodig heeft.') },
        { target: '.br-board', waitFor: 'bridge', text: T('Drag from an island towards a neighbour to build a bridge. Try it now.', 'Sleep van een eiland naar een buur om een brug te bouwen. Probeer het nu.') },
        { target: '.br-board', text: T('Do it again for a double bridge; a third time takes it away. Bridges go straight and never cross.', 'Nog een keer geeft een dubbele brug; een derde keer haalt hem weg. Bruggen gaan recht en kruisen nooit.') },
        { target: '.g-bar', text: T('An island with all its bridges gets a tick. Finish every island and join them all into one group!', 'Een eiland met al zijn bruggen krijgt een vinkje. Maak elk eiland af en verbind ze allemaal tot één groep!') },
      ],
    },
    score: { unit: 'time', better: 'min' },
    daily: true,
    zen: true,
    undo: true,
    hints: { explain: true },
    tune: TUNE,
    bestLabel: (rec) => { const b = rec.get('best:9', null); if (b != null) return App.fmtTime(b); const v = rec.get('stat:wins', 0); return v ? T(v + ' solved', v + ' opgelost') : null; },
    css,
    create: CREATE,
    levels: {
      count: 80,
      get: (k) => bridgesLevel(levelSpec(k)),
      endless: (k) => bridgesLevel(endlessSpec(k)),
      worlds: [[T('Lagoon', 'Lagune'), 1], [T('Reef', 'Rif'), 17], [T('Archipelago', 'Archipel'), 33], [T('Open sea', 'Open zee'), 49], [T('Ocean', 'Oceaan'), 65]],
    },
    achievements: [
      { id: 'quick', name: T('Bridge builder', 'Bruggenbouwer'), desc: T('Solve a 9×9 or bigger within 2 minutes.', 'Los een 9×9 of groter op binnen 2 minuten.'), icon: 'bolt', test: (e) => e.win && e.data && e.data.n >= 9 && e.score <= 120 },
      { id: 'eight', name: T('Crossroads', 'Kruispunt'), desc: T('Solve a puzzle with an 8 in it.', 'Los een puzzel op met een 8 erin.'), icon: 'star', test: (e) => e.win && e.data && e.data.eight },
      { id: 'own', name: T('Own strength', 'Eigen kracht'), desc: T('Solve a 13×13 or bigger without hints.', 'Los een 13×13 of groter op zonder hints.'), icon: 'bulb', test: (e) => e.win && e.hints === 0 && e.data && e.data.n >= 13 },
      { id: 'ocean', name: T('Ocean crossing', 'Oversteek'), desc: T('Solve a 15×15.', 'Los een 15×15 op.'), icon: 'trophy', test: (e) => e.win && e.data && e.data.n >= 15 },
      { id: 'w50', name: T('Master builder', 'Meesterbouwer'), desc: T('Solve 50 puzzles.', 'Los 50 puzzels op.'), icon: 'crown', test: () => App.records('bridges').get('stat:wins', 0) >= 50 },
    ],

    mount(root, ctx) {
      const { h } = ctx;
      const isLevel = ctx.mode === 'level';
      const made = ctx.custom ? fromData(ctx.custom) : null; // Make: a puzzle someone made themselves
      if (ctx.custom && !made) { root.append(ctx.placeholder({ big: true, alert: true, art: 'x', text: T('This puzzle is damaged.', 'Deze puzzel is beschadigd.') })); return; }
      const lockedOpt = (k) => ctx.locked && k in (ctx.session.options || {});
      let n = made ? made.n : +ctx.option('size', 9);
      if (!SIZES.some(([s]) => s === n)) n = 9;
      const diff = lockedOpt('dens') || made ? null : ctx.option('level', 'normal');
      const dens0 = lockedOpt('dens') ? +ctx.option('dens', 15) : DIFF[diff] || 15;
      const gen = { dens: Math.max(4, dens0 * (1 + ctx.tune('isl') / 100)), dbl: ctx.tune('dbl'), loops: ctx.tune('loops'), len: ctx.tune('len') };
      const tk = [ctx.tune('isl'), gen.dbl, gen.loops, gen.len].join();

      // resume a saved round of the same kind, otherwise generate one from the seed
      const st = made ? null : ctx.load();
      const resume = !!st && st.v === 1 && st.n === n && st.dens === dens0 && st.tk === tk && Array.isArray(st.isl) && Array.isArray(st.cur);
      let isl, sol;
      if (made) { isl = made.isl; const r = solve(n, isl, 60000); sol = r.count >= 1 ? r.sols[0] : null; }
      else if (resume) { isl = st.isl; sol = st.sol; }
      else ({ isl, sol } = generate(n, ctx.rng, gen));
      const G = graph(n, isl), E = G.edges.length, I = isl.length;
      let cur = resume && st.cur.length === E ? st.cur.map((x) => Math.max(0, Math.min(2, x | 0))) : new Array(E).fill(0);
      if (!sol || sol.length !== E) sol = null;
      const undo = [];
      let done = false, sel = -1, kc = 0, mode = false, drag = null, hints = 0;

      /* ---------- view ---------- */
      const wrap = h('div', { html: `<svg viewBox="0 0 ${n} ${n}" role="img" aria-label="${T('Sea with islands', 'Zee met eilanden')}"><g>${seaSvg(n)}</g><g class="br-bs"></g><g class="br-is">${isl.map((x, i) => islandSvg(n, x, i)).join('')}</g></svg>` });
      const svg = wrap.firstChild;
      const board = h('div', { class: 'br-board', tabindex: '0', 'aria-label': T('Puzzle board', 'Puzzelbord') }, svg);
      const gB = svg.querySelector('.br-bs');
      const islEls = Array.from(svg.querySelectorAll('.br-isl'));
      const status = h('p', { class: 'br-status', 'aria-live': 'polite' });
      const bar = ctx.bar([{ key: 'isl', label: T('Islands', 'Eilanden'), value: '0/' + I, hl: true }, { key: 'time', label: T('Time', 'Tijd'), value: '0:00' }, { key: 'b', label: T('Bridges', 'Bruggen'), value: 0 }]);
      const timer = ctx.timer((s) => bar.set('time', ctx.fmtTime(s)));
      if (resume && st.t) timer.reset(st.t);
      board.br = { G, get sol() { return sol; }, get cur() { return cur.slice(); } }; // for the tests

      const sums = () => isl.map((_, i) => G.adj[i].reduce((s, e) => s + cur[e], 0));
      function connected() {
        if (I < 2) return true;
        const seen = new Set([0]), stk = [0];
        while (stk.length) { const k = stk.pop(); for (const e of G.adj[k]) if (cur[e]) { const o = other(G, e, k); if (!seen.has(o)) { seen.add(o); stk.push(o); } } }
        return seen.size === I;
      }
      let prevOk = null;
      function render(quiet) {
        let s = '';
        for (let e = 0; e < E; e++) if (cur[e]) s += bridgeSvg(G, e, cur[e]);
        if (drag && drag.e >= 0) s += bridgeSvg(G, drag.e, cur[drag.e] === 2 ? 2 : cur[drag.e] + 1, 'pre');
        gB.innerHTML = s;
        const sm = sums();
        let ok = 0;
        islEls.forEach((el, i) => {
          const v = isl[i][2], good = sm[i] === v;
          if (good) ok++;
          el.classList.toggle('ok', good);
          el.classList.toggle('over', sm[i] > v);
          el.classList.toggle('sel', i === sel);
          el.classList.toggle('cur', i === kc);
          if (!quiet && good && prevOk && !prevOk[i]) { el.classList.remove('pop'); void el.getBoundingClientRect(); el.classList.add('pop'); }
        });
        prevOk = sm.map((x, i) => x === isl[i][2]);
        bar.set('isl', ok + '/' + I);
        bar.set('b', cur.reduce((a, b) => a + b, 0));
        ctx.canUndo(!done && undo.length > 0);
        if (coach) coach.check();
        return ok;
      }
      const save = () => { if (!made) ctx.save({ v: 1, n, dens: dens0, tk, isl, sol, cur, t: timer.get() }); };
      function flash(e) {
        const g = gB.querySelector(`.br-b[data-e="${e}"]`);
        if (g) { g.classList.add('br-bad'); ctx.timeout(() => g.classList.remove('br-bad'), 700); }
      }
      /** Set edge e to k bridges (with undo); false when it would cross a bridge. */
      function setEdge(e, k, push = true) {
        if (done || e < 0) return false;
        if (k > 0) {
          const block = G.cross[e].find((f) => cur[f] > 0);
          if (block != null) { ctx.sfx.bad(); ctx.vibrate(20); flash(block); status.textContent = T('Bridges can’t cross.', 'Bruggen mogen niet kruisen.'); return false; }
        }
        if (push) undo.push(cur.slice());
        if (undo.length > 300) undo.shift();
        cur[e] = k;
        timer.start();
        ctx.tone(k ? 420 + k * 120 : 300, 0.05, 'triangle', 0.04);
        ctx.tutorialStep('bridge');
        after();
        return true;
      }
      const cycle = (e) => setEdge(e, (cur[e] + 1) % 3);
      function after() {
        const ok = render();
        status.textContent = '';
        if (ok === I) {
          if (connected()) { win(); return; }
          status.textContent = T('Every island has its bridges, but they don’t form one group yet.', 'Elk eiland heeft zijn bruggen, maar ze vormen nog geen één groep.');
          ctx.sfx.bad();
        }
        save();
      }
      function win() {
        if (done) return;
        done = true; timer.stop(); sel = -1; mode = false;
        ctx.clearSave();
        render(true);
        board.classList.add('won');
        ctx.canUndo(false);
        const t = timer.get(), nb = !made && !isLevel && !ctx.zen && !hints && ctx.setBest(n, t, 'min');
        ctx.setStat('wins', ctx.stat('wins', 0) + 1);
        const eight = isl.some((x) => x[2] === 8);
        ctx.timeout(() => ctx.finish({
          win: true, score: t, hints,
          data: { n, islands: I, eight },
          title: T('All islands connected', 'Alle eilanden verbonden'),
          stats: [[T('Sea', 'Zee'), n + '×' + n], [T('Islands', 'Eilanden'), I], [T('Time', 'Tijd'), ctx.fmtTime(t), nb], ['Hints', hints]],
        }), 800);
      }
      ctx.onUndo(() => {
        if (done || !undo.length) return;
        cur = undo.pop();
        ctx.sfx.tap();
        render(true); save();
      });

      /* ---------- explained hints ---------- */
      const apply = (add) => {
        if (done) return;
        undo.push(cur.slice());
        add.forEach(([e, k]) => { cur[e] = k; });
        timer.start(); ctx.sfx.tap(); after();
      };
      const coach = App.hintCoach(ctx, {
        cell: (i) => islEls[i],
        key: () => cur.join(),
        counted: () => { hints++; },
        find() {
          if (done) return null;
          if (sol) {
            const bad = cur.findIndex((x, e) => x > sol[e]);
            if (bad >= 0) {
              const ed = G.edges[bad];
              return { name: T('A mistake', 'Een fout'), zone: [ed.a, ed.b], why: [], goal: [ed.a, ed.b], apply: () => apply([[bad, sol[bad]]]),
                nudge: T('One of your bridges isn’t right yet.', 'Een van je bruggen klopt nog niet.'),
                text: sol[bad] ? T('These two islands share one bridge, not two. Hints only reason from correct bridges, so this comes first.', 'Deze twee eilanden delen één brug, geen twee. Hints redeneren alleen vanuit goede bruggen, dus dit gaat voor.')
                  : T('There is no bridge between these two islands. Hints only reason from correct bridges, so this comes first.', 'Tussen deze twee eilanden hoort geen brug. Hints redeneren alleen vanuit goede bruggen, dus dit gaat voor.') };
            }
          }
          const s = findStep(G, cur);
          if (!s) return null;
          const w = stepWords(G, cur, s);
          w.apply = () => apply(s.add);
          return w;
        },
        reveal() {
          if (done || !sol) return null;
          const e = cur.findIndex((x, k) => x < sol[k]);
          return e < 0 ? null : { goal: [G.edges[e].a, G.edges[e].b], apply: () => apply([[e, sol[e]]]) };
        },
      });
      ctx.onHint(() => (done ? false : coach.hint()));

      /* ---------- pointer: drag from an island, or tap an island and then a neighbour, or tap a bridge ---------- */
      const pt = (e) => { const r = svg.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * n, ((e.clientY - r.top) / r.height) * n]; };
      const islandAt = ([x, y]) => {
        let best = -1, bd = 0.62;
        isl.forEach(([r, c], i) => { const dd = Math.hypot(c + 0.5 - x, r + 0.5 - y); if (dd < bd) { bd = dd; best = i; } });
        return best;
      };
      const edgeAt = ([x, y]) => {
        if (x < 0 || y < 0 || x >= n || y >= n) return -1;
        const cell = (y | 0) * n + (x | 0), he = G.hAt[cell], ve = G.vAt[cell];
        if (he >= 0 && ve >= 0) return cur[he] ? he : cur[ve] ? ve : -1;
        return he >= 0 ? he : ve;
      };
      const between = (a, b) => G.adj[a].find((e) => other(G, e, a) === b);
      ctx.on(board, 'pointerdown', (e) => {
        if (done || drag || (e.button != null && e.button > 0)) return;
        board.classList.remove('kb');
        const p = pt(e), i = islandAt(p);
        e.preventDefault();
        if (i < 0) {
          const ed = edgeAt(p);
          if (ed >= 0) { sel = -1; cycle(ed); } else { sel = -1; render(true); }
          return;
        }
        kc = i;
        drag = { i, p, id: e.pointerId, e: -1, moved: false };
        try { board.setPointerCapture(e.pointerId); } catch (_e) { /* synthetic event */ }
      });
      ctx.on(board, 'pointermove', (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        const [x, y] = pt(e), dx = x - drag.p[0], dy = y - drag.p[1];
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 0.45) { if (drag.e !== -1) { drag.e = -1; render(true); } return; }
        drag.moved = true;
        const d = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0);
        const ne = G.dir[drag.i][d];
        if (ne !== drag.e) { drag.e = ne; render(true); }
      });
      const up = (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        const g = drag;
        drag = null;
        if (g.moved) { sel = -1; if (g.e >= 0) cycle(g.e); else render(true); return; }
        // a tap: pick this island, or build towards it from the picked one
        if (sel >= 0 && sel !== g.i) {
          const ed = between(sel, g.i);
          if (ed != null) { sel = -1; cycle(ed); return; }
        }
        sel = sel === g.i ? -1 : g.i;
        render(true);
      };
      ctx.on(board, 'pointerup', up);
      ctx.on(board, 'pointercancel', () => { if (drag) { drag = null; render(true); } });

      /* ---------- keyboard: arrows go from island to island; Enter picks one, then arrows build ---------- */
      const DIR = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3 };
      function nextIsland(i, d) {
        const [r, c] = isl[i];
        let best = -1, bs = Infinity;
        isl.forEach(([rr, cc], j) => {
          const along = [r - rr, cc - c, rr - r, c - cc][d], side = d % 2 ? Math.abs(rr - r) : Math.abs(cc - c);
          if (along <= 0) return;
          const sc = along + side * 2.5;
          if (sc < bs) { bs = sc; best = j; }
        });
        return best;
      }
      ctx.keys((e) => {
        if (done) return;
        const d = DIR[e.key];
        if (d != null) {
          e.preventDefault();
          board.classList.add('kb');
          if (mode || e.shiftKey) {
            const ed = G.dir[kc][d];
            if (ed < 0) { ctx.sfx.bad(); return; }
            cycle(ed);
            return;
          }
          const j = nextIsland(kc, d);
          if (j >= 0) { kc = j; render(true); }
          return;
        }
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
          if (e.target && e.target.closest && e.target.closest('button, a, .choice, input, select') && e.key !== 'Escape') return;
          if (e.key === 'Escape' && !mode && sel < 0) return; // nothing to stop: Escape opens the game menu
          e.preventDefault();
          board.classList.add('kb');
          if (e.key === 'Escape' || mode) { mode = false; sel = -1; }
          else { mode = true; sel = kc; }
          status.textContent = mode ? T('Arrows build bridges from this island. Enter stops.', 'Pijltjes bouwen bruggen vanaf dit eiland. Enter stopt.') : '';
          render(true);
        }
      });

      /* ---------- controls ---------- */
      const sizeSeg = isLevel || made || lockedOpt('size') ? null : ctx.optionSeg('size', SIZES, 9);
      const diffSeg = isLevel || made || lockedOpt('dens') || lockedOpt('level') ? null : ctx.optionSeg('level', [['easy', T('Easy', 'Makkelijk')], ['normal', T('Normal', 'Normaal')], ['hard', T('Hard', 'Moeilijk')]], 'normal');
      const clearBtn = ctx.btn(T('Clear', 'Wissen'), () => {
        if (done || !cur.some((x) => x)) return;
        undo.push(cur.slice()); cur = cur.map(() => 0); sel = -1; render(true); save();
      }, 'ghost', 'erase');
      const newBtn = isLevel || ctx.locked || made ? null : ctx.btn(T('New puzzle', 'Nieuwe puzzel'), () => { ctx.clearSave(); ctx.restart(); }, 'ghost', 'restart');
      root.append(h('div', { class: 'br-wrap' }, bar, board, status, coach.el,
        h('div', { class: 'g-row' }, sizeSeg, diffSeg),
        h('div', { class: 'g-row' }, clearBtn, newBtn),
        h('div', { class: 'br-keys' }, T('Arrows go to an island · Enter picks it, then arrows build · Shift+arrows builds at once', 'Pijltjes gaan naar een eiland · Enter kiest het, dan bouwen pijltjes · Shift+pijltje bouwt meteen'))));
      render(true);
    },
  });
  // for the tests (tests/bridges.spec.mjs)
  if (App.byId && App.byId.bridges) App.byId.bridges._br = { graph, solve, findStep, generate: (n, seed, o) => generate(n, App.makeRng(seed), o) };
})(window.App);
