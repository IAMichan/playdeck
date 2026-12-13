/* Level map (#/<id>/levels), the level bar in a game and the end screen of a level. */
(function (App) {
  'use strict';
  const { h, icon } = App;
  const S = App.shell;
  const L = App.levels;
  const T = App.T;

  const starRow = (n, cls) => h('span', { class: 'lv-stars ' + (cls || '') }, [0, 1, 2].map((i) => icon(i < n ? 'starFill' : 'star', i < n ? 'on' : '')));

  /* ---------- level map ---------- */
  S.screens.levels = function (root, game) {
    const t = L.totals(game), top = L.unlocked(game), d = L.data(game.id);
    const count = game.levels.count;
    const worlds = (game.levels.worlds && game.levels.worlds.length ? game.levels.worlds : defaultWorlds(count)).map((w) => w.slice());
    worlds.forEach((w, i) => { w[3] = i + 1 < worlds.length ? worlds[i + 1][1] - 1 : count; });
    if (t.endless) worlds.push(...endlessWorlds(count, top));
    const chapters = worlds.map(([name, from, scene, to]) => {
      const tiles = [];
      for (let n = from; n <= to; n++) {
        const st = d[n] || 0, locked = n > top, cur = n === top && !st;
        const c = locked ? null : L.cfg(game, n);
        tiles.push(h('button', {
          dataset: { n },
          class: 'lv-tile' + (locked ? ' locked' : '') + (cur ? ' cur' : '') + (st ? ' done' : '') + (st === 3 ? ' perfect' : ''),
          disabled: locked,
          title: locked ? T('Still locked', 'Nog op slot') : c.goal || 'Level ' + n,
          'aria-label': 'Level ' + n + (locked ? T(', locked', ', op slot') : st ? ', ' + st + T(st === 1 ? ' star' : ' stars', ' sterren') : ''),
          onclick: () => S.go('#/' + game.id + '/level/' + n),
        }, h('b', null, n), locked ? icon('lock', 'lk') : starRow(st)));
      }
      return { name, from, scene, tiles, done: tiles.filter((x) => x.classList.contains('done')).length };
    });
    const next = Math.min(top, L.max(game));
    const allDone = !t.endless && t.passed >= t.count;
    S.page(root, game.name, 'Levels', [
      h('div', { class: 'lv-head' },
        S.gameIcon(game, 'lg'),
        h('div', { class: 'lv-sum' },
          h('div', { class: 'lv-nums' },
            h('div', null, h('b', null, t.passed + (t.endless ? '' : '/' + t.count)), h('span', null, 'levels')),
            h('div', null, h('b', null, t.stars + (t.endless ? '' : '/' + t.count * 3)), h('span', null, T('stars', 'sterren'))),
            h('div', null, h('b', null, t.endless ? t.deep : t.three), h('span', null, t.endless ? T('endless', 'eindeloos') : 'perfect'))),
          h('div', { class: 'progress' }, h('i', { style: { width: Math.min(100, (t.fixedStars / (t.count * 3)) * 100) + '%' } }))),
        h('button', { class: 'btn primary', onclick: () => S.go('#/' + game.id + '/level/' + next) }, icon('play'), allDone ? T('Play again', 'Speel opnieuw') : 'Level ' + next)),
      trail(chapters, top),
    ], { back: () => S.go('#/' + game.id) });
    const cur = root.querySelector('.lv-tile.cur');
    if (cur && top > 20) setTimeout(() => cur.scrollIntoView({ block: 'center' }), 60);
  };
  /* ---------- trail: one winding path from top to bottom through a scene per world ---------- */
  const STEP = 70, TOP = 118, BOT = 96, FADE = 72;
  const WAVE = [50, 70, 82, 74, 50, 30, 18, 26]; // x (%) of the stops, so the path swings left and right
  const TINTS = ['green', 'blue', 'purple', 'orange', 'red', 'teal', 'pink'];
  function trail(chapters, top) {
    const pts = [], stop = [], metas = [], bands = [], fronts = [], kids = [];
    let y0 = 0;
    chapters.forEach((ch, w) => {
      const sc = SCENES[ch.scene] ? ch.scene : 'fields', tint = 'var(--p-' + TINTS[w % TINTS.length] + ')';
      const lead = w ? FADE : 0, h0 = lead + TOP + ch.tiles.length * STEP + BOT, props = [];
      pts.push({ x: 50, y: w ? y0 + FADE / 2 : 0, w }); // way in: the middle of the fade from the previous world
      if (w) pts.push({ x: 50, y: y0 + lead + TOP - 24, w }); // and straight down through the ceiling (an aisle in the stands)
      ch.tiles.forEach((t, j) => {
        const x = WAVE[j % WAVE.length], y = y0 + lead + TOP + j * STEP + STEP / 2; // every world starts in the middle
        stop.push(pts.length);
        pts.push({ x, y, w });
        t.style.left = x + '%';
        t.style.top = y + 'px';
        if (Math.abs(x - 50) > 25) { // a prop from the scene on the empty side of a bend
          const art = SCENES[sc].props[props.length % SCENES[sc].props.length];
          props.push(h('span', { class: 'lv-prop', style: { left: (x > 50 ? 13 : 87) + '%', top: y - y0 + 'px' } }, propSvg(art)));
        }
      });
      metas.push({ sc, props, cls: 'lv-band sc-' + sc + (w ? '' : ' first') + (w === chapters.length - 1 ? ' last' : ''), pos: { top: y0 + 'px', height: h0 + 'px', '--w': tint } });
      kids.push(h('section', { class: 'lv-chapter', style: { '--w': tint } },
        h('h2', { class: 'lv-sign left', style: { top: y0 + lead + TOP - 50 + 'px' } },
          h('span', null, ch.name), h('small', null, ch.done + '/' + ch.tiles.length)),
        ch.tiles));
      y0 += h0 - FADE;
    });
    const H = y0 + FADE; // the path ends at the last level
    const curve = (i) => { // Catmull-Rom from pts[i] to pts[i + 1] as a cubic Bézier: [start, control, control, end]
      const p0 = pts[Math.max(i - 1, 0)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(i + 2, pts.length - 1)];
      return [p1, { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 }, { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 }, p2];
    };
    const seg = (i) => {
      const f = (v) => Math.round(v * 10) / 10, c = curve(i);
      return 'C' + f(c[1].x) + ' ' + f(c[1].y) + ',' + f(c[2].x) + ' ' + f(c[2].y) + ',' + f(c[3].x) + ' ' + f(c[3].y);
    };
    for (const m of metas) {
      const scene = SCENES[m.sc];
      bands.push(h('div', { class: m.cls, 'aria-hidden': 'true', style: m.pos },
        layer(scene.top, 'top', 96), m.props, layer(scene.bottom, 'bottom', 90)));
      if (scene.front) fronts.push(h('div', { class: m.cls + ' front', 'aria-hidden': 'true', style: m.pos }, layer(scene.front, 'top', 96)));
    }
    const run = (a, b) => { let d = 'M' + pts[a].x + ' ' + pts[a].y; for (let i = a; i < b; i++) d += seg(i); return d; };
    const line = (cls, d, w) => '<path class="' + cls + '"' + (w == null ? '' : ' data-w="' + (w % TINTS.length) + '"') + ' d="' + d + '" vector-effect="non-scaling-stroke"/>';
    const all = run(0, pts.length - 1);
    let walked = '';
    const at = chapters.flatMap((c) => c.tiles).findIndex((x) => +x.dataset.n === top), topIdx = at < 0 ? 1e9 : at;
    const doneEnd = topIdx >= stop.length ? pts.length - 1 : stop[topIdx];
    for (let a = 0; a < doneEnd;) { // the walked part, in the colour of each world
      let b = a + 1;
      while (b < doneEnd && pts[b + 1].w === pts[a + 1].w) b++;
      walked += line('lv-walked', run(a, b), pts[a + 1].w);
      a = b;
    }
    const path = App.svg(line('lv-road-edge', all) + line('lv-road', all) + line('lv-steps', all) + walked, 'lv-path', '0 0 100 ' + H);
    path.setAttribute('preserveAspectRatio', 'none');
    path.setAttribute('aria-hidden', 'true');
    const cur = pts[stop[topIdx]], curTile = chapters.flatMap((c) => c.tiles).find((t) => t.classList.contains('cur'));
    const me = curTile && cur ? h('span', { class: 'lv-me', 'aria-hidden': 'true', style: { left: cur.x + '%', top: cur.y + 'px' } },
      App.svg('<path d="M12 2.5a4 4 0 0 1 2.4 7.2c1.3 1.6 2.1 4 2.4 7.3H7.2c.3-3.3 1.1-5.7 2.4-7.3A4 4 0 0 1 12 2.5z"/><path d="M5 21.5h14l-1.4-4.5H6.4z"/>', null)) : null;
    return h('div', { class: 'lv-trail', style: { height: H + 'px' } }, bands, h('div', { class: 'lv-inner' }, path), fronts, h('div', { class: 'lv-inner' }, me, kids));
  }
  function layer(inner, cls, height) {
    const s = App.svg(inner, 'lv-layer ' + cls, '0 0 600 ' + height);
    s.setAttribute('stroke', 'none');
    s.setAttribute('preserveAspectRatio', 'xMidY' + (cls === 'top' ? 'Min' : 'Max') + ' meet');
    return s;
  }
  function propSvg(inner) {
    const s = App.svg(inner, null, '0 0 60 60');
    s.setAttribute('stroke', 'none');
    return s;
  }

  /* Scenes: a top strip (600x96, ceiling) and a bottom strip (600x90, floor) around the path. A game picks one per world
     as the third item: worlds: [['Attic', 1, 'attic'], ...]. Without one: 'fields' in the colour of the world. */
  const crowd = (y0, rows, gap, cols, ax) => { // ax: x of the aisle the path comes down
    let s = '';
    for (let r = 0; r < rows; r++) for (let x = (r % 2) * gap / 2 + 6; x < 600; x += gap) {
      if (Math.abs(x - ax) < 36) continue; // keep the aisle free for the path
      const k = (x * 7 + r * 13) % cols.length;
      s += '<circle cx="' + x + '" cy="' + (y0 + r * 13) + '" r="4.6" fill="' + cols[k] + '"/><rect x="' + (x - 6) + '" y="' + (y0 + r * 13 + 4) + '" width="12" height="7" rx="3" fill="' + cols[(k + 2) % cols.length] + '"/>';
    }
    return s;
  };
  const aisle = (ax, y, h, fill, line) => '<rect x="' + (ax - 28) + '" y="' + y + '" width="56" height="' + h + '" fill="' + fill + '"/><path d="' +
    Array.from({ length: Math.floor(h / 9) }, (_, i) => 'M' + (ax - 28) + ' ' + (y + 6 + i * 9) + 'h56').join('') + '" stroke="' + line + '" stroke-width="2"/>';
  const bunting = (y, cols) => {
    let s = '<path d="M0 ' + y + 'Q150 ' + (y + 26) + ' 300 ' + y + 'T600 ' + y + '" stroke="#4A3B2A" stroke-width="1.5" fill="none"/>';
    for (let x = 14, i = 0; x < 600; x += 30, i++) {
      const t = x / 300 % 1, yy = y + 26 * 2 * t * (1 - t);
      s += '<path d="M' + (x - 9) + ' ' + yy + 'h18l-9 15z" fill="' + cols[i % cols.length] + '"/>';
    }
    return s;
  };
  const ttTable = (x, y, w, top, side) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="9" rx="1.5" fill="' + top + '" stroke="#1C1A22" stroke-width="2"/>' +
    '<path d="M' + (x + w / 2) + ' ' + y + 'v9" stroke="#fff" stroke-width="1.5"/><rect x="' + (x + w / 2 - 2) + '" y="' + (y - 11) + '" width="4" height="11" fill="#F4F1EA" stroke="#1C1A22" stroke-width="1"/>' +
    '<rect x="' + (x + 10) + '" y="' + (y + 9) + '" width="5" height="' + (side || 22) + '" fill="#2B2730"/><rect x="' + (x + w - 15) + '" y="' + (y + 9) + '" width="5" height="' + (side || 22) + '" fill="#2B2730"/>';
  const SCENES = {
    fields: {
      props: ['<circle cx="30" cy="24" r="17" fill="currentColor" opacity=".75"/><circle cx="22" cy="30" r="11" fill="currentColor"/><rect x="28" y="34" width="5" height="20" rx="2" fill="#5B4636"/>', '<ellipse cx="30" cy="48" rx="22" ry="8" fill="currentColor" opacity=".45"/><g fill="#fff"><circle cx="20" cy="38" r="4"/><circle cx="34" cy="34" r="4"/><circle cx="42" cy="42" r="3.5"/></g><g fill="#F2C641"><circle cx="20" cy="38" r="1.6"/><circle cx="34" cy="34" r="1.6"/><circle cx="42" cy="42" r="1.4"/></g>', '<path d="M10 50q4-18 18-20 16 0 22 20z" fill="#B7AFA2" stroke="#6E665C" stroke-width="2"/><path d="M22 38l6-3" stroke="#fff" stroke-width="2" opacity=".6"/>'],
      top: '<g fill="#fff" opacity=".75"><path d="M60 52a14 14 0 0 1 26-8 11 11 0 0 1 20 6 9 9 0 0 1-2 18H66a10 10 0 0 1-6-16z"/><path d="M430 34a12 12 0 0 1 22-6 9 9 0 0 1 17 5 8 8 0 0 1-2 15h-32a8 8 0 0 1-5-14z"/><path d="M262 70a9 9 0 0 1 16-4 7 7 0 0 1 12 4 6 6 0 0 1-1 11h-23a6 6 0 0 1-4-11z"/></g>' +
        '<circle cx="540" cy="30" r="15" fill="#F2C641" opacity=".85"/>',
      bottom: '<path d="M0 60Q90 24 190 52T390 46T600 40V90H0z" fill="currentColor" opacity=".28"/><path d="M0 76Q120 48 260 70T600 62V90H0z" fill="currentColor" opacity=".5"/>' +
        '<g fill="currentColor"><circle cx="86" cy="44" r="13" opacity=".7"/><rect x="84" y="52" width="4" height="14" fill="#5B4636"/><circle cx="512" cy="38" r="11" opacity=".7"/><rect x="510" y="45" width="4" height="13" fill="#5B4636"/></g>',
    },
    attic: { // the dusty attic at home: sloping roof, a round window, boxes and an old table
      props: ['<path d="M16 8h28v30H16z" fill="#9C6B3E" stroke="#2B1A0E" stroke-width="2"/><path d="M16 30h28v8H16zM18 38v18M42 38v18" fill="#7A4E2C" stroke="#2B1A0E" stroke-width="2"/><path d="M22 14h16M22 20h16" stroke="#6B4426" stroke-width="2"/>', '<rect x="8" y="22" width="44" height="30" rx="4" fill="#7E4B2A" stroke="#2B1A0E" stroke-width="2"/><path d="M8 32h44" stroke="#C9A14A" stroke-width="3"/><rect x="26" y="28" width="8" height="9" rx="1" fill="#E6C25A" stroke="#2B1A0E" stroke-width="2"/>', '<rect x="10" y="44" width="36" height="8" fill="#3A78C9" stroke="#2B1A0E" stroke-width="2"/><rect x="13" y="36" width="32" height="8" fill="#D6453D" stroke="#2B1A0E" stroke-width="2"/><rect x="10" y="28" width="30" height="8" fill="#4E9F5E" stroke="#2B1A0E" stroke-width="2"/><path d="M42 28v-10" stroke="#F4EBD8" stroke-width="5"/><path d="M42 16q-3-5 0-9 3 4 0 9" fill="#F59B3C"/>'],
      front: '<path d="M0 0h190L0 96z" fill="#6B4426"/><path d="M600 0H410l190 96z" fill="#6B4426"/>' +
        '<path d="M150 0L0 75M100 0L0 50M50 0L0 25M450 0l150 75M500 0l100 50M550 0l100 25" stroke="#55341C" stroke-width="5"/>' +
        '<rect width="600" height="13" fill="#4E2F18"/><path d="M0 13h600" stroke="#2B1A0E" stroke-width="2" opacity=".5"/>',
      top: '<circle cx="400" cy="50" r="30" fill="#24304F"/><circle cx="390" cy="40" r="6" fill="#F6E7B0"/><circle cx="394" cy="38" r="5" fill="#24304F"/>' +
        '<g fill="#fff"><circle cx="414" cy="36" r="1.3"/><circle cx="408" cy="62" r="1"/><circle cx="383" cy="60" r="1.2"/></g>' +
        '<circle cx="400" cy="50" r="30" fill="none" stroke="#4A2E18" stroke-width="7"/><path d="M400 22v56M372 50h56" stroke="#4A2E18" stroke-width="4"/>' +
        '<path d="M200 13v30" stroke="#2B1A0E" stroke-width="1.5"/><circle cx="200" cy="52" r="18" fill="#FFE08A" opacity=".25"/><circle cx="200" cy="50" r="7" fill="#FFE08A" stroke="#2B1A0E" stroke-width="1.5"/>' +
        '<path d="M190 13q6 14-2 30M190 13q16 8 26 4M190 13l20 20" stroke="#E8DCC8" stroke-width=".8" fill="none" opacity=".6"/>',
      bottom: '<rect y="52" width="600" height="38" fill="#7A4E2C"/><path d="M0 64h600M0 77h600M90 52v12M260 64v13M420 52v12M150 77v13M520 77v13M340 52v12" stroke="#5E3B20" stroke-width="2"/>' +
        '<rect x="16" y="22" width="62" height="36" fill="#C99A5B" stroke="#3C2614" stroke-width="2"/><path d="M47 22v36" stroke="#E3C38E" stroke-width="5"/>' +
        '<rect x="28" y="2" width="40" height="20" fill="#D7AB6C" stroke="#3C2614" stroke-width="2"/><rect x="86" y="38" width="30" height="20" fill="#B8874B" stroke="#3C2614" stroke-width="2"/>' +
        ttTable(436, 26, 146, '#2F7D4F', 26) + '<circle cx="404" cy="58" r="4" fill="#F59B3C" stroke="#3C2614" stroke-width="1"/>' +
        '<circle cx="388" cy="42" r="10" fill="#D6453D" stroke="#3C2614" stroke-width="2"/><path d="M393 50l7 9" stroke="#8A5A33" stroke-width="5" stroke-linecap="round"/>',
    },
    hall: { // community centre: bunting, windows, a clock, stacked chairs and the coffee corner
      props: ['<path d="M18 38h24l-4 18H22z" fill="#C96F3B" stroke="#4A3B2A" stroke-width="2"/><path d="M30 38c-2-10-12-14-16-24 10 2 14 10 16 18 1-10 6-18 14-22-2 10-8 18-14 28" fill="#4E9F5E" stroke="#2E5E36" stroke-width="1.5"/>', '<rect x="12" y="8" width="36" height="46" rx="2" fill="#FFFCF5" stroke="#4A3B2A" stroke-width="2"/><circle cx="30" cy="24" r="8" fill="#F59B3C"/><path d="M18 38h24M18 45h16" stroke="#3A78C9" stroke-width="3" stroke-linecap="round"/>', '<path d="M14 54V24h32v30" fill="none" stroke="#4A3B2A" stroke-width="3"/><rect x="12" y="16" width="36" height="8" rx="2" fill="#3A78C9" stroke="#4A3B2A" stroke-width="2"/><rect x="12" y="34" width="36" height="6" rx="2" fill="#3A78C9" stroke="#4A3B2A" stroke-width="2"/>'],
      top: '<rect width="600" height="10" fill="#C9B48E"/><rect x="60" y="22" width="70" height="52" rx="2" fill="#A9D3EC" stroke="#6E5C40" stroke-width="4"/><path d="M95 22v52M60 48h70" stroke="#6E5C40" stroke-width="3"/>' +
        '<rect x="470" y="22" width="70" height="52" rx="2" fill="#A9D3EC" stroke="#6E5C40" stroke-width="4"/><path d="M505 22v52M470 48h70" stroke="#6E5C40" stroke-width="3"/>' +
        '<g transform="translate(-102 0)"><rect x="250" y="30" width="100" height="56" rx="3" fill="#C9935A" stroke="#6E5C40" stroke-width="3"/><rect x="260" y="38" width="24" height="30" fill="#FFF8E6" transform="rotate(-4 272 53)"/><rect x="292" y="40" width="22" height="18" fill="#FCE38A"/><rect x="320" y="38" width="22" height="34" fill="#BDE3C4" transform="rotate(5 331 55)"/></g>' +
        '<circle cx="400" cy="44" r="14" fill="#FFFCF5" stroke="#3A3226" stroke-width="3"/><path d="M400 44V35M400 44l6 4" stroke="#3A3226" stroke-width="2" stroke-linecap="round"/>',
      front: bunting(12, ['#D6453D', '#F2C641', '#3A78C9', '#4E9F5E', '#EE8E33']),
      bottom: '<rect y="54" width="600" height="36" fill="#C7B18A"/><path d="M0 66h600M0 78h600M40 54v36M100 54v36M160 54v36M220 54v36M280 54v36M340 54v36M400 54v36M460 54v36M520 54v36M580 54v36" stroke="#B49C74" stroke-width="1.5"/>' +
        '<g fill="#EE8E33" stroke="#4A3B2A" stroke-width="2"><rect x="24" y="16" width="34" height="6" rx="2"/><rect x="24" y="26" width="34" height="6" rx="2"/><rect x="24" y="36" width="34" height="6" rx="2"/></g><path d="M28 16v44M54 16v44" stroke="#4A3B2A" stroke-width="3"/>' +
        '<rect x="80" y="30" width="70" height="30" fill="#9C7A54" stroke="#4A3B2A" stroke-width="2"/><rect x="92" y="14" width="16" height="16" rx="3" fill="#B9BEC6" stroke="#4A3B2A" stroke-width="2"/><rect x="118" y="22" width="9" height="8" rx="1" fill="#FFFCF5" stroke="#4A3B2A" stroke-width="1.5"/><rect x="131" y="22" width="9" height="8" rx="1" fill="#FFFCF5" stroke="#4A3B2A" stroke-width="1.5"/>' +
        ttTable(430, 28, 150, '#2F5FA8', 26),
    },
    club: { // club championship: club hall with scoreboard, trophies and barriers around the table
      props: ['<path d="M18 10h24v12a12 12 0 0 1-24 0z" fill="#F2C641" stroke="#7A5A10" stroke-width="2"/><path d="M18 14h-6a6 6 0 0 0 6 8M42 14h6a6 6 0 0 1-6 8" fill="none" stroke="#7A5A10" stroke-width="2"/><rect x="26" y="34" width="8" height="10" fill="#F2C641" stroke="#7A5A10" stroke-width="2"/><rect x="18" y="44" width="24" height="8" rx="2" fill="#5B4636"/>', '<path d="M14 30h32l-4 24H18z" fill="#3A78C9" stroke="#1C1A22" stroke-width="2"/><g fill="#FFFCF5" stroke="#1C1A22" stroke-width="1"><circle cx="22" cy="27" r="5"/><circle cx="31" cy="25" r="5"/><circle cx="40" cy="28" r="5"/><circle cx="27" cy="19" r="5"/><circle cx="36" cy="18" r="5" fill="#F59B3C"/></g>', '<circle cx="22" cy="24" r="13" fill="#D6453D" stroke="#1C1A22" stroke-width="2"/><path d="M26 35l5 15" stroke="#8A5A33" stroke-width="6" stroke-linecap="round"/><circle cx="40" cy="30" r="12" fill="#1C1A22" stroke="#1C1A22" stroke-width="2"/><path d="M36 40l-4 13" stroke="#8A5A33" stroke-width="6" stroke-linecap="round"/>'],
      front: '<rect width="600" height="10" fill="#9AA6B5"/><path d="M0 10h600" stroke="#6E7A8A" stroke-width="2"/>',
      top: '<rect x="24" y="20" width="120" height="40" fill="#D6453D" stroke="#7E1F1A" stroke-width="3"/><path d="M40 32h88M40 46h60" stroke="#FFE7E2" stroke-width="5" stroke-linecap="round"/>' +
        '<rect x="160" y="18" width="96" height="48" rx="4" fill="#1C1A22" stroke="#555" stroke-width="3"/><text x="208" y="52" text-anchor="middle" font-family="ui-monospace, monospace" font-size="26" font-weight="700" fill="#F2C641">10:9</text>' +
        '<rect x="410" y="62" width="150" height="6" fill="#8A6A44"/><g fill="#F2C641" stroke="#7A5A10" stroke-width="2"><path d="M428 40h20v6a10 10 0 0 1-20 0zM434 56h8v6h-8z"/><path d="M470 30h26v8a13 13 0 0 1-26 0zM479 51h8v11h-8z"/><path d="M518 44h18v5a9 9 0 0 1-18 0zM523 58h8v4h-8z"/></g>',
      bottom: '<rect y="54" width="600" height="36" fill="#D9A766"/><path d="M0 63h600M0 74h600M0 84h600" stroke="#C48F4E" stroke-width="1.5"/><path d="M0 70h600" stroke="#FFFCF5" stroke-width="2" opacity=".8"/>' +
        '<g fill="#D6453D" stroke="#1C1A22" stroke-width="2"><rect x="8" y="36" width="86" height="22" rx="2"/><rect x="100" y="36" width="86" height="22" rx="2"/></g><path d="M20 47h60M112 47h60" stroke="#fff" stroke-width="3" stroke-linecap="round"/>' +
        ttTable(424, 26, 156, '#2F5FA8', 28) + '<circle cx="394" cy="62" r="4" fill="#FFFCF5" stroke="#1C1A22" stroke-width="1"/>',
    },
    region: { // regional tournament: stands full of people and rows of tables
      props: ['<path d="M18 56V6" stroke="#C9C2B4" stroke-width="3"/><path d="M19 8h26l-6 8 6 8H19z" fill="#EE8E33" stroke="#1C1A22" stroke-width="2"/>', '<rect x="12" y="30" width="36" height="22" rx="2" fill="#1C2438" stroke="#0B0910" stroke-width="2"/><rect x="16" y="34" width="12" height="14" fill="#FFFCF5"/><rect x="32" y="34" width="12" height="14" fill="#FFFCF5"/><path d="M19 38h6M35 38h6M19 43h6M35 43h6" stroke="#1C2438" stroke-width="2"/>', '<rect x="16" y="16" width="12" height="36" rx="4" fill="#3A78C9" stroke="#0B0910" stroke-width="2"/><rect x="18" y="10" width="8" height="6" fill="#FFFCF5" stroke="#0B0910" stroke-width="1.5"/><path d="M32 26h16v26H32z" fill="#FFFCF5" stroke="#0B0910" stroke-width="2"/><path d="M32 32h16" stroke="#D6453D" stroke-width="3"/>'],
      top: '<rect width="600" height="96" fill="#2E3A52"/><path d="M0 26h600M0 52h600M0 78h600" stroke="#24304A" stroke-width="4"/>' +
        aisle(300, 0, 96, '#3B4A66', '#2A3650') + crowd(14, 6, 18, ['#D6453D', '#F2C641', '#FFFCF5', '#3A78C9', '#4E9F5E', '#EE8E33', '#E0679A'], 300) +
        '<path d="M0 91H270M330 91H600" stroke="#1C2438" stroke-width="10"/>',
      front: '<g fill="#FFF3C4"><circle cx="90" cy="4" r="5"/><circle cx="300" cy="4" r="5"/><circle cx="510" cy="4" r="5"/></g>',
      bottom: '<rect y="52" width="600" height="38" fill="#2D5D9F"/><path d="M0 72h600" stroke="#fff" stroke-width="2" opacity=".5"/>' +
        '<g stroke="#1C1A22" stroke-width="2"><rect x="8" y="34" width="70" height="22" rx="2" fill="#F2C641"/><rect x="84" y="34" width="70" height="22" rx="2" fill="#FFFCF5"/><rect x="446" y="34" width="70" height="22" rx="2" fill="#FFFCF5"/><rect x="522" y="34" width="70" height="22" rx="2" fill="#F2C641"/></g>' +
        '<path d="M20 45h44M96 45h44M458 45h44M534 45h44" stroke="#2D5D9F" stroke-width="3" stroke-linecap="round"/>' + ttTable(166, 30, 104, '#1F4E8C', 24),
    },
    arena: { // national final: dark arena, spotlights, a full stand and the Dutch flag
      props: ['<path d="M30 30L16 56M30 30l14 26M30 30v26" stroke="#8C8296" stroke-width="3"/><rect x="14" y="14" width="30" height="18" rx="3" fill="#2B2730" stroke="#0B0910" stroke-width="2"/><circle cx="44" cy="23" r="7" fill="#5A6A8A" stroke="#0B0910" stroke-width="2"/><circle cx="20" cy="19" r="2" fill="#D6453D"/>', '<path d="M30 4l-10 20 10 2 10-2z" fill="#AE1C28"/><circle cx="30" cy="38" r="14" fill="#F2C641" stroke="#7A5A10" stroke-width="2"/><path d="M30 30l2.4 5 5.4.8-3.9 3.8.9 5.4-4.8-2.6-4.8 2.6.9-5.4-3.9-3.8 5.4-.8z" fill="#FFF3C4"/>', '<path d="M30 56V30" stroke="#8C8296" stroke-width="3"/><path d="M20 56h20" stroke="#8C8296" stroke-width="3"/><path d="M16 12l28 0-4 18H20z" fill="#2B2730" stroke="#0B0910" stroke-width="2"/><ellipse cx="30" cy="30" rx="10" ry="3" fill="#FFF3C4"/>'],
      front: '<g fill="#FFF6D8" opacity=".16"><path d="M60 0h20l120 96H120z"/><path d="M540 0h-20L400 96h80z"/><path d="M292 0h16l40 96h-96z"/></g>' +
        '<g fill="#FFF3C4"><circle cx="70" cy="6" r="6"/><circle cx="530" cy="6" r="6"/><circle cx="300" cy="6" r="6"/></g>',
      top: '<rect width="600" height="96" fill="#15131F"/>' + aisle(300, 40, 56, '#2A2438', '#1C1828') + crowd(46, 4, 16, ['#EE8E33', '#F2C641', '#FFFCF5', '#D6453D', '#3A78C9'], 300) +
        '<g><path d="M150 14v32" stroke="#C9C2B4" stroke-width="2"/><rect x="151" y="14" width="34" height="7" fill="#AE1C28"/><rect x="151" y="21" width="34" height="7" fill="#fff"/><rect x="151" y="28" width="34" height="7" fill="#21468B"/>' +
        '<path d="M416 14v32" stroke="#C9C2B4" stroke-width="2"/><rect x="417" y="14" width="34" height="7" fill="#AE1C28"/><rect x="417" y="21" width="34" height="7" fill="#fff"/><rect x="417" y="28" width="34" height="7" fill="#21468B"/></g>',
      bottom: '<rect y="52" width="600" height="38" fill="#7E2430"/><ellipse cx="300" cy="66" rx="150" ry="14" fill="#FFF6D8" opacity=".14"/>' +
        '<g stroke="#0B0910" stroke-width="2"><rect x="8" y="34" width="80" height="22" rx="2" fill="#EE8E33"/><rect x="94" y="34" width="80" height="22" rx="2" fill="#21468B"/><rect x="426" y="34" width="80" height="22" rx="2" fill="#21468B"/><rect x="512" y="34" width="80" height="22" rx="2" fill="#EE8E33"/></g>' +
        '<path d="M22 45h52M108 45h52M440 45h52M526 45h52" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".85"/>' + ttTable(186, 30, 90, '#1F4E8C', 24) +
        '<g fill="#F2C641"><rect x="196" y="12" width="4" height="4" transform="rotate(20 198 14)"/><rect x="404" y="8" width="4" height="4" fill="#D6453D"/><rect x="250" y="4" width="4" height="4" fill="#3A78C9"/><rect x="356" y="16" width="4" height="4"/></g>',
    },
  };

  /* Endless levels: chapters of 10 up to the one after yours; only the last 4 are drawn, so the map stays light. */
  function endlessWorlds(count, top) {
    const cur = Math.max(0, Math.floor((top - count - 1) / 10)), out = [];
    for (let c = Math.max(0, cur - 2), f; c <= cur + 1; c++) out.push([T('Endless ', 'Eindeloos ') + (c + 1), f = count + 1 + c * 10, 'fields', f + 9]);
    return out;
  }
  function defaultWorlds(count) {
    const names = [T('Beginner', 'Begin'), T('Warming up', 'Op dreef'), T('Advanced', 'Gevorderd'), T('Tricky', 'Lastig'), 'Expert', T('Master', 'Meester'), T('Legend', 'Legende'), T('Impossible', 'Onmogelijk')];
    const size = count <= 30 ? 10 : 20, out = [];
    for (let f = 1, i = 0; f <= count; f += size, i++) out.push([names[Math.min(i, names.length - 1)], f]);
    return out;
  }

  /* ---------- bar in the game ---------- */
  /** Solo: progress and a button to the level map. Level: the number, the task and the stars so far. */
  const bars = new WeakMap(); // session → its level bar
  const toNext = (game, n, cls) => h('button', { class: 'btn primary ' + cls, onclick: () => S.go('#/' + game.id + '/level/' + n) }, 'Level ' + n, icon('arrowR'));
  S.levelBar = function (game, session) {
    if (session.mode === 'level') {
      const n = session.level, st = L.starsOf(game.id, n), k = n - game.levels.count;
      const bar = h('div', { class: 'mode-banner level in-level' }, S.art('flag'),
        h('span', null, h('b', null, 'Level ' + n), k > 0 ? ' · ' + T('endless ', 'eindeloos ') + k : '', session.goal ? ' · ' + session.goal : ''),
        st ? starRow(st, 'sm') : null,
        h('div', { class: 'lv-acts' }, h('button', { class: 'btn sm', onclick: () => S.go('#/' + game.id + '/levels') }, T('All levels', 'Alle levels'))));
      bars.set(session, bar);
      if (st && n < L.max(game)) bar.lastChild.append(toNext(game, n + 1, 'sm lv-next')); // replaying a passed level
      return bar;
    }
    return null;
  };

  /* ---------- free play or levels ---------- */
  /** Two tabs above a game with levels: the one you play now is lit, the other is the way there. Opening a game from
      home starts free play (a random round); the Levels tab leads to the level map, where you pick a level. */
  S.modeSwitch = function (game, session) {
    const inLevel = session.mode === 'level', t = L.totals(game);
    const progress = t.passed ? (t.endless ? t.passed : t.passed + '/' + t.count) + T(' passed', ' gehaald') : T('Goals and stars', 'Opdrachten en sterren');
    const tab = (on, cls, art, title, sub, hash) => h('button', {
      type: 'button', class: 'ms-tab ' + cls + (on ? ' on' : ''), 'aria-pressed': String(on),
      onclick: () => { if (!on) S.go(hash); },
    }, S.art(art), h('span', { class: 'mb-two' }, h('b', null, title), h('small', null, sub)), on ? h('span', { class: 'ms-now' }, T('Now', 'Nu')) : icon('arrowR', 'ms-go'));
    return h('div', { class: 'mode-switch', role: 'group', 'aria-label': T('How you play', 'Hoe je speelt') },
      tab(!inLevel, 'ms-free', 'dice', T('Free play', 'Vrij spel'), T('A random round', 'Een los potje'), '#/' + game.id),
      tab(inLevel, 'ms-levels', 'flag', 'Levels', inLevel ? 'Level ' + session.level : progress, '#/' + game.id + '/levels'));
  };

  /* ---------- end screen of a level ---------- */
  S.levelFinish = function (game, ctx, o, hooks) {
    const n = ctx.session.level;
    const res = { win: o.win === undefined && game.score && o.score != null ? true : !!o.win, score: o.score, hints: o.hints || 0, draw: o.winner === -1, data: o.data };
    const g = L.grade(game, n, res);
    const prog = App.progress.record({ game: game.id, mode: 'level', win: g.pass, score: res.score, hints: res.hints, options: o.options, level: n, levelStars: g.stars, newStars: g.newStars, players: o.players, data: o.data });
    hooks.played(g.pass);
    if (g.pass && g.next) { // the way on stays once the end screen is closed, where a game often only has 'Play again'
      const bar = bars.get(ctx.session), a = ctx.again;
      if (bar && !bar.querySelector('.lv-next')) bar.lastChild.append(toNext(game, g.next, 'sm lv-next'));
      if (a && a.isConnected && !(a.nextSibling && a.nextSibling.classList.contains('lv-next-in'))) {
        a.classList.remove('primary'); a.classList.add('ghost');
        a.after(toNext(game, g.next, 'lv-next-in' + (a.classList.contains('sm') ? ' sm' : '')));
      }
    }
    if (g.pass) { App.sfx.win(); if (g.stars === 3) App.confetti(); App.vibrate([10, 40, 10]); } else { App.sfx.lose(); App.vibrate(30); }
    const big = h('div', { class: 'lv-big' }, [0, 1, 2].map((i) => h('span', { class: i < g.stars ? 'on' : '', style: { animationDelay: 180 + i * 220 + 'ms' } }, icon('starFill'))));
    const stats = (o.stats || []).slice();
    App.modal((close) => {
      const go = (hash) => { close(); S.go(hash); };
      // replaying is always this same level with the same puzzle, so the button names the level
      const actions = [
        h('button', { class: 'btn', onclick: () => go('#/' + game.id + '/levels') }, T('All levels', 'Alle levels')),
        h('button', { class: 'btn lv-again' + (g.pass && g.next ? '' : ' primary'), onclick: () => { close(); ctx.restart(); } }, icon('restart'), T(`Level ${n} again`, 'Level ' + n + ' opnieuw')),
      ];
      if (g.pass && g.next) actions.push(h('button', { class: 'btn primary', onclick: () => go('#/' + game.id + '/level/' + g.next) }, 'Level ' + g.next, icon('arrowR')));
      return [
        big,
        h('h2', { style: { textAlign: 'center' } }, g.pass ? T(`Level ${n} passed`, 'Level ' + n + ' gehaald') : T(`Level ${n} not passed`, 'Level ' + n + ' niet gehaald')),
        h('p', { class: 'sub', style: { textAlign: 'center' }, html: o.text || (g.goal ? T('Goal: ', 'Opdracht: ') + g.goal : '') }),
        g.pass ? null : h('p', { class: 'pg-note', style: { textAlign: 'center' } }, T('Trying again gives you the same level, from the start.', 'Opnieuw proberen geeft je hetzelfde level, vanaf het begin.')),
        g.pass && n === game.levels.count && L.endless(game) ? h('p', { class: 'pg-note', style: { textAlign: 'center' } }, T('From here on the levels are endless, each a little harder.', 'Vanaf hier zijn de levels eindeloos, telkens iets moeilijker.')) : null,
        g.pass && g.prev && g.stars <= g.prev ? h('p', { class: 'sub', style: { textAlign: 'center' } }, T(`Your best stays at ${g.prev} ${g.prev === 1 ? 'star' : 'stars'}.`, 'Je beste resultaat blijft ' + g.prev + (g.prev === 1 ? ' ster.' : ' sterren.'))) : null,
        g.pass && g.stars < 3 ? h('p', { class: 'pg-note', style: { textAlign: 'center' } }, starHint(game, ctx.session.level)) : null,
        stats.length ? h('div', { class: 'stats' }, stats.map((s) => h('div', { class: s[2] ? 'new' : '' }, h('span', null, s[0]), h('b', null, s[1])))) : null,
        S.xpBar(prog),
        S.weekNote(prog),
        S.stickerLine(prog),
        prog.newAch.length ? h('div', { class: 'ach-new' }, prog.newAch.map((a) => h('div', { class: 'ach-chip' }, S.medal(a.icon || 'medal'), h('div', null, h('b', null, a.name), h('small', null, a.desc))))) : null,
        h('div', { class: 'actions' }, actions),
      ];
    });
  };
  function starHint(game, n) {
    const c = L.cfg(game, n);
    if (Array.isArray(c.stars) && game.score) {
      const f = (v) => App.progress.formatScore(game, v);
      return T('Stars: ', 'Sterren: ') + c.stars.map((t, i) => (i + 1) + '★ ' + (game.score.better === 'min' ? '≤ ' : '≥ ') + f(t)).join(' · ');
    }
    if (c.starsText) return c.starsText;
    return T('Get three stars without hints or undo.', 'Drie sterren haal je zonder hints of ongedaan maken.');
  }
})(window.App);
