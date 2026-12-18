/* Replays: watch a finished board game again, move by move, in the game's own view (read-only), and any other game
   as a recording of its screen (a clip, js/core/clip.js).
   Routes: #/replay (saved replays on this device) · #/replay/local/<id> · #/replay/clip/<id> · #/replay/<code> (a shared link).
   Recording happens in js/core/turnbased.js (App.replays); this file is loaded on demand (js/shell/party.js).

   Code = 'R1.' + base64url(JSON) + '.' + checksum, the same approach as duel codes (js/core/duel.js), at most
   MAX_CODE characters. A code is only ever read as data: JSON.parse, every field checked and copied, and the moves
   replayed through the game's own rules, where every move must be legal. Nothing from a link is executed. */
(function (App) {
  'use strict';
  const { h, icon } = App;
  const S = App.shell;
  const T = App.T;
  const VERSION = 'R1';
  const MAX_CODE = 6000, MAX_MOVES = 400, MAX_MOVE = 2048, QR_MAX = 1800;
  const SPEEDS = [[0.5, '½×'], [1, '1×'], [2, '2×'], [4, '4×']];

  const b64 = {
    enc(str) { return btoa(unescape(encodeURIComponent(str))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
    dec(str) { str = str.replace(/-/g, '+').replace(/_/g, '/'); while (str.length % 4) str += '='; return decodeURIComponent(escape(atob(str))); },
  };
  const check = (s) => (App.hash('replay:' + s) % 1679616).toString(36).padStart(4, '0');
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  /** A recorded round ({ g, s, o, p: [{ n, a, c }], m, w, f, t }) → code. */
  function encode(r) {
    const o = { g: r.g, s: r.s >>> 0, o: r.o || {}, p: r.p.map((p) => [p.n, p.a || '', p.c || '']), m: r.m };
    if (r.w != null) o.w = r.w;
    if (r.f) o.f = r.f;
    if (r.t) o.t = r.t;
    const payload = b64.enc(JSON.stringify(o));
    return VERSION + '.' + payload + '.' + check(payload);
  }

  /** Checks and copies a decoded object field by field; null when anything is off. */
  function clean(o) {
    if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
    const g = typeof o.g === 'string' && o.g.length < 40 ? App.legacy.gameId(o.g) : null;
    if (!g || !App.byId[g] || !Number.isFinite(o.s)) return null;
    const opts = {};
    if (o.o != null) {
      if (typeof o.o !== 'object' || Array.isArray(o.o) || Object.keys(o.o).length > 12) return null;
      for (const k of Object.keys(o.o)) {
        const v = o.o[k];
        if (!/^[a-z][a-z0-9_]{0,23}$/i.test(k) || !['string', 'number', 'boolean'].includes(typeof v) || String(v).length > 40) return null;
        opts[k] = v;
      }
    }
    if (!Array.isArray(o.p) || o.p.length < 2 || o.p.length > 6) return null;
    const p = [];
    for (const x of o.p) {
      if (!Array.isArray(x) || typeof x[0] !== 'string' || x[0].length > 24 || typeof (x[1] || '') !== 'string' || (x[1] || '').length > 16) return null;
      p.push({ n: x[0].slice(0, 20) || '?', a: x[1] || '', c: typeof x[2] === 'string' && /^#[0-9a-f]{3,8}$/i.test(x[2]) ? x[2] : '' });
    }
    if (!Array.isArray(o.m) || !o.m.length || o.m.length > MAX_MOVES) return null;
    for (const m of o.m) if (m == null || JSON.stringify(m).length > MAX_MOVE) return null;
    return {
      g, s: o.s >>> 0, o: App.legacy.options(g, opts), p, m: o.m,
      w: Number.isInteger(o.w) && o.w >= -1 && o.w < p.length ? o.w : null,
      f: typeof o.f === 'string' && /^[0-9a-z]{1,8}$/.test(o.f) ? o.f : null,
      t: Number.isFinite(o.t) ? o.t : null,
    };
  }

  /** Code (or a whole link) → { replay } or { error: 'long' | 'code' }. Never throws. */
  function decode(code) {
    code = String(code == null ? '' : code).trim().replace(/^.*#\/replay\//, '');
    if (code.length > MAX_CODE) return { error: 'long' };
    const parts = code.split('.');
    if (parts.length !== 3 || parts[0] !== VERSION || !/^[A-Za-z0-9_-]+$/.test(parts[1]) || check(parts[1]) !== parts[2]) return { error: 'code' };
    let json, o;
    try { json = b64.dec(parts[1]); o = JSON.parse(json); } catch (_e) { return { error: 'code' }; }
    if (/"(__proto__|constructor|prototype)"\s*:/.test(json)) return { error: 'code' };
    const r = clean(o);
    return r ? { replay: r } : { error: 'code' };
  }

  const link = (code) => location.origin + location.pathname + '#/replay/' + code;

  /** Every position of the round: [{ s, last, pass }]; null when a move isn't legal (another version of the game). */
  /** The options the rules got: a replay stores no tune values (only normal rounds are kept, and those play with the
      defaults; feel values never change the rules), so they are the game's defaults again. */
  const withTune = (def, o) => Object.assign({}, o, { tune: Object.fromEntries(App.tune.items(def).map((t) => [t.key, t.def])) });
  function frames(def, r) {
    const rules = def.rules;
    try {
      let s = rules.setup(App.makeRng(r.s), withTune(def, r.o), r.p.length);
      const out = [{ s, last: null, pass: null }];
      for (const m of r.m) {
        if (rules.result(s)) return null;
        const ok = rules.valid ? rules.moves(s).length > 0 && rules.valid(s, m) : rules.moves(s).some((x) => same(x, m));
        if (!ok) return null;
        s = rules.apply(s, m);
        let pass = null;
        if (!rules.result(s) && !rules.moves(s).length && rules.autoPass) {
          pass = s.turn;
          s = rules.pass ? rules.pass(s) : Object.assign({}, s, { turn: (s.turn + 1) % r.p.length });
        }
        out.push({ s, last: m, pass });
      }
      return out;
    } catch (e) {
      console.warn('[Playdeck] replay does not fit this game', e);
      return null;
    }
  }

  /* ---------- the viewer: called by turnbased.js in mode 'replay' ---------- */
  function stage(root, ctx, def) {
    const r = ctx.session.replay;
    const fr = frames(def, r);
    if (!fr) {
      root.append(problem(T("This replay doesn't fit this version of the game.", 'Deze herhaling past niet bij deze versie van het spel.')));
      return;
    }
    const N = fr.length - 1;
    const players = r.p.map((p, i) => ({ name: p.n, avatar: p.a, color: p.c || App.profile.COLORS[i % 8] }));
    const matches = !r.f || App.hash(JSON.stringify(fr[N].s)).toString(36) === r.f;
    // the referee (a round still going on) starts a few moves back and plays up to now
    const ref = !!ctx.session.referee;
    let i = ref ? Math.max(0, N - 3) : 0, playing = false, timer = null, touched = false, speed = App.store.get('replay:speed', 1);

    const chips = players.map((p) => {
      const el = h('div', { class: 'tb-player' }, h('span', { class: 'sw', style: { background: p.color } }), h('div', { style: { minWidth: 0 } }, h('b', null, (p.avatar ? p.avatar + ' ' : '') + p.name), h('small', null, '')));
      el._sub = el.querySelector('small');
      return el;
    });
    const board = h('div', { class: 'board-stage rp-board', style: { width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' } });
    const msg = h('div', { class: 'g-msg rp-msg', 'aria-live': 'polite' });
    const api = {
      ctx, options: withTune(def, r.o), players, replay: true,
      get state() { return fr[i].s; },
      legal: (s) => def.rules.moves(s || fr[i].s),
      myTurn: () => false,
      move: () => false,
    };
    const scrub = h('input', { type: 'range', class: 'rp-scrub', min: 0, max: N, step: 1, value: 0, 'aria-label': T('Move', 'Zet') });
    const count = h('span', { class: 'rp-count' });
    const btn = (path, label, fn, cls) => h('button', { class: 'icon-btn bordered rp-btn ' + (cls || ''), 'aria-label': label, title: label, onclick: fn }, App.icon(path));
    const P = { first: '<path d="M6 5v14M18 6l-8 6 8 6z"/>', prev: '<path d="M15 6l-6 6 6 6"/>', next: '<path d="M9 6l6 6-6 6"/>', last: '<path d="M18 5v14M6 6l8 6-8 6z"/>' };
    const playBtn = btn('play', T('Play', 'Afspelen'), () => { touched = true; playing ? pause() : play(); }, 'rp-play');
    root.append(
      h('div', { class: 'tb-players' }, chips), board, msg,
      h('div', { class: 'rp-controls' },
        h('div', { class: 'rp-row' },
          btn(P.first, T('First position', 'Beginstand'), () => go(0, true), 'rp-first'),
          btn(P.prev, T('Previous move', 'Vorige zet'), () => go(i - 1, true), 'rp-prev'),
          playBtn,
          btn(P.next, T('Next move', 'Volgende zet'), () => go(i + 1, true), 'rp-next'),
          btn(P.last, T('Last move', 'Laatste zet'), () => go(N, true), 'rp-last')),
        h('div', { class: 'rp-row rp-track' }, scrub, count),
        h('div', { class: 'rp-row' }, h('span', { class: 'rp-label' }, T('Speed', 'Snelheid')),
          S.seg(SPEEDS, speed, (v) => { speed = v; App.store.set('replay:speed', v); if (playing) { clearTimeout(timer); timer = ctx.timeout(tick, delay()); } }))),
      ref ? null : h('div', { class: 'g-row rp-actions' },
        h('button', { class: 'btn', onclick: () => share(r) }, icon('share'), T('Share', 'Deel')),
        h('button', { class: 'btn', onclick: () => S.go('#/replay') }, T('All replays', 'Alle herhalingen')),
        h('button', { class: 'btn primary', onclick: () => S.go('#/' + r.g) }, icon('play'), T('Play ', 'Speel ') + App.byId[r.g].name)));
    const v = def.view.mount(board, api);

    function render() {
      const f = fr[i], s = f.s, res = def.rules.result(s);
      const over = i === N || !!res;
      chips.forEach((c, k) => {
        c.classList.toggle('turn', !res && s.turn === k);
        c._sub.textContent = res ? (res.winner === k ? T('winner', 'winnaar') : '') : s.turn === k ? T('to move', 'aan zet') : '';
      });
      try { v.render(s, { turn: s.turn, players, last: f.last, over, myTurn: false, result: res, localSeat: null, replay: true }); }
      catch (e) { console.warn('[Playdeck] replay render', e); }
      scrub.value = String(i);
      count.textContent = i === 0 ? T('Start', 'Begin') : T(`Move ${i} of ${N}`, `Zet ${i} van ${N}`);
      let text = '';
      if (f.pass != null) text = players[f.pass].name + T(' cannot move and passes', ' kan niet en past');
      if (i === N) {
        const w = res ? res.winner : r.w;
        text = ref ? T('This is where the game is now', 'Hier staat het spel nu') : w != null && w >= 0 && players[w] ? players[w].name + T(' wins!', ' wint!') : w === -1 ? T('Draw', 'Gelijkspel') : T('End of the recording', 'Einde van de opname');
        if (!matches) text += ' · ' + T('the game changed since this was recorded', 'het spel is veranderd sinds de opname');
      }
      msg.textContent = text;
      root.dataset.move = String(i);
      root.dataset.state = App.hash(JSON.stringify(s)).toString(36);
    }
    function go(n, user) {
      if (user) touched = true;
      n = Math.max(0, Math.min(N, n));
      if (user && playing && (n === N || n < i)) pause();
      if (n === i && user) return;
      i = n;
      render();
    }
    const delay = () => Math.round(900 / speed);
    function tick() {
      if (!playing) return;
      if (i >= N) return pause();
      go(i + 1);
      if (i >= N) return pause();
      timer = ctx.timeout(tick, delay());
    }
    function play() {
      if (i >= N) go(0);
      playing = true;
      playBtn.replaceChildren(App.icon('pause'));
      playBtn.setAttribute('aria-label', T('Pause', 'Pauze'));
      timer = ctx.timeout(tick, delay());
    }
    function pause() {
      playing = false;
      clearTimeout(timer);
      playBtn.replaceChildren(App.icon('play'));
      playBtn.setAttribute('aria-label', T('Play', 'Afspelen'));
    }
    scrub.addEventListener('input', () => { touched = true; if (playing) pause(); go(+scrub.value); });
    ctx.keys((e) => {
      if (e.key === 'ArrowLeft') go(i - 1, true);
      else if (e.key === 'ArrowRight') go(i + 1, true);
      else if (e.key === 'Home') go(0, true);
      else if (e.key === 'End') go(N, true);
      else if (e.key === ' ' && e.target === document.body) { e.preventDefault(); playing ? pause() : play(); }
      else return;
    });
    render();
    // starts playing by itself, unless the viewer already took the controls
    ctx.timeout(() => { if (!touched) play(); }, ref ? 300 : 600);
  }

  /* ---------- sharing: link and QR code ---------- */
  function share(r) {
    const code = encode(r);
    if (code.length > MAX_CODE) return App.toast(T('This game is too long to share as a link.', 'Dit potje is te lang om als link te delen.'));
    const url = link(code);
    const game = App.byId[r.g];
    const text = T(`Watch our game of ${game.name}: `, `Kijk ons potje ${game.name} terug: `) + r.p.map((p) => p.a + ' ' + p.n).join(T(' vs ', ' tegen '));
    let qr = null;
    if (url.length <= QR_MAX) try { qr = App.qr && App.qr.svg ? App.qr.svg(url, 3) : null; } catch (_e) { qr = null; }
    App.modal((close) => [
      S.art('play', 'ico-art'),
      h('h2', null, T('Share this replay', 'Deel deze herhaling')),
      h('p', { class: 'sub' }, T('Anyone with the link can watch the game move by move, also without Playdeck installed.', 'Iedereen met de link kan het potje zet voor zet terugkijken, ook zonder Playdeck geïnstalleerd.')),
      qr ? h('div', { class: 'qr-box', html: qr }) : h('p', { class: 'sub' }, T('Too long for a QR code; share the link instead.', 'Te lang voor een QR-code; deel de link.')),
      h('div', { class: 'code-box rp-link' }, h('code', null, url)),
      h('div', { class: 'actions' },
        h('button', { class: 'btn', onclick: () => App.share({ text, url }).then((x) => (x === 'copied' || x === 'shared' ? close() : 0)) }, icon('copy'), T('Copy', 'Kopieer')),
        h('button', { class: 'btn primary', onclick: () => App.share({ text, url, title: T('Replay', 'Herhaling') }) }, icon('share'), T('Share', 'Deel'))),
    ]);
  }

  /* ---------- clips: a recorded round of any other game (js/core/clip.js) ---------- */
  /** Brings live's children in line with next's, keeping the elements that stay (so animations don't restart).
      A canvas with data-clip-v becomes that segment's video. */
  const isSpot = (n) => n.nodeType === 1 && n.tagName === 'CANVAS' && n.hasAttribute('data-clip-v');
  /** The segment's video, dressed like the canvas it stands in for (or null without a video). */
  function videoAt(n, videoFor) {
    const v = videoFor(+n.getAttribute('data-clip-v'));
    if (!v) return null;
    v.className = n.getAttribute('class') || '';
    v.setAttribute('style', n.getAttribute('style') || '');
    const w = +n.getAttribute('data-clip-w'), hh = +n.getAttribute('data-clip-h');
    if (w && hh) Object.assign(v.style, { width: w + 'px', height: 'auto', maxWidth: '100%', aspectRatio: w + ' / ' + hh });
    v.style.objectFit = 'fill';
    return v;
  }
  /** A new node from a snapshot, with its canvas placeholders already swapped for their videos. */
  function fresh(n, videoFor) {
    if (n.nodeType !== 1) return n;
    if (isSpot(n)) return videoAt(n, videoFor) || n;
    n.querySelectorAll('canvas[data-clip-v]').forEach((c) => { const v = videoAt(c, videoFor); if (v) c.replaceWith(v); });
    return n;
  }
  function sync(live, next, videoFor) {
    const want = [...next.childNodes];
    want.forEach((n, i) => {
      const l = live.childNodes[i] || null;
      if (isSpot(n)) {
        const v = videoAt(n, videoFor);
        if (v) {
          if (l !== v) { if (l) live.replaceChild(v, l); else live.appendChild(v); }
          return;
        }
      }
      if (!l || l.nodeType !== n.nodeType || l.nodeName !== n.nodeName || l.tagName === 'VIDEO') {
        const add = fresh(n, videoFor);
        if (l) live.replaceChild(add, l); else live.appendChild(add);
        return;
      }
      if (n.nodeType !== 1) { if (l.nodeValue !== n.nodeValue) l.nodeValue = n.nodeValue; return; }
      for (const a of [...l.attributes]) if (!n.hasAttribute(a.name)) l.removeAttribute(a.name);
      for (const a of n.attributes) if (l.getAttribute(a.name) !== a.value) l.setAttribute(a.name, a.value);
      sync(l, n, videoFor);
    });
    while (live.childNodes.length > want.length) live.lastChild.remove();
  }
  function morph(el, html, videoFor) {
    const tpl = document.createElement('template');
    tpl.innerHTML = html;
    sync(el, tpl.content, videoFor);
  }

  /** Playing time ↔ recorded time. Long quiet stretches (thinking: nothing changes, nobody taps, no video, camera or
      voice running) are shortened to a second. */
  function timeline(body) {
    const a = body.a;
    const runs = (body.s || []).concat(a && (a.cam || a.mic) ? [a] : []); // the camera and the voice are never shortened
    const acts = (Array.isArray(body.i) ? body.i : []).filter((e) => e[1] !== 'm').map((e) => e[0]);
    const marks = [...new Set([0].concat(body.f.map((f) => f[0]), runs.flatMap((s) => [s.t0, s.t1 || 0]), a ? [a.t1 || 0] : [], body.ga ? [body.ga.t1 || 0] : [], acts))].sort((x, y) => x - y);
    const anchors = [[0, marks[0]]];
    for (let k = 1; k < marks.length; k++) {
      const p = marks[k - 1], b = marks[k], gap = b - p;
      const running = runs.some((s) => s.t0 < b && (s.t1 || Infinity) > p);
      anchors.push([anchors[k - 1][0] + (gap > 3000 && !running ? 1000 : gap), b]);
    }
    const V = anchors[anchors.length - 1][0];
    // i = 0: from playing time, i = 1: from recorded time
    const map = (x, i) => {
      let lo = 0, hi = anchors.length - 1;
      while (lo < hi) { const m = (lo + hi + 1) >> 1; if (anchors[m][i] <= x) lo = m; else hi = m - 1; }
      const a0 = anchors[lo], nx = anchors[lo + 1];
      if (!nx || nx[i] === a0[i]) return a0[1 - i];
      return a0[1 - i] + ((Math.min(x, nx[i]) - a0[i]) * (nx[1 - i] - a0[1 - i])) / (nx[i] - a0[i]);
    };
    return { V, toRec: (v) => map(v, 0), fromRec: (r) => map(r, 1) };
  }
  const clock = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  /** A game that isn't one of the app's (a community game, a game made with AI: meta.x), as far as a clip needs it. */
  const outside = (meta) => ({ id: meta.g, name: meta.n || T('Game', 'Spel'), href: meta.go || null, cat: Object.keys(App.CATS)[0], icon: App.ICONS.camera, outside: true });
  function openClip(root, id) {
    const at = App.nav.hash();
    const meta = App.clips && App.clips.get(id);
    if (!meta) return showError(root, T('This replay is no longer on this device.', 'Deze herhaling staat niet meer op dit toestel.'));
    Promise.all([meta.x ? outside(meta) : App.loadGame(meta.g), App.clips.load(id)]).then(([game, clip]) => {
      if (App.nav.hash() !== at) return;
      if (!game) return showError(root, App.link.up() ? T("This game couldn't be loaded.", 'Dit spel kon niet geladen worden.') : T("This game isn't on this device yet. Connect to the internet once to download it.", 'Dit spel staat nog niet op dit toestel. Maak één keer verbinding met internet om het te downloaden.'));
      if (!clip || !clip.body || !Array.isArray(clip.body.f)) return showError(root, T('This replay could not be read.', 'Deze herhaling kon niet worden gelezen.'));
      clipStage(root, game, clip);
    });
  }

  /** The last item of a sorted list [[ms, …]] at or before t: its index, or -1. */
  const lastAt = (arr, t) => {
    let lo = 0, hi = arr.length - 1, r = -1;
    while (lo <= hi) { const m = (lo + hi) >> 1; if (arr[m][0] <= t) { r = m; lo = m + 1; } else hi = m - 1; }
    return r;
  };

  const CLIP_SPEEDS = [[0.25, '¼×'], [0.5, '½×'], [1, '1×'], [2, '2×']];
  /** What you see of a clip with a camera: the screen alone, the screen with the camera in the corner, or the camera big
      with the screen in the corner. A tap on the small picture makes it the big one. */
  const VIEWS = [
    ['screen', () => T('Screen', 'Scherm'), '<rect x="3" y="4" width="18" height="12.5" rx="2"/><path d="M8.5 20.5h7M12 16.5v4"/>'],
    ['both', () => T('Both', 'Samen'), '<rect x="3" y="4" width="18" height="12.5" rx="2"/><rect x="12" y="7" width="6.5" height="5" rx="1.2"/><path d="M8.5 20.5h7M12 16.5v4"/>'],
    ['cam', () => T('Camera', 'Camera'), App.ICONS.camera],
  ];
  const WAVE_BARS = 160;

  /** The loudness of a recording over time, from 0 to 1: { at(ms) } in recorded time from its start, or null where the
      browser can't decode it. Decoded at a low rate, so a long round doesn't take much memory. */
  function loudness(blob) {
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!OAC || !blob || blob.size > 120e6) return Promise.resolve(null);
    return blob.arrayBuffer().then((buf) => {
      const decode = (rate) => new Promise((resolve, reject) => {
        let ac;
        try { ac = new OAC(1, 1, rate); } catch (e) { return reject(e); }
        const p = ac.decodeAudioData(buf.slice(0), resolve, reject);
        if (p && p.then) p.then(resolve, reject);
      });
      return decode(3000).catch(() => decode(8000)).catch(() => decode(22050));
    }).then((ab) => {
      const rate = ab.sampleRate, n = ab.length, chans = [];
      for (let c = 0; c < ab.numberOfChannels; c++) chans.push(ab.getChannelData(c));
      // per 50 ms: the loudest sample
      const step = Math.max(1, Math.round(rate / 20)), out = new Float32Array(Math.ceil(n / step));
      let top = 0;
      for (let k = 0; k < out.length; k++) {
        let m = 0;
        const end = Math.min(n, (k + 1) * step);
        for (const ch of chans) for (let i = k * step; i < end; i += 2) { const v = ch[i] < 0 ? -ch[i] : ch[i]; if (v > m) m = v; }
        out[k] = m;
        if (m > top) top = m;
      }
      if (!top) return null;
      return { at: (ms) => { const k = Math.floor(ms / 50); return k >= 0 && k < out.length ? Math.sqrt(out[k] / top) : 0; } };
    }).catch(() => null);
  }

  /** A clip played back: the recording with what the player did drawn over it, the camera beside it and the sound
      under the time line. opts: { back (ms before the end to start at), auto (false: doesn't start by itself) }.
      Returns { el, close }. */
  function clipPlayer(game, clip, opts) {
    opts = opts || {};
    const { body } = clip;
    App.injectCss(game.id, game.css);
    const frames = body.f, segs = body.s || [], A = clip.av && body.a ? body.a : null, G = clip.ga && body.ga ? body.ga : null;
    // a game that ran in a sandboxed frame: its screen is the game's own say, so it plays in a sandboxed frame too
    // (clip-view.html), never in this page
    const fr = !!body.fr && frames.length > 0;
    const { V, toRec, fromRec } = timeline(body);
    const urls = [];
    const media = (blob, tag, cls) => {
      const url = URL.createObjectURL(blob);
      urls.push(url);
      const el = h(tag, { class: cls || null, preload: 'auto', playsinline: true });
      el.playsInline = true;
      el.src = url;
      return el;
    };
    const videos = segs.map((s, k) => {
      if (fr || !clip.videos[k]) return null; // (a frame's videos play in that frame)
      const el = media(clip.videos[k], 'video');
      el.muted = true;
      el.setAttribute('aria-hidden', 'true');
      return el;
    });
    // the sound of the round, with the player's voice and face when they recorded those
    const cam = !!(A && A.cam);
    const avEl = A ? media(clip.av, cam ? 'video' : 'audio', cam ? 'rp-cam' : null) : null;
    if (avEl) avEl.muted = App.store.get('replay:muted', false);
    if (cam) avEl.setAttribute('aria-label', T('Camera', 'Camera'));
    // the sounds a game in a frame made itself (js/core/clip.js, frameRecorder)
    const gaEl = G ? media(clip.ga, 'audio') : null;
    if (gaEl) gaEl.muted = App.store.get('replay:muted', false);
    const sounds = [avEl, gaEl].filter(Boolean);

    const viewFrame = fr ? h('iframe', { class: 'rp-fview', src: 'clip-view', sandbox: 'allow-scripts', referrerpolicy: 'no-referrer', tabindex: '-1', title: T('Screen recording', 'Schermopname') }) : null;
    const stage = fr ? h('div', { class: 'rp-fstage', inert: '', 'aria-hidden': 'true' }, viewFrame)
      : h('div', { class: ((body.cls || 'stage') + ' rp-clip').trim(), inert: '', 'aria-hidden': 'true' });
    if (body.style && !fr) stage.setAttribute('style', body.style);
    // what the player did, drawn over the recording: a finger or pointer, the taps, the keys
    const inp = Array.isArray(body.i) ? body.i : [];
    const P = inp.filter((e) => e[1] !== 'k'), K = inp.filter((e) => e[1] === 'k'), D = P.filter((e) => e[1] === 'd');
    let held = false;
    const downs = P.map((e) => (held = e[1] === 'd' ? true : e[1] === 'u' ? false : held));
    const cursor = h('div', { class: 'rp-cursor' });
    const taps = [0, 1, 2, 3].map(() => h('div', { class: 'rp-tap' }));
    const keysBox = h('div', { class: 'rp-keys' });
    const over = h('div', { class: 'rp-over', 'aria-hidden': 'true' }, taps, cursor, keysBox);
    // fit (the referee): the recording is scaled down as a whole, so it and the controls fit the dialog together
    const fitBox = h('div', { class: 'rp-fit' }, stage, over);
    const screen = h('div', { class: 'rp-screen' }, fitBox);
    // a label on the frame: this is a recording, not the game itself
    const tag = h('span', { class: 'rp-tag', 'aria-hidden': 'true' }, App.icon('play'), T('Screen recording', 'Schermopname'));
    // a game in a sandboxed frame (a community game, a game made with AI): the camera and microphone only, no screen
    const noScreen = !!body.ns || (!!body.fr && !fr);
    if (noScreen) screen.replaceChildren(h('div', { class: 'rp-nosc' }, App.icon(A && A.mic ? 'mic' : 'camera'),
      h('span', null, T('Only your camera and microphone are recorded in this game.', 'In dit spel worden alleen je camera en microfoon opgenomen.'))));
    const wrap = h('div', { class: 'rp-wrap' + (noScreen ? ' rp-noscreen' : '') }, screen, noScreen ? null : tag, cam ? avEl : null);

    // screen, both or camera: one tap to switch, remembered for the next replay
    let view = 'screen', fitNat = -1, fitTall = 0; // fitNat, fitTall: see fit()
    const viewBtns = cam && !noScreen ? VIEWS.map(([v, label, path]) => h('button', { type: 'button', class: 'rp-view', 'data-v': v, 'aria-pressed': 'false', onclick: () => setView(v, true) }, App.icon(path), h('span', null, label()))) : [];
    function setView(x, keep) {
      view = x;
      wrap.dataset.view = x;
      if (keep) App.store.set('replay:view', x);
      viewBtns.forEach((b) => { const on = b.dataset.v === x; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
      fitNat = -1;
    }
    if (cam && noScreen) wrap.dataset.view = 'only';
    else if (cam) {
      const saved = App.store.get('replay:view', 'both');
      setView(VIEWS.some((x) => x[0] === saved) ? saved : 'both');
      avEl.addEventListener('click', () => { if (view === 'both') setView('cam', true); });
      screen.addEventListener('click', () => { if (view === 'cam') setView('both', true); });
    } else wrap.dataset.view = 'screen';

    let v = 0, playing = false, touched = false, dragging = false, cur = -1, lastT = 0, raf = 0, hold = 0, keySig = '', speed = App.store.get('replay:speed', 1), closed = false;
    if (!CLIP_SPEEDS.some((x) => x[0] === speed)) speed = 1;
    const scrub = h('input', { type: 'range', class: 'rp-scrub', min: 0, max: Math.max(1, Math.round(V)), step: 50, value: 0, 'aria-label': T('Time', 'Tijd') });
    const count = h('span', { class: 'rp-count' });
    const btn = (path, label, fn, cls) => h('button', { type: 'button', class: 'icon-btn bordered rp-btn ' + (cls || ''), 'aria-label': label, title: label, onclick: fn }, App.icon(path));
    const playBtn = btn('play', T('Play', 'Afspelen'), () => { touched = true; playing ? pause() : play(); }, 'rp-play');
    const muteBtn = sounds.length ? btn(sounds[0].muted ? 'mute' : 'volume', sounds[0].muted ? T('Sound on', 'Geluid aan') : T('Sound off', 'Geluid uit'), () => setMuted(!sounds[0].muted, true), 'rp-mute') : null;
    const skip = (d) => () => { touched = true; seek(v + d); };

    // the sound under the time line: where something was said or sounded, and a tap there goes to it (the camera and
    // microphone's recording and the sounds of a game in a frame, together)
    const W = [A ? [clip.av, A] : null, G ? [clip.ga, G] : null].filter(Boolean), wMic = !!(A && A.mic);
    const wave = W.length ? h('canvas', { class: 'rp-wave' }) : null;
    const waveBox = W.length ? h('div', { class: 'rp-wave-box', title: wMic ? T('Your voice and the game sounds', 'Je stem en de spelgeluiden') : T('The game sounds', 'De spelgeluiden') },
      h('span', { class: 'rp-wave-ic', 'aria-hidden': 'true' }, App.icon(wMic ? 'mic' : 'volume')), wave) : null;
    let bars = null, waveAt = -1;
    if (wave) {
      wave.setAttribute('aria-hidden', 'true');
      Promise.all(W.map(([b]) => loudness(b))).then((ls) => {
        if (closed) return;
        const got = W.map(([, t], k) => [ls[k], t]).filter(([l]) => l);
        if (!got.length) { waveBox.classList.add('flat'); return; }
        // per bar of the time line: how loud it was there
        bars = new Float32Array(WAVE_BARS);
        for (let b = 0; b < WAVE_BARS; b++) {
          const r0 = toRec((b * V) / WAVE_BARS), r1 = toRec(((b + 1) * V) / WAVE_BARS);
          let m = 0;
          for (let r = r0; r <= r1; r += 50) for (const [l, t] of got) if (r >= t.t0 && r < (t.t1 || Infinity)) m = Math.max(m, l.at(r - t.t0));
          bars[b] = m;
        }
        waveAt = -1;
        drawWave();
      });
      const toTime = (e) => { const r = wave.getBoundingClientRect(); return (Math.max(0, Math.min(r.width, e.clientX - r.left)) / (r.width || 1)) * V; };
      // a finger only goes to a point on a tap or a sideways drag: one that swipes up or down scrolls (pointercancel)
      waveBox.addEventListener('pointerdown', (e) => { touched = true; dragging = true; if (e.pointerType !== 'touch') seek(toTime(e)); try { waveBox.setPointerCapture(e.pointerId); } catch (_e) { /* fine */ } });
      waveBox.addEventListener('pointermove', (e) => { if (dragging && e.buttons) seek(toTime(e)); });
      waveBox.addEventListener('pointerup', (e) => { if (dragging && e.pointerType === 'touch') seek(toTime(e)); });
    }
    function drawWave() {
      if (!bars || !wave.isConnected) return;
      const w = wave.clientWidth, hh = wave.clientHeight;
      if (!w || !hh) return;
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      const played = Math.round((v / (V || 1)) * WAVE_BARS);
      if (played === waveAt && wave.width === Math.round(w * dpr)) return;
      waveAt = played;
      wave.width = Math.round(w * dpr);
      wave.height = Math.round(hh * dpr);
      const g = wave.getContext('2d'), cs = getComputedStyle(wave);
      g.scale(dpr, dpr);
      const bw = w / WAVE_BARS;
      for (let b = 0; b < WAVE_BARS; b++) {
        const bh = Math.max(2, bars[b] * (hh - 2));
        g.fillStyle = b < played ? cs.getPropertyValue('--wave-on') || '#2B59FF' : cs.color;
        g.fillRect(b * bw + bw * 0.18, (hh - bh) / 2, Math.max(1, bw * 0.64), bh);
      }
    }

    const el = h('div', { class: 'rp-player' },
      cam ? h('div', { class: 'rp-views', role: 'group', 'aria-label': T('What you see', 'Wat je ziet') }, viewBtns) : null,
      wrap,
      h('div', { class: 'rp-controls' },
        h('div', { class: 'rp-row' },
          btn('<path d="M6 5v14M18 6l-8 6 8 6z"/>', T('Back to the start', 'Terug naar het begin'), () => { touched = true; seek(0); }, 'rp-first'),
          btn('<path d="M11 7L6 12l5 5M18 7l-5 5 5 5"/>', T('5 seconds back', '5 seconden terug'), skip(-5000), 'rp-back'),
          playBtn,
          btn('<path d="M13 7l5 5-5 5M6 7l5 5-5 5"/>', T('5 seconds ahead', '5 seconden verder'), skip(5000), 'rp-fwd'),
          muteBtn),
        h('div', { class: 'rp-row rp-track' }, h('div', { class: 'rp-lines' }, scrub, waveBox), count),
        h('div', { class: 'rp-row' }, h('span', { class: 'rp-label' }, T('Speed', 'Snelheid')),
          S.seg(CLIP_SPEEDS, speed, (x) => { speed = x; App.store.set('replay:speed', x); }))));

    function setMuted(m, keep) {
      sounds.forEach((x) => { x.muted = m; });
      if (keep) App.store.set('replay:muted', m);
      muteBtn.replaceChildren(App.icon(m ? 'mute' : 'volume'));
      const label = m ? T('Sound on', 'Geluid aan') : T('Sound off', 'Geluid uit');
      muteBtn.setAttribute('aria-label', label);
      muteBtn.title = label;
    }
    /** Plays a medium; a browser that won't play sound before a tap gets it muted, and a hint where the sound is. */
    function start(m) {
      const p = m.play();
      if (p && p.catch) p.catch((e) => {
        if (!e || e.name !== 'NotAllowedError' || m.muted || !sounds.includes(m)) return;
        setMuted(true, false);
        m.play().catch(() => {});
        App.toast(T('Tap the speaker for sound', 'Tik op de luidspreker voor geluid'));
      });
    }
    const seekEl = (m, t) => { try { if (dragging && m.fastSeek) m.fastSeek(t); else m.currentTime = t; } catch (_e) { /* not loaded yet */ } };

    // every medium, in recorded time; the camera and voice (or else the canvas video on screen) set the clock
    const tracks = segs.map((s, n) => (videos[n] ? { el: videos[n], t0: s.t0, t1: s.t1 } : null)).filter(Boolean);
    const avTrack = avEl ? { el: avEl, t0: A.t0, t1: A.t1 } : null;
    if (avTrack) tracks.push(avTrack);
    const gaTrack = gaEl ? { el: gaEl, t0: G.t0, t1: G.t1 } : null;
    if (gaTrack) tracks.push(gaTrack);
    const within = (t, rt) => rt >= t.t0 && rt < (t.t1 || Infinity);
    const clockOf = (rt) => (avTrack && (A.cam || A.mic) && within(avTrack, rt) ? avTrack : tracks.find((t) => t !== avTrack && t !== gaTrack && within(t, rt))) || null;
    function follow(t, rt) {
      const m = t.el, on = within(t, rt), want = Math.max(0, (rt - t.t0) / 1000);
      if (on && playing && !dragging) {
        const d = want - m.currentTime;
        if (Math.abs(d) > 0.35 && !m.seeking) seekEl(m, want);
        // small differences are made up by playing a little faster or slower: no jumps, no stutter
        const rate = Math.max(0.25, speed * (1 + Math.max(-0.08, Math.min(0.08, d * 0.5))));
        if (Math.abs(m.playbackRate - rate) > 0.01) m.playbackRate = rate;
        if (m.paused && !m.ended && want < (m.duration || Infinity)) start(m);
      } else {
        if (!m.paused) m.pause();
        if (on && Math.abs(m.currentTime - want) > 0.04 && !m.seeking) seekEl(m, want);
      }
      // a camera switched off during the round (clips of an earlier version could) shows as off from then
      if (m === avEl && cam) wrap.classList.toggle('rp-camoff', !on || (A.camEnd != null && rt >= A.camEnd));
    }

    const frameAt = (rt) => lastAt(frames, rt);

    /* ---- the screen of a game in a frame: posted to clip-view.html, which shows it cleaned and runs none of it ---- */
    const cssList = fr && Array.isArray(body.c) ? body.c : [];
    let viewOk = false, sentFrame = -1, sentCss = -1, fW = body.w || 360, fH = body.h || 640, fitKey = '';
    const toView = (m) => { if (viewOk && viewFrame.contentWindow) viewFrame.contentWindow.postMessage(Object.assign({ pdv: 1 }, m), '*'); };
    const fromView = (e) => {
      if (!viewFrame || e.source !== viewFrame.contentWindow || !e.data || e.data.pdv !== 1 || e.data.t !== 'boot') return;
      viewOk = true;
      sentFrame = sentCss = -1;
      toView({ k: 'videos', list: segs.map((s, k) => clip.videos[k] || null), segs: segs.map((s) => ({ t0: s.t0, t1: s.t1 })) });
      render();
    };
    if (fr) window.addEventListener('message', fromView);
    // a server that doesn't serve the page without .html (a self-hosted copy): the page by its full name, and where
    // that doesn't come up either, a note instead of an empty screen
    let viewTry = 0, viewTimer = null;
    const viewCheck = () => {
      clearTimeout(viewTimer);
      viewTimer = setTimeout(() => {
        if (viewOk || closed) return;
        if (!viewTry++) { viewFrame.src = 'clip-view.html'; viewTimer = setTimeout(viewCheck, 8000); return; }
        fitKey = 'gone';
        screen.style.height = '';
        screen.replaceChildren(h('div', { class: 'rp-nosc' }, App.icon('x'),
          h('span', null, T("The screen of this replay can't be shown here.", 'Het scherm van deze herhaling kan hier niet worden getoond.'))));
      }, 800);
    };
    if (fr) { viewFrame.addEventListener('load', viewCheck); viewTimer = setTimeout(viewCheck, 8000); }
    /** The recorded page at its own size, scaled down as a whole to fit the screen (at most 70% of the height). */
    function fitFrame() {
      const avail = screen.clientWidth, key = avail + ':' + fW + ':' + fH + ':' + window.innerHeight;
      if (!avail || key === fitKey || fitKey === 'gone') return;
      fitKey = key;
      const k = Math.min(1, avail / fW, Math.max(240, window.innerHeight * 0.7) / fH);
      Object.assign(stage.style, { width: fW + 'px', height: fH + 'px' });
      Object.assign(fitBox.style, { width: fW + 'px', height: fH + 'px', transform: 'scale(' + k.toFixed(4) + ')', marginLeft: Math.max(0, Math.round((avail - fW * k) / 2)) + 'px' });
      screen.style.height = Math.round(fH * k) + 'px';
    }
    function showFrame(k, rt) {
      if (k !== sentFrame && k >= 0) {
        sentFrame = k;
        const f = frames[k], look = f[2] || {};
        if (look.w && look.h && (look.w !== fW || look.h !== fH)) { fW = look.w; fH = look.h; }
        const c = lastAt(cssList, f[0]);
        if (c !== sentCss && c >= 0) { sentCss = c; toView({ k: 'css', css: cssList[c][1] }); }
        toView({ k: 'frame', html: f[1], root: look.r, body: look.b });
      }
      if (segs.length) toView({ k: 'time', rt, playing, speed, dragging });
      fitFrame();
    }
    function drawInput(rt) {
      if (!inp.length) return;
      // in the stage's own layout (the screen can be shown small, scaled down as a whole)
      const k = body.w ? stage.offsetWidth / body.w : 1, ox = stage.offsetLeft, oy = stage.offsetTop;
      const at = (x, y) => 'translate(' + (ox + x * k).toFixed(1) + 'px,' + (oy + y * k).toFixed(1) + 'px)';
      // the finger or pointer, moving smoothly between the recorded points
      const n = lastAt(P, rt);
      let op = 0;
      if (n >= 0) {
        const e = P[n], nx = P[n + 1], age = rt - e[0], touch = e[4] === 1, down = downs[n];
        op = touch ? (down ? 1 : Math.max(0, 1 - age / 350)) : age < 2000 ? 1 : Math.max(0, 1 - (age - 2000) / 500);
        let x = e[2], y = e[3];
        if (nx && nx[1] !== 'd' && e[1] !== 'u' && nx[0] - e[0] < 250) {
          const f = Math.min(1, age / (nx[0] - e[0] || 1));
          x += (nx[2] - x) * f;
          y += (nx[3] - y) * f;
        }
        cursor.className = 'rp-cursor ' + (touch ? 'touch' : 'mouse') + (down ? ' down' : '');
        cursor.style.transform = at(x, y);
      }
      cursor.style.opacity = String(op);
      // a ripple for every tap of the last half second
      let j = lastAt(D, rt);
      taps.forEach((tp) => {
        const e = j >= 0 ? D[j] : null, age = e ? rt - e[0] : Infinity;
        if (age < 500) {
          tp.style.transform = at(e[2], e[3]) + ' scale(' + (0.35 + (age / 500) * 1.3).toFixed(2) + ')';
          tp.style.opacity = String(1 - age / 500);
          j--;
        } else tp.style.opacity = '0';
      });
      // the keys of the last second and a half
      let m = lastAt(K, rt), first = m;
      while (first >= 0 && m - first < 8 && rt - K[first][0] < 1600) first--;
      const sig = first + ':' + m;
      if (sig !== keySig) {
        keySig = sig;
        keysBox.replaceChildren(...K.slice(first + 1, m + 1).map((e) => h('kbd', { class: 'rp-key' }, e[2])));
      }
      [...keysBox.children].forEach((c, i) => { const age = rt - K[first + 1 + i][0]; c.style.opacity = String(Math.max(0, Math.min(1, (1600 - age) / 400))); });
    }
    /** In a dialog (opts.fit): scales the recording so that it, the camera and the controls fit without scrolling. The
        box keeps the tallest height seen, so it doesn't jump with every frame. */
    function fit() {
      if (!opts.fit) return;
      const nat = fitBox.offsetHeight;
      if (nat === fitNat || !nat) return;
      fitNat = nat;
      const modal = el.closest('.modal');
      if (!modal) return;
      fitTall = Math.max(fitTall, nat);
      const max = parseFloat(getComputedStyle(modal).maxHeight) || window.innerHeight * 0.86;
      const room = Math.max(140, Math.floor(max - (modal.scrollHeight - wrap.offsetHeight) - 2));
      const k = Math.max(0.3, Math.min(1, room / fitTall)), W = wrap.clientWidth;
      // laid out at the full width and scaled from its top left corner, so the frame around it fits it exactly
      fitBox.style.width = k < 1 ? W + 'px' : '';
      fitBox.style.transform = k < 1 ? 'scale(' + k.toFixed(4) + ')' : '';
      screen.style.width = k < 1 ? Math.round(W * k) + 'px' : '';
      screen.style.height = view === 'cam' ? '' : Math.round(fitTall * k) + 'px';
      wrap.style.setProperty('--rp-room', room + 'px');
    }
    function render() {
      const rt = toRec(v);
      const k = frameAt(rt);
      if (fr) showFrame(k, rt);
      else if (k !== cur && k >= 0) {
        cur = k;
        try { morph(stage, frames[k][1], (n) => videos[n] || null); } catch (e) { console.warn('[Playdeck] replay frame', e); }
      }
      tracks.forEach((t) => follow(t, rt));
      fit();
      drawInput(rt);
      drawWave();
      scrub.value = String(Math.round(v));
      count.textContent = clock(v) + ' / ' + clock(V);
      el.dataset.time = String(Math.round(v));
    }
    function loop(t) {
      if (!el.isConnected) return close();
      const dt = Math.min(100, t - lastT);
      lastT = t;
      if (playing && !dragging) {
        let nv = v + dt * speed;
        const ct = clockOf(toRec(v));
        if (ct && !ct.el.ended) {
          const m = ct.el;
          if (!m.paused && m.readyState >= 2 && !m.seeking) {
            // the clock follows the medium, so picture, sound and recording never drift apart
            const mv = fromRec(ct.t0 + m.currentTime * 1000);
            if (Math.abs(mv - nv) < 400) nv = Math.max(v, mv);
            hold = 0;
          } else if ((hold += dt) < 1500) nv = v; // waits a moment for a medium that is still loading
        } else hold = 0;
        v = Math.min(V, nv);
        if (v >= V) pause();
      }
      render();
      raf = requestAnimationFrame(loop);
    }
    function seek(x) { v = Math.max(0, Math.min(V, x)); if (playing && v >= V) pause(); render(); }
    function play() {
      if (v >= V) v = 0;
      playing = true;
      playBtn.replaceChildren(App.icon('pause'));
      playBtn.setAttribute('aria-label', T('Pause', 'Pauze'));
      render(); // starts the media straight from this tap, so their sound is allowed
    }
    function pause() {
      playing = false;
      playBtn.replaceChildren(App.icon('play'));
      playBtn.setAttribute('aria-label', T('Play', 'Afspelen'));
      tracks.forEach((x) => x.el.pause());
    }
    const keys = (e) => {
      if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && e.target !== scrub) return;
      if (e.key === 'ArrowLeft') seek(v - 5000);
      else if (e.key === 'ArrowRight') seek(v + 5000);
      else if (e.key === 'Home') seek(0);
      else if (e.key === 'End') seek(V);
      else if (e.key === ' ' && (e.target === document.body || el.contains(e.target))) { e.preventDefault(); playing ? pause() : play(); }
      else return;
      touched = true;
    };
    function close() {
      if (closed) return;
      closed = true;
      cancelAnimationFrame(raf);
      document.removeEventListener('keydown', keys);
      window.removeEventListener('hashchange', close);
      window.removeEventListener('pointerup', letGo);
      window.removeEventListener('pointercancel', letGo);
      window.removeEventListener('resize', redraw);
      window.removeEventListener('message', fromView);
      clearTimeout(viewTimer);
      tracks.forEach((x) => (x.el.pause(), x.el.removeAttribute('src'), x.el.load()));
      urls.forEach((u) => URL.revokeObjectURL(u));
    }
    // dragging the time line shows the recording under the finger and carries on playing when let go
    const letGo = () => { if (dragging) { dragging = false; render(); } };
    const redraw = () => { waveAt = -1; fitNat = -1; fitTall = 0; if (fitKey !== 'gone') fitKey = ''; };
    scrub.addEventListener('pointerdown', () => { touched = true; dragging = true; });
    scrub.addEventListener('change', letGo);
    scrub.addEventListener('input', () => { touched = true; seek(+scrub.value); });
    window.addEventListener('pointerup', letGo);
    window.addEventListener('pointercancel', letGo); // a swipe that turned into scrolling
    window.addEventListener('resize', redraw);
    document.addEventListener('keydown', keys);
    window.addEventListener('hashchange', close);
    if (opts.back) v = Math.max(0, V - opts.back);
    raf = requestAnimationFrame((t) => { lastT = t; loop(t); });
    // starts playing by itself, unless the viewer already took the controls
    if (opts.auto !== false) setTimeout(() => { if (!touched && !closed && el.isConnected) play(); }, opts.back ? 250 : 600);
    return { el, close, play, pause };
  }

  function clipStage(root, game, clip) {
    const { meta } = clip;
    const player = clipPlayer(game, clip);
    const result = meta.win === true ? T('Won', 'Gewonnen') : meta.win === false ? T('Not completed', 'Niet gehaald') : '';
    const score = meta.score == null ? '' : game.score ? App.progress.formatScore(game, meta.score) : game.outside ? T('Score ', 'Score ') + meta.score : '';
    root.replaceChildren(
      h('header', { class: 'topbar game-top' }, h('div', { class: 'wrap' },
        h('button', { class: 'icon-btn bordered', 'aria-label': T('Back', 'Terug'), onclick: () => S.go('#/replay') }, icon('back')),
        h('div', { class: 'game-title' }, h('b', null, game.name), h('small', null, T('Replay', 'Herhaling') + (meta.t ? ' · ' + when(meta.t) : ''))),
        h('div', { class: 'spacer' }))),
      h('main', { class: 'game-main rp-clip-main' },
        h('div', { class: 'mode-banner' }, S.art('play'), h('span', null, h('b', null, T('Replay', 'Herhaling')), [result, score].filter(Boolean).map((x) => ' · ' + x).join(''))),
        player.el,
        meta.cut ? h('p', { class: 'pg-note' }, T('Only the first 20 minutes of this round were recorded.', 'Alleen de eerste 20 minuten van dit potje zijn opgenomen.')) : null,
        h('div', { class: 'g-row rp-actions' },
          h('button', { class: 'btn', onclick: () => S.go('#/replay') }, T('All replays', 'Alle herhalingen')),
          game.outside && !game.href ? null : h('button', { class: 'btn primary', onclick: () => S.go(game.outside ? game.href : '#/' + game.id) }, icon('play'), T('Play ', 'Speel ') + game.name))));
    window.scrollTo(0, 0);
  }

  /* ---------- the referee: look back during a round ---------- */
  const REF_BACK = 10000; // starts this long before now
  /** Opened from the top bar of a game (js/shell/chrome.js, S.openReferee in js/shell/view.js): the round so far, from a
      little before now, to see whether that was right. The game holds meanwhile (ctx.hold), except against others over
      a network, who play on. Board games show their moves; every other game its clip so far (js/core/clip.js). */
  function referee(cur) {
    const { game, ctx, session } = cur;
    const rec = cur.clip ? cur.clip() : null;
    const moves = ctx.referee ? ctx.referee() : null;
    const def = moves && App.turnbased.def(game.id);
    if (moves && !moves.m.length) return App.toast(T('No moves yet: the referee has nothing to judge.', 'Nog geen zetten: de scheidsrechter heeft niks te beoordelen.'));
    if (!rec && !def) return App.toast(T("The referee hasn't seen anything yet. Play on a bit first!", 'De scheidsrechter heeft nog niks gezien. Speel eerst even verder!'));
    const holds = !/^(nearby|online|race)$/.test(session.mode);
    if (holds) ctx.hold(true);
    if (rec) rec.hold(true);
    let player = null, sub = null, closed = false;
    const done = () => {
      closed = true;
      if (player) player.close();
      if (sub) sub._cleanup();
      if (rec) rec.hold(false);
      if (holds) ctx.hold(false);
    };
    const box = h('div', { class: 'rf-body', 'aria-busy': 'true' }, h('p', { class: 'empty rf-wait' }, T('Loading…', 'Laden…')));
    App.modal((close) => [
      h('div', { class: 'gs-head rf-head' }, h('span', { class: 'rf-ic', 'aria-hidden': 'true' }, icon('referee')),
        h('div', null, h('h2', null, T('Referee', 'Scheidsrechter')),
          h('small', null, game.name + ' · ' + (holds ? T('the game is paused', 'het spel staat stil') : T('the game goes on', 'het spel loopt door'))))),
      box,
      h('div', { class: 'actions' }, h('button', { class: 'btn primary rf-go', onclick: close }, icon('play'), T('Play on', 'Verder spelen'))),
    ], { wide: true, cls: 'rf-modal', onClose: done });
    if (def) {
      // the moves so far, in the game's own view (read-only), from a few moves back
      const board = h('div', { class: 'rf-board' });
      box.replaceChildren(board);
      box.removeAttribute('aria-busy');
      sub = App.makeContext(game, board, { session: { mode: 'replay', replay: moves, referee: true } });
      try { stage(board, sub, def); } catch (e) { console.warn('[Playdeck] referee', e); }
      return;
    }
    rec.peek().then((c) => {
      if (closed) return;
      box.removeAttribute('aria-busy');
      if (!c) return box.replaceChildren(h('p', { class: 'empty' }, T("The referee hasn't seen anything yet. Play on a bit first!", 'De scheidsrechter heeft nog niks gezien. Speel eerst even verder!')));
      player = clipPlayer(game, c, { back: REF_BACK, fit: true });
      box.replaceChildren(player.el);
    });
  }

  /* ---------- screens ---------- */
  function problem(text) {
    return S.placeholder({ big: true, alert: true, cls: 'rp-error', art: 'x', title: T("Can't show this replay", 'Deze herhaling kan niet worden getoond'), text,
      actions: [h('button', { class: 'btn', onclick: () => S.go('#/replay') }, T('Saved replays', 'Bewaarde herhalingen')), h('button', { class: 'btn primary', onclick: () => S.go('#/') }, T('Back to menu', 'Terug naar menu'))] });
  }
  function showError(root, text) {
    S.page(root, T('Replay', 'Herhaling'), null, [problem(text)], { back: () => S.go('#/replay') });
  }

  function open(root, r) {
    const at = App.nav.hash();
    App.loadGame(r.g).then((game) => {
      if (App.nav.hash() !== at) return;
      if (!game) return showError(root, App.link.up() ? T("This game couldn't be loaded.", 'Dit spel kon niet geladen worden.') : T("This game isn't on this device yet. Connect to the internet once to download it.", 'Dit spel staat nog niet op dit toestel. Maak één keer verbinding met internet om het te downloaden.'));
      if (!App.turnbased.def(game.id) || r.p.length < game.players.min || r.p.length > game.players.max) return showError(root, T("This link doesn't hold a replay of a board game.", 'Deze link bevat geen herhaling van een bordspel.'));
      S.mount(game, root, { mode: 'replay', replay: r, seed: r.s, options: r.o });
    });
  }

  const when = (t) => (t ? new Date(t).toLocaleString(App.locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
  function list(root) {
    // deleting can't be undone, so ask first
    const confirmDelete = (name, remove) => App.modal((close) => [
      h('h2', null, T('Delete this replay?', 'Deze herhaling verwijderen?')),
      h('p', { class: 'sub' }, T(`The replay of ${name} is removed from this device. This can't be undone.`, `De herhaling van ${name} verdwijnt van dit toestel. Dit kun je niet ongedaan maken.`)),
      h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: close }, T('Cancel', 'Annuleren')),
        h('button', { class: 'btn danger', onclick: () => { close(); remove(); draw(); } }, T('Delete', 'Verwijderen'))),
    ]);
    const draw = () => {
      // board games (moves) and every other game (clips), newest first
      const clips = App.clips ? App.clips.list().map((c) => Object.assign({ clip: true }, c)) : [];
      // a board game round filmed with the camera or microphone is a clip too: listed once, as the clip
      const filmed = new Set(clips.map((c) => c.r).filter(Boolean));
      const all = App.replays.list().filter((r) => !filmed.has(r.id)).concat(clips).sort((a, b) => (b.t || 0) - (a.t || 0));
      S.page(root, T('Replays', 'Herhalingen'), T('Your last games on this device', 'Je laatste potjes op dit toestel'), [
        all.length ? h('div', { class: 'rp-list' }, all.map((r) => {
          const g = r.clip && r.x ? outside(r) : App.byId[r.g];
          if (!g) return null;
          if (r.clip) {
            const res = r.win === true ? T('Won', 'Gewonnen') : r.win === false ? T('Not completed', 'Niet gehaald') : '';
            const sc = r.score == null ? '' : g.score ? App.progress.formatScore(g, r.score) : g.outside ? T('Score ', 'Score ') + r.score : '';
            return h('div', { class: 'rp-item' },
              S.gameIcon(g, 'sm'),
              h('button', { class: 'rp-open', onclick: () => S.go('#/replay/clip/' + r.id) }, h('b', null, g.name), h('small', null, [res, sc, clock((r.d || 0) * 1000), when(r.t)].filter(Boolean).join(' · '))),
              h('button', { class: 'icon-btn', 'aria-label': T('Delete', 'Verwijder'), title: T('Delete', 'Verwijder'), onclick: () => confirmDelete(g.name, () => App.clips.remove(r.id)) }, icon('x')));
          }
          const w = r.w != null && r.w >= 0 && r.p[r.w] ? r.p[r.w].n + T(' won', ' won') : r.w === -1 ? T('Draw', 'Gelijkspel') : '';
          return h('div', { class: 'rp-item' },
            S.gameIcon(g, 'sm'),
            h('button', { class: 'rp-open', onclick: () => S.go('#/replay/local/' + r.id) }, h('b', null, g.name), h('small', null, r.p.map((p) => p.a + ' ' + p.n).join(T(' vs ', ' tegen '))), h('small', null, [w, T(`${r.m.length} moves`, `${r.m.length} zetten`), when(r.t)].filter(Boolean).join(' · '))),
            h('button', { class: 'icon-btn', 'aria-label': T('Delete', 'Verwijder'), title: T('Delete', 'Verwijder'), onclick: () => confirmDelete(g.name, () => App.replays.remove(r.id)) }, icon('x')));
        })) : S.placeholder({ big: true, art: 'play', color: '#EE8E33', title: T('No replays yet', 'Nog geen herhalingen'), text: T('Finish a game and you can watch it again here.', 'Speel een potje uit en je kunt het hier terugkijken.'),
          actions: h('button', { class: 'btn primary', onclick: () => S.go('#/') }, icon('play'), T('Pick a game', 'Kies een spel')) }),
        h('p', { class: 'pg-note' }, T('The last 5 games per game are kept on this device.', 'Van elk spel worden de laatste 5 potjes op dit toestel bewaard.')),
      ], { back: () => S.go('#/profile') }); // found under Me (js/shell/screens.js)
    };
    draw();
  }

  function screen(root, param) {
    if (!param) return list(root);
    if (param.startsWith('clip/')) return openClip(root, param.slice(5));
    if (param.startsWith('local/')) {
      const r = App.replays.get(param.slice(6));
      return r ? open(root, r) : showError(root, T('This replay is no longer on this device.', 'Deze herhaling staat niet meer op dit toestel.'));
    }
    const d = decode(param);
    if (d.error) return showError(root, d.error === 'long' ? T('This replay link is too long.', 'Deze herhalingslink is te lang.') : T('This replay link is incomplete or damaged. Ask for the link again.', 'Deze herhalingslink is onvolledig of beschadigd. Vraag de link opnieuw op.'));
    open(root, d.replay);
  }

  S.replay = { screen, stage, referee, encode, decode, frames, link, MAX_CODE };
})(window.App);
