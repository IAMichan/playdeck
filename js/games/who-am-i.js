/* Who am I?: a party guessing game for one device (like "Heads Up").
   One player holds the phone against their forehead with the screen facing the others, who give hints.
   Tilt down (screen to the floor) = correct, tilt up (screen to the ceiling) = pass. Taps and keys work too.
   - Tilt: the screen normal's angle to the horizon, computed from beta/gamma as a gravity vector, so it is
     continuous in portrait and landscape (no jump where gamma wraps at ±90°). Calibrated to the position at
     the end of the 3-2-1 countdown; one tilt counts once and the phone has to come back to neutral first.
   - Together (2 to 8 players, mode 'local'): everyone takes turns, a point per word guessed, ranking at the end.
   - Alone: a practice round with a score. */
(function (App) {
  'use strict';
  const T = App.T;
  const L = (s) => s.split('|');

  /* ---------- content: per language, picked with App.lang ---------- */
  const WORDS = {
    en: {
      animals: L('Elephant|Giraffe|Lion|Tiger|Zebra|Kangaroo|Koala|Panda|Penguin|Polar bear|Dolphin|Shark|Whale|Octopus|Jellyfish|Crocodile|Snake|Turtle|Frog|Chameleon|Owl|Eagle|Parrot|Flamingo|Peacock|Ostrich|Swan|Duck|Chicken|Cow|Pig|Sheep|Goat|Horse|Donkey|Rabbit|Hamster|Guinea pig|Cat|Dog|Mouse|Squirrel|Hedgehog|Fox|Wolf|Brown bear|Deer|Moose|Camel|Hippo|Rhino|Gorilla|Monkey|Sloth|Bat|Bee|Butterfly|Spider|Snail|Ladybird|Crab|Seal|Lobster|Stork|Mole'),
      people: L('Albert Einstein|Leonardo da Vinci|Cleopatra|Napoleon|William Shakespeare|Mozart|Beethoven|Marie Curie|Isaac Newton|Charles Darwin|Queen Elizabeth II|Nelson Mandela|Martin Luther King|Mahatma Gandhi|Abraham Lincoln|Barack Obama|Taylor Swift|Beyoncé|Michael Jackson|Elvis Presley|Madonna|Lady Gaga|Ed Sheeran|Adele|Rihanna|Freddie Mercury|David Bowie|Bob Marley|Lionel Messi|Cristiano Ronaldo|Serena Williams|Usain Bolt|Michael Jordan|Roger Federer|Muhammad Ali|Simone Biles|Lewis Hamilton|Pelé|Walt Disney|Charlie Chaplin|Marilyn Monroe|Tom Hanks|Leonardo DiCaprio|Meryl Streep|Oprah Winfrey|Steve Jobs|Bill Gates|Frida Kahlo|Pablo Picasso|Vincent van Gogh|Neil Armstrong|Amelia Earhart|Florence Nightingale|Julius Caesar|Christopher Columbus|J.K. Rowling|Agatha Christie|Stephen Hawking|Dolly Parton|Elton John|Shakira|Roald Dahl|Anne Frank|Max Verstappen|David Attenborough'),
      films: L('Titanic|Star Wars|Harry Potter|The Lion King|Frozen|Toy Story|Jurassic Park|Finding Nemo|Shrek|The Simpsons|Friends|Stranger Things|Game of Thrones|The Lord of the Rings|Jaws|E.T.|Back to the Future|The Matrix|Home Alone|Mamma Mia!|Grease|The Wizard of Oz|Mary Poppins|Pirates of the Caribbean|Spider-Man|Batman|Superman|Wonder Woman|The Avengers|Black Panther|Barbie|The Crown|The Office|Mr. Bean|Sherlock|Doctor Who|Downton Abbey|Ghostbusters|Indiana Jones|James Bond|Rocky|The Godfather|Forrest Gump|Up|Inside Out|Coco|Moana|Ratatouille|Cars|Minions|Paddington|Wallace & Gromit|Peppa Pig|SpongeBob|Bluey|Wednesday|The Hunger Games|Top Gun|Dune|Bridgerton|Paw Patrol'),
      jobs: L('Doctor|Nurse|Teacher|Firefighter|Police officer|Pilot|Astronaut|Chef|Baker|Butcher|Farmer|Fisherman|Hairdresser|Dentist|Vet|Pharmacist|Plumber|Electrician|Carpenter|Painter|Builder|Mechanic|Bus driver|Taxi driver|Postal worker|Lifeguard|Lawyer|Judge|Journalist|Photographer|Actor|Singer|Dancer|Magician|Clown|Musician|Artist|Architect|Scientist|Programmer|Librarian|Cashier|Waiter|Gardener|Cleaner|Zookeeper|Referee|Football player|Soldier|Sailor|Detective|Surgeon|Flight attendant|Tour guide|Florist|Tailor|Window cleaner|Beekeeper|Weather presenter|Shepherd|Chimney sweep|DJ'),
      home: L('Sofa|Bed|Pillow|Blanket|Lamp|Television|Remote control|Fridge|Freezer|Oven|Microwave|Toaster|Kettle|Coffee machine|Dishwasher|Washing machine|Vacuum cleaner|Broom|Mop|Bucket|Iron|Hairdryer|Toothbrush|Toothpaste|Towel|Shower|Bathtub|Toilet paper|Mirror|Clock|Alarm clock|Curtains|Rug|Doorbell|Key|Letterbox|Bookcase|Plant pot|Frying pan|Saucepan|Spatula|Whisk|Cheese grater|Corkscrew|Scissors|Umbrella|Coat hanger|Laundry basket|Light bulb|Power socket|Radiator|Fireplace|Candle|Photo frame|Teapot|Mug|Fork|Spoon|Cutting board|Bin|Smoke alarm|Duvet'),
      food: L('Pizza|Spaghetti|Lasagne|Sushi|Hamburger|Hot dog|Chips|Pancake|Waffle|Croissant|Taco|Burrito|Fish and chips|Ice cream|Popcorn|Chocolate|Banana|Apple|Strawberry|Watermelon|Pineapple|Grapes|Lemon|Carrot|Broccoli|Potato|Onion|Tomato|Cucumber|Mushroom|Corn on the cob|Cheese|Egg|Bread|Toast|Sandwich|Soup|Salad|Rice|Noodles|Curry|Doughnut|Cupcake|Birthday cake|Cookie|Muffin|Pretzel|Porridge|Cereal|Yoghurt|Honey|Peanut butter|Jam|Bacon|Sausage|Chicken nuggets|Kebab|Avocado|Coconut|Marshmallow|Candyfloss|Apple pie|Scrambled eggs'),
      countries: L('Netherlands|Belgium|Germany|France|Spain|Portugal|Italy|Greece|United Kingdom|Ireland|Iceland|Norway|Sweden|Finland|Denmark|Poland|Switzerland|Austria|Turkey|Egypt|Morocco|South Africa|Kenya|Nigeria|Madagascar|India|China|Japan|South Korea|Thailand|Indonesia|Australia|New Zealand|Canada|United States|Mexico|Brazil|Argentina|Peru|Chile|Jamaica|Cuba|Russia|Ukraine|Croatia|Hungary|Czech Republic|Vietnam|Philippines|Nepal|Mongolia|Ghana|Colombia|Luxembourg|Monaco|Scotland'),
    },
    nl: {
      animals: L('Olifant|Giraf|Leeuw|Tijger|Zebra|Kangoeroe|Koala|Panda|Pinguïn|IJsbeer|Dolfijn|Haai|Walvis|Octopus|Kwal|Krokodil|Slang|Schildpad|Kikker|Kameleon|Uil|Arend|Papegaai|Flamingo|Pauw|Struisvogel|Zwaan|Eend|Kip|Koe|Varken|Schaap|Geit|Paard|Ezel|Konijn|Hamster|Cavia|Kat|Hond|Muis|Eekhoorn|Egel|Vos|Wolf|Bruine beer|Hert|Eland|Kameel|Nijlpaard|Neushoorn|Gorilla|Aap|Luiaard|Vleermuis|Bij|Vlinder|Spin|Slak|Lieveheersbeestje|Krab|Zeehond|Kreeft|Ooievaar|Mol|Reiger'),
      people: L('Vincent van Gogh|Rembrandt|Johan Cruijff|Anne Frank|Max Verstappen|André Hazes|Koning Willem-Alexander|Koningin Máxima|Koning Filip|Dick Bruna|Annie M.G. Schmidt|Eddy Merckx|Stromae|Kim Clijsters|Jacques Brel|Hergé|Tiësto|Armin van Buuren|Martin Garrix|Doutzen Kroes|Linda de Mol|Paul de Leeuw|Freek Vonk|Sven Kramer|Ireen Wüst|Femke Bol|Sifan Hassan|Arjen Robben|Virgil van Dijk|Ruud Gullit|Kevin De Bruyne|Wout van Aert|Mathieu van der Poel|Erasmus|Piet Mondriaan|M.C. Escher|Rubens|Michiel de Ruyter|Willem van Oranje|Guus Meeuwis|Albert Einstein|Leonardo da Vinci|Cleopatra|Napoleon|Mozart|Beethoven|Marie Curie|Isaac Newton|Nelson Mandela|Martin Luther King|Gandhi|Barack Obama|Taylor Swift|Beyoncé|Michael Jackson|Elvis Presley|Freddie Mercury|Lionel Messi|Cristiano Ronaldo|Usain Bolt|Roger Federer|Charlie Chaplin|Walt Disney|Pablo Picasso|Frida Kahlo|Neil Armstrong|Julius Caesar|Christoffel Columbus|Stephen Hawking|Koningin Elizabeth|Ed Sheeran|Adele|Shakira'),
      films: L('Titanic|Star Wars|Harry Potter|De Leeuwenkoning|Frozen|Toy Story|Jurassic Park|Finding Nemo|Shrek|The Simpsons|Friends|Stranger Things|Game of Thrones|In de ban van de ring|E.T.|Back to the Future|The Matrix|Home Alone|Mamma Mia!|Grease|Mary Poppins|Pirates of the Caribbean|Spider-Man|Batman|The Avengers|Barbie|Mr. Bean|James Bond|Indiana Jones|Up|Binnenstebuiten|Coco|Vaiana|Ratatouille|Cars|Minions|Paddington|Peppa Pig|SpongeBob|Nijntje|Bassie & Adriaan|Sesamstraat|Het Klokhuis|Goede tijden, slechte tijden|Flikken Maastricht|Baantjer|Het Huis Anubis|Kabouter Plop|Samson & Gert|Wie is de Mol?|Boer zoekt vrouw|De Luizenmoeder|Undercover|Soldaat van Oranje|Alfred J. Kwak|Pluk van de Petteflet|Kruimeltje|Het Sinterklaasjournaal|Dikkie Dik|Paw Patrol|Wednesday|Dune|Top Gun|Bluey'),
      jobs: L('Dokter|Verpleegkundige|Leraar|Brandweerman|Politieagent|Piloot|Astronaut|Kok|Bakker|Slager|Boer|Visser|Kapper|Tandarts|Dierenarts|Apotheker|Loodgieter|Elektricien|Timmerman|Schilder|Bouwvakker|Automonteur|Buschauffeur|Taxichauffeur|Postbode|Strandwacht|Advocaat|Rechter|Journalist|Fotograaf|Acteur|Zanger|Danser|Goochelaar|Clown|Muzikant|Kunstenaar|Architect|Wetenschapper|Programmeur|Bibliothecaris|Caissière|Ober|Hovenier|Schoonmaker|Dierenverzorger|Scheidsrechter|Voetballer|Soldaat|Matroos|Detective|Chirurg|Stewardess|Gids|Bloemist|Kleermaker|Glazenwasser|Imker|Weervrouw|Herder|Molenaar|Kaasboer|Schoorsteenveger|DJ'),
      home: L('Bank|Bed|Kussen|Deken|Lamp|Televisie|Afstandsbediening|Koelkast|Vriezer|Oven|Magnetron|Broodrooster|Waterkoker|Koffiezetapparaat|Vaatwasser|Wasmachine|Stofzuiger|Bezem|Dweil|Emmer|Strijkijzer|Föhn|Tandenborstel|Tandpasta|Handdoek|Douche|Bad|Wc-papier|Spiegel|Klok|Wekker|Gordijnen|Vloerkleed|Deurbel|Sleutel|Brievenbus|Boekenkast|Bloempot|Koekenpan|Steelpan|Spatel|Garde|Kaasschaaf|Kurkentrekker|Schaar|Paraplu|Kledinghanger|Wasmand|Gloeilamp|Stopcontact|Verwarming|Open haard|Kaars|Fotolijst|Theepot|Mok|Vork|Lepel|Snijplank|Prullenbak|Rookmelder|Dekbed|Gourmetstel|Fietspomp|Kapstok'),
      food: L('Pizza|Spaghetti|Lasagne|Sushi|Hamburger|Hotdog|Patat|Pannenkoek|Wafel|Croissant|Taco|IJsje|Popcorn|Chocolade|Banaan|Appel|Aardbei|Watermeloen|Ananas|Druiven|Citroen|Wortel|Broccoli|Aardappel|Ui|Tomaat|Komkommer|Champignon|Maïskolf|Kaas|Ei|Brood|Tosti|Soep|Salade|Rijst|Noedels|Donut|Cupcake|Verjaardagstaart|Koekje|Muffin|Pindakaas|Hagelslag|Stroopwafel|Bitterballen|Kroket|Frikandel|Poffertjes|Oliebollen|Haring|Drop|Stamppot|Erwtensoep|Appeltaart|Kibbeling|Speculaas|Pepernoten|Tompouce|Ontbijtkoek|Kapsalon|Rookworst|Suikerspin|Avocado|Kokosnoot|Belgische frieten'),
      countries: L('Nederland|België|Duitsland|Frankrijk|Spanje|Portugal|Italië|Griekenland|Verenigd Koninkrijk|Ierland|IJsland|Noorwegen|Zweden|Finland|Denemarken|Polen|Zwitserland|Oostenrijk|Turkije|Egypte|Marokko|Zuid-Afrika|Kenia|Nigeria|Madagaskar|India|China|Japan|Zuid-Korea|Thailand|Indonesië|Australië|Nieuw-Zeeland|Canada|Verenigde Staten|Mexico|Brazilië|Argentinië|Peru|Chili|Jamaica|Cuba|Rusland|Oekraïne|Kroatië|Hongarije|Tsjechië|Vietnam|Filipijnen|Nepal|Mongolië|Ghana|Colombia|Suriname|Luxemburg|Monaco|Curaçao|Schotland'),
    },
  };
  const CATS = [
    ['mix', T('Mixed', 'Gemengd')], ['animals', T('Animals', 'Dieren')], ['people', T('Famous people', 'Bekende mensen')],
    ['films', T('Films & series', 'Films & series')], ['jobs', T('Jobs', 'Beroepen')], ['home', T('Things at home', 'Dingen in huis')],
    ['food', T('Food', 'Eten')], ['countries', T('Countries', 'Landen')],
  ];
  const TIMES = [[30, '30 s'], [60, '60 s'], [90, '90 s']];
  const ROUNDS = [[1, T('1 turn each', '1 beurt per speler')], [2, T('2 turns each', '2 beurten per speler')], [3, T('3 turns each', '3 beurten per speler')]];
  function pool(cat) {
    const lang = WORDS[App.lang === 'nl' ? 'nl' : 'en'];
    if (cat === 'mix') return Object.keys(lang).reduce((all, k) => all.concat(lang[k]), []);
    return (lang[cat] || lang.animals).slice();
  }
  /* Words already shown while the app is open, so a new game doesn't repeat them. */
  const recent = new Set();

  /* ---------- tilt ---------- */
  // degrees from neutral to count a tilt, and back within this to re-arm; the player picks how big the movement is
  const SENS = { high: [20, 9], normal: [30, 14], low: [40, 18] };
  const SENS_LABEL = [['high', T('Small tilt', 'Kleine beweging')], ['normal', T('Normal', 'Normaal')], ['low', T('Big tilt', 'Grote beweging')]];
  let TILT = 30, REARM = 14;
  /** Angle of the screen normal above the horizon (-90 screen to the floor … 90 screen to the ceiling).
      From the gravity vector, so it's continuous whichever way the phone is held. */
  function pitch(e) {
    if (e.beta == null || e.gamma == null) return null;
    const r = Math.PI / 180;
    const z = Math.cos(e.beta * r) * Math.cos(e.gamma * r);
    return Math.asin(Math.max(-1, Math.min(1, z))) / r;
  }
  let motion = null; // permission state: 'granted' | 'denied' | null (not asked yet)
  /** iOS: DeviceOrientationEvent.requestPermission must run inside the click handler itself. */
  function askMotion() {
    const D = window.DeviceOrientationEvent;
    if (motion === 'granted' || !D || typeof D.requestPermission !== 'function') { motion = motion || 'granted'; return Promise.resolve(motion); }
    try {
      return D.requestPermission().then((r) => (motion = r), () => (motion = 'denied'));
    } catch { motion = 'denied'; return Promise.resolve(motion); }
  }
  const landscape = () => (screen.orientation && typeof screen.orientation.angle === 'number' ? Math.abs(screen.orientation.angle) % 180 === 90 : innerWidth > innerHeight);

  const ICON = '<circle cx="12" cy="15.5" r="5.5"/><rect x="5" y="3" width="14" height="8" rx="1.5"/><path d="M10.6 5.6a1.5 1.5 0 1 1 1.9 1.4c-.4.1-.5.4-.5.8"/><path d="M12 9.2h.01"/>';
  const ART = '<rect x="1" y="1" width="46" height="46" rx="11" fill="#E0679A" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/>' +
    '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)" stroke="none"/>' +
    '<ellipse cx="24" cy="42" rx="14" ry="2.6" fill="rgba(35,31,42,.24)" stroke="none"/>' +
    // head
    '<path d="M11 41c0-4 3-6.5 6-7.5" fill="none" stroke="#231F2A" stroke-width="2" stroke-linecap="round"/>' +
    '<path d="M37 41c0-4-3-6.5-6-7.5" fill="none" stroke="#231F2A" stroke-width="2" stroke-linecap="round"/>' +
    '<circle cx="24" cy="27" r="11" fill="#EBC48E" stroke="#231F2A" stroke-width="2"/>' +
    '<circle cx="20" cy="30" r="1.3" fill="#231F2A" stroke="none"/><circle cx="28" cy="30" r="1.3" fill="#231F2A" stroke="none"/>' +
    '<path d="M21 34.2c1.8 1.4 4.2 1.4 6 0" fill="none" stroke="#231F2A" stroke-width="1.5" stroke-linecap="round"/>' +
    // phone on the forehead, landscape, screen to the others
    '<rect x="9" y="9" width="30" height="16" rx="3.2" fill="#22324F" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/>' +
    '<rect x="12.5" y="11.5" width="23" height="11" rx="1.4" fill="#FBF6EA" stroke="none"/>' +
    '<path d="M21.8 15a2.3 2.3 0 1 1 3 2.2c-.6.2-.8.6-.8 1.2" fill="none" stroke="#D6453D" stroke-width="1.8" stroke-linecap="round"/>' +
    '<circle cx="24" cy="20.6" r=".9" fill="#D6453D" stroke="none"/>' +
    '<path d="M14 14.5h3M31 14.5h3" stroke="rgba(35,31,42,.25)" stroke-width="1.4" stroke-linecap="round"/>' +
    // tilt arrows
    '<path d="M5 12.5a9 9 0 0 1 0 9" fill="none" stroke="rgba(255,255,255,.85)" stroke-width="1.8" stroke-linecap="round"/>' +
    '<path d="M43 12.5a9 9 0 0 0 0 9" fill="none" stroke="rgba(255,255,255,.85)" stroke-width="1.8" stroke-linecap="round"/>' +
    '<path d="M4 6.5h4.5M41 6.5h3" stroke="#F2C641" stroke-width="2" stroke-linecap="round"/>';

  const css = `
  .who-am-i { width: min(100%, 520px); display: flex; flex-direction: column; gap: 14px; align-items: stretch; }
  .who-am-i-card { box-sizing: border-box; border: 1px solid var(--line); border-radius: var(--r); background: var(--surface); padding: 18px; display: flex; flex-direction: column; gap: 12px; align-items: center; text-align: center; }
  .who-am-i-card h3 { margin: 0; font-size: 20px; letter-spacing: -.02em; }
  .who-am-i-card p { margin: 0; color: var(--muted); font-size: 14px; }
  .who-am-i-card .btn.block { width: 100%; }
  .who-am-i-how { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; width: 100%; }
  .who-am-i-how div { border-radius: var(--r-sm); padding: 10px 8px; font-size: 13px; font-weight: 650; }
  .who-am-i-how .ok { background: var(--ok-soft); color: var(--ok); }
  .who-am-i-how .pass { background: var(--bad-soft); color: var(--bad); }
  .who-am-i-how small { display: block; font-weight: 500; color: var(--muted); margin-top: 2px; }
  .who-am-i-modes { display: grid; gap: 10px; }
  /* the same mode cards as the board games' start screen (.tb-mode) */
  .who-am-i-mode { display: flex; align-items: center; gap: 14px; width: 100%; padding: 14px 16px; border-radius: var(--r); border: 2px solid var(--edge); box-shadow: var(--toy, 0 3px 0 var(--edge)); background: var(--surface); cursor: pointer; text-align: left; font: inherit; color: var(--ink);
    transition: transform .14s var(--ease), box-shadow .14s var(--ease); }
  @media (hover: hover) { .who-am-i-mode:hover { transform: translateY(-2px); box-shadow: var(--toy-up, 0 5px 0 var(--edge)); } }
  .who-am-i-mode:active { transform: translateY(3px); box-shadow: none; }
  .who-am-i-mode .ui-art { width: 46px; height: 46px; flex: none; }
  .who-am-i-mode > div { flex: 1; min-width: 0; }
  .who-am-i-mode b { display: block; font: 800 15.5px var(--round, inherit); }
  .who-am-i-mode small { display: block; color: var(--muted); font-size: 13px; margin-top: 2px; }
  .who-am-i-mode .chev { width: 18px; height: 18px; flex: none; color: var(--ink); stroke-width: 2.4; }
  .who-am-i-scores { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; }
  .who-am-i-sc { display: flex; gap: 6px; align-items: center; padding: 4px 10px; border: 1px solid var(--line); border-radius: 999px; font-size: 14px; background: var(--surface); max-width: 100%; }
  .who-am-i-sc span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .who-am-i-sc.on { border-color: var(--accent); background: var(--accent-soft); }
  .who-am-i-av { font-size: 46px; line-height: 1; }
  .who-am-i-big { font-size: 44px; font-weight: 800; line-height: 1; letter-spacing: -.03em; }
  .who-am-i-list { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; }
  .who-am-i-list li { padding: 4px 10px; border-radius: 999px; font-size: 14px; border: 1px solid var(--line); }
  .who-am-i-list li.ok { background: var(--ok-soft); color: var(--ok); border-color: transparent; font-weight: 650; }
  .who-am-i-list li.pass { color: var(--muted); text-decoration: line-through; }
  .who-am-i-list li.time { color: var(--muted); font-style: italic; }
  .who-am-i-test summary { cursor: pointer; font-weight: 650; }
  .who-am-i-test[open] { display: flex; flex-direction: column; gap: 10px; }
  .who-am-i-sens { align-self: stretch; }
  .who-am-i-sens button { flex: 1; }
  .who-am-i-gauge { position: relative; display: flex; justify-content: space-between; align-items: center; height: 44px; padding: 0 10px; border-radius: var(--r-sm); background: var(--surface-2); border: 1px solid var(--line); font-size: 12px; font-weight: 650; color: var(--muted); transition: background-color .15s; }
  .who-am-i-gauge[hidden] { display: none; }
  .who-am-i-gauge[data-hit="ok"] { background: var(--ok-soft); color: var(--ok); }
  .who-am-i-gauge[data-hit="pass"] { background: var(--bad-soft, var(--surface-3)); color: var(--bad); }
  .who-am-i-th { position: absolute; top: 6px; bottom: 6px; width: 2px; margin-left: -1px; background: var(--ink-2); opacity: .5; }
  .who-am-i-dot { position: absolute; left: 50%; top: 50%; width: 18px; height: 18px; margin: -9px 0 0 -9px; border-radius: 50%; background: var(--ink); transition: left .08s linear; }
  .who-am-i-tmsg { min-height: 1.3em; }
  .who-am-i-play { position: fixed; inset: 0; z-index: 60; box-sizing: border-box; display: flex; flex-direction: column; gap: 8px; padding: calc(10px + var(--safe-t)) 14px calc(12px + var(--safe-b)); background: var(--bg); color: var(--ink); touch-action: manipulation; user-select: none; -webkit-user-select: none; transition: background-color .15s; }
  .who-am-i-play.ok { background: var(--ok); color: var(--bg); }
  .who-am-i-play.pass { background: var(--bad); color: var(--bg); }
  .who-am-i-play.time { background: var(--ink); color: var(--bg); }
  .who-am-i-top { display: flex; align-items: center; gap: 10px; font-weight: 650; min-height: 40px; }
  .who-am-i-who { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .who-am-i-x { width: 40px; height: 40px; padding: 0; flex: none; }
  .who-am-i-time { font-variant-numeric: tabular-nums; font-size: 24px; font-weight: 800; min-width: 2.2em; text-align: right; }
  .who-am-i-time.low { color: var(--bad); }
  .who-am-i-play.ok .who-am-i-time, .who-am-i-play.pass .who-am-i-time, .who-am-i-play.time .who-am-i-time { color: inherit; }
  .who-am-i-bar { height: 6px; border-radius: 3px; background: var(--surface-3); overflow: hidden; flex: none; }
  .who-am-i-bar i { display: block; height: 100%; width: 100%; background: var(--accent); }
  .who-am-i-area { flex: 1; min-height: 0; display: flex; align-items: center; justify-content: center; text-align: center; cursor: pointer; overflow: hidden; }
  .who-am-i-word { font-weight: 800; line-height: 1.08; letter-spacing: -.02em; max-width: 100%; overflow-wrap: normal; word-break: normal; hyphens: none; }
  .who-am-i-sub { font-size: 14px; color: var(--muted); text-align: center; min-height: 1.3em; }
  .who-am-i-play.ok .who-am-i-sub, .who-am-i-play.pass .who-am-i-sub, .who-am-i-play.time .who-am-i-sub { color: inherit; opacity: .85; }
  .who-am-i-btns { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; flex: none; }
  .who-am-i-btns .btn { min-height: 58px; font-size: 18px; font-weight: 700; }
  .who-am-i-btns .who-am-i-pass { color: var(--bad); }
  .who-am-i-btns .who-am-i-ok { background: var(--ok); border-color: var(--ok); color: var(--bg); }
  .who-am-i-play.counting .who-am-i-btns { visibility: hidden; }
  @media (max-height: 480px) {
    .who-am-i-play { padding-top: calc(6px + var(--safe-t)); padding-bottom: calc(6px + var(--safe-b)); gap: 4px; }
    .who-am-i-btns .btn { min-height: 44px; font-size: 16px; }
    .who-am-i-top { min-height: 34px; }
  }`;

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

  /* Who am I?: data { v: 1, words: [10 to 300 words or names], time: 30 | 60 | 90 } */
  const WM = { min: 10, max: 300, len: 30, cls: 'wai-mk',
    re: /^[\p{L}\p{N}][\p{L}\p{M}\p{N} '’.,&!?:()-]*$/u,
    reMsg: () => T('Use letters, digits, spaces and simple punctuation.', 'Gebruik letters, cijfers, spaties en gewone leestekens.'),
    placeholder: T('A word or a name, e.g. Uncle Bob', 'Een woord of naam, bijv. Ome Henk'),
    pasteHint: T('Uncle Bob\nThe garden shed\nOur first holiday', 'Ome Henk\nHet tuinhuisje\nOnze eerste vakantie'),
    note: T('Words, names or things the others act out or describe. Family names, inside jokes, a theme for a party: anything goes.', 'Woorden, namen of dingen die de anderen uitbeelden of omschrijven. Familienamen, grapjes van jullie samen, een thema voor een feest: alles mag.') };
  const WM_TIMES = [30, 60, 90];
  function validateDeck(d) {
    if (!d || typeof d !== 'object') return [T('This deck is damaged.', 'Dit stapeltje is beschadigd.')];
    const e = wordsErrors(d.words, WM);
    if (!WM_TIMES.includes(d.time)) e.push(T('Pick the time per turn.', 'Kies de tijd per beurt.'));
    return e;
  }
  const CREATE = {
    check: 'valid',
    blank: () => ({ v: 1, words: [], time: 60 }),
    editor: (root, ed) => wordsEditor(root, ed, Object.assign({}, WM, {
      top(wrap) {
        if (!WM_TIMES.includes(ed.data.time)) ed.data.time = 60;
        wrap.append(ed.panel(T('Time per turn', 'Tijd per beurt'), ed.seg(WM_TIMES.map((t) => [t, t + ' s']), ed.data.time, (v) => { ed.data.time = v; ed.change(); })));
      },
    })),
    validate: validateDeck,
    texts: (d) => (Array.isArray(d.words) ? d.words : []).filter((w) => typeof w === 'string'),
    summary: (d) => { const n = Array.isArray(d.words) ? d.words.length : 0; return T(n + (n === 1 ? ' word' : ' words'), n + (n === 1 ? ' woord' : ' woorden')) + ' · ' + (d.time || 60) + ' s'; },
    // a phone on a forehead with a question mark: never one of the words
    thumb: (d) => '<rect x="4" y="4" width="40" height="40" rx="10" fill="#7B5CC8" stroke="#231F2A" stroke-width="1.6"/><rect x="10" y="14" width="28" height="20" rx="4" fill="#FBF6EA" stroke="#231F2A" stroke-width="1.6"/>'
      + '<path d="M21 20.5a3 3 0 1 1 4 2.8c-.7.3-1 .8-1 1.4v.6M24 29h.01" stroke="#231F2A" stroke-width="2" fill="none" stroke-linecap="round"/>'
      + `<text x="24" y="41.5" text-anchor="middle" font-size="6" font-weight="700" fill="#FBF6EA" stroke="none" font-family="system-ui, sans-serif">${Math.min(999, Array.isArray(d.words) ? d.words.length : 0)}</text>`,
    css: wordsCss(WM.cls),
  };

  /* The values players may change in the Sandbox (App.tune, docs/game-contract.md). The time per turn stays an option. */
  const secs = (v) => (v === 0 ? '0' : (v > 0 ? '+' : '−') + Math.abs(v) + ' s');
  const TUNE = [
    { key: 'count', name: T('Countdown from', 'Aftellen vanaf'), desc: T('The number the countdown before a turn starts at.', 'Het getal waarmee het aftellen voor een beurt begint.'), min: 1, max: 5, step: 1, def: 3 },
    { key: 'gap', name: T('Pause between words', 'Pauze tussen woorden'), desc: T('How long Correct or Pass stays on the screen.', 'Hoe lang Goed of Pas op het scherm blijft staan.'), min: 200, max: 2500, step: 50, def: 650, fmt: (v) => v / 1000 + ' s' },
    { key: 'bonus', name: T('Time per correct word', 'Tijd per goed woord'), desc: T('Seconds added to the clock for every word guessed.', 'Seconden die erbij komen voor elk geraden woord.'), min: 0, max: 10, step: 1, def: 0, fmt: secs },
    { key: 'penalty', name: T('Time per pass', 'Tijd per pas'), desc: T('Seconds taken off the clock for every word passed.', 'Seconden die eraf gaan voor elk overgeslagen woord.'), min: 0, max: 10, step: 1, def: 0, fmt: (v) => secs(-v) },
  ];

  App.register({
    id: 'who-am-i',
    by: 'IAMichan', added: '2026-12-07',
    changes: [{ by: 'IAMichan', date: '2026-12-08', what: T('Make your own sets in the editor and share them in the gallery.', 'Maak je eigen sets in de editor en deel ze in de galerij.') },
      { by: 'IAMichan', date: '2026-12-09', what: T('Play with the keyboard or a game controller; the help lists the controls. The screen stays on during a round.', 'Speel met toetsenbord of gamecontroller; de uitleg noemt de besturing. Het scherm blijft aan tijdens een ronde.') },
      { by: 'IAMichan', date: '2026-12-09', what: T('Sandbox: play with the countdown, the pause between words and time won or lost per word.', 'Zandbak: speel met het aftellen, de pauze tussen woorden en tijd erbij of eraf per woord.') }],
    tune: TUNE,
    name: T('Who am I?', 'Wie ben ik?'),
    cat: 'trivia',
    desc: T('Phone on your forehead, the others give hints: tilt down when you guess it.', 'Telefoon op je voorhoofd, de rest geeft hints: kantel omlaag als je het raadt.'),
    icon: ICON,
    art: ART,
    tags: 'heads up forehead guess party charades tilt hints raden voorhoofd hints kantelen wie ben ik hedbanz',
    badge: T('New', 'Nieuw'),
    players: { min: 2, max: 8 },
    setup: true,
    async: false,
    controls: [
      { keys: ['Down', 'Space'], pad: 'A', touch: T('Tilt down or tap Correct', 'Kantel omlaag of tik op Goed'), do: T('Correct', 'Goed') },
      { keys: ['Up', 'Backspace'], pad: 'X', touch: T('Tilt up or tap Pass', 'Kantel omhoog of tik op Pas'), do: T('Pass', 'Overslaan') },
      { keys: 'Esc', touch: T('Tap the X button', 'Tik op het kruisje'), do: T('End the round', 'Ronde beëindigen') },
    ],
    help: T(`<p>A party game for one phone. Hold it against your forehead with the screen facing the others, so you can't see the word but they can.</p>
      <ul><li>The others give hints: describe it, act it out, hum it. Don't say the word itself!</li>
      <li><b>Got it?</b> Tilt the phone <b>down</b> (screen to the floor). <b>Want to skip?</b> Tilt it <b>up</b> (screen to the ceiling). Return to the starting position for the next word.</li>
      <li>No motion sensor, or on a computer? Tap the right half for correct and the left half to pass, or use the buttons. Keyboard: arrow down or space = correct, arrow up or backspace = pass.</li>
      <li>Pick a category and 30, 60 or 90 seconds. Together with 2 to 8 players everyone takes turns (1, 2 or 3 turns each), one point per word guessed; passed words score nothing. Most points wins.</li></ul>`,
    `<p>Een feestspel voor één telefoon. Houd hem tegen je voorhoofd met het scherm naar de anderen, zodat jij het woord niet ziet en zij wel.</p>
      <ul><li>De anderen geven hints: omschrijven, uitbeelden, neuriën. Het woord zelf zeggen mag niet!</li>
      <li><b>Geraden?</b> Kantel de telefoon <b>omlaag</b> (scherm naar de vloer). <b>Overslaan?</b> Kantel hem <b>omhoog</b> (scherm naar het plafond). Kom terug naar de beginstand voor het volgende woord.</li>
      <li>Geen bewegingssensor of op een computer? Tik op de rechterhelft voor goed en op de linkerhelft om te passen, of gebruik de knoppen. Toetsenbord: pijl omlaag of spatie = goed, pijl omhoog of backspace = pas.</li>
      <li>Kies een categorie en 30, 60 of 90 seconden. Samen met 2 tot 8 spelers is iedereen om de beurt (1, 2 of 3 beurten per speler), één punt per geraden woord; gepaste woorden tellen niet. Wie de meeste punten heeft, wint.</li></ul>`),
    bestLabel: (rec) => { const v = rec.get('best:round', null); return v ? T('Best round ' + v, 'Beste ronde ' + v) : null; },
    achievements: [
      { id: 'ten', name: T('On a Roll', 'Lekker bezig'), desc: T('Guess 10 words in one round.', 'Raad 10 woorden in één ronde.'), icon: 'flame', test: (e) => e.data && e.data.best >= 10 },
      { id: 'twenty', name: T('Mind Reader', 'Gedachtelezer'), desc: T('Guess 20 words in one round.', 'Raad 20 woorden in één ronde.'), icon: 'bolt', test: (e) => e.data && e.data.best >= 20 },
      { id: 'clean', name: T('No Passing', 'Nooit gepast'), desc: T('Guess at least 6 words in a round without passing once.', 'Raad minstens 6 woorden in een ronde zonder één keer te passen.'), icon: 'starFill', test: (e) => e.data && e.data.clean },
      { id: 'globe', name: T('Globetrotter', 'Wereldreiziger'), desc: T('Guess 8 countries in one round.', 'Raad 8 landen in één ronde.'), icon: 'globe', test: (e) => e.data && e.data.cat === 'countries' && e.data.best >= 8 },
      { id: 'full', name: T('Full House', 'Volle bak'), desc: T('Play Who am I? with 8 players.', 'Speel Wie ben ik? met 8 spelers.'), icon: 'users', test: (e) => e.data && e.data.n >= 8 },
    ],
    css,
    create: CREATE,

    mount(root, ctx) {
      const { h } = ctx;
      // Make: a deck someone made themselves (ctx.custom); a damaged one (a hand-made link) is refused
      const custom = ctx.custom ? (validateDeck(ctx.custom).length ? false : ctx.custom) : null;
      if (custom === false) { root.append(ctx.placeholder({ big: true, alert: true, art: 'x', text: T('This deck is damaged and cannot be played.', 'Dit stapeltje is beschadigd en kan niet gespeeld worden.') })); return; }
      const app = h('div', { class: 'who-am-i' });
      root.appendChild(app);
      const clear = () => { app.textContent = ''; };
      const ico = (name) => App.icon(name);
      // your own deck: its words and its time; the number of turns is yours to pick (nothing else to choose)
      const CAT = custom ? 'custom' : ctx.option('cat', 'mix'), TIME = custom ? custom.time : +ctx.option('time', 60);
      let ROUNDS_EACH = custom ? +ctx.setting('rounds', 1) || 1 : +ctx.option('rounds', 1);
      const catName = custom ? (ctx.session.creation && ctx.session.creation.title) || T('Your own words', 'Eigen woorden') : (CATS.find((c) => c[0] === CAT) || CATS[0])[1];
      const optRow = (withRounds) => custom
        ? (withRounds ? h('div', { class: 'g-row setup-opts' }, ctx.choice(ROUNDS, ROUNDS_EACH, (v) => { ROUNDS_EACH = +v; ctx.setSetting('rounds', +v); }, 'rounds')) : null)
        : h('div', { class: 'g-row setup-opts' }, ctx.optionSeg('cat', CATS, 'mix'), ctx.optionSeg('time', TIMES, 60), withRounds ? ctx.optionSeg('rounds', ROUNDS, 1) : null);

      /* ---------- words: shuffled with ctx.rng, no repeats ---------- */
      const all = custom ? custom.words.map(mkwClean) : pool(CAT);
      let deck = [];
      function nextWord() {
        if (!deck.length) {
          let fresh = all.filter((w) => !recent.has(w));
          if (fresh.length < 8) { all.forEach((w) => recent.delete(w)); fresh = all.slice(); }
          deck = ctx.shuffle(fresh);
        }
        const w = deck.pop();
        recent.add(w);
        return w;
      }

      /* ---------- screen awake during a round (only inside this game) ---------- */
      let unhold = null; // the shared screen wake lock (js/core/display.js App.wake)
      function wake(on) {
        if (on && !unhold) unhold = App.wake.hold();
        else if (!on && unhold) { unhold(); unhold = null; }
      }
      ctx.cleanup(() => wake(false));

      /* ---------- tilt tracking ---------- */
      const setSens = (k) => { [TILT, REARM] = SENS[k] || SENS.normal; };
      setSens(ctx.setting('sens', 'normal'));
      const tilt = { live: false, base: null, armed: true, calibrating: false, samples: [], onTilt: null, onNeutral: null, onMove: null };
      ctx.on(window, 'deviceorientation', (e) => {
        const p = pitch(e);
        if (p == null) return;
        tilt.live = true;
        if (tilt.calibrating) { tilt.samples.push(p); if (tilt.samples.length > 6) tilt.samples.shift(); return; }
        if (!tilt.onTilt) return;
        if (tilt.base == null) { tilt.base = p; tilt.armed = true; return; }
        const d = p - tilt.base;
        if (tilt.onMove) tilt.onMove(d);
        // near the end of the range (phone held almost flat) the threshold shrinks so both ways stay reachable
        const up = Math.min(TILT, Math.max(12, (90 - tilt.base) * 0.7)), down = Math.min(TILT, Math.max(12, (tilt.base + 90) * 0.7));
        if (!tilt.armed) {
          if (Math.abs(d) < Math.min(REARM, up / 2, down / 2)) { tilt.armed = true; if (tilt.onNeutral) tilt.onNeutral(); }
          return;
        }
        if (d <= -down) { tilt.armed = false; tilt.onTilt('ok'); } else if (d >= up) { tilt.armed = false; tilt.onTilt('pass'); }
      });

      /* ---------- one round: countdown, words, time ---------- */
      /** Plays one round for player p; done(list) with list = [{ w, r: 'ok'|'pass'|'time' }]. */
      function round(p, done) {
        const list = [];
        let phase = 'count', word = null, waiting = false, minDone = true, deadline = 0, pausedAt = 0, lastSec = -1, tick = null;
        const who = h('div', { class: 'who-am-i-who' }, p.avatar ? App.profile.who(p, 28) : p.name);
        const time = h('div', { class: 'who-am-i-time' }, String(TIME));
        const fill = h('i');
        const wordEl = h('div', { class: 'who-am-i-word' });
        const area = h('div', { class: 'who-am-i-area', role: 'presentation' }, wordEl);
        const sub = h('div', { class: 'who-am-i-sub' });
        const btnPass = h('button', { class: 'btn who-am-i-pass', type: 'button', onclick: () => act('pass') }, T('Pass', 'Pas'));
        const btnOk = h('button', { class: 'btn who-am-i-ok', type: 'button', onclick: () => act('ok') }, T('Correct', 'Goed'));
        const stop = h('button', { class: 'btn ghost who-am-i-x', type: 'button', 'aria-label': T('Stop round', 'Ronde stoppen'), title: T('Stop round', 'Ronde stoppen'), onclick: () => finishRound() }, ico('x'));
        const play = h('div', { class: 'who-am-i-play counting', role: 'dialog', 'aria-label': T('Who am I?', 'Wie ben ik?') },
          h('div', { class: 'who-am-i-top' }, stop, who, time),
          h('div', { class: 'who-am-i-bar' }, fill),
          area, sub, h('div', { class: 'who-am-i-btns' }, btnPass, btnOk));
        root.appendChild(play);
        if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
        wake(true);

        area.addEventListener('click', (e) => {
          if (phase !== 'play') return;
          const r = area.getBoundingClientRect();
          act(e.clientX >= r.left + r.width / 2 ? 'ok' : 'pass');
        });
        const offResize = () => fit();
        window.addEventListener('resize', offResize);
        const vis = () => {
          if (phase !== 'play') return;
          if (document.hidden) pausedAt = performance.now();
          else if (pausedAt) { deadline += performance.now() - pausedAt; pausedAt = 0; }
        };
        document.addEventListener('visibilitychange', vis);
        ctx.cleanup(() => { window.removeEventListener('resize', offResize); document.removeEventListener('visibilitychange', vis); });
        round.cur = { act, finishRound };

        /** Largest font size at which the word fits the area. */
        function fit() {
          const W = area.clientWidth, H = area.clientHeight;
          if (!W || !H) return;
          const longest = Math.max(4, ...wordEl.textContent.split(/\s+/).map((s) => s.length));
          let fs = Math.min(H * 0.8, (W * 0.96) / (longest * 0.62), 220);
          wordEl.style.fontSize = fs + 'px';
          for (let i = 0; i < 24 && fs > 14 && (wordEl.scrollWidth > W || wordEl.offsetHeight > H); i++) { fs *= 0.9; wordEl.style.fontSize = fs + 'px'; }
        }
        function show(text, cls) {
          play.classList.remove('ok', 'pass', 'time');
          if (cls) play.classList.add(cls);
          wordEl.textContent = text;
          fit();
        }
        const hint = () => (tilt.live
          ? T('Tilt down = correct · tilt up = pass', 'Omlaag kantelen = goed · omhoog = pas')
          : T('Tap right = correct · left = pass', 'Tik rechts = goed · links = pas'));

        // countdown 3-2-1: meanwhile collect the neutral position
        tilt.onTilt = null; tilt.calibrating = true; tilt.samples = []; tilt.base = null; tilt.armed = true;
        let n = ctx.tune('count');
        const count = () => {
          if (phase !== 'count') return;
          if (n === 0) return begin();
          show(String(n));
          sub.textContent = tilt.live && !landscape()
            ? T('Turn the phone sideways and hold it against your forehead', 'Draai de telefoon dwars en houd hem tegen je voorhoofd')
            : T('Hold the phone against your forehead, screen to the others', 'Houd de telefoon tegen je voorhoofd, scherm naar de anderen');
          ctx.tone(n === 1 ? 660 : 520, 0.09, 'sine', 0.06);
          n--;
          ctx.timeout(count, 900);
        };
        count();

        function begin() {
          tilt.calibrating = false;
          tilt.base = tilt.samples.length ? tilt.samples.reduce((a, b) => a + b, 0) / tilt.samples.length : null;
          tilt.armed = true;
          tilt.onTilt = (kind) => act(kind, true);
          tilt.onNeutral = () => maybeNext();
          phase = 'play';
          play.classList.remove('counting');
          ctx.sfx.good();
          deadline = performance.now() + TIME * 1000;
          tick = ctx.interval(update, 100);
          next();
          update();
        }
        function next() {
          waiting = false;
          word = nextWord();
          show(word);
          sub.textContent = hint();
        }
        function maybeNext() {
          if (phase === 'play' && waiting && minDone && tilt.armed) next();
        }
        function update() {
          if (phase !== 'play' || pausedAt) return;
          const ms = Math.max(0, deadline - performance.now());
          const sec = Math.ceil(ms / 1000);
          time.textContent = String(sec);
          time.classList.toggle('low', sec <= 5);
          fill.style.width = Math.min(100, (ms / (TIME * 1000)) * 100) + '%'; // time won per word can take it past the start
          if (sec !== lastSec) { if (sec <= 5 && sec > 0 && lastSec !== -1) ctx.tone(880, 0.06, 'square', 0.03); lastSec = sec; }
          if (ms <= 0) finishRound(true);
        }
        /** Correct or pass: counts once per word; the next word comes when the phone is back in neutral. */
        function act(kind, byTilt) {
          if (phase !== 'play' || waiting || !word) return;
          list.push({ w: word, r: kind });
          waiting = true; minDone = false;
          if (!byTilt) tilt.armed = true; // a tap doesn't need a return to neutral
          if (kind === 'ok') { ctx.sfx.good(); ctx.vibrate(35); show(T('Correct!', 'Goed!'), 'ok'); }
          else { ctx.sfx.bad(); ctx.vibrate([20, 40, 20]); show(T('Pass', 'Pas'), 'pass'); }
          sub.textContent = byTilt ? T('Back to the start position', 'Terug naar de beginstand') : '';
          word = null;
          ctx.timeout(() => { minDone = true; maybeNext(); }, ctx.tune('gap'));
          // Sandbox: time won or lost per word (none in the real game); a pass can end the turn at once
          const extra = (kind === 'ok' ? ctx.tune('bonus') : -ctx.tune('penalty')) * 1000;
          if (extra) { deadline += extra; update(); }
        }
        function finishRound(timeUp) {
          if (phase === 'over') return;
          const wasPlaying = phase === 'play';
          phase = 'over';
          clearInterval(tick);
          tilt.onTilt = null; tilt.onNeutral = null; tilt.calibrating = false;
          if (word) list.push({ w: word, r: 'time' });
          word = null;
          wake(false);
          const close = () => {
            window.removeEventListener('resize', offResize);
            document.removeEventListener('visibilitychange', vis);
            play.remove();
            round.cur = null;
            done(list);
          };
          if (timeUp && wasPlaying) {
            ctx.tone(330, 0.35, 'triangle', 0.07);
            ctx.vibrate([60, 60, 60]);
            show(T("Time's up!", 'Tijd is om!'), 'time');
            sub.textContent = '';
            ctx.timeout(close, 1300);
          } else close();
        }
      }
      round.cur = null;
      ctx.cleanup(() => { round.cur = null; });

      ctx.keys((e) => {
        if (!round.cur) return;
        const k = e.key;
        if (k === 'ArrowDown' || k === ' ' || k === 'Spacebar') { e.preventDefault(); round.cur.act('ok'); }
        else if (k === 'ArrowUp' || k === 'Backspace') { e.preventDefault(); round.cur.act('pass'); }
        else if (k === 'Escape') { e.preventDefault(); round.cur.finishRound(); }
      });

      /* ---------- shared screens ---------- */
      const howTo = () => h('div', { class: 'who-am-i-how' },
        h('div', { class: 'ok' }, T('Tilt down', 'Kantel omlaag'), h('small', null, T('correct · tap right', 'goed · tik rechts'))),
        h('div', { class: 'pass' }, T('Tilt up', 'Kantel omhoog'), h('small', null, T('pass · tap left', 'pas · tik links'))));
      function wordList(list) {
        return h('ul', { class: 'who-am-i-list' }, list.map((x) => h('li', { class: x.r }, (x.r === 'ok' ? '✓ ' : '') + x.w)));
      }
      /** Start button: the motion permission is asked inside the click itself (iOS). */
      function startBtn(label, go) {
        return h('button', { class: 'btn primary block lg', type: 'button', onclick: () => {
          const ask = askMotion();
          ask.then((r) => { if (r === 'denied') ctx.toast(T('No motion access: tap or use the buttons instead.', 'Geen toegang tot beweging: tik of gebruik de knoppen.'), 2600); });
          go();
        } }, ico('play'), label);
      }
      /** Try tilting before playing: a live gauge, and the size of the movement that counts. */
      function tester() {
        const dot = h('i', { class: 'who-am-i-dot' });
        const lines = [h('i', { class: 'who-am-i-th' }), h('i', { class: 'who-am-i-th' })];
        const gauge = h('div', { class: 'who-am-i-gauge', hidden: true }, h('span', null, T('↓ Correct', '↓ Goed')), ...lines, dot, h('span', null, T('Pass ↑', 'Pas ↑')));
        const msg = h('p', { class: 'who-am-i-tmsg' }, T('Hold the phone against your forehead and tap Test.', 'Houd de telefoon tegen je voorhoofd en tik op Test.'));
        const RANGE = 60;
        const pos = (deg) => 50 + (Math.max(-RANGE, Math.min(RANGE, deg)) / RANGE) * 50;
        const place = () => { lines[0].style.left = pos(-TILT) + '%'; lines[1].style.left = pos(TILT) + '%'; };
        let running = false;
        const stop = () => { running = false; tilt.onTilt = null; tilt.onNeutral = null; tilt.onMove = null; tilt.calibrating = false; };
        ctx.cleanup(stop);
        const go = () => {
          askMotion().then((r) => {
            if (r === 'denied') { msg.textContent = T('No motion access: tap or use the buttons instead.', 'Geen toegang tot beweging: tik of gebruik de knoppen.'); return; }
            running = true; tilt.live = false;
            tilt.onTilt = null; tilt.calibrating = true; tilt.samples = []; tilt.base = null;
            msg.textContent = T('Hold still…', 'Even stilhouden…');
            ctx.timeout(() => {
              if (!running) return;
              tilt.calibrating = false;
              if (!tilt.live) { stop(); msg.textContent = T('No motion sensor found on this device. Tap or use the buttons while playing.', 'Geen bewegingssensor gevonden op dit toestel. Tik of gebruik de knoppen tijdens het spelen.'); return; }
              tilt.base = tilt.samples.reduce((a, b) => a + b, 0) / tilt.samples.length;
              tilt.armed = true;
              gauge.hidden = false; place();
              msg.textContent = T('Tilt down for correct, up for pass.', 'Kantel omlaag voor goed, omhoog voor pas.');
              tilt.onMove = (d) => { dot.style.left = pos(d) + '%'; };
              tilt.onTilt = (kind) => {
                gauge.dataset.hit = kind;
                ctx.vibrate(kind === 'ok' ? 30 : [15, 40, 15]);
                if (kind === 'ok') ctx.sfx.good(); else ctx.sfx.tap();
                msg.textContent = kind === 'ok' ? T('Correct! Back to the middle…', 'Goed! Terug naar het midden…') : T('Pass! Back to the middle…', 'Pas! Terug naar het midden…');
              };
              tilt.onNeutral = () => { delete gauge.dataset.hit; msg.textContent = T('Ready for the next one.', 'Klaar voor de volgende.'); };
            }, 900);
          });
        };
        const segEl = h('div', { class: 'seg who-am-i-sens' }, SENS_LABEL.map(([k, label]) => h('button', { type: 'button', class: ctx.setting('sens', 'normal') === k ? 'active' : '', onclick: (e) => {
          ctx.setSetting('sens', k); setSens(k); place();
          segEl.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b === e.currentTarget));
        } }, label)));
        return h('details', { class: 'who-am-i-card who-am-i-test' },
          h('summary', null, T('Test tilting', 'Kantelen testen')),
          h('p', null, T('How far do you need to tilt? Choose what feels right.', 'Hoe ver moet je kantelen? Kies wat goed voelt.')),
          segEl, gauge, msg,
          h('button', { class: 'btn block', type: 'button', onclick: go }, T('Test', 'Test')));
      }
      const roundStats = (list) => ({ ok: list.filter((x) => x.r === 'ok').length, pass: list.filter((x) => x.r === 'pass').length });

      /* ---------- the game ---------- */
      function game(players, solo) {
        players = players.map((p) => ({ name: p.name, avatar: p.avatar || '' }));
        const N = players.length, R = solo ? 1 : ROUNDS_EACH, total = N * R;
        const pts = players.map(() => 0);
        let turn = 0, best = 0, clean = false;
        const scores = h('div', { class: 'who-am-i-scores' });
        const stage = h('div', { class: 'who-am-i' });
        clear();
        if (solo) app.append(stage); else app.append(scores, stage);
        const cur = () => turn % N;
        function renderScores() {
          scores.textContent = '';
          players.forEach((p, i) => scores.appendChild(h('div', { class: 'who-am-i-sc' + (i === cur() && turn < total ? ' on' : '') }, (p.avatar ? App.profile.who(p) : h('span', null, p.name)), h('b', null, pts[i]))));
        }
        function handoff() {
          renderScores();
          const p = players[cur()];
          stage.replaceChildren(h('div', { class: 'who-am-i-card' },
            solo ? null : h('p', null, (R > 1 ? T('Turn ', 'Beurt ') + (Math.floor(turn / N) + 1) + T(' of ', ' van ') + R + ' · ' : '') + catName + ' · ' + TIME + ' s'),
            solo ? null : h('div', { class: 'who-am-i-av' }, p.avatar ? App.profile.avatar(p.avatar, 56) : ''),
            h('h3', null, solo ? T('Practice round', 'Oefenronde') : T('Pass the phone to ', 'Geef de telefoon aan ') + p.name),
            h('p', null, solo ? catName + ' · ' + TIME + ' s' : T('Hold it against your forehead with the screen facing the others. The others give hints.', 'Houd hem tegen je voorhoofd met het scherm naar de anderen. De rest geeft hints.')),
            howTo(),
            startBtn(solo ? T('Start', 'Start') : T("I'm " + p.name + ', start', 'Ik ben ' + p.name + ', start'), () => round(p, after))));
        }
        function after(list) {
          const s = roundStats(list);
          const i = cur();
          pts[i] += s.ok;
          best = Math.max(best, s.ok);
          if (s.ok >= 6 && s.pass === 0) clean = true;
          turn++;
          renderScores();
          const last = turn >= total;
          const p = players[i];
          stage.replaceChildren(h('div', { class: 'who-am-i-card' },
            h('p', null, solo ? T('Practice round', 'Oefenronde') : p.avatar ? App.profile.who(p, 24) : p.name),
            h('div', { class: 'who-am-i-big' }, String(s.ok)),
            h('h3', null, s.ok === 1 ? T('word guessed', 'woord geraden') : T('words guessed', 'woorden geraden')),
            list.length ? wordList(list) : h('p', null, T('No words this time.', 'Deze keer geen woorden.')),
            last
              ? h('button', { class: 'btn primary block lg', type: 'button', onclick: end }, ico('trophy'), solo ? T('Done', 'Klaar') : T('See the winner', 'Bekijk de winnaar'))
              : h('button', { class: 'btn primary block lg', type: 'button', onclick: handoff }, App.icon('arrowR', 'chev'), T('Next: ', 'Volgende: ') + players[cur()].name)));
        }
        function end() {
          if (!custom) ctx.setBest('round', best, 'max');
          const data = { n: N, best, clean, cat: CAT, time: TIME };
          if (solo) {
            return ctx.finish({
              win: true, score: pts[0], data,
              title: T('Practice round done', 'Oefenronde klaar'),
              text: T(pts[0] + (pts[0] === 1 ? ' word' : ' words') + ' in ' + TIME + ' seconds.', pts[0] + (pts[0] === 1 ? ' woord' : ' woorden') + ' in ' + TIME + ' seconden.'),
              stats: [[T('Guessed', 'Geraden'), String(pts[0])], [T('Best round', 'Beste ronde'), String((custom ? 0 : ctx.best('round')) || best)]],
            });
          }
          const order = players.map((_, i) => i).sort((a, b) => pts[b] - pts[a] || a - b);
          const w = order[0];
          const tie = pts[order[1]] === pts[w];
          ctx.finish({
            win: true, winner: tie ? -1 : w, ranking: order, points: pts.slice(), data,
            title: tie ? T('A tie at the top', 'Gedeelde eerste plaats') : T(players[w].name + ' wins', players[w].name + ' wint'),
            text: T(N + ' players · ' + catName + ' · ' + TIME + ' s', N + ' spelers · ' + catName + ' · ' + TIME + ' s'),
            stats: order.map((i) => [players[i].name, pts[i] + (pts[i] === 1 ? T(' point', ' punt') : T(' points', ' punten'))]),
          });
        }
        handoff();
      }

      /* ---------- start ---------- */
      if (ctx.mode === 'local' && ctx.players && ctx.players.length >= 2) {
        const ps = ctx.players;
        app.append(h('div', { class: 'who-am-i-card' },
          h('h3', null, T('Who am I?', 'Wie ben ik?')),
          h('p', null, T(ps.length + ' players take turns. Pick a category and the time per turn.', ps.length + ' spelers zijn om de beurt. Kies een categorie en de tijd per beurt.')),
          optRow(true),
          h('div', { class: 'who-am-i-scores' }, ps.map((p) => h('div', { class: 'who-am-i-sc' }, (p.avatar ? App.profile.who(p) : h('span', null, p.name))))),
          h('button', { class: 'btn primary block lg', type: 'button', onclick: () => game(ps, false) }, ico('play'), T("Let's go", 'Beginnen'))),
        tester());
        return;
      }
      app.append(
        h('div', { class: 'who-am-i-card' },
          h('h3', null, T('Who am I?', 'Wie ben ik?')),
          h('p', null, T('Phone on your forehead, the others give hints. How many can you guess before time runs out?', 'Telefoon op je voorhoofd, de rest geeft hints. Hoeveel raad jij voordat de tijd om is?')),
          custom ? h('p', null, h('b', null, catName), ' · ' + T(all.length + ' words · ' + TIME + ' s per turn', all.length + ' woorden · ' + TIME + ' s per beurt')) : null,
          optRow(!!custom), howTo()),
        h('div', { class: 'who-am-i-modes' },
          h('button', { class: 'who-am-i-mode', type: 'button', onclick: () => App.shell.pickPlayers(ctx.game, (pl) => {
            const cur = App.shell.current && App.shell.current();
            // your own deck stays in this round: no remount (that would leave the creation)
            if (!custom && cur && cur.ctx === ctx) { App.shell.unmount(); App.shell.mount(cur.game, cur.root, { mode: 'local', players: pl }); } else game(pl, false);
          }) }, App.shell.art('friends'), h('div', null, h('b', null, T('Play together', 'Samen spelen')), h('small', null, T('2 to 8 players take turns, most words wins', '2 tot 8 spelers om de beurt, de meeste woorden wint'))), App.icon('arrowR', 'chev')),
          h('button', { class: 'who-am-i-mode', type: 'button', onclick: () => game([{ name: (App.profile && App.profile.active && App.profile.active().name) || T('You', 'Jij') }], true) },
            App.shell.art('star'), h('div', null, h('b', null, T('Practice alone', 'Alleen oefenen')), h('small', null, T('One round, see how many you get', 'Eén ronde, kijk hoeveel je er haalt'))), App.icon('arrowR', 'chev'))),
        tester());
    },
  });
})(window.App);
