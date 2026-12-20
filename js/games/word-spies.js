/* Word Spies: a team word game for one device. Two teams, each with a handler who knows
   the secret key. The handler says one hint word out loud; the team taps words on a 5×5 grid
   until it hits a wrong one. Find all your agents first, and never touch the traitor.

   The board and the key both follow from the seed (App.makeRng), so a handler can open the key
   on their own phone: a QR code links to #/word-spies/key/<seed base36>.<lang>. The shell's router
   mounts the game for any #/word-spies/... route, and mount() reads that marker from App.nav.hash(),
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

  /* Well-known concrete nouns, most with two or more meanings (bank, crane, pitch; kraan, loper, slot),
     so one hint can link several cards. No doubles; 600 Dutch words. Real content per language. */
  const WORDS = {
    en: `agent alien anchor angel apple arm arrow atlas axe back ball band bank bar bark bat battery beam bean bear bed bell belt berry bill bird blade block board bolt bomb bond book boot bottle bow bowl box brain branch brick bridge brush bubble buck bug button cab cable cake camp candle cap capital card case cast castle cell chain chair change charge check cherry chest chick chip circle clip clock cloud club coach coat code cold column comb comet compass cook copper cord cotton court cover crane crash cross crow crown crystal cup current cycle dance date deck diamond dice dish doctor dog door draft dragon dress drill drop drum duck dwarf eagle egg engine eye face fair fall fan fence field fig figure file film fire fish flag flash flat flight floor flute fly foot fork fox frame frog game gas gear ghost giant glass glove goal gold grass ground guard hall ham hammer hand head heart helmet hero hole honey hood hook horn horse host house ice iron jack jam jet jewel joint judge key kid king kite kiwi knife knight knot lab lap lead leaf leg lemon letter light lime line link lion lock log mail map march mark mask match mercury mine mint mirror mole moon mount mouse mouth nail needle net night note nurse nut oil olive opera orange organ owl pad page paint palm pan paper park party pass paste patch pearl pen penguin pepper piano pig pilot pin pipe pirate pit pitch plane plant plate plot plug pocket point pole pool port post pot pound press prince pump punch pupil queen race racket rail rain ram range ray record ring robot rock rocket roll roof root rope rose round row ruler saddle sail salt saw scale school score screen seal season server shade shadow shark sheet shell shield ship shoe shop shot sign silk sink skate sky slide slip smoke snake snow sock soldier space spell spider spike spine spot spring spy square staff stage stamp star state steam stick stock stone storm straw stream strike string suit sun swing switch sword table tablet tag tail tank tap temple tent tick tie tiger tip tire toast tooth torch tower track train trap tree trip trunk tube turkey van wall watch water wave web well whale wheel whip wind window wing wire witch wolf yard`,
    nl: `aap agent anker appel arend arm atlas baan bad bal ballon band bank beer been beker bel berg bes bezem bijl blad blik bliksem bloem boek boer bok bom boog boom boon boor boot bord bos bout bril brood brug buis bus chip citroen dak dam das deeg dek deur dief diamant doek doel doos dop draad draak drop druif duif duim dwerg eend ei eik eiland engel ezel fee fles fluit gang gans gat geest geit gitaar glas goud gras haai haak haan hak hamer hand hart haven heks hek helm hoed hoek hok hond honing hoofd hoorn horloge huis ijs ijzer inkt jager jas kaars kaart kaas kabel kam kamer kanon kap kapitein kasteel kat kers ketting kist klok knoop koe koek koffer kok kolom komeet kom koning konijn kop koper kraan krab kreeft kroon kruis kurk kwast lamp lat leeuw lepel lijm lijn lijst lint lood loper lucht maan magneet mand markt mars mast melk mes molen mond mos muis munt muur naald nagel nest net neus noot oog oor orgel paal pad pak palm pan papier paard parel park pauw peer pen peper piano pijl pijp piloot piraat pit plaat plank plein pomp pool poort pop post pot punt raam raket ram regen reus ridder riem ring robot roer rol roos rots rug schaal schaap schaar schakel schelp scherm schijf schild schip schoen school schop schors sleutel slak slang slot sneeuw sok spiegel spijker spin spion spoor staart stal stam steen stempel ster stier stoel stok stoom storm straal stroom strand stuk suiker tafel tak tand tang tas taart teen tent toets tol tong top toren trap trein trommel tuin uil vat veer veld vel vis vlag vleugel vlieg vlieger vonk vork vos vuur wacht wagen walvis wand want water web wiel wijzer wolf wolk wortel zaag zaal zak zand zee zegel zeil zon zout zwaan zwaard aas as ader bed beurs bij blok boei bol bot bron cel cijfer dame elf enkel flits hals hanger harten haas herder iris jacht kanaal kant klaver kool kussen kwal leger lid mat meer mijn mol pas piek pier ploeg pion pols pupil regel rooster ruiten schoppen schotel sirene spits steiger step stof stop tank ton tweeling val vorst was weegschaal waterman steenbok schorpioen advocaat zuster rechter duiker koekoek zebra jaguar puma aarde melkweg driehoek rand toon lens circus klep knop lade luik gids model plak proef rad rem speld spel spier staaf strik strip stuur tegel traan troef troon tube vin vlam vlek vlot vuist wapen zadel zeef zetel zool balk bocht bodem brand bult deken dok draai gewei graf hagel hel hemel hengel heg hiel hooi hout kade kalf kiezel klap klauw kleed knie kooi koord korst kraal krans krijt kruk kuil kus kust lam lans lek lever licht lift lip long maag mantel masker motor mouw muts nek nier oven pet pin plant plas pleister plug pond poot portier prik put rib riet rits rok schat schep schroef schuim slee slinger slof snor spade speer spons spook spuit stad straat stro tapijt trui vaas valk vest vinger vloer voet vogel waaier wafel worm zaad zeep golf duin rivier oceaan vulkaan planeet regenboog donder mist grot woestijn jungle waterval ijsberg heuvel kerk paleis fort museum station theater fabriek winkel vuurtoren sluis dijk tunnel kelder zolder hut auto fiets tram taxi helikopter vliegtuig kano egel eekhoorn hert tijger olifant giraf kameel panda dolfijn pinguin octopus vlinder mier kikker krokodil kip kraai papegaai varken joker piramide cirkel domino puzzel knikker kabouter tovenaar meermin eenhoorn skelet monster dinosaurus koningin prins prinses clown astronaut bakker dokter kast telefoon camera paraplu banaan`,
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
  /* The key on a handler's own phone: the link carries the starting team, the key and the 25 words, so it works for
     every round (own word lists and Sandbox counts too) and needs no connection:
     #/word-spies/key/<r|b>.<25 × r b n x>.<words, URI-encoded, joined by ~>. Older links (<seed base36>.<lang>) still open. */
  const keyUrl = (board, first) => location.origin + location.pathname + '#/word-spies/key/' + first + '.' + board.key.join('') + '.' + board.words.map(encodeURIComponent).join('~');
  /** The board from a key link, or null when it is damaged. */
  function readKeyLink(hash) {
    const m = /^#\/word-spies\/key\/([rb])\.([rbnx]{25})\.(.+)$/.exec(hash);
    if (!m) return null;
    let words;
    try { words = m[3].split('~').map((w) => decodeURIComponent(w).replace(/\s+/g, ' ').trim()); } catch { return null; }
    if (words.length !== 25 || words.some((w) => !w || w.length > 30 || App.creator.badChars(w))) return null;
    return { first: m[1], board: { words, key: m[2].split('') } };
  }

  const EYE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  const SWAP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h15l-4-4M20 16H5l4 4"/></svg>';
  const QR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3.5" y="3.5" width="6" height="6" rx="1"/><rect x="14.5" y="3.5" width="6" height="6" rx="1"/><rect x="3.5" y="14.5" width="6" height="6" rx="1"/><path d="M14 14h3v3h-3zM18 18h2.5v2.5H18zM14 20.5h1.5M20.5 14v1.5"/></svg>';
  /** For the card's font size: the longest piece of the word, so long words get smaller and short ones bigger. */
  const lenOf = (w) => Math.max(5, ...String(w).split(/[\s-]+/).map((p) => p.length));
  const MASK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9c3-1.5 6-1.5 9 0 3-1.5 6-1.5 9 0-.3 4.6-2.7 7-5 7-1.8 0-3-1.3-4-3-1 1.7-2.2 3-4 3-2.3 0-4.7-2.4-5-7z"/><path d="M7 11.5h2M15 11.5h2"/></svg>';

  const css = `
  .ws, .ws-key { --ws-red: #D6453D; --ws-blue: #3A78C9; --ws-neutral: #E9DFC7; --ws-traitor: #231F2A; }
  .ws { width: 100%; max-width: 620px; display: flex; flex-direction: column; align-items: center; gap: 12px; }
  [data-theme="dark"] .ws, [data-theme="dark"] .ws-key { --ws-neutral: #6E6656; }
  .ws-teams { display: flex; gap: 8px; width: 100%; }
  /* the teams read like the stat bar of every game: ink outline and a small ledge; the team at turn gets its colour */
  .ws-team { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; padding: 6px 10px; border: 2px solid var(--edge); border-radius: 12px; background: var(--surface); box-shadow: 0 2px 0 var(--edge); transition: background .2s, border-color .2s; }
  .ws-team.on { background: color-mix(in srgb, var(--tc) 16%, var(--surface)); border-color: var(--tc); box-shadow: 0 2px 0 var(--tc); }
  .ws-team .sw { width: 14px; height: 14px; border-radius: 4px; flex: none; background: var(--tc); border: 1.5px solid var(--ill-ink); }
  .ws-team div { min-width: 0; }
  .ws-team b { display: block; font: 800 13.5px var(--round, inherit); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .ws-team small { display: block; font-size: 11px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .ws-team .left { margin-left: auto; font: 900 22px var(--round, inherit); font-variant-numeric: tabular-nums; }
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
  .ws-panel .ws-note { font-size: 12.5px; }
  .ws-panel.slim { flex-direction: row; align-items: baseline; flex-wrap: wrap; justify-content: center; gap: 2px 8px; padding: 7px 12px; border-radius: 12px; border-left: 6px solid var(--tc); box-shadow: 0 2px 0 var(--edge); }
  .ws-panel.slim .ws-turn { font-size: 15px; }
  .ws-panel.slim p { font-size: 13px; }
  .ws-acts { display: flex; justify-content: center; gap: clamp(12px, 5vw, 28px); width: 100%; padding: 2px 0; }
  .ws-act { display: flex; flex-direction: column; align-items: center; gap: 5px; min-width: 66px; padding: 0; border: 0; background: none; color: var(--ink); font: 700 12.5px var(--round, inherit); cursor: pointer; -webkit-tap-highlight-color: transparent; }
  .ws-act i { width: 52px; height: 52px; border-radius: 50%; display: grid; place-items: center; background: var(--surface); border: 2px solid var(--edge); box-shadow: 0 3px 0 var(--edge); transition: transform .12s, background .2s; }
  .ws-act svg { width: 24px; height: 24px; }
  .ws-act:active i { transform: translateY(2px); box-shadow: 0 1px 0 var(--edge); }
  .ws-act:disabled { opacity: .4; cursor: default; }
  .ws-act.go i { background: var(--tc); color: #fff; border-color: var(--ill-ink); box-shadow: 0 3px 0 var(--ill-ink); animation: ws-pulse 1.1s ease-in-out infinite; }
  .ws-act.go { color: var(--tc); }
  @keyframes ws-pulse { 50% { transform: scale(1.09); } }
  .ws-hint { display: inline-flex; align-items: stretch; border: 2px solid var(--ill-ink); border-radius: 12px; overflow: hidden; box-shadow: 0 3px 0 var(--ill-ink); background: var(--p-paper); color: var(--ill-ink); }
  .ws-hint span { padding: 6px 14px; font: 900 20px var(--round, inherit); letter-spacing: .03em; text-transform: uppercase; }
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
  .ws-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: clamp(4px, 1.4vw, 8px); width: 100%; container-type: inline-size; }
  .ws-card { position: relative; aspect-ratio: 4 / 3.3; min-width: 0; padding: 2px; border-radius: clamp(8px, 2.4vw, 14px); border: 2px solid var(--ill-ink); background: var(--p-paper); color: var(--ill-ink); box-shadow: 0 3px 0 var(--ill-ink); font: inherit; font-weight: 800; font-size: clamp(11px, 3.4vw, 20px); font-size: clamp(10px, min(4.6cqi, max(22cqi / var(--len, 6), 3.4cqi)), 27px); line-height: 1.1; letter-spacing: -.01em; text-transform: capitalize; display: grid; place-items: center; text-align: center; overflow: hidden; overflow-wrap: anywhere; hyphens: auto; cursor: pointer; transition: transform .12s, box-shadow .12s, background .25s; -webkit-tap-highlight-color: transparent; }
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
  /* a turned bystander belongs to nobody: just faded and disabled, still easy to read */
  .ws-card.rev.k-n { background: var(--p-paper); color: var(--ill-ink); opacity: .42; filter: grayscale(1); box-shadow: none; transform: translateY(2px); border-style: dashed; }
  .ws-card.rev.k-n span { opacity: 1; text-decoration: none; }
  .ws-card svg { position: absolute; width: 42%; height: 42%; left: 29%; top: 8%; opacity: .35; }
  .ws.over .ws-card:not(.rev) { background: color-mix(in srgb, var(--kc) 38%, var(--p-paper)); }
  .ws-key { width: 100%; display: flex; flex-direction: column; align-items: center; gap: 10px; }
  .ws-key .ws-card { cursor: default; box-shadow: 0 2px 0 var(--ill-ink); color: #fff; }
  .ws-key .ws-grid { gap: 5px; }
  .ws-key .ws-card { font-size: clamp(8px, min(4cqi, max(22cqi / var(--len, 6), 3cqi)), 18px); }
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
  .ws-send { display: flex; gap: 8px; width: 100%; max-width: 380px; }
  .ws-send .ws-input { flex: 1; min-width: 0; }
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
  @media (prefers-reduced-motion: reduce) { .ws-card.rev, .ws-act.go i { animation: none; } }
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
      { by: 'IAMichan', date: '2026-12-16', what: T('The starting team is drawn, no number to pick: guess until you hit a wrong word, a log of the turns, and the key on your own phone in every round. Bigger words, a slimmer bar on top and you pass the turn by hand. New word lists: well-known words with more than one meaning, so one hint can link several cards. Duo: 15 agents, 9 turns and sudden death.', 'Het beginnende team wordt geloot, geen getal meer kiezen: raad door tot je een fout woord kiest, een logboek van de beurten, en de sleutel op je eigen telefoon in elke ronde. Grotere woorden, een slankere balk bovenin en je wisselt de beurt zelf. Nieuwe woordenlijsten: bekende woorden met meer dan één betekenis, zodat één hint meerdere kaarten kan verbinden. Duo: 15 agenten, 9 beurten en sudden death.') }],
    tune: TUNE,
    name: T('Word Spies', 'Woordspionnen'),
    cat: 'words',
    surprise: false, // needs at least two players: not for 'Surprise me'
    desc: T('Two teams, one hint word at a time. Find your agents, avoid the traitor.', 'Twee teams, steeds één hintwoord. Vind je agenten, ontloop de verrader.'),
    tags: 'team party hint clue woord word association raden guess handler spion agent verrader traitor groep group codenames codenamen code names',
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
      <li>Only the handlers know which word is which: they look at the <b>key</b> under the grid. Optional: with <b>Key on your phone</b> each handler scans a QR code and keeps the key on their own phone, so nobody has to look at the shared screen for it.</li></ul>
      <h3>A turn</h3><ul><li>The handler says <b>one hint word</b> out loud that fits as many of the team's agents as possible. Nothing needs to be typed or picked on the screen.</li>
      <li>The guessers talk it over and tap a word, then tap it again to reveal it. <b>Own agent</b>: guess on. <b>Bystander</b>: the turn ends. <b>The other team's agent</b>: the turn ends and that agent counts for them.</li>
      <li>There is <b>no limit</b>: keep guessing until you hit a wrong word, or pass the turn whenever you like, also without guessing.</li>
      <li>Turns switch <b>by hand</b>: after a wrong word, or when you want to stop, tap <b>Pass turn</b>.</li></ul>
      <h3>Winning</h3><ul><li>The first team whose agents are all revealed wins, even when the other team revealed the last one.</li>
      <li>Reveal the <b>traitor</b> and your team loses at once.</li></ul>
      <h3>Hints</h3><ul><li>One word, about the meaning. Not a word that is still on the grid, nor part of one or a form of one (no "horse" while "horseshoe" is open).</li>
      <li>No letters, positions or rhymes, and no pointing or faces: the handler says the hint and nothing else.</li></ul>
      <h3>Duo on two devices</h3>
      <p>Play Nearby or Online as a pair, together against the game. You share one grid; each of you has your own key with <b>9 agents</b> and <b>3 traitors</b>. 3 agents are agents on both keys. Of your 3 traitors, one is a traitor for your partner too, one is your partner's agent and one is a bystander for your partner. That makes <b>15 agents</b> to find together. A green edge marks your agents, a dark edge your traitors.</p>
      <ul><li>Take turns giving a hint: type one word. Your partner guesses against <b>your</b> key, at least once and as long as they keep hitting agents: there is no limit.</li>
      <li>A bystander ends the turn and gets a mark from that side; it may still be an agent on the other key. A traitor: you both lose.</li>
      <li>You have <b>9 turns</b>. Once all your own agents are found, your partner gives every hint after that.</li>
      <li>Turns run out with agents left: <b>sudden death</b>. No more hints; each of you taps words you think are your partner's agents. One bystander or traitor and you both lose.</li></ul>`,
    `<p>Een teamspel voor 4 of meer mensen op één toestel. Verdeel je in <b>Rood</b> en <b>Blauw</b>; elk team kiest een <b>contactpersoon</b>. De anderen zijn de raders.</p>
      <h3>Het raster</h3><ul><li>25 woorden: <b>9 agenten</b> van het team dat begint, <b>8</b> van het andere team, 7 omstanders en 1 <b>verrader</b>. Welk team begint wordt elke ronde geloot, en dat is altijd het team met 9 agenten.</li>
      <li>Alleen de contactpersonen weten wat wat is: zij kijken op de <b>sleutel</b> onder het raster. Hoeft niet, maar kan: met <b>Sleutel op je telefoon</b> scant elke contactpersoon een QR-code en heeft de sleutel op de eigen telefoon, zodat niemand daarvoor op het gedeelde scherm hoeft te kijken.</li></ul>
      <h3>Een beurt</h3><ul><li>De contactpersoon zegt hardop <b>één hintwoord</b> dat bij zoveel mogelijk agenten van het team past. Op het scherm hoef je niets in te typen of te kiezen.</li>
      <li>De raders overleggen en tikken een woord aan, en nog eens om het om te draaien. <b>Eigen agent</b>: raad verder. <b>Omstander</b>: de beurt is voorbij. <b>Agent van het andere team</b>: de beurt is voorbij en die agent telt voor hen.</li>
      <li>Er is <b>geen maximum</b>: raad door tot je een fout woord kiest, of wissel de beurt wanneer je wilt, ook zonder te raden.</li>
      <li>De beurt wissel je <b>zelf</b>: na een fout woord, of als je wilt stoppen, tik je op <b>Beurt wisselen</b>.</li></ul>
      <h3>Winnen</h3><ul><li>Het team waarvan als eerste alle agenten zijn omgedraaid, wint. Ook als het andere team de laatste omdraaide.</li>
      <li>Draai je de <b>verrader</b> om, dan verliest je team meteen.</li></ul>
      <h3>Hints</h3><ul><li>Eén woord, over de betekenis. Geen woord dat nog open op het raster ligt, en ook geen deel of vorm ervan (geen "paard" zolang "paardenstaart" open ligt).</li>
      <li>Geen letters, plaatsen of rijmwoorden, en niet wijzen of gezichten trekken: de contactpersoon zegt de hint en verder niets.</li></ul>
      <h3>Duo op twee toestellen</h3>
      <p>Speel Dichtbij of Online met z'n tweeën, samen tegen het spel. Jullie delen één raster; ieder heeft een eigen sleutel met <b>9 agenten</b> en <b>3 verraders</b>. 3 agenten zijn op beide sleutels agent. Van je 3 verraders is er één ook voor je partner een verrader, één is een agent van je partner en één is voor je partner een omstander. Samen zoeken jullie dus <b>15 agenten</b>. Een groene rand voor jouw agenten, een donkere rand voor jouw verraders.</p>
      <ul><li>Om de beurt geef je een hint: typ één woord. Je partner raadt tegen <b>jouw</b> sleutel, minstens één keer en zolang het agenten zijn: er is geen maximum.</li>
      <li>Een omstander beëindigt de beurt en krijgt een streepje van die kant; voor de andere sleutel kan het nog een agent zijn. Een verrader: jullie verliezen allebei.</li>
      <li>Jullie hebben <b>9 beurten</b>. Zijn al je eigen agenten gevonden, dan geeft je partner vanaf dan alle hints.</li>
      <li>Zijn de beurten op en zijn er nog agenten over: <b>sudden death</b>. Geen hints meer; ieder tikt woorden aan die volgens jou agenten van je partner zijn. Eén omstander of verrader en jullie verliezen allebei.</li></ul>`),
    controls: [
      { keys: ['Arrows', 'Tab'], pad: 'dpad', do: T('Move between words and buttons', 'Tussen woorden en knoppen bewegen') },
      { keys: 'Enter', pad: 'A', touch: T('Tap a word twice', 'Tik twee keer op een woord'), do: T('Select a word, then reveal it', 'Woord kiezen en dan omdraaien') },
      { keys: 'Esc', do: T('Deselect the word', 'Woord niet meer kiezen') },
      { keys: 'Enter', pad: 'A', touch: T('Tap Pass turn', 'Tik op Beurt wisselen'), do: T('Hand the turn to the other team, at any moment', 'De beurt aan het andere team geven, op elk moment') },
      { keys: 'Enter', pad: 'A', touch: T('Tap Key', 'Tik op Sleutel'), do: T('Show the key to the handler', 'De sleutel aan de contactpersoon tonen') },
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
        return h('div', { class: 'ws-grid' }, board.words.map((w, i) => h('div', { class: 'ws-card k-' + board.key[i] + (revealed && revealed[i] ? ' rev' : ''), style: { '--len': lenOf(w) }, html: (board.key[i] === TRAITOR ? MASK : '') }, h('span', null, w))));
      }
      const legend = () => h('div', { class: 'ws-legend' },
        h('span', null, h('i', { style: { background: TEAM.r.color } }), T('Red agent', 'Rode agent')),
        h('span', null, h('i', { style: { background: TEAM.b.color } }), T('Blue agent', 'Blauwe agent')),
        h('span', null, h('i', { style: { background: 'var(--ws-neutral)' } }), T('Bystander', 'Omstander')),
        h('span', null, h('i', { style: { background: 'var(--ws-traitor)' } }), T('Traitor', 'Verrader')));

      function keyPage(board, first) {
        const n = (t) => board.key.filter((k) => k === t).length;
        root.append(h('div', { class: 'ws' },
          h('div', { class: 'ws-panel turn', style: { '--tc': TEAM[first].color } },
            h('p', null, h('b', null, T('Handler key', 'Sleutel voor de contactpersoon'))),
            h('p', { class: 'ws-turn' }, TEAM[first].team + T(' starts', ' begint')),
            h('p', null, T('Keep this screen to yourself. ', 'Houd dit scherm voor jezelf. ') + TEAM[first].team + T(' has ' + n(first) + ' agents, ', ' heeft ' + n(first) + ' agenten, ') + TEAM[other(first)].team + T(' has ' + n(other(first)) + '. Turned cards show on the shared screen.', ' heeft er ' + n(other(first)) + '. Omgedraaide kaarten zie je op het gedeelde scherm.'))),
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
      /* st: v 3 · first: starting team · rev: revealed cards · turn · phase guess | over · run: agents found this turn
         · log: one entry per turn, [{ t: team, h: [kinds revealed] }] */
      function fresh() {
        const first = firstOf(ctx.seed);
        return { v: 3, seed: ctx.seed >>> 0, lang, first, rev: Array(25).fill(false), turn: first, phase: 'guess', run: 0, bestRun: 0, turns: 1, log: [{ t: first, h: [] }], teams: teams, counts: normal(tuned) ? null : tuned };
      }
      /** A save from an older version: Red always started (before v2), and a turn began with a number to pick (v2). */
      function upgrade(s) {
        if (s.v === 3) return s;
        return Object.assign(s, { v: 3, first: s.first || RED, phase: s.phase === 'over' ? 'over' : 'guess', run: s.phase === 'guess' ? s.run || 0 : 0, log: [{ t: s.turn, h: [] }] });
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
          h('p', null, h('b', null, T('Teams', 'Teams')), T(': the first name in each team is the handler and gives the hints. Which team starts is drawn. Handlers can put the key on their own phone if they like.', ': de eerste naam in elk team is de contactpersoon en geeft de hints. Welk team begint wordt geloot. Contactpersonen kunnen de sleutel desgewenst op hun eigen telefoon zetten.')),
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
        ui.panel = h('div', { class: 'ws-panel slim', 'aria-live': 'polite' });
        ui.grid = h('div', { class: 'ws-grid' });
        ui.log = h('div', { class: 'ws-log', 'aria-label': T('Turns so far', 'Beurten tot nu toe') });
        cards = board.words.map((w, i) => {
          const b = h('button', { class: 'ws-card', type: 'button', style: { '--len': lenOf(w) }, onclick: () => tap(i) }, h('span', null, w));
          ui.grid.appendChild(b);
          return b;
        });
        const act = (icon, label, onclick) => h('button', { class: 'ws-act', type: 'button', onclick }, h('i', { html: icon, 'aria-hidden': 'true' }), h('span', null, label));
        ui.pass = act(SWAP, T('Pass turn', 'Beurt wisselen'), () => { if (canPass()) endTurn(); });
        wrap.append(ui.teams, ui.panel, ui.grid,
          h('div', { class: 'ws-acts' }, act(EYE, T('Key', 'Sleutel'), showKey), ui.pass,
            ...(App.qr && App.qr.svg ? [act(QR, T('Key on phone', 'Op je telefoon'), showQr)] : [])),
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
        const next = TEAM[other(st.turn)];
        ui.pass.disabled = !canPass();
        ui.pass.classList.toggle('go', st.phase === 'pass');
        ui.pass.style.setProperty('--tc', next.color);
        ui.pass.setAttribute('aria-label', T('Pass turn to ', 'Beurt naar ') + next.team);
        if (st.phase === 'guess') {
          ui.panel.replaceChildren(
            h('p', { class: 'ws-turn' }, team.team + T(' is up', ' is aan zet')),
            h('p', null, sel >= 0 ? T('Tap "' + board.words[sel] + '" again to reveal it.', 'Tik nog eens op "' + board.words[sel] + '" om het om te draaien.')
              : st.run ? T('Right! Guess on, or pass the turn.', 'Goed! Raad verder, of wissel de beurt.')
              : [(who ? h('b', null, who) : T('The handler', 'De contactpersoon')), T(' says a hint. Tap a word twice.', ' zegt een hint. Tik twee keer op een woord.')]));
        } else if (st.phase === 'pass') {
          ui.panel.replaceChildren(
            h('p', { class: 'ws-turn' }, st.why || T('Wrong word.', 'Fout woord.')),
            h('p', null, T('Tap Pass turn: then ' + next.team + ' is up.', 'Tik op Beurt wisselen: dan is ' + next.team + ' aan zet.')));
        } else ui.panel.replaceChildren(h('p', { class: 'ws-turn' }, ui.overTitle || ''), h('p', null, ui.overText || ''));
        renderLog();
      }
      /** The turns so far, per team, with what each one turned up. */
      function renderLog() {
        const done = st.log.filter((e) => e.h.length);
        ui.log.hidden = !done.length;
        if (!done.length) return;
        ui.log.replaceChildren(...[RED, BLUE].map((t) => {
          const mine = st.log.filter((e) => e.t === t);
          return h('div', { style: { '--tc': TEAM[t].color } }, h('h4', null, TEAM[t].team),
            h('ol', null, mine.some((e) => e.h.length) ? mine.map((e, n) => (e.h.length ? h('li', null, h('b', null, T('Turn ', 'Beurt ') + (n + 1)),
              h('span', null, e.h.map((k) => h('i', { style: { background: kindColor(k) }, title: kindName(k) })))) : null))
              : h('li', { class: 'none' }, T('No turns yet', 'Nog geen beurten'))));
        }));
      }
      const kindName = (k) => (k === RED ? T('red agent', 'rode agent') : k === BLUE ? T('blue agent', 'blauwe agent') : k === NEUTRAL ? T('bystander', 'omstander') : T('traitor', 'verrader'));

      /** Passing is by hand, at any moment of the game (also before a guess); after a wrong word it is the only way on. */
      const canPass = () => st.phase !== 'over';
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
          // no limit: the team guesses on until it hits a wrong word or stops
          st.run++; st.bestRun = Math.max(st.bestRun, st.run);
          ctx.sfx.good();
          save(); return render();
        }
        // a wrong word: the turn is over, and the team hands it over by hand
        ctx.sfx.bad(); ctx.vibrate(20);
        st.phase = 'pass';
        st.why = k === NEUTRAL ? T('A bystander: turn over.', 'Een omstander: beurt voorbij.') : T('The other team\'s agent: turn over.', 'Agent van het andere team: beurt voorbij.');
        save(); render();
      }
      function endTurn() {
        st.turn = other(st.turn); st.run = 0; st.turns++; sel = -1;
        st.phase = 'guess'; st.why = null;
        st.log.push({ t: st.turn, h: [] });
        ctx.sfx.tap();
        ctx.toast(T(TEAM[st.turn].team + "'s turn.", TEAM[st.turn].team + ' is aan de beurt.'));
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
            const qr = App.qr && App.qr.svg ? App.qr.svg(keyUrl(board, st.first), 3) : null;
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

      /** Optional: the handlers scan a QR code to keep the key on their own phone. The shared screen shows only the code. */
      function showQr() {
        App.modal((close) => [
          h('h2', null, T('Key on your phone', 'Sleutel op je telefoon')),
          h('p', { class: 'sub' }, T('Optional. Handlers scan this code with their own phone and have the key there for this round, so nobody has to look at the key on this screen.', 'Hoeft niet. Contactpersonen scannen deze code met hun eigen telefoon en hebben de sleutel daar voor deze ronde, zodat niemand op dit scherm naar de sleutel hoeft te kijken.')),
          h('div', { class: 'ws-qr' }, h('div', { class: 'qr-box', html: App.qr.svg(keyUrl(board, st.first), 3) }),
            h('span', null, T('This screen does not show the key. Turned cards show here, on the shared screen.', 'Dit scherm toont de sleutel niet. Omgedraaide kaarten zie je hier, op het gedeelde scherm.'))),
          h('div', { class: 'actions' }, h('button', { class: 'btn primary', onclick: close }, T('Done', 'Klaar')))]);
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
          // g: hint giver (0 host, 1 guest) · p: phase clue | guess | sd (sudden death) | over · w: hint word · k: turns used
          // f: found agents (bitmask) · b: bystander marks per key · e: end ('win' | 'traitor' | 'sd') · x/xk: last tap and the key it was checked on · c: taps
          return { L: lang, g: 0, p: 'clue', w: '', k: 0, f: 0, b: [0, 0], e: null, x: -1, xk: 0, c: 0, run: 0, best: 0 };
        }
        function build(L) {
          if (dboard && dboard.L === L && dboard.r === round) return;
          dboard = makeDuo(roundSeed(round), L); dboard.L = L; dboard.r = round;
          grid.replaceChildren();
          dcards = dboard.words.map((w, i) => { const b = h('button', { class: 'ws-card', type: 'button', style: { '--len': lenOf(w) }, onclick: () => tapD(i) }, h('span', null, w)); grid.appendChild(b); return b; });
        }

        /* host: apply an intent from player `who` */
        function apply(who, m) {
          if (!s || s.p === 'over') return;
          if (m.t === 'clue' && s.p === 'clue' && who === s.g) {
            const w = String(m.w || '').trim().slice(0, 24);
            if (!w || /\s/.test(w)) return;
            Object.assign(s, { p: 'guess', w, k: s.k + 1, run: 0 });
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
          Object.assign(s, { w: '', run: 0 });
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
          const hint = () => h('div', { class: 'ws-hint' }, h('span', null, s.w));
          const selTxt = () => h('p', null, dsel >= 0 ? T('Tap "' + dboard.words[dsel] + '" again to reveal it.', 'Tik nog eens op "' + dboard.words[dsel] + '" om het om te draaien.') : T('Tap a word twice to reveal it.', 'Tik twee keer op een woord om het om te draaien.'));
          if (sd) {
            panel.replaceChildren(h('p', { class: 'ws-turn' }, T('Sudden death', 'Sudden death')),
              ...(left(s, 1 - me)
                ? [h('p', null, T('No more hints. Tap words you think are agents of ' + opp + '. One wrong word and you both lose.', 'Geen hints meer. Tik woorden aan die volgens jou agenten van ' + opp + ' zijn. Eén fout woord en jullie verliezen allebei.')), selTxt()]
                : [h('p', null, T('All agents of ' + opp + ' are found: ' + opp + ' guesses the rest.', 'Alle agenten van ' + opp + ' zijn gevonden: ' + opp + ' raadt de rest.'))]));
          } else if (s.p === 'clue' && giving) {
            const inp = h('input', { class: 'ws-input', type: 'text', maxlength: '24', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: T('One hint word', 'Eén hintwoord'), 'aria-label': T('Hint word', 'Hintwoord'), onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); send(); } } });
            const send = () => {
              const w = inp.value.trim();
              if (!w || /\s/.test(w)) { App.toast(T('Type one word', 'Typ één woord')); return inp.focus(); }
              if (dboard.words.some((x, i) => !bit(s.f, i) && mkwKey(x) === mkwKey(w))) { App.toast(T('That word is on the board', 'Dat woord ligt op het bord')); return inp.focus(); }
              ctx.sfx.tap(); act({ t: 'clue', w });
            };
            panel.replaceChildren(h('p', { class: 'ws-turn' }, T('Your hint', 'Jouw hint')),
              h('p', null, T('Look at your green edges and type one hint word for your partner.', 'Kijk naar je groene randen en typ één hintwoord voor je partner.')),
              h('div', { class: 'ws-send' }, inp, ctx.btn(T('Give hint', 'Hint geven'), send, 'primary')));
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
      if (/^#\/word-spies\/key\//.test(App.nav.hash())) {
        const link = readKeyLink(App.nav.hash());
        if (link) return keyPage(link.board, link.first);
        const km = /^#\/word-spies\/key\/([0-9a-z]{1,7})\.(en|nl)$/.exec(App.nav.hash());
        if (km) { const seed = parseInt(km[1], 36), first = firstOf(seed); return keyPage(makeBoard(seed, km[2], null, null, first), first); }
        root.append(ctx.placeholder({ big: true, alert: true, art: 'x', text: T('This key link is damaged.', 'Deze sleutellink is beschadigd.') }));
        return;
      }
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
