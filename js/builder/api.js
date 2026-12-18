/* Build with AI, the data side: projects, versions and the conversation with the game-builder function.
   Loaded lazily with js/builder/studio.js (see S.loadBuilder in js/shell/make.js).

   A project is a game made in a chat. It lives on this device, and with an account on your other devices too
   (js/core/cloud.js syncs build:* and the HTML as build:h:<id>:<n>, and rebuilds build:index from the projects):
     build:index        [{ id, title, created, updated, v, best, shelf, art }]            newest first
     build:p:<id>       { id, title, created, updated, chat: [...], versions: [{ n, at, title, kind, note, size, played? }],
                          cur, next, best, store, shelf, art?, published?: [{ code, v, at }] }
     IndexedDB kv       pdbuild:<id>:<n> → the HTML of version n (can be hundreds of kB, so not in localStorage)
                        pdbuild:<id>:home → the copy that is in "My games" (see below)
   shelf: { n, at, icon } when the game is in "My games" on the home screen (js/shell/make.js, route #/my/<id>):
   a copy of version n, so it stays the same while the chat goes on, until the player updates it. icon: the emoji
   of Kit.game({ icon }), or null.
   art: the icon the player chose for the game (see setArt): { type: 'svg', data: '<svg…' } drawn by the AI (one
   credit, server/functions/game-builder/icon.js), { type: 'emoji', data: '🐸' } or { type: 'img', data: 'data:image/jpeg…' }
   from a photo or drawing. Shown as an <img> (artUrl), never as markup in the page. null: the emoji or first letter.
   chat items: { id, role: 'user'|'assistant'|'note', text, at, thumb?, v?, error?, state?, auto? }
   auto: a message the app sent by itself (the fix of a game that broke right after it was built)

   App.builder.send(project, { text, image }) starts a job that keeps running while the player looks elsewhere in
   the app; screens follow it with job.on(fn). The server (server/functions/game-builder) streams events; see there. */
(function (App) {
  'use strict';
  const T = App.T;
  const MAX_VERSIONS = 15, MAX_CHAT = 120, SEND_CHAT = 20;
  const cfg = () => (App.config && App.config.builder) || {};
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const DB = self.PlaydeckDB;

  /* ---------- HTML of the versions: IndexedDB, with localStorage as the fallback (private modes) ---------- */
  const mem = new Map();
  const hkey = (id, n) => 'pdbuild:' + id + ':' + n;
  const touch = (id, n) => { if (App.cloud && App.cloud.touch) App.cloud.touch('build:h:' + id + ':' + n); };
  const html = {
    async get(id, n) {
      const k = hkey(id, n);
      if (mem.has(k)) return mem.get(k);
      let v = null;
      if (DB) try { v = await DB.get('kv', k); } catch (e) { v = null; }
      if (v == null) v = App.store.get('build:h:' + id + ':' + n, null);
      if (v != null) mem.set(k, v);
      return v;
    },
    async set(id, n, text) {
      const k = hkey(id, n);
      mem.set(k, text);
      if (DB) try { await DB.set('kv', k, text); touch(id, n); return; } catch (e) { /* fall through */ }
      App.store.set('build:h:' + id + ':' + n, text);
    },
    async del(id, n) {
      const k = hkey(id, n);
      mem.delete(k);
      if (DB) try { await DB.del('kv', k); } catch (e) { /* gone already */ }
      App.store.del('build:h:' + id + ':' + n);
      touch(id, n);
    },
  };
  // games changed on another device: read their HTML again, and show the list as it is now
  if (App.cloud && App.cloud.onRemote) App.cloud.onRemote((keys) => {
    if (!keys.some((k) => k.startsWith('build:'))) return;
    keys.forEach((k) => { const m = /^build:h:([^:]+):([^:]+)$/.exec(k); if (m) mem.delete(hkey(m[1], m[2])); });
    setTimeout(() => emitList(), 0);
  });

  /* ---------- projects ---------- */
  const listeners = new Set();
  const emitList = () => listeners.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } });
  const index = () => App.store.get('build:index', []);
  function writeIndex(p, remove) {
    const list = index().filter((x) => x.id !== p.id);
    if (!remove) list.unshift({ id: p.id, title: p.title, created: p.created, updated: p.updated, v: p.versions.length ? p.versions[p.versions.length - 1].n : 0, best: p.best, shelf: p.shelf ? { at: p.shelf.at, icon: p.shelf.icon || null } : null, art: validArt(p.art) });
    list.sort((a, b) => b.updated - a.updated);
    App.store.set('build:index', list);
  }
  function save(p, touch) {
    if (touch !== false) p.updated = Date.now();
    if (p.chat.length > MAX_CHAT) p.chat = p.chat.slice(-MAX_CHAT);
    App.store.set('build:p:' + p.id, p);
    writeIndex(p);
    emitList();
  }
  const get = (id) => App.store.get('build:p:' + id, null);
  function create(title) {
    const now = Date.now();
    const p = { id: uid(), title: title || T('New game', 'Nieuw spel'), created: now, updated: now, chat: [], versions: [], cur: 0, next: 1, best: null, store: {}, shelf: null };
    save(p);
    return p;
  }
  async function remove(id) {
    const p = get(id);
    if (jobs.has(id)) jobs.get(id).stop();
    if (p) await Promise.all(p.versions.map((v) => html.del(id, v.n)).concat(p.shelf ? [html.del(id, 'home')] : []));
    stores.delete(id);
    App.store.del('build:p:' + id);
    App.store.set('build:index', index().filter((x) => x.id !== id));
    emitList();
  }
  async function duplicate(id) {
    const src = get(id);
    if (!src) return null;
    const v = version(src);
    const p = create(T('Copy of ', 'Kopie van ') + src.title);
    if (v) {
      const text = await html.get(src.id, v.n);
      if (text != null) await addVersion(p, { html: text, title: p.title, kind: 'copy', note: T('Copied from ', 'Gekopieerd van ') + src.title });
    }
    p.art = validArt(src.art);
    p.chat.push({ id: uid(), role: 'note', text: T('A copy of “' + src.title + '”. Ask for changes to make it your own.', 'Een kopie van “' + src.title + '”. Vraag om wijzigingen en maak hem van jou.'), at: Date.now() });
    save(p);
    return p;
  }
  /** The version being played (cur), or null before the first game. */
  const version = (p) => p.versions.find((v) => v.n === p.cur) || p.versions[p.versions.length - 1] || null;
  const currentHtml = (p) => { const v = version(p); return v ? html.get(p.id, v.n) : Promise.resolve(null); };
  async function addVersion(p, { html: text, title, kind, note }) {
    const n = p.next++;
    await html.set(p.id, n, text);
    p.versions.push({ n, at: Date.now(), title: title || p.title, kind: kind || 'write', note: note || '', size: text.length });
    p.cur = n;
    if (title) p.title = title;
    while (p.versions.length > MAX_VERSIONS) {
      const old = p.versions.shift();
      html.del(p.id, old.n);
    }
    save(p);
    return n;
  }
  /** Play an earlier version again; the next change builds on it. */
  function restore(p, n) {
    if (!p.versions.some((v) => v.n === n)) return;
    p.cur = n;
    p.chat.push({ id: uid(), role: 'note', text: T('Back to version ' + n + '.', 'Terug naar versie ' + n + '.'), at: Date.now(), v: n });
    save(p);
  }

  /* ---------- the conversation ---------- */
  const jobs = new Map(); // project id → running job

  /** What the server gets of the chat: the most recent messages as text. */
  function history(p) {
    const out = [];
    for (const m of p.chat) {
      if (m.role !== 'user' && m.role !== 'assistant') continue;
      if (m.role === 'assistant' && m.error && !m.text) continue;
      const text = (m.text || '').slice(0, 3900) + (m.role === 'assistant' && m.v ? '\n[' + T('Saved as version ', 'Opgeslagen als versie ') + m.v + ']' : '');
      if (text.trim() || m.role === 'user') out.push({ role: m.role, text: text.trim() || T('(See the picture.)', '(Zie de foto.)') });
    }
    return out.slice(-SEND_CHAT);
  }

  /** Error code → a sentence for the player, and whether trying again can help. */
  function errorInfo(code, signedIn) {
    switch (code) {
      case 'limit': return { text: signedIn ? T("You've used today's AI credits. New ones come at midnight (UTC).", 'Je AI-tegoed van vandaag is op. Om middernacht (UTC) krijg je nieuw tegoed.') : T("You've used today's AI credits on this device. Sign in for more, or come back tomorrow.", 'Je AI-tegoed van vandaag op dit toestel is op. Log in voor meer, of kom morgen terug.'), retry: false, login: !signedIn };
      case 'busy': case 'rate_limited': return { text: T('The AI is very busy right now. Try again in a minute.', 'De AI heeft het nu erg druk. Probeer het over een minuut opnieuw.'), retry: true };
      case 'refused': return { text: T("The AI won't make this one. Try another idea.", 'Dit maakt de AI liever niet. Probeer een ander idee.'), retry: false };
      case 'too_long': return { text: T('The game got too big to write in one go. Ask for a simpler version, or for one change at a time.', 'Het spel werd te groot om in één keer te schrijven. Vraag om een eenvoudigere versie, of om één wijziging tegelijk.'), retry: false };
      case 'offline': case 'network': return { text: T('No connection. Check your internet and try again.', 'Geen verbinding. Controleer je internet en probeer het opnieuw.'), retry: true };
      case 'auth': return { text: T("Couldn't confirm who you are. Try again, or sign in again.", 'Kon niet bevestigen wie je bent. Probeer het opnieuw, of log opnieuw in.'), retry: true };
      case 'image_too_large': case 'too_large': return { text: T('That picture is too large. Try another one.', 'Die foto is te groot. Probeer een andere.'), retry: false };
      case 'game_too_large': return { text: T('This game is too large to change with AI.', 'Dit spel is te groot om met AI aan te passen.'), retry: false };
      case 'not_configured': return { text: T('Build with AI is not set up on this server yet.', 'Bouwen met AI is nog niet ingesteld op deze server.'), retry: false };
      case 'interrupted': return { text: T('This was interrupted before the game was ready.', 'Dit werd onderbroken voordat het spel klaar was.'), retry: true };
      default: return { text: T('Something went wrong with the AI. Please try again.', 'Er ging iets mis met de AI. Probeer het opnieuw.'), retry: true };
    }
  }

  /** Read the event stream of the function (data: {json} lines) and call onEvent for every event. */
  async function readEvents(res, onEvent) {
    const handleChunk = (chunk) => {
      const data = chunk.split(/\r?\n/).filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trimStart()).join('');
      if (!data) return;
      let ev = null;
      try { ev = JSON.parse(data); } catch (e) { ev = null; }
      if (ev) onEvent(ev);
    };
    if (!res.body || !res.body.getReader) { (await res.text()).split(/\r?\n\r?\n/).forEach(handleChunk); return; }
    const reader = res.body.getReader(), dec = new TextDecoder();
    let buf = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (value) buf += dec.decode(value, { stream: true });
      let cut;
      while ((cut = buf.search(/\r?\n\r?\n/)) >= 0) { handleChunk(buf.slice(0, cut)); buf = buf.slice(cut).replace(/^\r?\n\r?\n/, ''); }
      if (done) { if (buf.trim()) handleChunk(buf); return; }
    }
  }

  let quota = null; // { left, limit, at }
  let models = App.store.get('build:models', null); // [{ id, label, free }] the server offers, from the last quota answer
  const quotaListeners = new Set();
  /** asked: when the question left; an answer to an older question doesn't replace a newer one. */
  function setQuota(q, asked = Date.now()) {
    if (q && Array.isArray(q.models)) { models = q.models.filter((m) => m && typeof m.id === 'string').map((m) => ({ id: m.id, label: String(m.label || m.id), free: !!m.free })); App.store.set('build:models', models); }
    if (!q || q.left == null || (quota && quota.at > asked)) return;
    quota = { left: q.left, limit: q.limit, at: asked };
    quotaListeners.forEach((fn) => { try { fn(quota); } catch (e) { console.error(e); } });
  }
  async function authHeader() {
    const { token } = await App.cloud.onlineAuth();
    return 'Bearer ' + token;
  }
  /** Credits left today (asks the server at most once a minute). */
  async function fetchQuota(force) {
    if (!cfg().url) return null;
    if (!force && quota && Date.now() - quota.at < 60000) return quota;
    const asked = Date.now();
    const res = await App.fetch(cfg().url, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: await authHeader() }, body: JSON.stringify({ quota: true }) }, 12000);
    if (!res.ok) return quota;
    setQuota(await res.json(), asked);
    return quota;
  }

  /** The model the player picked ('auto': the server picks, and switches when one has no credits left). */
  function model() {
    const id = App.store.get('build:model', 'auto');
    return id !== 'auto' && models && !models.some((m) => m.id === id) ? 'auto' : id;
  }
  const setModel = (id) => App.store.set('build:model', id || 'auto');

  /**
   * Send a message to the AI. Adds it to the chat, streams the reply into a new assistant message and saves every new
   * version of the game. Returns the job: { id, on(fn) → off, stop(), state }.
   * state: { phase: 'connecting'|'thinking'|'writing'|'fixing'|'done'|'error', text, lines, chars, versions: [n], error }
   */
  function send(p, { text, image, thumb, auto }) {
    if (jobs.has(p.id)) return jobs.get(p.id);
    p = get(p.id) || p; // what is saved now (scores, the game's storage), not an older copy from a screen
    const now = Date.now();
    p.chat.push({ id: uid(), role: 'user', text: text || '', at: now, thumb: thumb || null, ...(auto ? { auto: true } : {}) });
    const reply = { id: uid(), role: 'assistant', text: '', at: now, state: 'busy' };
    p.chat.push(reply);
    save(p);
    const subs = new Set();
    const ctl = new AbortController();
    const state = { phase: 'connecting', text: '', lines: 0, chars: 0, versions: [], error: null, started: now, model: null };
    const job = {
      id: p.id, state,
      on(fn) { subs.add(fn); return () => subs.delete(fn); },
      stop() { if (state.phase !== 'done' && state.phase !== 'error') { state.stopped = true; ctl.abort(); } },
    };
    let saveT = null;
    const fresh = () => get(p.id) || p; // the screen may have saved other changes (title) meanwhile
    const persist = (now) => {
      clearTimeout(saveT);
      const run = () => {
        const q = fresh(), m = q.chat.find((x) => x.id === reply.id);
        if (m) Object.assign(m, { text: state.text, model: state.model ? state.model.label : m.model || null, v: state.versions[state.versions.length - 1] || m.v || null, state: state.phase === 'done' || state.phase === 'error' ? null : 'busy', error: state.error || null });
        save(q);
      };
      if (now) run(); else saveT = setTimeout(run, 600);
    };
    const tell = () => subs.forEach((fn) => { try { fn(state); } catch (e) { console.error(e); } });
    let chain = Promise.resolve(); // versions are saved in order
    jobs.set(p.id, job);

    (async () => {
      try {
        if (!cfg().url) throw Object.assign(new Error('not_configured'), { code: 'not_configured' });
        const q = fresh();
        const body = { lang: App.lang, title: q.title, html: (await currentHtml(q)) || '', messages: history(q), model: model() };
        if (image) body.messages[body.messages.length - 1].image = image;
        let res;
        try {
          res = await fetch(cfg().url, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: await authHeader() }, body: JSON.stringify(body), signal: ctl.signal });
        } catch (e) {
          if (ctl.signal.aborted) throw e;
          throw Object.assign(new Error('network'), { code: 'network' });
        }
        if (!res.ok) {
          let code = 'upstream';
          try { code = (await res.json()).error || code; } catch (e) { /* not json */ }
          throw Object.assign(new Error(code), { code });
        }
        await readEvents(res, (ev) => {
          switch (ev.t) {
            case 'quota': setQuota(ev); break;
            case 'model': state.model = { id: ev.id, label: ev.label, free: !!ev.free }; state.from = state.text.length; break;
            case 'reset': state.text = state.text.slice(0, state.from || 0); state.phase = 'connecting'; persist(); break;
            case 'status': if (state.phase === 'connecting') state.phase = 'thinking'; break;
            case 'text': state.text += ev.d; if (state.phase === 'connecting') state.phase = 'thinking'; persist(); break;
            case 'tool': state.phase = 'writing'; state.tool = ev.name; state.lines = 0; state.chars = 0; break;
            case 'code': state.phase = 'writing'; state.lines = ev.lines; state.chars = ev.n; break;
            case 'retry': state.phase = 'fixing'; break;
            case 'game':
              state.phase = 'thinking';
              chain = chain.then(async () => {
                const q2 = fresh();
                const note = (state.text.trim().match(/^[^.!?\n]*[.!?]?/) || [''])[0].slice(0, 140);
                const n = await addVersion(q2, { html: ev.html, title: ev.title, kind: ev.kind, note });
                state.versions.push(n);
                state.newVersion = n;
                persist(true);
                tell();
              });
              break;
            // the end only counts once every version is saved (below): screens stop listening at done or error
            case 'done': break;
            case 'error': state.error = ev.code || 'upstream'; break;
          }
          tell();
        });
        await chain;
        if (state.error) state.phase = 'error';
        else {
          if (!state.versions.length && !state.text.trim()) { state.error = 'interrupted'; state.phase = 'error'; }
          else state.phase = 'done';
        }
      } catch (e) {
        await chain.catch(() => {});
        if (state.stopped) { state.phase = 'done'; state.text = state.text || T('Stopped.', 'Gestopt.'); }
        else { state.error = (e && e.code) || 'upstream'; state.phase = 'error'; }
      } finally {
        jobs.delete(p.id);
        persist(true);
        tell();
        subs.clear();
      }
    })();
    return job;
  }

  /** An answer that was still streaming when the app closed is marked as interrupted. */
  function repair(p) {
    let changed = false;
    p.chat.forEach((m) => { if (m.state === 'busy' && !jobs.has(p.id)) { m.state = null; if (!m.v) m.error = m.error || 'interrupted'; changed = true; } });
    if (changed) save(p, false);
    return p;
  }

  /** Shrink a photo to send (max 1280 px, JPEG) and make a small thumbnail for the chat. */
  async function readImage(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = reject; i.src = url; });
      const draw = (max, q) => {
        const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.naturalWidth * s)); c.height = Math.max(1, Math.round(img.naturalHeight * s));
        const g = c.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
        g.drawImage(img, 0, 0, c.width, c.height);
        return c.toDataURL('image/jpeg', q);
      };
      const big = draw(1280, 0.82);
      return { image: { type: 'image/jpeg', data: big.slice(big.indexOf(',') + 1) }, thumb: draw(240, 0.7) };
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  /** Record a finished round from the game (window.playdeck.gameOver); returns true for a new best score. */
  function recordScore(p, score) {
    if (score == null || !Number.isFinite(+score)) return false;
    score = +score;
    const q = get(p.id) || p;
    const better = q.best == null || score > q.best;
    if (better) { q.best = score; p.best = score; save(q, false); }
    return better && score > 0;
  }
  /* ---------- My games: a finished game on the home screen ---------- */
  /** The emoji the game gave the kit (Kit.game({ icon: '🐸' })), shown as text only; null when there is none. */
  function iconOf(text) {
    const m = /\bKit\.game\(\s*\{[\s\S]{0,4000}?\bicon\s*:\s*(['"])([^'"<>\n]{1,16})\1/.exec(text || '');
    const v = m ? m[2].trim() : '';
    return v && [...v].length <= 4 && !/^[\w\s]+$/.test(v) ? v : null;
  }
  /* ---------- the game's icon ---------- */
  const isEmoji = (v) => typeof v === 'string' && !!v.trim() && [...v.trim()].length <= 4 && !/^[\w\s]+$/.test(v.trim()) && !/[<>"'&]/.test(v);
  /** The art when it has a shape the app can show, else null. */
  function validArt(art) {
    if (!art || typeof art.data !== 'string') return null;
    if (art.type === 'svg') return /^<svg\b[\s\S]*<\/svg>$/.test(art.data) && art.data.length <= 16 * 1024 && !/<script|\bon\w+\s*=|href|<foreignObject|<image/i.test(art.data) ? art : null;
    if (art.type === 'img') return /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(art.data) && art.data.length <= 48 * 1024 ? art : null;
    if (art.type === 'emoji') return isEmoji(art.data) ? { type: 'emoji', data: art.data.trim() } : null;
    return null;
  }
  /** The art as it may go into the gallery with the game: a drawing by the AI or an emoji, never a photo (it could
      show a child or a home). null when there is none. */
  function galleryArt(art) {
    art = validArt(art);
    return art && (art.type === 'svg' || art.type === 'emoji') ? { type: art.type, data: art.data } : null;
  }
  /** A src for an <img> of the art (svg and img), or null (emoji is text). */
  function artUrl(art) {
    art = validArt(art);
    if (!art || art.type === 'emoji') return null;
    return art.type === 'img' ? art.data : 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(art.data);
  }
  /** Give the game an icon (null: back to its emoji or first letter). Returns the saved project. */
  function setArt(id, art) {
    const q = get(id);
    if (!q) return null;
    q.art = art ? validArt(art) : null;
    save(q, false);
    return q;
  }
  /** A photo or drawing as a square icon: the middle of it, 128 pixels, as a small JPEG. */
  async function readIcon(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = reject; i.src = url; });
      const side = Math.min(img.naturalWidth, img.naturalHeight);
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      const g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128);
      g.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 128, 128);
      return { type: 'img', data: c.toDataURL('image/jpeg', 0.85) };
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  /** Let the AI draw an icon for the game (one credit). hint: what the player wants to see, may be empty.
      Returns { type: 'svg', data }; throws an Error whose code is one of errorInfo's. */
  async function drawIcon(p, hint) {
    if (!cfg().url) throw Object.assign(new Error('not_configured'), { code: 'not_configured' });
    const v = version(p);
    const text = (v && (await html.get(p.id, v.n))) || '';
    let res;
    try {
      res = await App.fetch(cfg().url, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: await authHeader() },
        body: JSON.stringify({ icon: true, title: (p.title || '').trim().slice(0, 60) || T('Game', 'Spel'), hint: (hint || '').trim().slice(0, 200), html: text.slice(0, 400 * 1024), lang: App.lang === 'nl' ? 'nl' : 'en' }) }, 90000);
    } catch (e) { throw Object.assign(new Error('network'), { code: 'network' }); }
    let data = null;
    try { data = await res.json(); } catch (e) { data = null; }
    if (data && data.left != null) setQuota(data);
    const art = res.ok && data && validArt({ type: 'svg', data: data.svg });
    if (!art) { const code = (data && data.error) || 'upstream'; throw Object.assign(new Error(code), { code }); }
    return art;
  }

  /** Put the version that is playing in My games, or replace the copy there with it. */
  async function shelve(id) {
    const p = get(id);
    const v = p && version(p);
    const text = v && (await html.get(id, v.n));
    if (!text) return null;
    await html.set(id, 'home', text);
    const q = get(id) || p;
    q.shelf = { n: v.n, at: q.shelf ? q.shelf.at : Date.now(), icon: iconOf(text) };
    save(q, false);
    return q;
  }
  async function unshelve(id) {
    const p = get(id);
    if (!p || !p.shelf) return;
    p.shelf = null;
    save(p, false);
    await html.del(id, 'home');
  }
  /** XP for a round of a game in My games: like a community game (js/packs/ui.js), a little and at most XP_DAY a
      day, none for a round shorter than XP_MIN_MS. It counts for the player's level, but not on leaderboards. */
  const XP_ROUND = 5, XP_WIN = 3, XP_DAY = 30, XP_MIN_MS = 2000;
  function awardRound(win, playedMs) {
    const day = App.today(), cap = App.profile.get('mine:xp', null);
    const used = cap && cap.day === day ? cap.xp : 0;
    const xp = playedMs >= XP_MIN_MS ? Math.max(0, Math.min(XP_ROUND + (win ? XP_WIN : 0), XP_DAY - used)) : 0;
    if (!xp) return { xp: 0, capped: playedMs >= XP_MIN_MS };
    App.profile.set('mine:xp', { day, xp: used + xp });
    const s = App.progress.stats();
    s.xp += xp;
    s.packXp = (s.packXp || 0) + xp; // kept off the family and online leaderboards (progress.js, online.js)
    App.profile.set('stats', s);
    return { xp, capped: false };
  }
  /** The maker played version n to the end (window.playdeck.gameOver): one of the tests before publishing. */
  function markPlayed(p, n) {
    const q = get(p.id);
    const v = q && q.versions.find((x) => x.n === n);
    if (!v || v.played) return;
    v.played = Date.now();
    const own = p.versions.find((x) => x.n === n);
    if (own) own.played = v.played;
    save(q, false);
  }

  /* ---------- the gallery: the content check (server/functions/game-builder/review.js) ---------- */
  /** Ask the AI to check this game (and its icon, see galleryArt) before it goes into the gallery. Costs one credit. Returns { ok: true, ticket } or
      { ok: false, problems: [{ kind, text }] }; throws an Error whose code is one of errorInfo's. */
  async function review(text, title, art) {
    if (!cfg().url) throw Object.assign(new Error('not_configured'), { code: 'not_configured' });
    let res;
    try {
      res = await App.fetch(cfg().url, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: await authHeader() },
        body: JSON.stringify(Object.assign({ review: true, html: text, title, lang: App.lang === 'nl' ? 'nl' : 'en' }, art ? { art } : {})) }, 90000);
    } catch (e) { throw Object.assign(new Error('network'), { code: 'network' }); }
    let data = null;
    try { data = await res.json(); } catch (e) { data = null; }
    if (data && data.left != null) setQuota(data);
    if (!res.ok || !data || typeof data.ok !== 'boolean') { const code = (data && data.error) || 'upstream'; throw Object.assign(new Error(code), { code }); }
    return data;
  }
  /** Remember that a version is in the gallery, so the menu can point to it. */
  function markPublished(p, n, code) {
    const q = get(p.id) || p;
    q.published = (q.published || []).filter((x) => x.code !== code).concat({ code, v: n, at: Date.now() }).slice(-10);
    p.published = q.published;
    save(q, false);
  }

  /* The game's own localStorage (sandbox.html sends it after every change): kept per project, written a moment later. */
  const stores = new Map(), storeT = new Map();
  function saveGameStore(p, data) {
    stores.set(p.id, data);
    clearTimeout(storeT.get(p.id));
    storeT.set(p.id, setTimeout(() => { storeT.delete(p.id); const q = get(p.id); if (q) { q.store = data; save(q, false); } }, 400));
  }
  const gameStore = (id) => (stores.has(id) ? stores.get(id) : (get(id) || {}).store || {});

  App.builder = {
    available: () => !!cfg().url,
    list: () => index(),
    onList(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    get: (id) => { const p = get(id); return p ? repair(p) : null; },
    create, save, remove, duplicate, restore, version, html, currentHtml, addVersion,
    send, job: (id) => jobs.get(id) || null, busy: () => jobs.size > 0,
    quota: () => quota, fetchQuota, models: () => models, model, setModel, onQuota(fn) { quotaListeners.add(fn); return () => quotaListeners.delete(fn); },
    errorInfo, readImage, recordScore, saveGameStore, gameStore, uid, markPlayed, review, markPublished,
    shelve, unshelve, iconOf, awardRound,
    validArt, galleryArt, artUrl, setArt, readIcon, drawIcon, isEmoji,
  };
})(window.App);
