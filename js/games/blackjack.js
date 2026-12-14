/* Twenty-One (blackjack): a session of hands against the dealer at a felt table, starting with 1000 chips.
   Cards are numbers 0..51: rank = c % 13 (0 ace … 12 king), suit = c / 13 (spades, hearts, diamonds, clubs).
   The shoe is shuffled from a seed and cut into a fixed slice of SEG cards per hand: the player's cards come from the
   front of the slice and the dealer's extra cards from the back. So in a daily or a duel everyone gets the same hands,
   and the dealer draws the same cards whatever the player does. Logic changes the state at once (and saves it); the
   view plays the steps back as events with card and chip animations. */
(function () {
  const T = App.T;
  const MIN = 10, SEG = 30, CHIPS = [10, 25, 50, 100, 500];
  const SUITS = ['s', 'h', 'r', 'k'];
  const SUIT_EN = { s: 'spades', h: 'hearts', r: 'diamonds', k: 'clubs' }, SUIT_NL = { s: 'schoppen', h: 'harten', r: 'ruiten', k: 'klaveren' };
  const RANKS = App.lang === 'nl' ? ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'B', 'V', 'H'] : ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const RANK_EN = ['ace', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'jack', 'queen', 'king'];
  const RANK_NL = ['aas', 'twee', 'drie', 'vier', 'vijf', 'zes', 'zeven', 'acht', 'negen', 'tien', 'boer', 'vrouw', 'heer'];
  const rk = (c) => c % 13, su = (c) => SUITS[((c / 13) | 0) % 4];
  const val = (c) => Math.min(10, rk(c) + 1); // ace 1 (or 11, see total)
  const red = (c) => su(c) === 'h' || su(c) === 'r';
  const cardName = (c) => T(RANK_EN[rk(c)] + ' of ' + SUIT_EN[su(c)], SUIT_NL[su(c)] + ' ' + RANK_NL[rk(c)]);
  /** Best total of a hand; soft when an ace counts as 11. */
  function total(cards) {
    let t = 0, ace = false;
    for (const c of cards) { t += val(c); if (rk(c) === 0) ace = true; }
    const soft = ace && t + 10 <= 21;
    return { t: soft ? t + 10 : t, soft };
  }
  /** Total as shown: a soft total still in play shows both values (7/17); a finished hand only its best total. */
  const totalTxt = (cards, final) => { if (!cards.length) return ''; const { t, soft } = total(cards); return soft && t < 21 && !final ? t - 10 + '/' + t : String(t); };
  const upVal = (c) => (rk(c) === 0 ? 11 : val(c));
  const upName = (d) => (d === 11 ? T('an ace', 'een aas') : d === 8 ? T('an 8', 'een 8') : T(`a ${d}`, `een ${d}`));

  /* Small seeded generator for the shoe: the seed is saved, so a resumed session deals the same cards. */
  function mulberry(seed) {
    let s = seed >>> 0;
    return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  /** One slice of SEG cards per hand, cut from shuffled shoes of `decks` decks (a new shoe when the old one runs low). */
  function slices(seed, decks, n) {
    const r = mulberry(seed), out = [];
    let shoe = [];
    for (let i = 0; i < n; i++) {
      if (shoe.length < SEG) {
        shoe = [];
        for (let d = 0; d < decks; d++) for (let c = 0; c < 52; c++) shoe.push(c);
        for (let k = shoe.length - 1; k > 0; k--) { const j = Math.floor(r() * (k + 1)); [shoe[k], shoe[j]] = [shoe[j], shoe[k]]; }
      }
      out.push(shoe.splice(0, SEG));
    }
    return out;
  }

  /* ---------- basic strategy (hint): multi-deck, double after split, late surrender ---------- */
  function advise(cards, up, can, h17) {
    const { t, soft } = total(cards), d = upVal(up), D = upName(d);
    const say = (move, why) => ({ move, why });
    if (can.split && cards.length === 2 && val(cards[0]) === val(cards[1])) {
      const p = rk(cards[0]) === 0 ? 11 : val(cards[0]);
      if (p === 11) return say('split', T('Two aces are a weak 12. Split them and each ace starts a hand that can become 21.', 'Twee azen zijn een zwakke 12. Splits ze, dan begint elke aas een hand die 21 kan worden.'));
      if (p === 8) return say('split', T('Sixteen is the worst total there is. Two hands that start with an 8 do much better.', 'Zestien is het slechtste totaal dat er is. Twee handen die met een 8 beginnen doen het veel beter.'));
      if ((p === 9 && d <= 9 && d !== 7) || ((p === 7 || p === 3 || p === 2) && d <= 7) || (p === 6 && d <= 6) || (p === 4 && (d === 5 || d === 6))) {
        return say('split', T(`The dealer shows ${D}, a weak card. Split, so more of your money is on the table while the dealer is likely to go bust.`, `De bank heeft ${D}, een zwakke kaart. Splits, zodat er meer geld op tafel ligt terwijl de bank waarschijnlijk doodgaat.`));
      }
    }
    if (can.surr && !soft && ((t === 16 && d >= 9) || (t === 15 && d === 10) || (h17 && (t === 15 || t === 17) && d === 11))) {
      return say('surr', T(`Against ${D} a total of ${t} wins less than a quarter of the time. Give up and get half your bet back.`, `Tegen ${D} wint een totaal van ${t} nog geen kwart van de keren. Geef op en krijg de helft van je inzet terug.`));
    }
    if (soft) {
      if (t >= 20) return say('stand', T(`A soft ${t} is already a winning hand. Keep it.`, `Een zachte ${t} is al een winnende hand. Houd hem.`));
      if (t === 19) return h17 && d === 6 && can.double ? say('double', T('The dealer shows a 6 and hits soft 17: double your soft 19.', 'De bank heeft een 6 en pakt bij zachte 17: verdubbel je zachte 19.')) : say('stand', T('A soft 19 is a strong hand. Keep it.', 'Een zachte 19 is een sterke hand. Houd hem.'));
      if (t === 18) {
        if (d >= 9) return say('hit', T(`Soft 18 loses to ${D} more often than not, and one card can't make you go bust.`, `Zachte 18 verliest vaker wel dan niet van ${D}, en met één kaart kun je niet doodgaan.`));
        if (d <= 6 && (d >= 3 || h17) && can.double) return say('double', T(`The dealer shows ${D} and you can't go bust with one card: double your bet.`, `De bank heeft ${D} en met één kaart kun je niet doodgaan: verdubbel je inzet.`));
        return say('stand', T(`Soft 18 is good enough against ${D}.`, `Zachte 18 is goed genoeg tegen ${D}.`));
      }
      const dbl = (t === 17 && d >= 3 && d <= 6) || ((t === 15 || t === 16) && d >= 4 && d <= 6) || ((t === 13 || t === 14) && d >= 5 && d <= 6);
      if (dbl && can.double) return say('double', T(`The dealer shows ${D} and you can't go bust with one card: double your bet.`, `De bank heeft ${D} en met één kaart kun je niet doodgaan: verdubbel je inzet.`));
      return say('hit', T(`With your ace counted as 11 one card can't make you go bust: take a card and improve.`, `Je aas telt als 11, dus met één kaart kun je niet doodgaan: neem een kaart en verbeter.`));
    }
    if (t >= 17) return say('stand', T(`${t} is a strong total. Another card would make you go bust too often.`, `${t} is een sterk totaal. Met nog een kaart ga je te vaak dood.`));
    if (t >= 12 && d <= 6 && (t >= 13 || d >= 4)) return say('stand', T(`The dealer shows ${D}, a weak card, and has to draw. Let them take the risk of going bust.`, `De bank heeft ${D}, een zwakke kaart, en moet pakken. Laat de bank het risico nemen om dood te gaan.`));
    if (t >= 12) return say('hit', T(`The dealer shows ${D} and will probably end on 17 or more, so ${t} is not enough. Take a card.`, `De bank heeft ${D} en eindigt waarschijnlijk op 17 of meer, dus ${t} is niet genoeg. Neem een kaart.`));
    if (can.double && ((t === 11 && (d <= 10 || h17)) || (t === 10 && d <= 9) || (t === 9 && d >= 3 && d <= 6))) {
      return say('double', T(`With ${t} one card will very likely give you a strong total. Double your bet while you have the edge.`, `Met ${t} geeft één kaart je heel waarschijnlijk een sterk totaal. Verdubbel je inzet nu je in het voordeel bent.`));
    }
    return say('hit', T(`With ${t} you can't go bust with one more card. Take one.`, `Met ${t} kun je met nog een kaart niet doodgaan. Neem er een.`));
  }

  /* ---------- card drawings (the house style of Solitaire and Crazy Eights) ---------- */
  const INK = '#231F2A';
  const SUIT_SVG = {
    h: '<path d="M12 21C5 15.6 2.5 12.2 2.5 8.6 2.5 5.7 4.7 3.5 7.4 3.5c1.9 0 3.6 1 4.6 2.7 1-1.7 2.7-2.7 4.6-2.7 2.7 0 4.9 2.2 4.9 5.1 0 3.6-2.5 7-9.5 12.4z"/>',
    r: '<path d="M12 1.8l7.6 10.2L12 22.2 4.4 12z"/>',
    s: '<path d="M12 2C9 6 3 9.5 3 14c0 2.7 2 4.6 4.5 4.6 1.6 0 3-.8 3.7-2L10 21.5h4l-1.2-4.9c.7 1.2 2.1 2 3.7 2 2.5 0 4.5-1.9 4.5-4.6C21 9.5 15 6 12 2z"/>',
    k: '<circle cx="12" cy="7.3" r="4.4"/><circle cx="6.8" cy="14" r="4.4"/><circle cx="17.2" cy="14" r="4.4"/><path d="M12 11l-1.8 10.5h3.6z"/>',
  };
  const suitSvg = (s, cls) => '<svg class="' + (cls || 'su') + '" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' + SUIT_SVG[s] + '</svg>';
  function faceSvg(r, s) {
    const isRed = s === 'h' || s === 'r';
    const tint = isRed ? '#FBE3DC' : '#E1E8F4', body = isRed ? '#D6453D' : '#22324F';
    const st = ' stroke="' + INK + '" stroke-width="1.5" stroke-linejoin="round"';
    let back = '', top = '';
    if (r === 'V') back = '<path d="M9.5 34c-1.5-12 3-19 10.5-19s12 7 10.5 19c-2 1.5-4 1.5-5 0V26c-2.5-1-4.5-2.5-5.5-4.5-1 2-3 3.5-5.5 4.5v8c-1 1.5-3 1.5-5 0z" fill="#9A5530"' + st + '/>';
    if (r === 'H') top = '<path d="M13 30c.5 6 3.5 8.5 7 8.5s6.5-2.5 7-8.5c-2 1.8-4.3 2.4-7 2.4s-5-.6-7-2.4z" fill="#F6EBD3"' + st + '/><path d="M17 30.6q3-1.6 6 0" fill="none" stroke="' + INK + '" stroke-width="1.2" stroke-linecap="round"/>'
      + '<path d="M11.8 19.5l.8-9.5 3.9 4.6L20 8l3.5 6.6 3.9-4.6.8 9.5z" fill="#F2C641"' + st + '/><circle cx="20" cy="15.5" r="1.3" fill="#D6453D"/>';
    if (r === 'V') top = '<path d="M14.5 18.5l1.6-3.6 2.4 1.8L20 13l1.5 3.7 2.4-1.8 1.6 3.6z" fill="#F2C641"' + st + '/>';
    if (r === 'B') top = '<path d="M11.4 23.5c-.4-6.5 3.6-10 8.6-10s9 3.5 8.6 10c-2.6-1.4-5.5-2-8.6-2s-6 .6-8.6 2z" fill="#4E9F5E"' + st + '/><path d="M26.5 16c3-4.5 6.5-6 9-5-2 1.5-4.5 4-6.5 7.5z" fill="#F2C641"' + st + '/>';
    const chest = '<g transform="translate(16.4 42.5) scale(.3)" fill="' + (isRed ? '#FBE3DC' : '#F6EBD3') + '">' + SUIT_SVG[s] + '</g>';
    return '<svg class="fig" viewBox="0 0 40 54" aria-hidden="true"><rect x="1" y="1" width="38" height="52" rx="4" fill="' + tint + '"' + st + '/>'
      + back + '<path d="M4.5 53c0-10.5 6.5-15.5 15.5-15.5s15.5 5 15.5 15.5z" fill="' + body + '"' + st + '/>'
      + '<path d="M14 38.4l6 5.6 6-5.6" fill="none" stroke="#F2C641" stroke-width="2.4" stroke-linejoin="round"/>' + chest
      + '<rect x="17.5" y="32" width="5" height="6" fill="#EFC39A"' + st + '/>'
      + '<circle cx="20" cy="26.5" r="7.8" fill="#F5CFA8"' + st + '/>'
      + '<circle cx="17.3" cy="26" r=".95" fill="' + INK + '"/><circle cx="22.7" cy="26" r=".95" fill="' + INK + '"/>'
      + '<circle cx="15.6" cy="29" r="1.3" fill="#E0679A" opacity=".45"/><circle cx="24.4" cy="29" r="1.3" fill="#E0679A" opacity=".45"/>'
      + (r === 'H' ? '' : '<path d="M18 29.6q2 1.5 4 0" fill="none" stroke="' + INK + '" stroke-width="1.1" stroke-linecap="round"/>')
      + top + '</svg>';
  }
  const FACE_CODE = ['', '', '', '', '', '', '', '', '', '', 'B', 'V', 'H'];
  /** Chips: value → class; a stack is made of the largest chips first. */
  const DENOM = [1000, 500, 100, 50, 25, 10, 5, 1];
  function chipsOf(n) { const out = []; for (const d of DENOM) while (n >= d && out.length < 40) { out.push(d); n -= d; } return out; }

  /* ---------- Sandbox values (docs/game-contract.md) ---------- */
  const payFmt = (v) => (Math.abs(v - 1.5) < 1e-9 ? '3:2' : Math.abs(v - 1.2) < 1e-9 ? '6:5' : Math.abs(v - 1) < 1e-9 ? '1:1' : Math.abs(v - 2) < 1e-9 ? '2:1' : Math.round(v * 10) / 10 + ':1');
  const TUNE = [
    { key: 'chips', name: T('Starting chips', 'Fiches bij de start'), min: 100, max: 10000, step: 100, def: 1000, restart: true },
    { key: 'decks', name: T('Decks in the shoe', 'Kaartspellen in de slof'), desc: T('Fewer decks are slightly better for the player.', 'Minder spellen is iets gunstiger voor de speler.'), min: 1, max: 8, step: 1, def: 6, restart: true },
    { key: 'h17', name: T('Dealer hits soft 17', 'Bank pakt bij zachte 17'), desc: T('On: the dealer also draws on a 17 with an ace counted as 11.', 'Aan: de bank pakt ook bij 17 met een aas die als 11 telt.'), min: 0, max: 1, step: 1, def: 0, fmt: (v) => (v ? T('Yes', 'Ja') : T('No', 'Nee')) },
    { key: 'pay', name: T('Blackjack pays', 'Blackjack betaalt'), min: 1, max: 2, step: 0.1, def: 1.5, fmt: payFmt },
    { key: 'split', name: T('Hands after splitting', 'Handen na splitsen'), desc: T('How many hands you may split into (1: no splitting).', 'In hoeveel handen je mag splitsen (1: niet splitsen).'), min: 1, max: 4, step: 1, def: 3 },
    { key: 'speed', name: T('Dealing speed', 'Snelheid van delen'), min: 0.5, max: 2.5, step: 0.1, def: 1, feel: true, fmt: (v) => Math.round(v * 100) + '%' },
  ];

  const css = `
  .bj { --cw: 70px; --ch: calc(var(--cw) * 1.42); width: min(100%, 560px); display: flex; flex-direction: column; align-items: center; gap: 10px; user-select: none; -webkit-user-select: none; }
  .bj-table { position: relative; width: 100%; box-sizing: border-box; padding: 12px 12px 10px; border-radius: 26px; display: flex; flex-direction: column; align-items: center; color: #E8F2EA;
    background: radial-gradient(ellipse at 50% 35%, rgba(255,255,255,.1), transparent 70%), radial-gradient(rgba(0,0,0,.08) 1px, transparent 1.4px) 0 0 / 5px 5px, var(--p-felt);
    border: 9px solid var(--p-wood-d); box-shadow: 0 0 0 2px var(--ill-ink), inset 0 0 0 2px var(--ill-ink), inset 0 4px 0 2px rgba(0,0,0,.18), 0 6px 0 2px var(--ill-shadow); }
  .bj-shoe { position: absolute; top: 10px; right: 10px; width: 34px; height: 44px; }
  .bj-shoe i { position: absolute; inset: 0; border-radius: 5px; border: 2px solid var(--ill-ink); background: #B83A33; box-shadow: inset 0 0 0 2.5px #FFFCF3; }
  .bj-shoe i:nth-child(1) { transform: translate(5px, 5px); } .bj-shoe i:nth-child(2) { transform: translate(2.5px, 2.5px); }
  .bj-shoe i:nth-child(3) { background-image: radial-gradient(circle at 50% 50%, #F2C641 0 4px, var(--ill-ink) 4.5px 5.5px, transparent 6px); }
  .bj-tray { position: absolute; top: 12px; left: 12px; display: flex; gap: 2px; padding: 3px; border-radius: 7px; background: rgba(0,0,0,.25); border: 2px solid var(--ill-ink); }
  .bj-tray i { width: 7px; height: 30px; border-radius: 3px; border: 1.5px solid var(--ill-ink); background: repeating-linear-gradient(0deg, var(--c) 0 3px, rgba(0,0,0,.25) 3px 4px); }
  .bj-zone { width: 100%; display: flex; flex-direction: column; align-items: center; gap: 6px; }
  .bj-lab { display: flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: rgba(232,242,234,.8); min-height: 24px; }
  .bj-dealer .bj-cards { min-height: var(--ch); }
  .bj-cards { display: flex; justify-content: center; align-items: flex-start; min-height: var(--ch); }
  .bj-card { width: var(--cw); height: var(--ch); flex: none; box-sizing: border-box; border-radius: calc(var(--cw) * .12); background: #FFFCF3; border: 2px solid var(--ill-ink); box-shadow: 0 3px 0 rgba(35,31,42,.3); color: var(--ill-ink); position: relative; font-family: var(--font); }
  .bj-cards .bj-card + .bj-card { margin-left: calc(var(--cw) * -.58); }
  .bj-cards.long .bj-card + .bj-card { margin-left: calc(var(--cw) * -.7); }
  .bj-card.red { color: var(--p-red); }
  .bj-card .tl, .bj-card .br { position: absolute; display: flex; flex-direction: column; align-items: center; line-height: 1; font-weight: 800; font-size: calc(var(--cw) * .25); letter-spacing: -.06em; }
  .bj-card .tl { top: 4px; left: 4px; } .bj-card .br { bottom: 4px; right: 4px; transform: rotate(180deg); }
  .bj-card .su { width: calc(var(--cw) * .18); height: calc(var(--cw) * .18); margin-top: 2px; }
  .bj-card .pip { position: absolute; inset: 0; display: grid; place-items: center; }
  .bj-card .pip .big { width: 40%; height: auto; filter: drop-shadow(0 1.5px 0 rgba(35,31,42,.25)); }
  .bj-card .pip .fig { width: 56%; height: auto; }
  .bj-card.back { background-color: #B83A33;
    background-image: radial-gradient(circle at 50% 50%, #F2C641 0 calc(var(--cw) * .09), var(--ill-ink) calc(var(--cw) * .09 + .5px) calc(var(--cw) * .12), transparent calc(var(--cw) * .12 + .5px)),
      repeating-linear-gradient(45deg, rgba(246,235,211,.35) 0 1.5px, transparent 1.5px 7px), repeating-linear-gradient(-45deg, rgba(246,235,211,.35) 0 1.5px, transparent 1.5px 7px);
    box-shadow: inset 0 0 0 3px #FFFCF3, inset 0 0 0 4.5px var(--ill-ink), 0 3px 0 rgba(35,31,42,.3); }
  .bj-card.ghost { background: transparent; border: 2px dashed rgba(246,235,211,.3); box-shadow: none; }
  .bj-pill { display: inline-flex; align-items: center; justify-content: center; min-width: 30px; height: 24px; padding: 0 9px; border-radius: 99px; background: #FFFCF3; color: var(--ill-ink); border: 2px solid var(--ill-ink); box-shadow: 0 2px 0 rgba(0,0,0,.25); font-size: 13.5px; font-weight: 800; font-variant-numeric: tabular-nums; letter-spacing: -.01em; text-transform: none; }
  .bj-pill:empty { visibility: hidden; }
  .bj-pill.bust { background: var(--ill-ink); color: #FFFCF3; text-decoration: line-through; text-decoration-thickness: 2px; }
  .bj-pill.n21 { background: var(--p-yellow); }
  .bj-mid { position: relative; width: 100%; min-height: 50px; display: grid; place-items: center; margin: 4px 0; }
  .bj-rules { text-align: center; font-size: 10.5px; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; color: rgba(246,235,211,.45); line-height: 1.6; }
  .bj-rules b { display: block; font-size: 12.5px; color: rgba(242,198,65,.75); letter-spacing: .14em; }
  .bj-mid:has(.bj-banner > div) .bj-rules { visibility: hidden; }
  .bj-banner { position: absolute; inset: 0; display: grid; place-items: center; pointer-events: none; z-index: 3; }
  .bj-banner > div { display: flex; flex-direction: column; align-items: center; padding: 6px 18px 7px; border-radius: 16px; background: #FFFCF3; color: var(--ill-ink); border: 2.5px solid var(--ill-ink); box-shadow: 0 4px 0 rgba(0,0,0,.3); animation: bj-pop .42s var(--ease) both; }
  .bj-banner b { font-size: 20px; font-weight: 850; letter-spacing: -.02em; line-height: 1.15; }
  .bj-banner small { font-size: 12.5px; font-weight: 700; color: #5B5560; font-variant-numeric: tabular-nums; }
  .bj-banner .win { background: var(--p-yellow); } .bj-banner .win small { color: var(--ill-ink); }
  .bj-banner .lose { background: #3A3340; color: #FFFCF3; } .bj-banner .lose small { color: #D9D2DE; }
  .bj-hands { width: 100%; display: flex; flex-wrap: wrap; justify-content: center; align-items: flex-start; gap: 6px 10px; }
  .bj-hand { position: relative; display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 8px 6px 4px; border-radius: 14px; border: 2px dashed transparent; min-width: calc(var(--cw) + 16px); transition: border-color .2s, background .2s; }
  .bj-hand.on { border-color: rgba(242,198,65,.85); background: rgba(0,0,0,.12); }
  .bj-hand.on::before { content: ""; position: absolute; top: -9px; left: 50%; margin-left: -7px; border: 7px solid transparent; border-top-color: var(--p-yellow); border-bottom: 0; filter: drop-shadow(0 -1.5px 0 var(--ill-ink)); }
  .bj-hand.off .bj-cards { filter: brightness(.82) saturate(.8); }
  .bj-info { display: flex; align-items: center; gap: 5px; min-height: 24px; flex-wrap: wrap; justify-content: center; }
  .bj-badge { display: inline-flex; align-items: center; height: 22px; padding: 0 8px; border-radius: 99px; border: 2px solid var(--ill-ink); font-size: 12px; font-weight: 800; white-space: nowrap; animation: bj-pop .35s var(--ease) both; background: #FFFCF3; color: var(--ill-ink); }
  .bj-badge.win { background: var(--p-yellow); } .bj-badge.bj { background: var(--p-yellow); box-shadow: 0 0 0 2px #FFFCF3; }
  .bj-badge.lose { background: #3A3340; color: #FFFCF3; } .bj-badge.push { background: #D9D2DE; }
  .bj-spot { position: relative; width: 52px; height: 52px; border-radius: 50%; border: 2px dashed rgba(246,235,211,.45); display: grid; place-items: center; }
  .bj-spot::after { content: attr(data-amt); position: absolute; top: 100%; margin-top: 3px; left: 50%; transform: translateX(-50%); font-size: 12px; font-weight: 800; font-variant-numeric: tabular-nums; color: #FFFCF3; white-space: nowrap; }
  .bj-spot[data-amt=""]::after { display: none; }
  .bj-spot.bj-open::before { content: attr(data-hint); font-size: 9.5px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: rgba(246,235,211,.5); text-align: center; line-height: 1.1; }
  .bj-hands .bj-hand:only-child .bj-spot { margin-bottom: 16px; }
  .bj-hands.multi .bj-spot { margin-bottom: 16px; }
  .bj-stack { position: relative; width: 34px; height: 34px; }
  .bj-chip { --c: #3A78C9; --t: #FFFCF3; width: 34px; height: 34px; border-radius: 50%; box-sizing: border-box; display: grid; place-items: center; background: var(--c); color: var(--t); border: 2px solid var(--ill-ink);
    background: radial-gradient(circle closest-side, var(--c) 0 60%, rgba(35,31,42,.45) 61% 65%, transparent 66%), repeating-conic-gradient(from 10deg, var(--c) 0 25deg, #FFFCF3 25deg 36deg);
    box-shadow: 0 2px 0 rgba(35,31,42,.45); text-shadow: 0 1px 0 rgba(35,31,42,.35); font-size: 11px; font-weight: 850; letter-spacing: -.04em; font-variant-numeric: tabular-nums; }
  .bj-stack .bj-chip { position: absolute; left: 0; bottom: 0; }
  .bj-chip[data-v="1"] { --c: #E9DFC9; --t: var(--ill-ink); } .bj-chip[data-v="5"] { --c: #D6453D; } .bj-chip[data-v="10"] { --c: #3A78C9; }
  .bj-chip[data-v="25"] { --c: #4E9F5E; } .bj-chip[data-v="50"] { --c: #EE8E33; --t: var(--ill-ink); } .bj-chip[data-v="100"] { --c: #22324F; }
  .bj-chip[data-v="500"] { --c: #7B5CC8; } .bj-chip[data-v="1000"] { --c: #F2C641; --t: var(--ill-ink); }
  .bj-fly { position: fixed; inset: 0; pointer-events: none; z-index: 60; overflow: hidden; }
  .bj-fly .bj-chip { position: absolute; left: 0; top: 0; }
  .bj-note { font-size: 14px; color: var(--muted); text-align: center; min-height: 20px; max-width: 520px; line-height: 1.4; }
  .bj-note b { color: var(--ink); }
  .bj-note.tip { display: flex; gap: 8px; align-items: flex-start; text-align: left; padding: 8px 12px; border-radius: 12px; background: var(--surface); border: 1px solid var(--line); color: var(--ink); animation: bj-pop .3s var(--ease); }
  .bj-note.tip svg { flex: none; width: 18px; height: 18px; margin-top: 1px; color: var(--accent); }
  .bj-acts { width: 100%; display: flex; flex-direction: column; align-items: center; gap: 10px; min-height: 104px; }
  .bj-acts[hidden], .bj-acts [hidden] { display: none !important; }
  .bj-chipbtns { display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; }
  .bj-chipbtns button { padding: 0; border: 0; background: none; cursor: pointer; border-radius: 50%; transition: transform .12s var(--ease); }
  .bj-chipbtns button .bj-chip { width: 50px; height: 50px; font-size: 14px; box-shadow: 0 3px 0 var(--ill-ink); }
  .bj-chip[data-v="50"], .bj-chip[data-v="1000"], .bj-chip[data-v="1"] { text-shadow: none; }
  @media (hover: hover) { .bj-chipbtns button:hover:not(:disabled) { transform: translateY(-3px); } }
  .bj-chipbtns button:active:not(:disabled) { transform: translateY(1px) scale(.96); }
  .bj-chipbtns button:disabled { cursor: default; opacity: .35; filter: grayscale(.6); }
  .bj-row { display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; }
  .bj-play { display: grid; grid-template-columns: repeat(6, 1fr); gap: 8px; width: min(100%, 420px); }
  .bj-play .btn { grid-column: span 2; justify-content: center; }
  .bj-play .btn.big { grid-column: span 3; min-height: 48px; font-size: 16px; }
  .bj-play .btn.pulse, .bj-row .btn.pulse { animation: bj-pulse 1s ease-in-out 3; box-shadow: 0 0 0 3px var(--p-yellow), 0 0 0 5px var(--ill-ink); }
  .bj .btn kbd { font: inherit; font-size: 10.5px; font-weight: 800; opacity: .55; margin-left: 2px; padding: 0 4px; border-radius: 4px; border: 1px solid currentColor; line-height: 1.3; }
  @media (hover: none) { .bj .btn kbd { display: none; } }
  @keyframes bj-pop { from { transform: scale(.6); opacity: 0; } 60% { transform: scale(1.06); opacity: 1; } to { transform: none; } }
  @keyframes bj-pulse { 50% { transform: translateY(-2px); } }
  @media (min-width: 700px) { .bj { --cw: 78px; } }
  @media (max-width: 420px) {
    .bj { --cw: 58px; }
    .bj-table { padding: 10px 6px 8px; border-width: 7px; border-radius: 20px; }
    .bj-shoe { width: 26px; height: 36px; top: 8px; right: 8px; }
    .bj-tray { top: 9px; left: 9px; } .bj-tray i { width: 5px; height: 24px; }
    .bj-chipbtns { gap: 6px; } .bj-chipbtns button .bj-chip { width: 46px; height: 46px; font-size: 13px; }
    .bj-rules { font-size: 9.5px; } .bj-rules b { font-size: 11px; }
  }
  /* a phone on its side: smaller cards so table and chips stay on screen */
  @media (orientation: landscape) and (max-height: 600px) {
    .bj, .bj .bj-hands.multi { --cw: 44px; }
    .bj-table { padding: 8px 6px 6px; }
    .bj-mid { min-height: 34px; margin: 0; }
    .bj-hand { gap: 3px; padding-top: 4px; }
    .bj-spot { width: 40px; height: 40px; }
    .bj-acts { min-height: 0; }
  }
  .bj-hands.multi { --cw: 50px; }
  .bj-hands.multi .bj-hand { min-width: 0; padding: 8px 3px 4px; }
  @media (max-width: 420px) { .bj-hands.multi { --cw: 44px; gap: 4px 4px; } .bj-hands.multi .bj-pill { font-size: 12px; padding: 0 6px; } .bj-hands.multi .bj-badge { font-size: 11px; padding: 0 6px; } }
  @media (prefers-reduced-motion: reduce) { .bj-banner > div, .bj-badge, .bj-note.tip, .bj-play .btn.pulse, .bj-row .btn.pulse { animation: none; } }
  `;

  App.register({
    id: 'blackjack',
    name: T('Twenty-One', 'Eenentwintigen'),
    cat: 'cards',
    by: 'IAMichan',
    added: '2026-12-10',
    changes: [{ by: 'IAMichan', date: '2026-12-12', what: T('Fits a phone on its side.', 'Past op een liggende telefoon.') }],
    badge: T('New', 'Nieuw'),
    desc: T('Beat the dealer to 21 without going bust and grow your stack of chips.', 'Versla de bank: kom zo dicht mogelijk bij 21 zonder dood te gaan en laat je stapel fiches groeien.'),
    tags: 'blackjack eenentwintigen 21 twenty-one kaarten kaartspel casino fiches inzet bank cards chips dealer bet',
    icon: '<rect x="3" y="5.5" width="10" height="14" rx="1.8" transform="rotate(-9 8 12.5)"/><rect x="9.5" y="3.5" width="10" height="14" rx="1.8" transform="rotate(7 14.5 10.5)"/><circle cx="17.5" cy="18" r="3.5"/><path d="M14.6 8.5v2.2M17.5 18h.01"/>',
    art: '<rect x="1" y="1" width="46" height="46" rx="11" fill="#2E9C9A" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/><path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/>'
      + '<ellipse cx="23" cy="41.5" rx="16" ry="2.6" fill="rgba(35,31,42,.24)"/>'
      + '<g transform="rotate(-16 22 38)"><rect x="9" y="11" width="17" height="24" rx="2.6" fill="#D6453D" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/><rect x="11.4" y="13.4" width="12.2" height="19.2" rx="1.2" fill="none" stroke="#F6EBD3" stroke-width="1.2"/><path d="M17.5 19l3 4-3 4-3-4z" fill="#F6EBD3"/></g>'
      + '<g transform="rotate(10 26 38)"><rect x="18" y="8" width="18" height="25" rx="2.6" fill="#FBF6EA" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/>'
      + '<path d="M0 -3.8c3 2.2 4.4 3.8 4.4 5.4 0 1.4-1 2.3-2.2 2.3-.9 0-1.6-.5-2.2-1.3-.6.8-1.3 1.3-2.2 1.3-1.2 0-2.2-.9-2.2-2.3 0-1.6 1.4-3.2 4.4-5.4zM0 1.6l-1.5 3h3z" transform="translate(27 20.5) scale(1.45)" fill="#22324F" stroke="#231F2A" stroke-width="1.1" stroke-linejoin="round"/>'
      + '<path d="M20.6 15.4l1.6-4.2 1.6 4.2M21.2 14h2" fill="none" stroke="#22324F" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>'
      + '<path d="M20.5 11.2h1.6" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.6" stroke-linecap="round"/></g>'
      + '<ellipse cx="35.5" cy="38.6" rx="7.4" ry="3.3" fill="#A33A2C" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/><ellipse cx="35.5" cy="36" rx="7.4" ry="3.3" fill="#EE8E33" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/>'
      + '<ellipse cx="35.5" cy="32.4" rx="7.4" ry="3.3" fill="#22324F" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/><ellipse cx="35.5" cy="29.6" rx="7.4" ry="3.3" fill="#F2C641" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/>'
      + '<ellipse cx="35.5" cy="29.6" rx="4.4" ry="1.8" fill="none" stroke="#231F2A" stroke-width="1.1" stroke-dasharray="1.6 1.5"/><path d="M31 28.6l1.6-.7" stroke="rgba(255,255,255,.55)" stroke-width="1.6" stroke-linecap="round"/>',
    help: T(`<p>Get closer to <b>21</b> than the dealer without going over. Number cards count their value, jacks, queens and kings count 10 and an ace counts 1 or 11, whichever suits you. A total with an ace counted as 11 is <b>soft</b> and shows both values, like 7/17.</p>
      <p>Place your bet with the chips and deal. You get two cards, the dealer one face up and one face down. Then choose:</p>
      <ul><li><b>Hit</b>: take another card. Over 21 and you're bust: you lose your bet.</li><li><b>Stand</b>: keep your total.</li>
      <li><b>Double</b>: double your bet on your first two cards and get exactly one more card.</li>
      <li><b>Split</b>: two cards of the same value become two hands, each with its own bet (up to 3 hands). You may double after a split. Split aces get one card each and can't be split again, and 21 on a split hand is not a blackjack.</li>
      <li><b>Surrender</b>: give up on your first two cards (not after a split) and get half your bet back.</li></ul>
      <p>The dealer draws to 16 and stands on every 17. Beat the dealer and you win your bet; a <b>blackjack</b> (an ace and a ten-card as your first two cards) pays 3 to 2. An equal total is a <b>push</b>: you get your bet back. With an ace or a ten-card face up the dealer checks for blackjack first; if it's there, the hand ends at once (a push if you have blackjack too). There is no insurance.</p>
      <p>You start with 1000 chips and play a fixed number of hands. Your score is the number of chips you end with. Run out of chips and the session is over. In the daily challenge everyone gets the same cards.</p>`,
    `<p>Kom dichter bij <b>21</b> dan de bank, zonder eroverheen te gaan. Getallen tellen hun waarde, boer, vrouw en heer tellen 10 en een aas telt 1 of 11, wat jou het beste uitkomt. Een totaal met een aas die als 11 telt is <b>zacht</b> en toont beide waarden, zoals 7/17.</p>
      <p>Zet in met de fiches en deel. Jij krijgt twee kaarten, de bank één open en één dicht. Dan kies je:</p>
      <ul><li><b>Kaart</b>: neem nog een kaart. Boven 21 ben je dood en verlies je je inzet.</li><li><b>Pas</b>: houd je totaal.</li>
      <li><b>Verdubbel</b>: verdubbel je inzet op je eerste twee kaarten en krijg precies één kaart erbij.</li>
      <li><b>Splits</b>: twee kaarten met dezelfde waarde worden twee handen, elk met een eigen inzet (tot 3 handen). Na splitsen mag je verdubbelen. Gesplitste azen krijgen elk één kaart en splits je niet nog eens, en 21 op een gesplitste hand is geen blackjack.</li>
      <li><b>Opgeven</b>: geef op na je eerste twee kaarten (niet na splitsen) en krijg de helft van je inzet terug.</li></ul>
      <p>De bank pakt tot en met 16 en past op elke 17. Versla je de bank, dan win je je inzet; een <b>blackjack</b> (een aas en een kaart van 10 als eerste twee kaarten) betaalt 3 op 2. Gelijk totaal is <b>gelijkspel</b>: je krijgt je inzet terug. Ligt er een aas of een kaart van 10 open, dan kijkt de bank eerst of hij blackjack heeft; zo ja, dan is de hand meteen voorbij (gelijkspel als jij ook blackjack hebt). Verzekeren kan niet.</p>
      <p>Je begint met 1000 fiches en speelt een vast aantal handen. Je score is het aantal fiches waarmee je eindigt. Zijn je fiches op, dan is het spel voorbij. In de dagelijkse uitdaging krijgt iedereen dezelfde kaarten.</p>`),
    controls: [
      { keys: ['1', '2', '3', '4', '5'], touch: T('Tap a chip', 'Tik op een fiche'), do: T('Add a chip of 10, 25, 50, 100 or 500', 'Fiche van 10, 25, 50, 100 of 500 inzetten') },
      { keys: 'Enter', pad: 'A', touch: T('Tap Deal', 'Tik op Delen'), do: T('Deal (with no bet: your last bet again)', 'Delen (zonder inzet: je vorige inzet opnieuw)') },
      { keys: 'H', pad: 'X', touch: T('Tap Hit', 'Tik op Kaart'), do: T('Hit', 'Kaart') },
      { keys: 'S', pad: 'Y', touch: T('Tap Stand', 'Tik op Pas'), do: T('Stand', 'Pas') },
      { keys: 'D', pad: 'LB', touch: T('Tap Double', 'Tik op Verdubbel'), do: T('Double', 'Verdubbel') },
      { keys: 'P', pad: 'RT', touch: T('Tap Split', 'Tik op Splits'), do: T('Split', 'Splits') },
      { keys: 'G', pad: 'LT', touch: T('Tap Surrender', 'Tik op Opgeven'), do: T('Surrender', 'Opgeven') },
      { keys: ['C', 'Backspace'], touch: T('Tap Clear', 'Tik op Wissen'), do: T('Clear your bet', 'Inzet wissen') },
      { keys: 'A', touch: T('Tap All in', 'Tik op Alles'), do: T('All in', 'Alles inzetten') },
      { keys: 'Arrows', pad: 'dpad', do: T('Move between the buttons', 'Tussen de knoppen bewegen') },
    ],
    score: { unit: 'points', better: 'max' },
    daily: true,
    hints: { cost: T('Shows the textbook move for this hand', 'Toont de beste zet volgens het boekje') },
    bestLabel: (rec) => { const v = rec.get('rec:hands=15', null); return v != null ? T(`Best ${App.fmtNum(v)}`, `Record ${App.fmtNum(v)}`) : null; },
    achievements: [
      { id: 'natural', name: T('Natural', 'Natuurtalent'), desc: T('Get a blackjack.', 'Krijg een blackjack.'), icon: 'starFill', test: (e) => !!(e.data && e.data.bj >= 1) },
      { id: 'splitdouble', name: T('Double trouble', 'Dubbel en dwars'), desc: T('Win a split hand that you doubled.', 'Win een gesplitste hand die je verdubbelde.'), icon: 'bolt', test: (e) => !!(e.data && e.data.sdw >= 1) },
      { id: 'doubled', name: T('Double up', 'Verdubbelaar'), desc: T('End a session with twice the chips you started with.', 'Eindig met twee keer zoveel fiches als je begon.'), icon: 'crown', test: (e) => !!(e.data && e.data.start && e.data.chips >= 2 * e.data.start) },
      { id: 'streak', name: T('Hot streak', 'Op dreef'), desc: T('Win 5 hands in a row.', 'Win 5 handen op rij.'), icon: 'flame', test: (e) => !!(e.data && e.data.best >= 5) },
      { id: 'five', name: T('Five alive', 'Vijf en nog heel'), desc: T('Hold five cards without going bust.', 'Houd vijf kaarten zonder dood te gaan.'), icon: 'medal', test: (e) => !!(e.data && e.data.five >= 1) },
      { id: 'allin', name: T('All in', 'Alles of niets'), desc: T('Bet all your chips on one hand and win.', 'Zet al je fiches in op één hand en win.'), icon: 'trophy', test: (e) => !!(e.data && e.data.allin >= 1) },
    ],
    tune: TUNE,
    tutorial: {
      seed: 2026,
      steps: [
        { target: '.bj-chipbtns', waitFor: 'bet', text: T('Tap a chip to place your bet.', 'Tik op een fiche om in te zetten.') },
        { target: '.bj-deal', waitFor: 'deal', text: T('Now deal the cards.', 'Deel nu de kaarten.') },
        { target: '.bj-hands .bj-pill', text: T('This is your total. With an ace that counts as 11 it shows both values, like 7/17.', 'Dit is je totaal. Met een aas die als 11 telt zie je beide waarden, zoals 7/17.') },
        { target: '.bj-acts', text: T('Hit for another card or stand to keep your total. Beat the dealer without going over 21!', 'Neem een kaart of pas om je totaal te houden. Versla de bank zonder boven 21 te komen!') },
      ],
    },
    css,

    mount(root, ctx) {
      const { h } = ctx;
      const reduced = App.reducedMotion();
      const N = ctx.option('hands', 15);
      const START = ctx.tune('chips'), DECKS = ctx.tune('decks');
      const recKey = 'rec:hands=' + N;
      const best = ctx.sandbox ? null : App.records('blackjack').get(recKey, null);

      /* ---------- state (saved after every change) ---------- */
      let S = ctx.load();
      const fresh = !S || S.v !== 1 || S.n !== N || S.start !== START || S.decks !== DECKS;
      if (fresh) {
        S = { v: 1, n: N, start: START, decks: DECKS, seed: ctx.rand(2147483646) + 1, i: 0, chips: START, bet: 0, last: 0, phase: 'bet',
          hands: [], d: [], hole: true, cur: 0, pi: 4, di: SEG - 1, allin: false,
          st: { won: 0, lost: 0, push: 0, bj: 0, streak: 0, best: 0, sdw: 0, five: 0, allin: 0, peak: START } };
      }
      const segs = slices(S.seed, S.decks, S.n);
      const seg = () => segs[Math.min(S.i, segs.length - 1)];
      const drawP = () => { const s = seg(); const c = S.pi <= S.di ? s[S.pi] : s[S.pi % SEG]; S.pi++; return c; };
      const drawD = () => { const s = seg(); const c = S.di >= S.pi ? s[S.di] : s[(SEG * 4 - S.di) % SEG]; S.di--; return c; };
      const save = () => ctx.save(S);
      const speed = () => ctx.tune('speed') || 1;
      const dur = (ms) => Math.round(ms / speed());

      /* ---------- view ---------- */
      const bar = ctx.bar([{ key: 'chips', label: T('Chips', 'Fiches'), value: App.fmtNum(S.chips), hl: true }, { key: 'hand', label: T('Hand', 'Hand'), value: '1/' + N }, { key: 'best', label: T('Best', 'Record'), value: best != null ? App.fmtNum(best) : '–' }]);
      root.appendChild(bar);
      if (!ctx.locked) root.appendChild(h('div', { class: 'g-row' }, ctx.optionSeg('hands', [[10, T('10 hands', '10 handen')], [15, T('15 hands', '15 handen')], [25, T('25 hands', '25 handen')]], 15)));

      const shoeEl = h('div', { class: 'bj-shoe', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'));
      const trayEl = h('div', { class: 'bj-tray', 'aria-hidden': 'true' }, ['#22324F', '#EE8E33', '#4E9F5E', '#3A78C9', '#D6453D'].map((c) => h('i', { style: { '--c': c } })));
      const dPill = h('span', { class: 'bj-pill' });
      const dCards = h('div', { class: 'bj-cards' });
      const dealerZone = h('div', { class: 'bj-zone bj-dealer' }, h('div', { class: 'bj-lab' }, T('Dealer', 'Bank'), dPill), dCards);
      const rulesEl = h('div', { class: 'bj-rules', 'aria-hidden': 'true' });
      const bannerEl = h('div', { class: 'bj-banner', 'aria-live': 'polite' });
      const handsEl = h('div', { class: 'bj-hands' });
      const table = h('div', { class: 'bj-table' }, trayEl, shoeEl, dealerZone, h('div', { class: 'bj-mid' }, rulesEl, bannerEl), handsEl);
      const note = h('div', { class: 'bj-note', 'aria-live': 'polite' });
      const fly = h('div', { class: 'bj-fly', 'aria-hidden': 'true' });

      const chipEl = (v, label) => h('span', { class: 'bj-chip', dataset: { v } }, label ? App.fmtNum(v) : null);
      const kbd = (k) => h('kbd', { 'aria-hidden': 'true' }, k);
      const mk = (label, key, fn, cls) => { const b = h('button', { type: 'button', class: 'btn ' + (cls || ''), onclick: fn }, label, key ? kbd(key) : null); return b; };
      // betting
      const chipBtns = CHIPS.map((v, i) => h('button', { type: 'button', 'aria-label': T(`Bet ${v}`, `${v} inzetten`), title: T(`Bet ${v}`, `${v} inzetten`) + ' (' + (i + 1) + ')', onclick: (e) => addChip(v, e.currentTarget) }, chipEl(v, true)));
      const bClear = mk(T('Clear', 'Wissen'), 'C', () => clearBet(), 'sm ghost');
      const bRepeat = mk('', null, () => repeatBet(), 'sm');
      const bAll = mk(T('All in', 'Alles'), 'A', () => allIn(), 'sm');
      const bDeal = mk(T('Deal', 'Delen'), '⏎', () => deal(false), 'sm primary bj-deal');
      const betBox = h('div', { class: 'bj-acts' }, h('div', { class: 'bj-chipbtns' }, chipBtns), h('div', { class: 'bj-row' }, bClear, bRepeat, bAll, bDeal));
      // playing
      const bHit = mk(T('Hit', 'Kaart'), 'H', () => act('hit'), 'big primary');
      const bStand = mk(T('Stand', 'Pas'), 'S', () => act('stand'), 'big');
      const bDouble = mk(T('Double', 'Verdubbel'), 'D', () => act('double'), 'sm');
      const bSplit = mk(T('Split', 'Splits'), 'P', () => act('split'), 'sm');
      const bSurr = mk(T('Surrender', 'Opgeven'), 'G', () => act('surr'), 'sm');
      const MOVE_BTN = { hit: bHit, stand: bStand, double: bDouble, split: bSplit, surr: bSurr };
      const playBox = h('div', { class: 'bj-acts' }, h('div', { class: 'bj-play' }, bHit, bStand, bDouble, bSplit, bSurr));
      // after a hand
      const bNext = mk(T('New bet', 'Nieuwe inzet'), null, () => toBet(), 'sm');
      const bAgain = mk('', '⏎', () => again(), 'sm primary');
      const doneBox = h('div', { class: 'bj-acts' }, h('div', { class: 'bj-row' }, bNext, bAgain));

      const wrap = h('div', { class: 'bj' }, table, note, betBox, playBox, doneBox);
      root.append(wrap, fly);

      /* View model: what is visible on the table. Events change it step by step; at rest it matches S. */
      let V = null, busy = false, tipFor = null;
      function syncV() {
        if (S.phase === 'bet') V = { d: [], hole: true, hands: [{ c: [], bet: S.bet }], cur: 0, res: false };
        else V = { d: S.d.slice(), hole: S.hole, hands: S.hands.map((x) => ({ c: x.c.slice(), bet: x.bet, res: x.res, pay: x.pay, bust: total(x.c).t > 21 })), cur: S.cur, res: S.phase !== 'play' };
      }
      function cardEl(c) {
        const r = rk(c), s = su(c), face = r >= 10, txt = RANKS[r];
        return h('div', { class: 'bj-card' + (red(c) ? ' red' : ''), role: 'img', 'aria-label': cardName(c) },
          h('span', { class: 'tl', html: txt + suitSvg(s) }),
          h('span', { class: 'pip', html: face ? faceSvg(FACE_CODE[r], s) : suitSvg(s, 'big') }),
          h('span', { class: 'br', html: txt + suitSvg(s) }));
      }
      const backEl = () => h('div', { class: 'bj-card back', role: 'img', 'aria-label': T('Face-down card', 'Dichte kaart') });
      const ghostEl = () => h('div', { class: 'bj-card ghost', 'aria-hidden': 'true' });
      function stackEl(amount) {
        const parts = chipsOf(amount).slice(0, 9);
        return h('div', { class: 'bj-stack' }, parts.map((v, i) => { const c = chipEl(v, i === parts.length - 1 && parts.length < 9); c.style.bottom = i * 3 + 'px'; return c; }));
      }
      const pillCls = (cards) => { const t = total(cards).t; return 'bj-pill' + (t > 21 ? ' bust' : t === 21 ? ' n21' : ''); };
      function drawDealer() {
        const cards = V.d.map((c, i) => (i === 1 && V.hole ? backEl() : cardEl(c)));
        if (!cards.length) cards.push(ghostEl());
        dCards.replaceChildren(...cards);
        dCards.classList.toggle('long', V.d.length >= 5);
        const shown = V.hole ? V.d.slice(0, 1) : V.d;
        dPill.className = shown.length ? pillCls(shown) : 'bj-pill';
        dPill.textContent = totalTxt(shown, !V.hole);
      }
      const RES = {
        bj: () => [T('Blackjack!', 'Blackjack!'), 'bj'], win: () => [T('Win', 'Winst'), 'win'], lose: () => [T('Lose', 'Verloren'), 'lose'],
        bust: () => [T('Bust', 'Dood'), 'lose'], push: () => [T('Push', 'Gelijk'), 'push'], surr: () => [T('Surrendered', 'Opgegeven'), 'push'],
      };
      function handEl(hd, k) {
        const multi = V.hands.length > 1, playing = !V.res && V.d.length > 0, active = playing && k === V.cur;
        const cards = hd.c.length ? hd.c.map(cardEl) : [ghostEl()];
        const pill = h('span', { class: pillCls(hd.c) }, totalTxt(hd.c, V.res || (playing && k < V.cur)));
        let badge = null;
        const key = V.res && hd.res ? hd.res : hd.bust ? 'bust' : hd.res === 'surr' ? 'surr' : null;
        if (key) {
          const [txt, cls] = RES[key]();
          const net = hd.pay - hd.bet;
          badge = h('span', { class: 'bj-badge ' + cls }, txt + (V.res && net > 0 ? ' +' + App.fmtNum(net) : ''));
        }
        const spot = h('div', { class: 'bj-spot' + (hd.bet ? '' : ' bj-open'), dataset: { amt: hd.bet ? App.fmtNum(V.res && hd.res && hd.pay > hd.bet ? hd.pay : hd.bet) : '', hint: T('Bet', 'Inzet') } }, hd.bet ? stackEl(V.res && hd.res ? hd.pay : hd.bet) : null);
        if (V.res && hd.res && !hd.pay) { spot.classList.add('bj-open'); spot.dataset.amt = ''; spot.replaceChildren(); }
        return h('div', { class: 'bj-hand' + (multi && active ? ' on' : '') + (multi && playing && !active ? ' off' : ''), role: 'group', 'aria-label': multi ? T(`Hand ${k + 1}`, `Hand ${k + 1}`) : T('Your hand', 'Jouw hand') },
          h('div', { class: 'bj-cards' + (hd.c.length >= 5 ? ' long' : '') }, cards), h('div', { class: 'bj-info' }, pill, badge), spot);
      }
      function drawHands() {
        handsEl.replaceChildren(...V.hands.map(handEl));
        handsEl.classList.toggle('multi', V.hands.length > 1);
      }
      function drawRules() {
        const h17 = ctx.tune('h17');
        rulesEl.replaceChildren(h('b', null, T(`Blackjack pays ${payFmt(ctx.tune('pay'))}`, `Blackjack betaalt ${payFmt(ctx.tune('pay'))}`)),
          h17 ? T('Dealer hits soft 17', 'Bank pakt bij zachte 17') : T('Dealer stands on all 17s', 'Bank past op elke 17'));
      }
      function draw() { drawDealer(); drawHands(); drawRules(); }

      /* ---------- animation helpers ---------- */
      const wait = (ms) => new Promise((res) => ctx.timeout(res, dur(ms)));
      const center = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
      function slideIn(el, from) {
        if (reduced || !el || !from) return;
        const [x0, y0] = center(from), [x1, y1] = center(el);
        el.animate([{ transform: `translate(${x0 - x1}px, ${y0 - y1}px) rotate(-14deg) scale(.7)`, opacity: 0.4 }, { transform: 'none', opacity: 1 }], { duration: dur(300), easing: 'cubic-bezier(.2,.8,.2,1)' });
      }
      function flipIn(el) {
        if (reduced || !el) return;
        el.animate([{ transform: 'scaleX(0.05)' }, { transform: 'scaleX(1.08)', offset: 0.7 }, { transform: 'none' }], { duration: dur(320), easing: 'ease-out' });
      }
      let chipTone = 0;
      const clink = () => { chipTone = (chipTone + 1) % 4; ctx.tone(1900 + chipTone * 170, 0.035, 'triangle', 0.035); };
      const swish = () => ctx.tone(260 + (chipTone++ % 3) * 30, 0.05, 'sine', 0.03);
      /** Chips of `amount` fly from one element to another (in a fixed layer above the page). */
      function flyChips(from, to, amount, delay) {
        if (!from || !to || amount <= 0) return;
        const parts = chipsOf(amount).slice(0, 5);
        parts.forEach((v, i) => ctx.timeout(clink, (delay || 0) + i * 70 + dur(380)));
        if (reduced) return;
        const L = fly.getBoundingClientRect(), [x0, y0] = center(from), [x1, y1] = center(to);
        parts.forEach((v, i) => {
          const c = chipEl(v, false);
          fly.appendChild(c);
          const a = c.animate([
            { transform: `translate(${x0 - L.left - 17}px, ${y0 - L.top - 17}px) scale(.8)`, opacity: 0 },
            { opacity: 1, offset: 0.12 },
            { transform: `translate(${x1 - L.left - 17}px, ${y1 - L.top - 17 - i * 3}px) scale(1)`, opacity: 1 },
          ], { duration: dur(420), delay: (delay || 0) + i * 70, easing: 'cubic-bezier(.3,.7,.3,1)', fill: 'both' });
          a.onfinish = () => c.remove();
        });
      }
      const chipsStat = () => bar.querySelector('[data-key="chips"]') || bar;
      const spotOf = (k) => { const hd = handsEl.children[k]; return hd ? hd.querySelector('.bj-spot') : null; };
      let shownChips = S.chips, countStop = null;
      function setChips(v, animate) {
        if (countStop) { countStop(); countStop = null; }
        if (!animate || reduced || v === shownChips) { shownChips = v; bar.set('chips', App.fmtNum(v)); return; }
        const a = shownChips, t0 = performance.now(), len = dur(600);
        countStop = ctx.loop(() => {
          const k = Math.min(1, (performance.now() - t0) / len);
          shownChips = Math.round(a + (v - a) * (1 - (1 - k) ** 3));
          bar.set('chips', App.fmtNum(shownChips));
          if (k >= 1 && countStop) { countStop(); countStop = null; }
        });
      }
      const handNo = () => (S.phase === 'done' || S.phase === 'over' ? S.i : Math.min(S.n, S.i + 1)) + '/' + S.n;

      /* ---------- events: play the steps of an action back on the table ---------- */
      async function play(events) {
        busy = true;
        refresh();
        const resEv = events.find((e) => e.t === 'res');
        setChips(resEv ? resEv.from : S.chips);
        for (const e of events) {
          if (e.t === 'p') {
            V.hands[e.h].c.push(e.c);
            if (total(V.hands[e.h].c).t > 21) V.hands[e.h].bust = true;
            drawHands();
            const cards = handsEl.children[e.h] && handsEl.children[e.h].querySelector('.bj-cards');
            slideIn(cards && cards.lastChild, shoeEl);
            ctx.tone(1150, 0.025, 'triangle', 0.03);
            await wait(e.slow ? 420 : 300);
            if (V.hands[e.h].bust) { ctx.sfx.bad(); ctx.vibrate(30); await wait(250); }
          } else if (e.t === 'd' || e.t === 'hole') {
            V.d.push(e.c);
            if (e.t === 'hole') V.hole = true;
            drawDealer();
            slideIn(dCards.lastChild, shoeEl);
            ctx.tone(1050, 0.025, 'triangle', 0.03);
            await wait(e.t === 'd' && V.d.length > 2 ? 560 : 300);
          } else if (e.t === 'flip') {
            V.hole = false;
            drawDealer();
            flipIn(dCards.children[1]);
            ctx.tone(620, 0.05, 'triangle', 0.04);
            await wait(480);
          } else if (e.t === 'peek') {
            say(T('The dealer checks for blackjack…', 'De bank kijkt of hij blackjack heeft…'));
            await wait(650);
          } else if (e.t === 'split') {
            const hd = V.hands[e.h];
            V.hands.splice(e.h + 1, 0, { c: [hd.c.pop()], bet: e.bet });
            V.cur = e.h;
            drawHands();
            flyChips(chipsStat(), spotOf(e.h + 1), e.bet);
            swish();
            await wait(380);
          } else if (e.t === 'dbl') {
            V.hands[e.h].bet = e.bet;
            drawHands();
            flyChips(chipsStat(), spotOf(e.h), e.bet / 2);
            await wait(340);
          } else if (e.t === 'cur') {
            V.cur = e.h;
            drawHands();
          } else if (e.t === 'res') {
            await settleShow(e);
          }
        }
        syncV();
        draw();
        busy = false;
        refresh();
        if (S.phase === 'over') ctx.timeout(endSession, dur(1500));
      }

      async function settleShow(e) {
        V.res = true;
        S.hands.forEach((x, k) => { if (V.hands[k]) { V.hands[k].res = x.res; V.hands[k].pay = x.pay; } });
        const spots = V.hands.map((x, k) => spotOf(k));
        // the chips move: payouts come from the dealer's tray, lost bets go to it
        S.hands.forEach((x, k) => {
          if (x.pay > x.bet) flyChips(trayEl, spots[k], x.pay - x.bet, k * 120);
          else if (x.pay < x.bet) flyChips(spots[k], trayEl, x.bet - x.pay, k * 120);
        });
        await wait(reduced ? 0 : 460);
        drawHands();
        const won = S.hands.filter((x) => x.res === 'win' || x.res === 'bj').length;
        const net = S.hands.reduce((a, x) => a + x.pay - x.bet, 0);
        const one = S.hands.length === 1 ? S.hands[0].res : null, dBust = total(S.d).t > 21;
        let title, cls;
        if (one === 'bj') { title = T('Blackjack!', 'Blackjack!'); cls = 'win'; }
        else if (one === 'win') { title = dBust ? T('Dealer busts!', 'De bank is dood!') : T('You win!', 'Gewonnen!'); cls = 'win'; }
        else if (one === 'bust') { title = T('Bust!', 'Dood!'); cls = 'lose'; }
        else if (one === 'lose') { title = total(S.d).t === 21 && S.d.length === 2 ? T('Dealer has blackjack', 'De bank heeft blackjack') : T('Dealer wins', 'De bank wint'); cls = 'lose'; }
        else if (one === 'push') { title = T('Push', 'Gelijkspel'); cls = ''; }
        else if (one === 'surr') { title = T('Half your bet back', 'Halve inzet terug'); cls = ''; }
        else { title = net > 0 ? T('You win!', 'Gewonnen!') : net < 0 ? T('Dealer wins', 'De bank wint') : T('Break even', 'Quitte'); cls = net > 0 ? 'win' : net < 0 ? 'lose' : ''; }
        const netTxt = net > 0 ? '+' + App.fmtNum(net) : net < 0 ? '−' + App.fmtNum(-net) : '±0';
        const sub = S.hands.length > 1 ? T(`${won} of ${S.hands.length} hands won · ${netTxt}`, `${won} van ${S.hands.length} handen gewonnen · ${netTxt}`) : netTxt;
        bannerEl.replaceChildren(h('div', { class: cls }, h('b', null, title), h('small', null, sub)));
        if (one === 'bj') { ctx.sfx.win(); ctx.vibrate([10, 30, 10]); if (App.confetti) App.confetti(); }
        else if (net > 0) ctx.sfx.good();
        else if (net < 0 && one !== 'bust') ctx.tone(220, 0.16, 'triangle', 0.05);
        else if (!net) ctx.sfx.soft();
        setChips(e.to, true);
        bar.set('hand', handNo());
      }

      /* ---------- the game ---------- */
      const say = (txt) => { tipFor = null; note.className = 'bj-note'; note.replaceChildren(txt); };
      const curHand = () => S.hands[S.cur];
      function can() {
        const hd = S.phase === 'play' && curHand();
        if (!hd || hd.done) return { hit: false, stand: false, double: false, split: false, surr: false };
        const two = hd.c.length === 2;
        return {
          hit: true, stand: true,
          double: two && !hd.sa && S.chips >= hd.bet,
          split: two && val(hd.c[0]) === val(hd.c[1]) && !hd.sa && S.hands.length < ctx.tune('split') && S.chips >= hd.bet,
          surr: two && S.hands.length === 1,
        };
      }
      function refresh() {
        const ph = S.phase;
        betBox.hidden = ph !== 'bet';
        playBox.hidden = ph !== 'play';
        doneBox.hidden = ph !== 'done';
        const lock = busy || ph === 'over';
        chipBtns.forEach((b, i) => { b.disabled = lock || S.bet + CHIPS[i] > S.chips; });
        bClear.disabled = lock || !S.bet;
        const rep = Math.min(S.last, S.chips);
        bRepeat.hidden = !S.last;
        bRepeat.replaceChildren(T(`Repeat ${App.fmtNum(rep)}`, `Weer ${App.fmtNum(rep)}`), kbd('R'));
        bRepeat.disabled = lock || rep < MIN || rep === S.bet;
        bAll.disabled = lock || S.bet === S.chips;
        bDeal.disabled = lock || S.bet < MIN;
        const c = can();
        Object.keys(MOVE_BTN).forEach((k) => { MOVE_BTN[k].disabled = lock || !c[k]; });
        bSplit.hidden = ctx.tune('split') < 2;
        const ag = Math.min(S.last, S.chips);
        bAgain.replaceChildren(T(`Bet ${App.fmtNum(ag)} and deal`, `${App.fmtNum(ag)} inzetten en delen`), kbd('⏎'));
        bAgain.disabled = lock || ag < MIN;
        bNext.disabled = lock;
        ctx.canHint(!lock && ph === 'play');
        bar.set('hand', handNo());
        if (!busy) {
          if (ph === 'bet') say(S.bet ? T(`Your bet: ${App.fmtNum(S.bet)}. Deal when you're ready.`, `Je inzet: ${App.fmtNum(S.bet)}. Deel als je klaar bent.`) : S.i === 0 ? T(`Place your bet with the chips (at least ${MIN}).`, `Zet in met de fiches (minstens ${MIN}).`) : T('Place your next bet.', 'Zet in voor de volgende hand.'));
          else if (ph === 'play' && tipFor !== S.cur + ':' + curHand().c.length) {
            const hd = curHand(), t = total(hd.c);
            say(S.hands.length > 1 ? T(`Hand ${S.cur + 1} of ${S.hands.length}: ${totalTxt(hd.c)}. Hit or stand?`, `Hand ${S.cur + 1} van ${S.hands.length}: ${totalTxt(hd.c)}. Kaart of pas?`)
              : t.soft ? T(`You have a soft ${t.t}: an ace counts as 1 or 11. Hit or stand?`, `Je hebt een zachte ${t.t}: de aas telt als 1 of 11. Kaart of pas?`) : T(`You have ${t.t}. Hit or stand?`, `Je hebt ${t.t}. Kaart of pas?`));
          } else if (ph === 'done') say(S.n - S.i === 1 ? T('One hand to go.', 'Nog één hand.') : T(`${S.n - S.i} hands to go.`, `Nog ${S.n - S.i} handen.`));
          else if (ph === 'over') say(S.chips < MIN ? T('You are out of chips.', 'Je fiches zijn op.') : T('That was the last hand.', 'Dat was de laatste hand.'));
        }
        // keyboard and controller: keep the focus on a button that can still be used
        const a = document.activeElement;
        if (!busy && a && wrap.contains(a) && (a.disabled || a.closest('[hidden]'))) {
          const first = ph === 'bet' ? (bDeal.disabled ? chipBtns.find((b) => !b.disabled) : bDeal) : ph === 'play' ? bHit : ph === 'done' ? (bAgain.disabled ? bNext : bAgain) : null;
          if (first) first.focus({ preventScroll: true });
        }
      }

      function addChip(v, btn) {
        if (busy || S.phase !== 'bet' || S.bet + v > S.chips) return;
        S.bet += v;
        ctx.tutorialStep('bet');
        afterBet(btn || chipBtns[CHIPS.indexOf(v)], v);
      }
      function afterBet(from, amount) {
        save();
        V.hands[0].bet = S.bet;
        drawHands();
        if (from && amount > 0) flyChips(from, spotOf(0), amount);
        setChips(S.chips - S.bet);
        refresh();
      }
      function clearBet() {
        if (busy || S.phase !== 'bet' || !S.bet) return;
        flyChips(spotOf(0), chipsStat(), S.bet);
        S.bet = 0;
        afterBet(null, 0);
      }
      function repeatBet() {
        if (busy || S.phase !== 'bet') return;
        const r = Math.min(S.last, S.chips);
        if (r < MIN || r === S.bet) return;
        const add = r - S.bet;
        S.bet = r;
        afterBet(add > 0 ? chipsStat() : null, add);
      }
      function allIn() { if (busy || S.phase !== 'bet' || S.bet === S.chips) return; const add = S.chips - S.bet; S.bet = S.chips; afterBet(chipsStat(), add); }

      function deal(fromBar) {
        if (busy || S.phase !== 'bet' || S.bet < MIN || S.bet > S.chips) return;
        ctx.tutorialStep('deal');
        const s = seg();
        S.pi = 4; S.di = SEG - 1;
        S.chips -= S.bet;
        S.allin = S.chips === 0;
        S.hands = [{ c: [s[0], s[2]], bet: S.bet, dbl: false, sp: false, sa: false, done: false, res: null, pay: 0 }];
        S.d = [s[1], s[3]]; S.hole = true; S.cur = 0;
        S.last = S.bet; S.bet = 0;
        S.phase = 'play';
        const ev = [{ t: 'p', h: 0, c: s[0] }, { t: 'd', c: s[1] }, { t: 'p', h: 0, c: s[2] }, { t: 'hole', c: s[3] }];
        const up = S.d[0], dbj = total(S.d).t === 21, pbj = total(S.hands[0].c).t === 21;
        if (val(up) === 10 || rk(up) === 0) ev.push({ t: 'peek' });
        if (dbj || pbj) { S.hands[0].done = true; finishRound(ev, false); }
        else ev.push({ t: 'cur', h: 0 });
        bannerEl.replaceChildren();
        V = { d: [], hole: true, hands: [{ c: [], bet: S.last }], cur: 0, res: false };
        draw();
        if (fromBar) flyChips(chipsStat(), spotOf(0), S.last);
        save();
        play(ev);
      }
      /** Bet the same again straight from the result screen. */
      function again() {
        if (busy || S.phase !== 'done') return;
        const b = Math.min(S.last, S.chips);
        if (b < MIN) return;
        toBet(true);
        S.bet = b;
        deal(true);
      }
      function toBet(quiet) {
        if (busy || S.phase !== 'done') return;
        S.phase = 'bet'; S.bet = 0; S.hands = []; S.d = [];
        bannerEl.replaceChildren();
        syncV();
        draw();
        save();
        if (!quiet) { swish(); refresh(); }
      }

      function act(kind) {
        if (busy || S.phase !== 'play') return;
        const c = can();
        if (!c[kind]) return;
        const hd = curHand(), k = S.cur, ev = [];
        ctx.tutorialStep('act');
        tipFor = null;
        MOVE_BTN[kind].classList.remove('pulse');
        if (kind === 'hit') {
          const card = drawP();
          hd.c.push(card);
          ev.push({ t: 'p', h: k, c: card });
          if (total(hd.c).t >= 21) hd.done = true;
          if (hd.c.length >= 5 && total(hd.c).t <= 21) S.st.five++;
        } else if (kind === 'stand') {
          hd.done = true;
          swish();
        } else if (kind === 'double') {
          S.chips -= hd.bet;
          hd.bet *= 2; hd.dbl = true;
          ev.push({ t: 'dbl', h: k, bet: hd.bet });
          const card = drawP();
          hd.c.push(card);
          ev.push({ t: 'p', h: k, c: card, slow: true });
          hd.done = true;
        } else if (kind === 'split') {
          S.chips -= hd.bet;
          const ace = rk(hd.c[0]) === 0;
          const second = { c: [hd.c.pop()], bet: hd.bet, dbl: false, sp: true, sa: ace, done: false, res: null, pay: 0 };
          hd.sp = true; hd.sa = ace;
          S.hands.splice(k + 1, 0, second);
          ev.push({ t: 'split', h: k, bet: hd.bet });
          const card = drawP();
          hd.c.push(card);
          ev.push({ t: 'p', h: k, c: card });
          if (ace || total(hd.c).t === 21) hd.done = true;
        } else if (kind === 'surr') {
          hd.res = 'surr'; hd.pay = Math.floor(hd.bet / 2); hd.done = true;
        }
        advance(ev);
        save();
        play(ev);
      }
      /** Move on to the next hand that needs a decision; when none is left, the dealer plays and the round is settled. */
      function advance(ev) {
        while (S.cur < S.hands.length) {
          const hd = S.hands[S.cur];
          if (!hd.done && hd.c.length === 1) {
            ev.push({ t: 'cur', h: S.cur });
            const card = drawP();
            hd.c.push(card);
            ev.push({ t: 'p', h: S.cur, c: card });
            if (hd.sa || total(hd.c).t >= 21) hd.done = true;
          }
          if (!hd.done) { ev.push({ t: 'cur', h: S.cur }); return; }
          S.cur++;
        }
        finishRound(ev, true);
      }
      function finishRound(ev, dealerPlays) {
        S.hole = false;
        ev.push({ t: 'flip' });
        const live = S.hands.some((x) => x.res !== 'surr' && total(x.c).t <= 21);
        if (dealerPlays && live) {
          for (;;) {
            const D = total(S.d);
            if (!(D.t < 17 || (ctx.tune('h17') && D.t === 17 && D.soft))) break;
            const card = drawD();
            S.d.push(card);
            ev.push({ t: 'd', c: card });
          }
        }
        settle(ev);
      }
      function settle(ev) {
        const from = S.chips, D = total(S.d), dbj = D.t === 21 && S.d.length === 2, pay = ctx.tune('pay');
        const st = S.st;
        for (const x of S.hands) {
          const P = total(x.c), nat = P.t === 21 && x.c.length === 2 && S.hands.length === 1 && !x.sp;
          if (x.res === 'surr') { /* half the bet is already set as the payout */ }
          else if (P.t > 21) { x.res = 'bust'; x.pay = 0; }
          else if (nat && !dbj) { x.res = 'bj'; x.pay = x.bet + Math.floor(x.bet * pay); }
          else if (dbj && !nat) { x.res = 'lose'; x.pay = 0; }
          else if (nat && dbj) { x.res = 'push'; x.pay = x.bet; }
          else if (D.t > 21 || P.t > D.t) { x.res = 'win'; x.pay = x.bet * 2; }
          else if (P.t < D.t) { x.res = 'lose'; x.pay = 0; }
          else { x.res = 'push'; x.pay = x.bet; }
          S.chips += x.pay;
          if (x.res === 'win' || x.res === 'bj') {
            st.won++; st.streak++; st.best = Math.max(st.best, st.streak);
            if (x.res === 'bj') st.bj++;
            if (x.sp && x.dbl) st.sdw++;
            if (S.allin) st.allin++;
          } else if (x.res === 'push') st.push++;
          else { st.lost++; st.streak = 0; }
        }
        st.peak = Math.max(st.peak, S.chips);
        S.i++;
        S.phase = S.i >= S.n || S.chips < MIN ? 'over' : 'done';
        ev.push({ t: 'res', from, to: S.chips });
      }

      function endSession() {
        if (ctx.finished) return;
        ctx.clearSave();
        const out = S.chips < MIN && S.i < S.n, up = S.chips - S.start, st = S.st;
        const title = out ? T('Out of chips', 'Fiches op') : up > 0 ? T('You beat the house!', 'Je hebt de bank verslagen!') : up === 0 ? T('Broke even', 'Quitte gespeeld') : T('The house wins', 'De bank wint');
        const text = out ? T(`The chips ran out after ${S.i} of ${S.n} hands.`, `Je fiches waren op na ${S.i} van de ${S.n} handen.`)
          : up > 0 ? T(`You turned ${App.fmtNum(S.start)} chips into ${App.fmtNum(S.chips)} in ${S.n} hands.`, `Je maakte van ${App.fmtNum(S.start)} fiches er ${App.fmtNum(S.chips)} in ${S.n} handen.`)
          : T(`You end with ${App.fmtNum(S.chips)} of your ${App.fmtNum(S.start)} chips. Better luck next session!`, `Je houdt ${App.fmtNum(S.chips)} van je ${App.fmtNum(S.start)} fiches over. Volgende keer beter!`);
        ctx.finish({
          win: !out && S.chips > S.start, score: S.chips, title, text,
          stats: [[T('Chips', 'Fiches'), App.fmtNum(S.chips)], [T('Hands won', 'Handen gewonnen'), st.won + ' / ' + (st.won + st.lost + st.push)], ['Blackjacks', st.bj], [T('Best streak', 'Langste reeks'), st.best], [T('Most chips', 'Meeste fiches'), App.fmtNum(st.peak)]],
          data: { chips: S.chips, start: S.start, bj: st.bj, sdw: st.sdw, best: st.best, five: st.five, allin: st.allin, peak: st.peak, hands: S.i, out },
        });
      }

      /* ---------- hint: the basic-strategy move with one line why ---------- */
      const MOVE_NAME = { hit: () => T('Hit', 'Kaart'), stand: () => T('Stand', 'Pas'), double: () => T('Double', 'Verdubbel'), split: () => T('Split', 'Splits'), surr: () => T('Surrender', 'Opgeven') };
      ctx.onHint(() => {
        if (busy || S.phase !== 'play') return false;
        const hd = curHand(), c = can();
        const a = advise(hd.c, S.d[0], c, !!ctx.tune('h17'));
        if (!c[a.move]) a.move = a.move === 'surr' || a.move === 'double' ? 'hit' : a.move;
        tipFor = S.cur + ':' + hd.c.length;
        note.className = 'bj-note tip';
        note.replaceChildren(ctx.icon('bulb'), h('span', null, h('b', null, MOVE_NAME[a.move]() + '. '), a.why));
        Object.values(MOVE_BTN).forEach((b) => b.classList.remove('pulse'));
        MOVE_BTN[a.move].classList.add('pulse');
        return true;
      });

      /* ---------- keyboard and controller (on document: before the shell's H for hints) ---------- */
      ctx.on(document, 'keydown', (e) => {
        if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || ctx.finished) return;
        const t = e.target;
        if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
        if (document.querySelector('.modal-bg, .choice-menu')) return;
        const k = e.key.length === 1 ? e.key.toLowerCase() : e.key, ph = S.phase;
        let used = true;
        if (k === 'Enter') {
          // a focused button gets Enter (and the controller's A) itself
          if (t && t.tagName === 'BUTTON' && t !== document.body) return;
          if (ph === 'bet') { if (S.bet < MIN) repeatBet(); deal(false); }
          else if (ph === 'done') { if (!bAgain.disabled) again(); else toBet(); }
          else used = false;
        } else if (ph === 'bet' && k >= '1' && k <= '5') addChip(CHIPS[+k - 1]);
        else if (ph === 'bet' && (k === 'c' || k === 'Backspace')) clearBet();
        else if (ph === 'bet' && k === 'r') repeatBet();
        else if (ph === 'bet' && k === 'a') allIn();
        else if (ph === 'play' && k === 'h') act('hit');
        else if (ph === 'play' && k === 's') act('stand');
        else if (ph === 'play' && k === 'd') act('double');
        else if (ph === 'play' && k === 'p') act('split');
        else if (ph === 'play' && k === 'g') act('surr');
        else if (ph === 'done' && (k === 'n' || k === 'c')) toBet();
        else used = false;
        if (used) e.preventDefault();
      });

      /* ---------- start or resume ---------- */
      syncV();
      draw();
      if (S.phase === 'done' || S.phase === 'over') {
        const net = S.hands.reduce((a, x) => a + x.pay - x.bet, 0);
        if (S.hands.length) bannerEl.replaceChildren(h('div', { class: net > 0 ? 'win' : net < 0 ? 'lose' : '' }, h('b', null, net > 0 ? T('You win!', 'Gewonnen!') : net < 0 ? T('Dealer wins', 'De bank wint') : T('Push', 'Gelijkspel')), h('small', null, net > 0 ? '+' + App.fmtNum(net) : net < 0 ? '−' + App.fmtNum(-net) : '±0')));
      }
      setChips(S.phase === 'bet' ? S.chips - S.bet : S.chips);
      save();
      refresh();
      if (S.phase === 'over') ctx.timeout(endSession, 600);
    },
  });
})();
