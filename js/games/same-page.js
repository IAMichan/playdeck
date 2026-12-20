/* Same Page: a pass-the-phone party game for 2 to 12 players around one device, about reading each other's minds.
   - Every turn one player is the clue giver. Only they see where a hidden target sits on a scale between two
     opposites (Cold ↔ Hot, Overrated ↔ Underrated). They give one clue out loud (or type it) that points at that spot.
   - The others drag a pointer on the scale to where they think the target is. Then the cover lifts: the closer, the
     more points (4, 3 or 2, nothing outside the target).
   - Together: everyone plays as one group against the scale and tries to get as many points as possible.
     Teams: two teams take turns; after a guess the other team says whether the target lies left or right of the
     pointer, for a bonus point (not when the guessing team hit the middle).
   - Players come from 'Play together' (ctx.players) or the game's own name entry, remembered with ctx.setting.
   - Cards (the two opposites) are per language, in two kinds: easy (things you can see and touch) and tricky
     (opinions and taste). No repeats while the app is open. */
(function (App) {
  'use strict';
  const T = App.T;
  const L = (s) => s.trim().split(/\s*;\s*/).filter(Boolean).map((p) => p.split(/\s*\|\s*/));

  /* ---------- cards: two opposites each, per language ---------- */
  const CARDS = {
    en: {
      easy: L(`Cold|Hot; Small|Big; Slow|Fast; Quiet|Loud; Cheap|Expensive; Soft|Hard; Light|Heavy; Short|Long; Young|Old;
        Dry|Wet; Easy|Difficult; Boring|Exciting; Weak|Strong; Sad|Happy; Safe|Dangerous; Unhealthy|Healthy; Sweet|Sour;
        Calm|Wild; Clean|Dirty; Smooth|Rough; Dark|Bright; Rare|Common; Tiny animal|Huge animal; Smells bad|Smells good;
        Useless|Useful; Indoors|Outdoors; Breakfast food|Dinner food; Summer thing|Winter thing; For kids|For grown-ups;
        Ancient|Modern; Natural|Man-made; Bad pet|Good pet; Bad superpower|Great superpower; Terrible gift|Great gift;
        Bad pizza topping|Great pizza topping; Scary|Cute; Mild|Spicy; Fragile|Unbreakable; Countryside|City;
        Snack|Full meal; Easy to spell|Hard to spell; Unknown|Famous; Ordinary|Weird; Cheap to keep|Expensive to keep;
        Sleepy|Wide awake; Flat|Bumpy; Slippery|Sticky; Shallow|Deep; Low|High; Empty|Full; Thin|Thick; Near|Far away;
        Quick to make|Takes all day; Easy to carry|Impossible to carry; Silent animal|Noisy animal; Bad at sport|Great at sport;
        Tastes awful|Tastes amazing; Looks soft|Looks spiky; Water animal|Land animal; Bad smell in a car|Nice smell in a car;
        Easy to draw|Hard to draw; Easy to find|Hard to find; Lasts a second|Lasts forever; Cosy|Uncomfortable;
        Bad holiday|Dream holiday; Cheap sweet|Fancy dessert; Simple tool|Complicated machine; Slow animal|Fast animal;
        Happens daily|Happens once in a lifetime; Bad job for a robot|Great job for a robot; Easy to clean|Hard to clean;
        Worst chore|Best chore; Hated vegetable|Loved vegetable; Short film|Endless film; Lukewarm drink|Ice-cold drink;
        Rainy day activity|Sunny day activity; Small room|Huge hall; Mild weather|Extreme weather; Not scary|Terrifying;
        Cheap car|Dream car; Easy puzzle|Brain breaker; Bad hiding place|Perfect hiding place; Gross|Delicious`),
      hard: L(`Overrated|Underrated; Bad idea|Good idea; Harmless|Evil; Lazy|Hard-working; Normal|Weird; Bad film|Good film;
        Needs no skill|Needs a lot of skill; Uncool|Cool; Feels like work|Feels like fun; Forgettable|Unforgettable;
        Mainstream|Niche; Tacky|Classy; Not art|Art; Not a sport|A real sport; Not a sandwich|A sandwich; Villain|Hero;
        Underpaid job|Overpaid job; Guilty pleasure|Proud pleasure; Bad habit|Good habit; Waste of time|Time well spent;
        Old-fashioned|Trendy; Useless invention|Life-changing invention; Alone activity|Party activity; Unethical|Ethical;
        Fake|Real; Unromantic|Romantic; Low-maintenance|High-maintenance; Pointless|Meaningful; Hated|Loved; Basic|Fancy;
        Funny|Serious; Small crime|Serious crime; Better hot|Better cold; Simple|Complicated; Predictable|Surprising;
        Childish|Grown-up; Normal pet|Strange pet; Peaceful|Chaotic; Nostalgic|Futuristic; Bad first date|Great first date;
        Bad team player|Great team player; Easy to forgive|Unforgivable; Polite|Rude; Introvert|Extrovert; Risky|Safe bet;
        Bad advice|Good advice; Rough start to the day|Perfect start to the day; Cheap thrill|Priceless moment;
        Worth the hype|Not worth the hype; Normal at work|Weird at work; Fine to say at dinner|Not fine to say at dinner;
        Dull hobby|Exciting hobby; Easy to explain|Impossible to explain; Overpriced|Bargain; Lucky|Unlucky;
        Bad song for a wedding|Perfect song for a wedding; Bad name for a dog|Great name for a dog; Mild opinion|Hot take;
        Embarrassing|Impressive; Unhealthy but worth it|Healthy but awful; Quick fix|Long-term plan; Rule follower|Rule breaker;
        Cringe|Iconic; Bad smell|Comforting smell; Useless skill|Useful skill; Underdog|Favourite; Old news|Breaking news;
        Fine to be late|Never be late; Small talk|Deep talk; Kids' film|Film for grown-ups; Cat person|Dog person;
        Morning person|Night owl; Best before you are 20|Best after you are 60; Should be illegal|Should be compulsory;
        Hard to admit|Easy to admit; Sounds fake but is real|Sounds real but is fake; Plain|Over the top`),
    },
    nl: {
      easy: L(`Koud|Heet; Klein|Groot; Langzaam|Snel; Stil|Luid; Goedkoop|Duur; Zacht|Hard; Licht|Zwaar; Kort|Lang; Jong|Oud;
        Droog|Nat; Makkelijk|Moeilijk; Saai|Spannend; Zwak|Sterk; Verdrietig|Blij; Veilig|Gevaarlijk; Ongezond|Gezond;
        Zoet|Zuur; Rustig|Wild; Schoon|Vies; Glad|Ruw; Donker|Fel; Zeldzaam|Gewoon; Klein dier|Enorm dier;
        Stinkt|Ruikt lekker; Nutteloos|Nuttig; Binnen|Buiten; Ontbijt|Avondeten; Iets voor de zomer|Iets voor de winter;
        Voor kinderen|Voor volwassenen; Eeuwenoud|Modern; Natuurlijk|Door mensen gemaakt; Slecht huisdier|Goed huisdier;
        Slechte superkracht|Geweldige superkracht; Waardeloos cadeau|Super cadeau; Vieze pizzatopping|Heerlijke pizzatopping;
        Eng|Schattig; Mild|Pittig; Breekbaar|Onverwoestbaar; Platteland|Stad; Tussendoortje|Volledige maaltijd;
        Makkelijk te spellen|Moeilijk te spellen; Onbekend|Wereldberoemd; Gewoon|Raar; Goedkoop om te houden|Duur om te houden;
        Slaperig|Klaarwakker; Plat|Hobbelig; Glibberig|Plakkerig; Ondiep|Diep; Laag|Hoog; Leeg|Vol; Dun|Dik; Dichtbij|Ver weg;
        Snel klaar|Duurt de hele dag; Makkelijk te dragen|Niet te tillen; Stil dier|Luidruchtig dier; Slecht in sport|Topsporter;
        Smaakt vreselijk|Smaakt geweldig; Ziet er zacht uit|Ziet er stekelig uit; Waterdier|Landdier;
        Vieze geur in de auto|Lekkere geur in de auto; Makkelijk te tekenen|Moeilijk te tekenen; Makkelijk te vinden|Moeilijk te vinden;
        Duurt een tel|Duurt eeuwig; Knus|Ongemakkelijk; Rampvakantie|Droomvakantie; Goedkoop snoepje|Chic toetje;
        Simpel gereedschap|Ingewikkelde machine; Traag dier|Snel dier; Gebeurt elke dag|Gebeurt één keer in je leven;
        Slecht werk voor een robot|Perfect werk voor een robot; Makkelijk schoon te maken|Moeilijk schoon te maken;
        Ergste klusje|Leukste klusje; Gehate groente|Geliefde groente; Korte film|Eindeloze film; Lauw drankje|IJskoud drankje;
        Iets voor een regendag|Iets voor een zonnige dag; Klein kamertje|Enorme zaal; Mild weer|Extreem weer; Niet eng|Doodeng;
        Goedkope auto|Droomauto; Makkelijke puzzel|Breinbreker; Slechte verstopplek|Perfecte verstopplek; Smerig|Verrukkelijk`),
      hard: L(`Overschat|Onderschat; Slecht idee|Goed idee; Onschuldig|Slecht; Lui|Hardwerkend; Normaal|Vreemd; Slechte film|Goede film;
        Kan iedereen|Vraagt veel talent; Stom|Cool; Voelt als werk|Voelt als plezier; Snel vergeten|Onvergetelijk;
        Voor iedereen|Voor kenners; Kitsch|Stijlvol; Geen kunst|Kunst; Geen sport|Echte sport; Geen tosti|Een tosti;
        Schurk|Held; Onderbetaald beroep|Overbetaald beroep; Stiekem genieten|Trots op genieten; Slechte gewoonte|Goede gewoonte;
        Tijdverspilling|Goed besteed; Ouderwets|Hip; Nutteloze uitvinding|Uitvinding die alles veranderde;
        Doe je alleen|Doe je op een feestje; Onfatsoenlijk|Netjes; Nep|Echt; Onromantisch|Romantisch;
        Weinig onderhoud|Veel onderhoud; Zinloos|Betekenisvol; Gehaat|Geliefd; Simpel|Chique; Grappig|Serieus;
        Kleine overtreding|Zwaar misdrijf; Lekkerder warm|Lekkerder koud; Eenvoudig|Ingewikkeld; Voorspelbaar|Verrassend;
        Kinderachtig|Volwassen; Normaal huisdier|Vreemd huisdier; Vredig|Chaotisch; Nostalgisch|Futuristisch;
        Slechte eerste date|Perfecte eerste date; Slechte teamspeler|Geweldige teamspeler; Makkelijk te vergeven|Onvergeeflijk;
        Beleefd|Onbeleefd; Introvert|Extravert; Riskant|Veilige keuze; Slecht advies|Goed advies;
        Slecht begin van de dag|Perfect begin van de dag; Goedkope kick|Onbetaalbaar moment; De hype waard|De hype niet waard;
        Normaal op je werk|Raar op je werk; Mag je zeggen aan tafel|Kun je niet zeggen aan tafel; Saaie hobby|Spannende hobby;
        Makkelijk uit te leggen|Niet uit te leggen; Te duur|Koopje; Geluk|Pech; Slecht trouwliedje|Perfect trouwliedje;
        Slechte hondennaam|Geweldige hondennaam; Lauwe mening|Stellige mening; Gênant|Indrukwekkend;
        Ongezond maar heerlijk|Gezond maar vies; Snelle oplossing|Plan voor de lange termijn; Houdt zich aan regels|Lapt regels aan z'n laars;
        Tenenkrommend|Legendarisch; Vieze geur|Vertrouwde geur; Nutteloze vaardigheid|Handige vaardigheid; Underdog|Favoriet;
        Oud nieuws|Breaking news; Te laat mag|Nooit te laat; Koetjes en kalfjes|Diep gesprek; Kinderfilm|Film voor volwassenen;
        Kattenmens|Hondenmens; Ochtendmens|Avondmens; Leukst voor je 20e|Leukst na je 60e; Zou verboden moeten zijn|Zou verplicht moeten zijn;
        Moeilijk toe te geven|Makkelijk toe te geven; Klinkt nep maar is echt|Klinkt echt maar is nep; Sober|Overdreven`),
    },
  };
  const cardsFor = (kind) => {
    const set = CARDS[App.lang === 'nl' ? 'nl' : 'en'];
    return kind === 'mix' ? set.easy.concat(set.hard) : set[kind] || set.easy;
  };
  /* Cards already shown while the app is open, so the next game doesn't repeat them. */
  const recent = new Set();

  const MODES = [['coop', T('Together', 'Samen')], ['teams', T('Two teams', 'Twee teams')]];
  const LENGTHS = [['short', T('Short', 'Kort')], ['normal', T('Normal', 'Normaal')], ['long', T('Long', 'Lang')]];
  const TURNS = { coop: { short: 6, normal: 10, long: 14 }, teams: { short: 3, normal: 5, long: 7 } }; // teams: turns per team
  const KINDS = [['easy', T('Easy', 'Makkelijk')], ['hard', T('Tricky', 'Lastig')], ['mix', T('Mixed', 'Gemengd')]];
  const AV = ['🦊', '🐻', '🐰', '🐼', '🐸', '🐯', '🐨', '🐵', '🐷', '🐙', '🦄', '🐧'];
  const TEAM = [{ emoji: '☀️', name: T('Team Sun', 'Team Zon') }, { emoji: '🌙', name: T('Team Moon', 'Team Maan') }];
  const MAXP = 12;
  // half-widths of the scoring bands on a 0–100 scale (times the Sandbox value 'zone'): 4 in the middle, then 3, then 2
  const BANDS = [[2.5, 4], [7.5, 3], [12.5, 2]];

  const ICON = '<rect x="2.5" y="9" width="19" height="6.5" rx="3.25"/><path d="M14.5 5.5v13.5"/><path d="M12.5 4.5h4"/>';
  const ART = '<rect x="1" y="1" width="46" height="46" rx="11" fill="#4E9F5E" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/>' +
    '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)" stroke="none"/>' +
    '<ellipse cx="24" cy="40.5" rx="16" ry="2.6" fill="rgba(35,31,42,.24)" stroke="none"/>' +
    // the plate with its thickness edge
    '<rect x="5" y="17" width="38" height="20" rx="6" fill="#C9B994" stroke="#231F2A" stroke-width="2"/>' +
    '<rect x="5" y="14" width="38" height="20" rx="6" fill="#FBF6EA" stroke="#231F2A" stroke-width="2"/>' +
    // the scale: blue to orange, with the target bands in the middle
    '<rect x="9" y="20" width="30" height="8" rx="4" fill="#8CC8F0" stroke="none"/>' +
    '<path d="M24 20h11a4 4 0 0 1 4 4 4 4 0 0 1-4 4H24z" fill="#EE8E33" stroke="none"/>' +
    '<rect x="20" y="20" width="12" height="8" fill="#F2C641" stroke="none"/>' +
    '<rect x="23.5" y="20" width="5" height="8" fill="#D6453D" stroke="none"/>' +
    '<rect x="9" y="20" width="30" height="8" rx="4" fill="none" stroke="#231F2A" stroke-width="2"/>' +
    // the pointer
    '<path d="M26 9.5v22" stroke="#231F2A" stroke-width="2.6" stroke-linecap="round"/>' +
    '<path d="M21.5 5.5h9l-4.5 5.5z" fill="#3A78C9" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/>' +
    '<path d="M8.5 17h6" stroke="#fff" stroke-width="1.8" stroke-linecap="round" opacity=".9"/>';

  const css = `
  .smp { width: min(100%, 560px); display: flex; flex-direction: column; gap: 14px; align-items: stretch; }
  .smp-card { box-sizing: border-box; border: 1px solid var(--line); border-radius: var(--r); background: var(--surface); padding: 18px; display: flex; flex-direction: column; gap: 12px; align-items: center; text-align: center; }
  .smp-card h3 { margin: 0; font-size: 21px; letter-spacing: -.02em; }
  .smp-card p { margin: 0; color: var(--muted); font-size: 14px; }
  .smp-card .btn.block { width: 100%; }
  .smp-hero { width: 96px; height: 96px; }
  .smp-count { display: flex; align-items: center; justify-content: center; gap: 16px; }
  .smp-count b { font-size: 18px; min-width: 6.5em; }
  .smp-round { width: 52px; height: 52px; padding: 0; border-radius: 50%; font-size: 26px; font-weight: 700; line-height: 1; }
  .smp-names { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 8px; width: 100%; }
  .smp-names li { display: flex; align-items: center; gap: 6px; min-width: 0; }
  .smp-names .input { flex: 1; min-width: 0; height: 46px; font-size: 16px; }
  .smp-av { font-size: 22px; line-height: 1; flex: none; }
  .smp-profiles { align-self: center; }
  .smp-tag { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: .05em; color: var(--muted); }
  .smp-secret { border: 2px dashed var(--warn); background: var(--surface-2); }
  .smp-giver { display: flex; align-items: center; justify-content: center; gap: 8px; font-size: clamp(22px, 7vw, 30px); font-weight: 800; letter-spacing: -.02em; max-width: 100%; }
  .smp-giver .n { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .smp-end { align-self: center; }

  /* the score between turns */
  .smp-score { display: flex; gap: 10px; width: 100%; }
  .smp-team { flex: 1; min-width: 0; border: 1px solid var(--line); border-radius: var(--r-sm); padding: 8px 10px; display: flex; flex-direction: column; gap: 2px; align-items: center; }
  .smp-team.on { border-color: var(--accent); background: var(--accent-soft); }
  .smp-team .n { font-weight: 700; font-size: 14px; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .smp-team .s { font-size: 28px; font-weight: 800; font-variant-numeric: tabular-nums; line-height: 1.1; }
  .smp-team small { color: var(--muted); font-size: 12px; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .smp-pips { display: flex; gap: 4px; flex-wrap: wrap; justify-content: center; }
  .smp-pips i { width: 22px; height: 22px; border-radius: 6px; border: 1.5px solid var(--line-2); font-style: normal; font-size: 12px; font-weight: 800; display: grid; place-items: center; color: var(--muted); }
  .smp-pips i.p4 { background: var(--p-red); border-color: var(--ill-ink); color: var(--p-cream); }
  .smp-pips i.p3 { background: var(--p-orange); border-color: var(--ill-ink); color: var(--ill-ink); }
  .smp-pips i.p2 { background: var(--p-yellow); border-color: var(--ill-ink); color: var(--ill-ink); }
  .smp-pips i.p0 { background: var(--surface-3); }

  /* the card: two opposites */
  .smp-ends { display: flex; align-items: stretch; gap: 8px; width: 100%; }
  .smp-end-l, .smp-end-r { flex: 1; min-width: 0; border: 2px solid var(--ill-ink); border-radius: var(--r-sm); padding: 8px 10px; font-weight: 800; font-size: clamp(16px, 4.8vw, 22px); line-height: 1.15; letter-spacing: -.01em; overflow-wrap: anywhere; display: flex; align-items: center; color: var(--ill-ink); }
  .smp-end-l { background: var(--p-blue); justify-content: flex-start; text-align: left; }
  .smp-end-r { background: var(--p-orange); justify-content: flex-end; text-align: right; }
  .smp-vs { align-self: center; font-size: 20px; color: var(--muted); flex: none; }
  .smp-ends.swap { animation: smp-flip .35s ease-out; }

  /* the scale */
  .smp-meter { position: relative; width: 100%; height: 76px; margin: 22px 0 6px; touch-action: none; user-select: none; -webkit-user-select: none; cursor: pointer; border-radius: 16px; }
  .smp-meter:focus-visible { outline: 3px solid var(--ink); outline-offset: 6px; }
  .smp-track { position: absolute; inset: 0; border: 2px solid var(--ill-ink); border-radius: 16px; overflow: hidden; background: linear-gradient(90deg, var(--p-blue), var(--p-cream) 50%, var(--p-orange)); }
  .smp-ticks { position: absolute; inset: 0; background: repeating-linear-gradient(90deg, transparent 0 calc(10% - 1px), rgba(35,31,42,.18) calc(10% - 1px) 10%); pointer-events: none; }
  .smp-zone { position: absolute; top: 0; bottom: 0; display: flex; transform: translateX(-50%); }
  .smp-zone span { display: grid; place-items: center; font-weight: 900; font-size: 15px; color: var(--ill-ink); border-left: 1.5px solid var(--ill-ink); }
  .smp-zone span:first-child { border-left: 0; }
  .smp-zone .z2 { background: var(--p-yellow); }
  .smp-zone .z3 { background: var(--p-orange); }
  .smp-zone .z4 { background: var(--p-red); color: var(--p-cream); }
  .smp-cover { position: absolute; inset: 0; background: repeating-linear-gradient(135deg, var(--p-navy) 0 14px, var(--p-purple) 14px 28px); border-right: 2px solid var(--ill-ink); display: grid; place-items: center; color: var(--p-cream); font-weight: 800; font-size: 14px; letter-spacing: .04em; text-transform: uppercase; transform-origin: left center; transition: transform var(--smp-rev, 1.1s) cubic-bezier(.6, 0, .2, 1); }
  .smp-cover.open { transform: scaleX(0); }
  .smp-needle { position: absolute; top: -18px; bottom: -8px; width: 0; transform: translateX(-50%); pointer-events: none; z-index: 2; }
  .smp-needle::before { content: ''; position: absolute; left: -2px; top: 12px; bottom: 0; width: 4px; border-radius: 2px; background: var(--ill-ink); }
  .smp-needle::after { content: ''; position: absolute; left: -14px; top: -4px; width: 28px; height: 22px; background: var(--p-teal); border: 2px solid var(--ill-ink); border-radius: 8px 8px 14px 14px; box-sizing: border-box; }
  .smp-meter.drag .smp-needle::after { transform: scale(1.12); }
  .smp-hint-row { display: flex; justify-content: space-between; width: 100%; font-size: 12px; color: var(--muted); }
  .smp-clue-in { width: 100%; height: 48px; font-size: 18px; text-align: center; }
  .smp-clue { font-size: clamp(26px, 8vw, 40px); font-weight: 900; letter-spacing: -.02em; line-height: 1.1; overflow-wrap: anywhere; color: var(--ink); }
  .smp-sides { display: flex; gap: 10px; width: 100%; }
  .smp-sides .btn { flex: 1; min-height: 64px; font-size: 18px; }
  .smp-pts { font-size: 56px; font-weight: 900; line-height: 1; letter-spacing: -.03em; }
  .smp-res.hit4 .smp-pts { color: var(--bad); animation: smp-pop .5s ease-out both; }
  .smp-board { list-style: none; margin: 0; padding: 0; width: 100%; display: flex; flex-direction: column; gap: 6px; text-align: left; }
  .smp-board li { display: flex; gap: 10px; align-items: center; padding: 6px 10px; border: 1px solid var(--line); border-radius: var(--r-sm); font-size: 14px; }
  .smp-board li .n { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

  @keyframes smp-flip { 0% { transform: rotateX(80deg); opacity: .2; } 100% { transform: none; opacity: 1; } }
  @keyframes smp-pop { 0% { transform: scale(.3); opacity: 0; } 70% { transform: scale(1.15); opacity: 1; } 100% { transform: scale(1); } }
  @media (prefers-reduced-motion: reduce) {
    .smp-cover { transition: none; }
    .smp-ends.swap, .smp-res.hit4 .smp-pts { animation: none; }
  }`;

  App.register({
    id: 'same-page',
    name: T('Same Page', 'Op één lijn'),
    cat: 'words',
    by: 'IAMichan',
    added: '2026-12-16',
    desc: T('One clue, one scale between two opposites: can your group find the hidden spot the clue giver has in mind?', 'Eén hint, één schaal tussen twee uitersten: vindt de groep de geheime plek die de hintgever in gedachten heeft?'),
    tags: 'party group spectrum scale opposites clue guess mind reading teams cooperative feest groep schaal uitersten hint raden gedachten lezen teams samenwerken familie wavelength golflengte',
    badge: T('New', 'Nieuw'),
    icon: ICON,
    art: ART,
    players: { min: 2, max: MAXP },
    tune: [
      { key: 'zone', name: T('Target width', 'Breedte van het doel'), desc: T('Wider bands are easier to hit.', 'Bredere vakken zijn makkelijker te raken.'), min: 0.6, max: 1.6, step: 0.05, def: 1, fmt: (v) => `${Math.round(v * 100)}%` },
      { key: 'swaps', name: T('Other cards per turn', 'Andere kaarten per beurt'), desc: T('How often the clue giver may pick another card.', 'Hoe vaak de hintgever een andere kaart mag kiezen.'), min: 0, max: 5, step: 1, def: 2 },
      { key: 'reveal', name: T('Reveal time', 'Duur van de onthulling'), desc: T('How long the cover takes to slide away.', 'Hoe lang de klep erover doet om weg te schuiven.'), min: 0.3, max: 2.5, step: 0.1, def: 1.1, feel: true, fmt: (v) => `${v.toFixed(1)} s` },
    ],
    setup: true,
    online: false,
    async: false,
    surprise: false, // needs a group: not for 'Surprise me'
    controls: [
      { keys: ['Left', 'Right'], pad: 'dpad', touch: T('Drag the pointer', 'Sleep de wijzer'), do: T('Move the pointer', 'Wijzer verschuiven') },
      { keys: ['Shift+Left', 'Shift+Right'], do: T('Move the pointer in big steps', 'Wijzer met grote stappen verschuiven') },
      { keys: 'Enter', pad: 'A', touch: T('Tap Lock in', 'Tik op Vastzetten'), do: T('Lock in the guess', 'Gok vastzetten') },
    ],
    help: T(`<p>A party game for 2 to 12 players and one phone, about thinking alike.</p>
      <ul><li>Every turn shows a <b>card with two opposites</b>, for example <i>Cold</i> and <i>Hot</i>, at the two ends of a scale.</li>
      <li>Only the <b>clue giver</b> sees where the hidden target sits on that scale. They give <b>one clue</b> that points at that spot: for a target close to Hot, maybe <i>soup</i>; right in the middle, maybe <i>a bath</i>. Say it out loud or type it.</li>
      <li>The others talk it over and drag the <b>pointer</b> to where they think the target is. Then lock it in and watch the cover slide away.</li>
      <li>Right in the middle scores <b>4</b>, next to it <b>3</b>, the edge of the target <b>2</b>. Outside the target: nothing.</li>
      <li><b>Together</b>: the whole group plays as one team and tries to score as much as possible. <b>Two teams</b>: the teams take turns. After a guess the other team says whether the target lies <b>left or right</b> of the pointer: right is a bonus point (not when the guessing team hit the middle).</li>
      <li>The clue giver may pick another card twice per turn. No numbers or pointing in your clue!</li></ul>`,
    `<p>Een feestspel voor 2 tot 12 spelers en één telefoon, over hetzelfde denken.</p>
      <ul><li>Elke beurt toont een <b>kaart met twee uitersten</b>, bijvoorbeeld <i>Koud</i> en <i>Heet</i>, aan de twee kanten van een schaal.</li>
      <li>Alleen de <b>hintgever</b> ziet waar het geheime doel op die schaal ligt. Die geeft <b>één hint</b> die naar die plek wijst: ligt het doel dicht bij Heet, dan misschien <i>soep</i>; precies in het midden misschien <i>een bad</i>. Zeg hem hardop of typ hem.</li>
      <li>De anderen overleggen en slepen de <b>wijzer</b> naar waar zij denken dat het doel ligt. Zet hem vast en kijk hoe de klep wegschuift.</li>
      <li>Precies in het midden levert <b>4</b> punten op, ernaast <b>3</b>, de rand van het doel <b>2</b>. Buiten het doel: niets.</li>
      <li><b>Samen</b>: de hele groep speelt als één team en probeert zoveel mogelijk punten te halen. <b>Twee teams</b>: de teams zijn om de beurt. Na een gok zegt het andere team of het doel <b>links of rechts</b> van de wijzer ligt: goed is een bonuspunt (niet als het radende team het midden raakte).</li>
      <li>De hintgever mag per beurt twee keer een andere kaart kiezen. Geen getallen of aanwijzen in je hint!</li></ul>`),
    achievements: [
      { id: 'mind', name: T('Mind Readers', 'Gedachtelezers'), desc: T('Hit the middle of the target three turns in a row.', 'Raak drie beurten op rij het midden van het doel.'), icon: 'star', test: (e) => e.data && e.data.streak >= 3 },
      { id: 'tune', name: T('Perfectly in Tune', 'Helemaal op één lijn'), desc: T('Score 80% of all points in a game Together of 10 turns or more.', 'Haal 80% van alle punten in een potje Samen van 10 beurten of meer.'), icon: 'trophy', test: (e) => e.data && e.data.mode === 'coop' && e.data.turns >= 10 && e.data.pct >= 80 },
      { id: 'sides', name: T('Side Bets', 'Slimme zijgok'), desc: T('Win 3 bonus points for left or right in one game.', 'Win 3 bonuspunten voor links of rechts in één potje.'), icon: 'bolt', test: (e) => e.data && e.data.bonus >= 3 },
      { id: 'crowd', name: T('Full House', 'Volle bak'), desc: T('Play Same Page with 8 or more players.', 'Speel Op één lijn met 8 of meer spelers.'), icon: 'users', test: (e) => e.data && e.data.n >= 8 },
    ],
    css,

    mount(root, ctx) {
      const { h } = ctx;
      const ico = (n) => App.icon(n);
      const app = h('div', { class: 'smp' });
      root.appendChild(app);
      const valid = (list, v, d) => (list.some((o) => o[0] === v) ? v : d);
      const labelOf = (list, v) => (list.find((o) => o[0] === v) || list[0])[1];
      const nm = (p) => p.name;
      const hero = () => App.svg(ART, 'smp-hero', '0 0 48 48');
      const opt = (k, list, d) => valid(list, ctx.setting(k, d), d);

      // the options; the setup wizard changes them, so they are read again when the game starts
      let MODE, LENGTH, KIND, all, deck = [];
      function readOptions() {
        MODE = valid(MODES, ctx.option('mode', 'coop'), 'coop');
        LENGTH = valid(LENGTHS, ctx.option('length', 'normal'), 'normal');
        KIND = valid(KINDS, ctx.option('kind', 'easy'), 'easy');
        all = cardsFor(KIND);
        deck = [];
      }
      readOptions();

      /* ---------- cards: shuffled with ctx.rng, no repeats ---------- */
      const keyOf = (c) => c[0] + '|' + c[1];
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

      /* ---------- screen awake while a game runs ---------- */
      let unhold = null;
      const wake = (on) => {
        if (on && !unhold) unhold = App.wake.hold();
        else if (!on && unhold) { unhold(); unhold = null; }
      };
      ctx.cleanup(() => wake(false));

      // the keyboard acts on whatever screen is showing: { move(d), confirm() } or null
      let keyAct = null;
      ctx.keys((e) => {
        if (!keyAct) return;
        const big = e.shiftKey ? 10 : 1;
        if (e.key === 'ArrowLeft' && keyAct.move) { e.preventDefault(); keyAct.move(-big); }
        else if (e.key === 'ArrowRight' && keyAct.move) { e.preventDefault(); keyAct.move(big); }
        else if (e.key === 'PageDown' && keyAct.move) { e.preventDefault(); keyAct.move(-10); }
        else if (e.key === 'PageUp' && keyAct.move) { e.preventDefault(); keyAct.move(10); }
        else if (e.key === 'Enter' && keyAct.confirm && !(e.target && e.target.closest && e.target.closest('button'))) { e.preventDefault(); keyAct.confirm(); }
      });

      /* ---------- the scale ---------- */
      const zoneW = () => ctx.tune('zone');
      /** Points for a guess g at target t (both 0–100). */
      function pointsFor(g, t) {
        const d = Math.abs(g - t), z = zoneW();
        for (const [w, p] of BANDS) if (d <= w * z + 1e-9) return p;
        return 0;
      }
      /** The scale. opts: { target, needle, cover: 'reveal' (a cover over the target that slides away), drag: fn(value) } */
      function meter(card, opts) {
        const track = h('div', { class: 'smp-track' });
        const el = h('div', { class: 'smp-meter' }, track);
        if (opts.target != null) {
          const z = zoneW();
          const w = BANDS[2][0] * 2 * z; // full width of the target in %
          const zone = h('div', { class: 'smp-zone', 'aria-hidden': 'true' },
            ...[2, 3, 4, 3, 2].map((p) => h('span', { class: 'z' + p }, String(p))));
          zone.style.left = opts.target + '%';
          zone.style.width = w + '%';
          // band widths: 2 and 3 are each one band (5 of the scale at 100%), the 4 in the middle as wide
          const parts = [BANDS[2][0] - BANDS[1][0], BANDS[1][0] - BANDS[0][0], BANDS[0][0] * 2, BANDS[1][0] - BANDS[0][0], BANDS[2][0] - BANDS[1][0]];
          [...zone.children].forEach((s, i) => { s.style.width = (parts[i] / (BANDS[2][0] * 2)) * 100 + '%'; });
          track.append(zone);
        }
        track.append(h('div', { class: 'smp-ticks' }));
        let cover = null;
        if (opts.cover === 'reveal') {
          cover = h('div', { class: 'smp-cover', 'aria-hidden': 'true' }, T('Hidden', 'Verborgen'));
          cover.style.setProperty('--smp-rev', ctx.tune('reveal') + 's');
          track.append(cover);
        }
        let needle = null, value = opts.needle;
        if (value != null) {
          needle = h('div', { class: 'smp-needle', 'aria-hidden': 'true' });
          needle.style.left = value + '%';
          el.append(needle);
        }
        const set = (v) => {
          value = Math.max(0, Math.min(100, Math.round(v)));
          if (needle) needle.style.left = value + '%';
          el.setAttribute('aria-valuenow', String(value));
          el.setAttribute('aria-valuetext', valueText(card, value));
          if (opts.drag) opts.drag(value);
        };
        if (opts.drag) {
          el.setAttribute('role', 'slider');
          el.setAttribute('tabindex', '0');
          el.setAttribute('aria-label', T('Pointer between ', 'Wijzer tussen ') + card[0] + T(' and ', ' en ') + card[1]);
          el.setAttribute('aria-valuemin', '0');
          el.setAttribute('aria-valuemax', '100');
          const fromX = (x) => { const r = el.getBoundingClientRect(); return ((x - r.left) / r.width) * 100; };
          let dragging = false, lastTick = -1;
          const tick = () => { const s = Math.round(value / 5); if (s !== lastTick) { lastTick = s; App.tone(500 + value * 4, 0.02, 'triangle', 0.02); } };
          ctx.on(el, 'pointerdown', (e) => { dragging = true; el.classList.add('drag'); try { el.setPointerCapture(e.pointerId); } catch {} set(fromX(e.clientX)); tick(); e.preventDefault(); });
          ctx.on(el, 'pointermove', (e) => { if (dragging) { set(fromX(e.clientX)); tick(); } });
          const up = () => { dragging = false; el.classList.remove('drag'); };
          ctx.on(el, 'pointerup', up);
          ctx.on(el, 'pointercancel', up);
          set(value);
        }
        return { el, cover, set, get: () => value };
      }
      const valueText = (card, v) => (v < 45 ? T(`${50 - v} towards ${card[0]}`, `${50 - v} richting ${card[0]}`)
        : v > 55 ? T(`${v - 50} towards ${card[1]}`, `${v - 50} richting ${card[1]}`) : T('In the middle', 'In het midden'));
      function ends(card) {
        return h('div', { class: 'smp-ends' },
          h('div', { class: 'smp-end-l' }, '◀ ' + card[0]),
          h('div', { class: 'smp-vs', 'aria-hidden': 'true' }, '↔'),
          h('div', { class: 'smp-end-r' }, card[1] + ' ▶'));
      }

      /* ---------- setup: a wizard (players, how to play, length, cards), then an overview with Start ---------- */
      const MODE_INFO = {
        coop: T('Everyone plays together against the scale. Great with 2 or 3 players, and with kids.', 'Iedereen speelt samen tegen de schaal. Leuk met 2 of 3 spelers, en met kinderen.'),
        teams: T('Two teams take turns and can win bonus points on each other’s turns. From 4 players.', 'Twee teams zijn om de beurt en kunnen bonuspunten pakken bij de ander. Vanaf 4 spelers.'),
      };
      const LENGTH_INFO = (mode, v) => (mode === 'teams'
        ? T(`${TURNS.teams[v]} turns per team`, `${TURNS.teams[v]} beurten per team`)
        : T(`${TURNS.coop[v]} turns`, `${TURNS.coop[v]} beurten`));
      const KIND_INFO = {
        easy: T('Things you can see and feel: Cold ↔ Hot, Small ↔ Big.', 'Dingen die je ziet en voelt: Koud ↔ Heet, Klein ↔ Groot.'),
        hard: T('Opinion and taste: Overrated ↔ Underrated. Sparks discussions!', 'Mening en smaak: Overschat ↔ Onderschat. Geeft discussie!'),
        mix: T('A bit of both.', 'Van allebei wat.'),
      };
      /** Splits the players over two teams in turn: 1st, 3rd … in Sun, 2nd, 4th … in Moon. */
      const split = (n) => [0, 1].map((t) => Array.from({ length: n }, (_, i) => i).filter((i) => i % 2 === t));

      function setup() {
        keyAct = null;
        app.textContent = '';
        const given = ctx.players && ctx.players.length >= 2 ? ctx.players.slice(0, MAXP).map((p) => ({ name: p.name, avatar: p.avatar || '' })) : null;
        const def = (i) => T('Player ', 'Speler ') + (i + 1);
        const saved = ctx.setting('names', []);
        const names = Array.isArray(saved) ? saved.slice(0, MAXP).map((s) => (typeof s === 'string' ? s : '')) : [];
        let count = Math.max(2, Math.min(MAXP, +ctx.setting('count', 4) || 4));
        const circle = () => given || Array.from({ length: count }, (_, i) => ({ name: (names[i] || '').trim() || def(i), avatar: AV[i] }));
        function playersBody() {
          const countEl = h('b', { 'aria-live': 'polite' });
          const minus = h('button', { class: 'btn smp-round', type: 'button', 'aria-label': T('One player less', 'Eén speler minder'), onclick: () => setCount(count - 1) }, '−');
          const plus = h('button', { class: 'btn smp-round', type: 'button', 'aria-label': T('One player more', 'Eén speler meer'), onclick: () => setCount(count + 1) }, '+');
          const list = h('ol', { class: 'smp-names' });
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
              return h('li', null, h('span', { class: 'smp-av' }, AV[i]), inp);
            }));
          }
          draw();
          return [h('div', { class: 'smp-count' }, minus, countEl, plus), list,
            h('button', { class: 'btn ghost sm smp-profiles', type: 'button', onclick: () => App.shell.pickPlayers(ctx.game, (pl) => {
              const cur = App.shell.current && App.shell.current();
              if (cur && cur.ctx === ctx) { App.shell.unmount(); App.shell.mount(cur.game, cur.root, { mode: 'local', players: pl }); } else { readOptions(); game(pl); }
            }) }, ico('users'), T('Pick profiles instead', 'Kies liever profielen'))];
        }
        const teamsLines = () => {
          const pl = circle();
          return split(pl.length).map((m, t) => [TEAM[t].emoji + ' ' + TEAM[t].name, m.map((i) => nm(pl[i])).join(', ')]);
        };
        const wizard = ctx.wizard({
          remember: 'setup',
          steps: [
            { label: T('Players', 'Spelers'),
              title: T('Who is playing?', 'Wie spelen er mee?'),
              hint: T('2 to 12 players. The clue giver changes every turn, in this order.', '2 tot 12 spelers. Elke beurt is een ander de hintgever, in deze volgorde.'),
              body: given ? null : playersBody,
              summary: () => circle().map(nm).join(', ') },
            { label: T('How', 'Hoe'),
              title: T('How do you play?', 'Hoe spelen jullie?'),
              hint: T('All together, or two teams against each other.', 'Allemaal samen, of twee teams tegen elkaar.'),
              body: () => ctx.cards(MODES.map(([v, l]) => [v, l, MODE_INFO[v]]), opt('mode', MODES, 'coop'), (v) => ctx.setSetting('mode', v), T('How do you play?', 'Hoe spelen jullie?')),
              summary: () => (opt('mode', MODES, 'coop') === 'teams' ? teamsLines() : labelOf(MODES, 'coop')),
              check: () => (opt('mode', MODES, 'coop') === 'teams' && circle().length < 4
                ? T('Two teams need at least 4 players. Add players or play Together.', 'Twee teams hebben minstens 4 spelers nodig. Voeg spelers toe of speel Samen.') : null) },
            { label: T('Length', 'Lengte'),
              title: T('How long do you play?', 'Hoe lang spelen jullie?'),
              hint: () => T('One turn takes about a minute.', 'Eén beurt duurt ongeveer een minuut.'),
              body: () => { const m = opt('mode', MODES, 'coop'); return ctx.cards(LENGTHS.map(([v, l]) => [v, l, LENGTH_INFO(m, v)]), opt('length', LENGTHS, 'normal'), (v) => ctx.setSetting('length', v), T('Length', 'Lengte')); },
              summary: () => labelOf(LENGTHS, opt('length', LENGTHS, 'normal')) + ' · ' + LENGTH_INFO(opt('mode', MODES, 'coop'), opt('length', LENGTHS, 'normal')) },
            { label: T('Cards', 'Kaarten'),
              title: T('Which cards?', 'Welke kaarten?'),
              hint: T('Every turn shows two opposites at the ends of the scale.', 'Elke beurt toont twee uitersten aan de uiteinden van de schaal.'),
              body: () => ctx.cards(KINDS.map(([v, l]) => [v, l, KIND_INFO[v]]), opt('kind', KINDS, 'easy'), (v) => ctx.setSetting('kind', v), T('Cards', 'Kaarten')),
              summary: () => labelOf(KINDS, opt('kind', KINDS, 'easy')) },
          ],
          done: { label: T("Let's go", 'Beginnen'), icon: 'play', onClick: () => { readOptions(); game(circle()); } },
        });
        app.append(h('div', { class: 'smp-card' }, hero(),
          h('h3', null, T('Same Page', 'Op één lijn')),
          h('p', null, T('One player sees a hidden spot on a scale and gives one clue. Can the others find it?', 'Eén speler ziet een geheime plek op een schaal en geeft één hint. Vinden de anderen hem?'))),
        h('div', { class: 'smp-card smp-wiz' }, wizard));
      }

      /* ---------- the game ---------- */
      function game(players) {
        players = players.slice(0, MAXP).map((p, i) => ({ name: p.name, avatar: p.avatar || AV[i % AV.length] }));
        const N = players.length;
        const teamsMode = MODE === 'teams' && N >= 4;
        const teams = teamsMode ? split(N).map((members, t) => ({ ...TEAM[t], members, score: 0, next: 0, log: [] })) : null;
        const perTeam = TURNS.teams[LENGTH];
        const total = teamsMode ? perTeam * 2 : TURNS.coop[LENGTH];
        const st = { turn: 0, coop: 0, log: [], streak: 0, bestStreak: 0, bonus: 0, bulls: 0, giver: 0 };
        wake(true);

        const giverOf = (turn) => {
          if (!teamsMode) return players[turn % N];
          const tm = teams[turn % 2];
          return players[tm.members[tm.next % tm.members.length]];
        };
        const pip = (p) => h('i', { class: 'p' + p, 'aria-label': T(p + ' points', p + ' punten') }, String(p));

        function scoreBox(active) {
          if (!teamsMode) {
            return h('div', { class: 'smp-score' }, h('div', { class: 'smp-team' },
              h('span', { class: 'n' }, T('Together', 'Samen')),
              h('span', { class: 's' }, String(st.coop)),
              h('small', null, T(`of ${total * 4} · turn ${Math.min(st.turn + 1, total)} of ${total}`, `van ${total * 4} · beurt ${Math.min(st.turn + 1, total)} van ${total}`)),
              st.log.length ? h('div', { class: 'smp-pips' }, st.log.map(pip)) : null));
          }
          return h('div', { class: 'smp-score' }, teams.map((tm, i) => h('div', { class: 'smp-team' + (i === active ? ' on' : '') },
            h('span', { class: 'n' }, tm.emoji + ' ' + tm.name),
            h('span', { class: 's' }, String(tm.score)),
            h('small', null, tm.members.map((k) => nm(players[k])).join(', ')),
            tm.log.length ? h('div', { class: 'smp-pips' }, tm.log.map(pip)) : null)));
        }

        /** Hand the phone to the clue giver. */
        function handoff() {
          keyAct = null;
          app.textContent = '';
          const g = giverOf(st.turn);
          const active = teamsMode ? st.turn % 2 : -1;
          const card = h('div', { class: 'smp-card' },
            h('span', { class: 'smp-tag' }, teamsMode
              ? T(`Turn ${st.turn + 1} of ${total} · ${teams[active].name}`, `Beurt ${st.turn + 1} van ${total} · ${teams[active].name}`)
              : T(`Turn ${st.turn + 1} of ${total}`, `Beurt ${st.turn + 1} van ${total}`)),
            scoreBox(active),
            h('p', null, T('Give the phone to the clue giver. Only they may look!', 'Geef de telefoon aan de hintgever. Alleen die mag kijken!')),
            h('div', { class: 'smp-giver' }, App.profile.avatar(g.avatar, 32), h('span', { class: 'n' }, g.name)),
            h('button', { class: 'btn primary block lg', type: 'button', onclick: secret }, ico('eye'), T(`I am ${g.name}: show the target`, `Ik ben ${g.name}: toon het doel`)));
          app.append(card);
          if (st.turn > 0) app.append(h('button', { class: 'btn ghost sm smp-end', type: 'button', onclick: end }, T('End the game now', 'Spel nu beëindigen')));
          window.scrollTo(0, 0);
        }

        /** The clue giver's secret screen: the card, the target and an optional typed clue. */
        let cur = null; // { card, r, clue }
        function secret() {
          const g = giverOf(st.turn);
          cur = { card: nextCard(), r: ctx.rng.next(), clue: '', swaps: 0 };
          ctx.sfx.tap();
          draw(false);
          function draw(anim) {
            keyAct = null;
            app.textContent = '';
            const left = ctx.tune('swaps') - cur.swaps;
            const endsEl = ends(cur.card);
            if (anim) endsEl.classList.add('swap');
            const inp = h('input', { class: 'input smp-clue-in', type: 'text', value: cur.clue, maxlength: 40, autocomplete: 'off', enterkeyhint: 'done',
              placeholder: T('Your clue (optional, or say it)', 'Je hint (mag ook hardop)'), 'aria-label': T('Your clue', 'Je hint') });
            inp.addEventListener('input', () => { cur.clue = inp.value; });
            inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); inp.blur(); } });
            const m = meter(cur.card, { target: targetOf(cur.r) });
            app.append(h('div', { class: 'smp-card smp-secret' },
              h('span', { class: 'smp-tag' }, T(`Only ${g.name} looks!`, `Alleen ${g.name} kijkt!`)),
              endsEl, m.el,
              h('p', null, T('Think of one clue that points at the middle of the target. No numbers!', 'Bedenk één hint die naar het midden van het doel wijst. Geen getallen!')),
              inp,
              left > 0 ? h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { cur.swaps++; cur.card = nextCard(); cur.r = ctx.rng.next(); ctx.sfx.soft(); draw(true); } },
                ico('restart'), T(`Other card (${left} left)`, `Andere kaart (nog ${left})`)) : null,
              h('button', { class: 'btn primary block lg', type: 'button', onclick: guess }, ico('check'), T('Hide it and pass the phone', 'Verberg het en geef de telefoon door'))));
            window.scrollTo(0, 0);
          }
        }
        /** The target's middle on the scale, read live so the Sandbox slider for its width acts at once. */
        const targetOf = (r) => { const m = BANDS[2][0] * zoneW(); return Math.round(m + r * (100 - 2 * m)); };

        /** The group drags the pointer. */
        function guess() {
          const g = giverOf(st.turn);
          let val = 50;
          app.textContent = '';
          const m = meter(cur.card, { needle: 50, drag: (v) => { val = v; } });
          const lock = () => { ctx.sfx.tap(); ctx.vibrate(15); teamsMode && pointsFor(val, targetOf(cur.r)) < 4 ? side(val) : reveal(val, null); };
          const who = teamsMode ? teams[st.turn % 2].emoji + ' ' + teams[st.turn % 2].name : T('Everyone', 'Iedereen');
          app.append(h('div', { class: 'smp-card' },
            h('span', { class: 'smp-tag' }, T(`${who}: where is the target?`, `${who}: waar ligt het doel?`)),
            cur.clue.trim() ? h('div', { class: 'smp-clue' }, '“' + cur.clue.trim() + '”') : h('p', null, T(`Listen to ${g.name}'s clue.`, `Luister naar de hint van ${g.name}.`)),
            ends(cur.card), m.el,
            h('div', { class: 'smp-hint-row', 'aria-hidden': 'true' }, h('span', null, T('Drag the pointer', 'Sleep de wijzer')), h('span', null, '← →')),
            h('button', { class: 'btn primary block lg smp-lock', type: 'button', onclick: lock }, ico('check'), T('Lock in', 'Vastzetten'))));
          keyAct = { move: (d) => m.set(m.get() + d), confirm: lock };
          window.scrollTo(0, 0);
          m.el.focus({ preventScroll: true });
        }

        /** Teams: the other team calls left or right of the pointer. */
        function side(val) {
          const other = teams[(st.turn + 1) % 2];
          app.textContent = '';
          const m = meter(cur.card, { needle: val });
          app.append(h('div', { class: 'smp-card' },
            h('span', { class: 'smp-tag' }, other.emoji + ' ' + other.name),
            h('h3', null, T('Is the target left or right of the pointer?', 'Ligt het doel links of rechts van de wijzer?')),
            h('p', null, T('Right is a bonus point for your team.', 'Goed is een bonuspunt voor jullie team.')),
            ends(cur.card), m.el,
            h('div', { class: 'smp-sides' },
              h('button', { class: 'btn lg', type: 'button', onclick: () => reveal(val, 'l') }, '◀ ' + T('Left', 'Links')),
              h('button', { class: 'btn lg', type: 'button', onclick: () => reveal(val, 'r') }, T('Right', 'Rechts') + ' ▶'))));
          keyAct = null;
          window.scrollTo(0, 0);
        }

        /** The cover slides away; points go on the board. */
        function reveal(val, call) {
          keyAct = null;
          const t = targetOf(cur.r);
          const p = pointsFor(val, t);
          const g = giverOf(st.turn);
          let bonusTeam = -1;
          if (teamsMode) {
            const tm = teams[st.turn % 2];
            tm.score += p; tm.log.push(p); tm.next++;
            if (call && p < 4 && t !== val && ((call === 'l' && t < val) || (call === 'r' && t > val))) {
              bonusTeam = (st.turn + 1) % 2;
              teams[bonusTeam].score++;
              st.bonus++;
            }
          } else {
            st.coop += p;
          }
          st.log.push(p);
          if (p === 4) { st.bulls++; st.streak++; st.bestStreak = Math.max(st.bestStreak, st.streak); } else st.streak = 0;
          st.turn++;
          const over = st.turn >= total;

          app.textContent = '';
          const m = meter(cur.card, { target: t, needle: val, cover: 'reveal' });
          const ptsEl = h('div', { class: 'smp-pts', 'aria-live': 'polite' }, '…');
          const msg = h('p', null);
          const next = h('button', { class: 'btn primary block lg', type: 'button', disabled: true, onclick: () => (over ? end() : handoff()) },
            over ? ico('trophy') : ico('play'), over ? T('See the result', 'Bekijk de uitslag') : T('Next turn', 'Volgende beurt'));
          const card = h('div', { class: 'smp-card smp-res' },
            h('span', { class: 'smp-tag' }, T(`Clue by ${g.name}`, `Hint van ${g.name}`) + (cur.clue.trim() ? ': “' + cur.clue.trim() + '”' : '')),
            ends(cur.card), m.el, ptsEl, msg, next);
          app.append(card);
          window.scrollTo(0, 0);
          const ms = App.reducedMotion() ? 0 : ctx.tune('reveal') * 1000;
          App.tone(220, 0.25, 'sine', 0.04);
          requestAnimationFrame(() => requestAnimationFrame(() => m.cover && m.cover.classList.add('open')));
          ctx.timeout(() => {
            ptsEl.textContent = p ? '+' + p : '0';
            card.classList.toggle('hit4', p === 4);
            const lines = [p === 4 ? T('Spot on! Right in the middle.', 'Raak! Precies in het midden.')
              : p === 3 ? T('So close!', 'Heel dichtbij!')
                : p === 2 ? T('On the edge, but it counts.', 'Op het randje, maar het telt.')
                  : T('Missed: you were thinking differently.', 'Mis: jullie dachten anders.')];
            if (teamsMode && call) {
              const other = teams[(st.turn) % 2]; // st.turn was already moved on: this is the team that called the side
              lines.push(bonusTeam >= 0 ? T(`${other.name} called it: +1 bonus point.`, `${other.name} gokte goed: +1 bonuspunt.`)
                : T(`${other.name} called it wrong: no bonus.`, `${other.name} gokte mis: geen bonus.`));
            }
            msg.textContent = lines.join(' ');
            if (p >= 3) { ctx.sfx.good(); ctx.vibrate(30); } else if (p) ctx.sfx.tap(); else ctx.sfx.bad();
            next.disabled = false;
            keyAct = { confirm: () => next.click() };
            next.focus({ preventScroll: true });
          }, ms + 80);
        }

        function end() {
          keyAct = null;
          wake(false);
          const played = st.log.length;
          const data = { n: N, mode: teamsMode ? 'teams' : 'coop', turns: played, streak: st.bestStreak, bonus: st.bonus, bulls: st.bulls, kind: KIND,
            pct: played ? Math.round((st.coop / (played * 4)) * 100) : 0 };
          ctx.setStat('games', ctx.stat('games', 0) + 1);
          if (!teamsMode) {
            const pct = data.pct;
            const title = pct >= 80 ? T('Mind readers!', 'Gedachtelezers!') : pct >= 60 ? T('Totally on the same page', 'Helemaal op één lijn')
              : pct >= 40 ? T('Pretty close', 'Aardig in de buurt') : T('You think very differently', 'Jullie denken heel verschillend');
            ctx.finish({
              win: played > 0 && st.coop >= played * 2, data, title,
              text: T(`${st.coop} of ${played * 4} points (${pct}%) in ${played} ${played === 1 ? 'turn' : 'turns'}.`, `${st.coop} van ${played * 4} punten (${pct}%) in ${played} ${played === 1 ? 'beurt' : 'beurten'}.`),
              stats: [[T('Points', 'Punten'), `${st.coop} / ${played * 4}`], [T('Right in the middle', 'Precies in het midden'), String(st.bulls)], [T('Best streak of 4s', 'Langste reeks van 4'), String(st.bestStreak)]],
              shareGrid: [st.log.map((p) => (p === 4 ? '🟥' : p === 3 ? '🟧' : p === 2 ? '🟨' : '⬜')).join('')],
            });
            return;
          }
          const order = teams[1].score > teams[0].score ? [1, 0] : [0, 1];
          const tie = teams[0].score === teams[1].score;
          const top = teams[order[0]];
          const o = {
            win: true, data,
            title: tie ? T('A tie!', 'Gelijkspel!') : T(`${top.name} wins!`, `${top.name} wint!`),
            text: T(`${teams[0].emoji} ${teams[0].score} – ${teams[1].score} ${teams[1].emoji} after ${played} turns`, `${teams[0].emoji} ${teams[0].score} – ${teams[1].score} ${teams[1].emoji} na ${played} beurten`),
            stats: order.map((i) => [`${teams[i].emoji} ${teams[i].name}`, T(`${teams[i].score} points`, `${teams[i].score} punten`)]),
            shareGrid: teams.map((tm) => tm.emoji + ' ' + tm.log.map((p) => (p === 4 ? '🟥' : p === 3 ? '🟧' : p === 2 ? '🟨' : '⬜')).join('')),
          };
          // game night: every player gets the score of their team; the ranking follows the teams
          o.points = players.map((_, k) => teams[k % 2].score);
          o.ranking = order.reduce((acc, i) => acc.concat(teams[i].members), []);
          o.winner = tie ? -1 : top.members[0];
          ctx.finish(o);
        }

        handoff();
      }

      setup();
    },
  });
})(window.App);
