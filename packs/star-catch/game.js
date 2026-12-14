/* Star Catch: a community game from Playdeck's starter collection (docs/game-packs.md).
   Move the basket with a finger, the mouse or the arrow keys. Stars give a point, a rock costs one of three hearts.
   Everything falls a little faster with every star. */
Playdeck.register({
  mount(root, ctx) {
    const T = ctx.T;
    const W = 360, H = 520;
    const col = (k, fallback) => (ctx.theme.colors && ctx.theme.colors[k]) || fallback;
    const el = (tag, cls, text) => {
      const e = document.createElement(tag);
      if (cls) e.className = cls;
      if (text != null) e.textContent = text;
      return e;
    };
    const style = el('style');
    style.textContent = `
      .sc { width: 100%; max-width: 420px; display: flex; flex-direction: column; gap: 10px; align-items: center; text-align: center; }
      .sc h1 { margin: 0; font-size: 22px; }
      .sc canvas { width: 100%; height: auto; max-height: calc(100vh - 170px); aspect-ratio: ${W} / ${H}; object-fit: contain;
        border: 2px solid var(--edge); border-radius: 14px; background: var(--surface); touch-action: none; display: block; }
      .sc .msg { margin: 0; min-height: 1.4em; font-weight: 700; }
    `;
    document.head.appendChild(style);

    const box = el('div', 'sc');
    const canvas = el('canvas');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', T('Star Catch playing field', 'Speelveld van Sterrenvanger'));
    const g = canvas.getContext('2d');
    g.scale(dpr, dpr);
    const msg = el('p', 'msg', T('Tap the field to start. Drag or use the arrow keys.', 'Tik op het veld om te beginnen. Sleep of gebruik de pijltjestoetsen.'));
    box.append(el('h1', null, T('Star Catch', 'Sterrenvanger')), canvas, msg);
    root.append(box);

    const BASKET_W = 70, BASKET_H = 22, BASKET_Y = H - 40;
    let x = W / 2, target = W / 2, keys = 0;
    let items = [], score = 0, lives = 3, speed = 2.2, spawnIn = 0, running = false, done = false, last = 0, flash = 0;
    let best = ctx.storage.get('best', 0);

    function spawn() {
      const rock = ctx.rng() < Math.min(0.42, 0.22 + score * 0.006);
      items.push({ x: 20 + ctx.rng() * (W - 40), y: -20, r: rock ? 14 : 13, rock, spin: ctx.rng() * 6, vy: speed * (0.85 + ctx.rng() * 0.4) });
      spawnIn = Math.max(22, 60 - score * 1.2) * (0.7 + ctx.rng() * 0.6);
    }

    function star(cx, cy, r, rot) {
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = rot + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r;
        g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
      }
      g.closePath();
    }

    function draw() {
      g.clearRect(0, 0, W, H);
      if (flash > 0) { g.fillStyle = col('bad', '#d6453d'); g.globalAlpha = flash / 30; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
      for (const it of items) {
        if (it.rock) {
          g.fillStyle = col('muted', '#6b6257');
          g.beginPath(); g.arc(it.x, it.y, it.r, 0, Math.PI * 2); g.fill();
          g.fillStyle = col('ink', '#231f2a'); g.globalAlpha = 0.25;
          g.beginPath(); g.arc(it.x - 4, it.y - 3, 4, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
        } else {
          g.fillStyle = col('hi', '#f2c641');
          g.strokeStyle = col('edge', '#231f2a');
          g.lineWidth = 2;
          star(it.x, it.y, it.r, it.spin);
          g.fill(); g.stroke();
        }
      }
      // basket
      g.fillStyle = col('red', col('accent', '#d6453d'));
      g.strokeStyle = col('edge', '#231f2a');
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(x - BASKET_W / 2, BASKET_Y);
      g.lineTo(x + BASKET_W / 2, BASKET_Y);
      g.lineTo(x + BASKET_W / 2 - 10, BASKET_Y + BASKET_H);
      g.lineTo(x - BASKET_W / 2 + 10, BASKET_Y + BASKET_H);
      g.closePath();
      g.fill(); g.stroke();
      // score and hearts
      g.fillStyle = col('ink', '#231f2a');
      g.font = '800 22px system-ui, sans-serif';
      g.textAlign = 'left';
      g.fillText('★ ' + score, 12, 30);
      g.textAlign = 'right';
      g.fillStyle = col('bad', '#d6453d');
      g.fillText('♥'.repeat(lives) + '♡'.repeat(3 - lives), W - 12, 30);
      if (best) { g.fillStyle = col('muted', '#6b6257'); g.font = '700 13px system-ui, sans-serif'; g.fillText(T('best ', 'record ') + best, W - 12, 50); }
      if (!running) {
        g.fillStyle = col('ink', '#231f2a');
        g.textAlign = 'center';
        g.font = '900 28px system-ui, sans-serif';
        g.fillText(done ? T('Game over', 'Afgelopen') : T('Tap to start', 'Tik om te starten'), W / 2, H / 2);
      }
    }

    function step(t) {
      if (!running) return;
      const dt = Math.min(2.5, last ? (t - last) / 16.67 : 1);
      last = t;
      if (keys) target = Math.max(BASKET_W / 2, Math.min(W - BASKET_W / 2, target + keys * 7 * dt));
      x += (target - x) * Math.min(1, 0.35 * dt);
      spawnIn -= dt;
      if (spawnIn <= 0) spawn();
      for (const it of items) { it.y += it.vy * dt; it.spin += 0.04 * dt; }
      items = items.filter((it) => {
        const inBasket = it.y + it.r >= BASKET_Y && it.y - it.r <= BASKET_Y + BASKET_H && Math.abs(it.x - x) <= BASKET_W / 2 + it.r * 0.4;
        if (inBasket) {
          if (it.rock) { lives--; flash = 30; ctx.sound('bad'); ctx.vibrate(80); }
          else { score++; speed = Math.min(7, speed + 0.09); ctx.sound('good'); }
          return false;
        }
        return it.y - it.r < H;
      });
      if (flash > 0) flash -= dt;
      draw();
      if (lives <= 0) return end();
      requestAnimationFrame(step);
    }

    function start() {
      if (running || done) return;
      running = true;
      msg.textContent = T('Catch the stars, dodge the rocks!', 'Vang de sterren, ontwijk de stenen!');
      spawn();
      requestAnimationFrame(step);
    }

    function end() {
      running = false;
      done = true;
      const record = score > best;
      if (record) { best = score; ctx.storage.set('best', score); }
      msg.textContent = record && score ? T(`${score} stars, a new record!`, `${score} sterren, een nieuw record!`) : T(`${score} stars caught.`, `${score} sterren gevangen.`);
      ctx.sound(score >= 25 ? 'win' : 'lose');
      draw();
      ctx.finish({ win: score >= 25, score });
    }

    const toField = (e) => { const r = canvas.getBoundingClientRect(); return ((e.clientX - r.left) / r.width) * W; };
    canvas.addEventListener('pointerdown', (e) => { start(); target = toField(e); canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => { if (e.buttons || e.pointerType === 'mouse') target = toField(e); });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') { keys = -1; start(); e.preventDefault(); }
      else if (e.key === 'ArrowRight') { keys = 1; start(); e.preventDefault(); }
      else if (e.key === ' ' || e.key === 'Enter') { start(); e.preventDefault(); }
    });
    window.addEventListener('keyup', (e) => { if ((e.key === 'ArrowLeft' && keys < 0) || (e.key === 'ArrowRight' && keys > 0)) keys = 0; });
    draw();
  },
});
