/* Feedback: toasts, vibration, sound (WebAudio) and confetti. */
(function (App) {
  'use strict';
  const { h } = App;
  /* ---------- feedback ---------- */
  /** Short message at the bottom. Optional action { label, run } adds a button;
      ms === Infinity keeps the toast until the button is used. */
  App.toast = function (msg, ms, action) {
    const box = document.getElementById('toasts');
    const t = h('div', { class: action ? 'toast has-action' : 'toast', role: 'status' }, action ? h('span', { class: 'toast-msg' }, msg) : msg);
    const close = () => {
      t.classList.add('out');
      setTimeout(() => t.remove(), 300);
    };
    if (action) t.appendChild(h('button', { type: 'button', class: 'toast-btn', onclick: () => { close(); action.run(); } }, action.label));
    box.appendChild(t);
    if (ms !== Infinity) setTimeout(close, ms || 1800);
  };
  App.vibrate = function (p) {
    if (App.store.get('haptics', true) && navigator.vibrate) {
      try { navigator.vibrate(p || 8); } catch (e) {}
    }
  };
  let actx = null, master = null;
  /** The app's audio: { ctx, out }; every sound goes through out, so a replay can record it (js/core/clip.js). Null without WebAudio. */
  App.audio = function () {
    try {
      if (!actx) {
        actx = new (window.AudioContext || window.webkitAudioContext)();
        master = actx.createGain();
        master.connect(actx.destination);
      }
      return { ctx: actx, out: master };
    } catch (e) { return null; }
  };
  /** Sound is on in the settings; silent under automation (Playwright and other WebDriver tools), so a test run makes no noise in any browser. */
  const soundOn = () => App.store.get('sound', true) && !navigator.webdriver;
  /* Browsers only let audio start right after a tap, and pause it again on their own: a locked screen, another app, a
     call or a notification (iOS calls that state 'interrupted', not 'suspended'). A sound that comes from a timer, like
     the time's-up bell, can't wake it then. So every tap anywhere wakes the audio, even when it makes no sound itself;
     a 1-sample silent buffer is what older iOS needs to really unlock it. */
  function wakeAudio() {
    if (!soundOn() || !App.audio() || actx.state === 'running') return;
    try {
      actx.resume().catch(() => {});
      const src = actx.createBufferSource();
      src.buffer = actx.createBuffer(1, 1, actx.sampleRate);
      src.connect(master);
      src.start(0);
    } catch (_e) {}
  }
  ['pointerdown', 'touchend', 'keydown', 'click'].forEach((ev) => document.addEventListener(ev, wakeAudio, { capture: true, passive: true }));
  document.addEventListener('visibilitychange', () => { if (!document.hidden && actx) wakeAudio(); });
  function play(freq, dur, type, vol) {
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = type || 'sine';
    o.frequency.value = freq;
    const t = actx.currentTime, d = dur || 0.12;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.08, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + d + 0.02);
  }
  App.tone = function (freq, dur, type, vol) {
    if (!soundOn()) return;
    try {
      if (!App.audio()) return;
      if (actx.state === 'running') return play(freq, dur, type, vol);
      // paused (also iOS 'interrupted'): try to resume, and play only if that works at once, never late at the next tap
      const asked = performance.now();
      actx.resume().then(() => { if (performance.now() - asked < 1000) play(freq, dur, type, vol); }).catch(() => {});
    } catch (_e) {}
  };
  /* An iPhone on silent plays no web audio at all. A sound that must be heard (the time's-up bell) switches the audio
     session to playback while it rings (Safari 16.4+, other browsers don't have navigator.audioSession), then back. */
  let loudT = 0;
  function loud(ms) {
    const as = navigator.audioSession;
    if (!as || !soundOn()) return;
    try {
      as.type = 'playback';
      clearTimeout(loudT);
      loudT = setTimeout(() => { try { as.type = 'auto'; } catch (_e) {} }, ms);
    } catch (_e) {}
  }
  App.sfx = {
    tap: () => App.tone(660, 0.05, 'sine', 0.04),
    soft: () => App.tone(420, 0.06, 'triangle', 0.05),
    good: () => { App.tone(660, 0.08, 'sine', 0.06); setTimeout(() => App.tone(990, 0.12, 'sine', 0.06), 70); },
    bad: () => App.tone(180, 0.18, 'square', 0.03),
    win: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => App.tone(f, 0.18, 'triangle', 0.07), i * 110)),
    lose: () => [392, 330, 262].forEach((f, i) => setTimeout(() => App.tone(f, 0.2, 'triangle', 0.06), i * 140)),
    // time's up: a bell rung three times (each strike a few sine partials that fade out like real metal)
    bell: () => (loud(2600), [0, 260, 520]).forEach((d) => setTimeout(() => {
      [[1, 0.12, 1.6], [2, 0.05, 1.1], [2.76, 0.04, 0.8], [5.4, 0.02, 0.4]].forEach(([m, v, dur]) => App.tone(880 * m, dur, 'sine', v));
    }, d)),
    levelUp: () => [523, 659, 784, 659, 784, 1047, 1319].forEach((f, i) => setTimeout(() => App.tone(f, i === 6 ? 0.32 : 0.12, 'triangle', 0.07), i * 85)),
  };

  App.confetti = function () {
    if (App.reducedMotion()) return;
    const cv = h('canvas', { class: 'confetti' });
    document.body.appendChild(cv);
    const dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
    const g = cv.getContext('2d');
    g.scale(dpr, dpr);
    // toy palette (css/app.css) with dark outlines
    const cols = ['#D6453D', '#EE8E33', '#F2C641', '#4E9F5E', '#2E9C9A', '#3A78C9', '#7B5CC8', '#E0679A'];
    const ps = App.range(110).map(() => ({
      x: innerWidth / 2 + (Math.random() - 0.5) * 120, y: innerHeight * 0.35,
      vx: (Math.random() - 0.5) * 12, vy: -Math.random() * 12 - 4,
      w: 5 + Math.random() * 5, h: 8 + Math.random() * 6, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4,
      c: cols[App.rand(cols.length)],
    }));
    let f = 0;
    (function loop() {
      g.clearRect(0, 0, innerWidth, innerHeight);
      ps.forEach((p) => {
        p.vy += 0.32; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c;
        g.globalAlpha = Math.max(0, 1 - f / 140);
        const ph = p.h * Math.abs(Math.cos(p.r * 2));
        g.fillRect(-p.w / 2, -ph / 2, p.w, ph);
        g.lineWidth = 1.2; g.strokeStyle = '#231F2A'; g.strokeRect(-p.w / 2, -ph / 2, p.w, ph);
        g.restore();
      });
      if (++f < 140) requestAnimationFrame(loop);
      else cv.remove();
    })();
  };

})(window.App);
