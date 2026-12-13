/* Illustrated game icons: one tile per game (viewBox 0 0 48 48), in the same flat
   illustration style as the games. A game without a tile falls back to its line icon (game.icon).
   A game can also supply its own tile via the `art` field.
   Structure of each tile: a tile coloured per category, a light diagonal highlight, a soft
   ground shadow and one large object with a dark outline (#231F2A, 2px). */
(function (App) {
  'use strict';

  /* ---------- colours ---------- */
  const K = '#231F2A';
  const C = {
    red: '#D6453D', orange: '#EE8E33', yellow: '#F2C641', green: '#4E9F5E', teal: '#2E9C9A',
    blue: '#3A78C9', purple: '#7B5CC8', pink: '#E0679A', cream: '#F6EBD3', paper: '#FBF6EA',
    wood: '#D9A86C', woodD: '#A8743F', woodL: '#EBC48E', felt: '#2F6B4F', feltD: '#24553E', navy: '#22324F',
  };
  const CAT = { logic: '#7B5CC8', puzzle: '#3A78C9', words: '#4E9F5E', arcade: '#D6453D', board: '#EE8E33', cards: '#2E9C9A', trivia: '#E0679A' };

  /* ---------- building blocks ---------- */
  const O = `stroke="${K}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;
  const T = `stroke="${K}" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"`;
  const N = 'stroke="none"';
  const HL = 'rgba(255,255,255,.55)';
  /** Tile with highlight. */
  const tile = (cat) => `<rect x="1" y="1" width="46" height="46" rx="11" fill="${CAT[cat]}" ${O}/>` +
    `<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)" ${N}/>`;
  /** Flat ground shadow under the object. */
  const shadow = (cx, cy, rx) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="2.6" fill="rgba(35,31,42,.24)" ${N}/>`;
  /** Outlined line: ink first, then colour on top. */
  const dbl = (d, col, w) => `<path d="${d}" fill="none" stroke="${K}" stroke-width="${w + 3.6}" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const line = (d, col, w, extra) => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${extra ? ' ' + extra : ''}/>`;
  const glint = (d) => line(d, HL, 1.6);
  const rot = (a, x, y, s) => `<g transform="rotate(${a} ${x} ${y})">${s}</g>`;
  const fx = (n) => +n.toFixed(2);
  function star(cx, cy, R, r) {
    const p = [];
    for (let i = 0; i < 10; i++) {
      const a = (-90 + i * 36) * Math.PI / 180, q = i % 2 ? r : R;
      p.push(fx(cx + q * Math.cos(a)) + ' ' + fx(cy + q * Math.sin(a)));
    }
    return 'M' + p.join('L') + 'z';
  }
  /* Card suits around (x, y). */
  const heart = (x, y) => `M${x} ${y + 3.2}c-3-2.2-4.4-3.8-4.4-5.6 0-1.4 1-2.4 2.3-2.4.9 0 1.6.5 2.1 1.3.5-.8 1.2-1.3 2.1-1.3 1.3 0 2.3 1 2.3 2.4 0 1.8-1.4 3.4-4.4 5.6z`;
  const spade = (x, y) => `M${x} ${y - 3.8}c3 2.2 4.4 3.8 4.4 5.4 0 1.4-1 2.3-2.2 2.3-.9 0-1.6-.5-2.2-1.3-.6.8-1.3 1.3-2.2 1.3-1.2 0-2.2-.9-2.2-2.3 0-1.6 1.4-3.2 4.4-5.4zM${x} ${y + 1.6}l-1.5 3h3z`;
  const diamond = (x, y) => `M${x} ${y - 4}l3 4-3 4-3-4z`;
  /* Tiny letters (height 3.6) for the word search. */
  const GL = {
    A: (x, y) => `M${x - 1.5} ${y + 1.8}L${x} ${y - 1.8}L${x + 1.5} ${y + 1.8}M${x - .8} ${y + .6}h1.6`,
    E: (x, y) => `M${x + 1.3} ${y - 1.8}h-2.6v3.6h2.6M${x - 1.3} ${y}h2`,
    L: (x, y) => `M${x - 1.1} ${y - 1.8}v3.6h2.4`,
    T: (x, y) => `M${x - 1.5} ${y - 1.8}h3M${x} ${y - 1.8}v3.6`,
    K: (x, y) => `M${x - 1.3} ${y - 1.8}v3.6M${x + 1.3} ${y - 1.8}L${x - 1.2} ${y}L${x + 1.4} ${y + 1.8}`,
    N: (x, y) => `M${x - 1.4} ${y + 1.8}v-3.6l2.8 3.6v-3.6`,
    I: (x, y) => `M${x} ${y - 1.8}v3.6`,
    O: (x, y) => `M${x} ${y - 1.8}c-1.9 0-1.9 3.6 0 3.6s1.9-3.6 0-3.6z`,
    S: (x, y) => `M${x + 1.2} ${y - 1.3}c-.4-.4-.8-.5-1.3-.5-1.5 0-1.7 1.6-.1 1.9 1.6.3 1.5 1.9-.1 1.9-.6 0-1.1-.2-1.4-.6`,
    R: (x, y) => `M${x - 1.2} ${y + 1.8}v-3.6h1.3c1.6 0 1.6 2 0 2h-1.3M${x} ${y + .2}l1.3 1.6`,
  };
  /** Game piece with a side: the dark bottom edge first, then the top. */
  const button = (x, y, r, top, side) => `<circle cx="${x}" cy="${y + 2.6}" r="${r}" fill="${side}" ${O}/><circle cx="${x}" cy="${y}" r="${r}" fill="${top}" ${O}/>`;
  /** Playing card (front and back). */
  const card = (x, y, w, hgt, fill) => `<rect x="${x}" y="${y}" width="${w}" height="${hgt}" rx="2.6" fill="${fill}" ${O}/>`;
  const cardBack = (x, y, w, hgt, col) => card(x, y, w, hgt, col) +
    `<rect x="${x + 2.4}" y="${y + 2.4}" width="${w - 4.8}" height="${hgt - 4.8}" rx="1.2" fill="none" stroke="${C.cream}" stroke-width="1.2"/>` +
    `<path d="${diamond(x + w / 2, y + hgt / 2)}" fill="${C.cream}" ${N}/>`;
  /** Wooden letter tile with thickness. */
  const lt = (x, y, s, fill) => `<rect x="${x}" y="${y + 2}" width="${s}" height="${s}" rx="2.6" fill="${C.woodD}" ${O}/><rect x="${x}" y="${y}" width="${s}" height="${s}" rx="2.6" fill="${fill}" ${O}/>`;
  const bigA = (x, y, s) => `M${x - 3.6 * s} ${y + 4.4 * s}L${x} ${y - 4.4 * s}L${x + 3.6 * s} ${y + 4.4 * s}M${x - 2.1 * s} ${y + 1 * s}h${4.2 * s}`;

  /* ---------- the tiles ---------- */
  const A = {};

  A.murderdoku = tile('logic') + shadow(22, 39, 15) +
    `<rect x="7" y="8" width="28" height="28" rx="2" fill="${C.paper}" ${O}/>` +
    `<rect x="8" y="9" width="13" height="13" fill="${C.wood}" ${N}/>` +
    line('M8.5 13h12M8.5 17.5h12', 'rgba(122,78,36,.4)', 1) +
    `<rect x="21" y="9" width="13" height="13" fill="${C.cream}" ${N}/>` +
    `<rect x="8" y="22" width="26" height="13" fill="#9CC9B0" ${N}/>` +
    `<rect x="10.5" y="25" width="8" height="7" rx="1" fill="${C.red}" ${T}/>` +
    `<circle cx="29" cy="13.5" r="2.4" fill="${C.green}" ${T}/>` +
    line('M21 8v5M21 17v5M7 22h5M16 22h19', K, 1.8) +
    `<rect x="7" y="8" width="28" height="28" rx="2" fill="none" ${O}/>` +
    line('M12.5 13.5l4 4M16.5 13.5l-4 4', C.red, 2) +
    dbl('M34.5 33.5l5 5', C.woodD, 3.2) +
    `<circle cx="28" cy="27" r="8" fill="rgba(222,241,248,.5)" stroke="${K}" stroke-width="5.4"/>` +
    `<circle cx="28" cy="27" r="8" fill="none" stroke="${C.yellow}" stroke-width="1.8"/>` +
    glint('M23.6 25.2a4.8 4.8 0 0 1 2.8-2.8');

  const digit = {
    1: (x, y) => `M${x - 1} ${y - 1.4}l1.3-1v5`,
    7: (x, y) => `M${x - 1.6} ${y - 2.3}h3.3l-2 4.8`,
    3: (x, y) => `M${x - 1.6} ${y - 2.3}h3.1l-1.6 1.9c1.2 0 1.9.6 1.9 1.4 0 .9-.8 1.5-1.8 1.5-.7 0-1.3-.3-1.7-.8`,
    5: (x, y) => `M${x + 1.5} ${y - 2.3}h-3v2.1c.4-.3 1-.4 1.5-.4 1 0 1.7.6 1.7 1.5s-.8 1.6-1.8 1.6c-.6 0-1.1-.2-1.5-.6`,
  };
  const cellC = (i) => 12 + i * 8 + 4;
  const block = (i, j, col) => `<rect x="${12 + i * 8 + 1.3}" y="${12 + j * 8 + 1.3}" width="5.4" height="5.4" rx="1.3" fill="${col}" ${T}/>`;
  A.sudoku = tile('logic') + shadow(24, 40, 15) + rot(-4, 24, 24,
    `<rect x="8.5" y="8" width="31" height="32" rx="2.5" fill="${C.paper}" ${O}/>` +
    line('M20 12v24M28 12v24M12 20h24M12 28h24', 'rgba(35,31,42,.55)', 1.1) +
    `<rect x="12" y="12" width="24" height="24" rx="1" fill="none" ${T}/>` +
    block(0, 0, C.blue) + block(1, 1, C.yellow) + block(2, 2, C.red) + block(2, 0, C.green) +
    line(digit[7](cellC(1), cellC(0)) + digit[3](cellC(0), cellC(2)) + digit[1](cellC(2), cellC(1)) + digit[5](cellC(0), cellC(1)) + digit[1](cellC(1), cellC(2)), C.navy, 1.5));

  A.binairo = tile('logic') + shadow(24, 39.5, 15) +
    `<circle cx="17.5" cy="20" r="9.5" fill="${C.yellow}" ${O}/>` + glint('M12.5 17.5a5.6 5.6 0 0 1 3.4-3.6') +
    `<circle cx="30.5" cy="28" r="9.5" fill="${C.navy}" ${O}/>` + glint('M25.5 25.5a5.6 5.6 0 0 1 3.4-3.6');

  const heartPx = ['.........', '.11...11.', '1111.1111', '111111111', '.1111111.', '..11111..', '...111...', '....1....'];
  A.nonogram = tile('logic') + shadow(24, 40, 15) + rot(3, 24, 24,
    `<rect x="8" y="9" width="32" height="30" rx="2.5" fill="${C.paper}" ${O}/>` +
    line(Array.from({ length: 8 }, (_, i) => `M${13.5 + i * 3} 12v24`).join('') + Array.from({ length: 7 }, (_, i) => `M10.5 ${15 + i * 3}h27`).join(''), 'rgba(58,120,201,.28)', .7) +
    heartPx.map((row, j) => row.split('').map((v, i) => v === '1'
      ? `<rect x="${10.5 + i * 3}" y="${12 + j * 3}" width="3" height="3" fill="${C.red}" stroke="rgba(35,31,42,.4)" stroke-width=".6"/>` : '').join('')).join('') +
    `<rect x="13.5" y="18" width="3" height="3" fill="#F28C82" ${N}/>` +
    `<path d="M10.5 12h27v24h-27z" fill="none" stroke="${K}" stroke-width="1.2"/>` +
    line('M11.2 12.7l1.6 1.6M12.8 12.7l-1.6 1.6M35.2 33.7l1.6 1.6M36.8 33.7l-1.6 1.6M32.2 12.7l1.6 1.6M33.8 12.7l-1.6 1.6', 'rgba(35,31,42,.5)', .8));

  const peg = (x, y, col) => `<circle cx="${x}" cy="${y}" r="3.5" fill="${col}" ${O}/><circle cx="${x - 1.1}" cy="${y - 1.1}" r=".9" fill="#fff" ${N}/>`;
  const hole = (x, y) => `<circle cx="${x}" cy="${y}" r="1.5" fill="#7A4E24" ${N}/>`;
  A.codebreaker = tile('logic') + shadow(24, 37.5, 17) +
    `<rect x="6" y="12" width="36" height="24" rx="5" fill="${C.wood}" ${O}/>` +
    line('M9 24h20M12 32.5h14', 'rgba(122,78,36,.35)', 1) +
    `<path d="M31 14v20" stroke="rgba(122,78,36,.45)" stroke-width="1.2"/>` +
    peg(11.5, 19, C.red) + peg(18.5, 19, C.yellow) + peg(25.5, 19, C.blue) +
    peg(11.5, 28.5, C.green) + hole(18.5, 28.5) + hole(25.5, 28.5) +
    `<g ${T}><circle cx="34.6" cy="17.2" r="1.5" fill="#fff"/><circle cx="38.4" cy="17.2" r="1.5" fill="${K}"/><circle cx="34.6" cy="21" r="1.5" fill="#fff"/></g>` + hole(38.4, 21) +
    hole(34.6, 26.8) + hole(38.4, 26.8) + hole(34.6, 30.6) + hole(38.4, 30.6) +
    glint('M9 15.5h4');

  const LIT = ['010', '111', '010'];
  const lpos = (i) => 9.5 + i * 10.5;
  A['lights-out'] = tile('logic') + shadow(24, 40.5, 16) +
    `<rect x="7" y="7" width="34" height="33" rx="5" fill="${C.navy}" ${O}/>` +
    LIT.map((r, j) => r.split('').map((v, i) => {
      const x = lpos(i), y = lpos(j);
      return v === '1'
        ? `<rect x="${x}" y="${y}" width="9" height="8" rx="2" fill="${C.yellow}" stroke="${K}" stroke-width="1.8"/><rect x="${x + 1.6}" y="${y + 1.5}" width="3" height="1.5" rx=".75" fill="#fff" ${N}/>`
        : `<rect x="${x}" y="${y}" width="9" height="8" rx="2" fill="#4A4F7A" stroke="${K}" stroke-width="1.8"/><rect x="${x + 1.6}" y="${y + 1.5}" width="3" height="1.5" rx=".75" fill="rgba(255,255,255,.18)" ${N}/>`;
    }).join('')).join('');

  const two = (x, y) => `M${x - 2.6} ${y - 1.6}c0-1.8 1.2-2.8 2.7-2.8s2.6 1 2.6 2.4c0 2.4-5.3 4-5.3 6.6h5.4`;
  const stone = (x, y, top, side) => `<rect x="${x}" y="${y + 2.2}" width="14" height="13" rx="3" fill="${side}" ${O}/><rect x="${x}" y="${y}" width="14" height="13" rx="3" fill="${top}" ${O}/><rect x="${x + 2.2}" y="${y + 2}" width="4.5" height="1.6" rx=".8" fill="${HL}" ${N}/>`;
  A['double-up'] = tile('puzzle') + shadow(24, 41, 16) +
    `<rect x="6.5" y="6.5" width="35" height="35" rx="6" fill="${C.navy}" ${O}/>` +
    stone(9.5, 8.5, C.cream, '#CDBF9F') + stone(24.5, 8.5, C.yellow, '#C99A1E') +
    stone(9.5, 23.5, C.orange, '#B9621B') + stone(24.5, 23.5, C.red, '#97281F') +
    line(two(16.5, 15.4), C.navy, 2) + line(two(31.5, 15.4), C.navy, 2);

  A.minesweeper = tile('logic') + shadow(24, 39, 17) +
    `<path d="M7 38c0-6.5 7.5-10.5 17-10.5S41 31.5 41 38z" fill="${C.green}" ${O}/>` +
    line('M11.5 32.5c3-2 7-3 12.5-3', 'rgba(255,255,255,.35)', 1.6) +
    line('M13 37.5l-.6-2.6M16 37.5l.4-3M30 37.5l.6-2.8M33.5 37.5l-.4-2.4', '#2F6E3D', 1.3) +
    `<rect x="21.6" y="8" width="3" height="24" rx="1.5" fill="${C.cream}" ${O}/>` +
    `<path d="M24.6 9.2L37 14.2l-12.4 5z" fill="${C.red}" ${O}/>` + glint('M27 12.2l4 1.6') +
    `<ellipse cx="23.1" cy="31.8" rx="4.5" ry="1.8" fill="#3D8550" ${T}/>`;

  const sp = (i) => 10 + i * 9.6;
  const sTile = (x, y) => `<rect x="${x}" y="${y}" width="8.8" height="8.8" rx="2" fill="${C.woodL}" ${T}/><path d="M${x + 1.8} ${y + 2.2}h3.4" stroke="${HL}" stroke-width="1.4" stroke-linecap="round"/><circle cx="${x + 4.4}" cy="${y + 5.2}" r="1.1" fill="${C.woodD}" ${N}/>`;
  A['sliding-puzzle'] = tile('puzzle') + shadow(24, 41, 16) +
    `<rect x="6.5" y="6.5" width="35" height="35" rx="5.5" fill="${C.woodD}" ${O}/>` +
    `<rect x="9.2" y="9.2" width="29.6" height="29.6" rx="2.5" fill="#5E3B22" ${N}/>` +
    [0, 1, 2].map((j) => [0, 1, 2].map((i) => (j === 2 && i > 0) ? '' : sTile(sp(i), sp(j))).join('')).join('') +
    sTile(sp(1) + 4.6, sp(2));

  A.memory = tile('puzzle') + shadow(24, 40, 16) +
    rot(-9, 16, 23, cardBack(7.5, 10.5, 17, 24, C.purple)) +
    rot(8, 31, 23, card(23, 10, 17, 24, C.cream) + `<path d="${star(31.5, 22, 6.2, 2.7)}" fill="${C.yellow}" ${T}/>` +
      `<circle cx="26.2" cy="13.6" r="1.1" fill="${C.yellow}" ${N}/><circle cx="36.8" cy="30.6" r="1.1" fill="${C.yellow}" ${N}/>`);

  A['word-hunt'] = tile('words') + shadow(24, 40.5, 16) +
    rot(-12, 14, 18, lt(7, 10, 13, C.cream) + `<circle cx="17" cy="19.6" r="1" fill="${K}" ${N}/>`) +
    rot(12, 34, 18, lt(27.5, 9.5, 13, C.cream) + `<circle cx="37.6" cy="19.2" r="1" fill="${K}" ${N}/>`) +
    lt(15, 18, 18, C.woodL) + line(bigA(24, 26.5, 1), K, 2.4) +
    `<circle cx="29.6" cy="32.2" r="1.1" fill="${K}" ${N}/>` + glint('M17.6 20.8h4');

  A.hangman = tile('words') + shadow(22, 40, 15) +
    `<rect x="12.5" y="8" width="4.5" height="30" rx="1" fill="${C.wood}" ${O}/>` +
    dbl('M16.5 19l6.5-6.5', C.wood, 2.2) +
    `<rect x="12.5" y="8" width="21" height="4.5" rx="1" fill="${C.wood}" ${O}/>` +
    `<rect x="8" y="35.5" width="24" height="4.5" rx="1.2" fill="${C.woodD}" ${O}/>` +
    line('M14.8 14v20', 'rgba(122,78,36,.4)', 1) +
    line('M30.5 12.5v4', C.cream, 1.6) +
    line('M30.5 23.5v6.5M26.5 25.8l4-1.8 4 1.8M27.3 34.6l3.2-4.6 3.2 4.6', K, 2) +
    `<circle cx="30.5" cy="19.8" r="3.6" fill="${C.cream}" ${O}/>`;

  const wz = ['KATS', 'OLER', 'NIEA', 'TROL'];
  A['word-search'] = tile('words') + shadow(24, 40, 15) + rot(-3, 24, 24,
    `<rect x="8" y="8" width="32" height="32" rx="2.5" fill="${C.paper}" ${O}/>` +
    `<path d="M14.5 14.5L33.5 33.5" stroke="${K}" stroke-width="8" stroke-linecap="round"/>` +
    `<path d="M14.5 14.5L33.5 33.5" stroke="#F7D768" stroke-width="5" stroke-linecap="round"/>` +
    line(wz.map((r, j) => r.split('').map((ch, i) => GL[ch](14.5 + i * 6.33, 14.5 + j * 6.33)).join('')).join(''), C.navy, 1.15));

  A['word-duel'] = tile('words') + shadow(24, 40.5, 17) +
    `<path d="M18.5 10.5h11c0 6-4 8-4 13.5s4 7.5 4 13.5h-11c0-6 4-8 4-13.5s-4-7.5-4-13.5z" fill="#DDEFF0" ${O}/>` +
    `<path d="M20 13h8c-.6 3-2.4 5-4 7.6-1.6-2.6-3.4-4.6-4-7.6z" fill="${C.yellow}" ${T}/>` +
    `<path d="M20.2 36c.8-3 2.2-4.4 3.8-4.4s3 1.4 3.8 4.4z" fill="${C.yellow}" ${T}/>` +
    line('M24 21v9', C.yellow, 1.2) +
    `<rect x="16" y="7.5" width="16" height="3.6" rx="1.4" fill="${C.woodD}" ${O}/><rect x="16" y="36.5" width="16" height="3.6" rx="1.4" fill="${C.woodD}" ${O}/>` +
    rot(-12, 10.5, 30, lt(4.5, 23.5, 12, C.cream) + line(bigA(10.5, 29.4, .62), K, 2)) +
    rot(12, 37.5, 30, lt(31.5, 23.5, 12, C.woodL) + line('M34 27.5h7M34 30.5h5', 'rgba(122,78,36,.45)', 1));

  const qMark = (x, y) => `M${x - 3.4} ${y - 4.6}c0-2.6 1.6-4 3.6-4s3.6 1.3 3.6 3.4c0 2.8-3.6 3.2-3.6 6.4`;
  A.quiz = tile('trivia') + shadow(24, 40.5, 15) +
    rot(11, 27, 23, card(16.5, 9.5, 21, 28, C.teal) + `<rect x="19" y="12" width="16" height="23" rx="1.4" fill="none" stroke="${C.cream}" stroke-width="1.2"/>`) +
    rot(-6, 21, 24, card(10.5, 10, 21, 28, C.cream) + dbl(qMark(21, 23.5), C.purple, 3) +
    `<circle cx="21" cy="30" r="2.2" fill="${C.purple}" ${T}/>`) +
    `<path d="${star(37.5, 10.5, 4.4, 1.9)}" fill="${C.yellow}" ${T}/>`;

  const ring = 'M11 31.5a11 6 0 1 0 22 0a11 6 0 1 0 -22 0';
  A.snake = tile('arcade') + shadow(23, 39.5, 15) +
    `<path d="${ring}" fill="#3D8550" ${N}/>` +
    dbl(ring, C.green, 5) +
    line(ring, C.yellow, 1.3, 'stroke-dasharray="1.6 3.4"') +
    dbl('M32.5 30C35 25 28 22.5 29 17.5', C.green, 5) +
    line('M33.4 14.8l3.2-.4M36.6 14.4l1.4-1.4M36.6 14.4l1.6.8', C.red, 1.2) +
    `<ellipse cx="29.5" cy="15.2" rx="5" ry="4" fill="${C.green}" ${O}/>` +
    `<circle cx="30.8" cy="13.8" r="1.4" fill="#fff" stroke="${K}" stroke-width="1"/><circle cx="31.1" cy="13.9" r=".6" fill="${K}" ${N}/>` +
    `<circle cx="12.5" cy="17" r="5.2" fill="${C.yellow}" ${O}/>` + line('M12.5 11.8c0-1.4.6-2.4 1.6-3', K, 1.6) +
    `<path d="M14 10.5c1.6-1.6 3.6-1.8 4.8-1-1 1.6-2.8 2.2-4.8 1z" fill="${C.green}" ${T}/>` + glint('M9.8 15.4a3 3 0 0 1 1.4-1.6');

  const brick = (x, y, w, col) => `<rect x="${x}" y="${y}" width="${w}" height="6" rx="1.4" fill="${col}" ${T}/><path d="M${x + 1.6} ${y + 1.6}h3" stroke="${HL}" stroke-width="1.2" stroke-linecap="round"/>`;
  A['brick-breaker'] = tile('arcade') + shadow(24, 40.5, 12) +
    brick(7, 8, 10.5, C.yellow) + brick(18.75, 8, 10.5, C.cream) + brick(30.5, 8, 10.5, C.teal) +
    brick(7, 15.5, 5, C.blue) + brick(13, 15.5, 10.5, C.purple) + brick(30.5, 15.5, 10.5, C.yellow) +
    line('M18.5 29.5l-3 3M21 31.5l-2 2', 'rgba(255,255,255,.55)', 1.4) +
    `<circle cx="25" cy="26" r="3.4" fill="${C.cream}" ${O}/>` +
    `<rect x="13" y="33.5" width="22" height="5.5" rx="2.75" fill="${C.navy}" ${O}/>` + glint('M16 35.6h6');

  A['table-tennis'] = tile('arcade') + shadow(24, 41, 17) +
    `<rect x="9" y="33" width="3.6" height="7" rx="1" fill="${C.navy}" ${O}/><rect x="35.4" y="33" width="3.6" height="7" rx="1" fill="${C.navy}" ${O}/>` +
    `<path d="M11 21.5h26l5 12.5H6z" fill="${C.blue}" ${O}/>` +
    line('M24 22.5v10.5M8.6 32.5h30.8M12.4 23h23.2', 'rgba(255,255,255,.85)', 1.1) +
    `<rect x="7.4" y="24.5" width="33.2" height="4.4" rx="1" fill="${C.cream}" ${T}/>` +
    line('M11.5 25v3.4M15.5 25v3.4M19.5 25v3.4M23.5 25v3.4M27.5 25v3.4M31.5 25v3.4M35.5 25v3.4M8 26.7h32', 'rgba(35,31,42,.3)', .8) +
    rot(-35, 13.5, 13, `<rect x="11.6" y="15.5" width="3.8" height="7.5" rx="1.6" fill="${C.woodD}" ${O}/>` +
      `<circle cx="13.5" cy="11.5" r="6.4" fill="${C.woodL}" ${O}/><circle cx="13.5" cy="11.5" r="4.6" fill="#F0705F" stroke="${K}" stroke-width="1.2"/>` +
      line('M10.6 10.2a3.4 3.4 0 0 1 1.6-1.8', 'rgba(255,255,255,.65)', 1.4)) +
    line('M21.5 13c3-4.6 6.4-6 9.6-5', 'rgba(255,255,255,.7)', 1.4, 'stroke-dasharray="1.6 2.6"') +
    `<circle cx="35" cy="10" r="3.6" fill="${C.cream}" ${O}/>` + `<circle cx="33.9" cy="8.9" r=".9" fill="#fff" ${N}/>`;

  A.sequence = tile('arcade') + shadow(24, 40.5, 15) +
    `<circle cx="24" cy="24" r="15.5" fill="${C.navy}" ${O}/>` +
    `<circle cx="24" cy="14.5" r="5.4" fill="${C.green}" ${O}/><circle cx="33.5" cy="24" r="5.4" fill="${C.red}" ${O}/>` +
    `<circle cx="24" cy="33.5" r="5.4" fill="${C.yellow}" ${O}/><circle cx="14.5" cy="24" r="5.4" fill="${C.blue}" ${O}/>` +
    `<circle cx="24" cy="24" r="2.6" fill="${C.cream}" ${T}/>` +
    `<g fill="${HL}" ${N}><circle cx="22.4" cy="12.9" r="1.1"/><circle cx="31.9" cy="22.4" r="1.1"/><circle cx="22.4" cy="31.9" r="1.3"/><circle cx="12.9" cy="22.4" r="1.1"/></g>`;

  A.reflex = tile('arcade') + shadow(24, 40.5, 15) +
    button(24, 22.5, 12.5, C.yellow, '#C99A1E') +
    `<circle cx="24" cy="22.5" r="9.4" fill="none" stroke="rgba(255,255,255,.4)" stroke-width="1.4"/>` +
    `<path d="M26 13l-7.2 11h5l-2.6 9.4 8.6-12h-5.2z" fill="${C.red}" ${T}/>` +
    glint('M14.2 19a10 10 0 0 1 3.6-4.6') +
    line('M39 9.5l-2.2 2.2M41.5 15.5h-3M33.5 7l-.6 3', C.yellow, 1.8);

  A['reaction-duel'] = tile('arcade') + shadow(24, 40.5, 17) +
    `<rect x="5" y="23" width="38" height="14" rx="7" fill="${C.navy}" ${O}/>` +
    button(14.5, 25.5, 7.6, C.blue, '#24508C') + button(33.5, 25.5, 7.6, C.yellow, '#C99A1E') +
    glint('M10.6 24a4.6 4.6 0 0 1 2.4-2.6') + glint('M29.6 24a4.6 4.6 0 0 1 2.4-2.6') +
    `<path d="M25.6 6.5l-5.4 7.8h3.6l-1.6 6.8 6.4-8.6h-3.8z" fill="${C.cream}" ${T}/>`;

  const bc = (i) => 13.3 + i * 10.7;
  const X = (i, j) => `<path d="M${bc(i) - 2.4} ${bc(j) - 2.4}l4.8 4.8M${bc(i) + 2.4} ${bc(j) - 2.4}l-4.8 4.8" fill="none" stroke="${K}" stroke-width="5.6" stroke-linecap="round"/><path d="M${bc(i) - 2.4} ${bc(j) - 2.4}l4.8 4.8M${bc(i) + 2.4} ${bc(j) - 2.4}l-4.8 4.8" fill="none" stroke="${C.red}" stroke-width="2.6" stroke-linecap="round"/>`;
  const Oo = (i, j) => `<circle cx="${bc(i)}" cy="${bc(j)}" r="4" fill="${C.blue}" stroke="${K}" stroke-width="1.6"/><circle cx="${bc(i)}" cy="${bc(j)}" r="1.5" fill="${C.woodL}" stroke="${K}" stroke-width="1.2"/>`;
  A['tic-tac-toe'] = tile('board') + shadow(24, 41, 16) +
    `<rect x="7" y="7" width="34" height="34" rx="5" fill="${C.woodL}" ${O}/>` +
    line('M18.65 10.5v27M29.35 10.5v27M10.5 18.65h27M10.5 29.35h27', '#8A5A35', 2.4) +
    X(0, 0) + X(1, 1) + Oo(2, 0) + Oo(1, 2);

  const vc = [13.5, 20.5, 27.5, 34.5], vr = [18, 24.5, 31];
  const V4 = ['..y.', '.yr.', 'yrry'];
  A['four-in-a-row'] = tile('board') + shadow(24, 41, 16) +
    `<rect x="8.5" y="33" width="4.5" height="7" rx="1.2" fill="${C.navy}" ${O}/><rect x="35" y="33" width="4.5" height="7" rx="1.2" fill="${C.navy}" ${O}/>` +
    `<rect x="8" y="12.5" width="32" height="24" rx="3.5" fill="${C.blue}" ${O}/>` +
    line('M10.5 15h27', HL, 1.2) +
    V4.map((r, j) => r.split('').map((v, i) => `<circle cx="${vc[i]}" cy="${vr[j]}" r="2.7" fill="${v === 'y' ? C.yellow : v === 'r' ? C.red : C.navy}" stroke="${K}" stroke-width="1.4"/>`).join('')).join('') +
    line('M18.5 3.8v2M22.5 3.8v2', 'rgba(255,255,255,.6)', 1.2) +
    `<circle cx="20.5" cy="8.6" r="2.9" fill="${C.red}" stroke="${K}" stroke-width="1.6"/>`;

  const rc = (i) => 13.3 + i * 10.7;
  const disc = (i, j, dark) => `<circle cx="${rc(i)}" cy="${rc(j) + 1.6}" r="4.3" fill="${dark ? '#100D16' : '#CFC3A8'}" ${O}/><circle cx="${rc(i)}" cy="${rc(j)}" r="4.3" fill="${dark ? C.navy : C.paper}" ${O}/><circle cx="${rc(i) - 1.4}" cy="${rc(j) - 1.4}" r="1" fill="${dark ? 'rgba(255,255,255,.35)' : '#fff'}" ${N}/>`;
  A.reversi = tile('board') + shadow(24, 41, 16) +
    `<rect x="7" y="7" width="34" height="34" rx="5" fill="${C.felt}" ${O}/>` +
    line('M18.65 9.5v29M29.35 9.5v29M9.5 18.65h29M9.5 29.35h29', C.feltD, 1.6) +
    disc(1, 0, true) + disc(0, 1, true) + disc(1, 1, false) + disc(2, 1, false) + disc(1, 2, true) + disc(2, 2, false);

  const kd = [12.5, 22.5, 32.5], kr = [13.5, 23.5, 33.5];
  A['dots-and-boxes'] = tile('board') + shadow(24, 40.5, 15) + rot(-3, 24, 24,
    `<rect x="7" y="7.5" width="31" height="32" rx="2.5" fill="${C.paper}" ${O}/>` +
    `<rect x="12.5" y="13.5" width="10" height="10" fill="#9DBCE6" ${N}/>` +
    line('M15 21l5-5M15.5 17.5l2-2M18 21l2.5-2.5', C.blue, 1.1) +
    line('M12.5 13.5h10v10h-10z', C.blue, 2) +
    line('M22.5 13.5h10v10M12.5 23.5v10', C.red, 2) +
    kd.map((x) => kr.map((y) => `<circle cx="${x}" cy="${y}" r="1.7" fill="${K}" ${N}/>`).join('')).join('')) +
    `<g transform="translate(28.5 32.5) rotate(-45)"><path d="M0 0l4.6-2.4v4.8z" fill="${C.woodL}" ${T}/><path d="M0 0l1.6-.85v1.7z" fill="${K}" ${N}/><rect x="4.6" y="-2.4" width="10.5" height="4.8" fill="${C.yellow}" ${T}/><rect x="15.1" y="-2.4" width="3.4" height="4.8" rx="1" fill="${C.pink}" ${T}/></g>`;

  A['sea-battle'] = tile('board') + shadow(24, 41, 16) +
    line('M26 8v8', K, 1.6) + `<path d="M26 8.2l5 1.8-5 1.8z" fill="${C.red}" stroke="${K}" stroke-width="1.2" stroke-linejoin="round"/>` +
    `<rect x="20.5" y="14.5" width="4.5" height="7" rx="1" fill="${C.red}" ${O}/>` +
    `<rect x="15" y="19.5" width="17" height="7" rx="1.2" fill="${C.cream}" ${O}/>` +
    line('M18.2 22.5h2M23 22.5h2M27.6 22.5h2', C.blue, 1.8) +
    `<path d="M7 26h34l-4.5 8.5H12z" fill="#5D6B80" ${O}/>` +
    line('M9.5 28.6h29', 'rgba(255,255,255,.3)', 1.2) +
    `<path d="M5.5 34.5c2.2-1.8 4.4-1.8 6.6 0s4.4 1.8 6.6 0 4.4-1.8 6.6 0 4.4 1.8 6.6 0 4.4-1.8 6.6 0 2.6 1.3 4.2.8V38a3.2 3.2 0 0 1-3.2 3.2H8.7A3.2 3.2 0 0 1 5.5 38z" fill="${C.blue}" ${O}/>` +
    line('M10 38h3.5M22 38.5h4M33 38h3', 'rgba(255,255,255,.5)', 1.2);

  const mini = (d, x, y, col) => `<path d="${d}" transform="translate(${x} ${y}) scale(.4) translate(${-x} ${-y})" fill="${col}" ${N}/>`;
  A['crazy-eights'] = tile('cards') + shadow(24, 41, 15) +
    rot(-24, 24, 40, cardBack(17, 9, 14, 21, C.red)) +
    rot(0, 24, 40, card(17, 8.5, 14, 21, C.cream) + `<path d="${spade(24, 18.5)}" fill="${C.navy}" ${T}/>` + mini(spade(20, 12.6), 20, 12.6, C.navy)) +
    rot(24, 24, 40, card(17, 9, 14, 21, C.cream) + `<path d="${heart(24, 18.8)}" fill="${C.red}" ${T}/>` + mini(heart(20, 12.6), 20, 12.6, C.red));

  /* Klaverjas: a fan of three cards, a big club on top and the trump marker. */
  const club = (x, y, col) => `<g fill="${col}" stroke="${K}" stroke-width="1.2" stroke-linejoin="round"><path d="M${x} ${y + 1}l-1.8 5.6h3.6z"/>` +
    `<circle cx="${x}" cy="${y - 3.4}" r="2.9"/><circle cx="${x - 3.1}" cy="${y + .6}" r="2.9"/><circle cx="${x + 3.1}" cy="${y + .6}" r="2.9"/></g>`;
  A.klaverjassen = tile('cards') + shadow(24, 41, 15) +
    rot(-22, 24, 40, cardBack(15, 9, 16, 23, C.navy)) +
    rot(18, 24, 40, card(17, 9, 16, 23, C.cream) + `<path d="${heart(25, 19.5)}" fill="${C.red}" ${T}/>`) +
    card(16, 11, 16, 24, C.cream) + club(24, 22, C.navy) +
    `<circle cx="32" cy="11.5" r="3.4" fill="${C.yellow}" ${O}/>`;

  A.solitaire = tile('cards') + shadow(24, 41.5, 15) +
    rot(9, 24, 24, cardBack(14, 9, 21, 29, C.red)) +
    rot(-5, 24, 24, cardBack(13, 9.5, 21, 29, C.navy)) +
    card(13.5, 9.5, 21, 29, C.cream) +
    `<path d="${spade(0, 0)}" transform="translate(24 24.5) scale(1.45)" fill="${C.navy}" stroke="${K}" stroke-width="1.1" stroke-linejoin="round"/>` +
    line('M16 17.2l1.7-4.6 1.7 4.6M16.7 15.6h2', C.navy, 1.4) +
    line('M32 31.8l-1.7 4.6-1.7-4.6M31.3 33.4h-2', C.navy, 1.4);

  /* Toepen: a fan of four cards with the ten of diamonds on top and a knock on the table. */
  A.toepen = tile('cards') + shadow(22, 41.5, 15) +
    rot(-22, 22, 40, cardBack(15, 11, 14, 21, C.navy)) +
    rot(-8, 22, 40, cardBack(15, 10.5, 14, 21, C.red)) +
    rot(8, 22, 40, card(15, 10, 14, 21, C.cream) + line('M17.6 13.4v4.2M20.6 13.4c-1.6 0-1.6 4.2 0 4.2s1.6-4.2 0-4.2z', C.red, 1.4) +
      `<path d="${diamond(22, 22.5)}" fill="${C.red}" ${T}/>`) +
    line('M35.5 9.5l2-2.6M38.8 13.2l3-1.1M39.3 17.6h3', C.yellow, 2);

  /* Block Fit: a board with a block dropping into the last gap. */
  const sq = (x, y, col) => `<rect x="${x}" y="${y}" width="7" height="7" rx="1.6" fill="${col}" ${T}/><path d="M${x + 1.6} ${y + 1.8}h2.2" stroke="${HL}" stroke-width="1.1" stroke-linecap="round"/>`;
  A['block-fit'] = tile('puzzle') + shadow(24, 41, 15) +
    `<rect x="8" y="15" width="32" height="24" rx="3" fill="${C.navy}" ${O}/>` +
    sq(10, 31, C.yellow) + sq(17.5, 31, C.yellow) + sq(32.5, 31, C.red) + sq(10, 23.5, C.green) + sq(32.5, 23.5, C.red) + sq(32.5, 16.5, C.teal) +
    sq(25, 6, C.pink) + sq(25, 13.5, C.pink) + sq(17.5, 6, C.pink);

  A['gem-swap'] = tile('puzzle') + shadow(24, 41.5, 15) +
    `<path d="M15 7l8 9-8 9-8-9z" fill="${C.red}" ${O}/>` + glint('M11.5 14l3-3') +
    `<circle cx="33" cy="16" r="7.6" fill="${C.blue}" ${O}/>` + glint('M29.5 13.5a4 4 0 0 1 2.4-2') +
    `<rect x="8" y="27" width="13" height="13" rx="3" fill="${C.green}" ${O}/>` + glint('M11 30.5h3.4') +
    `<path d="M33 26.5l7.5 13.5h-15z" fill="${C.yellow}" ${O}/>` + glint('M31.6 31.5l1.4-2.4') +
    line('M22.5 22.5c2.2-2.4 4.2-2.6 6-1.6M28.5 20.9l-.4 2.4M28.5 20.9l-2.4-.4', C.cream, 1.6);

  A['tower-stack'] = tile('arcade') + shadow(24, 41, 13) +
    `<rect x="11" y="33.5" width="26" height="6" rx="1.2" fill="${C.teal}" ${O}/>` +
    `<rect x="12.5" y="27.5" width="23" height="6" rx="1.2" fill="${C.green}" ${O}/>` +
    `<rect x="14" y="21.5" width="20" height="6" rx="1.2" fill="${C.yellow}" ${O}/>` +
    `<rect x="16" y="15.5" width="17" height="6" rx="1.2" fill="${C.orange}" ${O}/>` +
    `<rect x="21" y="6.5" width="17" height="6" rx="1.2" fill="${C.pink}" ${O}/>` +
    glint('M15 36.5h4') + glint('M16.5 30.5h4') + glint('M18 24.5h4') + glint('M20 18.5h3.4') + glint('M24.5 9.5h3.4') +
    line('M40.5 13.5l2 2.6M38.5 15.5l.6 2.6', C.cream, 1.4);

  /* Spiral Bounce: a pillar with rings, a red part, a gap and the ball on top. */
  A['spiral-bounce'] = tile('arcade') + shadow(24, 42.5, 14) +
    `<rect x="20" y="12" width="8" height="30" fill="${C.cream}" ${O}/>` +
    `<path d="M7 33.5v3c0 2.8 7.6 5 17 5s17-2.2 17-5v-3" fill="${C.woodD}" ${O}/><ellipse cx="24" cy="33.5" rx="17" ry="5" fill="${C.teal}" ${O}/>` +
    `<path d="M24 33.5L11 36.7a17 5 0 0 1-3.6-4.6z" fill="${C.red}" ${O}/>` +
    `<rect x="20" y="24" width="8" height="9.5" fill="${C.cream}" ${N}/>` + line('M20 24v9.5M28 24v9.5', K, 2) +
    `<path d="M7 20.5v3c0 2.8 7.6 5 17 5s17-2.2 17-5v-3" fill="${C.woodD}" ${O}/><ellipse cx="24" cy="20.5" rx="17" ry="5" fill="${C.yellow}" ${O}/>` +
    `<path d="M24 20.5l13 3.2a17 5 0 0 0 3.6-4.6z" fill="${C.navy}" ${O}/>` +
    `<rect x="20" y="12" width="8" height="8.5" fill="${C.cream}" ${N}/>` + line('M20 12v8.4M28 12v8.4', K, 2) +
    `<circle cx="24" cy="8.6" r="4.6" fill="${C.orange}" ${O}/>` + glint('M22 7a2.2 2.2 0 0 1 1.6-1') +
    line('M32 6.5l2-1.6M33.5 10h2.4', C.cream, 1.4);

  A['sky-hopper'] = tile('arcade') + shadow(24, 41.5, 10) +
    `<rect x="31" y="5" width="9" height="11" fill="${C.woodD}" ${O}/><rect x="29.5" y="13" width="12" height="4.6" rx="1" fill="${C.wood}" ${O}/>` +
    `<rect x="31" y="31" width="9" height="11" fill="${C.woodD}" ${O}/><rect x="29.5" y="29" width="12" height="4.6" rx="1" fill="${C.wood}" ${O}/>` +
    `<path d="M10 23l-5.5-3.2.8 6.2z" fill="${C.red}" ${O}/>` +
    `<ellipse cx="18" cy="24" rx="9" ry="7.4" fill="${C.yellow}" ${O}/>` +
    `<ellipse cx="21" cy="22.4" rx="3.6" ry="3" fill="#BFE3F2" ${T}/>` + glint('M13.5 20.5h3') +
    line('M18 16.6v-3', K, 1.8) + `<rect x="10.5" y="11.4" width="15" height="2.6" rx="1.3" fill="${K}" ${N}/>` +
    `<path d="${star(24, 36, 5, 2.2)}" fill="${C.yellow}" stroke="${K}" stroke-width="1.2" stroke-linejoin="round"/>`;

  /* Badger Blast: a wooden crate and a lit fuse bomb beside it. */
  A['badger-blast'] = tile('arcade') +
    shadow(24, 38.5, 16) +
    `<rect x="6" y="20" width="17" height="17" rx="2" fill="${C.wood}" ${O}/>` +
    line('M7 28.5h15M9 23l11 11', C.woodD, 1.6) +
    `<circle cx="31" cy="28" r="9" fill="${C.navy}" ${O}/>` +
    `<rect x="33" y="17.2" width="5" height="3.6" fill="#9AA3AD" ${T}/>` +
    line('M35.5 17.2c.4-2.6 1.6-4 3.4-4.8', C.woodD, 1.8) +
    `<path d="${star(39.5, 11.5, 4.6, 2)}" fill="${C.yellow}" ${T}/>` +
    glint('M26.5 24.5a5.5 5.5 0 0 1 3-2.4');

  /* Waddle Way: a duckling hopping across a road, a car coming from the left. */
  A['waddle-way'] = tile('arcade') +
    `<path d="M3 15h42v18H3z" fill="#5B5866" ${O}/>` +
    line('M7 24h6M19 24h6M31 24h6', 'rgba(255,255,255,.6)', 2) +
    `<rect x="4" y="26" width="13" height="7" rx="2.5" fill="${C.blue}" ${T}/><rect x="13" y="27.5" width="2.6" height="4" rx="1" fill="#BFE0F2" ${N}/>` +
    shadow(29, 25, 6) +
    `<path d="M25 21l-3 2.2 3 .6z" fill="${C.orange}" ${T}/>` +
    `<ellipse cx="30" cy="19" rx="6.4" ry="5.6" fill="${C.yellow}" ${O}/><path d="M27.5 19.5c1.4 1.4 3.6 1.4 5 0" fill="none" ${T}/>` +
    `<circle cx="26.4" cy="13.6" r="4.2" fill="#F6D35B" ${O}/><path d="M22.6 13.4l-3.2.9 3.1 1.2z" fill="${C.orange}" ${T}/><circle cx="25.6" cy="12.8" r=".9" fill="${K}" ${N}/>` +
    glint('M28.4 11.6l1-1');

  /* Detective: a case file with a photo and a red string, a magnifying glass over it. */
  A.detective = tile('logic') +
    `<path d="M7 13h12l2.5 3H41v21H7z" fill="${C.wood}" ${O}/>` +
    `<rect x="10" y="17.5" width="22" height="16" rx="1" fill="${C.paper}" ${T}/>` +
    `<rect x="12.5" y="20" width="7" height="8" fill="${C.cream}" ${T}/><circle cx="16" cy="23.2" r="1.7" fill="${K}" ${N}/><path d="M13.4 27.6c.6-1.8 4.6-1.8 5.2 0" fill="${K}" ${N}/>` +
    line('M22 21h7M22 24h6M12.5 31h11', 'rgba(35,31,42,.45)', 1.4) +
    line('M19.5 21l6 9', C.red, 1.4) +
    shadow(33, 40, 7) +
    `<path d="M35.6 30.6l6 6" fill="none" stroke="${K}" stroke-width="4" stroke-linecap="round"/>` +
    `<circle cx="31" cy="26" r="6.4" fill="#CFE6F2" ${O}/>` +
    glint('M28 23.6c.8-1.1 2-1.7 3.2-1.7');

  /* Berry Maze: a hedgehog in a hedge corridor, a row of berries ahead of it. */
  A['berry-maze'] = tile('arcade') +
    `<path d="M6 8h36v8H14v16h28v8H6z" fill="${C.green}" ${O}/>` +
    `<circle cx="11" cy="12" r="1.6" fill="rgba(255,255,255,.3)" ${N}/><circle cx="30" cy="12" r="1.6" fill="rgba(255,255,255,.3)" ${N}/><circle cx="34" cy="36" r="1.6" fill="rgba(255,255,255,.3)" ${N}/>` +
    shadow(22, 29.5, 8) +
    `<path d="M24 20.5l-2.6-2.4-1.2 3-3-1.6-.4 3.2-3.2-.4.9 3-3 .9 2 2.4-2.2 2.2h12.2" fill="#6B4A2F" ${O}/>` +
    `<path d="M23.4 20.6c4.2.6 6.6 3.4 6.6 4.9s-2.4 3.4-6.6 3.9z" fill="#E8CFA0" ${O}/>` +
    `<circle cx="30" cy="25.5" r="1.3" fill="${K}" ${N}/><circle cx="25.6" cy="23.7" r="1" fill="${K}" ${N}/>` +
    `<circle cx="35" cy="25" r="2.3" fill="#B8323F" ${T}/><circle cx="40.5" cy="25" r="2.3" fill="#B8323F" ${T}/>` +
    glint('M34 24.2l.6-.6');

  /* Rope Rider: a round little rider with a scarf, swinging from a hook over the water. */
  A['rope-rider'] = tile('arcade') +
    `<path d="M4 38.5c4-2 8 2 12 0s8 2 12 0 8 2 12 0 4 1.4 4 1.4V44a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z" fill="${C.blue}" ${O}/>` +
    dbl('M33 10L19 28', '#E8D3A6', 1.6) +
    `<circle cx="33" cy="10" r="4.2" fill="${C.yellow}" ${O}/><circle cx="33" cy="10" r="1.6" fill="#5E7FA8" ${T}/>` +
    dbl('M17 31.5c-3 .6-6 2.6-8.5 2', C.red, 2.2) +
    `<circle cx="18.5" cy="29" r="6.2" fill="#4FA3C7" ${O}/>` +
    `<circle cx="20.6" cy="27.6" r="2" fill="${C.paper}" ${T}/><circle cx="23.6" cy="27.6" r="1.7" fill="${C.paper}" ${T}/>` +
    `<circle cx="21" cy="27.6" r=".9" fill="${K}" ${N}/><circle cx="24" cy="27.6" r=".8" fill="${K}" ${N}/>` +
    glint('M15 26.5l1.4-1.4') +
    `<path d="${star(11, 13, 4.6, 2)}" fill="${C.yellow}" stroke="${K}" stroke-width="1.2" stroke-linejoin="round"/>`;

  /* Stunt Rider: a red motorbike flipping over a ramp, a star above it. */
  A['stunt-rider'] = tile('arcade') +
    `<path d="M2 40c6 0 10-1 14-4l4 0 0 11H4a2 2 0 0 1-2-2z" fill="${C.woodL}" ${O}/>` +
    `<path d="M28 47V38c5-1 10-1 18 0v6a3 3 0 0 1-3 3z" fill="#B9774A" ${O}/>` +
    rot(-28, 26, 24,
      `<circle cx="17" cy="28" r="4.6" fill="#3B3542" ${O}/><circle cx="17" cy="28" r="1.6" fill="#C9C2B4" ${T}/>` +
      `<circle cx="35" cy="28" r="4.6" fill="#3B3542" ${O}/><circle cx="35" cy="28" r="1.6" fill="#C9C2B4" ${T}/>` +
      dbl('M17 28l6-5h6l4 4', C.red, 2.2) + dbl('M35 28l-2-8', '#8E8798', 1.4) +
      dbl('M23 22l2-6', C.blue, 2.4) + `<circle cx="26" cy="13.5" r="3.2" fill="${C.yellow}" ${O}/>`) +
    glint('M8 41.5l4-1.5') +
    `<path d="${star(38, 9, 4.6, 2)}" fill="${C.yellow}" stroke="${K}" stroke-width="1.2" stroke-linejoin="round"/>`;

  /* Transit: a little metro map with two lines, three station shapes and a train. */
  A.transit = tile('logic') + shadow(24, 41, 16) +
    `<rect x="6.5" y="8.5" width="35" height="29" rx="4" fill="${C.paper}" ${O}/>` +
    line('M10 28.2c6-3 11 2.4 17-.6s7.4-2.2 11-1.2', '#BFDCE6', 3.6) +
    dbl('M13.5 16H26l7.5 11.5', C.red, 2.4) + dbl('M13.5 16l4.5 13.5h15.5', C.blue, 2.4) +
    `<rect x="17" y="13.4" width="7" height="5.2" rx="1.4" fill="${C.red}" ${T}/>` +
    `<circle cx="19.2" cy="16" r=".8" fill="${C.paper}" ${N}/><circle cx="21.8" cy="16" r=".8" fill="${C.paper}" ${N}/>` +
    `<circle cx="13.5" cy="16" r="3.2" fill="${C.paper}" ${O}/>` +
    `<path d="M26 12.2l3.4 5.6h-6.8z" fill="${C.paper}" ${O}/>` +
    `<rect x="30.6" y="26.6" width="5.8" height="5.8" fill="${C.paper}" ${O}/>` +
    `<circle cx="18" cy="29.5" r="3.2" fill="${C.paper}" ${O}/>`;

  /* Scrap Climb: a robot on one wheel on top of a junk pile, swinging its plunger. */
  A['scrap-climb'] = tile('arcade') + shadow(24, 41.5, 17) +
    `<rect x="7" y="29" width="13" height="11" rx="1" fill="${C.wood}" ${O}/>` + line('M9.5 31.5l8 6M17.5 31.5l-8 6', C.woodD, 1.2) +
    `<circle cx="32" cy="34" r="6.2" fill="#3B3542" ${O}/><circle cx="32" cy="34" r="2.4" fill="#8A9AA8" ${T}/>` +
    `<path d="M8 27.2l27-6.6.9 3.4-27 6.6z" fill="${C.woodL}" ${O}/>` +
    dbl('M25.5 15.5L34.5 9.6', C.woodL, 1.6) +
    rot(-33, 36.4, 8.6, `<path d="M34.6 4.4h1.6a4.2 4.2 0 0 1 0 8.4h-1.6z" fill="${C.yellow}" ${O}/>`) +
    `<circle cx="21" cy="21.6" r="3" fill="${C.navy}" ${T}/>` +
    line('M21 8.8v2.6', K, 1.5) + `<circle cx="21" cy="8.2" r="1.4" fill="${C.yellow}" stroke="${K}" stroke-width="1.2"/>` +
    `<rect x="15.5" y="11.2" width="11" height="8.6" rx="3" fill="${C.teal}" ${O}/>` +
    `<rect x="17.6" y="13.2" width="6.8" height="3.8" rx="1.3" fill="${C.navy}" ${N}/>` +
    `<rect x="19" y="14.2" width="1.3" height="1.8" fill="#7FE08F" ${N}/><rect x="21.8" y="14.2" width="1.3" height="1.8" fill="#7FE08F" ${N}/>`;

  /* Go: a corner of the wooden board with a black and a white stone. */
  const gs = (x, y, dark) => `<circle cx="${x}" cy="${y + 1.4}" r="5" fill="${dark ? '#100D16' : '#CFC3A8'}" ${N}/><circle cx="${x}" cy="${y}" r="5" fill="${dark ? '#24202B' : C.paper}" ${O}/><circle cx="${x - 1.7}" cy="${y - 1.7}" r="1.2" fill="${dark ? 'rgba(255,255,255,.35)' : '#fff'}" ${N}/>`;
  A.go = tile('board') + shadow(24, 41, 16) +
    `<rect x="7" y="7" width="34" height="32" rx="4" fill="${C.woodL}" ${O}/>` +
    line('M15 11v24M24 11v24M33 11v24M11 15h26M11 24h26M11 33h26', C.woodD, 1.4) +
    `<circle cx="24" cy="24" r="1.3" fill="${C.woodD}" ${N}/>` +
    gs(15, 24, true) + gs(24, 15, true) + gs(24, 24, false) + gs(33, 24, false) + gs(24, 33, true);

  /* Dominoes: two tiles leaning on each other, a double six and a three-five. */
  const dpip = (pts) => pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.5" fill="${K}" ${N}/>`).join('');
  A.dominoes = tile('board') + shadow(24, 41.5, 15) +
    rot(-16, 18, 25, `<rect x="11" y="9" width="14" height="28" rx="3" fill="${C.paper}" ${O}/>` + line('M13.5 23h9', K, 1.6) +
      dpip([[14.8, 12.8], [21.2, 12.8], [14.8, 16], [21.2, 16], [14.8, 19.2], [21.2, 19.2], [14.8, 26.8], [21.2, 26.8], [14.8, 30], [21.2, 30], [14.8, 33.2], [21.2, 33.2]])) +
    rot(14, 30, 25, `<rect x="23" y="10" width="14" height="28" rx="3" fill="${C.cream}" ${O}/>` + line('M25.5 24h9', K, 1.6) +
      dpip([[26.6, 13.6], [30, 17], [33.4, 20.4], [26.6, 27.6], [33.4, 27.6], [30, 31], [26.6, 34.4], [33.4, 34.4]]));

  /* Hearts: a fan of three cards, the queen of spades behind and a big heart in front. */
  const big = (d, x, y, s, col) => `<path d="${d}" transform="translate(${x} ${y}) scale(${s})" fill="${col}" stroke="${K}" stroke-width="${fx(1.4 / s)}" stroke-linejoin="round"/>`;
  A.hearts = tile('cards') + shadow(24, 41.5, 15) +
    rot(-24, 24, 40, cardBack(16, 9, 16, 23, C.navy)) +
    rot(-6, 24, 40, card(16, 8.5, 16, 23, C.cream) + `<path d="${spade(24, 19)}" fill="${C.navy}" ${T}/>` +
      line('M19.4 13.8c-1.5 0-1.5 3.4 0 3.4s1.5-3.4 0-3.4zM19.9 16.4l.9 1.2', C.navy, 1.2)) +
    rot(16, 24, 40, card(16, 9.5, 17, 24, C.cream) + big(heart(0, 0), 24.5, 20.8, 1.55, C.red) +
      mini(heart(19.6, 13.4), 19.6, 13.4, C.red));

  /* FreeCell: four cells along the top, one holding a card, and a cascade of cards below. */
  const cell = (x) => `<rect x="${x}" y="5.5" width="7.4" height="10" rx="1.6" fill="rgba(35,31,42,.18)" stroke="${C.cream}" stroke-width="1.1" stroke-dasharray="1.8 1.4"/>`;
  A.freecell = tile('cards') + shadow(24, 42, 13) +
    cell(6.5) + cell(15.5) + cell(33.5) +
    `<rect x="24.5" y="5.2" width="7.4" height="10.6" rx="1.6" fill="${C.cream}" ${T}/><path d="${diamond(28.2, 10.5)}" transform="translate(28.2 10.5) scale(.55) translate(-28.2 -10.5)" fill="${C.red}" ${N}/>` +
    card(14.5, 18, 19, 16, C.cream) + mini(spade(18, 21.6), 18, 21.6, C.navy) +
    card(14.5, 22, 19, 16, C.cream) + mini(heart(18, 25.4), 18, 25.4, C.red) +
    card(14.5, 26, 19, 14.5, C.cream) + club(24, 32.6, C.navy);

  /* Higher or Lower: an open card with a seven, the next card face down, and the two arrows. */
  const badge = (x, y, col, d) => `<circle cx="${x}" cy="${y}" r="5.4" fill="${col}" ${O}/>` + line(d, C.cream, 2.2);
  A['higher-lower'] = tile('trivia') + shadow(24, 41.5, 16) +
    rot(-10, 17, 24, cardBack(8, 11, 17, 25, C.teal)) +
    rot(8, 30, 24, card(21.5, 10.5, 17, 25, C.cream) + line('M26.2 17.2h7.4l-4.6 11.2', C.navy, 2.6) +
      mini(diamond(25.2, 14), 25.2, 14, C.red)) +
    badge(38.5, 10, C.green, 'M38.5 13v-6M35.8 9.6l2.7-2.7 2.7 2.7') +
    badge(9.5, 38, C.red, 'M9.5 35v6M6.8 38.4l2.7 2.7 2.7-2.7');

  /* Estimate: a jar full of sweets with a question mark on its label. */
  const sweet = (x, y, col) => `<circle cx="${x}" cy="${y}" r="2.8" fill="${col}" stroke="${K}" stroke-width="1.1"/>`;
  const sweets = [[15, 34.5, C.red], [20.5, 35, C.yellow], [26, 34.6, C.blue], [31.2, 35, C.green], [17.6, 30, C.purple], [23.2, 30.2, C.orange],
    [28.8, 30, C.red], [14.6, 25.4, C.teal], [20.2, 25.4, C.green], [25.8, 25.2, C.yellow], [31.4, 25.6, C.blue], [17.4, 20.8, C.orange], [29, 21, C.purple]];
  A.estimate = tile('trivia') + shadow(23, 41.5, 14) +
    `<rect x="9.5" y="13" width="27" height="27" rx="6" fill="#DDEFF0" ${O}/>` +
    sweets.map(([x, y, col]) => sweet(x, y, col)).join('') +
    `<rect x="9.5" y="13" width="27" height="27" rx="6" fill="rgba(255,255,255,.12)" ${O}/>` +
    glint('M13 20v8') +
    `<rect x="12" y="7.5" width="22" height="6" rx="1.6" fill="${C.woodD}" ${O}/>` + line('M14.5 9.6h5', 'rgba(255,255,255,.35)', 1.2) +
    rot(14, 36.5, 12, `<rect x="30" y="6" width="13" height="13" rx="3" fill="${C.yellow}" ${O}/>` +
      `<path d="M34.6 10c0-1.4.9-2.2 2-2.2s2 .8 2 1.9c0 1.6-2 1.8-2 3.6" fill="none" stroke="${C.navy}" stroke-width="1.8" stroke-linecap="round"/><circle cx="36.6" cy="16" r="1.1" fill="${C.navy}" ${N}/>`);

  /* Timeline: two event cards on the line and a third one dropping into the gap between them. */
  const ev = (x, y, col) => card(x, y, 10, 13, C.cream) + `<rect x="${x + 1.8}" y="${y + 1.8}" width="6.4" height="5" rx="1" fill="${col}" ${N}/>` +
    line(`M${x + 2.2} ${y + 9.6}h5.6`, 'rgba(35,31,42,.45)', 1.1);
  A.timeline = tile('trivia') + shadow(24, 41.5, 17) +
    dbl('M6.5 34h35', C.cream, 2.4) +
    `<circle cx="12" cy="34" r="2.6" fill="${C.navy}" ${T}/><circle cx="24" cy="34" r="2.6" fill="${C.yellow}" ${T}/><circle cx="36" cy="34" r="2.6" fill="${C.navy}" ${T}/>` +
    ev(7, 17.5, C.blue) + ev(31, 17.5, C.green) +
    rot(-8, 24, 11, ev(19, 4.5, C.yellow)) +
    line('M24 21.5v6M21.4 25.2l2.6 2.6 2.6-2.6', C.cream, 2);

  App.GAME_ART = Object.assign(App.GAME_ART || {}, A);
})(window.App);
