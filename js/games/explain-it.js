/* Explain It: a team party game for one device (4 to 16 players), explain words against the clock.
   - Setup: 2 to 4 teams, split from the players (Shuffle, or tap a name to move it), or just team names with a
     number of players when nobody was added. Time per turn, words per card, play to N points or N rounds,
     difficulty and categories. The players and their teams are remembered (per profile) for the next game.
   - A turn: the app names the team and the explainer (who rotates within the team). Ready → 3-2-1 → a card with
     5 words. The explainer describes, the team shouts, the explainer taps each guessed word (tap again to undo).
     A fully guessed card makes room for a new one. When time is up the team checks the marks, then the points
     go on the scoreboard.
   - The game ends when a team reaches the target after equal turns (a tie at the top plays one more round).
   - Words: per language, per category, in three tiers (kids, normal, hard); no repeats while the app is open. */
(function (App) {
  'use strict';
  const T = App.T;
  const L = (s) => s.split('|');

  /* ---------- content: per language and category; k = kids, n = normal, h = hard ---------- */
  const WORDS = {
    en: {
      people: {
        k: 'Santa Claus|Peter Pan|Cinderella|Spider-Man|Batman|Superman|Mickey Mouse|Elsa|Pinocchio|Robin Hood|Snow White|Tarzan|Super Mario|Pikachu|SpongeBob|Winnie the Pooh|Scooby-Doo|Tooth Fairy|Easter Bunny|Wonder Woman|Buzz Lightyear|Dora the Explorer|Bob the Builder|Little Red Riding Hood|Goldilocks|Captain Hook|Sleeping Beauty|Rapunzel|Aladdin|Father Christmas',
        n: 'Albert Einstein|Mona Lisa|Cleopatra|Napoleon|Queen Elizabeth|Shakespeare|Mozart|Beethoven|Michael Jackson|Elvis Presley|The Beatles|Taylor Swift|Lionel Messi|Cristiano Ronaldo|Usain Bolt|Serena Williams|Leonardo da Vinci|Vincent van Gogh|Pablo Picasso|Charlie Chaplin|Marilyn Monroe|Nelson Mandela|Abraham Lincoln|Julius Caesar|Neil Armstrong|Isaac Newton|Sherlock Holmes|James Bond|Darth Vader|Indiana Jones|Ed Sheeran|Adele|Beyoncé|Lady Gaga|Elton John|Freddie Mercury|David Attenborough|Walt Disney|Steve Jobs|Harry Potter',
        h: 'Marie Curie|Charles Darwin|Galileo|Nikola Tesla|Florence Nightingale|Frida Kahlo|Rembrandt|Michelangelo|Tutankhamun|Genghis Khan|Joan of Arc|Christopher Columbus|Marco Polo|Amelia Earhart|Jane Austen|Agatha Christie|Roald Dahl|Mahatma Gandhi|Martin Luther King|Winston Churchill|Bob Marley|Stevie Wonder|Dolly Parton|Banksy|Gordon Ramsay|Mr Bean|Houdini|Stephen Hawking|Ada Lovelace|King Arthur',
      },
      places: {
        k: 'Beach|Zoo|School|Playground|Farm|Castle|Hospital|Supermarket|Swimming pool|Airport|Forest|Jungle|Desert|North Pole|Moon|Library|Bakery|Cinema|Circus|Fire station|Park|Island|Mountain|Bathroom|Kitchen|Garden|Train station|Funfair|Volcano|Toy shop',
        n: 'Paris|London|New York|Rome|Venice|Amsterdam|Egypt|Australia|Japan|China|Brazil|Canada|Mexico|Iceland|Hawaii|Las Vegas|Hollywood|Eiffel Tower|Big Ben|Statue of Liberty|Great Wall of China|Pyramids|Niagara Falls|Mount Everest|Grand Canyon|Sahara|Amazon|Antarctica|Disneyland|Lighthouse|Museum|Prison|Stadium|Church|Campsite|Car park|Petrol station|Dentist|Hairdresser|Gym',
        h: 'Machu Picchu|Stonehenge|Colosseum|Taj Mahal|Leaning Tower of Pisa|Sydney Opera House|Golden Gate Bridge|Kremlin|Buckingham Palace|Vatican|Bermuda Triangle|Silicon Valley|Wall Street|Kilimanjaro|Dead Sea|Galápagos|Atlantis|Timbuktu|Transylvania|Area 51|Loch Ness|Pompeii|Times Square|Alcatraz|Monaco|Greenland|Madagascar|Siberia|Dubai|Mount Rushmore',
      },
      things: {
        k: 'Umbrella|Bicycle|Balloon|Toothbrush|Pillow|Scissors|Clock|Teddy bear|Crayon|Kite|Sandcastle|Snowman|Rainbow|Glasses|Backpack|Ladder|Candle|Mirror|Key|Phone|Television|Crown|Trampoline|Sunglasses|Socks|Pyjamas|Slide|Rocket|Treasure chest|Magic wand',
        n: 'Microwave|Vacuum cleaner|Laptop|Headphones|Remote control|Hairdryer|Suitcase|Passport|Wallet|Calculator|Dishwasher|Washing machine|Fridge|Lawnmower|Wheelbarrow|Tent|Sleeping bag|Hammock|Fireworks|Snow globe|Selfie stick|Charger|Battery|Light bulb|Thermometer|Compass|Map|Telescope|Microscope|Piggy bank|Alarm clock|Doorbell|Paperclip|Stapler|Sticky tape|Chopsticks|Corkscrew|Ironing board|Shopping trolley|Escalator',
        h: 'Boomerang|Hourglass|Metronome|Periscope|Parachute|Submarine|Hot air balloon|Typewriter|Gramophone|Jukebox|Defibrillator|Satellite|Windmill|Treadmill|Stethoscope|Bagpipes|Accordion|Sundial|Abacus|Kaleidoscope|Catapult|Barcode|Password|Wi-Fi|Emoji|Hashtag|Podcast|Algorithm|Déjà vu|Cash machine',
      },
      screen: {
        k: 'Frozen|Toy Story|The Lion King|Finding Nemo|Cars|Minions|Paw Patrol|The Little Mermaid|Moana|Encanto|Inside Out|Coco|Ratatouille|Up|Monsters, Inc.|The Incredibles|Kung Fu Panda|Ice Age|Zootopia|Bluey|Teletubbies|Sesame Street|Pokémon|Matilda|Mary Poppins|Wall-E|The Smurfs|Mulan|Tangled|Thomas the Tank Engine',
        n: 'Star Wars|Titanic|Jurassic Park|Home Alone|E.T.|Back to the Future|The Wizard of Oz|Ghostbusters|Jaws|Pirates of the Caribbean|The Lord of the Rings|Mamma Mia!|Grease|The Simpsons|Friends|Stranger Things|The Crown|Doctor Who|Top Gear|The Great British Bake Off|Who Wants to Be a Millionaire?|Big Brother|The Voice|Avatar|The Avengers|Barbie|Wallace & Gromit|Rocky|Top Gun|Mission: Impossible|Charlie and the Chocolate Factory|The Jungle Book|101 Dalmatians|Beauty and the Beast|Wednesday|The Muppets|The Addams Family|Pingu|Fawlty Towers|Shrek',
        h: 'The Godfather|Casablanca|The Matrix|Inception|Forrest Gump|Gladiator|The Sound of Music|Singin\' in the Rain|Groundhog Day|Jumanji|The Truman Show|Dirty Dancing|Notting Hill|Love Actually|Downton Abbey|The Office|Seinfeld|Lost|Planet Earth|Columbo|Baywatch|Knight Rider|The Flintstones|Star Trek|Blade Runner|Gremlins|Grand Designs|Planet of the Apes|Oppenheimer|Ferris Bueller\'s Day Off',
      },
      food: {
        k: 'Pizza|Ice cream|Banana|Apple|Chocolate|Pancake|Spaghetti|Popcorn|Strawberry|Carrot|Cheese|Egg|Sandwich|Chips|Lollipop|Birthday cake|Cookie|Watermelon|Hot dog|Hamburger|Milk|Orange juice|Cereal|Toast|Grapes|Candyfloss|Doughnut|Jelly|Sausage|Soup',
        n: 'Sushi|Lasagne|Croissant|Bagel|Burrito|Taco|Curry|Kebab|Fish and chips|Waffle|Muffin|Cupcake|Brownie|Smoothie|Milkshake|Avocado|Pineapple|Coconut|Broccoli|Mushroom|Garlic|Onion|Peanut butter|Honey|Ketchup|Mayonnaise|Mustard|Porridge|Omelette|Salad|Roast chicken|Meatballs|Noodles|Dumplings|Pretzel|Cheesecake|Tiramisu|Lemonade|Hot chocolate|Fruit salad',
        h: 'Paella|Risotto|Guacamole|Hummus|Falafel|Moussaka|Goulash|Fondue|Raclette|Ramen|Pad thai|Dim sum|Croque monsieur|Crème brûlée|Macaron|Baklava|Churros|Gazpacho|Bruschetta|Pesto|Wasabi|Kimchi|Quiche|Shepherd\'s pie|Scotch egg|Yorkshire pudding|Haggis|Clam chowder|Pavlova|Sauerkraut',
      },
      sports: {
        k: 'Football|Swimming|Running|Cycling|Tennis|Basketball|Skiing|Ice skating|Dancing|Skipping rope|Hide and seek|Tag|Hopscotch|Trampolining|Skateboarding|Fishing|Climbing|Horse riding|Bowling|Gymnastics|Karate|Surfing|Sledging|Roller skating|Mini golf|Table tennis|Sack race|Musical chairs|Tug of war|Yoga',
        n: 'Golf|Rugby|Cricket|Volleyball|Hockey|Ice hockey|Badminton|Boxing|Judo|Rowing|Sailing|Canoeing|Diving|Snowboarding|Marathon|Triathlon|High jump|Long jump|Javelin|Pole vault|Darts|Snooker|Chess|Archery|Fencing|Wrestling|Formula 1|Tour de France|Olympic Games|World Cup|Penalty|Referee|Goalkeeper|Medal|Trophy|Stopwatch|Finish line|Warm-up|Water polo|Handball',
        h: 'Curling|Bobsleigh|Biathlon|Decathlon|Synchronised swimming|Sumo wrestling|Polo|Lacrosse|Baseball|American football|Squash|Kitesurfing|Paragliding|Bungee jumping|Parkour|Speed skating|Figure skating|Water skiing|Orienteering|Hammer throw|Shot put|Steeplechase|Relay race|Photo finish|Offside|Hat-trick|Slam dunk|Hole in one|Checkmate|Wimbledon',
      },
      animals: {
        k: 'Dog|Cat|Horse|Cow|Pig|Sheep|Chicken|Duck|Rabbit|Mouse|Elephant|Giraffe|Lion|Monkey|Penguin|Fish|Frog|Butterfly|Bee|Snail|Dinosaur|Unicorn|Dragon|Tiger|Bear|Owl|Shark|Whale|Dolphin|Crocodile',
        n: 'Kangaroo|Koala|Panda|Zebra|Hippo|Rhino|Camel|Ostrich|Flamingo|Peacock|Parrot|Eagle|Bat|Hedgehog|Squirrel|Fox|Wolf|Deer|Octopus|Jellyfish|Crab|Lobster|Seal|Polar bear|Turtle|Snake|Chameleon|Spider|Ladybird|Mosquito|Ant|Worm|Goldfish|Hamster|Guinea pig|Donkey|Goat|Swan|Stork|Seahorse',
        h: 'Platypus|Sloth|Armadillo|Anteater|Orangutan|Meerkat|Lemur|Hyena|Cheetah|Leopard|Porcupine|Beaver|Otter|Walrus|Narwhal|Manta ray|Starfish|Pelican|Toucan|Vulture|Woodpecker|Hummingbird|Firefly|Scorpion|Tarantula|Grasshopper|Caterpillar|Tadpole|Llama|Mole',
      },
    },
    nl: {
      people: {
        k: 'Sinterklaas|De Kerstman|Pippi Langkous|Nijntje|Dikkie Dik|Kabouter Plop|Pinkeltje|Jip en Janneke|Woezel en Pip|Bumba|Samson en Gert|K3|Spider-Man|Batman|Assepoester|Sneeuwwitje|Roodkapje|Pinokkio|Mickey Mouse|Elsa|Super Mario|Pikachu|SpongeBob|De Paashaas|De tandenfee|Bassie en Adriaan|Doornroosje|Repelsteeltje|Hans en Grietje|Dribbel',
        n: 'Koning Willem-Alexander|Koningin Máxima|Prinses Amalia|Johan Cruijff|Max Verstappen|Virgil van Dijk|Arjen Robben|Sven Kramer|Femke Bol|Sifan Hassan|André Hazes|Guus Meeuwis|Frans Bauer|Anouk|Linda de Mol|Chantal Janzen|Paul de Leeuw|Jochem Myjer|Najib Amhali|Duncan Laurence|Armin van Buuren|Tiësto|Martin Garrix|Vincent van Gogh|Rembrandt|Anne Frank|Eddy Merckx|Kim Clijsters|Stromae|Kevin De Bruyne|Kuifje|Suske en Wiske|Jommeke|Albert Einstein|Mona Lisa|Michael Jackson|Taylor Swift|Lionel Messi|Napoleon|Cleopatra',
        h: 'Michiel de Ruyter|Willem van Oranje|Erasmus|Piet Mondriaan|M.C. Escher|Johannes Vermeer|Jeroen Bosch|Christiaan Huygens|Antoni van Leeuwenhoek|Annie M.G. Schmidt|Dick Bruna|Toon Hermans|Herman Finkers|Youp van \'t Hek|Willeke Alberti|Ramses Shaffy|Doe Maar|Golden Earring|Snollebollekes|Joost Klein|Fanny Blankers-Koen|Epke Zonderland|Joop Zoetemelk|Urbanus|Jacques Brel|Pieter Bruegel|Adolphe Sax|Mata Hari|Hans Brinker|Abel Tasman',
      },
      places: {
        k: 'Strand|Dierentuin|School|Speeltuin|Boerderij|Kasteel|Ziekenhuis|Supermarkt|Zwembad|Vliegveld|Bos|Oerwoud|Woestijn|Noordpool|Maan|Bibliotheek|Bakkerij|Bioscoop|Circus|Brandweerkazerne|Park|Eiland|Berg|Badkamer|Keuken|Tuin|Treinstation|Kermis|Efteling|Speelgoedwinkel',
        n: 'Amsterdam|Rotterdam|Den Haag|Utrecht|Maastricht|Groningen|Texel|Ameland|Schiermonnikoog|Zandvoort|Scheveningen|Volendam|Giethoorn|Kinderdijk|Keukenhof|Waddenzee|Veluwe|Afsluitdijk|Schiphol|De Dam|Madurodam|Ahoy|Johan Cruijff ArenA|Brussel|Antwerpen|Brugge|Gent|Parijs|Londen|Rome|Venetië|New York|Egypte|Australië|Japan|Ardennen|Oostenrijk|Gardameer|Camping|Tankstation',
        h: 'Binnenhof|Rijksmuseum|Anne Frank Huis|Erasmusbrug|Euromast|Paleis het Loo|Zaanse Schans|Deltawerken|Markthal|Vaalserberg|Biesbosch|Hoge Veluwe|Domtoren|Pieterburen|Walibi|Duinrell|Atomium|Manneken Pis|Machu Picchu|Stonehenge|Colosseum|Taj Mahal|Toren van Pisa|Chinese Muur|Bermudadriehoek|Mount Everest|Grand Canyon|Pompeii|Vaticaanstad|Dode Zee',
      },
      things: {
        k: 'Paraplu|Fiets|Ballon|Tandenborstel|Kussen|Schaar|Klok|Knuffel|Krijtje|Vlieger|Zandkasteel|Sneeuwpop|Regenboog|Bril|Rugzak|Ladder|Kaars|Spiegel|Sleutel|Telefoon|Televisie|Kroon|Trampoline|Zonnebril|Sokken|Pyjama|Glijbaan|Raket|Schatkist|Toverstaf|Klompen',
        n: 'Magnetron|Stofzuiger|Laptop|Koptelefoon|Afstandsbediening|Föhn|Koffer|Paspoort|Portemonnee|Rekenmachine|Vaatwasser|Wasmachine|Koelkast|Grasmaaier|Kruiwagen|Tent|Slaapzak|Hangmat|Vuurwerk|Sneeuwbol|Oplader|Batterij|Gloeilamp|Thermometer|Kompas|Telescoop|Microscoop|Spaarvarken|Wekker|Deurbel|Paperclip|Nietmachine|Plakband|Eetstokjes|Kurkentrekker|Strijkplank|Winkelwagen|Roltrap|Bakfiets|Kaasschaaf|OV-chipkaart|Bolderkar',
        h: 'Boemerang|Zandloper|Metronoom|Periscoop|Parachute|Onderzeeër|Luchtballon|Typemachine|Grammofoon|Jukebox|Defibrillator|Satelliet|Windmolen|Loopband|Stethoscoop|Doedelzak|Accordeon|Zonnewijzer|Telraam|Caleidoscoop|Katapult|Streepjescode|Wachtwoord|Wifi|Emoji|Hashtag|Podcast|Draaiorgel|Pinautomaat|Stoomstrijkijzer',
      },
      screen: {
        k: 'Frozen|Toy Story|De Leeuwenkoning|Finding Nemo|Cars|Minions|Paw Patrol|De Kleine Zeemeermin|Vaiana|Encanto|Binnenstebuiten|Coco|Ratatouille|Up|Monsters en Co.|De Incredibles|Kung Fu Panda|Ice Age|Zootropolis|Bluey|Teletubbies|Sesamstraat|Pokémon|Brandweerman Sam|De Smurfen|Alfred J. Kwak|Sprookjesboom|De Fabeltjeskrant|Het Klokhuis|Pluk van de Petteflet',
        n: 'Star Wars|Titanic|Jurassic Park|Home Alone|E.T.|Back to the Future|Harry Potter|Mamma Mia!|Grease|The Simpsons|Friends|Stranger Things|The Avengers|Barbie|Wallace & Gromit|Sjakie en de chocoladefabriek|Jungle Book|101 Dalmatiërs|Belle en het Beest|Wednesday|Goede Tijden, Slechte Tijden|Boer zoekt Vrouw|Wie is de Mol?|Heel Holland Bakt|Het Journaal|De Slimste Mens|Lingo|Ik hou van Holland|Expeditie Robinson|Flikken Maastricht|Baantjer|Undercover|Gooische Vrouwen|Kinderen voor Kinderen|SpangaS|Het Huis Anubis|Sinterklaasjournaal|Mr. Bean|Spoorloos|Floris',
        h: 'The Godfather|Casablanca|The Matrix|Inception|Forrest Gump|Gladiator|The Sound of Music|Groundhog Day|Jumanji|Dirty Dancing|Notting Hill|Love Actually|Soldaat van Oranje|Karakter|Alles is Liefde|Ciske de Rat|Kruimeltje|Pietje Bell|Abeltje|Oppassen!!!|Medisch Centrum West|Zeg \'ns Aaa|Toen was geluk heel gewoon|De Luizenmoeder|Pipo de Clown|Ja zuster, nee zuster|Q & Q|Willem Wever|Swiebertje|Star Trek',
      },
      food: {
        k: 'Pizza|IJsje|Banaan|Appel|Chocola|Pannenkoek|Spaghetti|Popcorn|Aardbei|Wortel|Kaas|Ei|Boterham|Patat|Lolly|Verjaardagstaart|Koekje|Watermeloen|Hagelslag|Hamburger|Melk|Sinaasappelsap|Pindakaas|Tosti|Druiven|Suikerspin|Poffertjes|Frikandel|Pepernoten|Appelmoes|Knakworst',
        n: 'Stroopwafel|Bitterbal|Kroket|Oliebol|Appelflap|Drop|Speculaas|Kruidnoten|Tompouce|Haring|Kibbeling|Stamppot|Hutspot|Boerenkool|Erwtensoep|Rookworst|Bami|Nasi|Saté|Kapsalon|Shoarma|Sushi|Lasagne|Croissant|Wafel|Muffin|Brownie|Smoothie|Milkshake|Avocado|Ananas|Kokosnoot|Broccoli|Champignon|Knoflook|Ui|Mayonaise|Pindasaus|Chocomel|Vla',
        h: 'Ontbijtkoek|Krentenbol|Beschuit met muisjes|Hollandse nieuwe|Zuurkool|Hachee|Slavink|Gehaktbal|Kaassoufflé|Frikandel speciaal|Advocaat|Karnemelk|Limburgse vlaai|Bossche bol|Zeeuwse bolus|Tijgerbrood|Ossenworst|Babi pangang|Loempia|Stoofvlees met friet|Paella|Risotto|Guacamole|Hummus|Falafel|Kaasfondue|Gourmetten|Ramen|Macaron|Crème brûlée',
      },
      sports: {
        k: 'Voetbal|Zwemmen|Hardlopen|Fietsen|Tennis|Basketbal|Skiën|Schaatsen|Dansen|Touwtjespringen|Verstoppertje|Tikkertje|Hinkelen|Trampolinespringen|Skateboarden|Vissen|Klimmen|Paardrijden|Bowlen|Turnen|Karate|Surfen|Sleeën|Skeeleren|Midgetgolf|Tafeltennis|Zaklopen|Stoelendans|Touwtrekken|Koekhappen',
        n: 'Golf|Rugby|Korfbal|Volleybal|Hockey|IJshockey|Badminton|Boksen|Judo|Roeien|Zeilen|Kanoën|Schoonspringen|Snowboarden|Marathon|Triatlon|Hoogspringen|Verspringen|Speerwerpen|Polsstokhoogspringen|Darten|Biljarten|Dammen|Schaken|Handboogschieten|Schermen|Worstelen|Formule 1|Tour de France|Olympische Spelen|WK voetbal|Strafschop|Scheidsrechter|Keeper|Medaille|Elfstedentocht|Fierljeppen|Waterpolo|Handbal|Wielrennen',
        h: 'Curling|Bobsleeën|Biatlon|Tienkamp|Synchroonzwemmen|Sumoworstelen|Polo|Honkbal|American football|Squash|Kitesurfen|Paragliden|Bungeejumpen|Parkour|Shorttrack|Kunstrijden|Waterskiën|Oriëntatieloop|Kogelstoten|Kogelslingeren|Estafette|Fotofinish|Buitenspel|Hattrick|Slam dunk|Hole-in-one|Schaakmat|Wimbledon|Klapschaats|Wadlopen|Kaatsen|Klootschieten',
      },
      animals: {
        k: 'Hond|Kat|Paard|Koe|Varken|Schaap|Kip|Eend|Konijn|Muis|Olifant|Giraf|Leeuw|Aap|Pinguïn|Vis|Kikker|Vlinder|Bij|Slak|Dinosaurus|Eenhoorn|Draak|Tijger|Beer|Uil|Haai|Walvis|Dolfijn|Krokodil',
        n: 'Kangoeroe|Koala|Panda|Zebra|Nijlpaard|Neushoorn|Kameel|Struisvogel|Flamingo|Pauw|Papegaai|Arend|Vleermuis|Egel|Eekhoorn|Vos|Wolf|Hert|Inktvis|Kwal|Krab|Kreeft|Zeehond|IJsbeer|Schildpad|Slang|Kameleon|Spin|Lieveheersbeestje|Mug|Mier|Regenworm|Goudvis|Hamster|Cavia|Ezel|Geit|Zwaan|Ooievaar|Zeepaardje',
        h: 'Vogelbekdier|Luiaard|Gordeldier|Miereneter|Orang-oetan|Stokstaartje|Maki|Hyena|Jachtluipaard|Luipaard|Stekelvarken|Bever|Otter|Walrus|Narwal|Manta|Zeester|Pelikaan|Toekan|Gier|Specht|Kolibrie|Vuurvliegje|Schorpioen|Vogelspin|Sprinkhaan|Rups|Kikkervisje|Lama|Mol|Grutto|Kievit',
      },
    },
  };
  const CATS = [
    ['people', T('People', 'Personen')], ['places', T('Places', 'Plaatsen')], ['things', T('Things', 'Dingen')],
    ['screen', T('Films & TV', 'Films & tv')], ['food', T('Food & drink', 'Eten & drinken')], ['sports', T('Sports & games', 'Sport & spel')],
    ['animals', T('Animals', 'Dieren')],
  ];
  const CAT_KEYS = CATS.map((c) => c[0]);
  const LEVELS = [['kids', T('Kids', 'Kinderen')], ['normal', T('Normal', 'Normaal')], ['hard', T('Hard', 'Moeilijk')]];
  const LEVEL_INFO = {
    kids: T('Easy words that children know.', 'Makkelijke woorden die kinderen kennen.'),
    normal: T('Everyday words, with some easy ones.', 'Gewone woorden, met wat makkelijke ertussen.'),
    hard: T('Trickier words for experienced players.', 'Lastigere woorden voor ervaren spelers.'),
  };
  const TIMES = [[30, '30 s'], [45, '45 s'], [60, '60 s']];
  const PERS = [[4, '4'], [5, '5'], [6, '6']];
  const GOALS = [['p15', T('15 points', '15 punten')], ['p25', T('25 points', '25 punten')], ['p40', T('40 points', '40 punten')], ['r3', T('3 rounds', '3 rondes')], ['r5', T('5 rounds', '5 rondes')]];
  /* Kids: the easy words. Normal: normal plus easy. Hard: hard plus normal. */
  const TIERS = { kids: ['k'], normal: ['n', 'k'], hard: ['h', 'n'] };
  function pool(level, cats) {
    const lang = WORDS[App.lang === 'nl' ? 'nl' : 'en'];
    const out = new Set();
    cats.forEach((c) => (TIERS[level] || TIERS.normal).forEach((t) => L(lang[c][t]).forEach((w) => out.add(w))));
    return [...out];
  }
  /* Words already shown while the app is open, so the next game doesn't repeat them. */
  const used = new Set();

  /* Teams: fun default names, an emoji and a palette colour (CSS variable). */
  const TEAMS = [
    { name: T('Red Foxes', 'Rode Vossen'), emoji: '🦊', color: 'var(--p-red)' },
    { name: T('Blue Whales', 'Blauwe Walvissen'), emoji: '🐳', color: 'var(--p-blue)' },
    { name: T('Green Frogs', 'Groene Kikkers'), emoji: '🐸', color: 'var(--p-green)' },
    { name: T('Yellow Bees', 'Gele Bijen'), emoji: '🐝', color: 'var(--p-yellow)' },
  ];
  const clean = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, 24);
  /* Icons to pick for a team, or type your own emoji. */
  const EMOJIS = ['🦊', '🐳', '🐸', '🐝', '🦁', '🐼', '🐯', '🐙', '🦄', '🐧', '🦖', '🐢', '🦉', '🐨', '🦈', '🐞',
    '🚀', '⚡', '🔥', '🌈', '⭐', '🍕', '🍩', '🌮', '⚽', '🏀', '🎸', '🎲', '👑', '💎', '🌵', '🍄'];
  /** The first emoji (one grapheme with a pictograph) in a string, or ''. */
  function emojiOf(s) {
    const str = String(s == null ? '' : s).trim();
    if (!str) return '';
    const parts = typeof Intl !== 'undefined' && Intl.Segmenter ? [...new Intl.Segmenter().segment(str)].map((x) => x.segment) : Array.from(str);
    const hit = parts.find((g) => /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(g));
    return hit ? hit.slice(0, 16) : '';
  }
  const pts = (n) => n + (n === 1 ? T(' point', ' punt') : T(' points', ' punten'));

  const ICON = '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v9a1.5 1.5 0 0 1-1.5 1.5H10l-4 4v-4h-.5A1.5 1.5 0 0 1 4 14.5z"/><path d="M8 8.5h8M8 12h5"/>';
  const ART = '<rect x="1" y="1" width="46" height="46" rx="11" fill="#2E9C9A" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/>' +
    '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)" stroke="none"/>' +
    '<ellipse cx="24" cy="42" rx="14" ry="2.6" fill="rgba(35,31,42,.24)" stroke="none"/>' +
    // the word card, a little tilted, two words ticked off
    '<g transform="rotate(-8 19 24)">' +
    '<rect x="8" y="9" width="22" height="30" rx="3" fill="#FBF6EA" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/>' +
    '<path d="M12 15h9M12 20.5h14M12 26h8M12 31.5h14" stroke="rgba(35,31,42,.32)" stroke-width="2" stroke-linecap="round"/>' +
    '<path d="M22.6 14.8l1.5 1.5 3-3.2M21.6 25.8l1.5 1.5 3-3.2" fill="none" stroke="#4E9F5E" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
    '</g>' +
    // speech bubble
    '<path d="M28 6h13a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-7l-4 4v-4h-2a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3z" fill="#F2C641" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/>' +
    '<circle cx="30.5" cy="13" r="1.4" fill="#231F2A" stroke="none"/><circle cx="34.5" cy="13" r="1.4" fill="#231F2A" stroke="none"/><circle cx="38.5" cy="13" r="1.4" fill="#231F2A" stroke="none"/>' +
    // the clock
    '<path d="M35 26.6h4" stroke="#231F2A" stroke-width="2" stroke-linecap="round"/>' +
    '<circle cx="37" cy="35" r="7" fill="#D6453D" stroke="#231F2A" stroke-width="2"/>' +
    '<path d="M37 31.4V35l2.4 1.6" fill="none" stroke="#FBF6EA" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<path d="M33.2 30.2a5.6 5.6 0 0 1 2.2-1.3" fill="none" stroke="rgba(255,255,255,.5)" stroke-width="1.4" stroke-linecap="round"/>';

  const css = `
  .expl { width: min(100%, 520px); display: flex; flex-direction: column; gap: 12px; align-items: stretch; margin: 0 auto; }
  .expl-card { box-sizing: border-box; border: 1px solid var(--line); border-radius: var(--r); background: var(--surface); padding: 16px; display: flex; flex-direction: column; gap: 12px; }
  .expl-card h3 { margin: 0; font-size: 20px; letter-spacing: -.02em; }
  .expl-card p { margin: 0; color: var(--muted); font-size: 14px; }
  .expl-center { align-items: center; text-align: center; }
  .expl-center .btn.block { width: 100%; }
  .expl-field { display: flex; flex-direction: column; gap: 6px; }
  .expl-goal .seg { flex-wrap: wrap; overflow: visible; }
  .expl-goal .seg button { flex: 1 1 30%; }
  .expl-lbl { font-size: 13px; font-weight: 650; color: var(--ink-2); }
  .expl-hd { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
  .expl .seg { align-self: flex-start; }
  .expl .seg button { height: 38px; min-width: 46px; font-size: 14px; }
  .expl-teams { display: flex; flex-direction: column; gap: 8px; }
  .expl-team { border: 1px solid var(--line); border-left: 6px solid var(--tc); border-radius: var(--r-sm); padding: 10px; display: flex; flex-direction: column; gap: 8px; background: var(--surface); }
  .expl-tname { display: flex; gap: 8px; align-items: center; }
  .expl-emoji { font-size: 26px; line-height: 1; flex: none; width: 48px; height: 44px; padding: 0; display: grid; place-items: center; border: 1px solid var(--line); border-radius: var(--r-sm); background: var(--surface-2); cursor: pointer; transition: border-color .15s, transform .1s; }
  .expl-emoji:active { transform: scale(.94); }
  .expl-emoji[aria-expanded="true"] { border-color: var(--tc); box-shadow: inset 0 0 0 1px var(--tc); }
  .expl-pick { display: flex; flex-direction: column; gap: 8px; }
  .expl-egrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(42px, 1fr)); gap: 4px; }
  .expl-egrid button { height: 42px; padding: 0; font-size: 24px; line-height: 1; border: 1px solid transparent; border-radius: var(--r-sm); background: none; cursor: pointer; }
  .expl-egrid button[aria-pressed="true"] { border-color: var(--tc); background: var(--surface-2); }
  .expl-own { display: flex; gap: 8px; align-items: center; font-size: 13px; color: var(--muted); }
  .expl-own .input { width: 72px; height: 40px; text-align: center; font-size: 22px; }
  .expl-tname .input { flex: 1; min-width: 0; height: 44px; font-weight: 650; font-size: 16px; }
  .expl-chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .expl-chip { display: inline-flex; align-items: center; min-height: 40px; padding: 4px 12px; border-radius: 999px; border: 1px solid var(--line); background: var(--surface-2); color: var(--ink); font: inherit; font-size: 14px; cursor: pointer; max-width: 100%; transition: border-color .15s, transform .1s; }
  .expl-chip:active { transform: scale(.96); }
  .expl-chip span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .expl-chip.first { border-color: var(--tc); box-shadow: inset 0 0 0 1px var(--tc); }
  .expl-empty { font-size: 13px; color: var(--muted); padding: 8px 0; }
  .expl-count { display: flex; align-items: center; gap: 10px; font-size: 14px; color: var(--muted); }
  .expl-count b { min-width: 1.6em; text-align: center; font-size: 18px; color: var(--ink); font-variant-numeric: tabular-nums; }
  .expl-count .btn { width: 44px; height: 44px; padding: 0; justify-content: center; font-size: 22px; line-height: 1; }
  .expl-cats { display: flex; flex-wrap: wrap; gap: 6px; }
  .expl-cat { min-height: 40px; padding: 4px 12px; border-radius: 999px; border: 1px solid var(--line); background: var(--surface); color: var(--muted); font: inherit; font-size: 14px; font-weight: 600; cursor: pointer; transition: background-color .15s, color .15s, border-color .15s; }
  .expl-cat[aria-pressed="true"] { background: var(--accent-soft); color: var(--ink); border-color: var(--accent); }
  .expl-mode { display: flex; gap: 14px; align-items: center; text-align: left; padding: 12px 14px; border: 1px dashed var(--line-2); border-radius: var(--r-sm); background: var(--surface-2); color: var(--ink); font: inherit; cursor: pointer; }
  .expl-mode svg { width: 26px; height: 26px; flex: none; }
  .expl-mode b { display: block; font-size: 15px; }
  .expl-mode small { display: block; color: var(--muted); font-size: 13px; margin-top: 2px; }
  .expl-board { display: flex; flex-direction: column; gap: 6px; }
  .expl-brow { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 6px 10px; align-items: center; padding: 8px 12px; border: 1px solid var(--line); border-radius: var(--r-sm); background: var(--surface); transition: border-color .2s, box-shadow .2s; }
  .expl-brow.on { border-color: var(--tc); box-shadow: 0 0 0 1px var(--tc); }
  .expl-brow .nm { font-weight: 650; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .expl-brow .sc { font-weight: 800; font-size: 22px; font-variant-numeric: tabular-nums; display: flex; align-items: baseline; gap: 6px; }
  .expl-brow .pg { grid-column: 1 / -1; height: 6px; border-radius: 3px; background: var(--surface-3); overflow: hidden; }
  .expl-brow .pg i { display: block; height: 100%; width: 0; background: var(--tc); transition: width .7s var(--ease); }
  .expl-plus { color: var(--ok); font-weight: 750; font-size: 14px; animation: expl-pop .5s ease-out both; }
  .expl-sw { width: 14px; height: 14px; border-radius: 4px; flex: none; background: var(--tc); border: 1.5px solid var(--ill-ink); box-sizing: border-box; }
  .expl-banner { width: 100%; box-sizing: border-box; border-radius: var(--r-sm); padding: 14px; background: var(--surface-2); background: color-mix(in srgb, var(--tc) 20%, var(--surface)); border: 2px solid var(--tc); text-align: center; animation: expl-pop .4s var(--ease) both; }
  .expl-banner .em { font-size: 42px; line-height: 1.1; }
  .expl-banner b { display: block; font-size: 24px; letter-spacing: -.02em; overflow-wrap: anywhere; }
  .expl-who { font-size: 14px; color: var(--muted); }
  .expl-who b { display: block; font-size: 26px; color: var(--ink); letter-spacing: -.02em; overflow-wrap: anywhere; }
  .expl-note { font-weight: 650; color: var(--accent) !important; }
  .expl-rules { margin: 0; padding-left: 20px; color: var(--muted); font-size: 14px; text-align: left; display: flex; flex-direction: column; gap: 4px; align-self: stretch; }
  .expl-play { position: fixed; inset: 0; z-index: 60; box-sizing: border-box; display: flex; flex-direction: column; gap: 10px; padding: calc(10px + var(--safe-t)) 14px calc(14px + var(--safe-b)); background: var(--bg); color: var(--ink); touch-action: manipulation; user-select: none; -webkit-user-select: none; transition: background-color .25s; }
  .expl-play.time { background: var(--ink); color: var(--bg); }
  .expl-top { display: flex; align-items: center; gap: 10px; min-height: 44px; font-weight: 650; }
  .expl-x { width: 44px; height: 44px; padding: 0; flex: none; }
  .expl-x.armed { background: var(--bad); border-color: var(--bad); color: var(--bg); }
  .expl-tm { flex: 1; min-width: 0; display: flex; gap: 8px; align-items: center; }
  .expl-tm span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .expl-time { font-variant-numeric: tabular-nums; font-size: 30px; font-weight: 800; min-width: 2em; text-align: right; }
  .expl-play.low .expl-time { color: var(--bad); animation: expl-pulse 1s ease-in-out infinite; }
  .expl-play.time .expl-time { color: inherit; animation: none; }
  .expl-bar { height: 10px; border-radius: 5px; background: var(--surface-3); overflow: hidden; flex: none; }
  .expl-bar i { display: block; height: 100%; background: var(--tc); transform-origin: left center; transition: transform .1s linear, background-color .3s; }
  .expl-play.low .expl-bar i { background: var(--bad); }
  .expl-area { flex: 1; min-height: 0; display: flex; flex-direction: column; justify-content: center; }
  .expl-big { font-size: min(42vw, 36vh); font-weight: 800; text-align: center; line-height: 1; animation: expl-zoom .8s ease-out both; }
  .expl-msg { font-size: clamp(34px, 11vw, 64px); font-weight: 800; text-align: center; letter-spacing: -.02em; animation: expl-pop .4s var(--ease) both; }
  .expl-words { display: flex; flex-direction: column; gap: 8px; flex: 1; min-height: 0; }
  .expl-words.in { animation: expl-in .32s var(--ease) both; }
  .expl-w { flex: 1 1 0; min-height: 52px; max-height: 120px; box-sizing: border-box; display: flex; align-items: center; gap: 12px; padding: 6px 14px; border: 2px solid var(--line-2); border-radius: var(--r); background: var(--surface); color: var(--ink); font: inherit; font-size: clamp(19px, 6.2vw, 30px); font-weight: 750; letter-spacing: -.01em; text-align: left; line-height: 1.1; cursor: pointer; overflow-wrap: anywhere; transition: background-color .15s, border-color .15s, color .15s, transform .1s; }
  .expl-w:active { transform: scale(.98); }
  .expl-w .ck { flex: none; width: 34px; height: 34px; box-sizing: border-box; border-radius: 50%; border: 2px solid var(--line-2); display: grid; place-items: center; }
  .expl-w .ck svg { width: 20px; height: 20px; opacity: 0; transition: opacity .15s; }
  .expl-w.ok { background: var(--ok); border-color: var(--ok); color: var(--bg); }
  .expl-w.ok .ck { border-color: currentColor; }
  .expl-w.ok .ck svg { opacity: 1; }
  .expl-foot { display: flex; justify-content: space-between; align-items: center; gap: 10px; font-size: 14px; color: var(--muted); min-height: 26px; }
  .expl-foot b { color: var(--ink); font-size: 20px; font-variant-numeric: tabular-nums; }
  .expl-play.counting .expl-foot b, .expl-play.time .expl-foot { visibility: hidden; }
  .expl-rev { display: flex; flex-direction: column; gap: 6px; align-self: stretch; }
  .expl-rev .expl-w { font-size: 18px; min-height: 48px; flex: none; border-width: 1px; }
  .expl-rev .expl-w .ck { width: 28px; height: 28px; }
  .expl-pts { font-size: 54px; font-weight: 800; line-height: 1; text-align: center; color: var(--ok); font-variant-numeric: tabular-nums; }
  @keyframes expl-in { from { opacity: 0; transform: translateX(36px); } to { opacity: 1; transform: none; } }
  @keyframes expl-zoom { from { transform: scale(1.6); opacity: 0; } 30% { opacity: 1; } to { transform: scale(1); opacity: 1; } }
  @keyframes expl-pulse { 50% { transform: scale(1.18); } }
  @keyframes expl-pop { from { transform: scale(.6); opacity: 0; } to { transform: none; opacity: 1; } }
  @media (max-height: 520px) {
    .expl-play { gap: 6px; padding-top: calc(6px + var(--safe-t)); padding-bottom: calc(8px + var(--safe-b)); }
    .expl-words { display: grid; grid-template-columns: 1fr 1fr; grid-auto-rows: 1fr; }
    .expl-w { font-size: 18px; min-height: 40px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .expl *, .expl-play, .expl-play * { animation: none !important; transition: none !important; }
  }`;

  /* ---------- Big screen (js/shell/tv.js): the TV keeps time and score, only the explainer's phone shows the words ----------
     Teams by seat (seat % teams). Screen → all: { t: 'xs', turn, team, ex } whose turn, { t: 'xo', turn, n } time is up,
     { t: 'xe' } the end. Screen → explainer only: { t: 'xc', turn, c, words } a card. Explainer → screen: { t: 'xg', turn }
     start, { t: 'xk', turn, c, i } tick (or untick) word i of card c. */
  const TV = {
    min: 4, max: 8,
    options: [
      { key: 'teams', label: T('Teams', 'Teams'), choices: [['2', '2'], ['3', '3']], def: '2' },
      { key: 'rounds', label: T('Rounds', 'Rondes'), choices: [['2', '2'], ['3', '3'], ['4', '4']], def: '3' },
      { key: 'time', label: T('Time per turn', 'Tijd per beurt'), choices: TIMES.map(([v, l]) => [String(v), l]), def: '45' },
      { key: 'level', label: T('Difficulty', 'Moeilijkheid'), choices: LEVELS, def: 'normal' },
    ],
    screen(stage, room, info, api) {
      const h = App.h;
      const N = room.players.length;
      const nT = Math.max(2, Math.min(3, +api.options.teams || 2, Math.floor(N / 2)));
      const rounds = Math.max(1, Math.min(6, +api.options.rounds || 3));
      const secs = Math.max(15, Math.min(90, +api.options.time || 45));
      const teams = Array.from({ length: nT }, (_, t) => Object.assign({}, TEAMS[t], { seats: room.players.filter((p) => p.seat % nT === t).map((p) => p.seat), score: 0 }));
      let deck = api.rng.shuffle(pool(LEVELS.some((l) => l[0] === api.options.level) ? api.options.level : 'normal', CAT_KEYS).filter((w) => !used.has(w)));
      let turn = -1, phase = 'ready', cards = [], timer = null, ex = -1;
      const team = () => teams[turn % nT];
      const got = () => cards.reduce((n, c) => n + c.ok.filter(Boolean).length, 0);
      function deal() {
        if (deck.length < 5) deck = api.rng.shuffle(pool('normal', CAT_KEYS));
        const words = deck.splice(0, 5);
        words.forEach((w) => used.add(w));
        cards.push({ words, ok: words.map(() => false) });
        room.sendTo(ex, { t: 'xc', turn, c: cards.length - 1, words });
      }
      api.fromPhone((m, seat) => {
        if (seat !== ex || m.turn !== turn) return;
        if (m.t === 'xg' && phase === 'ready') begin();
        else if (m.t === 'xk' && phase === 'play') {
          const c = cards[m.c | 0], i = m.i | 0;
          if (!c || i < 0 || i >= c.ok.length) return;
          c.ok[i] = !c.ok[i];
          if (m.c === cards.length - 1 && c.ok.every(Boolean)) deal();
          draw();
        }
      });
      function next() {
        turn++;
        if (turn >= nT * rounds) return end();
        const tm = team();
        const k = Math.floor(turn / nT);
        ex = tm.seats.length ? tm.seats[k % tm.seats.length] : -1;
        cards = [];
        phase = 'ready';
        room.send({ t: 'xs', turn, team: turn % nT, ex });
        draw();
      }
      function begin() {
        if (phase !== 'ready') return;
        phase = 'play';
        timer = api.timer(secs, over);
        deal();
        draw();
      }
      function over() {
        if (phase !== 'play') return;
        phase = 'over';
        timer.stop();
        const n = got();
        team().score += n;
        room.send({ t: 'xo', turn, n });
        draw();
      }
      function scores() {
        return h('div', { class: 'tvg-board' }, teams.map((t) => h('div', { class: 'tv-pl', style: { borderColor: t.color } },
          h('span', null, t.emoji), h('span', { class: 'tv-name' }, t.name + ' · ' + t.seats.map((s) => api.name(s)).join(', ')),
          h('span', { class: 'tv-val' }, String(t.score)))));
      }
      function draw() {
        const tm = team();
        let main;
        if (phase === 'ready') {
          main = [h('p', { class: 'tvg-big' }, `${tm.emoji} ${tm.name}`),
            h('p', { class: 'tvg-sub' }, T(`${api.name(ex)} explains, the team guesses. ${api.name(ex)}: tap Start on your phone.`, `${api.name(ex)} legt uit, het team raadt. ${api.name(ex)}: tik op Start op je telefoon.`)),
            h('div', { class: 'tvg-row' }, h('button', { class: 'btn lg', type: 'button', onclick: begin }, T('Start from here', 'Start vanaf hier')))];
        } else if (phase === 'play') {
          main = [h('p', { class: 'tvg-big' }, `${tm.emoji} ${api.name(ex)} ` + T('is explaining…', 'legt uit…')), timer.el,
            h('p', { class: 'tvg-big', 'aria-live': 'polite' }, T(`${got()} guessed`, `${got()} geraden`))];
        } else {
          main = [h('p', { class: 'tvg-big' }, T(`Time! ${tm.name} +${got()}`, `Tijd! ${tm.name} +${got()}`)),
            h('div', { class: 'tvg-opts' }, cards.flatMap((c) => c.words.map((w, i) => h('div', { class: 'tvg-opt' + (c.ok[i] ? ' ok' : ' dim') }, h('span', null, w))))),
            h('div', { class: 'tvg-row' }, h('button', { class: 'btn primary lg', type: 'button', onclick: next }, turn + 1 >= nT * rounds ? T('See who won', 'Bekijk wie er wint') : T('Next turn', 'Volgende beurt')))];
        }
        stage.replaceChildren(h('div', { class: 'tvg-cols' },
          h('div', { class: 'tvg-card', style: { '--tc': tm.color } }, h('div', { class: 'tvg-row' }, h('span', { class: 'sx-chip' }, T(`Round ${Math.floor(turn / nT) + 1} of ${rounds}`, `Ronde ${Math.floor(turn / nT) + 1} van ${rounds}`))), main),
          h('div', { class: 'tvg-card' }, h('h2', { class: 'tv-h' }, T('Teams', 'Teams')), scores())));
      }
      function end() {
        phase = 'end';
        room.send({ t: 'xe' });
        const max = Math.max(...teams.map((t) => t.score));
        const win = teams.filter((t) => t.score === max);
        stage.replaceChildren(h('div', { class: 'tvg-card' },
          h('p', { class: 'tvg-big' }, win.length === 1 ? `🏆 ${win[0].emoji} ${win[0].name}` : T("It's a tie!", 'Gelijkspel!')),
          scores(),
          h('div', { class: 'tvg-row' },
            h('button', { class: 'btn primary lg', type: 'button', onclick: () => api.again() }, T('Play again', 'Nog een keer')),
            h('button', { class: 'btn lg', type: 'button', onclick: () => api.lobby() }, T('Back to the room', 'Terug naar de kamer')))));
      }
      next();
    },
    phone(stage, room, info, api) {
      const h = App.h;
      let turn = -1, ex = -1, team = 0, cards = [];
      const nT = () => Math.max(2, Math.min(3, +api.options.teams || 2, Math.floor(room.players.length / 2)));
      const show = (...kids) => stage.replaceChildren(h('div', { class: 'tvg-phone', 'aria-live': 'polite' }, kids));
      function drawCard() {
        const c = cards[cards.length - 1];
        if (!c) return;
        show(h('p', { class: 'tvg-sub' }, T('Explain these words, never say them. Tap a word when it is guessed.', 'Leg deze woorden uit, zeg ze nooit. Tik een woord aan als het geraden is.')),
          h('div', { class: 'tvg-opts' }, c.words.map((w, i) => h('button', {
            class: 'tvg-opt' + (c.ok[i] ? ' ok' : ''), type: 'button', 'aria-pressed': String(c.ok[i]),
            onclick: () => { c.ok[i] = !c.ok[i]; room.sendToHost({ t: 'xk', turn, c: cards.length - 1, i }); drawCard(); },
          }, h('span', null, w)))));
      }
      api.fromScreen((m) => {
        if (m.t === 'xs') {
          turn = m.turn | 0; ex = m.ex | 0; team = m.team | 0; cards = [];
          const tm = TEAMS[team] || TEAMS[0];
          if (ex === room.seat) {
            show(h('p', { class: 'tvg-big' }, T('You explain!', 'Jij legt uit!')),
              h('p', { class: 'tvg-sub' }, T('Only you see the words. Ready?', 'Alleen jij ziet de woorden. Klaar?')),
              h('button', { class: 'btn primary block lg', type: 'button', onclick: () => room.sendToHost({ t: 'xg', turn }) }, T('Start', 'Start')));
          } else if (room.seat % nT() === team) show(h('p', { class: 'tvg-big' }, `${tm.emoji} ` + T('Your team is up: guess!', 'Jouw team is aan de beurt: raden!')), h('p', { class: 'tvg-sub' }, api.name(ex) + T(' explains.', ' legt uit.')));
          else show(h('p', { class: 'tvg-big' }, `${tm.emoji} ${tm.name}`), h('p', { class: 'tvg-sub' }, T('Not your turn: keep quiet and watch the big screen.', 'Niet jouw beurt: stil zijn en kijk op het grote scherm.')));
        } else if (m.t === 'xc' && m.turn === turn && ex === room.seat && Array.isArray(m.words)) {
          cards[m.c | 0] = { words: m.words.slice(0, 6).map(String), ok: m.words.slice(0, 6).map(() => false) };
          drawCard();
        } else if (m.t === 'xo' && m.turn === turn) {
          show(h('p', { class: 'tvg-big' }, T('Time!', 'Tijd!')), h('p', { class: 'tvg-sub' }, T(`${m.n | 0} guessed. Look at the big screen.`, `${m.n | 0} geraden. Kijk op het grote scherm.`)));
        } else if (m.t === 'xe') show(h('p', { class: 'tvg-big' }, T('Done!', 'Klaar!')), h('p', { class: 'tvg-sub' }, T('The winner is on the big screen.', 'De winnaar staat op het grote scherm.')));
      });
      show(h('p', { class: 'tvg-big' }, T('Get ready…', 'Maak je klaar…')));
    },
  };

  App.register({
    id: 'explain-it',
    name: T('Explain It', 'Leg Uit'),
    cat: 'words',
    by: 'IAMichan',
    added: '2026-12-09',
    changes: [{ by: 'IAMichan', date: '2026-12-13', what: T('Pick your own icon for every team, next to its own name.', 'Kies voor elk team je eigen icoon, naast een eigen naam.') }, { by: 'IAMichan', date: '2026-12-09', what: T('Big screen: the TV keeps time and score, only the explainer\'s phone shows the words.', 'Groot scherm: de tv houdt tijd en stand bij, alleen de telefoon van de uitlegger toont de woorden.') }, { by: 'IAMichan', date: '2026-12-09', what: T('Set up a game step by step: one question per screen, then an overview with Change and Start.', 'Stel een potje stap voor stap in: één vraag per scherm, daarna een overzicht met Wijzig en Start.') }],
    desc: T('Teams race the clock: explain five words without saying them, your team shouts the answers.', 'Teams tegen de klok: leg vijf woorden uit zonder ze te zeggen, je team roept de antwoorden.'),
    tags: 'party team teams explain describe guess words timer group family uitleggen omschrijven raden woorden feest familie groep',
    badge: T('New', 'Nieuw'),
    icon: ICON,
    art: ART,
    players: { min: 4, max: 16 },
    // scoring and extra time only change the game in the Sandbox; the 3-2-1 speed comes before the clock runs
    tune: [
      { key: 'points', name: T('Points per word', 'Punten per woord'), desc: T('What every guessed word is worth.', 'Wat elk geraden woord waard is.'), min: 1, max: 5, step: 1, def: 1 },
      { key: 'bonus', name: T('Full card bonus', 'Bonus voor een volle kaart'), desc: T('Extra points for every card the team guesses completely.', 'Extra punten voor elke kaart die het team helemaal raadt.'), min: 0, max: 5, step: 1, def: 0 },
      { key: 'extra', name: T('Extra time per word', 'Extra tijd per woord'), desc: T('Seconds added to the clock for every guessed word.', 'Seconden die er bij elk geraden woord bij komen.'), min: 0, max: 5, step: 0.5, def: 0, fmt: (v) => `+${v} s` },
      { key: 'count', name: T('Countdown speed', 'Snelheid van het aftellen'), desc: T('How long each step of 3-2-1 takes before the turn starts.', 'Hoe lang elke stap van 3-2-1 duurt voordat de beurt begint.'), min: 0.4, max: 1.5, step: 0.05, def: 0.85, feel: true, fmt: (v) => `${v.toFixed(2)} s` },
    ],
    setup: true,
    surprise: false, // needs a group: not for 'Surprise me'
    online: false, // one phone that goes round the teams, no Nearby/Online
    async: false,
    duel: false,
    help: T(`<p>A team game for 4 to 16 people on one phone. Split into 2 to 4 teams; the teams take turns.</p>
      <ul><li>On your team's turn, one player is the <b>explainer</b> and gets the phone. The others in the team guess.</li>
      <li>Tap <b>Ready</b>. After 3-2-1 a card with 5 words appears (4 or 6 if you choose so in the setup). Explain them in any order, but <b>never say the word or a part of it</b>. No "sounds like", no spelling, no other languages.</li>
      <li>Your team shouts the answers. Tap a word as soon as it is guessed (tap again to undo). All words guessed? A new card appears.</li>
      <li>When time is up, check the marks together. Every guessed word is <b>1 point</b>.</li>
      <li>The explainer changes every turn. You play to a number of points or a number of rounds. The team with the most points when the target is reached wins, after every team has had the same number of turns. Equal at the top? One more round.</li></ul>
      <p>Keyboard: <kbd>1</kbd> to <kbd>6</kbd> tick off a word, <kbd>Esc</kbd> ends the turn.</p>`,
    `<p>Een teamspel voor 4 tot 16 mensen op één telefoon. Verdeel je in 2 tot 4 teams; de teams zijn om de beurt.</p>
      <ul><li>Is je team aan de beurt, dan is één speler de <b>uitlegger</b> en krijgt de telefoon. De rest van het team raadt.</li>
      <li>Tik op <b>Klaar</b>. Na 3-2-1 verschijnt een kaart met 5 woorden (of 4 of 6 als je dat bij het instellen kiest). Leg ze uit in elke volgorde, maar <b>zeg nooit het woord of een deel ervan</b>. Geen "rijmt op", niet spellen, geen andere talen.</li>
      <li>Je team roept de antwoorden. Tik een woord aan zodra het geraden is (nog een keer tikken maakt het ongedaan). Alles geraden? Dan komt er een nieuwe kaart.</li>
      <li>Is de tijd om, controleer dan samen de vinkjes. Elk geraden woord is <b>1 punt</b>.</li>
      <li>De uitlegger wisselt elke beurt. Je speelt tot een aantal punten of een aantal rondes. Het team met de meeste punten als het doel gehaald is wint, als elk team even vaak aan de beurt is geweest. Gelijk bovenaan? Dan nog een ronde.</li></ul>
      <p>Toetsenbord: <kbd>1</kbd> tot <kbd>6</kbd> vinken een woord aan, <kbd>Esc</kbd> stopt de beurt.</p>`),
    controls: [
      { keys: ['Arrows', 'Tab'], pad: 'dpad', do: T('Move between buttons', 'Tussen knoppen bewegen') },
      { keys: 'Enter', pad: 'A', touch: T('Tap Ready? Go!', 'Tik op Klaar? Start!'), do: T('Start your turn', 'Beurt starten') },
      { keys: '1-6', touch: T('Tap a word when it is guessed', 'Tik een woord aan als het geraden is'), do: T('Tick off a guessed word', 'Geraden woord aanvinken') },
      { keys: 'Esc', touch: T('Tap × twice', 'Tik twee keer op ×'), do: T('End the turn', 'Beurt stoppen') },
    ],
    bestLabel: (rec) => { const v = rec.get('stat:games', 0); return v ? T(v + (v === 1 ? ' game' : ' games'), v + (v === 1 ? ' potje' : ' potjes')) : null; },
    achievements: [
      { id: 'sweep', name: T('Clean Sweep', 'Kaart leeg'), desc: T('Guess every word on a card in one turn.', 'Raad alle woorden van een kaart in één beurt.'), icon: 'starFill', test: (e) => !!(e.data && e.data.full >= 1) },
      { id: 'ten', name: T('On Fire', 'Lekker bezig'), desc: T('Guess 10 words in a single turn.', 'Raad 10 woorden in één beurt.'), icon: 'flame', test: (e) => !!(e.data && e.data.best >= 10) },
      { id: 'close', name: T('Photo Finish', 'Fotofinish'), desc: T('Win a game by exactly one point.', 'Win een potje met precies één punt verschil.'), icon: 'flag', test: (e) => !!(e.data && e.data.margin === 1) },
      { id: 'crowd', name: T('Big Crowd', 'Volle bak'), desc: T('Play Explain It with 12 or more players.', 'Speel Leg Uit met 12 of meer spelers.'), icon: 'users', test: (e) => !!(e.data && e.data.n >= 12) },
    ],
    css,
    tv: TV,

    mount(root, ctx) {
      const { h } = ctx;
      const ico = (name) => App.icon(name);
      const app = h('div', { class: 'expl' });
      root.appendChild(app);

      /* ---------- settings (remembered per profile) ---------- */
      const inList = (v, list, d) => (list.some((x) => x[0] === v) ? v : d);
      const savedCats = ctx.setting('cats', null);
      const cfg = {
        time: inList(+ctx.setting('time', 45), TIMES, 45),
        per: inList(+ctx.setting('per', 5), PERS, 5),
        goal: inList(ctx.setting('goal', 'p25'), GOALS, 'p25'),
        level: inList(ctx.setting('level', 'normal'), LEVELS, 'normal'),
        cats: Array.isArray(savedCats) ? savedCats.filter((k) => CAT_KEYS.includes(k)) : CAT_KEYS.slice(),
      };
      if (!cfg.cats.length) cfg.cats = CAT_KEYS.slice();
      const setCfg = (k, v) => { cfg[k] = v; ctx.setSetting(k, v); };
      const goalOf = () => ({ kind: cfg.goal[0], n: +cfg.goal.slice(1) });

      /* ---------- players and teams ---------- */
      /* The players are remembered (per profile) with their team, so the next game opens with the same people in the
         same teams. Profiles are read fresh (a new name or avatar shows up), a deleted profile drops out. */
      const given = ctx.mode === 'local' && Array.isArray(ctx.players) && ctx.players.length >= 4;
      function savedPlayers() {
        const list = ctx.setting('players', null);
        if (!Array.isArray(list)) return null;
        const profiles = App.profile.list();
        const out = list.map((p) => {
          if (!p || !clean(p.name)) return null;
          if (!p.profile) return { name: clean(p.name), avatar: p.avatar, color: p.color, local: true, team: p.team };
          const pr = profiles.find((x) => x.id === p.profile);
          return pr ? { name: pr.name, avatar: pr.avatar, color: pr.color, local: true, profile: pr.id, team: p.team } : null;
        }).filter(Boolean);
        return out.length >= 4 ? out.slice(0, 16) : null;
      }
      const ps = given ? ctx.players.slice(0, 16) : ctx.mode === 'solo' ? savedPlayers() : null;
      const maxTeams = ps ? Math.min(4, Math.floor(ps.length / 2)) : 4;
      let nTeams = Math.max(2, Math.min(maxTeams, +ctx.setting('teams', 2) || 2));
      const savedNames = ctx.setting('names', null);
      const names = TEAMS.map((t, i) => (Array.isArray(savedNames) && clean(savedNames[i])) || t.name);
      const savedEmojis = ctx.setting('emojis', null);
      const emojis = TEAMS.map((t, i) => (Array.isArray(savedEmojis) && emojiOf(savedEmojis[i])) || t.emoji);
      let picking = -1; // the team whose icon picker is open
      const savedCounts = ctx.setting('counts', null);
      const counts = TEAMS.map((_, i) => Math.max(2, Math.min(8, (Array.isArray(savedCounts) && +savedCounts[i]) || 2)));
      let split = null; // per team: player indices; the first explains first
      function reSplit() {
        const order = ctx.shuffle(ps.map((_, i) => i));
        split = Array.from({ length: nTeams }, () => []);
        order.forEach((p, k) => split[k % nTeams].push(p));
      }
      /** The teams of last time, when every player still has one and every team keeps at least 2 players. */
      function restoreSplit() {
        const prev = given ? (ctx.setting('players', null) || []) : ps;
        const same = (a, b) => (a.profile || b.profile ? a.profile === b.profile : clean(a.name) === clean(b.name));
        const next = Array.from({ length: nTeams }, () => []);
        for (let p = 0; p < ps.length; p++) {
          const old = prev.find((x) => x && same(x, ps[p]));
          const t = old ? +old.team : NaN;
          if (!(t >= 0 && t < nTeams)) return false;
          next[t].push(p);
        }
        if (next.some((x) => x.length < 2)) return false;
        split = next;
        return true;
      }
      /** Remember the players in team order (the first of a team explains first). */
      function savePlayers() {
        if (!ps) return;
        const list = [];
        split.forEach((members, t) => members.forEach((p) => list.push({ name: ps[p].name, avatar: ps[p].avatar, color: ps[p].color, profile: ps[p].profile || null, team: t })));
        ctx.setSetting('players', list);
      }
      if (ps && !restoreSplit()) reSplit();
      if (ps) savePlayers();
      const pName = (p) => ps[p].name;

      /* ---------- screen awake during a turn (only inside this game) ---------- */
      let unhold = null; // the shared screen wake lock (js/core/display.js App.wake)
      function wake(on) {
        if (on && !unhold) unhold = App.wake.hold();
        else if (!on && unhold) { unhold(); unhold = null; }
      }
      ctx.cleanup(() => wake(false));

      /* The running turn gets the keys and the visibility changes. */
      let cur = null;
      ctx.keys((e) => { if (cur) cur.key(e); });
      ctx.on(document, 'visibilitychange', () => { if (cur) cur.vis(); });
      ctx.cleanup(() => { cur = null; });

      /* ---------- setup: a wizard (teams, words, rules), then an overview with Start ---------- */
      const okTeams = () => !ps || split.every((x) => x.length >= 2);
      const TOO_FEW = () => T('Every team needs at least 2 players.', 'Elk team heeft minstens 2 spelers nodig.');
      const labelOf = (list, v) => (list.find((x) => x[0] === v) || list[0])[1];
      const catsText = () => (cfg.cats.length === CAT_KEYS.length ? T('all categories', 'alle categorieën') : cfg.cats.length + T(' categories', ' categorieën'));
      const field = (label, el) => h('div', { class: 'expl-field' }, h('span', { class: 'expl-lbl' }, label), el);
      const seg = (opts, k, after) => ctx.seg(opts, cfg[k], (v) => { setCfg(k, v); ctx.sfx.tap(); if (after) after(); });

      function teamsBody() {
        const teamsBox = h('div', { class: 'expl-teams' });
        function drawTeams() {
          teamsBox.replaceChildren(...Array.from({ length: nTeams }, (_, t) => teamEditor(t)));
        }
        function teamEditor(t) {
          const d = TEAMS[t];
          const inp = h('input', { class: 'input', value: names[t], maxlength: 24, enterkeyhint: 'done', 'aria-label': T('Name of team ', 'Naam van team ') + (t + 1),
            oninput: () => { names[t] = inp.value; },
            onchange: () => { names[t] = clean(inp.value) || d.name; inp.value = names[t]; ctx.setSetting('names', names.map(clean)); } });
          const open = picking === t;
          const eBtn = h('button', { type: 'button', class: 'expl-emoji', 'aria-expanded': String(open), 'aria-label': T(`Change the icon of team ${t + 1}`, `Icoon van team ${t + 1} wijzigen`),
            title: T('Change icon', 'Icoon wijzigen'), onclick: () => { picking = open ? -1 : t; ctx.sfx.tap(); drawTeams(); } }, emojis[t]);
          const box = h('div', { class: 'expl-team', style: { '--tc': d.color } }, h('div', { class: 'expl-tname' }, eBtn, inp));
          if (open) {
            const setEmoji = (e) => { emojis[t] = e; ctx.setSetting('emojis', emojis.slice()); picking = -1; ctx.sfx.tap(); drawTeams(); };
            const own = h('input', { class: 'input', maxlength: 16, enterkeyhint: 'done', placeholder: '🙂', 'aria-label': T('Your own emoji', 'Eigen emoji'),
              onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); own.blur(); } },
              onchange: () => { const e = emojiOf(own.value); if (e) setEmoji(e); else { own.value = ''; ctx.toast(T('Type an emoji', 'Typ een emoji')); } } });
            box.append(h('div', { class: 'expl-pick' },
              h('div', { class: 'expl-egrid', role: 'group', 'aria-label': T('Icons', 'Iconen') }, EMOJIS.map((e) => h('button', { type: 'button', 'aria-pressed': String(e === emojis[t]), onclick: () => setEmoji(e) }, e))),
              h('label', { class: 'expl-own' }, own, T('Or type your own emoji', 'Of typ je eigen emoji'))));
          }
          if (ps) {
            box.append(split[t].length
              ? h('div', { class: 'expl-chips' }, split[t].map((p, k) => h('button', { type: 'button', class: `expl-chip${k === 0 ? ' first' : ''}`, title: T('Move to the next team', 'Naar het volgende team'),
                'aria-label': ps[p].name + T(': move to the next team', ': naar het volgende team'), onclick: () => move(p, t) }, ps[p].avatar ? App.profile.who(ps[p]) : h('span', null, pName(p)))))
              : h('div', { class: 'expl-empty' }, T('Nobody yet', 'Nog niemand')));
          } else {
            const n = h('b', { 'aria-live': 'polite' }, String(counts[t]));
            const step = (dv) => { counts[t] = Math.max(2, Math.min(8, counts[t] + dv)); n.textContent = String(counts[t]); ctx.setSetting('counts', counts.slice()); ctx.sfx.tap(); };
            box.append(h('div', { class: 'expl-count' }, h('span', null, T('Players', 'Spelers')),
              h('button', { type: 'button', class: 'btn', 'aria-label': T('One player fewer', 'Eén speler minder'), onclick: () => step(-1) }, '−'), n,
              h('button', { type: 'button', class: 'btn', 'aria-label': T('One player more', 'Eén speler meer'), onclick: () => step(1) }, '+')));
          }
          return box;
        }
        function move(p, t) {
          split[t] = split[t].filter((x) => x !== p);
          split[(t + 1) % nTeams].push(p);
          savePlayers();
          ctx.sfx.tap();
          drawTeams();
        }
        const teamSeg = maxTeams > 2 ? ctx.seg([[2, '2'], [3, '3'], [4, '4']].filter((o) => o[0] <= maxTeams), nTeams, (v) => {
          nTeams = v; ctx.setSetting('teams', v);
          if (ps) { reSplit(); savePlayers(); }
          drawTeams(); ctx.sfx.tap();
        }) : null;
        const remount = (session) => {
          const c = App.shell.current && App.shell.current();
          if (c && c.ctx === ctx) { App.shell.unmount(); App.shell.mount(c.game, c.root, session); }
        };
        const pickAgain = () => App.shell.pickPlayers(ctx.game, (pl) => remount({ mode: 'local', players: pl }), ps || null);
        const addPlayers = ps
          ? h('div', { class: 'expl-hd' },
            ctx.btn(T('Change players', 'Spelers wijzigen'), pickAgain, '', 'users'),
            ctx.btn(T('Play without names', 'Zonder namen spelen'), () => { ctx.setSetting('players', null); remount({ mode: 'solo' }); }))
          : h('button', { type: 'button', class: 'expl-mode', onclick: pickAgain }, ico('users'), h('div', null, h('b', null, T('Add players by name', 'Spelers met naam toevoegen')), h('small', null, T('The app splits the teams and says who explains', 'De app maakt de teams en zegt wie er uitlegt'))));
        drawTeams();
        return [
          teamSeg || ps ? h('div', { class: 'expl-hd' }, teamSeg ? h('span', { class: 'expl-lbl' }, T('Number of teams', 'Aantal teams')) : h('span'), teamSeg,
            ps ? ctx.btn(T('Shuffle', 'Husselen'), () => { reSplit(); savePlayers(); drawTeams(); ctx.sfx.tap(); ctx.vibrate(15); }, '', 'restart') : null) : null,
          teamsBox, addPlayers,
        ];
      }
      function wordsBody() {
        const catBtns = CATS.map(([k, label]) => {
          const b = h('button', { type: 'button', class: 'expl-cat', 'aria-pressed': String(cfg.cats.includes(k)), onclick: () => {
            const on = cfg.cats.includes(k);
            if (on && cfg.cats.length === 1) return ctx.toast(T('Keep at least one category', 'Houd minstens één categorie'));
            setCfg('cats', on ? cfg.cats.filter((x) => x !== k) : CAT_KEYS.filter((x) => x === k || cfg.cats.includes(x)));
            b.setAttribute('aria-pressed', String(!on));
            ctx.sfx.tap();
          } }, label);
          return b;
        });
        return [
          field(T('Difficulty', 'Moeilijkheid'), ctx.cards(LEVELS.map(([v, l]) => [v, l, LEVEL_INFO[v]]), cfg.level, (v) => setCfg('level', v), T('Difficulty', 'Moeilijkheid'))),
          field(T('Categories', 'Categorieën'), h('div', { class: 'expl-cats' }, catBtns)),
        ];
      }
      function rulesBody() {
        return [
          field(T('Time per turn', 'Tijd per beurt'), seg(TIMES, 'time')),
          field(T('Words per card', 'Woorden per kaart'), seg(PERS, 'per')),
          h('div', { class: 'expl-goal' }, field(T('Play to', 'Spelen tot'), seg(GOALS, 'goal'))),
        ];
      }
      function setup() {
        app.replaceChildren();
        const teamsStep = {
          label: T('Teams', 'Teams'),
          title: ps ? T('Who is in which team?', 'Wie zit in welk team?') : T('Your teams', 'Jullie teams'),
          hint: ps
            ? T('Tap the icon or the team name to change it. Tap a player to move them to another team; the first one explains first.', 'Tik op het icoon of de teamnaam om die te wijzigen. Tik op een speler om die naar een ander team te verplaatsen; de eerste legt als eerste uit.')
            : T('Give each team a name and an icon, and say how many players it has.', 'Geef elk team een naam en een icoon, en zeg hoeveel spelers erin zitten.'),
          body: teamsBody,
          summary: () => {
            const list = Array.from({ length: nTeams }, (_, t) => `${emojis[t]} ` + (clean(names[t]) || TEAMS[t].name) + (ps ? `: ${split[t].map(pName).join(', ')}` : ` (${counts[t]})`));
            return list.join(' · ');
          },
          check: () => (okTeams() ? null : TOO_FEW()), // the wizard stops here until every team has 2 players
        };
        const wordsStep = {
          label: T('Words', 'Woorden'),
          title: T('Which words?', 'Welke woorden?'),
          hint: T('Pick how hard the words are and which kinds you want.', 'Kies hoe moeilijk de woorden zijn en welke soorten je wilt.'),
          body: wordsBody,
          summary: () => `${labelOf(LEVELS, cfg.level)} · ${catsText()}`,
        };
        const rulesStep = {
          label: T('Rules', 'Spelregels'),
          title: T('How do you play?', 'Hoe spelen jullie?'),
          hint: T('The defaults are good to go; change them if you like.', 'De standaard is prima; verander het als je wilt.'),
          body: rulesBody,
          summary: () => `${cfg.time} s · ${cfg.per}${T(' words', ' woorden')} · ${T('to ', 'tot ')}${labelOf(GOALS, cfg.goal)}`,
        };
        const wizard = ctx.wizard({
          steps: [teamsStep, wordsStep, rulesStep],
          remember: 'setup',
          done: { label: T('Start the game', 'Start het spel'), icon: 'play', onClick: () => {
            ctx.setSetting('names', names.map(clean));
            savePlayers();
            start();
          } },
        });
        app.append(
          h('div', { class: 'expl-card' },
            h('h3', null, T('Explain It', 'Leg Uit')),
            h('p', null, T('Explain the words without saying them. Your team shouts the answers. Most words wins!', 'Leg de woorden uit zonder ze te zeggen. Je team roept de antwoorden. De meeste woorden wint!'))),
          h('div', { class: 'expl-card' }, wizard));
      }

      /* ---------- the game ---------- */
      let teams = [], turnNo = 0, best = 0, full = 0, all = [], deck = [], goal = goalOf();
      const nT = () => teams.length;
      function start() {
        goal = goalOf();
        all = pool(cfg.level, cfg.cats);
        deck = [];
        teams = Array.from({ length: nTeams }, (_, t) => Object.assign({}, TEAMS[t], {
          name: clean(names[t]) || TEAMS[t].name,
          emoji: emojis[t],
          members: ps ? split[t].slice() : null,
          count: ps ? split[t].length : counts[t],
          score: 0, next: 0, shown: 0,
        }));
        turnNo = 0; best = 0; full = 0;
        ctx.sfx.good();
        handoff(null);
      }
      /** n words for a card: no repeats in this game, nor while the app is open until the pool runs dry. */
      function deal(n) {
        const out = [];
        let guard = 0;
        while (out.length < n && guard++ < 1000) {
          if (!deck.length) {
            let fresh = all.filter((w) => !used.has(w));
            if (fresh.length < n * 2) { all.forEach((w) => used.delete(w)); fresh = all.slice(); }
            deck = ctx.shuffle(fresh);
          }
          const w = deck.pop();
          if (out.includes(w)) continue;
          used.add(w);
          out.push(w);
        }
        return out;
      }
      const roundNo = () => Math.floor(turnNo / nT()) + 1;
      function leaders() {
        const max = Math.max(...teams.map((t) => t.score));
        return { max, n: teams.filter((t) => t.score === max).length };
      }
      /** After equal turns: target reached? */
      function reached() {
        if (turnNo % nT() !== 0 || turnNo === 0) return false;
        return goal.kind === 'p' ? leaders().max >= goal.n : turnNo / nT() >= goal.n;
      }
      function explainer(team) {
        if (team.members) { const p = team.members[team.next % team.members.length]; return { name: ps[p].name, label: pName(p) }; }
        const k = (team.next % team.count) + 1;
        return { name: null, label: T(`Player ${k} of ${team.count}`, `Speler ${k} van ${team.count}`) };
      }

      /** Scoreboard: every team with its score and (playing to points) a bar to the target. */
      function board(on, plus) {
        const bars = [];
        const el = h('div', { class: 'expl-board' }, teams.map((tm, i) => {
          const bar = goal.kind === 'p' ? h('i', { style: { width: `${tm.shown}%` } }) : null;
          if (bar) bars.push([bar, tm]);
          return h('div', { class: `expl-brow${i === on ? ' on' : ''}`, style: { '--tc': tm.color } },
            h('i', { class: 'expl-sw' }),
            h('span', { class: 'nm' }, `${tm.emoji} ${tm.name}`),
            h('span', { class: 'sc' }, plus && plus.t === i ? h('span', { class: 'expl-plus' }, `+${plus.n}`) : null, h('span', null, String(tm.score))),
            bar ? h('div', { class: 'pg' }, bar) : null);
        }));
        // the bars grow from where they were to the new score
        requestAnimationFrame(() => requestAnimationFrame(() => bars.forEach(([bar, tm]) => {
          tm.shown = Math.min(100, (tm.score / goal.n) * 100);
          bar.style.width = `${tm.shown}%`;
        })));
        return el;
      }

      function handoff(plus) {
        const t = turnNo % nT(), team = teams[t], ex = explainer(team);
        const extra = turnNo > 0 && reached(); // reached, but a tie at the top
        const info = goal.kind === 'p'
          ? T(`Round ${roundNo()} · first to ${goal.n} points`, `Ronde ${roundNo()} · eerst bij ${goal.n} punten`)
          : T(`Round ${roundNo()} of ${goal.n}`, `Ronde ${roundNo()} van ${goal.n}`);
        app.replaceChildren(
          board(t, plus),
          h('div', { class: 'expl-card expl-center' },
            extra ? h('p', { class: 'expl-note' }, T('A tie at the top: one more round!', 'Gelijkspel bovenaan: nog een ronde!')) : h('p', null, info),
            h('div', { class: 'expl-banner', style: { '--tc': team.color } }, h('div', { class: 'em', 'aria-hidden': 'true' }, team.emoji), h('b', null, team.name)),
            h('div', { class: 'expl-who' }, T('Explainer', 'Uitlegger'), h('b', null, ex.label)),
            h('p', null, ex.name
              ? T(`Give the phone to ${ex.name}. Only the explainer looks at the screen.`, `Geef de telefoon aan ${ex.name}. Alleen de uitlegger kijkt op het scherm.`)
              : T('Take turns explaining in your team. Only the explainer looks at the screen.', 'Wissel in je team om de beurt van uitlegger. Alleen de uitlegger kijkt op het scherm.')),
            turnNo === 0 ? h('ul', { class: 'expl-rules' },
              h('li', null, T('Never say the word or a part of it.', 'Zeg nooit het woord of een deel ervan.')),
              h('li', null, T('Tap a word as soon as your team guesses it.', 'Tik een woord aan zodra je team het raadt.')),
              h('li', null, T('All words guessed? You get a new card.', 'Alles geraden? Dan krijg je een nieuwe kaart.'))) : null,
            h('button', { class: 'btn primary block lg', type: 'button', onclick: () => turn(team) }, ico('play'), T('Ready? Go!', 'Klaar? Start!')),
            turnNo > 0 ? ctx.btn(T('End the game now', 'Nu stoppen'), confirmEnd, 'ghost', 'flag') : null));
        window.scrollTo(0, 0);
      }
      function confirmEnd() {
        App.modal((close) => [
          h('h2', null, T('End the game?', 'Spel stoppen?')),
          h('p', { class: 'sub' }, T('The team with the most points wins.', 'Het team met de meeste punten wint.')),
          h('div', { class: 'actions' },
            h('button', { class: 'btn', onclick: close }, T('Keep playing', 'Verder spelen')),
            h('button', { class: 'btn primary', onclick: () => { close(); end(true); } }, T('End game', 'Stoppen')))]);
      }

      /* ---------- one turn: 3-2-1, cards, time ---------- */
      function turn(team) {
        const words = []; // { w, ok, el, card, add }
        let cardNo = 0;
        let card = [], phase = 'count', deadline = 0, pausedAt = 0, lastSec = -1, tick = null, nextT = null, armT = null;
        const time = h('div', { class: 'expl-time' }, String(cfg.time));
        const fill = h('i');
        const area = h('div', { class: 'expl-area' });
        const got = h('b', null, '0');
        const tip = h('span', null, T('Get ready…', 'Maak je klaar…'));
        const stop = h('button', { class: 'btn ghost expl-x', type: 'button', 'aria-label': T('End turn', 'Beurt stoppen'), title: T('End turn', 'Beurt stoppen'), onclick: () => stopTap() }, ico('x'));
        const play = h('div', { class: 'expl-play counting', role: 'dialog', 'aria-label': T('Explain It', 'Leg Uit'), style: { '--tc': team.color } },
          h('div', { class: 'expl-top' }, stop, h('div', { class: 'expl-tm' }, h('i', { class: 'expl-sw' }), h('span', null, `${team.emoji} ${team.name}`)), time),
          h('div', { class: 'expl-bar' }, fill),
          area,
          h('div', { class: 'expl-foot' }, tip, got));
        root.appendChild(play);
        if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
        wake(true);
        const nGot = () => words.filter((x) => x.ok).length;

        cur = {
          key(e) {
            const k = e.key;
            if (k === 'Escape') { e.preventDefault(); finish(false); return; }
            const i = +k;
            if (i >= 1 && i <= card.length) { e.preventDefault(); toggle(card[i - 1]); }
          },
          vis() {
            if (phase !== 'play') return;
            if (document.hidden) pausedAt = performance.now();
            else if (pausedAt) { deadline += performance.now() - pausedAt; pausedAt = 0; }
          },
        };

        // 3-2-1
        let n = 3;
        const count = () => {
          if (phase !== 'count') return;
          if (n === 0) return begin();
          area.replaceChildren(h('div', { class: 'expl-big' }, String(n)));
          ctx.tone(n === 1 ? 660 : 520, 0.09, 'sine', 0.06);
          ctx.vibrate(15);
          n--;
          ctx.timeout(count, ctx.tune('count') * 1000);
        };
        count();

        function begin() {
          phase = 'play';
          play.classList.remove('counting');
          ctx.tone(880, 0.16, 'sine', 0.07);
          tip.textContent = T('Tap a word when it is guessed', 'Tik een woord aan als het geraden is');
          deadline = performance.now() + cfg.time * 1000;
          tick = ctx.interval(update, 100);
          newCard();
          update();
        }
        function newCard() {
          const c = cardNo++;
          card = deal(cfg.per).map((w) => ({ w, ok: false, el: null, card: c, add: 0 }));
          words.push(...card);
          area.replaceChildren(h('div', { class: 'expl-words in' }, card.map((x) => {
            x.el = h('button', { type: 'button', class: 'expl-w', 'aria-pressed': 'false', onclick: () => toggle(x) }, h('span', { class: 'ck' }, ico('check')), h('span', null, x.w));
            return x.el;
          })));
        }
        function toggle(x) {
          if (phase !== 'play' || !x) return;
          x.ok = !x.ok;
          x.el.classList.toggle('ok', x.ok);
          x.el.setAttribute('aria-pressed', String(x.ok));
          // extra time per word (0 in the normal game); an undo takes back exactly what this word gave
          if (x.ok) { x.add = ctx.tune('extra') * 1000; deadline += x.add; } else { deadline -= x.add; x.add = 0; }
          if (x.ok) { ctx.sfx.good(); ctx.vibrate(25); } else ctx.sfx.tap();
          got.textContent = String(nGot());
          if (nextT) { clearTimeout(nextT); nextT = null; }
          if (card.every((c) => c.ok)) {
            nextT = ctx.timeout(() => {
              nextT = null;
              if (phase !== 'play' || !card.every((c) => c.ok)) return;
              full++;
              ctx.tone(990, 0.12, 'sine', 0.06); ctx.tone(1320, 0.14, 'sine', 0.05);
              ctx.vibrate([20, 30, 20]);
              newCard();
            }, 550);
          }
        }
        function update() {
          if (phase !== 'play' || pausedAt) return;
          const ms = Math.max(0, deadline - performance.now());
          const sec = Math.ceil(ms / 1000);
          time.textContent = String(sec);
          play.classList.toggle('low', sec <= 5);
          fill.style.transform = `scaleX(${Math.min(1, ms / (cfg.time * 1000))})`;
          if (sec !== lastSec) {
            if (sec <= 5 && sec > 0 && lastSec !== -1) { ctx.tone(sec === 1 ? 1050 : 880, 0.07, 'square', 0.035); ctx.vibrate(10); }
            lastSec = sec;
          }
          if (ms <= 0) finish(true);
        }
        /** The X needs two taps during play, so a stray tap doesn't end the turn; during 3-2-1 it cancels. */
        function stopTap() {
          if (phase === 'count') { finish(false); return; }
          if (stop.classList.contains('armed')) { finish(false); return; }
          stop.classList.add('armed');
          tip.textContent = T('Tap × again to end the turn', 'Tik nog een keer op × om te stoppen');
          armT = ctx.timeout(() => { stop.classList.remove('armed'); if (phase === 'play') tip.textContent = T('Tap a word when it is guessed', 'Tik een woord aan als het geraden is'); }, 2500);
        }
        function finish(timeUp) {
          if (phase === 'over') return;
          const wasCounting = phase === 'count';
          phase = 'over';
          clearInterval(tick); clearTimeout(nextT); clearTimeout(armT);
          cur = null;
          wake(false);
          const close = () => {
            play.remove();
            if (wasCounting) handoff(null); // cancelled before it started: the same team again
            else review(team, words);
          };
          if (timeUp) {
            play.classList.remove('low');
            play.classList.add('time');
            time.textContent = '0';
            area.replaceChildren(h('div', { class: 'expl-msg' }, T("Time's up!", 'Tijd is om!')));
            ctx.tone(220, 0.5, 'sawtooth', 0.05);
            ctx.vibrate([80, 60, 80]);
            ctx.timeout(close, 1300);
          } else close();
        }
      }

      /* ---------- after a turn: check the marks, then the points ---------- */
      function review(team, words) {
        const t = teams.indexOf(team);
        const big = h('div', { class: 'expl-pts', 'aria-live': 'polite' });
        const ok = h('button', { class: 'btn primary block lg', type: 'button', onclick: commit });
        // points: every green word, plus a bonus for every card that is all green (both tune values, 1 and 0 normally)
        const score = () => {
          const full = new Set(words.map((x) => x.card).filter((c) => words.every((x) => x.card !== c || x.ok)));
          return words.filter((x) => x.ok).length * ctx.tune('points') + full.size * ctx.tune('bonus');
        };
        const upd = () => {
          const n = score();
          big.textContent = `+${n}`;
          ok.replaceChildren(ico('check'), n === 1 ? T('Add 1 point', '1 punt erbij') : T(`Add ${n} points`, `${n} punten erbij`));
        };
        const list = h('div', { class: 'expl-rev' }, words.map((x) => {
          const b = h('button', { type: 'button', class: `expl-w${x.ok ? ' ok' : ''}`, 'aria-pressed': String(x.ok), onclick: () => {
            x.ok = !x.ok;
            b.classList.toggle('ok', x.ok);
            b.setAttribute('aria-pressed', String(x.ok));
            ctx.sfx.tap();
            upd();
          } }, h('span', { class: 'ck' }, ico('check')), h('span', null, x.w));
          return b;
        }));
        app.replaceChildren(
          h('div', { class: 'expl-card expl-center' },
            h('p', null, `${team.emoji} ${team.name}`),
            h('h3', null, T('Check the words', 'Controleer de woorden')),
            big,
            h('p', null, ctx.tune('points') === 1 && !ctx.tune('bonus') ? T('Tap a word to fix a mistake. Every green word is a point.', 'Tik op een woord om een fout te herstellen. Elk groen woord is een punt.')
              : T('Tap a word to fix a mistake. Green words score points.', 'Tik op een woord om een fout te herstellen. Groene woorden leveren punten op.')),
            words.length ? list : h('p', null, T('No words this time.', 'Deze keer geen woorden.')),
            ok));
        upd();
        window.scrollTo(0, 0);
        let done = false;
        function commit() {
          if (done) return;
          done = true;
          const n = score();
          team.score += n;
          best = Math.max(best, words.filter((x) => x.ok).length);
          team.next++;
          turnNo++;
          if (n) { ctx.sfx.good(); ctx.vibrate(30); } else ctx.sfx.tap();
          if (reached() && leaders().n === 1) end(false);
          else handoff({ t, n });
        }
      }

      /* ---------- the end ---------- */
      function end(early) {
        const order = teams.map((_, i) => i).sort((a, b) => teams[b].score - teams[a].score || a - b);
        const top = teams[order[0]], second = teams[order[1]];
        const tie = second.score === top.score;
        const n = ps ? ps.length : teams.reduce((s, x) => s + x.count, 0);
        const data = { n, teams: nT(), best, full, margin: tie ? 0 : top.score - second.score, level: cfg.level, early: !!early };
        ctx.setStat('games', ctx.stat('games', 0) + 1);
        const o = {
          win: true, data,
          title: tie ? T('A tie at the top!', 'Gelijkspel bovenaan!') : T(`${top.name} win!`, `${top.name} winnen!`),
          text: T(`${nT()} teams · ${Math.ceil(turnNo / nT())}${Math.ceil(turnNo / nT()) === 1 ? ' round' : ' rounds'}`, `${nT()} teams · ${Math.ceil(turnNo / nT())}${Math.ceil(turnNo / nT()) === 1 ? ' ronde' : ' rondes'}`),
          stats: order.map((i) => [`${teams[i].emoji} ${teams[i].name}`, pts(teams[i].score)]),
        };
        if (ps) {
          // game night: every player gets the score of their team; ranking follows the teams
          const teamOf = [];
          teams.forEach((tm, i) => tm.members.forEach((p) => { teamOf[p] = i; }));
          o.points = ps.map((_, p) => (teamOf[p] == null ? 0 : teams[teamOf[p]].score));
          o.ranking = order.reduce((acc, i) => acc.concat(teams[i].members), []).concat(ps.map((_, p) => p).filter((p) => teamOf[p] == null));
          o.winner = tie ? -1 : top.members[0];
        }
        ctx.finish(o);
      }

      setup();
    },
  });
})(window.App);
