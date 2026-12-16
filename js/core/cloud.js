/* Cloud: optional sign-in with an Infaris account (Infaris Auth via Guard Hosting) and syncing your progress
   between devices. Without signing in everything stays as it was: local only.

   Sign-in: our own screen (js/shell/login.js) asks Infaris Auth to email a code (/otp) and exchanges it for a
   session (/verify); a new address gets an account right away. If that is not enough (for example a second step
   with an authenticator app), the hosted login page of Infaris Auth with PKCE; back in the app with ?code=,
   which we exchange for a session. The access token (15 min) is
   refreshed with the refresh token. The session is kept in localStorage under SESSION, outside "playdeck:", so
   it is not itself synced or cleared.

   Sync: per key of App.store. Locally we track which keys changed (dirty); the server gives every change
   an increasing rev, so a device fetches "everything after rev X". Pull first (local dirty keys win),
   then push. Last writer wins per key. Automatic: shortly after every change, when the app comes back into
   view or online, and every minute while it is open. */
(function (App) {
  'use strict';
  const { store, T } = App;
  const SESSION = 'playdeck-cloud:session', STATE = 'playdeck-cloud:state', PKCE = 'playdeck-cloud:pkce', BACK = 'playdeck-cloud:back';
  const ANON = 'playdeck-cloud:anon'; // anonymous Infaris account of this device, only for online play
  /** Stays per device: language, theme, sound, vibration, active player, filter on the home screen, camera and
      what replays record (clip:cam, clip:mic, clip:sound, also per game as clip:cam:<game id>: permission is per device),
      and the content language games derive from the app language (e.g. p:<id>:g:word-board:set:lang).
      Games made with Build with AI (build:…) stay on the device too: whole HTML files with their versions are too
      large for the cloud rows. A tournament in progress and saved replays (p:<id>:replays, p:<id>:clips) belong to this device too, and so does what the
      home screen suggested and learned (p:<id>:suggest, js/shell/suggest.js): it changes on every device that shows it. */
  const LOCAL = /^(lang|theme|display|sound|haptics|activeProfile|filter|tournament|news-seen)$|^clip:(cam|mic|sound)(:[a-z0-9-]+)?$|^p:[^:]+:g:[^:]+:set:lang$|^build:|^p:[^:]+:(replays|clips|suggest)$/;
  const cfg = () => (App.config && App.config.cloud) || {};
  const key = () => (App.config && App.config.online && App.config.online.key) || '';
  const read = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  const write = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

  let session = read(SESSION, null);
  let state = read(STATE, null) || {}; // { user, rev, dirty: {key: 1}, linked, last }
  let applying = false, timer = null, running = null, again = false;
  const listeners = new Set();
  const saveState = () => write(STATE, state);
  // Progress was just migrated from the old Dutch names (js/core/legacy.js): push the new keys and remove the old ones
  if (state.linked && App.legacy.migrated.length) {
    state.dirty = state.dirty || {};
    App.legacy.migrated.forEach(([o, n]) => { if (o !== n) state.dirty[o] = 1; if (n) state.dirty[n] = 1; });
    saveState();
  }
  const emit = () => listeners.forEach((fn) => { try { fn(); } catch (e) {} });
  const syncable = (k) => !LOCAL.test(k);

  /* ---------- Infaris Auth ---------- */
  const b64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const verifier = () => b64url(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = async (v) => b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)));
  const returnUrl = () => location.origin + location.pathname;

  async function authRequest(path, body, token, method) {
    const headers = { apikey: key() };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = 'Bearer ' + token;
    const res = await App.fetch(cfg().auth.replace(/\/$/, '') + path, { method: method || 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body), cache: 'no-store' });
    const data = res.status === 204 ? null : await res.json().catch(() => null);
    if (!res.ok) { const e = new Error((data && data.error && data.error.message) || res.statusText); e.status = res.status; e.code = data && data.error && data.error.code; e.retryAfter = Number(res.headers.get('retry-after')) || 0; throw e; }
    return data;
  }
  function setSession(s) {
    session = s;
    write(SESSION, s);
    emit();
  }
  /** A valid access token, refreshed if needed; null if you are not (or no longer) signed in. */
  async function token() {
    if (!session) return null;
    if (session.expires_at - 60 > Date.now() / 1000) return session.access_token;
    const fresh = read(SESSION, null); // another tab may already have refreshed it
    if (fresh && fresh.refresh_token !== session.refresh_token && fresh.expires_at - 60 > Date.now() / 1000) { session = fresh; return session.access_token; }
    try {
      setSession(await authRequest('/token?grant_type=refresh_token', { refresh_token: session.refresh_token }));
      return session.access_token;
    } catch (e) {
      if (e.status === 400 || e.status === 401) { signedOut(); App.toast(T('You have been signed out. Sign in again to sync.', 'Je bent uitgelogd. Log opnieuw in om te synchroniseren.'), 4000); }
      throw e;
    }
  }
  function signedOut() {
    clearTimeout(timer);
    setSession(null);
    state = {};
    saveState();
    emit();
  }

  /* ---------- anonymous identity for online play ----------
     Online play (friends, rooms, daily leaderboard) uses an Infaris Auth token. Anyone who is not signed in
     gets an anonymous account for this device on the first online action: no email, just an id. */
  let anon = read(ANON, null), anonBusy = null;
  const live = (s) => s && s.expires_at - 60 > Date.now() / 1000;
  const hex = (buf) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
  /** Bot protection (ALTCHA): the number n with sha256(salt + n) == challenge, in batches so the app stays responsive. */
  async function solvePow(c) {
    const enc = new TextEncoder();
    for (let start = 0; start <= c.maxnumber; start += 500) {
      const end = Math.min(start + 499, c.maxnumber), tries = [];
      for (let n = start; n <= end; n++) tries.push(crypto.subtle.digest('SHA-256', enc.encode(c.salt + n)));
      const found = (await Promise.all(tries)).findIndex((h) => hex(h) === c.challenge);
      if (found >= 0) return btoa(JSON.stringify({ algorithm: c.algorithm, challenge: c.challenge, number: start + found, salt: c.salt, signature: c.signature }));
    }
    throw new Error('No solution for the bot check');
  }
  function setAnon(s) { anon = s; write(ANON, s); }
  async function anonToken() {
    const stored = read(ANON, null); // another tab may already have refreshed or created it
    if (live(stored)) { anon = stored; return anon.access_token; }
    if (stored) {
      try { setAnon(await authRequest('/token?grant_type=refresh_token', { refresh_token: stored.refresh_token })); return anon.access_token; }
      catch (e) { if (e.status !== 400 && e.status !== 401) throw e; setAnon(null); }
    }
    let altcha = null;
    try { altcha = await solvePow(await authRequest('/challenge', undefined, null, 'GET')); } catch (e) { if (e.status && e.status !== 404) throw e; } // 404: bot protection off
    setAnon(await authRequest('/signup/anonymous', altcha ? { altcha } : {}));
    return anon.access_token;
  }
  /** Token and user for online play: your own account if you are signed in, otherwise the anonymous one of this device. */
  async function onlineAuth() {
    if (session) {
      try { const t = await token(); if (t) return { token: t, user: session.user.id }; } catch (e) { if (session) throw e; }
    }
    if (!anonBusy) anonBusy = anonToken().finally(() => { anonBusy = null; });
    const t = await anonBusy;
    return { token: t, user: anon.user.id };
  }

  /* ---------- signing in with an emailed code, in the app itself ---------- */
  let pending = null; // { email, verifier, codeLength }
  let powNext = null;
  /** Solve the bot check ahead of time while you type your address; null if the project does not ask for it. */
  function prepareBotCheck() {
    if (!powNext) {
      powNext = authRequest('/challenge', undefined, null, 'GET').then(solvePow)
        .catch((e) => { if (e.status === 404) return null; powNext = null; throw e; });
    }
    return powNext;
  }
  /** Email a code to this address. Returns { codeLength, expiresIn }. Always the same answer, also for an unknown address. */
  async function requestCode(email) {
    const altcha = await prepareBotCheck();
    powNext = null; // a solution works once
    const v = verifier();
    const res = await authRequest('/otp', { email, flow_challenge: await challenge(v), flow_challenge_method: 'S256', language: App.baseLang, ...(altcha ? { altcha } : {}) });
    pending = { email, verifier: v, codeLength: (res && res.code_length) || 6 };
    return { codeLength: pending.codeLength, expiresIn: (res && res.expires_in) || 600 };
  }
  /** Exchange the code from the email for a session. Throws an error with code 'mfa_required' if a second step is needed. */
  async function verifyCode(code) {
    if (!pending) throw Object.assign(new Error('Request a code first'), { code: 'no_code' });
    const res = await authRequest('/verify', { email: pending.email, code, flow_verifier: pending.verifier });
    if (!res || res.mfa_required || !res.access_token) throw Object.assign(new Error('Second step needed'), { code: 'mfa_required' });
    pending = null;
    setSession(res);
    cloud.sync().catch(() => {});
    return res.user;
  }

  /** Back from the login page: exchange ?code= for a session. */
  async function handleRedirect() {
    const url = new URL(location.href);
    const code = url.searchParams.get('code'), err = url.searchParams.get('error');
    const v = sessionStorage.getItem(PKCE);
    if (!(code || err) || !v) return;
    url.searchParams.delete('code'); url.searchParams.delete('error'); url.searchParams.delete('error_description');
    const back = sessionStorage.getItem(BACK);
    sessionStorage.removeItem(PKCE); sessionStorage.removeItem(BACK);
    history.replaceState(history.state, '', url.toString());
    if (back && back !== location.hash) location.hash = back; // back to the screen where you pressed Sign in
    if (err) { App.toast(T('Signing in failed', 'Inloggen is niet gelukt')); return; }
    try {
      setSession(await authRequest('/token?grant_type=pkce', { auth_code: code, code_verifier: v }));
      App.toast(T('Signed in as ', 'Ingelogd als ') + session.user.email);
      return true;
    } catch (e) {
      App.toast(T('Signing in failed, please try again', 'Inloggen is niet gelukt, probeer het opnieuw'));
    }
  }

  /* ---------- Data API ---------- */
  async function rpc(fn, args) {
    const c = App.config.online || {}, t = await token();
    if (!t) throw new Error('signed out');
    const res = await App.fetch(c.url.replace(/\/$/, '') + '/rpc/' + fn, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: c.key, Authorization: 'Bearer ' + t },
      body: JSON.stringify(args || {}),
    }, 30000); // a push carries up to 200 keys: give a slow connection more time
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
    if (!res.ok) { const e = new Error((data && (data.message || data.error)) || res.statusText); e.status = res.status; throw e; }
    return data;
  }

  /* ---------- sync ---------- */
  store.onChange = (k) => {
    if (applying || !session || !state.linked || !syncable(k)) return;
    state.dirty = state.dirty || {};
    state.dirty[k] = 1;
    saveState();
    schedule(3000);
  };
  function schedule(ms) {
    clearTimeout(timer);
    if (session && state.linked) timer = setTimeout(() => cloud.sync().catch(() => {}), ms);
  }
  const rawValue = (k) => store.get(k, null); // also a value kept in IndexedDB (js/core/store.js)
  /** Keys that are merged instead of skipped when this device changed them too: the player list (names, avatars)
      and its tombstones. They stay dirty, so the merged version goes back up with the next push. */
  const MERGE = {
    profilesRemoved: (mine, theirs) => Object.assign({}, theirs || {}, mine || {}),
    profiles: (mine, theirs) => App.profile.merge(mine, theirs, store.get('profilesRemoved', {})),
  };
  const ORDER = (k) => (k === 'profilesRemoved' ? 0 : k === 'profiles' ? 1 : -1);
  function applyRemote(rows) {
    applying = true;
    let profilesChanged = false;
    try {
      rows.map((r) => { const c = App.legacy.convertKey(r.key, r.value); return c && { key: c[0], value: c[1] }; }).filter(Boolean)
        // rows from devices that haven't updated yet may use the old Dutch names
        .sort((a, b) => ORDER(a.key) - ORDER(b.key))
        .forEach((r) => {
          if (!syncable(r.key)) return;
          if (state.dirty && state.dirty[r.key]) {
            if (!MERGE[r.key] || r.value == null) return;
            const merged = MERGE[r.key](store.get(r.key, null), r.value);
            if (JSON.stringify(merged) !== JSON.stringify(store.get(r.key, null))) { store.set(r.key, merged); profilesChanged = true; }
            return;
          }
          if (r.key === 'profiles' || r.key === 'profilesRemoved') profilesChanged = true;
          if (r.value == null) store.del(r.key); else store.set(r.key, r.value);
        });
    } finally { applying = false; }
    return profilesChanged;
  }
  async function pull() {
    let changed = false;
    for (;;) {
      const rows = await rpc('sk_cloud_pull', { p_after: state.rev || 0 });
      if (!rows || !rows.length) break;
      applyRemote(rows);
      state.rev = rows[rows.length - 1].rev;
      saveState();
      changed = true;
      if (rows.length < 500) break;
    }
    return changed;
  }
  async function push() {
    const keys = Object.keys(state.dirty || {});
    for (let i = 0; i < keys.length; i += 200) {
      const part = keys.slice(i, i + 200);
      const items = part.map((k) => ({ k, v: rawValue(k) }));
      await rpc('sk_cloud_push', { p_items: items });
      // only tick off what has not changed again in the meantime
      items.forEach((i) => { if (JSON.stringify(rawValue(i.k)) === JSON.stringify(i.v)) delete state.dirty[i.k]; });
      saveState();
    }
  }
  /** Does this device have its own progress (more than the empty default profile)? */
  const hasLocalProgress = () => store.keys('p:').some((k) => syncable(k) && !/:online$/.test(k));
  const markAllDirty = () => { state.dirty = {}; store.keys().filter(syncable).forEach((k) => (state.dirty[k] = 1)); saveState(); };
  /** Use the cloud's progress on this device. Everything is fetched first and only then swapped in, in one go: while
      the local progress is gone the screen may redraw, and a redraw creates a default player (js/core/profile.js) that
      would be newer than yours in the cloud, win the merge and be pushed back over your own player. */
  async function replaceLocal() {
    const rows = [];
    let rev = 0;
    for (;;) {
      const part = await rpc('sk_cloud_pull', { p_after: rev });
      if (!part || !part.length) break;
      rows.push(...part);
      rev = part[part.length - 1].rev;
      if (part.length < 500) break;
    }
    applying = true;
    try { store.keys().filter(syncable).forEach((k) => store.del(k)); } finally { applying = false; }
    state.dirty = {};
    applyRemote(rows);
    state.rev = rev;
  }

  /** First time with this user on this device: choose which progress to keep. Returns the choice, or false. */
  async function link() {
    const info = await rpc('sk_cloud_info');
    const cloudHas = info && info.keys > 0;
    let choice = 'upload';
    if (cloudHas && !hasLocalProgress()) choice = 'download';
    else if (cloudHas) choice = await cloud.ask(info);
    if (!choice) { await cloud.signOut(); return false; }
    if (choice === 'download') await replaceLocal();
    else {
      if (cloudHas) await rpc('sk_cloud_reset');
      state.rev = 0;
      markAllDirty();
    }
    // only linked once the choice went through: a failed download links nothing and is asked again next time
    state.user = session.user.id;
    state.linked = true;
    saveState();
    return choice;
  }

  const cloud = {
    /** Configured (and there is a key)? Without configuration nothing of the cloud appears in the app. */
    available: () => !!(cfg().auth && key() && App.config.online && App.config.online.url),
    user: () => (session && session.user) || null,
    /** { token, user } for the Data API of online play; creates an anonymous account if needed. */
    onlineAuth,
    signedIn: () => !!session,
    status: () => ({ last: state.last || null, busy: !!running, error: state.error || null, pending: Object.keys(state.dirty || {}).length }),
    on(fn) { listeners.add(fn); return () => listeners.delete(fn); },

    /** Sign in: our own screen if the shell provides one (cloud.login), otherwise the hosted login page. */
    signIn() { return cloud.login ? cloud.login() : cloud.signInHosted(); },
    prepareBotCheck,
    requestCode,
    verifyCode,
    /** To the hosted login page of Infaris Auth (also for a new account or a second step). */
    async signInHosted() {
      if (!App.link.up()) { App.toast(T('You are offline', 'Je bent offline')); return; }
      const v = verifier();
      sessionStorage.setItem(PKCE, v);
      sessionStorage.setItem(BACK, location.hash || '');
      const url = new URL(cfg().auth.replace(/\/$/, '') + '/login');
      url.searchParams.set('redirect_to', returnUrl());
      url.searchParams.set('code_challenge', await challenge(v));
      url.searchParams.set('lang', App.baseLang); // the sign-in pages speak English and Dutch
      location.assign(url.toString());
    },
    /** Sign out: your progress stays on this device. */
    async signOut() {
      const t = session && session.access_token;
      if (t && session.expires_at > Date.now() / 1000) authRequest('/logout?scope=local', undefined, t).catch(() => {});
      signedOut();
    },
    /** Pull and push. Concurrent calls wait for each other. */
    async sync() {
      if (!session || !App.link.up()) return;
      if (running) { again = true; return running; }
      clearTimeout(timer);
      running = (async () => {
        emit();
        try {
          let changed = false;
          if (!state.linked || state.user !== session.user.id) {
            state = { dirty: {} };
            const choice = await link();
            if (!choice) return;
            changed = choice === 'download';
          }
          changed = (await pull()) || changed;
          await push();
          state.last = Date.now();
          state.error = null;
          saveState();
          if (changed && App.shell) (App.shell.refresh || App.shell.render || (() => {}))();
          if (changed && App.online) App.online.catchUp();
        } catch (e) {
          state.error = e.message;
          saveState();
          throw e;
        } finally {
          running = null;
          emit();
          if (again) { again = false; schedule(500); }
        }
      })();
      return running;
    },
    /** Delete everything of this account from the cloud and sign out; this device keeps its progress. */
    async deleteCloudData() {
      await rpc('sk_cloud_reset');
      await cloud.signOut();
    },
    /** Choice dialog; the shell provides it (js/shell/settings.js). Returns 'download', 'upload' or null. */
    ask: async () => 'download',
  };
  App.cloud = cloud;

  /* ---------- start ---------- */
  if (cloud.available()) {
    const start = async () => {
      await handleRedirect();
      if (session) cloud.sync().catch(() => {});
    };
    (App.ready ? App.ready : Promise.resolve()).then(start);
    window.addEventListener('online', () => { emit(); cloud.sync().catch(() => {}); });
    window.addEventListener('offline', emit);
    // Realtime: a change from another device (sk_cloud, RLS: only your own rows) pulls right away
    let signal = null, signalUser = null;
    const listenCloud = () => {
      const u = session && state.linked && session.user && session.user.id;
      if (u === signalUser) return;
      if (signal) signal.close();
      signal = null; signalUser = u;
      if (u && App.realtime) signal = App.realtime.listen('pd:cloud:' + u, [{ table: 'sk_cloud', filter: 'user_id=eq.' + u }], () => schedule(800));
    };
    cloud.on(listenCloud);
    // automatic sync: while the app is open, fetch changes from your other devices every minute
    // (with Realtime every five minutes, as a safety net)
    let ticks = 0;
    setInterval(() => {
      ticks++;
      if (signal && signal.live() && ticks % 5) return;
      if (session && state.linked && !document.hidden) cloud.sync().catch(() => {});
    }, 60000);
    document.addEventListener('visibilitychange', () => {
      if (!session || !state.linked) return;
      if (document.hidden) { if (Object.keys(state.dirty || {}).length) cloud.sync().catch(() => {}); }
      else cloud.sync().catch(() => {});
    });
    // another tab signed in or out
    window.addEventListener('storage', (e) => {
      if (e.key === SESSION) { session = read(SESSION, null); emit(); }
      if (e.key === STATE) state = read(STATE, null) || {};
    });
  }
})(window.App);
