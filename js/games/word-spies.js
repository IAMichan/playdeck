/* Word Spies: a team word game for one device. Two teams, each with a handler who knows
   the secret key. The handler says one hint word and a number out loud; the team taps words
   on a 5×5 grid. Find all your agents first, and never touch the traitor.

   The board and the key both follow from the seed (App.makeRng), so a handler can open the key
   on their own phone: a QR code links to #/word-spies/key/<seed base36>.<lang>. The shell's router
   mounts the game for any #/word-spies/... route, and mount() reads that marker from location.hash,
   so no shell changes are needed. */
(function (App) {
  'use strict';
  const T = App.T;
  const RED = 'r', BLUE = 'b', NEUTRAL = 'n', TRAITOR = 'x';
  const COUNTS = [[RED, 9], [BLUE, 8], [NEUTRAL, 7], [TRAITOR, 1]];
  /* Sandbox values (docs/game-contract.md), for a round on one device. At most 11 + 11 + 3 = 25 cards, so the rest
     (bystanders) never goes below zero. Two devices (Duo) always play the normal rules. */
  const TUNE = [
    { key: 'red', name: T('Agents of the starting team', 'Agenten van het beginnende team'), desc: T('Which team starts is drawn each round.', 'Welk team begint wordt elke ronde geloot.'), min: 1, max: 11, step: 1, def: 9, restart: true },
    { key: 'blue', name: T('Agents of the other team', 'Agenten van het andere team'), min: 1, max: 11, step: 1, def: 8, restart: true },
    { key: 'traitors', name: T('Traitors', 'Verraders'), desc: T('Touch one and your team loses.', 'Tik je er een aan, dan verliest je team.'), min: 0, max: 3, step: 1, def: 1, restart: true },
    { key: 'extra', name: T('Extra guesses', 'Extra pogingen'), desc: T('Guesses on top of the number in the hint.', 'Pogingen bovenop het getal van de hint.'), min: 0, max: 3, step: 1, def: 1 },
  ];
  /** The card counts for a round: [[kind, n]], the bystanders fill up to 25. RED stands for the starting team here:
      makeBoard swaps the colours when Blue starts. */
  const countsOf = (r, b, x) => [[RED, r], [BLUE, b], [NEUTRAL, 25 - r - b - x], [TRAITOR, x]];
  const TEAM = {
    r: { name: T('Red', 'Rood'), team: T('Team Red', 'Team Rood'), color: '#D6453D' },
    b: { name: T('Blue', 'Blauw'), team: T('Team Blue', 'Team Blauw'), color: '#3A78C9' },
  };
  const other = (t) => (t === RED ? BLUE : RED);
  /** Which team starts follows from the seed (like the lights on a key card): that team has 9 agents. */
  const firstOf = (seed) => (App.makeRng((seed ^ 0x2545f491) >>> 0).int(2) ? BLUE : RED);
  /* Hint numbers: 1 to 9, 0 ("none of ours fit this word") and unlimited. 0 and unlimited both allow any number
     of guesses, but the team always has to make at least one. */
  const UNL = -1;
  const NUMS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0, UNL];
  const numText = (n) => (n === UNL ? '∞' : String(n));

  /* Concrete nouns, many with more than one meaning. Real content per language. */
  const WORDS = {
    en: `apple bank bark bat bear bell belt berry bill board bolt bond boot bottle bow box bridge brush buck bug button cap card carrot cast castle cell chair change chest chip circle clip club coach code cold comb copper cotton court crane crown cycle date deck diamond dice disc dog door draft dragon dress drill drop drum duck egg engine eye face fair fan field file fire fish flag flute fly fork fountain frog game gas ghost giant glass glove gold grass ground hammer hand head heart hole honey hook horn horse house ice iron jack jam jet joint key king kite knife knight lab lace ladder lamp lead leaf letter light lime line lion lock log mail march mark mask match mine mint mirror model moon mouse mouth nail needle net night note nut oil olive orange organ palm pan paper park pass pen pepper piano pig pin pipe pitch plane plate plot point pole pool port post pound press pupil queen rabbit racket ray ring robot rock roll root rose round ruler saddle salt scale school screen seal server shadow shark sheet shell ship shoe shop shot sink skate slip snake snow sock soldier soup space spell spider spike spine spot spring square stable staff stamp star stick stock storm straw stream string suit sun swing table tablet tag tail tank tap teacher tent thread tick tie time tooth torch tower track train trip trunk tube turkey van watch water wave web whale whip wind window wing witch wolf yard nurse pilot pirate ninja chef doctor judge agent bomb cloud comet planet rocket volcano island desert jungle river ocean beach bean cake candy cheese cookie lemon melon pie pizza tea coffee milk bread butter anchor arrow axe ball balloon band bar bed bird blade block bomb bowl brick bubble cable camp canal cannon chain cherry clock coat compass cook cross crow cup dart dart dog eagle fence flash frame fuel gate gear globe guitar hat helmet hood jar jewel kiwi lamb lap lens magnet maple medal mill moth needle nest oak opera owl paint parrot pearl penguin pilot plug pocket pump rail rain rope sail shield silk sky slide smoke spoon stage steam stone sugar sword tiger tire toast trap tree violin wall wheel wire`,
    nl: `appel bank bal bed beer bel berg bes blad blik bloem bok boom boor boot bord bout brief bril brug bus cel dak das deeg dek dijk dok dop doos draak draad duif duim ei eend ezel fles fluit fiets gans gat geest geit gras haak haan hak hamer hand hart haven heks hek hoed hond hoorn horloge huis ijs inkt jas jurk kaars kaart kam kameel kanon kap kasteel kat ketting kers kever kist klok knoop koe koffer kok kom koning kop kraan krant kreeft kroon kruis kurk kus lamp lat leeuw lepel letter lijm lijn lint lucht maan mand mast mes molen mond mug munt muis muur naald nagel net neus noot olie oog oor paal pad pak palm pan papier park pen peper piano pijl pijp piraat pit plaat plank pop post pot raam raket rat riem ring rok roos rots schaal schaap schip schoen schop sleutel slang sneeuw sok spin spiegel spijker staart stam ster stoel stok storm straal stroom tafel tak tand tank tas taart tent toren trein trap tuin uil vat veer vel vis vlag vleugel vlieg vonk vork vos vulkaan wagen wal want water web wiel wolf wolk worm zaag zak zand zee zegel zeil zon zout zwaan zwaard bloed cirkel dief dokter fee jager kapper leraar ninja piloot reus robot ridder spion soldaat agent bom komeet planeet eiland woestijn jungle rivier oceaan strand boon cake snoep kaas koek citroen meloen pizza thee koffie melk brood boter ui wortel tomaat banaan druif peer bijl bezem emmer gitaar trommel trompet viool ballon vlieger schommel glijbaan ladder kompas anker haai walvis dolfijn kikker slak egel konijn paard varken olifant giraf zebra tijger aap pinguin arend krab mossel schelp parel diamant goud zilver koper ijzer bal band beker blok bord bubbel dam deur doek drop duin gong hamer hek helm hok jacht kabel kamer kegel kist klap kolom kraag kuil lens magneet medaille nest orgel pauw pomp punt regen ruit schild schoot slot spoor stempel stof suiker teen tol tong trui veld vuur wacht wereld zaal`,
  };
  const listCache = {};
  const wordList = (lang) => listCache[lang] || (listCache[lang] = Array.from(new Set(WORDS[lang === 'nl' ? 'nl' : 'en'].split(/\s+/).filter(Boolean))));

  /** Board and key from a seed: the same seed and language give the same board everywhere.
      first: the starting team; when that is Blue, the colours swap so the starting team has the most agents. */
  function makeBoard(seed, lang, own, counts, first) {
    const rng = App.makeRng(seed >>> 0);
    const words = rng.shuffle((own || wordList(lang)).slice()).slice(0, 25);
    const key = [];
    (counts || COUNTS).forEach(([k, n]) => { for (let i = 0; i < n; i++) key.push(k); });
    const shuffled = rng.shuffle(key);
    return { words, key: first === BLUE ? shuffled.map((k) => (k === RED ? BLUE : k === BLUE ? RED : k)) : shuffled };
  }
  /** Duo: one board and two keys, laid out like a two-sided key card. Per key 9 agents and 3 traitors.
      3 agents are agents on both keys; of the 3 traitors one is a traitor on both keys, one is an agent on the
      other key and one is a bystander there. 15 agents to find in total. */
  const TURNS = 9;
  function makeDuo(seed, lang) {
    const rng = App.makeRng((seed ^ 0x5bd1e995) >>> 0);
    const words = rng.shuffle(wordList(lang).slice()).slice(0, 25);
    const idx = rng.shuffle(Array.from({ length: 25 }, (_, i) => i));
    const A = Array(25).fill(NEUTRAL), B = Array(25).fill(NEUTRAL);
    let p = 0;
    const take = (n, fn) => idx.slice(p, (p += n)).forEach(fn);
    take(3, (i) => { A[i] = 'a'; B[i] = 'a'; });
    take(1, (i) => { A[i] = TRAITOR; B[i] = TRAITOR; });
    take(1, (i) => { A[i] = TRAITOR; B[i] = 'a'; });
    take(1, (i) => { A[i] = 'a'; B[i] = TRAITOR; });
    take(1, (i) => { A[i] = TRAITOR; });
    take(1, (i) => { B[i] = TRAITOR; });
    take(5, (i) => { A[i] = 'a'; });
    take(5, (i) => { B[i] = 'a'; });
    return { words, keys: [A, B] };
  }
  const keyCode = (seed, lang) => (seed >>> 0).toString(36) + '.' + lang;
  const keyUrl = (seed, lang) => location.origin + location.pathname + '#/word-spies/key/' + keyCode(seed, lang);

  const EYE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  const MASK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9c3-1.5 6-1.5 9 0 3-1.5 6-1.5 9 0-.3 4.6-2.7 7-5 7-1.8 0-3-1.3-4-3-1 1.7-2.2 3-4 3-2.3 0-4.7-2.4-5-7z"/><path d="M7 11.5h2M15 11.5h2"/></svg>';

  const css = `
  .ws, .ws-key { --ws-red: #D6453D; --ws-blue: #3A78C9; --ws-neutral: #E9DFC7; --ws-traitor: #231F2A; }
  .ws { width: 100%; max-width: 620px; display: flex; flex-direction: column; align-items: center; gap: 12px; }
  [data-theme="dark"] .ws, [data-theme="dark"] .ws-key { --ws-neutral: #6E6656; }
  .ws-teams { display: flex; gap: 8px; width: 100%; }
  /* the teams read like the stat bar of every game: ink outline and a small ledge; the team at turn gets its colour */
  .ws-team { flex: 1; min-width: 0; display: flex; align-items: center; gap: 9px; padding: 8px 12px; border: 2px solid var(--edge); border-radius: 13px; background: var(--surface); box-shadow: 0 2px 0 var(--edge); transition: background .2s; }
  .ws-team.on { background: color-mix(in srgb, var(--tc) 16%, var(--surface)); }
  .ws-team .sw { width: 14px; height: 14px; border-radius: 4px; flex: none; background: var(--tc); border: 1.5px solid var(--ill-ink); }
  .ws-team div { min-width: 0; }
  .ws-team b { display: block; font: 800 14px var(--round, inherit); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .ws-team small { display: block; font-size: 11.5px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .ws-team .left { margin-left: auto; font: 900 20px var(--round, inherit); font-variant-numeric: tabular-nums; }
  /* one pip per agent: filled = still to find, hollow = found */
  .ws-pips { display: flex; flex-wrap: wrap; gap: 3px; margin-top: 4px; }
  .ws-pips i { width: 7px; height: 7px; border-radius: 50%; background: var(--tc); border: 1.5px solid var(--tc); box-sizing: border-box; }
  .ws-pips i.got { background: transparent; opacity: .55; }
  .ws-team .first { display: inline-block; margin-right: 5px; padding: 0 6px; border-radius: 99px; background: var(--tc); color: #fff; font: 800 10px/16px var(--round, inherit); text-transform: uppercase; letter-spacing: .04em; vertical-align: 1px; }
  .ws-panel { width: 100%; box-sizing: border-box; padding: 12px; border: 2px solid var(--edge); border-radius: 16px; box-shadow: 0 3px 0 var(--edge); background: var(--surface); display: flex; flex-direction: column; align-items: center; gap: 10px; text-align: center; }
  .ws-panel.turn { border-top: 6px solid var(--tc); padding-top: 10px; }
  .ws-panel p { margin: 0; font-size: 14px; color: var(--muted); }
  .ws-panel p b { color: var(--ink); }
  .ws-panel .ws-turn { font: 900 18px var(--round, inherit); color: var(--tc, var(--ink)); }
  .ws-panel .ws-ask { font-size: 13px; font-weight: 700; color: var(--ink); }
  .ws-panel .ws-note { font-size: 12.5px; }
  .ws-hint { display: inline-flex; align-items: stretch; border: 2px solid var(--ill-ink); border-radius: 12px; overflow: hidden; box-shadow: 0 3px 0 var(--ill-ink); background: var(--p-paper); color: var(--ill-ink); }
  .ws-hint span { padding: 6px 14px; font: 900 20px var(--round, inherit); letter-spacing: .03em; text-transform: uppercase; }
  .ws-hint b { display: grid; place-items: center; min-width: 42px; padding: 0 10px; background: var(--tc); color: #fff !important; font: 900 20px var(--round, inherit); border-left: 2px solid var(--ill-ink); }
  .ws-dots { display: inline-flex; gap: 4px; vertical-align: -1px; margin-left: 6px; }
  .ws-dots i { width: 9px; height: 9px; border-radius: 50%; background: var(--tc); }
  .ws-nums { display: grid; grid-template-columns: repeat(6, 1fr); gap: 6px; width: 100%; max-width: 380px; }
  .ws-nums button { min-height: 40px; border-radius: 10px; border: 2px solid var(--edge); background: var(--surface); box-shadow: 0 2px 0 var(--edge); color: var(--ink); font: 800 17px var(--round, inherit); cursor: pointer; transition: transform .08s, box-shadow .08s; }
  .ws-nums button:active { transform: translateY(2px); box-shadow: none; }
  .ws-log { width: 100%; display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .ws-log > div { min-width: 0; padding: 8px 10px; border-radius: 12px; border: 2px solid var(--edge); background: var(--surface); }
  .ws-log h4 { margin: 0 0 4px; font: 800 12px var(--round, inherit); text-transform: uppercase; letter-spacing: .05em; color: var(--tc); }
  .ws-log ol { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 3px; }
  .ws-log li { display: flex; align-items: center; gap: 6px; font-size: 13px; min-width: 0; }
  .ws-log li b { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-transform: uppercase; font-size: 12.5px; }
  .ws-log li em { font-style: normal; font-weight: 800; color: var(--muted); }
  .ws-log li span { display: inline-flex; gap: 2px; margin-left: auto; flex: none; }
  .ws-log li span i { width: 9px; height: 9px; border-radius: 2px; border: 1px solid var(--ill-ink); }
  .ws-log li.none { color: var(--muted); font-size: 12.5px; }
  .ws-row { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; }
  .ws-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: clamp(4px, 1.4vw, 8px); width: 100%; }
  .ws-card { position: relative; aspect-ratio: 5 / 3.4; min-width: 0; padding: 2px; border-radius: 9px; border: 2px solid var(--ill-ink); background: var(--p-paper); color: var(--ill-ink); box-shadow: 0 3px 0 var(--ill-ink); font: inherit; font-weight: 720; font-size: clamp(9px, 2.6vw, 15px); line-height: 1.1; letter-spacing: -.01em; text-transform: uppercase; display: grid; place-items: center; text-align: center; overflow: hidden; overflow-wrap: anywhere; hyphens: auto; cursor: pointer; transition: transform .12s, box-shadow .12s, background .25s; -webkit-tap-highlight-color: transparent; }
  .ws-card span { max-width: 100%; }
  .ws-card:disabled { cursor: default; }
  @media (hover: hover) { .ws.guess .ws-card:not(.rev):not(:disabled):hover { transform: translateY(-1px); } }
  .ws-card.sel { transform: translateY(-2px); box-shadow: 0 0 0 3px var(--accent), 0 5px 0 var(--ill-ink); }
  .ws-card.sel::after { content: ""; position: absolute; inset: 3px; border-radius: 6px; border: 2px dashed var(--accent); pointer-events: none; }
  .ws-card.rev { box-shadow: 0 1px 0 var(--ill-ink); transform: translateY(2px); color: #fff; animation: ws-flip .35s; }
  .ws-card.rev span { opacity: .75; text-decoration: line-through; text-decoration-thickness: 2px; }
  .ws-card.k-r { --kc: var(--ws-red); } .ws-card.k-b { --kc: var(--ws-blue); } .ws-card.k-n { --kc: var(--ws-neutral); } .ws-card.k-x { --kc: var(--ws-traitor); }
  .ws-card.rev, .ws-key .ws-card { background: var(--kc); }
  .ws-card.rev.k-n, .ws-key .ws-card.k-n { color: var(--ill-ink); }
  .ws-card.rev.k-x, .ws-key .ws-card.k-x { color: #fff; }
  .ws-card svg { position: absolute; width: 42%; height: 42%; left: 29%; top: 8%; opacity: .35; }
  .ws.over .ws-card:not(.rev) { background: color-mix(in srgb, var(--kc) 38%, var(--p-paper)); }
  .ws-key { width: 100%; display: flex; flex-direction: column; align-items: center; gap: 10px; }
  .ws-key .ws-card { cursor: default; box-shadow: 0 2px 0 var(--ill-ink); color: #fff; }
  .ws-key .ws-grid { gap: 5px; }
  .ws-key .ws-card { font-size: clamp(8px, 2.3vw, 13px); }
  .ws-legend { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px 12px; font-size: 12.5px; color: var(--muted); }
  .ws-legend i { display: inline-block; width: 11px; height: 11px; border-radius: 3px; border: 1.5px solid var(--ill-ink); margin-right: 5px; vertical-align: -1px; }
  .ws-qr { display: flex; align-items: center; gap: 12px; text-align: left; font-size: 13px; color: var(--muted); }
  .ws-qr .qr-box { width: 112px; flex: none; background: #fff; border-radius: 10px; padding: 4px; }
  .ws-qr .qr-box svg { width: 100%; height: auto; display: block; }
  .modal .ws-key { margin-top: 4px; }
  .ws-setup { width: 100%; display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .ws-setup > div { padding: 10px; border-radius: 14px; border: 2px solid var(--tc); background: var(--surface); text-align: left; min-width: 0; }
  .ws-setup h4 { margin: 0 0 6px; font-size: 14px; color: var(--tc); }
  .ws-setup li { font-size: 14px; list-style: none; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .ws-setup ul { margin: 0; padding: 0; }
  .ws-setup small { color: var(--muted); }
  .ws, .ws-key { --ws-green: #4E9F5E; }
  .ws-input { width: 100%; max-width: 360px; box-sizing: border-box; padding: 10px 12px; border-radius: 10px; border: 1px solid var(--line-2); background: var(--surface-2); color: var(--ink); font: inherit; font-size: 16px; text-align: center; }
  .ws-input:focus { outline: none; border-color: var(--ink); }
  .duo .ws-card.mk-a { border-color: var(--ws-green); border-width: 3px; }
  .duo .ws-card.mk-x { border-color: var(--ws-traitor); border-width: 3px; border-style: dashed; }
  [data-theme="dark"] .duo .ws-card.mk-x { border-color: #000; }
  .duo .ws-card.found { background: var(--ws-green); color: #fff; box-shadow: 0 1px 0 var(--ill-ink); transform: translateY(2px); }
  .duo .ws-card.found span { opacity: .8; }
  .duo .ws-card.by0::before, .duo .ws-card.by1::after { content: ""; position: absolute; top: 4px; width: 8px; height: 8px; border-radius: 50%; background: var(--ill-ink); opacity: .45; }
  .duo .ws-card.by0::before { left: 4px; } .duo .ws-card.by1::after { right: 4px; }
  .duo .ws-card.by0.by1 { opacity: .5; }
  .duo .ws-card.boom { background: var(--ws-traitor); color: #fff; }
  .duo.halted .ws-grid { opacity: .5; }
  @keyframes ws-flip { 0% { transform: rotateX(80deg); } 100% { transform: translateY(2px); } }
  @media (prefers-reduced-motion: reduce) { .ws-card.rev { animation: none; } }
  `;

  /* Tile in the gameart style: a 3×3 grid of cards, two team colours, one traitor. */
  const ART = (function () {
    const K = '#231F2A', O = `stroke="${K}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;
    const cols = ['#FBF6EA', '#D6453D', '#FBF6EA', '#3A78C9', '#FBF6EA', '#D6453D', '#FBF6EA', '#231F2A', '#3A78C9'];
    let s = `<rect x="1" y="1" width="46" height="46" rx="11" fill="#4E9F5E" ${O}/><path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/>` +
      `<ellipse cx="24" cy="41" rx="16" ry="2.6" fill="rgba(35,31,42,.24)"/>`;
    cols.forEach((c, i) => {
      const x = 8 + (i % 3) * 11, y = 8 + Math.floor(i / 3) * 10.5;
      s += `<rect x="${x}" y="${y}" width="10" height="8.5" rx="2" fill="${c}" ${O}/>`;
      if (c === '#FBF6EA') s += `<path d="M${x + 2.5} ${y + 4.3}h5" stroke="${K}" stroke-width="1.4" stroke-linecap="round"/>`;
    });
    return s;
  })();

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
    const empty = ed.hint(T('No words yet. Type one above, or paste a whole list.', 'Nog geen woorden. Typ er hierboven een, of plak een hele lijst.'));
    const wrap = h('div', { class: P });
    if (cfg.top) cfg.top(wrap);
    wrap.append(ed.panel(T('Words', 'Woorden'),
      count,
      ed.hint(cfg.note),
      h('div', { class: P + '-add' }, addIn, ed.btn(T('Add', 'Toevoegen'), addOne, '', 'plus')),
      ed.tools(
        ed.btn(T('Paste list', 'Lijst plakken'), paste, '', 'copy'),
        ed.btn(T('Sort A–Z', 'Sorteer A–Z'), () => { d.words.sort((a, b) => mkwKey(a).localeCompare(mkwKey(b))); changed(); render(); }, ''),
        ed.btn(T('Remove all', 'Alles weghalen'), clearAll, 'ghost', 'erase')),
      empty, list));
    root.append(wrap);
    render();
    changed();
  }
  const wordsCss = (P) => `
    .${P} { display: flex; flex-direction: column; gap: 14px; width: 100%; max-width: 620px; margin: 0 auto; }
    .${P}-add { display: flex; gap: 8px; }
    .${P}-add .input { min-width: 0; }
    .${P}-add .btn { flex: none; height: auto; }
    .${P}-count { margin: 0; font: 850 15px var(--round); color: var(--ink); font-variant-numeric: tabular-nums; }
    .${P}-count.bad { color: var(--bad); }
    .${P}-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
    .${P}-list:empty { display: none; }
    .${P}-row { display: grid; grid-template-columns: 26px minmax(0, 1fr) 34px 34px 34px; align-items: center; gap: 4px; }
    .${P}-row .input { height: 40px; }
    .${P}-row.bad .input { border-color: var(--bad); }
    .${P}-row .icon-btn { width: 34px; height: 34px; }
    .${P}-row .icon-btn:disabled { opacity: .3; }
    .${P}-up svg { transform: rotate(180deg); }
    .${P}-n { font: 800 13px var(--round); color: var(--muted); text-align: right; font-variant-numeric: tabular-nums; }
    .${P}-err { grid-column: 2 / -1; color: var(--bad); font-size: 12.5px; }
    .${P}-err:empty { display: none; }
    .${P}-paste { height: auto; padding: 10px 12px; resize: vertical; font-size: 14px; margin: 10px 0; }
  `;

  /* Word Spies: data { v: 1, words: [25 to 400 words] }; every game deals 25 of them, the key follows from the seed. */
  const WSM = { min: 25, max: 400, len: 14, cls: 'wsp-mk',
    re: /^[\p{L}][\p{L}\p{M}'’ -]*$/u,
    reMsg: () => T('Only letters, spaces, hyphens and apostrophes.', 'Alleen letters, spaties, streepjes en apostrofs.'),
    placeholder: T('A word, e.g. Lighthouse', 'Een woord, bijv. Vuurtoren'),
    pasteHint: T('Lighthouse\nPiano\nBridge', 'Vuurtoren\nPiano\nBrug'),
    note: T('Every game deals 25 of your words on the grid, so at least 25. Short nouns with more than one meaning make the best hints.', 'Elk spel legt 25 van je woorden op het raster, dus minstens 25. Korte zelfstandige naamwoorden met meer dan één betekenis geven de beste hints.') };
  const validateWords = (d) => (!d || typeof d !== 'object' ? [T('This list is damaged.', 'Deze lijst is beschadigd.')] : wordsErrors(d.words, WSM));
  const CREATE = {
    check: 'valid',
    blank: () => ({ v: 1, words: [] }),
    editor: (root, ed) => wordsEditor(root, ed, WSM),
    validate: validateWords,
    texts: (d) => (Array.isArray(d.words) ? d.words : []).filter((w) => typeof w === 'string'),
    summary: (d) => { const n = Array.isArray(d.words) ? d.words.length : 0; return T(n + (n === 1 ? ' word' : ' words'), n + (n === 1 ? ' woord' : ' woorden')); },
    // a 5×5 grid of face-down cards: no words and no key
    thumb: () => {
      let s = '<rect x="1" y="1" width="46" height="46" rx="10" fill="#4E9F5E" stroke="#231F2A" stroke-width="1.6"/>';
      for (let i = 0; i < 25; i++) s += `<rect x="${5 + (i % 5) * 7.8}" y="${5 + ((i / 5) | 0) * 7.8}" width="6.4" height="6.4" rx="1.4" fill="${i === 7 ? '#D6453D' : i === 16 ? '#3A78C9' : '#FBF6EA'}" stroke="#231F2A" stroke-width="1"/>`;
      return s;
    },
    css: wordsCss(WSM.cls),
  };

  App.register({
    id: 'word-spies',
    by: 'IAMichan', added: '2026-12-07',
    changes: [{ by: 'IAMichan', date: '2026-12-08', what: T('Make your own sets in the editor and share them in the gallery.', 'Maak je eigen sets in de editor en deel ze in de galerij.') },
      { by: 'IAMichan', date: '2026-12-09', what: T('Sandbox: play with the number of agents and traitors and the extra guesses, on one device.', 'Zandbak: speel met het aantal agenten en verraders en de extra pogingen, op één toestel.') },
      { by: 'IAMichan', date: '2026-12-16', what: T('By the classic rules: the starting team is drawn, hints of 0 and ∞, at least one guess per turn, and a hint log. Duo: 15 agents, 9 turns and sudden death.', 'Volgens de klassieke regels: het beginnende team wordt geloot, hints van 0 en ∞, minstens één poging per beurt en een hintlogboek. Duo: 15 agenten, 9 beurten en sudden death.') }],
    tune: TUNE,
    name: T('Word Spies', 'Woordspionnen'),
    cat: 'words',
    surprise: false, // needs at least two players: not for 'Surprise me'
    desc: T('Two teams, one hint word at a time. Find your agents, avoid the traitor.', 'Twee teams, steeds één hintwoord. Vind je agenten, ontloop de verrader.'),
    tags: 'team party hint clue woord word association raden guess handler spion agent verrader traitor groep group',
    badge: T('New', 'Nieuw'),
    icon: '<rect x="3" y="3" width="5" height="5" rx="1"/><rect x="9.5" y="3" width="5" height="5" rx="1"/><rect x="16" y="3" width="5" height="5" rx="1"/><rect x="3" y="9.5" width="5" height="5" rx="1"/><rect x="9.5" y="9.5" width="5" height="5" rx="1"/><rect x="16" y="9.5" width="5" height="5" rx="1"/><path d="M5 19h14"/>',
    art: ART,
    players: { min: 2, max: 8 },
    setup: true,
    async: false,
    duel: false,
    bestLabel: (rec) => { const v = rec.get('stat:games', 0); return v ? T(v + (v === 1 ? ' game' : ' games'), v + (v === 1 ? ' potje' : ' potjes')) : null; },
    achievements: [
      { id: 'ws-big', name: T('Mind reader', 'Gedachtelezer'), desc: T('Find 4 agents on one hint', 'Vind 4 agenten op één hint'), icon: 'bolt', test: (ev) => !!(ev.data && ev.data.bestRun >= 4) },
    ],
    help: T(`<p>A team game for 4 or more people on one device. Split into <b>Red</b> and <b>Blue</b>; each team picks a <b>handler</b>. The others are the guessers.</p>
      <h3>The grid</h3><ul><li>25 words: <b>9 agents</b> for the team that starts, <b>8</b> for the other team, 7 bystanders and 1 <b>traitor</b>. Which team starts is drawn each round, and it is always the team with 9 agents.</li>
      <li>Only the handlers know which word is which: they look at the <b>key</b> (button under the grid, or scan the QR code with their own phone).</li></ul>
      <h3>A turn</h3><ul><li>The handler says <b>one word and one number</b> out loud, for example "Ocean 3": the word fits that many of the team's agents. Tap the number on the screen; typing the hint word is optional, so everyone can see it.</li>
      <li>The guessers talk it over and tap a word, then tap it again to reveal it. <b>Own agent</b>: guess on. <b>Bystander</b>: the turn ends. <b>The other team's agent</b>: the turn ends and that agent counts for them.</li>
      <li>You must make <b>at least one guess</b>, and at most the number <b>plus one</b> (to catch up on an earlier hint). You may stop sooner.</li>
      <li><b>0</b> means "none of our words fit this", <b>∞</b> means "more than one, I'm not saying how many". With both you may guess as often as you like.</li></ul>
      <h3>Winning</h3><ul><li>The first team whose agents are all revealed wins, even when the other team revealed the last one.</li>
      <li>Reveal the <b>traitor</b> and your team loses at once.</li></ul>
      <h3>Hints</h3><ul><li>One word, about the meaning. Not a word that is still on the grid, nor part of one or a form of one (no "horse" while "horseshoe" is open).</li>
      <li>No letters, positions or rhymes, and no pointing or faces: the handler says the hint and nothing else.</li></ul>
      <h3>Duo on two devices</h3>
      <p>Play Nearby or Online as a pair, together against the game. You share one grid; each of you has your own key with <b>9 agents</b> and <b>3 traitors</b>. 3 agents are agents on both keys. Of your 3 traitors, one is a traitor for your partner too, one is your partner's agent and one is a bystander for your partner. That makes <b>15 agents</b> to find together. A green edge marks your agents, a dark edge your traitors.</p>
      <ul><li>Take turns giving a hint: type one word and pick a number. Your partner guesses against <b>your</b> key, at least once and as long as they keep hitting agents: there is no limit.</li>
      <li>A bystander ends the turn and gets a mark from that side; it may still be an agent on the other key. A traitor: you both lose.</li>
      <li>You have <b>9 turns</b>. Once all your own agents are found, your partner gives every hint after that.</li>
      <li>Turns run out with agents left: <b>sudden death</b>. No more hints; each of you taps words you think are your partner's agents. One bystander or traitor and you both lose.</li></ul>`,
    `<p>Een teamspel voor 4 of meer mensen op één toestel. Verdeel je in <b>Rood</b> en <b>Blauw</b>; elk team kiest een <b>contactpersoon</b>. De anderen zijn de raders.</p>
      <h3>Het raster</h3><ul><li>25 woorden: <b>9 agenten</b> van het team dat begint, <b>8</b> van het andere team, 7 omstanders en 1 <b>verrader</b>. Welk team begint wordt elke ronde geloot, en dat is altijd het team met 9 agenten.</li>
      <li>Alleen de contactpersonen weten wat wat is: zij kijken op de <b>sleutel</b> (knop onder het raster, of scan de QR-code met je eigen telefoon).</li></ul>
      <h3>Een beurt</h3><ul><li>De contactpersoon zegt hardop <b>één woord en één getal</b>, bijvoorbeeld "Oceaan 3": het woord past bij zoveel agenten van het team. Tik het getal aan op het scherm; het hintwoord intypen mag, dan ziet iedereen het.</li>
      <li>De raders overleggen en tikken een woord aan, en nog eens om het om te draaien. <b>Eigen agent</b>: raad verder. <b>Omstander</b>: de beurt is voorbij. <b>Agent van het andere team</b>: de beurt is voorbij en die agent telt voor hen.</li>
      <li>Je moet <b>minstens één keer</b> raden, en hoogstens het getal <b>plus één</b> keer (om een eerdere hint in te halen). Je mag eerder stoppen.</li>
      <li><b>0</b> betekent "geen van onze woorden past hierbij", <b>∞</b> betekent "meer dan één, maar ik zeg niet hoeveel". Bij allebei mag je zo vaak raden als je wilt.</li></ul>
      <h3>Winnen</h3><ul><li>Het team waarvan als eerste alle agenten zijn omgedraaid, wint. Ook als het andere team de laatste omdraaide.</li>
      <li>Draai je de <b>verrader</b> om, dan verliest je team meteen.</li></ul>
      <h3>Hints</h3><ul><li>Eén woord, over de betekenis. Geen woord dat nog open op het raster ligt, en ook geen deel of vorm ervan (geen "paard" zolang "paardenstaart" open ligt).</li>
      <li>Geen letters, plaatsen of rijmwoorden, en niet wijzen of gezichten trekken: de contactpersoon zegt de hint en verder niets.</li></ul>
      <h3>Duo op twee toestellen</h3>
      <p>Speel Dichtbij of Online met z'n tweeën, samen tegen het spel. Jullie delen één raster; ieder heeft een eigen sleutel met <b>9 agenten</b> en <b>3 verraders</b>. 3 agenten zijn op beide sleutels agent. Van je 3 verraders is er één ook voor je partner een verrader, één is een agent van je partner en één is voor je partner een omstander. Samen zoeken jullie dus <b>15 agenten</b>. Een groene rand voor jouw agenten, een donkere rand voor jouw verraders.</p>
      <ul><li>Om de beurt geef je een hint: typ één woord en kies een getal. Je partner raadt tegen <b>jouw</b> sleutel, minstens één keer en zolang het agenten zijn: er is geen maximum.</li>
      <li>Een omstander beëindigt de beurt en krijgt een streepje van die kant; voor de andere sleutel kan het nog een agent zijn. Een verrader: jullie verliezen allebei.</li>
      <li>Jullie hebben <b>9 beurten</b>. Zijn al je eigen agenten gevonden, dan geeft je partner vanaf dan alle hints.</li>
      <li>Zijn de beurten op en zijn er nog agenten over: <b>sudden death</b>. Geen hints meer; ieder tikt woorden aan die volgens jou agenten van je partner zijn. Eén omstander of verrader en jullie verliezen allebei.</li></ul>`),
    controls: [
      { keys: ['Arrows', 'Tab'], pad: 'dpad', do: T('Move between words and buttons', 'Tussen woorden en knoppen bewegen') },
      { keys: 'Enter', pad: 'A', touch: T('Tap a number', 'Tik op een getal'), do: T('Set the number for the hint', 'Het getal van de hint kiezen') },
      { keys: 'Enter', pad: 'A', touch: T('Tap a word twice', 'Tik twee keer op een woord'), do: T('Select a word, then reveal it', 'Woord kiezen en dan omdraaien') },
      { keys: 'Esc', do: T('Deselect the word', 'Woord niet meer kiezen') },
      { keys: 'Enter', pad: 'A', touch: T('Tap Stop guessing', 'Tik op Stoppen met raden'), do: T('Stop guessing and end the turn (after at least one guess)', 'Stoppen met raden en de beurt afsluiten (na minstens één poging)') },
      { keys: 'Enter', pad: 'A', touch: T('Tap Key for handlers', 'Tik op Sleutel voor contactpersonen'), do: T('Show the key to the handler', 'De sleutel aan de contactpersoon tonen') },
    ],
    css,
    create: CREATE,

    mount(root, ctx) {
      const { h } = ctx;
      const S = App.shell;
      // Make: a word list someone made themselves (ctx.custom); a damaged one (a hand-made link) is refused
      const custom = ctx.custom ? (validateWords(ctx.custom).length ? false : ctx.custom) : null;
      if (custom === false) { root.append(ctx.placeholder({ big: true, alert: true, art: 'x', text: T('This word list is damaged and cannot be played.', 'Deze woordenlijst is beschadigd en kan niet gespeeld worden.') })); return; }

      /* ---------- the key on a handler's own phone ---------- */

      function keyGrid(board, revealed) {
        return h('div', { class: 'ws-grid' }, board.words.map((w, i) => h('div', { class: 'ws-card k-' + board.key[i] + (revealed && revealed[i] ? ' rev' : ''), html: (board.key[i] === TRAITOR ? MASK : '') }, h('span', null, w))));
      }
      const legend = () => h('div', { class: 'ws-legend' },
        h('span', null, h('i', { style: { background: TEAM.r.color } }), T('Red agent', 'Rode agent')),
        h('span', null, h('i', { style: { background: TEAM.b.color } }), T('Blue agent', 'Blauwe agent')),
        h('span', null, h('i', { style: { background: 'var(--ws-neutral)' } }), T('Bystander', 'Omstander')),
        h('span', null, h('i', { style: { background: 'var(--ws-traitor)' } }), T('Traitor', 'Verrader')));

      function keyPage(seed, lang) {
        const first = firstOf(seed);
        const board = makeBoard(seed, lang, null, null, first);
        root.append(h('div', { class: 'ws' },
          h('div', { class: 'ws-panel turn', style: { '--tc': TEAM[first].color } },
            h('p', null, h('b', null, T('Handler key', 'Sleutel voor de contactpersoon'))),
            h('p', { class: 'ws-turn' }, TEAM[first].team + T(' starts', ' begint')),
            h('p', null, T('Keep this screen to yourself. ', 'Houd dit scherm voor jezelf. ') + TEAM[first].team + T(' has 9 agents, ', ' heeft 9 agenten, ') + TEAM[other(first)].team + T(' has 8.', ' heeft er 8.'))),
          h('div', { class: 'ws-key' }, keyGrid(board), legend()),
          h('div', { class: 'ws-row' }, ctx.btn(T('Start a game here', 'Hier een spel beginnen'), () => S.go('#/word-spies'), 'primary'))));
      }

      /* ---------- teams ---------- */
      const local = ctx.mode === 'local' && ctx.players && ctx.players.length >= 2;
      let teams = null; // { r: [playerIndex], b: [playerIndex] }, first is the handler
      function splitTeams(order) {
        const t = { r: [], b: [] };
        order.forEach((p, i) => t[i % 2 ? BLUE : RED].push(p));
        return t;
      }
      const handlerName = (t) => (teams && teams[t].length ? ctx.players[teams[t][0]].name : null);

      /* ---------- state ---------- */
      let st = null, board = null, sel = -1, cards = [], ui = {};
      const lang = App.lang === 'nl' ? 'nl' : 'en';

      // the card counts of this round: the Sandbox's, else the normal 9, 8 and 1 (kept in the save, so a resumed round keeps its board)
      const tuned = countsOf(ctx.tune('red'), ctx.tune('blue'), ctx.tune('traitors'));
      const normal = (c) => !c || JSON.stringify(c) === JSON.stringify(COUNTS);
      /* st: v 2 · first: starting team · rev: revealed cards · turn · phase clue | guess | over · word/num: the hint
         (num UNL = unlimited) · left: guesses left · run: agents found on this hint · log: [{ t, w, n, h: [kinds] }] */
      function fresh() {
        const first = firstOf(ctx.seed);
        return { v: 2, seed: ctx.seed >>> 0, lang, first, rev: Array(25).fill(false), turn: first, phase: 'clue', word: '', num: 0, left: 0, run: 0, bestRun: 0, turns: 1, log: [], teams: teams, counts: normal(tuned) ? null : tuned };
      }
      /** A save from before version 2: Red always started and a hint of 0 meant unlimited. */
      function upgrade(s) {
        if (s.v === 2) return s;
        return Object.assign(s, { v: 2, first: RED, word: '', log: [], num: s.phase === 'guess' && !s.num ? UNL : s.num });
      }
      const total = (t) => board.key.filter((k) => k === t).length;
      function setup() {
        teams = splitTeams(ctx.players.map((_, i) => i));
        const box = h('div', { class: 'ws' });
        const lists = h('div', { class: 'ws-setup' });
        const draw = () => {
          lists.replaceChildren(...[RED, BLUE].map((t) => h('div', { style: { '--tc': TEAM[t].color } },
            h('h4', null, TEAM[t].team),
            h('ul', null, teams[t].map((p, k) => h('li', null, ctx.players[p].avatar ? App.profile.who(ctx.players[p]) : ctx.players[p].name, k === 0 ? h('small', null, T(' · handler', ' · contact')) : null))))));
        };
        draw();
        box.append(h('div', { class: 'ws-panel' },
          h('p', null, h('b', null, T('Teams', 'Teams')), T(': the first name in each team is the handler and gives the hints. Which team starts is drawn.', ': de eerste naam in elk team is de contactpersoon en geeft de hints. Welk team begint wordt geloot.')),
          lists,
          h('div', { class: 'ws-row' },
            ctx.btn(T('Shuffle', 'Husselen'), () => { teams = splitTeams(ctx.shuffle(ctx.players.map((_, i) => i))); draw(); ctx.sfx.tap(); }, ''),
            ctx.btn('Start', () => { box.remove(); st = fresh(); start(); }, 'primary'))));
        root.append(box);
      }

      function start() {
        teams = st.teams || teams;
        board = makeBoard(st.seed, st.lang, custom ? custom.words.map(mkwClean) : null, st.counts, st.first);
        const wrap = h('div', { class: 'ws' });
        ui.wrap = wrap;
        ui.teams = h('div', { class: 'ws-teams' });
        ui.panel = h('div', { class: 'ws-panel turn', 'aria-live': 'polite' });
        ui.grid = h('div', { class: 'ws-grid' });
        ui.log = h('div', { class: 'ws-log', 'aria-label': T('Hints so far', 'Hints tot nu toe') });
        cards = board.words.map((w, i) => {
          const b = h('button', { class: 'ws-card', type: 'button', onclick: () => tap(i) }, h('span', null, w));
          ui.grid.appendChild(b);
          return b;
        });
        wrap.append(ui.teams, ui.panel, ui.grid,
          h('div', { class: 'ws-row' }, ctx.btn(T('Key for handlers', 'Sleutel voor contactpersonen'), showKey, '', 'lock')),
          ui.log);
        root.append(wrap);
        ctx.keys((e) => { if (e.key === 'Escape' && sel >= 0) { e.preventDefault(); cards[sel].classList.remove('sel'); sel = -1; render(); } });
        render();
      }

      const leftOf = (t) => board.key.filter((k, i) => k === t && !st.rev[i]).length;
      const kindColor = (k) => (k === RED ? TEAM.r.color : k === BLUE ? TEAM.b.color : k === NEUTRAL ? 'var(--ws-neutral)' : 'var(--ws-traitor)');

      function render() {
        ui.wrap.classList.toggle('guess', st.phase === 'guess');
        ui.wrap.classList.toggle('over', st.phase === 'over');
        ui.teams.replaceChildren(...[RED, BLUE].map((t) => {
          const all = total(t), left = leftOf(t);
          return h('div', { class: 'ws-team' + (st.turn === t && st.phase !== 'over' ? ' on' : ''), style: { '--tc': TEAM[t].color } },
            h('span', { class: 'sw' }),
            h('div', null,
              h('b', null, TEAM[t].team),
              h('small', null, st.first === t ? h('span', { class: 'first' }, T('starts', 'begint')) : null, handlerName(t) ? T('Handler: ', 'Contact: ') + handlerName(t) : st.first === t ? '' : T('second', 'tweede')),
              h('span', { class: 'ws-pips', 'aria-hidden': 'true' }, Array.from({ length: all }, (_, i) => h('i', { class: i < all - left ? 'got' : '' })))),
            h('span', { class: 'left', 'aria-label': left + ' ' + T('agents left', 'agenten over') }, left));
        }));
        cards.forEach((c, i) => {
          c.className = 'ws-card' + (st.rev[i] || st.phase === 'over' ? ' k-' + board.key[i] : '') + (st.rev[i] ? ' rev' : '') + (i === sel ? ' sel' : '');
          if (st.rev[i] && board.key[i] === TRAITOR && !c.querySelector('svg')) c.insertAdjacentHTML('afterbegin', MASK);
          c.disabled = st.rev[i] || st.phase !== 'guess';
          c.setAttribute('aria-label', board.words[i] + (st.rev[i] ? ', ' + kindName(board.key[i]) : ''));
        });
        const team = TEAM[st.turn];
        const who = handlerName(st.turn);
        ui.panel.style.setProperty('--tc', st.phase === 'over' ? TEAM[ui.winner || st.turn].color : team.color);
        if (st.phase === 'clue') {
          const inp = h('input', { class: 'ws-input', type: 'text', maxlength: '24', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false',
            placeholder: T('Hint word (optional)', 'Hintwoord (hoeft niet)'), 'aria-label': T('Hint word, optional', 'Hintwoord, hoeft niet') });
          const pick = (n) => {
            const w = inp.value.trim();
            if (w && /\s/.test(w)) { App.toast(T('A hint is one word', 'Een hint is één woord')); return inp.focus(); }
            if (w && board.words.some((x, i) => !st.rev[i] && mkwKey(x) === mkwKey(w))) { App.toast(T('That word is still on the grid', 'Dat woord ligt nog op het raster')); return inp.focus(); }
            clue(n, w);
          };
          ui.panel.replaceChildren(
            h('p', { class: 'ws-turn' }, team.team + T(' is up', ' is aan zet')),
            h('p', null, (who ? h('b', null, who) : T('The handler', 'De contactpersoon')), T(' looks at the key and says one hint word and a number out loud.', ' kijkt op de sleutel en zegt hardop één hintwoord en een getal.')),
            inp,
            h('p', { class: 'ws-ask' }, T('How many words does the hint fit?', 'Op hoeveel woorden past de hint?')),
            h('div', { class: 'ws-nums' }, NUMS.map((n) => h('button', { type: 'button', 'data-n': String(n), 'aria-label': n === UNL ? T('Unlimited', 'Onbeperkt') : T('Hint for ' + n, 'Hint voor ' + n), onclick: () => pick(n) }, numText(n)))),
            h('p', { class: 'ws-note' }, T('0: none of ours fit · ∞: more than one, no number. Both: guess as often as you like.', '0: geen van de onze past · ∞: meer dan één, geen getal. Bij allebei: raad zo vaak je wilt.')));
        } else if (st.phase === 'guess') {
          const limited = st.num > 0;
          ui.panel.replaceChildren(
            h('p', { class: 'ws-turn' }, team.team + T(' guesses', ' raadt')),
            h('div', { class: 'ws-hint', 'aria-label': T('Hint: ', 'Hint: ') + (st.word || '') + ' ' + numText(st.num) }, h('span', null, st.word || T('Hint', 'Hint')), h('b', null, numText(st.num))),
            h('p', null, limited
              ? [h('b', null, T(st.left + (st.left === 1 ? ' guess left' : ' guesses left'), 'Nog ' + st.left + (st.left === 1 ? ' poging' : ' pogingen'))), h('span', { class: 'ws-dots', 'aria-hidden': 'true' }, Array.from({ length: st.left }, () => h('i')))]
              : h('b', null, T('Guess as often as you like', 'Raad zo vaak je wilt'))),
            h('p', null, sel >= 0 ? T('Tap "' + board.words[sel] + '" again to reveal it.', 'Tik nog eens op "' + board.words[sel] + '" om het om te draaien.') : T('Tap a word, then tap it again to reveal it.', 'Tik op een woord en dan nog eens om het om te draaien.')),
            h('div', { class: 'ws-row' }, Object.assign(ctx.btn(T('Stop guessing', 'Stoppen met raden'), () => { if (st.run) endTurn(); }, ''), { disabled: !st.run })),
            ...(st.run ? [] : [h('p', { class: 'ws-note' }, T('Make at least one guess first.', 'Raad eerst minstens één woord.'))]));
        } else ui.panel.replaceChildren(h('p', { class: 'ws-turn' }, ui.overTitle || ''), h('p', null, ui.overText || ''));
        renderLog();
      }
      /** The hints so far, per team, with what each one turned up. */
      function renderLog() {
        const any = st.log.length > 0;
        ui.log.hidden = !any;
        if (!any) return;
        ui.log.replaceChildren(...[RED, BLUE].map((t) => {
          const mine = st.log.filter((e) => e.t === t);
          return h('div', { style: { '--tc': TEAM[t].color } }, h('h4', null, TEAM[t].team),
            h('ol', null, mine.length ? mine.map((e) => h('li', null, h('b', null, e.w || '—'), h('em', null, numText(e.n)),
              h('span', null, e.h.map((k) => h('i', { style: { background: kindColor(k) }, title: kindName(k) })))))
              : h('li', { class: 'none' }, T('No hints yet', 'Nog geen hints'))));
        }));
      }
      const kindName = (k) => (k === RED ? T('red agent', 'rode agent') : k === BLUE ? T('blue agent', 'blauwe agent') : k === NEUTRAL ? T('bystander', 'omstander') : T('traitor', 'verrader'));

      function clue(n, w) {
        st.phase = 'guess'; st.num = n; st.word = w || ''; st.left = n > 0 ? n + ctx.tune('extra') : 25; st.run = 0; sel = -1;
        st.log.push({ t: st.turn, w: st.word, n, h: [] });
        ctx.sfx.tap(); save(); render();
      }
      function tap(i) {
        if (st.phase !== 'guess' || st.rev[i]) return;
        if (sel !== i) { if (sel >= 0) cards[sel].classList.remove('sel'); sel = i; ctx.sfx.tap(); render(); return; }
        reveal(i);
      }
      function reveal(i) {
        sel = -1;
        st.rev[i] = true;
        const k = board.key[i], me = st.turn;
        const entry = st.log[st.log.length - 1];
        if (entry) entry.h.push(k);
        if (k === TRAITOR) { ctx.sfx.bad(); ctx.vibrate(60); return end(other(me), T(TEAM[me].team + ' found the traitor.', TEAM[me].team + ' vond de verrader.')); }
        // the other team's last agent counts for them: they win, also on our turn
        if (leftOf(RED) === 0) return end(RED, T('All red agents found.', 'Alle rode agenten gevonden.'));
        if (leftOf(BLUE) === 0) return end(BLUE, T('All blue agents found.', 'Alle blauwe agenten gevonden.'));
        if (k === me) {
          st.run++; st.bestRun = Math.max(st.bestRun, st.run); st.left--;
          ctx.sfx.good();
          if (st.left <= 0) return endTurn(T('Out of guesses.', 'Pogingen op.'));
          save(); return render();
        }
        ctx.sfx.bad(); ctx.vibrate(20);
        endTurn(k === NEUTRAL ? T('A bystander.', 'Een omstander.') : T('That was the other team.', 'Dat was het andere team.'));
      }
      function endTurn(why) {
        st.turn = other(st.turn); st.phase = 'clue'; st.num = 0; st.word = ''; st.left = 0; st.turns++; sel = -1;
        ctx.toast((why ? why + ' ' : '') + T(TEAM[st.turn].team + "'s turn.", TEAM[st.turn].team + ' is aan de beurt.'));
        save(); render();
      }
      function save() { if (!local) ctx.save(st); }

      function end(win, why) {
        st.phase = 'over';
        ui.winner = win;
        ui.overTitle = TEAM[win].team + T(' wins', ' wint');
        ui.overText = why;
        ctx.clearSave();
        render();
        if (!custom) ctx.setStat('games', ctx.stat('games', 0) + 1);
        const data = { bestRun: st.bestRun, turns: st.turns, traitor: board.key.some((k, i) => k === TRAITOR && st.rev[i]) };
        const stats = [[TEAM.r.team, (total(RED) - leftOf(RED)) + ' / ' + total(RED)], [TEAM.b.team, (total(BLUE) - leftOf(BLUE)) + ' / ' + total(BLUE)], [T('Turns', 'Beurten'), st.turns]];
        const o = { title: TEAM[win].team + T(' wins', ' wint'), text: why, data, stats };
        ctx.timeout(() => {
          if (local) {
            const winners = teams[win], losers = teams[other(win)];
            const points = ctx.players.map((_, p) => (winners.includes(p) ? 1 : 0));
            ctx.finish(Object.assign(o, { win: true, winner: winners[0], ranking: winners.concat(losers), points,
              text: why + ' ' + winners.map((p) => ctx.players[p].name).join(', ') }));
          } else ctx.finish(o);
        }, 1400);
      }

      /* ---------- the key: only for handlers ---------- */
      function showKey() {
        App.modal((close) => {
          const body = h('div', { class: 'ws-key' });
          const reveal = () => {
            // the QR code rebuilds the board from the seed with the built-in words: not for your own list
            // (nor for the Sandbox's own card counts: the key page knows only the normal ones)
            const qr = !custom && normal(st.counts) && st.first === firstOf(st.seed) && App.qr && App.qr.svg ? App.qr.svg(keyUrl(st.seed, st.lang), 3) : null;
            body.replaceChildren(
              keyGrid(board, st.rev), legend(),
              ...(qr ? [h('div', { class: 'ws-qr' }, h('div', { class: 'qr-box', html: qr }), h('span', null, T('Handlers can scan this to keep the key on their own phone for this round.', 'Contactpersonen kunnen dit scannen om de sleutel deze ronde op hun eigen telefoon te hebben.')))] : []),
              h('div', { class: 'actions' }, h('button', { class: 'btn primary', onclick: close }, T('Hide key', 'Sleutel verbergen'))));
          };
          body.append(
            h('div', { html: EYE, style: { width: '44px', height: '44px', color: 'var(--ink)' } }),
            h('h2', null, T('Handlers only', 'Alleen contactpersonen')),
            h('p', { class: 'sub' }, T('Guessers look away. The key shows which word belongs to which team.', 'Raders kijken weg. De sleutel laat zien welk woord bij welk team hoort.')),
            h('div', { class: 'actions' },
              h('button', { class: 'btn', onclick: close }, T('Cancel', 'Annuleer')),
              h('button', { class: 'btn primary', onclick: reveal }, T('Show key', 'Sleutel tonen'))));
          return body;
        }, { wide: true });
      }

      /* ---------- duo on two devices (Nearby / Online), co-op ----------
         The host is in charge of the state; the guest sends intents (clue, tap, stop) and
         gets the whole (small) state back after every change. Both build the board and both keys
         from the seed and the round number; the host's language picks the words. */
      function duo(net) {
        const host = !!ctx.session.host, me = host ? 0 : 1;
        const opp = ctx.session.opponent || T('Partner', 'Partner');
        let round = 0, s = null, dboard = null, dsel = -1, dcards = [], stopped = false, pending = null;
        const wrap = h('div', { class: 'ws duo' });
        const top = h('div', { class: 'ws-teams' });
        const panel = h('div', { class: 'ws-panel turn', 'aria-live': 'polite', style: { '--tc': 'var(--ws-green)' } });
        const grid = h('div', { class: 'ws-grid' });
        wrap.append(top, panel, grid, h('p', { class: 'g-msg' }, T('Green edge: your agent · dark edge: your traitor · dot: a bystander for that side', 'Groene rand: jouw agent · donkere rand: jouw verrader · stip: omstander voor die kant')));
        root.append(wrap);
        const bit = (m, i) => (m >>> i) & 1;
        const left = (st, k) => dboard.keys[k].filter((c, i) => c === 'a' && !bit(st.f, i)).length;
        const total = () => dboard.keys[0].filter((c, i) => c === 'a' || dboard.keys[1][i] === 'a').length;
        const roundSeed = (r) => (ctx.seed + Math.imul(r, 0x9E3779B1)) >>> 0;

        function newState() {
          // g: hint giver (0 host, 1 guest) · p: phase clue | guess | sd (sudden death) | over · w/n: hint · k: turns used
          // f: found agents (bitmask) · b: bystander marks per key · e: end ('win' | 'traitor' | 'sd') · x/xk: last tap and the key it was checked on · c: taps
          return { L: lang, g: 0, p: 'clue', w: '', n: 0, k: 0, f: 0, b: [0, 0], e: null, x: -1, xk: 0, c: 0, run: 0, best: 0 };
        }
        function build(L) {
          if (dboard && dboard.L === L && dboard.r === round) return;
          dboard = makeDuo(roundSeed(round), L); dboard.L = L; dboard.r = round;
          grid.replaceChildren();
          dcards = dboard.words.map((w, i) => { const b = h('button', { class: 'ws-card', type: 'button', onclick: () => tapD(i) }, h('span', null, w)); grid.appendChild(b); return b; });
        }

        /* host: apply an intent from player `who` */
        function apply(who, m) {
          if (!s || s.p === 'over') return;
          if (m.t === 'clue' && s.p === 'clue' && who === s.g) {
            const w = String(m.w || '').trim().slice(0, 24), n = Math.max(UNL, Math.min(9, m.n | 0));
            if (!w || /\s/.test(w)) return;
            Object.assign(s, { p: 'guess', w, n, k: s.k + 1, run: 0 });
          } else if (m.t === 'tap' && s.p === 'guess' && who !== s.g) {
            // a guess is checked on the hint giver's key; no limit while they are agents
            const i = m.i | 0, key = dboard.keys[s.g];
            if (i < 0 || i > 24 || bit(s.f, i) || bit(s.b[s.g], i)) return;
            Object.assign(s, { x: i, xk: s.g, c: s.c + 1 });
            if (key[i] === TRAITOR) { s.e = 'traitor'; s.p = 'over'; }
            else if (key[i] === 'a') {
              s.f |= 1 << i; s.run++; s.best = Math.max(s.best, s.run);
              if (!left(s, 0) && !left(s, 1)) { s.e = 'win'; s.p = 'over'; }
              else if (!left(s, s.g)) nextTurn();
            } else { s.b[s.g] |= 1 << i; nextTurn(); }
          } else if (m.t === 'tap' && s.p === 'sd') {
            // sudden death: either player taps, checked on the partner's key; anything but an agent loses
            const i = m.i | 0, k = 1 - who, key = dboard.keys[k];
            if (i < 0 || i > 24 || bit(s.f, i) || bit(s.b[k], i) || !left(s, k)) return;
            Object.assign(s, { x: i, xk: k, c: s.c + 1 });
            if (key[i] === 'a') { s.f |= 1 << i; if (!left(s, 0) && !left(s, 1)) { s.e = 'win'; s.p = 'over'; } }
            else { s.e = key[i] === TRAITOR ? 'traitor' : 'sd'; s.p = 'over'; }
          } else if (m.t === 'stop' && s.p === 'guess' && who !== s.g && s.run > 0) nextTurn();
          else return;
          publish();
        }
        function nextTurn() {
          Object.assign(s, { w: '', n: 0, run: 0 });
          if (s.k >= TURNS) { s.p = 'sd'; return; }
          const n = 1 - s.g;
          s.g = left(s, n) ? n : s.g;
          s.p = 'clue';
        }
        function publish() { net.send({ t: 'st', r: round, s }); show(); }

        /* my own actions */
        function act(m) { if (host) apply(me, m); else net.send(Object.assign({ r: round }, m)); }
        const canTap = () => s && !stopped && ((s.p === 'guess' && s.g !== me) || (s.p === 'sd' && left(s, 1 - me) > 0));
        function tapD(i) {
          if (!canTap()) return;
          if (dsel !== i) { dsel = i; ctx.sfx.tap(); show(); return; }
          dsel = -1; act({ t: 'tap', i });
        }

        let lastC = 0;
        function show() {
          if (!s) return;
          build(s.L);
          const giving = s.g === me, mine = dboard.keys[me];
          const isOver = s.p === 'over', sd = s.p === 'sd';
          // feedback for the latest tap
          if (s.c !== lastC && s.x >= 0) {
            const k = dboard.keys[s.xk][s.x];
            if (k === 'a') ctx.sfx.good(); else { ctx.sfx.bad(); ctx.vibrate(k === TRAITOR ? 60 : 20); }
          }
          lastC = s.c;
          top.replaceChildren(
            h('div', { class: 'ws-team on', style: { '--tc': 'var(--ws-green)' } }, h('span', { class: 'sw' }), h('div', null, h('b', null, T('Agents left', 'Agenten over')), h('small', null, T('of ', 'van ') + total() + T(', together', ', samen'))), h('span', { class: 'left' }, String(total() - popcount(s.f)))),
            h('div', { class: 'ws-team' + (sd ? ' on' : ''), style: { '--tc': sd ? 'var(--ws-traitor)' : 'var(--ink)' } }, h('span', { class: 'sw' }), h('div', null, h('b', null, sd ? T('Sudden death', 'Sudden death') : T('Turns left', 'Beurten over')), h('small', null, T('of ', 'van ') + TURNS)), h('span', { class: 'left' }, String(Math.max(0, TURNS - s.k)))));
          dcards.forEach((c, i) => {
            const f = bit(s.f, i);
            const blocked = sd ? !!bit(s.b[1 - me], i) || !left(s, 1 - me) : !!bit(s.b[s.g], i);
            c.className = 'ws-card' + (mine[i] === 'a' ? ' mk-a' : mine[i] === TRAITOR ? ' mk-x' : '') + (f ? ' found' : '') +
              (bit(s.b[0], i) ? ' by0' : '') + (bit(s.b[1], i) ? ' by1' : '') + (isOver && s.e !== 'win' && i === s.x ? ' boom' : '') + (i === dsel ? ' sel' : '');
            c.disabled = isOver || !canTap() || !!f || blocked;
            c.setAttribute('aria-label', dboard.words[i] + (mine[i] === 'a' ? T(', your agent', ', jouw agent') : mine[i] === TRAITOR ? T(', your traitor', ', jouw verrader') : '') + (f ? T(', found', ', gevonden') : ''));
          });
          if (stopped) return;
          panel.style.setProperty('--tc', sd || (isOver && s.e !== 'win') ? 'var(--ws-traitor)' : 'var(--ws-green)');
          if (isOver) {
            panel.replaceChildren(h('p', { class: 'ws-turn' }, s.e === 'win' ? T('All agents found!', 'Alle agenten gevonden!') : s.e === 'traitor' ? T('A traitor was revealed.', 'Er is een verrader onthuld.') : T('A bystander in sudden death.', 'Een omstander in de sudden death.')));
            return finishD();
          }
          const hint = () => h('div', { class: 'ws-hint' }, h('span', null, s.w), h('b', null, numText(s.n)));
          const selTxt = () => h('p', null, dsel >= 0 ? T('Tap "' + dboard.words[dsel] + '" again to reveal it.', 'Tik nog eens op "' + dboard.words[dsel] + '" om het om te draaien.') : T('Tap a word twice to reveal it.', 'Tik twee keer op een woord om het om te draaien.'));
          if (sd) {
            panel.replaceChildren(h('p', { class: 'ws-turn' }, T('Sudden death', 'Sudden death')),
              ...(left(s, 1 - me)
                ? [h('p', null, T('No more hints. Tap words you think are agents of ' + opp + '. One wrong word and you both lose.', 'Geen hints meer. Tik woorden aan die volgens jou agenten van ' + opp + ' zijn. Eén fout woord en jullie verliezen allebei.')), selTxt()]
                : [h('p', null, T('All agents of ' + opp + ' are found: ' + opp + ' guesses the rest.', 'Alle agenten van ' + opp + ' zijn gevonden: ' + opp + ' raadt de rest.'))]));
          } else if (s.p === 'clue' && giving) {
            const inp = h('input', { class: 'ws-input', type: 'text', maxlength: '24', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: T('One hint word', 'Eén hintwoord'), 'aria-label': T('Hint word', 'Hintwoord') });
            const send = (n) => {
              const w = inp.value.trim();
              if (!w || /\s/.test(w)) { App.toast(T('Type one word', 'Typ één woord')); return inp.focus(); }
              if (dboard.words.some((x, i) => !bit(s.f, i) && mkwKey(x) === mkwKey(w))) { App.toast(T('That word is on the board', 'Dat woord ligt op het bord')); return inp.focus(); }
              ctx.sfx.tap(); act({ t: 'clue', w, n });
            };
            panel.replaceChildren(h('p', { class: 'ws-turn' }, T('Your hint', 'Jouw hint')),
              h('p', null, T('Look at your green edges, type one word and pick how many words it fits.', 'Kijk naar je groene randen, typ één woord en kies op hoeveel woorden het past.')), inp,
              h('div', { class: 'ws-nums' }, NUMS.map((n) => h('button', { type: 'button', 'data-n': String(n), 'aria-label': n === UNL ? T('Unlimited', 'Onbeperkt') : T('Hint for ' + n, 'Hint voor ' + n), onclick: () => send(n) }, numText(n)))));
          } else if (s.p === 'clue') panel.replaceChildren(h('p', { class: 'ws-turn' }, opp + T(' gives a hint', ' geeft een hint')), h('p', null, T('Waiting for the hint from ' + opp + '…', 'Wachten op de hint van ' + opp + '…')));
          else if (giving) panel.replaceChildren(h('p', { class: 'ws-turn' }, T('Your hint', 'Jouw hint')), hint(), h('p', null, opp + T(' is guessing.', ' raadt nu.')));
          else panel.replaceChildren(h('p', { class: 'ws-turn' }, T('Hint from ', 'Hint van ') + opp), hint(),
            h('p', null, T('Guess as long as you hit agents; a bystander ends the turn.', 'Raad zolang je agenten raakt; een omstander beëindigt de beurt.')), selTxt(),
            h('div', { class: 'ws-row' }, Object.assign(ctx.btn(T('Stop guessing', 'Stoppen met raden'), () => act({ t: 'stop' }), ''), { disabled: !s.run })),
            ...(s.run ? [] : [h('p', { class: 'ws-note' }, T('Make at least one guess first.', 'Raad eerst minstens één woord.'))]));
        }
        const popcount = (m) => { let c = 0; for (let i = 0; i < 25; i++) c += bit(m, i); return c; };

        function finishD() {
          if (pending || ctx.finished) return;
          const win = s.e === 'win';
          if (win) ctx.setStat('wins', ctx.stat('wins', 0) + 1);
          ctx.setStat('games', ctx.stat('games', 0) + 1);
          const o = {
            win, data: { bestRun: s.best, hints: s.k, duo: true },
            title: win ? T('You found them all', 'Allemaal gevonden') : T('Mission failed', 'Missie mislukt'),
            text: win ? T('In ' + s.k + ' of ' + TURNS + ' turns, together with ' + opp + '.', 'In ' + s.k + ' van de ' + TURNS + ' beurten, samen met ' + opp + '.') : s.e === 'traitor' ? T('Someone tapped a traitor.', 'Er is op een verrader getikt.') : T('A bystander in sudden death.', 'Een omstander in de sudden death.'),
            stats: [[T('Found', 'Gevonden'), popcount(s.f) + ' / ' + total()], [T('Turns', 'Beurten'), s.k]],
            onAgain: () => { const r = round + 1; net.send({ t: 'again', r }); rematch(r); }, again: T('Another round', 'Nog een potje'),
          };
          pending = ctx.timeout(() => { pending = null; ctx.finish(o); }, 1300);
        }
        function rematch(r) {
          if (pending) { clearTimeout(pending); pending = null; }
          document.querySelectorAll('.modal-bg').forEach((m) => m.remove());
          ctx.finishedReset && ctx.finishedReset();
          round = r; dsel = -1; lastC = 0;
          if (host) { s = newState(); publish(); } else { s = null; panel.replaceChildren(h('p', null, T('Waiting for ', 'Wachten op ') + opp + '…')); net.send({ t: 'hi', r }); }
        }
        function halt(title, text) {
          if (stopped) return;
          stopped = true;
          if (pending) { clearTimeout(pending); pending = null; }
          App.toast(title);
          wrap.classList.add('halted');
          panel.replaceChildren(h('p', null, h('b', null, title)), h('p', null, text));
          dcards.forEach((c) => (c.disabled = true));
        }

        net._ws = {
          msg(m) {
            if (m.t === 'again') { if (m.r > round) rematch(m.r); return; }
            if (m.t === 'bye') return halt(opp + T(' has left the game', ' heeft het spel verlaten'), T('The game has stopped.', 'Het spel is gestopt.'));
            if (m.r !== round) return; // from an older round
            if (host) { if (m.t === 'hi') net.send({ t: 'st', r: round, s }); else apply(1, m); }
            else if (m.t === 'st' && m.s) { s = m.s; build(s.L); if (!canTap()) dsel = -1; show(); }
          },
          close() { if (!s || s.p !== 'over') halt(T('Connection lost', 'Verbinding verbroken'), T('The game has stopped.', 'Het spel is gestopt.')); },
        };
        if (!net._wsBound) {
          net._wsBound = true;
          net.onMessage((m) => net._ws && net._ws.msg(m));
          net.onClose && net.onClose(() => net._ws && net._ws.close());
        }
        ctx.cleanup(() => { try { net.send({ t: 'bye' }); } catch {} net._ws = null; });
        // test hook (read only)
        wrap.ws = { get state() { return s; }, get board() { return dboard; }, get round() { return round; }, me };
        if (host) { s = newState(); publish(); } else { panel.replaceChildren(h('p', null, T('Waiting for ', 'Wachten op ') + opp + '…')); net.send({ t: 'hi', r: 0 }); }
      }

      /* ---------- go: resume a saved round (solo), pick teams (together) or start ---------- */
      const km = /^#\/word-spies\/key\/([0-9a-z]{1,7})\.(en|nl)$/.exec(location.hash);
      if (km) return keyPage(parseInt(km[1], 36), km[2]);
      const net = ctx.net && (ctx.mode === 'nearby' || ctx.mode === 'online') ? ctx.net : null;
      if (net) return duo(net);
      const saved = !local && ctx.load();
      // a saved round with other card counts than the Sandbox now has starts over
      if (saved && saved.phase !== 'over' && Array.isArray(saved.rev) && JSON.stringify(saved.counts || null) === JSON.stringify(normal(tuned) ? null : tuned)) { st = upgrade(saved); start(); }
      else if (local) setup();
      else { st = fresh(); start(); }
    },
  });
})(window.App);
