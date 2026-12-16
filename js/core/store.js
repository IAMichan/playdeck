/* Storage: everything under the prefix "playdeck:" (data under the old prefix is migrated by js/core/legacy.js).
   Every change goes through App.store.onChange(key), so the cloud sync (js/core/cloud.js) knows what changed.

   Two layers, one synchronous API:
   - localStorage: fast and synchronous, but only about 5 MB per site. Everything goes here first.
   - IndexedDB (js/core/idb.js): gigabytes. A value that no longer fits in localStorage moves there ("spilled") instead
     of getting lost. Which keys live there is kept in localStorage (SPILL, a short list), and their values are read
     into memory at startup: App.store.ready resolves once that is done, and the app starts after it (js/core/loader.js).
     So get() stays synchronous everywhere. A spilled value moves back to localStorage when it fits again.
     When localStorage is so full that even that list can't be saved, IndexedDB itself is the truth: it is read in the
     background at every start, and a value found there is added (unless the key got a newer value meanwhile). */
(function (App) {
  'use strict';
  const P = App.legacy.PREFIX;
  const SPILL = 'playdeck-spill';
  const DB = self.indexedDB && self.PlaydeckDB; // none in some private modes: then a full localStorage is just full
  const changed = (k) => { if (App.store.onChange) try { App.store.onChange(k); } catch (e) {} };
  const isQuota = (e) => !!e && /quota/i.test(e.name + ' ' + e.message);

  /** Both layers full (or no IndexedDB): say so once, instead of silently losing progress. */
  let warned = false;
  const full = (e) => {
    App.store.full = true;
    console.error('[Playdeck] storage is full', e);
    if (warned) return;
    warned = true;
    setTimeout(() => App.toast && App.toast(App.T('The storage on this device is full: new progress can\'t be saved. Delete a player you no longer use (Profile) or free up space on the device.', 'De opslag op dit toestel is vol: nieuwe voortgang kan niet bewaard worden. Verwijder een speler die je niet meer gebruikt (Profiel) of maak ruimte vrij op het toestel.'), 8000), 0);
  };

  /* ---------- spilled values (IndexedDB) ---------- */
  let spillKeys;
  try { spillKeys = new Set(JSON.parse(localStorage.getItem(SPILL)) || []); } catch (e) { spillKeys = new Set(); }
  const spilled = new Map(); // key → JSON text, read at startup
  const saveSpillKeys = () => { try { if (spillKeys.size) localStorage.setItem(SPILL, JSON.stringify([...spillKeys])); else localStorage.removeItem(SPILL); } catch (e) { /* the list is small; if even that fails, full() has warned */ } };
  const listed = new Set(spillKeys); // what the list knew at startup: only these hold the start back
  const readAll = !DB ? Promise.resolve() : DB.all('kv').then((rows) => {
    const found = new Set();
    rows.forEach(([key, v]) => {
      if (typeof key !== 'string' || !key.startsWith(P) || typeof v !== 'string') return;
      const k = key.slice(P.length);
      found.add(k);
      if (spilled.has(k)) return; // spilled again since the start: that value is newer
      if (!listed.has(k) && localStorage.getItem(P + k) != null) { DB.del('kv', key).catch(() => {}); return; } // stale copy
      spilled.set(k, v);
      spillKeys.add(k);
    });
    listed.forEach((k) => { if (!found.has(k) && !spilled.has(k)) spillKeys.delete(k); });
    saveSpillKeys();
  }).catch((e) => console.error('[Playdeck] could not read the spilled storage', e));
  const ready = !listed.size ? Promise.resolve() : Promise.race([readAll, new Promise((resolve) => setTimeout(resolve, 2000))]); // never hold the app back for long

  function spill(k, text) {
    if (!DB) return false;
    spilled.set(k, text);
    spillKeys.add(k);
    try { localStorage.removeItem(P + k); } catch (e) {} // first: frees the old value's space for the list
    saveSpillKeys();
    DB.set('kv', P + k, text).catch((e) => { full(e); });
    return true;
  }
  function unspill(k) {
    if (!spillKeys.has(k)) return;
    spillKeys.delete(k);
    spilled.delete(k);
    saveSpillKeys();
    if (DB) DB.del('kv', P + k).catch(() => {});
  }

  /* ---------- per-turn read cache (eliminates redundant localStorage IPC + primitive JSON.parse) ----------
     Cleared automatically on the next microtask and immediately on writes, so external storage changes (tests,
     other tabs) are always visible on the next tick. Objects/arrays are still parsed fresh so callers can mutate them. */
  const rawCache = new Map();
  const primCache = new Map();
  let flushQueued = false;
  function clearReadCache() { flushQueued = false; rawCache.clear(); primCache.clear(); }
  function scheduleClear() { if (!flushQueued) { flushQueued = true; queueMicrotask(clearReadCache); } }
  function readRaw(k) {
    if (spilled.has(k)) return spilled.get(k);
    if (rawCache.has(k)) return rawCache.get(k);
    const v = localStorage.getItem(P + k);
    rawCache.set(k, v);
    scheduleClear();
    return v;
  }

  App.store = {
    PREFIX: P,
    onChange: null,
    full: false,
    /** Resolves when the values kept in IndexedDB have been read (see above). */
    ready,
    get(k, d) {
      if (primCache.has(k)) return primCache.get(k);
      try {
        const v = readRaw(k);
        if (v == null) return d;
        const parsed = JSON.parse(v);
        if (parsed === null || typeof parsed !== 'object') {
          primCache.set(k, parsed);
          scheduleClear();
        }
        return parsed;
      } catch (e) {
        return d;
      }
    },
    set(k, v) {
      const text = JSON.stringify(v);
      try {
        localStorage.setItem(P + k, text);
        unspill(k); // fits again: back to the fast layer
      } catch (e) {
        if (!isQuota(e) || !spill(k, text)) {
          if (isQuota(e)) full(e);
          return; // nothing changed: don't sync an old value as if it were new
        }
      }
      rawCache.set(k, text);
      if (v === null || typeof v !== 'object') primCache.set(k, v); else primCache.delete(k);
      scheduleClear();
      changed(k);
    },
    del(k) {
      try {
        localStorage.removeItem(P + k);
      } catch (e) {}
      unspill(k);
      rawCache.delete(k);
      primCache.delete(k);
      changed(k);
    },
    /** All keys (without prefix), optionally only those with a given start. */
    keys(start) {
      let out = [];
      try {
        out = Object.keys(localStorage).filter((k) => k.startsWith(P + (start || ''))).map((k) => k.slice(P.length));
      } catch (e) {}
      spillKeys.forEach((k) => { if (k.startsWith(start || '') && !out.includes(k)) out.push(k); });
      return out;
    },
    /** Is this key kept in IndexedDB (because localStorage was full)? */
    spilled: (k) => spillKeys.has(k),
    clearAll() {
      App.store.keys().forEach((k) => App.store.del(k));
    },
  };
})(window.App);
