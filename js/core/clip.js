/* Clips: a replay of every game as the player saw it. Board games also replay from their seed and moves
   (js/core/turnbased.js, App.replays), so they get a clip only when the camera or microphone records (the moves can't
   hold those); every other game is free-form code in mount(), so the shell records what the player saw instead:
   - the game's stage as HTML, every time it changes (a MutationObserver, at most CLIP_FPS times a second), with the
     values of fields filled in and small canvases as pictures;
   - the largest canvas (the playing field of an arcade game) as a video (canvas.captureStream + MediaRecorder); where
     that is not available, as a picture in every snapshot, a few times a second;
   - what the player did: taps, clicks and drags (as points on the stage) and the keys they pressed, so the replay can
     show a finger or pointer and the typing; typing in a field also takes a snapshot straight away (it changes no DOM);
   - the sound: the game's own sounds (App.audio, js/core/feedback.js) and, only when the player switched it on in
     Settings and the browser allowed it, their microphone and front camera (getUserMedia), in one extra recording.
     While the camera or microphone records, a badge on screen says so. A tap hides it for that round and stops
     nothing (they are switched off in Settings or the game's settings only); dragged, it stays where the player put
     it; in Settings it can be hidden for good.
   Started by js/shell/view.js for every round, kept when the round ends with ctx.finish(), thrown away otherwise.
   A game that runs in a sandboxed frame (a community game, js/packs/ui.js; a game made with AI, js/builder/studio.js)
   can't be looked into from here: App.clips.framed() records its rounds. The app sends the frame a small recorder
   (frameRecorder below, run by pack.html and sandbox.html) with a MessageChannel; it records the frame's own page the
   way this file records a stage and posts it back, with the game's own sounds (its Web Audio, which pack.html and
   sandbox.html tap for it) as a recording of their own. The game runs in that same frame, so nothing it posts is trusted:
   every message is checked and capped (fromFrame), and js/shell/replay.js shows that screen only inside another
   sandboxed frame (clip-view.html) that runs no script of the game and cleans what it shows.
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
  const MAX_FRAME = 2e6, MAX_CSS = 1e6; // characters of one snapshot and of the styles a game in a frame posts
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

  /* ---- the camera and microphone: on only while a game is open ----
     Safari (also as an app on the home screen) and Firefox ask again for every getUserMedia once the earlier tracks
     have stopped. So one stream serves round after round of the same game (a restart, the next level): between rounds
     its tracks are switched off (nothing records). But a phone shows its camera light for as long as a track lives,
     switched off or not, so the stream is stopped for real as soon as no game is open any more (the home screen,
     Settings, any other page: idle), when the player switches the camera or microphone off in Settings (trim), or
     when the browser ends it. The next game then asks once more where the browser does not remember the permission. */
  /* iPhone and iPad (Safari, and the app on the home screen) keep an allowed camera or microphone only while the page
     is open: every restart and every reload asks again, also the reload that loads an update (js/shell/main.js).
     In Safari, setting Playdeck to Allow (aA › Website Settings) stops that. The app on the home screen has no such
     setting and forgets it even sooner: every change of the #-address (every new game) asks again (WebKit bug 215884).
     No code can change that, so the player is told once, the first time the browser asks again, what helps; Settings
     keeps saying it (js/shell/settings.js). */
  const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  /** Where to allow the camera and microphone for good on this device, or null where the browser remembers it. */
  function tip() {
    if (!IOS) return null;
    const T = App.T;
    return navigator.standalone
      ? T('On iPhone and iPad, the app on the home screen asks again for every new game: iOS doesn\'t remember it there. To not be asked any more: play in Safari, tap aA next to the address › Website Settings › Camera and Microphone › Allow.', 'Op iPhone en iPad vraagt de app op het beginscherm dit bij elk nieuw spel opnieuw: iOS onthoudt het daar niet. Om het niet meer te krijgen: speel in Safari, tik op aA naast het adres › Website-instellingen › Camera en Microfoon › Sta toe.')
      : T('iPhone and iPad ask again after every update or restart. To allow it for good: tap aA next to the address › Website Settings › Camera and Microphone › Allow.', 'iPhone en iPad vragen dit na elke update of herstart opnieuw. Voor altijd toestaan: tik op aA naast het adres › Website-instellingen › Camera en Microfoon › Sta toe.');
  }
  /** Whether the browser allows the camera and/or microphone without asking: true, false, or null when it can't say. */
  function allowed(cam, mic) {
    const P = navigator.permissions;
    if (!P || !P.query) return Promise.resolve(null);
    const one = (name) => P.query({ name }).then((r) => r.state, () => null);
    return Promise.all([cam ? one('camera') : 'granted', mic ? one('microphone') : 'granted'])
      .then((s) => (s.includes(null) ? null : s.every((x) => x === 'granted')));
  }
  const TIP = 'clip:tip';
  /** Asked once more by a browser that forgets (iOS): says once where to allow it for good. */
  function tipOnce(before) {
    if (!tip() || App.store.get(TIP, false)) return;
    before.then((ok) => {
      if (ok !== false || App.store.get(TIP, false)) return; // allowed for good already, or no way to tell
      App.store.set(TIP, true);
      App.toast(tip(), 12000);
    });
  }

  const shared = { stream: null, users: 0, trim: null }; // trim: kinds to stop once the round that uses them ends
  let framedOpen = 0; // games in a frame that are open (framed below): the camera stays ready between their rounds
  const live = (stream, kind) => !!stream && stream.getTracks().some((t) => t.kind === kind && t.readyState === 'live');
  /** The camera and/or microphone for a round: the stream already there when it has them, otherwise asked anew. */
  function userMedia(cam, mic) {
    const md = navigator.mediaDevices;
    if ((!cam && !mic) || !md || !md.getUserMedia) return Promise.resolve(null);
    const had = shared.stream;
    const reuse = had && (!cam || live(had, 'video')) && (!mic || live(had, 'audio'));
    // asked before the browser's question is answered: whether it is going to ask at all
    const before = reuse || !IOS ? null : allowed(cam, mic);
    const ready = reuse
      ? Promise.resolve(had)
      : md.getUserMedia({
        video: cam ? { facingMode: 'user', width: { ideal: 320 }, height: { ideal: 240 }, frameRate: { ideal: 24, max: 30 } } : false,
        audio: mic ? { echoCancellation: true, noiseSuppression: true } : false,
      }).then((st) => { if (shared.stream && shared.stream !== st && !shared.users) stopTracks(shared.stream); shared.stream = st; return st; });
    return ready.then((st) => {
      if (before) tipOnce(before);
      shared.users++;
      // only what this round wants records: a camera that is there but not wanted now stays off
      st.getTracks().forEach((t) => { t.enabled = t.kind === 'video' ? cam : mic; });
      return st;
    }, (e) => { console.warn('[Playdeck] clip: no camera or microphone', e && e.name); return null; });
  }
  /** A round is done with the stream: switched off until the next round takes it. */
  function releaseMedia(stream) {
    if (!stream) return;
    if (stream !== shared.stream) return stopTracks(stream);
    shared.users = Math.max(0, shared.users - 1);
    if (shared.users) return;
    stream.getTracks().forEach((t) => { t.enabled = false; });
    const later = shared.trim || [];
    shared.trim = null;
    later.forEach((k) => trim(k === 'video' ? 'cam' : 'mic'));
    idle();
  }
  /** No game open and no round using it: the camera and microphone stop for real, so the camera light goes out. */
  function idle() {
    if (!shared.stream || shared.users || framedOpen || (App.shell && App.shell.current && App.shell.current())) return;
    stopTracks(shared.stream);
    shared.stream = null;
  }
  // leaving a game (js/shell/view.js S.unmount, or any other page): a restart or the next game mounts straight after,
  // so wait a tick
  if (App.shell && App.shell.unmount) {
    const unmount = App.shell.unmount;
    App.shell.unmount = function (...a) { const r = unmount.apply(this, a); setTimeout(idle, 0); return r; };
  }
  window.addEventListener('hashchange', () => setTimeout(idle, 0));
  /** Switched off for all games in Settings: the camera ('cam') or microphone ('mic') stops for real, once no round
      uses it (a round that is going on keeps recording, as a setting counts from the next round). */
  function trim(kind) {
    const st = shared.stream, k = kind === 'cam' ? 'video' : 'audio';
    if (!st) return;
    if (shared.users) { shared.trim = (shared.trim || []).concat(k); return; }
    st.getTracks().forEach((t) => { if (t.kind === k) t.stop(); });
    if (!st.getTracks().some((t) => t.readyState === 'live')) shared.stream = null;
  }
  /** A permission asked in a game's settings serves its next round too, instead of asking once more there (asked in
      Settings, away from any game, it stops straight away: idle). */
  function adopt(stream) {
    if (shared.users || (shared.stream && shared.stream.getTracks().length >= stream.getTracks().length)) return stopTracks(stream);
    if (shared.stream) stopTracks(shared.stream);
    shared.stream = stream;
    releaseMedia(stream);
  }

  /** What a clip records besides the screen: the camera and the microphone (off by default) and the game's sounds (on).
      Set for all games in Settings (js/shell/settings.js) and, where a player wants it otherwise, per game in the game's
      settings (js/shell/view.js): 'clip:cam' and 'clip:cam:<game id>'. */
  const DEF = { cam: false, mic: false, sound: true, badgeShow: true };
  const pick = (k) => (game) => {
    const own = game ? App.store.get('clip:' + k + ':' + (game.id || game), null) : null;
    return typeof own === 'boolean' ? own : App.store.get('clip:' + k, DEF[k]);
  };
  const want = { cam: pick('cam'), mic: pick('mic'), sound: pick('sound'), badgeShow: pick('badgeShow'),
    /** Sets the value for one game; the same value as for all games removes the exception. */
    set(k, game, v) { const id = 'clip:' + k + ':' + (game.id || game); if (v === App.store.get('clip:' + k, DEF[k])) App.store.del(id); else App.store.set(id, !!v); },
    /** Whether one game differs from all games. */
    own: (k, game) => typeof App.store.get('clip:' + k + ':' + (game.id || game), null) === 'boolean',
  };

  /** Whether a game can be recorded as a clip at all. */
  const can = (game) => !!game && game.replay !== false;
  /** A board game replays from its moves (js/core/turnbased.js): a clip only adds the camera and microphone to it. */
  const board = (game) => !!(App.turnbased && App.turnbased.def && App.turnbased.def(game.id));
  /** Whether this round is recorded. */
  function wanted(game, session) {
    if (!can(game)) return false;
    if (board(game) && !want.cam(game) && !want.mic(game)) return false;
    if (!session || session.sandbox || session.tutorial || session.probe || /^(replay|tv)$/.test(session.mode)) return false;
    return !!(self.PlaydeckDB && typeof MutationObserver !== 'undefined' && typeof indexedDB !== 'undefined');
  }

  /** Starts recording stage. Returns { finish(o) → id, stop() }, or null when this round isn't recorded.
      opts.port: a game in a frame, whose screen comes from frameRecorder through this port. */
  function start(game, stage, session, opts) {
    if (!wanted(game, session)) return null;
    const port = (opts && opts.port) || null;
    const fsound = !!(port && opts.sound); // the frame may send its own sounds
    const t0 = performance.now();
    const screen = !game.frame; // a game in a frame: its screen comes from the frame (port), if at all
    let hiddenAt = document.hidden ? t0 : null, hiddenFor = 0;
    const now = () => Math.round((hiddenAt != null ? hiddenAt : performance.now()) - t0 - hiddenFor);
    const frames = []; // [ms, html]
    let last = null, chars = 0, timer = null, lastAt = -1e9, done = false, finished = null, cut = false;
    const vtype = videoType();
    const segs = []; // video segments: { t0, t1, type, chunks, bytes, rec, canvas }
    let seg = null, videoBytes = 0, videoOff = !vtype;
    const pics = new WeakMap(); // canvas → { at, src }
    let scratchCanvas = null, scratchCtx = null;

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
        const rec = new MediaRecorder(stream, { mimeType: vtype, videoBitsPerSecond: 900000 });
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
          if (!scratchCanvas) { scratchCanvas = document.createElement('canvas'); scratchCtx = scratchCanvas.getContext('2d'); }
          if (scratchCanvas.width !== w || scratchCanvas.height !== hgt) { scratchCanvas.width = w; scratchCanvas.height = hgt; }
          else scratchCtx.clearRect(0, 0, w, hgt);
          scratchCtx.drawImage(c, 0, 0, w, hgt);
          src = scratchCanvas.toDataURL('image/jpeg', 0.6);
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
      if (done || hiddenAt != null || !screen) return;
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
    if (screen) obs.observe(stage, { subtree: true, childList: true, attributes: true, characterData: true });
    // canvases don't change the DOM: look at them a few times a second, unless the only canvas is already recorded as video
    const tick = screen ? setInterval(() => {
      if (done || hiddenAt != null) return;
      const canvases = stage.querySelectorAll('canvas');
      if (!canvases.length) return;
      if (seg && seg.canvas && seg.canvas.isConnected && canvases.length === 1 && canvases[0] === seg.canvas) return;
      soon();
    }, PIC_GAP) : null;
    // typing in a field changes its value, not the DOM: snapshot it as it happens (and where the focus goes)
    stage.addEventListener('input', soon, true);
    stage.addEventListener('change', soon, true);
    stage.addEventListener('focusin', soon, true);
    stage.addEventListener('focusout', soon, true);

    /* ---- what the player did: [ms, 'd'|'m'|'u', x, y, touch] for pointers (px from the stage's corner), [ms, 'k', key] ---- */
    const inputs = [];
    let pressed = 0, lastMove = -1e9, stageRect = null;
    const clearStageRect = () => { stageRect = null; };
    const getStageRect = () => stageRect || (stageRect = stage.getBoundingClientRect());
    window.addEventListener('resize', clearStageRect, { passive: true });
    window.addEventListener('scroll', clearStageRect, { passive: true });
    const inStage = (t) => t && t.nodeType === 1 && stage.contains(t);
    /** A suspended AudioContext gives the sound recording no data at all (and a recorder with a picture waits for it):
        a tap or key is the moment a browser lets it run. */
    const wake = () => { const x = av && av.a; if (x && x.ctx.state === 'suspended') x.ctx.resume().catch(() => {}); };
    function onPointer(e) {
      if (e.type === 'pointerdown') { wake(); stageRect = null; }
      if (!screen || done || hiddenAt != null || inputs.length >= MAX_INPUT || e.isPrimary === false) return;
      const kind = e.type === 'pointerdown' ? 'd' : e.type === 'pointermove' ? 'm' : 'u';
      if (kind === 'd' && !inStage(e.target)) return;
      if (kind !== 'd' && !pressed && (kind === 'u' || !inStage(e.target))) return; // hovering elsewhere, or a release that started outside
      const at = now();
      if (kind === 'm') { if (at - lastMove < MOVE_GAP) return; lastMove = at; }
      pressed = kind === 'd' ? 1 : kind === 'u' ? 0 : pressed;
      const r = getStageRect();
      inputs.push([at, kind, Math.round(e.clientX - r.left), Math.round(e.clientY - r.top), e.pointerType === 'mouse' ? 0 : 1]);
    }
    function onKey(e) {
      wake();
      if (!screen || done || hiddenAt != null || inputs.length >= MAX_INPUT || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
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
    let av = null; // { t0, t1, rec, chunks, bytes, type, cam, mic, sound, vt, mt, stopped, user, badge, src }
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
        let a = sound || mt ? App.audio && App.audio() : null;
        // a game in a frame gets the taps, not this page: a sound context that is still asleep would record nothing,
        // so the microphone goes straight in and the app's sounds are left out
        if (a && game.frame && a.ctx.state !== 'running') { a.ctx.resume().catch(() => {}); if (a.ctx.state !== 'running') a = null; }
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
          const releaseAudio = dest && App.audio && App.audio.hold ? App.audio.hold() : null;
          const x = { t0: now(), t1: null, rec, chunks: [], bytes: 0, type: rec.mimeType || type || (vt ? 'video/webm' : 'audio/webm'), cam: !!vt, mic: !!mt, sound: !!(sound && dest), vt, mt, user, a, dest, src, releaseAudio, badge: null, stopped: null };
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
          // the badge, unless the player chose not to see it (Settings, or the game's settings: 'clip:badgeShow'); it records all the same
          if ((x.cam || x.mic) && want.badgeShow(game)) x.badge = badge(x);
        } catch (e) {
          console.warn('[Playdeck] clip: sound not recorded', e);
          releaseMedia(user);
        }
      });
    }
    /** Says on screen what records besides the screen: the camera (its own picture), the microphone and REC. A tap
        hides it for this round and stops nothing: the camera and microphone are switched off in Settings or in the
        game's settings only. Dragged, it goes where the player puts it, for every round after this one too
        ('clip:badge'). */
    function badge(x) {
      const h = App.h, T = App.T;
      const prev = x.cam ? h('video', { class: 'clip-rec-cam', muted: true, playsinline: true, autoplay: true, 'aria-hidden': 'true' }) : null;
      if (prev) { prev.muted = true; prev.srcObject = x.user; prev.play().catch(() => {}); }
      const what = x.cam && x.mic ? T('Camera and microphone record', 'Camera en microfoon nemen op') : x.cam ? T('Camera records', 'Camera neemt op') : T('Microphone records', 'Microfoon neemt op');
      const b = h('button', { type: 'button', class: 'clip-rec', title: T('Hide', 'Verbergen'), 'aria-label': what + ' · ' + T('tap to hide, it records on', 'tik om te verbergen, hij neemt door'), onclick: () => {
        b.remove();
        if (x.badge === b) x.badge = null;
        App.toast(T('Hidden; it records on. Switch the camera and microphone off in Settings or the game\'s settings.', 'Verborgen; hij neemt door. Camera en microfoon zet je uit in de instellingen, of die van het spel.'), 3600);
      } },
        prev ? h('span', { class: 'clip-rec-part clip-rec-c' }, prev) : null,
        x.mic ? h('span', { class: 'clip-rec-part clip-rec-m', 'aria-hidden': 'true' }, App.icon('mic')) : null,
        h('span', { class: 'clip-rec-part clip-rec-r', 'aria-hidden': 'true' }, h('span', { class: 'clip-rec-dot' }), h('span', { class: 'clip-rec-txt' }, T('REC', 'REC'))));
      document.body.appendChild(b);
      drag(b);
      return b;
    }
    function endAv() {
      const x = av;
      if (!x || x.t1 != null) return;
      x.t1 = now();
      try { if (x.rec.state !== 'inactive') x.rec.stop(); } catch (_e) { /* already stopped */ }
      // the tracks end once the recorder has its last data, so nothing records after the badge is gone
      x.stopped.then(() => {
        releaseMedia(x.user);
        try { if (x.dest) x.a.out.disconnect(x.dest); } catch (_e) { /* not connected */ }
        try { if (x.src) x.src.disconnect(); } catch (_e) { /* not connected */ }
        if (x.releaseAudio) x.releaseAudio();
      });
      if (x.badge) { x.badge.remove(); x.badge = null; }
    }
    startAv();

    /* ---- the screen of a game in a frame: what frameRecorder posts through the port. The game runs in that frame
       too and can post anything, so every message is checked and capped; too many bad ones close the port. ---- */
    const fsegs = {}, looks = { css: [], cssChars: 0 };
    let fa = null; // the frame's own sounds: { t0, t1, type, chunks, bytes, ended, stopped, end }
    let fw = 0, fh = 0, strikes = 0, frameOff = !port, skew = null, lastStamp = 0, lastSent = -1e9;
    /** When something happened in the frame, on this clock: the frame says when it posted (its own clock); the
        smallest gap seen between the two clocks is the best guess, so a busy moment here doesn't bunch things up. */
    const stamp = (m, at) => {
      if (!Number.isFinite(m.at)) return at;
      const gap = at - m.at;
      if (skew == null || gap < skew) skew = gap;
      return (lastStamp = Math.round(Math.max(lastStamp, Math.min(at, m.at + skew))));
    };
    const strike = () => { if (++strikes > 40) closePort(); };
    const dim = (n) => Number.isFinite(n) && n >= 1 && n <= 20000;
    const attrsOf = (a) => (a && typeof a === 'object' && typeof a.c === 'string' && typeof a.s === 'string' && a.c.length + a.s.length <= 4000 ? { c: a.c, s: a.s } : { c: '', s: '' });
    function fromFrame(e) {
      const m = e.data;
      if (!m || typeof m !== 'object' || typeof m.k !== 'string') return strike();
      if (m.k === 'vd' || m.k === 've') return fromVideo(m); // the last of a video still comes in after the stop
      if (m.k === 'ad' || m.k === 'ae') return fromSound(m); // and of the sound
      if (done || hiddenAt != null || frameOff) return;
      const at = stamp(m, now());
      if (at > MAX_TIME) { cut = true; return stopRecording(); }
      if (m.k === 'f') {
        if (typeof m.html !== 'string' || m.html.length > MAX_FRAME || !dim(m.w) || !dim(m.h)) return strike();
        if (chars + m.html.length > MAX_HTML) { cut = true; return stopRecording(); }
        fw = Math.round(m.w); fh = Math.round(m.h);
        const f = [at, m.html, { w: fw, h: fh, r: attrsOf(m.root), b: attrsOf(m.body) }];
        const prev = frames[frames.length - 1], sent = Number.isFinite(m.at) ? m.at : at;
        // posted closer together than the recorder may (it waits GAP): the newer one takes its place
        if (prev && sent - lastSent < GAP / 2) { chars -= prev[1].length; frames[frames.length - 1] = f; } else frames.push(f);
        lastSent = sent;
        chars += m.html.length;
        return;
      }
      if (m.k === 'css') {
        if (typeof m.css !== 'string' || m.css.length > MAX_CSS) return strike();
        if (looks.cssChars + m.css.length > MAX_HTML / 4) return;
        looks.css.push([at, m.css]);
        looks.cssChars += m.css.length;
        return;
      }
      if (m.k === 'i') {
        // [frame ms, 'd'|'m'|'u', x, y, touch] and [frame ms, 'k', key]: placed on this clock from the moment of posting
        if (!Array.isArray(m.e) || m.e.length > 400 || !Number.isFinite(m.at)) return strike();
        for (const x of m.e) {
          if (inputs.length >= MAX_INPUT) break;
          if (!Array.isArray(x) || !Number.isFinite(x[0])) return strike();
          const t = Math.max(0, Math.min(at, Math.round(at - (m.at - x[0]))));
          if (/^[dmu]$/.test(x[1]) && Number.isFinite(x[2]) && Number.isFinite(x[3]) && Math.abs(x[2]) < 1e5 && Math.abs(x[3]) < 1e5) inputs.push([t, x[1], Math.round(x[2]), Math.round(x[3]), x[4] ? 1 : 0]);
          else if (x[1] === 'k' && typeof x[2] === 'string' && x[2].length <= 4) inputs.push([t, 'k', x[2]]);
          else return strike();
        }
        return;
      }
      if (m.k === 'as') {
        // the game's own sounds start: their pieces follow as 'ad', their end as 'ae' (one recording per round)
        if (!fsound || fa || typeof m.type !== 'string' || m.type.length > 100 || !/^audio\/[\w.+-]+(;[\w.,=+ -]*)?$/.test(m.type)) return strike();
        const x = { t0: at, t1: null, type: m.type, chunks: [], bytes: 0, ended: false, stopped: null, end: null };
        x.stopped = new Promise((resolve) => { x.end = resolve; });
        fa = x;
        return;
      }
      if (m.k === 'vs') {
        // a canvas video starts: its pieces follow as 'vd', its end as 've'
        if (!Number.isInteger(m.n) || m.n < 0 || m.n >= 200 || fsegs[m.n] || typeof m.type !== 'string' || !/^video\/[\w.+-]+(;[\w.,=+ -]*)?$/.test(m.type) || m.type.length > 100) return strike();
        const s = { t0: at, t1: null, type: m.type, chunks: [], bytes: 0, rec: { state: 'inactive' }, canvas: null, stopped: null, end: null, n: m.n };
        s.stopped = new Promise((resolve) => { s.end = resolve; });
        fsegs[m.n] = s;
        segs.push(s);
        return;
      }
      strike();
    }
    function fromVideo(m) {
      const s = Number.isInteger(m.n) ? fsegs[m.n] : null;
      if (!s || s.ended) return strike();
      if (m.k === 've') { if (s.t1 == null) s.t1 = now(); s.ended = true; return s.end(); }
      if (!(m.data instanceof Blob) || m.data.size > 30e6) return strike();
      if (videoBytes + m.data.size > MAX_VIDEO) return;
      s.chunks.push(m.data);
      s.bytes += m.data.size;
      videoBytes += m.data.size;
    }
    function fromSound(m) {
      if (!fa || fa.ended) return strike();
      if (m.k === 'ae') { if (fa.t1 == null) fa.t1 = now(); fa.ended = true; return fa.end(); }
      if (!(m.data instanceof Blob) || m.data.size > 30e6) return strike();
      if (fa.bytes + m.data.size > MAX_AV) return;
      fa.chunks.push(m.data);
      fa.bytes += m.data.size;
    }
    let portTimer = null;
    function closePort() {
      if (!port || frameOff === 'closed') return;
      frameOff = 'closed';
      clearTimeout(portTimer);
      try { port.close(); } catch (_e) { /* closed */ }
      // a video that never said it ended ends here
      Object.keys(fsegs).forEach((n) => { const s = fsegs[n]; if (!s.ended) { s.ended = true; if (s.t1 == null) s.t1 = now(); s.end(); } });
      if (fa && !fa.ended) { fa.ended = true; if (fa.t1 == null) fa.t1 = now(); fa.end(); }
    }
    if (port) {
      port.onmessage = fromFrame;
      try { port.start(); } catch (_e) { /* started by onmessage */ }
    }
    /** The round is over for the frame: it stops, sends the last of its videos, and the port closes a moment later. */
    function stopFrame() {
      if (!port || frameOff === 'closed') return;
      try { port.postMessage({ k: 'stop' }); } catch (_e) { /* closed */ }
      const at = now();
      Object.keys(fsegs).forEach((n) => { if (fsegs[n].t1 == null) fsegs[n].t1 = at; });
      if (fa && fa.t1 == null) fa.t1 = at;
      frameOff = true;
      portTimer = setTimeout(closePort, 2500);
    }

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
      window.removeEventListener('resize', clearStageRect);
      window.removeEventListener('scroll', clearStageRect);
      window.removeEventListener('keydown', onKey, true);
      endSeg();
      endAv();
      stopFrame();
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
      const end = Math.max(frames.length ? frames[frames.length - 1][0] : 0, ...segs.map((s) => s.t1 || 0), x ? x.t1 || 0 : 0, fa && fa.bytes ? fa.t1 || 0 : 0);
      if (frames.length < 2 && !segs.some((s) => s.bytes) && !(x && x.bytes)) return;
      const rect = stage.getBoundingClientRect();
      const meta = { id: info.id, g: game.id, t: Date.now(), d: Math.round(end / 1000), mode: session.mode, win: info.win, score: info.score, cut };
      if (game.frame) Object.assign(meta, { x: 1, n: String(game.name || ''), go: game.href || null }); // not in App.byId: its name and where to play it
      if (x && x.cam) meta.cam = true;
      if (info.replay) meta.r = info.replay; // the same round's board game replay (App.replays): listed once, as this clip
      const body = { v: 2, w: Math.round(rect.width), h: Math.round(rect.height), cls: stage.className, style: stage.getAttribute('style') || '', f: frames, s: segs.map((s) => ({ t0: s.t0, t1: s.t1 })), i: inputs };
      if (x) body.a = { t0: x.t0, t1: x.t1, cam: x.cam, mic: x.mic };
      const ga = fa && fa.bytes ? fa : null;
      if (ga) body.ga = { t0: ga.t0, t1: ga.t1 }; // the sounds of a game in a frame
      if (port && frames.length) Object.assign(body, { fr: 1, w: fw, h: fh, c: looks.css, cls: '', style: '' }); // the screen of a game in a frame
      else if (!screen) body.ns = 1; // no screen recorded
      const p = Promise.all(segs.map((s) => s.stopped).concat(x ? [x.stopped] : [], fa ? [fa.stopped] : [])).then(() => pack(JSON.stringify(body))).then((html) => {
        // stored as ArrayBuffers: not every WebKit keeps Blobs in IndexedDB
        const blobs = [html.data, x && x.bytes ? new Blob(x.chunks) : null, ga ? new Blob(ga.chunks) : null].concat(segs.map((s) => (s.bytes ? new Blob(s.chunks) : null)));
        return Promise.all(blobs.map((b) => (b ? b.arrayBuffer() : null))).then(([data, avData, gaData, ...videos]) => {
          meta.size = data.byteLength + (avData ? avData.byteLength : 0) + (gaData ? gaData.byteLength : 0) + videos.reduce((a, b) => a + (b ? b.byteLength : 0), 0);
          const types = segs.map((s) => s.type.split(';')[0]);
          return DB().set('clips', info.id, { html: data, gz: html.gz, videos, types, av: avData, avType: x ? x.type.split(';')[0] : null, ga: gaData, gaType: ga ? ga.type.split(';')[0] : null }).then(() => keep(meta));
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
        if (x && x.bytes) body.a = { t0: x.t0, t1: x.t1 == null ? at : x.t1, cam: x.cam, mic: x.mic };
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
        finished = { id: newId(), win: o && o.win !== undefined ? !!o.win : null, score: o && Number.isFinite(o.score) ? o.score : null, replay: (o && o.replay) || null };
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

  /* ---- the recorder for a game in a sandboxed frame ----
     Runs INSIDE the frame, not here: framed() sends it as source text, pack.html and sandbox.html run it with the port
     of a MessageChannel. It does for the frame's own page what start() does for a stage: a snapshot of the page when
     it changes (at most 20 a second; no scripts; canvases as pictures, the largest one as a video), the styles when
     they change, the taps and keys, and the game's own sounds, all posted to the app. tap(fn), from pack.html and
     sandbox.html (null when the player doesn't want the game's sounds in replays): fn gets every sound node of the page
     that plays to the speakers, now and later. Plain old JavaScript, as it runs in any game's page. */
  const frameRecorder = function (port, tap) {
    'use strict';
    var GAP = 50, PIC_GAP = 150, MOVE_GAP = 30;
    var KEYS = { ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Enter: '↵', Backspace: '⌫', Delete: '⌦', ' ': '␣', Escape: 'Esc', Tab: '⇥' };
    var d = document, done = false, timer = null, lastAt = -1e9, last = null, lastLook = '', lastCss = null;
    var send = function (m, tr) { m.at = performance.now(); try { port.postMessage(m, tr || []); } catch (_e) { /* closed */ } };
    var vtype = (function () {
      if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) return null;
      var l = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4;codecs=avc1', 'video/mp4'];
      for (var i = 0; i < l.length; i++) if (MediaRecorder.isTypeSupported(l[i])) return l[i];
      return null;
    })();
    var seg = null, nSeg = 0, videoOff = !vtype, pics = new WeakMap();
    // the game's sounds: every node that plays to the speakers plays into one recording too ('as', 'ad', 'ae'); a
    // second sound context (a game that makes one per sound) is mixed into the first one's
    var atype = (function () {
      if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) return null;
      var l = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
      for (var i = 0; i < l.length; i++) if (MediaRecorder.isTypeSupported(l[i])) return l[i];
      return null;
    })();
    var snd = null, sndOff = !atype || typeof tap !== 'function', heard = [], others = [];
    function hear(node) {
      if (done || sndOff) return;
      try {
        var ac = node.context, to = null;
        if (!snd) {
          var dest = ac.createMediaStreamDestination();
          var rec = new MediaRecorder(dest.stream, { mimeType: atype, audioBitsPerSecond: 64000 });
          snd = { ac: ac, dest: dest, rec: rec };
          rec.ondataavailable = function (e) { if (e.data && e.data.size) send({ k: 'ad', data: e.data }); };
          rec.onstop = function () { send({ k: 'ae' }); };
          send({ k: 'as', type: rec.mimeType || atype });
          rec.start(1000);
          if (d.hidden) rec.pause();
        }
        if (ac === snd.ac) to = snd.dest;
        else {
          for (var i = 0; i < others.length; i++) if (others[i].ac === ac) to = others[i].dest;
          if (!to) {
            if (others.length >= 16) return;
            to = ac.createMediaStreamDestination();
            var src = snd.ac.createMediaStreamSource(to.stream);
            src.connect(snd.dest);
            others.push({ ac: ac, dest: to, src: src });
          }
        }
        for (var j = 0; j < heard.length; j++) if (heard[j][0] === node && heard[j][1] === to) return;
        node.connect(to);
        if (heard.length < 500) heard.push([node, to]);
      } catch (_e) { if (!snd) sndOff = true; }
    }
    function endSound() {
      heard.forEach(function (p) { try { p[0].disconnect(p[1]); } catch (_e) { /* not connected */ } });
      others.forEach(function (o) { try { o.src.disconnect(); } catch (_e) { /* not connected */ } });
      heard = []; others = [];
      if (snd) try { if (snd.rec.state !== 'inactive') snd.rec.stop(); } catch (_e) { /* stopped */ }
    }
    // copies are made in a document without a window: a copy in this page would load its pictures all over again
    var inert = d.implementation.createHTMLDocument('');
    function mainCanvas() {
      var best = null, area = 120 * 120;
      d.querySelectorAll('canvas').forEach(function (c) { var a = c.clientWidth * c.clientHeight; if (a >= area) { best = c; area = a; } });
      return best;
    }
    function endSeg() {
      if (!seg) return;
      try { if (seg.rec.state !== 'inactive') seg.rec.stop(); } catch (_e) { /* stopped */ }
      seg = null;
    }
    function videoFor(c) {
      if (videoOff) return null;
      if (seg && seg.canvas === c && c.isConnected) return seg;
      endSeg();
      if (!c || typeof c.captureStream !== 'function') return null;
      try {
        var rec = new MediaRecorder(c.captureStream(30), { mimeType: vtype, videoBitsPerSecond: 900000 });
        var s = { n: nSeg++, rec: rec, canvas: c };
        rec.ondataavailable = function (e) { if (e.data && e.data.size) send({ k: 'vd', n: s.n, data: e.data }); };
        rec.onstop = function () { send({ k: 've', n: s.n }); };
        send({ k: 'vs', n: s.n, type: rec.mimeType || vtype });
        rec.start(1000);
        if (d.hidden) rec.pause();
        seg = s;
        return s;
      } catch (_e) { videoOff = true; return null; }
    }
    var scratchK = null, scratchG = null;
    function picture(c, at) {
      var p = pics.get(c);
      if (p && at - p.at < PIC_GAP) return p.src;
      var src = '';
      try {
        var w = Math.min(c.width, 480), hh = Math.round((c.height * w) / (c.width || 1));
        if (w > 0 && hh > 0) {
          if (!scratchK) { scratchK = d.createElement('canvas'); scratchG = scratchK.getContext('2d'); }
          if (scratchK.width !== w || scratchK.height !== hh) { scratchK.width = w; scratchK.height = hh; }
          else scratchG.clearRect(0, 0, w, hh);
          scratchG.drawImage(c, 0, 0, w, hh);
          src = scratchK.toDataURL('image/jpeg', 0.6);
        }
      } catch (_e) { src = ''; }
      pics.set(c, { at: at, src: src });
      return src;
    }
    function styles() {
      var t = '';
      d.querySelectorAll('style').forEach(function (s) { t += s.textContent + '\n'; });
      try {
        (d.adoptedStyleSheets || []).forEach(function (sh) { for (var i = 0; i < sh.cssRules.length; i++) t += sh.cssRules[i].cssText + '\n'; });
      } catch (_e) { /* none */ }
      return t;
    }
    var attrs = function (el) { return { c: (el && el.getAttribute('class')) || '', s: (el && el.getAttribute('style')) || '' }; };
    function serialize(at) {
      var body = d.body;
      if (!body) return null;
      var main = mainCanvas();
      var v = main ? videoFor(main) : (endSeg(), null);
      var fix = body.querySelectorAll('canvas,input,textarea,select');
      var clone = inert.importNode(body, true);
      var copies = clone.querySelectorAll('canvas,input,textarea,select');
      for (var k = 0; k < fix.length; k++) {
        var el = fix[k], c = copies[k];
        if (!c) continue;
        var tag = el.tagName;
        if (tag !== 'CANVAS' && el === d.activeElement) c.setAttribute('data-clip-focus', '');
        if (tag === 'CANVAS') {
          if (el === main && v) {
            c.setAttribute('data-clip-v', String(v.n));
            c.setAttribute('data-clip-w', String(el.clientWidth));
            c.setAttribute('data-clip-h', String(el.clientHeight));
            continue;
          }
          var img = inert.createElement('img'), src = picture(el, at);
          for (var i = 0; i < el.attributes.length; i++) { var a = el.attributes[i]; if (a.name !== 'width' && a.name !== 'height') img.setAttribute(a.name, a.value); }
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
        else if (tag === 'SELECT') for (var j = 0; j < c.options.length; j++) { if (el.options[j] && el.options[j].selected) c.options[j].setAttribute('selected', ''); else c.options[j].removeAttribute('selected'); }
      }
      clone.querySelectorAll('script,noscript,template').forEach(function (s) { s.remove(); });
      return clone.innerHTML;
    }
    function snap() {
      timer = null;
      if (done || d.hidden) return;
      var at = performance.now();
      lastAt = at;
      var html;
      try { html = serialize(at); } catch (_e) { return; }
      if (html == null) return;
      var css = styles();
      if (css !== lastCss) { lastCss = css; send({ k: 'css', css: css }); }
      var root = attrs(d.documentElement), body = attrs(d.body), look = JSON.stringify([root, body, innerWidth, innerHeight]);
      if (html === last && look === lastLook) return;
      last = html; lastLook = look;
      send({ k: 'f', html: html, w: innerWidth, h: innerHeight, root: root, body: body });
    }
    function soon() {
      if (timer || done) return;
      timer = setTimeout(snap, Math.max(0, GAP - (performance.now() - lastAt)));
    }
    var obs = new MutationObserver(soon);
    obs.observe(d.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
    var tick = setInterval(function () {
      if (done || d.hidden) return;
      var canvases = d.querySelectorAll('canvas');
      if (!canvases.length) return;
      if (seg && seg.canvas && seg.canvas.isConnected && canvases.length === 1 && canvases[0] === seg.canvas) return;
      soon();
    }, PIC_GAP);
    var FIELD = ['input', 'change', 'focusin', 'focusout'];
    FIELD.forEach(function (n) { d.addEventListener(n, soon, true); });
    addEventListener('resize', soon);
    // taps, drags and keys: [ms, 'd'|'m'|'u', x, y, touch] in the page's own pixels, [ms, 'k', key]; sent in batches
    var batch = [], flushT = null, pressed = 0, lastMove = -1e9;
    function flush() { flushT = null; if (batch.length) { send({ k: 'i', e: batch }); batch = []; } }
    function push(e) { batch.push(e); if (batch.length >= 300) flush(); else if (!flushT) flushT = setTimeout(flush, 100); }
    function onPointer(e) {
      if (done || d.hidden || e.isPrimary === false) return;
      var kind = e.type === 'pointerdown' ? 'd' : e.type === 'pointermove' ? 'm' : 'u';
      if (kind === 'u' && !pressed) return;
      var at = performance.now();
      if (kind === 'm') { if (at - lastMove < MOVE_GAP) return; lastMove = at; }
      pressed = kind === 'd' ? 1 : kind === 'u' ? 0 : pressed;
      push([at, kind, Math.round(e.clientX), Math.round(e.clientY), e.pointerType === 'mouse' ? 0 : 1]);
    }
    function onKey(e) {
      if (done || d.hidden || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      if (e.target && e.target.type === 'password') return;
      var key = e.key && e.key.length === 1 ? e.key.toUpperCase() : KEYS[e.key];
      if (key) push([performance.now(), 'k', key]);
    }
    var PE = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'];
    PE.forEach(function (n) { addEventListener(n, onPointer, { capture: true, passive: true }); });
    addEventListener('keydown', onKey, true);
    function onVis() {
      if (seg) try { if (d.hidden) seg.rec.pause(); else seg.rec.resume(); } catch (_e) { /* not recording */ }
      if (snd) try { if (d.hidden) snd.rec.pause(); else snd.rec.resume(); } catch (_e) { /* not recording */ }
      if (!d.hidden) soon();
    }
    d.addEventListener('visibilitychange', onVis);
    function stop() {
      if (done) return;
      snap();
      done = true;
      flush();
      clearTimeout(timer);
      clearTimeout(flushT);
      clearInterval(tick);
      obs.disconnect();
      FIELD.forEach(function (n) { d.removeEventListener(n, soon, true); });
      removeEventListener('resize', soon);
      PE.forEach(function (n) { removeEventListener(n, onPointer, { capture: true, passive: true }); });
      removeEventListener('keydown', onKey, true);
      d.removeEventListener('visibilitychange', onVis);
      endSeg();
      if (untap) untap();
      endSound();
    }
    port.onmessage = function (e) { if (e.data && e.data.k === 'stop') stop(); };
    // the page gone (a restart makes a new frame): the app keeps what it has
    addEventListener('pagehide', stop);
    var untap = sndOff ? null : tap(hear);
    soon();
  };
  /** frameRecorder as source text, for the frame to run. */
  const RECORDER = '(' + frameRecorder + ')';

  /** A game in a sandboxed frame (game: { id, name, href, frame: true }; ids like 'pack:<id>' and 'ai:<id>' stay apart
      from the app's games). One per open game screen, so the camera stays ready from round to round:
      begin() as a round starts (a round that was still running is thrown away, a finished one saved now),
      finish(o) → the clip's id or null as it ends, close() when the player leaves the game.
      begin(send): send(message, transfer) posts to the game's frame, which runs message.src (frameRecorder) with
      message.port (and message.sound: whether it records the game's own sounds); without it, or without MessageChannel,
      only the camera and microphone are recorded. */
  function framed(game) {
    const g = Object.assign({}, game, { frame: true });
    let rec = null, last = null, closed = false;
    framedOpen++;
    return {
      begin(send) {
        if (closed) return;
        if (last) { last.stop(); last = null; }
        if (rec) rec.stop();
        rec = null;
        const ch = typeof send === 'function' && typeof MessageChannel !== 'undefined' ? new MessageChannel() : null;
        const sound = !!want.sound(g); // the game's own sounds in the replay (the frame's Web Audio)
        try { rec = start(g, document.createElement('div'), { mode: 'solo' }, ch ? { port: ch.port1, sound } : null); } catch (e) { console.warn('[Playdeck] clip', e); }
        if (!ch) return;
        if (!rec) { ch.port1.close(); return; }
        try { send({ src: RECORDER, port: ch.port2, sound }, [ch.port2]); } catch (e) { console.warn('[Playdeck] clip: frame not reached', e); }
      },
      finish(o) {
        if (!rec) return null;
        const id = rec.finish(o);
        last = rec;
        rec = null;
        return id;
      },
      get recording() { return !!rec; },
      close() {
        if (closed) return;
        closed = true;
        if (rec) rec.stop();
        if (last) last.stop();
        rec = last = null;
        framedOpen = Math.max(0, framedOpen - 1);
        setTimeout(idle, 0);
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
      the microphone and the game sounds, and whether the REC badge shows, each as for all games (Settings) or otherwise
      for this game only. */
  function rows(game) {
    const S = App.shell, T = App.T;
    if (!can(game) || !S.gsRow) return null;
    const list = [['cam', 'camera', T('Camera', 'Camera'), want.cam], ['mic', 'mic', T('Microphone', 'Microfoon'), want.mic], ['sound', 'volume', T('Game sounds', 'Spelgeluiden'), want.sound], ['badgeShow', 'eye', T('REC badge', 'REC-knopje'), want.badgeShow]].map(([k, ic, label, get]) => {
      const sub = () => (want.own(k, game) ? T('Only for this game', 'Alleen bij dit spel') : T('As for all games', 'Zoals bij alle spellen'));
      const row = S.gsRow({ icon: ic, cls: 'gs-rec-' + k, label, sub: sub(), pressed: get(game), onclick: () => {
        const on = !get(game);
        const set = () => {
          want.set(k, game, on);
          row.setAttribute('aria-pressed', String(get(game)));
          row.querySelector('.gs-rl small').textContent = sub();
        };
        if (on && (k === 'cam' || k === 'mic')) ask(k).then((ok) => ok && set());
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
    framed,
    want,
    can,
    ask,
    trim,
    tip,
    rows,
    list,
    get: (id) => list().find((x) => x.id === id) || null,
    /** The whole clip, or null: { meta, body, videos: [Blob|null], av: Blob|null, ga: Blob|null }. body: { w, h, cls,
        style, f: [[ms, html]], s: [{ t0, t1 }] (canvas videos), i: [[ms, kind, …]] (input), a: { t0, t1, cam, mic } (av),
        ga: { t0, t1 } (the own sounds of a game in a frame) }. */
    load(id) {
      const meta = App.clips.get(id);
      if (!meta) return Promise.resolve(null);
      return Promise.resolve(saving[id]).then(() => DB().get('clips', id)).then((rec) => {
        if (!rec) return null;
        return unpack(rec).then((text) => ({
          meta: App.clips.get(id) || meta, body: JSON.parse(text),
          videos: (rec.videos || []).map((v, k) => (v ? new Blob([v], { type: (rec.types || [])[k] || 'video/webm' }) : null)),
          av: rec.av ? new Blob([rec.av], { type: rec.avType || 'audio/webm' }) : null,
          ga: rec.ga ? new Blob([rec.ga], { type: rec.gaType || 'audio/webm' }) : null,
        }));
      }).catch((e) => { console.warn('[Playdeck] clip could not be read', e); return null; });
    },
    remove(id) {
      App.profile.set('clips', list().filter((x) => x.id !== id));
      if (DB()) DB().del('clips', id).catch(() => {});
    },
  };
})(window.App);
