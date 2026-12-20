/* Imposter: a pass-the-phone party game for 3 to 12 players on one device.
   Everyone secretly sees the same word, except the imposter (or two). Going round, each player says one word that
   fits the secret word. Then the group points at a suspect. Caught imposters get one guess at the word to steal the win.
   - Hints for the imposter: none, the category, or 'undercover' (the imposter gets a related word and doesn't know).
   - Points over several rounds: crew win = +1 for every crew member, imposter win = +2 (+3 for a stolen win).
   - Words never repeat while the app is open; a new imposter every round (not the same one twice in a row if possible).
   - Players come from ctx.players ('Play together') or from the game's own name list (remembered with ctx.setting). */
(function (App) {
  'use strict';
  const T = App.T;
  /** 'A/B|C/D' → [['A', 'B'], ['C', 'D']]: pairs of related words. One is the secret word, the other the undercover word. */
  const L = (s) => s.split('|').map((p) => p.split('/'));

  /* ---------- content: per language, picked with App.lang ---------- */
  const WORDS = {
    en: {
      animals: L('Lion/Tiger|Dog/Wolf|Horse/Donkey|Cow/Goat|Penguin/Puffin|Dolphin/Whale|Shark/Octopus|Elephant/Rhino|Giraffe/Zebra|Owl/Bat|Frog/Toad|Butterfly/Bee|Spider/Ant|Crocodile/Snake|Monkey/Gorilla|Kangaroo/Koala|Rabbit/Hamster|Parrot/Flamingo|Fox/Squirrel|Polar bear/Walrus|Camel/Llama|Hedgehog/Mole|Snail/Ladybird|Duck/Swan|Chicken/Turkey|Pig/Sheep|Turtle/Crab|Panda/Sloth|Eagle/Vulture|Jellyfish/Starfish'),
      food: L('Pizza/Lasagne|Burger/Hot dog|Pancakes/Waffles|Sushi/Noodles|Ice cream/Milkshake|Chocolate/Caramel|Apple/Pear|Banana/Mango|Strawberry/Cherry|Cheese/Butter|Bread/Croissant|Popcorn/Crisps|Spaghetti/Soup|Carrot/Cucumber|Tomato/Pepper|Egg/Bacon|Birthday cake/Cupcake|Doughnut/Muffin|Fish and chips/Fish fingers|Curry/Chilli|Taco/Burrito|Toast/Sandwich|Lemon/Lime|Grapes/Raisins|Porridge/Cereal|Scone/Biscuit|Chips/Mashed potato|Peanut butter/Jam|Roast dinner/Shepherd\'s pie|Watermelon/Pineapple'),
      places: L('Beach/Swimming pool|School/Library|Hospital/Pharmacy|Airport/Train station|Zoo/Farm|Cinema/Theatre|Supermarket/Market|Museum/Castle|Forest/Jungle|Mountain/Volcano|Desert/Island|Restaurant/Café|Playground/Park|Church/Palace|Bakery/Sweet shop|Gym/Sports hall|Campsite/Hotel|Circus/Funfair|Space station/Submarine|Lighthouse/Harbour|Bowling alley/Arcade|Police station/Fire station|Petrol station/Car wash|Hair salon/Nail salon|Ski slope/Ice rink|Windmill/Barn|Eiffel Tower/Big Ben|Aquarium/Botanical garden|Car park/Bus stop'),
      jobs: L('Doctor/Nurse|Teacher/Librarian|Firefighter/Police officer|Pilot/Astronaut|Chef/Baker|Farmer/Gardener|Dentist/Vet|Hairdresser/Make-up artist|Builder/Plumber|Electrician/Mechanic|Postman/Delivery driver|Singer/DJ|Actor/Magician|Painter/Photographer|Footballer/Referee|Lifeguard/Swimming teacher|Judge/Lawyer|Scientist/Inventor|Journalist/Weather presenter|Shop assistant/Cashier|Bus driver/Taxi driver|Zookeeper/Dog walker|Clown/Juggler|Pirate/Knight|Waiter/Barista|Architect/Carpenter|Detective/Spy|Window cleaner/Chimney sweep|Fisherman/Ship captain'),
      home: L('Sofa/Armchair|Bed/Pillow|Fridge/Freezer|Oven/Microwave|Toaster/Kettle|Television/Laptop|Bath/Shower|Toothbrush/Hairbrush|Lamp/Candle|Clock/Alarm clock|Washing machine/Dishwasher|Vacuum cleaner/Broom|Curtains/Blinds|Mirror/Window|Door/Gate|Stairs/Ladder|Fork/Spoon|Plate/Bowl|Mug/Glass|Scissors/Knife|Remote control/Game controller|Umbrella/Raincoat|Doorbell/Letterbox|Teddy bear/Doll|Plant pot/Vase|Towel/Duvet|Fireplace/Radiator|Rug/Doormat|Bookcase/Wardrobe|Bicycle/Scooter'),
      sports: L('Football/Rugby|Tennis/Badminton|Basketball/Volleyball|Swimming/Diving|Cycling/Running|Skiing/Snowboarding|Ice skating/Rollerblading|Golf/Mini golf|Boxing/Judo|Horse riding/Polo|Table tennis/Squash|Gymnastics/Trampolining|Sailing/Rowing|Surfing/Skateboarding|Darts/Snooker|Climbing/Abseiling|Archery/Fencing|Bowling/Skittles|Baseball/Cricket|Hockey/Ice hockey|Marathon/Triathlon|Karate/Taekwondo|Formula 1/Motocross|Yoga/Pilates|Chess/Draughts|Handball/Netball|Kayaking/Rafting|Sumo/Wrestling|Pole vault/High jump'),
      films: L('Harry Potter/The Lord of the Rings|Frozen/Moana|Toy Story/Cars|Star Wars/Star Trek|The Lion King/The Jungle Book|Finding Nemo/The Little Mermaid|Shrek/Madagascar|Minions/Kung Fu Panda|Spider-Man/Iron Man|Batman/Superman|Jurassic Park/King Kong|Paddington/Peter Rabbit|Stranger Things/Wednesday|Mr Bean/Wallace and Gromit|Pokémon/SpongeBob|Peppa Pig/Bluey|Doctor Who/Sherlock|Home Alone/Elf|Ghostbusters/Scooby-Doo|Cinderella/Snow White|Up/Inside Out|Aladdin/Beauty and the Beast|Indiana Jones/Pirates of the Caribbean|The Wizard of Oz/Alice in Wonderland|Matilda/Charlie and the Chocolate Factory|Mamma Mia!/The Greatest Showman|Encanto/Coco|The Great British Bake Off/MasterChef|Friends/The Simpsons|Mary Poppins/The Sound of Music'),
      holiday: L('Suitcase/Backpack|Passport/Boarding pass|Sun cream/Sunglasses|Tent/Caravan|Beach towel/Lilo|Sandcastle/Seashell|Flip-flops/Sandals|Swimsuit/Snorkel|Postcard/Souvenir|Ice lolly/Ice cream van|Campfire/Barbecue|Road trip/Cruise|Aeroplane/Ferry|Hotel pool/Water park|Snowman/Igloo|Ski lift/Cable car|Sunburn/Mosquito bite|Map/Compass|Hammock/Sunbed|Theme park/Roller coaster|Jet lag/Car sickness|Picnic/Packed lunch|Camera/Selfie stick|Treasure hunt/Scavenger hunt|Hiking boots/Wellies|Fireworks/Bonfire|Rubber ring/Armbands|Palm tree/Coconut|Rock pool/Sand dune'),
    },
    nl: {
      animals: L('Leeuw/Tijger|Hond/Wolf|Paard/Ezel|Koe/Geit|Pinguïn/Zeehond|Dolfijn/Walvis|Haai/Octopus|Olifant/Neushoorn|Giraf/Zebra|Uil/Vleermuis|Kikker/Pad|Vlinder/Bij|Spin/Mier|Krokodil/Slang|Aap/Gorilla|Kangoeroe/Koala|Konijn/Cavia|Papegaai/Flamingo|Vos/Eekhoorn|IJsbeer/Walrus|Kameel/Lama|Egel/Mol|Slak/Lieveheersbeestje|Eend/Zwaan|Kip/Kalkoen|Varken/Schaap|Schildpad/Krab|Panda/Luiaard|Ooievaar/Reiger|Goudvis/Karper|Kwal/Zeester'),
      food: L('Pannenkoek/Poffertjes|Stamppot/Hutspot|Kroket/Frikandel|Patat/Aardappelpuree|Stroopwafel/Speculaas|Hagelslag/Pindakaas|Oliebol/Appelflap|Drop/Zuurtjes|Kaas/Boter|Erwtensoep/Tomatensoep|Bitterballen/Kaassoufflé|Pizza/Lasagne|Hamburger/Hotdog|Sushi/Loempia|IJsje/Milkshake|Chocolade/Karamel|Appel/Peer|Banaan/Mango|Aardbei/Kers|Tompouce/Bossche bol|Beschuit met muisjes/Ontbijtkoek|Haring/Kibbeling|Spruitjes/Boerenkool|Tosti/Croissant|Rookworst/Knakworst|Appeltaart/Kwarktaart|Vla/Yoghurt|Pepernoten/Chocoladeletter|Nasi/Bami|Watermeloen/Ananas'),
      places: L('Strand/Zwembad|School/Bibliotheek|Ziekenhuis/Apotheek|Schiphol/Centraal Station|Dierentuin/Kinderboerderij|Bioscoop/Theater|Supermarkt/Markt|Museum/Kasteel|Bos/Jungle|Berg/Vulkaan|Woestijn/Onbewoond eiland|Restaurant/Snackbar|Speeltuin/Stadspark|Kerk/Paleis|Bakkerij/Snoepwinkel|Sportschool/Gymzaal|Camping/Hotel|Kermis/Circus|Efteling/Duinrell|Vuurtoren/Haven|Bowlingbaan/Speelhal|Politiebureau/Brandweerkazerne|Tankstation/Wasstraat|Kapsalon/Tandartspraktijk|IJsbaan/Skihal|Molen/Boerderij|Texel/Ameland|Rijksmuseum/Anne Frank Huis|Keukenhof/Madurodam|Parkeergarage/Bushalte'),
      jobs: L('Dokter/Verpleegkundige|Juf/Bibliothecaris|Brandweerman/Politieagent|Piloot/Astronaut|Kok/Bakker|Boer/Hovenier|Tandarts/Dierenarts|Kapper/Visagist|Bouwvakker/Loodgieter|Elektricien/Automonteur|Postbode/Pakketbezorger|Zanger/Dj|Acteur/Goochelaar|Kunstschilder/Fotograaf|Voetballer/Scheidsrechter|Badmeester/Zwemleraar|Rechter/Advocaat|Wetenschapper/Uitvinder|Journalist/Weervrouw|Kassamedewerker/Vakkenvuller|Buschauffeur/Taxichauffeur|Dierenverzorger/Hondenuitlater|Clown/Jongleur|Piraat/Ridder|Ober/Barista|Architect/Timmerman|Detective/Spion|Glazenwasser/Schoorsteenveger|Visser/Kapitein|Boswachter/Imker'),
      home: L('Bank/Fauteuil|Bed/Kussen|Koelkast/Vriezer|Oven/Magnetron|Broodrooster/Waterkoker|Televisie/Laptop|Bad/Douche|Tandenborstel/Haarborstel|Lamp/Kaars|Klok/Wekker|Wasmachine/Vaatwasser|Stofzuiger/Bezem|Gordijnen/Rolgordijn|Spiegel/Raam|Voordeur/Tuinhek|Trap/Ladder|Vork/Lepel|Bord/Kom|Mok/Glas|Schaar/Mes|Afstandsbediening/Spelcomputer|Paraplu/Regenjas|Deurbel/Brievenbus|Knuffel/Pop|Bloempot/Vaas|Handdoek/Dekbed|Open haard/Verwarming|Vloerkleed/Deurmat|Boekenkast/Kledingkast|Fiets/Bakfiets|Kaasschaaf/Flessenopener'),
      sports: L('Voetbal/Rugby|Tennis/Badminton|Basketbal/Volleybal|Zwemmen/Duiken|Wielrennen/Hardlopen|Schaatsen/Skeeleren|Skiën/Snowboarden|Golf/Midgetgolf|Boksen/Judo|Paardrijden/Polo|Tafeltennis/Squash|Turnen/Trampolinespringen|Zeilen/Roeien|Surfen/Skateboarden|Darten/Biljarten|Klimmen/Abseilen|Handboogschieten/Schermen|Bowlen/Jeu de boules|Honkbal/Cricket|Hockey/IJshockey|Elfstedentocht/Marathon|Karate/Taekwondo|Formule 1/Motorcross|Yoga/Pilates|Schaken/Dammen|Handbal/Korfbal|Kanoën/Raften|Fierljeppen/Polsstokhoogspringen|Sumo/Worstelen|Klootschieten/Boerengolf'),
      films: L('Harry Potter/In de ban van de ring|Frozen/Vaiana|Toy Story/Cars|Star Wars/Star Trek|De Leeuwenkoning/Jungle Boek|Finding Nemo/De Kleine Zeemeermin|Shrek/Madagascar|Minions/Kung Fu Panda|Spider-Man/Iron Man|Batman/Superman|Jurassic Park/King Kong|Nijntje/Dikkie Dik|Stranger Things/Wednesday|Mr. Bean/Wallace & Gromit|Pokémon/SpongeBob|Peppa Big/Bluey|Sesamstraat/Het Klokhuis|Pluk van de Petteflet/Otje|Kabouter Plop/Bumba|Het Huis Anubis/Brugklas|Goede tijden, slechte tijden/Flikken Maastricht|Wie is de Mol?/Expeditie Robinson|Heel Holland Bakt/Boer zoekt Vrouw|Home Alone/Elf|Assepoester/Sneeuwwitje|Up/Binnenstebuiten|Aladdin/Belle en het Beest|Pirates of the Caribbean/Indiana Jones|Matilda/Sjakie en de chocoladefabriek|Het Sinterklaasjournaal/De Club van Sinterklaas|Alfred J. Kwak/Paulus de boskabouter|Encanto/Coco'),
      holiday: L('Koffer/Rugzak|Paspoort/Instapkaart|Zonnebrand/Zonnebril|Tent/Caravan|Strandlaken/Luchtbed|Zandkasteel/Schelp|Slippers/Sandalen|Zwembroek/Snorkel|Ansichtkaart/Souvenir|Waterijsje/Softijs|Kampvuur/Barbecue|Autovakantie/Cruise|Vliegtuig/Veerboot|Hotelzwembad/Subtropisch zwembad|Sneeuwpop/Iglo|Skilift/Kabelbaan|Zonnesteek/Muggenbult|Landkaart/Kompas|Hangmat/Ligbed|Pretpark/Achtbaan|Jetlag/Wagenziekte|Picknick/Lunchpakket|Camera/Selfiestick|Speurtocht/Vossenjacht|Wandelschoenen/Regenlaarzen|Vuurwerk/Paasvuur|Zwemband/Zwembandjes|Palmboom/Kokosnoot|Wadlopen/Fietstocht|Huifkar/Fietstaxi'),
    },
  };
  const CATS = [
    ['mix', T('Mixed', 'Gemengd')], ['animals', T('Animals', 'Dieren')], ['food', T('Food', 'Eten')], ['places', T('Places', 'Plekken')],
    ['jobs', T('Jobs', 'Beroepen')], ['home', T('Things at home', 'Dingen in huis')], ['sports', T('Sports', 'Sport')],
    ['films', T('Films & series', 'Films & series')], ['holiday', T('Holiday', 'Vakantie')],
  ];
  const catName = (k) => (CATS.find((c) => c[0] === k) || CATS[0])[1];
  const HINTS = [['none', T('No hint', 'Geen hint')], ['cat', T('Category', 'Categorie')], ['under', T('Undercover', 'Undercover')]];
  const HINT_INFO = {
    none: T('The imposter sees nothing and has to bluff from the first word.', 'De imposter ziet niets en moet vanaf het eerste woord bluffen.'),
    cat: T('The imposter sees the category, e.g. "Animals".', 'De imposter ziet de categorie, bijvoorbeeld "Dieren".'),
    under: T("The imposter gets a related word and doesn't know they're the imposter. Lion or tiger?", 'De imposter krijgt een verwant woord en weet zelf niet dat hij de imposter is. Leeuw of tijger?'),
  };
  const TIMES = [[0, T('Off', 'Uit')], [1, '1 min'], [2, '2 min'], [3, '3 min']];
  const MIN = 3, MAX = 12, NAME_LEN = 16;
  const COLS = ['--p-red', '--p-blue', '--p-green', '--p-orange', '--p-purple', '--p-teal', '--p-pink', '--p-yellow'];

  const lang = () => WORDS[App.lang === 'nl' ? 'nl' : 'en'];
  /* Words used while the app is open: a new game doesn't repeat them either. */
  const used = new Set();
  /** A word pair from the category (any category for 'mix'), never one used before in this session. */
  function pickWord(ctx, cat) {
    const L1 = lang();
    const keys = cat === 'mix' || !L1[cat] ? Object.keys(L1) : [cat];
    const all = [];
    keys.forEach((k) => L1[k].forEach((pair) => all.push({ k, pair })));
    let fresh = all.filter((c) => !used.has(c.pair[0]) && !used.has(c.pair[1]));
    if (!fresh.length) { all.forEach((c) => { used.delete(c.pair[0]); used.delete(c.pair[1]); }); fresh = all; }
    const c = ctx.pick(fresh);
    const flip = ctx.rand(2) === 1;
    used.add(c.pair[0]); used.add(c.pair[1]);
    return { cat: c.k, word: c.pair[flip ? 1 : 0], decoy: c.pair[flip ? 0 : 1] };
  }
  /** Six words for the caught imposter's guess: the secret word and five from the same category.
      With a plain imposter the related word is one of them (tempting); an undercover imposter never sees their own word. */
  function guessOptions(ctx, r, undercover, n) {
    const others = lang()[r.cat].flat().filter((w) => w !== r.word && w !== r.decoy);
    const pick = ctx.shuffle(others.slice()).slice(0, undercover ? n - 1 : n - 2);
    if (!undercover) pick.push(r.decoy);
    pick.push(r.word);
    return ctx.shuffle(pick);
  }

  const ICON = '<path d="M3 11.5c3-2.2 6-2.2 9 0 3-2.2 6-2.2 9 0-.4 3.8-2.6 5.5-5 5.5-1.9 0-3.1-1.2-4-2.6-.9 1.4-2.1 2.6-4 2.6-2.4 0-4.6-1.7-5-5.5z"/><path d="M6 7.5h12M8.5 7.5l1-4h5l1 4"/>';
  const ART = '<rect x="1" y="1" width="46" height="46" rx="11" fill="#5B7FE0" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/>' +
    '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)" stroke="none"/>' +
    '<ellipse cx="24" cy="42.5" rx="14" ry="2.6" fill="rgba(35,31,42,.24)" stroke="none"/>' +
    // two word cards behind
    '<g transform="rotate(-14 11 25)"><rect x="4" y="14" width="14" height="20" rx="2.5" fill="#FBF6EA" stroke="#231F2A" stroke-width="2"/><path d="M7.5 21h7M7.5 25h5" stroke="#C9BFA9" stroke-width="1.6" stroke-linecap="round"/></g>' +
    '<g transform="rotate(14 37 25)"><rect x="30" y="14" width="14" height="20" rx="2.5" fill="#FBF6EA" stroke="#231F2A" stroke-width="2"/><path d="M33.5 21h7M33.5 25h5" stroke="#C9BFA9" stroke-width="1.6" stroke-linecap="round"/></g>' +
    // the imposter: face with a hat and a mask
    '<path d="M15.5 40c0-3.6 3.8-6 8.5-6s8.5 2.4 8.5 6" fill="#E5382B" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/>' +
    '<circle cx="24" cy="25" r="9" fill="#EBC48E" stroke="#231F2A" stroke-width="2"/>' +
    '<path d="M14.5 23.2c2.8-1.6 6-1.6 9.5.2 3.5-1.8 6.7-1.8 9.5-.2-.4 3.3-2.4 4.9-4.6 4.9-2 0-3.4-1-4.9-2.4-1.5 1.4-2.9 2.4-4.9 2.4-2.2 0-4.2-1.6-4.6-4.9z" fill="#231F2A" stroke="#231F2A" stroke-width="1.2" stroke-linejoin="round"/>' +
    '<circle cx="19.6" cy="24.6" r="1.3" fill="#FBF6EA" stroke="none"/><circle cx="28.4" cy="24.6" r="1.3" fill="#FBF6EA" stroke="none"/>' +
    '<path d="M21 30.2c1.6.9 3.8.9 5.8-.6" fill="none" stroke="#231F2A" stroke-width="1.5" stroke-linecap="round"/>' +
    '<path d="M13 18.5h22" stroke="#231F2A" stroke-width="2.4" stroke-linecap="round"/>' +
    '<path d="M17 18.5l1.6-7.5h10.8l1.6 7.5z" fill="#3A3346" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/>' +
    '<path d="M17.8 15.6h12.4" stroke="#E5382B" stroke-width="1.8"/>' +
    // question mark bubble
    '<circle cx="39" cy="9.5" r="5.5" fill="#F2C641" stroke="#231F2A" stroke-width="2"/>' +
    '<path d="M37.4 8.2a1.7 1.7 0 1 1 2.3 1.6c-.5.2-.7.5-.7 1v.3M39 12.6h.01" fill="none" stroke="#231F2A" stroke-width="1.5" stroke-linecap="round"/>';

  const css = `
  .imposter { width: min(100%, 520px); display: flex; flex-direction: column; gap: 14px; align-items: stretch; }
  .imposter-card { box-sizing: border-box; border: 1px solid var(--line); border-radius: var(--r); background: var(--surface); padding: 18px; display: flex; flex-direction: column; gap: 12px; align-items: center; text-align: center; animation: imposter-in .25s var(--ease); }
  .imposter-card h3 { margin: 0; font-size: 21px; letter-spacing: -.02em; }
  .imposter-card p { margin: 0; color: var(--muted); font-size: 14px; text-wrap: pretty; }
  .imposter-card .btn.block { width: 100%; }
  .imposter-hero { width: 72px; height: 72px; }
  .imposter-hero svg { width: 100%; height: 100%; display: block; }
  .imposter-sub { font-size: 13px; font-weight: 750; color: var(--ink-2); margin-top: 4px; }
  .imposter-info { color: var(--muted); font-size: 12.5px; line-height: 1.35; }
  .imposter-cats .wiz-cards { grid-template-columns: 1fr 1fr; }
  .imposter-wiz .wiz-row .imposter-chips { justify-content: flex-start; padding-top: 4px; }
  .imposter-step { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
  .imposter-step .btn { width: 48px; height: 48px; padding: 0; font-size: 24px; font-weight: 700; flex: none; }
  .imposter-step b { font-size: 18px; }
  .imposter-names { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
  .imposter-names .input { height: 42px; min-width: 0; width: 100%; box-sizing: border-box; }
  .imposter-chips { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; }
  .imposter-chip { display: inline-flex; gap: 6px; align-items: center; padding: 4px 10px 4px 4px; border: 1px solid var(--line); border-radius: 999px; font-size: 14px; background: var(--surface); max-width: 100%; }
  .imposter-chip span:last-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .imposter-av { display: inline-flex; align-items: center; justify-content: center; width: 26px; height: 26px; border-radius: 50%; font-size: 13px; font-weight: 800; color: var(--ill-ink); flex: none; line-height: 1; }
  .imposter-av.emoji { background: transparent; font-size: 20px; }
  .imposter-av.big { width: 64px; height: 64px; font-size: 30px; }
  .imposter-av.big.emoji { font-size: 52px; }
  .imposter-how { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; width: 100%; }
  .imposter-how div { border-radius: var(--r-sm); background: var(--surface-2); padding: 8px 6px; font-size: 12.5px; font-weight: 600; color: var(--ink-2); }
  .imposter-how b { display: block; font-size: 18px; color: var(--accent); }

  .imposter-play { position: fixed; inset: 0; z-index: 60; box-sizing: border-box; display: flex; flex-direction: column; gap: 14px; padding: calc(10px + var(--safe-t)) 16px calc(16px + var(--safe-b)); background: var(--bg); color: var(--ink); overflow-y: auto; }
  .imposter-top { display: flex; align-items: center; gap: 10px; min-height: 40px; font-weight: 650; color: var(--muted); }
  .imposter-top .imposter-x { width: 40px; height: 40px; padding: 0; flex: none; }
  .imposter-top span { flex: 1; text-align: right; font-variant-numeric: tabular-nums; }
  .imposter-dots { display: flex; gap: 4px; flex: 1; justify-content: center; flex-wrap: wrap; }
  .imposter-dots i { width: 8px; height: 8px; border-radius: 50%; background: var(--surface-3); }
  .imposter-dots i.on { background: var(--accent); }
  .imposter-stage { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; text-align: center; width: min(100%, 460px); margin: 0 auto; animation: imposter-in .25s var(--ease); }
  .imposter-stage h2 { margin: 0; font-size: 34px; letter-spacing: -.03em; line-height: 1.1; overflow-wrap: anywhere; }
  .imposter-stage p { margin: 0; color: var(--muted); font-size: 15px; text-wrap: pretty; }
  .imposter-stage .btn.block { width: 100%; }
  .imposter-flip { position: relative; width: min(100%, 320px); aspect-ratio: 3 / 4; max-height: 52vh; border: 0; padding: 0; background: none; cursor: pointer; perspective: 1000px; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; touch-action: manipulation; color: inherit; font: inherit; border-radius: 22px; }
  .imposter-flip:focus-visible { outline: 3px solid var(--accent); outline-offset: 4px; }
  .imposter-inner { position: absolute; inset: 0; transition: transform .35s var(--ease); transform-style: preserve-3d; }
  .imposter-flip.shown .imposter-inner { transform: rotateY(180deg); }
  .imposter-face { position: absolute; inset: 0; box-sizing: border-box; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; padding: 18px; border-radius: 22px; border: 2px solid var(--line-2); backface-visibility: hidden; -webkit-backface-visibility: hidden; box-shadow: var(--shadow); }
  .imposter-front { background: var(--accent); color: var(--accent-ink); border-color: transparent; background-image: radial-gradient(var(--accent-soft) 1.5px, transparent 1.6px); background-size: 18px 18px; }
  .imposter-front b { font-size: 92px; line-height: 1; font-weight: 800; }
  .imposter-front small { font-size: 15px; font-weight: 650; }
  .imposter-back { transform: rotateY(180deg); background: var(--surface); }
  .imposter-back small { font-size: 14px; font-weight: 650; color: var(--muted); text-transform: uppercase; letter-spacing: .06em; }
  .imposter-word { font-size: clamp(28px, 10vw, 46px); font-weight: 800; letter-spacing: -.03em; line-height: 1.08; overflow-wrap: anywhere; hyphens: auto; }
  .imposter-back.imp { background: var(--bad); color: var(--bg); border-color: transparent; }
  .imposter-back.imp small { color: inherit; opacity: .85; }
  .imposter-back.imp .imposter-word { font-size: clamp(26px, 9vw, 40px); }
  .imposter-back em { font-style: normal; font-size: 15px; font-weight: 600; opacity: .9; }
  .imposter-note { font-size: 13px; color: var(--muted); min-height: 1.3em; }

  .imposter-timer { font-size: 76px; font-weight: 800; letter-spacing: -.04em; line-height: 1; font-variant-numeric: tabular-nums; transition: color .2s; }
  .imposter-timer.low { color: var(--bad); }
  .imposter-timer.over { color: var(--bad); animation: imposter-pulse .8s ease-in-out infinite alternate; }
  .imposter-tbar { width: 100%; height: 8px; border-radius: 4px; background: var(--surface-3); overflow: hidden; }
  .imposter-tbar i { display: block; height: 100%; width: 100%; background: var(--accent); transition: width .25s linear; }
  .imposter-starter { font-size: 15px; color: var(--muted); }
  .imposter-pulse { animation: imposter-glow .9s ease-in-out infinite alternate; }
  .imposter-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; width: 100%; }
  .imposter-grid .btn { min-height: 56px; height: auto; font-size: 16px; font-weight: 650; white-space: normal; line-height: 1.2; padding: 8px 10px; display: flex; gap: 8px; justify-content: center; align-items: center; overflow-wrap: anywhere; }
  .imposter-grid .btn.ok { background: var(--ok); border-color: var(--ok); color: var(--bg); }
  .imposter-grid .btn.bad { background: var(--bad); border-color: var(--bad); color: var(--bg); }
  .imposter-sus { font-size: 30px; font-weight: 800; letter-spacing: -.02em; }
  .imposter-verdict { font-size: 34px; font-weight: 800; letter-spacing: -.03em; line-height: 1.1; padding: 14px 18px; border-radius: var(--r); animation: imposter-pop .4s var(--ease); }
  .imposter-verdict.imp { background: var(--bad); color: var(--bg); }
  .imposter-verdict.crew { background: var(--surface-2); color: var(--ink); }
  .imposter-banner { width: 100%; box-sizing: border-box; border-radius: var(--r); padding: 16px; display: flex; flex-direction: column; gap: 4px; animation: imposter-pop .4s var(--ease); }
  .imposter-banner b { font-size: 26px; letter-spacing: -.02em; line-height: 1.15; }
  .imposter-banner span { font-size: 14px; opacity: .9; }
  .imposter-banner.crew { background: var(--ok); color: var(--bg); }
  .imposter-banner.imp { background: var(--bad); color: var(--bg); }
  .imposter-reveal { display: flex; flex-direction: column; gap: 2px; }
  .imposter-reveal small { color: var(--muted); font-size: 12px; text-transform: uppercase; letter-spacing: .06em; font-weight: 650; }
  .imposter-reveal b { font-size: 26px; letter-spacing: -.02em; }
  .imposter-board { list-style: none; margin: 0; padding: 0; width: 100%; display: flex; flex-direction: column; gap: 4px; }
  .imposter-board li { display: flex; align-items: center; gap: 8px; padding: 6px 10px; border-radius: var(--r-sm); background: var(--surface-2); font-size: 15px; text-align: left; }
  .imposter-board li.lead { background: var(--accent-soft); }
  .imposter-board .nm { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .imposter-board .tag { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; color: var(--bad); }
  .imposter-board .plus { font-size: 13px; font-weight: 700; color: var(--ok); min-width: 2.2em; text-align: right; }
  .imposter-board .pts { font-weight: 800; font-variant-numeric: tabular-nums; min-width: 1.6em; text-align: right; }
  .imposter-row2 { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; width: 100%; }
  @keyframes imposter-in { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
  @keyframes imposter-pop { 0% { transform: scale(.85); opacity: 0; } 70% { transform: scale(1.04); opacity: 1; } 100% { transform: none; } }
  @keyframes imposter-pulse { from { transform: scale(1); } to { transform: scale(1.04); } }
  @keyframes imposter-glow { from { box-shadow: 0 0 0 0 var(--accent-soft); } to { box-shadow: 0 0 0 8px var(--accent-soft); } }
  @media (prefers-reduced-motion: reduce) {
    .imposter-card, .imposter-stage, .imposter-verdict, .imposter-banner, .imposter-pulse, .imposter-timer.over { animation: none; }
    .imposter-inner, .imposter-tbar i { transition: none; }
  }
  @media (max-width: 380px) {
    .imposter-names { grid-template-columns: 1fr; }
    .imposter-stage h2 { font-size: 28px; }
  }`;

  /* ---------- Big screen (js/shell/tv.js): every phone shows its own secret, the TV runs the round ----------
     The TV never shows the word or who the imposter is until the reveal. Screen → one phone (private):
     { t: 'role', r, word | null, cat | null }; screen → phones: { t: 'vote', r } and { t: 'done', r, imps, word }.
     Phone → screen: { t: 'v', r, s } a vote for seat s. Caught: everyone else +1; not caught: each imposter +2. */
  const TV = {
    min: MIN, max: 8,
    options: [
      { key: 'cat', label: T('Category', 'Categorie'), choices: CATS.map((c) => [c[0], c[1]]), def: 'mix' },
      { key: 'hint', label: T('Imposter hint', 'Hint voor de imposter'), choices: [['none', T('No hint', 'Geen hint')], ['cat', T('Category', 'Categorie')]], def: 'cat' },
    ],
    screen(stage, room, info, api) {
      const h = App.h;
      const N = room.players.length;
      const rng = api.rng;
      const ctxLike = { pick: rng.pick, rand: rng.int, shuffle: rng.shuffle };
      const pts = room.players.map(() => 0);
      let r = 0, cur = null, votes = {}, phase = 'talk';
      const live = () => room.players.filter((p) => p.connected);
      api.fromPhone((m, seat) => {
        if (m.t !== 'v' || phase !== 'vote' || m.r !== r || votes[seat] != null) return;
        const s = m.s | 0;
        if (s < 0 || s >= N || s === seat) return;
        votes[seat] = s;
        draw();
        if (live().every((p) => votes[p.seat] != null)) reveal();
      });
      function round() {
        r++;
        votes = {};
        phase = 'talk';
        const w = pickWord(ctxLike, api.options.cat || 'mix');
        const k = N >= 6 ? 2 : 1;
        const imps = rng.shuffle(room.players.map((p) => p.seat)).slice(0, k);
        cur = { w, imps, first: rng.int(N) };
        room.players.forEach((p) => room.sendTo(p.seat, imps.includes(p.seat)
          ? { t: 'role', r, word: null, cat: api.options.hint === 'cat' ? catName(w.cat) : null, n: k }
          : { t: 'role', r, word: w.word, cat: null, n: k }));
        draw();
      }
      function vote() {
        if (phase !== 'talk') return;
        phase = 'vote';
        room.send({ t: 'vote', r });
        draw();
      }
      function reveal() {
        if (phase !== 'vote') return;
        phase = 'done';
        const tally = room.players.map((p) => Object.values(votes).filter((s) => s === p.seat).length);
        const most = Math.max(0, ...tally);
        const top = room.players.filter((p) => tally[p.seat] === most && most > 0).map((p) => p.seat);
        const caught = top.length === 1 && cur.imps.includes(top[0]);
        room.players.forEach((p) => { if (caught ? !cur.imps.includes(p.seat) : cur.imps.includes(p.seat)) pts[p.seat] += caught ? 1 : 2; });
        cur.caught = caught;
        cur.tally = tally;
        room.send({ t: 'done', r, imps: cur.imps, word: cur.w.word, caught });
        draw();
      }
      function draw() {
        const names = (seats) => seats.map((s) => api.name(s)).join(' & ');
        let main;
        if (phase === 'talk') {
          main = [h('p', { class: 'tvg-big' }, T('Look at your phone: that is your secret.', 'Kijk op je telefoon: dat is je geheim.')),
            h('p', { class: 'tvg-sub' }, T(`Say one word each about the secret word, starting with ${api.name(cur.first)}. Not too obvious, or the imposter knows it too!`, `Zeg ieder één woord over het geheime woord, te beginnen bij ${api.name(cur.first)}. Niet te duidelijk, anders weet de imposter het ook!`)),
            cur.imps.length > 1 ? h('p', { class: 'tvg-sub' }, T('There are 2 imposters this round.', 'Er zijn deze ronde 2 imposters.')) : null,
            h('div', { class: 'tvg-row' }, h('button', { class: 'btn primary lg', type: 'button', onclick: vote }, T('Everyone said a word: vote!', 'Iedereen heeft iets gezegd: stemmen!')))];
        } else if (phase === 'vote') {
          const n = Object.keys(votes).length;
          main = [h('p', { class: 'tvg-big' }, T('Vote on your phone: who is the imposter?', 'Stem op je telefoon: wie is de imposter?')),
            h('p', { class: 'tvg-sub', 'aria-live': 'polite' }, T(`${n} of ${live().length} voted`, `${n} van ${live().length} gestemd`)),
            h('div', { class: 'tvg-row' }, h('button', { class: 'btn lg', type: 'button', onclick: reveal }, T('Reveal now', 'Nu onthullen')))];
        } else {
          main = [h('p', { class: 'tvg-big' }, cur.caught ? T(`Caught! ${names(cur.imps)} was the imposter.`, `Betrapt! ${names(cur.imps)} was de imposter.`) : T(`${names(cur.imps)} got away with it!`, `${names(cur.imps)} kwam ermee weg!`)),
            h('p', { class: 'tvg-sub' }, T('The secret word was: ', 'Het geheime woord was: '), h('b', null, cur.w.word)),
            h('div', { class: 'tvg-row' },
              h('button', { class: 'btn primary lg', type: 'button', onclick: round }, T('Next round', 'Volgende ronde')),
              h('button', { class: 'btn lg', type: 'button', onclick: () => api.lobby() }, T('Back to the room', 'Terug naar de kamer')))];
        }
        stage.replaceChildren(h('div', { class: 'tvg-cols' },
          h('div', { class: 'tvg-card' }, h('div', { class: 'tvg-row' }, h('span', { class: 'sx-chip' }, T(`Round ${r}`, `Ronde ${r}`))), main),
          h('div', { class: 'tvg-card' }, h('h2', { class: 'tv-h' }, T('Points', 'Punten')),
            api.board(pts, (s) => (phase === 'done' && cur.tally[s] ? h('span', { class: 'tvg-sub' }, '🗳 ' + cur.tally[s]) : null)))));
      }
      round();
    },
    phone(stage, room, info, api) {
      const h = App.h;
      let r = 0, role = null, voted = -1;
      const show = (...kids) => stage.replaceChildren(h('div', { class: 'tvg-phone', 'aria-live': 'polite' }, kids));
      function secret() {
        return role.word
          ? [h('p', { class: 'tvg-sub' }, T('The secret word', 'Het geheime woord')), h('div', { class: 'tvg-secret' }, role.word)]
          : [h('p', { class: 'tvg-sub' }, T('You are…', 'Jij bent…')), h('div', { class: 'tvg-secret' }, T('the imposter', 'de imposter')),
            h('p', { class: 'tvg-sub' }, role.cat ? T(`Hint: the category is ${role.cat}. Blend in!`, `Hint: de categorie is ${role.cat}. Val niet op!`) : T('Listen well and bluff along.', 'Luister goed en bluf mee.'))];
      }
      api.fromScreen((m) => {
        if (m.t === 'role') {
          r = m.r | 0;
          voted = -1;
          role = { word: m.word == null ? null : String(m.word), cat: m.cat == null ? null : String(m.cat) };
          show(...secret(), h('p', { class: 'tvg-sub' }, T('Keep your screen to yourself.', 'Houd je scherm voor jezelf.')));
        } else if (m.t === 'vote' && role && m.r === r) {
          const drawVote = () => show(h('p', { class: 'tvg-big' }, T('Who is the imposter?', 'Wie is de imposter?')),
            h('div', { class: 'tvg-opts' }, room.players.filter((p) => p.seat !== room.seat).map((p) => h('button', {
              class: 'tvg-opt', type: 'button', 'aria-pressed': String(voted === p.seat), disabled: voted >= 0, style: { '--oc': p.seatColor },
              onclick: () => { if (voted >= 0) return; voted = p.seat; room.sendToHost({ t: 'v', r, s: p.seat }); drawVote(); },
            }, h('kbd', null, String(p.name || '?').slice(0, 1).toUpperCase()), h('span', null, p.name)))),
            voted >= 0 ? h('p', { class: 'tvg-sub' }, T('Vote cast. Look at the big screen!', 'Gestemd. Kijk op het grote scherm!')) : null);
          drawVote();
        } else if (m.t === 'done' && m.r === r && role) {
          const me = Array.isArray(m.imps) && m.imps.includes(room.seat);
          show(h('p', { class: 'tvg-big' }, me ? (m.caught ? T('You were caught!', 'Je bent betrapt!') : T('You got away with it!', 'Je kwam ermee weg!')) : m.caught ? T('You caught the imposter!', 'Jullie hebben de imposter!') : T('The imposter got away…', 'De imposter is ontsnapt…')),
            h('p', { class: 'tvg-sub' }, T('The word was: ', 'Het woord was: '), h('b', null, String(m.word || ''))));
        }
      });
      show(h('p', { class: 'tvg-big' }, T('Get ready…', 'Maak je klaar…')));
    },
  };

  App.register({
    id: 'imposter',
    name: T('Imposter', 'Imposter'),
    cat: 'words',
    by: 'IAMichan',
    added: '2026-12-09',
    changes: [{ by: 'IAMichan', date: '2026-12-09', what: T('Big screen: every phone shows its own secret, the TV runs the round and the vote.', 'Groot scherm: elke telefoon toont zijn eigen geheim, de tv leidt de ronde en de stemming.') }, { by: 'IAMichan', date: '2026-12-09', what: T('Set up a game step by step: one question per screen, then an overview with Change and Start.', 'Stel een potje stap voor stap in: één vraag per scherm, daarna een overzicht met Wijzig en Start.') }],
    desc: T('Everyone knows the secret word, except the imposter. Say one word each, then point at the faker.', 'Iedereen kent het geheime woord, behalve de imposter. Zeg elk één woord en wijs dan de bluffer aan.'),
    tags: 'imposter impostor undercover spy spion bluf bluff party feest group groep word woord pass phone telefoon doorgeven social deduction among us chameleon kameleon spyfall',
    badge: T('New', 'Nieuw'),
    icon: ICON,
    art: ART,
    players: { min: MIN, max: MAX },
    // points and choices only change the game in the Sandbox; the suspense before the verdict is just drama
    tune: [
      { key: 'crew', name: T('Points for the crew', 'Punten voor de groep'), desc: T('What every crew member gets when the imposter is caught.', 'Wat elk groepslid krijgt als de imposter betrapt wordt.'), min: 0, max: 5, step: 1, def: 1 },
      { key: 'imp', name: T('Points for the imposter', 'Punten voor de imposter'), desc: T('What an imposter gets for getting away.', 'Wat een imposter krijgt als hij ontsnapt.'), min: 0, max: 5, step: 1, def: 2 },
      { key: 'steal', name: T('Points for a stolen win', 'Punten voor gestolen winst'), desc: T('What a caught imposter gets for guessing the word.', 'Wat een betrapte imposter krijgt als hij het woord raadt.'), min: 0, max: 6, step: 1, def: 3 },
      { key: 'choices', name: T('Words to guess from', 'Woorden om uit te raden'), desc: T('How many words a caught imposter picks from. Fewer is easier.', 'Uit hoeveel woorden een betrapte imposter kiest. Minder is makkelijker.'), min: 2, max: 12, step: 2, def: 6 },
      { key: 'two', name: T('2 imposters from', '2 imposters vanaf'), desc: T('From how many players you can pick 2 imposters.', 'Vanaf hoeveel spelers je 2 imposters kunt kiezen.'), min: 4, max: 12, step: 1, def: 6, restart: true, fmt: (v) => T(`${v} players`, `${v} spelers`) },
      { key: 'drama', name: T('Suspense', 'Spanning'), desc: T('How long the phone waits before it says who the suspect is.', 'Hoe lang de telefoon wacht voordat hij zegt wie de verdachte is.'), min: 0.4, max: 4, step: 0.1, def: 1.5, feel: true, fmt: (v) => `${v.toFixed(1)} s` },
    ],
    setup: true,
    surprise: false, // needs a group: not for 'Surprise me'
    online: false, // one phone that goes round
    async: false,
    help: T(`<p>A party game for 3 to 12 players and one phone. Everyone gets the same secret word, except the <b>imposter</b>, who doesn't know it.</p>
      <ol><li><b>Look at your card.</b> Pass the phone round. Tap the card to see it (or hold it to peek), then hide it and pass the phone on.</li>
      <li><b>Say one word each.</b> The phone shows who starts. Going round, everyone says one word that fits the secret word. Not too obvious, or the imposter catches on! The imposter has to bluff.</li>
      <li><b>Vote.</b> On three, everyone points at their suspect. Tap the player with the most fingers.</li>
      <li><b>Last chance.</b> A caught imposter may guess the word once. Right? Then the imposter steals the win.</li></ol>
      <h4>Points</h4>
      <ul><li>Crew wins: <b>+1</b> for every crew member.</li><li>Imposter not caught: <b>+2</b> for each imposter. Stolen with the right guess: <b>+3</b>.</li></ul>
      <h4>Options</h4>
      <ul><li><b>Hint</b>: the imposter sees nothing, the category, or plays <i>undercover</i>: they get a related word (tiger instead of lion) and don't know they're the imposter.</li>
      <li>From 6 players: 2 imposters, or a random 1 or 2 so nobody knows how many there are.</li>
      <li>A timer of 1 to 3 minutes for talking, or no timer at all.</li></ul>`,
    `<p>Een feestspel voor 3 tot 12 spelers en één telefoon. Iedereen krijgt hetzelfde geheime woord, behalve de <b>imposter</b>: die weet het niet.</p>
      <ol><li><b>Bekijk je kaart.</b> Geef de telefoon rond. Tik op de kaart om hem te zien (of houd hem ingedrukt om te spieken), verberg hem en geef de telefoon door.</li>
      <li><b>Zeg elk één woord.</b> De telefoon laat zien wie begint. Om de beurt zegt iedereen één woord dat bij het geheime woord past. Niet te makkelijk, anders snapt de imposter het! De imposter moet bluffen.</li>
      <li><b>Stem.</b> Tel tot drie en wijs allemaal je verdachte aan. Tik op de speler met de meeste vingers.</li>
      <li><b>Laatste kans.</b> Een betrapte imposter mag één keer het woord raden. Goed? Dan pikt de imposter alsnog de winst in.</li></ol>
      <h4>Punten</h4>
      <ul><li>De groep wint: <b>+1</b> voor iedereen die geen imposter was.</li><li>Imposter niet betrapt: <b>+2</b> per imposter. Gestolen met het goede woord: <b>+3</b>.</li></ul>
      <h4>Opties</h4>
      <ul><li><b>Hint</b>: de imposter ziet niets, de categorie, of speelt <i>undercover</i>: die krijgt een verwant woord (tijger in plaats van leeuw) en weet zelf niet dat hij de imposter is.</li>
      <li>Vanaf 6 spelers: 2 imposters, of willekeurig 1 of 2, zodat niemand weet hoeveel het er zijn.</li>
      <li>Een timer van 1 tot 3 minuten om te praten, of helemaal geen timer.</li></ul>`),
    controls: [
      { keys: ['Arrows', 'Tab'], pad: 'dpad', do: T('Move between buttons', 'Tussen knoppen bewegen') },
      { keys: 'Enter', pad: 'A', touch: T('Tap the card, hold it to peek', 'Tik op de kaart, houd vast om te spieken'), do: T('Look at your card', 'Je kaart bekijken') },
      { touch: T('Tap Hide and pass on', 'Tik op Verberg en geef door'), do: T('Pass the phone on', 'Telefoon doorgeven') },
      { touch: T('Tap Vote, then the suspect', 'Tik op Stemmen en dan op de verdachte'), do: T('Vote out a suspect', 'Verdachte wegstemmen') },
    ],
    bestLabel: (rec) => { const v = rec.get('stat:games', 0); return v ? T(v + (v === 1 ? ' game' : ' games'), v + (v === 1 ? ' potje' : ' potjes')) : null; },
    achievements: [
      { id: 'steal', name: T('Word Thief', 'Woordendief'), desc: T('Get caught as the imposter and still steal the win by guessing the word.', 'Word betrapt als imposter en pik toch de winst in door het woord te raden.'), icon: 'bolt', test: (e) => !!(e.data && e.data.steals >= 1) },
      { id: 'sharp', name: T('Sharp Eyes', 'Scherpe blik'), desc: T('Catch the imposter 5 rounds in a row.', 'Betrap de imposter 5 rondes achter elkaar.'), icon: 'flame', test: (e) => !!(e.data && e.data.streak >= 5) },
      { id: 'long', name: T('Long Night', 'Lange avond'), desc: T('Play 10 rounds in one game.', 'Speel 10 rondes in één potje.'), icon: 'clock', test: (e) => !!(e.data && e.data.rounds >= 10) },
      { id: 'crowd', name: T('Full House', 'Volle bak'), desc: T('Play Imposter with 12 players.', 'Speel Imposter met 12 spelers.'), icon: 'users', test: (e) => !!(e.data && e.data.n >= 12) },
    ],
    css,
    tv: TV,

    mount(root, ctx) {
      const { h } = ctx;
      const ico = (n) => App.icon(n);
      const calm = () => App.reducedMotion();
      const app = h('div', { class: 'imposter' });
      root.appendChild(app);
      const show = (...kids) => { ctx.put(app, kids); window.scrollTo(0, 0); };

      /* ---------- players and settings ---------- */
      const fromShell = ctx.mode === 'local' && Array.isArray(ctx.players) && ctx.players.length >= MIN;
      const defName = (i) => T('Player ', 'Speler ') + (i + 1);
      let names = (() => {
        if (fromShell) return ctx.players.slice(0, MAX).map((p) => String(p.name || ''));
        const saved = ctx.setting('names', null);
        if (Array.isArray(saved) && saved.length >= MIN && saved.length <= MAX && saved.every((s) => typeof s === 'string')) return saved.slice();
        return [0, 1, 2, 3].map(defName);
      })();
      const avatars = fromShell ? ctx.players.slice(0, MAX).map((p) => p.avatar || '') : [];
      const S = {
        imps: ctx.setting('imps', '1'),
        cat: CATS.some((c) => c[0] === ctx.setting('cat', 'mix')) ? ctx.setting('cat', 'mix') : 'mix',
        hint: HINTS.some((x) => x[0] === ctx.setting('hint', 'cat')) ? ctx.setting('hint', 'cat') : 'cat',
        time: TIMES.some((x) => x[0] === +ctx.setting('time', 2)) ? +ctx.setting('time', 2) : 2,
      };
      const set = (k, v) => { S[k] = v; ctx.setSetting(k, v); };

      /** Clean names: trimmed, not empty, no doubles. */
      function cleanNames() {
        const seen = new Set();
        return names.map((raw, i) => {
          let n = String(raw || '').replace(/\s+/g, ' ').trim().slice(0, NAME_LEN) || defName(i);
          if (seen.has(n.toLowerCase())) { let k = 2; while (seen.has((n + ' ' + k).toLowerCase())) k++; n = n + ' ' + k; }
          seen.add(n.toLowerCase());
          return n;
        });
      }

      /* ---------- the game state ---------- */
      let G = null; // { players: [{ name, avatar }], pts, round, lastImps, streak, bestStreak, steals, impWins }
      let R = null; // the current round: { imps, cat, word, decoy, starter, order }
      const nameOf = (i) => G.players[i].name;
      /** First letter of a name; the number for default names like 'Player 3'. */
      const initial = (nm) => { const s = String(nm || '').trim(); const m = /^(?:Player|Speler) (\d+)$/.exec(s); return m ? m[1] : s.charAt(0).toUpperCase() || '?'; };
      function av(i, big) {
        const p = G ? G.players[i] : { name: names[i], avatar: avatars[i] };
        if (p.avatar) return h('span', { class: 'imposter-av emoji' + (big ? ' big' : ''), 'aria-hidden': 'true' }, App.profile.art(p.avatar));
        return h('span', { class: 'imposter-av' + (big ? ' big' : ''), 'aria-hidden': 'true', style: { background: 'var(' + COLS[i % COLS.length] + ')' } }, initial(p.name));
      }
      const two = () => ctx.tune('two'); // from this many players there may be 2 imposters
      const nImps = () => (G.players.length >= two() ? (S.imps === '2' ? 2 : S.imps === 'rand' ? 1 + ctx.rand(2) : 1) : 1);

      /* ---------- setup: a wizard (players, words, the imposter, timer), then an overview with Start ---------- */
      const impLabel = () => (names.length < two() || S.imps === '1' ? T('1 imposter', '1 imposter')
        : S.imps === '2' ? T('2 imposters', '2 imposters') : T('1 or 2 imposters', '1 of 2 imposters'));
      const impInfo = () => (names.length < two() ? T(`1 imposter. From ${two()} players you can pick 2.`, `1 imposter. Vanaf ${two()} spelers kun je er 2 kiezen.`)
        : S.imps === 'rand' ? T('Nobody knows if there are 1 or 2 imposters.', 'Niemand weet of er 1 of 2 imposters zijn.')
        : S.imps === '2' ? T('2 imposters: catching one of them is enough.', '2 imposters: één van hen betrappen is genoeg.')
        : T('1 imposter.', '1 imposter.'));
      const labelOf = (list, v) => (list.find((o) => o[0] === v) || list[0])[1];
      function playersBody() {
        const n = () => names.length;
        const count = h('b');
        const list = h('div', { class: 'imposter-names' });
        const minus = h('button', { class: 'btn', type: 'button', 'aria-label': T('One player less', 'Eén speler minder'), onclick: () => { if (n() > MIN) { names.pop(); ctx.sfx.tap(); draw(); } } }, '−');
        const plus = h('button', { class: 'btn', type: 'button', 'aria-label': T('One player more', 'Eén speler meer'), onclick: () => {
          if (n() >= MAX) return;
          names.push(defName(n())); ctx.sfx.tap(); draw();
          const last = list.lastElementChild; if (last) { last.focus(); last.select(); }
        } }, '+');
        const draw = () => {
          count.textContent = T(n() + ' players', n() + ' spelers');
          minus.disabled = n() <= MIN; plus.disabled = n() >= MAX;
          list.replaceChildren(...names.map((nm, i) => h('input', { class: 'input', value: nm, maxlength: NAME_LEN, autocomplete: 'off', enterkeyhint: 'next', 'aria-label': T('Name of player ', 'Naam van speler ') + (i + 1),
            oninput: (e) => { names[i] = e.target.value; },
            onfocus: (e) => { if (e.target.value === defName(i)) e.target.select(); },
            onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); const nx = list.children[i + 1]; if (nx) nx.focus(); else e.target.blur(); } } })));
        };
        draw();
        return [h('div', { class: 'imposter-step' }, minus, count, plus), list];
      }
      function setup() {
        const players = {
          label: T('Players', 'Spelers'),
          title: T('Who is playing?', 'Wie spelen er mee?'),
          hint: T(`${MIN} to ${MAX} players, passing this device round. Tap a name to change it.`, `${MIN} tot ${MAX} spelers, die dit toestel doorgeven. Tik op een naam om hem te veranderen.`),
          body: fromShell ? null : playersBody,
          summary: () => (fromShell
            ? h('div', { class: 'imposter-chips' }, names.map((nm, i) => h('span', { class: 'imposter-chip' }, av(i), h('span', null, nm))))
            : cleanNames().join(', ')),
        };
        const words = {
          label: T('Words', 'Woorden'),
          title: T('Which secret words?', 'Welke geheime woorden?'),
          hint: T('The secret word comes from this category.', 'Het geheime woord komt uit deze categorie.'),
          body: () => h('div', { class: 'imposter-cats' }, ctx.cards(CATS, S.cat, (v) => set('cat', v), T('Category', 'Categorie'))),
          summary: () => catName(S.cat),
        };
        const imposter = {
          label: T('Imposter', 'Imposter'),
          title: T('How does the imposter play?', 'Hoe speelt de imposter?'),
          hint: T('More imposters and less help make it harder for them, or for you.', 'Meer imposters en minder hulp maken het lastiger, voor hen of voor jullie.'),
          body: () => {
            const info = h('small', { class: 'imposter-info' }, impInfo());
            const count = names.length >= two()
              ? ctx.seg([['1', '1'], ['2', '2'], ['rand', T('1 or 2', '1 of 2')]], S.imps, (v) => { set('imps', v); info.textContent = impInfo(); })
              : null;
            return [h('b', { class: 'imposter-sub' }, T('How many imposters?', 'Hoeveel imposters?')), count, info,
              h('b', { class: 'imposter-sub' }, T('Hint for the imposter', 'Hint voor de imposter')),
              ctx.cards(HINTS.map(([v, l]) => [v, l, HINT_INFO[v]]), S.hint, (v) => set('hint', v), T('Hint for the imposter', 'Hint voor de imposter'))];
          },
          summary: () => impLabel() + ' · ' + T('hint: ', 'hint: ') + labelOf(HINTS, S.hint).toLowerCase(),
        };
        const timer = {
          label: T('Timer', 'Timer'),
          title: T('A timer for talking?', 'Een timer om te praten?'),
          hint: T('After the cards, everyone says one word and you talk about it. A timer keeps the round short.', 'Na de kaarten zegt iedereen één woord en praten jullie erover. Een timer houdt de ronde kort.'),
          body: () => ctx.seg(TIMES, S.time, (v) => set('time', v)),
          summary: () => (S.time ? T(`${S.time} min to talk`, `${S.time} min praten`) : T('No timer', 'Geen timer')),
        };
        const wizard = ctx.wizard({
          steps: [players, words, imposter, timer],
          remember: 'setup',
          done: { label: T('Start', 'Start'), icon: 'play', onClick: start },
        });
        show(h('div', { class: 'imposter-card' },
          h('div', { class: 'imposter-hero', html: '<svg viewBox="0 0 48 48" aria-hidden="true">' + ART + '</svg>' }),
          h('h3', null, T('Imposter', 'Imposter')),
          h('p', null, T("Everyone gets the same secret word, except the imposter. Say one word each and find out who's bluffing.", 'Iedereen krijgt hetzelfde geheime woord, behalve de imposter. Zeg elk één woord en ontdek wie er bluft.')),
          h('div', { class: 'imposter-how' },
            h('div', null, h('b', null, '1'), T('Look at your card', 'Bekijk je kaart')),
            h('div', null, h('b', null, '2'), T('One word each', 'Elk één woord')),
            h('div', null, h('b', null, '3'), T('Point at the imposter', 'Wijs de imposter aan')))),
        h('div', { class: 'imposter-card imposter-wiz' }, wizard));
      }

      function start() {
        names = cleanNames();
        if (!fromShell) ctx.setSetting('names', names);
        G = { players: names.map((name, i) => ({ name, avatar: avatars[i] || '' })), pts: names.map(() => 0), round: 0, lastImps: [], streak: 0, bestStreak: 0, steals: 0, impWins: 0 };
        ctx.sfx.good();
        newRound();
      }

      /* ---------- a round: deal, reveal, talk, vote ---------- */
      function newRound() {
        const N = G.players.length, k = nImps();
        let pool = G.players.map((_, i) => i).filter((i) => !G.lastImps.includes(i));
        if (pool.length < k + 1) pool = G.players.map((_, i) => i);
        const imps = ctx.shuffle(pool.slice()).slice(0, k).sort((a, b) => a - b);
        const w = pickWord(ctx, S.cat);
        const first = G.round % N; // the phone goes round, starting one seat further every round
        R = Object.assign({ imps, starter: ctx.rand(N), order: G.players.map((_, i) => (first + i) % N), hint: S.hint, pickedCat: S.cat }, w);
        reveal();
      }

      function reveal() {
        const N = G.players.length;
        const ov = h('div', { class: 'imposter-play', role: 'dialog', 'aria-modal': 'true', 'aria-label': T('Look at your card', 'Bekijk je kaart') });
        root.appendChild(ov);
        if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
        let step = 0;
        const top = () => h('div', { class: 'imposter-top' },
          h('button', { class: 'btn ghost imposter-x', type: 'button', 'aria-label': T('Stop this round', 'Deze ronde stoppen'), title: T('Stop this round', 'Deze ronde stoppen'), onclick: abort }, ico('x')),
          h('div', { class: 'imposter-dots', 'aria-hidden': 'true' }, R.order.map((_, i) => h('i', { class: i < step ? 'on' : '' }))),
          h('span', null, Math.min(step + 1, N) + ' / ' + N));
        function abort() {
          App.modal((close) => [h('h2', null, T('Stop this round?', 'Deze ronde stoppen?')),
            h('p', { class: 'sub' }, T('Nobody gets points for it. You can start a new round right away.', 'Niemand krijgt er punten voor. Je kunt meteen een nieuwe ronde beginnen.')),
            h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: close }, T('Keep playing', 'Verder spelen')),
              h('button', { class: 'btn danger', onclick: () => { close(); ov.remove(); scores(null); } }, T('Stop', 'Stoppen')))]);
        }
        function pass() {
          const i = R.order[step];
          ov.replaceChildren(top(), h('div', { class: 'imposter-stage' },
            av(i, true),
            h('p', null, step === 0 ? T('Hand the phone to', 'Geef de telefoon aan') : T('Pass the phone to', 'Geef de telefoon door aan')),
            h('h2', null, nameOf(i)),
            h('p', null, T("Make sure nobody else can see the screen.", 'Zorg dat niemand anders het scherm kan zien.')),
            h('button', { class: 'btn primary block lg', type: 'button', onclick: () => { ctx.sfx.tap(); card(i); } }, T("I'm " + nameOf(i), 'Ik ben ' + nameOf(i)))));
        }
        function card(i) {
          const imp = R.imps.includes(i);
          const plainImp = imp && R.hint !== 'under';
          let back;
          if (plainImp) {
            const k = R.imps.length;
            back = h('div', { class: 'imposter-face imposter-back imp' },
              h('small', null, T('Shh…', 'Ssst…')),
              h('div', { class: 'imposter-word' }, T('You are the imposter!', 'Jij bent de imposter!')),
              R.hint === 'cat' ? h('em', null, T('Category: ', 'Categorie: ') + catName(R.cat)) : h('em', null, T('No hint: listen well and bluff.', 'Geen hint: luister goed en bluf.')),
              k > 1 ? h('em', null, T('There is one more imposter.', 'Er is nog een imposter.')) : null);
          } else {
            back = h('div', { class: 'imposter-face imposter-back' },
              h('small', null, R.hint === 'under' ? T('Your word', 'Jouw woord') : T('The secret word', 'Het geheime woord')),
              h('div', { class: 'imposter-word' }, imp ? R.decoy : R.word),
              h('em', null, R.hint === 'under' ? T('Is everyone saying the same word…?', 'Heeft iedereen hetzelfde woord…?') : T('Find the one who doesn\'t know it.', 'Zoek wie het niet weet.')));
          }
          const front = h('div', { class: 'imposter-face imposter-front' }, h('b', null, '?'), h('small', null, T('Tap to flip · hold to peek', 'Tik om te draaien · houd vast om te spieken')));
          const flip = h('button', { class: 'imposter-flip' + (plainImp ? ' is-imp' : ''), type: 'button', 'aria-pressed': 'false', 'aria-label': T('Your card', 'Jouw kaart') }, h('div', { class: 'imposter-inner' }, front, back));
          const note = h('p', { class: 'imposter-note', 'aria-live': 'polite' });
          const done = h('button', { class: 'btn primary block lg', type: 'button', disabled: true, onclick: next }, ico('check'), step === N - 1 ? T('Hide, everyone has seen it', 'Verbergen, iedereen heeft gekeken') : T('Hide and pass on', 'Verberg en geef door'));
          let shown = false, seen = false, downAt = 0, opened = false;
          const open = () => {
            if (shown) return;
            shown = true; flip.classList.add('shown'); flip.setAttribute('aria-pressed', 'true');
            ctx.vibrate(plainImp ? [30, 50, 30] : 20);
            if (!seen) { seen = true; done.disabled = false; ctx.sfx.tap(); }
            note.textContent = T('Tap the card again to hide it.', 'Tik nog eens op de kaart om hem te verbergen.');
          };
          const hide = () => { if (!shown) return; shown = false; flip.classList.remove('shown'); flip.setAttribute('aria-pressed', 'false'); note.textContent = ''; };
          // press = show; let go after a long press = hide again (peek); a short tap leaves it open until the next tap
          flip.addEventListener('pointerdown', (e) => {
            if (e.button > 0) return;
            opened = !shown; downAt = performance.now();
            if (opened) open();
          });
          const up = () => {
            if (!downAt) return;
            const held = performance.now() - downAt;
            downAt = 0;
            if (!opened || held > 380) hide();
          };
          flip.addEventListener('pointerup', up);
          flip.addEventListener('pointercancel', up);
          flip.addEventListener('contextmenu', (e) => e.preventDefault());
          flip.addEventListener('click', (e) => { if (e.detail === 0) { if (shown) hide(); else open(); } }); // keyboard
          ov.replaceChildren(top(), h('div', { class: 'imposter-stage' },
            h('p', null, nameOf(i)), flip, note, done));
          function next() {
            hide();
            step++;
            ctx.sfx.tap();
            if (step < N) pass(); else ready();
          }
        }
        function ready() {
          ov.replaceChildren(top(), h('div', { class: 'imposter-stage' },
            h('div', { class: 'imposter-hero', html: '<svg viewBox="0 0 48 48" aria-hidden="true">' + ART + '</svg>' }),
            h('h2', null, T('Everyone has seen their card', 'Iedereen heeft zijn kaart gezien')),
            h('p', null, T('Put the phone in the middle so everyone can see it.', 'Leg de telefoon in het midden, zodat iedereen hem kan zien.')),
            h('button', { class: 'btn primary block lg', type: 'button', onclick: () => { ov.remove(); ctx.sfx.good(); discuss(); } }, ico('play'), T('Start talking', 'Beginnen met praten'))));
        }
        pass();
      }

      function discuss() {
        const total = S.time * 60;
        const head = [];
        if (R.hint !== 'none') head.push(catName(R.cat));
        head.unshift(T('Round ', 'Ronde ') + (G.round + 1));
        let timerEl = null, bar = null, toggle = null, tick = null, left = total, deadline = 0, running = false, over = false;
        const voteBtn = h('button', { class: 'btn primary block lg', type: 'button', onclick: () => { stop(); ctx.sfx.tap(); vote(); } }, ico('users'), T('Vote', 'Stemmen'));
        const fmt = (s) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
        function stop() { running = false; if (tick) { clearInterval(tick); tick = null; } }
        function update() {
          if (!running) return;
          const ms = Math.max(0, deadline - performance.now());
          const s = Math.ceil(ms / 1000);
          if (s !== left && s <= 10 && s > 0) ctx.tone(880, 0.05, 'square', 0.03);
          left = s;
          timerEl.textContent = fmt(s);
          timerEl.classList.toggle('low', s <= 10);
          bar.style.width = (ms / (total * 1000)) * 100 + '%';
          if (ms <= 0) {
            stop(); over = true;
            timerEl.textContent = T("Time's up!", 'Tijd is om!');
            timerEl.classList.add('over');
            toggle.hidden = true;
            voteBtn.classList.add('imposter-pulse');
            ctx.tone(330, 0.4, 'triangle', 0.08);
            ctx.vibrate([80, 60, 80]);
          }
        }
        function run() {
          if (over) return;
          if (running) { stop(); toggle.replaceChildren(ico('play'), T('Continue', 'Verder')); return; }
          running = true; deadline = performance.now() + left * 1000;
          toggle.replaceChildren(ico('pause'), T('Pause', 'Pauze'));
          tick = ctx.interval(update, 200);
          update();
        }
        let timerBox = null;
        if (total) {
          timerEl = h('div', { class: 'imposter-timer', role: 'timer', 'aria-live': 'off' }, fmt(total));
          bar = h('i');
          toggle = h('button', { class: 'btn', type: 'button', onclick: run }, ico('pause'), T('Pause', 'Pauze'));
          timerBox = [timerEl, h('div', { class: 'imposter-tbar' }, bar), toggle];
        }
        show(h('div', { class: 'imposter-card' },
          h('p', null, head.join(' · ')),
          av(R.starter, true),
          h('h3', null, T(nameOf(R.starter) + ' starts', nameOf(R.starter) + ' begint')),
          h('p', { class: 'imposter-starter' }, T('Going round, everyone says one word that fits the secret word. Then the next one.', 'Om de beurt zegt iedereen één woord dat bij het geheime woord past. Dan de volgende.')),
          timerBox,
          voteBtn,
          h('p', null, T("Tip: not sure yet? Do a second round of words before you vote.", 'Tip: nog twijfels? Doe nog een rondje woorden voordat je stemt.'))));
        if (total) run();
      }

      function vote() {
        const count = h('p', { class: 'imposter-sus', 'aria-live': 'polite' });
        let counting = false;
        const cd = h('button', { class: 'btn block', type: 'button', onclick: () => {
          if (counting) return;
          counting = true;
          let k = 3;
          const go = () => {
            if (k > 0) { count.textContent = String(k); ctx.tone(k === 1 ? 660 : 520, 0.09, 'sine', 0.06); k--; ctx.timeout(go, 800); }
            else { count.textContent = T('Point!', 'Wijzen!'); ctx.sfx.good(); ctx.vibrate(40); counting = false; }
          };
          go();
        } }, T('Count down 3, 2, 1…', 'Aftellen 3, 2, 1…'));
        show(h('div', { class: 'imposter-card' },
          h('h3', null, T('Who is the imposter?', 'Wie is de imposter?')),
          h('p', null, R.imps.length > 1 || S.imps === 'rand'
            ? T('On three, everyone points at a suspect. Tap the player with the most votes. Catching one imposter is enough.', 'Op drie wijst iedereen een verdachte aan. Tik op de speler met de meeste stemmen. Eén imposter betrappen is genoeg.')
            : T('On three, everyone points at a suspect. Tap the player with the most votes.', 'Op drie wijst iedereen een verdachte aan. Tik op de speler met de meeste stemmen.')),
          cd, count,
          h('div', { class: 'imposter-grid' }, G.players.map((p, i) => h('button', { class: 'btn', type: 'button', onclick: () => accuse(i) }, av(i), h('span', null, p.name))))));
      }

      function accuse(i) {
        const caught = R.imps.includes(i);
        const sus = h('div', { class: 'imposter-sus' }, T(nameOf(i) + ' is…', nameOf(i) + ' is…'));
        const box = h('div', { class: 'imposter-card' }, av(i, true), sus);
        show(box);
        ctx.vibrate(20);
        const delay = calm() ? 400 : ctx.tune('drama') * 1000;
        if (!calm()) { ctx.tone(392, 0.12, 'sine', 0.05); ctx.timeout(() => ctx.tone(440, 0.12, 'sine', 0.05), delay * 0.3); ctx.timeout(() => ctx.tone(494, 0.12, 'sine', 0.05), delay * 0.6); }
        ctx.timeout(() => {
          const undercover = R.hint === 'under';
          sus.remove();
          box.append(
            h('div', { class: 'imposter-verdict ' + (caught ? 'imp' : 'crew') }, caught
              ? (undercover ? T('…undercover!', '…undercover!') : T('…the imposter!', '…de imposter!'))
              : T('…not the imposter!', '…niet de imposter!')),
            caught && undercover ? h('p', null, T(nameOf(i) + "'s word was ", 'Het woord van ' + nameOf(i) + ' was ') + R.decoy + '.') : null,
            caught
              ? h('p', null, T('One last chance: if ' + nameOf(i) + ' guesses the secret word, the imposters win after all.', 'Nog één kans: raadt ' + nameOf(i) + ' het geheime woord, dan winnen de imposters alsnog.'))
              : h('p', null, T(nameOf(i) + ' was in the crew. The imposter got away!', nameOf(i) + ' hoorde bij de groep. De imposter is ontsnapt!')),
            h('button', { class: 'btn primary block lg', type: 'button', onclick: () => (caught ? guess(i) : result({ type: 'wrong', voted: i })) },
              ico('arrowR'), caught ? T(nameOf(i) + ' guesses the word', nameOf(i) + ' raadt het woord') : T('See who it was', 'Bekijk wie het was')));
          if (caught) { ctx.sfx.good(); ctx.vibrate([30, 40, 30]); } else { ctx.sfx.bad(); ctx.vibrate([60, 40, 60]); }
        }, delay);
      }

      function guess(i) {
        const undercover = R.hint === 'under';
        let picked = false;
        const opts = guessOptions(ctx, R, undercover, ctx.tune('choices'));
        const grid = h('div', { class: 'imposter-grid' }, opts.map((w) => h('button', { class: 'btn', type: 'button', onclick: (e) => {
          if (picked) return;
          picked = true;
          const ok = w === R.word;
          e.currentTarget.classList.add(ok ? 'ok' : 'bad');
          if (!ok) Array.from(grid.children).forEach((b) => { if (b.textContent === R.word) b.classList.add('ok'); });
          if (ok) { ctx.sfx.win(); ctx.vibrate([30, 40, 30, 40, 60]); } else { ctx.sfx.bad(); ctx.vibrate(60); }
          ctx.timeout(() => result({ type: ok ? 'steal' : 'caught', voted: i }), calm() ? 500 : 1100);
        } }, w)));
        show(h('div', { class: 'imposter-card' },
          av(i, true),
          h('h3', null, T(nameOf(i) + ', one guess!', nameOf(i) + ', één gok!')),
          h('p', null, undercover ? T('Which word did the others have?', 'Welk woord hadden de anderen?') : T('What is the secret word?', 'Wat is het geheime woord?')),
          grid));
      }

      function result(res) {
        const impWin = res.type !== 'caught';
        const plus = G.players.map(() => 0);
        G.players.forEach((_, i) => {
          const imp = R.imps.includes(i);
          if (impWin && imp) plus[i] = res.type === 'steal' && i === res.voted ? ctx.tune('steal') : ctx.tune('imp');
          else if (!impWin && !imp) plus[i] = ctx.tune('crew');
        });
        plus.forEach((p, i) => { G.pts[i] += p; });
        if (impWin) { G.streak = 0; G.impWins++; } else { G.streak++; G.bestStreak = Math.max(G.bestStreak, G.streak); }
        if (res.type === 'steal') G.steals++;
        G.round++;
        G.lastImps = R.imps.slice();
        if (!impWin) ctx.sfx.win(); else { ctx.tone(330, 0.15, 'triangle', 0.07); ctx.timeout(() => ctx.tone(262, 0.3, 'triangle', 0.07), 160); }
        scores(Object.assign({ impWin, plus }, res));
      }

      /** Scoreboard after a round (res) or after a stopped round (null). */
      function scores(res) {
        const kids = [];
        if (res) {
          const many = R.imps.length > 1;
          const impNames = R.imps.map(nameOf).join(T(' and ', ' en '));
          const v = nameOf(res.voted);
          const title = res.impWin ? (many ? T('The imposters win!', 'De imposters winnen!') : T('The imposter wins!', 'De imposter wint!')) : T('The crew wins!', 'De groep wint!');
          const why = res.type === 'steal' ? T(v + ' was caught, but guessed the word!', v + ' werd betrapt, maar raadde het woord!')
            : res.type === 'caught' ? T(v + ' was caught and guessed wrong.', v + ' werd betrapt en raadde fout.')
            : T('You voted out ' + v + ', who was in the crew.', 'Jullie wezen ' + v + ' aan, maar die hoorde bij de groep.');
          kids.push(h('div', { class: 'imposter-banner ' + (res.impWin ? 'imp' : 'crew') }, h('b', null, title), h('span', null, why)),
            h('div', { class: 'imposter-row2' },
              h('div', { class: 'imposter-reveal' }, h('small', null, T('Secret word', 'Geheime woord')), h('b', { class: 'imposter-secret' }, R.word)),
              h('div', { class: 'imposter-reveal' }, h('small', null, many ? T('Imposters', 'Imposters') : T('Imposter', 'Imposter')), h('b', null, impNames))),
            R.hint === 'under' ? h('p', null, T('Undercover word: ', 'Undercoverwoord: ') + R.decoy) : null);
        } else kids.push(h('h3', null, T('Round stopped', 'Ronde gestopt')));
        const order = G.players.map((_, i) => i).sort((a, b) => G.pts[b] - G.pts[a] || a - b);
        const top = G.pts[order[0]];
        kids.push(h('ol', { class: 'imposter-board', 'aria-label': T('Scores', 'Stand') }, order.map((i) => h('li', { class: G.round && G.pts[i] === top && top > 0 ? 'lead' : '' },
          av(i), h('span', { class: 'nm' }, nameOf(i)),
          res && R.imps.includes(i) ? h('span', { class: 'tag' }, T('imposter', 'imposter')) : null,
          res ? h('span', { class: 'plus' }, res.plus[i] ? '+' + res.plus[i] : '') : null,
          h('b', { class: 'pts' }, String(G.pts[i]))))));
        kids.push(h('button', { class: 'btn primary block lg', type: 'button', onclick: () => { ctx.sfx.tap(); newRound(); } }, ico('restart'), T('Next round', 'Volgende ronde')));
        if (G.round > 0) kids.push(h('button', { class: 'btn block', type: 'button', onclick: end }, ico('trophy'), T('End game', 'Spel afsluiten')));
        else kids.push(h('button', { class: 'btn block', type: 'button', onclick: () => { G = null; setup(); } }, ico('settings'), T('Settings', 'Instellingen')));
        show(h('div', { class: 'imposter-card' }, kids));
      }

      function end() {
        const pts = G.pts.slice();
        const order = G.players.map((_, i) => i).sort((a, b) => pts[b] - pts[a] || a - b);
        const w = order[0];
        const tie = order.length > 1 && pts[order[1]] === pts[w];
        ctx.setStat('games', ctx.stat('games', 0) + 1);
        const N = G.players.length;
        ctx.finish({
          win: true, winner: tie ? -1 : w, ranking: order, points: pts,
          data: { n: N, rounds: G.round, steals: G.steals, streak: G.bestStreak, impWins: G.impWins },
          title: tie ? T('A tie at the top', 'Gedeelde eerste plaats') : T(nameOf(w) + ' wins', nameOf(w) + ' wint'),
          text: T(N + ' players · ' + G.round + (G.round === 1 ? ' round' : ' rounds'), N + ' spelers · ' + G.round + (G.round === 1 ? ' ronde' : ' rondes')),
          stats: order.map((i) => [nameOf(i), pts[i] + (pts[i] === 1 ? T(' point', ' punt') : T(' points', ' punten'))]),
        });
      }

      setup();
    },
  });
})(window.App);
