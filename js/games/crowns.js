/* Crowns: one crown in every row, column and coloured region, and no two crowns touch. See docs/game-contract.md. */
(function (App) {
  'use strict';
  const T = App.T;
  const range = (k) => Array.from({ length: k }, (_, i) => i);
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const SIZES = [5, 6, 7, 8, 9, 10];

  /* ---------- Regions: ten colours, each with a name (for hints) and a symbol (colour-blind mode, data-sym) ---------- */
  const REG = [
    ['--p-red', 50, 'red', 'rode', '🟥'], ['--p-orange', 52, 'orange', 'oranje', '🟧'], ['--p-yellow', 62, 'yellow', 'gele', '🟨'],
    ['--p-green', 48, 'green', 'groene', '🟩'], ['--p-teal', 46, 'teal', 'blauwgroene', '🟦'], ['--p-blue', 46, 'blue', 'blauwe', '🟦'],
    ['--p-purple', 44, 'purple', 'paarse', '🟪'], ['--p-pink', 48, 'pink', 'roze', '🟪'], ['--p-wood', 70, 'brown', 'bruine', '🟫'],
    ['--ill-ink', 22, 'grey', 'grijze', '⬜'],
  ];
  const regBg = (k) => `color-mix(in srgb, var(${REG[k][0]}) ${REG[k][1]}%, var(--p-paper))`;
  const regName = (k) => T(`the ${REG[k][2]} region`, `het ${REG[k][3]} gebied`);
  const CROWN = '<svg class="cr-crown" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19.6h14l.2 1.4H4.8z" fill="var(--ill-ink)"/>' +
    '<path d="M3.3 8.4 7.9 12.2 12 4.6l4.1 7.6 4.6-3.8-1.9 10.9H5.2z" fill="var(--p-yellow)" stroke="var(--ill-ink)" stroke-width="1.5" stroke-linejoin="round"/>' +
    '<circle cx="12" cy="15" r="1.6" fill="var(--p-red)" stroke="var(--ill-ink)" stroke-width="1"/><path d="M7.4 14.2l.5 2.2" stroke="#fff" stroke-opacity=".75" stroke-width="1.2" stroke-linecap="round"/></svg>';
  const CROSS = '<svg class="cr-x" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/></svg>';

  /* ---------- The puzzle: units (rows, columns, regions), the squares each crown rules out, and a solver ----------
     reg: n*n region indexes. Units 0..n-1 are rows, n..2n-1 columns, 2n..3n-1 regions. att[i]: every square a crown on
     i rules out (its row, column, region and the eight squares around it). */
  function makeP(n, reg) {
    const NN = n * n, U = [];
    for (let r = 0; r < n; r++) U.push({ kind: 'row', k: r, cells: range(n).map((c) => r * n + c) });
    for (let c = 0; c < n; c++) U.push({ kind: 'col', k: c, cells: range(n).map((r) => r * n + c) });
    for (let k = 0; k < n; k++) U.push({ kind: 'reg', k, cells: [] });
    for (let i = 0; i < NN; i++) U[2 * n + reg[i]].cells.push(i);
    const cu = range(NN).map((i) => [((i / n) | 0), n + (i % n), 2 * n + reg[i]]);
    const att = range(NN).map((i) => {
      const s = new Set();
      for (const u of cu[i]) for (const j of U[u].cells) s.add(j);
      const r = (i / n) | 0, c = i % n;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        const rr = r + dr, cc = c + dc;
        if (rr >= 0 && rr < n && cc >= 0 && cc < n) s.add(rr * n + cc);
      }
      s.delete(i);
      return [...s];
    });
    return { n, reg, U, cu, att };
  }
  function place(P, cand, done, crowns, i) {
    crowns.push(i);
    for (const u of P.cu[i]) done[u] = 1;
    cand[i] = 0;
    for (const j of P.att[i]) cand[j] = 0;
  }
  /** Places every crown a unit with one square left forces. False on a dead end (a unit without room). `log` collects
      [cell, unit] for each forced crown; `fail` gets the unit that ran out of room. */
  function propagate(P, cand, done, crowns, log, fail) {
    for (;;) {
      let changed = false;
      for (let u = 0; u < P.U.length; u++) {
        if (done[u]) continue;
        let cnt = 0, last = -1;
        for (const j of P.U[u].cells) if (cand[j]) { cnt++; last = j; if (cnt > 1) break; }
        if (!cnt) { if (fail) fail.u = u; return false; }
        if (cnt === 1) { place(P, cand, done, crowns, last); if (log) log.push([last, u]); changed = true; }
      }
      if (!changed) return true;
    }
  }
  const toSol = (n, crowns) => { const s = Array(n).fill(-1); for (const i of crowns) s[(i / n) | 0] = i % n; return s; };
  /** Counts solutions up to `limit`; `out` collects them (column per row). -1 when the node budget runs out first. */
  function count(P, limit, out, budget) {
    const n = P.n, max = budget || 200000;
    let found = 0, nodes = 0, over = false;
    (function rec(cand, done, crowns) {
      if (found >= limit || over) return;
      if (++nodes > max) { over = true; return; }
      if (!propagate(P, cand, done, crowns)) return;
      if (crowns.length === n) { found++; if (out) out.push(toSol(n, crowns)); return; }
      let best = -1, bc = 1e9;
      for (let u = 0; u < P.U.length; u++) {
        if (done[u]) continue;
        let cnt = 0;
        for (const j of P.U[u].cells) if (cand[j]) cnt++;
        if (cnt < bc) { bc = cnt; best = u; }
      }
      if (best < 0) return;
      for (const j of P.U[best].cells) {
        if (!cand[j]) continue;
        const c2 = cand.slice(), d2 = done.slice(), k2 = crowns.slice();
        place(P, c2, d2, k2, j);
        rec(c2, d2, k2);
        if (found >= limit || over) return;
      }
    })(new Uint8Array(n * n).fill(1), new Uint8Array(3 * n), []);
    return over && found < limit ? -1 : found;
  }

  /* ---------- The generator ----------
     A random crown solution, regions grown around the crowns, then reshaped until the solver finds exactly one solution:
     a square of a second solution's crown moves to a neighbouring region, which breaks that solution while the first
     stays valid. Everything is bounded by counts (no clock, so the same seed always gives the same puzzle); the last
     resort is a puzzle that is always unique (n - 1 one-square regions), which the tests check is never needed. */
  const ORTH = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  function orth(n, i) {
    const r = (i / n) | 0, c = i % n, out = [];
    for (const [dr, dc] of ORTH) { const rr = r + dr, cc = c + dc; if (rr >= 0 && rr < n && cc >= 0 && cc < n) out.push(rr * n + cc); }
    return out;
  }
  /** Is region k one piece (without the squares in `skip`, a Set)? */
  function connected(n, reg, k, skip) {
    const cells = [], out = (i) => !!skip && skip.has(i);
    for (let i = 0; i < n * n; i++) if (reg[i] === k && !out(i)) cells.push(i);
    if (!cells.length) return false;
    const seen = new Set([cells[0]]), q = [cells[0]];
    while (q.length) { const i = q.pop(); for (const j of orth(n, i)) if (!out(j) && reg[j] === k && !seen.has(j)) { seen.add(j); q.push(j); } }
    return seen.size === cells.length;
  }
  /** Breaks a second solution: hands its crown square x (and, when x lies inside its region, the shortest path from x to
      the region's edge) to a neighbouring region. That region then holds two of its crowns, while the first solution
      keeps one crown per region, since `keep` (the region's own crown) never moves. */
  function breakAt(n, reg, x, keep, R) {
    const A = reg[x], prev = new Map([[x, -1]]), q = [x];
    for (let h = 0; h < q.length; h++) {
      const i = q[h], nb = R.shuffle(orth(n, i).filter((j) => reg[j] !== A));
      if (nb.length) {
        const path = new Set();
        for (let p = i; p >= 0; p = prev.get(p)) path.add(p);
        if (connected(n, reg, A, path)) { const B = reg[nb[0]]; path.forEach((p) => { reg[p] = B; }); return true; }
      }
      for (const j of R.shuffle(orth(n, i))) if (reg[j] === A && j !== keep && !prev.has(j)) { prev.set(j, i); q.push(j); }
    }
    return false;
  }
  function randomSol(n, R) {
    const sol = [], used = Array(n).fill(false);
    let steps = 0;
    const ok = (function rec(r) {
      if (r === n) return true;
      if (++steps > 5000) return false;
      for (const c of R.shuffle(range(n))) {
        if (used[c] || (r && Math.abs(c - sol[r - 1]) < 2)) continue;
        used[c] = true; sol[r] = c;
        if (rec(r + 1)) return true;
        used[c] = false;
      }
      return false;
    })(0);
    return ok ? sol : null;
  }
  function grow(n, sol, R) {
    const reg = Array(n * n).fill(-1), size = Array(n).fill(1);
    sol.forEach((c, r) => { reg[r * n + c] = r; });
    for (let left = n * n - n; left > 0; left--) {
      const order = range(n).map((k) => [k, size[k] * (0.45 + R.next())]).sort((a, b) => a[1] - b[1]);
      for (const [k] of order) {
        const front = [];
        for (let i = 0; i < n * n; i++) if (reg[i] < 0 && orth(n, i).some((j) => reg[j] === k)) front.push(i);
        if (!front.length) continue;
        reg[R.pick(front)] = k; size[k]++;
        break;
      }
    }
    return reg;
  }
  function relabel(n, reg, sol, R) {
    const map = R.shuffle(range(n));
    return { reg: reg.map((k) => map[k]), sol };
  }
  function fallback(n, R) {
    const sol = randomSol(n, R) || [1, 3, 0, 2, 4, 6, 8, 5, 7, 9].slice(0, n);
    const reg = Array(n * n).fill(n - 1);
    sol.forEach((c, r) => { if (r < n - 1) reg[r * n + c] = r; });
    return { reg, sol, fb: true };
  }
  function generate(n, R) {
    for (let attempt = 0; attempt < 30; attempt++) {
      const sol = randomSol(n, R);
      if (!sol) continue;
      const reg = grow(n, sol, R);
      for (let it = 0; it < 6 * n * n; it++) {
        const sols = [], c = count(makeP(n, reg), 2, sols, 20000);
        if (c === 1) return Object.assign(relabel(n, reg, sol, R), { n });
        if (c !== 2) break;
        const other = sols.find((s) => s.some((x, r) => x !== sol[r]));
        const diff = R.shuffle(range(n).filter((r) => other[r] !== sol[r]).map((r) => r * n + other[r]));
        const own = new Map(sol.map((c, r) => [reg[r * n + c], r * n + c]));
        if (!diff.some((x) => breakAt(n, reg, x, own.get(reg[x]), R))) break;
      }
    }
    return Object.assign(fallback(n, R), { n });
  }

  /* ---------- Explained hints: the easiest logical step (App.hintCoach in js/shell/assist.js) ----------
     g: 0 empty, 1 crossed out, 2 crown, 3 crossed out automatically. Works from the board alone, easiest first: a unit
     with one square left, a unit boxed into another, a square that would leave a unit no room, groups of two or three
     units boxed into as many others, and last following the forced crowns from one square to a dead end. Every step is
     sound, so on a board without mistakes it is always right. Returns { name, nudge, text, zone, why, goal, put }:
     put 2 places a crown on goal[0], put 1 crosses out the goal squares. */
  const uName = (P, u) => { const U = P.U[u]; return U.kind === 'row' ? T(`row ${U.k + 1}`, `rij ${U.k + 1}`) : U.kind === 'col' ? T(`column ${U.k + 1}`, `kolom ${U.k + 1}`) : regName(U.k); };
  const list = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + T(' and ', ' en ') + a[a.length - 1]);
  function boardState(P, g) {
    const NN = P.n * P.n, cand = new Uint8Array(NN), done = new Uint8Array(P.U.length), crowns = [];
    for (let i = 0; i < NN; i++) cand[i] = g[i] === 0 ? 1 : 0;
    for (let i = 0; i < NN; i++) if (g[i] === 2) { crowns.push(i); for (const u of P.cu[i]) done[u] = 1; for (const j of P.att[i]) cand[j] = 0; }
    return { cand, done, crowns };
  }
  function* subsets(arr, k, start = 0, acc = []) {
    if (acc.length === k) { yield acc.slice(); return; }
    for (let i = start; i < arr.length; i++) { acc.push(arr[i]); yield* subsets(arr, k, i + 1, acc); acc.pop(); }
  }
  function findStep(P, g) {
    const { n, U } = P;
    const { cand, done } = boardState(P, g);
    const open = (u) => U[u].cells.filter((j) => cand[j]);
    const order = [...range(n).map((k) => 2 * n + k), ...range(2 * n)]; // regions first, then rows and columns
    // 1. a unit with one square left
    for (const u of order) {
      if (done[u]) continue;
      const cs = open(u);
      if (cs.length !== 1) continue;
      const x = cs[0], nm = uName(P, u);
      return { name: T('Last square', 'Laatste vakje'), put: 2, zone: U[u].cells, why: U[u].cells.filter((j) => j !== x), goal: [x],
        nudge: T(`Look at ${nm}: where can its crown still go?`, `Kijk naar ${nm}: waar kan de kroon nog staan?`),
        text: T(`Every other square in ${nm} is crossed out or ruled out by a crown, so its crown goes here.`, `Elk ander vakje in ${nm} is weggestreept of uitgesloten door een kroon, dus de kroon komt hier.`) };
    }
    // 2./4. k units of one kind boxed into k units of another kind
    const kinds = { row: range(n), col: range(n).map((k) => n + k), reg: range(n).map((k) => 2 * n + k) };
    const boxed = (k) => {
      for (const A of ['reg', 'row', 'col']) for (const B of ['row', 'col', 'reg']) {
        if (A === B) continue;
        const As = kinds[A].filter((u) => !done[u]);
        if (As.length <= k) continue;
        for (const S of subsets(As, k)) {
          const cells = S.flatMap(open), Bs = new Set();
          for (const j of cells) Bs.add(P.cu[j][B === 'row' ? 0 : B === 'col' ? 1 : 2]);
          if (Bs.size !== k) continue;
          const inS = new Set(S.flatMap((u) => U[u].cells));
          const goal = [...Bs].flatMap((u) => open(u)).filter((j) => !inS.has(j));
          if (!goal.length) continue;
          const an = S.map((u) => uName(P, u)), bn = [...Bs].map((u) => uName(P, u));
          if (k === 1) {
            return { name: T('Boxed in', 'Ingesloten'), put: 1, zone: U[S[0]].cells, why: cells, goal,
              nudge: T(`Look at ${an[0]}: where can its crown still go?`, `Kijk naar ${an[0]}: waar kan de kroon nog staan?`),
              text: T(`Every square left in ${an[0]} lies in ${bn[0]}. So the crown of ${bn[0]} must come from ${an[0]}, and the other squares of ${bn[0]} can be crossed out.`,
                `Alle vakjes die nog over zijn in ${an[0]} liggen in ${bn[0]}. De kroon van ${bn[0]} komt dus uit ${an[0]}, en de andere vakjes van ${bn[0]} kun je wegstrepen.`) };
          }
          return { name: T(`A group of ${k}`, `Een groep van ${k}`), put: 1, zone: S.flatMap((u) => U[u].cells), why: cells, goal,
            nudge: T(`Look at ${list(an)} together.`, `Bekijk ${list(an)} samen.`),
            text: T(`${cap(list(an))} only have squares left in ${list(bn)}. Their ${k} crowns fill ${list(bn)}, so the other squares there can be crossed out.`,
              `${cap(list(an))} hebben alleen nog vakjes in ${list(bn)}. Hun ${k} kronen vullen ${list(bn)}, dus de andere vakjes daar kun je wegstrepen.`) };
        }
      }
      return null;
    };
    let s = boxed(1);
    if (s) return s;
    // 3. a square whose crown would leave a unit without room
    const units = order.filter((u) => !done[u]).map((u) => [u, open(u)]).sort((a, b) => a[1].length - b[1].length);
    for (const [u, cs] of units) {
      if (cs.length > 5) break;
      const inU = new Set(U[u].cells);
      for (let x = 0; x < n * n; x++) {
        if (!cand[x] || inU.has(x)) continue;
        const a = new Set(P.att[x]);
        if (!cs.every((j) => a.has(j))) continue;
        const nm = uName(P, u);
        return { name: T('No room left', 'Geen plek meer'), put: 1, zone: U[u].cells, why: cs, goal: [x],
          nudge: T(`Look at ${nm} and the squares around it.`, `Kijk naar ${nm} en de vakjes eromheen.`),
          text: T(`A crown on this square would rule out every square left in ${nm}: they share its row, column or region, or touch it. Then ${nm} would have no room for its crown, so cross this square out.`,
            `Een kroon op dit vakje sluit elk vakje uit dat nog over is in ${nm}: ze delen een rij, kolom of gebied, of raken het. Dan heeft ${nm} geen plek meer voor een kroon, dus streep dit vakje weg.`) };
      }
    }
    for (let k = 2; k <= 3; k++) { s = boxed(k); if (s) return s; }
    // 5. follow the forced crowns from one square to a dead end
    const base = boardState(P, g);
    let best = null;
    for (let x = 0; x < n * n; x++) {
      if (!cand[x]) continue;
      const c2 = base.cand.slice(), d2 = base.done.slice(), k2 = base.crowns.slice(), log = [], fail = {};
      place(P, c2, d2, k2, x);
      if (propagate(P, c2, d2, k2, log, fail)) continue;
      if (!best || log.length < best.log.length) best = { x, log, u: fail.u };
      if (!log.length) break;
    }
    if (best) {
      const nm = uName(P, best.u), f = best.log.length;
      return { name: T('Dead end', 'Doodlopend'), put: 1, zone: U[best.u].cells, why: best.log.map((e) => e[0]), goal: [best.x],
        nudge: T('Imagine a crown on one square and follow what it forces.', 'Stel je een kroon op één vakje voor en volg wat die afdwingt.'),
        text: f === 1
          ? T(`Suppose a crown goes on this square. Then one more crown is forced (the dashed square), and after that ${nm} has no square left. So no crown here.`,
            `Stel dat hier een kroon komt. Dan ligt er nog één kroon vast (het gestippelde vakje), en daarna heeft ${nm} geen vakje meer over. Dus hier geen kroon.`)
          : f > 1 ? T(`Suppose a crown goes on this square. Then ${f} more crowns are forced, one after the other (the dashed squares), and in the end ${nm} has no square left. So no crown here.`,
            `Stel dat hier een kroon komt. Dan liggen er nog ${f} kronen vast, de een na de ander (de gestippelde vakjes), en uiteindelijk heeft ${nm} geen vakje meer over. Dus hier geen kroon.`)
          : T(`If a crown went on this square, ${nm} would have no square left for its crown. So no crown here.`, `Als hier een kroon kwam, had ${nm} geen vakje meer voor een kroon. Dus hier geen kroon.`) };
    }
    return null;
  }

  /* ---------- Levels: 80 fixed (5×5 up to 10×10), then endless ones that grow towards 10×10 ---------- */
  const BASE = { 5: 40, 6: 70, 7: 110, 8: 160, 9: 230, 10: 320 };
  const LEVELS = (() => {
    const out = [];
    [[5, 10], [6, 14], [7, 14], [8, 14], [9, 14], [10, 14]].forEach(([n, cnt]) => {
      for (let j = 0; j < cnt; j++) {
        const L = { size: n, given: j < 2 ? 2 - j : j < 4 && n >= 7 ? 1 : 0 };
        if (n >= 7 && j >= cnt - 3) L.limit = Math.round(BASE[n] * (j === cnt - 1 ? 1.6 : 2) / 15) * 15;
        out.push(L);
      }
    });
    return out;
  })();
  function crLevel(L) {
    const options = { size: L.size };
    if (L.given) options.given = L.given;
    if (L.limit) options.limit = L.limit;
    const t3 = L.t3 || Math.round(BASE[L.size] * (1 - L.given * 0.15)), t2 = t3 * 2;
    return {
      options,
      goal: L.limit ? T(`Solve ${L.size}×${L.size} within ${App.fmtTime(L.limit)}`, `Los ${L.size}×${L.size} op binnen ${App.fmtTime(L.limit)}`) : T(`Solve ${L.size}×${L.size}`, `Los ${L.size}×${L.size} op`),
      stars: (r) => (r.hints ? 1 : r.score <= t3 ? 3 : r.score <= t2 ? 2 : 1),
      starsText: `${T('Stars without hints: ', 'Sterren zonder hints: ')}3★ ≤ ${App.fmtTime(t3)} · 2★ ≤ ${App.fmtTime(t2)}`,
    };
  }
  function endlessLevel(k) {
    const G = App.levels, size = Math.min(10, 8 + Math.floor(G.grow(k, 0, 3, 12)));
    const t3 = Math.round(G.grow(k, BASE[size], BASE[size] * 0.7, 40) / 5) * 5;
    const race = G.cycle(k, [false, false, true]);
    return { size, given: 0, t3, limit: race ? Math.round(G.grow(k, t3 * 2, t3 * 1.4, 30) / 15) * 15 : 0 };
  }

  /* ---------- Make: crowns of your own (js/core/creator.js) ----------
     data: { v: 1, n: 5..10, reg: [n×n of -1 (not painted yet) or a region 0..n-1] }
     The check: every square painted, n regions that are each one piece, and exactly one way to place the crowns. */
  function validCrowns(d) {
    if (!d || typeof d !== 'object' || !SIZES.includes(d.n)) return [T('The grid must be 5×5 to 10×10.', 'Het raster moet 5×5 tot 10×10 zijn.')];
    const n = d.n;
    if (!Array.isArray(d.reg) || d.reg.length !== n * n || !d.reg.every((x) => Number.isInteger(x) && x >= -1 && x < n)) return [T('These crowns are damaged.', 'Deze kronen zijn beschadigd.')];
    const e = [];
    if (d.reg.includes(-1)) e.push(T('Paint every square with a colour.', 'Geef elk vakje een kleur.'));
    const used = range(n).filter((k) => d.reg.includes(k));
    if (used.length < n) e.push(T(`Use all ${n} colours: one region each.`, `Gebruik alle ${n} kleuren: één gebied per kleur.`));
    if (used.some((k) => !connected(n, d.reg, k))) e.push(T('Every region must be one piece.', 'Elk gebied moet één geheel zijn.'));
    return e;
  }
  function solveCrowns(d) {
    const n = d.n, sols = [], c = count(makeP(n, d.reg), 2, sols, 50000);
    if (c < 0) return { count: -1 };
    if (c === 0) return { count: 0, msg: T('There is no way to place the crowns. Change the regions.', 'De kronen kunnen nergens. Verander de gebieden.') };
    if (c === 1) return { count: 1, solution: sols[0] };
    const [a, b] = sols, at = [];
    range(n).forEach((r) => { if (a[r] !== b[r]) at.push(r * n + a[r], r * n + b[r]); });
    return { count: 2, solution: a, at,
      msg: T(`More than one solution: the ${at.length} marked squares can each hold a crown. Reshape the regions around them.`,
        `Meer dan één oplossing: op de ${at.length} gemarkeerde vakjes kan telkens een kroon. Verander de gebieden eromheen.`) };
  }
  function fromData(d) {
    if (validCrowns(d).length) return null;
    const r = solveCrowns(d);
    return r.count === 1 ? { n: d.n, reg: d.reg.slice(), sol: r.solution } : null;
  }
  const edgeCls = (n, reg, i) => {
    const r = (i / n) | 0, c = i % n, out = [];
    if (c === n - 1) out.push('lc'); else if (reg[i + 1] !== reg[i]) out.push('er');
    if (r === n - 1) out.push('lr'); else if (reg[i + n] !== reg[i]) out.push('eb');
    return out.join(' ');
  };
  function crownsEditor(root, ed) {
    const { h } = ed;
    const d = ed.data, n = d.n, NN = n * n;
    let tool = Math.min(n - 1, ed.setting('mk-col', 0)), amb = [], solution = null, showSol = !!ed.setting('mk-sol', false), paint = null;
    const undo = [];
    const board = h('div', { class: 'cr-board board cr-mk-board', style: { gridTemplateColumns: `repeat(${n}, 1fr)`, gridTemplateRows: `repeat(${n}, 1fr)` } });
    const cells = range(NN).map((i) => { const b = h('button', { dataset: { i } }); board.appendChild(b); return b; });
    const status = h('p', { class: 'cr-mk-status', 'aria-live': 'polite' });
    const snap = () => { undo.push(d.reg.slice()); if (undo.length > 200) undo.shift(); };
    const changed = () => { amb = []; solution = null; ed.change(); render(); };
    const set = (i) => { if (d.reg[i] === paint) return; d.reg[i] = paint; render(); };
    ed.on(board, 'pointerdown', (e) => {
      const t = e.target.closest('button');
      if (!t) return;
      e.preventDefault();
      snap();
      paint = tool;
      set(+t.dataset.i); App.sfx.tap();
    });
    ed.on(window, 'pointermove', (e) => {
      if (paint == null) return;
      const el = document.elementFromPoint(e.clientX, e.clientY), t = el && el.closest && el.closest('.cr-mk-board button');
      if (t) set(+t.dataset.i);
    });
    const up = () => { if (paint == null) return; paint = null; if (undo.length && undo[undo.length - 1].join() === d.reg.join()) undo.pop(); else changed(); };
    ed.on(window, 'pointerup', up);
    ed.on(window, 'pointercancel', up);
    ed.on(board, 'keydown', (e) => {
      const t = e.target.closest('button');
      if (!t || (e.key !== 'Enter' && e.key !== ' ')) return;
      e.preventDefault();
      snap(); d.reg[+t.dataset.i] = tool; changed();
    });
    const edit = (fn) => { snap(); fn(); changed(); };
    function doUndo() { const u = undo.pop(); if (!u) return; d.reg = u; changed(); }
    function render() {
      const sol = showSol && solution ? new Set(solution.map((c, r) => r * n + c)) : null;
      cells.forEach((b, i) => {
        const k = d.reg[i];
        b.className = (k >= 0 ? edgeCls(n, d.reg, i) : 'cr-blank') + (amb.includes(i) ? ' cr-mk-amb' : '');
        b.style.setProperty('--cr-c', k >= 0 ? regBg(k) : 'var(--p-paper)');
        if (k >= 0) b.dataset.sym = k; else delete b.dataset.sym;
        const v = sol && sol.has(i) ? 'c' : '';
        if (b._v !== v) { b.innerHTML = v ? CROWN : ''; b._v = v; }
        b.setAttribute('aria-label', T(`Row ${((i / n) | 0) + 1}, column ${(i % n) + 1}: `, `Rij ${((i / n) | 0) + 1}, kolom ${(i % n) + 1}: `) + (k >= 0 ? T(`${REG[k][2]} region`, `${REG[k][3].replace(/e$/, '')} gebied`) : T('not painted', 'geen kleur')));
      });
      const left = d.reg.filter((x) => x < 0).length;
      status.textContent = left ? T(`${left} squares without a colour`, `${left} vakjes zonder kleur`) : T(`All ${NN} squares painted`, `Alle ${NN} vakjes gekleurd`);
      sw.forEach((b, k) => { b.classList.toggle('on', k === tool); b.setAttribute('aria-pressed', k === tool ? 'true' : 'false'); });
    }
    ed.onCheck((res) => {
      const s = res.solve;
      amb = s && s.count === 2 && s.at ? s.at : [];
      solution = s && s.count >= 1 ? s.solution : null;
      render();
    });
    ed.keys((e) => { if ((e.metaKey || e.ctrlKey) && e.key === 'z') doUndo(); });
    const sw = range(n).map((k) => h('button', { class: 'cr-sw', dataset: { sym: k }, style: { '--cr-c': regBg(k) }, 'aria-label': T(`Paint ${REG[k][2]}`, `Kleur ${REG[k][3].replace(/e$/, '')}`),
      onclick: () => { tool = k; ed.setSetting('mk-col', k); render(); } }, String(k + 1)));
    root.append(h('div', { class: 'cr-mk' },
      h('div', { class: 'cr-mk-main' }, h('div', { class: 'cr-sws', role: 'group', 'aria-label': T('Colours', 'Kleuren') }, sw), board),
      h('div', { class: 'cr-mk-side' },
        ed.panel(T('Regions', 'Gebieden'),
          status,
          ed.hint(T('Pick a colour and tap or drag over squares to paint its region. Every colour makes one region in one piece. After the check, the marked squares show where a second solution hides.',
            'Kies een kleur en tik of sleep over vakjes om het gebied te kleuren. Elke kleur is één gebied uit één stuk. Na de controle laten de gemarkeerde vakjes zien waar een tweede oplossing zit.')),
          ed.tools(ed.btn(T('Undo', 'Ongedaan'), doUndo, '', 'undo')),
          ed.toggle(T('Show the solution', 'Toon de oplossing'), showSol, (x) => { showSol = x; ed.setSetting('mk-sol', x); render(); })),
        ed.panel(T('Start from random regions', 'Begin met willekeurige gebieden'),
          ed.tools(
            ed.btn(T('Random', 'Willekeurig'), () => { const p = generate(n, App.makeRng(App.randomSeed())); edit(() => { d.reg = p.reg; }); App.sfx.good(); }, '', 'restart'),
            ed.btn(T('Clear', 'Wissen'), () => edit(() => { d.reg = Array(NN).fill(-1); }), 'ghost', 'x'))))));
    render();
  }
  const HEX = ['#EB9F98', '#F5C08E', '#F7DE95', '#A6CCAC', '#99CCCB', '#A1BDE2', '#B6A6E0', '#EEB0C8', '#E6C59E', '#C8C5C9'];
  function thumbCrowns(d) {
    const n = d.n, s = 44 / n;
    let out = '<rect x="1" y="1" width="46" height="46" rx="5" fill="#FBF6EA" stroke="#231F2A" stroke-width="2"/>';
    d.reg.forEach((k, i) => {
      const x = (2 + (i % n) * s).toFixed(2), y = (2 + ((i / n) | 0) * s).toFixed(2);
      if (k >= 0) out += `<rect x="${x}" y="${y}" width="${s.toFixed(2)}" height="${s.toFixed(2)}" fill="${HEX[k]}"/>`;
    });
    return out;
  }
  const CREATE = {
    check: 'unique',
    sizes: SIZES.map((n) => [n, `${n}×${n}`]),
    blank: (n) => { n = SIZES.includes(+n) ? +n : 7; return { v: 1, n, reg: Array(n * n).fill(-1) }; },
    editor: crownsEditor,
    validate: validCrowns,
    solve: solveCrowns,
    summary: (d) => T(`${d.n}×${d.n} · ${d.n} regions`, `${d.n}×${d.n} · ${d.n} gebieden`),
    thumb: thumbCrowns,
    css: `
    .cr-mk { display: flex; flex-direction: column; gap: 16px; align-items: center; width: 100%; }
    .cr-mk-main { display: flex; flex-direction: column; align-items: center; gap: 12px; width: 100%; max-width: 470px; }
    .cr-mk-board button.cr-blank { background-image: repeating-linear-gradient(135deg, color-mix(in srgb, var(--ill-ink) 8%, transparent) 0 3px, transparent 3px 8px); }
    .cr-mk-board button.cr-mk-amb { outline: 3px solid var(--p-red); outline-offset: -4px; }
    .cr-mk-board .cr-crown { opacity: .5; }
    .cr-sws { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; }
    .cr-sw { position: relative; width: 38px; height: 38px; border-radius: 8px; border: 2px solid color-mix(in srgb, var(--ill-ink) 35%, transparent); background: var(--cr-c); color: var(--ill-ink); font: 800 13px var(--round, inherit); cursor: pointer; }
    .cr-sw.on { border-color: var(--ill-ink); box-shadow: 0 0 0 3px var(--ink); }
    .cr-mk-side { display: flex; flex-direction: column; gap: 14px; width: 100%; max-width: 470px; }
    .cr-mk-status { margin: 0; font: 850 15px var(--round, inherit); color: var(--ink); font-variant-numeric: tabular-nums; }
    @container mk-stage (min-width: 740px) {
      .cr-mk { display: grid; grid-template-columns: minmax(0, 470px) minmax(240px, 300px); justify-content: center; align-items: start; gap: 22px; }
    }
    `,
  };

  const css = `
  .cr-board { --cr-thin: color-mix(in srgb, var(--ill-ink) 24%, transparent); display: grid; width: min(100%, 470px); aspect-ratio: 1; box-sizing: border-box; border: 3px solid var(--ill-ink); border-radius: 8px; overflow: hidden;
    background: var(--p-paper); box-shadow: 0 4px 0 var(--ill-shadow); touch-action: none; user-select: none; -webkit-user-select: none; margin-inline: auto; }
  [data-theme="dark"] .cr-board { box-shadow: 0 4px 0 rgba(0, 0, 0, .55); }
  .cr-board button { position: relative; min-width: 0; min-height: 0; padding: 0; border: 0; border-right: 1px solid var(--cr-thin); border-bottom: 1px solid var(--cr-thin); border-radius: 0; background: var(--cr-c);
    color: var(--ill-ink); display: grid; place-items: center; cursor: pointer; box-sizing: border-box; }
  .cr-board button.er { border-right: 3px solid var(--ill-ink); }
  .cr-board button.eb { border-bottom: 3px solid var(--ill-ink); }
  .cr-board button.lc { border-right: 0; }
  .cr-board button.lr { border-bottom: 0; }
  .cr-board .cr-crown { width: 72%; height: 72%; filter: drop-shadow(0 2px 0 color-mix(in srgb, var(--ill-ink) 35%, transparent)); animation: pop .2s var(--ease); }
  .cr-board .cr-x { width: 36%; height: 36%; opacity: .7; }
  .cr-board .auto .cr-x { width: 24%; height: 24%; opacity: .4; }
  .cr-board .given .cr-crown { animation: none; }
  .cr-board .given::after { content: ""; position: absolute; left: 4px; bottom: 4px; width: 5px; height: 5px; border-radius: 50%; background: var(--ill-ink); opacity: .55; }
  .cr-board .bad { background-image: repeating-linear-gradient(45deg, color-mix(in srgb, var(--p-red) 42%, transparent) 0 3px, transparent 3px 8px); }
  .cr-board .bad .cr-crown path:nth-child(2) { fill: var(--p-red); }
  .cr-board .void { box-shadow: inset 0 0 0 2px var(--p-red); }
  :root[data-cb="on"] .cr-board button[data-sym]::before, :root[data-cb="on"] .cr-sw::before { content: ""; position: absolute; right: 2px; top: 2px; width: 34%; height: 34%; background: var(--cb) center / contain no-repeat; opacity: .5; pointer-events: none; }
  .cr-tools { flex-wrap: wrap; justify-content: center; }
  .cr-note { font-size: 12.5px; color: var(--muted); text-align: center; margin: 0; }
  .g-bar .stat.warn b { color: var(--p-red); }
  @media (prefers-reduced-motion: reduce) { .cr-board .cr-crown { animation: none; } }
  `;

  const TUNE = [
    { key: 'given', name: T('Free crowns', 'Gratis kronen'), desc: T('Crowns already placed for you at the start.', 'Kronen die bij de start al voor je staan.'), min: 0, max: 3, step: 1, def: 0, restart: true },
    { key: 'limit', name: T('Time limit', 'Tijdslimiet'), desc: T('0: no time limit.', '0: geen tijdslimiet.'), min: 0, max: 900, step: 15, def: 0, restart: true, fmt: (v) => (v ? App.fmtTime(v) : T('None', 'Geen')) },
    { key: 'hints', name: T('Hints', 'Hints'), desc: T('How many hints you can use.', 'Hoeveel hints je mag gebruiken.'), min: 0, max: 11, step: 1, def: 11, fmt: (v) => (v >= 11 ? '∞' : String(v)) },
  ];
  const lvOpt = (ctx, k, d) => (ctx.locked && k in (ctx.session.options || {}) ? ctx.option(k, d) : d);

  App.register({
    id: 'crowns',
    name: T('Crowns', 'Kronen'),
    cat: 'logic',
    by: 'IAMichan',
    added: '2026-12-13',
    desc: T('One crown in every row, column and colour, and no two may touch.', 'Eén kroon in elke rij, kolom en kleur, en geen twee mogen elkaar raken.'),
    tags: 'queens star battle regions linkedin queens koninginnen',
    icon: '<path d="M3.5 8l4.5 4 4-7 4 7 4.5-4-1.6 10H5.1z"/><path d="M5 21h14"/>',
    art: '<rect x="1" y="1" width="46" height="46" rx="11" fill="#7B5CC8" stroke="#231F2A" stroke-width="2"/>' +
      '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/><ellipse cx="24" cy="41" rx="15" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
      '<path d="M8 18 16 25 24 12 32 25 40 18 37 37H11z" fill="#B8862A" stroke="#231F2A" stroke-width="2" stroke-linejoin="round" transform="translate(0 2.5)"/>' +
      '<path d="M8 18 16 25 24 12 32 25 40 18 37 37H11z" fill="#F2C641" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/>' +
      '<rect x="10.5" y="31" width="27" height="6" rx="1.5" fill="#EE8E33" stroke="#231F2A" stroke-width="2"/>' +
      '<circle cx="8" cy="17" r="2.6" fill="#D6453D" stroke="#231F2A" stroke-width="1.6"/><circle cx="24" cy="11" r="2.8" fill="#3A78C9" stroke="#231F2A" stroke-width="1.6"/>' +
      '<circle cx="40" cy="17" r="2.6" fill="#D6453D" stroke="#231F2A" stroke-width="1.6"/><circle cx="24" cy="34" r="2" fill="#E0679A" stroke="#231F2A" stroke-width="1.4"/>' +
      '<path d="M14.5 23.5l1.4 5.5" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".8"/>',
    help: T(`<p>Place one crown in every row, every column and every coloured region.</p><h3>Rules</h3><ul>
      <li>Exactly one crown per row, per column and per region.</li>
      <li>Two crowns may never touch, not even diagonally.</li></ul>
      <p>Tap a square to cross it out (×), tap again for a crown, and once more to clear it. Drag over squares to cross out several at once. <b>Auto-cross</b> crosses out every square a crown rules out.</p>
      <p><b>Hint</b> first shows where to look, then explains the reasoning, then fills it in. Every puzzle has exactly one solution.</p>
      <p>In the <b>levels</b> the grid grows from 5×5 to 10×10; some give you a crown for free, others race the clock.</p>`,
    `<p>Zet één kroon in elke rij, elke kolom en elk gekleurd gebied.</p><h3>Regels</h3><ul>
      <li>Precies één kroon per rij, per kolom en per gebied.</li>
      <li>Twee kronen mogen elkaar nooit raken, ook niet schuin.</li></ul>
      <p>Tik op een vakje om het weg te strepen (×), tik nog eens voor een kroon en nog een keer om het leeg te maken. Sleep over vakjes om er meerdere tegelijk weg te strepen. <b>Automatisch wegstrepen</b> streept elk vakje weg dat een kroon uitsluit.</p>
      <p><b>Hint</b> wijst eerst aan waar je moet kijken, legt dan de redenering uit en vult het daarna in. Elke puzzel heeft precies één oplossing.</p>
      <p>In de <b>levels</b> groeit het raster van 5×5 naar 10×10; soms krijg je een kroon cadeau, soms race je tegen de klok.</p>`),
    controls: [
      { keys: 'Arrows', pad: 'dpad', do: T('Choose a square', 'Kies een vakje') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Tap a square', 'Tik op een vakje'), do: T('Empty, cross, crown', 'Leeg, kruisje, kroon') },
      { keys: 'X', pad: 'X', touch: T('Drag over squares', 'Sleep over vakjes'), do: T('Cross out', 'Wegstrepen') },
      { keys: 'Ctrl+Z', pad: 'LB', touch: T('Tap the Undo button', 'Tik op Ongedaan maken'), do: T('Undo', 'Ongedaan maken') },
    ],
    tutorial: {
      options: { size: 5 },
      seed: 2026,
      steps: [
        { target: '.cr-board', text: T('Place one crown in every row, every column and every colour. Two crowns may never touch, not even diagonally.', 'Zet één kroon in elke rij, elke kolom en elke kleur. Twee kronen mogen elkaar nooit raken, ook niet schuin.') },
        { target: '.cr-board button:not(.given)', waitFor: 'mark', text: T('Tap a square once to cross it out: a note to yourself that no crown goes there.', 'Tik één keer op een vakje om het weg te strepen: een notitie voor jezelf dat daar geen kroon komt.') },
        { target: '.cr-board', waitFor: 'crown', text: T('Tap a crossed-out square again to place a crown. One more tap clears it.', 'Tik nog eens op een weggestreept vakje om er een kroon op te zetten. Nog een tik maakt het leeg.') },
        { target: '.cr-tools', text: T('Drag over squares to cross out many at once. Auto-cross does it for every square a crown rules out.', 'Sleep over vakjes om er veel tegelijk weg te strepen. Automatisch wegstrepen doet dat voor elk vakje dat een kroon uitsluit.') },
        { text: T('Stuck? Hint shows where to look, then explains why. Now crown the whole board!', 'Vast? Hint wijst aan waar je moet kijken en legt uit waarom. Zet nu het hele bord vol kronen!') },
      ],
    },
    score: { unit: 'time', better: 'min' },
    daily: true,
    zen: true,
    undo: true,
    hints: { explain: true },
    tune: TUNE,
    bestLabel: (s) => { const v = s.get('best:8', null); return v != null ? App.fmtTime(v) : null; },
    css,
    create: CREATE,
    levels: {
      count: LEVELS.length,
      get: (k) => crLevel(LEVELS[k - 1]),
      endless: (k) => crLevel(endlessLevel(k)),
      worlds: [[T('First crowns', 'Eerste kronen'), 1], [T('Six by six', 'Zes bij zes'), 11], [T('Seven by seven', 'Zeven bij zeven'), 25],
        [T('Eight by eight', 'Acht bij acht'), 39], [T('Nine by nine', 'Negen bij negen'), 53], [T('Royal court', 'Koninklijk hof'), 67]],
    },
    achievements: [
      { id: 'quick6', name: T('Quick coronation', 'Snelle kroning'), desc: T('Solve a 6×6 within 45 seconds.', 'Los een 6×6 op binnen 45 seconden.'), icon: 'bolt', test: (e) => e.win && e.data && e.data.n === 6 && !e.data.given && e.score <= 45 },
      { id: 'eight', name: T('Eight crowns', 'Acht kronen'), desc: T('Solve an 8×8 within 2 minutes.', 'Los een 8×8 op binnen 2 minuten.'), icon: 'clock', test: (e) => e.win && e.data && e.data.n === 8 && !e.data.given && e.score <= 120 },
      { id: 'ten', name: T('Royal court', 'Koninklijk hof'), desc: T('Solve a 10×10 without hints.', 'Los een 10×10 op zonder hints.'), icon: 'crown', test: (e) => e.win && e.hints === 0 && e.data && e.data.n === 10 },
      { id: 'clean', name: T('In your head', 'Uit je hoofd'), desc: T('Solve an 8×8 or larger without crossing out a single square.', 'Los een 8×8 of groter op zonder één vakje weg te strepen.'), icon: 'star', test: (e) => e.win && e.data && e.data.n >= 8 && e.data.marks === 0 },
      { id: 'race', name: T('Against the clock', 'Tegen de klok'), desc: T('Solve a puzzle with a time limit.', 'Los een puzzel met tijdslimiet op.'), icon: 'flame', test: (e) => e.win && e.data && e.data.limit > 0 },
      { id: 'w50', name: T('Kingmaker', 'Koningsmaker'), desc: T('Solve 50 crown puzzles.', 'Los 50 kronenpuzzels op.'), icon: 'trophy', test: () => App.records('crowns').get('stat:solved', 0) >= 50 },
    ],

    mount(root, ctx) {
      const { h } = ctx;
      const isLevel = ctx.mode === 'level';
      const custom = ctx.custom ? fromData(ctx.custom) : null; // Make: crowns someone made themselves
      if (ctx.custom && !custom) { root.append(ctx.placeholder({ big: true, alert: true, art: 'x', text: T('These crowns are damaged and cannot be played.', 'Deze kronen zijn beschadigd en kunnen niet gespeeld worden.') })); return; }
      const fixed = isLevel || !!custom;
      const n = custom ? custom.n : isLevel ? lvOpt(ctx, 'size', 8) : ctx.option('size', 8);
      const pz = custom || generate(n, ctx.rng);
      const P = makeP(n, pz.reg), sol = pz.sol, NN = n * n;
      const solCell = new Set(sol.map((c, r) => r * n + c));
      const limit = custom || ctx.zen ? 0 : isLevel ? lvOpt(ctx, 'limit', 0) : ctx.tune('limit');
      const given = custom ? 0 : Math.min(n - 2, isLevel ? lvOpt(ctx, 'given', 0) : ctx.tune('given'));
      const locked = new Uint8Array(NN);
      let g = Array(NN).fill(0);
      ctx.shuffle(range(n)).slice(0, given).forEach((r) => { const i = r * n + sol[r]; g[i] = 2; locked[i] = 1; });
      let done = false, hints = 0, marks = 0, auto = !!ctx.setting('auto', false), showErr = ctx.setting('err', true);
      const undo = [];

      const bar = ctx.bar([{ key: 'size', label: T('Grid', 'Raster'), value: `${n}×${n}` }, { key: 'time', label: limit ? T('Left', 'Nog') : T('Time', 'Tijd'), value: limit ? ctx.fmtTime(limit) : '0:00' },
        { key: 'left', label: T('Crowns', 'Kronen'), value: '' }]);
      const timer = ctx.timer((s) => {
        if (!limit) { bar.set('time', ctx.fmtTime(s)); return; }
        bar.set('time', ctx.fmtTime(Math.max(0, limit - s)));
        const st = bar.querySelectorAll('.stat')[1];
        if (st) st.classList.toggle('warn', limit - s <= 10);
        if (s >= limit && !done) timeUp();
      });
      const seg = fixed ? null : ctx.optionSeg('size', SIZES.map((k) => [k, `${k}×${k}`]), 8);
      const board = h('div', { class: 'cr-board board', style: { gridTemplateColumns: `repeat(${n}, 1fr)`, gridTemplateRows: `repeat(${n}, 1fr)` } });
      const cells = range(NN).map((i) => {
        const b = h('button', { class: '', dataset: { i, sym: pz.reg[i] }, style: { '--cr-c': regBg(pz.reg[i]) } });
        board.appendChild(b);
        return b;
      });
      const edges = range(NN).map((i) => edgeCls(n, pz.reg, i));
      const data = () => ({ n, given, limit, marks });

      const attackedBy = (crowns) => { const a = new Uint8Array(NN); for (const i of crowns) for (const j of P.att[i]) a[j] = 1; return a; };
      const crownList = () => range(NN).filter((i) => g[i] === 2);
      /** Auto marks follow the crowns: stale ones go, and with Auto-cross on every ruled-out empty square gets one. */
      function refresh() {
        const a = attackedBy(crownList());
        for (let i = 0; i < NN; i++) {
          if (g[i] === 3 && !a[i]) g[i] = 0;
          else if (auto && g[i] === 0 && a[i]) g[i] = 3;
        }
      }
      function conflicts() {
        const bad = new Set(), voids = new Set(), cr = crownList(), a = attackedBy(cr);
        for (const i of cr) for (const j of P.att[i]) if (g[j] === 2) { bad.add(i); bad.add(j); }
        P.U.forEach((U) => {
          if (U.cells.some((j) => g[j] === 2)) return;
          if (!U.cells.some((j) => g[j] === 0 && !a[j])) U.cells.forEach((j) => voids.add(j));
        });
        return { bad, voids };
      }
      function render() {
        const { bad, voids } = showErr ? conflicts() : { bad: new Set(), voids: new Set() };
        cells.forEach((b, i) => {
          const v = g[i];
          b.className = edges[i] + (locked[i] ? ' given' : '') + (v === 3 ? ' auto' : '') + (bad.has(i) ? ' bad' : '') + (voids.has(i) ? ' void' : '');
          if (b._v !== v) {
            b.innerHTML = v === 2 ? CROWN : v === 1 || v === 3 ? CROSS : '';
            b._v = v;
          }
          b.setAttribute('aria-label', T(`Row ${((i / n) | 0) + 1}, column ${(i % n) + 1}, ${REG[pz.reg[i]][2]} region: `, `Rij ${((i / n) | 0) + 1}, kolom ${(i % n) + 1}, ${REG[pz.reg[i]][3].replace(/e$/, '')} gebied: `) +
            (v === 2 ? T('crown', 'kroon') : v ? T('crossed out', 'weggestreept') : T('empty', 'leeg')) + (bad.has(i) ? T(', clashes', ', botst') : ''));
        });
        bar.set('left', `${crownList().length}/${n}`);
        ctx.canUndo(undo.length > 0 && !done);
        if (coach) coach.check();
      }
      function after() { refresh(); render(); check(); }
      function push(snap) { undo.push(snap); if (undo.length > 300) undo.shift(); }
      function tap(i, snap) {
        if (done || locked[i]) return;
        timer.start();
        push(snap || g.slice());
        const v = g[i];
        g[i] = v === 0 ? 1 : v === 2 ? 0 : 2;
        if (g[i] === 1) { marks++; ctx.tutorialStep('mark'); }
        if (g[i] === 2) ctx.tutorialStep('crown');
        ctx.sfx.tap();
        after();
      }
      function cross(i) {
        if (done || locked[i] || g[i] === 2) return;
        timer.start();
        push(g.slice());
        g[i] = g[i] === 0 ? 1 : 0;
        if (g[i] === 1) { marks++; ctx.tutorialStep('mark'); }
        ctx.sfx.tap();
        after();
      }
      // touch and mouse: a tap cycles, a drag crosses out (or, started on a cross, clears crosses)
      let drag = null;
      const cellAt = (e) => { const el = document.elementFromPoint(e.clientX, e.clientY), t = el && el.closest && el.closest('.cr-board button'); return t && board.contains(t) ? +t.dataset.i : -1; };
      function paintAt(j) {
        if (locked[j] || g[j] === 2) return;
        if (drag.paint === 1 && g[j] === 0) { g[j] = 1; marks++; } else if (drag.paint === 0 && (g[j] === 1 || g[j] === 3)) g[j] = 0;
        render();
      }
      ctx.on(board, 'pointerdown', (e) => {
        const t = e.target.closest('button');
        if (!t || done || (e.button != null && e.button > 0)) return;
        e.preventDefault();
        const i = +t.dataset.i;
        drag = { start: i, moved: false, paint: g[i] === 1 || g[i] === 3 ? 0 : 1, snap: g.slice() };
      });
      ctx.on(window, 'pointermove', (e) => {
        if (!drag || done) return;
        const j = cellAt(e);
        if (j < 0 || (j === drag.start && !drag.moved)) return;
        if (!drag.moved) { drag.moved = true; timer.start(); paintAt(drag.start); }
        paintAt(j);
      });
      const up = () => {
        if (!drag) return;
        const d = drag;
        drag = null;
        if (!d.moved) { tap(d.start, d.snap); return; }
        if (d.snap.join() !== g.join()) { push(d.snap); ctx.sfx.tap(); ctx.tutorialStep('mark'); }
        after();
      };
      ctx.on(window, 'pointerup', up);
      ctx.on(window, 'pointercancel', () => { if (drag && drag.moved) up(); else drag = null; });
      ctx.on(board, 'contextmenu', (e) => { const t = e.target.closest('button'); if (!t) return; e.preventDefault(); cross(+t.dataset.i); });

      function timeUp() {
        done = true; timer.stop(); render();
        const k = crownList().length;
        ctx.finish({ win: false, score: limit, hints, data: data(), title: T('Time’s up', 'Tijd is op'),
          text: T(`You had ${ctx.fmtTime(limit)}. ${k} of ${n} crowns placed.`, `Je had ${ctx.fmtTime(limit)}. ${k} van de ${n} kronen geplaatst.`), stats: [[T('Grid', 'Raster'), `${n}×${n}`]] });
      }
      function check() {
        const cr = crownList();
        if (cr.length !== n || done) return;
        if (!cr.every((i) => solCell.has(i))) { ctx.toast(T('Not quite right yet', 'Nog niet helemaal goed')); return; }
        done = true; timer.stop();
        const t = timer.get(), nb = !fixed && !given && !limit && !hints && ctx.setBest(n, t, 'min');
        ctx.setStat('solved', ctx.stat('solved', 0) + 1);
        render();
        const shareGrid = range(n).map((r) => range(n).map((c) => (solCell.has(r * n + c) ? '👑' : REG[pz.reg[r * n + c]][4])).join(''));
        ctx.finish({ win: true, score: t, hints, data: data(), title: T('Long live the crowns!', 'Leve de kronen!'), shareGrid,
          stats: [[T('Grid', 'Raster'), `${n}×${n}`], [T('Time', 'Tijd'), ctx.fmtTime(t), nb], ['Hints', hints]] });
      }
      ctx.onUndo(() => { const u = undo.pop(); if (!u || done) return; g = u; refresh(); render(); });

      // explained hints (js/shell/assist.js): a mistake on the board comes first, then the easiest logical step
      const put = (s) => {
        if (done) return;
        timer.start();
        push(g.slice());
        if (s.put === 2) g[s.goal[0]] = 2; else s.goal.forEach((i) => { if (g[i] === 0) g[i] = 1; });
        ctx.sfx.tap();
        after();
      };
      const coach = App.hintCoach(ctx, {
        cell: (i) => cells[i],
        key: () => g.join(''),
        allow: () => { if (ctx.tune('hints') < 11 && hints >= ctx.tune('hints')) { ctx.toast(T('No hints left', 'Geen hints meer')); return false; } return true; },
        counted: () => { hints++; },
        find() {
          if (done) return null;
          const wrong = range(NN).find((i) => !locked[i] && ((g[i] === 2 && !solCell.has(i)) || (g[i] === 1 && solCell.has(i))));
          if (wrong != null) {
            const r = (wrong / n) | 0, crown = g[wrong] === 2;
            return { name: T('A mistake', 'Een fout'), zone: range(n).map((c) => r * n + c), why: [], goal: [wrong],
              apply: () => { if (done) return; push(g.slice()); g[wrong] = crown ? 0 : 2; ctx.sfx.tap(); after(); },
              nudge: T(`Something in row ${r + 1} isn’t right yet.`, `Er klopt iets nog niet in rij ${r + 1}.`),
              text: crown ? T('This crown doesn’t belong here. Hints only reason from correct squares, so this comes first.', 'Deze kroon hoort hier niet. Hints redeneren alleen vanuit goede vakjes, dus dit gaat voor.')
                : T('This square is crossed out, but a crown belongs here. Hints only reason from correct squares, so this comes first.', 'Dit vakje is weggestreept, maar hier hoort een kroon. Hints redeneren alleen vanuit goede vakjes, dus dit gaat voor.') };
          }
          const s = findStep(P, g);
          if (s) s.apply = () => put(s);
          return s;
        },
        reveal: () => {
          const r = range(n).find((k) => g[k * n + sol[k]] !== 2);
          return done || r == null ? null : { goal: [r * n + sol[r]], apply: () => put({ put: 2, goal: [r * n + sol[r]] }) };
        },
      });
      ctx.onHint(() => (done ? false : coach.hint()));

      const clear = ctx.btn(T('Clear', 'Wissen'), () => {
        if (done || !g.some((v, i) => v && !locked[i])) return;
        push(g.slice());
        g = g.map((v, i) => (locked[i] ? v : 0));
        after();
      }, 'ghost', 'erase');
      const tools = h('div', { class: 'g-row cr-tools' },
        ctx.toggle(T('Auto-cross', 'Automatisch wegstrepen'), auto, (x) => { auto = x; ctx.setSetting('auto', x); refresh(); render(); }),
        ctx.toggle(T('Show clashes', 'Botsingen tonen'), showErr, (x) => { showErr = x; ctx.setSetting('err', x); render(); }),
        clear);
      root.append(bar, seg ? h('div', { class: 'g-row' }, seg) : '', board, coach.el, tools);
      ctx.input.grid(board, 'button', { cols: n, activate: (el) => tap(+el.dataset.i), secondary: (el) => cross(+el.dataset.i) });
      render();
      if (limit) timer.start();
    },
  });
  // for the tests (tests/crowns.spec.mjs)
  if (App.byId && App.byId.crowns) {
    App.byId.crowns._cr = {
      generate: (n, seed) => generate(n, App.makeRng(seed)),
      count: (n, reg, limit) => count(makeP(n, reg), limit || 2, null, 200000),
      step: (n, reg, g) => findStep(makeP(n, reg), g),
      solve: (n, reg) => { const out = []; count(makeP(n, reg), 2, out, 200000); return out; },
      connected: (n, reg, k) => connected(n, reg, k),
    };
  }
})(window.App);
