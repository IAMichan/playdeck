(function () {
  const T = App.T;
  // Themes per language. English is the default.
  const THEMES_NL = {"Dieren": "hond kat paard koe schaap geit varken kip eend gans muis rat konijn haas vos wolf beer leeuw tijger zebra giraffe olifant aap egel uil mol das otter zalm haai walvis dolfijn kikker slang", "Fruit": "appel peer banaan kiwi mango druif citroen limoen meloen ananas pruim perzik kers aardbei framboos braam bes vijg dadel papaja lychee abrikoos mandarijn kokosnoot grapefruit", "Beroepen": "bakker slager kapper dokter leraar piloot boer visser kok ober schilder smid tuinman notaris rechter advocaat zanger acteur danser agent soldaat koster dominee monteur", "Landen": "spanje frankrijk duitsland polen zweden noorwegen finland ierland portugal turkije egypte marokko china japan india peru chili cuba canada mexico rusland kenia", "Sport": "voetbal hockey tennis golf judo karate boksen zwemmen roeien zeilen surfen turnen rugby honkbal korfbal handbal darten biljart schaken atletiek wielrennen polo squash", "Keuken": "pan pot mes vork lepel bord kom kopje schaal oven fornuis zeef garde rasp kurk kraan aanrecht koelkast pollepel trechter deegrol schort mixer theedoek", "Muziek": "piano gitaar viool cello harp fluit trommel drum bas orgel tuba hoorn banjo koor zang noot ritme maat akkoord melodie refrein concert dirigent opera trompet", "Natuur": "bos boom blad tak wortel bloem gras mos heide duin strand zee rivier beek meer berg heuvel dal rots grot wolk regen wind zon maan ster vulkaan", "Vervoer": "auto bus tram trein metro fiets step boot schip kano jacht pont taxi vrachtwagen tractor scooter brommer vliegtuig raket ballon zeppelin kar slee camper", "Kleding": "jas broek rok jurk trui vest blouse sok schoen laars sandaal pet hoed muts sjaal das riem pyjama badpak shirt colbert handschoen overall poncho", "Kleuren": "rood geel blauw groen oranje paars roze bruin zwart wit grijs beige goud zilver brons turquoise indigo violet magenta karmijn oker olijf azuur zalm", "Lichaam": "hoofd haar oog oor neus mond tand tong kin nek arm hand vinger duim buik rug been knie voet teen hiel hart long maag lever nier", "Vogels": "mus merel spreeuw duif valk arend havik reiger ooievaar zwaan gans haan kraai ekster specht pinguin papegaai kanarie meeuw zwaluw kievit fazant pauw struisvogel flamingo kolibrie", "Groente": "kool prei sla tomaat wortel komkommer paprika spinazie andijvie biet radijs bonen erwten courgette aubergine pompoen broccoli bloemkool asperge selderij knoflook champignon venkel witlof spruitjes", "Weer": "regen zon wind storm hagel sneeuw mist wolk onweer bliksem donder ijzel dauw vorst hitte bui orkaan tornado regenboog motregen windstil hagelbui zonneschijn", "In huis": "bank stoel tafel bed kast lamp deur raam trap muur vloer dak zolder kelder gang douche bad spiegel kussen deken gordijn tapijt plant klok", "School": "pen potlood gum schrift boek tas schaar lijm liniaal bord krijt les klas juf meester toets rapport pauze gym rekenen dictee agenda etui passer", "Vakantie": "koffer tent camping strand hotel paspoort ticket kaart vliegveld zwembad ijsje slippers duiken snorkel bergen wandelen foto souvenir caravan zonnebril", "Feest": "taart slinger ballon cadeau kaars muziek dansen gast confetti hoed toeter limonade chips spel verjaardag lampion polonaise karaoke disco feestmuts", "Ruimte": "maan ster aarde mars venus jupiter saturnus uranus neptunus komeet planeet raket heelal baan krater meteoor satelliet astronaut telescoop melkweg nevel ufo eclips lichtjaar", "Gereedschap": "hamer zaag boor tang schroef spijker moer bout beitel vijl schaaf ladder emmer kwast verf lijm waterpas duimstok rolmaat schep hark bijl zaklamp", "Zee": "golf zand schelp krab vis kwal zeester zeehond boot zeil anker vuurtoren eb vloed meeuw koraal wier oester mossel garnaal haring zeewier", "Snoep en gebak": "drop snoep lolly koek cake wafel donut muffin kaneel suiker room chocolade marsepein spekje zuurtje toffee praline noga speculaas gebak tompoes soes pepernoot oliebol stroopwafel", "Spelletjes": "schaak dammen domino puzzel galgje bingo ganzenbord pion koning dame toren loper hinkelen tikkertje knikkers jojo tol kwartet pesten dobbelsteen kiekeboe", "Computer": "muis scherm toets laptop tablet code app chip data server router kabel printer webcam modem wifi website link menu icoon cursor bestand map wachtwoord download internet software", "Kriebelbeestjes": "mier bij wesp vlieg mug vlinder rups kever krekel sprinkhaan libelle mot luis vlo spin slak worm pissebed oorworm hommel termiet kakkerlak wants teek duizendpoot", "Bloemen": "roos tulp lelie iris narcis krokus orchidee zonnebloem madeliefje klaproos lavendel margriet viooltje dahlia anjer hyacint aster papaver begonia geranium petunia fresia gerbera hortensia kamille korenbloem"};
  const THEMES_EN = {"Animals": "dog cat horse cow sheep goat pig hen duck goose mouse rat rabbit hare fox wolf bear lion tiger zebra giraffe elephant monkey hedgehog owl mole badger otter salmon shark whale dolphin frog snake", "Fruit": "apple pear banana kiwi mango grape lemon lime melon pineapple plum peach cherry strawberry raspberry blackberry berry fig date papaya lychee apricot tangerine coconut grapefruit", "Jobs": "baker butcher barber doctor teacher pilot farmer fisher cook waiter painter smith gardener lawyer judge nurse singer actor dancer officer soldier vicar mechanic plumber vet", "Countries": "spain france germany poland sweden norway finland ireland portugal turkey egypt morocco china japan india peru chile cuba canada mexico russia kenya italy greece", "Sport": "football hockey tennis golf judo karate boxing swimming rowing sailing surfing rugby baseball handball darts snooker chess athletics cycling polo squash cricket skiing", "Kitchen": "pan pot knife fork spoon plate bowl cup dish oven stove sieve whisk grater cork tap sink fridge ladle funnel apron mixer teatowel kettle toaster", "Music": "piano guitar violin cello harp flute drum bass organ tuba horn banjo choir song note rhythm beat chord melody chorus concert opera trumpet tempo", "Nature": "forest tree leaf branch root flower grass moss heath dune beach sea river stream lake mountain hill valley rock cave cloud rain wind sun moon star volcano", "Transport": "car bus tram train metro bike scooter boat ship canoe yacht ferry taxi lorry tractor moped plane rocket balloon zeppelin cart sledge van", "Clothing": "coat trousers skirt dress jumper vest blouse sock shoe boot sandal cap hat beanie scarf tie belt pyjamas swimsuit shirt blazer glove overalls poncho", "Colours": "red yellow blue green orange purple pink brown black white grey beige gold silver bronze turquoise indigo violet magenta crimson ochre olive azure salmon", "Body": "head hair eye ear nose mouth tooth tongue chin neck arm hand finger thumb belly back leg knee foot toe heel heart lung stomach liver kidney", "Birds": "sparrow blackbird starling pigeon falcon eagle hawk heron stork swan goose cockerel crow magpie woodpecker penguin parrot canary seagull swallow robin pheasant peacock ostrich flamingo", "Vegetables": "cabbage leek lettuce tomato carrot cucumber pepper spinach endive beetroot radish beans peas courgette aubergine pumpkin broccoli cauliflower asparagus celery garlic mushroom fennel onion sprouts", "Weather": "rain sun wind storm hail snow fog cloud thunder lightning sleet dew frost heat shower hurricane tornado rainbow drizzle breeze sunshine mist gale", "At home": "sofa chair table bed cupboard lamp door window stairs wall floor roof attic cellar hall shower bath mirror cushion blanket curtain carpet plant clock", "School": "pen pencil eraser notebook book bag scissors glue ruler board chalk lesson class teacher test report break gym maths spelling diary compass desk", "Holiday": "suitcase tent campsite beach hotel passport ticket map airport pool lolly sandals diving snorkel mountains hiking photo souvenir caravan sunglasses sunscreen", "Party": "cake streamer balloon present candle music dancing guest confetti hat lemonade crisps game birthday lantern karaoke disco cupcake pinata", "Space": "moon star earth mars venus jupiter saturn uranus neptune comet planet rocket universe orbit crater meteor satellite astronaut telescope galaxy nebula ufo eclipse alien", "Tools": "hammer saw drill pliers screw nail nut bolt chisel file plane ladder bucket brush paint glue level tape spade rake axe torch spanner", "Sea": "wave sand shell crab fish jellyfish starfish seal boat sail anchor lighthouse tide coral seaweed oyster mussel shrimp herring dolphin whale gull harbour", "Sweets and cakes": "liquorice sweets lollipop biscuit cake waffle doughnut muffin cinnamon sugar cream chocolate marzipan toffee fudge praline nougat gingerbread pastry eclair brownie cookie tart flapjack", "Games": "chess draughts dominoes puzzle hangman bingo pawn king queen rook bishop knight hopscotch tag marbles yoyo cards dice snap ludo charades", "Computer": "mouse screen key laptop tablet code app chip data server router cable printer webcam modem wifi website link menu icon cursor file folder password download internet software", "Creepy crawlies": "ant bee wasp fly mosquito butterfly caterpillar beetle cricket grasshopper dragonfly moth louse flea spider snail worm woodlouse earwig bumblebee termite cockroach ladybird tick centipede", "Flowers": "rose tulip lily iris daffodil crocus orchid sunflower daisy poppy lavender violet dahlia carnation hyacinth aster begonia geranium petunia freesia gerbera hydrangea camomile cornflower bluebell"};
  // Filler letters with roughly Dutch and English letter frequencies.
  const FILL_NL = 'eeeeeeeeeennnnnnaaaaaatttttiiiiirrrrroooooddddsssslllggggkkkvvhhhmmmuuubbppwwjjzzcfy';
  const FILL_EN = 'eeeeeeeeeeeetttttttttaaaaaaaaooooooooiiiiiiinnnnnnnsssssshhhhhhrrrrrrddddllllccccuuummmwwffggyyppbbvkjxqz';
  const DIRS = { e: [0, 1], s: [1, 0], se: [1, 1], ne: [-1, 1], w: [0, -1], n: [-1, 0], nw: [-1, -1], sw: [1, -1] };
  const SETS = { 8: ['e', 's', 'se', 'ne'], 10: ['e', 's', 'se', 'ne', 'w', 'n'], 12: Object.keys(DIRS) };
  const COUNT = { 8: 8, 10: 10, 12: 12 };
  // Highlighter colours (bright, semi-transparent on paper).
  const HUES = ['#F2D33A', '#7FD37A', '#FF8FB8', '#7DB8F5', '#FFA65A', '#5FD6CF', '#B79BF2', '#C9E25A', '#F57D6E', '#8CC8FF', '#F7B3E0', '#A6E3B0'];

  const DIRSETS = { fwd: ['e', 's', 'se', 'ne'], all: Object.keys(DIRS), diag: ['se', 'ne', 'nw', 'sw', 'w', 'n'], plus: ['e', 's'] };
  const variant = (ctx, k, d, ok) => {
    const lk = ctx.session && ctx.session.options;
    if (lk && k in lk) return ctx.option(k, d);
    if (ctx.mode !== 'solo') return d;
    const v = ctx.setting(k, d);
    return v === d || (ok && !ok.includes(v)) ? d : ctx.option(k, d);
  };
  const variantSeg = (ctx, k, opts, d) => ctx.mode !== 'solo' ? null : ctx.choice(opts, (opts.find((o) => o[0] === ctx.setting(k, d)) || [d])[0], (nv) => { ctx.setSetting(k, nv); ctx.clearSave(); ctx.restart(); }, k);
  const RACE = { 8: 120, 10: 180, 12: 270 };
  /* Sandbox values (docs/game-contract.md), relative to the grid size, so they work for 8×8, 10×10 and 12×12.
     A grid that can't hold them all gets as many words as fit (see mount). Levels and your own lists keep theirs. */
  const pct = (v) => v + '%';
  const TUNE = [
    { key: 'words', name: T('Words', 'Woorden'), desc: T('How many words are hidden, compared with normal.', 'Hoeveel woorden er verstopt zijn, vergeleken met normaal.'), min: 30, max: 150, step: 10, def: 100, restart: true, fmt: pct },
    { key: 'minLen', name: T('Shortest word', 'Kortste woord'), min: 3, max: 7, step: 1, def: 3, restart: true, fmt: (v) => T(v + ' letters', v + ' letters') },
    { key: 'race', name: T('Time race', 'Tijdrace'), desc: T('The clock in the Time race variant, compared with normal.', 'De klok in de variant Tijdrace, vergeleken met normaal.'), min: 25, max: 300, step: 5, def: 100, restart: true, fmt: pct },
  ];

  // Levels: bigger grids, more words, diagonal and backwards only, a secret list and finally against the clock.
  const WORLDS = [[T('Warm-up', 'Instap'), 1], [T('Criss-cross', 'Kriskras'), 13], [T('Mirror image', 'Spiegelbeeld'), 25], [T('Secret code', 'Geheimschrift'), 37], [T('Sprint', 'Sprint'), 49]];
  /* Endless levels (after the fixed 60): 12×12 and 13×13 grids (the largest the levels use), all directions or only
     diagonal and backwards, a secret list every other level and a clock every third. The words rise from 12 towards 15
     and the clock shrinks from 1.4 towards 1.0 times the par time. */
  function endlessCfg(k) {
    const G = App.levels;
    return { size: G.cycle(k, [12, 13, 13]), count: Math.round(G.grow(k, 12, 15.4, 40)), dirs: G.cycle(k, ['all', 'diag', 'all', 'diag', 'fwd']), blind: k % 2 ? 0 : 1, race: k % 3 === 0 ? G.grow(k, 1.4, 1, 30) : 0 };
  }
  function levelCfg(n, ek) {
    const w = Math.floor((n - 1) / 12), k = (n - 1) % 12;
    const o = ek ? endlessCfg(ek) : [
      { size: k < 6 ? 7 : 8, count: 5 + Math.floor(k / 3), dirs: k < 4 ? 'plus' : 'fwd' },
      { size: k < 6 ? 9 : 10, count: 8 + Math.floor(k / 4), dirs: 'all' },
      { size: k < 6 ? 10 : 11, count: 9 + Math.floor(k / 4), dirs: 'diag' },
      { size: k < 6 ? 10 : 12, count: 8 + Math.floor(k / 3), dirs: 'all', blind: 1 },
      { size: k < 6 ? 12 : 13, count: 11 + Math.floor(k / 4), dirs: k % 2 ? 'diag' : 'all', blind: k >= 9 ? 1 : 0 },
    ][w];
    const per = (o.blind ? 16 : 10) + (o.dirs === 'diag' ? 4 : 0) + o.size - 8;
    const time = ek ? (o.race ? Math.round(o.count * per * o.race / 5) * 5 : 0) : w === 4 ? Math.round(o.count * per * (1.6 - k * 0.03) / 5) * 5 : 0;
    const t3 = o.count * per, t2 = Math.round(t3 * 1.8);
    const options = { size: o.size, count: o.count, dirs: o.dirs, blind: o.blind || 0, time };
    const what = { plus: T('straight', 'recht'), fwd: T('forwards and diagonal', 'vooruit en schuin'), all: T('in all directions', 'in alle richtingen'), diag: T('only diagonal and backwards', 'alleen schuin en achterstevoren') }[o.dirs];
    const goal = T('Find ' + o.count + ' words, ' + what + (o.blind ? ', with a secret list' : '') + (time ? ', within ' + App.fmtTime(time) : ''),
      'Vind ' + o.count + ' woorden, ' + what + (o.blind ? ', met een geheime lijst' : '') + (time ? ', binnen ' + App.fmtTime(time) : ''));
    return { options, goal, stars: [time || 99999, Math.max(t2, t3 + 1), t3] };
  }

  function build(THEMES, FILL, n, theme, ctx, dirSet, count, minLen = 3) {
    const dirs = DIRSETS[dirSet] || SETS[n] || DIRSETS.all;
    const want = count || COUNT[n] || n;
    for (let attempt = 0; attempt < 40; attempt++) {
      const grid = Array(n * n).fill('');
      const cand = ctx.shuffle(THEMES[theme].split(' ').filter((w) => w.length <= n && w.length >= minLen));
      const placed = [];
      // place longer words first
      const pick = cand.slice(0, Math.min(cand.length, want + 6)).sort((a, b) => b.length - a.length);
      for (const w of pick) {
        if (placed.length >= want) break;
        const opts = [];
        for (const d of dirs) {
          const [dr, dc] = DIRS[d];
          for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
            const er = r + dr * (w.length - 1), ec = c + dc * (w.length - 1);
            if (er < 0 || er >= n || ec < 0 || ec >= n) continue;
            let ok = true, overlap = 0;
            for (let k = 0; k < w.length; k++) { const ch = grid[(r + dr * k) * n + c + dc * k]; if (ch && ch !== w[k]) { ok = false; break; } if (ch) overlap++; }
            if (ok && overlap < w.length) opts.push([r, c, dr, dc, overlap]);
          }
        }
        if (!opts.length) continue;
        // slight preference for crossings
        const withX = opts.filter((o) => o[4] > 0);
        const o = withX.length && ctx.rand(3) === 0 ? ctx.pick(withX) : ctx.pick(opts);
        const cells = [];
        for (let k = 0; k < w.length; k++) { const i = (o[0] + o[2] * k) * n + o[1] + o[3] * k; grid[i] = w[k]; cells.push(i); }
        placed.push({ w, cells });
      }
      if (placed.length < want) continue;
      for (let i = 0; i < grid.length; i++) if (!grid[i]) grid[i] = ctx.pick(FILL.split(''));
      // no words that accidentally appear twice
      const str = (cells) => cells.map((i) => grid[i]).join('');
      let dup = false;
      for (const p of placed) { let hits = 0; scan(n, (cells) => { const s = str(cells); if (s === p.w) hits++; }, p.w.length); if (hits > (p.w === p.w.split('').reverse().join('') ? 2 : 1)) { dup = true; break; } }
      if (dup) continue;
      return { grid, words: placed.sort((a, b) => a.w.localeCompare(b.w)) };
    }
    return null;
  }
  function scan(n, fn, len) {
    for (const d in DIRS) {
      const [dr, dc] = DIRS[d];
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
        const er = r + dr * (len - 1), ec = c + dc * (len - 1);
        if (er < 0 || er >= n || ec < 0 || ec >= n) continue;
        const cells = []; for (let k = 0; k < len; k++) cells.push((r + dr * k) * n + c + dc * k);
        fn(cells);
      }
    }
  }

  const css = `
  .ws-head { display: flex; align-items: baseline; gap: 8px; }
  .ws-head b { font-size: 18px; letter-spacing: -.02em; }
  .ws-head span { color: var(--muted); font-size: 13px; }
  .ws-grid { position: relative; width: min(100%, 480px); aspect-ratio: 1; border: 2px solid var(--ill-ink); border-radius: 6px; box-shadow: 0 4px 0 var(--ill-shadow); touch-action: none; padding: 8px; margin-top: 6px;
    background-color: var(--p-paper);
    background-image: linear-gradient(rgba(58,120,201,.10) 1px, transparent 1px), linear-gradient(90deg, rgba(58,120,201,.10) 1px, transparent 1px);
    background-size: calc((100% - 16px) / var(--ws-n)) calc((100% - 16px) / var(--ws-n)); background-position: 8px 8px; }
  [data-theme="dark"] .ws-grid { box-shadow: 0 4px 0 rgba(0,0,0,.55); }
  .ws-grid::before { content: ""; position: absolute; z-index: 3; top: -12px; left: 50%; width: 96px; height: 22px; transform: translateX(-50%) rotate(-2.5deg); background: rgba(242,198,65,.72); border-left: 2px dotted rgba(255,255,255,.6); border-right: 2px dotted rgba(255,255,255,.6); pointer-events: none; }
  .ws-cells { position: relative; display: grid; grid-template-rows: repeat(var(--ws-n), minmax(0, 1fr)); width: 100%; aspect-ratio: 1; z-index: 1; line-height: 1; }
  .ws-cells div { display: grid; place-items: center; font-weight: 700; text-transform: uppercase; color: #2A2533; font-size: var(--ws-fs); transition: color .15s, transform .15s; }
  .ws-cells div.sel { color: #C2342C; transform: scale(1.12); }
  .ws-cells div.tap { color: #C2342C; box-shadow: inset 0 0 0 2px #C2342C; border-radius: 50%; }
  .ws-svg { position: absolute; inset: 8px; width: calc(100% - 16px); height: calc(100% - 16px); pointer-events: none; }
  .ws-svg line { stroke-linecap: round; }
  .ws-svg .found { opacity: .62; mix-blend-mode: multiply; }
  .ws-svg .drag { stroke: #F2D33A; opacity: .55; mix-blend-mode: multiply; }
  .ws-svg .found.new { animation: ws-in .4s var(--ease); }
  @keyframes ws-in { from { opacity: 0; stroke-dasharray: 0 40; } to { stroke-dasharray: 40 0; } }
  .ws-list { display: flex; flex-wrap: wrap; gap: 7px; justify-content: center; width: min(100%, 520px); }
  .ws-list span { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 5px; border: 2px solid var(--ill-ink); background: var(--p-paper); box-shadow: 0 2px 0 var(--ill-shadow); color: #2A2533; font-size: 13px; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; transition: all .2s; }
  .ws-list span i { width: 9px; height: 9px; border-radius: 50%; border: 1.5px solid var(--ill-ink); background: transparent; }
  .ws-list span b { font: inherit; }
  .ws-list.blind span:not(.done) b { letter-spacing: .06em; }
  .ws-list span.done { color: #6B6372; text-decoration: line-through 2px; text-decoration-color: #231F2A; box-shadow: none; transform: translateY(2px); }
  `;

  /* ---------- Make: your own word list (js/core/creator.js) ----------
     data: { v: 1, lang: 'en' | 'nl', size: 8 | 10 | 12, dirs: 'plus' | 'fwd' | 'all' | 'diag', theme: '', words: ['...'], seed }
     The grid is built from the data itself (seeded by it), so the maker, the gallery and every player get the same grid;
     Shuffle in the editor only changes the seed. The check is 'valid': every word must fit (and appear only once). */
  const MK_SIZES = [8, 10, 12], MK_DIRS = ['plus', 'fwd', 'all', 'diag'], MK_MAXW = { 8: 10, 10: 14, 12: 18 };
  const mkCache = new Map();
  /** The grid for a creation: { grid, words: [{ w, cells }] } or null when the words don't fit. Same data, same grid. */
  function buildCustom(d) {
    const key = [d.lang, d.size, d.dirs, d.seed, d.words.join(' ')].join('|');
    if (mkCache.has(key)) return mkCache.get(key);
    const r = App.makeRng(App.hash('word-search:make:' + key));
    const res = build({ mine: d.words.join(' ') }, d.lang === 'nl' ? FILL_NL : FILL_EN, d.size, 'mine', { shuffle: r.shuffle, rand: r.int, pick: r.pick }, d.dirs, d.words.length);
    if (mkCache.size > 40) mkCache.clear();
    mkCache.set(key, res);
    return res;
  }
  const mkRev = (w) => w.split('').reverse().join('');
  /** Rule errors without building the grid (cheap, for typing). */
  function wordErrors(d) {
    const e = [], seen = new Set(), n = d.size, ws = d.words;
    ws.forEach((w, i) => {
      if (typeof w !== 'string' || !/^[a-z]{3,12}$/.test(w)) e.push(T(`Word ${i + 1}: use 3 to 12 letters, without spaces or accents.`, `Woord ${i + 1}: gebruik 3 tot 12 letters, zonder spaties of accenten.`));
      else if (w.length > n) e.push(T(`"${w}" is too long for a ${n}×${n} grid.`, `"${w}" is te lang voor een raster van ${n}×${n}.`));
      else if (seen.has(w)) e.push(T(`"${w}" is in the list twice.`, `"${w}" staat twee keer in de lijst.`));
      seen.add(w);
    });
    if (e.length) return e;
    for (const a of ws) for (const b of ws) if (a !== b && (b.includes(a) || b.includes(mkRev(a)))) { e.push(T(`"${a}" is hidden inside "${b}": players would find it twice. Leave one out.`, `"${a}" zit verstopt in "${b}": spelers zouden het twee keer vinden. Laat er een weg.`)); return e; }
    return e;
  }
  function validateSearch(d) {
    if (!d || typeof d !== 'object' || !Array.isArray(d.words)) return [T('This creation is damaged.', 'Deze creatie is beschadigd.')];
    const e = [];
    if (d.lang !== 'en' && d.lang !== 'nl') e.push(T('Choose a language.', 'Kies een taal.'));
    if (!MK_SIZES.includes(d.size)) return e.concat(T('Choose a grid of 8×8, 10×10 or 12×12.', 'Kies een raster van 8×8, 10×10 of 12×12.'));
    if (!MK_DIRS.includes(d.dirs)) e.push(T('Choose the directions.', 'Kies de richtingen.'));
    if (!Number.isInteger(d.seed) || d.seed < 0) e.push(T('This creation is damaged.', 'Deze creatie is beschadigd.'));
    if (d.theme != null && (typeof d.theme !== 'string' || d.theme.length > 24)) e.push(T('The theme can be at most 24 characters.', 'Het thema mag maximaal 24 tekens zijn.'));
    const max = MK_MAXW[d.size];
    if (d.words.length < 3) e.push(T('Add at least 3 words.', 'Voeg minstens 3 woorden toe.'));
    if (d.words.length > max) e.push(T(`A ${d.size}×${d.size} grid holds at most ${max} words.`, `Een raster van ${d.size}×${d.size} past hooguit ${max} woorden.`));
    if (e.length) return e;
    const we = wordErrors(d);
    if (we.length) return we;
    if (!buildCustom(d)) e.push(T('These words don\'t fit in the grid together. Use a bigger grid, more directions, or fewer or shorter words.', 'Deze woorden passen samen niet in het raster. Gebruik een groter raster, meer richtingen, of minder of kortere woorden.'));
    return e;
  }
  const DIR_LABEL = () => ({ plus: T('Straight', 'Recht'), fwd: T('Forwards and diagonal', 'Vooruit en schuin'), all: T('All directions', 'Alle richtingen'), diag: T('Diagonal and back', 'Schuin en terug') });
  function searchEditor(root, ed) {
    const { h } = ed;
    const d = ed.data;
    if (!Array.isArray(d.words)) d.words = [];
    if (d.lang !== 'en' && d.lang !== 'nl') d.lang = App.lang === 'nl' ? 'nl' : 'en';
    if (!MK_SIZES.includes(d.size)) d.size = 10;
    if (!MK_DIRS.includes(d.dirs)) d.dirs = 'fwd';
    if (!Number.isInteger(d.seed) || d.seed < 0) d.seed = 1;
    const clean = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]/g, '').slice(0, 12);
    const chips = h('div', { class: 'ws-list ws-mk-chips' });
    const count = h('p', { class: 'ws-mk-count', 'aria-live': 'polite' });
    const err = h('p', { class: 'ws-mk-err', 'aria-live': 'polite' });
    const preview = h('div', { class: 'ws-mk-preview' });
    const add = h('input', { class: 'input ws-mk-add', maxlength: 12, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: T('Type a word, then Enter', 'Typ een woord, dan Enter'), 'aria-label': T('New word', 'Nieuw woord'),
      oninput: () => { const v = clean(add.value); if (v !== add.value) add.value = v; } });
    function addWord() {
      // several at once works too: "cat, dog bird"
      const parts = String(add.value).split(/[\s,;]+/).map(clean).filter(Boolean);
      if (!parts.length) return;
      for (const w of parts) {
        if (d.words.length >= MK_MAXW[d.size]) { App.toast(T('The list is full for this grid', 'De lijst is vol voor dit raster')); break; }
        if (!d.words.includes(w)) d.words.push(w);
      }
      add.value = ''; ed.change(); render(); add.focus();
    }
    ed.on(add, 'keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addWord(); } });
    const theme = h('input', { class: 'input', value: typeof d.theme === 'string' ? d.theme : '', maxlength: 24, placeholder: T('For example: our holiday', 'Bijvoorbeeld: onze vakantie'), 'aria-label': T('Theme', 'Thema'),
      oninput: () => { d.theme = theme.value; ed.change(); } });
    function render() {
      chips.replaceChildren(...d.words.map((w, i) => h('span', { class: 'ws-mk-chip' }, h('b', null, w),
        h('button', { class: 'ws-mk-x', 'aria-label': T('Remove ' + w, w + ' weg'), onclick: () => { d.words.splice(i, 1); ed.change(); render(); } }, App.icon('x')))));
      if (!d.words.length) chips.appendChild(h('p', { class: 'pg-note' }, T('No words yet.', 'Nog geen woorden.')));
      count.textContent = T(`${d.words.length} of ${MK_MAXW[d.size]} words`, `${d.words.length} van ${MK_MAXW[d.size]} woorden`);
      const we = d.words.length ? wordErrors(d) : [];
      const res = !we.length && d.words.length >= 3 && d.words.length <= MK_MAXW[d.size] ? buildCustom(d) : null;
      err.textContent = we[0] || (d.words.length >= 3 && d.words.length <= MK_MAXW[d.size] && !res ? T('These words don\'t fit together. Try Shuffle, a bigger grid or more directions.', 'Deze woorden passen niet samen. Probeer Schudden, een groter raster of meer richtingen.') : '');
      drawPreview(res);
    }
    function drawPreview(res) {
      const n = d.size;
      const cells = h('div', { class: 'ws-cells', style: { gridTemplateColumns: `repeat(${n}, 1fr)`, '--ws-fs': `clamp(11px, ${(52 / n).toFixed(1)}vw, ${Math.round(210 / n)}px)` } },
        ed.range(n * n).map((i) => h('div', null, res ? res.grid[i] : '')));
      const lines = res ? res.words.map((w, i) => {
        const a = w.cells[0], b = w.cells[w.cells.length - 1];
        return `<line x1="${(a % n) + 0.5}" y1="${((a / n) | 0) + 0.5}" x2="${(b % n) + 0.5}" y2="${((b / n) | 0) + 0.5}" class="found" style="stroke:${HUES[i % HUES.length]}"/>`;
      }).join('') : '';
      const svg = ed.svg(lines, 'ws-svg', `0 0 ${n} ${n}`);
      svg.setAttribute('stroke-width', '0.8');
      preview.replaceChildren(...[h('div', { class: 'ws-grid ws-mk-grid', style: { '--ws-n': n } }, svg, cells),
        res ? null : h('p', { class: 'pg-note ws-mk-empty' }, T('The grid appears once you have 3 words that fit.', 'Het raster verschijnt zodra je 3 woorden hebt die passen.'))].filter(Boolean));
    }
    const size = ed.seg(MK_SIZES.map((n) => [n, n + ' × ' + n]), d.size, (v) => { d.size = v; ed.change(); render(); });
    const dirs = ed.seg(MK_DIRS.map((k) => [k, DIR_LABEL()[k]]), d.dirs, (v) => { d.dirs = v; ed.change(); render(); });
    dirs.classList.add('ws-mk-dirs');
    const lang = ed.seg([['en', T('English', 'Engels')], ['nl', T('Dutch', 'Nederlands')]], d.lang, (v) => { d.lang = v; ed.change(); render(); });
    const shuffle = ed.btn(T('Shuffle grid', 'Raster schudden'), () => { d.seed = (d.seed % 999983) + 1; ed.change(); render(); }, '', 'restart');
    // ws-make, not ws-mk: word-spies uses the ws-mk prefix for its own editor, so these styles stay scoped
    root.append(h('div', { class: 'ws-make' },
      h('div', { class: 'ws-mk-main' }, preview),
      h('div', { class: 'ws-mk-side' },
        ed.panel(T('Words', 'Woorden'),
          count,
          ed.hint(T('Make a word search about anything: your class, a holiday, a birthday. Type 3 or more words; Playdeck hides them in the grid.', 'Maak een woordzoeker over wat je maar wilt: je klas, een vakantie, een verjaardag. Typ 3 of meer woorden; Playdeck verstopt ze in het raster.')),
          h('div', { class: 'ws-mk-addrow' }, add, ed.btn(T('Add', 'Toevoegen'), addWord, '', 'plus')),
          chips, err),
        ed.panel(T('Theme (optional)', 'Thema (optioneel)'), theme),
        ed.panel(T('Grid', 'Raster'), size, ed.tools(shuffle)),
        ed.panel(T('Directions', 'Richtingen'), dirs),
        ed.panel(T('Filler letters', 'Opvulletters'), lang))));
    render();
  }
  const CREATE = {
    check: 'valid',
    blank: () => ({ v: 1, lang: App.lang === 'nl' ? 'nl' : 'en', size: 10, dirs: 'fwd', theme: '', words: [], seed: 1 }),
    editor: searchEditor,
    validate: validateSearch,
    texts: (d) => (d && Array.isArray(d.words) ? d.words : []).concat(d && typeof d.theme === 'string' ? [d.theme] : []).filter((x) => typeof x === 'string' && x.trim()),
    summary: (d) => {
      const n = d && Array.isArray(d.words) ? d.words.length : 0;
      return [d.size + '×' + d.size, T(n + ' words', n + ' woorden'), DIR_LABEL()[d.dirs] || ''].filter(Boolean).join(' · ');
    },
    // the grid with the highlighter lines where the words are (the letters are too small to read at this size)
    thumb: (d) => {
      let res = null;
      try { res = !validateSearch(d).length ? buildCustom(d) : null; } catch (e) { res = null; }
      const n = MK_SIZES.includes(d && d.size) ? d.size : 10, s = 40 / n;
      let out = '<rect x="1" y="1" width="46" height="46" rx="6" fill="#FBF6EA" stroke="#231F2A" stroke-width="2"/>';
      for (let i = 1; i < n; i++) out += `<path d="M${(4 + i * s).toFixed(2)} 4V44M4 ${(4 + i * s).toFixed(2)}H44" stroke="rgba(58,120,201,.16)" stroke-width=".5"/>`;
      (res ? res.words : []).forEach((w, i) => {
        const a = w.cells[0], b = w.cells[w.cells.length - 1], p = (c) => [(4 + ((c % n) + 0.5) * s).toFixed(2), (4 + (((c / n) | 0) + 0.5) * s).toFixed(2)];
        const [x1, y1] = p(a), [x2, y2] = p(b);
        out += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${HUES[i % HUES.length]}" stroke-width="${(s * 0.8).toFixed(2)}" stroke-linecap="round" opacity=".85"/>`;
      });
      return out;
    },
    css: `
    .ws-make { display: flex; flex-direction: column; gap: 16px; align-items: center; width: 100%; }
    .ws-make .ws-mk-main { display: flex; flex-direction: column; align-items: center; width: 100%; max-width: 470px; min-width: 0; }
    .ws-make .ws-mk-side { display: flex; flex-direction: column; gap: 14px; width: 100%; max-width: 470px; min-width: 0; }
    .ws-make .ws-mk-count { margin: 0; font: 850 15px var(--round); color: var(--ink); font-variant-numeric: tabular-nums; }
    .ws-make .ws-mk-addrow { display: flex; gap: 8px; align-items: center; }
    .ws-make .ws-mk-add { flex: 1; min-width: 0; }
    .ws-make .ws-mk-addrow .btn { flex: none; }
    @container (max-width: 340px) {
      .ws-make .ws-mk-addrow { flex-wrap: wrap; }
      .ws-make .ws-mk-add { flex-basis: 100%; }
      .ws-make .ws-mk-addrow .btn { flex: 1; justify-content: center; }
    }
    .ws-make .ws-mk-chips { justify-content: flex-start; width: 100%; }
    .ws-make .ws-mk-chips .pg-note { margin: 0; color: var(--muted); font-size: 13px; }
    .ws-make .ws-mk-chip { padding-right: 4px !important; }
    .ws-make .ws-mk-x { display: grid; place-items: center; width: 24px; height: 24px; padding: 0; border: 0; border-radius: 50%; background: transparent; color: #6B6372; cursor: pointer; }
    .ws-make .ws-mk-x svg { width: 14px; height: 14px; }
    .ws-make .ws-mk-err { margin: 0; font-size: 13px; line-height: 1.4; color: var(--bad); }
    .ws-make .ws-mk-err:empty { display: none; }
    .ws-make .ws-mk-dirs button { white-space: normal; height: auto; min-height: 34px; padding-block: 5px; line-height: 1.2; }
    .ws-make .ws-mk-preview { position: relative; width: 100%; display: flex; flex-direction: column; align-items: center; }
    .ws-make .ws-mk-grid { width: 100%; touch-action: auto; }
    .ws-make .ws-mk-empty { position: absolute; top: 45%; left: 10%; right: 10%; margin: 0; text-align: center; }
    @container mk-stage (min-width: 740px) {
      .ws-make { display: grid; grid-template-columns: minmax(0, 470px) minmax(240px, 300px); justify-content: center; align-items: start; gap: 22px; }
    }
    `,
  };

  App.register({
    id: 'word-search', name: T('Word Search', 'Woordzoeker'), cat: 'words',
    by: 'IAMichan', added: '2026-12-07',
    changes: [{ by: 'IAMichan', date: '2026-12-08', what: T('Make your own word puzzles in the editor and share them in the gallery.', 'Maak je eigen woordpuzzels in de editor en deel ze in de galerij.') },
      { by: 'IAMichan', date: '2026-12-09', what: T('Play with the keyboard or a game controller; the help lists the controls. Zen mode: play without a clock or a way to fail.', 'Speel met toetsenbord of gamecontroller; de uitleg noemt de besturing. Zen-modus: spelen zonder klok en zonder te kunnen verliezen.') },
      { by: 'IAMichan', date: '2026-12-09', what: T('Sandbox: play with the number of words, the shortest word and the time race.', 'Zandbak: speel met het aantal woorden, het kortste woord en de tijdrace.') },
      { by: 'IAMichan', date: '2026-12-11', what: T('Endless levels after the last level, each a little harder.', 'Eindeloze levels na het laatste level, telkens iets moeilijker.') }],
    tune: TUNE,
    desc: T('Find all the hidden words around a theme.', 'Vind alle verstopte woorden rond een thema.'),
    tags: 'woordzoeker zoekwoorden puzzel thema word search wordsearch theme woordzoeken',
    daily: true,
    score: { unit: 'time', better: 'min' },
    zen: { hide: ['t'] },
    icon: '<rect x="3.5" y="3.5" width="17" height="17" rx="2.5"/><path d="M7.5 8.5l9 7" stroke-width="3.2" opacity=".35"/><path d="M8 13h.01M12 8h.01M16 12h.01M12 16h.01"/>',
    bestLabel: (s) => { const v = s.get('best:10', null); return v != null ? App.fmtTime(v) : null; },
    controls: [
      { keys: 'Arrows', pad: 'dpad', do: T('Choose a letter', 'Kies een letter') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Drag, or tap the first and last letter', 'Sleep, of tik eerste en laatste letter'), do: T('Mark the first letter, then the last', 'Eerste letter aanwijzen, daarna de laatste') },
    ],
    help: T(`<p>Find all the words from the list in the grid. Words run horizontally, vertically or diagonally, and in bigger grids also backwards.</p>
      <ul><li><b>Drag</b> across the letters from the first to the last letter of a word.</li><li>Or <b>tap</b> the first letter and then the last.</li>
      <li>The clock is running: find everything as fast as you can.</li></ul>
      <h3>Variants</h3><ul>
      <li><b>Diagonal and back</b>: words only run diagonally or backwards, never simply left to right or top to bottom.</li>
      <li><b>Secret list</b>: you only see the first letter and the length of each word.</li>
      <li><b>Time race</b>: find everything before the clock hits zero.</li></ul>
      <p>With 27 themes, from birds and flowers to space and tools.</p>
      <h3>Levels</h3><p>Sixty levels with bigger grids, more words, trickier directions and a secret list. Finishing faster earns more stars.</p>`, `<p>Zoek alle woorden uit de lijst in het raster. Woorden staan horizontaal, verticaal of schuin, en bij grotere rasters ook achterstevoren.</p>
      <ul><li><b>Sleep</b> over de letters van het eerste tot het laatste teken van een woord.</li><li>Of <b>tik</b> op de eerste letter en daarna op de laatste.</li>
      <li>Je tijd telt: vind alles zo snel mogelijk.</li></ul>
      <h3>Varianten</h3><ul>
      <li><b>Schuin en terug</b>: woorden staan alleen schuin of achterstevoren, nooit gewoon van links naar rechts of van boven naar beneden.</li>
      <li><b>Geheime lijst</b>: je ziet alleen de eerste letter en de lengte van elk woord.</li>
      <li><b>Tijdrace</b>: vind alles voordat de klok op nul staat.</li></ul>
      <p>Met 27 thema's, van vogels en bloemen tot ruimte en gereedschap.</p>
      <h3>Levels</h3><p>Zestig levels met grotere rasters, meer woorden, lastigere richtingen en een geheime lijst. Sneller klaar geeft meer sterren.</p>`),
    css,
    levels: { count: 60, get: (n) => levelCfg(n), endless: (k, n) => levelCfg(n, k), worlds: WORLDS },
    create: CREATE,
    achievements: [
      { id: 'fast', name: T('Eagle eye', 'Arendsoog'), desc: T('Find everything in a 10×10 grid within 90 seconds.', 'Vind alles in een 10×10-raster binnen 90 seconden.'), icon: 'bolt', test: (e) => e.win && e.mode !== 'level' && e.options && e.options.size === 10 && e.score <= 90 },
      { id: 'big', name: T('Sleuth', 'Speurneus'), desc: T('Complete a grid of 12×12 or bigger.', 'Maak een raster van 12×12 of groter vol.'), icon: 'scan', test: (e) => e.win && e.data && e.data.size >= 12 },
      { id: 'blind', name: T('Secret agent', 'Geheimagent'), desc: T('Find everything with a secret list.', 'Vind alles met een geheime lijst.'), icon: 'lock', test: (e) => e.win && e.data && e.data.blind },
      { id: 'race', name: T('Against the clock', 'Tegen de klok'), desc: T('Win a time race.', 'Win een tijdrace.'), icon: 'clock', test: (e) => e.win && e.data && e.data.time > 0 },
      { id: 'themes', name: T('Theme expert', 'Thema-expert'), desc: T('Finish puzzles in 15 different themes.', 'Maak puzzels in 15 verschillende thema\'s af.'), icon: 'starFill', test: () => App.records('word-search').get('stat:themes', []).length >= 15 },
      { id: 'words', name: T('Word catcher', 'Woordenvanger'), desc: T('Find 500 words in total.', 'Vind in totaal 500 woorden.'), icon: 'medal', test: () => App.records('word-search').get('stat:words', 0) >= 500 },
    ],
    mount(root, ctx) {
      const { h } = ctx;
      // Make: someone's own word list (damaged data falls back to a normal round)
      const custom = ctx.custom && !validateSearch(ctx.custom).length ? ctx.custom : null;
      const n = custom ? custom.size : ctx.option('size', 10);
      const isLevel = ctx.mode === 'level';
      const mode = isLevel ? 'level' : custom ? 'custom' : variant(ctx, 'mode', 'std', ['std', 'diag', 'blind', 'race']);
      const dirSet = custom ? custom.dirs : isLevel ? ctx.option('dirs', 'all') : mode === 'diag' ? 'diag' : null;
      // the Sandbox: more or fewer words (100%: the normal count, null as before) and only longer ones
      const wp = ctx.tune('words'), minLen = isLevel || custom ? 3 : ctx.tune('minLen');
      const count = isLevel ? ctx.option('count', 10) : wp === 100 ? null : Math.max(2, Math.round(((COUNT[n] || n) * wp) / 100));
      const blind = isLevel ? !!ctx.option('blind', 0) : mode === 'blind';
      const limit = ctx.zen ? 0 : isLevel ? ctx.option('time', 0) : mode === 'race' ? Math.round(((RACE[n] || 180) * ctx.tune('race')) / 100) : 0;
      // The language is fixed in daily/duel, so everyone gets the same puzzle.
      const nl = ctx.option('lang', App.lang) === 'nl';
      const THEMES = nl ? THEMES_NL : THEMES_EN, FILL = nl ? FILL_NL : FILL_EN;
      const themeNames = Object.keys(THEMES);
      let theme, data;
      if (custom) { theme = (custom.theme || '').trim() || T('Your own words', 'Eigen woorden'); data = buildCustom(custom); data = { grid: data.grid.slice(), words: data.words.map((w) => ({ w: w.w, cells: w.cells.slice() })) }; }
      else { theme = ctx.pick(themeNames); data = build(THEMES, FILL, n, theme, ctx, dirSet, count, minLen); }
      for (let k = 0; !data && k < themeNames.length; k++) { theme = themeNames[k]; data = build(THEMES, FILL, n, theme, ctx, dirSet, count, minLen); }
      // Sandbox values that no theme can fill (many long words in a small grid): as many words as fit, in the first theme
      // that has them. The normal game never gets here.
      for (let c = (count || COUNT[n] || n) - 1; !data && c >= 1; c--) for (let k = 0; !data && k < themeNames.length; k++) { theme = themeNames[k]; data = build(THEMES, FILL, n, theme, ctx, dirSet, c, minLen); }
      const { grid, words } = data;
      words.forEach((w, i) => { w.hue = HUES[i % HUES.length]; });
      const found = new Set();
      let done = false;

      const seg = isLevel || custom ? null : ctx.optionSeg('size', [[8, '8 × 8'], [10, '10 × 10'], [12, '12 × 12']], 10);
      const modeSeg = variantSeg(ctx, 'mode', [['std', T('Standard', 'Standaard')], ['diag', T('Diagonal and back', 'Schuin en terug')], ['blind', T('Secret list', 'Geheime lijst')], ['race', T('Time race', 'Tijdrace')]], 'std');
      const bar = ctx.bar([{ key: 't', label: limit ? T('Left', 'Over') : T('Time', 'Tijd'), value: ctx.fmtTime(limit || 0) }, { key: 'f', label: T('Found', 'Gevonden'), value: '0 / ' + words.length, hl: true }]);
      const timer = ctx.timer((s) => {
        if (!limit) return bar.set('t', ctx.fmtTime(s));
        const left = Math.max(0, limit - s);
        bar.set('t', ctx.fmtTime(left));
        if (left <= 0 && !done) timeUp();
      });
      const head = h('div', { class: 'ws-head' }, h('span', null, T('Theme', 'Thema')), h('b', null, theme));
      const cellsEl = h('div', { class: 'ws-cells', style: { gridTemplateColumns: `repeat(${n}, 1fr)`, '--ws-fs': `clamp(14px, ${(68 / n).toFixed(1)}vw, ${Math.round(250 / n)}px)` } });
      const cells = grid.map((ch) => { const d = h('div', null, ch); cellsEl.appendChild(d); return d; });
      const svg = ctx.svg('', 'ws-svg', `0 0 ${n} ${n}`);
      svg.setAttribute('stroke-width', '0.8');
      const dragLine = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      dragLine.setAttribute('class', 'drag'); dragLine.style.display = 'none';
      svg.appendChild(dragLine);
      const gridEl = h('div', { class: 'ws-grid board', style: { '--ws-n': n } }, svg, cellsEl);
      const masked = (w) => w[0] + ' ' + '·'.repeat(w.length - 1).split('').join(' ');
      const list = h('div', { class: 'ws-list' + (blind ? ' blind' : '') }, words.map((w) => (w.el = h('span', { 'aria-label': blind ? T('Word of ' + w.w.length + ' letters, starts with ' + w.w[0], 'Woord van ' + w.w.length + ' letters, begint met ' + w.w[0]) : null }, h('i'), h('b', null, blind ? masked(w.w) : w.w)))));

      const rc = (i) => [(i / n) | 0, i % n];
      function cellAt(e) {
        const r = cellsEl.getBoundingClientRect();
        const c = Math.floor(((e.clientX - r.left) / r.width) * n), ro = Math.floor(((e.clientY - r.top) / r.height) * n);
        return { r: Math.max(0, Math.min(n - 1, ro)), c: Math.max(0, Math.min(n - 1, c)), fr: ((e.clientY - r.top) / r.height) * n - 0.5, fc: ((e.clientX - r.left) / r.width) * n - 0.5 };
      }
      // Path from the start to a point, snapped to 8 directions.
      function path(start, p) {
        const [r0, c0] = rc(start);
        const dr = p.fr - r0, dc = p.fc - c0;
        const len = Math.round(Math.max(Math.abs(dr), Math.abs(dc)));
        if (!len) return [start];
        const ang = Math.atan2(dr, dc), step = Math.round(ang / (Math.PI / 4));
        const sr = Math.round(Math.sin(step * Math.PI / 4)), sc = Math.round(Math.cos(step * Math.PI / 4));
        const diag = sr && sc;
        let L = diag ? Math.round(Math.max(Math.abs(dr), Math.abs(dc))) : len;
        const out = [start];
        for (let k = 1; k <= L; k++) { const r = r0 + sr * k, c = c0 + sc * k; if (r < 0 || r >= n || c < 0 || c >= n) break; out.push(r * n + c); }
        return out;
      }
      function showDrag(p) {
        cells.forEach((d) => d.classList.remove('sel'));
        if (!p || p.length < 1) { dragLine.style.display = 'none'; return; }
        p.forEach((i) => cells[i].classList.add('sel'));
        const [a, b] = [rc(p[0]), rc(p[p.length - 1])];
        dragLine.setAttribute('x1', a[1] + 0.5); dragLine.setAttribute('y1', a[0] + 0.5); dragLine.setAttribute('x2', b[1] + 0.5); dragLine.setAttribute('y2', b[0] + 0.5);
        dragLine.style.display = '';
      }
      function addLine(w, fresh) {
        const [a, b] = [rc(w.cells[0]), rc(w.cells[w.cells.length - 1])];
        const l = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        l.setAttribute('class', 'found' + (fresh ? ' new' : ''));
        l.setAttribute('x1', a[1] + 0.5); l.setAttribute('y1', a[0] + 0.5); l.setAttribute('x2', b[1] + 0.5); l.setAttribute('y2', b[0] + 0.5);
        l.style.stroke = w.hue;
        svg.insertBefore(l, dragLine);
      }
      function check(p) {
        if (p.length < 2) return false;
        const key = p.join(','), rev = p.slice().reverse().join(',');
        const s = p.map((i) => grid[i]).join(''), sr = s.split('').reverse().join('');
        const w = words.find((x) => !found.has(x.w) && (x.cells.join(',') === key || x.cells.join(',') === rev || x.w === s || x.w === sr));
        if (!w) return false;
        if (w.w === s || w.w === sr) w.cells = w.w === s ? p : p.slice().reverse();
        found.add(w.w);
        addLine(w, true);
        w.el.classList.add('done'); w.el.firstChild.style.background = w.hue; w.el.lastChild.textContent = w.w; w.el.style.background = `color-mix(in srgb, ${w.hue} 55%, var(--p-paper))`;
        bar.set('f', found.size + ' / ' + words.length);
        ctx.sfx.good(); ctx.vibrate(10);
        if (found.size === words.length) win();
        return true;
      }
      const data2 = () => ({ size: n, blind, time: limit, dirs: dirSet || 'std', theme });
      function win() {
        done = true; timer.stop();
        const t = Math.max(1, timer.get()), bk = mode === 'std' ? n : n + ':' + mode;
        const nb = !isLevel && !custom && ctx.best(bk) != null & ctx.setBest(bk, t, 'min');
        ctx.setStat('wins', ctx.stat('wins', 0) + 1);
        ctx.setStat('words', ctx.stat('words', 0) + words.length);
        const ts = ctx.stat('themes', []); if (!custom && !ts.includes(theme)) ctx.setStat('themes', ts.concat(theme));
        ctx.timeout(() => ctx.finish({ win: true, score: t, title: T('All found', 'Alles gevonden'), text: T('Theme: ', 'Thema: ') + theme.toLowerCase() + '.', data: data2(), stats: [[T('Time', 'Tijd'), ctx.fmtTime(t), nb], [T('Words', 'Woorden'), words.length], [T('Grid', 'Raster'), n + ' × ' + n]] }), 500);
      }
      function timeUp() {
        done = true; timer.stop();
        ctx.setStat('words', ctx.stat('words', 0) + found.size);
        words.filter((w) => !found.has(w.w)).forEach((w) => { addLine(w, true); w.el.lastChild.textContent = w.w; w.el.style.opacity = '.55'; });
        ctx.sfx.bad();
        ctx.timeout(() => ctx.finish({ win: false, title: T("Time's up", 'Tijd is om'), text: T('Found ' + found.size + ' of ' + words.length + ' words. Theme: ', found.size + ' van de ' + words.length + ' woorden gevonden. Thema: ') + theme.toLowerCase() + '.', data: data2(), stats: [[T('Found', 'Gevonden'), found.size + ' / ' + words.length], [T('Grid', 'Raster'), n + ' × ' + n]] }), 900);
      }

      let start = -1, cur = null, moved = false, tapStart = -1, pid = null;
      ctx.on(gridEl, 'pointerdown', (e) => {
        if (done || pid != null) return;
        e.preventDefault();
        pid = e.pointerId;
        try { gridEl.setPointerCapture(e.pointerId); } catch (_e) { /* a key press (js/core/input.js) has no real pointer */ }
        const p = cellAt(e); start = p.r * n + p.c; moved = false;
        if (!timer.running) timer.start();
        cur = [start]; showDrag(tapStart >= 0 ? null : cur);
      });
      ctx.on(gridEl, 'pointermove', (e) => {
        if (e.pointerId !== pid || start < 0) return;
        const p = cellAt(e);
        if (p.r * n + p.c !== start) moved = true;
        if (!moved) return;
        if (tapStart >= 0) { cells[tapStart].classList.remove('tap'); tapStart = -1; }
        cur = path(start, p); showDrag(cur);
      });
      const up = (e) => {
        if (e.pointerId !== pid) return;
        pid = null;
        if (start < 0) return;
        if (!moved) {
          // tap mode: first tap = start, second tap = end
          if (tapStart < 0) { tapStart = start; cells[start].classList.add('tap'); showDrag(null); ctx.sfx.tap(); }
          else {
            const [r0, c0] = rc(tapStart), [r1, c1] = rc(start);
            cells[tapStart].classList.remove('tap');
            const dr = r1 - r0, dc = c1 - c0;
            if ((dr === 0 || dc === 0 || Math.abs(dr) === Math.abs(dc)) && start !== tapStart) {
              const p = path(tapStart, { fr: r1, fc: c1 });
              if (!check(p)) { ctx.sfx.soft(); }
            }
            tapStart = -1; showDrag(null);
          }
        } else {
          if (!check(cur || [])) { if (cur && cur.length > 1) ctx.sfx.soft(); }
          showDrag(null);
        }
        start = -1; cur = null;
      };
      ctx.on(gridEl, 'pointerup', up);
      ctx.on(gridEl, 'pointercancel', (e) => { if (e.pointerId !== pid) return; pid = null; start = -1; cur = null; showDrag(null); });

      root.append(...[seg || modeSeg ? h('div', { class: 'g-row' }, seg, modeSeg) : null, bar, head, gridEl, list].filter(Boolean));
      timer.start();
      // keys and controller: Enter/A on the first letter of a word, then on its last letter (the tap mode above)
      ctx.input.grid(cellsEl, ':scope > div', { cols: n });
    },
  });
  // for the tests
  if (App.byId && App.byId['word-search']) App.byId['word-search']._ws = { buildCustom };
})();
