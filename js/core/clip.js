/* Clips: a replay of every game that is not a board game. Board games replay from their seed and moves
   (js/core/turnbased.js, App.replays); every other game is free-form code in mount(), so the shell records what the
   player saw instead:
   - the game's stage as HTML, every time it changes (a MutationObserver, at most CLIP_FPS times a second), with the
     values of fields filled in and small canvases as pictures;
   - the largest canvas (the playing field of an arcade game) as a video (canvas.captureStream + MediaRecorder); where
     that is not available, as a picture in every snapshot, a few times a second.
   Started by js/shell/view.js for every round, kept when the round ends with ctx.finish(), thrown away otherwise.
   The HTML (gzipped where the browser can) and the videos go to IndexedDB (store 'clips', js/core/idb.js); the list
   (App.clips.list(), the last CLIP_GAME per game and CLIP_ALL in total, per profile) stays on this device and is not
   synced (js/core/cloud.js). js/shell/replay.js plays a clip back (#/replay/clip/<id>).
   A game turns it off with `replay: false` in App.register. */
(function (App) {
  'use strict';
  const CLIP_GAME = 5, CLIP_ALL = 20;
  const GAP = 100; // ms between two snapshots at most (10 a second)
  const PIC_GAP = 250; // ms between pictures of a canvas that has no video
  const MAX_TIME = 20 * 60 * 1000; // a round longer than 20 minutes keeps its first 20
  const MAX_HTML = 40e6, MAX_VIDEO = 60e6, MAX_TOTAL = 250e6; // characters of HTML per clip; bytes of video per clip; bytes of all clips
  const AFTER = 1200; // ms recorded after finish(), so the last move and its animation are in it
  const DB = () => self.PlaydeckDB;
  const saving = {}; // id → Promise of a save still running

  const newId = () => Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
  const list = () => App.profile.get('clips', []);
  const videoType = () => {
    if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) return null;
    return ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4;codecs=avc1', 'video/mp4'].find((t) => MediaRecorder.isTypeSupported(t)) || null;
  };

  /** Whether this round is recorded. */
  function wanted(game, session) {
    if (game.replay === false || (App.turnbased && App.turnbased.def && App.turnbased.def(game.id))) return false;
    if (!session || session.sandbox || session.tutorial || session.probe || /^(replay|tv)$/.test(session.mode)) return false;
    return !!(self.PlaydeckDB && typeof MutationObserver !== 'undefined' && typeof indexedDB !== 'undefined');
  }

  /** Starts recording stage. Returns { finish(o) → id, stop() }, or null when this round isn't recorded. */
  function start(game, stage, session) {
    if (!wanted(game, session)) return null;
    const t0 = performance.now();
    let hiddenAt = document.hidden ? t0 : null, hiddenFor = 0;
    const now = () => Math.round((hiddenAt != null ? hiddenAt : performance.now()) - t0 - hiddenFor);
    const frames = []; // [ms, html]
    let last = null, chars = 0, timer = null, lastAt = -1e9, done = false, finished = null, cut = false;
    const vtype = videoType();
    const segs = []; // video segments: { t0, t1, type, chunks, bytes, rec, canvas }
    let seg = null, videoBytes = 0, videoOff = !vtype;
    const pics = new WeakMap(); // canvas → { at, src }

    /** The canvas that is the playing field: the largest one on screen, if it is big enough. */
    function mainCanvas() {
      let best = null, area = 120 * 120;
      stage.querySelectorAll('canvas').forEach((c) => {
        const a = c.clientWidth * c.clientHeight;
        if (a >= area) { best = c; area = a; }
      });
      return best;
    }
    function endSeg() {
      if (!seg) return;
      seg.t1 = now();
      try { if (seg.rec.state !== 'inactive') seg.rec.stop(); } catch (_e) { /* already stopped */ }
      seg = null;
    }
    function videoFor(canvas) {
      if (videoOff) return null;
      if (seg && seg.canvas === canvas && canvas.isConnected) return seg;
      endSeg();
      if (!canvas || typeof canvas.captureStream !== 'function') return null;
      try {
        const stream = canvas.captureStream(30);
        const rec = new MediaRecorder(stream, { mimeType: vtype, videoBitsPerSecond: 1200000 });
        const s = { t0: now(), t1: null, type: rec.mimeType || vtype, chunks: [], bytes: 0, rec, canvas, stopped: null };
        s.stopped = new Promise((resolve) => { rec.onstop = resolve; rec.onerror = resolve; });
        rec.ondataavailable = (e) => {
          if (!e.data || !e.data.size) return;
          s.chunks.push(e.data);
          s.bytes += e.data.size;
          videoBytes += e.data.size;
          if (videoBytes > MAX_VIDEO) { videoOff = true; if (seg === s) endSeg(); }
        };
        rec.start(1000);
        if (hiddenAt != null) rec.pause();
        segs.push(s);
        seg = s;
        return s;
      } catch (_e) {
        videoOff = true; // a browser that can't record a canvas: pictures instead
        return null;
      }
    }
    /** A canvas as a small picture (at most PIC_GAP old). */
    function picture(c, at) {
      const p = pics.get(c);
      if (p && at - p.at < PIC_GAP) return p.src;
      let src = '';
      try {
        const w = Math.min(c.width, 480), hgt = Math.round((c.height * w) / (c.width || 1));
        if (w > 0 && hgt > 0) {
          const k = document.createElement('canvas');
          k.width = w; k.height = hgt;
          k.getContext('2d').drawImage(c, 0, 0, w, hgt);
          src = k.toDataURL('image/jpeg', 0.6);
        }
      } catch (_e) { src = ''; } // a tainted canvas
      pics.set(c, { at, src });
      return src;
    }

    /** The stage as HTML, with field values, canvases and the video placeholder filled in. */
    function serialize(at) {
      const fix = stage.querySelectorAll('canvas,input,textarea,select');
      if (!fix.length) return stage.innerHTML;
      const main = mainCanvas();
      const v = main ? videoFor(main) : (endSeg(), null);
      const clone = stage.cloneNode(true);
      const copies = clone.querySelectorAll('canvas,input,textarea,select');
      fix.forEach((el, k) => {
        const c = copies[k];
        if (!c) return;
        const tag = el.tagName;
        if (tag === 'CANVAS') {
          if (el === main && v) {
            c.setAttribute('data-clip-v', String(segs.indexOf(v)));
            c.setAttribute('data-clip-w', String(el.clientWidth));
            c.setAttribute('data-clip-h', String(el.clientHeight));
            return;
          }
          const src = picture(el, at);
          const img = document.createElement('img');
          for (const a of el.attributes) if (a.name !== 'width' && a.name !== 'height') img.setAttribute(a.name, a.value);
          img.setAttribute('data-clip-c', '');
          img.setAttribute('alt', '');
          if (src) img.setAttribute('src', src);
          if (!el.style.width) img.style.width = el.clientWidth + 'px';
          if (!el.style.height) img.style.height = el.clientHeight + 'px';
          c.replaceWith(img);
        } else if (tag === 'INPUT') {
          if (el.type === 'checkbox' || el.type === 'radio') { if (el.checked) c.setAttribute('checked', ''); else c.removeAttribute('checked'); }
          else if (el.type !== 'password' && el.type !== 'file') c.setAttribute('value', el.value);
        } else if (tag === 'TEXTAREA') c.textContent = el.value;
        else if (tag === 'SELECT') [...c.options].forEach((o, i) => { if (el.options[i] && el.options[i].selected) o.setAttribute('selected', ''); else o.removeAttribute('selected'); });
      });
      return clone.innerHTML;
    }

    function snap() {
      timer = null;
      if (done || hiddenAt != null) return;
      const at = now();
      if (at > MAX_TIME || chars > MAX_HTML) { cut = true; stopRecording(); return; }
      lastAt = at;
      let html;
      try { html = serialize(at); } catch (e) { console.warn('[Playdeck] clip', e); return; }
      if (html === last) return;
      last = html;
      chars += html.length;
      frames.push([at, html]);
    }
    function soon() {
      if (timer || done) return;
      timer = setTimeout(snap, Math.max(0, GAP - (now() - lastAt)));
    }
    const obs = new MutationObserver(soon);
    obs.observe(stage, { subtree: true, childList: true, attributes: true, characterData: true });
    // canvases don't change the DOM: look at them a few times a second (their pictures, or a new playing field)
    const tick = setInterval(() => { if (stage.querySelector('canvas')) soon(); }, PIC_GAP);
    const vis = () => {
      if (document.hidden && hiddenAt == null) {
        snap();
        hiddenAt = performance.now();
        if (seg) try { seg.rec.pause(); } catch (_e) { /* not recording */ }
      } else if (!document.hidden && hiddenAt != null) {
        hiddenFor += performance.now() - hiddenAt;
        hiddenAt = null;
        if (seg) try { seg.rec.resume(); } catch (_e) { /* not recording */ }
        soon();
      }
    };
    document.addEventListener('visibilitychange', vis);
    let after = null;

    function stopRecording() {
      if (done) return;
      if (!cut) snap();
      done = true;
      obs.disconnect();
      clearInterval(tick);
      clearTimeout(timer);
      clearTimeout(after);
      document.removeEventListener('visibilitychange', vis);
      endSeg();
      if (finished) save(finished);
    }

    function save(info) {
      const end = Math.max(frames.length ? frames[frames.length - 1][0] : 0, ...segs.map((s) => s.t1 || 0));
      if (frames.length < 2 && !segs.some((s) => s.bytes)) return;
      const rect = stage.getBoundingClientRect();
      const meta = { id: info.id, g: game.id, t: Date.now(), d: Math.round(end / 1000), mode: session.mode, win: info.win, score: info.score, cut };
      const body = { v: 1, w: Math.round(rect.width), h: Math.round(rect.height), cls: stage.className, style: stage.getAttribute('style') || '', f: frames, s: segs.map((s) => ({ t0: s.t0, t1: s.t1 })) };
      const p = Promise.all(segs.map((s) => s.stopped)).then(() => pack(JSON.stringify(body))).then((html) => {
        // stored as ArrayBuffers: not every WebKit keeps Blobs in IndexedDB
        const blobs = [html.data].concat(segs.map((s) => (s.bytes ? new Blob(s.chunks) : null)));
        return Promise.all(blobs.map((b) => (b ? b.arrayBuffer() : null))).then(([data, ...videos]) => {
          meta.size = data.byteLength + videos.reduce((a, b) => a + (b ? b.byteLength : 0), 0);
          const types = segs.map((s) => s.type.split(';')[0]);
          return DB().set('clips', info.id, { html: data, gz: html.gz, videos, types }).then(() => keep(meta));
        });
      }).catch((e) => {
        console.warn('[Playdeck] clip could not be saved', e);
        App.profile.set('clips', list().filter((x) => x.id !== info.id));
      }).finally(() => { delete saving[info.id]; });
      saving[info.id] = p;
      // listed straight away, so the end screen can link to it while the save is still running
      keep(Object.assign({ size: 0 }, meta));
    }

    return {
      /** The round ended: record a little longer, then keep it. Returns the clip's id. */
      finish(o) {
        if (finished) return finished.id;
        if (done && !cut) return null;
        finished = { id: newId(), win: o && o.win !== undefined ? !!o.win : null, score: o && Number.isFinite(o.score) ? o.score : null };
        if (done) save(finished); // a long round: the recording already stopped at MAX_TIME
        else after = setTimeout(stopRecording, AFTER);
        return finished.id;
      },
      /** The game closes: keep the clip if the round was finished, otherwise throw it away. */
      stop() {
        if (finished) return stopRecording();
        done = true;
        obs.disconnect();
        clearInterval(tick);
        clearTimeout(timer);
        document.removeEventListener('visibilitychange', vis);
        endSeg();
      },
    };
  }

  /** gzip where the browser can (HTML of one game repeats itself a lot). */
  function pack(text) {
    const blob = new Blob([text], { type: 'application/json' });
    if (typeof CompressionStream === 'undefined') return Promise.resolve({ data: blob, gz: false });
    return new Response(blob.stream().pipeThrough(new CompressionStream('gzip'))).blob().then((data) => ({ data, gz: true }), () => ({ data: blob, gz: false }));
  }
  function unpack(rec) {
    const blob = new Blob([rec.html]);
    if (!rec.gz) return blob.text();
    return new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).text();
  }

  /** Adds or updates meta in the list, and drops (also from IndexedDB) what no longer fits. */
  function keep(meta) {
    const per = {};
    let total = 0;
    const all = [meta].concat(list().filter((x) => x.id !== meta.id));
    const kept = all.filter((x) => (per[x.g] = (per[x.g] || 0) + 1) <= CLIP_GAME).slice(0, CLIP_ALL).filter((x) => (total += x.size || 0) <= MAX_TOTAL || x.id === meta.id);
    App.profile.set('clips', kept);
    all.filter((x) => !kept.includes(x)).forEach((x) => DB().del('clips', x.id).catch(() => {}));
  }

  App.clips = {
    start,
    list,
    get: (id) => list().find((x) => x.id === id) || null,
    /** The whole clip: { meta, body: { w, h, cls, style, f: [[ms, html]], s: [{ t0, t1 }] }, videos: [Blob|null] }, or null. */
    load(id) {
      const meta = App.clips.get(id);
      if (!meta) return Promise.resolve(null);
      return Promise.resolve(saving[id]).then(() => DB().get('clips', id)).then((rec) => {
        if (!rec) return null;
        return unpack(rec).then((text) => ({ meta: App.clips.get(id) || meta, body: JSON.parse(text), videos: (rec.videos || []).map((v, k) => (v ? new Blob([v], { type: (rec.types || [])[k] || 'video/webm' }) : null)) }));
      }).catch((e) => { console.warn('[Playdeck] clip could not be read', e); return null; });
    },
    remove(id) {
      App.profile.set('clips', list().filter((x) => x.id !== id));
      if (DB()) DB().del('clips', id).catch(() => {});
    },
  };
})(window.App);
