(function () {
  const T = App.T;
  const NL = App.lang === 'nl';
  // Dictionaries (3 to 7 letters), sorted and front-coded, in js/data/ (shared with Word Board; listed in `data` below,
  // so the loader loads them first): Dutch, common English words, and rarer English words that are accepted but not
  // counted in the total or the missed words. Source of the English lists: the public-domain ENABLE word list.
  const DATA = App.DATA || {};
  const DICT = DATA['dict-nl'], DICT_EN = DATA['dict-en'], DICT_EN_X = DATA['dict-en-x'];
  // 7-letter start words: their letters form the set for a round.
  const SEEDS = 'tijdens krijgen gemaakt volgens blijven website vrouwen politie gebruik terwijl artikel niemand oktober verhaal opnieuw minuten wachten precies miljoen sommige bedankt vanwege voordat bedrijf lichaam dochter persoon betalen centrum genoemd project woorden bestaan seizoen bericht gebeurt jongens geboren diverse sociale meestal stoppen gekomen normaal periode schreef ondanks relatie slechte reactie spreken dankzij gehoord plezier eerlijk gekozen geloven gesprek publiek voetbal behalve invloed moesten procent gebeurd drinken afstand functie komende perfect respect soorten toegang betaald daarbij positie sluiten verband bestuur prijzen kantoor bepaald netwerk rechten stappen gesteld hoogste gewerkt groepen locatie scholen spreekt station bereikt leiding gehaald besluit gericht moderne ochtend ongeluk sociaal burgers hiervan geopend miljard begrijp gekocht kleding vrijwel gebouwd gevolgd klanten ontwerp geraakt partner verlies besloot mooiste vliegen genaamd ontdekt beperkt luister stonden troepen kaarten kleuren voedsel vechten draaien mobiele twijfel verkoop verzoek winkels bevindt verslag verteld details mevrouw service stukken bepalen bloemen concert directe maakten schatje stadion gestart product groeien opening richten ingezet kwestie normale profiel spullen sterven termijn vermeld gelooft overige trainer trouwen fietsen honderd planten starten manager moeders uitslag nummers ernstig kabinet machine theorie dichter korting mochten vermist waarden bezorgd duizend evenals onlangs ontslag zwanger melding klimaat student behoren congres plastic telkens volgend beslist eindigt gezonde opstand reclame schepen wederom donkere paarden vingers gestopt liedjes ophalen prinses soldaat erfgoed inkomen kasteel besteld houding ouderen straten stuurde symbool verdrag volgers behoort chinees gepland kleiner werking bestond brieven gevormd plaatje sporten stoffen vrolijk jongste jongere methode variant filmpje herstel overleg verrast vlakbij armoede beloofd bewaard blijken drukken gelopen leugens naartoe opkomst opstaan trainen gelijke kijkers vervolg dachten emoties afkomst fabriek getoond spiegel archief diploma formule kaartje onszelf onzeker planeet waaruit zwijgen lieverd racisme schande welzijn anoniem dossier jaloers updates bedoelt branden doelwit dronken gelaten gevoerd kranten vanzelf benoemd hielden leiders seconde special bestand bewaren gestaan opgezet private signaal veertig verlaat opgeven opnames snelweg vertrok gezorgd maarten prettig scherpe senator fractie kiezers patroon uiterst uitgave figuren simpele stabiel stoelen talloze airport bewijst gestemd interim streven trappen werkten laagste metalen ongeval studies verliet bepaalt bewerkt drankje experts groeten monster nachten overdag plaatse protest tieners verloop auteurs gevierd gewenst kloppen leukste overval schelen trokken gerecht hieraan iemands ketting lichten liefste proeven stijgen trouwde amateur uitgaan voeding voldoen zodanig groeide motoren toename verpest artiest behalen dwingen horloge oprecht scheelt schoten behaald belofte bevrijd bruggen rechtse snijden stiekem volgden borsten singles spoedig aardige grijpen hendrik ijzeren uitzien vermoed wilders afgezet daaruit dekking gepraat hectare lopende oftewel actrice beroemd geboden klappen rustige vroegen aankomt alsmede grappen herkent hieruit morgens omtrent richtte stevige vreugde weigert bekijkt dertien langere raakten stukjes tevoren ultieme zonnige elkaars gepaard markten network offline omringd strenge tickets verdien achtste belooft biertje daartoe dialoog gevaren heuvels hoelang musical omwille schakel staande stromen vlaggen wortels betrapt dominee geboekt idioten keihard schedel spraken vereist blokken doelman gedrukt organen ploegen schapen stadium varkens cartoon klassen omgezet rijkdom wetboek atelier douchen drijven grieken gronden schamen ziekten dagboek gevoeld gewonde grondig plassen bestemd bezoekt breiden chatten erfenis groepje klimmen lastige olifant redding slaagde visuele wateren zestien hoorden lijstje middels onthuld opnamen vormden acteurs gefilmd geliefd pastoor rubriek slimmer spieren voldoet althans gewoond gunstig mislukt werkdag zenders zochten avonden dringen gerucht groente handige inbraak inwoner langste nodigen plafond posters ziektes bijnaam buurten captain scoorde storten bronzen broodje droegen opkomen profeet storing dollars formaat geraken jazeker menigte onjuist slangen uitstel werelds plakken toppers veiling verliep zinloos beloven bewaakt formele geladen geschat kruipen uitgang viering vulkaan briefje haalden laarzen piloten sigaret zijkant afmaken duivels fondsen geachte kolonie opmaken ruimtes scooter trailer tribune vakbond voldaan zoontje bewuste inhoudt mindere poorten stelden steunde tomaten beroofd blikken branche complot dreigen formeel gemerkt heftige kletsen lijsten nuttige opneemt peloton rotonde alfabet hiertoe kantine kruiden kunsten munitie slikken staking stammen vlammen waardig waartoe droogte examens kaarsen kostuum lichter nichtje beloond gehackt herkend hoofden kapotte materie monteur omgeven raadsel reality scheren stijlen stralen zangers zwaaien bewaken diamant galerij kerkhof ongemak parodie plukken shoppen strepen verbond vlinder zorgden mentale notaris podcast kondigt logeren mengsel meubels opzicht routine verbaal vermaak antieke boeiend botsing duurste ernaast galerie grafiek hooguit kringen kwetsen uurtjes vaarwel woerden bereidt bewoner bezorgt dialect ditmaal dokters droevig fitness grotten masters passend tempels armband deelnam finales koffers pleiten records ritueel tournee zomerse abortus creatie datgene'.split(' ');
  const SEEDS_EN = 'absence academy account acrobat address advance adviser against airline airport already ancient another answers anybody anymore apricot archery article attempt auction average awesome balance balcony bandage banquet bargain battery bedroom beneath benefit between biology blanket blossom boiling bowling bracket brother brownie builder cabinet capital captain caramel cartoon catalog central century certain chamber channel chapter charity cheetah chimney climate clothes cluster coastal comfort command comment company compass complex concert conduct connect content contest control convert cooking costume cottage counter country courage crystal culture current curtain cushion deliver dentist deposit desktop dessert diamond digital disease display distant dolphin drawing dynamic eastern edition elegant emerald emotion empathy endless example excited explore factory fashion feather federal feeling festive fiction finance fitness flavour florist foreign forever fortune forward founder fragile freedom fritter furnace gallery garment general gesture giraffe glacier glimpse goodbye gorilla granite graphic gravity grocery growing haircut harbour harmony harvest healthy hearing heating history holiday honesty hostile housing however hundred hunting husband iceberg imagine improve include inspect instant isolate journey justice kingdom kitchen knowing landing laundry lantern leather lecture leisure liberty library license lighter limited lobster logical machine mailbox mansion marbles massive meaning measure medical meeting message mineral miracle mixture monster musical natural network neutral nightly nothing notable octopus officer orchard organic origami ostrich outdoor outline overall painter partner passage passion pattern payment pension percent perfect perform perhaps pianist picture pinball pioneer plastic plateau popular portion poultry predict premium present primary printer privacy problem process produce product program project promise prosper protect protein proverb pyramid quarter radical railway rainbow reality receipt reflect regular related release remains removal replace request respect retired reunion roadway rooster routine sailing sardine satisfy sausage scarlet scooter seaside section serious service setting shelter sheriff shimmer shortly sidecar silence similar sincere skating sketchy slipper snorkel society soldier someone sparrow speaker special station steward stomach storage strange student studied subject suggest summary sunrise support surface surgeon surname suspect sweater sweeten swimmer tadpole teacher theatre thought thunder tonight tornado tourist tractor traffic trailer trainer transit treetop triumph trouble trumpet turbine twinkle typical unicorn uniform upgrade upright vampire variety various venture version veteran village vintage virtual waiting walking weather wedding western whisper whistle wildcat witness worried written'.split(' ');
  function decode(D) {
    const out = []; let prev = '', i = 0;
    while (i < D.length) {
      const p = D.charCodeAt(i++) - 48; let j = i;
      while (j < D.length && D.charCodeAt(j) > 57) j++;
      prev = prev.slice(0, p) + D.slice(i, j); out.push(prev); i = j;
    }
    return out;
  }
  let WORDS = null, EXTRA = null;
  const words = () => WORDS || (WORDS = decode(NL ? DICT : DICT_EN));
  const extras = () => EXTRA || (EXTRA = NL ? [] : decode(DICT_EN_X));
  const PTS = { 3: 1, 4: 2, 5: 4, 6: 7, 7: 12 };
  const BONUS = 10, TIME = 90, BLITZ = 45;
  /* Sandbox values (docs/game-contract.md). The time is relative, so it works for 90 seconds and for Blitz; Zen stays
     without a clock. Words in the dictionaries have 3 to 7 letters. Levels, your own letters and playing together keep theirs. */
  const TUNE = [
    { key: 'time', name: T('Time', 'Tijd'), desc: T('The clock, compared with the variant you play.', 'De klok, vergeleken met de variant die je speelt.'), min: 25, max: 300, step: 5, def: 100, restart: true, fmt: (v) => v + '%' },
    { key: 'minLen', name: T('Shortest word', 'Kortste woord'), desc: T('Long keeps at least four.', 'Lang houdt er minstens vier.'), min: 3, max: 6, step: 1, def: 3, restart: true, fmt: (v) => T(v + ' letters', v + ' letters') },
    { key: 'bonus', name: T('Full rack bonus', 'Bonus volle rek'), desc: T('Extra points for a word with all seven letters.', 'Extra punten voor een woord met alle zeven letters.'), min: 0, max: 50, step: 5, def: BONUS, restart: true },
  ];
  const variant = (ctx, k, d, ok) => {
    const lk = ctx.session && ctx.session.options;
    if (lk && k in lk) return ctx.option(k, d);
    if (ctx.mode !== 'solo') return d;
    const v = ctx.setting(k, d);
    return v === d || (ok && !ok.includes(v)) ? d : ctx.option(k, d);
  };
  const variantSeg = (ctx, k, opts, d) => ctx.mode !== 'solo' ? null : ctx.choice(opts, (opts.find((o) => o[0] === ctx.setting(k, d)) || [d])[0], (nv) => { ctx.setSetting(k, nv); ctx.clearSave(); ctx.restart(); }, k);

  // Levels: fixed letters per level (word.maxpoints.maxpoints-from-4-letters) and a target score.
  const LSEEDS = 'gebruik.140.122 leiding.114.101 evenals.171.155 onszelf.108.92 voeding.130.117 stadium.113.100 verliep.180.165 antieke.158.134 schreef.105.100 bevindt.112.97 stuurde.132.128 prettig.163.150 aankomt.132.111 acteurs.155.147 kunsten.127.117 tijdens.192.179 prijzen.107.91 manager.172.154 dachten.137.128 hieraan.112.100 geboekt.120.106 storing.148.133 vlinder.140.125 seizoen.104.87 beperkt.168.158 liedjes.125.116 veertig.191.176 ijzeren.117.102 redding.106.98 formeel.141.120 records.113.106 komende.190.165 gelooft.111.96 leugens.149.134 overdag.163.148 daartoe.107.92 ziektes.151.135 zangers.160.145 vanwege.107.94 ontwerp.170.148 beslist.155.144 branden.152.141 belofte.122.107 plassen.132.116 scooter.152.143 ditmaal.145.130 publiek.126.100 opening.103.88 variant.149.136 interim.158.140 elkaars.180.159 werkdag.132.117 herkend.181.166 niemand.166.157 ongeluk.114.86 zwanger.133.120 zwijgen.105.89 zodanig.109.100 klassen.183.167 formele.141.120'.split(' ').map((x) => x.split('.'));
  const LSEEDS_EN = 'foreign.131.110 factory.115.88 acrobat.100.76 cluster.190.179 compass.102.89 crystal.127.110 courage.111.89 pattern.152.124 auction.126.108 tourist.127.116 bowling.129.108 predict.158.138 percent.105.94 ostrich.113.99 prosper.101.91 version.151.139 venture.105.92 receipt.118.101 against.114.101 message.101.93 gallery.184.166 reality.178.152 produce.152.126 picture.109.88 musical.101.92 setting.143.130 surgeon.179.160 deliver.185.170 promise.185.166 elegant.129.107 perhaps.167.147 release.106.97 trainer.149.129 fitness.105.91 address.102.92 seaside.106.98 vintage.128.104 slipper.149.135 surface.167.149 hearing.128.110 network.120.96 airline.100.89 isolate.173.152 emerald.163.144 pyramid.111.81 costume.123.108 stomach.180.161 hostile.197.177 airport.102.82 convert.147.129 station.111.95 witness.134.119 printer.119.102 twinkle.103.83 endless.103.97 sincere.121.113 caramel.117.102 fortune.133.106 general.188.171 florist.137.121'.split(' ').map((x) => x.split('.'));
  const LS = NL ? LSEEDS : LSEEDS_EN;
  const WORLDS = [[T('Warm-up', 'Opwarmen'), 1], [T('Speed writing', 'Snelschrift'), 13], [T('Long words', 'Lange woorden'), 25], ['Zen', 37], [T('Champion', 'Kampioen'), 49]];
  /* Endless levels (after the fixed 60): fresh start words from the big list (stepping through it, so a word only comes
     back after hundreds of levels), the five level kinds in turn, and a target that rises from where each kind ended in
     the fixed levels towards a third more (at most 70% of all points). The maximum is counted once per word. */
  const maxMemo = {};
  function maxOf(seed) {
    if (!maxMemo[seed]) {
      const lm = count(seed), all = words().filter((w) => w.length >= 3 && fits(w, lm)), sum = (min) => all.filter((w) => w.length >= min).reduce((s, w) => s + points(w), 0);
      maxMemo[seed] = [sum(3), sum(4)];
    }
    return maxMemo[seed];
  }
  function endlessCfg(k) {
    const S = NL ? SEEDS : SEEDS_EN, seed = S[(k * 7919) % S.length], [max, max4] = maxOf(seed), G = App.levels;
    const kind = G.cycle(k, [0, 1, 2, 3, 4]), end = [0.19, 0.2, 0.28, 0.59, 0.35][kind];
    return [seed, max, max4, kind, G.grow(k, end, Math.min(0.7, end * 1.33), 40)];
  }
  function levelCfg(n, ek) {
    const [seed, max, max4, ew, ef] = ek ? endlessCfg(ek) : LS[n - 1], w = ek ? ew : Math.floor((n - 1) / 12), k = ek ? 11 : (n - 1) % 12;
    let time = TIME, minLen = 3, f, base = +max;
    if (w === 0) f = 0.08 + k * 0.01;
    else if (w === 1) { time = 60; f = 0.1 + k * 0.009; }
    else if (w === 2) { minLen = 4; base = +max4; f = 0.15 + k * 0.012; }
    else if (w === 3) { time = 0; f = 0.35 + k * 0.022; }
    else { time = k < 6 ? 90 : 75; f = 0.22 + k * 0.012; }
    if (ek) f = ef;
    const target = Math.max(5, Math.round(base * f));
    const goal = T('Score ' + target + ' points' + (time ? ' in ' + time + ' seconds' : ', no time limit') + (minLen > 3 ? ', only words of 4+ letters' : ''),
      'Haal ' + target + ' punten' + (time ? ' in ' + time + ' seconden' : ', zonder tijdslimiet') + (minLen > 3 ? ', alleen woorden vanaf 4 letters' : ''));
    return { options: { seed, time, minLen, target }, goal, pass: (r) => r.score >= target, stars: [target, Math.round(target * 1.35), Math.round(target * 1.75)].map((t) => (ek ? Math.min(t, base) : t)) };
  }
  const points = (w) => PTS[w.length] + (w.length === 7 ? BONUS : 0);
  const count = (s) => { const m = {}; for (const c of s) m[c] = (m[c] || 0) + 1; return m; };
  const fits = (w, m) => { const k = {}; for (const c of w) { k[c] = (k[c] || 0) + 1; if (k[c] > (m[c] || 0)) return false; } return true; };

  const css = `
  .wd-time { width: min(100%, 520px); height: 14px; border-radius: 99px; background: var(--p-cream); border: 2px solid var(--ill-ink); overflow: hidden; box-shadow: 0 2px 0 var(--ill-shadow); }
  .wd-time i { display: block; height: 100%; background: var(--p-yellow); border-right: 2px solid var(--ill-ink); transition: width 1s linear, background .3s;
    background-image: repeating-linear-gradient(-45deg, rgba(255,255,255,.28) 0 6px, transparent 6px 12px); }
  .wd-time.low i { background-color: var(--p-red); }
  .wd-input { min-height: 56px; display: flex; align-items: center; justify-content: center; gap: 4px; flex-wrap: wrap; min-width: 220px; padding: 0 12px; }
  .wd-input.empty { color: var(--muted); font-size: 14px; font-weight: 500; }
  .wd-input span { width: 38px; height: 44px; display: grid; place-items: center; border-radius: 7px; border: 2px solid var(--ill-ink); box-shadow: 0 3px 0 rgba(35,31,42,.45), inset 0 2px 0 rgba(255,255,255,.45); background-color: #F3DDB0; background-image: repeating-linear-gradient(100deg, rgba(168,116,63,.10) 0 2px, transparent 2px 9px); color: #231F2A; font-size: 22px; font-weight: 800; text-transform: uppercase; animation: wdIn .14s var(--ease); }
  .wd-input.shake { animation: shake .35s; }
  .wd-input.shake span { background-color: #F2B8B0; }
  .wd-input.good span { background-color: var(--p-green); color: #fff; text-shadow: 0 2px 0 rgba(35,31,42,.35); animation: wj-hop .4s var(--ease) both; }
  .wd-input.good span:nth-child(2) { animation-delay: .04s; } .wd-input.good span:nth-child(3) { animation-delay: .08s; } .wd-input.good span:nth-child(4) { animation-delay: .12s; } .wd-input.good span:nth-child(5) { animation-delay: .16s; } .wd-input.good span:nth-child(6) { animation-delay: .2s; } .wd-input.good span:nth-child(7) { animation-delay: .24s; }
  @keyframes wdIn { from { transform: translateY(8px) scale(.8); opacity: 0; } }
  @keyframes wj-hop { 0%, 100% { transform: none; } 45% { transform: translateY(-8px); } }
  .wd-tiles { display: grid; grid-template-columns: repeat(7, 1fr); gap: 7px; width: min(100%, 440px); padding: 10px 10px 14px; border-radius: 12px; border: 2px solid var(--ill-ink); box-shadow: 0 4px 0 var(--ill-shadow);
    background-color: var(--p-wood-d); background-image: repeating-linear-gradient(90deg, rgba(255,255,255,.06) 0 3px, transparent 3px 12px, rgba(0,0,0,.07) 12px 14px, transparent 14px 23px); }
  [data-theme="dark"] .wd-tiles { box-shadow: 0 4px 0 rgba(0,0,0,.55); }
  .wd-tiles button { aspect-ratio: 1; border-radius: 9px; border: 2px solid var(--ill-ink); box-shadow: 0 4px 0 rgba(35,31,42,.6), inset 0 2px 0 rgba(255,255,255,.5); font-size: clamp(20px, 6vw, 28px); font-weight: 800; text-transform: uppercase; cursor: pointer; color: #231F2A; transition: transform .1s, opacity .15s, box-shadow .1s; padding: 0;
    background-color: #F3DDB0; background-image: repeating-linear-gradient(100deg, rgba(168,116,63,.12) 0 2px, transparent 2px 9px); }
  .wd-tiles button.vow { background-color: #F6C98A; }
  @media (hover: hover) { .wd-tiles button:hover { transform: translateY(-2px); box-shadow: 0 6px 0 rgba(35,31,42,.6), inset 0 2px 0 rgba(255,255,255,.5); } }
  .wd-tiles button:active { transform: translateY(3px); box-shadow: 0 1px 0 rgba(35,31,42,.6); }
  .wd-tiles button.used { opacity: .3; transform: translateY(4px); box-shadow: none; }
  .wd-tiles.mix button { animation: pop .3s var(--ease); }
  .wd-found { width: min(100%, 520px); border: 2px solid var(--ill-ink); border-radius: 8px; background: var(--p-paper); box-shadow: 0 3px 0 var(--ill-shadow); padding: 12px 14px; min-height: 64px; color: #231F2A; }
  .wd-found h4 { margin: 0 0 8px; font-size: 11px; text-transform: uppercase; letter-spacing: .07em; color: #6B6372; font-weight: 700; display: flex; justify-content: space-between; }
  .wd-found .list { display: flex; flex-wrap: wrap; gap: 6px; }
  .wd-found .list span { padding: 3px 9px; border-radius: 5px; background: #F3DDB0; border: 1.5px solid var(--ill-ink); font-size: 13px; font-weight: 700; text-transform: uppercase; letter-spacing: .03em; }
  .wd-found .list span.new { animation: pop .3s var(--ease); background: var(--p-green); color: #fff; }
  .wd-found .list span.max { background: var(--p-yellow); color: #231F2A; }
  .wd-found .list span small { font-size: 10px; opacity: .75; margin-left: 4px; }
  .wd-found .list span.miss { background: transparent; border: 1.5px dashed rgba(35,31,42,.4); color: #6B6372; }
  .wd-found p { margin: 0; color: #6B6372; font-size: 13px; }
  .wd-pass { display: flex; flex-direction: column; align-items: center; gap: 12px; text-align: center; width: min(100%, 400px); padding: 28px 20px; border: 1px solid var(--line); border-radius: var(--r); background: var(--surface); box-shadow: var(--shadow-sm); animation: rise .3s var(--ease); }
  .wd-pass .av { width: 64px; height: 64px; border-radius: 50%; display: grid; place-items: center; font-size: 34px; }
  .wd-pass h3 { margin: 0; font-size: 19px; letter-spacing: -.02em; }
  .wd-pass p { margin: 0; color: var(--muted); font-size: 14px; }
  .wd-board { width: 100%; display: flex; flex-direction: column; gap: 6px; }
  .wd-board div { display: flex; align-items: center; gap: 10px; padding: 8px 12px; border-radius: 11px; background: var(--surface-2); font-size: 14px; }
  .wd-board div b { margin-left: auto; font-variant-numeric: tabular-nums; }
  .wd-board div.done { opacity: 1; } .wd-board div.todo { opacity: .55; }
  .wd-p { display: flex; align-items: center; gap: 8px; font-size: 14px; color: var(--muted); } .wd-p b { color: var(--ink); }
  .wd-p i { width: 10px; height: 10px; border-radius: 50%; }
  `;

  /* ---------- Make: letters of your own (js/core/creator.js) ----------
     data: { v: 1, lang: 'en' | 'nl', letters: 'abcdefg' (7 letters), time: 90 | 45 | 0 (zen), minLen: 3 | 4, target: 0 (none) or points }
     The check is 'valid': the letters must make at least MK_MIN words in the dictionary of that language. */
  const MK_MIN = 5, MK_TIMES = [TIME, BLITZ, 0];
  const LANG_NAME = () => ({ en: T('English', 'Engels'), nl: T('Dutch', 'Nederlands') });
  const DL = {};
  const wordsFor = (lang) => DL[lang] || (DL[lang] = decode(lang === 'nl' ? DICT : DICT_EN));
  const extrasFor = (lang) => DL['x' + lang] || (DL['x' + lang] = lang === 'nl' ? [] : decode(DICT_EN_X));
  /** What can be made with these letters: the dictionary words (longest first) and the points they are worth. */
  function analyse(letters, lang, minLen) {
    const lm = count(letters);
    const all = wordsFor(lang).filter((w) => w.length >= minLen && fits(w, lm)).sort((a, b) => b.length - a.length || a.localeCompare(b));
    return { all, max: all.reduce((s, w) => s + points(w), 0), full: all.filter((w) => w.length === 7) };
  }
  function validateDuel(d) {
    if (!d || typeof d !== 'object') return [T('This creation is damaged.', 'Deze creatie is beschadigd.')];
    if (d.lang !== 'en' && d.lang !== 'nl') return [T('Choose a language.', 'Kies een taal.')];
    const e = [], L = typeof d.letters === 'string' ? d.letters : '';
    if (!MK_TIMES.includes(d.time)) e.push(T('Choose 90 seconds, 45 seconds or Zen.', 'Kies 90 seconden, 45 seconden of Zen.'));
    if (d.minLen !== 3 && d.minLen !== 4) e.push(T('Words must count from 3 or from 4 letters.', 'Woorden tellen vanaf 3 of vanaf 4 letters.'));
    if (!/^[a-z]{7}$/.test(L)) { e.push(T('Choose exactly seven letters a to z.', 'Kies precies zeven letters a tot z.')); return e; }
    if (e.length) return e;
    const a = analyse(L, d.lang, d.minLen);
    if (a.all.length < MK_MIN) e.push(T(`Only ${a.all.length} words can be made with these letters. Choose letters that make at least ${MK_MIN} (more vowels help).`, `Met deze letters zijn maar ${a.all.length} woorden te maken. Kies letters die er minstens ${MK_MIN} maken (meer klinkers helpen).`));
    if (d.target != null && d.target !== 0 && (!Number.isInteger(d.target) || d.target < 1 || d.target > a.max)) e.push(T(`The target must be between 1 and ${a.max} points (or none).`, `Het doel moet tussen 1 en ${a.max} punten liggen (of geen).`));
    return e;
  }
  function duelEditor(root, ed) {
    const { h } = ed;
    const d = ed.data;
    if (d.lang !== 'en' && d.lang !== 'nl') d.lang = NL ? 'nl' : 'en';
    if (!MK_TIMES.includes(d.time)) d.time = TIME;
    if (d.minLen !== 3 && d.minLen !== 4) d.minLen = 3;
    if (typeof d.letters !== 'string') d.letters = '';
    if (!Number.isInteger(d.target) || d.target < 0) d.target = 0;
    const clean = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]/g, '').slice(0, 7);
    const tiles = h('div', { class: 'wd-mk-tiles', 'aria-hidden': 'true' });
    const info = h('div', { class: 'wd-mk-info', 'aria-live': 'polite' });
    const sample = h('div', { class: 'wd-found wd-mk-found' });
    const input = h('input', { class: 'input wd-mk-input', value: d.letters, maxlength: 7, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false',
      placeholder: T('7 letters', '7 letters'), 'aria-label': T('Letters', 'Letters'),
      oninput: () => { const v = clean(input.value); if (v !== input.value) input.value = v; d.letters = v; ed.change(); paint(); } });
    const target = h('input', { class: 'input wd-mk-target', type: 'number', inputmode: 'numeric', min: 0, step: 1, value: d.target || '', placeholder: T('None', 'Geen'), 'aria-label': T('Target score', 'Doelscore'),
      oninput: () => { const v = Math.floor(+target.value); d.target = Number.isFinite(v) && v > 0 ? v : 0; ed.change(); paint(); } });
    function paint() {
      const L = d.letters;
      tiles.replaceChildren(...ed.range(7).map((i) => h('span', { class: (L[i] ? 'on' : '') + ('aeiouy'.includes(L[i] || '-') ? ' vow' : '') }, L[i] || '')));
      if (L.length < 7) {
        info.className = 'wd-mk-info';
        info.textContent = T('Still ' + (7 - L.length) + ' to go.', 'Nog ' + (7 - L.length) + ' te gaan.');
        sample.replaceChildren(h('p', null, T('The words players can make appear here.', 'Hier verschijnen de woorden die spelers kunnen maken.')));
        return;
      }
      const a = analyse(L, d.lang, d.minLen), ok = a.all.length >= MK_MIN;
      info.className = 'wd-mk-info ' + (ok ? 'ok' : 'bad');
      info.replaceChildren(h('b', null, T(a.all.length + (a.all.length === 1 ? ' word' : ' words'), a.all.length + (a.all.length === 1 ? ' woord' : ' woorden'))),
        T(' · at most ' + a.max + ' points · ', ' · hooguit ' + a.max + ' punten · '),
        a.full.length ? T('a word with all seven letters', 'een woord met alle zeven letters') : T('no word with all seven letters', 'geen woord met alle zeven letters'));
      target.max = a.max;
      sample.replaceChildren(h('h4', null, h('span', null, T('Words to find', 'Te vinden woorden')), h('span', null, a.all.length > 24 ? T('longest 24', 'langste 24') : '')),
        a.all.length ? h('div', { class: 'list' }, a.all.slice(0, 24).map((w) => h('span', { class: w.length === 7 ? 'max' : '' }, w))) : h('p', null, T('No words yet: try other letters.', 'Nog geen woorden: probeer andere letters.')));
    }
    const lang = ed.seg([['en', LANG_NAME().en], ['nl', LANG_NAME().nl]], d.lang, (v) => { d.lang = v; ed.change(); paint(); });
    const time = ed.seg([[TIME, T('90 seconds', '90 seconden')], [BLITZ, 'Blitz 45 s'], [0, 'Zen']], d.time, (v) => { d.time = v; ed.change(); });
    const minLen = ed.seg([[3, T('From 3 letters', 'Vanaf 3 letters')], [4, T('From 4 letters', 'Vanaf 4 letters')]], d.minLen, (v) => { d.minLen = v; ed.change(); paint(); });
    const tools = ed.tools(
      ed.btn(T('Surprise me', 'Verras me'), () => { d.letters = ed.shuffle(ed.pick(d.lang === 'nl' ? SEEDS : SEEDS_EN).split('')).join(''); input.value = d.letters; ed.change(); paint(); }, '', 'restart'),
      ed.btn(T('Shuffle', 'Schud'), () => { if (!d.letters) return; d.letters = ed.shuffle(d.letters.split('')).join(''); input.value = d.letters; ed.change(); paint(); }, '', 'restart'));
    root.append(h('div', { class: 'wd-mk' },
      h('div', { class: 'wd-mk-main' }, tiles, input, sample),
      h('div', { class: 'wd-mk-side' },
        ed.panel(T('Letters', 'Letters'),
          info,
          ed.hint(T('Choose seven letters. Players make as many words with them as they can; a word that uses all seven is worth a bonus.', 'Kies zeven letters. Spelers maken er zoveel mogelijk woorden mee; een woord met alle zeven letters levert een bonus op.')),
          tools),
        ed.panel(T('Language', 'Taal'), lang),
        ed.panel(T('Time', 'Tijd'), time),
        ed.panel(T('Words count', 'Woorden tellen'), minLen),
        ed.panel(T('Target score (optional)', 'Doelscore (optioneel)'), target,
          ed.hint(T('Reach it to win. Empty: any word wins.', 'Haal hem om te winnen. Leeg: elk woord wint.'))))));
    paint();
  }
  const CREATE = {
    check: 'valid',
    blank: () => ({ v: 1, lang: NL ? 'nl' : 'en', letters: '', time: TIME, minLen: 3, target: 0 }),
    editor: duelEditor,
    validate: validateDuel,
    texts: (d) => [d && typeof d.letters === 'string' ? d.letters : ''].filter(Boolean),
    summary: (d) => {
      let n = 0;
      try { if (/^[a-z]{7}$/.test(d.letters) && (d.lang === 'en' || d.lang === 'nl')) n = analyse(d.letters, d.lang, d.minLen === 4 ? 4 : 3).all.length; } catch (e) { n = 0; }
      return [n ? T(n + ' words', n + ' woorden') : '', d.time ? d.time + ' s' : 'Zen', d.target ? T('target ' + d.target, 'doel ' + d.target) : '', LANG_NAME()[d.lang] || ''].filter(Boolean).join(' · ');
    },
    // the rack with the seven letters (players see them anyway; which word they hide is not shown)
    thumb: (d) => {
      const L = d && typeof d.letters === 'string' ? d.letters.slice(0, 7).toUpperCase() : '';
      let out = '<rect x="1" y="1" width="46" height="46" rx="8" fill="#A8743F" stroke="#231F2A" stroke-width="2"/>';
      for (let i = 0; i < 7; i++) {
        const row = i < 4 ? 0 : 1, col = row ? i - 4 : i, x = row ? 10 + col * 9.6 : 5 + col * 9.6, y = row ? 26 : 12;
        out += `<rect x="${x.toFixed(1)}" y="${y}" width="8.4" height="10" rx="1.6" fill="${'AEIOUY'.includes(L[i] || '-') ? '#F6C98A' : '#F3DDB0'}" stroke="#231F2A" stroke-width="1.2"/>`;
        if (/[A-Z]/.test(L[i] || '')) out += `<text x="${(x + 4.2).toFixed(1)}" y="${y + 7.6}" text-anchor="middle" font-size="7" font-weight="800" font-family="system-ui, sans-serif" fill="#231F2A">${L[i]}</text>`;
      }
      return out + '<path d="M6 41h36" stroke="#231F2A" stroke-width="2" stroke-linecap="round"/>';
    },
    css: `
    .wd-mk { display: flex; flex-direction: column; gap: 16px; align-items: center; width: 100%; }
    .wd-mk-main { display: flex; flex-direction: column; align-items: center; gap: 14px; width: 100%; max-width: 470px; }
    .wd-mk-side { display: flex; flex-direction: column; gap: 14px; width: 100%; max-width: 470px; }
    .wd-mk-tiles { display: grid; grid-template-columns: repeat(7, 1fr); gap: 6px; width: min(100%, 420px); padding: 8px; border-radius: 12px; border: 2px solid var(--ill-ink); background: var(--p-wood-d); }
    .wd-mk-tiles span { aspect-ratio: 1; display: grid; place-items: center; border-radius: 8px; border: 2px dashed rgba(246,235,211,.6); color: #231F2A; font-size: clamp(18px, 5.4vw, 26px); font-weight: 800; text-transform: uppercase; }
    .wd-mk-tiles span.on { border: 2px solid var(--ill-ink); background: #F3DDB0; box-shadow: 0 3px 0 rgba(35,31,42,.55); }
    .wd-mk-tiles span.on.vow { background: #F6C98A; }
    .wd-mk-input { width: min(100%, 420px); font-size: 19px; font-weight: 800; letter-spacing: .3em; text-transform: uppercase; text-align: center; }
    .wd-mk-input::placeholder { letter-spacing: 0; text-transform: none; font-size: 15px; font-weight: 450; }
    .wd-mk-info { min-height: 20px; font-size: 13.5px; line-height: 1.4; color: var(--ink-2); }
    .wd-mk-info b { font: 850 15px var(--round); color: var(--ink); }
    .wd-mk-info.ok b { color: var(--ok); } .wd-mk-info.bad b { color: var(--bad); }
    .wd-mk-info:not(.ok):not(.bad) { font: 850 15px var(--round); color: var(--ink); }
    .wd-mk-target { width: 100%; }
    .wd-mk-side .mk-tool > .seg button { white-space: normal; height: auto; min-height: 34px; padding-block: 5px; line-height: 1.2; }
    .wd-mk-found { width: 100%; }
    @container mk-stage (min-width: 740px) {
      .wd-mk { display: grid; grid-template-columns: minmax(0, 470px) minmax(240px, 300px); justify-content: center; align-items: start; gap: 22px; }
    }
    `,
  };

  App.register({
    id: 'word-duel', name: T('Word Duel', 'Woordduel'), cat: 'words',
    data: ['dict-nl', 'dict-en', 'dict-en-x'],
    by: 'IAMichan', added: '2026-12-07',
    desc: T('Seven letters, ninety seconds: make as many words as you can.', 'Zeven letters, negentig seconden: vorm zoveel mogelijk woorden.'),
    tags: T('words letters anagram time race', 'woorden letters anagram tijd race'),
    badge: T('New', 'Nieuw'),
    changes: [{ by: 'IAMichan', date: '2026-12-08', what: T('Make your own word puzzles in the editor and share them in the gallery.', 'Maak je eigen woordpuzzels in de editor en deel ze in de galerij.') },
      { by: 'IAMichan', date: '2026-12-09', what: T('Play with the keyboard or a game controller; the help lists the controls.', 'Speel met toetsenbord of gamecontroller; de uitleg noemt de besturing.') },
      { by: 'IAMichan', date: '2026-12-09', what: T('Sandbox: play with the time, the shortest word and the full rack bonus.', 'Zandbak: speel met de tijd, het kortste woord en de bonus voor een volle rek.') },
      { by: 'IAMichan', date: '2026-12-11', what: T('Endless levels after the last level, each a little harder.', 'Eindeloze levels na het laatste level, telkens iets moeilijker.') }],
    tune: TUNE,
    daily: true,
    score: { unit: 'points', better: 'max' },
    players: { min: 1, max: 6 },
    icon: '<rect x="3" y="9" width="5" height="6" rx="1.2"/><rect x="9.5" y="9" width="5" height="6" rx="1.2"/><rect x="16" y="9" width="5" height="6" rx="1.2"/><path d="M12 3.5v2.5M12 18v2.5M8.5 4.5l1 1.6M15.5 4.5l-1 1.6"/>',
    bestLabel: (s) => { const v = s.get('best:pts', null); return v != null ? T(v + ' points', v + ' punten') : null; },
    controls: [
      { keys: 'A-Z', touch: T('Tap a letter', 'Tik op een letter'), do: T('Type a letter', 'Letter typen') },
      { keys: ['Arrows', 'Tab'], pad: 'dpad', do: T('Choose a letter on the screen', 'Kies een letter op het scherm') },
      { keys: 'Enter', pad: 'Y', touch: T('Tap Check', 'Tik op Controleer'), do: T('Submit the word', 'Woord insturen') },
      { keys: 'Backspace', pad: 'X', touch: T('Tap Delete', 'Tik op Wis'), do: T('Delete a letter', 'Letter wissen') },
      { keys: 'Space', touch: T('Tap Shuffle', 'Tik op Schud'), do: T('Shuffle the letters', 'Letters schudden') },
    ],
    help: T(`<p>You get seven letters and <b>90 seconds</b>. Make as many English words of at least three letters as you can. Each letter can be used once per word.</p>
      <ul><li>Points: 3 letters = 1, 4 = 2, 5 = 4, 6 = 7, 7 = 12 plus a 10-point bonus.</li>
      <li>Tap the letters or type them. Enter checks, Backspace deletes, Space shuffles.</li>
      <li>Play together: everyone takes a turn with the same letters.</li></ul>
      <h3>Variants</h3><ul>
      <li><b>Zen</b>: no clock. Stop whenever you like with the Done button.</li>
      <li><b>Blitz</b>: only 45 seconds.</li>
      <li><b>Long</b>: only words of four letters or more count.</li></ul>
      <h3>Levels</h3><p>Sixty levels with fixed letters and a target score. Reach the target for one star; beat it comfortably for three.</p>`,
    `<p>Je krijgt zeven letters en <b>90 seconden</b>. Vorm zoveel mogelijk Nederlandse woorden van minstens drie letters. Elke letter gebruik je per woord één keer.</p>
      <ul><li>Punten: 3 letters = 1, 4 = 2, 5 = 4, 6 = 7, 7 = 12 plus 10 bonus.</li>
      <li>Tik op de letters of typ ze. Enter controleert, Backspace wist, spatie schudt.</li>
      <li>Samen spelen: iedereen krijgt om de beurt dezelfde letters.</li></ul>
      <h3>Varianten</h3><ul>
      <li><b>Zen</b>: geen klok. Stop wanneer je wilt met de knop Klaar.</li>
      <li><b>Blitz</b>: maar 45 seconden.</li>
      <li><b>Lang</b>: alleen woorden van vier letters of meer tellen.</li></ul>
      <h3>Levels</h3><p>Zestig levels met vaste letters en een doelscore. Haal het doel voor één ster; ruim erboven voor drie.</p>`),
    css,
    levels: { count: 60, get: (n) => levelCfg(n), endless: (k, n) => levelCfg(n, k), worlds: WORLDS },
    create: CREATE,
    achievements: [
      { id: 'seven', name: T('Full rack', 'Volle rek'), desc: T('Find the word that uses all seven letters.', 'Vind het woord met alle zeven letters.'), icon: 'starFill', test: (e) => e.data && e.data.seven },
      { id: 'century', name: T('Century', 'Honderdklapper'), desc: T('Score 100 points in one timed round.', 'Haal 100 punten in één ronde met een klok.'), icon: 'trophy', test: (e) => e.data && e.data.time > 0 && e.score >= 100 },
      { id: 'waterfall', name: T('Word waterfall', 'Woordwaterval'), desc: T('Find 30 words in one timed round.', 'Vind 30 woorden in één ronde met een klok.'), icon: 'flame', test: (e) => e.data && e.data.time > 0 && e.data.words >= 30 },
      { id: 'blitz', name: T('Lightning writer', 'Bliksemschrijver'), desc: T('Score 40 points in a 45-second blitz round.', 'Haal 40 punten in een blitzronde van 45 seconden.'), icon: 'bolt', test: (e) => e.data && e.data.time === 45 && e.score >= 40 },
      { id: 'zen', name: T('Zen master', 'Zenmeester'), desc: T('Get half of all available points in Zen.', 'Haal in zen de helft van alle punten.'), icon: 'moon', test: (e) => e.data && e.data.time === 0 && e.data.max > 0 && e.score >= e.data.max / 2 },
      { id: 'vocab', name: T('Vocabulary', 'Woordenschat'), desc: T('Find 1000 words in total.', 'Vind in totaal 1000 woorden.'), icon: 'medal', test: () => App.records('word-duel').get('stat:words', 0) >= 1000 },
    ],
    mount(root, ctx) {
      const { h } = ctx;
      const isLevel = ctx.mode === 'level';
      const local0 = ctx.mode === 'local' && ctx.players && ctx.players.length >= 2;
      // Make: someone's own letters (damaged data falls back to a normal round)
      const custom = ctx.custom && !validateDuel(ctx.custom).length ? ctx.custom : null;
      const mode = custom || isLevel || local0 ? 'std' : variant(ctx, 'mode', 'std', ['std', 'zen', 'blitz', 'long']);
      const sandboxed = !custom && !isLevel && !local0; // where the tune values count (anywhere else they are the defaults anyway)
      const DUR = custom ? custom.time : isLevel ? ctx.option('time', TIME) : mode === 'zen' ? 0 : Math.round(((mode === 'blitz' ? BLITZ : TIME) * ctx.tune('time')) / 100);
      const MINL = custom ? custom.minLen : isLevel ? ctx.option('minLen', 3) : Math.max(mode === 'long' ? 4 : 3, sandboxed ? ctx.tune('minLen') : 3);
      const BON = sandboxed ? ctx.tune('bonus') : BONUS;
      const points = (w) => PTS[w.length] + (w.length === 7 ? BON : 0);
      const target = custom ? custom.target || 0 : isLevel ? ctx.option('target', 0) : 0;
      const seed = custom ? custom.letters : isLevel ? ctx.option('seed', LS[0][0]) : ctx.pick(NL ? SEEDS : SEEDS_EN);
      const letters = ctx.shuffle(seed.split(''));
      const lm = count(letters.join(''));
      const all = (custom ? wordsFor(custom.lang) : words()).filter((w) => w.length >= MINL && fits(w, lm));
      const common = new Set(all), valid = new Set(all);
      for (const w of custom ? extrasFor(custom.lang) : extras()) if (w.length >= MINL && fits(w, lm)) valid.add(w);
      const maxPts = all.reduce((s, w) => s + points(w), 0);
      const local = ctx.mode === 'local' && ctx.players && ctx.players.length >= 2;
      const players = local ? ctx.players : [null];
      const results = players.map(() => null);
      const box = h('div', { style: { display: 'contents' } });
      root.append(box);

      if (local) pass(0); else round(0);

      function pass(pi) {
        const p = players[pi];
        box.replaceChildren(h('div', { class: 'wd-pass' },
          h('div', { class: 'av', style: { background: p.color + '22' } }, App.profile.art(p.avatar)),
          h('h3', null, pi === 0 ? T(p.name + ' starts', p.name + ' begint') : T('Pass the device to ' + p.name, 'Geef het toestel aan ' + p.name)),
          h('p', null, T('Everyone gets the same seven letters. You have ' + DUR + ' seconds.', 'Iedereen krijgt dezelfde zeven letters. Je hebt ' + DUR + ' seconden.')),
          scoreboard(),
          h('button', { class: 'btn primary block', onclick: () => round(pi) }, T('Start ' + p.name + "'s turn", 'Start de beurt van ' + p.name))));
      }
      function scoreboard() {
        if (!local || results.every((r) => !r)) return null;
        return h('div', { class: 'wd-board' }, players.map((p, i) => h('div', { class: results[i] ? 'done' : 'todo' }, p.avatar ? App.profile.avatar(p.avatar, 20) : null, p.name, h('b', null, results[i] ? results[i].pts + T(' pts', ' pt') : '…'))));
      }

      function round(pi) {
        const found = [];
        let cur = [], pts = 0, nc = 0, over = false, order = letters.slice().map((c, i) => i);
        const p = players[pi];
        const bar = ctx.bar([{ key: 't', label: T('Time', 'Tijd'), value: DUR ? DUR + 's' : '0:00' }, { key: 'p', label: target ? T('Points / target', 'Punten / doel') : T('Points', 'Punten'), value: target ? '0 / ' + target : 0, hl: true }, { key: 'n', label: T('Words', 'Woorden'), value: '0 / ' + all.length }]);
        const timeEl = DUR ? h('div', { class: 'wd-time' }, h('i', { style: { width: '100%' } })) : null;
        const modeSeg = pi === 0 && !local ? variantSeg(ctx, 'mode', [['std', T('90 seconds', '90 seconden')], ['zen', 'Zen'], ['blitz', 'Blitz'], ['long', T('Long', 'Lang')]], 'std') : null;
        const input = h('div', { class: 'wd-input empty' }, T('Tap the letters', 'Tik op de letters'));
        const tiles = h('div', { class: 'wd-tiles' });
        const tileEls = letters.map((c, i) => h('button', { class: 'aeiouy'.includes(c) ? 'vow' : '', onclick: () => tap(i) }, c));
        const list = h('div', { class: 'list' }, h('p', null, T('No words yet. Start with short three-letter words.', 'Nog geen woorden. Begin met korte woorden van drie letters.')));
        const foundBox = h('div', { class: 'wd-found' }, h('h4', null, h('span', null, T('Found', 'Gevonden')), h('span', null, '')), list);
        const tools = h('div', { class: 'g-row' }, ctx.btn(T('Shuffle', 'Schud'), shuffle, '', 'restart'), ctx.btn(T('Delete', 'Wis'), back, '', 'backspace'), h('button', { class: 'btn sm primary', onclick: submit }, ctx.icon('check'), T('Check', 'Controleer')), DUR ? null : ctx.btn(T('Done', 'Klaar'), () => stop(), 'ghost', 'flag'));
        const who = local ? h('div', { class: 'wd-p' }, h('i', { style: { background: p.color } }), h('span', null, T('Turn: ', 'Beurt van '), h('b', null, p.name))) : null;

        function layout() { tiles.replaceChildren(...order.map((i) => tileEls[i])); }
        function showWord(w) { input.replaceChildren(...w.split('').map((c) => h('span', null, c))); }
        function renderInput(cls) {
          input.className = 'wd-input' + (cur.length ? '' : ' empty') + (cls ? ' ' + cls : '');
          if (cur.length) showWord(cur.map((i) => letters[i]).join('')); else input.textContent = T('Tap the letters', 'Tik op de letters');
          tileEls.forEach((t, i) => t.classList.toggle('used', cur.includes(i)));
        }
        function tap(i) { if (over || cur.includes(i)) return; cur.push(i); ctx.sfx.tap(); renderInput(); }
        function back() { if (over || !cur.length) return; cur.pop(); renderInput(); }
        function shuffle() { if (over) return; order = ctx.shuffle(order.slice()); tiles.classList.remove('mix'); void tiles.offsetWidth; tiles.classList.add('mix'); layout(); }
        function typeKey(c) { const i = letters.findIndex((l, k) => l === c && !cur.includes(k)); if (i >= 0) tap(i); }
        function fail(msg) {
          const w = cur.map((i) => letters[i]).join('');
          cur = []; renderInput();
          input.className = 'wd-input'; void input.offsetWidth; input.className = 'wd-input shake'; showWord(w);
          ctx.toast(msg); ctx.vibrate(15);
          ctx.timeout(() => { if (!cur.length) renderInput(); }, 600);
        }
        function submit() {
          if (over || !cur.length) return;
          const w = cur.map((i) => letters[i]).join('');
          if (w.length < MINL) return fail(MINL === 3 ? T('At least three letters', 'Minimaal drie letters') : MINL === 4 ? T('At least four letters', 'Minimaal vier letters') : T('At least ' + MINL + ' letters', 'Minimaal ' + MINL + ' letters'));
          if (found.includes(w)) return fail(T('Already found', 'Die had je al'));
          if (!valid.has(w)) return fail(T('Not in our dictionary', 'Geen woord in ons woordenboek'));
          const gained = points(w);
          found.push(w); pts += gained; if (common.has(w)) nc++;
          ctx.sfx.good();
          if (w.length === 7) { ctx.toast(T('All letters! +', 'Alle letters! +') + gained); ctx.vibrate([10, 30, 10]); }
          const chip = h('span', { class: 'new' + (w.length === 7 ? ' max' : '') }, w, h('small', null, '+' + gained));
          list.querySelectorAll('.new').forEach((x) => x.classList.remove('new'));
          if (found.length === 1) list.replaceChildren();
          list.prepend(chip);
          bar.set('p', target ? pts + ' / ' + target : pts); bar.set('n', nc + ' / ' + all.length);
          if (target && pts >= target && pts - gained < target) { ctx.toast(T('Target reached! Keep going for more stars', 'Doel gehaald! Ga door voor meer sterren')); ctx.sfx.win && ctx.sfx.win(); }
          cur = []; renderInput(); input.className = 'wd-input good'; showWord(w);
          ctx.timeout(() => { if (!cur.length) renderInput(); }, 500);
          if (nc === all.length) stop();
        }
        const timer = ctx.timer((s) => {
          if (!DUR) return bar.set('t', ctx.fmtTime(s));
          const left = Math.max(0, DUR - s);
          bar.set('t', left + 's');
          timeEl.firstChild.style.width = (left / DUR) * 100 + '%';
          timeEl.classList.toggle('low', left <= 10);
          if (left <= 0 && !over) stop();
        });
        let offKeys = false;
        function stop() {
          if (over) return;
          over = true; timer.stop(); offKeys = true;
          ctx.sfx.soft();
          results[pi] = { pts, found: found.slice() };
          ctx.timeout(() => {
            if (local && pi + 1 < players.length) { pass(pi + 1); return; }
            local ? endLocal() : endSolo();
          }, 700);
        }
        function endSolo() {
          const bk = mode === 'std' ? 'pts' : 'pts:' + mode;
          const nb = !isLevel && !custom && ctx.best(bk) != null & ctx.setBest(bk, pts, 'max');
          ctx.setStat('words', ctx.stat('words', 0) + found.length);
          const data = { seven: found.some((w) => w.length === 7), time: DUR, words: found.length, max: maxPts, minLen: MINL };
          showMissed(found);
          const longest = found.slice().sort((a, b) => b.length - a.length)[0];
          const st = [[T('Points', 'Punten'), pts, nb], [T('Words', 'Woorden'), nc + ' / ' + all.length], [T('Longest', 'Langste'), longest ? longest.toUpperCase() : '–']];
          if (target) st.splice(1, 0, [T('Target', 'Doel'), target]);
          const title = target ? (pts >= target ? T('Target reached', 'Doel gehaald') : T('Target missed', 'Doel niet gehaald')) : pts >= maxPts * 0.5 ? T('Word wizard', 'Woordkunstenaar') : pts > 0 ? (DUR ? T("Time's up", 'Tijd is om') : T('Done', 'Klaar')) : T('No words', 'Geen woorden');
          ctx.finish({ win: target ? pts >= target : pts > 0, score: pts, title, text: custom ? fullText() : T('Word with all letters: <b>', 'Woord met alle letters: <b>') + seed.toUpperCase() + '</b>.', data, stats: st });
        }
        ctx.keys((e) => {
          if (offKeys || e.metaKey || e.ctrlKey || e.altKey) return;
          if (e.key === 'Enter') { e.preventDefault(); submit(); }
          else if (e.key === 'Backspace') back();
          else if (e.key === ' ') { e.preventDefault(); shuffle(); }
          else if (e.key === 'Escape' && cur.length) { e.preventDefault(); cur = []; renderInput(); }
          else if (/^[a-zA-Z]$/.test(e.key)) typeKey(e.key.toLowerCase());
        });
        function showMissed(got) {
          const miss = all.filter((w) => !got.includes(w)).sort((a, b) => b.length - a.length || a.localeCompare(b)).slice(0, 12);
          if (!miss.length) return;
          foundBox.appendChild(h('h4', { style: { marginTop: '12px' } }, h('span', null, T('Missed, among others', 'Gemist, onder andere'))));
          foundBox.appendChild(h('div', { class: 'list' }, miss.map((w) => h('span', { class: 'miss' }, w))));
        }
        box.replaceChildren(...[who, modeSeg ? h('div', { class: 'g-row' }, modeSeg) : null, bar, timeEl, input, tiles, tools, foundBox].filter(Boolean));
        foundBox.querySelector('h4 span:last-child').textContent = T('max. ' + maxPts + ' points', 'max. ' + maxPts + ' punten');
        layout(); renderInput(); timer.start();
      }

      /** Custom letters need not make a seven-letter word: name it when there is one, else the longest. */
      function fullText() {
        const full = all.find((w) => w.length === 7), longest = all.slice().sort((a, b) => b.length - a.length)[0] || '';
        return full ? T('Word with all letters: <b>', 'Woord met alle letters: <b>') + full.toUpperCase() + '</b>.' : T('Longest word: <b>', 'Langste woord: <b>') + longest.toUpperCase() + '</b>.';
      }

      function endLocal() {
        const pts = results.map((r) => r.pts);
        const ranking = players.map((_, i) => i).sort((a, b) => pts[b] - pts[a]);
        const top = pts[ranking[0]];
        const tied = ranking.filter((i) => pts[i] === top);
        const winner = tied.length > 1 ? -1 : ranking[0];
        box.replaceChildren(h('div', { class: 'wd-pass' }, h('h3', null, T('Final score', 'Eindstand')), scoreboard()));
        ctx.finish({
          win: true, winner, ranking, points: pts, score: top,
          title: winner < 0 ? T('Draw', 'Gelijkspel') : T(players[winner].name + ' wins', players[winner].name + ' wint'),
          text: winner < 0 ? T(tied.map((i) => players[i].name).join(' and ') + ' share first place with ' + top + ' points.', tied.map((i) => players[i].name).join(' en ') + ' delen de eerste plaats met ' + top + ' punten.') : T('With ' + top + ' points. Word with all letters: <b>', 'Met ' + top + ' punten. Woord met alle letters: <b>') + seed.toUpperCase() + '</b>.',
          stats: ranking.map((i) => [players[i].name + ' · ' + results[i].found.length + T(results[i].found.length === 1 ? ' word' : ' words', ' woorden'), pts[i]]),
        });
      }
    },
  });
})();
