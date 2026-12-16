/* QR codes: generating (vendor/qrcode.js, MIT) and scanning with the camera
   (BarcodeDetector where available, otherwise vendor/jsqr.js, Apache-2.0, loaded only when needed). */
(function (App) {
  'use strict';
  const { h, icon } = App;

  function loadScript(src) {
    return new Promise((res, rej) => {
      if (document.querySelector('script[data-src="' + src + '"]')) return res();
      const s = document.createElement('script');
      s.src = src; s.dataset.src = src; s.onload = res; s.onerror = rej;
      document.head.appendChild(s);
    });
  }

  /* vendor/qrcode.js is not loaded at startup (the startup budget in tools/check.mjs): it loads the first time a QR code
     is drawn, or while the browser is idle. Until then App.qr.svg() returns a placeholder that is filled in once the
     library is there, so callers can keep using it synchronously. App.qr.ready() resolves when it can draw. */
  const LIB = 'js/vendor/qrcode.js';
  let lib = null;
  const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  function fill() {
    document.querySelectorAll('.qr-pending').forEach((el) => {
      let svg = null;
      try { svg = draw(el.dataset.qr, +el.dataset.cell || 4); } catch (_e) { /* too long for a QR code */ }
      if (svg) el.outerHTML = svg; else el.remove();
    });
  }
  function ready() {
    if (typeof window.qrcode === 'function') return Promise.resolve(true);
    if (!lib) {
      lib = new Promise((res) => {
        const s = document.createElement('script');
        s.src = LIB;
        s.onload = () => { fill(); res(true); };
        s.onerror = () => { s.remove(); lib = null; res(false); };
        document.head.appendChild(s);
      });
    }
    return lib;
  }

  function draw(text, cell) {
    if (typeof window.qrcode !== 'function') return null;
      const mode = /^[0-9A-Z $%*+\-./:]+$/.test(text) ? 'Alphanumeric' : 'Byte';
      const make = (lvl) => { const q = window.qrcode(0, lvl); q.addData(text, mode); q.make(); return q; };
      let q = make('M');
      if (q.getModuleCount() > 53) q = make('L');
      const n = q.getModuleCount(), c = cell || 4, m = 4;
      let d = '';
      for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) d += `M${k + m} ${r + m}h1v1h-1z`;
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n + 2 * m} ${n + 2 * m}" width="${(n + 2 * m) * c}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
  }

  App.qr = {
    /** SVG string of a QR code. Text made only of QR alphanumeric characters (such as Nearby codes) uses the denser
        alphanumeric mode. Error correction M while the code stays small, otherwise L: fewer, larger cells scan faster.
        Before the library has loaded: a placeholder that becomes the code (see above). */
    svg(text, cell) {
      const svg = draw(text, cell);
      if (svg) return svg;
      ready();
      return `<span class="qr-pending" role="img" aria-label="QR" data-qr="${esc(text)}" data-cell="${cell || 4}"></span>`;
    },
    ready,

    /** Opens the camera and returns the first QR text read (or null when cancelled). */
    scan(opts) {
      opts = opts || {};
      return new Promise((resolve) => {
        let stream = null, stopped = false, detector = null, close;
        const video = h('video', { playsinline: true, muted: true, autoplay: true, class: 'scan-video' });
        const status = h('p', { class: 'sub', style: { textAlign: 'center' } }, App.T('Starting camera…', 'Camera starten…'));
        const paste = h('textarea', { class: 'scan-paste', placeholder: App.T('Or paste the code here…', 'Of plak hier de code…'), rows: 3 });
        paste.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && paste.value.trim()) { e.preventDefault(); finish(paste.value.trim()); } });
        const canPaste = !!(navigator.clipboard && navigator.clipboard.readText);
        const finish = (val) => {
          if (stopped) return;
          stopped = true;
          if (stream) stream.getTracks().forEach((t) => t.stop());
          close();
          resolve(val);
        };
        const pasteFromClip = async () => {
          try {
            const text = String(await navigator.clipboard.readText() || '').trim();
            if (text) finish(text);
            else App.toast(App.T('Clipboard is empty', 'Klembord is leeg'));
          } catch (e) { paste.focus(); }
        };
        close = App.modal((c) => [
          h('h2', null, opts.title || App.T('Scan the QR code', 'Scan de QR-code')),
          opts.sub ? h('p', { class: 'sub' }, opts.sub) : null,
          h('div', { class: 'scan-frame' }, video, h('i', { class: 'scan-corners' })),
          status,
          paste,
          h('div', { class: 'actions' },
            h('button', { class: 'btn', onclick: () => finish(null) }, App.T('Cancel', 'Annuleren')),
            canPaste ? h('button', { class: 'btn', onclick: pasteFromClip }, icon('copy'), App.T('Paste', 'Plakken')) : null,
            h('button', { class: 'btn primary', onclick: () => paste.value.trim() && finish(paste.value.trim()) }, App.T('Use code', 'Gebruik code'))),
        ], { dismiss: false, onClose: () => finish(null) });

        (async () => {
          try {
            // Ask for HD: dense codes need pixels. Fall back to any camera if that is refused.
            const want = { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } };
            try { stream = await navigator.mediaDevices.getUserMedia({ video: want, audio: false }); }
            catch (e) { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }); }
            if (stopped) return stream.getTracks().forEach((t) => t.stop());
            const track = stream.getVideoTracks()[0];
            try {
              // keep refocusing: a phone held close to a screen otherwise stays blurry
              const caps = track.getCapabilities ? track.getCapabilities() : {};
              if (caps.focusMode && caps.focusMode.includes('continuous')) await track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] });
            } catch (e) {}
            video.srcObject = stream;
            await video.play().catch(() => {});
            status.textContent = App.T("Point the camera at the other device's QR code. Hold it about 20 cm away.", 'Richt de camera op de QR-code van het andere toestel. Houd hem op zo\'n 20 cm afstand.');
            if ('BarcodeDetector' in window) {
              try {
                const fm = window.BarcodeDetector.getSupportedFormats ? await window.BarcodeDetector.getSupportedFormats() : ['qr_code'];
                if (fm.includes('qr_code')) detector = new window.BarcodeDetector({ formats: ['qr_code'] });
              } catch (e) { detector = null; }
            }
            if (!detector) await loadScript('js/vendor/jsqr.js');
            const cv = document.createElement('canvas'), g = cv.getContext('2d', { willReadFrequently: true });
            let frame = 0;
            // jsQR: alternate the centre of the image at full detail (where the user aims) with the whole image
            const readJsQR = () => {
              const vw = video.videoWidth, vh = video.videoHeight;
              if (!vw || !vh) return null;
              let sx = 0, sy = 0, sw = vw, sh = vh;
              if (frame % 3 !== 2) { const side = Math.round(Math.min(vw, vh) * 0.8); sx = (vw - side) >> 1; sy = (vh - side) >> 1; sw = sh = side; }
              const scale = Math.min(1, 900 / Math.max(sw, sh)), w = Math.round(sw * scale), hh = Math.round(sh * scale);
              if (cv.width !== w || cv.height !== hh) { cv.width = w; cv.height = hh; }
              g.drawImage(video, sx, sy, sw, sh, 0, 0, w, hh);
              const r = window.jsQR(g.getImageData(0, 0, w, hh).data, w, hh, { inversionAttempts: frame % 4 === 3 ? 'attemptBoth' : 'dontInvert' });
              return r && r.data;
            };
            const next = () => {
              if (stopped) return;
              if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(() => tick());
              else requestAnimationFrame(() => tick());
            };
            const tick = async () => {
              if (stopped) return;
              frame++;
              if (video.readyState >= 2) {
                try {
                  if (detector) {
                    const codes = await detector.detect(video);
                    const hit = codes && codes.find((c) => c.rawValue);
                    if (hit) return finish(hit.rawValue);
                  } else if (window.jsQR) {
                    const v = readJsQR();
                    if (v) return finish(v);
                  }
                } catch (e) {}
              }
              next();
            };
            next();
          } catch (e) {
            status.textContent = App.T('No access to the camera. Paste the code below, or allow camera access in your browser.', 'Geen toegang tot de camera. Plak de code hieronder, of geef de camera toestemming in je browser.');
          }
        })();
      });
    },
  };
  /** Keeps the screen on while a code is shown (so it doesn't dim while the other player aims). Returns release(). */
  App.qr.keepAwake = () => App.wake.hold(); // the shared lock (js/core/display.js): asks again after the tab was hidden
  App.qr.icon = icon;
})(window.App);
