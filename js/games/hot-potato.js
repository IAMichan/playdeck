/* Hot Potato: a pass-the-phone word party game for 2 to 12 players around one device.
   - Every round shows a challenge card (a category, a first letter or a letter combination).
     The holder says a matching word out loud, taps Pass and hands the phone to the next player in the circle.
     Nobody checks the word: the group judges.
   - A hidden random fuse ticks faster and faster while the potato heats up. Whoever holds it when it blows loses a life
     (last one standing wins) or gets an explosion against them (fewest explosions after the rounds wins).
   - The phone tracks who holds it by the Pass taps: players sit in a circle in the order they were entered.
   - Opened on its own (no ctx.players) it shows its own name entry; the names are remembered with ctx.setting. */
(function (App) {
  'use strict';
  const T = App.T;
  const L = (s) => s.trim().split(/\s*\|\s*/);

  /* ---------- challenge cards: per language, picked with App.lang ----------
     easy: categories for everyone (kids too) · normal: trickier categories and first letters · hard: letter combos */
  const CARDS = {
    en: {
      easy: L(`an animal|something yellow|something red|something green|something blue|something orange|something pink|something white|
        a fruit|a vegetable|something in the kitchen|something in the bathroom|something in your bedroom|something in a classroom|a toy|a pet|
        a farm animal|a sea creature|a bird|an insect or bug|something that flies|something with wheels|something round|something soft|
        something cold|something hot|something sweet|something you wear|something you wear on your head|something at the beach|
        something in a playground|something in the sky|something in the garden|a drink|a breakfast food|a pizza topping|an ice cream flavour|
        a sport|a body part|a colour|a shape|a musical instrument|a vehicle|a job|something at a birthday party|something in your school bag|
        something in the supermarket|a cartoon character|a fairy-tale character|a superhero|a game you play outside|something with buttons|
        something that makes a noise|something you can open|something you eat with a spoon|something to do with Christmas|a snack|
        something with four legs|an animal at the zoo|something in the fridge|a kind of weather|a tree|a flower|something in the forest|
        something at the circus|a room in a house|something in a toolbox|something you wear in winter|something you take camping|
        something with a tail|something that bounces|something you can throw|a sound an animal makes|something in a lunchbox|
        something on a farm|something with stripes|something that melts|something with wings|a kind of sweet`),
      normal: L(`a country|a capital city|a city in Europe|a famous person|a film|a TV series|a singer or band|a brand|a car brand|a board game|
        a football club|a dog breed|a cheese|a type of bread|a herb or spice|a dance|a hobby|a language|something in space|a school subject|
        a word that rhymes with "cat"|a word that rhymes with "day"|a word that rhymes with "bee"|a word that rhymes with "light"|
        something in a handbag|something in an office|something at the airport|something at a wedding|something in a hospital|
        something in a hotel|an excuse for being late|something sticky|something made of wood|something made of glass|
        something made of metal|something with a screen|an app or website|something people collect|a holiday destination|a dessert|a soup|
        a type of pasta|something in a car|a tool|a kitchen appliance|something you can fold|something that comes in pairs|something with a lid|
        something you plug in|an Olympic sport|a video game|an emotion|another word for "big"|another word for "nice"|a famous building|
        a river|something with feathers|something sharp|something in a museum|something on a campsite|something at a funfair|
        a song everyone knows|a holiday or celebration|something at a train station|a part of a bike|something you do in the morning|
        something that needs batteries|something in a garage|a character from a film|something that smells nice|something that smells bad|
        something in a first-aid kit|something in a theme park|a famous dish|something to do with water|something you find in a castle`),
      letters: L('A|B|C|D|F|G|H|L|M|P|R|S|T|W'),
      start: L('ST|TH|CH|SH|BR|CR|DR|FL|GR|PL|SP|TR|SC|SN|SW|BL|CL|GL|PR|STR|QU|WH|KN|UN|RE|SM|SL|FR|SPR|OV'),
      has: L('ER|AN|OO|EE|CK|OU|AI|IGH|PH|ND|LL|SS|TT|OW|AR|EA|X|Z|V|K|BALL|FIRE|SUN|WATER|HOUSE|CAKE|MAN|AND|OR|IT|ON|AIR'),
      end: L('ING|ER|LY|TION|ED|LE|NESS|FUL|ISH|ENT|ACK|ALL|OCK|IGHT|EST|OW|AT|Y|SH|CH|ITY|ABLE|ART|INK|OON|EAM'),
      special: L(`with 3 × E|with 2 × O|with 2 × A|with double L|with 2 × S|of exactly 4 letters|of 10 or more letters|
        that starts and ends with the same letter|without the letter E|that starts with a vowel|of 3 syllables|with a W and an R`),
    },
    nl: {
      easy: L(`een dier|iets geels|iets roods|iets groens|iets blauws|iets oranjes|iets roze|iets wits|een fruitsoort|een groente|
        iets in de keuken|iets in de badkamer|iets in je slaapkamer|iets in de klas|speelgoed|een huisdier|een dier op de boerderij|
        een dier in de zee|een vogel|een insect of beestje|iets dat vliegt|iets met wielen|iets ronds|iets zachts|iets kouds|iets warms|
        iets zoets|een kledingstuk|iets op je hoofd|iets op het strand|iets in de speeltuin|iets in de lucht|iets in de tuin|een drankje|
        iets op je boterham|iets op een pizza|een ijssmaak|een sport|een lichaamsdeel|een kleur|een vorm|een muziekinstrument|een voertuig|
        een beroep|iets op een verjaardag|iets in je schooltas|iets in de supermarkt|een tekenfilmfiguur|een sprookjesfiguur|een superheld|
        een spelletje voor buiten|iets met knopen|iets dat geluid maakt|iets dat je open kunt doen|iets wat je met een lepel eet|
        iets met Sinterklaas|iets met Kerstmis|snoep|iets met vier poten|een dier in de dierentuin|iets in de koelkast|soort weer|een boom|
        een bloem|iets in het bos|iets op de kermis|een kamer in huis|iets in de gereedschapskist|iets voor in de winter|
        iets om mee te kamperen|iets met een staart|iets dat stuitert|iets wat je kunt gooien|iets in je broodtrommel|iets met strepen|
        iets dat smelt|iets op Koningsdag|een onderdeel van een fiets|iets bij de bakker|iets met vleugels|iets in de Efteling`),
      normal: L(`een land|een hoofdstad|een stad in Nederland|een stad in België|een bekende Nederlander|een film|een tv-programma|
        een zanger of band|een merk|een automerk|een bordspel|een voetbalclub|een hondenras|een kaassoort|een broodsoort|een kruid of specerij|
        een dans|een hobby|een taal|iets in de ruimte|een schoolvak|een woord dat rijmt op 'kat'|een woord dat rijmt op 'boom'|
        een woord dat rijmt op 'zee'|een woord dat rijmt op 'licht'|iets in een handtas|iets op kantoor|iets op Schiphol|iets op een bruiloft|
        iets in het ziekenhuis|iets in een hotel|een smoes om te laat te komen|iets plakkerigs|iets van hout|iets van glas|iets van metaal|
        iets met een scherm|een app of website|iets dat mensen verzamelen|een vakantieland|een toetje|een soep|een pastasoort|iets in de auto|
        gereedschap|een keukenapparaat|iets wat je kunt vouwen|iets dat in paren komt|iets met een deksel|iets met een stekker|
        een Olympische sport|een computerspel|een gevoel|een ander woord voor 'groot'|een ander woord voor 'leuk'|een bekend gebouw|
        een rivier|iets met veren|iets scherps|iets in een museum|iets op de camping|iets typisch Nederlands|iets bij de snackbar|
        iets op de markt|iets in de trein|een liedje dat iedereen kent|een feestdag|iets op het station|iets dat batterijen nodig heeft|
        iets in de schuur|iets dat lekker ruikt|iets dat vies ruikt|iets in de verbandtrommel|iets in een pretpark|een Hollands gerecht|
        iets met water|iets in een kasteel|iets op een zeilboot|een kinderliedje`),
      letters: L('A|B|D|E|G|H|K|L|M|O|P|R|S|T|V|W|Z'),
      start: L('ST|SCH|BR|KR|GR|SL|SP|PL|KL|DR|FL|BL|ZW|SN|STR|SPR|GE|BE|VER|ON|TR|KN|WR|SM|FR|OP|AF|UIT|OVER|ZO'),
      has: L('IJ|UI|EI|OE|AA|OO|EE|UU|IE|OU|AU|ER|CH|NG|NK|SCH|EEUW|Z|V|HUIS|BOOM|WATER|VOET|KOEK|BAL|KAAS|LAND|ZON|PAARD|DEUR|VIS|KOP'),
      end: L('EN|ER|JE|TJE|HEID|ING|LIJK|IG|EL|ES|AAR|NIS|TE|PJE|IE|ST|LING|ERIJ|BAAR|LOOS|ZAAM|AL|OOT|AND|EUR|ACHTIG'),
      special: L(`met 3 × E|met 2 × O|met 2 × A|met dubbel L|met 2 × S|van precies 4 letters|van 12 of meer letters|
        dat begint en eindigt met dezelfde letter|zonder de letter E|dat begint met een klinker|van 3 lettergrepen|met een IJ én een R`),
    },
  };
  /** The deck for a level: [{ k: kind, t: text }]. Kinds: c category · s starts with · h contains · e ends in · x special. */
  function deckFor(level) {
    const c = CARDS[App.lang === 'nl' ? 'nl' : 'en'];
    const as = (k, list) => list.map((t) => ({ k, t }));
    if (level === 'easy') return as('c', c.easy);
    if (level === 'hard') return [].concat(as('s', c.start), as('h', c.has), as('e', c.end), as('x', c.special));
    return [].concat(as('c', c.normal), as('s', c.letters));
  }
  /** Small label and big text of a card. */
  function cardText(card) {
    switch (card.k) {
      case 's': return [T('A word that starts with', 'Een woord dat begint met'), card.t + '…'];
      case 'h': return [T('A word with', 'Een woord met'), '…' + card.t + '…'];
      case 'e': return [T('A word that ends in', 'Een woord dat eindigt op'), '…' + card.t];
      case 'x': return [T('Name a word', 'Noem een woord'), card.t];
      default: return [T('Name', 'Noem'), card.t];
    }
  }
  /* Cards already shown while the app is open, so the next game doesn't repeat them. */
  const recent = new Set();

  const GOALS = [['l1', T('1 life', '1 leven')], ['l2', T('2 lives', '2 levens')], ['l3', T('3 lives', '3 levens')], ['r5', T('5 rounds', '5 rondes')], ['r10', T('10 rounds', '10 rondes')]];
  const LEVELS = [['easy', T('Easy', 'Makkelijk')], ['normal', T('Normal', 'Normaal')], ['hard', T('Hard', 'Moeilijk')]];
  const FUSES = [['short', T('Short fuse', 'Korte lont')], ['normal', T('Normal fuse', 'Normale lont')], ['long', T('Long fuse', 'Lange lont')]];
  const FUSE_S = { short: [10, 25], normal: [15, 45], long: [25, 60] }; // seconds, picked at random within the range
  const AV = ['🦊', '🐻', '🐰', '🐼', '🐸', '🐯', '🐨', '🐵', '🐷', '🐙', '🦄', '🐧'];
  const MAXP = 12;

  const ICON = '<path d="M4.5 14.5c-.4-4.4 2.6-7.8 7-7.8s8 2.7 7.8 7c-.2 4-3.3 6.3-7.5 6.3S4.8 18.3 4.5 14.5z"/><path d="M13.5 6.8c.3-1.8 1.4-3 3.2-3.4"/><path d="M18.6 1.8l.2 1.4M20.9 3.4l-1.4.4M20.3 5.9l-1.1-.9"/><path d="M9 13.5h.01M13 13.5h.01"/>';
  const ART = '<rect x="1" y="1" width="46" height="46" rx="11" fill="#3A78C9" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/>' +
    '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)" stroke="none"/>' +
    '<ellipse cx="24" cy="42.5" rx="14" ry="2.4" fill="rgba(35,31,42,.24)" stroke="none"/>' +
    // heat lines
    '<path d="M6.5 27c1.5-1.6 1.5-3.4 0-5M41.5 27c-1.5-1.6-1.5-3.4 0-5" fill="none" stroke="rgba(255,255,255,.8)" stroke-width="1.8" stroke-linecap="round"/>' +
    // potato
    '<path d="M10.5 29.5c-.8-8.2 5-14 13.6-14s14.2 5 13.6 13c-.5 7.4-6.3 11.6-13.8 11.6S11.2 36.6 10.5 29.5z" fill="#D9A86C" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/>' +
    '<path d="M24.5 40.1c7.5 0 13.3-4.2 13.8-11.6.1-1.5 0-2.9-.4-4.2-1.6 7-7.3 11-14.3 11-5.3 0-10-2.3-12.4-6.6.6 6.8 6.4 11.4 13.3 11.4z" fill="#A8743F" opacity=".55" stroke="none"/>' +
    '<path d="M14.5 25c1.2-3.6 4.2-5.8 8-6.3" fill="none" stroke="#F6EBD3" stroke-width="2" stroke-linecap="round"/>' +
    '<circle cx="31.5" cy="22.5" r="1.1" fill="#A8743F" stroke="none"/><circle cx="16" cy="33" r="1" fill="#A8743F" stroke="none"/>' +
    // face: worried
    '<circle cx="20.5" cy="28" r="1.5" fill="#231F2A" stroke="none"/><circle cx="28.5" cy="28" r="1.5" fill="#231F2A" stroke="none"/>' +
    '<ellipse cx="17" cy="31.5" rx="2.2" ry="1.3" fill="#D6453D" opacity=".6" stroke="none"/><ellipse cx="32" cy="31.5" rx="2.2" ry="1.3" fill="#D6453D" opacity=".6" stroke="none"/>' +
    '<ellipse cx="24.5" cy="33" rx="1.7" ry="1.9" fill="#231F2A" stroke="none"/>' +
    '<path d="M35.4 20.5c1.4 1.3 1.6 3 .5 4-1 1-2.6.6-2.6-.9 0-1.1 1-2.1 2.1-3.1z" fill="#8CC8F0" stroke="#231F2A" stroke-width="1.2" stroke-linejoin="round"/>' +
    // fuse and spark
    '<path d="M26.5 15.6c.6-4 2.8-6.6 6.4-7.4" fill="none" stroke="#231F2A" stroke-width="2.2" stroke-linecap="round"/>' +
    '<path d="M35 3.2l1.3 3 3.2-.4-2.2 2.4 1.7 2.8-3.1-.9-2.1 2.4-.1-3.2-3-1.3 3.1-1z" fill="#F2C641" stroke="#231F2A" stroke-width="1.3" stroke-linejoin="round"/>' +
    '<circle cx="35.2" cy="8" r="1.2" fill="#EE8E33" stroke="none"/>' +
    '<path d="M41.5 4.5l2-1M42.5 9.5l2 .6M29.5 3.5l-1-1.6" stroke="#F2C641" stroke-width="1.6" stroke-linecap="round"/>';

  /** The potato on the play screen; colours come from CSS classes (theme variables). */
  const POTATO = '<g class="hotp-steam"><path d="M30 34c-5-5 4-8-1-14"/><path d="M44 28c-5-5 4-8-1-14"/></g>' +
    '<path class="hotp-body" d="M14 80c-3-26 15-46 46-46s48 17 46 45c-2 26-21 40-47 40S16 104 14 80z"/>' +
    '<path class="hotp-heat" d="M14 80c-3-26 15-46 46-46s48 17 46 45c-2 26-21 40-47 40S16 104 14 80z"/>' +
    '<path class="hotp-shade" d="M59 119c26 0 45-14 47-40 .2-3-.1-6-.8-9-4 22-23 36-47 36-17 0-33-7-42-21 2 21 21 34 43 34z"/>' +
    '<path class="hotp-hl" d="M28 66c4-11 14-18 26-19"/>' +
    '<circle class="hotp-spot" cx="84" cy="58" r="3"/><circle class="hotp-spot" cx="27" cy="94" r="2.6"/><circle class="hotp-spot" cx="90" cy="98" r="2.2"/>' +
    '<g class="hotp-face"><circle class="hotp-ink" cx="47" cy="80" r="4.4"/><circle class="hotp-ink" cx="73" cy="80" r="4.4"/>' +
    '<circle class="hotp-glint" cx="48.5" cy="78.5" r="1.4"/><circle class="hotp-glint" cx="74.5" cy="78.5" r="1.4"/>' +
    '<ellipse class="hotp-cheek" cx="37" cy="91" rx="6" ry="3.6"/><ellipse class="hotp-cheek" cx="83" cy="91" rx="6" ry="3.6"/>' +
    '<path class="hotp-m-ok" d="M52 92c5 4.5 11 4.5 16 0"/><ellipse class="hotp-m-hot" cx="60" cy="95" rx="4.6" ry="5.4"/>' +
    '<path class="hotp-sweat" d="M95 62c4 4 5 8.5 2 11.4-3 2.6-7.6 1-7.6-3 0-3 2.4-5.6 5.6-8.4z"/></g>' +
    '<path class="hotp-fuse" d="M64 35c1.5-10 7-16.5 16-19"/>' +
    '<g class="hotp-spark"><path d="M86 2l3.4 7.4 8.2-1-5.6 6 4.4 7-7.8-2.4-5.4 6-.3-8.1L75.2 13l7.8-2.4z"/><circle cx="86" cy="14" r="3"/></g>';

  /* 12 sparks flying out of the boom, each in its own direction (no inline styles: the CSP doesn't allow them) */
  const SPARKS = Array.from({ length: 12 }, (_, i) =>
    `.hotp-play.boom .hotp-bits i:nth-child(${i + 1}) { --a: ${i * 30 + (i % 2 ? 9 : -6)}deg; --d: ${30 + ((i * 7) % 5) * 6}vmin; }`).join('\n  ');

  const css = `
  .hotp { width: min(100%, 520px); display: flex; flex-direction: column; gap: 14px; align-items: stretch; }
  .hotp-card { box-sizing: border-box; border: 1px solid var(--line); border-radius: var(--r); background: var(--surface); padding: 18px; display: flex; flex-direction: column; gap: 12px; align-items: center; text-align: center; }
  .hotp-card h3 { margin: 0; font-size: 21px; letter-spacing: -.02em; }
  .hotp-card p { margin: 0; color: var(--muted); font-size: 14px; }
  .hotp-card .btn.block { width: 100%; }
  .hotp-hero { width: 96px; height: 96px; }
  .hotp-count { display: flex; align-items: center; justify-content: center; gap: 16px; }
  .hotp-count b { font-size: 18px; min-width: 6.5em; }
  .hotp-round { width: 52px; height: 52px; padding: 0; border-radius: 50%; font-size: 26px; font-weight: 700; line-height: 1; }
  .hotp-names { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 8px; width: 100%; }
  .hotp-names li { display: flex; align-items: center; gap: 6px; min-width: 0; }
  .hotp-names .input { flex: 1; min-width: 0; height: 46px; font-size: 16px; }
  .hotp-av { font-size: 22px; line-height: 1; flex: none; }
  .hotp-profiles { align-self: center; }
  .hotp-board { list-style: none; margin: 0; padding: 0; width: 100%; display: flex; flex-direction: column; gap: 6px; }
  .hotp-board li { display: flex; align-items: center; gap: 10px; padding: 8px 12px; border: 1px solid var(--line); border-radius: var(--r-sm); background: var(--surface); text-align: left; transition: background-color .3s, opacity .3s; }
  .hotp-board li .n { flex: 1; min-width: 0; font-weight: 650; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .hotp-board li .s { font-variant-numeric: tabular-nums; white-space: nowrap; }
  .hotp-board li.hit { border-color: var(--bad); background: var(--bad-soft); }
  .hotp-board li.out { opacity: .5; }
  .hotp-board li.out .n { text-decoration: line-through; }
  .hotp-board li.next { border-color: var(--accent); background: var(--accent-soft); }
  .hotp-heart { color: var(--bad); font-size: 17px; letter-spacing: 1px; }
  .hotp-heart .gone { color: var(--line-2); }
  .hotp-tag { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; color: var(--muted); }
  .hotp-big { font-size: 54px; line-height: 1; }
  .hotp-res h3 { color: var(--bad); }
  .hotp-res .hotp-big { animation: hotp-pop .5s var(--ease, ease-out) both; }
  .hotp-end { align-self: center; }

  .hotp-play { position: fixed; inset: 0; z-index: 60; box-sizing: border-box; display: flex; flex-direction: column; gap: 8px; padding: calc(8px + var(--safe-t)) 12px calc(10px + var(--safe-b)); background: var(--bg); color: var(--ink); touch-action: manipulation; user-select: none; -webkit-user-select: none; overflow: hidden; isolation: isolate; }
  .hotp-play::before { content: ''; position: absolute; inset: 0; z-index: -1; background: var(--bad-soft); opacity: 0; transition: opacity 1.2s; pointer-events: none; }
  .hotp-play[data-heat="3"]::before { opacity: .55; }
  .hotp-play[data-heat="4"]::before { opacity: 1; }
  .hotp-top { display: flex; align-items: center; gap: 8px; min-height: 40px; flex: none; }
  .hotp-x { width: 40px; height: 40px; padding: 0; flex: none; }
  .hotp-rnd { flex: 1; min-width: 0; font-weight: 650; color: var(--muted); font-size: 14px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .hotp-chal { flex: none; border: 2px solid var(--ink); border-radius: var(--r); background: var(--surface); padding: 10px 14px 12px; text-align: center; box-shadow: var(--shadow-sm); }
  .hotp-chal small { display: block; font-size: 14px; font-weight: 650; color: var(--muted); }
  .hotp-chal b { display: block; font-size: clamp(24px, 8vw, 44px); line-height: 1.1; letter-spacing: -.02em; overflow-wrap: anywhere; }
  .hotp-chal.swap { animation: hotp-flip .35s ease-out; }
  .hotp-mid { flex: 1; min-height: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; }
  .hotp-pot { flex: 1 1 auto; min-height: 60px; max-height: 210px; width: 100%; display: flex; justify-content: center; }
  .hotp-pot svg { height: 100%; width: auto; max-width: 70%; overflow: visible; }
  .hotp-wob { transform-origin: 50% 85%; animation: hotp-wobble 1.4s ease-in-out infinite; }
  .hotp-play[data-heat="1"] .hotp-wob { animation-duration: .9s; }
  .hotp-play[data-heat="2"] .hotp-wob { animation-duration: .55s; }
  .hotp-play[data-heat="3"] .hotp-wob { animation-name: hotp-shake; animation-duration: .3s; }
  .hotp-play[data-heat="4"] .hotp-wob { animation-name: hotp-shake; animation-duration: .16s; }
  .hotp-pot.toss .hotp-wob { animation: hotp-toss .32s ease-out; }
  .hotp-body { fill: var(--p-wood); stroke: var(--ill-ink); stroke-width: 3; }
  .hotp-heat { fill: var(--p-red); opacity: 0; transition: opacity 1.2s; }
  .hotp-play[data-heat="1"] .hotp-heat { opacity: .18; }
  .hotp-play[data-heat="2"] .hotp-heat { opacity: .36; }
  .hotp-play[data-heat="3"] .hotp-heat { opacity: .56; }
  .hotp-play[data-heat="4"] .hotp-heat { opacity: .8; }
  .hotp-shade { fill: var(--p-wood-d); opacity: .45; stroke: none; }
  .hotp-hl { stroke: var(--p-cream); stroke-width: 4; stroke-linecap: round; fill: none; opacity: .8; }
  .hotp-spot { fill: var(--p-wood-d); stroke: none; }
  .hotp-ink { fill: var(--ill-ink); stroke: none; }
  .hotp-glint { fill: var(--p-cream); stroke: none; }
  .hotp-cheek { fill: var(--p-red); opacity: .45; stroke: none; }
  .hotp-m-ok { stroke: var(--ill-ink); stroke-width: 3.4; stroke-linecap: round; fill: none; }
  .hotp-m-hot { fill: var(--ill-ink); stroke: none; display: none; }
  .hotp-sweat { fill: var(--p-blue); stroke: var(--ill-ink); stroke-width: 2; display: none; }
  .hotp-play[data-heat="2"] .hotp-m-ok, .hotp-play[data-heat="3"] .hotp-m-ok, .hotp-play[data-heat="4"] .hotp-m-ok { display: none; }
  .hotp-play[data-heat="2"] .hotp-m-hot, .hotp-play[data-heat="3"] .hotp-m-hot, .hotp-play[data-heat="4"] .hotp-m-hot { display: inline; }
  .hotp-play[data-heat="3"] .hotp-sweat, .hotp-play[data-heat="4"] .hotp-sweat { display: inline; }
  .hotp-fuse { stroke: var(--ill-ink); stroke-width: 4.5; stroke-linecap: round; fill: none; }
  .hotp-spark path { fill: var(--p-yellow); stroke: var(--p-orange); stroke-width: 2; stroke-linejoin: round; }
  .hotp-spark circle { fill: var(--p-orange); stroke: none; }
  .hotp-spark { transform-box: fill-box; transform-origin: center; animation: hotp-spark .22s ease-in-out infinite alternate; }
  .hotp-steam { stroke: var(--muted); stroke-width: 3; stroke-linecap: round; fill: none; opacity: 0; }
  .hotp-play[data-heat="3"] .hotp-steam, .hotp-play[data-heat="4"] .hotp-steam { animation: hotp-steam 1.1s ease-out infinite; }
  .hotp-holder { display: flex; align-items: center; gap: 8px; max-width: 100%; font-size: clamp(26px, 8vw, 38px); font-weight: 800; letter-spacing: -.02em; line-height: 1.15; }
  .hotp-holder .n { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .hotp-holder.pop { animation: hotp-in .28s ease-out; }
  .hotp-next { font-size: 14px; color: var(--muted); min-height: 1.3em; }
  .hotp-pass { flex: 0 0 42%; min-height: 150px; border: 0; border-radius: var(--r); background: var(--p-orange); color: var(--ill-ink); font: inherit; cursor: pointer; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; box-shadow: inset 0 -6px 0 var(--p-red); transition: transform .08s, filter .15s; -webkit-tap-highlight-color: transparent; }
  .hotp-pass:active { transform: scale(.985); filter: brightness(1.06); }
  .hotp-pass:focus-visible { outline: 3px solid var(--ink); outline-offset: 3px; }
  .hotp-pass-big { font-size: clamp(40px, 13vw, 72px); font-weight: 900; letter-spacing: -.03em; line-height: 1; }
  .hotp-pass-sub { font-size: 15px; font-weight: 650; opacity: .85; padding: 0 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 100%; }

  .hotp-boom { position: absolute; inset: 0; display: none; flex-direction: column; align-items: center; justify-content: center; gap: 10px; text-align: center; padding: 20px; background: var(--p-red); color: var(--p-cream); z-index: 2; }
  .hotp-play.boom .hotp-boom { display: flex; animation: hotp-flash .6s ease-out; }
  .hotp-boom svg { width: min(62vw, 260px); height: auto; animation: hotp-burst .5s cubic-bezier(.2, 1.6, .4, 1) both; }
  .hotp-burst-o { fill: var(--p-yellow); stroke: var(--ill-ink); stroke-width: 4; stroke-linejoin: round; }
  .hotp-burst-i { fill: var(--p-orange); stroke: none; }
  .hotp-burst-t { fill: var(--ill-ink); stroke: none; font-weight: 900; font-size: 38px; letter-spacing: -1px; text-anchor: middle; }
  .hotp-boom-who { font-size: clamp(24px, 7vw, 34px); font-weight: 800; max-width: 100%; overflow-wrap: anywhere; animation: hotp-in .4s .25s ease-out both; }
  .hotp-boom-sub { font-size: 16px; font-weight: 650; opacity: .9; animation: hotp-in .4s .4s ease-out both; }
  .hotp-bits { position: absolute; left: 50%; top: 42%; width: 0; height: 0; pointer-events: none; }
  .hotp-bits i { position: absolute; width: 14px; height: 14px; margin: -7px; border-radius: 50%; background: var(--p-yellow); border: 2px solid var(--ill-ink); opacity: 0; }
  .hotp-bits i:nth-child(3n) { background: var(--p-wood); }
  .hotp-bits i:nth-child(3n+1) { background: var(--p-orange); }
  .hotp-play.boom .hotp-bits i { animation: hotp-fly .9s ease-out both; }
  ${SPARKS}

  @keyframes hotp-wobble { 0%, 100% { transform: rotate(-3deg); } 50% { transform: rotate(3deg); } }
  @keyframes hotp-shake { 0% { transform: translate(-2px, 1px) rotate(-3deg); } 50% { transform: translate(2px, -1px) rotate(3deg); } 100% { transform: translate(-1px, 0) rotate(-2deg); } }
  @keyframes hotp-toss { 0% { transform: translate(0, 0) rotate(0); } 40% { transform: translate(18%, -16%) rotate(25deg) scale(.92); } 100% { transform: translate(0, 0) rotate(0); } }
  @keyframes hotp-spark { from { transform: scale(.8) rotate(-10deg); } to { transform: scale(1.15) rotate(12deg); } }
  @keyframes hotp-steam { 0% { opacity: 0; transform: translateY(6px); } 40% { opacity: .7; } 100% { opacity: 0; transform: translateY(-14px); } }
  @keyframes hotp-in { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
  @keyframes hotp-pop { 0% { transform: scale(.3); opacity: 0; } 70% { transform: scale(1.15); opacity: 1; } 100% { transform: scale(1); } }
  @keyframes hotp-flip { 0% { transform: rotateX(80deg); opacity: .2; } 100% { transform: none; opacity: 1; } }
  @keyframes hotp-flash { 0% { background: var(--p-cream); } 30% { background: var(--p-yellow); } 100% { background: var(--p-red); } }
  @keyframes hotp-burst { 0% { transform: scale(.2) rotate(-20deg); } 100% { transform: scale(1) rotate(0); } }
  @keyframes hotp-fly { 0% { opacity: 1; transform: rotate(var(--a)) translateY(0) scale(1); } 100% { opacity: 0; transform: rotate(var(--a)) translateY(calc(-1 * var(--d))) scale(.4); } }
  @media (max-height: 560px) {
    .hotp-pass { flex-basis: 36%; min-height: 110px; }
    .hotp-chal { padding: 6px 12px 8px; }
    .hotp-top { min-height: 34px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .hotp-wob, .hotp-spark, .hotp-pot.toss .hotp-wob, .hotp-chal.swap, .hotp-holder.pop, .hotp-res .hotp-big,
    .hotp-boom svg, .hotp-boom-who, .hotp-boom-sub, .hotp-play.boom .hotp-boom { animation: none !important; }
    .hotp-play[data-heat] .hotp-steam { animation: none; opacity: .6; }
    .hotp-bits { display: none; }
  }`;

  App.register({
    id: 'hot-potato',
    name: T('Hot Potato', 'Hete Aardappel'),
    cat: 'words',
    by: 'IAMichan',
    added: '2026-12-09',
    changes: [{ by: 'IAMichan', date: '2026-12-09', what: T('Play with the keyboard or a game controller; the help lists the controls. The screen stays on during a round.', 'Speel met toetsenbord of gamecontroller; de uitleg noemt de besturing. Het scherm blijft aan tijdens een ronde.') }, { by: 'IAMichan', date: '2026-12-09', what: T('Set up a game step by step: one question per screen, then an overview with Change and Start.', 'Stel een potje stap voor stap in: één vraag per scherm, daarna een overzicht met Wijzig en Start.') }],
    desc: T('Say a word that fits the card and pass the phone before the potato blows!', 'Zeg een woord dat bij de kaart past en geef de telefoon door voordat de aardappel ontploft!'),
    tags: 'party pass the parcel bomb fuse words category letters group feest doorgeven bom lont woorden categorie letters groep kinderen kids family familie catch phrase pass the bomb word bomb tik tak boem',
    badge: T('New', 'Nieuw'),
    icon: ICON,
    art: ART,
    players: { min: 2, max: MAXP },
    // the fuse values only change the game in the Sandbox; how long the explosion stays on screen is just show
    tune: [
      { key: 'fuse', name: T('Fuse length', 'Lengte van de lont'), desc: T('Longer or shorter than the chosen fuse.', 'Langer of korter dan de gekozen lont.'), min: 0.3, max: 3, step: 0.1, def: 1, fmt: (v) => `${Math.round(v * 100)}%` },
      { key: 'spread', name: T('Surprise', 'Verrassing'), desc: T('How far the hidden fuse may differ from round to round. 0%: always the same length.', 'Hoeveel de geheime lont per ronde mag verschillen. 0%: altijd even lang.'), min: 0, max: 2, step: 0.1, def: 1, fmt: (v) => `${Math.round(v * 100)}%` },
      { key: 'guard', name: T('Pass cooldown', 'Wachttijd na doorgeven'), desc: T('A second tap within this time does not pass again.', 'Een tweede tik binnen deze tijd geeft niet nog eens door.'), min: 0, max: 1, step: 0.05, def: 0.3, fmt: (v) => `${v.toFixed(2)} s` },
      { key: 'boom', name: T('Explosion time', 'Duur van de ontploffing'), desc: T('How long the explosion stays on screen.', 'Hoe lang de ontploffing in beeld blijft.'), min: 1, max: 5, step: 0.1, def: 2.2, feel: true, fmt: (v) => `${v.toFixed(1)} s` },
    ],
    setup: true,
    online: false,
    async: false,
    surprise: false, // needs a group: not for 'Surprise me'
    controls: [
      { keys: ['Space', 'Enter', 'Right'], pad: 'A', touch: T('Tap Pass!', 'Tik op Geef door!'), do: T('Pass the potato', 'Aardappel doorgeven') },
      { keys: 'Esc', touch: T('Tap the ×', 'Tik op het kruisje'), do: T('Stop the round', 'Ronde stoppen') },
    ],
    help: T(`<p>A loud party game for 2 to 12 players and one phone. Sit in a circle in the order the players are listed.</p>
      <ul><li>Every round shows a <b>card</b>: a category (<i>something yellow</i>), a first letter or a letter combination (<i>…ER…</i>).</li>
      <li>Holding the phone? Say a word that fits, out loud, tap <b>Pass!</b> and hand the phone to the next player. No repeating words that were already said this round.</li>
      <li>The phone can't hear you: the group judges. Too slow, wrong or a repeat? Shout it and make them think of another one.</li>
      <li>Somewhere a hidden fuse is burning. It ticks faster and the potato gets redder, but nobody knows exactly when it blows. Whoever holds it then gets burned.</li>
      <li><b>Lives</b>: lose a life per explosion, last one standing wins. <b>Rounds</b>: after 5 or 10 rounds the fewest explosions wins; on a tie, whoever held the potato for the shortest time in total.</li>
      <li>Easy has categories that kids can do, Normal adds trickier ones and first letters, Hard is all letter combinations. Keyboard: space or Enter = pass.</li></ul>`,
    `<p>Een luidruchtig feestspel voor 2 tot 12 spelers en één telefoon. Ga in een kring zitten in de volgorde van de spelerslijst.</p>
      <ul><li>Elke ronde toont een <b>kaart</b>: een categorie (<i>iets geels</i>), een beginletter of een lettercombinatie (<i>…ER…</i>).</li>
      <li>Heb jij de telefoon? Zeg hardop een woord dat past, tik op <b>Geef door!</b> en geef de telefoon aan de volgende. Woorden die deze ronde al gezegd zijn, tellen niet.</li>
      <li>De telefoon hoort je niet: de groep is de jury. Te langzaam, fout of dubbel? Roep het en laat diegene een ander woord bedenken.</li>
      <li>Ergens brandt een geheime lont. Hij tikt steeds sneller en de aardappel wordt roder, maar niemand weet precies wanneer hij ontploft. Wie hem dan vasthoudt, verbrandt zich.</li>
      <li><b>Levens</b>: per ontploffing gaat er een leven af, wie als laatste overblijft wint. <b>Rondes</b>: na 5 of 10 rondes wint wie de minste ontploffingen heeft; bij gelijkspel wie de aardappel in totaal het kortst vasthield.</li>
      <li>Makkelijk heeft categorieën die kinderen ook kunnen, Normaal heeft lastigere en beginletters, Moeilijk alleen lettercombinaties. Toetsenbord: spatie of Enter = doorgeven.</li></ul>`),
    achievements: [
      { id: 'hands', name: T('Hot Hands', 'Hete handjes'), desc: T('Pass the potato 25 times in one round.', 'Geef de aardappel 25 keer door in één ronde.'), icon: 'bolt', test: (e) => e.data && e.data.maxPasses >= 25 },
      { id: 'fireproof', name: T('Fireproof', 'Vuurvast'), desc: T('Win a game without getting burned once.', 'Win een potje zonder je één keer te branden.'), icon: 'flame', test: (e) => e.data && e.data.flawless },
      { id: 'crowd', name: T('Full Kitchen', 'Volle keuken'), desc: T('Play Hot Potato with 10 or more players.', 'Speel Hete Aardappel met 10 of meer spelers.'), icon: 'users', test: (e) => e.data && e.data.n >= 10 },
      { id: 'slow', name: T('Slow Burner', 'Lange adem'), desc: T('Survive a round that lasts 50 seconds or more.', 'Overleef een ronde die 50 seconden of langer duurt.'), icon: 'clock', test: (e) => e.data && e.data.longest >= 50 },
    ],
    css,

    mount(root, ctx) {
      const { h } = ctx;
      const ico = (n) => App.icon(n);
      const app = h('div', { class: 'hotp' });
      root.appendChild(app);
      const valid = (list, v, d) => (list.some((o) => o[0] === v) ? v : d);
      // the options; the setup wizard changes them, so they are read again when the game starts
      let GOAL, LEVEL, FUSE, livesMode, LIVES, ROUNDS, all;
      let deck = [];
      function readOptions() {
        GOAL = valid(GOALS, ctx.option('goal', 'l2'), 'l2');
        LEVEL = valid(LEVELS, ctx.option('level', 'normal'), 'normal');
        FUSE = valid(FUSES, ctx.option('fuse', 'normal'), 'normal');
        livesMode = GOAL[0] === 'l';
        LIVES = livesMode ? +GOAL.slice(1) : 0; ROUNDS = livesMode ? 0 : +GOAL.slice(1);
        all = deckFor(LEVEL);
        deck = [];
      }
      readOptions();
      const nm = (p) => p.name;

      /* ---------- cards: shuffled with ctx.rng, no repeats ---------- */
      const keyOf = (c) => c.k + ':' + c.t;
      function nextCard() {
        if (!deck.length) {
          let fresh = all.filter((c) => !recent.has(keyOf(c)));
          if (fresh.length < 8) { all.forEach((c) => recent.delete(keyOf(c))); fresh = all.slice(); }
          deck = ctx.shuffle(fresh);
        }
        const c = deck.pop();
        recent.add(keyOf(c));
        return c;
      }

      /* ---------- screen awake while the fuse burns (only inside this game) ---------- */
      let unhold = null; // the shared screen wake lock (js/core/display.js App.wake)
      function wake(on) {
        if (on && !unhold) unhold = App.wake.hold();
        else if (!on && unhold) { unhold(); unhold = null; }
      }
      /* the running round: { pass, abort, vis, kill } */
      let live = null;
      ctx.cleanup(() => { if (live) live.kill(); live = null; wake(false); });
      ctx.on(document, 'visibilitychange', () => live && live.vis());
      ctx.keys((e) => {
        if (!live) return;
        const k = e.key;
        if (k === ' ' || k === 'Spacebar' || k === 'Enter' || k === 'ArrowRight') { e.preventDefault(); live.pass(); }
        else if (k === 'Escape') { e.preventDefault(); live.abort(); }
      });

      const goalText = () => (livesMode
        ? T(LIVES + (LIVES === 1 ? ' life' : ' lives') + ' each, last one standing wins', LIVES + (LIVES === 1 ? ' leven' : ' levens') + ' per speler, wie overblijft wint')
        : T(ROUNDS + ' rounds, fewest explosions wins', ROUNDS + ' rondes, de minste ontploffingen wint'));
      const hero = () => App.svg(ART, 'hotp-hero', '0 0 48 48');

      /* ---------- setup: a wizard (players, how to win, cards, fuse), then an overview with Let's go ---------- */
      const GOAL_INFO = {
        l1: T('Burned once and you are out. Short and tense.', 'Eén keer verbrand en je bent af. Kort en spannend.'),
        l2: T('Out after two burns. Last one standing wins.', 'Na twee keer verbranden ben je af. Wie overblijft wint.'),
        l3: T('Out after three burns: a longer game.', 'Na drie keer verbranden ben je af: een langer potje.'),
        r5: T('Nobody is out. Fewest explosions after 5 rounds wins.', 'Niemand valt af. Na 5 rondes wint wie het minst ontplofte.'),
        r10: T('Nobody is out. Fewest explosions after 10 rounds wins.', 'Niemand valt af. Na 10 rondes wint wie het minst ontplofte.'),
      };
      const LEVEL_INFO = {
        easy: T('Simple categories, great with kids.', 'Simpele categorieën, leuk met kinderen.'),
        normal: T('Trickier categories and first letters.', 'Lastigere categorieën en beginletters.'),
        hard: T('Letter combinations like …ER… and ST….', 'Lettercombinaties zoals …ER… en ST….'),
      };
      const FUSE_INFO = (v) => T(`Blows after ${FUSE_S[v][0]} to ${FUSE_S[v][1]} seconds`, `Ontploft na ${FUSE_S[v][0]} tot ${FUSE_S[v][1]} seconden`);
      const labelOf = (list, v) => (list.find((o) => o[0] === v) || list[0])[1];
      function setup() {
        app.textContent = '';
        const given = ctx.players && ctx.players.length >= 2 ? ctx.players.slice(0, MAXP).map((p) => ({ name: p.name, avatar: p.avatar || '' })) : null;
        // own name entry: 2 to 12 players, remembered for next time
        const def = (i) => T('Player ', 'Speler ') + (i + 1);
        const saved = ctx.setting('names', []);
        const names = Array.isArray(saved) ? saved.slice(0, MAXP).map((s) => (typeof s === 'string' ? s : '')) : [];
        let count = Math.max(2, Math.min(MAXP, +ctx.setting('count', 4) || 4));
        const circle = () => given || Array.from({ length: count }, (_, i) => ({ name: (names[i] || '').trim() || def(i), avatar: AV[i] }));
        function playersBody() {
          const countEl = h('b', { 'aria-live': 'polite' });
          const minus = h('button', { class: 'btn hotp-round', type: 'button', 'aria-label': T('One player less', 'Eén speler minder'), onclick: () => setCount(count - 1) }, '−');
          const plus = h('button', { class: 'btn hotp-round', type: 'button', 'aria-label': T('One player more', 'Eén speler meer'), onclick: () => setCount(count + 1) }, '+');
          const list = h('ol', { class: 'hotp-names' });
          function setCount(n) {
            count = Math.max(2, Math.min(MAXP, n));
            ctx.setSetting('count', count);
            ctx.sfx.tap();
            draw();
          }
          function draw() {
            countEl.textContent = T(count + ' players', count + ' spelers');
            minus.disabled = count <= 2;
            plus.disabled = count >= MAXP;
            list.replaceChildren(...Array.from({ length: count }, (_, i) => {
              const inp = h('input', { class: 'input', type: 'text', value: names[i] || '', placeholder: def(i), maxlength: 14, autocomplete: 'off', enterkeyhint: i < count - 1 ? 'next' : 'done', 'aria-label': T('Name of player ', 'Naam van speler ') + (i + 1) });
              inp.addEventListener('input', () => { names[i] = inp.value; ctx.setSetting('names', names.slice(0, MAXP)); });
              inp.addEventListener('focus', () => inp.select());
              inp.addEventListener('keydown', (e) => {
                if (e.key !== 'Enter') return;
                e.preventDefault();
                const nx = list.querySelectorAll('input')[i + 1];
                if (nx) nx.focus(); else inp.blur();
              });
              return h('li', null, h('span', { class: 'hotp-av' }, AV[i]), inp);
            }));
          }
          draw();
          return [h('div', { class: 'hotp-count' }, minus, countEl, plus), list,
            h('button', { class: 'btn ghost sm hotp-profiles', type: 'button', onclick: () => App.shell.pickPlayers(ctx.game, (pl) => {
              const cur = App.shell.current && App.shell.current();
              if (cur && cur.ctx === ctx) { App.shell.unmount(); App.shell.mount(cur.game, cur.root, { mode: 'local', players: pl }); } else { readOptions(); game(pl); }
            }) }, ico('users'), T('Pick profiles instead', 'Kies liever profielen'))];
        }
        const opt = (k, list, d) => valid(list, ctx.setting(k, d), d);
        const wizard = ctx.wizard({
          remember: 'setup',
          steps: [
            { label: T('Players', 'Spelers'),
              title: T('Who is playing?', 'Wie spelen er mee?'),
              hint: T('2 to 12 players. Sit in a circle in this order: the potato goes round from top to bottom.', '2 tot 12 spelers. Ga in een kring zitten in deze volgorde: de aardappel gaat van boven naar beneden rond.'),
              body: given ? null : playersBody,
              summary: () => circle().map(nm).join(' → ') },
            { label: T('Winning', 'Winnen'),
              title: T('How do you win?', 'Hoe win je?'),
              hint: T('Play with lives until one is left, or a fixed number of rounds.', 'Speel met levens tot er één over is, of een vast aantal rondes.'),
              body: () => ctx.cards(GOALS.map(([v, l]) => [v, l, GOAL_INFO[v]]), opt('goal', GOALS, 'l2'), (v) => ctx.setSetting('goal', v), T('How do you win?', 'Hoe win je?')),
              summary: () => labelOf(GOALS, opt('goal', GOALS, 'l2')) },
            { label: T('Cards', 'Kaarten'),
              title: T('How hard are the cards?', 'Hoe moeilijk zijn de kaarten?'),
              hint: T('Every round shows a card: say a word that fits it before you pass.', 'Elke ronde toont een kaart: zeg een woord dat erbij past voor je doorgeeft.'),
              body: () => ctx.cards(LEVELS.map(([v, l]) => [v, l, LEVEL_INFO[v]]), opt('level', LEVELS, 'normal'), (v) => ctx.setSetting('level', v), T('Cards', 'Kaarten')),
              summary: () => labelOf(LEVELS, opt('level', LEVELS, 'normal')) },
            { label: T('Fuse', 'Lont'),
              title: T('How long is the fuse?', 'Hoe lang is de lont?'),
              hint: T('Nobody knows exactly when it blows: every round the fuse has a secret length.', 'Niemand weet precies wanneer hij ontploft: elke ronde heeft de lont een geheime lengte.'),
              body: () => ctx.cards(FUSES.map(([v, l]) => [v, l, FUSE_INFO(v)]), opt('fuse', FUSES, 'normal'), (v) => ctx.setSetting('fuse', v), T('Fuse', 'Lont')),
              summary: () => labelOf(FUSES, opt('fuse', FUSES, 'normal')) },
          ],
          done: { label: T("Let's go", 'Beginnen'), icon: 'flame', onClick: () => { readOptions(); game(circle()); } },
        });
        app.append(h('div', { class: 'hotp-card' }, hero(),
          h('h3', null, T('Hot Potato', 'Hete Aardappel')),
          h('p', null, T('Say a word that fits the card, tap Pass and hand the phone on. Whoever holds it when it blows gets burned!', 'Zeg een woord dat bij de kaart past, tik op Geef door en geef de telefoon door. Wie hem vasthoudt als hij ontploft, verbrandt zich!'))),
        h('div', { class: 'hotp-card hotp-wiz' }, wizard));
      }

      /* ---------- the game ---------- */
      function game(players) {
        players = players.slice(0, MAXP).map((p, i) => ({ name: p.name, avatar: p.avatar || AV[i % AV.length] }));
        const N = players.length;
        const idx = players.map((_, i) => i);
        const st = {
          lives: players.map(() => LIVES), booms: players.map(() => 0), hold: players.map(() => 0),
          outRound: players.map(() => 0), out: [], round: 0, starter: ctx.rand(N), maxPasses: 0, longest: 0,
        };
        let lastRes = null;
        const alive = (i) => !livesMode || st.lives[i] > 0;
        const nextAlive = (i) => { for (let k = 1; k <= N; k++) { const j = (i + k) % N; if (alive(j)) return j; } return i; };
        const isOver = () => (livesMode ? idx.filter(alive).length <= 1 : st.round >= ROUNDS);

        function hearts(i) {
          return h('span', { class: 'hotp-heart', 'aria-label': T(st.lives[i] + ' of ' + LIVES + ' lives', st.lives[i] + ' van ' + LIVES + ' levens') },
            Array.from({ length: LIVES }, (_, k) => h('span', { class: k < st.lives[i] ? null : 'gone' }, '♥')));
        }
        function board(hit, next) {
          return h('ol', { class: 'hotp-board' }, players.map((p, i) => h('li', { class: !alive(i) ? 'out' + (i === hit ? ' hit' : '') : i === hit ? 'hit' : i === next ? 'next' : '' },
            h('span', { class: 'hotp-av' }, App.profile.avatar(p.avatar, 26)), h('span', { class: 'n' }, p.name),
            livesMode
              ? (alive(i) ? hearts(i) : h('span', { class: 'hotp-tag' }, T('out', 'af')))
              : h('span', { class: 's' }, st.booms[i] ? '💥 ' + st.booms[i] : '–'))));
        }

        /** Between rounds: who got burned, the scores and the big next-round button. */
        function between(res) {
          lastRes = res;
          app.textContent = '';
          const over = isOver();
          const s = players[st.starter];
          const card = h('div', { class: 'hotp-card' + (res ? ' hotp-res' : '') });
          if (res) {
            const p = players[res.who];
            card.append(h('div', { class: 'hotp-big', 'aria-hidden': 'true' }, '💥'),
              h('h3', null, res.out ? T(p.name + ' is out!', p.name + ' ligt eruit!') : T(p.name + ' got burned!', p.name + ' heeft zich gebrand!')),
              h('p', null, T(res.passes + (res.passes === 1 ? ' pass' : ' passes') + ' · ' + res.secs + ' seconds', res.passes + ' keer doorgegeven · ' + res.secs + ' seconden')));
          } else {
            card.append(hero(), h('h3', null, T('Round ', 'Ronde ') + (st.round + 1) + (livesMode ? '' : T(' of ', ' van ') + ROUNDS)), h('p', null, goalText()));
          }
          card.append(board(res ? res.who : -1, over ? -1 : st.starter));
          if (over) {
            card.append(h('button', { class: 'btn primary block lg', type: 'button', onclick: end }, ico('trophy'), T('See the winner', 'Bekijk de winnaar')));
          } else {
            if (res) card.append(h('p', null, livesMode ? goalText() : T('Round ', 'Ronde ') + (st.round + 1) + T(' of ', ' van ') + ROUNDS));
            card.append(h('p', null, h('b', null, s.avatar ? App.profile.who(s, 24) : nm(s)), T(' starts: take the phone!', ' begint: pak de telefoon!')),
              h('button', { class: 'btn primary block lg', type: 'button', onclick: play }, ico('flame'), T('Light the fuse!', 'Steek de lont aan!')));
          }
          app.append(card);
          if (res && !over) app.append(h('button', { class: 'btn ghost sm hotp-end', type: 'button', onclick: end }, T('End the game now', 'Spel nu beëindigen')));
          window.scrollTo(0, 0);
        }

        /** One round: the card, the hidden fuse and the Pass button. */
        function play() {
          let card = nextCard();
          const range = FUSE_S[FUSE];
          const r = ctx.rng.next(); // one draw, whatever the tune values
          // the hidden fuse in ms, read live so the Sandbox sliders act at once; never under 2 s (at the defaults it is 10 s or more)
          const fuseMs = () => {
            const mid = (range[0] + range[1]) / 2, half = (range[1] - range[0]) / 2;
            return Math.max(2000, (mid + (r * 2 - 1) * half * ctx.tune('spread')) * ctx.tune('fuse') * 1000);
          };
          let holder = st.starter, passes = 0, phase = 'play', stage = -1, tickN = 0, timer = null, closeT = null;
          let start = performance.now(), heldSince = start, lastPass = -1e9, pausedAt = 0;

          const chalSmall = h('small'), chalBig = h('b');
          const chal = h('div', { class: 'hotp-chal', 'aria-live': 'polite' }, chalSmall, chalBig);
          const wob = App.svg(POTATO, 'hotp-wob', '0 0 120 130');
          const pot = h('div', { class: 'hotp-pot', 'aria-hidden': 'true' }, wob);
          const holderEl = h('div', { class: 'hotp-holder', 'aria-live': 'polite' });
          const nextEl = h('div', { class: 'hotp-next' });
          const passSub = h('span', { class: 'hotp-pass-sub' });
          const passBtn = h('button', { class: 'hotp-pass', type: 'button', onclick: pass }, h('span', { class: 'hotp-pass-big' }, T('Pass!', 'Geef door!')), passSub);
          const boomWho = h('div', { class: 'hotp-boom-who' }), boomSub = h('div', { class: 'hotp-boom-sub' });
          const burst = App.svg('<path class="hotp-burst-o" d="M100 6l15 40 38-22-12 42 44 4-36 26 30 32-44-8 4 44-31-31-22 38-8-43-42 14 24-37-40-18 43-10L36 18l39 22z"/>' +
            '<circle class="hotp-burst-i" cx="100" cy="98" r="54"/><text class="hotp-burst-t" x="100" y="111">BOOM!</text>', null, '0 0 200 200');
          const boomEl = h('div', { class: 'hotp-boom', role: 'alert' }, h('div', { class: 'hotp-bits' }, Array.from({ length: 12 }, () => h('i'))), burst, boomWho, boomSub);
          const ov = h('div', { class: 'hotp-play', role: 'dialog', 'aria-label': T('Hot Potato', 'Hete Aardappel') },
            h('div', { class: 'hotp-top' },
              h('button', { class: 'btn ghost hotp-x', type: 'button', 'aria-label': T('Stop round', 'Ronde stoppen'), title: T('Stop round', 'Ronde stoppen'), onclick: abort }, ico('x')),
              h('div', { class: 'hotp-rnd' }, T('Round ', 'Ronde ') + (st.round + 1) + (livesMode ? '' : ' / ' + ROUNDS)),
              h('button', { class: 'btn ghost sm', type: 'button', onclick: swap }, ico('restart'), T('Other card', 'Andere kaart'))),
            chal, h('div', { class: 'hotp-mid' }, pot, holderEl, nextEl), passBtn, boomEl);
          root.appendChild(ov);
          if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
          wake(true);
          showCard(false);
          showHolder(false);
          setStage(0);
          // a match being struck: the fuse is lit
          App.tone(300, 0.18, 'sawtooth', 0.03);
          ctx.vibrate(20);
          live = { pass, abort, vis, kill };
          timer = setTimeout(tick, 450);

          function showCard(anim) {
            const [small, big] = cardText(card);
            chalSmall.textContent = small;
            chalBig.textContent = big;
            if (anim) { chal.classList.remove('swap'); void chal.offsetWidth; chal.classList.add('swap'); }
          }
          function showHolder(anim) {
            const p = players[holder], n = players[nextAlive(holder)];
            holderEl.replaceChildren(App.profile.avatar(p.avatar, 30), h('span', { class: 'n' }, p.name));
            nextEl.textContent = T('then ', 'daarna ') + nm(n);
            passSub.textContent = T('…and hand it to ', '…en geef hem aan ') + n.name;
            if (anim) { holderEl.classList.remove('pop'); void holderEl.offsetWidth; holderEl.classList.add('pop'); }
          }
          function setStage(s) {
            if (s === stage) return;
            stage = s;
            ov.dataset.heat = String(s);
          }
          function elapsed() { return (pausedAt || performance.now()) - start; }
          /** The fuse: ticks faster as it burns down, and blows exactly at the hidden time. */
          function tick() {
            timer = null;
            if (phase !== 'play' || pausedAt) return;
            const el = elapsed(), fuse = fuseMs();
            if (el >= fuse) return boom();
            const f = el / fuse;
            setStage(f < 0.35 ? 0 : f < 0.6 ? 1 : f < 0.8 ? 2 : f < 0.92 ? 3 : 4);
            tickN++;
            App.tone(tickN % 2 ? 1250 + stage * 60 : 940 + stage * 40, 0.03, 'square', 0.016 + stage * 0.005);
            const iv = 680 - 540 * Math.pow(f, 1.15);
            timer = setTimeout(tick, Math.max(30, Math.min(iv, fuse - el)));
          }
          function pass() {
            if (phase !== 'play') return;
            const now = performance.now();
            if (now - lastPass < ctx.tune('guard') * 1000) return; // a double tap passes once, not past the next player
            lastPass = now;
            st.hold[holder] += now - heldSince;
            heldSince = now;
            holder = nextAlive(holder);
            passes++;
            App.tone(520 + stage * 70, 0.06, 'triangle', 0.05);
            ctx.vibrate(12);
            pot.classList.remove('toss'); void pot.offsetWidth; pot.classList.add('toss');
            showHolder(true);
          }
          function swap() {
            if (phase !== 'play') return;
            card = nextCard();
            ctx.sfx.soft();
            showCard(true);
          }
          function vis() {
            if (phase !== 'play') return;
            const now = performance.now();
            if (document.hidden) { if (!pausedAt) { pausedAt = now; clearTimeout(timer); timer = null; } }
            else if (pausedAt) { start += now - pausedAt; heldSince += now - pausedAt; pausedAt = 0; tick(); }
          }
          function kill() {
            phase = 'over';
            clearTimeout(timer); clearTimeout(closeT);
            ov.remove();
            if (live && live.kill === kill) live = null;
          }
          function abort() {
            if (phase !== 'play') return;
            kill();
            wake(false);
            between(lastRes);
          }
          function boom() {
            phase = 'boom';
            clearTimeout(timer);
            const now = performance.now();
            st.hold[holder] += now - heldSince;
            const secs = Math.round(elapsed() / 1000);
            const who = holder;
            st.round++;
            st.booms[who]++;
            st.maxPasses = Math.max(st.maxPasses, passes);
            st.longest = Math.max(st.longest, secs);
            let out = false;
            if (livesMode) {
              st.lives[who]--;
              if (st.lives[who] <= 0) { out = true; st.out.push(who); st.outRound[who] = st.round; }
            }
            st.starter = alive(who) ? who : nextAlive(who);
            const p = players[who];
            boomWho.textContent = nm(p);
            boomSub.textContent = out ? T('is out!', 'ligt eruit!')
              : livesMode ? T(st.lives[who] + (st.lives[who] === 1 ? ' life left' : ' lives left'), 'nog ' + st.lives[who] + (st.lives[who] === 1 ? ' leven' : ' levens'))
                : T('got burned!', 'heeft zich gebrand!');
            ov.classList.add('boom');
            passBtn.disabled = true;
            // the bang: low layered tones
            App.tone(120, 0.7, 'sawtooth', 0.12);
            App.tone(70, 0.9, 'square', 0.08);
            setTimeout(() => App.tone(48, 0.8, 'triangle', 0.14), 60);
            ctx.vibrate([260, 80, 380]);
            closeT = setTimeout(() => {
              kill();
              wake(false);
              between({ who, out, passes, secs });
            }, ctx.tune('boom') * 1000);
          }
        }

        function end() {
          if (live) live.kill();
          wake(false);
          let order;
          if (livesMode) {
            order = idx.filter(alive).sort((a, b) => st.lives[b] - st.lives[a] || st.hold[a] - st.hold[b] || a - b).concat(st.out.slice().reverse());
          } else {
            order = idx.slice().sort((a, b) => st.booms[a] - st.booms[b] || st.hold[a] - st.hold[b] || a - b);
          }
          const w = order[0];
          const points = livesMode ? st.lives.slice() : st.booms.map((b) => st.round - b);
          const flawless = st.round > 0 && st.booms[w] === 0;
          const secs = (i) => (st.hold[i] / 1000).toFixed(1);
          ctx.finish({
            win: true, winner: w, ranking: order, points,
            data: { n: N, maxPasses: st.maxPasses, flawless, longest: st.longest, level: LEVEL, rounds: st.round },
            title: T(players[w].name + ' wins', players[w].name + ' wint'),
            text: livesMode
              ? T('Last one standing after ' + st.round + (st.round === 1 ? ' round' : ' rounds') + '.', 'Als laatste over na ' + st.round + (st.round === 1 ? ' ronde' : ' rondes') + '.')
              : T('Fewest explosions after ' + st.round + (st.round === 1 ? ' round' : ' rounds') + '.', 'De minste ontploffingen na ' + st.round + (st.round === 1 ? ' ronde' : ' rondes') + '.'),
            stats: order.map((i) => [nm(players[i]), livesMode
              ? (alive(i) ? '♥'.repeat(st.lives[i]) : T('out in round ' + st.outRound[i], 'af in ronde ' + st.outRound[i]))
              : T(st.booms[i] + ' 💥 · held ' + secs(i) + ' s', st.booms[i] + ' 💥 · ' + secs(i).replace('.', ',') + ' s vast')]),
          });
        }
        between(null);
      }

      setup();
    },
  });
})(window.App);
