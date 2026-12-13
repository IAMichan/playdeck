/* Food Chain: start as a tiny ant in a big garden and eat your way up a food chain of sixteen animals to the bear.
   Seeds, berries and mushrooms make you grow; every creature at least one step below you on the chain is food too.
   Grow enough and you evolve. Every animal has its own power (E, right-click or the round button) and its own talent:

     ant       Scent trail   seeds and berries roll towards you          · plants give 50% more
     ladybird  Bad taste     whatever bites you spits you out, dazed     · flies over ponds
     bee       Sting         a quick dart: whatever bites you is stung   · flies over ponds
     beetle    Shell         nothing can eat you, bumpers bounce off     · dash recharges faster
     spider    Web           a sticky web: everything in it crawls       · walks over webs
     mouse     Burrow        dig in: untouchable and out of sight        · hides in tall grass
     frog      Tongue        snap up the first edible thing ahead        · swims fast
     lizard    Camouflage    hunters lose sight of you                   · drops its tail once to escape a bite
     bat       Screech       daze everything around, even bigger ones    · flies over ponds
     hedgehog  Spike ball    whatever bites you is pricked and bounced   · gets hungry more slowly
     snake     Strike        a long lunge; whatever bites you is venomed · swims fast
     rabbit    Big leap      jump clear over everything                  · the fastest runner
     fox       Pounce        jump onto the nearest prey ahead            · sees into the grass
     owl       Swoop         take off and grab everything around you     · sees into the grass, flies over ponds
     badger    Charge        an unstoppable rush                         · thick skin: spikes, stings and venom don't work
     bear      Roar          daze everything smaller around you          · big paws: bites from further

   The computer creatures live the same life: they graze, hunt, flee, use their powers, grow and evolve. The garden
   (ponds, tall grass, plants, who lives where) comes from the seed, so a daily challenge or a duel starts the same for
   everyone. The simulation (World) has no DOM: tests drive it directly through App.foodChain. */
(function (App) {
  'use strict';
  const T = App.T;
  const TAU = Math.PI * 2, INK = '#231F2A';
  const STEP = 1 / 60; // simulation sub-step

  /* The food chain, smallest first. r: radius, v: speed, xp: what you need to become it, col: for effects. */
  const SP = [
    { id: 'ant', name: T('Ant', 'Mier'), r: 9, xp: 0, col: '#5C3A2A' },
    { id: 'ladybird', name: T('Ladybird', 'Lieveheersbeestje'), r: 11, xp: 35, col: '#D6453D' },
    { id: 'bee', name: T('Bee', 'Bij'), r: 12, xp: 75, col: '#F2C641' },
    { id: 'beetle', name: T('Beetle', 'Kever'), r: 14, xp: 125, col: '#2E7D6B' },
    { id: 'spider', name: T('Spider', 'Spin'), r: 17, xp: 185, col: '#5B4A6B' },
    { id: 'mouse', name: T('Mouse', 'Muis'), r: 19, xp: 260, col: '#9A8F94' },
    { id: 'frog', name: T('Frog', 'Kikker'), r: 22, xp: 350, col: '#4E9F5E' },
    { id: 'lizard', name: T('Lizard', 'Hagedis'), r: 25, xp: 460, col: '#E8A33D' },
    { id: 'bat', name: T('Bat', 'Vleermuis'), r: 27, xp: 590, col: '#4A3B5C' },
    { id: 'hedgehog', name: T('Hedgehog', 'Egel'), r: 30, xp: 740, col: '#8A6748' },
    { id: 'snake', name: T('Snake', 'Slang'), r: 33, xp: 910, col: '#6E9A3A' },
    { id: 'rabbit', name: T('Rabbit', 'Konijn'), r: 35, xp: 1105, col: '#C9A27A' },
    { id: 'fox', name: T('Fox', 'Vos'), r: 38, xp: 1325, col: '#E07A2E' },
    { id: 'owl', name: T('Owl', 'Uil'), r: 41, xp: 1575, col: '#B08A6A' },
    { id: 'badger', name: T('Badger', 'Das'), r: 45, xp: 1855, col: '#6B6670' },
    { id: 'bear', name: T('Bear', 'Beer'), r: 52, xp: 2175, col: '#7A5236' },
  ];
  /* The land animals above are the main chain: their place in the list is their size step (tier). The sea, the snow and
     the sand have animals of their own, at some of the same steps: when you grow you choose which one you become. */
  const TIER_XP = SP.map((s) => s.xp); // what you need to reach each step
  SP.forEach((s, k) => { s.t = k; s.home = ['land']; });
  SP.push(
    { id: 'shrimp', name: T('Shrimp', 'Garnaal'), t: 1, r: 11, col: '#F29A8A', home: ['sea'] },
    { id: 'crab', name: T('Crab', 'Krab'), t: 4, r: 17, col: '#D9573B', home: ['sea', 'sand'] },
    { id: 'squid', name: T('Squid', 'Inktvis'), t: 7, r: 25, col: '#C96FA0', home: ['sea'] },
    { id: 'turtle', name: T('Turtle', 'Schildpad'), t: 9, r: 30, col: '#5E8A4A', home: ['sea', 'sand'] },
    { id: 'shark', name: T('Shark', 'Haai'), t: 12, r: 39, col: '#7C8C99', home: ['sea'] },
    { id: 'orca', name: T('Orca', 'Orka'), t: 15, r: 54, col: '#2A2730', home: ['sea'] },
    { id: 'lemming', name: T('Lemming', 'Lemming'), t: 3, r: 14, col: '#A0714A', home: ['snow'] },
    { id: 'penguin', name: T('Penguin', 'Pinguïn'), t: 6, r: 22, col: '#2F2C36', home: ['snow', 'sea'] },
    { id: 'stoat', name: T('Stoat', 'Hermelijn'), t: 9, r: 29, col: '#F2EFE8', home: ['snow', 'land'] },
    { id: 'walrus', name: T('Walrus', 'Walrus'), t: 13, r: 45, col: '#9C6B4E', home: ['snow', 'sea'] },
    { id: 'polarbear', name: T('Polar bear', 'IJsbeer'), t: 15, r: 52, col: '#F4F1EA', home: ['snow', 'sea'] },
    { id: 'scorpion', name: T('Scorpion', 'Schorpioen'), t: 4, r: 17, col: '#B5762E', home: ['sand'] },
    { id: 'meerkat', name: T('Meerkat', 'Stokstaartje'), t: 7, r: 24, col: '#C9A06A', home: ['sand'] },
    { id: 'vulture', name: T('Vulture', 'Gier'), t: 10, r: 32, col: '#4A3A34', home: ['sand', 'land'] },
    { id: 'camel', name: T('Camel', 'Kameel'), t: 12, r: 40, col: '#D2A35E', home: ['sand', 'land'] },
  );
  SP.forEach((s) => { s.v = 172 - s.t * 1.6; }); // the bigger, the slower
  const TOP = TIER_XP.length - 1;
  const ANT = 0, LADYBIRD = 1, BEE = 2, BEETLE = 3, SPIDER = 4, MOUSE = 5, FROG = 6, LIZARD = 7, BAT = 8, HEDGEHOG = 9,
    SNAKE = 10, RABBIT = 11, FOX = 12, OWL = 13, BADGER = 14, BEAR = 15;
  const SHRIMP = 16, /* crab 17 */ SQUID = 18, TURTLE = 19, SHARK = 20, ORCA = 21, LEMMING = 22, PENGUIN = 23, STOAT = 24,
    WALRUS = 25, POLAR = 26, SCORPION = 27, MEERKAT = 28, VULTURE = 29, CAMEL = 30;
  const FLIERS = [LADYBIRD, BEE, BAT, OWL, VULTURE], SWIMMERS = [FROG, SNAKE, PENGUIN, WALRUS, POLAR, TURTLE];
  const SEERS = [FOX, OWL, SHARK], THICK = [BADGER, SCORPION], BIGPAWS = [BEAR, ORCA, POLAR];
  const HUNGRY_LESS = [HEDGEHOG, TURTLE, CAMEL], QUICK_DASH = [BEETLE, LEMMING], PLANT_LOVERS = [ANT, SHRIMP];
  const BIOMES = { land: T('the garden', 'de tuin'), sea: T('the sea', 'de zee'), snow: T('the snow', 'de sneeuw'), sand: T('the desert', 'de woestijn') };
  /* Every animal's power (cd: cooldown in s, dur: how long it lasts) and its talent. */
  const POW = [
    { key: 'scent', cd: 10, dur: 6, name: T('Scent trail', 'Geurspoor'), icon: 'M5 18c3-1 3-5 6-6s4-5 8-6',
      desc: T('For 6 s seeds and berries around you roll towards you.', '6 s lang rollen zaadjes en bessen om je heen naar je toe.'),
      talent: T('Plants give you 50% more.', 'Planten leveren je 50% meer op.') },
    { key: 'yuck', cd: 12, dur: 4, name: T('Bad taste', 'Vieze smaak'), icon: 'M12 4l9 16H3z M12 10v4 M12 17v.5',
      desc: T('For 4 s whatever bites you spits you out and is dazed.', '4 s lang spuugt alles wat je bijt je weer uit en raakt even versuft.'),
      talent: T('Flies over ponds without slowing down.', 'Vliegt zonder vertraging over vijvers.') },
    { key: 'sting', cd: 8, dur: 0.6, name: T('Sting', 'Angel'), icon: 'M4 12h11 M15 8l6 4-6 4z',
      desc: T('Dart forward. Whatever tries to bite you during the dart is stung and dazed for 2 s, however big.', 'Schiet vooruit. Wat je tijdens die sprong probeert te bijten, wordt gestoken en is 2 s versuft, hoe groot ook.'),
      talent: T('Flies over ponds without slowing down.', 'Vliegt zonder vertraging over vijvers.') },
    { key: 'shell', cd: 11, dur: 3, name: T('Shell', 'Schild'), icon: 'M4 15a8 8 0 0 1 16 0z M12 7v8 M3 15h18',
      desc: T('Pull in under your shell: for 3 s nothing can eat you, and whatever bumps into you bounces off.', 'Trek je terug onder je schild: 3 s kan niets je opeten, en wat tegen je aan botst kaatst terug.'),
      talent: T('Your dash recharges faster.', 'Je sprint laadt sneller op.') },
    { key: 'web', cd: 7, dur: 6, name: T('Web', 'Web'), icon: 'M12 3v18 M3 12h18 M5.6 5.6l12.8 12.8 M18.4 5.6L5.6 18.4 M12 7a5 5 0 1 1 0 10a5 5 0 1 1 0-10',
      desc: T('Throw a sticky web ahead of you. For 6 s everything in it crawls, except spiders.', 'Gooi een plakkerig web voor je uit. 6 s lang kruipt alles erin, behalve spinnen.'),
      talent: T('Walks over webs at full speed.', 'Loopt op volle snelheid over webben.') },
    { key: 'burrow', cd: 10, dur: 3, name: T('Burrow', 'Ingraven'), icon: 'M3 17h18 M6 17c0-4 3-6 6-6s6 2 6 6 M10 8l2-3 2 3',
      desc: T('Dig in for 3 s: nothing can see or eat you, and you can still crawl on. You can\'t eat while you are underground.', 'Graaf je 3 s in: niets kan je zien of opeten, en je kruipt gewoon verder. Onder de grond kun je niet eten.'),
      talent: T('Hides in tall grass, like the small insects.', 'Verstopt zich in hoog gras, net als de kleine insecten.') },
    { key: 'tongue', cd: 3.5, dur: 0, name: T('Tongue', 'Tong'), icon: 'M3 12h13 M16 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
      desc: T('Lash out your tongue and snap up the first thing ahead of you that you can eat.', 'Schiet je tong uit en hap het eerste weg dat je voor je kunt eten.'),
      talent: T('Swims fast in ponds.', 'Zwemt snel in vijvers.') },
    { key: 'camo', cd: 12, dur: 5, name: T('Camouflage', 'Schutkleur'), icon: 'M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12z M4 4l16 16',
      desc: T('Blend in for 5 s: hunters lose sight of you, unless they bump into you.', 'Val 5 s weg tegen de achtergrond: jagers zien je niet meer, tenzij ze tegen je aan lopen.'),
      talent: T('Drops its tail once to escape a bite. It grows back in 25 s.', 'Laat één keer zijn staart vallen om aan een beet te ontsnappen. Die groeit in 25 s terug.') },
    { key: 'screech', cd: 9, dur: 0, name: T('Screech', 'Krijs'), icon: 'M8 12a2 2 0 1 0 0.1 0 M12 8a6 6 0 0 1 0 8 M15 5a10 10 0 0 1 0 14 M18 3a13 13 0 0 1 0 18',
      desc: T('A piercing screech: everything close around you, up to two steps bigger, is dazed for 1.8 s.', 'Een snerpende krijs: alles vlak om je heen, tot twee stappen groter, is 1,8 s versuft.'),
      talent: T('Flies over ponds without slowing down.', 'Vliegt zonder vertraging over vijvers.') },
    { key: 'spikes', cd: 10, dur: 3.5, name: T('Spike ball', 'Stekelbal'), icon: 'M12 2v4 M12 18v4 M2 12h4 M18 12h4 M5 5l3 3 M16 16l3 3 M19 5l-3 3 M8 16l-3 3 M12 9a3 3 0 1 1 0 6a3 3 0 1 1 0-6',
      desc: T('Roll up for 3.5 s: whatever bites you is pricked, dazed and bounced away.', 'Rol je 3,5 s op: wat je bijt prikt zich, raakt versuft en kaatst weg.'),
      talent: T('Gets hungry more slowly.', 'Krijgt minder snel honger.') },
    { key: 'strike', cd: 5, dur: 0.4, name: T('Strike', 'Uithaal'), icon: 'M3 17c3 0 3-4 6-4s3 4 6 4 M15 17l6-10 M17 7h4v4',
      desc: T('A long, lightning lunge that bites from further away. Whatever bites you during it is venomed and dazed.', 'Een lange bliksemsnelle uithaal die van verder bijt. Wat jou dan bijt, krijgt gif en raakt versuft.'),
      talent: T('Swims fast in ponds.', 'Zwemt snel in vijvers.') },
    { key: 'leap', cd: 6, dur: 0.8, name: T('Big leap', 'Grote sprong'), icon: 'M3 19c4-12 14-12 18 0 M18 15l3 4-4 1',
      desc: T('Jump high and far: in the air nothing can catch you, and you land well away.', 'Spring hoog en ver: in de lucht kan niets je pakken, en je landt een flink eind verder.'),
      talent: T('The fastest runner of the garden.', 'De snelste loper van de tuin.') },
    { key: 'pounce', cd: 4, dur: 0, name: T('Pounce', 'Besprong'), icon: 'M4 18c2-8 8-12 14-12 M14 4l4 2-2 4 M16 14a3 3 0 1 0 0.1 0',
      desc: T('Jump straight onto the nearest prey ahead of you and grab it. With nothing in reach you leap forward.', 'Spring recht op de dichtstbijzijnde prooi voor je en grijp hem. Is er niets binnen bereik, dan spring je vooruit.'),
      talent: T('Sees creatures hiding in the grass.', 'Ziet beestjes die zich in het gras verstoppen.') },
    { key: 'swoop', cd: 7, dur: 1.3, name: T('Swoop', 'Duikvlucht'), icon: 'M2 9c4 0 6 2 10 6 4-4 6-6 10-6 M12 15v6',
      desc: T('Take off for a moment and dive: when you land you grab everything around you that you can eat, even in the grass.', 'Stijg even op en duik: bij de landing grijp je alles om je heen dat je kunt eten, ook in het gras.'),
      talent: T('Sees creatures hiding in the grass and flies over ponds.', 'Ziet beestjes die zich in het gras verstoppen en vliegt over vijvers.') },
    { key: 'charge', cd: 9, dur: 1.6, name: T('Charge', 'Stormloop'), icon: 'M3 12h12 M11 7l5 5-5 5 M18 6v12',
      desc: T('Rush ahead for 1.6 s: much faster, and nothing can daze, stop or knock you back.', 'Storm 1,6 s vooruit: veel sneller, en niets kan je versuffen, stoppen of terugkaatsen.'),
      talent: T('Thick skin: spikes, bad taste, stings and venom don\'t bother it.', 'Dikke huid: stekels, vieze smaak, angels en gif deren hem niet.') },
    { key: 'roar', cd: 10, dur: 0, name: T('Roar', 'Brul'), icon: 'M4 9v6h4l5 4V5L8 9z M16 9a4 4 0 0 1 0 6 M19 6a8 8 0 0 1 0 12',
      desc: T('A thundering roar: everything smaller around you freezes for 1.6 s.', 'Een donderende brul: alles wat kleiner is om je heen bevriest 1,6 s.'),
      talent: T('Big paws: bites from further away.', 'Grote klauwen: bijt van verder weg.') },
    // the sea
    { key: 'flick', cd: 5, dur: 0.3, name: T('Tail flick', 'Staartslag'), icon: 'M20 12H8 M12 7l-5 5 5 5 M4 6v12',
      desc: T('One flick of your tail and you shoot backwards, out of reach.', 'Eén slag met je staart en je schiet achteruit, buiten bereik.'),
      talent: T('Plankton and seaweed give you 50% more.', 'Plankton en zeewier leveren je 50% meer op.') },
    { key: 'pinch', cd: 5, dur: 0, name: T('Pinch', 'Knijp'), icon: 'M5 8a4 4 0 0 1 6 0l-3 3z M19 8a4 4 0 0 0-6 0l3 3z M8 11l4 8 4-8',
      desc: T('Snap your claws: what is in front of you and not more than one step bigger is held for 2 s. Smaller things you eat.', 'Knijp met je scharen: wat voor je zit en hooguit één stap groter is, zit 2 s vast. Kleinere dingen eet je op.'),
      talent: T('At home in the sea and on the sand.', 'Thuis in de zee en op het zand.') },
    { key: 'ink', cd: 10, dur: 4, name: T('Ink cloud', 'Inktwolk'), icon: 'M7 15a4 4 0 1 1 3-7a5 5 0 0 1 9 3a3 3 0 0 1-1 6H8a3 3 0 0 1-1-2z',
      desc: T('Squirt a cloud of ink: for 4 s everything inside it is hidden, and hunters lose you.', 'Spuit een inktwolk: 4 s lang is alles erin onzichtbaar, en jagers raken je kwijt.'),
      talent: T('The fastest swimmer of its size.', 'De snelste zwemmer van zijn formaat.') },
    { key: 'dive', cd: 10, dur: 3.5, name: T('Deep dive', 'Diepe duik'), icon: 'M3 7h18 M12 7v12 M8 15l4 4 4-4',
      desc: T('Dive deep for 3.5 s: nothing can see or bite you. You can\'t eat down there.', 'Duik 3,5 s diep weg: niets kan je zien of bijten. Daar beneden kun je niet eten.'),
      talent: T('At home in the sea and on the sand, and gets hungry more slowly.', 'Thuis in de zee en op het zand, en krijgt minder snel honger.') },
    { key: 'frenzy', cd: 10, dur: 3, name: T('Frenzy', 'Vreetlust'), icon: 'M3 14l3-4 3 4 3-4 3 4 3-4 3 4',
      desc: T('A 3 s feeding frenzy: faster, and you bite from further away.', '3 s vreetlust: sneller, en je bijt van verder weg.'),
      talent: T('Smells blood: sees creatures hiding in ink and grass.', 'Ruikt bloed: ziet beestjes die zich in inkt en gras verstoppen.') },
    { key: 'breach', cd: 8, dur: 1.2, name: T('Breach', 'Uit het water'), icon: 'M3 18c3 0 3-2 6-2s3 2 6 2 3-2 6-2 M8 13c1-5 7-8 10-6',
      desc: T('Leap out of the water and crash down: you grab everything you can eat around you, and the rest is dazed.', 'Spring uit het water en plons neer: je grijpt alles om je heen dat je kunt eten, en de rest raakt versuft.'),
      talent: T('The biggest of the sea: bites from further away.', 'De grootste van de zee: bijt van verder weg.') },
    // the snow
    { key: 'tunnel', cd: 7, dur: 0.7, name: T('Snow tunnel', 'Sneeuwtunnel'), icon: 'M3 17h18 M5 17c0-3 2-5 4-5 M15 12c2 0 4 2 4 5 M9 12h6',
      desc: T('Dig under the snow and pop up a good way ahead. Under the snow nothing can catch you.', 'Graaf onder de sneeuw door en kom een flink stuk verderop boven. Onder de sneeuw kan niets je pakken.'),
      talent: T('Small and quick: your dash recharges faster.', 'Klein en vlug: je sprint laadt sneller op.') },
    { key: 'slide', cd: 8, dur: 2, name: T('Belly slide', 'Buikglijden'), icon: 'M3 16c5 2 13 2 18-2 M6 12h8a3 3 0 0 0 0-6',
      desc: T('Slide on your belly for 2 s: very fast on snow and in water, but hard to steer.', 'Glij 2 s op je buik: heel snel op sneeuw en in water, maar lastig te sturen.'),
      talent: T('Swims fast in the sea.', 'Zwemt snel in de zee.') },
    { key: 'dance', cd: 10, dur: 3, name: T('Hypnotic dance', 'Hypnotiserende dans'), icon: 'M12 3a9 9 0 1 0 9 9 M12 7a5 5 0 1 0 5 5 M12 11a1 1 0 1 0 1 1',
      desc: T('Dance for 3 s: smaller creatures around you stare and walk right up to you.', 'Dans 3 s: kleinere beestjes om je heen staren je aan en lopen recht op je af.'),
      talent: T('White coat: invisible on the snow when you stand still.', 'Witte vacht: onzichtbaar op de sneeuw als je stilstaat.') },
    { key: 'tusk', cd: 8, dur: 0, name: T('Tusk sweep', 'Slagtanden'), icon: 'M8 4c0 8 2 12 4 12s4-4 4-12 M5 20h14',
      desc: T('Sweep your tusks: everything close around you is thrown back and dazed for 1 s, even bigger animals.', 'Zwaai met je slagtanden: alles vlak om je heen wordt weggeslingerd en is 1 s versuft, ook grotere dieren.'),
      talent: T('Thick blubber: at home in the snow and in the sea.', 'Dik vet: thuis in de sneeuw en in de zee.') },
    { key: 'sniff', cd: 12, dur: 6, name: T('Keen nose', 'Fijne neus'), icon: 'M12 3c-4 6-4 10 0 14 M8 19a2 2 0 1 0 0.1 0 M16 19a2 2 0 1 0 0.1 0 M6 9h3 M15 9h3',
      desc: T('For 6 s you smell everything: hidden, burrowed and diving creatures show up, and nothing can hide from you.', '6 s ruik je alles: verstopte, ingegraven en duikende beestjes worden zichtbaar, en niets kan zich voor je verbergen.'),
      talent: T('Big paws: bites from further away.', 'Grote klauwen: bijt van verder weg.') },
    // the sand
    { key: 'dart', cd: 4, dur: 0, name: T('Tail dart', 'Gifpijl'), icon: 'M4 20L18 6 M14 5h5v5 M6 14l4 4',
      desc: T('Flick a venom dart ahead of you: the first creature it hits is dazed for 2 s, up to three steps bigger.', 'Schiet een gifpijl voor je uit: het eerste beestje dat hij raakt is 2 s versuft, tot drie stappen groter.'),
      talent: T('Hard shell: spikes, bad taste, stings and venom don\'t bother it.', 'Hard pantser: stekels, vieze smaak, angels en gif deren hem niet.') },
    { key: 'dig', cd: 9, dur: 1.2, name: T('Dig for food', 'Graven naar eten'), icon: 'M4 20h16 M7 20l3-8h4l3 8 M12 4v6 M9 7l3 3 3-3',
      desc: T('Stop and dig for 1.2 s: juicy grubs pop up around you.', 'Sta stil en graaf 1,2 s: er komen sappige larven om je heen boven.'),
      talent: T('Lookout: spots hunters from much further away.', 'Uitkijkpost: ziet jagers al van veel verder aankomen.') },
    { key: 'soar', cd: 10, dur: 5, name: T('Soar', 'Zweven'), icon: 'M2 12c3-3 6-3 10 0 4-3 7-3 10 0 M12 12v5',
      desc: T('Take off and soar for 5 s: fast, high and untouchable. You can\'t eat in the air.', 'Stijg op en zweef 5 s: snel, hoog en onaantastbaar. In de lucht kun je niet eten.'),
      talent: T('Scavenger: gets a share when something is eaten near it.', 'Aaseter: krijgt een deel als er vlakbij iets wordt opgegeten.') },
    { key: 'spit', cd: 5, dur: 0, name: T('Spit', 'Spugen'), icon: 'M4 12h6 M14 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0 M10 9l2 3-2 3',
      desc: T('Spit far ahead: whatever it hits is knocked back and dazed for 1.5 s, however big.', 'Spuug ver vooruit: wat je raakt wordt teruggeduwd en is 1,5 s versuft, hoe groot ook.'),
      talent: T('Never thirsty: gets hungry more slowly.', 'Nooit dorst: krijgt minder snel honger.') },
  ];
  const HIDE_MAX = MOUSE; // the insects, the spider and the mouse can hide in tall grass
  const PREY_XP = TIER_XP.map((_, k) => Math.round(7 * (k + 1) ** 1.35)); // what a creature of tier k is worth
  const PLANT = [ // seed, berry, mushroom, golden berry, a grub that was dug up
    { xp: 3, food: 5, w: 0.6 },
    { xp: 6, food: 8, w: 0.32 },
    { xp: 14, food: 15, w: 0.08 },
    { xp: 60, food: 40, w: 0 },
    { xp: 12, food: 14, w: 0 },
    { xp: 0, food: 8, w: 0 }, // meat, left behind where a creature was eaten (its xp is on the piece itself)
  ];
  const GOLD = 3, GRUB = 4, MEAT = 5, GOLD_EVERY = 40;
  const WEIGHTS = [10, 10, 9, 9, 8, 8, 7, 6, 5, 5, 4, 3, 3, 2, 2, 1]; // the computer creatures at the start, per tier
  const RESPAWN = [10, 9, 9, 8, 7, 6, 5, 4, 3, 2.5, 2, 1.5, 1, 0.8, 0.5, 0.3]; // new creatures are mostly small
  const DIFF = {
    easy: { react: 0.6, sight: 0.7, spd: 0.84, hunt: 0.55, dash: 0, tire: 2, pow: 0.25 },
    normal: { react: 0.34, sight: 1, spd: 0.91, hunt: 0.85, dash: 0.25, tire: 3, pow: 0.55 },
    hard: { react: 0.22, sight: 1.1, spd: 0.94, hunt: 1, dash: 0.5, tire: 4, pow: 0.75 },
  };
  const NAMES = ['Pip', 'Mossy', 'Bramble', 'Clover', 'Nibbles', 'Hazel', 'Pebble', 'Thistle', 'Sprout', 'Juniper', 'Fern',
    'Acorn', 'Willow', 'Biscuit', 'Maple', 'Rusty', 'Poppy', 'Sorrel', 'Bean', 'Twig', 'Nettle', 'Daisy', 'Hopper', 'Crumb',
    'Basil', 'Tansy', 'Burdock', 'Nutmeg', 'Rowan', 'Quill', 'Moss', 'Saffron', 'Bilbo', 'Truffle', 'Dewdrop', 'Gizmo',
    'Pickle', 'Waffles', 'Olive', 'Ziggy', 'Ripple', 'Scout', 'Mango', 'Tumble', 'Sesame', 'Puddle', 'Wren', 'Echo'];
  const GRID = 140;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const mmss = (s) => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const fmt = (n) => Math.round(n).toLocaleString(App.locale);
  /** 'a frog', 'an owl' (the English texts only: the Dutch ones say 'een'). */
  const aName = (k) => (/^[aeiou]/i.test(SP[k].name) ? 'an ' : 'a ') + SP[k].name.toLowerCase();
  const low = (k) => SP[k].name.toLowerCase();
  const bits = (n) => { let c = 0; while (n) { c += n & 1; n >>= 1; } return c; };

  /* ======================================================================================================
     The world: the whole simulation, without any DOM.
     o: { seed, size, diff, start (tier), tune(key) → number (crowd, plants, speed, hunger, dash, pcd), golden }
     W.step(dt, input) with input { dx, dy (−1..1), dash, power (true once when pressed) }; W.ev collects events.
     ====================================================================================================== */
  function World(o) {
    const WS = o.size || 4200, D = DIFF[o.diff] || DIFF.normal;
    const tune = (k, d) => { const v = o.tune ? o.tune(k) : null; return typeof v === 'number' && Number.isFinite(v) ? v : d; };
    const rs = App.makeRng((o.seed >>> 0) || 1);
    const wr = App.makeRng(rs.int(2 ** 30)); // the garden and the plants
    const ar = App.makeRng(rs.int(2 ** 30)); // the creatures
    const W = {
      size: WS, diff: o.diff || 'normal', time: 0, ponds: [], grass: [], tufts: [], plants: [], webs: [], all: [], me: null,
      ev: [], over: false, eatenBy: null, energy: 100, starve: 0, grace: 2.5, golden: null, nextGold: GOLD_EVERY * 0.5,
      kills: 0, peak: 0, start: 0, powers: 0, tongue: 0, swoop: 0, roar: 0, pounce: 0, saves: 0, shrinks: 0,
      clouds: [], shots: [], comfort: 100, pick: null, pickT: 0, been: 0, homes: 0,
      lives: Math.max(1, o.lives | 0), deaths: 0, down: 0, nips: 0, kos: 0, topXp: 0,
    };
    const emit = (k, d) => { W.ev.push(Object.assign({ k }, d)); if (W.ev.length > 400) W.ev.splice(0, 200); };
    const R = (c) => SP[c.k].r;
    /* The four habitats: the sea along the left, the snow along the top, the desert along the bottom, the garden in
       the middle. The borders wave a little. */
    const SEA = WS * 0.22, SNOW = WS * 0.22, SAND = WS * 0.78;
    const wob = (v, k) => Math.sin(v * 0.004 + k) * 60 + Math.sin(v * 0.011 + k * 2) * 25;
    const seaEdge = (y) => SEA + wob(y, 1), snowEdge = (x) => SNOW + wob(x, 2), sandEdge = (x) => SAND + wob(x, 3);
    function biome(x, y) {
      if (x < seaEdge(y)) return 'sea';
      if (y < snowEdge(x)) return 'snow';
      if (y > sandEdge(x)) return 'sand';
      return 'land';
    }
    Object.assign(W, { biome, seaEdge, snowEdge, sandEdge });
    /** A spot in habitat b, found by trying random spots. */
    function spotIn(b, rng, avoid) {
      let x = 0, y = 0;
      for (let k = 0; k < 40; k++) {
        x = 60 + rng.next() * (WS - 120); y = 60 + rng.next() * (WS - 120);
        if (biome(x, y) === b && !inPond(x, y) && (!avoid || avoid(x, y))) break;
      }
      return [x, y];
    }
    /** Is c at home where it is? (In the air nobody minds.) */
    const atHome = (c) => { const b = biome(c.x, c.y); return c.air > 0 || SP[c.k].home.includes(b) || (b === 'sea' && FLIERS.includes(c.k)); }; // fliers cross the water
    const inPond = (x, y) => W.ponds.some((p) => (x - p.x) ** 2 + (y - p.y) ** 2 < (p.r * 0.95) ** 2);
    const inGrass = (x, y) => W.grass.some((p) => (x - p.x) ** 2 + (y - p.y) ** 2 < p.r * p.r);
    const inWeb = (c) => W.webs.some((w) => w.fly <= 0 && (c.x - w.x) ** 2 + (c.y - w.y) ** 2 < w.r * w.r);
    W.inPond = inPond; W.inGrass = inGrass; W.R = R;

    /* ---------- the garden ---------- */
    const area = (WS / 2600) ** 2;
    const nPonds = Math.max(1, Math.round(1.8 * area));
    for (let i = 0; i < nPonds * 8 && W.ponds.length < nPonds; i++) {
      const r = 130 + wr.next() * 150, x = r + 60 + wr.next() * (WS - 2 * r - 120), y = r + 60 + wr.next() * (WS - 2 * r - 120);
      if (W.ponds.some((p) => Math.hypot(p.x - x, p.y - y) < p.r + r + 120)) continue;
      if (biome(x - r - 60, y) !== 'land' || biome(x, y - r - 60) !== 'land' || biome(x, y + r + 60) !== 'land') continue;
      W.ponds.push({ x, y, r, blob: Array.from({ length: 12 }, () => 0.9 + wr.next() * 0.16), lily: Array.from({ length: 3 }, () => [wr.next() * TAU, 0.3 + wr.next() * 0.5, wr.next() * TAU]) });
    }
    const nGrass = Math.max(2, Math.round(5.5 * area));
    for (let i = 0; i < nGrass * 8 && W.grass.length < nGrass; i++) {
      const r = 90 + wr.next() * 90, x = r + wr.next() * (WS - 2 * r), y = r + wr.next() * (WS - 2 * r);
      if (W.ponds.some((p) => Math.hypot(p.x - x, p.y - y) < p.r + r)) continue;
      if (W.grass.some((p) => Math.hypot(p.x - x, p.y - y) < p.r + r + 40)) continue;
      if (biome(x - r, y) !== 'land' || biome(x, y - r) !== 'land' || biome(x, y + r) !== 'land') continue;
      const blades = [];
      for (let k = 0, n = Math.round((r * r) / 260); k < n; k++) {
        const a = wr.next() * TAU, d = Math.sqrt(wr.next()) * r * 0.95;
        blades.push([x + Math.cos(a) * d, y + Math.sin(a) * d, (wr.next() - 0.5) * 8, 8 + wr.next() * 8]);
      }
      W.grass.push({ x, y, r, blades });
    }
    for (let i = 0, n = Math.round(500 * area); i < n; i++) { const x = wr.next() * WS, y = wr.next() * WS; W.tufts.push([x, y, wr.next(), biome(x, y)]); }

    /* ---------- plants, in a grid so finding and eating them is cheap ---------- */
    const cols = Math.ceil(WS / GRID);
    const cells = Array.from({ length: cols * cols }, () => []);
    const cellOf = (x, y) => clamp((x / GRID) | 0, 0, cols - 1) + clamp((y / GRID) | 0, 0, cols - 1) * cols;
    function placePlant(p, kind) {
      for (let k = 0; k < 10; k++) {
        p.x = 20 + wr.next() * (WS - 40); p.y = 20 + wr.next() * (WS - 40);
        if (!inPond(p.x, p.y)) break;
      }
      if (kind == null) { const u = wr.next(); p.k = u < PLANT[0].w ? 0 : u < PLANT[0].w + PLANT[1].w ? 1 : 2; } else p.k = kind;
      p.alive = true; p.re = 0; p.born = W.time;
      p.c = cellOf(p.x, p.y);
      cells[p.c].push(p);
    }
    function movePlant(p, x, y) {
      const c = cellOf(x, y);
      p.x = x; p.y = y;
      if (c !== p.c) { const a = cells[p.c], k = a.indexOf(p); if (k >= 0) a.splice(k, 1); p.c = c; cells[c].push(p); }
    }
    function removePlant(p) {
      p.alive = false; p.re = 6 + wr.next() * 8;
      const a = cells[p.c], k = a.indexOf(p);
      if (k >= 0) a.splice(k, 1);
      if (p === W.golden) W.golden = null;
      if (p.temp) { const i = W.plants.indexOf(p); if (i >= 0) W.plants.splice(i, 1); } // a grub or meat doesn't grow back
    }
    /** Food of kind k at (x, y) that doesn't grow back: it is gone once eaten, or after `life` seconds. */
    function addTemp(x, y, k, xp, life) {
      const p = { x: clamp(x, 20, WS - 20), y: clamp(y, 20, WS - 20), k, xp, alive: true, re: 0, born: W.time, temp: true, life };
      p.c = cellOf(p.x, p.y); cells[p.c].push(p); W.plants.push(p);
    }
    /** A grub dug up at (x, y). */
    const addGrub = (x, y) => addTemp(x, y, GRUB, null, 20);
    /** Pieces of meat around creature c, which was just eaten or knocked out (by `by`, who stands right there). */
    function dropMeat(c, by) {
      const n = 2 + Math.floor(c.t / 3), xp = Math.max(2, Math.round((PREY_XP[c.t] * 0.4) / n)), d0 = by ? R(by) + 16 : R(c) * 0.6;
      for (let i = 0; i < n; i++) { const a = ar.next() * TAU, d = d0 + ar.next() * 50; addTemp(c.x + Math.cos(a) * d, c.y + Math.sin(a) * d, MEAT, xp, 25); }
    }
    for (let i = 0, n = Math.round(420 * area * tune('plants', 1)); i < n; i++) { const p = {}; placePlant(p); p.born = -9; W.plants.push(p); }
    /** Calls fn for every plant in the grid cells around (x, y). */
    W.plantsNear = (x, y, rad, fn) => {
      const x0 = clamp(((x - rad) / GRID) | 0, 0, cols - 1), x1 = clamp(((x + rad) / GRID) | 0, 0, cols - 1);
      const y0 = clamp(((y - rad) / GRID) | 0, 0, cols - 1), y1 = clamp(((y + rad) / GRID) | 0, 0, cols - 1);
      for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const a = cells[i + j * cols]; for (let q = a.length - 1; q >= 0; q--) fn(a[q]); }
    };

    /* ---------- creatures ---------- */
    const pickFrom = (w) => { const sum = w.reduce((a, b) => a + b, 0); let u = ar.next() * sum; for (let k = 0; k < w.length; k++) { u -= w[k]; if (u < 0) return k; } return 0; };
    const names = NAMES.slice();
    for (let i = names.length - 1; i > 0; i--) { const j = ar.int(i + 1); [names[i], names[j]] = [names[j], names[i]]; }
    let nameN = 0;
    /** A fresh creature of species k. */
    function fresh(c, k) {
      const t = SP[k].t;
      Object.assign(c, {
        k, t, xp: TIER_XP[t], vx: 0, vy: 0, a: ar.next() * TAU, alive: true, dash: 0, cd: 0, pcd: 0, walk: ar.next() * 10,
        scent: 0, yuck: 0, shell: 0, camo: 0, spikes: 0, air: 0, stun: 0, bump: 0, tail: 0, tongue: null, born: W.time, hp: 100, hurt: 0, nip: 0,
        burrow: 0, sting: 0, strike: 0, charge: 0, pounce: null, frenzy: 0, slide: 0, dance: 0, sniff: 0, dig: 0, tun: null,
        think: ar.next() * 0.4, goal: null, mode: 'wander', wa: ar.next() * TAU, chase: 0, bored: 0, run: 0, tired: 0,
      });
      if (!c.me && t < TOP) c.xp += Math.floor(ar.next() * (TIER_XP[t + 1] - TIER_XP[t]) * 0.4);
      return c;
    }
    const BYTIER = TIER_XP.map((_, t) => SP.map((s, k) => k).filter((k) => SP[k].t === t));
    const me = fresh({ me: true, name: T('You', 'Jij') }, clamp(o.start | 0, 0, SP.length - 1));
    [me.x, me.y] = spotIn('land', wr, (x, y) => x > SEA + 300 && y > SNOW + 300 && y < SAND - 300);
    W.me = me; W.start = W.peak = me.t; W.peakK = me.k; W.topXp = me.xp;
    W.all.push(me);
    const note = (c) => { if (c.me) { W.been |= 2 ** c.k; for (const b of SP[c.k].home) W.homes |= { land: 1, sea: 2, snow: 4, sand: 8 }[b]; } };
    note(me);
    function spawn(c, far, weights) {
      let t = pickFrom(weights);
      while (t > 0 && W.all.filter((x) => x.alive && !x.me && x.t === t).length >= CAP[t]) t--; // keep the pyramid
      fresh(c, BYTIER[t][ar.int(BYTIER[t].length)]);
      const home = SP[c.k].home[0];
      [c.x, c.y] = spotIn(home, ar, (x, y) => Math.hypot(x - me.x, y - me.y) > far + R(c) * 4);
      c.name = names[nameN++ % names.length];
      return c;
    }
    const crowd = clamp(tune('crowd', 90) | 0, 0, 200), wsum = WEIGHTS.reduce((a, b) => a + b, 0);
    const CAP = WEIGHTS.map((w) => Math.ceil((crowd * w * 1.4) / wsum) + 1);
    for (let i = 0, n = crowd; i < n; i++) { const c = spawn({ me: false }, 450, WEIGHTS); c.born = -9; W.all.push(c); }

    /** Can v not see c? Small creatures in tall grass and a lizard in camouflage are hidden; owls see into the grass. */
    const inCloud = (c) => W.clouds.some((q) => (c.x - q.x) ** 2 + (c.y - q.y) ** 2 < q.r * q.r);
    function hiddenFrom(c, v) {
      if (c.air > 0) return false;
      if (v && v.sniff > 0) return false; // a keen nose finds everything
      if (c.camo > 0 || c.burrow > 0) return true;
      const sees = v && SEERS.includes(v.k);
      if (!sees && inCloud(c)) return true;
      if (c.k === STOAT && biome(c.x, c.y) === 'snow' && Math.hypot(c.vx, c.vy) < 25) return true;
      return c.t <= HIDE_MAX && !sees && inGrass(c.x, c.y);
    }
    W.hiddenFrom = hiddenFrom;
    W.hidden = (c) => hiddenFrom(c, null);

    /* ---------- growing ---------- */
    /** Which species of tier t creature c becomes: one at home where it is, else a garden animal. */
    function pickFor(c, opts) {
      const b = biome(c.x, c.y), fit = opts.filter((k) => SP[k].home.includes(b)), pool = fit.length ? fit : opts.filter((k) => SP[k].home[0] === 'land');
      const list = pool.length ? pool : opts;
      return list[ar.int(list.length)];
    }
    /** c turns into species k: whatever power of the old animal was still going stops. */
    function turnInto(c, k) {
      c.k = k; c.t = SP[k].t;
      for (const f of ['scent', 'yuck', 'shell', 'camo', 'spikes', 'air', 'burrow', 'sting', 'strike', 'charge', 'frenzy', 'slide', 'dance', 'sniff', 'dig', 'tail']) c[f] = 0;
      c.tun = null; c.tongue = null; c.pounce = null; c.pcd = Math.min(c.pcd, 1); c.hp = 100; c.hurt = 0;
    }
    function become(c, k) {
      turnInto(c, k);
      if (c.me) { if (c.t >= W.peak) { W.peak = c.t; W.peakK = k; } W.energy = 100; W.comfort = 100; W.grace = Math.max(W.grace, 1); W.starve = 0; note(c); }
      emit('evolve', { c });
    }
    const auto = o.autoPick !== false;
    function gain(c, xp, food) {
      c.xp += c.me ? xp : xp * 0.6;
      if (c.me) { W.energy = Math.min(100, W.energy + food); W.topXp = Math.max(W.topXp, c.xp); }
      while (c.t < TOP && c.xp >= TIER_XP[c.t + 1]) {
        // the computer creatures keep the garden a pyramid: a step up only while that step isn't crowded
        if (!c.me && W.all.filter((x) => x.alive && !x.me && x.t === c.t + 1).length >= CAP[c.t + 1]) { c.xp = TIER_XP[c.t + 1] - 1; break; }
        const opts = BYTIER[c.t + 1];
        if (c.me && !auto && opts.length > 1) { // you choose what you become
          if (!W.pick) { W.pick = opts.slice(); W.pickT = 12; emit('choose', { opts: W.pick }); }
          break;
        }
        become(c, opts.length > 1 ? pickFor(c, opts) : opts[0]);
      }
    }
    /** Become species k (one of W.pick). */
    W.choose = (k) => {
      if (!W.pick || !W.pick.includes(k) || W.over) return false;
      W.pick = null; become(me, k); gain(me, 0, 0);
      return true;
    };
    W.gain = (xp) => gain(me, xp, 0);

    /* ---------- eating ---------- */
    /** Dazes c for s seconds, unless it is charging. */
    function daze(c, s) { if (c.charge <= 0) c.stun = Math.max(c.stun, s); }
    function knock(c, from, f) {
      if (c.charge > 0) return;
      const dx = c.x - from.x, dy = c.y - from.y, d = Math.hypot(dx, dy) || 1;
      c.vx = (dx / d) * f; c.vy = (dy / d) * f;
      c.x = clamp(c.x + (dx / d) * 6, R(c), WS - R(c)); c.y = clamp(c.y + (dy / d) * 6, R(c), WS - R(c));
    }
    function eatPlant(c, p) {
      if (!p.alive) return;
      removePlant(p);
      let xp = p.xp != null ? p.xp : PLANT[p.k].xp;
      if (PLANT_LOVERS.includes(c.k) && p.k !== GOLD && p.k !== MEAT) xp = Math.round(xp * 1.5);
      gain(c, xp, PLANT[p.k].food);
      emit('plant', { c, x: p.x, y: p.y, xp, kind: p.k });
    }
    /** big bites small (how: bite, tongue, swoop). The small one's defences go first. Returns true when it was eaten. */
    function bite(big, small, how) {
      if (!big.alive || !small.alive || big.t <= small.t) return false;
      if (small.air > 0 || small.burrow > 0 || big.burrow > 0) return false; // in the air or under the ground
      if (small.me && (W.grace > 0 || W.over)) return false;
      if (big.me && W.over) return false;
      const thick = THICK.includes(big.k); // spikes, bad taste, stings and venom don't work on a badger or a scorpion
      if (small.shell > 0) { big.bump = 0.6; daze(big, 0.35); knock(big, small, 260); emit('bounce', { big, small }); return false; }
      if (!thick && (small.sting > 0 || small.strike > 0)) {
        const k = small.sting > 0 ? 'sting' : 'venom';
        big.bump = 1; daze(big, k === 'sting' ? 2 : 1.5); knock(big, small, 300);
        if (small.me) W.saves++;
        emit(k, { big, small });
        return false;
      }
      if (small.spikes > 0 && !thick) {
        big.bump = 1; daze(big, 2); knock(big, small, 380);
        if (big.me) big.xp = Math.max(TIER_XP[big.t], big.xp - Math.round((TIER_XP[big.t] - TIER_XP[big.t - 1]) * 0.08));
        if (small.me) W.saves++;
        emit('prick', { big, small });
        return false;
      }
      if (small.yuck > 0 && !thick) {
        small.yuck = 0; big.bump = 1; daze(big, 1.6); knock(small, big, 320); small.dash = 0.4;
        if (small.me) W.saves++;
        emit('spit', { big, small });
        return false;
      }
      if (small.k === LIZARD && small.tail <= 0) {
        small.tail = 25; small.dash = 0.9; big.bump = 0.8; daze(big, 0.7); knock(small, big, 300);
        gain(big, Math.round(PREY_XP[LIZARD] * 0.15), 8);
        if (small.me) W.saves++;
        emit('tail', { big, small });
        return false;
      }
      if (how === 'bite' && big.t - small.t === 1 && small.hp > 50) { // only one step bigger: the first bite wounds
        small.hp -= 55; small.hurt = 3; big.bump = 0.45; knock(small, big, 260);
        if (small.charge <= 0) small.dash = Math.max(small.dash, 0.3);
        emit('wound', { big, small });
        return false;
      }
      small.alive = false;
      small.re = 2.5 + ar.next() * 3;
      dropMeat(small, big);
      gain(big, PREY_XP[small.t], 25 + 5 * small.t);
      if (big.me) { W.kills++; if (how === 'tongue') W.tongue++; if (how === 'pounce') W.pounce++; }
      else if (big.goal === small) { big.goal = null; big.mode = 'wander'; }
      emit('eat', { big, small, how });
      if (small.me) {
        W.deaths++; W.eatenBy = big; W.pick = null;
        if (W.deaths >= W.lives) { W.over = true; emit('end', { by: big }); }
        else { W.down = 2; emit('down', { by: big, left: W.lives - W.deaths }); }
      }
      // a vulture nearby gets a share
      for (const v of W.all) {
        if (v.k !== VULTURE || !v.alive || v === big || v === small || Math.hypot(v.x - small.x, v.y - small.y) > 320) continue;
        gain(v, Math.round(PREY_XP[small.t] * 0.25), 10);
        if (v.me) emit('carrion', { c: v, xp: Math.round(PREY_XP[small.t] * 0.25) });
      }
      return true;
    }
    W.bite = bite;
    /** Is s behind b, at its tail? */
    const behind = (b, s) => Math.cos(Math.atan2(s.y - b.y, s.x - b.x) - b.a) < -0.3;
    /** s (you) bites the tail of b, one or two steps bigger: it hurts, and at no health left b is knocked out. */
    function nip(s, b) {
      const dmg = b.t - s.t === 1 ? 25 : 15;
      b.hp -= dmg; b.hurt = 3; s.nip = 0.6; daze(b, 0.3); knock(s, b, 280);
      if (!b.me) { b.goal = s; b.mode = 'chase'; b.chase = 0; b.bored = 0; b.think = 0.4; } // and now it is angry
      W.nips++;
      emit('nip', { c: s, x: b, dmg });
      if (b.hp > 0) return;
      b.alive = false; b.re = 2.5 + ar.next() * 3;
      const xp = Math.round(PREY_XP[b.t] * 0.5);
      gain(s, xp, 30); dropMeat(b, null);
      if (s.me) { W.kills++; W.kos++; }
      emit('ko', { c: s, x: b, xp });
    }
    W.nip = nip;
    /** Eaten with lives left: back as a smaller animal (half your step), at a quiet spot of its habitat. */
    function respawn() {
      const t = Math.floor(me.t / 2), k = pickFor(me, BYTIER[t]);
      turnInto(me, k);
      const foes = W.all.filter((x) => x.alive && !x.me && x.t > t);
      const home = SP[k].home[0];
      [me.x, me.y] = spotIn(home, ar, (x, y) => foes.every((f) => Math.hypot(f.x - x, f.y - y) > 500));
      if (biome(me.x, me.y) !== home) [me.x, me.y] = spotIn(home, ar, (x, y) => foes.every((f) => Math.hypot(f.x - x, f.y - y) > 250));
      if (biome(me.x, me.y) !== home) [me.x, me.y] = spotIn(home, ar); // a crowded garden: at least at home
      Object.assign(me, { alive: true, xp: TIER_XP[t], stun: 0, vx: 0, vy: 0, dash: 0, cd: 0, bump: 0, nip: 0 });
      W.energy = 100; W.comfort = 100; W.starve = 0; W.grace = 3; W.down = 0; note(me);
      emit('respawn', { c: me });
    }
    W.respawn = respawn;

    /* ---------- powers ---------- */
    function power(c) {
      if (!c.alive || c.pcd > 0 || c.stun > 0 || c.air > 0 || c.burrow > 0 || c.dig > 0 || W.over) return false;
      const P = POW[c.k];
      c.pcd = P.cd * (c.me ? tune('pcd', 1) : 1.25);
      switch (P.key) {
        case 'scent': c.scent = P.dur; break;
        case 'yuck': c.yuck = P.dur; break;
        case 'shell': c.shell = P.dur; break;
        case 'camo': c.camo = P.dur; for (const x of W.all) if (x.goal === c) { x.goal = null; x.mode = 'wander'; } break;
        case 'spikes': c.spikes = P.dur; break;
        case 'swoop': case 'leap': c.air = P.dur; c.dash = 0; break;
        case 'burrow': c.burrow = P.dur; c.dash = 0; for (const x of W.all) if (x.goal === c) { x.goal = null; x.mode = 'wander'; } break;
        case 'sting': c.sting = P.dur; break;
        case 'strike': c.strike = P.dur; break;
        case 'charge': c.charge = P.dur; c.stun = 0; break;
        case 'pounce': pounce(c); break;
        case 'flick': { // shoot backwards
          const d = R(c) * 4.5;
          c.x = clamp(c.x - Math.cos(c.a) * d, R(c), WS - R(c)); c.y = clamp(c.y - Math.sin(c.a) * d, R(c), WS - R(c));
          c.air = P.dur; c.vx = c.vy = 0;
          break;
        }
        case 'pinch': {
          const t = nearestAhead(c, R(c) * 2.6, 0.3, (x) => x.t <= c.t + 1);
          if (t) { if (t.t < c.t) bite(c, t, 'pinch'); else { daze(t, 2); emit('pinch', { c, x: t }); } }
          break;
        }
        case 'ink': W.clouds.push({ x: c.x, y: c.y, r: 120, life: P.dur, max: P.dur, by: c }); if (W.clouds.length > 10) W.clouds.shift(); drop(c); break;
        case 'dive': c.burrow = P.dur; c.dash = 0; drop(c); break;
        case 'frenzy': c.frenzy = P.dur; break;
        case 'breach': c.air = P.dur; c.dash = 0; break;
        case 'tunnel': {
          const d = R(c) * 6;
          c.tun = { x: clamp(c.x + Math.cos(c.a) * d, R(c), WS - R(c)), y: clamp(c.y + Math.sin(c.a) * d, R(c), WS - R(c)) };
          c.burrow = P.dur; drop(c);
          break;
        }
        case 'slide': c.slide = P.dur; break;
        case 'dance': c.dance = P.dur; break;
        case 'sniff': c.sniff = P.dur; break;
        case 'dig': c.dig = P.dur; c.vx = c.vy = 0; break;
        case 'soar': c.air = P.dur; c.dash = 0; break;
        case 'tusk': {
          const reach = R(c) * 3.2;
          let n = 0;
          for (const x of W.all) {
            if (x === c || !x.alive || x.air > 0 || x.burrow > 0 || (x.me && W.grace > 0)) continue;
            if (Math.hypot(x.x - c.x, x.y - c.y) > reach + R(x)) continue;
            knock(x, c, 460); daze(x, 1); n++;
          }
          emit('tusk', { c, n, reach });
          break;
        }
        case 'dart': case 'spit': {
          const dart = P.key === 'dart', v = dart ? 560 : 620;
          W.shots.push({ k: P.key, by: c, x: c.x + Math.cos(c.a) * R(c), y: c.y + Math.sin(c.a) * R(c), vx: Math.cos(c.a) * v, vy: Math.sin(c.a) * v, life: dart ? 0.5 : 0.6 });
          break;
        }
        case 'screech': case 'roar': {
          // the bat dazes what is close, up to two steps bigger; the bear everything smaller in a wide circle
          const bat = P.key === 'screech', reach = bat ? R(c) * 5 : 320, len = bat ? 1.8 : 1.6;
          let n = 0;
          for (const x of W.all) {
            if (x === c || !x.alive || x.air > 0 || x.burrow > 0 || x.t === c.t || (bat ? x.t > c.t + 2 : x.t > c.t)) continue;
            if (Math.hypot(x.x - c.x, x.y - c.y) > reach + R(x)) continue;
            if (x.me && W.grace > 0) continue;
            daze(x, len); n++;
            if (x.goal === c && !x.me) { x.goal = null; x.mode = 'wander'; }
          }
          if (c.me && !bat) W.roar = Math.max(W.roar, n);
          emit(P.key, { c, n, reach });
          break;
        }
        case 'web': {
          // ahead of you, or (for a creature on the run) right where it stands
          const d = !c.me && c.mode === 'flee' ? -20 : 120 + R(c) * 2;
          const tx = clamp(c.x + Math.cos(c.a) * d, 30, WS - 30), ty = clamp(c.y + Math.sin(c.a) * d, 30, WS - 30);
          W.webs.push({ x: c.x, y: c.y, sx: c.x, sy: c.y, tx, ty, fly: 0.3, life: P.dur, r: 62, by: c });
          if (W.webs.length > 14) W.webs.shift();
          break;
        }
        case 'tongue': lash(c); break;
      }
      if (c.me) W.powers |= 2 ** c.k;
      emit('power', { c, key: P.key });
      return true;
    }
    W.power = power;
    function lash(c) {
      const r = R(c), len = r * 4.6, ax = Math.cos(c.a), ay = Math.sin(c.a);
      const mx = c.x + ax * r * 0.7, my = c.y + ay * r * 0.7;
      let hit = null, at = len;
      for (const x of W.all) {
        if (x === c || !x.alive || x.t >= c.t || x.air > 0) continue;
        const along = (x.x - mx) * ax + (x.y - my) * ay;
        if (along < -R(x) || along > at) continue;
        if (Math.abs((x.x - mx) * ay - (x.y - my) * ax) < R(x) + 7) { hit = x; at = Math.max(0, along); }
      }
      W.plantsNear(mx + (ax * len) / 2, my + (ay * len) / 2, len / 2 + 10, (p) => {
        const along = (p.x - mx) * ax + (p.y - my) * ay;
        if (along < 0 || along > at) return;
        if (Math.abs((p.x - mx) * ay - (p.y - my) * ax) < 9) { hit = p; at = along; }
      });
      c.tongue = { t: 0.28, len: hit ? at + 4 : len };
      if (!hit) return;
      if (hit.t != null) bite(c, hit, 'tongue');
      else eatPlant(c, hit);
    }
    /** Hunters after c lose it. */
    function drop(c) { for (const x of W.all) if (x.goal === c && !x.me) { x.goal = null; x.mode = 'wander'; } }
    /** The nearest creature in front of c within reach (cos: how wide the cone is) that passes ok. */
    function nearestAhead(c, reach, cos, ok) {
      let best = null, bd = Infinity;
      for (const x of W.all) {
        if (x === c || !x.alive || x.air > 0 || x.burrow > 0 || (x.me && W.grace > 0) || !ok(x)) continue;
        const dx = x.x - c.x, dy = x.y - c.y, d = Math.hypot(dx, dy);
        if (d < 1 || d > reach + R(x) || Math.cos(Math.atan2(dy, dx) - c.a) < cos) continue;
        if (d < bd) { bd = d; best = x; }
      }
      return best;
    }
    /** The fox: jump onto the nearest prey ahead within reach and bite it, or leap forward. */
    function pounce(c) {
      const r = R(c), reach = r * 7;
      let best = null, bd = Infinity;
      for (const x of W.all) {
        if (x === c || !x.alive || x.t >= c.t || x.air > 0 || x.burrow > 0 || hiddenFrom(x, c)) continue;
        if (x.me && W.grace > 0) continue;
        const dx = x.x - c.x, dy = x.y - c.y, d = Math.hypot(dx, dy);
        if (d < 1 || d > reach + R(x) || Math.cos(Math.atan2(dy, dx) - c.a) < 0.45) continue;
        if (d < bd) { bd = d; best = x; }
      }
      const fx = c.x, fy = c.y;
      if (best) { const k = Math.max(0, bd - r * 0.6) / bd; c.a = Math.atan2(best.y - fy, best.x - fx); c.x += (best.x - fx) * k; c.y += (best.y - fy) * k; }
      else { c.x += Math.cos(c.a) * r * 3.5; c.y += Math.sin(c.a) * r * 3.5; }
      c.x = clamp(c.x, r, WS - r); c.y = clamp(c.y, r, WS - r);
      c.pounce = { t: 0.3, fx, fy };
      emit('pounce', { c, fx, fy, hit: !!best });
      if (best) bite(c, best, 'pounce');
    }
    function land(c) {
      if (c.k !== OWL && c.k !== ORCA) { emit('land', { c, n: 0 }); return; } // the others just land
      const orca = c.k === ORCA, reach = R(c) * (orca ? 2 : 1.8);
      let n = 0;
      for (const x of W.all) {
        if (x === c || !x.alive) continue;
        const d = Math.hypot(x.x - c.x, x.y - c.y);
        if (x.t < c.t && d < reach + R(x) && bite(c, x, 'swoop')) n++;
        else if (orca && x.alive && d < reach * 1.6 + R(x)) daze(x, 1.2); // the splash
      }
      W.plantsNear(c.x, c.y, reach, (p) => { if (Math.hypot(p.x - c.x, p.y - c.y) < reach) eatPlant(c, p); });
      if (c.me) W.swoop = Math.max(W.swoop, n);
      emit('land', { c, n, splash: orca });
    }

    /* ---------- the creatures' minds ---------- */
    function think(c) {
      const r = R(c), sight = (240 + r * 6) * D.sight * (c.k === MEERKAT ? 1.4 : 1);
      const homes = SP[c.k].home;
      let threat = null, td = Infinity, prey = null, pd = Infinity, pdist = Infinity, lure = null;
      for (const x of W.all) {
        if (x === c || !x.alive) continue;
        const d = Math.hypot(x.x - c.x, x.y - c.y);
        if (d > sight) continue;
        if (x.dance > 0 && x.t > c.t && d < 300) { lure = x; break; } // the stoat's dance: you can't look away
        if (x.t > c.t) { if (x.stun <= 0 && x.burrow <= 0 && x.dig <= 0 && !hiddenFrom(x, c) && d < td) { td = d; threat = x; } }
        else if (x.t < c.t) {
          if (hiddenFrom(x, c) && d > r + 26) continue;
          if (!homes.includes(biome(x.x, x.y)) && d > r + 60) continue; // nobody hunts far from home
          if (x.me && W.grace > 0) continue;
          if (x.shell > 0 || x.spikes > 0 || x.air > 0 || x.burrow > 0 || x.sting > 0) continue; // nobody bites armour
          if (x.t < c.t - 4 && d > r + 40) continue; // big hunters don't bother with crumbs, unless right under their nose
          const w = d / (1 + x.t * 0.25);
          if (w < pd) { pd = w; pdist = d; prey = x; }
        }
      }
      c.goal = null;
      if (lure) { c.mode = 'lured'; c.goal = lure; return; }
      const key = POW[c.k].key, usePow = c.pcd <= 0 && ar.next() < D.pow;
      if (threat && td < (150 + R(threat) * 4) * D.sight) {
        c.mode = 'flee'; c.goal = threat;
        const close = td < R(threat) + r + 70;
        if (usePow && close && (['yuck', 'shell', 'camo', 'spikes', 'web', 'burrow', 'leap', 'sting', 'flick', 'ink', 'dive', 'tunnel', 'slide', 'soar', 'tusk'].includes(key) || (key === 'screech' && threat.t <= c.t + 2))) power(c);
        else if (close && c.cd <= 0 && ar.next() < D.dash) { c.dash = 0.35; c.cd = 3; }
        return;
      }
      if (prey && c.bored <= 0 && ar.next() < D.hunt) {
        c.mode = 'chase'; c.goal = prey;
        if (usePow) {
          const cos = Math.cos(Math.atan2(prey.y - c.y, prey.x - c.x) - c.a), ahead = cos > 0.85;
          if (key === 'tongue' && ahead && pdist < r * 4.4) power(c);
          else if (key === 'swoop' && pdist < 200) power(c);
          else if (key === 'web' && ahead && pdist < 220 && pdist > 60) power(c);
          else if (key === 'pounce' && cos > 0.5 && pdist < r * 6.5) power(c);
          else if (key === 'strike' && ahead && pdist < r * 3.5) power(c);
          else if (key === 'charge' && ahead && pdist < 320) power(c);
          else if (key === 'roar' && pdist < 260) power(c);
          else if (key === 'screech' && pdist < r * 4) power(c);
          else if (key === 'sting' && ahead && pdist < r + 80) power(c);
          else if (key === 'pinch' && cos > 0.4 && pdist < r * 2.4) power(c);
          else if ((key === 'frenzy' || key === 'slide') && ahead && pdist < 300) power(c);
          else if (key === 'breach' && pdist < 160) power(c);
          else if (key === 'dance' && pdist < 260) power(c);
          else if (key === 'tusk' && pdist < r * 3) power(c);
          else if ((key === 'dart' || key === 'spit') && ahead && pdist < 260) power(c);
          else if (key === 'sniff' && pdist > 150) power(c);
        }
        if (pdist < r + 70 && c.cd <= 0 && ar.next() < D.dash * 0.6) { c.dash = 0.3; c.cd = 3.5; }
        return;
      }
      // the nearest plant around (the small ones graze; everyone goes for a golden berry)
      let best = null, bd = 260 * 260;
      if (W.golden && (W.golden.x - c.x) ** 2 + (W.golden.y - c.y) ** 2 < 420 * 420) best = W.golden;
      else {
        W.plantsNear(c.x, c.y, 260, (p) => { if (c.t > LIZARD && p.k !== MEAT) return; const d = (p.x - c.x) ** 2 + (p.y - c.y) ** 2; if (d < bd && homes.includes(biome(p.x, p.y))) { bd = d; best = p; } });
      }
      if (best) { c.mode = 'graze'; c.goal = best; return; }
      if (key === 'dig' && c.pcd <= 0 && ar.next() < 0.3) { power(c); return; } // dig for food when there is none around
      c.mode = 'wander';
      c.wa += (ar.next() - 0.5) * 1.4;
    }
    /** Away from home: the way back, towards the nearest spot of a habitat c belongs in (a unit vector), else null. */
    function homeDir(c) {
      if (atHome(c)) return null;
      let hx = 0, hy = 0, hd = Infinity;
      for (const b of SP[c.k].home) {
        const tx = b === 'sea' ? SEA * 0.45 : clamp(c.x, SEA + 260, WS - 200);
        const ty = b === 'snow' ? SNOW * 0.45 : b === 'sand' ? (SAND + WS) / 2 : b === 'land' ? clamp(c.y, SNOW + 260, SAND - 260) : c.y;
        const d = Math.hypot(tx - c.x, ty - c.y);
        if (d < hd) { hd = d; hx = tx - c.x; hy = ty - c.y; }
      }
      const l = Math.hypot(hx, hy) || 1;
      return [hx / l, hy / l];
    }
    W.homeDir = homeDir;
    function steer(c) {
      let dx, dy;
      const g = c.goal;
      if (c.mode === 'flee' && g) { dx = c.x - g.x; dy = c.y - g.y; }
      else if ((c.mode === 'chase' || c.mode === 'graze' || c.mode === 'lured') && g && g.alive) { dx = g.x - c.x; dy = g.y - c.y; }
      else { dx = Math.cos(c.wa); dy = Math.sin(c.wa); }
      const home = homeDir(c);
      if (home) { // back home
        const l = Math.hypot(dx, dy) || 1, w = c.mode === 'flee' ? 0.8 : 2.5;
        dx = dx / l + home[0] * w; dy = dy / l + home[1] * w;
      }
      const m = 120; // away from the edges
      if (c.x < m) dx += ((m - c.x) / m) * 2;
      if (c.x > WS - m) dx -= ((c.x - (WS - m)) / m) * 2;
      if (c.y < m) dy += ((m - c.y) / m) * 2;
      if (c.y > WS - m) dy -= ((c.y - (WS - m)) / m) * 2;
      const l = Math.hypot(dx, dy) || 1, k = c.mode === 'wander' ? 0.55 : 1;
      return [(dx / l) * k, (dy / l) * k];
    }

    /* ---------- moving ---------- */
    function speedOf(c) {
      let sp = SP[c.k].v * (c.k === RABBIT ? 1.08 : 1) * (c.me ? tune('speed', 1) * (W.energy <= 0 ? 0.6 : 1) : D.spd * (c.tired > 0 ? 0.72 : 1));
      if (c.air > 0) return sp * (c.k === RABBIT ? 2.3 : c.k === VULTURE ? 1.35 : 1.9);
      if (c.dig > 0) return 0;
      const b = biome(c.x, c.y), home = SP[c.k].home, seaOnly = home.length === 1 && home[0] === 'sea';
      if (b === 'sea') sp *= c.k === SQUID ? 1.3 : seaOnly ? 1.15 : home.includes('sea') || SWIMMERS.includes(c.k) ? 1.05 : FLIERS.includes(c.k) ? 1 : 0.55;
      else if (seaOnly) sp *= 0.45; // a fish out of water flops along
      else if (b === 'snow' && !home.includes('snow')) sp *= 0.85;
      if (inPond(c.x, c.y)) sp *= SWIMMERS.includes(c.k) ? 1.25 : FLIERS.includes(c.k) || seaOnly ? 1 : 0.55;
      if (c.k !== SPIDER && c.charge <= 0 && inWeb(c)) sp *= 0.25;
      if (c.shell > 0) sp *= 0.45;
      if (c.spikes > 0) sp *= 0.5;
      if (c.camo > 0) sp *= 0.85;
      if (c.burrow > 0) sp *= 0.75;
      if (c.dash > 0) sp *= 2.1;
      if (c.sting > 0) sp *= 2.6;
      if (c.strike > 0) sp *= 3;
      if (c.charge > 0) sp *= 1.6;
      if (c.frenzy > 0) sp *= 1.45;
      if (c.slide > 0) sp *= b === 'snow' || b === 'sea' ? 2.4 : 1.7;
      if (c.stun > 0 && c.charge <= 0) sp = 0;
      return sp;
    }
    W.speedOf = speedOf;
    const TIMERS = ['dash', 'cd', 'pcd', 'scent', 'yuck', 'shell', 'camo', 'spikes', 'stun', 'bump', 'tail', 'burrow', 'sting', 'strike', 'charge', 'frenzy', 'slide', 'dance', 'sniff', 'hurt', 'nip'];
    function move(c, dir, dt) {
      // a dart, a lunge, a charge or a jump always goes somewhere: straight ahead when you don't steer
      if ((c.sting > 0 || c.strike > 0 || c.charge > 0 || c.slide > 0 || (c.air > 0 && (c.k === RABBIT || c.k === VULTURE))) && Math.hypot(dir[0], dir[1]) < 0.3) dir = [Math.cos(c.a), Math.sin(c.a)];
      const sp = speedOf(c), k = Math.min(1, dt * (c.stun > 0 ? 3 : c.slide > 0 ? 1.6 : 9)); // a slide hardly steers
      c.vx += (dir[0] * sp - c.vx) * k; c.vy += (dir[1] * sp - c.vy) * k;
      const r = R(c);
      c.x = clamp(c.x + c.vx * dt, r, WS - r); c.y = clamp(c.y + c.vy * dt, r, WS - r);
      const v = Math.hypot(c.vx, c.vy);
      if (v > 12 && c.stun <= 0) {
        let d = Math.atan2(c.vy, c.vx) - c.a;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        c.a += d * Math.min(1, dt * 12);
      }
      c.walk += (v * dt) / Math.max(6, r);
      for (const f of TIMERS) if (c[f] > 0) c[f] = Math.max(0, c[f] - dt);
      if (c.hurt <= 0 && c.hp < 100) c.hp = Math.min(100, c.hp + 14 * dt); // wounds heal when you are left alone
      if (c.tongue) { c.tongue.t -= dt; if (c.tongue.t <= 0) c.tongue = null; }
      if (c.pounce) { c.pounce.t -= dt; if (c.pounce.t <= 0) c.pounce = null; }
      if (c.tun && c.burrow <= 0) { c.x = c.tun.x; c.y = c.tun.y; c.tun = null; emit('popup', { c }); } // out of the snow tunnel
      if (c.dig > 0) {
        c.dig -= dt;
        if (c.dig <= 0) { // grubs pop up all around
          c.dig = 0;
          for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + ar.next(), d = R(c) + 20 + ar.next() * 40; addGrub(c.x + Math.cos(a) * d, c.y + Math.sin(a) * d); }
          emit('dug', { c });
        }
      }
      if (c.air > 0) { c.air -= dt; if (c.air <= 0) { c.air = 0; land(c); } }
    }
    function graze(c) {
      const r = R(c) + 4;
      W.plantsNear(c.x, c.y, r, (p) => { if ((p.x - c.x) ** 2 + (p.y - c.y) ** 2 <= r * r) eatPlant(c, p); });
      if (c.scent > 0) { // the scent trail: plants within reach roll towards you
        W.plantsNear(c.x, c.y, 130, (p) => {
          if (p.k === GOLD) return;
          const dx = c.x - p.x, dy = c.y - p.y, d = Math.hypot(dx, dy);
          if (d < 130 && d > 1) movePlant(p, p.x + (dx / d) * 4, p.y + (dy / d) * 4);
        });
      }
    }

    /* ---------- one step ---------- */
    W.step = (dt, inp) => {
      inp = inp || {};
      W.time += dt;
      if (W.grace > 0) W.grace -= dt;
      // you
      if (me.alive && !W.over) {
        if (inp.dash && me.cd <= 0 && me.stun <= 0 && me.air <= 0 && me.dig <= 0) {
          me.dash = 0.32; me.cd = tune('dash', 2.5) * (QUICK_DASH.includes(me.k) ? 0.6 : 1); W.energy = Math.max(0, W.energy - 2);
          emit('dash', { c: me });
        }
        if (inp.power) power(me);
        const ix = inp.dx || 0, iy = inp.dy || 0, l = Math.hypot(ix, iy), m = Math.min(1, l);
        move(me, l > 0.01 ? [(ix / l) * m, (iy / l) * m] : [0, 0], dt);
        const drain = (1.3 + me.t * 0.22) * tune('hunger', 1) * (HUNGRY_LESS.includes(me.k) ? 0.75 : 1);
        W.energy = clamp(W.energy - drain * dt + (inPond(me.x, me.y) && me.air <= 0 ? 3 * dt : 0), 0, 100);
        // the climate: away from home you dry out, get cold or too hot; then your energy runs out fast
        const b = biome(me.x, me.y), home = SP[me.k].home;
        W.away = atHome(me) ? null : home[0] === 'sea' && home.length === 1 ? 'dry' : b === 'snow' ? 'cold' : b === 'sand' ? 'hot' : b === 'sea' ? 'wet' : 'warm';
        W.comfort = clamp(W.comfort + (W.away ? -(W.away === 'dry' ? 9 : 6) * tune('climate', 1) : 25) * dt, 0, 100);
        if (W.comfort <= 0) W.energy = Math.max(0, W.energy - 6 * dt);
        if (W.energy <= 0) {
          W.starve += dt;
          me.xp = Math.max(TIER_XP[me.t], me.xp - 6 * dt);
          if (W.starve > 12 && me.t > 0) { // too long without food: you shrink back one step
            const t = me.t - 1;
            turnInto(me, pickFor(me, BYTIER[t])); me.xp = TIER_XP[t] + Math.round((TIER_XP[t + 1] - TIER_XP[t]) * 0.6);
            W.energy = 50; W.comfort = Math.max(W.comfort, 50); W.starve = 0; W.shrinks++; W.pick = null;
            emit('shrink', { c: me });
          }
        } else W.starve = 0;
      }
      else if (!me.alive && !W.over && W.down > 0) { W.down -= dt; if (W.down <= 0) respawn(); }
      if (W.pick) { W.pickT -= dt; if (W.pickT <= 0) W.choose(pickFor(me, W.pick)); } // took too long: the one that fits here
      // the others
      for (const c of W.all) {
        if (c.me) continue;
        if (!c.alive) { c.re -= dt; if (c.re <= 0) spawn(c, 650, RESPAWN); continue; }
        c.think -= dt;
        if (c.mode === 'chase') { c.chase += dt; if (c.chase > 6) { c.bored = 3; c.chase = 0; c.mode = 'wander'; c.goal = null; } }
        else c.chase = 0;
        if (c.bored > 0) c.bored -= dt;
        // running away tires a creature out for a moment: that is when you catch it
        if (c.mode === 'flee') { c.run += dt; if (c.run > D.tire && c.tired <= 0) { c.tired = 2; c.run = 0; } }
        else c.run = Math.max(0, c.run - dt);
        if (c.tired > 0) c.tired -= dt;
        if (c.goal && c.goal.alive === false) { c.goal = null; c.think = 0; }
        if (c.goal && c.mode === 'chase' && (c.goal.camo > 0 || c.goal.burrow > 0 || c.goal.shell > 0 || c.goal.spikes > 0 || c.goal.air > 0)) { c.goal = null; c.think = 0; }
        if (c.mode === 'lured' && (!c.goal || c.goal.dance <= 0)) { c.mode = 'wander'; c.goal = null; c.think = 0; }
        if (c.think <= 0 && c.stun <= 0) { c.think = D.react * (0.7 + ar.next() * 0.6); think(c); }
        move(c, steer(c), dt);
      }
      // eating
      for (const c of W.all) if (c.alive && c.air <= 0 && c.burrow <= 0 && c.dig <= 0) graze(c);
      const all = W.all;
      for (let i = 0; i < all.length; i++) {
        const a = all[i];
        if (!a.alive || a.air > 0) continue;
        for (let j = i + 1; j < all.length; j++) {
          const b = all[j];
          if (!b.alive || b.air > 0 || a.t === b.t) continue;
          const big = a.t > b.t ? a : b, small = big === a ? b : a;
          const reach = R(big) + R(small) * 0.3 + (big.strike > 0 ? R(big) * 0.7 : 0) + (big.frenzy > 0 ? R(big) * 0.5 : 0) + (BIGPAWS.includes(big.k) ? R(big) * 0.25 : 0);
          if ((big.x - small.x) ** 2 + (big.y - small.y) ** 2 >= reach * reach) continue;
          // you at the tail of something one or two steps bigger: you bite it, it can't bite back from there
          if (small.me && small.nip <= 0 && small.stun <= 0 && small.burrow <= 0 && big.t - small.t <= 2 && behind(big, small)) { nip(small, big); continue; }
          if (big.bump > 0 || big.stun > 0) continue;
          bite(big, small, 'bite');
          if (!a.alive) break;
        }
      }
      // webs land and wear out; plants grow back; now and then a golden berry
      for (const w of W.webs) {
        if (w.fly > 0) { w.fly -= dt; const k = 1 - Math.max(0, w.fly) / 0.3; w.x = w.sx + (w.tx - w.sx) * k; w.y = w.sy + (w.ty - w.sy) * k; }
        else w.life -= dt;
      }
      for (let i = W.webs.length - 1; i >= 0; i--) if (W.webs[i].life <= 0) W.webs.splice(i, 1);
      // ink clouds fade; darts and spit fly until they hit something
      for (const q of W.clouds) q.life -= dt;
      W.clouds = W.clouds.filter((q) => q.life > 0);
      for (const q of W.shots) {
        q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt;
        for (const x of W.all) {
          if (x === q.by || !x.alive || x.air > 0 || x.burrow > 0 || (x.me && W.grace > 0)) continue;
          if ((x.x - q.x) ** 2 + (x.y - q.y) ** 2 > (R(x) + 5) ** 2) continue;
          if (q.k === 'dart' && (x.t > q.by.t + 3 || THICK.includes(x.k))) { q.life = 0; break; }
          daze(x, q.k === 'dart' ? 2 : 1.5);
          if (q.k === 'spit') knock(x, q.by, 320);
          emit('hit', { c: q.by, x, kind: q.k });
          q.life = 0; break;
        }
      }
      W.shots = W.shots.filter((q) => q.life > 0);
      for (const p of W.plants) if (p.temp && p.alive && (p.life -= dt) <= 0) removePlant(p);
      for (const p of W.plants) if (!p.alive) { p.re -= dt; if (p.re <= 0) placePlant(p); }
      if (o.golden !== false) {
        W.nextGold -= dt;
        if (!W.golden && W.nextGold <= 0) {
          const p = {}; placePlant(p, GOLD); W.golden = p; W.nextGold = GOLD_EVERY;
          emit('golden', { x: p.x, y: p.y });
        }
      }
    };
    /** The top five by growth, and your own place. */
    W.ranking = () => {
      const list = W.all.filter((c) => c.alive).sort((a, b) => b.xp - a.xp);
      return { top: list.slice(0, 5), place: list.indexOf(me) + 1, n: list.length };
    };
    return W;
  }

  /* ---------- levels: 30 in four worlds ----------
     [goal, need, seconds, start tier, difficulty, creatures]. Goals: tier (become it), eat (creatures), score, survive. */
  const LV = [
    ['tier', 1, 90, 0, 'easy', 90], ['tier', 3, 180, 0, 'easy', 90], ['eat', 3, 180, 0, 'easy', 90], ['score', 150, 150, 0, 'easy', 90],
    ['tier', 4, 210, 0, 'normal', 90], ['survive', 0, 90, 0, 'normal', 120], ['eat', 4, 240, 0, 'normal', 90], ['tier', 6, 300, 0, 'normal', 90],
    ['eat', 3, 180, 4, 'normal', 90], ['tier', 6, 150, 4, 'normal', 90], ['survive', 0, 120, 3, 'hard', 105], ['eat', 4, 180, 6, 'normal', 90],
    ['tier', 8, 210, 6, 'normal', 90], ['score', 500, 300, 0, 'normal', 90], ['survive', 0, 150, 7, 'hard', 105], ['tier', 9, 300, 5, 'normal', 90],
    ['eat', 4, 210, 9, 'normal', 90], ['tier', 11, 240, 9, 'hard', 90], ['eat', 6, 180, 10, 'hard', 95], ['survive', 0, 180, 0, 'hard', 120],
    ['tier', 12, 300, 10, 'normal', 90], ['eat', 5, 180, 12, 'hard', 90], ['tier', 6, 330, 0, 'hard', 90],
    ['tier', 14, 210, 12, 'normal', 90], ['eat', 8, 240, 13, 'hard', 95], ['survive', 0, 180, 11, 'hard', 120], ['score', 900, 420, 0, 'normal', 90],
    ['tier', 15, 360, 13, 'normal', 90], ['tier', 11, 600, 0, 'normal', 90], ['eat', 10, 480, 0, 'normal', 105],
  ];
  function goalText(goal, n, len, start) {
    const m = mmss(len), as = start ? T(` as ${aName(start)}`, ` als ${low(start)}`) : '';
    if (goal === 'tier') return T(`Grow as big as ${aName(n)} within ${m}${as}`, `Word zo groot als een ${low(n)} binnen ${m}${as}`);
    if (goal === 'eat') return T(`Eat ${n} creatures within ${m}${as}`, `Eet ${n} beestjes binnen ${m}${as}`);
    if (goal === 'score') return T(`Score ${fmt(n)} within ${m}${as}`, `Haal ${fmt(n)} punten binnen ${m}${as}`);
    return T(`Survive ${m}${as}`, `Overleef ${m}${as}`);
  }

  const pct = (d) => (v) => `${Math.round((v / d) * 100)}%`;
  const TUNE = [
    { key: 'time', name: T('Round length', 'Duur van een ronde'), min: 1, max: 10, step: 1, def: 5, restart: true, fmt: (v) => `${v} min` },
    { key: 'crowd', name: T('Creatures', 'Beestjes'), desc: T('How many computer creatures live in the garden.', 'Hoeveel computerbeestjes er in de tuin wonen.'), min: 30, max: 150, step: 1, def: 90, restart: true },
    { key: 'world', name: T('Garden size', 'Grootte van de tuin'), min: 2800, max: 6000, step: 100, def: 4200, restart: true, fmt: pct(4200) },
    { key: 'plants', name: T('Plants', 'Planten'), desc: T('How many seeds, berries and mushrooms grow.', 'Hoeveel zaadjes, bessen en paddenstoelen er groeien.'), min: 0.3, max: 2, step: 0.05, def: 1, restart: true, fmt: pct(1) },
    { key: 'hunger', name: T('Hunger', 'Honger'), desc: T('How fast your energy runs out.', 'Hoe snel je energie opraakt.'), min: 0, max: 2, step: 0.05, def: 1, fmt: pct(1) },
    { key: 'climate', name: T('Climate', 'Klimaat'), desc: T('How fast you dry out, get cold or too hot away from home.', 'Hoe snel je uitdroogt, het koud of te heet krijgt buiten je eigen gebied.'), min: 0, max: 2, step: 0.05, def: 1, fmt: pct(1) },
    { key: 'speed', name: T('Your speed', 'Jouw snelheid'), min: 0.6, max: 1.6, step: 0.05, def: 1, fmt: pct(1) },
    { key: 'dash', name: T('Dash cooldown', 'Wachttijd sprint'), min: 0.8, max: 6, step: 0.1, def: 2.5, fmt: (v) => `${String(v).replace('.', App.lang === 'nl' ? ',' : '.')} s` },
    { key: 'lives', name: T('Lives', 'Levens'), desc: T('How often you can be eaten before the round ends. In the levels you always have one.', 'Hoe vaak je opgegeten kunt worden voordat de ronde voorbij is. In de levels heb je er altijd één.'), min: 1, max: 5, step: 1, def: 3, restart: true },
    { key: 'sens', name: T('Stick sensitivity', 'Gevoeligheid stick'), desc: T('How far you drag on a touch screen for full speed.', 'Hoe ver je op een aanraakscherm sleept voor volle snelheid.'), min: 0.5, max: 2, step: 0.05, def: 1, feel: true, fmt: pct(1) },
    { key: 'pcd', name: T('Power cooldown', 'Wachttijd kracht'), desc: T('How long your power takes to recharge.', 'Hoe lang je kracht nodig heeft om op te laden.'), min: 0.2, max: 2, step: 0.05, def: 1, fmt: pct(1) },
  ];

  const css = `
  .fch { display: flex; flex-direction: column; gap: 10px; width: 100%; align-items: center; }
  .fch-wrap { position: relative; width: 100%; max-width: 1000px; height: min(66vh, 640px); min-height: 360px; border: 2px solid var(--ill-ink); border-radius: 14px; overflow: hidden; background: #5E8C45; box-shadow: 0 4px 0 var(--fch-sh); --fch-sh: var(--ill-shadow); touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
  [data-theme="dark"] .fch-wrap { --fch-sh: rgba(0, 0, 0, .6); }
  .fch-wrap canvas { display: block; width: 100%; height: 100%; touch-action: none; cursor: crosshair; }
  .fch-wrap .overlay { background: rgba(20, 40, 20, .3); backdrop-filter: none; }
  .fch-wrap .overlay > div { background: var(--p-paper); color: var(--ill-ink); border: 2px solid var(--ill-ink); border-radius: 14px; padding: 14px 22px; box-shadow: 0 4px 0 rgba(0, 0, 0, .4); animation: pop .3s; max-width: 84%; }
  .fch-wrap .overlay p { color: #5b5560; }
  .fch-btns { position: absolute; right: 12px; bottom: 12px; display: flex; gap: 10px; align-items: flex-end; }
  .fch-btns button { --cd: 0; position: relative; padding: 0; border-radius: 50%; border: 2px solid var(--ill-ink); color: var(--ill-ink); font: 700 11px/1.05 var(--font); box-shadow: 0 4px 0 rgba(0, 0, 0, .45); touch-action: none; cursor: pointer; display: grid; place-items: center; align-content: center; gap: 2px; text-align: center; overflow: hidden; }
  .fch-btns button::after { content: ''; position: absolute; inset: 0; border-radius: 50%; background: conic-gradient(rgba(35, 31, 42, .55) calc(var(--cd) * 360deg), transparent 0); pointer-events: none; }
  .fch-btns button:active { transform: translateY(3px); box-shadow: 0 1px 0 rgba(0, 0, 0, .45); }
  .fch-btns svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
  .fch-dash { width: 58px; height: 58px; background: #FBF6EA; }
  .fch-pow { width: 78px; height: 78px; background: var(--p-yellow); }
  .fch-pow span { max-width: 68px; }
  .fch-left { position: absolute; right: 39px; bottom: calc(100% + 8px); transform: translateX(50%); background: var(--ill-ink); color: #FBF6EA; border-radius: 8px; padding: 2px 7px; font: 700 12px/1.3 var(--font); white-space: nowrap; pointer-events: none; }
  .fch-left:empty { display: none; }
  .fch-joy { position: absolute; width: 112px; height: 112px; margin: -56px 0 0 -56px; border-radius: 50%; border: 2px solid rgba(255, 255, 255, .45); background: rgba(255, 255, 255, .1); pointer-events: none; }
  .fch-joy[hidden] { display: none; }
  .fch-joy i { position: absolute; left: 50%; top: 50%; width: 46px; height: 46px; margin: -23px 0 0 -23px; border-radius: 50%; background: rgba(255, 255, 255, .45); border: 2px solid rgba(255, 255, 255, .7); }
  .fch-pow.on { outline: 4px solid #FBF6EA; outline-offset: 2px; }
  .fch-pick { position: absolute; left: 50%; top: 58px; transform: translateX(-50%); background: rgba(35, 31, 42, .94); border: 2px solid var(--ill-ink); border-radius: 14px; padding: 8px 10px 10px; color: #FBF6EA; text-align: center; max-width: calc(100% - 24px); box-sizing: border-box; animation: pop .25s; z-index: 2; }
  .fch-pick[hidden] { display: none; }
  .fch-pick-t { font: 800 13px/1.2 var(--font); margin-bottom: 6px; }
  .fch-pick-row { display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; }
  .fch-pick-b { position: relative; display: grid; justify-items: center; gap: 1px; width: 112px; padding: 6px 6px 7px; border: 2px solid var(--ill-ink); border-radius: 12px; background: var(--p-paper); color: var(--ill-ink); cursor: pointer; font: 600 11px/1.2 var(--font); box-shadow: 0 3px 0 rgba(0, 0, 0, .45); }
  .fch-pick-b:hover, .fch-pick-b:focus-visible { background: var(--p-yellow); }
  .fch-pick-b b { font-size: 13px; }
  .fch-pick-b kbd { position: absolute; top: 4px; left: 6px; font: 700 10px var(--font); opacity: .6; }
  .fch-thumb { width: 56px; height: 56px; }
  .fch-hint { font-size: 13px; color: var(--muted); text-align: center; max-width: 620px; margin: 0; }
  .fch-card { display: flex; gap: 10px; align-items: flex-start; max-width: 620px; width: 100%; box-sizing: border-box; padding: 10px 12px; border: 2px solid var(--ill-ink); border-radius: 12px; background: var(--surface); box-shadow: 0 3px 0 var(--ill-shadow); font-size: 13px; line-height: 1.35; }
  .fch-card b { font-size: 14px; }
  .fch-card p { margin: 2px 0 0; color: var(--muted); }
  .fch-ico { flex: none; width: 34px; height: 34px; border-radius: 50%; border: 2px solid var(--ill-ink); background: var(--p-yellow); color: var(--ill-ink); display: grid; place-items: center; }
  .fch-ico svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
  @media (max-width: 520px) { .fch-wrap { height: min(62vh, 560px); } .fch-pow { width: 70px; height: 70px; } .fch-dash { width: 52px; height: 52px; } }
  `;

  /* The tile: a frog lashing its tongue at a ladybird, an ant behind it. */
  const ART = (() => {
    const O = `stroke="${INK}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;
    const S = `stroke="${INK}" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round"`;
    return `<rect x="1" y="1" width="46" height="46" rx="11" fill="#8CC063" ${O}/>` +
      `<circle cx="37" cy="37" r="7.5" fill="#5BC0EB" ${S}/>` +
      `<path d="M7 41l2-6M11 42l1-5M14 41l-1-5" fill="none" stroke="#4E7F3A" stroke-width="1.6" stroke-linecap="round"/>` +
      `<path d="M25 20l8-6" fill="none" stroke="#E0679A" stroke-width="2.6" stroke-linecap="round"/>` +
      `<ellipse cx="19" cy="27" rx="11.5" ry="9.5" fill="#4E9F5E" ${O}/>` +
      `<path d="M11 33c-3 3-5 5-3 7M27 33c3 3 5 5 3 7" fill="none" ${O}/>` +
      `<circle cx="13" cy="19.5" r="4.2" fill="#4E9F5E" ${O}/><circle cx="24.5" cy="19.5" r="4.2" fill="#4E9F5E" ${O}/>` +
      `<circle cx="13" cy="19" r="2.3" fill="#FBF6EA" ${S}/><circle cx="24.5" cy="19" r="2.3" fill="#FBF6EA" ${S}/>` +
      `<circle cx="13.6" cy="18.5" r="1.1" fill="${INK}"/><circle cx="25.1" cy="18.5" r="1.1" fill="${INK}"/>` +
      `<circle cx="36" cy="11.5" r="5" fill="#D6453D" ${O}/><path d="M36 6.5v10" ${S}/>` +
      `<circle cx="34" cy="10.5" r="1" fill="${INK}"/><circle cx="38" cy="13" r="1" fill="${INK}"/>` +
      `<circle cx="7" cy="9" r="1.6" fill="#4A2E22" ${S}/><circle cx="10" cy="9" r="1.2" fill="#4A2E22" ${S}/><circle cx="12.6" cy="9" r="1" fill="#4A2E22" ${S}/>`;
  })();
  const svgIcon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;

  App.register({
    id: 'food-chain',
    name: T('Food Chain', 'Voedselketen'),
    cat: 'arcade',
    by: 'IAMichan',
    added: '2026-12-11',
    changes: [{ by: 'IAMichan', date: '2026-12-13', what: T('Steer with a stick on a phone.', 'Sturen met een stick op je telefoon.') }, { by: 'IAMichan', date: '2026-12-12', what: T('Rounder, lit animals with shiny eyes, names above every animal, a growth bar at the bottom and a mown lawn.', 'Rondere, belichte dieren met glanzende oogjes, namen boven elk dier, een groeibalk onderin en een gemaaid gazon.') }, { by: 'IAMichan', date: '2026-12-12', what: T('Health bars: one step bigger needs two bites. Bite bigger animals in the tail, meat where something was eaten, and three lives per round. Also a warning when something starts hunting you, a gold arrow to the golden berry and a sound for every power.', 'Gezondheidsbalken: één stap groter heeft twee happen nodig. Bijt grotere dieren in hun staart, vlees waar iets is opgegeten en drie levens per ronde. Ook een waarschuwing als er iets op je gaat jagen, een gouden pijl naar de gouden bes en een geluid bij elke kracht.') }],
    badge: T('New', 'Nieuw'),
    desc: T('Start as a tiny ant and eat your way up through 31 animals in a garden, a sea, a snowfield and a desert. Every animal has its own power: fly, dig, dive or tunnel.', 'Begin als piepkleine mier en eet je een weg omhoog door 31 dieren in een tuin, een zee, een sneeuwveld en een woestijn. Elk dier heeft een eigen kracht: vliegen, graven, duiken of tunnelen.'),
    tags: 'animals dieren evolve evolueren eat eten grow groeien io arena insects insecten ant mier owl uil frog kikker spider spin hedgehog egel lizard hagedis bee bij mouse muis bat vleermuis snake slang rabbit konijn fox vos badger das bear beer survival overleven powers krachten sea zee snow sneeuw desert woestijn shark haai orca penguin pinguin camel kameel scorpion schorpioen',
    icon: '<circle cx="5" cy="18" r="2"/><circle cx="11" cy="13.5" r="3"/><circle cx="18" cy="7.5" r="4"/><path d="M7 16.4l1.6-1.2M13.6 11.6l1.4-1.2"/>',
    art: ART,
    score: { unit: 'points', better: 'max' },
    daily: true,
    css,
    tune: TUNE,
    bestLabel: (rec) => { const v = rec.get('best:score', null); return v ? T(`Best ${v}`, `Record ${v}`) : null; },
    controls: [
      { keys: ['Arrows', 'WASD'], pad: 'stick', touch: T('Drag anywhere', 'Overal slepen'), do: T('Move', 'Bewegen') },
      { keys: 'E', pad: 'X', touch: T('Tap the big round button', 'Tik op de grote ronde knop'), do: T("Your animal's power", 'De kracht van je dier') },
      { keys: 'Space', pad: 'A', touch: T('Tap Dash', 'Tik op Sprint'), do: T('Dash', 'Sprinten') },
      { keys: 'P', pad: 'Y', touch: T('Tap How to play or Settings', 'Tik op Uitleg of Instellingen'), do: T('Pause', 'Pauze') },
    ],
    levels: {
      count: LV.length,
      worlds: [[T('Garden Path', 'Tuinpad'), 1], [T('Pond Side', 'Vijverrand'), 9], [T('Wild Meadow', 'Wilde wei'), 17], [T('Deep Woods', 'Diep bos'), 24]],
      get(n) {
        const [goal, need, len, start, diff, crowd] = LV[clamp(n, 1, LV.length) - 1];
        return {
          options: { level: diff, goal, need, len, start, crowd },
          goal: goalText(goal, need, len, start),
          pass: (res) => !!(res.data && res.data.goalMet),
          stars: (res) => {
            const d = res.data;
            if (!d || !d.goalMet) return 0;
            if (goal === 'survive') return d.peak - start >= 2 ? 3 : d.peak - start >= 1 ? 2 : 1;
            return d.left >= 0.45 ? 3 : d.left >= 0.2 ? 2 : 1;
          },
          starsText: goal === 'survive'
            ? T('Stars: grow one step for 2★, two steps for 3★', 'Sterren: groei één stap voor 2★, twee stappen voor 3★')
            : T('Stars: the sooner, the more (3★ with almost half the time left)', 'Sterren: hoe sneller, hoe meer (3★ met nog bijna de helft van de tijd over)'),
        };
      },
    },
    tutorial: {
      options: { level: 'easy' },
      seed: 7,
      steps: [
        { target: '.fch-wrap', text: T('You are the little ant with the yellow ring. Steer with the mouse, a finger or the arrow keys, and eat seeds and berries to grow.', 'Jij bent het miertje met de gele ring. Stuur met de muis, een vinger of de pijltjes, en eet zaadjes en bessen om te groeien.') },
        { target: '.fch-wrap', text: T('A dashed ring: you can eat it. A red ring with !: it can eat you. Keep away!', 'Een gestippelde ring: die kun jij opeten. Een rode ring met !: die kan jou opeten. Blijf uit de buurt!') },
        { target: '.fch-pow', text: T('Every animal has its own power. The ant smells food: seeds and berries roll towards you. Press E or tap here.', 'Elk dier heeft een eigen kracht. De mier ruikt eten: zaadjes en bessen rollen naar je toe. Druk op E of tik hier.') },
        { target: '.fch-dash', text: T('Dash for a quick burst of speed (Space). Grow, evolve and get a new power with every step. Good luck!', 'Sprint voor een korte uitbarsting van snelheid (spatie). Groei, evolueer en krijg bij elke stap een nieuwe kracht. Succes!') },
      ],
    },
    help: T(`<p>You start as a tiny <b>ant</b> in a big garden. Eat, grow and climb a food chain of 31 animals. At the top are the <b>bear</b>, the <b>orca</b> and the <b>polar bear</b>.</p>
      <ul><li><b>Steer</b> with the mouse, by dragging a finger anywhere, or with the arrow keys.</li>
      <li>Seeds, berries and mushrooms make you grow. Every creature at least one step <b>below</b> you is food too, and worth a lot more. Now and then a <b>golden berry</b> appears: follow the gold arrow or look for it on the map.</li>
      <li>Everything <b>above</b> you eats you: a red ring with an <b>!</b>. What you can eat has a dashed ring. Red arrows at the edge show who is hunting you.</li>
      <li><b>Dash</b> (Space) for a quick burst of speed. Creatures that run away for long get tired: that is your chance.</li>
      <li>Your <b>energy</b> runs down, faster the bigger you are. A sip from a pond helps a little. Starve too long and you shrink back a step.</li>
      <li>Small creatures (up to the mouse) <b>hide</b> in tall grass; the fox and the owl see them anyway. Ponds slow down everyone who can't swim or fly.</li>
      <li>Around the garden lie a <b>sea</b>, a <b>snowfield</b> and a <b>desert</b>, each with its own animals. Away from home you dry out, get cold or too hot: watch the climate meter and go back in time.</li>
      <li>When you grow, you often <b>choose</b> your next animal (1, 2, 3 or tap it). Each choice brings a different power and habitat.</li>
      <li>Something only <b>one step</b> bigger needs two bites: after the first you are wounded and get away for a moment. Wounds heal when you are left alone. Bigger steps eat you in one bite.</li>
      <li>Sneak up <b>behind</b> an animal one or two steps bigger and bite its <b>tail</b>: it can't bite back from there. Bite until its health bar is empty and it falls.</li>
      <li>Wherever a creature is eaten, <b>meat</b> stays behind for a while: easy food for whoever comes by.</li>
      <li>Eaten? You come back as a smaller animal as long as you have <b>lives</b> left (three; one in the levels). The round ends when your lives are gone or the time is up. Your score is the most you have grown. In the <b>levels</b> you play for a goal.</li>
      <li>Every animal has its own <b>power</b> (E, right-click or the yellow button) and a talent. Powers last a few seconds at most, then need to recharge:</li></ul>`,
    `<p>Je begint als piepkleine <b>mier</b> in een grote tuin. Eet, groei en klim omhoog in een voedselketen van 31 dieren. Bovenaan staan de <b>beer</b>, de <b>orca</b> en de <b>ijsbeer</b>.</p>
      <ul><li><b>Sturen</b> doe je met de muis, door ergens met een vinger te slepen, of met de pijltjes.</li>
      <li>Zaadjes, bessen en paddenstoelen laten je groeien. Elk beestje dat minstens één stap <b>onder</b> je staat is ook eten, en veel meer waard. Af en toe verschijnt er een <b>gouden bes</b>: volg de gouden pijl of zoek hem op de kaart.</li>
      <li>Alles <b>boven</b> je eet jou op: een rode ring met een <b>!</b>. Wat jij kunt eten heeft een gestippelde ring. Rode pijlen aan de rand tonen wie op je jaagt.</li>
      <li><b>Sprint</b> (spatie) voor een korte uitbarsting van snelheid. Beestjes die lang vluchten raken moe: dat is je kans.</li>
      <li>Je <b>energie</b> raakt op, sneller naarmate je groter bent. Een slokje uit een vijver helpt een beetje. Te lang honger en je krimpt een stap terug.</li>
      <li>Kleine beestjes (tot en met de muis) <b>verstoppen</b> zich in hoog gras; de vos en de uil zien ze toch. Vijvers vertragen iedereen die niet kan zwemmen of vliegen.</li>
      <li>Rond de tuin liggen een <b>zee</b>, een <b>sneeuwveld</b> en een <b>woestijn</b>, elk met eigen dieren. Buiten je eigen gebied droog je uit, krijg je het koud of te heet: let op de klimaatmeter en ga op tijd terug.</li>
      <li>Als je groeit, <b>kies</b> je vaak zelf je volgende dier (1, 2, 3 of tik erop). Elke keuze geeft een andere kracht en een ander gebied.</li>
      <li>Iets dat maar <b>één stap</b> groter is, heeft twee happen nodig: na de eerste ben je gewond en kom je even weg. Wonden genezen als je met rust gelaten wordt. Grotere stappen eten je in één hap op.</li>
      <li>Sluip <b>achter</b> een dier dat één of twee stappen groter is en bijt in zijn <b>staart</b>: van daar kan het niet terugbijten. Bijt tot zijn gezondheidsbalk leeg is en hij valt.</li>
      <li>Waar een beestje is opgegeten, blijft een tijdje <b>vlees</b> liggen: makkelijk eten voor wie langskomt.</li>
      <li>Opgegeten? Dan kom je terug als kleiner dier, zolang je nog <b>levens</b> hebt (drie; één in de levels). De ronde is voorbij als je levens op zijn of als de tijd om is. Je score is hoeveel je het meest bent gegroeid. In de <b>levels</b> speel je voor een doel.</li>
      <li>Elk dier heeft een eigen <b>kracht</b> (E, rechtermuisknop of de gele knop) en een talent. Een kracht duurt hooguit een paar seconden en moet daarna weer opladen:</li></ul>`) +
      '<ol>' + SP.map((a, k) => `<li><b>${a.name}</b> · ${POW[k].name}: ${POW[k].desc} <i>${POW[k].talent}</i></li>`).join('') + '</ol>',
    achievements: [
      { id: 'frog', name: T('Leap Year', 'Sprongjaar'), desc: T('Grow into a frog.', 'Groei uit tot kikker.'), icon: 'star', test: (e) => e.data && e.data.peak >= FROG },
      { id: 'fox', name: T('Sly Fox', 'Sluwe vos'), desc: T('Grow into a fox.', 'Groei uit tot vos.'), icon: 'star', test: (e) => e.data && (e.data.been || 0) & 2 ** FOX },
      { id: 'explorer', name: T('Globetrotter', 'Wereldreiziger'), desc: T('Live in all four habitats in one round.', 'Woon in één ronde in alle vier de gebieden.'), icon: 'star', test: (e) => e.data && e.data.homes === 15 },
      { id: 'orca', name: T('King of the Sea', 'Koning van de zee'), desc: T('Grow into an orca.', 'Groei uit tot orca.'), icon: 'crown', test: (e) => e.data && (e.data.been || 0) & 2 ** ORCA },
      { id: 'bear', name: T('Top of the Chain', 'Top van de keten'), desc: T('Reach the top: a bear, orca or polar bear.', 'Haal de top: beer, orca of ijsbeer.'), icon: 'crown', test: (e) => e.data && e.data.peak >= TOP },
      { id: 'hunter', name: T('Hungry Hunter', 'Hongerige jager'), desc: T('Eat 25 creatures in one round.', 'Eet 25 beestjes in één ronde.'), icon: 'flame', test: (e) => e.data && e.data.kills >= 25 },
      { id: 'survivor', name: T('Survivor', 'Overlever'), desc: T('Make it to the end of a round without being eaten.', 'Haal het eind van een ronde zonder opgegeten te worden.'), icon: 'medal', test: (e) => e.data && e.data.survived },
      { id: 'p2000', name: T('Big Appetite', 'Flinke trek'), desc: T('Score 2,000 points in one round.', 'Haal 2.000 punten in één ronde.'), icon: 'trophy', test: (e) => e.score >= 2000 },
      { id: 'powers', name: T('Jack of All Trades', 'Duizendpoot'), desc: T('Use the powers of 8 different animals in one round.', 'Gebruik de krachten van 8 verschillende dieren in één ronde.'), icon: 'bolt', test: (e) => e.data && e.data.powers >= 8 },
      { id: 'tongue', name: T('Sticky Tongue', 'Plakkerige tong'), desc: T('Snap up 5 creatures with your tongue in one round.', 'Hap 5 beestjes weg met je tong in één ronde.'), icon: 'target', test: (e) => e.data && e.data.tongue >= 5 },
      { id: 'swoop', name: T('Triple Swoop', 'Drie in één duik'), desc: T('Grab 3 creatures in one swoop.', 'Grijp 3 beestjes in één duikvlucht.'), icon: 'bolt', test: (e) => e.data && e.data.swoop >= 3 },
      { id: 'escape', name: T('Not on the Menu', 'Niet op het menu'), desc: T('Escape a bite with bad taste, a sting, venom, spikes or your tail.', 'Ontsnap aan een beet met een vieze smaak, een angel, gif, stekels of je staart.'), icon: 'shield', test: (e) => e.data && e.data.saves >= 1 },
      { id: 'roar', name: T('Thunder Roar', 'Donderbrul'), desc: T('Freeze 5 creatures with one roar.', 'Laat 5 beestjes bevriezen met één brul.'), icon: 'flame', test: (e) => e.data && e.data.roar >= 5 },
      { id: 'tail', name: T('Giant Slayer', 'Reuzendoder'), desc: T('Take down a bigger animal by biting its tail.', 'Vel een groter dier door in zijn staart te bijten.'), icon: 'target', test: (e) => e.data && e.data.kos >= 1 },
      { id: 'pounce', name: T('Pounce Master', 'Springkampioen'), desc: T('Catch 5 creatures with a pounce in one round.', 'Vang 5 beestjes met een besprong in één ronde.'), icon: 'target', test: (e) => e.data && e.data.pounce >= 5 },
    ],

    mount(root, ctx) {
      const { h } = ctx;
      const isLevel = ctx.mode === 'level';
      const diff = ctx.option('level', 'normal');
      const goal = isLevel ? ctx.option('goal', 'tier') : null;
      const need = isLevel ? +ctx.option('need', 1) : 0;
      const LEN = isLevel ? +ctx.option('len', 120) : ctx.tune('time') * 60;
      const start = isLevel ? clamp(+ctx.option('start', 0) | 0, 0, TOP) : 0;
      const best = isLevel ? 0 : ctx.best('score') || 0;
      const rm = () => App.reducedMotion();

      const W = World({
        seed: ctx.rng.int(2 ** 30), size: ctx.tune('world'), diff, start, autoPick: false, lives: isLevel ? 1 : ctx.tune('lives'),
        tune: (k) => (k === 'crowd' && isLevel ? +ctx.option('crowd', 90) : ctx.tune(k)),
      });
      const me = W.me;
      const fxr = App.makeRng(ctx.rng.int(2 ** 30)); // only looks

      /* ---------- the page ---------- */
      const box = h('div', { class: 'fch' });
      root.appendChild(box);
      const bar = ctx.bar([
        { key: 's', label: 'Score', value: fmt(me.xp), hl: true },
        { key: 'a', label: T('Animal', 'Dier'), value: SP[me.k].name },
        { key: 't', label: T('Time', 'Tijd'), value: mmss(LEN) },
        isLevel ? { key: 'g', label: T('Goal', 'Doel'), value: '–' } : { key: 'b', label: T('Best', 'Record'), value: best ? fmt(best) : '–' },
      ]);
      box.appendChild(bar);
      if (!isLevel && (!ctx.locked || 'level' in ((ctx.session && ctx.session.options) || {}))) {
        box.appendChild(h('div', { class: 'g-row' }, ctx.optionSeg('level', [['easy', T('Easy', 'Makkelijk')], ['normal', T('Normal', 'Normaal')], ['hard', T('Hard', 'Moeilijk')]], 'normal')));
      }
      const cv = h('canvas', { role: 'img', 'aria-label': T('The garden, seen from above', 'De tuin, van bovenaf gezien') });
      const powBtn = h('button', { type: 'button', class: 'fch-pow' });
      const powLeft = h('span', { class: 'fch-left', 'aria-hidden': 'true' });
      const pickBox = h('div', { class: 'fch-pick', hidden: true, role: 'group', 'aria-label': T('Choose your next animal', 'Kies je volgende dier') });
      const dashBtn = h('button', { type: 'button', class: 'fch-dash', 'aria-label': T('Dash', 'Sprinten') }, h('span', { html: svgIcon('M13 2L4 14h7l-1 8 9-12h-7z') }), h('span', null, T('Dash', 'Sprint')));
      const joy = h('div', { class: 'fch-joy', hidden: true, 'aria-hidden': 'true' }, h('i'));
      const wrap = h('div', { class: 'fch-wrap' }, cv, joy, pickBox, h('div', { class: 'fch-btns' }, dashBtn, powBtn, powLeft));
      wrap.fc = W; // for tests
      box.appendChild(wrap);
      const card = h('div', { class: 'fch-card', 'aria-live': 'polite' });
      box.appendChild(card);
      const touch = matchMedia('(pointer: coarse)').matches;
      box.appendChild(h('p', { class: 'fch-hint' }, touch
        ? T('Drag anywhere to steer · the yellow button is your power', 'Sleep ergens om te sturen · de gele knop is je kracht')
        : T('Mouse or arrows to steer · E or right-click: power · Space: dash · P: pause', 'Muis of pijltjes om te sturen · E of rechtermuisknop: kracht · spatie: sprint · P: pauze')));
      let shownTier = -1;
      function showAnimal() {
        if (shownTier === me.k) return;
        shownTier = me.k;
        const P = POW[me.k];
        powBtn.replaceChildren(h('span', { html: svgIcon(P.icon) }), h('span', null, P.name));
        powBtn.setAttribute('aria-label', T(`Power: ${P.name}`, `Kracht: ${P.name}`));
        card.replaceChildren(h('span', { class: 'fch-ico', html: svgIcon(P.icon) }),
          h('div', null, h('b', null, `${SP[me.k].name} · ${P.name}`), h('p', null, P.desc), h('p', null, T(`Talent: ${P.talent}`, `Talent: ${P.talent}`))));
        bar.set('a', SP[me.k].name);
      }
      showAnimal();

      let g = cv.getContext('2d');
      let VW = 600, VH = 400, dpr = 1;
      function fit() {
        const r = wrap.getBoundingClientRect();
        VW = Math.max(200, r.width || 600); VH = Math.max(200, r.height || 400);
        dpr = Math.min(2.5, devicePixelRatio || 1);
        cv.width = Math.round(VW * dpr); cv.height = Math.round(VH * dpr);
      }
      fit();
      if (typeof ResizeObserver === 'function') {
        const ro = new ResizeObserver(fit);
        ro.observe(wrap);
        ctx.cleanup(() => ro.disconnect());
      } else ctx.on(window, 'resize', fit);

      /* ---------- input ---------- */
      let state = 'ready', ended = false;
      const keys = ctx.input ? ctx.input.buttons({ left: ['ArrowLeft', 'a'], right: ['ArrowRight', 'd'], up: ['ArrowUp', 'w'], down: ['ArrowDown', 's'], dash: [' ', 'Shift'], power: ['e', 'q'], pause: ['p'], c1: ['1'], c2: ['2'], c3: ['3'] }) : null;
      const held = (k) => !!(keys && keys.held(k));
      const aim = { on: false, x: 0, y: 0, down: null };
      let wantPower = false, wantDash = false;
      const local = (e) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
      // a finger or a pen steers with a stick that appears where you touch; the mouse aims at a spot
      let stick = null;
      const stickEnd = () => { stick = null; joy.hidden = true; };
      ctx.on(cv, 'pointerdown', (e) => {
        e.preventDefault();
        if (state === 'ready' || state === 'paused') { begin(); return; }
        if (e.button === 2) { wantPower = true; return; }
        if (e.pointerType !== 'mouse') {
          if (stick) return; // a second finger does not take over the stick
          try { cv.setPointerCapture(e.pointerId); } catch (_e) { /* not supported */ }
          const p = local(e);
          stick = { id: e.pointerId, x0: p.x, y0: p.y, x: p.x, y: p.y };
          joy.style.left = p.x + 'px'; joy.style.top = p.y + 'px'; joy.firstChild.style.transform = ''; joy.hidden = false;
          return;
        }
        try { cv.setPointerCapture(e.pointerId); } catch (_e) { /* not supported */ }
        aim.down = e.pointerId;
        const p = local(e); aim.x = p.x; aim.y = p.y; aim.on = true;
      });
      ctx.on(cv, 'pointermove', (e) => {
        if (stick && e.pointerId === stick.id) {
          const p = local(e); stick.x = p.x; stick.y = p.y;
          const dx = p.x - stick.x0, dy = p.y - stick.y0, d = Math.hypot(dx, dy), k = d > 40 ? 40 / d : 1;
          joy.firstChild.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
          return;
        }
        if (e.pointerType === 'mouse') aim.on = true;
        else if (e.pointerId !== aim.down) return;
        const p = local(e); aim.x = p.x; aim.y = p.y;
      });
      const up = (e) => {
        if (stick && e.pointerId === stick.id) { stickEnd(); return; }
        if (e.pointerId === aim.down) { aim.down = null; if (e.pointerType !== 'mouse') aim.on = false; }
      };
      ctx.on(cv, 'pointerup', up);
      ctx.on(cv, 'pointercancel', up);
      ctx.on(cv, 'pointerleave', (e) => { if (e.pointerType === 'mouse' && aim.down == null) aim.on = false; });
      ctx.on(cv, 'contextmenu', (e) => e.preventDefault());
      const press = (fn) => (e) => { e.preventDefault(); e.stopPropagation(); if (state === 'play') fn(); else begin(); };
      const doPower = press(() => { wantPower = true; }), doDash = press(() => { wantDash = true; });
      ctx.on(powBtn, 'pointerdown', doPower);
      ctx.on(dashBtn, 'pointerdown', doDash);
      ctx.on(powBtn, 'click', (e) => { if (e.detail === 0) doPower(e); });
      ctx.on(dashBtn, 'click', (e) => { if (e.detail === 0) doDash(e); });
      let camS = 1, camX = me.x, camY = me.y;
      function steerInput() {
        const dx = (held('right') ? 1 : 0) - (held('left') ? 1 : 0), dy = (held('down') ? 1 : 0) - (held('up') ? 1 : 0);
        if (dx || dy) return [dx, dy];
        if (stick) {
          const sx = stick.x - stick.x0, sy = stick.y - stick.y0, d = Math.hypot(sx, sy);
          if (d < 6) return [0, 0];
          const m = Math.min(1, (d * (ctx.tune('sens') || 1)) / 44);
          return [(sx / d) * m, (sy / d) * m];
        }
        if (!aim.on) return [0, 0];
        // the aim is relative to where you are drawn: about the middle of the view
        const sx = aim.x - (VW / 2 + (me.x - camX) * camS), sy = aim.y - (VH / 2 + (me.y - camY) * camS), d = Math.hypot(sx, sy), r = W.R(me) * camS;
        if (d < r * 0.7) return [0, 0];
        const m = Math.min(1, (d - r * 0.7) / Math.max(40, r * 2));
        return [(sx / d) * m, (sy / d) * m];
      }

      /* ---------- overlay, pause, the end ---------- */
      const ov = h('div', { class: 'overlay' });
      const showOverlay = (title, text) => { ov.replaceChildren(h('div', null, h('h3', null, title), h('p', null, text))); if (!ov.parentNode) wrap.appendChild(ov); };
      showOverlay(isLevel ? `Level ${ctx.session.level}` : T('Tap to start', 'Tik om te starten'),
        isLevel ? goalText(goal, need, LEN, start) : T('Eat what is smaller, flee from what is bigger. Every animal has its own power.', 'Eet wat kleiner is, vlucht voor wat groter is. Elk dier heeft een eigen kracht.'));
      ctx.on(ov, 'pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); begin(); });
      function begin() {
        if (state === 'ready') {
          state = 'play'; ov.remove(); ctx.sfx.tap();
          banner(T(`You are ${aName(me.k)}`, `Je bent een ${low(me.k)}`), isLevel ? goalText(goal, need, LEN, start) : T('Eat seeds and berries to grow', 'Eet zaadjes en bessen om te groeien'));
        } else if (state === 'paused') { state = 'play'; ov.remove(); }
      }
      function pause() {
        if (state !== 'play' || W.over || ended) return;
        state = 'paused'; aim.on = false; aim.down = null; stickEnd();
        showOverlay(T('Paused', 'Pauze'), T('Tap to continue', 'Tik om verder te gaan'));
      }
      ctx.on(document, 'visibilitychange', () => { if (document.hidden) pause(); });
      ctx.on(window, 'blur', pause);
      const unhold = App.wake && App.wake.hold ? App.wake.hold() : null;
      if (unhold) ctx.cleanup(unhold);

      function goalMet() {
        if (!isLevel) return false;
        if (goal === 'tier') return me.t >= need;
        if (goal === 'eat') return W.kills >= need;
        if (goal === 'score') return me.xp >= need;
        return W.time >= LEN && me.alive;
      }
      function goalValue() {
        if (goal === 'tier') return `${SP[Math.min(me.t, need)].name} / ${SP[need].name}`;
        if (goal === 'eat') return `${Math.min(W.kills, need)} / ${need}`;
        if (goal === 'score') return `${fmt(Math.min(me.xp, need))} / ${fmt(need)}`;
        return mmss(Math.max(0, LEN - W.time));
      }
      function end(why) {
        if (ended) return;
        ended = true;
        const score = Math.round(W.topXp), alive = why !== 'eaten', survived = alive && W.deaths === 0, met = isLevel && alive && goalMet();
        if (why === 'eaten') { banner(T(`Eaten by ${aName(W.eatenBy.k)}`, `Opgegeten door een ${low(W.eatenBy.k)}`), W.eatenBy.name || ''); ctx.sfx.bad(); ctx.vibrate([30, 40, 30]); }
        else if (why === 'goal') { banner(T('Goal reached!', 'Doel gehaald!'), ''); ctx.sfx.good(); }
        else { banner(T('Time is up!', 'De tijd is om!'), T(`You made it as ${aName(me.k)}`, `Je hebt het gehaald als ${low(me.k)}`)); ctx.sfx.good(); }
        const rank = W.ranking();
        ctx.timeout(() => {
          state = 'over';
          let title;
          if (isLevel) title = met ? T('Level done!', 'Level gehaald!') : why === 'eaten' ? T('Eaten!', 'Opgegeten!') : T('Not quite', 'Net niet');
          else if (best && score > best) title = T('New best', 'Nieuw record');
          else title = why === 'eaten' ? T('Eaten!', 'Opgegeten!') : me.t === TOP ? T('Top of the chain!', 'Top van de keten!') : T('You survived!', 'Je hebt het overleefd!');
          ctx.finish({
            win: isLevel ? met : alive, score, title,
            text: T(`You grew into ${aName(W.peakK)} and ate ${W.kills} ${W.kills === 1 ? 'creature' : 'creatures'}.`,
              `Je groeide uit tot ${low(W.peakK)} en at ${W.kills} ${W.kills === 1 ? 'beestje' : 'beestjes'}.`),
            stats: [['Score', fmt(score)], [T('Biggest animal', 'Grootste dier'), SP[W.peakK].name], [T('Creatures eaten', 'Beestjes gegeten'), String(W.kills)],
              [T('Place', 'Plek'), alive ? `${rank.place} / ${rank.n}` : '–'], [T('Time', 'Tijd'), mmss(W.time)]]
              .concat(W.lives > 1 ? [[T('Lives lost', 'Levens kwijt'), `${W.deaths} / ${W.lives}`]] : []),
            data: { peak: W.peak, tier: me.t, kills: W.kills, survived, time: Math.round(W.time), powers: bits(W.powers), tongue: W.tongue, swoop: W.swoop, roar: W.roar, pounce: W.pounce, been: W.been, homes: W.homes, saves: W.saves, kos: W.kos, deaths: W.deaths, goalMet: met, left: Math.max(0, (LEN - W.time) / LEN) },
          });
        }, 1600);
      }

      /* ---------- feedback from the world's events ---------- */
      const parts = [], pops = [], rings = [];
      let ban = { text: '', sub: '', t: 0 }, shake = 0;
      function banner(text, sub) { ban = { text, sub: sub || '', t: 2.4 }; }
      function burst(x, y, n, cols, sp) {
        if (rm() || parts.length > 400) return;
        for (let i = 0; i < n; i++) {
          const a = fxr.next() * TAU, s = sp * (0.4 + fxr.next());
          parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.55, max: 0.55, col: cols[i % cols.length], s: 2 + fxr.next() * 3 });
        }
      }
      const near = (x, y) => Math.abs(x - me.x) < VW / camS && Math.abs(y - me.y) < VH / camS;
      const POW_TONE = { scent: 520, yuck: 300, sting: 940, shell: 200, web: 640, burrow: 170, tongue: 880, camo: 420, screech: 1250, spikes: 260, strike: 600, leap: 560, pounce: 680, swoop: 740, charge: 230, roar: 110,
        flick: 820, pinch: 700, ink: 240, dive: 190, frenzy: 330, breach: 150, tunnel: 280, slide: 460, dance: 600, tusk: 140, sniff: 760, dart: 1040, dig: 210, soar: 660, spit: 360 };
      function events() {
        for (const e of W.ev) {
          const c = e.c || e.big;
          switch (e.k) {
            case 'plant':
              if (c.me) {
                pops.push({ x: e.x, y: e.y, text: '+' + e.xp, life: 0.8, big: e.kind === GOLD });
                ctx.tone(700 + e.kind * 160, 0.04, 'sine', 0.022);
                if (e.kind === GOLD) { burst(e.x, e.y, 18, ['#F2C641', '#FBF6EA'], 200); banner(T('Golden berry!', 'Gouden bes!'), '+' + e.xp); }
              }
              break;
            case 'eat':
              if (near(e.small.x, e.small.y)) burst(e.small.x, e.small.y, 10, ['#FBF6EA', '#D6453D', '#F2C641'], 160);
              if (e.big.me) {
                pops.push({ x: e.small.x, y: e.small.y, text: '+' + PREY_XP[e.small.t], life: 1, big: true });
                ctx.tone(220, 0.1, 'square', 0.04); ctx.timeout(() => ctx.tone(330, 0.1, 'square', 0.04), 70);
              }
              break;
            case 'evolve':
              if (c.me) {
                burst(me.x, me.y, 26, ['#F2C641', '#FBF6EA', '#6CCB7A'], 240);
                rings.push({ x: me.x, y: me.y, r: W.R(me), max: W.R(me) * 4, life: 0.6 });
                banner(T(`You are ${aName(me.k)}!`, `Je bent een ${low(me.k)}!`), T(`New power: ${POW[me.k].name}`, `Nieuwe kracht: ${POW[me.k].name}`));
                [523, 659, 784, 1047].forEach((fq, i) => ctx.timeout(() => ctx.tone(fq, 0.12, 'triangle', 0.05), i * 80));
                ctx.vibrate(25);
              }
              break;
            case 'shrink':
              banner(T('Too hungry: you shrank!', 'Te veel honger: je bent gekrompen!'), T(`Back to ${aName(me.k)}`, `Terug naar ${low(me.k)}`));
              ctx.sfx.bad();
              break;
            case 'power':
              if (c.me) { ctx.tone(POW_TONE[e.key] || 500, 0.12, 'triangle', 0.05); ctx.tutorialStep('power'); }
              break;
            case 'spit': case 'prick': case 'bounce': case 'tail': case 'sting': case 'venom':
              if (near(e.small.x, e.small.y)) burst(e.small.x, e.small.y, 8, e.k === 'prick' ? ['#5C4330', '#FBF6EA'] : e.k === 'venom' ? ['#8CC063', '#4F7A2A'] : ['#F2C641', '#D6453D'], 150);
              if (e.small.me) {
                const msg = { spit: T('Spat out! Yuck!', 'Uitgespuugd! Bah!'), prick: T('Ouch, spikes!', 'Au, stekels!'), bounce: T('Bounced off your shell', 'Afgeketst op je schild'), tail: T('You dropped your tail!', 'Je liet je staart vallen!'), sting: T('Stung it!', 'Gestoken!'), venom: T('Venomed it!', 'Gif uitgedeeld!') }[e.k];
                pops.push({ x: me.x, y: me.y - W.R(me) - 10, text: msg, life: 1.4, big: true });
                ctx.tone(480, 0.1, 'triangle', 0.05); ctx.timeout(() => ctx.tone(720, 0.12, 'triangle', 0.05), 90);
              } else if (e.big.me) {
                pops.push({ x: me.x, y: me.y - W.R(me) - 10, text: { spit: T('Yuck!', 'Bah!'), prick: T('Ouch!', 'Au!'), bounce: T('Bonk!', 'Boink!'), tail: T('Only the tail…', 'Alleen de staart…'), sting: T('Ouch, a sting!', 'Au, een angel!'), venom: T('Venom!', 'Gif!') }[e.k], life: 1.2, big: true });
                ctx.tone(150, 0.15, 'sawtooth', 0.04);
                if (e.k === 'prick') shake = 10;
              }
              break;
            case 'land':
              if (near(c.x, c.y)) {
                rings.push({ x: c.x, y: c.y, r: W.R(c), max: W.R(c) * (e.splash ? 3.4 : 2.2), life: 0.45, col: e.splash ? '#BFE3F2' : undefined, w: e.splash ? 5 : 3 });
                if (e.splash) burst(c.x, c.y, 20, ['#BFE3F2', '#FBF6EA', '#4FA3C7'], 240);
                if (c.me) { shake = e.splash ? 10 : 6; ctx.tone(160, 0.18, 'sine', 0.06); }
              }
              break;
            case 'screech': case 'roar':
              if (near(c.x, c.y)) {
                const roar = e.k === 'roar';
                rings.push({ x: c.x, y: c.y, r: W.R(c), max: e.reach, life: 0.55, col: roar ? '#F2C641' : '#CDB8F0', w: roar ? 5 : 3 });
                if (!roar) rings.push({ x: c.x, y: c.y, r: W.R(c), max: e.reach * 0.6, life: 0.45, col: '#CDB8F0' });
                if (roar) shake = Math.max(shake, c.me ? 9 : 4);
              }
              if (c.me && e.n) pops.push({ x: me.x, y: me.y - W.R(me) - 10, text: T(`${e.n} dazed!`, `${e.n} versuft!`), life: 1.2, big: true });
              else if (!c.me && me.stun > 0 && near(c.x, c.y)) pops.push({ x: me.x, y: me.y - W.R(me) - 10, text: T('Dazed!', 'Versuft!'), life: 1.2, big: true });
              break;
            case 'pounce':
              if (near(c.x, c.y)) burst(c.x, c.y, 10, ['#E07A2E', '#FBF6EA'], 160);
              break;
            case 'choose':
              [523, 659, 784].forEach((fq, i) => ctx.timeout(() => ctx.tone(fq, 0.1, 'triangle', 0.045), i * 70));
              break;
            case 'tusk':
              if (near(c.x, c.y)) { rings.push({ x: c.x, y: c.y, r: W.R(c), max: e.reach, life: 0.45, col: '#FBF6EA', w: 5 }); if (c.me) shake = 7; }
              break;
            case 'hit':
              if (near(e.x.x, e.x.y)) burst(e.x.x, e.x.y, 8, e.kind === 'dart' ? ['#7A3E8A', '#FBF6EA'] : ['#F2EFE8', '#D2A35E'], 130);
              if (e.x.me) pops.push({ x: me.x, y: me.y - W.R(me) - 10, text: T('Hit! Dazed', 'Geraakt! Versuft'), life: 1.2, big: true });
              else if (c.me) { pops.push({ x: e.x.x, y: e.x.y - 20, text: T('Hit!', 'Raak!'), life: 1, big: true }); ctx.tone(620, 0.08, 'square', 0.035); }
              break;
            case 'pinch':
              if (near(e.x.x, e.x.y)) burst(e.x.x, e.x.y, 6, ['#D9573B', '#FBF6EA'], 120);
              if (c.me) pops.push({ x: e.x.x, y: e.x.y - 20, text: T('Got you!', 'Vast!'), life: 1, big: true });
              break;
            case 'popup':
              if (near(c.x, c.y)) { burst(c.x, c.y, 12, ['#FBF6EA', '#B9CCD8'], 150); rings.push({ x: c.x, y: c.y, r: W.R(c), max: W.R(c) * 2.4, life: 0.35 }); }
              break;
            case 'dug':
              if (near(c.x, c.y)) burst(c.x, c.y, 14, ['#B58B55', '#8E6A3E', '#F2E3C6'], 170);
              if (c.me) { pops.push({ x: me.x, y: me.y - W.R(me) - 10, text: T('Grubs!', 'Larven!'), life: 1.1, big: true }); ctx.tone(500, 0.08, 'triangle', 0.04); }
              break;
            case 'carrion':
              pops.push({ x: me.x, y: me.y - W.R(me) - 10, text: '+' + e.xp, life: 1, big: true });
              break;
            case 'golden':
              banner(T('A golden berry!', 'Een gouden bes!'), T('Follow the gold arrow', 'Volg de gouden pijl'));
              ctx.tone(988, 0.1, 'sine', 0.04); ctx.timeout(() => ctx.tone(1319, 0.14, 'sine', 0.04), 100);
              break;
            case 'dash':
              ctx.tone(380, 0.08, 'triangle', 0.035);
              break;
            case 'wound':
              if (near(e.small.x, e.small.y)) burst(e.small.x, e.small.y, 7, ['#D6453D', '#FBF6EA'], 130);
              if (e.small.me) { pops.push({ x: me.x, y: me.y - W.R(me) - 10, text: T('Bitten! Run!', 'Gebeten! Wegwezen!'), life: 1.2, big: true }); shake = 7; ctx.tone(170, 0.14, 'sawtooth', 0.04); ctx.vibrate(20); }
              else if (e.big.me) { pops.push({ x: e.small.x, y: e.small.y - 20, text: T('Bite again!', 'Nog een hap!'), life: 1, big: true }); ctx.tone(260, 0.08, 'square', 0.035); }
              break;
            case 'nip':
              if (near(e.x.x, e.x.y)) burst(e.x.x, e.x.y, 6, ['#D6453D', '#FBF6EA'], 120);
              if (c.me) { pops.push({ x: e.x.x, y: e.x.y - W.R(e.x) - 12, text: '−' + e.dmg, life: 0.9, big: true }); ctx.tone(540, 0.07, 'square', 0.035); }
              break;
            case 'ko':
              if (near(e.x.x, e.x.y)) { burst(e.x.x, e.x.y, 22, [SP[e.x.k].col, '#FBF6EA', '#D6453D'], 220); rings.push({ x: e.x.x, y: e.x.y, r: W.R(e.x), max: W.R(e.x) * 3, life: 0.5, col: '#D6453D', w: 4 }); }
              if (c.me) {
                pops.push({ x: e.x.x, y: e.x.y, text: '+' + e.xp, life: 1, big: true });
                banner(T(`You took down ${aName(e.x.k)}!`, `Je hebt een ${low(e.x.k)} geveld!`), T('Bitten in the tail until it fell', 'In de staart gebeten tot hij viel'));
                [392, 523, 659].forEach((fq, i) => ctx.timeout(() => ctx.tone(fq, 0.1, 'square', 0.04), i * 70));
                shake = 8;
              }
              break;
            case 'down':
              banner(T(`Eaten by ${aName(e.by.k)}`, `Opgegeten door een ${low(e.by.k)}`),
                e.left === 1 ? T('Last life · back in 2 s', 'Laatste leven · over 2 s terug') : T(`${e.left} lives left · back in 2 s`, `Nog ${e.left} levens · over 2 s terug`));
              burst(me.x, me.y, 20, [SP[me.k].col, '#FBF6EA'], 200);
              ctx.sfx.bad(); ctx.vibrate([30, 40, 30]);
              break;
            case 'respawn':
              camX = me.x; camY = me.y;
              rings.push({ x: me.x, y: me.y, r: W.R(me), max: W.R(me) * 4, life: 0.6 });
              banner(T(`Back as ${aName(me.k)}`, `Terug als ${low(me.k)}`), T('Grow back up!', 'Groei weer op!'));
              [392, 523, 659].forEach((fq, i) => ctx.timeout(() => ctx.tone(fq, 0.1, 'triangle', 0.045), i * 80));
              break;
            case 'end':
              burst(me.x, me.y, 20, [SP[me.k].col, '#FBF6EA'], 200);
              break;
          }
        }
        W.ev.length = 0;
      }

      /* ---------- the loop ---------- */
      let shownLeft = -1, shownXp = -1, shownGoal = '', lastCd = -1, lastDcd = -1, lastAct = '', pickLeft = -1, hunters = 0, warned = -9;
      /** A low warning (at most every 4 s) when one more creature starts hunting you. */
      function watchHunters() {
        let n = 0;
        for (const c of W.all) if (c.alive && !c.me && c.goal === me && c.mode === 'chase') n++;
        if (n > hunters && me.alive && !W.over && W.time - warned > 4) {
          warned = W.time;
          ctx.tone(196, 0.12, 'sawtooth', 0.03); ctx.timeout(() => ctx.tone(156, 0.16, 'sawtooth', 0.03), 110);
          pops.push({ x: me.x, y: me.y - W.R(me) - 10, text: T('Hunted!', 'Opgejaagd!'), life: 1.1, big: true });
        }
        hunters = n;
      }
      /** How long the power that is on right now lasts. */
      const FIELD = { scent: 'scent', yuck: 'yuck', sting: 'sting', shell: 'shell', burrow: 'burrow', camo: 'camo', spikes: 'spikes', strike: 'strike', leap: 'air', swoop: 'air', charge: 'charge',
        flick: 'air', ink: null, dive: 'burrow', frenzy: 'frenzy', breach: 'air', tunnel: 'burrow', slide: 'slide', dance: 'dance', sniff: 'sniff', dig: 'dig', soar: 'air' };
      function activeLeft(c) {
        const key = POW[c.k].key;
        if (key === 'ink') { const q = W.clouds.findLast((x) => x.by === c); return q ? Math.max(0, q.life) : 0; }
        const f = FIELD[key];
        return f ? Math.max(0, c[f] || 0) : 0;
      }
      /** The animals you can become now, each drawn on a little card. */
      function showPick() {
        pickLeft = -1;
        const opts = W.pick;
        pickBox.replaceChildren(h('div', { class: 'fch-pick-t' }, T('Choose your next animal', 'Kies je volgende dier')),
          h('div', { class: 'fch-pick-row' }, ...opts.map((k, i) => {
            const b = h('button', { type: 'button', class: 'fch-pick-b', 'aria-label': `${SP[k].name}: ${POW[k].name}. ${POW[k].desc}` },
              thumb(k), h('b', null, SP[k].name), h('span', null, `${POW[k].name} · ${BIOMES[SP[k].home[0]]}`), h('kbd', null, String(i + 1)));
            ctx.on(b, 'pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); });
            ctx.on(b, 'click', (e) => { e.preventDefault(); e.stopPropagation(); W.choose(k); });
            return b;
          })));
        pickBox.hidden = false;
      }
      function thumb(k) {
        const c = h('canvas', { width: 112, height: 112, class: 'fch-thumb', 'aria-hidden': 'true' }), tg = c.getContext('2d');
        const save = g; g = tg;
        g.setTransform(2, 0, 0, 2, 0, 0); g.translate(28, 28); g.rotate(-Math.PI / 2);
        animal({ k, t: SP[k].t, air: 0, yuck: 0, shell: 0, camo: 0, spikes: 0, tail: 0, burrow: 0, sting: 0, strike: 0, charge: 0, slide: 0, dig: 0 }, 17, 0, LIGHT + Math.PI / 2);
        g = save;
        return c;
      }
      ctx.loop((dt) => {
        if (state === 'play' && document.querySelector('.modal-bg')) pause(); // the game menu or the gear is open
        if (keys) {
          if (keys.pressed('pause')) { if (state === 'play') pause(); else begin(); }
          else {
            const pw = keys.pressed('power'), da = keys.pressed('dash'); // read both every frame, so neither is lost
            if (state === 'play') { if (pw) wantPower = true; if (da) wantDash = true; }
            else if ((pw || da) && (state === 'ready' || state === 'paused')) begin();
            ['c1', 'c2', 'c3'].forEach((n, i) => { if (keys.pressed(n) && state === 'play' && W.pick && W.pick[i] != null) W.choose(W.pick[i]); });
          }
        }
        dt = Math.min(dt, 0.1);
        if (state === 'play') {
          const n = Math.max(1, Math.ceil(dt / STEP));
          const [dx, dy] = steerInput();
          for (let i = 0; i < n; i++) {
            W.step(dt / n, { dx, dy, dash: wantDash && i === 0, power: wantPower && i === 0 });
            if (i === 0) { wantDash = false; wantPower = false; }
          }
          events();
          watchHunters();
          if (!ended) {
            if (W.over) end('eaten');
            else if (isLevel && goal !== 'survive' && goalMet()) end('goal');
            else if (W.time >= LEN) end('time');
          }
          const left = Math.ceil(LEN - W.time);
          if (left !== shownLeft) { shownLeft = left; bar.set('t', mmss(left)); }
          const xp = Math.round(W.topXp);
          if (xp !== shownXp) { shownXp = xp; bar.set('s', fmt(xp)); if (!isLevel && best && xp > best) bar.set('b', fmt(xp)); }
          if (isLevel) { const gv = goalValue(); if (gv !== shownGoal) { shownGoal = gv; bar.set('g', gv); } }
          showAnimal();
        }
        // cooldown rings on the buttons
        const cd = me.pcd > 0 ? Math.round((me.pcd / (POW[me.k].cd * ctx.tune('pcd'))) * 50) / 50 : 0;
        if (cd !== lastCd) { lastCd = cd; powBtn.style.setProperty('--cd', String(cd)); powBtn.setAttribute('aria-disabled', cd > 0 ? 'true' : 'false'); }
        // while a power lasts, the button counts down its seconds
        const act = activeLeft(me), actTxt = act > 0 ? (act < 10 ? act.toFixed(1) : String(Math.ceil(act))).replace('.', App.lang === 'nl' ? ',' : '.') + ' s' : '';
        if (actTxt !== lastAct) { lastAct = actTxt; powLeft.textContent = actTxt; powBtn.classList.toggle('on', !!actTxt); }
        if (W.pick && pickBox.hidden) showPick();
        else if (!W.pick && !pickBox.hidden) pickBox.hidden = true;
        if (W.pick) { const left = Math.ceil(W.pickT); if (left !== pickLeft) { pickLeft = left; const t = pickBox.querySelector('.fch-pick-t'); if (t) t.textContent = T(`Choose your next animal · ${left} s`, `Kies je volgende dier · ${left} s`); } }
        const dcd = me.cd > 0 ? Math.round((me.cd / (ctx.tune('dash') * (QUICK_DASH.includes(me.k) ? 0.6 : 1))) * 50) / 50 : 0;
        if (dcd !== lastDcd) { lastDcd = dcd; dashBtn.style.setProperty('--cd', String(dcd)); dashBtn.setAttribute('aria-disabled', dcd > 0 ? 'true' : 'false'); }
        for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.92; p.vy *= 0.92; p.life -= dt; }
        for (let i = parts.length - 1; i >= 0; i--) if (parts[i].life <= 0) parts.splice(i, 1);
        for (const p of pops) { p.y -= 30 * dt; p.life -= dt; }
        for (let i = pops.length - 1; i >= 0; i--) if (pops[i].life <= 0) pops.splice(i, 1);
        for (const r of rings) { r.life -= dt; r.r += (r.max - r.r) * Math.min(1, dt * 10); }
        for (let i = rings.length - 1; i >= 0; i--) if (rings[i].life <= 0) rings.splice(i, 1);
        if (ban.t > 0) ban.t -= dt;
        shake = Math.max(0, shake - dt * 30);
        draw(dt);
      });

      /* ---------- drawing ---------- */
      const circle = (x, y, r) => { g.beginPath(); g.arc(x, y, Math.max(0.1, r), 0, TAU); };
      const ell = (x, y, rx, ry) => { g.beginPath(); g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, TAU); };
      /* Animals are lit from the top left of the world, so they look round. `lit` is the light spot in the frame the
         animal is drawn in, set only while an animal is drawn: every part then gets a soft gradient of its own colour. */
      const LIGHT = -Math.PI * 0.75, tones = new Map();
      let lit = null;
      function tone(hex, f) { // f > 0 towards white, f < 0 towards ink
        const key = hex + f;
        let v = tones.get(key);
        if (!v) {
          const n = parseInt(hex.slice(1), 16), to = f > 0 ? [255, 250, 236] : [35, 31, 42], k = Math.abs(f);
          v = `rgb(${[n >> 16, (n >> 8) & 255, n & 255].map((c, i) => Math.round(c + (to[i] - c) * k)).join(',')})`;
          tones.set(key, v);
        }
        return v;
      }
      const fillStroke = (fill, lw) => {
        if (lit && fill.length === 7 && fill[0] === '#') {
          const q = g.createRadialGradient(lit.x, lit.y, lit.r * 0.05, lit.x * 0.2, lit.y * 0.2, lit.r * 1.3);
          q.addColorStop(0, tone(fill, 0.32)); q.addColorStop(0.42, fill); q.addColorStop(1, tone(fill, -0.26));
          g.fillStyle = q;
        } else g.fillStyle = fill;
        g.fill(); g.lineWidth = lw; g.strokeStyle = INK; g.stroke();
      };
      const line = (x1, y1, x2, y2) => { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
      function legs(r, n, len, wig, lw) {
        g.strokeStyle = INK; g.lineWidth = lw; g.lineCap = 'round';
        for (let i = 0; i < n; i++) {
          const px = (i - (n - 1) / 2) * r * 0.42, sw = Math.sin(wig + i * 2.1) * r * 0.18;
          line(px, 0, px + sw + r * 0.1, -r * len); line(px, 0, px - sw + r * 0.1, r * len);
        }
      }
      function spikeBall(r, lw, n, inner, outer, col) {
        g.beginPath();
        for (let i = 0; i <= n * 2; i++) { const a = (i / (n * 2)) * TAU, rr = i % 2 ? r * outer : r * inner; const x = Math.cos(a) * rr, y = Math.sin(a) * rr; if (i) g.lineTo(x, y); else g.moveTo(x, y); }
        g.closePath(); fillStroke(col, lw);
      }
      /** An eye or a nose: an ink dot with a little shine where the light falls. */
      function dot(x, y, rr) {
        rr *= 1.2;
        g.fillStyle = INK; circle(x, y, rr); g.fill();
        if (!lit) return;
        g.fillStyle = 'rgba(255,251,239,.9)'; circle(x + Math.cos(lit.a) * rr * 0.38, y + Math.sin(lit.a) * rr * 0.38, rr * 0.38); g.fill();
      }
      /** Draws creature c facing +x at the origin, with radius r; la is where the light comes from in that frame. */
      function animal(c, r, wig, la) {
        lit = { x: Math.cos(la) * r * 0.6, y: Math.sin(la) * r * 0.6, r, a: la };
        g.save();
        animalBody(c, r, wig);
        g.restore();
        lit = null;
      }
      function animalBody(c, r, wig) {
        const lw = Math.max(1.2, r * 0.09);
        g.lineJoin = 'round'; g.lineCap = 'round';
        switch (SP[c.k].id) {
          case 'ant':
            legs(r, 3, 1.05, wig, lw * 0.8);
            ell(-r * 0.55, 0, r * 0.5, r * 0.38); fillStroke('#4A2E22', lw);
            ell(0, 0, r * 0.28, r * 0.22); fillStroke('#5C3A2A', lw);
            ell(r * 0.5, 0, r * 0.3, r * 0.28); fillStroke('#4A2E22', lw);
            g.lineWidth = lw * 0.7; line(r * 0.7, -r * 0.1, r * 1.1, -r * 0.5); line(r * 0.7, r * 0.1, r * 1.1, r * 0.5);
            break;
          case 'ladybird': {
            const open = c.yuck > 0 ? 0.35 + Math.sin(wig * 3) * 0.1 : 0;
            legs(r, 3, 0.95, wig, lw * 0.8);
            circle(r * 0.62, 0, r * 0.38); fillStroke(INK, lw);
            for (const s of [-1, 1]) {
              g.save(); g.rotate(s * open);
              g.beginPath(); g.moveTo(r * 0.77, 0); g.arc(-r * 0.05, 0, r * 0.82, 0, s * Math.PI, s < 0); g.closePath();
              fillStroke(c.yuck > 0 ? '#F2715F' : '#D6453D', lw);
              g.fillStyle = INK;
              for (const [x, y, sz] of [[0.2, 0.42, 0.16], [-0.4, 0.36, 0.15], [-0.08, 0.18, 0.1]]) { circle(x * r, s * y * r, sz * r); g.fill(); }
              g.restore();
            }
            g.fillStyle = '#FBF6EA'; circle(r * 0.82, -r * 0.16, r * 0.08); g.fill(); circle(r * 0.82, r * 0.16, r * 0.08); g.fill();
            break;
          }
          case 'beetle':
            if (c.shell <= 0) {
              legs(r, 3, 1, wig, lw * 0.9);
              g.lineWidth = lw * 0.8; line(r * 0.95, -r * 0.12, r * 1.2, -r * 0.3); line(r * 0.95, r * 0.12, r * 1.2, r * 0.3);
              ell(r * 0.72, 0, r * 0.3, r * 0.3); fillStroke('#1F4F45', lw);
              ell(-r * 0.1, 0, r * 0.82, r * 0.64); fillStroke('#2E7D6B', lw);
            } else { // tucked in under the shell
              ell(0, 0, r * 0.92, r * 0.82); fillStroke('#245F52', lw * 1.3);
              g.strokeStyle = 'rgba(191,227,242,.9)'; g.lineWidth = lw; circle(0, 0, r * 1.05); g.stroke();
            }
            g.strokeStyle = INK; g.lineWidth = lw * 0.8; line(-r * 0.9, 0, r * 0.38, 0);
            g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = lw; g.beginPath(); g.ellipse(-r * 0.15, -r * 0.3, r * 0.4, r * 0.14, 0, Math.PI, TAU); g.stroke();
            break;
          case 'spider': {
            g.strokeStyle = INK; g.lineWidth = lw; g.lineCap = 'round';
            for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
              const a = -0.95 + i * 0.6 + Math.sin(wig + i * 1.7) * 0.12;
              const kx = Math.cos(a) * r * 0.75, ky = s * (Math.abs(Math.sin(a)) * r * 0.5 + r * 0.55);
              g.beginPath(); g.moveTo(r * 0.1, 0); g.lineTo(kx + r * 0.1, ky); g.lineTo(kx * 1.3 + r * 0.1, ky * 1.45); g.stroke();
            }
            circle(-r * 0.38, 0, r * 0.55); fillStroke('#5B4A6B', lw);
            circle(r * 0.36, 0, r * 0.32); fillStroke('#433650', lw);
            g.fillStyle = '#E8A33D'; circle(-r * 0.38, 0, r * 0.16); g.fill(); circle(-r * 0.7, 0, r * 0.09); g.fill();
            g.fillStyle = '#FBF6EA'; for (const y of [-0.12, 0.12]) { circle(r * 0.55, y * r, r * 0.07); g.fill(); }
            break;
          }
          case 'frog': {
            const k = Math.sin(wig) * 0.12;
            for (const s of [-1, 1]) {
              g.beginPath(); g.moveTo(-r * 0.4, s * r * 0.4); g.quadraticCurveTo(-r * (1.05 + k), s * r * 0.9, -r * (0.6 - k), s * r * 0.95); g.lineTo(-r * 0.2, s * r * 0.55);
              fillStroke('#3E8A4E', lw);
              ell(r * 0.45, s * r * 0.62, r * 0.2, r * 0.12); fillStroke('#3E8A4E', lw);
            }
            ell(0, 0, r * 0.82, r * 0.66); fillStroke('#4E9F5E', lw);
            g.fillStyle = '#6CCB7A'; ell(-r * 0.2, 0, r * 0.35, r * 0.25); g.fill();
            for (const s of [-1, 1]) {
              circle(r * 0.45, s * r * 0.36, r * 0.22); fillStroke('#4E9F5E', lw);
              g.fillStyle = '#FBF6EA'; circle(r * 0.5, s * r * 0.36, r * 0.14); g.fill();
              dot(r * 0.55, s * r * 0.36, r * 0.07);
            }
            break;
          }
          case 'lizard': {
            const sw = Math.sin(wig) * r * 0.25, tl = c.tail > 0 ? 0.62 : 1.65; // a stub while the tail grows back
            const skin = c.camo > 0 ? '#8CC063' : '#E8A33D';
            g.beginPath(); g.moveTo(-r * 0.4, -r * 0.16); g.quadraticCurveTo(-r * Math.min(1.1, tl), -r * 0.1 + sw, -r * tl, sw * 1.6 * (tl / 1.65)); g.quadraticCurveTo(-r * Math.min(1.1, tl), r * 0.1 + sw, -r * 0.4, r * 0.16);
            fillStroke(c.camo > 0 ? '#7DB357' : '#D9922E', lw);
            for (const [x, s] of [[0.3, -1], [0.3, 1], [-0.35, -1], [-0.35, 1]]) {
              const f = Math.sin(wig + x * 4 + s) * r * 0.12;
              g.lineWidth = lw * 1.6; g.strokeStyle = INK; line(x * r, 0, x * r + f, s * r * 0.55);
            }
            ell(0, 0, r * 0.62, r * 0.3); fillStroke(skin, lw);
            ell(r * 0.72, 0, r * 0.32, r * 0.23); fillStroke(skin, lw);
            g.fillStyle = c.camo > 0 ? '#5E9A45' : '#B5702A'; for (const x of [-0.35, -0.05, 0.25]) { circle(x * r, 0, r * 0.08); g.fill(); }
            dot(r * 0.82, -r * 0.13, r * 0.05); dot(r * 0.82, r * 0.13, r * 0.05);
            break;
          }
          case 'hedgehog': {
            if (c.spikes > 0) { // rolled up: spikes all round, the face tucked away
              g.rotate(wig * 0.6);
              spikeBall(r, lw, 14, 0.72, 1.08, '#5C4330');
              circle(0, 0, r * 0.62); fillStroke('#7A5A3E', lw);
              g.strokeStyle = 'rgba(35,31,42,.4)'; g.lineWidth = lw * 0.8;
              for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; line(Math.cos(a) * r * 0.2, Math.sin(a) * r * 0.2, Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5); }
              break;
            }
            g.beginPath();
            for (let i = 0, n = 22; i <= n; i++) {
              const a = Math.PI * 0.32 + (i / n) * Math.PI * 1.36, rr = i % 2 ? r * 0.98 : r * 0.72;
              const x = Math.cos(a) * rr - r * 0.05, y = Math.sin(a) * rr;
              if (i) g.lineTo(x, y); else g.moveTo(x, y);
            }
            g.closePath(); fillStroke('#5C4330', lw);
            circle(-r * 0.05, 0, r * 0.66); fillStroke('#8A6748', lw);
            ell(r * 0.55, 0, r * 0.4, r * 0.32); fillStroke('#E8C9A0', lw);
            dot(r * 0.95, 0, r * 0.08);
            circle(r * 0.62, -r * 0.14, r * 0.05); g.fill(); circle(r * 0.62, r * 0.14, r * 0.05); g.fill();
            break;
          }
          case 'bee': {
            g.beginPath(); g.moveTo(-r * 0.8, -r * 0.12); g.lineTo(-r * 1.18, 0); g.lineTo(-r * 0.8, r * 0.12); g.closePath(); fillStroke(INK, lw * 0.6);
            legs(r * 0.8, 3, 0.9, wig, lw * 0.7);
            ell(-r * 0.15, 0, r * 0.75, r * 0.5); fillStroke(c.sting > 0 ? '#FFD95A' : '#F2C641', lw);
            g.save(); ell(-r * 0.15, 0, r * 0.75, r * 0.5); g.clip(); g.fillStyle = INK; for (const x of [-0.62, -0.28]) g.fillRect(x * r, -r, r * 0.17, r * 2); g.restore();
            ell(-r * 0.15, 0, r * 0.75, r * 0.5); g.strokeStyle = INK; g.lineWidth = lw; g.stroke();
            circle(r * 0.62, 0, r * 0.3); fillStroke('#3A3036', lw);
            g.lineWidth = lw * 0.7; line(r * 0.82, -r * 0.1, r * 1.1, -r * 0.36); line(r * 0.82, r * 0.1, r * 1.1, r * 0.36);
            const fl = Math.sin(wig * 7) * 0.3;
            g.fillStyle = 'rgba(225,242,255,.78)'; g.strokeStyle = INK; g.lineWidth = lw * 0.6;
            for (const s of [-1, 1]) { g.save(); g.rotate(s * (0.45 + fl)); ell(-r * 0.05, s * r * 0.62, r * 0.46, r * 0.26); g.fill(); g.stroke(); g.restore(); }
            break;
          }
          case 'mouse': {
            if (c.burrow > 0) { // a heap of earth crawling along
              ell(0, 0, r * 0.95, r * 0.8); fillStroke('#7A5A3E', lw);
              g.fillStyle = '#5C4330';
              for (const [x, y, z] of [[-0.3, -0.2, 0.18], [0.25, 0.15, 0.15], [0.05, -0.35, 0.1], [-0.1, 0.3, 0.12], [0.45, -0.25, 0.08]]) { circle(x * r, y * r, z * r); g.fill(); }
              break;
            }
            const sw = Math.sin(wig) * r * 0.4;
            g.beginPath(); g.moveTo(-r * 0.7, 0); g.quadraticCurveTo(-r * 1.3, sw, -r * 1.8, -sw * 0.6);
            g.lineWidth = lw * 2.4; g.strokeStyle = INK; g.stroke(); g.lineWidth = lw * 1.1; g.strokeStyle = '#E8A3AE'; g.stroke();
            for (const [x, s] of [[0.35, -1], [0.35, 1], [-0.4, -1], [-0.4, 1]]) { ell(x * r + Math.sin(wig + x * 5 + s) * r * 0.1, s * r * 0.5, r * 0.13, r * 0.09); fillStroke('#E8A3AE', lw * 0.6); }
            ell(-r * 0.1, 0, r * 0.78, r * 0.55); fillStroke('#9A8F94', lw);
            ell(r * 0.55, 0, r * 0.42, r * 0.34); fillStroke('#A89DA2', lw);
            for (const s of [-1, 1]) { circle(r * 0.32, s * r * 0.4, r * 0.24); fillStroke('#A89DA2', lw); g.fillStyle = '#E8A3AE'; circle(r * 0.34, s * r * 0.4, r * 0.13); g.fill(); }
            dot(r * 0.72, -r * 0.15, r * 0.06); dot(r * 0.72, r * 0.15, r * 0.06);
            circle(r * 0.97, 0, r * 0.08); fillStroke('#E0679A', lw * 0.5);
            g.strokeStyle = 'rgba(35,31,42,.55)'; g.lineWidth = lw * 0.5;
            for (const s of [-1, 1]) for (const k of [-0.15, 0.15]) line(r * 0.9, s * r * 0.08, r * 1.25, s * r * (0.25 + k));
            break;
          }
          case 'bat': {
            const f = Math.sin(wig * 3) * 0.22;
            for (const s of [-1, 1]) {
              g.beginPath(); g.moveTo(r * 0.25, s * r * 0.15);
              g.lineTo(r * 0.15, s * r * (1.3 + f));
              g.quadraticCurveTo(-r * 0.1, s * r * 0.95, -r * 0.35, s * r * (1.15 + f * 0.6));
              g.quadraticCurveTo(-r * 0.45, s * r * 0.75, -r * 0.72, s * r * (0.85 + f * 0.4));
              g.quadraticCurveTo(-r * 0.55, s * r * 0.4, -r * 0.4, s * r * 0.15);
              g.closePath(); fillStroke('#5E4C72', lw);
              g.strokeStyle = 'rgba(35,31,42,.45)'; g.lineWidth = lw * 0.6;
              line(r * 0.2, s * r * 0.2, -r * 0.35, s * r * (1.15 + f * 0.6)); line(r * 0.2, s * r * 0.2, -r * 0.72, s * r * (0.85 + f * 0.4));
            }
            ell(-r * 0.12, 0, r * 0.48, r * 0.33); fillStroke('#4A3B5C', lw);
            for (const s of [-1, 1]) { g.beginPath(); g.moveTo(r * 0.3, s * r * 0.08); g.lineTo(r * 0.62, s * r * 0.32); g.lineTo(r * 0.5, s * r * 0.04); fillStroke('#4A3B5C', lw * 0.8); }
            circle(r * 0.4, 0, r * 0.24); fillStroke('#56466A', lw);
            g.fillStyle = '#F2C641'; circle(r * 0.52, -r * 0.1, r * 0.05); g.fill(); circle(r * 0.52, r * 0.1, r * 0.05); g.fill();
            break;
          }
          case 'snake': {
            const len = c.strike > 0 ? 3.3 : 2.6, n = 16, amp = r * (c.strike > 0 ? 0.1 : 0.32);
            const pts = [];
            for (let i = 0; i <= n; i++) { const u = i / n; pts.push([r * 0.6 - u * r * len, Math.sin(wig * 1.5 - u * 6) * amp * Math.min(1, u * 3)]); }
            const path = () => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); };
            path(); g.strokeStyle = INK; g.lineWidth = r * 0.6 + lw * 2; g.stroke();
            path(); g.strokeStyle = '#6E9A3A'; g.lineWidth = r * 0.6; g.stroke();
            path(); g.setLineDash([r * 0.18, r * 0.22]); g.strokeStyle = '#4F7A2A'; g.lineWidth = r * 0.2; g.stroke(); g.setLineDash([]);
            if (c.strike > 0 || Math.sin(wig * 2.3) > 0.5) {
              g.strokeStyle = '#D6453D'; g.lineWidth = lw * 0.8;
              line(r * 1.1, 0, r * 1.45, 0); line(r * 1.45, 0, r * 1.6, -r * 0.1); line(r * 1.45, 0, r * 1.6, r * 0.1);
            }
            ell(r * 0.8, 0, r * 0.42, r * 0.32); fillStroke('#7DAA45', lw);
            for (const s of [-1, 1]) { circle(r * 0.92, s * r * 0.17, r * 0.09); fillStroke('#F2C641', lw * 0.5); g.fillStyle = INK; ell(r * 0.92, s * r * 0.17, r * 0.025, r * 0.07); g.fill(); }
            break;
          }
          case 'rabbit': {
            const up = c.air > 0, hop = Math.abs(Math.sin(wig)) * r * 0.08;
            for (const s of [-1, 1]) { ell(-r * 0.4 - hop, s * r * 0.48, r * 0.36, r * 0.14); fillStroke('#B48D66', lw); }
            ell(-r * 0.1, 0, r * 0.72, r * 0.54); fillStroke('#C9A27A', lw);
            circle(-r * 0.82, 0, r * 0.22); fillStroke('#FBF6EA', lw);
            circle(r * 0.55, 0, r * 0.36); fillStroke('#D2AE87', lw);
            for (const s of [-1, 1]) {
              g.save(); g.translate(r * 0.42, s * r * 0.14); g.rotate(Math.PI + s * (up ? 0.75 : 0.22));
              ell(r * 0.48, 0, r * 0.52, r * 0.14); fillStroke('#D2AE87', lw);
              g.fillStyle = '#EDB0B8'; ell(r * 0.5, 0, r * 0.38, r * 0.07); g.fill();
              g.restore();
            }
            dot(r * 0.7, -r * 0.18, r * 0.06); dot(r * 0.7, r * 0.18, r * 0.06);
            circle(r * 0.9, 0, r * 0.07); fillStroke('#E0679A', lw * 0.5);
            break;
          }
          case 'fox': {
            const sw = Math.sin(wig) * r * 0.25;
            g.beginPath(); g.moveTo(-r * 0.5, -r * 0.2); g.quadraticCurveTo(-r * 1.15, -r * 0.5 + sw, -r * 1.65, sw); g.quadraticCurveTo(-r * 1.15, r * 0.5 + sw, -r * 0.5, r * 0.2);
            fillStroke('#E07A2E', lw);
            ell(-r * 1.47, sw * 0.98, r * 0.2, r * 0.15); fillStroke('#FBF6EA', lw * 0.8);
            for (const [x, s] of [[0.35, -1], [0.35, 1], [-0.35, -1], [-0.35, 1]]) { ell(x * r + Math.sin(wig + x * 5 + s) * r * 0.12, s * r * 0.4, r * 0.14, r * 0.1); fillStroke('#3A2A26', lw * 0.7); }
            ell(-r * 0.05, 0, r * 0.66, r * 0.4); fillStroke('#E07A2E', lw);
            g.beginPath(); g.moveTo(r * 1.08, 0); g.lineTo(r * 0.55, -r * 0.34); g.lineTo(r * 0.32, 0); g.lineTo(r * 0.55, r * 0.34); g.closePath(); fillStroke('#E8873A', lw);
            g.fillStyle = '#FBF6EA'; g.beginPath(); g.moveTo(r * 1.04, 0); g.lineTo(r * 0.7, -r * 0.18); g.lineTo(r * 0.62, 0); g.lineTo(r * 0.7, r * 0.18); g.closePath(); g.fill();
            for (const s of [-1, 1]) { g.beginPath(); g.moveTo(r * 0.55, s * r * 0.16); g.lineTo(r * 0.3, s * r * 0.5); g.lineTo(r * 0.36, s * r * 0.12); fillStroke('#3A2A26', lw * 0.8); }
            dot(r * 1.08, 0, r * 0.07); dot(r * 0.72, -r * 0.12, r * 0.05); dot(r * 0.72, r * 0.12, r * 0.05);
            break;
          }
          case 'badger': {
            for (const [x, s] of [[0.4, -1], [0.4, 1], [-0.4, -1], [-0.4, 1]]) { ell(x * r + Math.sin(wig + x * 5 + s) * r * 0.1, s * r * 0.55, r * 0.16, r * 0.12); fillStroke('#2E2A30', lw * 0.8); }
            ell(-r * 0.1, 0, r * 0.8, r * 0.58); fillStroke('#6B6670', lw);
            g.fillStyle = '#8A8590'; ell(-r * 0.25, 0, r * 0.5, r * 0.2); g.fill();
            ell(r * 0.62, 0, r * 0.4, r * 0.3); fillStroke('#FBF6EA', lw);
            g.save(); ell(r * 0.62, 0, r * 0.4, r * 0.3); g.clip(); g.fillStyle = INK;
            for (const s of [-1, 1]) { ell(r * 0.62, s * r * 0.17, r * 0.5, r * 0.07); g.fill(); }
            g.restore();
            for (const s of [-1, 1]) { circle(r * 0.3, s * r * 0.3, r * 0.09); fillStroke('#FBF6EA', lw * 0.7); }
            dot(r * 1.0, 0, r * 0.07);
            break;
          }
          case 'bear': {
            for (const [x, s] of [[0.45, -1], [0.45, 1], [-0.45, -1], [-0.45, 1]]) { circle(x * r + Math.sin(wig + x * 5 + s) * r * 0.09, s * r * 0.55, r * 0.2); fillStroke('#5E3E28', lw); }
            ell(-r * 0.1, 0, r * 0.76, r * 0.64); fillStroke('#7A5236', lw);
            g.fillStyle = '#8C6242'; ell(-r * 0.2, 0, r * 0.45, r * 0.32); g.fill();
            for (const s of [-1, 1]) { circle(r * 0.35, s * r * 0.34, r * 0.13); fillStroke('#7A5236', lw); g.fillStyle = '#5E3E28'; circle(r * 0.35, s * r * 0.34, r * 0.06); g.fill(); }
            circle(r * 0.55, 0, r * 0.38); fillStroke('#86603F', lw);
            ell(r * 0.86, 0, r * 0.18, r * 0.15); fillStroke('#D8B48A', lw * 0.8);
            dot(r * 0.99, 0, r * 0.06); dot(r * 0.64, -r * 0.16, r * 0.05); dot(r * 0.64, r * 0.16, r * 0.05);
            break;
          }
          /* ---------- the sea ---------- */
          case 'shrimp': {
            g.strokeStyle = INK; g.lineWidth = lw * 0.6;
            for (const s of [-1, 1]) { line(r * 0.6, s * r * 0.1, r * 1.5, s * r * (0.6 + Math.sin(wig + s) * 0.1)); for (let i = 0; i < 3; i++) line(-r * 0.2 + i * r * 0.25, 0, -r * 0.25 + i * r * 0.25, s * r * 0.55); }
            g.beginPath(); g.moveTo(-r * 0.9, 0); g.lineTo(-r * 1.35, -r * 0.4); g.lineTo(-r * 1.25, 0); g.lineTo(-r * 1.35, r * 0.4); g.closePath(); fillStroke('#E8806E', lw);
            for (let i = 3; i >= 0; i--) { ell(-r * 0.75 + i * r * 0.38, 0, r * (0.26 + i * 0.05), r * (0.24 + i * 0.04)); fillStroke(i % 2 ? '#F29A8A' : '#F5AE9F', lw); }
            dot(r * 0.62, -r * 0.18, r * 0.07); dot(r * 0.62, r * 0.18, r * 0.07);
            break;
          }
          case 'crab': {
            g.strokeStyle = INK; g.lineWidth = lw * 1.2;
            for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const x = -r * 0.35 + i * r * 0.3, f = Math.sin(wig + i * 2 + s) * r * 0.12; line(x, s * r * 0.4, x - r * 0.15 + f, s * r * 1.05); }
            for (const s of [-1, 1]) {
              g.strokeStyle = INK; g.lineWidth = lw * 1.4; line(r * 0.4, s * r * 0.45, r * 0.85, s * r * 0.75);
              circle(r * 0.95, s * r * 0.78, r * 0.26); fillStroke('#E06A4A', lw);
              g.fillStyle = '#8CC0D8'; g.beginPath(); g.moveTo(r * 1.2, s * r * 0.78); g.lineTo(r * 0.98, s * r * 0.7); g.lineTo(r * 0.98, s * r * 0.86); g.closePath(); g.fill();
            }
            ell(0, 0, r * 0.62, r * 0.75); fillStroke('#D9573B', lw);
            g.fillStyle = 'rgba(255,255,255,.35)'; ell(-r * 0.1, -r * 0.25, r * 0.25, r * 0.15); g.fill();
            for (const s of [-1, 1]) { g.lineWidth = lw * 0.8; line(r * 0.5, s * r * 0.15, r * 0.75, s * r * 0.22); circle(r * 0.78, s * r * 0.24, r * 0.09); fillStroke('#FBF6EA', lw * 0.5); }
            break;
          }
          case 'squid': {
            g.strokeStyle = INK; g.lineCap = 'round';
            for (let i = 0; i < 6; i++) {
              const y = (i - 2.5) * r * 0.14, w = Math.sin(wig * 2 + i) * r * 0.18;
              g.lineWidth = lw * 1.8; g.beginPath(); g.moveTo(-r * 0.3, y); g.quadraticCurveTo(-r * 0.9, y + w, -r * (1.3 + (i % 2) * 0.2), y * 1.4 - w); g.stroke();
              g.lineWidth = lw * 0.9; g.strokeStyle = '#B85A8E'; g.stroke(); g.strokeStyle = INK;
            }
            for (const s of [-1, 1]) { g.beginPath(); g.moveTo(r * 0.7, 0); g.lineTo(r * 0.35, s * r * 0.6); g.lineTo(r * 0.15, s * r * 0.25); g.closePath(); fillStroke('#B85A8E', lw); }
            g.beginPath(); g.moveTo(r * 1.05, 0); g.quadraticCurveTo(r * 0.5, -r * 0.48, -r * 0.4, -r * 0.3); g.lineTo(-r * 0.4, r * 0.3); g.quadraticCurveTo(r * 0.5, r * 0.48, r * 1.05, 0); fillStroke('#C96FA0', lw);
            g.fillStyle = 'rgba(255,255,255,.3)'; for (const [x, y] of [[0.3, -0.1], [0.55, 0.12], [0.05, 0.12]]) { circle(x * r, y * r, r * 0.06); g.fill(); }
            for (const s of [-1, 1]) { circle(-r * 0.25, s * r * 0.22, r * 0.12); fillStroke('#FBF6EA', lw * 0.6); dot(-r * 0.23, s * r * 0.22, r * 0.06); }
            break;
          }
          case 'turtle': {
            const f = Math.sin(wig * 1.4) * 0.35;
            for (const [x, s, k] of [[0.45, -1, 1], [0.45, 1, -1], [-0.5, -1, -1], [-0.5, 1, 1]]) {
              g.save(); g.translate(x * r, s * r * 0.55); g.rotate(s * (0.5 + k * f)); ell(x > 0 ? r * 0.2 : 0, 0, r * (x > 0 ? 0.38 : 0.22), r * 0.14); fillStroke('#7FAE5C', lw); g.restore();
            }
            ell(r * 0.85, 0, r * 0.24, r * 0.2); fillStroke('#7FAE5C', lw);
            dot(r * 0.95, -r * 0.09, r * 0.04); dot(r * 0.95, r * 0.09, r * 0.04);
            ell(0, 0, r * 0.72, r * 0.62); fillStroke('#5E8A4A', lw * 1.2);
            g.strokeStyle = 'rgba(35,31,42,.45)'; g.lineWidth = lw * 0.8;
            g.beginPath(); for (let i = 0; i <= 6; i++) { const a = (i / 6) * TAU; const x = Math.cos(a) * r * 0.3, y = Math.sin(a) * r * 0.26; if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke();
            for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; line(Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.26, Math.cos(a) * r * 0.66, Math.sin(a) * r * 0.57); }
            break;
          }
          case 'shark': {
            const sw = Math.sin(wig * 1.2) * r * 0.2;
            g.beginPath(); g.moveTo(-r * 0.95, 0); g.lineTo(-r * 1.45, -r * 0.45 + sw); g.lineTo(-r * 1.3, sw * 0.6); g.lineTo(-r * 1.45, r * 0.45 + sw); g.closePath(); fillStroke('#6B7B88', lw);
            for (const s of [-1, 1]) { g.beginPath(); g.moveTo(r * 0.25, s * r * 0.25); g.lineTo(-r * 0.25, s * r * 0.85); g.lineTo(-r * 0.1, s * r * 0.25); g.closePath(); fillStroke('#6B7B88', lw); }
            g.beginPath(); g.moveTo(r * 1.1, 0); g.quadraticCurveTo(r * 0.6, -r * 0.42, -r * 0.2, -r * 0.36); g.quadraticCurveTo(-r * 0.8, -r * 0.25, -r * 1, sw * 0.4); g.quadraticCurveTo(-r * 0.8, r * 0.25, -r * 0.2, r * 0.36); g.quadraticCurveTo(r * 0.6, r * 0.42, r * 1.1, 0);
            fillStroke(c.frenzy > 0 ? '#8E9AA6' : '#7C8C99', lw);
            g.beginPath(); g.moveTo(r * 0.15, 0); g.lineTo(-r * 0.4, -r * 0.1); g.lineTo(-r * 0.4, r * 0.1); g.closePath(); fillStroke('#5E6D79', lw * 0.8);
            dot(r * 0.7, -r * 0.2, r * 0.06); dot(r * 0.7, r * 0.2, r * 0.06);
            g.strokeStyle = 'rgba(35,31,42,.4)'; g.lineWidth = lw * 0.6; for (const s of [-1, 1]) for (const x of [0.35, 0.45]) line(x * r, s * r * 0.28, (x - 0.05) * r, s * r * 0.38);
            break;
          }
          case 'orca': {
            const sw = Math.sin(wig * 1.1) * r * 0.15;
            g.beginPath(); g.moveTo(-r * 0.9, 0); g.lineTo(-r * 1.3, -r * 0.45 + sw); g.quadraticCurveTo(-r * 1.15, sw, -r * 1.3, r * 0.45 + sw); g.closePath(); fillStroke('#2A2730', lw);
            for (const s of [-1, 1]) { ell(r * 0.1, s * r * 0.6, r * 0.32, r * 0.14); fillStroke('#2A2730', lw); }
            ell(0, 0, r * 1.02, r * 0.5); fillStroke('#2A2730', lw);
            g.fillStyle = '#FBF6EA'; for (const s of [-1, 1]) { ell(r * 0.55, s * r * 0.22, r * 0.18, r * 0.09); g.fill(); }
            g.fillStyle = '#9AA0AB'; ell(-r * 0.3, 0, r * 0.28, r * 0.12); g.fill();
            g.fillStyle = INK; g.beginPath(); g.moveTo(r * 0.1, 0); g.lineTo(-r * 0.45, -r * 0.08); g.lineTo(-r * 0.45, r * 0.08); g.closePath(); g.fill();
            break;
          }
          /* ---------- the snow ---------- */
          case 'lemming': {
            for (const s of [-1, 1]) { ell(r * 0.3 + Math.sin(wig + s) * r * 0.1, s * r * 0.55, r * 0.14, r * 0.1); fillStroke('#E8A3AE', lw * 0.6); }
            ell(-r * 0.05, 0, r * 0.82, r * 0.7); fillStroke('#A0714A', lw);
            g.fillStyle = '#3A2A26'; ell(-r * 0.2, 0, r * 0.5, r * 0.22); g.fill();
            g.fillStyle = '#E8C9A0'; ell(r * 0.5, 0, r * 0.3, r * 0.36); g.fill();
            for (const s of [-1, 1]) { circle(r * 0.35, s * r * 0.45, r * 0.12); fillStroke('#A0714A', lw * 0.8); }
            dot(r * 0.62, -r * 0.18, r * 0.07); dot(r * 0.62, r * 0.18, r * 0.07); dot(r * 0.82, 0, r * 0.07);
            break;
          }
          case 'penguin': {
            const sl = c.slide > 0, f = sl ? 0.2 : Math.sin(wig * 2) * 0.25;
            for (const s of [-1, 1]) { g.save(); g.rotate(s * (sl ? 0.35 : 0.9 + f)); ell(-r * 0.15, s * r * 0.55, r * 0.5, r * 0.13); fillStroke('#2F2C36', lw); g.restore(); }
            if (!sl) for (const s of [-1, 1]) { ell(-r * 0.75, s * r * 0.2, r * 0.18, r * 0.1); fillStroke('#EE8E33', lw * 0.7); }
            ell(0, 0, r * (sl ? 0.95 : 0.72), r * 0.56); fillStroke('#2F2C36', lw);
            g.fillStyle = '#FBF6EA'; ell(r * 0.05, 0, r * (sl ? 0.6 : 0.38), r * 0.32); g.fill();
            circle(r * 0.55, 0, r * 0.32); fillStroke('#2F2C36', lw);
            g.beginPath(); g.moveTo(r * 0.82, -r * 0.08); g.lineTo(r * 1.08, 0); g.lineTo(r * 0.82, r * 0.08); g.closePath(); fillStroke('#EE8E33', lw * 0.7);
            g.fillStyle = '#FBF6EA'; for (const s of [-1, 1]) { circle(r * 0.62, s * r * 0.15, r * 0.08); g.fill(); }
            break;
          }
          case 'stoat': {
            const sw = Math.sin(wig) * r * 0.3;
            g.beginPath(); g.moveTo(-r * 0.6, 0); g.quadraticCurveTo(-r * 1.05, sw, -r * 1.4, sw * 0.5); g.lineWidth = r * 0.26 + lw * 2; g.strokeStyle = INK; g.stroke();
            g.lineWidth = r * 0.26; g.strokeStyle = '#F2EFE8'; g.stroke();
            g.fillStyle = INK; circle(-r * 1.4, sw * 0.5, r * 0.15); g.fill();
            for (const [x, s] of [[0.35, -1], [0.35, 1], [-0.4, -1], [-0.4, 1]]) { ell(x * r + Math.sin(wig + x * 5 + s) * r * 0.1, s * r * 0.36, r * 0.12, r * 0.08); fillStroke('#D9D4CA', lw * 0.6); }
            ell(-r * 0.05, 0, r * 0.72, r * 0.32); fillStroke('#F2EFE8', lw);
            ell(r * 0.72, 0, r * 0.28, r * 0.24); fillStroke('#F2EFE8', lw);
            for (const s of [-1, 1]) { circle(r * 0.6, s * r * 0.24, r * 0.09); fillStroke('#F2EFE8', lw * 0.7); }
            dot(r * 0.8, -r * 0.1, r * 0.05); dot(r * 0.8, r * 0.1, r * 0.05); dot(r * 1.0, 0, r * 0.06);
            if (c.dance > 0) { g.strokeStyle = 'rgba(205,184,240,.9)'; g.lineWidth = 2; for (let i = 0; i < 2; i++) { g.beginPath(); g.arc(0, 0, r * (1.4 + i * 0.4), wig * 3 + i * 2, wig * 3 + i * 2 + 2); g.stroke(); } }
            break;
          }
          case 'walrus': {
            for (const s of [-1, 1]) { ell(r * 0.3, s * r * 0.62, r * 0.3, r * 0.14); fillStroke('#8A5C42', lw); ell(-r * 0.8, s * r * 0.25, r * 0.28, r * 0.12); fillStroke('#8A5C42', lw); }
            ell(-r * 0.1, 0, r * 0.82, r * 0.64); fillStroke('#9C6B4E', lw);
            g.fillStyle = 'rgba(255,255,255,.15)'; ell(-r * 0.3, -r * 0.2, r * 0.4, r * 0.18); g.fill();
            circle(r * 0.55, 0, r * 0.38); fillStroke('#A9785A', lw);
            for (const s of [-1, 1]) { g.beginPath(); g.moveTo(r * 0.85, s * r * 0.12); g.lineTo(r * 1.4, s * r * 0.2); g.lineTo(r * 0.85, s * r * 0.24); g.closePath(); fillStroke('#FBF6EA', lw * 0.8); }
            ell(r * 0.8, 0, r * 0.16, r * 0.24); fillStroke('#C49A7A', lw * 0.8);
            dot(r * 0.55, -r * 0.2, r * 0.05); dot(r * 0.55, r * 0.2, r * 0.05);
            break;
          }
          case 'polarbear': {
            for (const [x, s] of [[0.45, -1], [0.45, 1], [-0.45, -1], [-0.45, 1]]) { circle(x * r + Math.sin(wig + x * 5 + s) * r * 0.09, s * r * 0.55, r * 0.2); fillStroke('#E4DED2', lw); }
            ell(-r * 0.1, 0, r * 0.78, r * 0.6); fillStroke('#F4F1EA', lw);
            g.fillStyle = '#E8E3D8'; ell(-r * 0.25, 0, r * 0.42, r * 0.28); g.fill();
            for (const s of [-1, 1]) { circle(r * 0.4, s * r * 0.3, r * 0.11); fillStroke('#F4F1EA', lw); }
            ell(r * 0.62, 0, r * 0.4, r * 0.32); fillStroke('#F7F4EE', lw);
            dot(r * 1.0, 0, r * 0.07); dot(r * 0.68, -r * 0.14, r * 0.05); dot(r * 0.68, r * 0.14, r * 0.05);
            break;
          }
          /* ---------- the sand ---------- */
          case 'scorpion': {
            g.strokeStyle = INK; g.lineWidth = lw;
            for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const x = -r * 0.35 + i * r * 0.22, f = Math.sin(wig + i * 2 + s) * r * 0.1; line(x, s * r * 0.25, x - r * 0.1 + f, s * r * 0.8); }
            for (const s of [-1, 1]) { g.lineWidth = lw * 1.2; line(r * 0.4, s * r * 0.2, r * 0.75, s * r * 0.5); ell(r * 0.95, s * r * 0.55, r * 0.22, r * 0.13); fillStroke('#B5762E', lw); }
            const sw = Math.sin(wig * 0.8) * 0.2;
            g.lineCap = 'round';
            g.beginPath(); g.moveTo(-r * 0.4, 0); g.quadraticCurveTo(-r * 1.2, sw * r, -r * 0.8, -r * 0.45); g.quadraticCurveTo(-r * 0.4, -r * 0.7, -r * 0.1, -r * 0.35);
            g.lineWidth = r * 0.22 + lw * 2; g.strokeStyle = INK; g.stroke(); g.lineWidth = r * 0.22; g.strokeStyle = '#C98A3E'; g.stroke();
            g.beginPath(); g.moveTo(-r * 0.12, -r * 0.42); g.lineTo(r * 0.12, -r * 0.3); g.lineTo(-r * 0.05, -r * 0.2); g.closePath(); fillStroke(INK, lw * 0.5);
            ell(0, 0, r * 0.5, r * 0.32); fillStroke('#B5762E', lw);
            dot(r * 0.4, -r * 0.08, r * 0.05); dot(r * 0.4, r * 0.08, r * 0.05);
            break;
          }
          case 'meerkat': {
            const sw = Math.sin(wig) * r * 0.25;
            g.beginPath(); g.moveTo(-r * 0.55, 0); g.quadraticCurveTo(-r * 1.0, sw, -r * 1.35, sw * 0.4); g.lineWidth = r * 0.14 + lw * 2; g.strokeStyle = INK; g.stroke(); g.lineWidth = r * 0.14; g.strokeStyle = '#B58B55'; g.stroke();
            dot(-r * 1.35, sw * 0.4, r * 0.08);
            for (const [x, s] of [[0.3, -1], [0.3, 1], [-0.35, -1], [-0.35, 1]]) { ell(x * r + (c.dig > 0 ? Math.sin(wig * 9 + s) * r * 0.15 : Math.sin(wig + x * 5 + s) * r * 0.1), s * r * 0.4, r * 0.13, r * 0.09); fillStroke('#8E6A3E', lw * 0.6); }
            ell(-r * 0.05, 0, r * 0.66, r * 0.36); fillStroke('#C9A06A', lw);
            g.strokeStyle = 'rgba(90,60,30,.45)'; g.lineWidth = lw * 0.8; for (const x of [-0.4, -0.2, 0]) line(x * r, -r * 0.25, x * r, r * 0.25);
            ell(r * 0.65, 0, r * 0.3, r * 0.25); fillStroke('#D6B07A', lw);
            for (const s of [-1, 1]) { g.fillStyle = '#3A2A26'; ell(r * 0.72, s * r * 0.11, r * 0.09, r * 0.06); g.fill(); g.fillStyle = '#FBF6EA'; circle(r * 0.74, s * r * 0.11, r * 0.025); g.fill(); }
            dot(r * 0.95, 0, r * 0.05);
            break;
          }
          case 'vulture': {
            const fly = c.air > 0, f = fly ? Math.sin(wig * 1.5) * 0.08 : Math.sin(wig) * 0.05;
            for (const s of [-1, 1]) {
              g.save(); g.rotate(s * (fly ? 0.15 + f : 0.5));
              g.beginPath(); g.moveTo(r * 0.2, s * r * 0.2); g.lineTo(r * 0.05, s * r * (fly ? 1.6 : 0.95)); g.lineTo(-r * 0.25, s * r * (fly ? 1.7 : 1)); g.lineTo(-r * 0.4, s * r * (fly ? 1.45 : 0.8)); g.lineTo(-r * 0.5, s * r * 0.25); g.closePath();
              fillStroke('#4A3A34', lw);
              g.strokeStyle = 'rgba(251,246,234,.35)'; g.lineWidth = lw * 0.7; for (const k of [0.2, 0.0, -0.2]) line(k * r, s * r * (fly ? 1.5 : 0.9), (k - 0.08) * r, s * r * 0.35);
              g.restore();
            }
            g.beginPath(); g.moveTo(-r * 0.4, -r * 0.2); g.lineTo(-r * 0.85, -r * 0.25); g.lineTo(-r * 0.85, r * 0.25); g.lineTo(-r * 0.4, r * 0.2); g.closePath(); fillStroke('#3A2C28', lw);
            ell(-r * 0.05, 0, r * 0.5, r * 0.32); fillStroke('#4A3A34', lw);
            g.fillStyle = '#F2EFE8'; ell(r * 0.38, 0, r * 0.16, r * 0.24); g.fill();
            circle(r * 0.6, 0, r * 0.19); fillStroke('#E7A9A0', lw);
            g.beginPath(); g.moveTo(r * 0.75, -r * 0.08); g.quadraticCurveTo(r * 1.0, -r * 0.05, r * 0.95, r * 0.08); g.lineTo(r * 0.75, r * 0.08); g.closePath(); fillStroke('#E8C45A', lw * 0.7);
            dot(r * 0.62, -r * 0.08, r * 0.04); dot(r * 0.62, r * 0.08, r * 0.04);
            break;
          }
          case 'camel': {
            for (const [x, s] of [[0.4, -1], [0.4, 1], [-0.4, -1], [-0.4, 1]]) { ell(x * r + Math.sin(wig + x * 5 + s) * r * 0.12, s * r * 0.5, r * 0.15, r * 0.11); fillStroke('#B8894A', lw); }
            g.beginPath(); g.moveTo(-r * 0.75, 0); g.lineTo(-r * 1.0, Math.sin(wig) * r * 0.1); g.lineWidth = lw * 1.4; g.strokeStyle = INK; g.stroke();
            ell(-r * 0.05, 0, r * 0.78, r * 0.48); fillStroke('#D2A35E', lw);
            for (const x of [-0.35, 0.15]) { circle(x * r, 0, r * 0.28); fillStroke('#C4914C', lw); g.fillStyle = 'rgba(255,255,255,.25)'; circle(x * r - r * 0.07, -r * 0.08, r * 0.09); g.fill(); }
            g.lineCap = 'round'; g.beginPath(); g.moveTo(r * 0.55, 0); g.lineTo(r * 0.95, 0); g.lineWidth = r * 0.22 + lw * 2; g.strokeStyle = INK; g.stroke(); g.lineWidth = r * 0.22; g.strokeStyle = '#D2A35E'; g.stroke();
            ell(r * 1.1, 0, r * 0.24, r * 0.17); fillStroke('#DDB06C', lw);
            for (const s of [-1, 1]) { circle(r * 1.0, s * r * 0.17, r * 0.06); fillStroke('#C4914C', lw * 0.6); }
            dot(r * 1.12, -r * 0.08, r * 0.035); dot(r * 1.12, r * 0.08, r * 0.035);
            break;
          }
          default: { // owl
            const fly = c.air > 0, f = fly ? Math.sin(wig * 4) * 0.35 : Math.sin(wig) * 0.08;
            for (const s of [-1, 1]) {
              g.save(); g.rotate(s * ((fly ? 0.9 : 0.25) + f));
              ell(-r * 0.2, s * r * (fly ? 0.85 : 0.6), r * (fly ? 0.75 : 0.62), r * (fly ? 0.38 : 0.3)); fillStroke('#7A5A3E', lw);
              g.restore();
            }
            circle(0, 0, r * 0.8); fillStroke('#B08A6A', lw);
            for (const s of [-1, 1]) {
              g.beginPath(); g.moveTo(r * 0.45, s * r * 0.45); g.lineTo(r * 0.75, s * r * 0.62); g.lineTo(r * 0.55, s * r * 0.25); fillStroke('#8A6748', lw * 0.8);
              circle(r * 0.28, s * r * 0.3, r * 0.3); fillStroke('#F2E3C6', lw * 0.8);
              circle(r * 0.32, s * r * 0.3, r * 0.16); fillStroke('#F2C641', lw * 0.6);
              dot(r * 0.36, s * r * 0.3, r * 0.08);
            }
            g.beginPath(); g.moveTo(r * 0.52, -r * 0.08); g.lineTo(r * 0.72, 0); g.lineTo(r * 0.52, r * 0.08); g.closePath(); fillStroke('#EE8E33', lw * 0.7);
            g.strokeStyle = 'rgba(35,31,42,.35)'; g.lineWidth = lw * 0.7;
            for (const x of [-0.45, -0.2]) for (const y of [-0.2, 0.2]) { g.beginPath(); g.arc(x * r, y * r, r * 0.08, 0.3, Math.PI - 0.3); g.stroke(); }
          }
        }
      }
      function drawPlant(p) {
        const s = Math.min(1, (W.time - p.born) * 3);
        if (s <= 0.02) return;
        g.save(); g.translate(p.x, p.y); g.scale(s, s);
        g.lineJoin = 'round';
        const b = p.k < 3 ? W.biome(p.x, p.y) : 'land';
        if (p.k === MEAT) { // a piece of meat with a bone
          g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = 4.6; line(2, -1, 8, -5); g.strokeStyle = '#FBF6EA'; g.lineWidth = 2.6; line(2, -1, 8, -5);
          ell(-1, 1, 6, 4.6); fillStroke('#C8553D', 1.4); g.fillStyle = 'rgba(255,255,255,.45)'; circle(-3, -0.5, 1.4); g.fill();
        } else if (p.k === GRUB) { // a dug-up grub
          g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = 7.5; g.beginPath(); g.arc(0, 0, 4, 0.3, Math.PI * 1.6); g.stroke();
          g.strokeStyle = '#F2E3C6'; g.lineWidth = 5; g.stroke();
          g.fillStyle = '#B5702A'; circle(Math.cos(0.3) * 4, Math.sin(0.3) * 4, 2.4); g.fill();
        } else if (b === 'sea') { // plankton, seaweed and a mussel
          if (p.k === 0) { g.fillStyle = 'rgba(160,240,220,.95)'; circle(0, 0, 2.6); g.fill(); circle(4, 2, 1.8); g.fill(); circle(-3, 3, 1.5); g.fill(); }
          else if (p.k === 1) { g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = 4.4; g.beginPath(); g.moveTo(0, 6); g.quadraticCurveTo(5, 0, -1, -7); g.stroke(); g.strokeStyle = '#3FA56A'; g.lineWidth = 2.6; g.stroke(); }
          else { ell(0, 0, 6.5, 4); fillStroke('#3B4A7A', 1.4); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 1; line(-4, 0, 4, 0); }
        } else if (b === 'snow' && p.k === 0) { ell(0, 0, 4, 2.8); fillStroke('#A0714A', 1.2); } // a pine seed
        else if (b === 'sand' && p.k === 1) { // a cactus fruit
          ell(0, 0, 4.5, 5.5); fillStroke('#E05A8A', 1.3); g.fillStyle = '#FBF6EA'; circle(-1.5, -1.5, 0.9); g.fill(); circle(1.5, 1, 0.8); g.fill();
        } else if (p.k === 0) { ell(0, 0, 4, 2.8); fillStroke('#E8C45A', 1.2); }
        else if (p.k === 1) {
          g.strokeStyle = '#3E7A38'; g.lineWidth = 1.6; line(0, -2, 3, -7);
          circle(-2.6, 0, 3.6); fillStroke('#C2357A', 1.3); circle(2.6, 0.6, 3.6); fillStroke('#C2357A', 1.3);
          g.fillStyle = 'rgba(255,255,255,.6)'; circle(-3.4, -1, 1); g.fill();
        } else if (p.k === 2) {
          g.fillStyle = '#F2E3C6'; g.fillRect(-2.2, -1, 4.4, 6); g.strokeStyle = INK; g.lineWidth = 1.2; g.strokeRect(-2.2, -1, 4.4, 6);
          g.beginPath(); g.arc(0, 0, 7, Math.PI, TAU); g.closePath(); fillStroke('#D6453D', 1.4);
          g.fillStyle = '#FBF6EA'; circle(-3, -3, 1.3); g.fill(); circle(2.4, -4.2, 1.1); g.fill();
        } else { // the golden berry
          const pulse = rm() ? 1 : 1 + Math.sin(W.time * 5) * 0.12;
          g.fillStyle = 'rgba(242,198,65,.35)'; circle(0, 0, 16 * pulse); g.fill();
          g.strokeStyle = '#3E7A38'; g.lineWidth = 2; line(0, -6, 4, -11);
          circle(0, 0, 7.5); fillStroke('#F2C641', 1.8);
          g.fillStyle = '#FBF6EA'; circle(-2.5, -2.5, 2); g.fill();
        }
        g.restore();
      }
      function drawWeb(w) {
        g.save();
        if (w.fly > 0) { circle(w.x, w.y, 8); fillStroke('#FBF6EA', 1.4); g.restore(); return; }
        g.globalAlpha = Math.min(1, w.life) * 0.85;
        g.strokeStyle = '#FBF6EA'; g.lineWidth = 1.6;
        for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; line(w.x, w.y, w.x + Math.cos(a) * w.r, w.y + Math.sin(a) * w.r); }
        for (const k of [0.33, 0.66, 1]) {
          g.beginPath();
          for (let i = 0; i <= 8; i++) { const a = (i / 8) * TAU, x = w.x + Math.cos(a) * w.r * k, y = w.y + Math.sin(a) * w.r * k; if (i) g.lineTo(x, y); else g.moveTo(x, y); }
          g.stroke();
        }
        g.restore();
      }
      /** The outline of a habitat as a path, sampled over what is on screen. */
      function habitat(b, x0, y0, x1, y1) {
        const S = W.size, st = 24;
        g.beginPath();
        if (b === 'sea') {
          const ya = Math.max(0, y0 - st), yb = Math.min(S, y1 + st);
          g.moveTo(-20, ya); for (let y = ya; y <= yb + st; y += st) g.lineTo(W.seaEdge(Math.min(y, yb)), Math.min(y, yb)); g.lineTo(-20, yb);
        } else {
          const xa = Math.max(0, x0 - st), xb = Math.min(S, x1 + st), edge = b === 'snow' ? W.snowEdge : W.sandEdge, far = b === 'snow' ? -20 : S + 20;
          g.moveTo(xa, far); for (let x = xa; x <= xb + st; x += st) g.lineTo(Math.min(x, xb), edge(Math.min(x, xb))); g.lineTo(xb, far);
        }
        g.closePath();
      }
      const HAB = { snow: ['#EEF3F6', '#B9CCD8'], sand: ['#EBD28F', '#C9A65A'], sea: ['#4FA3C7', '#2F7FA6'] };
      function drawGround(x0, y0, x1, y1) {
        g.fillStyle = '#8CC063'; g.fillRect(0, 0, W.size, W.size);
        // freshly mown: wide stripes of lighter and darker grass, and a faint grid of tiles
        const band = 160;
        g.fillStyle = 'rgba(255,255,255,.055)';
        for (let x = Math.max(0, Math.floor(x0 / band) * band); x < Math.min(W.size, x1); x += band) if ((x / band) % 2 === 0) g.fillRect(x, Math.max(0, y0), band, Math.min(W.size, y1) - Math.max(0, y0));
        g.strokeStyle = 'rgba(62,110,50,.13)'; g.lineWidth = 1.5;
        g.beginPath();
        for (let x = Math.max(0, Math.ceil(x0 / 80) * 80); x < Math.min(W.size, x1); x += 80) { g.moveTo(x, Math.max(0, y0)); g.lineTo(x, Math.min(W.size, y1)); }
        for (let y = Math.max(0, Math.ceil(y0 / 80) * 80); y < Math.min(W.size, y1); y += 80) { g.moveTo(Math.max(0, x0), y); g.lineTo(Math.min(W.size, x1), y); }
        g.stroke();
        for (const b of ['snow', 'sand', 'sea']) { // the sea last: it lies over the ends of the other two
          habitat(b, x0, y0, x1, y1);
          g.fillStyle = HAB[b][0]; g.fill(); g.lineJoin = 'round'; g.strokeStyle = HAB[b][1]; g.lineWidth = 8; g.stroke();
        }
        g.strokeStyle = '#4E7F3A'; g.lineWidth = 10; g.strokeRect(0, 0, W.size, W.size);
        g.lineCap = 'round';
        const t = rm() ? 0 : W.time;
        for (const [x, y, k, b] of W.tufts) {
          if (x < x0 - 10 || x > x1 + 10 || y < y0 - 10 || y > y1 + 10) continue;
          if (W.biome(x, y) !== b) continue; // a tuft right on a border
          if (b === 'land') { g.strokeStyle = 'rgba(78,127,58,.5)'; g.lineWidth = 2; line(x, y, x - 3 - k * 2, y - 7); line(x, y, x + 2, y - 8 - k * 3); line(x, y, x + 5, y - 5); }
          else if (b === 'sea') { g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 2; const w = Math.sin(t * 1.4 + k * 9) * 4; g.beginPath(); g.arc(x + w, y, 9 + k * 6, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); }
          else if (b === 'snow') { g.fillStyle = k > 0.5 ? 'rgba(185,204,216,.8)' : 'rgba(255,255,255,.9)'; circle(x, y, 2 + k * 2.5); g.fill(); }
          else { g.strokeStyle = 'rgba(201,166,90,.7)'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 10 + k * 8, Math.PI * 1.2, Math.PI * 1.8); g.stroke(); }
        }
        for (const p of W.ponds) {
          if (p.x + p.r < x0 || p.x - p.r > x1 || p.y + p.r < y0 || p.y - p.r > y1) continue;
          // a smooth outline through the midpoints of the wobbly polygon
          const n = p.blob.length, pt = (i) => { const k = ((i % n) + n) % n, a = (k / n) * TAU; return [p.x + Math.cos(a) * p.r * p.blob[k], p.y + Math.sin(a) * p.r * p.blob[k]]; };
          g.beginPath();
          for (let i = 0; i <= n; i++) { const [ax, ay] = pt(i), [bx, by] = pt(i + 1), mx = (ax + bx) / 2, my = (ay + by) / 2; if (i) g.quadraticCurveTo(ax, ay, mx, my); else g.moveTo(mx, my); }
          g.closePath();
          g.fillStyle = '#5BC0EB'; g.fill(); g.lineJoin = 'round'; g.strokeStyle = '#3A8FBF'; g.lineWidth = 6; g.stroke();
          g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 2;
          for (let i = 0; i < 3; i++) { const ox = Math.sin(i * 2.3) * p.r * 0.45, oy = Math.cos(i * 1.7) * p.r * 0.4, w = rm() ? 0 : Math.sin(W.time * 1.5 + i) * 4; g.beginPath(); g.arc(p.x + ox, p.y + oy, 12 + i * 4 + w, Math.PI * 1.1, Math.PI * 1.7); g.stroke(); }
          for (const [a, d, rot] of p.lily) { // lily pads
            const lx = p.x + Math.cos(a) * p.r * d, ly = p.y + Math.sin(a) * p.r * d;
            g.beginPath(); g.moveTo(lx, ly); g.arc(lx, ly, 16, rot + 0.4, rot + TAU - 0.1); g.closePath(); fillStroke('#4E9F5E', 1.6);
          }
        }
        for (const p of W.grass) {
          if (p.x + p.r < x0 || p.x - p.r > x1 || p.y + p.r < y0 || p.y - p.r > y1) continue;
          circle(p.x, p.y, p.r); g.fillStyle = 'rgba(62,122,56,.35)'; g.fill();
        }
        for (const w of W.webs) drawWeb(w);
        for (const p of W.plants) if (p.alive && p.x > x0 - 20 && p.x < x1 + 20 && p.y > y0 - 20 && p.y < y1 + 20) drawPlant(p);
      }
      function drawGrassTop(x0, y0, x1, y1) {
        g.strokeStyle = '#3E7A38'; g.lineWidth = 2.4; g.lineCap = 'round';
        const sway = rm() ? 0 : Math.sin(W.time * 1.8) * 2;
        g.globalAlpha = 0.85;
        for (const p of W.grass) {
          if (p.x + p.r < x0 || p.x - p.r > x1 || p.y + p.r < y0 || p.y - p.r > y1) continue;
          for (const [x, y, lean, len] of p.blades) { g.beginPath(); g.moveTo(x, y + 3); g.quadraticCurveTo(x + lean * 0.5, y - len * 0.5, x + lean + sway, y - len); g.stroke(); }
        }
        g.globalAlpha = 1;
      }
      function star(x, y, r) {
        g.beginPath();
        for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i / 10) * TAU, rr = i % 2 ? r * 0.45 : r; if (i) g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
        g.closePath(); g.fill(); g.stroke();
      }
      function drawCreature(c) {
        const cr = W.R(c), dur = POW[c.k].dur || 1;
        // up and down in a jump; a soaring vulture stays up
        const lift = c.air > 0 ? (c.k === VULTURE ? Math.min(1, (dur - c.air) / 0.5, c.air / 0.5) : Math.sin((1 - c.air / dur) * Math.PI)) : 0;
        g.save();
        let alpha = 1;
        const nose = me.sniff > 0 || SEERS.includes(me.k);
        if (c.camo > 0) alpha = c.me ? 0.5 : me.sniff > 0 ? 0.5 : 0.22;
        else if (c.burrow > 0 && c.k !== MOUSE) alpha = c.me || me.sniff > 0 ? 0.4 : 0; // diving, tunnelling
        else if (!c.me && c.burrow > 0) alpha = me.sniff > 0 ? 0.6 : 0;
        else if (!c.me && W.hidden(c) && !nose) alpha = 0.5;
        if (c.me && W.grace > 0 && !rm() && Math.floor(W.time * 8) % 2) alpha = 0.55;
        g.globalAlpha = alpha;
        g.fillStyle = 'rgba(35,31,42,.18)'; ell(c.x + 2 + lift * 18, c.y + 3 + lift * 22, cr * (0.95 - lift * 0.3), cr * (0.8 - lift * 0.25)); g.fill();
        g.translate(c.x, c.y - lift * 26);
        const sc = 1 + lift * 0.25;
        g.scale(sc, sc);
        g.rotate(c.a);
        if (c.tongue) { // the frog's tongue
          g.strokeStyle = INK; g.lineWidth = 6; line(cr * 0.7, 0, cr * 0.7 + c.tongue.len, 0);
          g.strokeStyle = '#E0679A'; g.lineWidth = 3.6; line(cr * 0.7, 0, cr * 0.7 + c.tongue.len, 0);
          circle(cr * 0.7 + c.tongue.len, 0, 4.5); fillStroke('#E0679A', 1.4);
        }
        if ((c.sting > 0 || c.strike > 0 || c.charge > 0 || c.slide > 0 || c.frenzy > 0 || (c.air > 0 && c.k === RABBIT)) && !rm()) { // speed lines
          g.strokeStyle = 'rgba(251,246,234,.65)'; g.lineWidth = 2.5;
          for (const y of [-0.5, 0, 0.5]) line(-cr * 1.3, y * cr, -cr * (2 + Math.abs(y)), y * cr);
        }
        animal(c, cr, rm() ? 0 : c.walk, LIGHT - c.a);
        g.restore();
        if (c.pounce) { // the fox's jump
          g.save(); g.globalAlpha = Math.max(0, c.pounce.t / 0.3) * 0.7; g.setLineDash([6, 6]); g.strokeStyle = '#FBF6EA'; g.lineWidth = 3;
          line(c.pounce.fx, c.pounce.fy, c.x, c.y); g.restore();
        }
        if (c.yuck > 0) { // warning stripes: whoever bites gets a nasty taste
          g.save(); g.lineWidth = 3; g.setLineDash([5, 5]); g.lineDashOffset = rm() ? 0 : -W.time * 20;
          g.strokeStyle = '#F2C641'; circle(c.x, c.y, cr + 7); g.stroke();
          g.lineDashOffset += 5; g.strokeStyle = INK; circle(c.x, c.y, cr + 7); g.stroke(); g.restore();
        }
        if (c.stun > 0) { // dazed: little stars circling
          g.fillStyle = '#F2C641'; g.strokeStyle = INK; g.lineWidth = 1;
          for (let i = 0; i < 3; i++) { const a = W.time * 5 + (i / 3) * TAU; star(c.x + Math.cos(a) * cr * 0.8, c.y - cr * 0.9 + Math.sin(a) * cr * 0.3, 4); }
        }
        if (c.dance > 0 && alpha > 0) { // the stoat's dance: rings that draw you in
          g.save(); g.strokeStyle = 'rgba(205,184,240,.75)'; g.lineWidth = 3; g.setLineDash([10, 8]); g.lineDashOffset = rm() ? 0 : W.time * 40;
          circle(c.x, c.y, 300); g.stroke(); g.restore();
        }
        if (c.dig > 0 && !rm() && fxr.next() < 0.5) parts.push({ x: c.x + (fxr.next() - 0.5) * cr * 2, y: c.y + (fxr.next() - 0.5) * cr * 2, vx: (fxr.next() - 0.5) * 120, vy: (fxr.next() - 0.5) * 120, life: 0.4, max: 0.4, col: '#B58B55', s: 2 + fxr.next() * 2 });
        if (c.me) {
          g.strokeStyle = '#F2C641'; g.lineWidth = 2.5; circle(c.x, c.y - lift * 26, cr * (1 + lift * 0.25) + 6); g.stroke();
          if (c.sniff > 0) { g.save(); g.setLineDash([3, 9]); g.strokeStyle = 'rgba(242,198,65,.6)'; g.lineWidth = 2; g.lineDashOffset = rm() ? 0 : -W.time * 30; circle(c.x, c.y, cr * 3 + Math.sin(W.time * 4) * 6); g.stroke(); g.restore(); }
          if (c.scent > 0) { g.save(); g.setLineDash([4, 8]); g.strokeStyle = 'rgba(251,246,234,.7)'; g.lineWidth = 2; g.lineDashOffset = rm() ? 0 : W.time * 30; circle(c.x, c.y, 130); g.stroke(); g.restore(); }
        }
      }
      function drawRing(c) {
        if (c.me || !me.alive || c.t === me.t || c.camo > 0 || c.burrow > 0) return;
        const r = W.R(c) + 5, y = c.y - (c.air > 0 ? 20 : 0);
        if (c.t > me.t) {
          g.strokeStyle = '#D6453D'; g.lineWidth = 3; circle(c.x, y, r); g.stroke();
          const bx = c.x + r * 0.72, by = y - r * 0.72;
          circle(bx, by, 8); g.fillStyle = '#D6453D'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.6; g.stroke();
          g.fillStyle = '#FBF6EA'; g.font = '800 11px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', bx, by + 0.5);
        } else if (c.shell <= 0 && c.spikes <= 0) {
          g.save(); g.strokeStyle = 'rgba(251,246,234,.9)'; g.lineWidth = 2; g.setLineDash([5, 5]); circle(c.x, y, r); g.stroke(); g.restore();
        }
      }
      /** Everyone's name above their head, as long as you can see them. */
      function drawName(c, s) {
        if (!c.name || (!c.me && (c.camo > 0 || c.burrow > 0 || (W.hidden(c) && !(me.sniff > 0 || SEERS.includes(me.k)))))) return;
        const lift = c.air > 0 ? 26 : 0, y = c.y - W.R(c) - lift - 9 / s;
        const col = c.me ? '#F2C641' : me.alive && c.t > me.t ? '#FFB8AC' : '#FBF6EA';
        const size = 11.5 / s;
        g.font = `800 ${size}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round';
        g.globalAlpha = c.me ? 1 : 0.92;
        g.lineWidth = size / 3.6; g.strokeStyle = INK; g.strokeText(c.name, c.x, y);
        g.fillStyle = col; g.fillText(c.name, c.x, y);
        g.globalAlpha = 1;
        if (c.hp < 100) { // a health bar while wounded
          const w = Math.max(24 / s, W.R(c) * 1.6), hh = 5 / s, bx = c.x - w / 2, by = y + 3 / s;
          g.fillStyle = 'rgba(35,31,42,.75)'; g.fillRect(bx, by, w, hh);
          g.fillStyle = c.hp > 50 ? '#6CCB7A' : c.hp > 25 ? '#F2C641' : '#D6453D'; g.fillRect(bx, by, (w * Math.max(0, c.hp)) / 100, hh);
          g.strokeStyle = INK; g.lineWidth = 1 / s; g.strokeRect(bx, by, w, hh);
        }
      }
      function text(s, x, y, size, fill) {
        g.font = `800 ${size}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round';
        g.lineWidth = Math.max(3, size / 4.5); g.strokeStyle = INK; g.strokeText(s, x, y);
        g.fillStyle = fill; g.fillText(s, x, y);
      }
      const rrect = (x, y, w, hh, r) => { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, hh, r); else g.rect(x, y, w, hh); };
      /** A bar with a label inside; right: a second label at the right end. */
      function meter(x, y, w, label, frac, col, hh = 15, right = '') {
        const rad = hh / 2, fs = hh >= 20 ? 13 : 11;
        rrect(x, y, w, hh, rad); g.fillStyle = 'rgba(35,31,42,.6)'; g.fill();
        if (frac > 0) {
          rrect(x + 2, y + 2, Math.max(hh - 4, (w - 4) * clamp(frac, 0, 1)), hh - 4, rad - 2); g.fillStyle = col; g.fill();
          g.fillStyle = 'rgba(255,255,255,.28)'; rrect(x + 4, y + 3, Math.max(hh - 8, (w - 8) * clamp(frac, 0, 1)), (hh - 6) * 0.4, rad - 3); g.fill(); // shine
        }
        rrect(x, y, w, hh, rad); g.strokeStyle = INK; g.lineWidth = 1.8; g.stroke();
        g.font = `800 ${fs}px system-ui, sans-serif`; g.textBaseline = 'middle'; g.fillStyle = '#FBF6EA'; g.lineJoin = 'round';
        g.lineWidth = 3; g.strokeStyle = INK;
        g.textAlign = 'left'; g.strokeText(label, x + rad, y + hh / 2 + 0.5); g.fillText(label, x + rad, y + hh / 2 + 0.5);
        if (right) { g.textAlign = 'right'; g.strokeText(right, x + w - rad, y + hh / 2 + 0.5); g.fillText(right, x + w - rad, y + hh / 2 + 0.5); }
      }
      function drawHud() {
        const next = me.t < TOP ? SP.filter((a) => a.t === me.t + 1) : null;
        const fr = next ? (me.xp - TIER_XP[me.t]) / (TIER_XP[me.t + 1] - TIER_XP[me.t]) : 1;
        const nextText = next ? (next.length > 2 ? T(`${next.length} choices`, `${next.length} keuzes`) : next.map((a) => a.name).join(' / ')) : '';
        const hungry = W.energy < 25;
        const climate = W.away || W.comfort < 100
          ? [({ dry: T('Drying out', 'Uitdrogen'), cold: T('Too cold', 'Te koud'), hot: T('Too hot', 'Te heet'), wet: T('Too wet', 'Te nat'), warm: T('Too warm', 'Te warm') }[W.away] || T('Home again', 'Weer thuis')) + (W.away ? ' !' : ''),
            W.comfort / 100, W.away === 'hot' || W.away === 'warm' ? '#EE8E33' : W.away ? '#5BC0EB' : '#8CC063'] : null;
        /* On a wide screen the bars sit at the bottom in the middle, between the map and the buttons: one big bar for
           growing, with your animal and the next one, and the smaller ones for energy and the climate above it. */
        const bw = Math.min(460, VW - 2 * (Math.min(90, VW * 0.22) + 120));
        if (bw >= 260) {
          const bx = (VW - bw) / 2, by = VH - 14 - 26;
          meter(bx, by, bw, SP[me.k].name, fr, '#F2C641', 26, next ? T(`next: ${nextText}`, `straks: ${nextText}`) : T('top of the chain', 'top van de keten'));
          const ew = climate ? (bw - 8) / 2 : bw;
          meter(bx, by - 22, ew, T('Energy', 'Energie') + (hungry ? ' !' : ''), W.energy / 100, hungry ? '#D6453D' : '#6CCB7A', 16);
          if (climate) meter(bx + ew + 8, by - 22, ew, climate[0], climate[1], climate[2], 16);
          g.font = '800 12px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round';
          g.lineWidth = 3; g.strokeStyle = INK; g.fillStyle = '#FBF6EA';
          const sc = `${fmt(me.xp)} xp` + (W.lives > 1 ? '   ' + '♥'.repeat(Math.max(0, W.lives - W.deaths)) + '♡'.repeat(Math.min(W.lives, W.deaths)) : '');
          g.strokeText(sc, VW / 2, by - 30); g.fillText(sc, VW / 2, by - 30);
        } else {
          const w = Math.min(230, VW * 0.48);
          meter(10, 10, w, next ? `${SP[me.k].name} → ${nextText}` : SP[me.k].name, fr, '#F2C641');
          meter(10, 31, w, T('Energy', 'Energie') + (hungry ? ' !' : ''), W.energy / 100, hungry ? '#D6453D' : '#6CCB7A');
          if (climate) meter(10, 52, w, climate[0], climate[1], climate[2]);
          if (W.lives > 1) text('♥'.repeat(Math.max(0, W.lives - W.deaths)) + '♡'.repeat(Math.min(W.lives, W.deaths)), 10 + w / 2, climate ? 86 : 65, 13, '#F2C641');
        }
        // the ranking
        if (VW >= 330) {
          const rk = W.ranking(), lw = Math.min(170, VW * 0.36), x = VW - lw - 10;
          const rows = rk.top.slice(0, VW < 520 ? 3 : 5), showMe = rk.place > rows.length;
          const hh = 22 + (rows.length + (showMe ? 1 : 0)) * 16;
          rrect(x, 10, lw, hh, 10); g.fillStyle = 'rgba(20,34,20,.62)'; g.fill();
          g.font = '700 10px system-ui, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(251,246,234,.8)';
          g.fillText(T('BIGGEST ANIMALS', 'GROOTSTE DIEREN'), x + 9, 21);
          const row = (c, i, y) => {
            g.font = `${c.me ? '800' : '600'} 11.5px system-ui, sans-serif`;
            circle(x + 13, y, 4); g.fillStyle = SP[c.k].col; g.fill(); g.strokeStyle = 'rgba(251,246,234,.6)'; g.lineWidth = 1; g.stroke();
            g.fillStyle = c.me ? '#F2C641' : '#FBF6EA'; g.textAlign = 'left';
            g.fillText(`${i}. ${c.name}`, x + 22, y);
            g.textAlign = 'right'; g.fillText(SP[c.k].name, x + lw - 9, y);
          };
          rows.forEach((c, i) => row(c, i + 1, 38 + i * 16));
          if (showMe) row(me, rk.place, 38 + rows.length * 16);
        }
        // the map
        const m = Math.min(90, VW * 0.22), mx = 10, my = VH - m - 10, k = m / W.size;
        rrect(mx, my, m, m, 8); g.fillStyle = 'rgba(62,110,50,.85)'; g.fill();
        g.save(); rrect(mx, my, m, m, 8); g.clip();
        const S = W.size, st = S / 24;
        g.fillStyle = 'rgba(238,243,246,.9)'; g.beginPath(); g.moveTo(mx, my); for (let x = 0; x <= S; x += st) g.lineTo(mx + x * k, my + W.snowEdge(x) * k); g.lineTo(mx + m, my); g.fill();
        g.fillStyle = 'rgba(235,210,143,.9)'; g.beginPath(); g.moveTo(mx, my + m); for (let x = 0; x <= S; x += st) g.lineTo(mx + x * k, my + W.sandEdge(x) * k); g.lineTo(mx + m, my + m); g.fill();
        g.fillStyle = 'rgba(79,163,199,.95)'; g.beginPath(); g.moveTo(mx, my); for (let y = 0; y <= S; y += st) g.lineTo(mx + W.seaEdge(y) * k, my + y * k); g.lineTo(mx, my + m); g.fill();
        if (me.sniff > 0) for (const c of W.all) { if (!c.alive || c.me) continue; g.fillStyle = c.t > me.t ? '#D6453D' : c.t < me.t ? '#FBF6EA' : '#9AA0AB'; circle(mx + c.x * k, my + c.y * k, 1.6); g.fill(); }
        g.restore();
        rrect(mx, my, m, m, 8); g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke();
        g.fillStyle = 'rgba(91,192,235,.9)'; for (const p of W.ponds) { circle(mx + p.x * k, my + p.y * k, Math.max(2, p.r * k)); g.fill(); }
        g.fillStyle = 'rgba(40,90,36,.8)'; for (const p of W.grass) { circle(mx + p.x * k, my + p.y * k, Math.max(1.5, p.r * k)); g.fill(); }
        if (W.golden) { const p = W.golden, b = rm() ? 1 : 0.6 + Math.abs(Math.sin(W.time * 4)) * 0.4; circle(mx + p.x * k, my + p.y * k, 4 * b + 1); g.fillStyle = '#F2C641'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1; g.stroke(); }
        g.strokeStyle = 'rgba(251,246,234,.7)'; g.lineWidth = 1;
        g.strokeRect(mx + (camX - VW / 2 / camS) * k, my + (camY - VH / 2 / camS) * k, (VW / camS) * k, (VH / camS) * k);
        circle(mx + me.x * k, my + me.y * k, 3.5); g.fillStyle = '#F2C641'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.4; g.stroke();
        // who is hunting you, from beyond the edge of the screen
        for (const c of W.all) {
          if (!c.alive || c.me || c.goal !== me || c.mode !== 'chase') continue;
          const sx = (c.x - camX) * camS, sy = (c.y - camY) * camS;
          if (Math.abs(sx) < VW / 2 - 10 && Math.abs(sy) < VH / 2 - 10) continue;
          const ex = VW / 2 + clamp(sx, -VW / 2 + 22, VW / 2 - 22), ey = VH / 2 + clamp(sy, -VH / 2 + 22, VH / 2 - 22);
          g.save(); g.translate(ex, ey); g.rotate(Math.atan2(sy, sx));
          g.beginPath(); g.moveTo(12, 0); g.lineTo(-8, -9); g.lineTo(-4, 0); g.lineTo(-8, 9); g.closePath();
          g.fillStyle = '#D6453D'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.6; g.stroke();
          g.restore();
        }
        // the golden berry, from beyond the edge of the screen
        if (W.golden && me.alive) {
          const p = W.golden, sx = (p.x - camX) * camS, sy = (p.y - camY) * camS;
          if (Math.abs(sx) > VW / 2 - 10 || Math.abs(sy) > VH / 2 - 10) {
            const ex = VW / 2 + clamp(sx, -VW / 2 + 30, VW / 2 - 30), ey = VH / 2 + clamp(sy, -VH / 2 + 30, VH / 2 - 30);
            const b = rm() ? 1 : 0.9 + Math.abs(Math.sin(W.time * 4)) * 0.2;
            g.save(); g.translate(ex, ey); g.scale(b, b);
            circle(0, 0, 8); g.fillStyle = '#F2C641'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.6; g.stroke();
            g.rotate(Math.atan2(sy, sx));
            g.beginPath(); g.moveTo(22, 0); g.lineTo(12, -6); g.lineTo(12, 6); g.closePath();
            g.fill(); g.stroke();
            g.restore();
          }
        }
        if (ban.t > 0) {
          g.globalAlpha = Math.min(1, ban.t * 2);
          text(ban.text, VW / 2, VH * 0.26, Math.min(26, VW / 16), '#F2C641');
          if (ban.sub) text(ban.sub, VW / 2, VH * 0.26 + 24, 14, '#FBF6EA');
          g.globalAlpha = 1;
        }
        if (me.alive && W.energy <= 0 && state === 'play' && Math.floor(W.time * 2) % 2 === 0) text(T('Hungry! Eat something', 'Honger! Eet iets'), VW / 2, bw >= 260 ? VH - 104 : VH - 26, 15, '#FBF6EA');
      }
      function draw(dt) {
        const want = clamp(Math.min(VW, VH) / (300 + W.R(me) * 10), 0.35, 2.2), d = dt || 0.016;
        camS += (want - camS) * Math.min(1, d * 3);
        if (me.alive) { const k = Math.min(1, d * 8); camX += (me.x - camX) * k; camY += (me.y - camY) * k; }
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.fillStyle = '#5E8C45'; g.fillRect(0, 0, VW, VH);
        const s = camS, x0 = camX - VW / 2 / s, y0 = camY - VH / 2 / s, x1 = camX + VW / 2 / s, y1 = camY + VH / 2 / s;
        g.save();
        const sh = shake && !rm() ? shake : 0;
        g.translate(VW / 2 + (sh ? (fxr.next() - 0.5) * sh : 0), VH / 2 + (sh ? (fxr.next() - 0.5) * sh : 0)); g.scale(s, s); g.translate(-camX, -camY);
        drawGround(x0, y0, x1, y1);
        const vis = W.all.filter((c) => c.alive && c.x + 80 > x0 && c.x - 80 < x1 && c.y + 80 > y0 && c.y - 80 < y1)
          .sort((a, b) => (a.air > 0) - (b.air > 0) || a.t - b.t || (a.me ? 1 : 0) - (b.me ? 1 : 0));
        for (const c of vis) if (c.air <= 0) drawCreature(c);
        drawGrassTop(x0, y0, x1, y1);
        for (const q of W.clouds) { // ink
          g.globalAlpha = Math.min(1, q.life) * 0.85; g.fillStyle = '#2B2238';
          for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + q.x, d = q.r * 0.45; circle(q.x + Math.cos(a) * d, q.y + Math.sin(a) * d, q.r * 0.55); g.fill(); }
          g.globalAlpha = 1;
        }
        for (const q of W.shots) {
          g.save(); g.translate(q.x, q.y); g.rotate(Math.atan2(q.vy, q.vx));
          if (q.k === 'dart') { g.beginPath(); g.moveTo(9, 0); g.lineTo(-7, -4); g.lineTo(-4, 0); g.lineTo(-7, 4); g.closePath(); fillStroke('#7A3E8A', 1.4); }
          else { ell(0, 0, 8, 6); fillStroke('#F2EFE8', 1.4); g.fillStyle = 'rgba(242,239,232,.6)'; circle(-10, 0, 3); g.fill(); circle(-16, 1, 2); g.fill(); }
          g.restore();
        }
        for (const c of vis) if (c.air > 0) drawCreature(c); // owls in the air fly over the grass
        for (const c of vis) drawRing(c);
        for (const c of vis) drawName(c, s);
        for (const r of rings) { g.globalAlpha = Math.min(1, Math.max(0, r.life) * 1.4); g.strokeStyle = r.col || '#FBF6EA'; g.lineWidth = r.w || 3; circle(r.x, r.y, r.r); g.stroke(); }
        g.globalAlpha = 1;
        for (const p of parts) { g.globalAlpha = Math.max(0, p.life / p.max); g.fillStyle = p.col; circle(p.x, p.y, p.s); g.fill(); }
        g.globalAlpha = 1;
        for (const p of pops) { g.globalAlpha = Math.min(1, p.life * 2); text(p.text, p.x, p.y - 12, (p.big ? 16 : 12) / s, p.big ? '#F2C641' : '#FBF6EA'); }
        g.globalAlpha = 1;
        g.restore();
        drawHud();
      }
      draw(0);
    },
  });

  App.foodChain = { World, SP, POW, LV, PREY_XP, PLANT, TIER_XP };
})(window.App);
