/* Inkland: claim the arena with ink. Leave your land to draw a trail, come back to fill in everything the loop
   encloses. Whoever runs into your trail while you are out cuts you off and wipes your ink from the board.

   One deterministic simulation (sim below: integers only, its own seeded random generator) runs every mode:
   - solo: you against computer players; the round ends when you are cut off or the time is up;
   - local: two players on one device (WASD and the arrows, or each half of the screen), plus computer players;
   - nearby: 2 to 6 devices over Nearby (WebRTC, no internet). The host runs the clock: each tick it sends the turns
     of that tick to everyone, and every device runs the same simulation from the same seed (lockstep). A hash every
     few ticks catches a device that drifted; it then gets the full state from the host.
   It is not played Online: a real-time arena needs a game server, and Playdeck only has a database for that. */
(function (App) {
  'use strict';
  const T = App.T;

  /* ---------- constants ---------- */
  const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1]; // 0 right, 1 down, 2 left, 3 up
  const KEYS1 = { ArrowRight: 0, ArrowDown: 1, ArrowLeft: 2, ArrowUp: 3 };
  const KEYS2 = { d: 0, s: 1, a: 2, w: 3, D: 0, S: 1, A: 2, W: 3 };
  const BOT = 4; // input code: this player is taken over by the computer (a device that left)
  const DOMINATE = 0.5; // whoever holds half of the arena wins at once
  const COLORS = ['#3A78C9', '#D6453D', '#4E9F5E', '#EE8E33', '#7B5CC8', '#E0679A', '#2E9C9A', '#E2B32C', '#8B5E3C', '#22324F', '#86B33A', '#4FB3DE'];
  const SYMS = ['●', '▲', '■', '◆', '★', '✚', '♥', '♣', '♠', '✱', '◐', '⬟'];
  const BOT_NAMES = ['Pip', 'Mox', 'Zuri', 'Kiki', 'Bram', 'Noor', 'Juno', 'Taz', 'Odo', 'Lume', 'Fenn', 'Rio', 'Vik', 'Saar'];
  const AI = {
    easy: { legMin: 3, legMax: 8, margin: -1, maxTrail: 26, hunt: 0, huntR: 0, err: 0.04 },
    normal: { legMin: 4, legMax: 12, margin: 1, maxTrail: 42, hunt: 0.3, huntR: 5, err: 0.012 },
    hard: { legMin: 5, legMax: 16, margin: 2, maxTrail: 60, hunt: 0.65, huntR: 8, err: 0.003 },
  };
  const DEF = { speed: 7, bots: 7, size: 56, time: 180, start: 2 };
  const pctOf = (cells, N) => (cells * 100) / (N * N);
  const fmtPct = (v) => (v >= 10 ? Math.round(v) : Math.round(v * 10) / 10).toLocaleString(App.locale) + '%';
  const clock = (s) => Math.floor(s / 60) + ':' + String(Math.max(0, Math.floor(s % 60))).padStart(2, '0');

  /* ---------- the simulation ----------
     o = { N, seed, players: [{ name, bot, col }], ticks, startR, ai, respawn (ticks, 0 = never for humans) }
     sim.step(inputs) runs one tick; inputs = [[player, dir 0-3 | BOT]]. Returns events:
     { t: 'cap', p, gained } · { t: 'die', p, by, x, y } · { t: 'spawn', p } */
  function makeSim(o) {
    const N = o.N, NN = N * N;
    const own = new Int8Array(NN).fill(-1), trail = new Int8Array(NN).fill(-1);
    const mark = new Uint8Array(NN), dist = new Int16Array(NN), first = new Int8Array(NN), queue = new Int32Array(NN);
    let seedState = (o.seed >>> 0) || 1;
    const rnd = () => { // mulberry32, as App.makeRng, but with a state we can copy to another device
      seedState = (seedState + 0x6d2b79f5) >>> 0;
      let t = seedState;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const int = (n) => Math.floor(rnd() * n);
    const lvl = AI[o.ai] || AI.normal;
    const P = o.players.map((p, i) => ({
      id: i, name: p.name, bot: !!p.bot, human: !p.bot, col: p.col,
      x: 0, y: 0, px: 0, py: 0, dir: 0, alive: false, wait: 0, tr: [], cells: 0, peak: 0, kills: 0, deaths: 0,
      ai: { mode: 0, legs: [], side: 1, step: 0 },
    }));
    const S = { N, own, trail, P, tick: 0, ticks: o.ticks, land: 0, over: false, winner: -1 };
    let events = [];
    const idx = (x, y) => y * N + x;
    const inb = (x, y) => x >= 0 && y >= 0 && x < N && y < N;

    function setOwn(c, id) {
      const was = own[c];
      if (was === id) return;
      if (was >= 0) P[was].cells--;
      own[c] = id;
      if (id >= 0) P[id].cells++;
      S.land++;
    }
    function freeSquare(x, y, r) {
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
        if (!inb(x + i, y + j)) return false;
        const c = idx(x + i, y + j);
        if (own[c] !== -1 || trail[c] !== -1) return false;
      }
      return true;
    }
    function spawn(p) {
      const r = o.startR;
      let x = -1, y = -1;
      for (let k = 0; k < 120 && x < 0; k++) {
        const cx = r + 1 + int(N - 2 * r - 2), cy = r + 1 + int(N - 2 * r - 2);
        const near = k < 80 ? 9 - Math.floor(k / 10) : 0;
        if (!freeSquare(cx, cy, r + 1)) continue;
        if (P.some((q) => q !== p && q.alive && Math.abs(q.x - cx) + Math.abs(q.y - cy) < near)) continue;
        x = cx; y = cy;
      }
      if (x < 0) { x = r + 1 + int(N - 2 * r - 2); y = r + 1 + int(N - 2 * r - 2); } // full board: take the spot anyway
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) setOwn(idx(x + i, y + j), p.id);
      Object.assign(p, { x, y, px: x, py: y, dir: int(4), alive: true, wait: 0, tr: [], ai: { mode: 0, legs: [], side: 1, step: 0 } });
      events.push({ t: 'spawn', p: p.id });
    }
    function kill(p, by) {
      if (!p.alive) return;
      p.alive = false;
      for (let c = 0; c < NN; c++) if (own[c] === p.id) setOwn(c, -1);
      for (const c of p.tr) if (trail[c] === p.id) trail[c] = -1;
      p.tr = [];
      p.deaths++;
      p.wait = p.human && !o.respawn ? -1 : p.human ? o.respawn : o.botRespawn;
      if (by >= 0 && by !== p.id) P[by].kills++;
      events.push({ t: 'die', p: p.id, by, x: p.x, y: p.y });
    }
    function capture(p) {
      let gained = p.tr.length;
      for (const c of p.tr) { if (trail[c] === p.id) trail[c] = -1; setOwn(c, p.id); }
      p.tr = [];
      let x0 = N, y0 = N, x1 = -1, y1 = -1;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (own[y * N + x] === p.id) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 < 0) return;
      x0 = Math.max(0, x0 - 1); y0 = Math.max(0, y0 - 1); x1 = Math.min(N - 1, x1 + 1); y1 = Math.min(N - 1, y1 + 1);
      // flood the outside from the border of the box; whatever it can't reach is enclosed
      let qn = 0;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) mark[y * N + x] = 0;
      const seed = (x, y) => { const c = y * N + x; if (!mark[c] && own[c] !== p.id) { mark[c] = 1; queue[qn++] = c; } };
      for (let x = x0; x <= x1; x++) { seed(x, y0); seed(x, y1); }
      for (let y = y0; y <= y1; y++) { seed(x0, y); seed(x1, y); }
      for (let qi = 0; qi < qn; qi++) {
        const c = queue[qi], x = c % N, y = (c - x) / N;
        for (let k = 0; k < 4; k++) {
          const nx = x + DX[k], ny = y + DY[k];
          if (nx < x0 || ny < y0 || nx > x1 || ny > y1) continue;
          seed(nx, ny);
        }
      }
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const c = y * N + x;
        if (!mark[c] && own[c] !== p.id) { setOwn(c, p.id); gained++; }
      }
      events.push({ t: 'cap', p: p.id, gained });
      for (const q of P) if (q !== p && q.alive && q.cells === 0) kill(q, p.id); // their whole land is gone
    }

    /* Path home: breadth-first over everything but your own trail. → { dir, dist } (dir -1: no way home). */
    function homeWay(p) {
      let qn = 0;
      dist.fill(-1);
      const back = (p.dir + 2) % 4;
      dist[idx(p.x, p.y)] = 0;
      for (let k = 0; k < 4; k++) {
        if (k === back) continue;
        const nx = p.x + DX[k], ny = p.y + DY[k];
        if (!inb(nx, ny)) continue;
        const c = idx(nx, ny);
        if (trail[c] === p.id || dist[c] >= 0) continue;
        if (own[c] === p.id) return { dir: k, dist: 1 };
        dist[c] = 1; first[c] = k; queue[qn++] = c;
      }
      for (let qi = 0; qi < qn; qi++) {
        const c = queue[qi], x = c % N, y = (c - x) / N;
        for (let k = 0; k < 4; k++) {
          const nx = x + DX[k], ny = y + DY[k];
          if (!inb(nx, ny)) continue;
          const n = idx(nx, ny);
          if (dist[n] >= 0 || trail[n] === p.id) continue;
          dist[n] = dist[c] + 1; first[n] = first[c];
          if (own[n] === p.id) return { dir: first[n], dist: dist[n] };
          queue[qn++] = n;
        }
      }
      return { dir: -1, dist: 999 };
    }
    const okDir = (p, d) => {
      if (d === (p.dir + 2) % 4) return false;
      const nx = p.x + DX[d], ny = p.y + DY[d];
      return inb(nx, ny) && trail[idx(nx, ny)] !== p.id;
    };
    const room = (p, d) => { let n = 0, x = p.x, y = p.y; while (n < 20 && inb(x + DX[d], y + DY[d])) { x += DX[d]; y += DY[d]; n++; } return n; };
    function anyOk(p, prefer) {
      if (prefer >= 0 && okDir(p, prefer)) return prefer;
      const start = int(4);
      for (let k = 0; k < 4; k++) { const d = (start + k) % 4; if (okDir(p, d)) return d; }
      return p.dir;
    }
    /** The computer players: small loops out of their land, home when someone comes close, and a cut when they can. */
    function think(p) {
      const a = p.ai, home = own[idx(p.x, p.y)] === p.id;
      if (rnd() < lvl.err) return anyOk(p, -1);
      // hunting: an enemy trail close by, while our own trail is short
      if (lvl.hunt && p.tr.length < 8 && rnd() < lvl.hunt) {
        let best = null, bd = lvl.huntR + 1;
        for (const q of P) {
          if (q === p || !q.alive || !q.tr.length) continue;
          for (let i = q.tr.length - 1; i >= 0; i -= 2) {
            const c = q.tr[i], x = c % N, y = (c - x) / N, d = Math.abs(x - p.x) + Math.abs(y - p.y);
            if (d < bd) { bd = d; best = { x, y }; }
          }
        }
        if (best) {
          const dx = best.x - p.x, dy = best.y - p.y;
          const want = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 0 : 2) : (dy > 0 ? 1 : 3);
          const alt = Math.abs(dx) >= Math.abs(dy) ? (dy > 0 ? 1 : dy < 0 ? 3 : -1) : (dx > 0 ? 0 : dx < 0 ? 2 : -1);
          if (okDir(p, want)) return want;
          if (alt >= 0 && okDir(p, alt)) return alt;
        }
      }
      if (home) {
        a.mode = 0;
        let d = p.dir;
        if (!okDir(p, d) || rnd() < 0.12) d = anyOk(p, -1);
        const nx = p.x + DX[d], ny = p.y + DY[d];
        if (inb(nx, ny) && own[idx(nx, ny)] !== p.id) { // about to step out: plan a loop
          const span = lvl.legMax - lvl.legMin + 1;
          a.legs = [lvl.legMin + int(span), lvl.legMin + int(span)];
          const r = room({ x: nx, y: ny, dir: d }, (d + 1) % 4), l = room({ x: nx, y: ny, dir: d }, (d + 3) % 4);
          a.side = r === l ? (rnd() < 0.5 ? 1 : 3) : r > l ? 1 : 3;
          a.step = 0; a.mode = 1;
        }
        return d;
      }
      const way = homeWay(p);
      if (a.mode !== 2) {
        let threat = 999;
        for (const q of P) {
          if (q === p || !q.alive) continue;
          let d = Math.abs(q.x - p.x) + Math.abs(q.y - p.y);
          for (let i = 0; i < p.tr.length; i += 2) { const c = p.tr[i], x = c % N; d = Math.min(d, Math.abs(q.x - x) + Math.abs(q.y - (c - x) / N)); }
          threat = Math.min(threat, d);
        }
        if (a.mode === 0 && !a.legs.length) a.mode = 2; // out without a plan (pushed along the edge, a chase)
        if (threat <= way.dist + lvl.margin || p.tr.length >= lvl.maxTrail) a.mode = 2;
      }
      if (a.mode === 2 || !a.legs.length) return way.dir >= 0 ? way.dir : anyOk(p, -1);
      a.step++;
      let d = p.dir;
      if (a.step >= a.legs[0]) { d = (d + a.side) % 4; a.legs.shift(); a.step = 0; if (!a.legs.length) a.mode = 2; }
      return okDir(p, d) ? d : way.dir >= 0 ? way.dir : anyOk(p, -1);
    }

    function step(inputs) {
      events = [];
      if (S.over) return events;
      S.tick++;
      for (const [id, d] of inputs || []) {
        const p = P[id];
        if (!p) continue;
        if (d === BOT) { p.bot = true; continue; }
        if (p.alive && !p.bot && d >= 0 && d < 4 && d !== (p.dir + 2) % 4) p.dir = d;
      }
      for (const p of P) if (!p.alive && p.wait > 0 && --p.wait === 0) spawn(p);
      for (const p of P) if (p.alive && p.bot) p.dir = think(p);
      // move; the edge of the arena is no wall: you turn along it
      for (const p of P) {
        if (!p.alive) continue;
        p.px = p.x; p.py = p.y;
        let d = p.dir;
        if (!inb(p.x + DX[d], p.y + DY[d])) {
          const a = (d + 1) % 4, b = (d + 3) % 4, mid = (N - 1) / 2;
          const score = (k) => (inb(p.x + DX[k], p.y + DY[k]) ? 1000 : 0) - Math.abs(p.x + DX[k] - mid) - Math.abs(p.y + DY[k] - mid) - (trail[idx(Math.max(0, Math.min(N - 1, p.x + DX[k])), Math.max(0, Math.min(N - 1, p.y + DY[k])))] === p.id ? 500 : 0);
          d = score(a) >= score(b) ? a : b;
          p.dir = d;
        }
        p.x += DX[d]; p.y += DY[d];
      }
      // collisions: two heads in one square (whoever stands on their own land survives), then trails
      const dead = new Map(); // player → killer
      const alive = P.filter((p) => p.alive);
      for (let i = 0; i < alive.length; i++) for (let j = i + 1; j < alive.length; j++) {
        const p = alive[i], q = alive[j];
        if (p.x !== q.x || p.y !== q.y) continue;
        const c = idx(p.x, p.y);
        if (own[c] !== p.id && !dead.has(p)) dead.set(p, q.id);
        if (own[c] !== q.id && !dead.has(q)) dead.set(q, p.id);
      }
      for (const p of alive) {
        const t = trail[idx(p.x, p.y)];
        if (t === p.id) { if (!dead.has(p)) dead.set(p, -1); } else if (t >= 0 && !dead.has(P[t])) dead.set(P[t], p.id);
      }
      for (const [p, by] of dead) kill(p, by);
      for (const p of P) {
        if (!p.alive) continue;
        const c = idx(p.x, p.y);
        if (own[c] === p.id) { if (p.tr.length) capture(p); } else { trail[c] = p.id; p.tr.push(c); }
      }
      for (const p of P) if (p.cells > p.peak) p.peak = p.cells;
      const top = P.reduce((m, p) => (p.cells > m.cells ? p : m), P[0]);
      if (top.cells >= NN * DOMINATE) { S.over = true; S.winner = top.id; }
      if (S.tick >= S.ticks) S.over = true;
      if (o.endOnHuman && P.some((p) => p.human && !p.alive && p.wait < 0)) S.over = true;
      return events;
    }

    S.start = () => { events = []; P.forEach(spawn); return events; };
    S.step = step;
    S.ranking = () => P.slice().sort((a, b) => b.cells - a.cells || b.peak - a.peak || a.id - b.id);
    S.hash = () => {
      let h = (S.tick * 2654435761) >>> 0;
      for (const p of P) h = (Math.imul(h ^ (p.x * 131 + p.y * 7919 + p.cells * 31 + p.tr.length * 17 + (p.alive ? 1 : 0)), 16777619) >>> 0);
      return (h ^ seedState) >>> 0;
    };
    S.serialize = () => ({
      tick: S.tick, seed: seedState, over: S.over, winner: S.winner,
      own: Array.from(own, (v) => String.fromCharCode(48 + v + 1)).join(''),
      P: P.map((p) => ({ x: p.x, y: p.y, px: p.px, py: p.py, dir: p.dir, alive: p.alive, wait: p.wait, tr: p.tr.slice(), peak: p.peak, kills: p.kills, deaths: p.deaths, bot: p.bot, ai: JSON.parse(JSON.stringify(p.ai)) })),
    });
    S.load = (s) => {
      S.tick = s.tick; seedState = s.seed >>> 0; S.over = !!s.over; S.winner = s.winner;
      for (let c = 0; c < NN; c++) { own[c] = s.own.charCodeAt(c) - 49; trail[c] = -1; }
      s.P.forEach((q, i) => { const p = P[i]; if (!p) return; Object.assign(p, q, { tr: q.tr.slice(), cells: 0 }); p.tr.forEach((c) => { trail[c] = p.id; }); });
      for (let c = 0; c < NN; c++) if (own[c] >= 0 && P[own[c]]) P[own[c]].cells++;
      S.land++;
    };
    return S;
  }

  /* ---------- art and styles ---------- */
  const ART = (() => {
    const K = '#231F2A', O = `stroke="${K}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;
    return `<rect x="1" y="1" width="46" height="46" rx="11" fill="#FBF6EA" ${O}/>` +
      `<path d="M6 30V12a5 5 0 0 1 5-5h11v14h-8v9a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4z" fill="#3A78C9" ${O}/>` +
      `<path d="M30 41V30h12v6a5 5 0 0 1-5 5z" fill="#D6453D" ${O}/>` +
      `<path d="M18 17h14v15h-9" fill="none" stroke="#7FA8DE" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<rect x="16" y="26" width="9" height="9" rx="2.5" fill="#3A78C9" ${O}/>` +
      `<circle cx="18.8" cy="29.6" r="1.3" fill="#fff"/><circle cx="22.2" cy="29.6" r="1.3" fill="#fff"/>` +
      `<path d="M11 10h6" stroke="rgba(255,255,255,.5)" stroke-width="2" stroke-linecap="round"/>`;
  })();
  const css = `
  .ik { display: flex; flex-direction: column; align-items: center; gap: 10px; width: 100%; }
  .ik-wrap { max-width: 460px; width: 100%; border: 2px solid var(--ill-ink); border-radius: 14px; overflow: hidden; background: #EFE6D2; box-shadow: 0 5px 0 var(--ill-shadow); touch-action: none; user-select: none; -webkit-user-select: none; }
  [data-theme="dark"] .ik-wrap { box-shadow: 0 5px 0 rgba(0, 0, 0, .6); }
  .ik-wrap canvas { display: block; width: 100%; touch-action: none; }
  .ik-wrap .overlay { background: rgba(35, 31, 42, .28); backdrop-filter: none; }
  .ik-wrap .overlay > div { background: var(--p-paper); color: var(--ill-ink); border: 2px solid var(--ill-ink); border-radius: 14px; padding: 14px 22px; box-shadow: 0 4px 0 rgba(0, 0, 0, .35); animation: pop .3s; max-width: 86%; text-align: center; }
  .ik-wrap .overlay p { color: #5b5560; margin: 4px 0 0; }
  .ik-wrap .overlay .ik-big { font-size: 44px; font-weight: 800; line-height: 1; }
  .ik-hint { font-size: 13px; color: var(--muted); text-align: center; max-width: 460px; margin: 0; }
  .ik-local .ik-wrap { max-width: 560px; }
  .ik-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
  `;

  App.register({
    id: 'inkland',
    name: T('Inkland', 'Inktland'),
    cat: 'arcade',
    by: 'IAMichan',
    added: '2026-12-10',
    desc: T('Leave your land, draw a loop and claim everything inside. Cut the others off before they cut you.', 'Verlaat je land, trek een lus en claim alles erbinnen. Snijd de anderen af voordat zij jou afsnijden.'),
    tags: 'territory claim land ink loop arena io paper grond veroveren inkt paper io paperio',
    icon: '<path d="M4 15V7a3 3 0 0 1 3-3h6v6H9v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><path d="M13 10h6v8h-6" stroke-dasharray="2 2.5"/><rect x="10.5" y="15.5" width="5" height="5" rx="1.5"/>',
    art: ART,
    badge: T('New', 'Nieuw'),
    css,
    score: { unit: 'points', better: 'max' },
    daily: true,
    players: { min: 2, max: 2 },
    multiplayer: { min: 2, max: 6, nearbyOnly: true },
    computer: true,
    online: true,
    tune: [
      { key: 'speed', name: T('Speed', 'Snelheid'), desc: T('Squares per second.', 'Vakjes per seconde.'), min: 4, max: 12, step: 1, def: DEF.speed, restart: true },
      { key: 'bots', name: T('Computer players', 'Computerspelers'), min: 1, max: 11, step: 1, def: DEF.bots, restart: true },
      { key: 'size', name: T('Arena size', 'Grootte van de arena'), min: 32, max: 80, step: 4, def: DEF.size, restart: true, fmt: (v) => v + '×' + v },
      { key: 'time', name: T('Round length', 'Lengte van een ronde'), min: 60, max: 600, step: 30, def: DEF.time, restart: true, fmt: clock },
      { key: 'start', name: T('Starting land', 'Land bij de start'), desc: T('How big the square you start on is.', 'Hoe groot het vierkant is waarop je begint.'), min: 1, max: 4, step: 1, def: DEF.start, restart: true, fmt: (v) => (v * 2 + 1) + '×' + (v * 2 + 1) },
      { key: 'swipe', name: T('Swipe distance', 'Veegafstand'), desc: T('How far you drag before you turn.', 'Hoe ver je sleept voordat je draait.'), min: 8, max: 40, step: 2, def: 16, feel: true, fmt: (v) => v + ' px' },
    ],
    bestLabel: (rec) => { const v = rec.get('best:land', 0); return v ? T('Best ' + fmtPct(v) + ' of the arena', 'Record ' + fmtPct(v) + ' van de arena') : null; },
    controls: [
      { keys: ['Arrows', 'WASD'], pad: ['dpad', 'stick'], touch: T('Swipe', 'Vegen'), do: T('Steer', 'Sturen') },
      { keys: ['Space', 'P'], pad: 'A', touch: T('Tap to start or continue', 'Tik om te starten of verder te gaan'), do: T('Start and pause', 'Starten en pauzeren') },
      { touch: T('Tap How to play or Settings', 'Tik op Uitleg of Instellingen'), do: T('Pause', 'Pauze') },
      { keys: 'WASD', touch: T('Swipe on the left half', 'Vegen op de linkerhelft'), do: T('Player 1, together on one device', 'Speler 1, samen op één toestel') },
      { keys: 'Arrows', touch: T('Swipe on the right half', 'Vegen op de rechterhelft'), do: T('Player 2, together on one device', 'Speler 2, samen op één toestel') },
    ],
    help: T(`<p>Paint the arena in your colour.</p>
      <ul><li><b>Steer</b> by swiping or with the arrow keys. You never stop moving.</li>
      <li>Leave your land and you draw a <b>trail</b>. Come back to your land and the loop fills in: everything inside is yours, also land that belonged to someone else.</li>
      <li>While you are out you are <b>vulnerable</b>: whoever touches your trail cuts you off and all your ink is gone. Running into your own trail does the same.</li>
      <li>Cross someone else's trail and they are out. The edge of the arena is no wall: you simply turn along it.</li>
      <li>The round lasts three minutes; whoever holds the most land wins. Hold half of the arena and you win at once.</li></ul>
      <p>Your score is the most land you held during the round. <b>Together</b>: two players on one device, or 2 to 6 phones over <b>Nearby</b>, without internet.</p>`,
    `<p>Verf de arena in jouw kleur.</p>
      <ul><li><b>Stuur</b> door te vegen of met de pijltjestoetsen. Je staat nooit stil.</li>
      <li>Verlaat je land en je trekt een <b>spoor</b>. Kom terug op je land en de lus vult zich: alles erbinnen is van jou, ook land dat van een ander was.</li>
      <li>Buiten je land ben je <b>kwetsbaar</b>: wie je spoor raakt, snijdt je af en al je inkt is weg. Tegen je eigen spoor lopen doet hetzelfde.</li>
      <li>Kruis het spoor van een ander en die ligt eruit. De rand van de arena is geen muur: je draait er gewoon langs.</li>
      <li>Een ronde duurt drie minuten; wie het meeste land heeft, wint. Heb je de helft van de arena, dan win je meteen.</li></ul>
      <p>Je score is het meeste land dat je tijdens de ronde had. <b>Samen</b>: met z'n tweeën op één toestel, of met 2 tot 6 telefoons via <b>Dichtbij</b>, zonder internet.</p>`),
    tutorial: {
      options: { ai: 'easy' },
      seed: 2026,
      steps: [
        { target: '.ik-wrap', text: T('This square is your land. Tap the board to start.', 'Dit vierkant is jouw land. Tik op het bord om te starten.'), waitFor: 'start' },
        { target: '.ik-wrap', text: T('Swipe or use the arrow keys to steer. Leave your land: you draw a trail.', 'Veeg of gebruik de pijltjes om te sturen. Verlaat je land: je trekt een spoor.'), waitFor: 'out' },
        { target: '.ik-wrap', text: T('Now turn back to your land. The loop fills in and becomes yours.', 'Draai nu terug naar je land. De lus vult zich en wordt van jou.'), waitFor: 'claim' },
        { text: T("Watch out: whoever touches your trail cuts you off. Cut theirs and grab as much land as you can!", 'Let op: wie je spoor raakt, snijdt je af. Snijd die van hen af en pak zoveel land als je kunt!') },
      ],
    },
    achievements: [
      { id: 'quarter', name: T('Landlord', 'Landheer'), desc: T('Hold a quarter of the arena.', 'Heb een kwart van de arena.'), icon: 'chart', test: (e) => e.data && e.data.peakPct >= 25 },
      { id: 'half', name: T('Empire', 'Wereldrijk'), desc: T('Hold half of the arena and win at once.', 'Heb de helft van de arena en win meteen.'), icon: 'crown', test: (e) => e.data && e.data.peakPct >= 50 },
      { id: 'hunter', name: T('Trail Cutter', 'Spoorsnijder'), desc: T('Cut off 5 players in one round.', 'Snijd 5 spelers af in één ronde.'), icon: 'bolt', test: (e) => e.data && e.data.kills >= 5 },
      { id: 'bigloop', name: T('Big Loop', 'Grote lus'), desc: T('Claim 6% of the arena with one loop.', 'Claim 6% van de arena met één lus.'), icon: 'starFill', test: (e) => e.data && e.data.bigLoop >= 6 },
      { id: 'hard', name: T('Top of the Map', 'Baas van de kaart'), desc: T('Win against the computer on Hard.', 'Win van de computer op Moeilijk.'), icon: 'trophy', test: (e) => e.win && e.mode !== 'local' && e.mode !== 'nearby' && e.options && e.options.ai === 'hard' },
      { id: 'nearby', name: T('Ink Party', 'Inktfeest'), desc: T('Win a round on several devices.', 'Win een ronde op meerdere toestellen.'), icon: 'medal', test: (e) => e.mode === 'nearby' && e.win },
    ],

    mount(root, ctx) {
      const { h } = ctx;
      root.classList.add('ik');
      const me = App.profile.active();

      // a room the shell already joined or hosts (#/nearby, a scanned code) goes straight to the devices
      const pend = App.room && App.room.takePending ? App.room.takePending(ctx.game.id) : null;
      if (pend) App.room.setPending(pend);
      if (pend || (ctx.session && (ctx.session.room || ctx.session.hostVia))) return devices();
      if (ctx.mode === 'local' && ctx.players && ctx.players.length >= 2) return play({ kind: 'local' });
      return play({ kind: 'solo' });

      /* ---------- Nearby: 2 to 6 devices ---------- */
      function devices() {
        let stopRound = null;
        const mp = ctx.multiplayer({
          min: 2, max: 6,
          spectators: false,
          subtitle: T('2 to 6 players, each on their own phone. Nearby works without internet: scan each other\'s QR code.', '2 tot 6 spelers, ieder op een eigen telefoon. Dichtbij werkt zonder internet: scan elkaars QR-code.'),
          options: [
            { key: 'fill', label: T('Computer players', 'Computerspelers'), choices: [['0', T('None', 'Geen')], ['2', '2'], ['4', '4'], ['6', '6']], def: '4' },
            { key: 'mins', label: T('Round', 'Ronde'), choices: [['2', T('2 minutes', '2 minuten')], ['3', T('3 minutes', '3 minuten')], ['5', T('5 minutes', '5 minuten')]], def: '3' },
            { key: 'ai', label: T('Computer', 'Computer'), choices: [['easy', T('Easy', 'Makkelijk')], ['normal', T('Normal', 'Normaal')], ['hard', T('Hard', 'Moeilijk')]], def: 'normal' },
          ],
          beforeStart: (room) => ({ seed: App.randomSeed(), options: Object.assign({}, room.options) }),
          onStart(room, stage, info) {
            if (stopRound) stopRound();
            stopRound = play({ kind: 'nearby', room, stage, info, back: () => { ctx.finishedReset && ctx.finishedReset(); mp.showLobby(); } });
          },
          onStop() { if (stopRound) { stopRound(); stopRound = null; } },
        });
        return mp;
      }

      /* ---------- one round, in any mode ---------- */
      function play(m) {
        const kind = m.kind, local = kind === 'local', net = kind === 'nearby' ? m.room : null;
        const host = !net || net.host;
        const holder = m.stage || root;
        const offs = []; // cleanups of this round (a Nearby round can end without leaving the game)
        const on = (t, ev, fn, o) => { t.addEventListener(ev, fn, o); offs.push(() => t.removeEventListener(ev, fn, o)); };
        let alive = true;

        // rules of this round
        const opts = net ? Object.assign({}, m.info && m.info.options, net.options) : {};
        const ai = net ? (AI[opts.ai] ? opts.ai : 'normal') : ctx.option('ai', 'normal');
        const tps = net ? DEF.speed : ctx.tune('speed');
        const N = net ? DEF.size : local ? Math.min(ctx.tune('size'), 48) : ctx.tune('size');
        const secs = net ? (+opts.mins || 3) * 60 : ctx.tune('time');
        const startR = net ? DEF.start : ctx.tune('start');
        const seed = net ? ((m.info && m.info.seed) || net.seed || 1) : (ctx.rng.int(0x7fffffff) + 1);
        const players = [];
        let mine = 0; // the player this device follows
        if (net) {
          net.players.forEach((p, i) => players.push({ name: p.name || T('Player ' + (i + 1), 'Speler ' + (i + 1)), bot: false, col: COLORS[i % COLORS.length], seat: p.seat }));
          mine = Math.max(0, players.findIndex((p) => p.seat === net.seat));
        } else if (local) {
          players.push({ name: ctx.players[0].name, bot: false, col: COLORS[0] }, { name: ctx.players[1].name, bot: false, col: COLORS[1] });
        } else players.push({ name: me.name || T('You', 'Jij'), bot: false, col: COLORS[0] });
        const fill = net ? Math.max(0, Math.min(6, +opts.fill || 0)) : local ? Math.min(ctx.tune('bots'), 6) : ctx.tune('bots');
        const names = BOT_NAMES.slice();
        const nameRng = App.makeRng(seed ^ 0x5bd1e995);
        for (let i = 0; i < fill; i++) players.push({ name: names.splice(nameRng.int(names.length), 1)[0], bot: true, col: COLORS[players.length % COLORS.length] });
        const sim = makeSim({ N, seed, players, ticks: Math.round(secs * tps), startR, ai, respawn: kind === 'solo' ? 0 : Math.round(tps * 3), botRespawn: Math.round(tps * 2.5), endOnHuman: kind === 'solo' });
        const humans = local ? [0, 1] : [mine];

        /* ---------- layout ---------- */
        const W = local ? 400 : 360, H = local ? 400 : 440;
        const bar = local
          ? ctx.bar([{ key: 'a', label: players[0].name, value: '0%', hl: true }, { key: 'b', label: players[1].name, value: '0%' }, { key: 't', label: T('Time', 'Tijd'), value: clock(secs) }])
          : ctx.bar([{ key: 's', label: 'Score', value: 0, hl: !net }, { key: 'l', label: T('Land', 'Land'), value: '0%' }, { key: 't', label: T('Time', 'Tijd'), value: clock(secs) }]);
        holder.appendChild(bar);
        if (kind === 'solo') holder.appendChild(h('div', { class: 'g-row' }, ctx.optionSeg('ai', [['easy', T('Easy', 'Makkelijk')], ['normal', T('Normal', 'Normaal')], ['hard', T('Hard', 'Moeilijk')]], 'normal')));
        if (local) root.classList.add('ik-local');
        const { wrap, cv, g } = ctx.canvas(W, H, holder);
        wrap.classList.add('ik-wrap');
        wrap.sim = sim; // for tests/inkland.spec.mjs
        cv.setAttribute('role', 'img');
        cv.setAttribute('aria-label', T('The arena', 'De arena'));
        const live = h('p', { class: 'ik-sr', 'aria-live': 'polite' });
        const touch = matchMedia('(pointer: coarse)').matches;
        holder.appendChild(h('p', { class: 'ik-hint' }, local
          ? (touch ? T('Left player swipes on the left half, right player on the right half', 'Linkerspeler veegt op de linkerhelft, rechterspeler op de rechterhelft') : T(`${players[0].name}: WASD · ${players[1].name}: arrow keys`, `${players[0].name}: WASD · ${players[1].name}: pijltjestoetsen`))
          : touch ? T('Swipe anywhere on the board to steer', 'Veeg ergens op het bord om te sturen') : T('Arrow keys or WASD to steer · Space pauses', 'Pijltjes of WASD om te sturen · spatie pauzeert')), live);

        /* ---------- state of this device ---------- */
        const queues = players.map(() => []); // pending turns per player (host side)
        let state = 'ready', acc = 0, t = 0, lastTick = performance.now(), countdown = 0;
        const tickDt = 1 / tps;
        const fx = []; // splats, rings and floating texts (visual only)
        let bigLoop = 0, wasOut = false, ended = false;
        let lastSync = 0;

        /* ---------- input ---------- */
        function turn(pid, d) {
          if (state === 'ready' || state === 'paused') { if (!net) go(); }
          if (net && !net.host) { if (state === 'play') net.sendToHost({ t: 'd', d }); return; }
          const q = queues[pid];
          const last = q.length ? q[q.length - 1] : sim.P[pid].dir;
          if (d === last || d === (last + 2) % 4 || q.length >= 2) return;
          q.push(d);
        }
        const onKey = (e) => {
          if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') || document.querySelector('.modal-bg')) return;
          if (e.key === ' ' || e.key === 'p' || e.key === 'P' || e.key === 'Enter') {
            if (net) return;
            e.preventDefault();
            if (state === 'play') pause(); else go();
            return;
          }
          if (local) {
            if (e.key in KEYS2) { e.preventDefault(); turn(0, KEYS2[e.key]); return; }
            if (e.key in KEYS1) { e.preventDefault(); turn(1, KEYS1[e.key]); }
            return;
          }
          const d = e.key in KEYS1 ? KEYS1[e.key] : e.key in KEYS2 ? KEYS2[e.key] : -1;
          if (d >= 0) { e.preventDefault(); turn(mine, d); }
        };
        on(window, 'keydown', onKey);
        // swipe: turn while the finger is still moving, not only on release; in local play each half is one player
        const drags = new Map();
        on(cv, 'pointerdown', (e) => {
          const r = cv.getBoundingClientRect();
          const pid = local ? (e.clientX - r.left < r.width / 2 ? 0 : 1) : mine;
          drags.set(e.pointerId, { x: e.clientX, y: e.clientY, pid });
          if (!net && state !== 'play' && state !== 'over') go();
          try { cv.setPointerCapture(e.pointerId); } catch (_e) {}
        });
        on(cv, 'pointermove', (e) => {
          const s = drags.get(e.pointerId);
          if (!s) return;
          const dx = e.clientX - s.x, dy = e.clientY - s.y, min = ctx.tune('swipe');
          if (Math.max(Math.abs(dx), Math.abs(dy)) < min) return;
          turn(s.pid, Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3);
          s.x = e.clientX; s.y = e.clientY;
        });
        const up = (e) => drags.delete(e.pointerId);
        on(cv, 'pointerup', up);
        on(cv, 'pointercancel', up);

        /* ---------- overlay, start and pause ---------- */
        const ov = h('div', { class: 'overlay' });
        const showOverlay = (title, text, big) => { ov.replaceChildren(h('div', null, big ? h('div', { class: 'ik-big' }, title) : h('h3', null, title), text ? h('p', null, text) : null)); if (!ov.parentNode) wrap.appendChild(ov); };
        const hideOverlay = () => ov.remove();
        on(ov, 'pointerdown', (e) => { e.stopPropagation(); if (!net) go(); });
        let release = null;
        function go() {
          if (state !== 'ready' && state !== 'paused') return;
          state = 'play'; hideOverlay(); ctx.sfx.tap(); lastTick = performance.now();
          if (!release && App.wake) release = App.wake.hold();
          ctx.tutorialStep('start');
        }
        function pause() {
          if (state !== 'play' || net) return;
          state = 'paused';
          showOverlay(T('Paused', 'Pauze'), T('Tap to continue', 'Tik om verder te gaan'));
        }
        if (!net) {
          on(document, 'visibilitychange', () => { if (document.hidden) pause(); });
          on(window, 'blur', pause);
        }

        handle(sim.start());
        if (net) {
          state = 'count'; countdown = 3;
          showOverlay('3', T('Get ready', 'Maak je klaar'), true);
          if (App.wake) release = App.wake.hold();
        } else {
          showOverlay(T('Tap to start', 'Tik om te starten'), local ? T('Grab more land than the other', 'Pak meer land dan de ander') : touch ? T('Swipe to steer', 'Veeg om te sturen') : T('Arrow keys or WASD to steer', 'Pijltjes of WASD om te sturen'));
        }

        /* ---------- ticks ---------- */
        function hostTick() {
          const inputs = [];
          for (const pid of net ? sim.P.map((p) => p.id) : humans) {
            const q = queues[pid];
            if (q && q.length) inputs.push([pid, q.shift()]);
          }
          if (net) for (const p of sim.P) if (p.human && !p.bot && lostSeat(p)) inputs.push([p.id, BOT]);
          const ev = sim.step(inputs);
          if (net) {
            const msg = { t: 'k', n: sim.tick, i: inputs };
            if (sim.tick % 20 === 0) msg.h = sim.hash();
            net.send(msg);
          }
          handle(ev);
        }
        function lostSeat(p) {
          const seat = players[p.id] && players[p.id].seat;
          const rp = net.players.find((x) => x.seat === seat);
          return !rp || rp.connected === false;
        }
        function guestTick(msg) {
          if (msg.n !== sim.tick + 1) {
            if (msg.n > sim.tick + 1) askSync();
            return;
          }
          const ev = sim.step(msg.i || []);
          handle(ev);
          if (msg.h != null && msg.h !== sim.hash()) askSync();
        }
        function askSync() {
          const now = performance.now();
          if (now - lastSync < 1500) return;
          lastSync = now;
          net.sendToHost({ t: 'sync' });
        }
        if (net) {
          const off = net.onMessage((msg, from) => {
            if (!alive || !msg || typeof msg !== 'object') return;
            if (net.host) {
              if (msg.t === 'd' && Number.isInteger(msg.d) && msg.d >= 0 && msg.d < 4) {
                const pid = players.findIndex((p) => p.seat === from);
                if (pid < 0 || !sim.P[pid] || sim.P[pid].bot) return;
                const q = queues[pid];
                const last = q.length ? q[q.length - 1] : sim.P[pid].dir;
                if (msg.d !== last && msg.d !== (last + 2) % 4 && q.length < 2) q.push(msg.d);
              } else if (msg.t === 'sync' && Number.isInteger(from)) net.sendTo(from, { t: 'st', s: sim.serialize() });
              return;
            }
            if (from !== 0) return; // only the host runs the clock
            if (msg.t === 'k' && Number.isInteger(msg.n)) {
              if (state === 'count') { state = 'play'; hideOverlay(); }
              if (!sim.over) { guestTick(msg); lastTick = performance.now(); } // at once: not tied to the frame rate
            } else if (msg.t === 'st' && msg.s && typeof msg.s.own === 'string' && msg.s.own.length === N * N && Array.isArray(msg.s.P)) {
              sim.load(msg.s);
              lastTick = performance.now();
            }
          });
          offs.push(off);
        }

        /* ---------- events: sound, effects, tutorial ---------- */
        function handle(ev) {
          for (const e of ev) {
            const p = sim.P[e.p];
            const cx = (e.x != null ? e.x : p.x) + 0.5, cy = (e.y != null ? e.y : p.y) + 0.5;
            if (e.t === 'die') {
              fx.push({ k: 'splat', x: cx, y: cy, col: p.col, t: 0, drops: Array.from({ length: 10 }, (_, i) => ({ a: i * 0.63 + (e.p % 3), r: 0.6 + ((i * 37 + e.p * 11) % 10) / 6 })) });
              const watched = humans.includes(e.p);
              if (watched) {
                ctx.sfx.bad(); ctx.vibrate([20, 40, 20]);
                live.textContent = e.by >= 0 && e.by !== e.p ? T(`${p.name} was cut off by ${sim.P[e.by].name}`, `${p.name} is afgesneden door ${sim.P[e.by].name}`) : T(`${p.name} ran into their own trail`, `${p.name} liep tegen het eigen spoor`);
                if (kind !== 'solo') floatText(cx, cy - 1, T('Cut off', 'Afgesneden'), p.col);
              } else if (humans.includes(e.by)) {
                ctx.tone(330, 0.09, 'square', 0.04); ctx.timeout(() => ctx.tone(494, 0.12, 'square', 0.04), 90); ctx.vibrate(12);
                floatText(sim.P[e.by].x + 0.5, sim.P[e.by].y - 0.5, T('Cut!', 'Raak!'), sim.P[e.by].col);
              }
            } else if (e.t === 'cap') {
              const pct = pctOf(e.gained, N);
              if (humans.includes(e.p)) {
                if (e.p === mine && pct > bigLoop) bigLoop = pct;
                ctx.tone(440 + Math.min(600, e.gained * 6), 0.1, 'sine', 0.05); ctx.vibrate(8);
                fx.push({ k: 'ring', x: cx, y: cy, col: p.col, t: 0 });
                if (e.gained >= 4) floatText(cx, cy - 0.8, '+' + fmtPct(pct), p.col);
                ctx.tutorialStep('claim');
              }
            } else if (e.t === 'spawn' && humans.includes(e.p) && sim.tick > 0) {
              fx.push({ k: 'ring', x: cx, y: cy, col: p.col, t: 0 });
            }
          }
        }
        function floatText(x, y, text, col) { fx.push({ k: 'text', x, y, text, col, t: 0 }); }

        /* ---------- the clock ---------- */
        let lastBar = '', lastFrame = performance.now();
        const stopLoop = ctx.loop((dt) => {
          if (!alive) return;
          if (document.querySelector('.modal-bg')) pause(); // the help or the settings are open (touch has no pause key)
          t += dt;
          // the clock follows real time, also when frames are slow (ctx.loop caps dt): other devices wait for this one
          const now = performance.now(), real = Math.min(0.25, (now - lastFrame) / 1000);
          lastFrame = now;
          if (state === 'count') {
            countdown -= real;
            if (countdown > 0) { const s = String(Math.ceil(countdown)); if (ov.textContent.indexOf(s) !== 0) showOverlay(s, T('Get ready', 'Maak je klaar'), true); }
            else if (host) { state = 'play'; hideOverlay(); lastTick = performance.now(); }
          }
          if (state === 'play' && !sim.over) {
            if (host) {
              acc += real;
              let n = 0;
              while (acc >= tickDt && n < 8 && !sim.over) { acc -= tickDt; hostTick(); lastTick = performance.now(); n++; }
            }
            const p = sim.P[mine];
            const out = p.alive && sim.own[p.y * N + p.x] !== p.id;
            if (out && !wasOut) ctx.tutorialStep('out');
            wasOut = out;
          }
          for (let i = fx.length - 1; i >= 0; i--) { fx[i].t += dt; if (fx[i].t > 1.2) fx.splice(i, 1); }
          updateBar();
          draw();
          if (sim.over && !ended) end();
        });
        offs.push(stopLoop);

        function updateBar() {
          const left = Math.max(0, (sim.ticks - sim.tick) / tps);
          const key = local ? sim.P[0].cells + ',' + sim.P[1].cells + ',' + Math.ceil(left) : sim.P[mine].cells + ',' + sim.P[mine].peak + ',' + Math.ceil(left);
          if (key === lastBar) return;
          lastBar = key;
          bar.set('t', clock(Math.ceil(left)));
          if (local) { bar.set('a', fmtPct(pctOf(sim.P[0].cells, N))); bar.set('b', fmtPct(pctOf(sim.P[1].cells, N))); return; }
          bar.set('s', sim.P[mine].peak);
          bar.set('l', fmtPct(pctOf(sim.P[mine].cells, N)));
          if (!net) ctx.live(sim.P[mine].peak);
        }

        /* ---------- the end ---------- */
        function end() {
          ended = true;
          state = 'over';
          if (release) { release(); release = null; }
          const rank = sim.ranking();
          const p = sim.P[mine];
          const place = rank.findIndex((q) => q.id === mine) + 1;
          const peakPct = pctOf(p.peak, N), nowPct = pctOf(p.cells, N);
          const data = { peakPct: Math.round(peakPct * 10) / 10, kills: p.kills, bigLoop: Math.round(bigLoop * 10) / 10, place, players: sim.P.length };
          const dominated = sim.winner >= 0;
          ctx.timeout(() => {
            if (!alive) return;
            if (local) {
              const a = sim.P[0], b = sim.P[1];
              const winner = a.cells === b.cells ? -1 : a.cells > b.cells ? 0 : 1;
              return ctx.finish({
                win: winner >= 0, winner, ranking: winner === 1 ? [1, 0] : [0, 1], points: [Math.round(pctOf(a.cells, N)), Math.round(pctOf(b.cells, N))],
                title: winner < 0 ? T("It's a draw", 'Gelijkspel') : T(sim.P[winner].name + ' wins', sim.P[winner].name + ' wint'),
                text: T(`${a.name} ${fmtPct(pctOf(a.cells, N))} · ${b.name} ${fmtPct(pctOf(b.cells, N))}`, `${a.name} ${fmtPct(pctOf(a.cells, N))} · ${b.name} ${fmtPct(pctOf(b.cells, N))}`),
                stats: [[a.name, fmtPct(pctOf(a.cells, N))], [b.name, fmtPct(pctOf(b.cells, N))], [T('Cut off', 'Afgesneden'), a.kills + ' – ' + b.kills]],
                data,
              });
            }
            const won = place === 1 && p.alive;
            const stats = [[T('Most land', 'Meeste land'), fmtPct(peakPct)], [T('Place', 'Plaats'), place + ' / ' + sim.P.length], [T('Cut off', 'Afgesneden'), p.kills]];
            const title = dominated && sim.winner === mine ? T('Half the arena is yours!', 'De halve arena is van jou!')
              : !p.alive ? T('Cut off', 'Afgesneden') : won ? T('Most land!', 'Meeste land!') : T('Time is up', 'De tijd is op');
            const text = !p.alive && kind === 'solo' ? T(`You held up to ${fmtPct(peakPct)} of the arena.`, `Je had tot ${fmtPct(peakPct)} van de arena.`)
              : won ? T(`You finish first with ${fmtPct(nowPct)} of the arena.`, `Je eindigt als eerste met ${fmtPct(nowPct)} van de arena.`)
              : T(`${rank[0].name} has the most land: ${fmtPct(pctOf(rank[0].cells, N))}. You finish ${place === 2 ? 'second' : place === 3 ? 'third' : 'number ' + place}.`, `${rank[0].name} heeft het meeste land: ${fmtPct(pctOf(rank[0].cells, N))}. Jij eindigt als ${place}e.`);
            if (!net) {
              if (!ctx.sandbox && peakPct > ctx.best('land')) ctx.setBest('land', Math.round(peakPct * 10) / 10, 'max');
              if (won) ctx.setStat('wins', ctx.stat('wins', 0) + 1);
              return ctx.finish({ win: won, score: p.peak, title, text, stats, data });
            }
            ctx.finish({
              win: won, title, text, stats, data,
              again: net.host ? T('Back to the lobby', 'Terug naar de lobby') : T('Wait for the next round', 'Wacht op de volgende ronde'),
              onAgain: () => m.back(),
            });
          }, 900);
        }

        /* ---------- drawing ---------- */
        const dpr = Math.min(2, devicePixelRatio || 1);
        const C = local ? W / N : 15; // pixels per square on screen
        const LC = Math.max(4, Math.min(24, Math.floor(1600 / N), Math.round(C * dpr))); // pixels per square in the land picture
        const land = document.createElement('canvas');
        land.width = N * LC; land.height = N * LC;
        const lg = land.getContext('2d');
        const mini = document.createElement('canvas');
        mini.width = N; mini.height = N;
        const mg = mini.getContext('2d');
        const shade = (hex, f) => {
          const n = parseInt(hex.slice(1), 16), k = (v) => Math.max(0, Math.min(255, Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f)));
          return `rgb(${k(n >> 16)}, ${k((n >> 8) & 255)}, ${k(n & 255)})`;
        };
        const tone = sim.P.map((p) => ({ base: p.col, dark: shade(p.col, -0.32), light: shade(p.col, 0.45), rgb: [parseInt(p.col.slice(1, 3), 16), parseInt(p.col.slice(3, 5), 16), parseInt(p.col.slice(5, 7), 16)] }));
        let landVer = -1, cb = false;
        function paintLand() {
          const own = sim.own;
          lg.clearRect(0, 0, land.width, land.height);
          const dep = Math.max(1, Math.round(LC * 0.22));
          for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
            const o = own[y * N + x];
            if (o < 0) continue;
            lg.fillStyle = tone[o].base;
            lg.fillRect(x * LC, y * LC, LC, LC);
            if (y === N - 1 || own[(y + 1) * N + x] !== o) { lg.fillStyle = tone[o].dark; lg.fillRect(x * LC, (y + 1) * LC - dep, LC, dep); }
          }
          // ink outline where land meets something else
          lg.strokeStyle = 'rgba(35, 31, 42, .55)'; lg.lineWidth = Math.max(1, LC / 10);
          lg.beginPath();
          for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
            const o = own[y * N + x];
            if (o < 0) continue;
            if (x === 0 || own[y * N + x - 1] !== o) { lg.moveTo(x * LC, y * LC); lg.lineTo(x * LC, (y + 1) * LC); }
            if (x === N - 1 || own[y * N + x + 1] !== o) { lg.moveTo((x + 1) * LC, y * LC); lg.lineTo((x + 1) * LC, (y + 1) * LC); }
            if (y === 0 || own[(y - 1) * N + x] !== o) { lg.moveTo(x * LC, y * LC); lg.lineTo((x + 1) * LC, y * LC); }
            if (y === N - 1 || own[(y + 1) * N + x] !== o) { lg.moveTo(x * LC, (y + 1) * LC); lg.lineTo((x + 1) * LC, (y + 1) * LC); }
          }
          lg.stroke();
          // colour-blind mode: the owner's symbol on the land too
          if (cb) {
            lg.fillStyle = 'rgba(255, 255, 255, .8)'; lg.font = `${Math.round(LC * 0.7)}px sans-serif`; lg.textAlign = 'center'; lg.textBaseline = 'middle';
            for (let y = 1; y < N; y += 3) for (let x = 1 + (y % 2); x < N; x += 3) { const o = own[y * N + x]; if (o >= 0) lg.fillText(SYMS[o % SYMS.length], (x + 0.5) * LC, (y + 0.5) * LC); }
          }
          // minimap
          const img = mg.createImageData(N, N);
          for (let c = 0; c < N * N; c++) {
            const o = own[c], k = c * 4;
            if (o < 0) { img.data[k] = 233; img.data[k + 1] = 223; img.data[k + 2] = 200; img.data[k + 3] = 255; continue; }
            const rgb = tone[o].rgb;
            img.data[k] = rgb[0]; img.data[k + 1] = rgb[1]; img.data[k + 2] = rgb[2]; img.data[k + 3] = 255;
          }
          mg.putImageData(img, 0, 0);
        }
        const cam = { x: sim.P[mine].x + 0.5, y: sim.P[mine].y + 0.5, ok: false };
        function draw() {
          const nowCb = document.documentElement.dataset.cb === 'on';
          if (sim.land !== landVer || nowCb !== cb) { cb = nowCb; landVer = sim.land; paintLand(); }
          const f = state === 'play' ? Math.min(1, (performance.now() - lastTick) / 1000 / tickDt) : 1;
          const pos = (p) => ({ x: p.px + (p.x - p.px) * f + 0.5, y: p.py + (p.y - p.py) * f + 0.5 });
          // camera: the whole arena in local play, else follow your head (smoothly)
          let ox = 0, oy = 0;
          if (!local) {
            const p = sim.P[mine];
            if (p.alive) {
              const hp = pos(p);
              if (!cam.ok) { cam.x = hp.x; cam.y = hp.y; cam.ok = true; }
              const k = App.reducedMotion() ? 1 : 0.25;
              cam.x += (hp.x - cam.x) * k; cam.y += (hp.y - cam.y) * k;
            }
            const vw = W / C, vh = H / C, pad = 3;
            const cx = Math.max(vw / 2 - pad, Math.min(N - vw / 2 + pad, cam.x)), cy = Math.max(vh / 2 - pad, Math.min(N - vh / 2 + pad, cam.y));
            ox = W / 2 - cx * C; oy = H / 2 - cy * C;
          }
          // the paper outside and inside the arena
          g.fillStyle = '#E4D8BE'; g.fillRect(0, 0, W, H);
          g.save(); g.translate(ox, oy);
          g.fillStyle = '#FBF6EA'; g.fillRect(0, 0, N * C, N * C);
          if (C >= 7) {
            g.fillStyle = 'rgba(35, 31, 42, .09)';
            const x0 = Math.max(0, Math.floor(-ox / C)), y0 = Math.max(0, Math.floor(-oy / C)), x1 = Math.min(N, Math.ceil((W - ox) / C)), y1 = Math.min(N, Math.ceil((H - oy) / C));
            for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g.fillRect(x * C - 0.75, y * C - 0.75, 1.5, 1.5);
          }
          g.imageSmoothingEnabled = false;
          g.drawImage(land, 0, 0, N * LC, N * LC, 0, 0, N * C, N * C);
          g.strokeStyle = '#231F2A'; g.lineWidth = 2.5; g.strokeRect(-1.25, -1.25, N * C + 2.5, N * C + 2.5);
          // trails
          g.lineCap = 'round'; g.lineJoin = 'round';
          for (const p of sim.P) {
            if (!p.alive || !p.tr.length) continue;
            const hp = pos(p);
            const path = () => {
              g.beginPath();
              const c0 = p.tr[0], x0 = c0 % N, y0 = (c0 - x0) / N;
              g.moveTo((x0 - DX[dirBetween(p, 0)] * 0.5 + 0.5) * C, (y0 - DY[dirBetween(p, 0)] * 0.5 + 0.5) * C);
              for (let i = 0; i < p.tr.length - 1; i++) { const c = p.tr[i], x = c % N; g.lineTo((x + 0.5) * C, ((c - x) / N + 0.5) * C); }
              g.lineTo(hp.x * C, hp.y * C);
            };
            path(); g.strokeStyle = 'rgba(35, 31, 42, .7)'; g.lineWidth = C * 0.62 + 2; g.stroke();
            path(); g.strokeStyle = tone[p.id].light; g.lineWidth = C * 0.62; g.stroke();
            g.setLineDash([C * 0.25, C * 0.45]); path(); g.strokeStyle = tone[p.id].base; g.lineWidth = C * 0.22; g.stroke(); g.setLineDash([]);
          }
          // heads
          const font = ctx.css('--font') || 'sans-serif';
          for (const p of sim.P) {
            if (!p.alive) continue;
            const hp = pos(p), s = C * 1.05, x = hp.x * C, y = hp.y * C;
            g.fillStyle = 'rgba(35, 31, 42, .25)'; roundRect(x - s / 2 + 1, y - s / 2 + 2.5, s, s, s * 0.28); g.fill();
            g.fillStyle = tone[p.id].base; g.strokeStyle = '#231F2A'; g.lineWidth = Math.max(1.4, C / 9);
            roundRect(x - s / 2, y - s / 2, s, s, s * 0.28); g.fill(); g.stroke();
            g.fillStyle = 'rgba(255, 255, 255, .35)'; g.fillRect(x - s * 0.32, y - s * 0.36, s * 0.38, Math.max(1.5, s * 0.1));
            const dx = DX[p.dir], dy = DY[p.dir], px = -dy, py = dx, er = Math.max(1.6, s * 0.17);
            for (const sgn of [-1, 1]) {
              const ex = x + dx * s * 0.16 + px * sgn * s * 0.22, ey = y + dy * s * 0.16 + py * sgn * s * 0.22;
              g.fillStyle = '#fff'; g.beginPath(); g.arc(ex, ey, er, 0, Math.PI * 2); g.fill();
              g.fillStyle = '#231F2A'; g.beginPath(); g.arc(ex + dx * er * 0.4, ey + dy * er * 0.4, er * 0.5, 0, Math.PI * 2); g.fill();
            }
            if (cb) { g.fillStyle = '#fff'; g.font = `bold ${Math.round(s * 0.42)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(SYMS[p.id % SYMS.length], x - dx * s * 0.2, y - dy * s * 0.2 + s * 0.05); }
            if (p.id !== mine || local) {
              g.font = `700 ${local ? 10 : 11}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'bottom';
              g.lineWidth = 3; g.strokeStyle = 'rgba(251, 246, 234, .9)'; g.strokeText(p.name, x, y - s * 0.62);
              g.fillStyle = '#231F2A'; g.fillText(p.name, x, y - s * 0.62);
            }
          }
          // effects
          const rm = App.reducedMotion();
          for (const e of fx) {
            const k = Math.min(1, e.t / 0.9), x = e.x * C, y = e.y * C;
            if (e.k === 'splat') {
              g.globalAlpha = 1 - k; g.fillStyle = e.col;
              for (const d of e.drops) { const r = rm ? 0 : (0.4 + k) * C * d.r; g.beginPath(); g.arc(x + Math.cos(d.a) * r, y + Math.sin(d.a) * r, C * (0.45 - k * 0.25) * (d.r > 1 ? 1 : 0.7), 0, Math.PI * 2); g.fill(); }
              g.globalAlpha = 1;
            } else if (e.k === 'ring' && !rm) {
              g.globalAlpha = 1 - k; g.strokeStyle = e.col; g.lineWidth = 3; g.beginPath(); g.arc(x, y, C * (0.6 + k * 3), 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1;
            } else if (e.k === 'text') {
              g.globalAlpha = 1 - Math.max(0, k - 0.4) / 0.6; g.font = `800 ${local ? 13 : 15}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle';
              const ty = y - (rm ? 0 : k * C * 1.6);
              g.lineWidth = 4; g.strokeStyle = '#FBF6EA'; g.strokeText(e.text, x, ty); g.fillStyle = e.col; g.fillText(e.text, x, ty); g.globalAlpha = 1;
            }
          }
          g.restore();
          drawHud(font);
        }
        function dirBetween(p, i) { // direction from the square before the trail into its first square
          if (p.tr.length > i + 1) {
            const a = p.tr[i], b = p.tr[i + 1], dx = (b % N) - (a % N), dy = Math.floor(b / N) - Math.floor(a / N);
            return dx > 0 ? 0 : dx < 0 ? 2 : dy > 0 ? 1 : 3;
          }
          return p.dir;
        }
        function roundRect(x, y, w, hh, r) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, hh, r); else g.rect(x, y, w, hh); }
        function drawHud(font) {
          // leaderboard: top five, and the players of this device below when they are not in it
          const rank = sim.ranking();
          const rows = rank.slice(0, 5);
          for (const pid of humans) if (!rows.includes(sim.P[pid])) rows.push(sim.P[pid]);
          const bw = 116, rh = 15, bx = W - bw - 6, by = 6, bh = rows.length * rh + 8;
          g.fillStyle = 'rgba(35, 31, 42, .62)'; roundRect(bx, by, bw, bh, 8); g.fill();
          g.font = `600 11px ${font}`; g.textBaseline = 'middle';
          rows.forEach((p, i) => {
            const y = by + 4 + i * rh + rh / 2, pos = rank.indexOf(p) + 1, isMe = humans.includes(p.id);
            g.fillStyle = tone[p.id].base; g.fillRect(bx + 6, y - 4.5, 9, 9);
            if (cb) { g.fillStyle = '#fff'; g.font = '8px sans-serif'; g.textAlign = 'center'; g.fillText(SYMS[p.id % SYMS.length], bx + 10.5, y + 0.5); g.font = `600 11px ${font}`; }
            g.fillStyle = isMe ? '#F2C641' : p.alive ? '#FBF6EA' : 'rgba(251, 246, 234, .45)';
            g.textAlign = 'left';
            const nm = pos + '. ' + p.name;
            g.fillText(nm.length > 11 ? nm.slice(0, 10) + '…' : nm, bx + 19, y);
            g.textAlign = 'right'; g.fillText(fmtPct(pctOf(p.cells, N)), bx + bw - 6, y);
          });
          // minimap (not needed when the whole arena is on screen)
          if (!local) {
            const ms = 72, mx = W - ms - 8, my = H - ms - 8;
            g.fillStyle = 'rgba(35, 31, 42, .62)'; roundRect(mx - 3, my - 3, ms + 6, ms + 6, 7); g.fill();
            g.imageSmoothingEnabled = false; g.drawImage(mini, mx, my, ms, ms);
            for (const p of sim.P) {
              if (!p.alive) continue;
              const isMe = p.id === mine, r = isMe ? 3 : 1.8;
              g.fillStyle = isMe ? '#fff' : '#231F2A'; g.beginPath(); g.arc(mx + (p.x + 0.5) * ms / N, my + (p.y + 0.5) * ms / N, r, 0, Math.PI * 2); g.fill();
              if (isMe) { g.strokeStyle = '#231F2A'; g.lineWidth = 1.2; g.stroke(); }
            }
          }
          // respawn countdown on this device's own player
          for (const pid of humans) {
            const p = sim.P[pid];
            if (p.alive || p.wait <= 0 || state !== 'play') continue;
            const s = Math.ceil(p.wait / tps);
            const label = local ? T(`${p.name} is back in ${s}`, `${p.name} komt terug over ${s}`) : T(`Back in ${s}`, `Terug over ${s}`);
            g.font = `800 ${local ? 15 : 18}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle';
            const y = local ? (pid === 0 ? H * 0.42 : H * 0.58) : H / 2;
            g.lineWidth = 5; g.strokeStyle = '#FBF6EA'; g.strokeText(label, W / 2, y); g.fillStyle = tone[pid].base; g.fillText(label, W / 2, y);
          }
        }

        const stop = () => {
          if (!alive) return;
          alive = false;
          offs.forEach((fn) => { try { fn(); } catch (_e) {} });
          if (release) { release(); release = null; }
        };
        ctx.cleanup(stop);
        return stop;
      }
    },
  });
})(window.App);
