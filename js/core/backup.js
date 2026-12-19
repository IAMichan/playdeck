/* Backup without an account: all progress of every profile on this device as one JSON file, importing it again
   (replace or merge), an automatic snapshot before every import (undo), and moving it to another device over
   Nearby (js/core/net.js). The screens are in js/shell/backup.js.

   File format (schema 1), one JSON object:
     { app: 'playdeck', kind: 'backup', schema: 1, created: ISO date, sum: checksum of data, data: { key: value } }
   `data` holds every key of App.store (without the "playdeck:" prefix), from localStorage and from the IndexedDB spill
   (js/core/store.js), so a full device loses nothing. Left out:
   - secrets: the online identity of a profile (p:<id>:online holds a secret to claim the player on the server); the
     account session lives outside "playdeck:" (js/core/cloud.js) and is never part of the store;
   - settings of the device itself: language, theme, sound, vibration, the home screen filter, the migration mark.
   A newer schema is refused with a request to update the app; an older one is converted when it is read.

   Merge rules (merge keeps the best of both; replace makes this device an exact copy of the backup):
   - players: the union of both lists (matched by id); a player on both keeps the name and avatar that were changed
     last, but a player who never played on this device (the default "Player" of a new device) takes the backup's;
     a player removed here earlier comes back when the backup has it;
   - XP, games played and won, daily challenges, duels, game nights, weekly tasks done: the higher number, never the
     sum, so importing the same backup twice changes nothing; streak: the one with the latest daily challenge, and the
     longest best streak;
   - records (best scores): the better one, in the direction of the game's score (fastest time, most points);
   - level stars: per level the most stars; achievements: the union, with the earliest date;
   - rivals, weekly tasks, per-game counters: per item the higher number; daily results: the better result;
   - tutorials: finished wins over skipped; favourites: the union;
   - everything else (saved games, settings of a game, …): this device's value when it has one, otherwise the backup's.

   Transfer (send/receive): the JSON travels over a Nearby WebRTC data channel, paired with the same two QR codes as a
   Nearby game. A backup is easily hundreds of kB; an animated QR code carries 1 to 2 kB per frame, so it would take
   minutes and break on one missed frame, while the data channel sends it in a second, offline, over Wi-Fi or a hotspot.
   It is sent in 16 kB parts with acknowledgements (never more than 16 parts unacknowledged), and checked against its
   length and checksum on arrival. */
(function (App) {
  'use strict';
  const T = App.T;
  const SCHEMA = 1;
  const MAX_BYTES = 64 * 1024 * 1024;
  const SKIP = /^(lang|theme|sound|haptics|filter|migrated)$|^p:[^:]+:online$/;
  const UNDO = 'playdeck-backup:undo'; // IndexedDB 'kv' key, outside "playdeck:" so the store never reads it as data
  const CHUNK = 16000, WINDOW = 16;

  const checksum = (data) => (App.hash(JSON.stringify(data)) >>> 0).toString(36);
  const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
  const fail = (code) => {
    const msg = {
      json: T("This file isn't a Playdeck backup. Choose the .json file you saved with Backup and transfer.", 'Dit bestand is geen Playdeck-back-up. Kies het .json-bestand dat je bewaarde met Back-up en overzetten.'),
      newer: T('This backup comes from a newer version of Playdeck. Update the app and try again.', 'Deze back-up komt van een nieuwere versie van Playdeck. Werk de app bij en probeer het opnieuw.'),
      damaged: T("This backup is damaged or was changed, so it can't be imported safely.", 'Deze back-up is beschadigd of aangepast, dus hij kan niet veilig worden ingelezen.'),
      empty: T('This backup has no players in it.', 'Er staan geen spelers in deze back-up.'),
      big: T('This file is too large to be a Playdeck backup.', 'Dit bestand is te groot voor een Playdeck-back-up.'),
    }[code];
    return Object.assign(new Error(msg), { code });
  };

  /* ---------- export ---------- */
  /** All progress on this device as a backup object. */
  function build() {
    const data = {};
    App.store.keys().sort().forEach((k) => {
      if (SKIP.test(k)) return;
      const v = App.store.get(k, undefined);
      if (v !== undefined) data[k] = v;
    });
    return { app: 'playdeck', kind: 'backup', schema: SCHEMA, created: new Date().toISOString(), sum: checksum(data), data };
  }
  const text = (b) => JSON.stringify(b || build());
  const fileName = (d) => 'playdeck-backup-' + App.today(d ? new Date(d) : new Date()) + '.json';
  /** The backup as a File, for downloading or the share sheet. */
  const file = (b) => { b = b || build(); return new File([text(b)], fileName(b.created), { type: 'application/json' }); };

  /* ---------- import: reading and checking ---------- */
  /** Reads a backup (text or object). Returns { schema, created, data }; throws an Error with a friendly message. */
  function parse(input) {
    let b = input;
    if (typeof input === 'string') {
      if (input.length > MAX_BYTES) throw fail('big');
      try { b = JSON.parse(input); } catch { throw fail('json'); }
    }
    if (!isObj(b) || b.app !== 'playdeck' || b.kind !== 'backup' || !Number.isInteger(b.schema) || b.schema < 1) throw fail('json');
    if (b.schema > SCHEMA) throw fail('newer');
    if (!isObj(b.data)) throw fail('damaged');
    if (b.sum != null && b.sum !== checksum(b.data)) throw fail('damaged');
    const data = {};
    for (const [k, v] of Object.entries(b.data)) {
      if (k.length > 300 || v === undefined) throw fail('damaged');
      if (SKIP.test(k)) continue;
      const c = App.legacy.convertKey(k, v); // backups from before a rename of a game or option
      if (c) data[c[0]] = c[1];
    }
    const ps = data.profiles;
    if (!Array.isArray(ps) || !ps.length) throw fail('empty');
    if (!ps.every((p) => isObj(p) && typeof p.id === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(p.id) && typeof p.name === 'string')) throw fail('damaged');
    return { schema: b.schema, created: typeof b.created === 'string' ? b.created : null, data };
  }

  /** Per profile what the preview shows: level, XP, games, records, achievements, best streak. */
  function summary(data) {
    const get = (k, d) => (k in data ? data[k] : d);
    const keys = Object.keys(data);
    return (get('profiles', []) || []).map((p) => {
      const s = get('p:' + p.id + ':stats', {}) || {};
      const pre = 'p:' + p.id + ':';
      return {
        id: p.id, name: p.name, avatar: p.avatar, color: p.color,
        xp: num(s.xp), level: App.progress.levelInfo(num(s.xp)).level, played: num(s.played), wins: num(s.wins), bestStreak: num(s.bestStreak),
        records: keys.filter((k) => k.startsWith(pre + 'g:') && /:best:/.test(k)).length,
        achievements: Object.keys(get(pre + 'ach', {}) || {}).length,
      };
    });
  }
  /** The same summary for this device right now. */
  const current = () => summary(build().data);

  /* ---------- merge rules (see the top of this file) ---------- */
  const maxMap = (a, b) => { const o = Object.assign({}, a); Object.entries(b || {}).forEach(([k, v]) => { o[k] = Math.max(num(o[k]), num(v)); }); return o; };
  function mergeStats(a, b) {
    const o = Object.assign({}, b, a);
    ['played', 'wins', 'xp', 'daily', 'duelWins', 'duelLosses', 'parties', 'weeksDone', 'bestStreak', 'shieldsUsed'].forEach((k) => { o[k] = Math.max(num(a[k]), num(b[k])); });
    if ((b.lastWinDay || '') > (a.lastWinDay || '')) o.lastWinDay = b.lastWinDay; // the first win of the day (js/core/progress.js)
    o.perGame = {};
    new Set(Object.keys(a.perGame || {}).concat(Object.keys(b.perGame || {}))).forEach((g) => { o.perGame[g] = maxMap((a.perGame || {})[g], (b.perGame || {})[g]); });
    o.cats = maxMap(a.cats, b.cats);
    o.modes = maxMap(a.modes, b.modes);
    const la = a.lastDaily || '', lb = b.lastDaily || '';
    if (lb > la) { o.lastDaily = b.lastDaily; o.streak = num(b.streak); }
    else if (lb === la) o.streak = Math.max(num(a.streak), num(b.streak));
    o.bestStreak = Math.max(o.bestStreak, num(o.streak));
    return o;
  }
  /** Is result x better than y for this game? (win first, then the score in the game's direction) */
  function better(gameId, x, y) {
    if (!isObj(x) || !isObj(y)) return isObj(x) && !isObj(y);
    if (!!x.win !== !!y.win) return !!x.win;
    const g = App.byId[gameId], sc = g && g.score;
    if (!sc || typeof x.score !== 'number' || typeof y.score !== 'number') return false;
    return sc.better === 'min' ? x.score < y.score : x.score > y.score;
  }
  const RULES = [
    [/^favs$/, (a, b) => (Array.isArray(a) && Array.isArray(b) ? a.concat(b.filter((x) => !a.includes(x))) : a)],
    [/^p:[^:]+:stats$/, (a, b) => (isObj(a) && isObj(b) ? mergeStats(a, b) : a)],
    [/^p:[^:]+:ach$/, (a, b) => { if (!isObj(a) || !isObj(b)) return a; const o = Object.assign({}, b, a); Object.keys(b).forEach((k) => { if (a[k]) o[k] = Math.min(num(a[k]) || b[k], num(b[k]) || a[k]); }); return o; }],
    [/^p:[^:]+:lv:/, (a, b) => (isObj(a) && isObj(b) ? maxMap(a, b) : a)],
    [/^p:[^:]+:g:([^:]+):best:/, (a, b, m) => {
      const sc = App.byId[m[1]] && App.byId[m[1]].score;
      if (typeof a !== 'number' || typeof b !== 'number' || !sc) return a;
      return sc.better === 'min' ? Math.min(a, b) : Math.max(a, b);
    }],
    [/^p:[^:]+:g:[^:]+:stat:/, (a, b) => (typeof a === 'number' && typeof b === 'number' ? Math.max(a, b) : a)],
    [/^p:[^:]+:rivals$/, (a, b) => {
      if (!isObj(a) || !isObj(b)) return a;
      const o = Object.assign({}, b, a);
      Object.keys(b).forEach((n) => { if (!a[n]) return; o[n] = Object.assign({}, b[n], a[n], maxMap({ w: a[n].w, l: a[n].l, d: a[n].d, last: a[n].last }, { w: b[n].w, l: b[n].l, d: b[n].d, last: b[n].last }), { games: maxMap(a[n].games, b[n].games) }); });
      return o;
    }],
    [/^p:[^:]+:week:/, (a, b) => (isObj(a) && isObj(b) ? Object.assign({}, b, a, { counts: maxMap(a.counts, b.counts), done: Object.assign({}, b.done, a.done), seen: Object.assign({}, b.seen, a.seen) }) : a)],
    [/^p:[^:]+:daily:[^:]+:(.+)$/, (a, b, m) => (better(m[1], b, a) ? b : a)],
    [/^p:[^:]+:tut:/, (a, b) => (isObj(b) && b.done && !(isObj(a) && a.done) ? b : a)],
  ];
  /** The merged value of one key: this device's (a) and the backup's (b). */
  function mergeValue(k, a, b) {
    if (a === undefined || a === null) return b;
    for (const [re, fn] of RULES) { const m = re.exec(k); if (m) { try { return fn(a, b, m); } catch { return a; } } }
    return a;
  }
  /** Union of two player lists. A player on both keeps the name and avatar changed last, except that a player who
      never played on this device (such as the default "Player" of a new device) takes the backup's. */
  function mergeProfiles(mine, theirs, unplayed) {
    const stamp = (p) => num(p.updated) || num(p.created);
    const out = (mine || []).map((p) => {
      const t = (theirs || []).find((q) => q.id === p.id);
      return t && (unplayed.has(p.id) || stamp(t) > stamp(p)) ? t : p;
    });
    (theirs || []).forEach((p) => { if (!out.some((q) => q.id === p.id)) out.push(p); });
    return out;
  }

  /* ---------- import: writing ---------- */
  /** Writes a parsed backup into the store. mode 'replace' (exact copy) or 'merge' (the best of both). */
  function apply(parsed, mode) {
    const S = App.store, data = parsed.data;
    if (mode === 'replace') {
      S.keys().forEach((k) => { if (!SKIP.test(k) && !(k in data)) S.del(k); });
      Object.keys(data).forEach((k) => S.set(k, data[k]));
    } else {
      const ids = new Set((data.profiles || []).map((p) => p.id));
      const unplayed = new Set((S.get('profiles', []) || []).map((p) => p.id).filter((id) => !num((S.get('p:' + id + ':stats', null) || {}).played)));
      Object.keys(data).forEach((k) => {
        if (k === 'profilesRemoved' || k === 'activeProfile') return;
        const mine = S.get(k, undefined);
        const v = k === 'profiles' ? mergeProfiles(mine, data[k], unplayed) : mergeValue(k, mine, data[k]);
        if (JSON.stringify(v) !== JSON.stringify(mine)) S.set(k, v);
      });
      // a player removed here before comes back with the backup
      const gone = S.get('profilesRemoved', null);
      if (isObj(gone) && Object.keys(gone).some((id) => ids.has(id))) { const g = Object.assign({}, gone); ids.forEach((id) => delete g[id]); S.set('profilesRemoved', g); }
    }
    const list = S.get('profiles', []) || [];
    if (list.length && !list.some((p) => p.id === S.get('activeProfile', null))) S.set('activeProfile', list[0].id);
    try { localStorage.removeItem('playdeck-cache:best'); } catch {} // the home screen's cached record lines
  }

  /* ---------- snapshot before an import (undo) ---------- */
  const DB = self.PlaydeckDB;
  let memSnap = null;
  async function snapshot() {
    const snap = { at: Date.now(), text: text() };
    memSnap = snap;
    if (DB) await DB.set('kv', UNDO, snap).catch(() => {});
    return snap;
  }
  async function lastSnapshot() {
    if (DB) { const s = await DB.get('kv', UNDO).catch(() => null); if (s && s.text) return s; }
    return memSnap;
  }
  /** Imports a parsed backup after saving a snapshot of this device. Returns the snapshot. */
  async function importBackup(parsed, mode) {
    const snap = await snapshot();
    apply(parsed, mode === 'replace' ? 'replace' : 'merge');
    return snap;
  }
  /** Puts back the snapshot from before the last import. Returns false when there is none. */
  async function undo() {
    const s = await lastSnapshot();
    if (!s) return false;
    apply(parse(s.text), 'replace');
    memSnap = null;
    if (DB) await DB.del('kv', UNDO).catch(() => {});
    return true;
  }

  /* ---------- transfer over a transport (js/core/net.js) ---------- */
  const lost = () => new Error(T('The connection was lost. Keep both devices close together and try again.', 'De verbinding viel weg. Houd beide toestellen dicht bij elkaar en probeer het opnieuw.'));
  /** Sends a backup text. Resolves when the other device has it in full. onProgress(0..1). */
  function send(t, body, onProgress) {
    const parts = Math.max(1, Math.ceil(body.length / CHUNK));
    return new Promise((resolve, reject) => {
      let sent = 0, acked = 0, over = false;
      const finish = (fn, v) => { if (over) return; over = true; offMsg(); offClose(); fn(v); };
      const pump = () => {
        while (sent < parts && sent - acked < WINDOW) { t.send({ t: 'bk-part', i: sent, d: body.slice(sent * CHUNK, (sent + 1) * CHUNK) }); sent++; }
        if (onProgress) onProgress(acked / parts);
      };
      const offMsg = t.onMessage((m) => {
        if (!m) return;
        if (m.t === 'bk-ack') { acked = Math.max(acked, num(m.n)); pump(); }
        else if (m.t === 'bk-ok') { if (onProgress) onProgress(1); finish(resolve); }
        else if (m.t === 'bk-fail') finish(reject, fail('damaged'));
      });
      const offClose = t.onClose(() => finish(reject, lost()));
      t.send({ t: 'bk-head', n: parts, len: body.length, sum: App.hash(body) });
      pump();
    });
  }
  /** Receives a backup text sent with send(). Resolves with the text. onProgress(0..1). */
  function receive(t, onProgress) {
    return new Promise((resolve, reject) => {
      let head = null, parts = [], got = 0, over = false;
      const finish = (fn, v) => { if (over) return; over = true; offMsg(); offClose(); fn(v); };
      const offMsg = t.onMessage((m) => {
        if (!m) return;
        if (m.t === 'bk-head') {
          if (!(Number.isInteger(m.n) && m.n > 0 && m.n * CHUNK < MAX_BYTES + CHUNK)) { t.send({ t: 'bk-fail' }); finish(reject, fail('big')); return; }
          head = m; parts = new Array(m.n); got = 0;
        } else if (m.t === 'bk-part' && head && Number.isInteger(m.i) && m.i >= 0 && m.i < head.n && typeof m.d === 'string') {
          if (parts[m.i] == null) { parts[m.i] = m.d; got++; }
          if (got % 8 === 0 || got === head.n) t.send({ t: 'bk-ack', n: got });
          if (onProgress) onProgress(got / head.n);
          if (got === head.n) {
            const body = parts.join('');
            if (body.length !== head.len || App.hash(body) !== head.sum) { t.send({ t: 'bk-fail' }); finish(reject, fail('damaged')); return; }
            t.send({ t: 'bk-ok' });
            finish(resolve, body);
          }
        }
      });
      const offClose = t.onClose(() => finish(reject, lost()));
    });
  }

  App.backup = { SCHEMA, SKIP, build, text, file, fileName, parse, summary, current, mergeValue, apply, importBackup, snapshot, lastSnapshot, undo, send, receive };
})(window.App);
