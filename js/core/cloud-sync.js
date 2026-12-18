/* The cloud sync itself, loaded by js/core/cloud.js the first time a signed-in player syncs (not at startup: without
   an account nobody pays for it). App.cloudEngine(ctx) → { pull, push, link, upgrade }; ctx gives the shared state
   of js/core/cloud.js (state, rpc, sources, ...).

   - Large values: a cloud row holds less than 64 kB. A value that is larger goes up in parts (PART_KEY rows, pushed in
     the same call before the key itself, which then holds { '~parts': n, len }) and is put back together on pull.
     The parts are named build:~part:… so devices that have not updated yet ignore them.
   - Sources: data outside App.store (IndexedDB) joins through App.cloud.source({ test, get, set, keys }) and reports
     its changes with App.cloud.touch(key): the HTML of Build with AI games here (build:h:<id>:<n>), community games
     in js/shell/packs.js (pack:<id>, packdata:<id>). App.cloud.onRemote(fn) hears which keys came in. */
(function (App) {
  'use strict';
  App.cloudEngine = (ctx) => {
    const { store, rpc, syncable, sources, remoteListeners } = ctx;
    /** Synced since scope 2 (before that they stayed per device): a device that was already linked sends them up once. */
    const SCOPE = 2;
    const WIDER = /^(lang|theme|display|sound|haptics|filter|tournament|news-seen)$|^p:[^:]+:g:[^:]+:set:lang$|^build:|^pack(data)?:/;
    /** On "use the cloud's progress" these are not wiped first: a setting the cloud doesn't have yet stays, and games you
        made or installed here are added to those in the cloud instead of being lost. */
    const KEEP = /^(lang|theme|display|sound|haptics|filter|news-seen)$|^build:|^pack(data)?:/;
    /* ---------- large values in parts ---------- */
    const LIMIT = 60000, PART = 20000; // bytes per row (the server allows < 65536); UTF-16 units per part (≤ 3 bytes each)
    const PART_KEY = /^build:~part:(\d+):(.+)$/;
    const partKey = (k, i) => 'build:~part:' + i + ':' + k;
    const isManifest = (v) => !!v && typeof v === 'object' && !Array.isArray(v) && typeof v['~parts'] === 'number';
    const utf8 = (s) => new TextEncoder().encode(s).length;
    const sourceOf = (k) => sources.find((s) => s.test(k)) || null;
    /** Write to App.store without it counting as a change of this device. */
    const quiet = (fn) => { ctx.setApplying(true); try { fn(); } finally { ctx.setApplying(false); } };

    /** The value of a key, also from a source (IndexedDB) and a value spilled there by js/core/store.js. A source that
        cannot be read throws: better no push than pushing "deleted". */
    async function currentValue(k) {
      const s = sourceOf(k);
      if (!s) return store.get(k, null);
      const v = await s.get(k);
      return v === undefined ? null : v;
    }
    async function allKeys() {
      const out = new Set(store.keys().filter(syncable));
      for (const s of sources) {
        try { (await s.keys()).forEach((k) => { if (syncable(k)) out.add(k); }); } catch (e) { console.error('[Playdeck] cloud: a source could not be listed', e); }
      }
      return [...out];
    }
    /* Build with AI: the HTML of every version is in IndexedDB (pdbuild:<id>:<n>, js/builder/api.js), or in App.store
       under build:h:<id>:<n> where IndexedDB is missing. In the cloud it is build:h:<id>:<n> either way. */
    const DB = self.PlaydeckDB;
    const HTML = /^build:h:([^:]+):([^:]+)$/;
    const htmlKey = (k) => { const m = HTML.exec(k); return 'pdbuild:' + m[1] + ':' + m[2]; };
    sources.push({
      test: (k) => HTML.test(k),
      async get(k) {
        let v = null;
        if (DB) try { v = await DB.get('kv', htmlKey(k)); } catch (e) { v = null; }
        return v != null ? v : store.get(k, null);
      },
      async set(k, v) {
        if (v == null) {
          if (DB) await DB.del('kv', htmlKey(k)).catch(() => {});
          quiet(() => store.del(k));
          return;
        }
        if (DB) try { await DB.set('kv', htmlKey(k), v); quiet(() => store.del(k)); return; } catch (e) { /* fall back */ }
        quiet(() => store.set(k, v));
      },
      async keys() {
        const out = store.keys('build:h:');
        if (DB) (await DB.all('kv')).forEach(([key]) => { const m = /^pdbuild:([^:]+):([^:]+)$/.exec(key); if (m) out.push('build:h:' + m[1] + ':' + m[2]); });
        return out;
      },
    });
    /** After games of Build with AI came in: the list (build:index) has every project there is, newest first. The list
        is one key that two devices may both change, so it is rebuilt from the projects instead of trusted. */
    function rebuildBuildIndex() {
      const idx = store.get('build:index', []);
      const ids = store.keys('build:p:').map((k) => k.slice(8));
      const byId = new Map((Array.isArray(idx) ? idx : []).filter((x) => x && ids.includes(x.id)).map((x) => [x.id, x]));
      ids.forEach((id) => {
        const p = store.get('build:p:' + id, null);
        if (!p || typeof p !== 'object') return;
        const cur = byId.get(id);
        if (cur && (cur.updated || 0) >= (p.updated || 0)) return;
        const vs = Array.isArray(p.versions) ? p.versions : [];
        byId.set(id, { id, title: p.title, created: p.created, updated: p.updated, v: vs.length ? vs[vs.length - 1].n : 0, best: p.best == null ? null : p.best, shelf: p.shelf ? { at: p.shelf.at, icon: p.shelf.icon || null } : null, art: p.art || null });
      });
      const list = [...byId.values()].sort((a, b) => (b.updated || 0) - (a.updated || 0));
      if (JSON.stringify(list) !== JSON.stringify(idx)) store.set('build:index', list); // a real change: goes up again
    }

    /* ---------- large values ---------- */
    /** The rows for one key: the value itself, or its parts and then the key with { '~parts': n }; plus null for parts
        an earlier, larger value left behind. */
    function encode(k, v) {
      const items = [];
      let n = 0;
      if (v != null) {
        const text = JSON.stringify(v);
        if (text.length * 3 > LIMIT && utf8(text) > LIMIT) {
          for (let o = 0; o < text.length; n++) {
            let end = Math.min(o + PART, text.length);
            const c = text.charCodeAt(end - 1);
            if (end < text.length && c >= 0xd800 && c <= 0xdbff) end--; // never split a character in two
            items.push({ k: partKey(k, n), v: text.slice(o, end) });
            o = end;
          }
        }
      }
      for (let i = n; i < ((ctx.state.parts && ctx.state.parts[k]) || 0); i++) items.push({ k: partKey(k, i), v: null });
      items.push({ k, v: n ? { '~parts': n, len: JSON.stringify(v).length } : v }); // len: a check when put together
      return { items, n };
    }
    /** Rows from the cloud → rows with whole values. Parts wait in buf (one Map for a whole pull) until their key comes;
        a key whose parts are not there is listed in missing. */
    function assemble(rows, buf, missing) {
      const out = [];
      ctx.state.parts = ctx.state.parts || {};
      for (const r of rows) {
        const m = PART_KEY.exec(r.key);
        if (m) {
          if (typeof r.value !== 'string') continue;
          let b = buf.get(m[2]);
          if (!b) buf.set(m[2], (b = { parts: [], rev: r.rev }));
          b.parts[+m[1]] = r.value;
          continue;
        }
        const b = buf.get(r.key);
        buf.delete(r.key);
        if (isManifest(r.value)) {
          const n = r.value['~parts'];
          ctx.state.parts[r.key] = n;
          const parts = b ? b.parts.slice(0, n) : [];
          const text = parts.length === n && parts.every((p) => typeof p === 'string') ? parts.join('') : null;
          let value;
          try { value = text != null && text.length === r.value.len ? JSON.parse(text) : undefined; } catch (e) { value = undefined; }
          if (value === undefined) { if (missing) missing.add(r.key); continue; }
          out.push({ key: r.key, value, rev: r.rev });
          continue;
        }
        delete ctx.state.parts[r.key];
        out.push(r);
      }
      return out;
    }
    /** Everything in the cloud, from the start, put together. */
    async function pullAll() {
      const rows = [], buf = new Map();
      let rev = 0;
      for (;;) {
        const part = await rpc('sk_cloud_pull', { p_after: rev });
        if (!part || !part.length) break;
        rows.push(...assemble(part, buf));
        rev = part[part.length - 1].rev;
        if (part.length < 500) break;
      }
      return { rows, rev };
    }

    /** Keys that are merged instead of skipped when this device changed them too: the player list (names, avatars)
        and its tombstones. They stay dirty, so the merged version goes back up with the next push. */
    const MERGE = {
      profilesRemoved: (mine, theirs) => Object.assign({}, theirs || {}, mine || {}),
      profiles: (mine, theirs) => App.profile.merge(mine, theirs, store.get('profilesRemoved', {})),
    };
    const ORDER = (k) => (k === 'profilesRemoved' ? 0 : k === 'profiles' ? 1 : -1);
    /** Apply rows from the cloud. Returns the keys that changed here. */
    async function applyRemote(rows) {
      const changed = [], later = [];
      ctx.setApplying(true);
      try {
        rows.map((r) => { const c = App.legacy.convertKey(r.key, r.value); return c && { key: c[0], value: c[1] }; }).filter(Boolean)
          // rows from devices that haven't updated yet may use the old Dutch names
          .sort((a, b) => ORDER(a.key) - ORDER(b.key))
          .forEach((r) => {
            if (!syncable(r.key)) return;
            if (ctx.state.dirty && ctx.state.dirty[r.key]) {
              if (!MERGE[r.key] || r.value == null) return;
              const merged = MERGE[r.key](store.get(r.key, null), r.value);
              if (JSON.stringify(merged) !== JSON.stringify(store.get(r.key, null))) { store.set(r.key, merged); changed.push(r.key); }
              return;
            }
            if (sourceOf(r.key)) { later.push(r); return; }
            if (r.value == null) store.del(r.key); else store.set(r.key, r.value);
            changed.push(r.key);
          });
      } finally { ctx.setApplying(false); }
      for (const r of later) {
        try { await sourceOf(r.key).set(r.key, r.value); changed.push(r.key); } catch (e) { console.error('[Playdeck] cloud: could not store ' + r.key, e); }
      }
      if (changed.some((k) => k.startsWith('build:'))) rebuildBuildIndex();
      if (changed.includes('theme') && App.shell && App.shell.theme) App.shell.theme.apply();
      if (changed.includes('display') && App.display && App.display.reload) App.display.reload();
      if (changed.length) remoteListeners.forEach((fn) => { try { fn(changed); } catch (e) { console.error(e); } });
      return changed;
    }
    async function pull() {
      let changed = [];
      const buf = new Map(), missing = new Set();
      let after = ctx.state.rev || 0;
      for (;;) {
        const rows = await rpc('sk_cloud_pull', { p_after: after });
        if (!rows || !rows.length) break;
        changed = changed.concat(await applyRemote(assemble(rows, buf, missing)));
        after = rows[rows.length - 1].rev;
        // parts still waiting for their key (on the next page) are fetched again if this pull breaks off here
        const waiting = [...buf.values()].map((b) => b.rev);
        ctx.state.rev = waiting.length ? Math.max(ctx.state.rev || 0, Math.min(...waiting) - 1) : after;
        ctx.saveState();
        if (rows.length < 500) break;
      }
      ctx.state.rev = Math.max(ctx.state.rev || 0, after);
      if (missing.size) { // a key came without its parts: fetch those from the start
        const { rows } = await pullAll();
        changed = changed.concat(await applyRemote(rows.filter((r) => missing.has(r.key))));
      }
      ctx.saveState();
      return changed.length > 0;
    }
    async function push() {
      const keys = Object.keys(ctx.state.dirty || {});
      const MAX_ITEMS = 200, MAX_SIZE = 2e6; // per call; the rows of one key always go together
      let batch = [], size = 0;
      const send = async () => {
        if (!batch.length) return;
        const part = batch;
        batch = []; size = 0;
        await rpc('sk_cloud_push', { p_items: part.flatMap((g) => g.items) });
        ctx.state.parts = ctx.state.parts || {};
        for (const g of part) {
          if (g.n) ctx.state.parts[g.k] = g.n; else delete ctx.state.parts[g.k];
          // only tick off what has not changed again in the meantime
          let now;
          try { now = JSON.stringify(await currentValue(g.k)); } catch (e) { continue; }
          if (now === g.text) delete ctx.state.dirty[g.k];
        }
        ctx.saveState();
      };
      for (const k of keys) {
        const v = await currentValue(k);
        const g = Object.assign({ k, text: JSON.stringify(v) }, encode(k, v));
        const s = g.items.reduce((n, i) => n + (typeof i.v === 'string' ? i.v.length : 50), 0);
        if (batch.length && (batch.reduce((n, x) => n + x.items.length, 0) + g.items.length > MAX_ITEMS || size + s > MAX_SIZE)) await send();
        batch.push(g);
        size += s;
      }
      await send();
    }
    /** Does this device have its own progress (more than the empty default profile)? */
    const hasLocalProgress = () => store.keys('p:').some((k) => syncable(k) && !/:online$/.test(k));
    const markDirty = (keys) => { ctx.state.dirty = ctx.state.dirty || {}; keys.forEach((k) => (ctx.state.dirty[k] = 1)); ctx.saveState(); };
    const markAllDirty = async () => { ctx.state.dirty = {}; markDirty(await allKeys()); };
    /** Use the cloud's progress on this device. Everything is fetched first and only then swapped in, in one go: while
        the local progress is gone the screen may redraw, and a redraw creates a default player (js/core/profile.js) that
        would be newer than yours in the cloud, win the merge and be pushed back over your own player.
        Settings the cloud doesn't have and games made or installed here (KEEP) stay, and go up. */
    async function replaceLocal() {
      const { rows, rev } = await pullAll();
      const inCloud = new Set(rows.filter((r) => r.value != null).map((r) => (App.legacy.convertKey(r.key, r.value) || [r.key])[0]));
      const kept = (await allKeys()).filter((k) => KEEP.test(k) && !inCloud.has(k));
      quiet(() => store.keys().filter((k) => syncable(k) && !KEEP.test(k)).forEach((k) => store.del(k)));
      ctx.state.dirty = {};
      await applyRemote(rows);
      markDirty(kept);
      ctx.state.rev = rev;
    }

    /** First time with this user on this device: choose which progress to keep. Returns the choice, or false. */
    async function link() {
      const info = await rpc('sk_cloud_info');
      const cloudHas = info && info.keys > 0;
      let choice = 'upload';
      if (cloudHas && !hasLocalProgress()) choice = 'download';
      else if (cloudHas) choice = await ctx.ask(info);
      if (!choice) { await ctx.signOut(); return false; }
      if (choice === 'download') await replaceLocal();
      else {
        if (cloudHas) await rpc('sk_cloud_reset');
        ctx.state.rev = 0;
        ctx.state.parts = {};
        await markAllDirty();
      }
      // only linked once the choice went through: a failed download links nothing and is asked again next time
      ctx.state.user = ctx.session().user.id;
      ctx.state.linked = true;
      ctx.state.scope = SCOPE;
      ctx.saveState();
      return choice;
    }

    /** Linked before settings, Build with AI and community games went along: send this device's up once. */
    async function upgrade() {
      if ((ctx.state.scope || 1) >= SCOPE) return;
      markDirty((await allKeys()).filter((k) => WIDER.test(k)));
      ctx.state.scope = SCOPE;
      ctx.saveState();
    }
    return { pull, push, link, upgrade };
  };
})(window.App);
