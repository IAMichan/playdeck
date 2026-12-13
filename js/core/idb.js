/* IndexedDB: storage that is much larger than localStorage (gigabytes instead of about 5 MB) and that the service worker
   can read too. Used by js/core/store.js (values that no longer fit in localStorage) and by the outbox of At your pace
   (js/shell/turns.js, sw.js: moves the service worker sends in the background). Works in the page and, through
   importScripts, in the service worker: it only uses `self`. Every call returns a Promise and rejects when IndexedDB
   is not available (some private modes), so callers keep a fallback.
     PlaydeckDB.get(store, key) · set(store, key, value) · del(store, key) · all(store) → [[key, value], ...]
   Stores: 'kv' (key → value), 'outbox' (key → move record) and 'clips' (id → recorded round, js/core/clip.js). */
(function (G) {
  'use strict';
  const NAME = 'playdeck', VERSION = 2, STORES = ['kv', 'outbox', 'clips'];
  let opening = null;

  function open() {
    if (!G.indexedDB) return Promise.reject(new Error('no IndexedDB'));
    if (opening) return opening;
    opening = new Promise((resolve, reject) => {
      let req;
      try { req = G.indexedDB.open(NAME, VERSION); } catch (e) { reject(e); return; }
      req.onupgradeneeded = () => { STORES.forEach((s) => { if (!req.result.objectStoreNames.contains(s)) req.result.createObjectStore(s); }); };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => { db.close(); opening = null; }; // a newer version of the app wants to upgrade
        resolve(db);
      };
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(new Error('IndexedDB blocked'));
    }).catch((e) => { opening = null; throw e; });
    return opening;
  }

  /** One transaction; fn(objectStore) may return a request whose result becomes the answer. */
  function run(store, mode, fn) {
    return open().then((db) => new Promise((resolve, reject) => {
      const t = db.transaction(store, mode);
      const req = fn(t.objectStore(store));
      t.oncomplete = () => resolve(req ? req.result : undefined);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error || new Error('aborted'));
    }));
  }

  G.PlaydeckDB = {
    get: (store, key) => run(store, 'readonly', (s) => s.get(key)),
    set: (store, key, value) => run(store, 'readwrite', (s) => s.put(value, key)),
    del: (store, key) => run(store, 'readwrite', (s) => s.delete(key)),
    all: (store) => run(store, 'readonly', (s) => {
      const out = [];
      const req = s.openCursor();
      req.onsuccess = () => { const c = req.result; if (c) { out.push([c.key, c.value]); c.continue(); } };
      return { get result() { return out; } };
    }),
  };
})(self);
