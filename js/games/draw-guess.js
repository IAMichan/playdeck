/* Draw & Guess: one player draws a word, the others guess it.
   - Together on one device (2 to 8 players): pass the device around, guess out loud, tap who got it.
   - Nearby/Online (2 players): the drawing goes over ctx.net in small batches, the other types guesses.
     The drawer's device is in charge: it keeps the word, the clock and the score.
   - Solo: a choice between playing together and a free sketchpad. */
(function () {
  'use strict';
  const T = App.T;
  const NL = App.lang === 'nl';

  /* ---------- words: one bilingual list, so two devices in different languages share the same word ----------
     Each entry is 'english|nederlands'; '/' separates other answers that also count ('plane/airplane'). The first
     form is the one shown. On two devices a guess counts in either language (see judge in network()). */
  const RAW = {
    easy: 'apple|appel,banana|banaan,cat|kat/poes,dog|hond,house|huis,tree|boom,sun|zon,moon|maan,star|ster,car|auto,bike/bicycle|fiets,boat|boot,fish|vis,bird|vogel,flower|bloem,ball|bal,hat|hoed,shoe|schoen,cup|kopje/kop,chair|stoel,table|tafel,bed|bed,door|deur,key|sleutel,clock|klok,book|boek,cake|taart,pizza|pizza,egg|ei,cheese|kaas,bread|brood,ice cream|ijsje/ijs,snowman|sneeuwpop,rain|regen,cloud|wolk,rainbow|regenboog,heart|hart,ghost|spook,robot|robot,rocket|raket,train|trein,plane/airplane/aeroplane|vliegtuig,bus|bus,umbrella|paraplu,glasses|bril,phone/telephone|telefoon,lamp|lamp,candle|kaars,kite|vlieger,balloon|ballon,crown|kroon,sword|zwaard,castle|kasteel,bridge|brug,mountain|berg,island|eiland,volcano|vulkaan,snake|slang,spider|spin,frog|kikker,duck|eend,pig|varken,cow|koe,horse|paard,sheep|schaap,rabbit/bunny|konijn,mouse|muis,lion|leeuw,elephant|olifant,giraffe|giraf/giraffe,monkey|aap,bear|beer,owl|uil,whale|walvis,shark|haai,octopus|octopus,turtle/tortoise|schildpad,snail|slak,bee|bij,butterfly|vlinder,ladder|ladder,hammer|hamer,scissors|schaar,guitar|gitaar,drum|trommel/trom,bell|bel,tent|tent,fire|vuur,leaf|blad,mushroom|paddenstoel,carrot|wortel,cherry|kers,grapes|druiven/druif,lemon|citroen,pear|peer,sock|sok,jumper/sweater|trui,glove|handschoen,ring|ring,bottle|fles,spoon|lepel,fork|vork,window|raam,chimney|schoorsteen,fence|hek,toothbrush|tandenborstel,pencil|potlood,envelope|envelop,present/gift|cadeau/kado,anchor|anker,flag|vlag,tooth|tand,eye|oog,hand|hand,foot|voet,nose|neus,ear|oor,helicopter|helikopter,tractor|tractor,bone|bot,worm|worm,nest|nest,windmill|molen/windmolen,clog|klomp,tulip|tulp,stork|ooievaar,suitcase|koffer,pillow|kussen,bucket|emmer,spade/shovel|schep,beanie|muts,scarf|sjaal,comb|kam,soap|zeep,pan|pan,tie|stropdas/das,boot|laars',
    hard: 'lighthouse|vuurtoren,waterfall|waterval,astronaut|astronaut,dinosaur|dinosaurus,mermaid|zeemeermin,vampire|vampier,pirate|piraat,wizard|tovenaar,dragon|draak,unicorn|eenhoorn,treasure chest|schatkist,parachute|parachute,submarine|duikboot,igloo|iglo,cactus|cactus,palm tree|palmboom,sandcastle|zandkasteel,scarecrow|vogelverschrikker,telescope|telescoop,microscope|microscoop,magnet|magneet,compass|kompas,hourglass|zandloper,campfire|kampvuur,hot air balloon|luchtballon,roller coaster|achtbaan,ferris wheel|reuzenrad,traffic light|stoplicht,fire engine/fire truck|brandweerauto,ambulance|ambulance,wheelchair|rolstoel,shopping trolley/shopping cart|winkelwagen/winkelkar,vacuum cleaner|stofzuiger,washing machine|wasmachine,toaster|broodrooster,popcorn|popcorn,hamburger|hamburger,spaghetti|spaghetti,birthday|verjaardag,wedding|bruiloft,hairdresser/barber|kapper,snowball|sneeuwbal,earthquake|aardbeving,tornado|tornado,thunderstorm|onweer,shadow|schaduw,mirror|spiegel,juggler|jongleur,magician|goochelaar,skeleton|skelet,mummy|mummie,king|koning,queen|koningin,knight|ridder,chef/cook|kok,doctor|dokter/arts,penguin|pinguïn,kangaroo|kangoeroe,flamingo|flamingo,peacock|pauw,hedgehog|egel,jellyfish|kwal,crab|krab,bat|vleermuis,swing|schommel,slide|glijbaan,trampoline|trampoline,fishing rod|hengel,backpack|rugzak,passport|paspoort,battery|batterij,plug|stekker,stroopwafel|stroopwafel,cheese slicer|kaasschaaf,dike/dyke|dijk,bicycle pump/bike pump|fietspomp,skateboard|skateboard,snowflake|sneeuwvlok,spider web/cobweb|spinnenweb,pancake|pannenkoek,sunflower|zonnebloem',
  };
  /** [{ en: ['plane', 'airplane'], nl: ['vliegtuig'] }, ...] */
  const parse = (s) => s.split(',').map((e) => { const [en, nl] = e.split('|'); return { en: en.split('/'), nl: (nl || en).split('/') }; });
  const W = { easy: parse(RAW.easy), hard: parse(RAW.hard) };
  const LANG = NL ? 'nl' : 'en';
  /** The word as shown in a language (default: the app language). */
  const say = (w, l) => w[l === 'nl' || l === 'en' ? l : LANG][0];
  const pool = (lvl) => (lvl === 'easy' ? W.easy : lvl === 'hard' ? W.hard : W.easy.concat(W.hard));

  /* ---------- drawing ---------- */
  const CW = 1000, CH = 750;
  const PAPER = '#FFFDF7';
  const COLORS = ['#231F2A', '#D6453D', '#EE8E33', '#F2C641', '#4E9F5E', '#3A78C9', '#7B5CC8', '#8B5A2B'];
  const CNAMES = [T('Black', 'Zwart'), T('Red', 'Rood'), T('Orange', 'Oranje'), T('Yellow', 'Geel'), T('Green', 'Groen'), T('Blue', 'Blauw'), T('Purple', 'Paars'), T('Brown', 'Bruin')];
  const SIZES = [5, 12, 28];

  /** Lowercase, without accents, spaces or punctuation: 'Pinguïn ' → 'pinguin'. */
  const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  /** Exactly one letter off (changed, missing or extra). */
  function oneOff(a, b) {
    if (a === b || Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 3) return false;
    let i = 0, j = 0, diff = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) { i++; j++; continue; }
      if (++diff > 1) return false;
      if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
    }
    return diff + (a.length - i) + (b.length - j) === 1;
  }
  const mask = (w) => w.replace(/[^\s-]/g, '_');

  const css = `
  .dg { width: 100%; max-width: 640px; display: flex; flex-direction: column; align-items: center; gap: 10px; }
  .dg-board { width: 100%; display: flex; flex-direction: column; gap: 8px; align-items: center; }
  .dg-board .canvas-wrap { max-width: 640px; border: 2px solid var(--ill-ink); box-shadow: 0 4px 0 var(--ill-shadow); background: ${PAPER}; }
  [data-theme="dark"] .dg-board .canvas-wrap { box-shadow: 0 4px 0 rgba(0, 0, 0, .6); }
  .dg-board canvas { touch-action: none; cursor: crosshair; }
  .dg-board.ro canvas { cursor: default; }
  .dg-tools { display: flex; flex-direction: column; gap: 8px; justify-content: center; align-items: center; width: 100%; }
  .dg-board.ro .dg-tools { display: none; }
  .dg-sw { width: 28px; height: 28px; border-radius: 50%; border: 2px solid var(--line-2); padding: 0; cursor: pointer; flex: none; }
  .dg-sw.on { box-shadow: 0 0 0 2px var(--surface), 0 0 0 4px var(--ink); }
  .dg-tool { min-width: 36px; height: 34px; border-radius: 10px; border: 1px solid var(--line); background: var(--surface); color: var(--ink); display: inline-grid; place-items: center; cursor: pointer; padding: 0 8px; font: inherit; font-size: 13px; }
  .dg-tool.on { border-color: var(--ink); box-shadow: 0 0 0 1px var(--ink); }
  .dg-tool svg { width: 18px; height: 18px; }
  .dg-dot { border-radius: 50%; background: var(--ink); display: block; }
  .dg-sep { width: 1px; height: 24px; background: var(--line); }
  .dg-scores { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; width: 100%; }
  .dg-sc { display: flex; align-items: center; gap: 6px; padding: 5px 10px; border: 1px solid var(--line); border-radius: 99px; background: var(--surface); font-size: 13px; max-width: 100%; }
  .dg-sc b { font-variant-numeric: tabular-nums; }
  .dg-sc span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 120px; }
  .dg-sc.on { border-color: var(--ink); box-shadow: 0 0 0 1px var(--ink); }
  .dg-sc svg { width: 15px; height: 15px; flex: none; }
  .dg-row { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; align-items: center; }
  .dg-card { width: 100%; max-width: 440px; box-sizing: border-box; display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 18px; border: 1px solid var(--line); border-radius: var(--r); background: var(--surface); text-align: center; }
  .dg-card h3 { margin: 0; font-size: 19px; letter-spacing: -.02em; }
  .dg-card p { margin: 0; color: var(--muted); font-size: 14px; }
  .dg-card .av { font-size: 40px; line-height: 1; }
  .dg-words { display: flex; flex-direction: column; gap: 8px; width: 100%; }
  .dg-words .btn { justify-content: center; font-size: 17px; }
  .dg-pick { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; }
  .dg-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; width: 100%; }
  .dg-word { font-weight: 700; font-size: 18px; letter-spacing: .02em; min-width: 0; overflow-wrap: anywhere; }
  .dg-word small { font-weight: 500; font-size: 14px; color: var(--muted); }
  .dg-word.mask { letter-spacing: .28em; font-variant-numeric: tabular-nums; }
  .dg-secret { border: 1px dashed var(--line-2); border-radius: 10px; padding: 6px 12px; background: var(--surface); color: var(--muted); font: inherit; font-size: 14px; cursor: pointer; user-select: none; -webkit-user-select: none; touch-action: none; }
  .dg-secret.show { color: var(--ink); font-weight: 700; border-style: solid; }
  .dg-time { font-weight: 700; font-variant-numeric: tabular-nums; font-size: 18px; flex: none; }
  .dg-time.low { color: var(--accent); }
  .dg-bar { width: 100%; height: 6px; border-radius: 99px; background: var(--surface-3); overflow: hidden; }
  .dg-bar i { display: block; height: 100%; background: var(--ink); width: 100%; transition: width .25s linear; }
  .dg-guess { display: flex; gap: 8px; width: 100%; }
  .dg-guess input { flex: 1; min-width: 0; }
  .dg-log { width: 100%; max-height: 120px; overflow-y: auto; display: flex; flex-direction: column; gap: 3px; font-size: 14px; }
  .dg-log div { padding: 2px 8px; border-radius: 8px; }
  .dg-log .near { background: var(--surface-3); font-weight: 600; }
  .dg-log .ok { font-weight: 700; color: var(--ink); background: var(--surface-3); }
  .dg-modes { display: flex; flex-direction: column; gap: 10px; width: 100%; max-width: 440px; }
  /* the same mode cards as the board games' start screen (.tb-mode) */
  .dg-mode { display: flex; align-items: center; gap: 14px; width: 100%; padding: 14px 16px; border-radius: var(--r); border: 2px solid var(--edge); box-shadow: var(--toy, 0 3px 0 var(--edge)); background: var(--surface); cursor: pointer; text-align: left; font: inherit; color: var(--ink);
    transition: transform .14s var(--ease), box-shadow .14s var(--ease); }
  @media (hover: hover) { .dg-mode:hover { transform: translateY(-2px); box-shadow: var(--toy-up, 0 5px 0 var(--edge)); } }
  .dg-mode:active { transform: translateY(3px); box-shadow: none; }
  .dg-mode .ui-art { width: 46px; height: 46px; flex: none; }
  .dg-mode > div { flex: 1; min-width: 0; }
  .dg-mode b { display: block; font: 800 15.5px var(--round, inherit); }
  .dg-mode small { display: block; color: var(--muted); font-size: 13px; margin-top: 2px; }
  .dg-mode .chev { width: 18px; height: 18px; flex: none; color: var(--ink); stroke-width: 2.4; }
  `;

  const ART = '<rect x="1" y="1" width="46" height="46" rx="11" fill="#4E9F5E" stroke="#231F2A" stroke-width="2"/>' +
    '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)" stroke="none"/>' +
    '<ellipse cx="24" cy="40" rx="15" ry="2.6" fill="rgba(35,31,42,.24)" stroke="none"/>' +
    '<rect x="8" y="9" width="30" height="27" rx="3" fill="#FBF6EA" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/>' +
    '<path d="M13 28c3-7 6-9 8-5s4 3 6-3" fill="none" stroke="#D6453D" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<circle cx="30" cy="15" r="3" fill="#F2C641" stroke="#231F2A" stroke-width="1.5"/>' +
    '<g transform="rotate(40 34 30)"><rect x="31" y="17" width="6" height="20" rx="1.5" fill="#3A78C9" stroke="#231F2A" stroke-width="2"/><path d="M31 37l3 5 3-5z" fill="#F6EBD3" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/></g>';

  const ICON = {
    undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    eraser: '<path d="M7 20h13M4.5 14.5l9-9a2 2 0 0 1 2.8 0l3.2 3.2a2 2 0 0 1 0 2.8L12 19H8.5l-4-4a2 2 0 0 1 0-.5z"/>',
    pen: '<path d="M4 20l4-1L19 8l-3-3L5 16z"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.5-4 3-6 6.5-6s6 2 6.5 6"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14c2 .7 3.2 2.6 3.5 6"/>',
  };
  const ico = (k) => App.svg ? App.svg(ICON[k]) : null;

  /* ---------- the drawing board ---------- */
  function makeBoard(ctx, parent, opt) {
    const { h } = ctx;
    const wrap = h('div', { class: 'dg-board' });
    parent.appendChild(wrap);
    const cv = ctx.canvas(CW, CH, wrap);
    const g = cv.g;
    let strokes = [], drawing = false, col = 0, size = 1, erase = false, editable = false;
    let out = [], flushT = null;
    function flush() { flushT = null; if (!out.length) return; const ops = out; out = []; opt.onOps(ops); }
    function emit(op) {
      if (!opt.onOps) return;
      const last = out[out.length - 1];
      if (op[0] === 1 && last && last[0] === 1) last.push(op[1], op[2]); else out.push(op);
      if (!flushT) flushT = setTimeout(flush, 50);
    }
    ctx.cleanup(() => clearTimeout(flushT));
    const styleOf = (s) => ({ c: s.c < 0 ? PAPER : COLORS[s.c] || COLORS[0], w: (SIZES[s.s] || SIZES[1]) * (s.c < 0 ? 2 : 1) });
    function paint(s, from) {
      const st = styleOf(s), p = s.p;
      if (p.length === 2) { g.fillStyle = st.c; g.beginPath(); g.arc(p[0], p[1], st.w / 2, 0, Math.PI * 2); g.fill(); return; }
      g.strokeStyle = st.c; g.lineWidth = st.w; g.lineCap = 'round'; g.lineJoin = 'round';
      const i0 = Math.max(0, from - 2);
      g.beginPath(); g.moveTo(p[i0], p[i0 + 1]);
      for (let i = i0 + 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
      g.stroke();
    }
    function redraw() { g.fillStyle = PAPER; g.fillRect(0, 0, CW, CH); strokes.forEach((s) => paint(s, 0)); }
    const clampI = (v, max) => Math.max(0, Math.min(max, Math.round(+v || 0)));
    /** Applies drawing operations: [0, colour, size, x, y] start, [1, x, y, …] continue, [2] undo, [3] clear. */
    function apply(ops) {
      for (const op of ops || []) {
        if (!Array.isArray(op)) continue;
        if (op[0] === 0) {
          const s = { c: op[1] === -1 ? -1 : clampI(op[1], COLORS.length - 1), s: clampI(op[2], SIZES.length - 1), p: [clampI(op[3], CW), clampI(op[4], CH)] };
          strokes.push(s); paint(s, 0);
        } else if (op[0] === 1) {
          const s = strokes[strokes.length - 1];
          if (!s) continue;
          const from = s.p.length;
          for (let i = 1; i + 1 < op.length; i += 2) s.p.push(clampI(op[i], CW), clampI(op[i + 1], CH));
          paint(s, from);
        } else if (op[0] === 2) { strokes.pop(); redraw(); } else if (op[0] === 3) { strokes = []; redraw(); }
      }
    }
    const local = (op) => { apply([op]); emit(op); };
    const pos = (e) => { const p = cv.pt(e); return [clampI(p.x, CW), clampI(p.y, CH)]; };
    let lx = 0, ly = 0;
    ctx.on(cv.cv, 'pointerdown', (e) => {
      if (!editable) return;
      e.preventDefault();
      try { cv.cv.setPointerCapture(e.pointerId); } catch {}
      drawing = true;
      const [x, y] = pos(e); lx = x; ly = y;
      local([0, erase ? -1 : col, size, x, y]);
    });
    ctx.on(cv.cv, 'pointermove', (e) => {
      if (!drawing || !editable) return;
      const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
      for (const ev of evs.length ? evs : [e]) {
        const [x, y] = pos(ev);
        if (Math.abs(x - lx) + Math.abs(y - ly) < 4) continue;
        lx = x; ly = y;
        local([1, x, y]);
      }
    });
    const up = () => { drawing = false; };
    ctx.on(cv.cv, 'pointerup', up);
    ctx.on(cv.cv, 'pointercancel', up);

    // tools
    const tools = h('div', { class: 'dg-tools' });
    const sws = COLORS.map((c, i) => h('button', { class: 'dg-sw' + (i === col ? ' on' : ''), type: 'button', 'aria-label': CNAMES[i], style: { background: c }, onclick: () => { col = i; erase = false; mark(); } }));
    const sz = SIZES.map((s, i) => h('button', { class: 'dg-tool' + (i === size ? ' on' : ''), type: 'button', 'aria-label': [T('Thin', 'Dun'), T('Medium', 'Middel'), T('Thick', 'Dik')][i], onclick: () => { size = i; mark(); } },
      h('i', { class: 'dg-dot', style: { width: [5, 9, 15][i] + 'px', height: [5, 9, 15][i] + 'px' } })));
    const er = h('button', { class: 'dg-tool', type: 'button', 'aria-label': T('Eraser', 'Gum'), onclick: () => { erase = !erase; mark(); } }, ico('eraser'));
    const undo = h('button', { class: 'dg-tool', type: 'button', 'aria-label': T('Undo', 'Ongedaan maken'), onclick: () => { if (strokes.length) local([2]); } }, ico('undo'));
    const clr = h('button', { class: 'dg-tool', type: 'button', 'aria-label': T('Clear', 'Wissen'), onclick: () => { if (strokes.length) local([3]); } }, ico('trash'));
    function mark() {
      sws.forEach((b, i) => b.classList.toggle('on', !erase && i === col));
      sz.forEach((b, i) => b.classList.toggle('on', i === size));
      er.classList.toggle('on', erase);
    }
    tools.append(h('div', { class: 'dg-row' }, ...sws), h('div', { class: 'dg-row' }, ...sz, h('span', { class: 'dg-sep' }), er, undo, clr));
    wrap.appendChild(tools);
    redraw();
    const board = {
      el: wrap,
      apply,
      reset() { strokes = []; drawing = false; redraw(); },
      setEditable(b) { editable = !!b; if (!b) drawing = false; wrap.classList.toggle('ro', !editable); },
      get ink() { return strokes.length; },
    };
    board.setEditable(!!opt.editable);
    return board;
  }

  /** Clock for a drawing turn: onTick(left, frac), onEnd(). Can be paused. */
  function clock(ctx, total, onTick, onEnd) {
    let left = total * 1000, last = performance.now(), running = true, done = false;
    const id = ctx.interval(() => {
      if (done) return;
      const now = performance.now();
      if (running) left -= now - last;
      last = now;
      if (left <= 0) { left = 0; done = true; clearInterval(id); onTick(0, 0); onEnd(); return; }
      onTick(Math.ceil(left / 1000), left / (total * 1000));
    }, 200);
    onTick(total, 1);
    return {
      pause() { running = false; },
      resume() { last = performance.now(); running = true; },
      stop() { done = true; clearInterval(id); },
      get left() { return Math.max(0, left / 1000); },
    };
  }
  /** Points for the guesser: 30 to 100, more when it's quicker. Drawer: 40 when someone gets it. */
  const guessPts = (left, total, base = 30, quick = 70) => base + Math.round((quick * left) / total / 5) * 5;
  const DRAWER_PTS = 40;
  /* Sandbox values (docs/game-contract.md): only for playing together on one device (two devices always get the
     defaults, so both keep the same score). Read when they are used, so a change counts from the next word on. */
  const TUNE = [
    { key: 'choices', name: T('Words to choose from', 'Woorden om uit te kiezen'), min: 1, max: 6, step: 1, def: 3 },
    { key: 'base', name: T('Points for guessing', 'Punten voor raden'), desc: T('What a correct guess is always worth.', 'Wat goed raden altijd oplevert.'), min: 0, max: 100, step: 5, def: 30 },
    { key: 'quick', name: T('Speed bonus', 'Snelheidsbonus'), desc: T('Extra for guessing quickly: all of it straight away, nothing at the end.', 'Extra voor snel raden: alles meteen, niets aan het eind.'), min: 0, max: 200, step: 5, def: 70 },
    { key: 'drawer', name: T('Points for the drawer', 'Punten voor de tekenaar'), desc: T('When someone guesses the drawing.', 'Als iemand de tekening raadt.'), min: 0, max: 100, step: 5, def: DRAWER_PTS },
  ];

  /* ---------- Make: a word list of your own (js/core/creator.js) ----------
     The check is 'valid': the words are the creation. The editor: add, paste a list (one per line), edit, reorder, remove. */
  const MKW_CTRL = (s) => App.creator.badChars(s);
  const mkwClean = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  const mkwKey = (s) => mkwClean(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  /** What is wrong with one word ('' = fine); cfg: { len, re, reMsg }. */
  function wordProblem(w, cfg) {
    if (typeof w !== 'string') return T('Damaged entry.', 'Beschadigd item.');
    const c = mkwClean(w);
    if (c.length < 2) return T('At least 2 characters.', 'Minstens 2 tekens.');
    if (c.length > cfg.len) return T(`At most ${cfg.len} characters.`, `Maximaal ${cfg.len} tekens.`);
    if (MKW_CTRL(w) || !cfg.re.test(c)) return cfg.reMsg();
    return '';
  }
  /** Rule errors for a whole list; cfg: { min, max, len, re, reMsg }. */
  function wordsErrors(words, cfg) {
    if (!Array.isArray(words)) return [T('This list is damaged.', 'Deze lijst is beschadigd.')];
    const e = [];
    if (words.length < cfg.min) e.push(T(`Add at least ${cfg.min} words (${words.length} now).`, `Voeg minstens ${cfg.min} woorden toe (nu ${words.length}).`));
    if (words.length > cfg.max) e.push(T(`Use at most ${cfg.max} words.`, `Gebruik maximaal ${cfg.max} woorden.`));
    const bad = [];
    words.slice(0, cfg.max + 1).forEach((w, i) => { if (wordProblem(w, cfg)) bad.push(i + 1); });
    if (bad.length) e.push(T('Check word ' + bad.slice(0, 5).join(', ') + (bad.length > 5 ? '…' : '') + '.', 'Kijk woord ' + bad.slice(0, 5).join(', ') + (bad.length > 5 ? '…' : '') + ' na.'));
    else {
      const keys = words.map(mkwKey), dup = keys.findIndex((k, i) => keys.indexOf(k) !== i);
      if (dup >= 0) e.push(T(`"${mkwClean(words[dup])}" is in the list twice.`, `"${mkwClean(words[dup])}" staat twee keer in de lijst.`));
    }
    return e;
  }
  /** The list editor; cfg: { min, max, len, re, reMsg, cls, placeholder, note, top?(el) }. Edits ed.data.words. */
  function wordsEditor(root, ed, cfg) {
    const { h } = ed;
    const d = ed.data;
    if (!Array.isArray(d.words)) d.words = [];
    const P = cfg.cls;
    const list = h('ol', { class: P + '-list' });
    const count = h('p', { class: P + '-count', 'aria-live': 'polite' });
    const keys = () => d.words.map(mkwKey);
    const changed = () => {
      ed.change();
      const n = d.words.length;
      count.textContent = T(`${n} ${n === 1 ? 'word' : 'words'} · at least ${cfg.min}, at most ${cfg.max}`, `${n} ${n === 1 ? 'woord' : 'woorden'} · minstens ${cfg.min}, hoogstens ${cfg.max}`);
      count.classList.toggle('bad', n < cfg.min || n > cfg.max);
    };
    const problem = (i) => {
      const p = wordProblem(d.words[i], cfg);
      if (p) return p;
      const k = keys(), me = mkwKey(d.words[i]);
      return k.indexOf(me) !== i ? T('Already in the list.', 'Staat al in de lijst.') : App.creator.rude(d.words[i]) ? T('This word is not allowed.', 'Dit woord mag niet.') : '';
    };
    function row(w, i) {
      const msg = h('small', { class: P + '-err', 'aria-live': 'polite' });
      const inp = h('input', { class: 'input', value: w, maxlength: cfg.len + 4, 'aria-label': T('Word ', 'Woord ') + (i + 1),
        oninput: () => { d.words[i] = inp.value.replace(/[\t\r\n]+/g, ' '); show(); changed(); },
        onchange: () => { d.words[i] = mkwClean(inp.value); inp.value = d.words[i]; marks(); changed(); },
        onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); addIn.focus(); } } });
      const li = h('li', { class: P + '-row' },
        h('span', { class: P + '-n' }, String(i + 1)), inp,
        h('button', { type: 'button', class: 'icon-btn ' + P + '-up', disabled: i === 0, 'aria-label': T('Move up', 'Omhoog'), onclick: () => move(i, i - 1) }, App.icon('chevD')),
        h('button', { type: 'button', class: 'icon-btn', disabled: i === d.words.length - 1, 'aria-label': T('Move down', 'Omlaag'), onclick: () => move(i, i + 1) }, App.icon('chevD')),
        h('button', { type: 'button', class: 'icon-btn', 'aria-label': T('Remove ', 'Verwijder ') + (w || T('word', 'woord')), onclick: () => { d.words.splice(i, 1); changed(); render(); } }, App.icon('x')),
        msg);
      function show() { const p = problem(i); msg.textContent = p; li.classList.toggle('bad', !!p); }
      li.show = show;
      show();
      return li;
    }
    /** Duplicates depend on the other rows: refresh every row's message. */
    function marks() { Array.from(list.children).forEach((li) => li.show && li.show()); }
    function move(i, to) {
      if (to < 0 || to >= d.words.length) return;
      const [w] = d.words.splice(i, 1); d.words.splice(to, 0, w);
      changed(); render();
      const btn = list.children[to] && list.children[to].querySelectorAll('.icon-btn')[to < i ? 0 : 1];
      if (btn && !btn.disabled) btn.focus();
    }
    function render() {
      list.replaceChildren(...d.words.map(row));
      empty.hidden = d.words.length > 0;
    }
    /** Add words (from the box or a pasted list); returns how many were added. */
    function addWords(raw) {
      const have = new Set(keys());
      let added = 0, skipped = 0;
      raw.map(mkwClean).filter(Boolean).forEach((w) => {
        if (d.words.length >= cfg.max || have.has(mkwKey(w))) { skipped++; return; }
        d.words.push(w.slice(0, cfg.len + 4)); have.add(mkwKey(w)); added++;
      });
      if (added) { changed(); render(); }
      if (skipped) App.toast(T(skipped + ' skipped (already in the list, or the list is full)', skipped + ' overgeslagen (staat er al, of de lijst is vol)'));
      return added;
    }
    const addIn = h('input', { class: 'input', maxlength: cfg.len + 4, placeholder: cfg.placeholder, 'aria-label': T('New word', 'Nieuw woord'),
      onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); addOne(); } } });
    function addOne() {
      const v = addIn.value;
      if (!mkwClean(v)) return;
      // a pasted list in the single box also works
      if (addWords(v.split(/[\n;,]+/)) || !mkwClean(v)) addIn.value = '';
      addIn.focus();
      list.lastElementChild && list.lastElementChild.scrollIntoView({ block: 'nearest' });
    }
    function paste() {
      App.modal((close) => {
        const ta = h('textarea', { class: 'input ' + P + '-paste', rows: 8, placeholder: cfg.pasteHint });
        return [h('h2', null, T('Paste a list', 'Lijst plakken')),
          h('p', { class: 'sub' }, T('One word per line (or separated by commas). Words that are already in the list are skipped.', 'Eén woord per regel (of gescheiden door komma’s). Woorden die er al in staan worden overgeslagen.')),
          ta,
          h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: close }, T('Cancel', 'Annuleren')),
            h('button', { class: 'btn primary', onclick: () => {
              const n = addWords(ta.value.split(/[\n;,]+/));
              close();
              App.toast(T(n + ' added', n + ' toegevoegd'));
            } }, T('Add', 'Toevoegen')))];
      }, { wide: true });
    }
    function clearAll() {
      if (!d.words.length) return;
      App.modal((close) => [h('h2', null, T('Remove all words?', 'Alle woorden weghalen?')),
        h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: close }, T('Cancel', 'Annuleren')),
          h('button', { class: 'btn danger', onclick: () => { d.words.length = 0; changed(); render(); close(); } }, T('Remove all', 'Alles weghalen')))]);
    }
    const empty = h('p', { class: 'mk-hint ' + P + '-empty' }, T('No words yet. Type one above, or paste a whole list.', 'Nog geen woorden. Typ er hierboven een, of plak een hele lijst.'));
    const wrap = h('div', { class: P });
    if (cfg.top) cfg.top(wrap);
    wrap.append(ed.panel(T('Words', 'Woorden'),
      count,
      ed.hint(cfg.note),
      h('div', { class: P + '-add' }, addIn, ed.btn(T('Add', 'Toevoegen'), addOne, 'primary', 'plus')),
      ed.tools(ed.btn(T('Paste list', 'Lijst plakken'), paste, '', 'copy'), ed.btn(T('Sort A–Z', 'Sorteer A–Z'), () => { d.words.sort((a, b) => mkwKey(a).localeCompare(mkwKey(b))); changed(); render(); }), ed.btn(T('Remove all', 'Alles weghalen'), clearAll, 'ghost', 'erase')),
      empty, list));
    root.append(wrap);
    render();
    changed();
  }
  const wordsCss = (P) => `
    .${P} { display: flex; flex-direction: column; gap: 14px; width: 100%; max-width: 620px; margin: 0 auto; }
    .${P}-add { display: flex; gap: 8px; }
    .${P}-add .input { min-width: 0; }
    .${P}-add .btn { flex: none; }
    @container (max-width: 399px) { .${P} .mk-tools > .btn.ghost { grid-column: 1 / -1; } }
    @container (max-width: 340px) {
      .${P}-add { flex-wrap: wrap; }
      .${P}-add .input { flex-basis: 100%; }
      .${P}-add .btn { flex: 1; justify-content: center; }
    }
    .${P}-count { margin: 0; font: 850 15px var(--round); color: var(--ink); font-variant-numeric: tabular-nums; }
    .${P}-count.bad { color: var(--bad); }
    .${P}-empty { padding: 14px; border: 2px dashed var(--line); border-radius: var(--r-sm, 10px); text-align: center; }
    .${P}-empty[hidden] { display: none; }
    .${P}-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
    .${P}-list:empty { display: none; }
    .${P}-row { display: grid; grid-template-columns: 28px minmax(0, 1fr) 34px 34px 34px; align-items: center; gap: 4px; }
    .${P}-row .input { height: 40px; }
    .${P}-row.bad .input { border-color: var(--bad); }
    .${P}-row .icon-btn { width: 34px; height: 34px; }
    .${P}-row .icon-btn:disabled { opacity: .3; }
    .${P}-up svg { transform: rotate(180deg); }
    .${P}-n { font: 800 12.5px var(--round); color: var(--muted); text-align: right; padding-right: 4px; font-variant-numeric: tabular-nums; }
    .${P}-err { grid-column: 2 / -1; color: var(--bad); font-size: 12.5px; }
    .${P}-err:empty { display: none; }
    .${P}-paste { height: auto; padding: 10px 12px; resize: vertical; font-size: 14px; margin: 10px 0; }
  `;

  /* Draw & Guess: data { v: 1, words: [9 to 300 words] }; the drawer picks one of three each turn. */
  const DGM = { min: 9, max: 300, len: 24, cls: 'dg-mk',
    re: /^[\p{L}\p{N}][\p{L}\p{M}\p{N}'’ -]*$/u,
    reMsg: () => T('Only letters, digits, spaces, hyphens and apostrophes.', 'Alleen letters, cijfers, spaties, streepjes en apostrofs.'),
    placeholder: T('Something to draw, e.g. Grandma’s bike', 'Iets om te tekenen, bijv. Oma’s fiets'),
    pasteHint: T('Birthday cake\nOur dog\nCamping', 'Verjaardagstaart\nOnze hond\nKamperen'),
    note: T('Things to draw. The drawer picks one of three each turn, so at least 9. Things you can see work best.', 'Dingen om te tekenen. De tekenaar kiest er elke beurt één uit drie, dus minstens 9. Dingen die je kunt zien werken het best.') };
  const validateWords = (d) => (!d || typeof d !== 'object' ? [T('This list is damaged.', 'Deze lijst is beschadigd.')] : wordsErrors(d.words, DGM));
  const CREATE = {
    check: 'valid',
    blank: () => ({ v: 1, words: [] }),
    editor: (root, ed) => wordsEditor(root, ed, DGM),
    validate: validateWords,
    texts: (d) => (Array.isArray(d.words) ? d.words : []).filter((w) => typeof w === 'string'),
    summary: (d) => { const n = Array.isArray(d.words) ? d.words.length : 0; return T(n + (n === 1 ? ' word' : ' words'), n + (n === 1 ? ' woord' : ' woorden')); },
    // a sheet of paper with a scribble and a pencil: none of the words
    thumb: () => '<rect x="4" y="6" width="40" height="34" rx="4" fill="#FFFDF7" stroke="#231F2A" stroke-width="1.6"/>'
      + '<path d="M10 30c4-10 8-12 10-6s5 6 8-2 6-8 9-3" fill="none" stroke="#3A78C9" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'
      + '<path d="M28 42l3-1 12-12-2-2-12 12z" fill="#F2C641" stroke="#231F2A" stroke-width="1.4" stroke-linejoin="round"/>',
    css: wordsCss('dg-mk'),
  };

  App.register({
    id: 'draw-guess',
    by: 'IAMichan', added: '2026-12-07',
    changes: [{ by: 'IAMichan', date: '2026-12-08', what: T('Make your own sets in the editor and share them in the gallery.', 'Maak je eigen sets in de editor en deel ze in de galerij.') },
      { by: 'IAMichan', date: '2026-12-09', what: T('Sandbox: play with the words to choose from and the points, together on one device.', 'Zandbak: speel met de woorden om uit te kiezen en de punten, samen op één toestel.') }, { by: 'IAMichan', date: '2026-12-12', what: T('A tie at the top is a draw.', 'Gelijk bovenaan is gelijkspel.') }],
    tune: TUNE,
    name: T('Draw & Guess', 'Teken & Raad'),
    cat: 'words',
    surprise: false, // needs at least two players: not for 'Surprise me'
    desc: T('One draws, the others guess. Around one device or on two.', 'Eén tekent, de rest raadt. Rond één toestel of op twee.'),
    icon: '<path d="M4 20l4-1L19 8l-3-3L5 16z"/><path d="M14 7l3 3"/>',
    art: ART,
    tags: 'draw drawing guess pictionary party sketch tekenen raden skribbl gartic tekenspel',
    badge: T('New', 'Nieuw'),
    players: { min: 2, max: 8 },
    setup: true,
    async: false,
    help: T(`<p>One player draws a word, the others try to guess it.</p>
      <ul><li><b>On one device</b> (2 to 8 players): pass the device to the drawer, who picks one of three words and draws it. Everyone else guesses out loud. Tap who got it first.</li>
      <li><b>On two devices</b> (Nearby or Online): you take turns drawing; the other types guesses. One letter off? You'll see you're close. Is the other device set to another language? Each of you sees the word in your own language, and a guess counts in either.</li>
      <li>A quick guess earns up to 100 points, the drawer gets ${DRAWER_PTS} when the word is guessed. Most points after all rounds wins.</li>
      <li>No letters or numbers in your drawing!</li></ul>`,
    `<p>Eén speler tekent een woord, de anderen proberen het te raden.</p>
      <ul><li><b>Op één toestel</b> (2 tot 8 spelers): geef het toestel aan de tekenaar, die één van drie woorden kiest en tekent. De rest raadt hardop. Tik aan wie het als eerste had.</li>
      <li><b>Op twee toestellen</b> (Dichtbij of Online): jullie tekenen om de beurt; de ander typt wat het is. Eén letter fout? Dan zie je dat je dichtbij bent. Staat het andere toestel in een andere taal? Dan zien jullie het woord allebei in je eigen taal, en telt een gok in beide talen.</li>
      <li>Snel geraden levert tot 100 punten op, de tekenaar krijgt er ${DRAWER_PTS} als het woord geraden wordt. Wie na alle rondes de meeste punten heeft, wint.</li>
      <li>Geen letters of cijfers tekenen!</li></ul>`),
    controls: [
      { keys: ['Arrows', 'Tab'], pad: 'dpad', do: T('Move between buttons', 'Tussen knoppen bewegen') },
      { keys: 'Enter', pad: 'A', touch: T('Tap one of the three words', 'Tik op een van de drie woorden'), do: T('Choose a word to draw', 'Kies een woord om te tekenen') },
      { touch: T('Draw with your finger', 'Teken met je vinger'), do: T('Draw the word', 'Het woord tekenen') },
      { keys: 'Enter', pad: 'A', touch: T('Tap Someone guessed it!', 'Tik op Iemand heeft het!'), do: T('Stop the clock when the word is guessed', 'De klok stoppen als het woord geraden is') },
      { keys: 'Enter', pad: 'A', touch: T('Tap who got it first', 'Tik op wie het als eerste had'), do: T('Give the points to the guesser', 'De punten aan de rader geven') },
      { keys: 'Enter', touch: T('Type a guess, then Guess', 'Typ een gok, dan op Raad'), do: T('Guess the word on two devices', 'Het woord raden op twee toestellen') },
    ],
    css,
    create: CREATE,

    mount(root, ctx) {
      const { h } = ctx;
      // Make: a word list someone made themselves (ctx.custom); a damaged one (a hand-made link) is refused
      const custom = ctx.custom ? (validateWords(ctx.custom).length ? false : ctx.custom) : null;
      if (custom === false) { root.append(ctx.placeholder({ big: true, alert: true, art: 'x', text: T('This word list is damaged and cannot be played.', 'Deze woordenlijst is beschadigd en kan niet gespeeld worden.') })); return; }
      // your own words count in every language: the same word for 'en' and 'nl'
      const own = custom ? custom.words.map((w) => { const c = mkwClean(w); return { en: [c], nl: [c] }; }) : null;
      const words = (lvl) => own || pool(lvl);
      const app = h('div', { class: 'dg' });
      root.appendChild(app);
      const ROUNDS = [[1, T('1 round', '1 ronde')], [2, T('2 rounds', '2 rondes')], [3, T('3 rounds', '3 rondes')]];
      const TIMES = [[60, '60 s'], [80, '80 s'], [120, '120 s']];
      const LEVELS = [['easy', T('Easy words', 'Makkelijke woorden')], ['mixed', T('Mixed words', 'Gemengde woorden')], ['hard', T('Hard words', 'Moeilijke woorden')]];
      // your own list: no word level, and rounds and time are a preference (session options are locked for a creation)
      const opt = (k, d) => (custom ? ctx.setting(k, d) : ctx.option(k, d));
      const optRow = (again) => custom
        ? h('div', { class: 'g-row setup-opts' },
          ctx.choice(ROUNDS, +opt('rounds', 2), (v) => { ctx.setSetting('rounds', +v); if (again) again(); }, 'rounds'),
          ctx.choice(TIMES, +opt('time', 80), (v) => { ctx.setSetting('time', +v); if (again) again(); }, 'time'))
        : h('div', { class: 'g-row setup-opts' }, ctx.optionSeg('rounds', ROUNDS, 2), ctx.optionSeg('time', TIMES, 80), ctx.optionSeg('level', LEVELS, 'mixed'));
      const clear = () => { app.textContent = ''; };

      if (ctx.net) return network();
      if (ctx.mode === 'local' && ctx.players && ctx.players.length >= 2) return party(ctx.players);
      return start();

      /* ---------- solo: choose ---------- */
      function start() {
        clear();
        app.append(
          h('div', { class: 'dg-modes' },
            h('button', { class: 'dg-mode', type: 'button', onclick: () => App.shell.pickPlayers(ctx.game, (pl) => party(pl)) },
              App.shell.art('friends'), h('div', null, h('b', null, T('Play together', 'Samen spelen')), h('small', null, T('2 to 8 players, pass one device around', '2 tot 8 spelers, geef één toestel door'))), App.icon('arrowR', 'chev')),
            h('button', { class: 'dg-mode', type: 'button', onclick: sketchpad },
              App.shell.art('pencil', null, 'var(--c-puzzle)'), h('div', null, h('b', null, T('Sketchpad', 'Tekenblok')), h('small', null, T('Just draw, to practise', 'Gewoon tekenen, om te oefenen'))), App.icon('arrowR', 'chev'))),
          custom ? h('p', { class: 'g-msg' }, h('b', null, (ctx.session.creation && ctx.session.creation.title) || T('Your own words', 'Eigen woorden')), ' · ' + T(own.length + ' words', own.length + ' woorden'))
            : h('p', { class: 'g-msg' }, T('Two devices? Open Draw & Guess via Nearby or Online.', 'Twee toestellen? Open Teken & Raad via Dichtbij of Online.')));
      }

      function sketchpad() {
        clear();
        let word = null;
        const wEl = h('div', { class: 'dg-word' });
        const next = () => { word = ctx.pick(words('mixed')); wEl.textContent = T('Try: ', 'Probeer: ') + say(word); };
        app.append(h('div', { class: 'dg-head' }, wEl, ctx.btn(T('Other word', 'Ander woord'), next)));
        const b = makeBoard(ctx, app, { editable: true });
        next();
        app.append(h('div', { class: 'g-row' }, ctx.btn(T('Back', 'Terug'), start), ctx.btn(T('New sheet', 'Nieuw vel'), () => b.reset())));
      }

      /* ---------- one device: pass it around ---------- */
      function party(players0) {
        const players = players0.map((p) => ({ name: p.name, avatar: p.avatar || '🙂' }));
        const N = players.length;
        const R = +opt('rounds', 2), TIME = +opt('time', 80), LVL = custom ? 'mixed' : ctx.option('level', 'mixed');
        const total = N * R;
        const pts = players.map(() => 0), drew = players.map(() => 0), got = players.map(() => 0);
        const used = new Set();
        let turn = 0;
        const scores = h('div', { class: 'dg-scores' });
        const stage = h('div', { class: 'dg', style: { gap: '10px' } });
        clear();
        const opts = optRow(() => party(players0));
        app.append(opts, scores, stage);
        const drawer = () => turn % N;
        function renderScores() {
          scores.textContent = '';
          players.forEach((p, i) => scores.appendChild(h('div', { class: 'dg-sc' + (i === drawer() ? ' on' : '') }, i === drawer() ? ico('pen') : null, App.profile.who(p), h('b', null, pts[i]))));
        }
        function handoff() {
          renderScores();
          stage.textContent = '';
          const p = players[drawer()];
          stage.appendChild(h('div', { class: 'dg-card' },
            h('p', null, T('Round ', 'Ronde ') + (Math.floor(turn / N) + 1) + T(' of ', ' van ') + R),
            h('div', { class: 'av' }, App.profile.avatar(p.avatar, 56)),
            h('h3', null, T('Pass the device to ', 'Geef het toestel aan ') + p.name),
            h('p', null, T("The rest: don't peek at the screen yet.", 'De rest: nog niet op het scherm kijken.')),
            h('button', { class: 'btn primary block', onclick: choose }, T("I'm " + p.name + ', show my words', 'Ik ben ' + p.name + ', toon mijn woorden'))));
        }
        function choose() {
          if (opts.parentNode) opts.remove();
          const nc = ctx.tune('choices');
          let list = words(LVL).filter((w) => !used.has(w));
          if (list.length < nc) { used.clear(); list = words(LVL).slice(); } // a short list of your own: start over
          const choices = [];
          while (choices.length < nc && list.length) choices.push(list.splice(ctx.rand(list.length), 1)[0]);
          stage.textContent = '';
          stage.appendChild(h('div', { class: 'dg-card' },
            h('h3', null, T('Pick a word to draw', 'Kies een woord om te tekenen')),
            h('div', { class: 'dg-words' }, choices.map((w) => h('button', { class: 'btn', onclick: () => { used.add(w); draw(say(w)); } }, say(w))))));
        }
        function draw(word) {
          stage.textContent = '';
          const secret = h('button', { class: 'dg-secret', type: 'button' }, T('Hold to see the word', 'Houd vast voor het woord'));
          const show = (on) => { secret.classList.toggle('show', on); secret.textContent = on ? word : T('Hold to see the word', 'Houd vast voor het woord'); };
          secret.addEventListener('pointerdown', (e) => { e.preventDefault(); show(true); });
          ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => secret.addEventListener(ev, () => show(false)));
          const time = h('div', { class: 'dg-time' });
          const fill = h('i');
          stage.append(h('div', { class: 'dg-head' }, secret, time), h('div', { class: 'dg-bar' }, fill));
          const board = makeBoard(ctx, stage, { editable: true });
          const guessed = h('button', { class: 'btn primary', onclick: () => { clk.pause(); board.setEditable(false); who(false); } }, T('Someone guessed it!', 'Iemand heeft het!'));
          const actions = h('div', { class: 'g-row' }, guessed);
          stage.appendChild(actions);
          const clk = clock(ctx, TIME, (left, frac) => { time.textContent = left + ' s'; time.classList.toggle('low', left <= 10); fill.style.width = frac * 100 + '%'; }, () => { board.setEditable(false); ctx.sfx.bad(); who(true); });
          function who(timeUp) {
            actions.textContent = '';
            const panel = h('div', { class: 'dg-card' },
              h('h3', null, timeUp ? T("Time's up!", 'De tijd is om!') : T('Who guessed it?', 'Wie had het?')),
              h('p', null, T('The word was ', 'Het woord was ') + '«' + word + '»'),
              h('div', { class: 'dg-pick' }, players.map((p, i) => (i === drawer() ? null : h('button', { class: 'btn', onclick: () => award(i) }, App.profile.who(p))))),
              h('div', { class: 'g-row' },
                h('button', { class: 'btn ghost', onclick: () => award(-1) }, T('Nobody', 'Niemand')),
                timeUp ? null : h('button', { class: 'btn ghost', onclick: () => { panel.remove(); actions.appendChild(guessed); board.setEditable(true); clk.resume(); } }, T('Keep drawing', 'Verder tekenen'))));
            actions.appendChild(panel);
          }
          function award(i) {
            clk.stop();
            const d = drawer();
            drew[d]++;
            if (i >= 0) {
              const g = guessPts(clk.left, TIME, ctx.tune('base'), ctx.tune('quick')), dp = ctx.tune('drawer');
              pts[i] += g; pts[d] += dp; got[i]++;
              ctx.sfx.good();
              ctx.toast(players[i].name + ' +' + g + ' · ' + players[d].name + ' +' + dp);
            } else ctx.sfx.tap();
            turn++;
            if (turn >= total) return end();
            handoff();
          }
        }
        function end() {
          renderScores();
          const order = players.map((_, i) => i).sort((a, b) => pts[b] - pts[a] || a - b);
          const w = order[0];
          const tie = N > 1 && pts[order[1]] === pts[w];
          ctx.finish({
            win: true, winner: tie ? -1 : w, ranking: order, points: pts.slice(),
            data: { n: N, rounds: R },
            title: tie ? T('A tie at the top', 'Gedeelde eerste plaats') : T(players[w].name + ' wins', players[w].name + ' wint'),
            text: T(R + (R === 1 ? ' round' : ' rounds') + ' with ' + N + ' players.', R + (R === 1 ? ' ronde' : ' rondes') + ' met ' + N + ' spelers.'),
            stats: order.map((i) => [players[i].name, pts[i] + T(' points', ' punten')]),
          });
        }
        handoff();
      }

      /* ---------- two devices over ctx.net ---------- */
      function network() {
        const net = ctx.net, host = !!ctx.session.host;
        const me = host ? 0 : 1;
        const prof = App.profile.active();
        const names = [];
        names[me] = prof.name;
        names[1 - me] = ctx.session.opponent || T('Opponent', 'Tegenstander');
        let alive = true, phase = 'wait', o = null, seed = 0, turn = 0, total = 0;
        const sc = [0, 0];
        let word = null, clk = null, board = null, hinted = [];
        /* Each device sends its app language along ('hi' and 'go'). The guesser sees the word, its mask and the
           hints in their own language, and a guess counts in either language. An older peer sends none: then
           we assume it uses ours, as before. */
        let peerLang = LANG;
        const theirs = (w) => say(w, peerLang);
        ctx.cleanup(() => { alive = false; if (clk) clk.stop(); try { net.send({ t: 'bye' }); } catch {} });
        const send = (m) => { try { net.send(m); } catch {} };

        const scores = h('div', { class: 'dg-scores' });
        const head = h('div', { class: 'dg-head' });
        const fill = h('i');
        const bar = h('div', { class: 'dg-bar' }, fill);
        const status = h('p', { class: 'g-msg' });
        const boardBox = h('div', { style: { width: '100%' } });
        const log = h('div', { class: 'dg-log', 'aria-live': 'polite' });
        const input = h('input', { class: 'input', type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', maxlength: 40, placeholder: T('Type your guess', 'Typ je gok'), 'aria-label': T('Your guess', 'Jouw gok') });
        const form = h('form', { class: 'dg-guess', onsubmit: (e) => { e.preventDefault(); const w = input.value.trim(); if (!w || phase !== 'guess') return; input.value = ''; send({ t: 'g', w: w.slice(0, 40) }); } }, input, h('button', { class: 'btn primary', type: 'submit' }, T('Guess', 'Raad')));
        const extra = h('div', { class: 'dg', style: { gap: '8px' } });
        clear();
        app.append(scores, head, bar, status, boardBox, extra);
        board = makeBoard(ctx, boardBox, { editable: false, onOps: (ops) => send({ t: 'd', o: ops }) });
        bar.style.visibility = 'hidden';

        const drawerIdx = () => turn % 2;
        function renderScores() {
          scores.textContent = '';
          [0, 1].forEach((i) => scores.appendChild(h('div', { class: 'dg-sc' + (phase !== 'wait' && i === drawerIdx() ? ' on' : '') }, phase !== 'wait' && i === drawerIdx() ? ico('pen') : null, h('span', null, names[i]), h('b', null, sc[i]))));
        }
        const addLog = (text, cls) => { log.appendChild(h('div', { class: cls || '' }, text)); log.scrollTop = log.scrollHeight; };
        const setHead = (...kids) => { head.textContent = ''; head.append(...kids); };
        const tick = (timeEl) => (left, frac) => { timeEl.textContent = left + ' s'; timeEl.classList.toggle('low', left <= 10); fill.style.width = frac * 100 + '%'; };

        status.textContent = T('Connecting…', 'Verbinden…');
        renderScores();

        net.onMessage((m) => {
          if (!alive || !m || typeof m !== 'object') return;
          if (m.t === 'bye') return App.toast(names[1 - me] + T(' has left the game', ' heeft het spel verlaten'));
          if ((m.t === 'hi' || m.t === 'go') && (m.lang === 'en' || m.lang === 'nl')) peerLang = m.lang;
          if (m.t === 'hi') {
            if (phase !== 'wait') return;
            if (host) { seed = App.randomSeed(); o = { r: +ctx.option('rounds', 2), s: +ctx.option('time', 80), l: ctx.option('level', 'mixed') }; send({ t: 'go', seed, o, lang: LANG }); return begin(); }
            if (m.ask) send({ t: 'hi', ask: false, lang: LANG });
            return;
          }
          if (m.t === 'go' && !host && phase === 'wait') { seed = m.seed >>> 0; o = m.o || {}; return begin(); }
          if (phase === 'wait') return;
          const iDraw = drawerIdx() === me;
          if (m.t === 'ch' && !iDraw) { status.textContent = names[1 - me] + T(' is picking a word…', ' kiest een woord…'); return; }
          if (m.t === 'st' && !iDraw) return guessTurn(String(m.m || '').slice(0, 40));
          if (m.t === 'd' && !iDraw) return board.apply(m.o);
          if (m.t === 'h' && !iDraw && phase === 'guess') { hinted[m.i] = String(m.c || '').slice(0, 1); return showMask(); }
          if (m.t === 'g' && iDraw && phase === 'draw') return judge(String(m.w || '').slice(0, 40));
          if (m.t === 'gr' && !iDraw) return addLog(m.w + (m.r ? T(' · close!', ' · bijna!') : ''), m.r ? 'near' : '');
          if (m.t === 'end' && !iDraw && (phase === 'guess' || phase === 'pick')) { if (Array.isArray(m.sc)) { sc[0] = +m.sc[0] || 0; sc[1] = +m.sc[1] || 0; } return turnOver(String(m.w || ''), !!m.ok, m.p | 0); }
        });
        send({ t: 'hi', ask: true, lang: LANG });

        function begin() {
          total = Math.max(1, Math.min(3, +o.r || 2)) * 2;
          o.s = [60, 80, 120].includes(+o.s) ? +o.s : 80;
          turn = 0;
          nextTurn();
        }
        function nextTurn() {
          if (turn >= total) return end();
          word = null; hinted = []; log.textContent = ''; extra.textContent = '';
          board.reset(); board.setEditable(false); bar.style.visibility = 'hidden';
          phase = 'pick';
          renderScores();
          setHead(h('div', { class: 'g-msg' }, T('Turn ', 'Beurt ') + (turn + 1) + T(' of ', ' van ') + total));
          if (drawerIdx() !== me) { status.textContent = names[1 - me] + T(' is picking a word…', ' kiest een woord…'); return; }
          send({ t: 'ch' });
          status.textContent = T('Your turn to draw. Pick a word:', 'Jij tekent. Kies een woord:');
          const rng = App.makeRng((seed + turn * 7919) >>> 0);
          const list = rng.shuffle(pool(o.l).slice()).slice(0, 3);
          extra.appendChild(h('div', { class: 'dg-words' }, list.map((w) => h('button', { class: 'btn', onclick: () => drawTurn(w) }, say(w)))));
        }
        function drawTurn(entry) {
          word = entry; phase = 'draw'; extra.textContent = '';
          const w = theirs(entry); // the guesser's word: mask and hints follow their language
          send({ t: 'st', m: mask(w) });
          const time = h('div', { class: 'dg-time' });
          setHead(h('div', { class: 'dg-word' }, T('Draw: ', 'Teken: ') + say(entry), peerLang !== LANG ? h('small', null, ' · ' + names[1 - me] + ': ' + w) : null), time);
          status.textContent = T('Draw it! ', 'Teken maar! ') + names[1 - me] + T(' is guessing.', ' raadt mee.');
          bar.style.visibility = '';
          board.setEditable(true);
          extra.appendChild(log);
          const letters = [...w].map((c, i) => (/[\s-]/.test(c) ? -1 : i)).filter((i) => i >= 0);
          const order = App.makeRng((seed ^ (turn * 104729)) >>> 0).shuffle(letters.slice());
          let hints = 0;
          clk = clock(ctx, o.s, (left, frac) => {
            tick(time)(left, frac);
            // up to two letters as a hint, at half and at a quarter of the time (never the whole word)
            const want = (frac <= 0.5 ? 1 : 0) + (frac <= 0.25 ? 1 : 0);
            while (hints < want && hints < order.length - 1) { const i = order[hints++]; send({ t: 'h', i, c: w[i] }); }
          }, () => finishTurn(false, 0));
        }
        function judge(g) {
          // every answer in both languages counts, so 'apple' is right for 'appel'
          const a = norm(g), ok = word.en.concat(word.nl).map(norm);
          if (a && ok.includes(a)) {
            const p = guessPts(clk.left, o.s);
            sc[1 - me] += p; sc[me] += DRAWER_PTS;
            return finishTurn(true, p);
          }
          const close = ok.some((b) => oneOff(a, b));
          addLog(names[1 - me] + ': ' + g + (close ? T(' · close!', ' · bijna!') : ''), close ? 'near' : '');
          send({ t: 'gr', w: g, r: close ? 1 : 0 });
        }
        function finishTurn(ok, p) {
          if (clk) clk.stop();
          board.setEditable(false);
          send({ t: 'end', w: theirs(word), ok, p, sc });
          turnOver(say(word), ok, p);
        }
        function guessTurn(m) {
          phase = 'guess'; hinted = []; extra.textContent = '';
          word = m;
          const time = h('div', { class: 'dg-time' });
          setHead(h('div', { class: 'dg-word mask' }), time);
          showMask();
          status.textContent = T('What is ', 'Wat tekent ') + names[1 - me] + T(' drawing?', '?');
          bar.style.visibility = '';
          extra.append(form, log);
          clk = clock(ctx, o.s + 2, tick(time), () => {});
          if (!matchMedia('(pointer: coarse)').matches) input.focus();
        }
        function showMask() {
          const el = head.querySelector('.dg-word');
          if (el) el.textContent = [...word].map((c, i) => (hinted[i] ? hinted[i] : c)).join('');
        }
        function turnOver(w, ok, p) {
          if (clk) clk.stop();
          phase = 'over';
          const iDrew = drawerIdx() === me;
          extra.textContent = '';
          setHead(h('div', { class: 'dg-word' }, '«' + w + '»'));
          bar.style.visibility = 'hidden';
          if (ok) { ctx.sfx.good(); status.textContent = iDrew ? T(names[1 - me] + ' guessed it: +' + DRAWER_PTS + ' for you', names[1 - me] + ' heeft het: +' + DRAWER_PTS + ' voor jou') : T('Correct! +' + p, 'Goed! +' + p); } else { ctx.sfx.bad(); status.textContent = T("Time's up, nobody got it", 'Tijd is om, niet geraden'); }
          if (ok && !iDrew) addLog(w, 'ok');
          renderScores();
          ctx.timeout(() => { if (!alive) return; turn++; nextTurn(); }, 2600);
        }
        function end() {
          phase = 'over';
          const mine = sc[me], theirs = sc[1 - me];
          ctx.finish({
            win: mine > theirs,
            title: mine > theirs ? T('You win!', 'Je wint!') : mine < theirs ? names[1 - me] + T(' wins', ' wint') : T('Draw', 'Gelijkspel'),
            text: T('Draw & Guess on two devices.', 'Teken & Raad op twee toestellen.'),
            stats: [[names[me], mine + T(' points', ' punten')], [names[1 - me], theirs + T(' points', ' punten')]],
          });
        }
      }
    },
  });
  // for tests: the bilingual word list
  if (App.byId && App.byId['draw-guess']) App.byId['draw-guess']._dg = { W, say };
})();
