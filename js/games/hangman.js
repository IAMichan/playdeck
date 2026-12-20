(function () {
  const T = App.T;
  // Word lists per language (the category is the hint). English is the default.
  const CATS_NL = {"Dieren": "olifant giraffe krokodil kangoeroe pinguin dolfijn eekhoorn schildpad vlinder libelle egeltje nijlpaard neushoorn zeehond flamingo papegaai struisvogel chimpansee luipaard jaguar hamster konijn kameel dromedaris wasbeer stinkdier vleermuis kikker salamander hagedis octopus kwallen zeepaardje walrus ijsbeer pelikaan ooievaar kolibrie spinnen sprinkhaan gorilla leeuwin tijger panter antilope stekelvarken goudvis parkiet kanarie zwaluw roodborstje specht buizerd adelaar reiger kalkoen kuiken kievit zeemeeuw zeester inktvis garnaal kreeft mossel oester makreel karper paling regenworm duizendpoot mestkever hommel kameleon leguaan alligator alpaca luiaard miereneter gordeldier stokstaartje tekkel poedel dalmatier labrador veulen buffel", "Eten en drinken": "pannenkoek stroopwafel boterham hagelslag bitterbal frikandel appeltaart chocolade spaghetti lasagne erwtensoep stamppot hutspot oliebol poffertjes ontbijt aardappel komkommer courgette paprika champignon spinazie broccoli bloemkool spruitjes avocado ananas framboos aardbei watermeloen mandarijn sinaasappel citroen pistache hazelnoot pindakaas yoghurt havermout croissant kroket zuurkool boerenkool rookworst kibbeling mayonaise ketchup mosterd appelmoes speculaas pepernoot kruidnoot ontbijtkoek tompoes muisjes pudding griesmeel beschuit krentenbol macaroni ravioli risotto couscous tortilla limonade karnemelk koffie cappuccino smoothie milkshake kippensoep groentesoep doperwten wortel radijs pompoen aubergine artisjok asperge rabarber bosbessen grapefruit perzik abrikoos pruimen druiven kersen meloen", "In huis": "slaapkamer badkamer keukentafel woonkamer zolder kelder trapleuning schoorsteen vensterbank gordijnen kussen dekbed matras boekenkast wasmachine koelkast vriezer magnetron stofzuiger strijkijzer vaatwasser kapstok voordeur brievenbus deurbel radiator spiegel klerenkast bureau theepot vloerkleed lampenkap bankstel fauteuil schilderij fotolijst wekker stopcontact lichtknop afzuigkap gootsteen douchekop handdoek zeepbakje wasmand droogrek strijkplank broodrooster waterkoker koffiezetter kookplaat schemerlamp nachtkastje kledingkast speelkamer werkkamer", "Beroepen": "bakker slager timmerman loodgieter elektricien schilder kapper tandarts dokter apotheker brandweerman politieagent leraar juffrouw professor journalist fotograaf architect advocaat rechter piloot stewardess kapitein matroos boerin tuinman postbode chauffeur programmeur ingenieur verpleger dierenarts boswachter vuilnisman glazenwasser schoonmaker secretaresse accountant muzikant danseres acteur schrijver kunstenaar ontwerper monteur stratenmaker metselaar dakdekker visser bloemist opticien kleermaker schoenmaker conducteur machinist verkoper makelaar notaris burgemeester", "Natuur": "regenboog onweer bliksem donder sneeuwvlok hagelsteen zonsopgang waterval vulkaan woestijn oerwoud gletsjer rivier beekje heuvel bergtop eilanden strand duinen paddenstoel eikenboom kastanje dennenboom zonnebloem madeliefje lavendel brandnetel klaproos moeras vijver polder weiland heideveld grotten stalactiet oceaan getijden zandbank regenwoud savanne toendra mistbank dauwdruppel windhoos orkaan tornado aardbeving tsunami dennenappel boomstronk varens", "Vrije tijd": "voetbal hockey tennis zwemmen schaatsen fietsen wandelen kamperen picknick vakantie dierentuin pretpark bioscoop museum theater concert gitaar trompet saxofoon drumstel schaakbord dammen kaartspel puzzelen tekenen knutselen voorlezen dansles zingen breien fotograferen vissen tuinieren bowlen minigolf bordspel speurtocht", "School": "schooltas potlood liniaal passer rekenmachine schrift woordenboek krijtje schoolbord gymzaal speelplaats klaslokaal huiswerk proefwerk rapport diploma tekenles kleurpotlood plakboek agenda boekentas rekenles taalles geschiedenis schoolreisje schoolplein meester klasgenoot leesboek dictee spreekbeurt", "Vervoer": "bromfiets motorfiets autobus vrachtwagen tractor vliegtuig helikopter zeilboot roeiboot veerpont luchtballon caravan camper ambulance skateboard motorboot zeppelin onderzeeboot stoomtrein sneltrein taxibus bakfiets tandem scooter driewieler speedboot cruiseschip vrachtschip", "Kleding": "spijkerbroek trainingspak regenjas winterjas sjaaltje handschoen sokken pantoffels laarzen sandalen sneakers stropdas overhemd blouse vestje pyjama badpak zwembroek ochtendjas capuchon riempje zonnebril horloge armband halsketting oorbellen bodywarmer colbert coltrui legging pantalon tuinbroek onderbroek bretels klompen regenlaarzen oorwarmers wanten zonnehoed bolhoed jurkje", "Lichaam": "schouder elleboog vingers knieschijf wenkbrauw wimpers neusgat tandvlees hersenen longen nieren ruggengraat enkels voetzool duimnagel kuiten bovenarm voorhoofd oorlel wangen hielen polsen knokkels nekwervel schedel spieren darmen bloedvaten zenuwen", "Landen": "nederland frankrijk duitsland spanje portugal oostenrijk zwitserland denemarken zweden noorwegen finland ierland engeland schotland hongarije griekenland turkije marokko egypte canada mexico luxemburg slowakije bulgarije rusland litouwen letland estland ijsland thailand vietnam filipijnen colombia nigeria tanzania", "Muziekinstrumenten": "altviool contrabas klarinet dwarsfluit blokfluit trombone harmonica accordeon xylofoon tamboerijn triangel castagnetten keyboard ukelele mandoline kerkorgel trommel bekken pauken doedelzak panfluit didgeridoo marimba piccolo basgitaar synthesizer", "Sport": "basketbal volleybal handbal korfbal honkbal softbal badminton tafeltennis squash boksen judoka karate taekwondo worstelen turnen atletiek hoogspringen verspringen marathon triathlon wielrennen mountainbike snowboarden surfen zeilen roeien kanovaren waterpolo duiken golfen biljarten darten schermen paardrijden klimmen boulderen", "Gereedschap": "handzaag beitel nijptang waterpas duimstok rolmaat boormachine schuurpapier spijkers schroeven moersleutel inbussleutel verfkwast verfroller ladder kruiwagen schoffel snoeischaar grasmaaier heggenschaar gieter tuinslang plamuurmes breekijzer zaklamp plakband lijmpistool nietmachine", "Feest": "verjaardag slingers ballonnen cadeautje kaarsjes confetti feestmuts uitnodiging sinterklaas pepernoten kerstboom kerstman kerstballen oliebollen vuurwerk nieuwjaar carnaval koningsdag vrijmarkt paashaas paaseieren bruiloft bruidstaart polonaise karaoke discobal feestje cadeaupapier", "Ruimte": "astronaut ruimteschip planeet melkweg zonnestelsel mercurius jupiter saturnus neptunus uranus telescoop satelliet komeet meteoriet sterrenbeeld maanlanding lichtjaar supernova heelal universum zonnevlek eclips ruimtepak aftellen buitenaards", "Steden": "amsterdam rotterdam utrecht eindhoven groningen tilburg almere nijmegen apeldoorn haarlem arnhem enschede amersfoort zaandam maastricht leiden dordrecht zoetermeer zwolle deventer alkmaar leeuwarden hilversum antwerpen brussel brugge leuven mechelen oostende hasselt kortrijk", "Planten en bloemen": "narcis hyacint krokus sneeuwklokje margriet orchidee chrysant pioenroos geranium begonia cactus klimop paardenbloem boterbloem korenbloem waterlelie clematis hortensia rododendron rozenstruik treurwilg berkenboom beukenboom lindeboom palmboom bonsai", "Sprookjes": "sneeuwwitje assepoester doornroosje roodkapje tovenaar heksenketel toverstaf eenhoorn kabouter zeemeermin prinses kroonprins kasteel kerker schatkist toverdrank betoverd heksenhoed sprookjesbos trollen weerwolf vampier spookhuis pompoenkoets", "Computer": "toetsenbord beeldscherm muismat printer laptop tablet smartphone internet website wachtwoord download software computer koptelefoon oortjes oplader stekker batterij webcam microfoon luidspreker spelcomputer zoekmachine programma bestand prullenbak bureaublad", "Speelgoed": "knikkers springtouw vlieger bouwblokken knuffelbeer poppenhuis teddybeer treinbaan trampoline schommel glijbaan zandbak wipwap hobbelpaard skelter waterpistool ballenbak puzzelstuk kleurboek stoepkrijt bellenblaas marionet dobbelsteen poppenwagen"};
  const CATS_EN = {"Animals": "elephant giraffe crocodile kangaroo penguin dolphin squirrel tortoise butterfly dragonfly hedgehog hippopotamus rhinoceros walrus flamingo parrot ostrich chimpanzee leopard jaguar hamster rabbit camel dromedary raccoon skunk salamander lizard octopus jellyfish seahorse pelican stork hummingbird spider grasshopper gorilla lioness tiger panther antelope porcupine goldfish parakeet canary swallow robin woodpecker buzzard eagle heron turkey chicken lapwing seagull starfish squid shrimp lobster mussel oyster mackerel earthworm centipede beetle bumblebee chameleon iguana alligator alpaca sloth anteater armadillo meerkat dachshund poodle dalmatian labrador buffalo badger otter beaver reindeer moose zebra koala panda cheetah donkey", "Food and drink": "pancake waffle sandwich sausage meatball chocolate spaghetti lasagne porridge doughnut muffin breakfast potato cucumber courgette mushroom spinach broccoli cauliflower sprouts avocado pineapple raspberry strawberry watermelon tangerine orange lemon pistachio hazelnut peanut yoghurt oatmeal croissant sauerkraut mayonnaise ketchup mustard applesauce gingerbread biscuit pudding custard macaroni ravioli risotto couscous tortilla lemonade buttermilk coffee cappuccino smoothie milkshake noodles carrot radish pumpkin aubergine artichoke asparagus rhubarb blueberries grapefruit peach apricot plums grapes cherries melon pizza hamburger omelette pretzel popcorn cheesecake pasta salad crumpet scone", "At home": "bedroom bathroom kitchen lounge attic cellar banister chimney windowsill curtains cushion duvet mattress bookcase fridge freezer microwave vacuum dishwasher doormat letterbox doorbell radiator mirror wardrobe teapot carpet lampshade armchair painting socket cooker towel toaster kettle cupboard staircase hallway pillow blanket bathtub ceiling window doorknob fireplace dresser drawer playroom garage balcony bookshelf landing", "Jobs": "baker butcher carpenter plumber electrician painter hairdresser dentist doctor pharmacist firefighter teacher professor journalist photographer architect lawyer judge pilot captain sailor farmer gardener postman driver programmer engineer nurse ranger cleaner secretary accountant musician dancer actor writer artist designer mechanic bricklayer roofer fisherman florist optician tailor shoemaker conductor mayor librarian waiter scientist surgeon lifeguard cashier banker zookeeper babysitter magician detective", "Nature": "rainbow thunderstorm lightning thunder snowflake hailstone sunrise sunset waterfall volcano desert jungle glacier river stream mountain island beach dunes mushroom acorn chestnut pinecone sunflower lavender nettle swamp pond meadow moorland stalactite ocean sandbank rainforest savanna tundra dewdrop whirlwind hurricane tornado earthquake tsunami valley canyon forest pebble boulder", "Free time": "football hockey tennis swimming skating cycling walking camping picnic holiday cinema museum theatre concert guitar trumpet saxophone drums chess draughts puzzles drawing crafts reading dancing singing knitting photography fishing gardening bowling baking hiking sledging gaming", "School": "schoolbag pencil ruler compass calculator notebook dictionary chalk blackboard playground classroom homework diploma crayon scrapbook satchel spelling history geography science lesson classmate textbook assembly lunchbox timetable eraser sharpener scissors headteacher", "Transport": "motorbike lorry tractor aeroplane helicopter sailboat rowboat ferry caravan campervan ambulance skateboard speedboat zeppelin submarine bicycle tandem scooter tricycle canoe kayak minibus limousine hovercraft gondola steamship monorail", "Clothing": "tracksuit raincoat overcoat scarf gloves socks slippers boots sandals trainers sneakers necktie blouse cardigan pyjamas swimsuit bathrobe sunglasses bracelet necklace earrings jacket blazer turtleneck leggings trousers dungarees underpants braces clogs wellies earmuffs mittens bonnet waistcoat apron overalls poncho beanie hoodie", "Body": "shoulder elbow fingers kneecap eyebrow eyelashes nostril brain lungs kidneys spine ankles thumbnail calves forehead earlobe cheeks wrists knuckles skull muscles intestines veins nerves stomach liver tongue thigh toenail eyelid belly", "Countries": "netherlands france germany spain portugal austria switzerland denmark sweden norway finland ireland england scotland wales hungary greece turkey morocco egypt canada mexico luxembourg slovakia bulgaria russia lithuania latvia estonia iceland thailand vietnam philippines colombia nigeria tanzania brazil argentina australia japan belgium poland italy kenya", "Musical instruments": "viola clarinet flute recorder trombone harmonica accordion xylophone tambourine triangle castanets keyboard ukulele mandolin organ cymbals timpani bagpipes panpipes didgeridoo marimba piccolo synthesizer violin banjo bassoon saxophone trumpet piano cornet cello", "Sport": "basketball volleyball handball korfball baseball softball badminton squash boxing karate taekwondo wrestling gymnastics athletics marathon triathlon snowboarding surfing sailing rowing canoeing waterpolo diving billiards darts fencing climbing bouldering cricket rugby archery skiing sprinting hurdles javelin netball", "Tools": "handsaw chisel pliers drill sandpaper nails screws spanner wrench paintbrush roller ladder wheelbarrow secateurs lawnmower shears hosepipe trowel crowbar torch flashlight stapler hammer screwdriver mallet shovel toolbox clamp pickaxe", "Parties": "birthday streamers balloons present candles confetti invitation christmas santa baubles fireworks carnival easter wedding karaoke disco cupcake pinata lantern costume sparkler presents celebration guests party", "Space": "astronaut spaceship planet galaxy mercury jupiter saturn neptune uranus telescope satellite comet meteorite constellation supernova universe cosmos sunspot eclipse spacesuit countdown alien rocket orbit crater asteroid nebula gravity observatory", "Cities": "london paris berlin madrid rome lisbon vienna dublin amsterdam brussels athens prague warsaw budapest stockholm oslo copenhagen helsinki edinburgh manchester liverpool birmingham glasgow cardiff belfast oxford cambridge bristol chicago boston toronto sydney melbourne tokyo beijing moscow cairo istanbul barcelona venice milan munich hamburg geneva zurich", "Plants and flowers": "daffodil hyacinth crocus snowdrop daisy orchid chrysanthemum peony geranium begonia cactus dandelion buttercup cornflower waterlily clematis hydrangea rhododendron willow birch beech bonsai tulip sunflower poppy bluebell foxglove marigold primrose pansy honeysuckle heather holly maple", "Fairy tales": "cinderella rapunzel goldilocks wizard cauldron unicorn gnome mermaid princess prince castle dungeon treasure potion enchanted witch dragon giant troll werewolf vampire ghost pumpkin fairy knight goblin beanstalk palace kingdom spell crown throne queen", "Computer": "keyboard screen mousepad printer laptop tablet smartphone internet website password download software computer headphones earbuds charger battery webcam microphone speaker console program desktop email browser cursor monitor router modem server folder upload update", "Toys": "marbles kite blocks teddy dollhouse trampoline swing slide sandpit seesaw jigsaw crayons bubbles puppet dice doll robot yoyo rattle frisbee dominoes marionette kaleidoscope boomerang stickers spinner dinosaur"};
  const MAX = 10;
  const variant = (ctx, k, d, ok) => {
    const lk = ctx.session && ctx.session.options;
    if (lk && k in lk) return ctx.option(k, d);
    if (ctx.mode !== 'solo') return d;
    const v = ctx.setting(k, d);
    return v === d || (ok && !ok.includes(v)) ? d : ctx.option(k, d);
  };
  const variantSeg = (ctx, k, opts, d) => ctx.mode !== 'solo' ? null : ctx.choice(opts, (opts.find((o) => o[0] === ctx.setting(k, d)) || [d])[0], (nv) => { ctx.setSetting(k, nv); ctx.clearSave(); ctx.restart(); }, k);
  const RACE = 60;
  /* Sandbox values (docs/game-contract.md). The word lengths cover both word lists (Dutch 6 to 12 letters, English 4 to
     13), so the defaults pick from every word, as before. Levels, your own words and playing together keep their rules. */
  const TUNE = [
    { key: 'lives', name: T('Lives', 'Levens'), desc: T('Mistakes before the gallows is finished (Strict keeps six).', 'Fouten voordat de galg af is (Streng houdt er zes).'), min: 1, max: 20, step: 1, def: MAX, restart: true },
    { key: 'race', name: T('Time race', 'Tijdrace'), desc: T('Seconds per word in the Time race variant.', 'Seconden per woord in de variant Tijdrace.'), min: 10, max: 180, step: 5, def: RACE, restart: true, fmt: (v) => v + ' s' },
    { key: 'minLen', name: T('Shortest word', 'Kortste woord'), min: 4, max: 12, step: 1, def: 4, restart: true, fmt: (v) => T(v + ' letters', v + ' letters') },
    { key: 'maxLen', name: T('Longest word', 'Langste woord'), min: 6, max: 13, step: 1, def: 13, restart: true, fmt: (v) => T(v + ' letters', v + ' letters') },
  ];

  // Levels: longer words, fewer lives, no category hint and finally against the clock.
  const WORLDS = [[T('Practice', 'Oefenen'), 1], [T('Advanced', 'Gevorderd'), 13], [T('Long words', 'Lange woorden'), 25], [T('Blind', 'Blind'), 37], [T('Against the clock', 'Tegen de klok'), 49]];
  /* Endless (e): lives drop from 7 towards 5 and the clock from 45 towards 30 s; the word lengths and the category
     hint rotate. Every length range keeps 200+ words per language, and each level's seed picks its own word. */
  const endless = (e) => {
    const G = App.levels, [min, max] = G.cycle(e, [[7, 12], [9, 12], [6, 10], [8, 13]]);
    return { min, max, lives: Math.round(G.grow(e, 7, 5, 40)), time: Math.round(G.grow(e, 45, 30, 40) / 5) * 5, blind: G.cycle(e, [1, 0, 1]) };
  };
  function levelCfg(n, e) {
    const w = Math.floor((n - 1) / 12), k = (n - 1) % 12;
    const o = e ? endless(e) : [
      { min: 6, max: 7, lives: k < 6 ? 10 : 9 },
      { min: 7, max: 9, lives: k < 6 ? 9 : 8 },
      { min: 9, max: 12, lives: k < 4 ? 8 : k < 8 ? 7 : 6 },
      { min: 6, max: 10, lives: k < 4 ? 9 : k < 8 ? 8 : 7, blind: 1 },
      { min: 7, max: 12, lives: k < 6 ? 8 : 7, time: 75 - Math.floor(k / 3) * 10, blind: k >= 8 ? 1 : 0 },
    ][w];
    const options = { minLen: o.min, maxLen: o.max, lives: o.lives, blind: o.blind || 0, time: o.time || 0 };
    const goal = T('Guess a word of ' + o.min + ' to ' + o.max + ' letters with ' + o.lives + ' lives' + (o.blind ? ', without the category' : '') + (o.time ? ', within ' + o.time + ' seconds' : ''),
      'Raad een woord van ' + o.min + ' tot ' + o.max + ' letters met ' + o.lives + ' levens' + (o.blind ? ', zonder categorie' : '') + (o.time ? ', binnen ' + o.time + ' seconden' : ''));
    return { options, goal, stars: [o.lives - 1, Math.floor(o.lives * 0.5), Math.floor(o.lives * 0.2)] };
  }
  const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
  // Gallows as a flat illustration: one part per mistake (10 in total), each a <g>.
  const K = '#231F2A', WD = '#D9A86C', WDD = '#A8743F';
  const limb = (d, col) => '<path d="' + d + '" stroke="' + K + '" stroke-width="7.5"/><path d="' + d + '" stroke="' + col + '" stroke-width="4"/>';
  const PARTS = [
    '<g><path d="M2 124c10-12 30-17 52-16s42 6 56 16z" fill="#6DB255"/><path d="M18 116l-2-5M22 116l1-6M86 114l-1-5M90 114l2-5" fill="none" stroke="#2F7140" stroke-width="1.6"/></g>',
    '<g><path d="M24 112V12h9v100z" fill="' + WD + '"/><path d="M28.5 22v22M28.5 60v30" fill="none" stroke="' + WDD + '" stroke-width="1.4"/><path d="M19 113h19" stroke="' + K + '" stroke-width="2"/></g>',
    '<g><path d="M20 10h68v9H20z" fill="' + WD + '"/><path d="M33 38l20-19h9L33 47z" fill="' + WDD + '"/><path d="M40 14.5h30" fill="none" stroke="' + WDD + '" stroke-width="1.4"/></g>',
    '<g><path d="M76 19v15" fill="none" stroke="' + WDD + '" stroke-width="3"/><path d="M76 19v15" fill="none" stroke="' + K + '" stroke-width="1" opacity=".5"/><path d="M73 30h6v4h-6z" fill="' + WDD + '"/></g>',
    '<g><circle cx="76" cy="44" r="10" fill="#F2C9A0"/><path d="M67 41c1-7 6-9 9-9s8 2 9 9c-4-3-12-3-18 0z" fill="#6E4A2C"/><g class="ey"><circle cx="72.5" cy="45" r="1.4" fill="' + K + '" stroke="none"/><circle cx="79.5" cy="45" r="1.4" fill="' + K + '" stroke="none"/><path d="M73 49.5c2 1.2 4 1.2 6 0" fill="none" stroke-width="1.4"/></g><g class="ex"><path d="M71 43.5l3 3M74 43.5l-3 3M78 43.5l3 3M81 43.5l-3 3M73 50h6" fill="none" stroke-width="1.4"/></g></g>',
    '<g><path d="M68 55c0-1 3-1.5 8-1.5s8 .5 8 1.5l2 25H66z" fill="#3A78C9"/><path d="M72 54l4 5 4-5" fill="none" stroke-width="1.6"/></g>',
    '<g fill="none" stroke-linecap="round">' + limb('M69 58l-10 15', '#3A78C9') + '<circle cx="58.5" cy="74" r="3" fill="#F2C9A0" stroke="' + K + '" stroke-width="1.6"/></g>',
    '<g fill="none" stroke-linecap="round">' + limb('M83 58l10 15', '#3A78C9') + '<circle cx="93.5" cy="74" r="3" fill="#F2C9A0" stroke="' + K + '" stroke-width="1.6"/></g>',
    '<g fill="none" stroke-linecap="round">' + limb('M71 80l-5 18', '#22324F') + '<path d="M60.5 101c0-3 2-4 6-4l1.5 4z" fill="#D6453D" stroke="' + K + '" stroke-width="1.6"/></g>',
    '<g fill="none" stroke-linecap="round">' + limb('M81 80l5 18', '#22324F') + '<path d="M91.5 101c0-3-2-4-6-4l-1.5 4z" fill="#D6453D" stroke="' + K + '" stroke-width="1.6"/></g>',
  ];

  const css = `
  .hm-wrap { display: grid; grid-template-columns: 150px 1fr; gap: 18px; align-items: center; width: min(100%, 520px); }
  .hm-pic { width: 150px; padding: 6px; border-radius: 12px; border: 2px solid var(--ill-ink); box-shadow: 0 4px 0 var(--ill-shadow); background: #CFE6EE; overflow: hidden; position: relative; }
  [data-theme="dark"] .hm-pic { box-shadow: 0 4px 0 rgba(0,0,0,.55); }
  .hm-pic::before { content: ""; position: absolute; width: 15%; aspect-ratio: 1; right: 4%; top: 22%; border-radius: 50%; background: var(--p-yellow); border: 2px solid var(--ill-ink); }
  .hm-pic::after { content: ""; position: absolute; width: 20%; height: 5%; left: 8%; top: 25%; border-radius: 99px; background: #fff; opacity: .8; box-shadow: 6px -4px 0 1px #fff; }
  .hm-svg { position: relative; z-index: 1; display: block; width: 100%; height: auto; aspect-ratio: 112 / 126; stroke: var(--ill-ink); stroke-width: 2; stroke-linejoin: round; stroke-linecap: round; }
  .hm-svg .base, .hm-svg .base * { fill: none !important; stroke: rgba(35,31,42,.28) !important; stroke-width: 1.3 !important; stroke-dasharray: 3 3; }
  .hm-svg .base .ex, .hm-svg .base .ey { display: none; }
  .hm-svg .on { transform-box: fill-box; transform-origin: 50% 100%; animation: hm-in .4s var(--ease) both; }
  .hm-svg .ex { display: none; }
  .hm-svg.lost .on .ey { display: none; } .hm-svg.lost .on .ex { display: inline; }
  .hm-svg.lost .parts { animation: hm-sway 1.6s ease-in-out .3s 2; transform-origin: 76px 19px; }
  @keyframes hm-in { 0% { transform: scale(.5); opacity: 0; } 70% { transform: scale(1.06); opacity: 1; } 100% { transform: none; } }
  @keyframes hm-sway { 0%, 100% { transform: rotate(0); } 25% { transform: rotate(3deg); } 75% { transform: rotate(-3deg); } }
  .hm-info { display: flex; flex-direction: column; gap: 10px; min-width: 0; align-items: flex-start; }
  .hm-cat { font-size: 11px; font-weight: 750; color: #231F2A; text-transform: uppercase; letter-spacing: .08em; padding: 4px 10px; border-radius: 6px; background: var(--p-yellow); border: 2px solid var(--ill-ink); box-shadow: 0 2px 0 var(--ill-shadow); }
  .hm-lives { display: flex; gap: 4px; flex-wrap: wrap; }
  .hm-lives i { width: 14px; height: 14px; border-radius: 50%; background: var(--p-green); border: 2px solid var(--ill-ink); transition: background .25s, transform .25s; }
  .hm-lives i.used { background: var(--p-red); transform: scale(.82); }
  .hm-word { display: grid; grid-template-columns: repeat(var(--n), minmax(0, 38px)); gap: 5px; justify-content: center; width: min(100%, 580px); padding-bottom: 3px; }
  .hm-word span { height: clamp(34px, 10vw, 48px); display: grid; place-items: center; border-radius: 7px; border: 2px dashed color-mix(in srgb, var(--ink) 30%, transparent); font-size: min(26px, calc((100vw - 40px) / var(--n) * .6)); font-weight: 800; text-transform: uppercase; color: #231F2A; }
  .hm-word span:not(:empty) { border: 2px solid var(--ill-ink); background: var(--p-paper); box-shadow: 0 3px 0 var(--ill-shadow); }
  .hm-word span.show { animation: pop .25s var(--ease); }
  .hm-word span.missed { color: #fff; background: var(--p-red); }
  .hm-word.won span { background: var(--p-green); color: #fff; animation: pop .3s var(--ease); }
  .hm-setup { display: flex; flex-direction: column; gap: 12px; width: min(100%, 400px); padding: 20px; border: 1px solid var(--line); border-radius: var(--r); background: var(--surface); box-shadow: var(--shadow-sm); }
  .hm-setup h3 { margin: 0; font-size: 17px; letter-spacing: -.015em; }
  .hm-setup p { margin: 0; color: var(--muted); font-size: 13.5px; }
  .hm-setup label { display: flex; flex-direction: column; gap: 5px; font-size: 12px; font-weight: 600; color: var(--muted); }
  .hm-setup input { height: 44px; border-radius: 11px; border: 1px solid var(--line); background: var(--surface-2); color: var(--ink); padding: 0 12px; font: inherit; font-size: 16px; font-weight: 450; outline: none; }
  .hm-setup input:focus { border-color: var(--accent); }
  .hm-err { color: var(--bad); font-size: 13px; min-height: 18px; }
  .hm-turn { display: flex; align-items: center; gap: 8px; font-size: 14px; color: var(--muted); }
  .hm-turn b { color: var(--ink); }
  .hm-dot { width: 10px; height: 10px; border-radius: 50%; }
  @media (max-width: 380px) { .hm-wrap { grid-template-columns: 112px 1fr; gap: 12px; } .hm-pic { width: 112px; } }
  @media (max-height: 760px) and (max-width: 500px) { .hm-wrap { grid-template-columns: 116px 1fr; } .hm-pic { width: 116px; } }
  `;

  /* ---------- Make: your own words (js/core/creator.js) ----------
     data: { v: 1, lives: 6 | 8 | 10, words: [{ w: 'lighthouse', hint: 'building' }] }
     1 to 10 secret words of 3 to 14 letters, played in order; the hint is optional. The check is 'valid' (the rules). */
  const MK_MAX = 10, MK_LIVES = [6, 8, 10];
  const mkClean = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z]/g, '');
  const mkWord = (x) => (x && typeof x.w === 'string' ? x.w : '');
  const mkHint = (x) => (x && typeof x.hint === 'string' ? x.hint.trim() : '');
  function validateWords(d) {
    if (!d || typeof d !== 'object' || !Array.isArray(d.words)) return [T('This creation is damaged.', 'Deze creatie is beschadigd.')];
    const e = [];
    if (!MK_LIVES.includes(d.lives)) e.push(T('Choose 6, 8 or 10 lives.', 'Kies 6, 8 of 10 levens.'));
    if (!d.words.length) e.push(T('Add at least one word.', 'Voeg minstens één woord toe.'));
    if (d.words.length > MK_MAX) e.push(T('Use at most ' + MK_MAX + ' words.', 'Gebruik maximaal ' + MK_MAX + ' woorden.'));
    const seen = new Set();
    d.words.slice(0, MK_MAX + 1).forEach((x, i) => {
      const w = mkWord(x), n = i + 1;
      if (!w) e.push(T(`Word ${n} is still empty.`, `Woord ${n} is nog leeg.`));
      else if (!/^[a-z]{3,14}$/.test(w)) e.push(T(`Word ${n}: use 3 to 14 letters, without spaces or accents.`, `Woord ${n}: gebruik 3 tot 14 letters, zonder spaties of accenten.`));
      else if (seen.has(w)) e.push(T(`Word ${n} is already in the list.`, `Woord ${n} staat al in de lijst.`));
      seen.add(w);
      if (x && x.hint != null && (typeof x.hint !== 'string' || x.hint.length > 24)) e.push(T(`Hint ${n} can be at most 24 characters.`, `Hint ${n} mag maximaal 24 tekens zijn.`));
    });
    return e;
  }
  function wordsEditor(root, ed) {
    const { h } = ed;
    const d = ed.data;
    if (!Array.isArray(d.words)) d.words = [];
    if (!MK_LIVES.includes(d.lives)) d.lives = MAX;
    const list = h('ol', { class: 'hm-mk-list' });
    const count = h('p', { class: 'hm-mk-count', 'aria-live': 'polite' });
    function mark() {
      const seen = new Set();
      [...list.children].forEach((li, i) => {
        const w = mkWord(d.words[i]);
        li.classList.toggle('bad', !!w && (!/^[a-z]{3,14}$/.test(w) || seen.has(w)));
        seen.add(w);
      });
      const n = d.words.length;
      count.textContent = T(`${n} of ${MK_MAX} words`, `${n} van ${MK_MAX} woorden`);
      addBtn.disabled = d.words.length >= MK_MAX;
    }
    function render(focus) {
      list.replaceChildren(...d.words.map((x, i) => {
        if (!x || typeof x !== 'object') x = d.words[i] = { w: '', hint: '' };
        const word = h('input', { class: 'input hm-mk-word', value: mkWord(x), maxlength: 14, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false',
          placeholder: T('Secret word', 'Geheim woord'), 'aria-label': T('Word ' + (i + 1), 'Woord ' + (i + 1)),
          oninput: () => { const v = mkClean(word.value); if (v !== word.value) word.value = v; x.w = v; ed.change(); mark(); } });
        const hint = h('input', { class: 'input hm-mk-hint', value: typeof x.hint === 'string' ? x.hint : '', maxlength: 24, autocomplete: 'off',
          placeholder: T('Hint (optional)', 'Hint (optioneel)'), 'aria-label': T('Hint for word ' + (i + 1), 'Hint bij woord ' + (i + 1)),
          oninput: () => { x.hint = hint.value; ed.change(); } });
        const del = h('button', { class: 'icon-btn', 'aria-label': T('Remove word ' + (i + 1), 'Woord ' + (i + 1) + ' weg'), title: T('Remove', 'Weg'),
          onclick: () => { d.words.splice(i, 1); if (!d.words.length) d.words.push({ w: '', hint: '' }); ed.change(); render(); } }, App.icon('x'));
        return h('li', { class: 'hm-mk-row' }, h('span', { class: 'hm-mk-n' }, String(i + 1)), word, hint, del);
      }));
      mark();
      if (focus) { const ins = list.querySelectorAll('.hm-mk-word'); if (ins.length) ins[ins.length - 1].focus(); }
    }
    const addBtn = ed.btn(T('Add word', 'Woord toevoegen'), () => {
      if (d.words.length >= MK_MAX) return;
      d.words.push({ w: '', hint: '' }); ed.change(); render(true);
    }, '', 'plus');
    const lives = ed.seg(MK_LIVES.map((n) => [n, T(n + ' lives', n + ' levens')]), d.lives, (v) => { d.lives = v; ed.change(); });
    root.append(h('div', { class: 'hm-mk' },
      ed.panel(T('Lives per word', 'Levens per woord'), lives),
      ed.panel(T('Words', 'Woorden'),
        count,
        ed.hint(T('Type up to ten secret words. Players guess them one after another; a hint (like a category) helps them along. Letters a to z only.',
          'Typ tot tien geheime woorden. Spelers raden ze na elkaar; een hint (zoals een categorie) helpt ze op weg. Alleen letters a tot z.')),
        list,
        ed.tools(addBtn))));
    render();
  }
  const CREATE = {
    check: 'valid',
    blank: () => ({ v: 1, lives: MAX, words: [{ w: '', hint: '' }] }),
    editor: wordsEditor,
    validate: validateWords,
    texts: (d) => (d && Array.isArray(d.words) ? d.words : []).flatMap((x) => [mkWord(x), mkHint(x)]).filter(Boolean),
    summary: (d) => {
      const n = d && Array.isArray(d.words) ? d.words.length : 0;
      return T(n + (n === 1 ? ' word' : ' words') + ' · ' + d.lives + ' lives', n + (n === 1 ? ' woord' : ' woorden') + ' · ' + d.lives + ' levens');
    },
    // the gallows with a few blanks; never the words themselves (the gallery is public)
    thumb: () => '<rect x="1" y="1" width="46" height="46" rx="8" fill="#CFE6EE" stroke="#231F2A" stroke-width="2"/>' +
      '<path d="M4 46c6-6 18-8 30-7s10 3 12 7z" fill="#6DB255"/>' +
      '<path d="M11 40V8h20" fill="none" stroke="#A8743F" stroke-width="3.2" stroke-linecap="round"/><path d="M11 15l7-7" stroke="#A8743F" stroke-width="2.4"/>' +
      '<path d="M29 8v6" stroke="#231F2A" stroke-width="1.4"/><circle cx="29" cy="18" r="4" fill="#F2C9A0" stroke="#231F2A" stroke-width="1.4"/>' +
      '<path d="M29 22v8M25 26h8M29 30l-3 5M29 30l3 5" fill="none" stroke="#231F2A" stroke-width="1.6" stroke-linecap="round"/>' +
      '<path d="M18 43h4M24 43h4M30 43h4M36 43h4" stroke="#231F2A" stroke-width="1.8" stroke-linecap="round"/>',
    css: `
    .hm-mk { display: flex; flex-direction: column; gap: 14px; width: 100%; max-width: 620px; margin-inline: auto; }
    .hm-mk-count { margin: 0; font: 850 15px var(--round); color: var(--ink); font-variant-numeric: tabular-nums; }
    .hm-mk-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
    .hm-mk-row { display: grid; grid-template-columns: 28px minmax(0, 1fr) minmax(0, 1fr) 40px; gap: 8px; align-items: center; }
    .hm-mk-n { display: grid; place-items: center; width: 28px; height: 28px; border-radius: 50%; border: 2px solid var(--edge); background: var(--surface-2); color: var(--ink-2); font: 850 12.5px var(--round); font-variant-numeric: tabular-nums; }
    .hm-mk-word { font-weight: 700; letter-spacing: .08em; text-transform: uppercase; }
    .hm-mk-word::placeholder { letter-spacing: 0; text-transform: none; font-weight: 450; }
    .hm-mk-row.bad .hm-mk-word { border-color: var(--bad); }
    .hm-mk-row .icon-btn { width: 40px; height: 40px; }
    @container mk-stage (max-width: 520px) {
      .hm-mk-row { grid-template-columns: 28px minmax(0, 1fr) 40px; row-gap: 6px; padding-bottom: 8px; border-bottom: 2px dashed var(--line); }
      .hm-mk-row:last-child { padding-bottom: 0; border-bottom: 0; }
      .hm-mk-hint { grid-column: 2; grid-row: 2; }
    }
    `,
  };

  App.register({
    id: 'hangman', name: T('Hangman', 'Galgje'), cat: 'words',
    by: 'IAMichan', added: '2026-12-07',
    changes: [{ by: 'IAMichan', date: '2026-12-08', what: T('Make your own word puzzles in the editor and share them in the gallery.', 'Maak je eigen woordpuzzels in de editor en deel ze in de galerij.') },
      { by: 'IAMichan', date: '2026-12-09', what: T('Play with the keyboard or a game controller; the help lists the controls.', 'Speel met toetsenbord of gamecontroller; de uitleg noemt de besturing.') },
      { by: 'IAMichan', date: '2026-12-09', what: T('Sandbox: play with lives, the time race and word lengths.', 'Zandbak: speel met levens, de tijdrace en woordlengtes.') },
      { by: 'IAMichan', date: '2026-12-11', what: T('Endless levels after the last level, each a little harder.', 'Eindeloze levels na het laatste level, telkens iets moeilijker.') }],
    tune: TUNE,
    desc: T('Guess the word letter by letter before the gallows is finished.', 'Raad het woord letter voor letter voordat de galg af is.'),
    tags: 'hangman woord raden galgje',
    daily: true,
    score: { unit: 'moves', better: 'min' },
    players: { min: 1, max: 2 },
    icon: '<path d="M4 21h9M7 21V3h9v3"/><circle cx="16" cy="9" r="2.5"/><path d="M16 11.5v5M13.5 14h5M16 16.5l-2 3M16 16.5l2 3"/>',
    bestLabel: (s) => { const w = s.get('stat:wins', 0); return w ? T(w + ' guessed', w + ' geraden') : null; },
    controls: [
      { keys: 'A-Z', touch: T('Tap a letter', 'Tik op een letter'), do: T('Guess a letter', 'Letter raden') },
      { keys: ['Arrows', 'Tab'], pad: 'dpad', do: T('Choose a letter on the screen', 'Kies een letter op het scherm') },
      { keys: 'Enter', pad: 'A', do: T('Guess that letter', 'Die letter raden') },
    ],
    help: T(`<p>Guess the word by picking letters. Every letter that isn't in the word draws a line on the gallows. After <b>10 mistakes</b> the game is over.</p>
      <ul><li>The category above the gallows is your hint.</li><li>Your score is the number of mistakes: the fewer, the better.</li>
      <li>Play together: player 1 thinks of a word, player 2 guesses.</li><li>Type on your keyboard or tap the letters.</li></ul>
      <h3>Variants</h3><ul>
      <li><b>Blind</b>: you can't see the category.</li>
      <li><b>Strict</b>: only six mistakes instead of ten.</li>
      <li><b>Time race</b>: guess the word within 60 seconds.</li></ul>
      <p>Over 800 words in 21 categories, from animals and sport to fairy tales and tools.</p>
      <h3>Levels</h3><p>Sixty levels: longer words, fewer lives, no hint and finally against the clock. Fewer mistakes earn more stars.</p>`, `<p>Raad het woord door letters te kiezen. Elke letter die niet in het woord zit, tekent een lijn aan de galg. Na <b>10 fouten</b> is het spel voorbij.</p>
      <ul><li>De categorie staat boven de galg als hint.</li><li>Je score is het aantal fouten: hoe minder, hoe beter.</li>
      <li>Samen spelen: speler 1 bedenkt een woord, speler 2 raadt.</li><li>Typ met je toetsenbord of tik op de letters.</li></ul>
      <h3>Varianten</h3><ul>
      <li><b>Blind</b>: je ziet de categorie niet.</li>
      <li><b>Streng</b>: maar zes fouten in plaats van tien.</li>
      <li><b>Tijdrace</b>: raad het woord binnen 60 seconden.</li></ul>
      <p>Ruim 800 woorden in 21 categorieën, van dieren en sport tot sprookjes en gereedschap.</p>
      <h3>Levels</h3><p>Zestig levels: langere woorden, minder levens, geen hint en tot slot tegen de klok. Minder fouten geeft meer sterren.</p>`),
    css,
    levels: { count: 60, get: levelCfg, endless: (k, n) => levelCfg(n, k), worlds: WORLDS },
    create: CREATE,
    achievements: [
      { id: 'flawless', name: T('Flawless and long', 'Foutloos lang'), desc: T('Guess a word of 10 letters or more without a mistake.', 'Raad een woord van 10 letters of meer zonder fout.'), icon: 'bulb', test: (e) => e.win && e.score === 0 && e.data && e.data.len >= 10 },
      { id: 'blind', name: T('Mind reader', 'Gedachtelezer'), desc: T('Guess a word without seeing the category.', 'Raad een woord zonder de categorie te zien.'), icon: 'scan', test: (e) => e.win && e.data && e.data.blind },
      { id: 'strict', name: T('Escaped', 'Ontsnapt'), desc: T('Win with the strict six-mistake gallows.', 'Win met de strenge galg van zes fouten.'), icon: 'flag', test: (e) => e.win && e.data && e.data.lives <= 6 },
      { id: 'race', name: T('Quick thinker', 'Snelle denker'), desc: T('Guess a word against the clock.', 'Raad een woord tegen de klok.'), icon: 'clock', test: (e) => e.win && e.data && e.data.time > 0 },
      { id: 'thread', name: T('By a thread', 'Aan een zijden draadje'), desc: T('Win with just one life left.', 'Win met nog maar één leven over.'), icon: 'flame', test: (e) => e.win && e.data && e.data.lives - e.score === 1 },
      { id: 'cats', name: T('Well-rounded', 'Wereldwijs'), desc: T('Guess words from 10 different categories.', 'Raad woorden uit 10 verschillende categorieën.'), icon: 'globe', test: () => App.records('hangman').get('stat:cats', []).length >= 10 },
      { id: 'hundred', name: T('Word expert', 'Woordenkenner'), desc: T('Guess 100 words in total.', 'Raad in totaal 100 woorden.'), icon: 'trophy', test: () => App.records('hangman').get('stat:wins', 0) >= 100 },
    ],
    mount(root, ctx) {
      const { h } = ctx;
      const duo = ctx.mode === 'local' && ctx.players && ctx.players.length >= 2;
      const isLevel = ctx.mode === 'level';
      // Make: someone's own list of words, played in order (damaged data falls back to a normal round)
      const custom = ctx.custom && !validateWords(ctx.custom).length ? ctx.custom : null;
      let total = 0;
      const lvl = duo || isLevel ? 'all' : ctx.option('lvl', 'all');
      const mode = duo || isLevel ? 'classic' : variant(ctx, 'mode', 'classic', ['classic', 'blind', 'strict', 'race']);
      const LIVES = custom ? custom.lives : isLevel ? ctx.option('lives', MAX) : mode === 'strict' ? 6 : duo ? MAX : ctx.tune('lives');
      const BLIND = isLevel ? !!ctx.option('blind', 0) : mode === 'blind';
      const TIME = isLevel ? ctx.option('time', 0) : mode === 'race' ? ctx.tune('race') : 0;
      // the Sandbox's lengths, in either order; the defaults (4 to 13) let every word through
      const tl = [ctx.tune('minLen'), ctx.tune('maxLen')].sort((a, b) => a - b);
      const minL = isLevel ? ctx.option('minLen', 6) : tl[0], maxL = isLevel ? ctx.option('maxLen', 12) : tl[1];
      // The language is fixed in daily/duel, so everyone gets the same words.
      const CATS = ctx.option('lang', App.lang) === 'nl' ? CATS_NL : CATS_EN;
      const pool = [];
      for (const cat in CATS) for (const w of CATS[cat].split(' ')) {
        if (lvl === 'short' && w.length > 8) continue;
        if (lvl === 'long' && w.length < 9) continue;
        if (w.length < minL || w.length > maxL) continue;
        pool.push([w, cat]);
      }
      // Sandbox lengths that rule out every word of this variant (Short with long words only): then any length goes
      if (!pool.length) for (const cat in CATS) for (const w of CATS[cat].split(' ')) if (lvl === 'all' || (lvl === 'short') === (w.length <= 8)) pool.push([w, cat]);
      const seg = duo || isLevel || custom ? null : ctx.optionSeg('lvl', [['all', T('All words', 'Alle woorden')], ['short', T('Short', 'Kort')], ['long', T('Long', 'Lang')]], 'all');
      const modeSeg = duo ? null : variantSeg(ctx, 'mode', [['classic', T('Classic', 'Klassiek')], ['blind', T('Blind', 'Blind')], ['strict', T('Strict', 'Streng')], ['race', T('Time race', 'Tijdrace')]], 'classic');

      if (duo) setup(); else if (custom) playCustom(0); else play(...ctx.pick(pool));

      function playCustom(k) {
        const x = custom.words[k], n = custom.words.length;
        root.replaceChildren();
        play(x.w, mkHint(x) || (n > 1 ? T('Word ' + (k + 1) + ' of ' + n, 'Woord ' + (k + 1) + ' van ' + n) : T('No hint', 'Geen hint')), k);
      }

      function setup() {
        const [p1, p2] = ctx.players;
        const word = h('input', { type: 'password', autocomplete: 'off', autocapitalize: 'off', spellcheck: false, maxlength: 14, placeholder: T('For example: lighthouse', 'Bijvoorbeeld: vuurtoren') });
        const hint = h('input', { type: 'text', autocomplete: 'off', maxlength: 24, placeholder: T('Optional, for example: building', 'Optioneel, bijvoorbeeld: gebouw') });
        const err = h('div', { class: 'hm-err' });
        const go = () => {
          const w = word.value.trim().toLowerCase();
          if (!/^[a-z]{3,14}$/.test(w)) { err.textContent = T('Use 3 to 14 letters, without spaces or accents.', 'Gebruik 3 tot 14 letters, zonder spaties of accenten.'); word.focus(); return; }
          setupEl.remove();
          play(w, hint.value.trim() || T('Thought up by ' + p1.name, 'Bedacht door ' + p1.name));
        };
        ctx.on(word, 'keydown', (e) => { if (e.key === 'Enter') go(); });
        ctx.on(hint, 'keydown', (e) => { if (e.key === 'Enter') go(); });
        const setupEl = h('div', { class: 'hm-setup' },
          h('h3', null, App.profile.who(p1, 26), T(', think of a word', ', bedenk een woord')),
          h('p', null, T(p2.name + ' looks away for a moment. Then ' + p2.name + ' guesses the word.', p2.name + ' kijkt even niet. Daarna raadt ' + p2.name + ' het woord.')),
          h('label', null, T('Secret word', 'Geheim woord'), word), h('label', null, T('Hint', 'Hint'), hint), err,
          h('button', { class: 'btn primary block', onclick: go }, T('Pass to ' + p2.name, 'Geef door aan ' + p2.name)));
        root.append(setupEl);
        ctx.timeout(() => word.focus(), 50);
      }

      function play(word, cat, k) {
        const guessed = new Set();
        let miss = 0, over = false;
        const letters = [...new Set(word)];
        const svg = ctx.svg(PARTS.map((p) => p.replace('<g', '<g class="base"')).join('') + '<g class="parts"></g>', 'hm-svg', '0 0 112 126');
        const pic = h('div', { class: 'hm-pic' }, svg);
        const parts = svg.querySelector('.parts');
        const lives = h('div', { class: 'hm-lives' }, ctx.range(LIVES).map(() => h('i')));
        const info = h('div', { class: 'hm-info' }, h('div', { class: 'hm-cat' }, BLIND ? T('No hint', 'Geen hint') : cat), lives, h('div', { class: 'g-msg', style: { textAlign: 'left' } }, h('b', null, word.length), ' letters'));
        const bar = ctx.bar([{ key: 'f', label: T('Mistakes', 'Fouten'), value: '0 / ' + LIVES }, TIME ? { key: 't', label: T('Time', 'Tijd'), value: TIME + 's' } : null, custom && custom.words.length > 1 ? { key: 'w', label: T('Word', 'Woord'), value: (k + 1) + ' / ' + custom.words.length } : null, { key: 'l', label: T('To go', 'Te gaan'), value: '', hl: true }].filter(Boolean));
        let drawn = 0;
        const clock = TIME ? ctx.timer((sec) => { const left = Math.max(0, TIME - sec); bar.set('t', left + 's'); if (left <= 0 && !over) { miss = LIVES; drawTo(MAX); render(false); end(false, true); } }) : null;
        function drawTo(n) { while (drawn < n) { parts.insertAdjacentHTML('beforeend', PARTS[drawn].replace(/^<(\w+)/, '<$1 class="on"')); drawn++; } }
        const wordEl = h('div', { class: 'hm-word board', style: { '--n': word.length } }, word.split('').map(() => h('span')));
        const keyEls = {};
        const kb = h('div', { class: 'kb' }, ROWS.map((row) => h('div', { class: 'r' }, row.split('').map((c) => (keyEls[c] = h('button', { onclick: () => guess(c) }, c))))));
        const turn = duo ? h('div', { class: 'hm-turn' }, h('i', { class: 'hm-dot', style: { background: ctx.players[1].color } }), h('span', null, h('b', null, ctx.players[1].name), T(' guesses ' + ctx.players[0].name + "'s word", ' raadt het woord van ' + ctx.players[0].name))) : null;

        function render(fresh) {
          word.split('').forEach((c, i) => {
            const s = wordEl.children[i], show = guessed.has(c);
            if (show && !s.textContent) { s.textContent = c; if (fresh) s.classList.add('show'); }
          });
          lives.querySelectorAll('i').forEach((el, i) => el.classList.toggle('used', i < miss));
          bar.set('f', miss + ' / ' + LIVES);
          const left = letters.filter((c) => !guessed.has(c)).length; bar.set('l', left + (left === 1 ? ' letter' : ' letters'));
        }
        function guess(c) {
          if (over || guessed.has(c)) return;
          guessed.add(c);
          if (word.includes(c)) { keyEls[c].classList.add('hit'); ctx.sfx.good(); }
          else {
            keyEls[c].classList.add('miss'); miss++; ctx.sfx.bad(); ctx.vibrate(20);
            drawTo(Math.round((miss * MAX) / LIVES));
          }
          render(true);
          if (clock && !clock.running) clock.start();
          if (letters.every((l) => guessed.has(l))) end(true);
          else if (miss >= LIVES) end(false);
        }
        function end(won, timeUp) {
          over = true;
          if (clock) clock.stop();
          const data = { len: word.length, lives: LIVES, blind: BLIND, time: TIME, cat };
          if (!won) { svg.classList.add('lost'); word.split('').forEach((c, i) => { const s = wordEl.children[i]; if (!s.textContent) { s.textContent = c; s.classList.add('missed'); } }); }
          else wordEl.classList.add('won');
          const W = word.toUpperCase();
          if (custom) {
            const n = custom.words.length;
            total += miss;
            if (won && k + 1 < n) { ctx.timeout(() => playCustom(k + 1), 1200); return; }
            if (won) ctx.setStat('wins', ctx.stat('wins', 0) + 1);
            const stats = [[T('Mistakes', 'Fouten'), String(total)], [T('Words', 'Woorden'), (won ? n : k) + ' / ' + n]];
            ctx.timeout(() => ctx.finish(won
              ? { win: true, score: total, title: total === 0 ? T('Flawless', 'Foutloos') : T('Guessed it', 'Geraden'), data, stats,
                text: n > 1 ? T('You guessed all ' + n + ' words.', 'Je hebt alle ' + n + ' woorden geraden.') : T('The word was <b>' + W + '</b>.', 'Het woord was <b>' + W + '</b>.') }
              : { win: false, title: T('Hanged', 'Opgehangen'), data, stats,
                text: T('The word was <b>' + W + '</b>.', 'Het woord was <b>' + W + '</b>.') + (n > 1 ? T(' (word ' + (k + 1) + ' of ' + n + ')', ' (woord ' + (k + 1) + ' van ' + n + ')') : '') }), 700);
            return;
          }
          if (duo) {
            const [p1, p2] = ctx.players, winner = won ? 1 : 0;
            ctx.timeout(() => ctx.finish({ win: true, winner, ranking: won ? [1, 0] : [0, 1], score: miss, title: T((won ? p2 : p1).name + ' wins', (won ? p2 : p1).name + ' wint'), text: won ? T(p2.name + ' guessed <b>' + W + '</b> with ' + miss + ' ' + (miss === 1 ? 'mistake' : 'mistakes') + '.', p2.name + ' raadde <b>' + W + '</b> met ' + miss + ' ' + (miss === 1 ? 'fout' : 'fouten') + '.') : T(p2.name + " couldn't work it out. The word was <b>" + W + '</b>.', p2.name + ' kwam er niet uit. Het woord was <b>' + W + '</b>.'), stats: [[T('Word', 'Woord'), W], [T('Mistakes', 'Fouten'), miss + ' / ' + MAX]] }), 700);
            return;
          }
          if (won) {
            ctx.setStat('wins', ctx.stat('wins', 0) + 1);
            const cs = ctx.stat('cats', []); if (!cs.includes(cat)) ctx.setStat('cats', cs.concat(cat));
            const bk = mode === 'classic' ? lvl : lvl + ':' + mode;
            const nb = !isLevel && ctx.best(bk) != null & ctx.setBest(bk, miss, 'min');
            ctx.timeout(() => ctx.finish({ win: true, score: miss, title: miss === 0 ? T('Flawless', 'Foutloos') : T('Guessed it', 'Geraden'), text: T('The word was <b>' + W + '</b>.', 'Het woord was <b>' + W + '</b>.'), data, stats: [[T('Mistakes', 'Fouten'), miss + ' / ' + LIVES, nb], [T('Category', 'Categorie'), cat]] }), 700);
          } else ctx.timeout(() => ctx.finish({ win: false, score: LIVES, title: timeUp ? T("Time's up", 'Tijd is om') : T('Hanged', 'Opgehangen'), text: T('The word was <b>' + W + '</b>.', 'Het woord was <b>' + W + '</b>.'), data, stats: [[T('Category', 'Categorie'), cat]] }), 700);
        }
        ctx.keys((e) => { if (e.metaKey || e.ctrlKey || e.altKey) return; if (/^[a-zA-Z]$/.test(e.key)) guess(e.key.toLowerCase()); });
        root.append(...[seg || modeSeg ? h('div', { class: 'g-row' }, seg, modeSeg) : null, turn, bar, h('div', { class: 'hm-wrap' }, pic, info), wordEl, kb].filter(Boolean));
        render(false);
        if (clock) clock.start();
      }
    },
  });
})();
