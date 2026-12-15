/* Clips: a replay of every game that is not a board game. Board games replay from their seed and moves
   (js/core/turnbased.js, App.replays); every other game is free-form code in mount(), so the shell records what the
   player saw instead:
   - the game's stage as HTML, every time it changes (a MutationObserver, at most CLIP_FPS times a second), with the
     values of fields filled in and small canvases as pictures;
   - the largest canvas (the playing field of an arcade game) as a video (canvas.captureStream + MediaRecorder); where
     that is not available, as a picture in every snapshot, a few times a second;
   - what the player did: taps, clicks and drags (as points on the stage) and the keys they pressed, so the replay can
     show a finger or pointer and the typing; typing in a field also takes a snapshot straight away (it changes no DOM);
   - the sound: the game's own sounds (App.audio, js/core/feedback.js) and, only when the player switched it on in
     Settings and the browser allowed it, their microphone and front camera (getUserMedia), in one extra recording.
     While the camera or microphone records, a badge on screen says so: a tap on its camera stops the camera, on its
     microphone the microphone, on REC both; the game sounds record on. The player drags it anywhere on the screen, and it stays there. In
     Settings they can hide it: then it records without the badge.
   Started by js/shell/view.js for every round, kept when the round ends with ctx.finish(), thrown away otherwise.
   The HTML (gzipped where the browser can) and the videos go to IndexedDB (store 'clips', js/core/idb.js); the list
   (App.clips.list(), the last CLIP_GAME per game and CLIP_ALL in total, per profile) stays on this device and is not
   synced (js/core/cloud.js). js/shell/replay.js plays a clip back (#/replay/clip/<id>).
   A game turns it off with `replay: false` in App.register. */
(function (App) {
  'use strict';
  const CLIP_GAME = 5, CLIP_ALL = 20;
  const GAP = 50; // ms between two snapshots at most (20 a second)
  const PIC_GAP = 150; // ms between pictures of a canvas that has no video
  const MOVE_GAP = 30; // ms between two recorded pointer positions
  const MAX_TIME = 20 * 60 * 1000; // a round longer than 20 minutes keeps its first 20
  const MAX_HTML = 40e6, MAX_VIDEO = 120e6, MAX_AV = 90e6, MAX_TOTAL = 400e6; // characters of HTML per clip; bytes of canvas video, of camera and sound per clip; bytes of all clips
  const MAX_INPUT = 80000; // recorded taps, moves and keys per clip
  const KEYS = { ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Enter: '↵', Backspace: '⌫', Delete: '⌦', ' ': '␣', Escape: 'Esc', Tab: '⇥' };
  const AFTER = 1200; // ms recorded after finish(), so the last move and its animation are in it
  const DB = () => self.PlaydeckDB;
  const saving = {}; // id → Promise of a save still running

  const newId = () => Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
  const list = () => App.profile.get('clips', []);
  const videoType = () => {
    if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) return null;
    return ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4;codecs=avc1', 'video/mp4'].find((t) => MediaRecorder.isTypeSupported(t)) || null;
  };
  /** The type for the camera and sound recording: with a picture or sound only. */
  const avType = (video) => {
    if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) return '';
    const list = video ? ['video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4'] : ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
    return list.find((t) => MediaRecorder.isTypeSupported(t)) || '';
  };
  const stopTracks = (stream) => { if (stream) stream.getTracks().forEach((t) => t.stop()); };

  /* ---- the camera and microphone: asked once a visit, not every round ----
     Safari (also as an app on the home screen) and Firefox ask again for every getUserMedia once the earlier tracks
     have stopped. So one stream serves round after round: between rounds its tracks are switched off (nothing records;
     browsers turn the camera light off for a switched-off camera), and only after KEEP without a round, or when the
     app goes to the background, is it stopped for real. */
  const KEEP = 90 * 1000;
  const shared = { stream: null, users: 0, timer: null };
  const live = (stream, kind) => !!stream && stream.getTracks().some((t) => t.kind === kind && t.readyState === 'live');
  function dropShared() {
    clearTimeout(shared.timer);
    stopTracks(shared.stream);
    shared.stream = null;
  }
  /** The camera and/or microphone for a round: the stream already there when it has them, otherwise asked anew. */
  function userMedia(cam, mic) {
    const md = navigator.mediaDevices;
    if ((!cam && !mic) || !md || !md.getUserMedia) return Promise.resolve(null);
    clearTimeout(shared.timer);
    const had = shared.stream;
    const ready = had && (!cam || live(had, 'video')) && (!mic || live(had, 'audio'))
      ? Promise.resolve(had)
      : md.getUserMedia({
        video: cam ? { facingMode: 'user', width: { ideal: 320 }, height: { ideal: 240 }, frameRate: { ideal: 24, max: 30 } } : false,
        audio: mic ? { echoCancellation: true, noiseSuppression: true } : false,
      }).then((st) => { if (shared.stream && shared.stream !== st && !shared.users) stopTracks(shared.stream); shared.stream = st; return st; });
    return ready.then((st) => {
      shared.users++;
      // only what this round wants records: a camera that is there but not wanted now stays off
      st.getTracks().forEach((t) => { t.enabled = t.kind === 'video' ? cam : mic; });
      return st;
    }, (e) => { console.warn('[Playdeck] clip: no camera or microphone', e && e.name); return null; });
  }
  /** A round is done with the stream: off for now, stopped after KEEP unless the next round takes it. */
  function releaseMedia(stream) {
    if (!stream) return;
    if (stream !== shared.stream) return stopTracks(stream);
    shared.users = Math.max(0, shared.users - 1);
    if (shared.users) return;
    stream.getTracks().forEach((t) => { t.enabled = false; });
    clearTimeout(shared.timer);
    shared.timer = setTimeout(dropShared, KEEP);
  }
  /** A permission asked in Settings serves the first round too, instead of asking once more there. */
  function adopt(stream) {
    if (shared.users || (shared.stream && shared.stream.getTracks().length >= stream.getTracks().length)) return stopTracks(stream);
    if (shared.stream) stopTracks(shared.stream);
    shared.stream = stream;
    releaseMedia(stream);
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden && shared.stream && !shared.users) dropShared(); });
  /** What a clip records besides the screen: the camera and the microphone (off by default) and the game's sounds (on).
      Set for all games in Settings (js/shell/settings.js) and, where a player wants it otherwise, per game in the game's
      settings (js/shell/view.js): 'clip:cam' and 'clip:cam:<game id>'. */
  const DEF = { cam: false, mic: false, sound: true };
  const pick = (k) => (game) => {
    const own = game ? App.store.get('clip:' + k + ':' + (game.id || game), null) : null;
    return typeof own === 'boolean' ? own : App.store.get('clip:' + k, DEF[k]);
  };
  const want = { cam: pick('cam'), mic: pick('mic'), sound: pick('sound'),
    /** Sets the value for one game; the same value as for all games removes the exception. */
    set(k, game, v) { const id = 'clip:' + k + ':' + (game.id || game); if (v === App.store.get('clip:' + k, DEF[k])) App.store.del(id); else App.store.set(id, !!v); },
    /** Whether one game differs from all games. */
    own: (k, game) => typeof App.store.get('clip:' + k + ':' + (game.id || game), null) === 'boolean',
  };

  /** Whether this round is recorded. */
  /** Whether a game is recorded as a clip at all (a board game replays from its moves instead). */
  const can = (game) => !!game && game.replay !== false && !(App.turnbased && App.turnbased.def && App.turnbased.def(game.id));
  function wanted(game, session) {
    if (!can(game)) return false;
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
        const stream = canvas.captureStream(60);
        const rec = new MediaRecorder(stream, { mimeType: vtype, videoBitsPerSecond: 2500000 });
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
        if (tag !== 'CANVAS' && el === document.activeElement) c.setAttribute('data-clip-focus', ''); // the field being typed in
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
    // typing in a field changes its value, not the DOM: snapshot it as it happens (and where the focus goes)
    stage.addEventListener('input', soon, true);
    stage.addEventListener('change', soon, true);
    stage.addEventListener('focusin', soon, true);
    stage.addEventListener('focusout', soon, true);

    /* ---- what the player did: [ms, 'd'|'m'|'u', x, y, touch] for pointers (px from the stage's corner), [ms, 'k', key] ---- */
    const inputs = [];
    let pressed = 0, lastMove = -1e9;
    const inStage = (t) => t && t.nodeType === 1 && stage.contains(t);
    /** A suspended AudioContext gives the sound recording no data at all (and a recorder with a picture waits for it):
        a tap or key is the moment a browser lets it run. */
    const wake = () => { const x = av && av.a; if (x && x.ctx.state === 'suspended') x.ctx.resume().catch(() => {}); };
    function onPointer(e) {
      if (e.type === 'pointerdown') wake();
      if (done || hiddenAt != null || inputs.length >= MAX_INPUT || e.isPrimary === false) return;
      const kind = e.type === 'pointerdown' ? 'd' : e.type === 'pointermove' ? 'm' : 'u';
      if (kind === 'd' && !inStage(e.target)) return;
      if (kind !== 'd' && !pressed && (kind === 'u' || !inStage(e.target))) return; // hovering elsewhere, or a release that started outside
      const at = now();
      if (kind === 'm') { if (at - lastMove < MOVE_GAP) return; lastMove = at; }
      pressed = kind === 'd' ? 1 : kind === 'u' ? 0 : pressed;
      const r = stage.getBoundingClientRect();
      inputs.push([at, kind, Math.round(e.clientX - r.left), Math.round(e.clientY - r.top), e.pointerType === 'mouse' ? 0 : 1]);
    }
    function onKey(e) {
      wake();
      if (done || hiddenAt != null || inputs.length >= MAX_INPUT || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      const t = e.target;
      if (t && t !== document.body && t !== document.documentElement && !inStage(t)) return; // a dialog of the app, not the game
      if (t && t.type === 'password') return;
      const key = e.key && e.key.length === 1 ? e.key.toUpperCase() : KEYS[e.key];
      if (key) inputs.push([now(), 'k', key]);
    }
    const PE = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'];
    PE.forEach((n) => window.addEventListener(n, onPointer, { capture: true, passive: true }));
    window.addEventListener('keydown', onKey, true);

    /* ---- sound, microphone and camera: one recording next to the stage ---- */
    let av = null; // { t0, t1, rec, chunks, bytes, type, cam, mic, sound, camEnd, micEnd, vt, mt, stopped, user, badge, src }
    function startAv() {
      if (typeof MediaRecorder === 'undefined') return;
      const cam = want.cam(game), mic = want.mic(game);
      userMedia(cam, mic).then((user) => {
        if (done) return releaseMedia(user);
        const tracks = [];
        const vt = cam && user ? user.getVideoTracks()[0] : null, mt = mic && user ? user.getAudioTracks()[0] : null;
        if (vt) tracks.push(vt);
        // the game's sounds (when sound is on and they are wanted), mixed with the microphone; without WebAudio the microphone alone
        const sound = App.store.get('sound', true) && want.sound(game);
        const a = sound || mt ? App.audio && App.audio() : null;
        let src = null, dest = null;
        if (a && a.ctx.createMediaStreamDestination) {
          try {
            dest = a.ctx.createMediaStreamDestination();
            if (sound) a.out.connect(dest);
            if (mt) { src = a.ctx.createMediaStreamSource(new MediaStream([mt])); src.connect(dest); }
            tracks.push(dest.stream.getAudioTracks()[0]);
          } catch (_e) { dest = null; }
        }
        if (!dest && mt) tracks.push(mt);
        if (!tracks.length) return releaseMedia(user);
        try {
          const type = avType(!!vt);
          const rec = new MediaRecorder(new MediaStream(tracks), Object.assign(type ? { mimeType: type } : {}, { audioBitsPerSecond: mt ? 64000 : 32000 }, vt ? { videoBitsPerSecond: 400000 } : {}));
          const x = { t0: now(), t1: null, rec, chunks: [], bytes: 0, type: rec.mimeType || type || (vt ? 'video/webm' : 'audio/webm'), cam: !!vt, mic: !!mt, sound: !!(sound && dest), camEnd: null, micEnd: null, vt, mt, user, a, dest, src, badge: null, stopped: null };
          x.stopped = new Promise((resolve) => { rec.onstop = resolve; rec.onerror = resolve; });
          rec.ondataavailable = (e) => {
            if (!e.data || !e.data.size) return;
            x.chunks.push(e.data);
            x.bytes += e.data.size;
            if (x.bytes > MAX_AV) endAv();
          };
          rec.start(1000);
          if (hiddenAt != null) rec.pause();
          av = x;
          wake(); // runs straight away where the player already tapped the page before
          // the badge, unless the player chose not to see it (Settings: 'clip:badgeShow'); it records all the same
          if ((x.cam || x.mic) && App.store.get('clip:badgeShow', true)) x.badge = badge(x);
        } catch (e) {
          console.warn('[Playdeck] clip: sound not recorded', e);
          releaseMedia(user);
        }
      });
    }
    /** Says on screen what records besides the screen: the camera (its own picture) and the microphone, each a button
        that stops only that one for this round, and REC, which stops both (the game sounds record on). Dragged, it goes where the player puts it,
        for every round after this one too ('clip:badge'). */
    function badge(x) {
      const h = App.h, T = App.T;
      const prev = x.cam ? h('video', { class: 'clip-rec-cam', muted: true, playsinline: true, autoplay: true, 'aria-hidden': 'true' }) : null;
      if (prev) { prev.muted = true; prev.srcObject = x.user; prev.play().catch(() => {}); }
      const part = (cls, label, title, fn, ...kids) => h('button', { type: 'button', class: 'clip-rec-part ' + cls, title, 'aria-label': label, onclick: fn }, kids);
      const camBtn = x.cam ? part('clip-rec-c', T('Camera records · tap to stop the camera', 'Camera neemt op · tik om de camera te stoppen'), T('Camera off', 'Camera uit'), () => stopCam(x), prev) : null;
      const micBtn = x.mic ? part('clip-rec-m', T('Microphone records · tap to stop the microphone', 'Microfoon neemt op · tik om de microfoon te stoppen'), T('Microphone off', 'Microfoon uit'), () => stopMic(x), App.icon('mic')) : null;
      const recBtn = part('clip-rec-r', T('Recording · tap to stop the camera and microphone', 'Neemt op · tik om camera en microfoon te stoppen'), T('Stop recording', 'Stop opname'), () => { stopCam(x); stopMic(x); },
        h('span', { class: 'clip-rec-dot', 'aria-hidden': 'true' }), h('span', { class: 'clip-rec-txt' }, T('REC', 'REC')));
      const b = h('div', { class: 'clip-rec', role: 'group', 'aria-label': T('Recording', 'Opname') }, camBtn, micBtn, recBtn);
      b._cam = camBtn;
      b._mic = micBtn;
      document.body.appendChild(b);
      drag(b);
      return b;
    }
    /** Stops only the camera: the rest records on (its sound, the microphone). The replay knows from when (camEnd). */
    function stopCam(x) {
      if (!x.vt || x.camEnd != null) return;
      x.camEnd = now();
      x.vt.enabled = false;
      try { x.vt.stop(); } catch (_e) { /* already stopped */ }
      if (x.badge && x.badge._cam) { x.badge._cam.remove(); x.badge._cam = null; }
      afterPart(x);
    }
    /** Stops only the microphone: the game sounds and the camera record on. */
    function stopMic(x) {
      if (!x.mt || x.micEnd != null) return;
      x.micEnd = now();
      x.mt.enabled = false;
      try { if (x.src) x.src.disconnect(); } catch (_e) { /* not connected */ }
      // a microphone in the recording itself (no WebAudio mix) stays a silent track, so the recording goes on
      if (x.dest) try { x.mt.stop(); } catch (_e) { /* already stopped */ }
      if (x.badge && x.badge._mic) { x.badge._mic.remove(); x.badge._mic = null; }
      afterPart(x);
    }
    /** Once neither the camera nor the microphone records, the badge goes; without game sounds the recording ends. */
    function afterPart(x) {
      const camOn = x.cam && x.camEnd == null, micOn = x.mic && x.micEnd == null;
      if (camOn || micOn) return;
      if (!x.sound) return endAv();
      if (x.badge) { x.badge.remove(); x.badge = null; }
    }
    function endAv() {
      const x = av;
      if (!x || x.t1 != null) return;
      x.t1 = now();
      try { if (x.rec.state !== 'inactive') x.rec.stop(); } catch (_e) { /* already stopped */ }
      // the tracks end once the recorder has its last data, so nothing records after the badge is gone
      x.stopped.then(() => {
        // what the player stopped (the badge) is stopped for real, not only switched off until the next round
        try { if (x.micEnd != null && x.mt) x.mt.stop(); } catch (_e) { /* already stopped */ }
        releaseMedia(x.user);
        try { if (x.dest) x.a.out.disconnect(x.dest); } catch (_e) { /* not connected */ }
        try { if (x.src) x.src.disconnect(); } catch (_e) { /* not connected */ }
      });
      if (x.badge) { x.badge.remove(); x.badge = null; }
    }
    startAv();

    let held = false; // the referee looks back: nothing new is recorded meanwhile
    const vis = () => {
      const away = document.hidden || held;
      if (away && hiddenAt == null) {
        snap();
        hiddenAt = performance.now();
        if (seg) try { seg.rec.pause(); } catch (_e) { /* not recording */ }
        if (av && av.t1 == null) try { av.rec.pause(); } catch (_e) { /* not recording */ }
      } else if (!away && hiddenAt != null) {
        hiddenFor += performance.now() - hiddenAt;
        hiddenAt = null;
        if (seg) try { seg.rec.resume(); } catch (_e) { /* not recording */ }
        if (av && av.t1 == null) try { av.rec.resume(); } catch (_e) { /* not recording */ }
        soon();
      }
    };
    document.addEventListener('visibilitychange', vis);
    let after = null;

    function unhook() {
      obs.disconnect();
      clearInterval(tick);
      clearTimeout(timer);
      clearTimeout(after);
      document.removeEventListener('visibilitychange', vis);
      ['input', 'change', 'focusin', 'focusout'].forEach((n) => stage.removeEventListener(n, soon, true));
      PE.forEach((n) => window.removeEventListener(n, onPointer, { capture: true, passive: true }));
      window.removeEventListener('keydown', onKey, true);
      endSeg();
      endAv();
    }
    function stopRecording() {
      if (done) return;
      if (!cut) snap();
      done = true;
      unhook();
      if (finished) save(finished);
    }

    function save(info) {
      const x = av;
      const end = Math.max(frames.length ? frames[frames.length - 1][0] : 0, ...segs.map((s) => s.t1 || 0), x ? x.t1 || 0 : 0);
      if (frames.length < 2 && !segs.some((s) => s.bytes) && !(x && x.bytes)) return;
      const rect = stage.getBoundingClientRect();
      const meta = { id: info.id, g: game.id, t: Date.now(), d: Math.round(end / 1000), mode: session.mode, win: info.win, score: info.score, cut };
      if (x && x.cam) meta.cam = true;
      const body = { v: 2, w: Math.round(rect.width), h: Math.round(rect.height), cls: stage.className, style: stage.getAttribute('style') || '', f: frames, s: segs.map((s) => ({ t0: s.t0, t1: s.t1 })), i: inputs };
      if (x) body.a = { t0: x.t0, t1: x.t1, cam: x.cam, mic: x.mic, camEnd: x.camEnd, micEnd: x.micEnd };
      const p = Promise.all(segs.map((s) => s.stopped).concat(x ? [x.stopped] : [])).then(() => pack(JSON.stringify(body))).then((html) => {
        // stored as ArrayBuffers: not every WebKit keeps Blobs in IndexedDB
        const blobs = [html.data, x && x.bytes ? new Blob(x.chunks) : null].concat(segs.map((s) => (s.bytes ? new Blob(s.chunks) : null)));
        return Promise.all(blobs.map((b) => (b ? b.arrayBuffer() : null))).then(([data, avData, ...videos]) => {
          meta.size = data.byteLength + (avData ? avData.byteLength : 0) + videos.reduce((a, b) => a + (b ? b.byteLength : 0), 0);
          const types = segs.map((s) => s.type.split(';')[0]);
          return DB().set('clips', info.id, { html: data, gz: html.gz, videos, types, av: avData, avType: x ? x.type.split(';')[0] : null }).then(() => keep(meta));
        });
      }).catch((e) => {
        console.warn('[Playdeck] clip could not be saved', e);
        App.profile.set('clips', list().filter((x) => x.id !== info.id));
      }).finally(() => { delete saving[info.id]; });
      saving[info.id] = p;
      // listed straight away, so the end screen can link to it while the save is still running
      keep(Object.assign({ size: 0 }, meta));
    }

    /** The round so far, as App.clips.load gives a saved clip (for the referee, js/shell/replay.js); null when nothing
        is recorded yet. The recorders hand over what they have first, so the last seconds are in it. */
    function peek() {
      if (done && !finished) return Promise.resolve(null);
      if (!done && hiddenAt == null) snap(); // (held: the snapshot was taken when it was held)
      const live = segs.filter((s) => s.rec.state !== 'inactive').concat(av && av.t1 == null && av.rec.state !== 'inactive' ? [av] : []);
      const flushed = Promise.all(live.map((s) => new Promise((resolve) => {
        const was = s.rec.ondataavailable;
        const t = setTimeout(resolve, 400);
        s.rec.ondataavailable = (e) => { s.rec.ondataavailable = was; was(e); clearTimeout(t); resolve(); };
        try { s.rec.requestData(); } catch (_e) { s.rec.ondataavailable = was; clearTimeout(t); resolve(); }
      })));
      return flushed.then(() => {
        const at = now(), x = av;
        const end = Math.max(frames.length ? frames[frames.length - 1][0] : 0, at);
        if (!frames.length && !segs.some((s) => s.bytes)) return null;
        const rect = stage.getBoundingClientRect();
        const body = { v: 2, w: Math.round(rect.width), h: Math.round(rect.height), cls: stage.className, style: stage.getAttribute('style') || '',
          f: frames.slice(), s: segs.map((s) => ({ t0: s.t0, t1: s.t1 == null ? at : s.t1 })), i: inputs.slice() };
        if (x && x.bytes) body.a = { t0: x.t0, t1: x.t1 == null ? at : x.t1, cam: x.cam, mic: x.mic, camEnd: x.camEnd, micEnd: x.micEnd };
        return {
          meta: { id: null, g: game.id, t: Date.now(), d: Math.round(end / 1000), mode: session.mode, win: null, score: null, live: true },
          body,
          videos: segs.map((s) => (s.bytes ? new Blob(s.chunks, { type: s.type.split(';')[0] }) : null)),
          av: x && x.bytes ? new Blob(x.chunks, { type: x.type.split(';')[0] }) : null,
        };
      });
    }

    return {
      peek,
      /** Stops recording for a while (true) and carries on (false): the referee looks back meanwhile. */
      hold(on) { if (held === !!on || done) return; held = !!on; vis(); },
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
        if (done) return;
        done = true;
        unhook();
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

  /** Asks the browser for the camera ('cam') or the microphone ('mic'), and says what happens next. Resolves to true
      when allowed. Used by Settings (js/shell/settings.js) and a game's own settings (rows below). */
  function ask(kind) {
    const md = navigator.mediaDevices, T = App.T;
    if (!md || !md.getUserMedia) { App.toast(T("This browser can't record that.", 'Deze browser kan dat niet opnemen.')); return Promise.resolve(false); }
    return md.getUserMedia(kind === 'cam' ? { video: { facingMode: 'user' } } : { audio: true }).then((s) => {
      adopt(s);
      App.toast(kind === 'cam' ? T('Your next replays show your camera', 'Je volgende herhalingen tonen je camera') : T('Your next replays have your voice', 'Je volgende herhalingen hebben je stem'));
      return true;
    }, () => {
      App.toast(T('No permission: allow it in your browser settings', 'Geen toestemming: sta het toe in de instellingen van je browser'), 3200);
      return false;
    });
  }

  /* ---- the badge: where the player put it ---- */
  const SPOT = 'clip:badge';
  /** Puts the badge at its saved spot (the middle of the badge, as a share of the screen), kept on the screen. */
  function place(b) {
    const at = App.store.get(SPOT, null);
    if (!at || !Number.isFinite(at.x) || !Number.isFinite(at.y)) return;
    const r = b.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight, m = 6;
    const left = Math.max(m, Math.min(W - r.width - m, at.x * W - r.width / 2));
    const top = Math.max(m, Math.min(H - r.height - m, at.y * H - r.height / 2));
    Object.assign(b.style, { left: left + 'px', top: top + 'px', right: 'auto', bottom: 'auto' });
  }
  /** Drags the badge with a finger or the mouse. A drag of a few pixels moves it, and isn't a tap on the part under it. */
  function drag(b) {
    let start = null, moved = false;
    place(b);
    const onResize = () => { if (!b.isConnected) return window.removeEventListener('resize', onResize); place(b); };
    window.addEventListener('resize', onResize);
    // followed on the whole window while pressed: a quick drag leaves the badge before it has moved along
    b.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      const r = b.getBoundingClientRect();
      start = { x: e.clientX, y: e.clientY, l: r.left, t: r.top, id: e.pointerId };
      moved = false;
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', end);
      window.addEventListener('pointercancel', end);
    });
    function move(e) {
      if (!start || e.pointerId !== start.id) return;
      const dx = e.clientX - start.x, dy = e.clientY - start.y;
      if (!moved && Math.hypot(dx, dy) < 8) return;
      if (!moved) { moved = true; b.classList.add('dragging'); try { b.setPointerCapture(e.pointerId); } catch (_e) { /* fine */ } }
      const r = b.getBoundingClientRect(), m = 6;
      const left = Math.max(m, Math.min(window.innerWidth - r.width - m, start.l + dx));
      const top = Math.max(m, Math.min(window.innerHeight - r.height - m, start.t + dy));
      Object.assign(b.style, { left: left + 'px', top: top + 'px', right: 'auto', bottom: 'auto' });
    }
    function end() {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      if (!start) return;
      start = null;
      if (!moved) return;
      b.classList.remove('dragging');
      const r = b.getBoundingClientRect();
      App.store.set(SPOT, { x: +((r.left + r.width / 2) / window.innerWidth).toFixed(4), y: +((r.top + r.height / 2) / window.innerHeight).toFixed(4) });
    }
    // the click that ends a drag doesn't stop anything
    b.addEventListener('click', (e) => { if (moved) { moved = false; e.stopPropagation(); e.preventDefault(); } }, true);
  }

  /** In a game's settings (S.openGameOptions, js/shell/view.js): what its replays record besides the screen, the camera,
      the microphone and the game sounds, each as for all games (Settings) or otherwise for this game only. */
  function rows(game) {
    const S = App.shell, T = App.T;
    if (!can(game) || !S.gsRow) return null;
    const list = [['cam', 'camera', T('Camera', 'Camera'), want.cam], ['mic', 'mic', T('Microphone', 'Microfoon'), want.mic], ['sound', 'volume', T('Game sounds', 'Spelgeluiden'), want.sound]].map(([k, ic, label, get]) => {
      const sub = () => (want.own(k, game) ? T('Only for this game', 'Alleen bij dit spel') : T('As for all games', 'Zoals bij alle spellen'));
      const row = S.gsRow({ icon: ic, cls: 'gs-rec-' + k, label, sub: sub(), pressed: get(game), onclick: () => {
        const on = !get(game);
        const set = () => {
          want.set(k, game, on);
          row.setAttribute('aria-pressed', String(get(game)));
          row.querySelector('.gs-rl small').textContent = sub();
        };
        if (on && k !== 'sound') ask(k).then((ok) => ok && set());
        else set();
      } });
      return row;
    });
    const sec = S.gsGroup(T('Replay', 'Herhaling'), list, 'gs-rec');
    sec.appendChild(App.h('p', { class: 'gs-note' }, T('From the next round. Stays on this device.', 'Vanaf het volgende potje. Blijft op dit toestel.')));
    return sec;
  }

  App.clips = {
    start,
    want,
    can,
    ask,
    rows,
    list,
    get: (id) => list().find((x) => x.id === id) || null,
    /** The whole clip, or null: { meta, body, videos: [Blob|null], av: Blob|null }. body: { w, h, cls, style,
        f: [[ms, html]], s: [{ t0, t1 }] (canvas videos), i: [[ms, kind, …]] (input), a: { t0, t1, cam, mic } (av) }. */
    load(id) {
      const meta = App.clips.get(id);
      if (!meta) return Promise.resolve(null);
      return Promise.resolve(saving[id]).then(() => DB().get('clips', id)).then((rec) => {
        if (!rec) return null;
        return unpack(rec).then((text) => ({
          meta: App.clips.get(id) || meta, body: JSON.parse(text),
          videos: (rec.videos || []).map((v, k) => (v ? new Blob([v], { type: (rec.types || [])[k] || 'video/webm' }) : null)),
          av: rec.av ? new Blob([rec.av], { type: rec.avType || 'audio/webm' }) : null,
        }));
      }).catch((e) => { console.warn('[Playdeck] clip could not be read', e); return null; });
    },
    remove(id) {
      App.profile.set('clips', list().filter((x) => x.id !== id));
      if (DB()) DB().del('clips', id).catch(() => {});
    },
  };
})(window.App);
