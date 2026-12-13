/* The Playdeck logo, in the toy style of the game icons (dark outline, bright colours, highlights).
   One drawing on a 48Ã—48 canvas; used by tools/icons.mjs (app icons) and js/shell/uiart.js (inside the app). */
export const K = '#231F2A';
export const C = { yellow: '#F2C641', red: '#D6453D', blue: '#3A78C9', green: '#4E9F5E', purple: '#7B5CC8', paper: '#FBF6EA', orange: '#EE8E33' };
const O = (w = 2) => `stroke="${K}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const fx = (n) => +n.toFixed(2);
function star(cx, cy, R, r) {
  const p = [];
  for (let i = 0; i < 10; i++) { const a = (-90 + i * 36) * Math.PI / 180, q = i % 2 ? r : R; p.push(fx(cx + q * Math.cos(a)) + ' ' + fx(cy + q * Math.sin(a))); }
  return 'M' + p.join('L') + 'z';
}
/** The drawing without background: a toy box with a card and a die, three category dots on the front. */
export function mark() {
  return `<ellipse cx="24" cy="41.4" rx="15" ry="2.3" fill="rgba(35,31,42,.22)"/>` +
    `<g ${O()}>` +
    // inside of the box
    `<path d="M10 26l2.2-5.2a2 2 0 0 1 1.85-1.25h19.9a2 2 0 0 1 1.85 1.25L38 26z" fill="#B85F17"/>` +
    // card with a star
    `<g transform="rotate(-12 19 28)"><rect x="13" y="8.5" width="12" height="17" rx="2.5" fill="${C.paper}"/>` +
    `<path d="${star(19, 16.2, 3.8, 1.75)}" fill="${C.purple}" stroke-width=".9"/></g>` +
    // die
    `<g transform="rotate(14 32 20)"><rect x="25.5" y="12.5" width="12.5" height="12.5" rx="3.2" fill="${C.red}"/>` +
    `<circle cx="29.2" cy="16.2" r="1.45" fill="${C.paper}" stroke="none"/><circle cx="34.3" cy="21.3" r="1.45" fill="${C.paper}" stroke="none"/></g>` +
    // front of the box
    `<rect x="8" y="25" width="32" height="14.5" rx="3" fill="${C.orange}"/></g>` +
    `<path d="M11.4 28.4h5" stroke="rgba(255,255,255,.6)" stroke-width="1.8" stroke-linecap="round"/>` +
    [[19, C.purple], [24, C.blue], [29, C.green]].map(([x, c]) => `<circle cx="${x}" cy="33.2" r="2.2" fill="${c}" stroke="${K}" stroke-width="1.2"/>`).join('');
}

/** Tile as in the app: yellow background with outline and sheen. */
export const tile = () => `<rect x="1" y="1" width="46" height="46" rx="11" fill="${C.yellow}" ${O()}/>` +
  `<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.14)"/>`;
