/* In-app Game Studio & Playdeck Harness Wrapper (#/studio).
   Loaded on demand with css/studio.css and js/packs/rules.js (0 kB startup cost).
   Lets anyone create a game from a ready-made Playdeck Harness template, or wrap existing HTML/JS code
   with the Playdeck Harness, preview it live inside the real isolated pack.html sandbox, validate it against
   Playdeck's rules, install it straight into Community Games, download/share a .pack.json file for others,
   or export a ready-to-PR core game file (js/games/<id>.js). */
(function (App) {
  'use strict';
  const { h, icon, T } = App;
  const S = App.shell;
  const P = self.PlaydeckPacks;
  const STORE_KEY = 'studio:projects';
  const MAX_PROJECTS = 24;

  const slug = (s) => String(s || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 36) || 'my-game';

  const uid = () => 'st-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  /* ---------- ready-made Playdeck Harness templates ---------- */
  const TEMPLATES = () => [
    {
      key: 'arcade',
      icon: '🚀',
      art: 'rocket',
      cat: 'arcade',
      label: T('Arcade Action', 'Arcade-actie'),
      sub: T('Canvas game with touch buttons, particles & high score', 'Canvasspel met knoppen, deeltjes & record'),
      nameEn: 'Star Dash',
      nameNl: 'Sterrenrace',
      descEn: 'Catch golden stars and dodge falling meteors. Fast and smooth on phone or keyboard.',
      descNl: 'Vang gouden sterren en ontwijk vallende meteoren. Snel en soepel op telefoon of toetsenbord.',
      code: `// Playdeck Harness: responsive canvas, HUD, touch+keyboard controls, particles & sound included!
Playdeck.game({
  title: (T) => T('Star Dash', 'Sterrenrace'),
  icon: '🚀',
  howTo: (T) => T('Catch ⭐ and dodge ☄️! Use arrows or the buttons below.', 'Vang ⭐ en ontwijk ☄️! Gebruik pijltjes of de knoppen.'),
  width: 400,
  height: 540,
  controls: 'lr',
  buttons: { action: '⚡' },
  background: '#1B1D36',
  init(g) {
    g.lives = 3;
    g.level = 1;
    this.x = g.width / 2;
    this.items = [];
    this.dash = 0;
    this.spawn = 0;
  },
  update(dt, g) {
    const speed = (this.dash > 0 ? 430 : 250) * (1 + (g.level - 1) * 0.08);
    if (this.dash > 0) this.dash -= dt;
    if (g.pressed('action') && this.dash <= 0) { this.dash = 0.22; g.sfx('whoosh'); }
    if (g.down('left')) this.x -= speed * dt;
    if (g.down('right')) this.x += speed * dt;
    if (g.pointer.down) this.x += g.clamp(g.pointer.x - this.x, -speed * dt, speed * dt);
    this.x = g.clamp(this.x, 28, g.width - 28);

    this.spawn -= dt;
    if (this.spawn <= 0) {
      this.spawn = Math.max(0.28, 0.85 - g.level * 0.06);
      const bad = g.rng() < Math.min(0.45, 0.24 + g.level * 0.03);
      this.items.push({ x: 26 + g.rng() * (g.width - 52), y: -20, bad, vy: (140 + g.rng() * 90) * (1 + g.level * 0.1) });
    }
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.y += it.vy * dt;
      if (g.hit({ x: this.x, y: g.height - 56, r: 22 }, { x: it.x, y: it.y, r: 16 })) {
        this.items.splice(i, 1);
        if (it.bad) {
          g.lives--;
          g.sfx('hit');
          g.shake(8, 0.25);
          g.flash('#D6453D', 0.14);
          g.vibrate(40);
          if (g.lives <= 0) return g.lose();
        } else {
          g.addScore(10, it.x, it.y);
          g.sfx('coin');
          g.burst(it.x, it.y, { color: ['#F2C641', '#FFFFFF'], count: 10 });
          g.level = 1 + Math.floor(g.score / 50);
        }
        continue;
      }
      if (it.y > g.height + 30) this.items.splice(i, 1);
    }
  },
  draw(c, g) {
    // starry sky
    c.fillStyle = 'rgba(255,255,255,.35)';
    for (let i = 0; i < 24; i++) {
      const sx = (i * 97) % g.width;
      const sy = ((i * 53) + g.time * (20 + (i % 3) * 18)) % g.height;
      c.fillRect(sx, sy, 2, 2);
    }
    for (const it of this.items) g.emoji(it.bad ? '☄️' : '⭐', it.x, it.y, 28);
    g.emoji('🚀', this.x, g.height - 56, 36);
  },
});`,
    },
    {
      key: 'puzzle',
      icon: '🧩',
      art: 'puzzle',
      cat: 'puzzle',
      label: T('Grid Puzzle', 'Rasterpuzzel'),
      sub: T('DOM grid puzzle with seeded deals & move counter', 'Rasterpuzzel met seeded deals & zettenteller'),
      nameEn: 'Glow Grid',
      nameNl: 'Lichtraster',
      descEn: 'Tap a tile to flip it and its neighbours. Turn every tile golden in as few moves as possible!',
      descNl: 'Tik op een tegel om die en zijn buren om te draaien. Maak alle tegels goud in zo min mogelijk zetten!',
      code: `Playdeck.game({
  title: (T) => T('Glow Grid', 'Lichtraster'),
  icon: '🧩',
  howTo: (T) => T('Turn every tile golden! Tapping flips a tile and its neighbours.', 'Maak elke tegel goud! Tikken draait de tegel en zijn buren om.'),
  dom: true,
  controls: 'none',
  lowScoreWins: true,
  init(g) {
    const N = 4;
    const grid = Array(N * N).fill(true);
    const flip = (idx) => {
      const r = Math.floor(idx / N), c = idx % N;
      [[r, c], [r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].forEach(([rr, cc]) => {
        if (rr >= 0 && rr < N && cc >= 0 && cc < N) grid[rr * N + cc] = !grid[rr * N + cc];
      });
    };
    // Build backwards from solved state so every deal is guaranteed solvable!
    for (let i = 0; i < 6; i++) flip(g.rand(N * N));
    if (grid.every(Boolean)) flip(5);

    g.ctx.css('.gg{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;max-width:300px;margin:8px auto}.gg button{aspect-ratio:1;border:2px solid var(--edge);border-radius:12px;font-size:24px;cursor:pointer;box-shadow:0 3px 0 var(--edge);background:var(--bg)}.gg button.on{background:var(--hi)}');
    const board = g.ctx.h('div', { class: 'gg' });
    g.root.appendChild(board);

    const draw = () => {
      board.replaceChildren(...grid.map((on, i) => g.ctx.h('button', {
        type: 'button',
        class: on ? 'on' : '',
        onclick: () => {
          if (g.finished) return;
          flip(i);
          g.score++;
          g.sfx('tap');
          draw();
          if (grid.every(Boolean)) { g.sfx('win'); g.win(); }
        },
      }, on ? '✨' : '')));
    };
    draw();
  },
});`,
    },
    {
      key: 'reaction',
      icon: '🎯',
      art: 'target',
      cat: 'arcade',
      label: T('Target Tap', 'Doelwit tikken'),
      sub: T('Fast 20-second reflex game with combos', 'Snel reactiespel van 20 seconden met combo’s'),
      nameEn: 'Pop Sprint',
      nameNl: 'Knalsprint',
      descEn: 'Tap popping targets before they shrink away! Build streaks for bonus points in 20 seconds.',
      descNl: 'Tik op verschijnende doelen voordat ze verdwijnen! Bouw reeksen op voor bonuspunten in 20 seconden.',
      code: `Playdeck.game({
  title: (T) => T('Pop Sprint', 'Knalsprint'),
  icon: '🎯',
  howTo: (T) => T('Tap the targets fast! You have 20 seconds.', 'Tik snel op de doelen! Je hebt 20 seconden.'),
  width: 400,
  height: 480,
  controls: 'none',
  showTimer: true,
  init(g) {
    this.combo = 0;
    this.target = null;
    this.spawn = () => {
      this.target = { x: 46 + g.rng() * (g.width - 92), y: 46 + g.rng() * (g.height - 92), r: 34, age: 0, max: 1.5 };
    };
    this.spawn();
  },
  update(dt, g) {
    if (g.time >= 20) return g.over({ win: g.score >= 50 });
    this.target.age += dt;
    if (g.pointer.justDown) {
      if (g.dist(g.pointer.x, g.pointer.y, this.target.x, this.target.y) <= this.target.r + 8) {
        this.combo++;
        const pts = 5 + Math.min(this.combo, 10);
        g.addScore(pts, this.target.x, this.target.y);
        g.burst(this.target.x, this.target.y, { color: ['#F2C641', '#D6453D', '#3A78C9'] });
        g.sfx('coin');
        g.vibrate(10);
        this.spawn();
      } else {
        this.combo = 0;
        g.sfx('bad');
      }
    }
    if (this.target.age >= this.target.max) { this.combo = 0; this.spawn(); }
  },
  draw(c, g) {
    const t = this.target;
    const scale = 1 - (t.age / t.max) * 0.45;
    g.circle(t.x, t.y, t.r * scale, '#D6453D', true);
    g.circle(t.x, t.y, t.r * scale * 0.55, '#FFFCF5', false);
    g.circle(t.x, t.y, t.r * scale * 0.25, '#F2C641', false);
    g.text(Math.max(0, Math.ceil(20 - g.time)) + 's', g.width - 34, 24, { size: 18 });
  },
});`,
    },
    {
      key: 'quiz',
      icon: '🧠',
      art: 'quiz',
      cat: 'trivia',
      label: T('Quick Quiz', 'Snelle Quiz'),
      sub: T('Bilingual multiple-choice quiz with instant scoring', 'Tweetalige meerkeuzequiz met directe score'),
      nameEn: 'World Spark',
      nameNl: 'Wereldvonk',
      descEn: 'Answer fun general-knowledge questions as accurately as you can.',
      descNl: 'Beantwoord leuke kennisvragen zo goed mogelijk.',
      code: `Playdeck.game({
  title: (T) => T('World Spark', 'Wereldvonk'),
  icon: '🧠',
  howTo: (T) => T('Pick the right answer for each question!', 'Kies het juiste antwoord bij elke vraag!'),
  dom: true,
  controls: 'none',
  start: false,
  init(g) {
    const T = g.T;
    const qs = g.shuffle([
      { q: T('Which planet is known as the Red Planet?', 'Welke planeet heet de Rode Planeet?'), a: [T('Mars', 'Mars'), T('Venus', 'Venus'), T('Jupiter', 'Jupiter')], ok: 0 },
      { q: T('How many sides does a hexagon have?', 'Hoeveel zijden heeft een zeshoek?'), a: ['6', '5', '8'], ok: 0 },
      { q: T('Which ocean is the largest?', 'Welke oceaan is het grootst?'), a: [T('Pacific', 'Stille Oceaan'), T('Atlantic', 'Atlantische Oceaan'), T('Indian', 'Indische Oceaan')], ok: 0 },
      { q: T('What is 7 × 8?', 'Wat is 7 × 8?'), a: ['56', '54', '64'], ok: 0 },
      { q: T('Which animal is the fastest on land?', 'Welk landdier is het snelst?'), a: [T('Cheetah', 'Jachtluipaard'), T('Lion', 'Leeuw'), T('Horse', 'Paard')], ok: 0 },
    ]);
    g.ctx.css('.qq{max-width:420px;margin:0 auto;display:flex;flex-direction:column;gap:10px;text-align:center}.qq h3{margin:4px 0 8px;font-size:20px}');
    const box = g.ctx.h('div', { class: 'qq' });
    g.root.appendChild(box);
    let idx = 0;
    const show = () => {
      if (idx >= qs.length) return g.over({ win: g.score >= qs.length * 6 });
      const cur = qs[idx];
      const opts = g.shuffle(cur.a.map((label, i) => ({ label, good: i === cur.ok })));
      box.replaceChildren(
        g.ctx.h('small', null, T('Question ', 'Vraag ') + (idx + 1) + ' / ' + qs.length),
        g.ctx.h('h3', null, cur.q),
        ...opts.map((o) => g.ctx.h('button', {
          type: 'button',
          class: 'pd-btn',
          onclick: () => {
            if (o.good) { g.addScore(10); g.sfx('good'); g.toast(T('Correct!', 'Goed!')); }
            else { g.sfx('bad'); g.toast(T('Oops!', 'Helaas!')); }
            idx++;
            show();
          },
        }, o.label)));
    };
    show();
  },
});`,
    },
  ];

  /* ---------- auto-wrapper: wrap ANY pasted HTML or JS code in the Playdeck Harness ---------- */
  function wrapUserCode(raw, meta) {
    const src = String(raw || '').trim();
    if (!src) return '';
    // Already uses Playdeck harness? Leave intact.
    if (/Playdeck\.(?:register|game|wrapHtml)\s*\(/.test(src)) return src;
    // Standalone HTML document or HTML markup with tags -> Playdeck.wrapHtml(...)
    if (/<!doctype|<html|<body|<canvas|<div|<style|<script/i.test(src)) {
      return `// Wrapped automatically with the Playdeck Harness (theme, HUD, storage & sandbox bridge)\nPlaydeck.wrapHtml(${JSON.stringify(src)}, { hud: true });\n`;
    }
    // Plain JavaScript snippet -> wrap inside Playdeck.register with responsive canvas/stage & Playdeck bridge
    return `// Wrapped automatically with the Playdeck Harness\nPlaydeck.register({\n  mount(root, ctx) {\n    window.playdeck = Object.freeze({\n      version: 1,\n      score: (n) => { ctx.storage.set('lastScore', Number(n) || 0); },\n      gameOver: (r) => ctx.finish(r || { win: true }),\n      sound: ctx.sound,\n      vibrate: ctx.vibrate,\n      toast: ctx.toast,\n      storage: ctx.storage,\n    });\n    ${src.split('\n').join('\n    ')}\n  },\n});\n`;
  }

  /** Export a studio project as a ready-to-PR Playdeck core game (js/games/<id>.js) using App.registerGame. */
  function toCoreGameJs(p) {
    const id = slug(p.id || p.nameEn);
    const q = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    const today = new Date().toISOString().slice(0, 10);
    const author = /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/.test(p.author) ? p.author : 'your-github-name';
    const isHarness = /Playdeck\.game\s*\(/.test(p.code);
    if (isHarness) {
      const body = p.code.replace(/Playdeck\.game\s*\(\s*\{/, `App.registerGame({\n    id: '${id}',\n    name: T('${q(p.nameEn)}', '${q(p.nameNl || p.nameEn)}'),\n    cat: '${p.cat || 'arcade'}',\n    by: '${author}',\n    added: '${today}',\n    desc: T('${q(p.descEn)}', '${q(p.descNl || p.descEn)}'),\n    emoji: '${q(p.icon || '🎮')}',\n    help: T('<p>${q(p.descEn)}</p>', '<p>${q(p.descNl || p.descEn)}</p>'),\n    daily: true,`);
      return `/* ${p.nameEn} — exported from Playdeck Game Studio (App.registerGame harness). */\n(function (App) {\n  'use strict';\n  const T = App.T;\n  ${body}\n})(window.App);\n`;
    }
    return `/* ${p.nameEn} — exported from Playdeck Game Studio. */\n(function (App) {\n  'use strict';\n  const T = App.T;\n  App.registerGame({\n    id: '${id}',\n    name: T('${q(p.nameEn)}', '${q(p.nameNl || p.nameEn)}'),\n    cat: '${p.cat || 'arcade'}',\n    by: '${author}',\n    added: '${today}',\n    desc: T('${q(p.descEn)}', '${q(p.descNl || p.descEn)}'),\n    emoji: '${q(p.icon || '🎮')}',\n    help: T('<p>${q(p.descEn)}</p>', '<p>${q(p.descNl || p.descEn)}</p>'),\n    dom: true,\n    init(g) {\n      const Playdeck = { register: (obj) => obj && obj.mount && obj.mount(g.root, g.ctx) };\n      ${p.code.split('\n').join('\n      ')}\n    },\n  });\n})(window.App);\n`;
  }

  /* ---------- local project store ---------- */
  const loadProjects = () => App.store.get(STORE_KEY, []);
  const saveProjects = (list) => App.store.set(STORE_KEY, list.slice(0, MAX_PROJECTS));

  /** A project's icon for its draft pill: the illustrated tile of the template whose emoji it still has, else its own emoji. */
  function projectIcon(p) {
    const ic = (p.icon || '').trim() || '🎮';
    const tpl = TEMPLATES().find((t) => t.icon === ic);
    return tpl ? S.art(tpl.art, 'st-pill-art') : h('span', { class: 'st-pill-emoji', 'aria-hidden': 'true' }, ic);
  }

  function makeProject(tpl) {
    const profile = App.profile.active();
    return {
      uid: uid(),
      id: slug(tpl.nameEn) + '-' + Math.random().toString(36).slice(2, 5),
      nameEn: tpl.nameEn,
      nameNl: tpl.nameNl || tpl.nameEn,
      descEn: tpl.descEn,
      descNl: tpl.descNl || tpl.descEn,
      cat: tpl.cat || 'arcade',
      icon: tpl.icon || '🎮',
      author: (profile && profile.name) || 'Player',
      version: '1.0.0',
      license: 'MIT',
      code: tpl.code,
      updated: Date.now(),
    };
  }

  function buildPackObj(p) {
    const manifest = {
      id: slug(p.id || p.nameEn),
      name: p.nameNl && p.nameNl !== p.nameEn ? { en: p.nameEn.trim(), nl: p.nameNl.trim() } : p.nameEn.trim(),
      desc: p.descNl && p.descNl !== p.descEn ? { en: p.descEn.trim(), nl: p.descNl.trim() } : p.descEn.trim(),
      cat: p.cat || 'arcade',
      version: p.version || '1.0.0',
      author: (p.author || 'Player').trim(),
      license: p.license || 'MIT',
      ...(p.icon && p.icon.trim() ? { icon: p.icon.trim() } : {}),
    };
    return { playdeck: 'pack', v: 1, manifest, code: p.code || '' };
  }

  function themeTokens() {
    const cs = getComputedStyle(document.documentElement);
    const names = { bg: '--bg', surface: '--surface', ink: '--ink', muted: '--muted', line: '--line', edge: '--edge', accent: '--accent', 'accent-ink': '--accent-ink', hi: '--hi', 'hi-ink': '--hi-ink', ok: '--ok', bad: '--bad' };
    const colors = {};
    Object.keys(names).forEach((k) => { const v = cs.getPropertyValue(names[k]).trim(); if (v) colors[k] = v; });
    return { dark: S.theme && S.theme.current() === 'dark', colors };
  }

  function downloadText(filename, text, type) {
    const blob = new Blob([text], { type: type || 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = h('a', { href: url, download: filename, hidden: true });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  /* ---------- studio screen (#/studio) ---------- */
  let cleanup = null;
  S.studioCleanup = () => { if (cleanup) { const c = cleanup; cleanup = null; try { c(); } catch (e) { console.error(e); } } };

  function screen(root, param) {
    S.studioCleanup();
    let projects = loadProjects();
    if (!projects.length) {
      projects = [makeProject(TEMPLATES()[0])];
      saveProjects(projects);
    }
    let active = (param && projects.find((x) => x.uid === param || x.id === param)) || projects[0];
    let phoneMode = true;
    let frame = null, onMsg = null, liveErrors = 0;

    const destroyFrame = () => {
      if (onMsg) { window.removeEventListener('message', onMsg); onMsg = null; }
      if (frame) { frame.remove(); frame = null; }
    };

    const logEl = h('div', { class: 'st-log', 'aria-live': 'polite' });
    const addLog = (text, cls) => {
      logEl.appendChild(h('div', { class: cls || '' }, text));
      while (logEl.children.length > 30) logEl.firstChild.remove();
      logEl.scrollTop = logEl.scrollHeight;
    };

    const checksEl = h('ul', { class: 'st-checks', 'aria-label': T('Playdeck harness checks', 'Playdeck-harnas controles') });
    const stageShell = h('div', { class: 'st-stage-shell' });
    const draftsBar = h('div', { class: 'st-drafts' });

    const persist = () => {
      active.updated = Date.now();
      saveProjects(projects);
      renderChecks();
    };

    function validate() {
      const obj = buildPackObj(active);
      const opts = { cats: Object.keys(App.CATS), coreIds: App.games.map((g) => g.id) };
      const res = P.checkPack(obj, opts);
      const json = JSON.stringify(obj, null, 2);
      if (json.length > P.LIMITS.packBytes) res.errors.push(T('Pack exceeds 300 kB limit', 'Pack is groter dan 300 kB'));
      return { obj, json, errors: res.errors, ok: res.errors.length === 0 };
    }

    function renderChecks() {
      const v = validate();
      const kb = Math.max(1, Math.round(v.json.length / 1024));
      const chips = [
        h('li', { class: v.ok ? 'ok' : 'bad' }, icon(v.ok ? 'check' : 'x'), v.ok ? T('Playdeck harness valid', 'Playdeck-harnas geldig') : v.errors[0]),
        h('li', { class: 'ok' }, kb + ' / 300 kB'),
        liveErrors ? h('li', { class: 'bad' }, icon('x'), T(`${liveErrors} runtime error(s)`, `${liveErrors} fout(en)`)) : h('li', { class: 'ok' }, icon('check'), T('0 runtime errors', '0 fouten')),
      ];
      checksEl.replaceChildren(...chips);
    }

    function runPreview() {
      destroyFrame();
      liveErrors = 0;
      logEl.replaceChildren();
      renderChecks();
      const pack = buildPackObj(active);
      let storeData = {};
      frame = h('iframe', { class: 'st-frame' + (phoneMode ? ' phone' : ''), src: 'pack', sandbox: 'allow-scripts', referrerpolicy: 'no-referrer', title: T('Live preview', 'Live voorbeeld') });
      onMsg = (e) => {
        if (!frame || e.source !== frame.contentWindow || e.origin !== 'null') return;
        const msg = P.checkMessage(e.data);
        if (!msg) return;
        if (msg.t === 'boot') {
          frame.contentWindow.postMessage({ pdp: 'init', id: pack.manifest.id, code: pack.code, seed: App.randomSeed(), lang: App.lang, theme: themeTokens(), store: storeData }, '*');
        } else if (msg.t === 'ready') {
          addLog('✓ ' + T('Game started inside Playdeck harness', 'Spel gestart in Playdeck-harnas'), 'st-log-ok');
        } else if (msg.t === 'sound') {
          if (App.sfx[msg.name]) App.sfx[msg.name]();
        } else if (msg.t === 'vibrate') {
          App.vibrate(msg.ms);
        } else if (msg.t === 'toast') {
          addLog('toast: ' + msg.text);
        } else if (msg.t === 'store') {
          if (msg.value === null) delete storeData[msg.key]; else storeData[msg.key] = msg.value;
        } else if (msg.t === 'finish') {
          addLog('★ finish: ' + (msg.win ? 'WIN' : 'END') + (msg.score != null ? ' · score ' + msg.score : ''), 'st-log-ok');
          if (msg.win) App.sfx.win();
        } else if (msg.t === 'error') {
          liveErrors++;
          addLog('✖ ' + msg.msg, 'st-log-err');
          renderChecks();
        }
      };
      window.addEventListener('message', onMsg);
      stageShell.replaceChildren(frame);
    }

    async function installInPlaydeck() {
      const v = validate();
      if (!v.ok) { App.toast(v.errors[0], 3500); return; }
      const id = v.obj.manifest.id;
      const now = Date.now();
      const rec = { manifest: v.obj.manifest, code: v.obj.code, source: { kind: 'file', name: id + '.pack.json' }, installed: now, updated: now, plays: 0 };
      try {
        await S.packs.idb.set('packs', id, rec);
        await S.packs.reload();
        App.sfx.good();
        App.toast(T('Installed in Community games!', 'Geïnstalleerd bij Communityspellen!'), 2800);
        S.go('#/pack/' + id);
      } catch (e) {
        App.toast(T("Couldn't install on this device.", 'Kon niet installeren op dit toestel.'));
      }
    }

    async function sharePack() {
      const v = validate();
      if (!v.ok) { App.toast(v.errors[0], 3500); return; }
      const name = v.obj.manifest.id + '.pack.json';
      const file = new File([v.json], name, { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file], title: active.nameEn, text: T('Install my game in Playdeck!', 'Installeer mijn spel in Playdeck!') }); return; }
        catch (e) { if (e && e.name === 'AbortError') return; }
      }
      downloadText(name, v.json, 'application/json');
      App.toast(T('Downloaded ' + name + ' — anyone can drop it in Playdeck → Community games!', name + ' gedownload — iedereen kan dit in Playdeck → Communityspellen slepen!'), 4200);
    }

    function openWrapModal() {
      const area = h('textarea', { class: 'st-wrap-area', placeholder: T('Paste any standalone HTML/CSS/JS game or JavaScript code here…', 'Plak hier een los HTML/CSS/JS-spel of JavaScript-code…') });
      const fileIn = h('input', { type: 'file', accept: '.html,.htm,.js,.txt', hidden: true, onchange: async () => {
        const f = fileIn.files[0]; fileIn.value = '';
        if (!f) return;
        area.value = await f.text();
        if (!active.nameEn || active.nameEn === 'Star Dash') {
          const base = f.name.replace(/\.(html?|js|txt)$/i, '').replace(/[-_]+/g, ' ');
          active.nameEn = active.nameNl = base.charAt(0).toUpperCase() + base.slice(1);
          active.id = slug(base);
        }
      } });
      App.modal((close) => [
        h('h2', null, T('Wrap with Playdeck Harness', 'Playdeck-harnas eroverheen zetten')),
        h('p', { class: 'sub' }, T('Paste any HTML5 or JavaScript game (or pick a file). Playdeck automatically wraps it with its HUD, theme colours, storage bridge and sandbox.', 'Plak elk HTML5- of JavaScript-spel (of kies een bestand). Playdeck zet er automatisch zijn HUD, themakleuren, opslagbrug en sandbox omheen.')),
        h('div', { class: 'st-bar-group' },
          h('button', { type: 'button', class: 'btn sm', onclick: () => fileIn.click() }, icon('download'), T('Load .html / .js file', 'Laad .html / .js bestand')),
          fileIn),
        area,
        h('div', { class: 'actions' },
          h('button', { type: 'button', class: 'btn', onclick: close }, T('Cancel', 'Annuleren')),
          h('button', { type: 'button', class: 'btn primary', onclick: () => {
            if (!area.value.trim()) { area.focus(); return; }
            active.code = wrapUserCode(area.value, active);
            codeEl.value = active.code;
            persist();
            close();
            runPreview();
            App.sfx.good();
            App.toast(T('Wrapped with the Playdeck harness!', 'Playdeck-harnas eroverheen gezet!'));
          } }, icon('sparkle'), T('Wrap & run', 'Harnas eroverheen & starten'))),
      ], { wide: true });
    }

    /* ---------- editor controls ---------- */
    const mkInput = (label, key, opts) => {
      opts = opts || {};
      const el = h('input', { class: 'input', value: active[key] || '', maxlength: opts.max || 60, placeholder: opts.placeholder || '',
        oninput: () => { active[key] = el.value; if (key === 'nameEn' && !active._customId) { active.id = slug(el.value); idIn.value = active.id; } persist(); renderDrafts(); } });
      return h('div', { class: 'st-field' + (opts.wide ? ' wide' : '') }, h('label', null, label), el);
    };
    const idIn = h('input', { class: 'input', value: active.id || '', maxlength: 40, oninput: () => { active._customId = true; active.id = slug(idIn.value); persist(); } });
    const catSel = h('select', { class: 'input', onchange: () => { active.cat = catSel.value; persist(); } },
      Object.keys(App.CATS).map((c) => h('option', { value: c, selected: c === active.cat }, App.catLabel(c))));

    const codeEl = h('textarea', {
      class: 'st-code',
      spellcheck: 'false',
      'aria-label': T('Game code', 'Spelcode'),
      value: active.code,
      oninput: () => { active.code = codeEl.value; persist(); },
      onkeydown: (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); runPreview(); return; }
        if (e.key === 'Tab') {
          e.preventDefault();
          const s = codeEl.selectionStart, end = codeEl.selectionEnd;
          codeEl.value = codeEl.value.slice(0, s) + '  ' + codeEl.value.slice(end);
          codeEl.selectionStart = codeEl.selectionEnd = s + 2;
          active.code = codeEl.value;
          persist();
        }
      },
    });
    codeEl.value = active.code;

    const insertSnippet = (snippet) => {
      const s = codeEl.selectionStart || codeEl.value.length;
      codeEl.value = codeEl.value.slice(0, s) + snippet + codeEl.value.slice(codeEl.selectionEnd || s);
      codeEl.focus();
      codeEl.selectionStart = codeEl.selectionEnd = s + snippet.length;
      active.code = codeEl.value;
      persist();
    };

    function switchProject(p) {
      active = p;
      screen(root, p.uid);
    }

    function renderDrafts() {
      draftsBar.replaceChildren(
        ...projects.map((p) => h('button', { type: 'button', class: 'st-draft-pill' + (p === active ? ' active' : ''), onclick: () => switchProject(p) }, projectIcon(p), p.nameEn || p.id)),
        h('button', { type: 'button', class: 'st-draft-pill', onclick: () => { const n = makeProject(TEMPLATES()[0]); projects.unshift(n); saveProjects(projects); switchProject(n); } }, icon('plus'), T('New', 'Nieuw')),
      );
    }

    const phoneBtn = h('button', { type: 'button', class: 'btn sm active', onclick: () => { phoneMode = true; phoneBtn.classList.add('active'); deskBtn.classList.remove('active'); if (frame) frame.classList.add('phone'); } }, icon('phone'), T('Phone', 'Telefoon'));
    const deskBtn = h('button', { type: 'button', class: 'btn sm', onclick: () => { phoneMode = false; deskBtn.classList.add('active'); phoneBtn.classList.remove('active'); if (frame) frame.classList.remove('phone'); } }, T('Wide', 'Breed'));

    const templatesRow = h('div', { class: 'st-templates' },
      h('button', { type: 'button', class: 'st-tpl wrap-card', onclick: openWrapModal },
        S.art('gift', 'st-tpl-ic'),
        h('b', null, T('Wrap existing game', 'Bestaand spel inpakken')),
        h('small', null, T('Paste HTML or JS → instant Playdeck harness', 'Plak HTML of JS → direct Playdeck-harnas'))),
      ...TEMPLATES().map((tpl) => h('button', { type: 'button', class: 'st-tpl', onclick: () => {
        const n = makeProject(tpl);
        projects.unshift(n);
        saveProjects(projects);
        switchProject(n);
        App.toast(T('Template loaded with Playdeck harness', 'Sjabloon geladen met Playdeck-harnas'));
      } }, S.art(tpl.art, 'st-tpl-ic'), h('b', null, tpl.label), h('small', null, tpl.sub))));

    const SNIPPETS = [
      [T('+ Score', '+ Score'), 'g.addScore(10, x, y);'],
      [T('+ Burst', '+ Deeltjes'), "g.burst(x, y, { color: '#F2C641', count: 12 });"],
      [T('+ Sound', '+ Geluid'), "g.sfx('coin');"],
      [T('+ Shake', '+ Schudden'), 'g.shake(8, 0.2);'],
      [T('+ Win', '+ Win'), 'g.win();'],
      [T('+ Lose', '+ Verlies'), 'g.lose();'],
    ];

    const editorCard = h('section', { class: 'st-card' },
      h('div', { class: 'st-meta' },
        mkInput(T('Name (EN)', 'Naam (EN)'), 'nameEn', { max: 40 }),
        mkInput(T('Name (NL)', 'Naam (NL)'), 'nameNl', { max: 40 }),
        h('div', { class: 'st-field' }, h('label', null, 'ID'), idIn),
        h('div', { class: 'st-field' }, h('label', null, T('Category', 'Categorie')), catSel),
        mkInput(T('Icon', 'Icoon'), 'icon', { max: 12, placeholder: '🚀' }),
        mkInput(T('Author', 'Maker'), 'author', { max: 60 }),
        mkInput(T('Short description', 'Korte beschrijving'), 'descEn', { max: 160, wide: true })),
      h('div', { class: 'st-snippets' },
        h('small', null, T('Harness:', 'Harnas:')),
        ...SNIPPETS.map(([l, code]) => h('button', { type: 'button', class: 'st-snip', onclick: () => insertSnippet(code) }, l))),
      codeEl,
      h('div', { class: 'st-bar' },
        h('div', { class: 'st-bar-group' },
          h('button', { type: 'button', class: 'btn primary', onclick: runPreview }, icon('play'), T('Run (Ctrl+Enter)', 'Start (Ctrl+Enter)')),
          h('button', { type: 'button', class: 'btn', onclick: openWrapModal }, icon('sparkle'), T('Wrap HTML/JS', 'Wikkel HTML/JS'))),
        h('div', { class: 'st-bar-group' },
          h('button', { type: 'button', class: 'btn sm', onclick: () => {
            const js = toCoreGameJs(active);
            downloadText(slug(active.id || active.nameEn) + '.js', js, 'text/javascript');
            App.toast(T('Exported core game file (js/games/' + slug(active.id || active.nameEn) + '.js)', 'Core-spelbestand geëxporteerd (js/games/' + slug(active.id || active.nameEn) + '.js)'), 3600);
          } }, icon('download'), T('Export core .js', 'Exporteer core .js')),
          projects.length > 1 ? h('button', { type: 'button', class: 'btn sm danger', onclick: () => {
            projects = projects.filter((x) => x !== active);
            saveProjects(projects);
            switchProject(projects[0]);
          } }, icon('x'), T('Delete', 'Verwijderen')) : null)));

    const previewCard = h('section', { class: 'st-card' },
      h('div', { class: 'st-prev-head' },
        h('b', null, T('Live Playdeck Harness', 'Live Playdeck-harnas')),
        h('div', { class: 'st-bar-group' },
          phoneBtn, deskBtn,
          h('button', { type: 'button', class: 'btn sm', onclick: runPreview }, icon('restart'), T('Restart', 'Opnieuw')))),
      checksEl,
      stageShell,
      logEl,
      h('div', { class: 'st-bar' },
        h('button', { type: 'button', class: 'btn primary', onclick: installInPlaydeck }, icon('check'), T('Install & Play in Playdeck', 'Installeer & speel in Playdeck')),
        h('button', { type: 'button', class: 'btn', onclick: sharePack }, icon('share'), T('Share .pack.json for others', 'Deel .pack.json voor anderen'))));

    renderDrafts();
    root.replaceChildren(
      h('header', { class: 'topbar game-top' }, h('div', { class: 'wrap' },
        h('button', { class: 'icon-btn bordered', 'aria-label': T('Back', 'Terug'), onclick: () => S.go('#/make') }, icon('back')),
        h('div', { class: 'game-title' }, h('b', null, T('Game Studio', 'Spelstudio')), h('small', null, T('Create or wrap games with the Playdeck harness', 'Maak of verpak spellen met het Playdeck-harnas'))),
        h('div', { class: 'spacer' }),
        h('button', { type: 'button', class: 'btn sm primary', onclick: installInPlaydeck }, icon('play'), T('Install & Play', 'Installeer & speel')))),
      h('main', { class: 'st-wrap' },
        draftsBar,
        templatesRow,
        h('div', { class: 'st-grid' }, editorCard, previewCard)));

    window.scrollTo(0, 0);
    runPreview();
    cleanup = destroyFrame;
  }

  /** Export an AI-built HTML game directly as a valid Playdeck Community Pack (.pack.json), wrapped in Playdeck.wrapHtml! */
  function exportAiAsPack(title, htmlStr, iconGlyph, author) {
    const id = slug(title);
    const pack = {
      playdeck: 'pack',
      v: 1,
      manifest: {
        id,
        name: { en: String(title || 'My Game').slice(0, 40), nl: String(title || 'Mijn Spel').slice(0, 40) },
        desc: { en: 'Made in Playdeck and wrapped with the Playdeck harness.', nl: 'Gemaakt in Playdeck en verpakt met het Playdeck-harnas.' },
        cat: 'arcade',
        version: '1.0.0',
        author: String(author || 'Playdeck creator').slice(0, 60),
        license: 'MIT',
        ...(iconGlyph ? { icon: String(iconGlyph).slice(0, 12) } : {}),
      },
      code: `Playdeck.wrapHtml(${JSON.stringify(htmlStr)}, { hud: false });\n`,
    };
    const json = JSON.stringify(pack, null, 2);
    downloadText(id + '.pack.json', json, 'application/json');
    return pack;
  }

  S.studio = { screen, wrapUserCode, exportAiAsPack };
})(window.App);
