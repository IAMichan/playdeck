/* Display and accessibility settings (Settings > Accessibility and display, js/shell/display-settings.js), kept under
   'playdeck:display' like the theme, and synced to your other devices when you are signed in (js/core/cloud.js).
   Runs in <head> right after js/boot.js, before the first paint, so a large text size or high contrast never flashes:
   - root attributes that css/a11y.css styles: data-cb="on" (colour-blind friendly), data-contrast="more",
     data-text="1..3" (text size) and data-motion="reduce" | "full" (overrides prefers-reduced-motion)
   - App.reducedMotion(): the one check for motion in scripts (confetti, smooth scrolling, games)
   - App.wake.hold(): the shared screen wake lock (QR codes, party games, the builder and "Keep screen on")
   Text size and the motion override also rewrite the app's own CSS in place (see patchSheet): every font size in px
   is multiplied by --pd-ts, and every @media (prefers-reduced-motion: reduce) block follows the override. */
(function () {
  'use strict';
  const App = (window.App = window.App || {});
  const KEY = 'playdeck:display';
  const DEFAULTS = { cb: false, contrast: false, text: 0, motion: 'system', wake: false };
  /** Text size steps: default, large, larger, largest. */
  const SCALE = [1, 1.15, 1.3, 1.45];
  const root = document.documentElement;
  const mq = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  const listeners = [];

  function read() {
    let v = null;
    try { v = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { /* no storage: defaults */ }
    const o = Object.assign({}, DEFAULTS, v && typeof v === 'object' ? v : null);
    o.cb = !!o.cb; o.contrast = !!o.contrast; o.wake = !!o.wake;
    o.text = Math.max(0, Math.min(SCALE.length - 1, Math.round(+o.text) || 0));
    if (o.motion !== 'reduce' && o.motion !== 'full') o.motion = 'system';
    return o;
  }
  let cur = read();

  const reducedMotion = () => (cur.motion === 'reduce' ? true : cur.motion === 'full' ? false : !!(mq && mq.matches));

  /* ---------- rewriting the CSS in place ---------- */
  const RM = /\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)/;
  const mediaOrig = new WeakMap(); // CSSMediaRule → its own media text
  const scaled = new WeakSet(); // style rules whose px font sizes already follow --pd-ts
  let scaleText = false; // only rewrite font sizes once someone picks a larger size

  function eachRule(list, fn) {
    for (let i = 0; i < list.length; i++) {
      const r = list[i];
      fn(r);
      if (r.cssRules) eachRule(r.cssRules, fn);
    }
  }
  /** Which sizes grow: px values from 6px (SVG text in viewBox units like .44px must not) up to 24px. Larger text is
      already easy to read and mostly sits in a fixed spot: letters on a game tile, a score, a heading. */
  const sizeOk = (n) => n >= 6 && n < 24;
  const scalable = (v) => !!v && v.indexOf('px') >= 0 && v.indexOf('var(') < 0 && v.indexOf('--pd-ts') < 0
    && (v.match(/-?\d*\.?\d+px/g) || []).every((n) => sizeOk(parseFloat(n)));
  function patchRule(r) {
    if (r.media && typeof r.media.mediaText === 'string' && r.cssRules) {
      let orig = mediaOrig.get(r);
      if (orig == null) {
        if (!RM.test(r.media.mediaText)) return;
        mediaOrig.set(r, (orig = r.media.mediaText));
      }
      const want = cur.motion === 'system' ? orig
        : orig.replace(RM, '').trim() === '' ? (cur.motion === 'reduce' ? 'all' : 'not all')
          : orig.replace(RM, cur.motion === 'reduce' ? '(min-width: 0px)' : '(max-width: 0px)');
      if (r.media.mediaText !== want) r.media.mediaText = want;
      return;
    }
    if (!scaleText || !r.style || scaled.has(r)) return;
    scaled.add(r);
    for (const p of ['font-size', 'line-height']) {
      const v = r.style.getPropertyValue(p);
      if (scalable(v)) r.style.setProperty(p, `calc((${v}) * var(--pd-ts, 1))`, r.style.getPropertyPriority(p));
    }
    // font: 800 13px var(--round): with a var() in it the browser keeps the shorthand as written (no font-size to read),
    // so the size (and a line height in px) is rewritten inside it
    const f = r.style.getPropertyValue('font');
    if (f && f.indexOf('var(') >= 0 && f.indexOf('--pd-ts') < 0 && /\dpx/.test(f)) {
      const g = f.replace(/(^|[\s/])(\d*\.?\d+)px(?=[\s/]|$)/g, (m, pre, n) => (sizeOk(parseFloat(n)) ? `${pre}calc(${n}px * var(--pd-ts, 1))` : m));
      if (g !== f) r.style.setProperty('font', g, r.style.getPropertyPriority('font'));
    }
  }
  function patchSheet(sheet) {
    if (!scaleText && !motionTouched) return;
    let rules;
    try { rules = sheet && sheet.cssRules; } catch { return; } // another origin: not ours
    if (rules) eachRule(rules, patchRule);
  }
  const patchAll = () => { for (let i = 0; i < document.styleSheets.length; i++) patchSheet(document.styleSheets[i]); };
  // a game's CSS arrives later (App.injectCss) and a page may add a stylesheet: patch those as they come
  if (window.MutationObserver) {
    new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => {
      if (n.tagName === 'STYLE') patchSheet(n.sheet);
      else if (n.tagName === 'LINK' && /stylesheet/i.test(n.rel)) { if (n.sheet) patchSheet(n.sheet); n.addEventListener('load', () => patchSheet(n.sheet)); }
    }))).observe(document.head || root, { childList: true, subtree: true });
  }

  let motionTouched = false; // the media blocks only need a walk once the override was used
  function apply() {
    const set = (k, v) => { if (v == null) delete root.dataset[k]; else root.dataset[k] = v; };
    set('cb', cur.cb ? 'on' : null);
    set('contrast', cur.contrast ? 'more' : null);
    set('text', cur.text ? String(cur.text) : null);
    set('motion', cur.motion === 'system' ? null : cur.motion);
    if (cur.text) scaleText = true;
    if (cur.motion !== 'system') motionTouched = true;
    if (scaleText || motionTouched) patchAll();
  }
  apply();

  /* ---------- the shared screen wake lock ---------- */
  /** Keeps the screen on while at least one holder wants it; asks again when the page becomes visible
      (the browser drops the lock whenever the tab is hidden). hold() returns release(). */
  const wake = (function () {
    const holders = new Set();
    let lock = null, asking = false;
    const supported = () => !!(navigator.wakeLock && navigator.wakeLock.request);
    function sync() {
      if (!supported()) return;
      if (holders.size && !lock && !asking && document.visibilityState === 'visible') {
        asking = true;
        navigator.wakeLock.request('screen').then((l) => {
          asking = false;
          if (!holders.size) { l.release().catch(() => {}); return; }
          lock = l;
          l.addEventListener('release', () => { if (lock === l) lock = null; });
        }, () => { asking = false; });
      } else if (!holders.size && lock) {
        const l = lock;
        lock = null;
        l.release().catch(() => {});
      }
    }
    document.addEventListener('visibilitychange', sync);
    return {
      supported,
      active: () => !!lock,
      held: () => holders.size > 0,
      hold() {
        const token = {};
        holders.add(token);
        sync();
        return () => { if (holders.delete(token)) sync(); };
      },
    };
  })();

  App.reducedMotion = reducedMotion;
  App.wake = wake;
  App.display = {
    DEFAULTS, SCALE,
    get: () => Object.assign({}, cur),
    /** Change one or more settings, e.g. set({ cb: true }); saves, applies at once and tells the listeners. */
    set(patch) {
      cur = Object.assign({}, cur, patch);
      try { localStorage.setItem(KEY, JSON.stringify(cur)); } catch { /* stays for this visit */ }
      if (App.store && App.store.onChange) try { App.store.onChange('display'); } catch { /* no sync */ }
      App.display.reload();
    },
    /** Read the stored settings again and apply them (another tab, or a change from another device). */
    reload() {
      cur = read();
      apply();
      listeners.forEach((fn) => { try { fn(cur); } catch (e) { console.error(e); } });
    },
    /** fn(settings) after every change (here or from another tab); returns off(). */
    on(fn) { listeners.push(fn); return () => { const i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); }; },
    patchSheet,
  };
  // another tab changed it, or "Clear progress" put it back
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY && e.key !== null) return;
    App.display.reload();
  });
})();
