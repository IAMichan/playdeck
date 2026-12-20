/* Detective: hand-written mystery cases you solve yourself. Search the places, question the suspects and witnesses,
   show them your evidence, catch them in their lies and keep your own notebook. When you think you know, make an
   official accusation: who did it, why, how, and with which evidence. The case then tells you what really happened
   and scores your detective work out of 100.

   Every case is fixed: the culprit, the motive, the method and the timeline never change, and every clue fits the
   one solution. Each action (a search, a question, a piece of evidence shown) costs time on the case clock, and the
   clock runs out at a fixed hour. Each case is also a level.

   Case text is content, not UI: like the word lists and quiz questions it comes in English and Dutch ([en, nl]) and is
   picked by App.lang. The UI around it uses T(). tests/detective.spec.mjs checks that every case is complete and can
   be solved with the information the player can find. */
(function () {
  'use strict';
  const T = App.T;
  const NL = App.lang === 'nl';
  /** Case text: [English, Dutch]. */
  const L = (x) => (x == null ? '' : Array.isArray(x) ? x[NL ? 1 : 0] : x);

  /* ===================================================================================================================
     The cases. Per case:
       id, kind (murder | theft | missing | blackmail), diff (1-3), title, where, start (minutes after midnight on the
       case clock), step (minutes per action), budget (actions until the clock runs out), par (actions a sharp detective
       needs), intro (paragraphs), task, begin (clues known at the start),
       people: { id, name, role, about, quote, suspect?, ask: [{ id, q, a, needs?, gives?, exposes? }],
                 show: { clueId: { a, gives?, exposes? } }, deny }
       places: { id, name, about, spots: [{ id, q, a, needs?, gives? }] }
       clues:  { id: { n (title), t (text), k: 'f' fact | 's' statement, by? (person id) } }
       culprit, motives [[id, text]], motive, methods [[id, text]], method, key (clues that prove it),
       hints [{ until?: clueId, h }] (the first whose clue is still missing is given; the last one has no until),
       story (paragraphs), timeline [[time, text]], why [[clueId, how it fits]], next (teaser)
     =================================================================================================================== */
  const CASES = [
    /* ------------------------------------------------------------------------------------------------------------- */
    {
      id: 'heron', kind: 'murder', diff: 2,
      title: ['The Hour of the Heron', 'Het Uur van de Reiger'],
      where: ['Delft, 15 January 1937', 'Delft, 15 januari 1937'],
      start: 20, step: 10, budget: 36, par: 22,
      intro: [
        ['Frost grips the Oude Delft. In the top-floor workshop of De Reiger, the canal house of master clockmaker Cornelis Vos (62), his housekeeper found him dead at 23:35, struck on the back of the head.',
          'Het vriest langs de Oude Delft. In de werkplaats op de bovenste verdieping van De Reiger, het grachtenhuis van meester-uurwerkmaker Cornelis Vos (62), vond de huishoudster hem om 23:35 dood, met een zware wond aan zijn achterhoofd.'],
        ['It is dead quiet up there. Five clocks fill the workshop, and every one of them has stopped at exactly 22:15. The house has been sealed. Constable Bakker is at your service; the police surgeon will not come before morning.',
          'Boven is het doodstil. In de werkplaats staan vijf klokken, en ze staan allemaal stil op precies 22:15. Het huis is afgesloten. Agent Bakker staat tot je beschikking; de lijkschouwer komt pas morgenochtend.'],
      ],
      task: ['Find out who killed Cornelis Vos, why and how. At 06:20 the suspects must be released.', 'Ontdek wie Cornelis Vos heeft vermoord, waarom en hoe. Om 06:20 moeten de verdachten weer vrij.'],
      begin: ['clocks', 'wound', 'tea', 'est', 'door'],
      people: [
        {
          id: 'adriaan', suspect: true, name: 'Adriaan Vos', role: ['the son, 34', 'de zoon, 34'],
          about: ['Charming, in a crumpled suit, smelling of gin and cigars. He inherits most of the estate. The town talks about gambling debts.', 'Charmant, in een gekreukt pak, met een lucht van jenever en sigaren. Hij erft het grootste deel van het vermogen. In de stad gaan geruchten over speelschulden.'],
          quote: ['“Father and I had our differences. But this? Never.”', '“Vader en ik hadden onze meningsverschillen. Maar dít? Nooit.”'],
          ask: [
            { id: 'alibi', q: ['Where were you tonight?', 'Waar was je vanavond?'], a: ['“In ’t Wapen van Delft, from a quarter to nine until eleven. Ask anyone. Then I came home and went to bed.”', '“In ’t Wapen van Delft, van kwart voor negen tot elf uur. Vraag het iedereen. Daarna kwam ik thuis en ging ik naar bed.”'], gives: ['adr_alibi'] },
            { id: 'father', q: ['How did you get on with your father?', 'Hoe was de band met je vader?'], a: ['“He thought I was a wastrel. Perhaps he was right. I owe some people money, yes, and he refused to help. But he was my father.”', '“Hij vond mij een nietsnut. Misschien had hij gelijk. Ik ben mensen geld schuldig, ja, en hij weigerde te helpen. Maar hij was mijn vader.”'], gives: ['adr_debts'] },
          ],
          show: {
            cafe: { a: ['He sags. “All right. I went out. A man called Van Rijn lends money and does not like to wait. I met him in the Achterom at half past nine and paid what I had. I was back in the café by a quarter to ten. I never went near the house.”', 'Hij zakt in elkaar. “Goed dan. Ik ben even weg geweest. Een zekere Van Rijn leent geld uit en wacht niet graag. Ik zag hem om half tien in de Achterom en betaalde wat ik had. Om kwart voor tien zat ik weer in het café. Ik ben niet bij het huis geweest.”'], gives: ['adr_vanrijn'], exposes: ['adr_alibi'] },
            pawn: { a: ['“Father’s Breguet. I took it from the workshop yesterday. I meant to buy it back before he noticed. Well. He will never notice now.”', '“Vaders Breguet. Ik heb hem gisteren uit de werkplaats meegenomen. Ik wilde hem terugkopen voor hij het merkte. Nou ja. Dat merkt hij nu nooit meer.”'], gives: ['adr_watch'] },
            ledger: { a: ['“Movements? I don’t know a movement from a mainspring. Ask Pieter, he lived in that workshop.”', '“Uurwerken? Ik weet niet eens wat een veerhuis is. Vraag het Pieter, die woonde zowat in die werkplaats.”'] },
          },
          deny: ['“I don’t see what that has to do with me, Inspector.”', '“Ik zie niet wat dat met mij te maken heeft, inspecteur.”'],
        },
        {
          id: 'margriet', suspect: true, name: 'Margriet Hoogland', role: ['the housekeeper, 41', 'de huishoudster, 41'],
          about: ['Fifteen years in service. Brisk and orderly, she keeps folding the same tea towel. She found the body.', 'Vijftien jaar in dienst. Kordaat en precies; ze vouwt steeds dezelfde theedoek op. Zij vond het lichaam.'],
          quote: ['“He came down for his glass of port at eleven. Every night. When he wasn’t down by half past, I went to look.”', '“Meneer kwam elke avond om elf uur naar beneden voor zijn glaasje port. Elke avond. Toen hij er om half twaalf nog niet was, ben ik gaan kijken.”'],
          ask: [
            { id: 'evening', q: ['Tell me about this evening.', 'Vertel eens over vanavond.'], a: ['“Dinner at seven. The doctor came at eight and went up with Mr Vos. At five past nine I let the doctor out and bolted the front door behind him, as always. At a quarter past nine I took up the tea. After that I was in the kitchen, until I went up at twenty-five to twelve. At eleven I unbolted the door for young Mr Adriaan.”', '“Om zeven uur het diner. Om acht uur kwam de dokter en ging met meneer naar boven. Om vijf over negen liet ik de dokter uit en deed ik de voordeur op de grendel, zoals altijd. Om kwart over negen bracht ik de thee boven. Daarna zat ik in de keuken, tot ik om vijf over half twaalf naar boven ging. Om elf uur deed ik de grendel eraf voor meneer Adriaan.”'], gives: ['bolt', 'mar_kitchen'] },
            { id: 'tea', q: ['How was Mr Vos when you brought the tea?', 'Hoe was meneer Vos toen u de thee bracht?'], a: ['“Writing at his desk. He covered the page with his hand. He said: ‘Send Pieter up at half past nine, Margriet.’ I told Pieter in the hall straight away.”', '“Hij zat aan zijn bureau te schrijven en legde zijn hand op het papier. Hij zei: ‘Stuur Pieter om half tien naar boven, Margriet.’ Dat heb ik Pieter meteen in de gang gezegd.”'], gives: ['summons'] },
            { id: 'quarrel', q: ['Did anything happen while the doctor was here?', 'Is er iets gebeurd toen de dokter er was?'], a: ['“Raised voices, around half past eight. I heard ‘Friday’ and ‘two thousand’. It is not my place to listen.”', '“Verheffen van stemmen, rond half negen. Ik hoorde ‘vrijdag’ en ‘tweeduizend’. Het is niet aan mij om te luisteren.”'], gives: ['quarrel'] },
            { id: 'pieter', q: ['What did Pieter do this evening?', 'Wat deed Pieter vanavond?'], a: ['“He came down at ten to ten with wet sleeves. Said he had spilt ink and washed. Then he asked whether I fancied a game of cards, which he never does. We played from ten until half past.”', '“Hij kwam om tien voor tien naar beneden met natte mouwen. Hij zei dat hij inkt had gemorst en zich had gewassen. Toen vroeg hij of ik zin had in een potje kaarten, en dat doet hij nooit. We hebben van tien tot half elf gekaart.”'], gives: ['wet', 'cards'] },
            { id: 'stairs', needs: ['pie_alibi'], q: ['Could Pieter have been in his room from nine until ten to ten?', 'Kan Pieter van negen tot tien voor tien op zijn kamer zijn geweest?'], a: ['She frowns. “No. At about twenty-five past nine I heard the third step of the attic stair creak. It always creaks. Someone went up to the workshop, and only Pieter and I were in the house.”', 'Ze fronst. “Nee. Rond vijf voor half tien hoorde ik de derde tree van de zoldertrap kraken. Die kraakt altijd. Iemand ging naar de werkplaats, en alleen Pieter en ik waren in huis.”'], gives: ['stairs'], exposes: ['pie_alibi'] },
            { id: 'will', q: ['Did Mr Vos leave you anything?', 'Heeft meneer Vos u iets nagelaten?'], a: ['She looks away. “He showed me his will last spring. Five thousand guilders, for fifteen years of service. I would rather have him back.”', 'Ze kijkt weg. “Hij liet me vorig voorjaar zijn testament zien. Vijfduizend gulden, voor vijftien jaar trouwe dienst. Ik had hem liever terug.”'], gives: ['mar_will'] },
          ],
          show: {
            reminder: { a: ['“My slate, yes. I write everything down, or I forget. I chalked it up the moment he asked.”', '“Mijn lei, ja. Ik schrijf alles op, anders vergeet ik het. Ik heb het erop gezet zodra hij het vroeg.”'] },
            towel: { a: ['“That towel was clean at nine o’clock. I hung it there myself.”', '“Die handdoek was om negen uur schoon. Ik heb hem er zelf neergehangen.”'] },
          },
          deny: ['“I’m only the housekeeper, Inspector. I don’t know about such things.”', '“Ik ben maar de huishoudster, inspecteur. Daar weet ik niets van.”'],
        },
        {
          id: 'brandt', suspect: true, name: 'Dr Julius Brandt', role: ['family doctor and friend, 55', 'huisarts en vriend, 55'],
          about: ['Tall and well groomed, with a gold watch chain. He visited earlier this evening and came back when Margriet telephoned.', 'Lang en verzorgd, met een gouden horlogeketting. Hij was eerder op de avond op bezoek en kwam terug toen Margriet belde.'],
          quote: ['“I came at eight and left at nine. Cornelis was in perfect health. As healthy as a stubborn old man can be.”', '“Ik kwam om acht uur en ging rond negen weg. Cornelis was kerngezond. Zo gezond als een koppige oude man kan zijn.”'],
          ask: [
            { id: 'visit', q: ['Why did you visit him tonight?', 'Waarom was u hier vanavond?'], a: ['“A medical visit. His heart. Nothing more. I left at five past nine and walked home; my wife let me in at half past.”', '“Een medisch bezoek. Zijn hart. Verder niets. Ik ging om vijf over negen weg en liep naar huis; mijn vrouw deed om half tien open.”'], gives: ['bra_visit'] },
            { id: 'time', q: ['How sure are you of the time of death?', 'Hoe zeker bent u van het tijdstip van overlijden?'], a: ['“Not very. The workshop was cold, the stove almost out, and that makes a body cool faster. Between nine and half past ten is as close as I can honestly get.”', '“Niet erg. Het was koud in de werkplaats en de kachel was bijna uit, dan koelt een lichaam sneller af. Tussen negen en half elf, nauwkeuriger kan ik het eerlijk gezegd niet zeggen.”'] },
          ],
          show: {
            quarrel: { a: ['He sighs. “Very well. Cornelis lent me two thousand guilders last year and wanted it back by Friday. I could not pay. But I do not kill my friends over money, Inspector.”', 'Hij zucht. “Goed dan. Cornelis leende me vorig jaar tweeduizend gulden en wilde het vrijdag terug. Ik kon niet betalen. Maar ik vermoord mijn vrienden niet om geld, inspecteur.”'], gives: ['bra_debt'], exposes: ['bra_visit'] },
            bolt: { a: ['“Then you know I could not have come back in. I heard her slide the bolt the moment I stepped outside.”', '“Dan weet u ook dat ik niet meer naar binnen kon. Ik hoorde haar de grendel dichtschuiven zodra ik buiten stond.”'] },
          },
          deny: ['“I am a doctor, Inspector, not a detective.”', '“Ik ben arts, inspecteur, geen rechercheur.”'],
        },
        {
          id: 'pieter', suspect: true, name: 'Pieter Lankhorst', role: ['apprentice clockmaker, 27', 'leerling-uurwerkmaker, 27'],
          about: ['Quiet and precise, with long, slender fingers. Six years under Vos. He lodges in a room on the second floor.', 'Stil en precies, met lange, smalle vingers. Al zes jaar in de leer bij Vos. Hij woont op een kamer op de tweede verdieping.'],
          quote: ['“Mr Vos was a genius. Everything I can do, I learnt from him.”', '“Meneer Vos was een genie. Alles wat ik kan, heb ik van hem geleerd.”'],
          ask: [
            { id: 'alibi', q: ['Where were you between nine and ten?', 'Waar was je tussen negen en tien uur?'], a: ['“In my room, reading. At ten to ten I went down, played cards with Miss Hoogland from ten until half past, and went to bed.”', '“Op mijn kamer, aan het lezen. Om tien voor tien ging ik naar beneden, kaartte van tien tot half elf met juffrouw Hoogland en ging daarna naar bed.”'], gives: ['pie_alibi'] },
            { id: 'master', q: ['What was he like to work for?', 'Hoe was het om voor hem te werken?'], a: ['“Strict. Brilliant. He could hear a worn pivot from across the room. Lately he went through the collection clock by clock, every evening.”', '“Streng. Briljant. Hij hoorde een versleten tap van de andere kant van de kamer. De laatste tijd nam hij elke avond de collectie door, klok voor klok.”'] },
          ],
          show: {
            summons: { a: ['A pause. “She told me, yes. I knocked, but he did not answer. I thought he had dozed off, so I went back to my room.”', 'Een stilte. “Dat zei ze, ja. Ik heb geklopt, maar hij gaf geen antwoord. Ik dacht dat hij was ingedut, dus ben ik teruggegaan naar mijn kamer.”'], gives: ['pie_knock'] },
            receipt: { a: ['“That movement was mine. I inherited it from my grandfather. A man may sell what is his.”', '“Dat uurwerk was van mij. Geërfd van mijn grootvader. Een mens mag verkopen wat van hem is.”'], gives: ['pie_inherit'] },
            blotter: { a: ['He goes white and stares at the mirror writing. “I will not say anything more without a lawyer.”', 'Hij wordt lijkbleek en staart naar het spiegelschrift. “Ik zeg niets meer zonder advocaat.”'], exposes: ['pie_inherit'] },
            strike: { a: ['“Anyone can turn the hands of a clock, Inspector.” His fingers drum on his knee.', '“Iedereen kan de wijzers van een klok verzetten, inspecteur.” Zijn vingers trommelen op zijn knie.'] },
            weight: { a: ['His eyes flick to De Reiger and back. “I oil that clock every Saturday. Of course my prints are on it.”', 'Zijn ogen schieten naar De Reiger en weer terug. “Ik olie die klok elke zaterdag. Natuurlijk staan mijn vingers erop.”'] },
            cuffs: { a: ['“Ink. I told Miss Hoogland. I spilt ink.”', '“Inkt. Dat heb ik juffrouw Hoogland gezegd. Ik had inkt gemorst.”'] },
            replica: { a: ['“A practice piece. The master set me exercises in engraving.”', '“Een oefenstuk. De meester gaf me graveeroefeningen.”'] },
            ledger: { a: ['“The master was getting forgetful. He put question marks everywhere.”', '“De meester werd vergeetachtig. Hij zette overal vraagtekens bij.”'] },
          },
          deny: ['“I don’t follow, Inspector.”', '“Ik kan u niet volgen, inspecteur.”'],
        },
        {
          id: 'tjallema', name: 'Mrs Tjallema', role: ['neighbour across the canal, witness', 'overbuurvrouw aan de gracht, getuige'],
          about: ['An elderly widow who sleeps badly and sits at her window with a cup of warm milk.', 'Een oudere weduwe die slecht slaapt en met een kop warme melk bij het raam zit.'],
          quote: ['“At my age you don’t sleep, Inspector. You watch.”', '“Op mijn leeftijd slaap je niet meer, inspecteur. Je kijkt.”'],
          ask: [
            { id: 'heard', q: ['What did you hear?', 'Wat hebt u gehoord?'], a: ['“When the carillon of the Nieuwe Kerk played the half hour, half past nine, I heard a dull thud from the top floor over there, and a cry. Then nothing. The light stayed on.”', '“Toen de beiaard van de Nieuwe Kerk het halve uur speelde, half tien, hoorde ik een doffe klap van de bovenste verdieping daar, en een kreet. Daarna niets meer. Het licht bleef branden.”'], gives: ['bang'] },
            { id: 'saw', q: ['Did you see anything?', 'Hebt u iets gezien?'], a: ['“A shadow behind the workshop window, a little later. Someone walking along the walls, stopping, walking on. As if he did something at every clock.”', '“Een schaduw achter het raam van de werkplaats, iets later. Iemand die langs de muren liep, stilstond en weer verder liep. Alsof hij bij elke klok iets deed.”'], gives: ['shadow'] },
            { id: 'later', q: ['Did anyone come to the door later?', 'Kwam er later nog iemand aan de deur?'], a: ['“Only young Mr Vos, around eleven, a bit unsteady. The housekeeper let him in.”', '“Alleen de jonge meneer Vos, rond elf uur, een beetje wankel. De huishoudster liet hem binnen.”'], gives: ['adr_home'] },
          ],
          show: {},
          deny: ['“I wouldn’t know about that, dear.”', '“Daar weet ik niets van, jongen.”'],
        },
      ],
      places: [
        {
          id: 'workshop', name: ['The workshop', 'De werkplaats'],
          about: ['A long, low room under the rafters, smelling of clock oil, brass and cold coal. The body lies beside the workbench.', 'Een lange, lage ruimte onder de dakbalken. Het ruikt naar klokkenolie, koper en koude kolen. Het lichaam ligt naast de werkbank.'],
          spots: [
            { id: 'clocks', q: ['Examine the stopped clocks', 'Bekijk de stilstaande klokken'], a: ['None of the five clocks is broken or run down. Each pendulum has been stopped by hand, and every pair of hands points at 22:15. The little travel clock has a slip of paper wedged into its balance. A fall could never do this.', 'Geen van de vijf klokken is kapot of afgelopen. Elke slinger is met de hand stilgezet en alle wijzers staan op 22:15. In de onrust van het reisklokje zit een papiertje geklemd. Een val kan dit nooit veroorzaken.'], gives: ['stopped'] },
            { id: 'frisian', needs: ['stopped'], q: ['Set the Frisian tail clock going again', 'Zet de Friese staartklok weer aan'], a: ['You push the pendulum and wait while the hands creep towards eleven. At eleven o’clock the clock strikes… ten. Someone turned the hands forward past ten o’clock without letting it strike, so the striking train fell an hour behind. The clock was stopped before ten, not at 22:15. Only someone who knows clocks would think to silence the strike.', 'Je geeft de slinger een zetje en wacht tot de wijzers naar elf uur kruipen. Om elf uur slaat de klok… tien keer. Iemand heeft de wijzers voorbij tien uur gedraaid zonder de klok te laten slaan, waardoor het slagwerk een uur achterloopt. De klok is vóór tienen stilgezet, niet om 22:15. Alleen iemand met verstand van klokken denkt eraan het slagwerk stil te houden.'], gives: ['strike'] },
            { id: 'heron', q: ['Look at the longcase clock De Reiger', 'Bekijk de staande klok De Reiger'], a: ['De Reiger is driven by two heavy brass weights on chains. The left one is grey with dust. The right one is polished clean, still damp at the hook, and in the engraved ring around its base sits a rust-brown crust. It is heavy enough to kill.', 'De Reiger wordt aangedreven door twee zware koperen gewichten aan kettingen. Het linker is grijs van het stof. Het rechter is blinkend schoon, nog vochtig bij de haak, en in de gegraveerde rand onderaan zit een roestbruin korstje. Zwaar genoeg om iemand te doden.'], gives: ['weight'] },
            { id: 'basin', q: ['Check the washbasin in the corner', 'Kijk bij de wasbak in de hoek'], a: ['The basin is still wet. The hand towel beside it is damp and pinkish, as if someone rinsed something red and wiped it dry.', 'De wasbak is nog nat. De handdoek ernaast is vochtig en roze verkleurd, alsof iemand iets roods heeft afgespoeld en drooggewreven.'], gives: ['towel'] },
            { id: 'blotter', q: ['Study the blotter on the desk', 'Bestudeer het vloeiblad op het bureau'], a: ['The blotting paper was fresh this evening. Held up to the mirror, Vos’s handwriting appears: “…I have reason to believe that P. L. has replaced movements in my collection with copies and sold the originals…” The letter itself is nowhere to be found.', 'Het vloeiblad is vanavond vers neergelegd. In de spiegel verschijnt het handschrift van Vos: “…heb ik reden te vermoeden dat P. L. uurwerken uit mijn collectie heeft vervangen door kopieën en de originelen heeft verkocht…” De brief zelf is nergens te vinden.'], gives: ['blotter'] },
            { id: 'desk', q: ['Search the desk', 'Doorzoek het bureau'], a: ['In a drawer lies the inventory of the collection. Three entries were marked in red pencil this week: a Lepaute pendulum, a Frisian clock by Hoogendijk and a Louis XV travel clock. Beside each: “movement not original?” The writing paper is missing its top sheets.', 'In een la ligt de inventaris van de collectie. Drie regels zijn deze week met rood potlood gemarkeerd: een pendule van Lepaute, een Friese klok van Hoogendijk en een Louis XV-reisklok. Erachter staat telkens: “uurwerk niet origineel?” Van het briefpapier ontbreken de bovenste vellen.'], gives: ['ledger'] },
          ],
        },
        {
          id: 'kitchen', name: ['The kitchen', 'De keuken'],
          about: ['Warm, with a card table by the stove and two chairs still pulled out.', 'Warm, met een kaarttafeltje bij het fornuis en twee stoelen die nog naar achteren staan.'],
          spots: [
            { id: 'slate', q: ['Read the slate by the stove', 'Lees de lei bij het fornuis'], a: ['Margriet keeps her chores on a slate. Under “Thursday”, in chalk: “tea up ¼ past 9 · P. to Mr Vos ½ past 9 · port 11”.', 'Margriet houdt haar klusjes bij op een lei. Onder “donderdag” staat in krijt: “thee boven kwart over 9 · P. naar meneer half 10 · port 11 uur”.'], gives: ['reminder'] },
            { id: 'doors', q: ['Check the doors', 'Controleer de deuren'], a: ['The back door is locked, with the key on the inside of the kitchen. The front door has a heavy bolt that can only be worked from inside. No window on the ground floor has been forced.', 'De achterdeur is op slot, met de sleutel aan de keukenkant. De voordeur heeft een zware grendel die alleen van binnenuit te bedienen is. Geen raam op de begane grond is geforceerd.'], gives: ['doors'] },
          ],
        },
        {
          id: 'pieterroom', name: ['Pieter’s room', 'Kamer van Pieter'],
          about: ['A narrow room on the second floor. Tidy, with a small workbench under the window.', 'Een smalle kamer op de tweede verdieping. Opgeruimd, met een klein werkbankje onder het raam.'],
          spots: [
            { id: 'coat', q: ['Search his coat', 'Doorzoek zijn jas'], a: ['In the inside pocket: a receipt from antique dealer Salomon Groen, Amsterdam, 9 January. “Bought from Mr P. Lankhorst: one French pendulum movement, 18th century, signed Lepaute. f 340.”', 'In de binnenzak: een kwitantie van antiquair Salomon Groen, Amsterdam, 9 januari. “Gekocht van de heer P. Lankhorst: één Frans pendule-uurwerk, 18e eeuw, gesigneerd Lepaute. f 340.”'], gives: ['receipt'] },
            { id: 'shirt', q: ['Look at the shirt drying on the chair', 'Bekijk het overhemd dat op de stoel droogt'], a: ['A white shirt, its cuffs freshly washed and still wet. On the left cuff a faint pink rim remains. There is no trace of ink.', 'Een wit overhemd met pas gewassen, nog natte manchetten. Op de linkermanchet zit nog een vage roze rand. Van inkt is geen spoor.'], gives: ['cuffs'] },
            { id: 'bench', q: ['Inspect his workbench', 'Bekijk zijn werkbankje'], a: ['A half-finished pendulum movement in brass. On the back plate someone is engraving a signature: “Lepaute à Paris”. The last letters are not done yet.', 'Een half afgemaakt pendule-uurwerk van messing. Op de achterplaat wordt een signatuur gegraveerd: “Lepaute à Paris”. De laatste letters zijn nog niet af.'], gives: ['replica'] },
          ],
        },
        {
          id: 'adriaanroom', name: ['Adriaan’s room', 'Kamer van Adriaan'],
          about: ['Clothes on the floor and a smell of cigars. The bed has been slept in, barely.', 'Kleren op de grond en een sigarenlucht. In het bed is nauwelijks geslapen.'],
          spots: [
            { id: 'waistcoat', q: ['Search his waistcoat', 'Doorzoek zijn vest'], a: ['A pawn ticket from the Delft pawnshop, 14 January: “gold pocket watch, Breguet, f 60”. And a scrap of paper: “V.R., Achterom, half past nine. Bring it.”', 'Een lommerdbriefje van de Delftse bank van lening, 14 januari: “gouden zakhorloge, Breguet, f 60”. En een papiertje: “V.R., Achterom, half tien. Neem het mee.”'], gives: ['pawn'] },
          ],
        },
        {
          id: 'cafe', name: ['Café ’t Wapen van Delft', 'Café ’t Wapen van Delft'],
          about: ['Chairs on the tables. The landlord is still sweeping up.', 'De stoelen staan al op tafel. De kastelein is nog aan het vegen.'],
          spots: [
            { id: 'landlord', q: ['Ask the landlord about Adriaan', 'Vraag de kastelein naar Adriaan'], a: ['“Young Vos? Here from a quarter to nine until eleven. But he went out around twenty past nine and was gone a good twenty-five minutes. Came back pale and ordered a double.”', '“De jonge Vos? Hier van kwart voor negen tot elf uur. Maar rond twintig over negen ging hij naar buiten, een goede vijfentwintig minuten. Kwam bleek terug en bestelde een dubbele.”'], gives: ['cafe'] },
          ],
        },
      ],
      clues: {
        clocks: { k: 'f', n: ['Five clocks at 22:15', 'Vijf klokken op 22:15'], t: ['All five clocks in the workshop have stopped at exactly 22:15.', 'Alle vijf klokken in de werkplaats staan stil op precies 22:15.'] },
        wound: { k: 'f', n: ['Head wound', 'Hoofdwond'], t: ['Vos was struck hard on the back of the head with something heavy and blunt. No weapon in sight.', 'Vos is hard op het achterhoofd geslagen met iets zwaars en stomps. Geen wapen te zien.'] },
        tea: { k: 'f', n: ['Untouched tea', 'Onaangeroerde thee'], t: ['The tea on the desk is untouched and ice cold, with a skin on the milk.', 'De thee op het bureau is onaangeroerd en ijskoud, met een vel op de melk.'] },
        est: { k: 's', by: 'brandt', n: ['Time of death (doctor)', 'Tijdstip van overlijden (dokter)'], t: ['Dr Brandt: at midnight Vos had been dead “one and a half to three hours”: between about 21:00 and 22:30.', 'Dr. Brandt: om middernacht was Vos “anderhalf tot drie uur” dood: tussen ongeveer 21:00 en 22:30.'] },
        door: { k: 'f', n: ['Workshop door', 'Deur van de werkplaats'], t: ['The workshop door was not locked. The key is in the victim’s trouser pocket.', 'De deur van de werkplaats was niet op slot. De sleutel zit in de broekzak van het slachtoffer.'] },
        stopped: { k: 'f', n: ['Stopped by hand', 'Met de hand stilgezet'], t: ['Every clock was stopped by hand and set to 22:15. Someone staged the time.', 'Elke klok is met de hand stilgezet en op 22:15 gezet. Iemand heeft het tijdstip in scène gezet.'] },
        strike: { k: 'f', n: ['The strike is an hour behind', 'Het slagwerk loopt een uur achter'], t: ['The Frisian clock strikes ten at eleven: its hands were turned past ten without striking. It was stopped before 22:00, by someone who knows clocks.', 'De Friese klok slaat tien om elf uur: de wijzers zijn zonder slaan voorbij tien gedraaid. Hij is vóór 22:00 stilgezet, door iemand met verstand van klokken.'] },
        weight: { k: 'f', n: ['A clean brass weight', 'Een schoon koperen gewicht'], t: ['One weight of De Reiger is polished clean and damp, with a rust-brown crust in its engraving. The other is dusty.', 'Eén gewicht van De Reiger is schoongepoetst en vochtig, met een roestbruin korstje in de gravering. Het andere is stoffig.'] },
        towel: { k: 'f', n: ['Pink towel', 'Roze handdoek'], t: ['The basin is wet and the towel beside it is damp and pink.', 'De wasbak is nat en de handdoek ernaast vochtig en roze.'] },
        blotter: { k: 'f', n: ['Mirror writing on the blotter', 'Spiegelschrift op het vloeiblad'], t: ['Vos wrote tonight: “…reason to believe that P. L. has replaced movements in my collection with copies and sold the originals…” The letter is gone.', 'Vos schreef vanavond: “…reden te vermoeden dat P. L. uurwerken uit mijn collectie heeft vervangen door kopieën en de originelen heeft verkocht…” De brief is weg.'] },
        ledger: { k: 'f', n: ['Inventory with question marks', 'Inventaris met vraagtekens'], t: ['This week Vos marked three clocks, among them a Lepaute pendulum: “movement not original?”', 'Vos markeerde deze week drie klokken, waaronder een pendule van Lepaute: “uurwerk niet origineel?”'] },
        reminder: { k: 'f', n: ['The kitchen slate', 'De lei in de keuken'], t: ['“tea up ¼ past 9 · P. to Mr Vos ½ past 9 · port 11”', '“thee boven kwart over 9 · P. naar meneer half 10 · port 11 uur”'] },
        doors: { k: 'f', n: ['Doors locked from inside', 'Deuren van binnen op slot'], t: ['The back door is locked from the kitchen side; the front door bolt only works from inside. Nothing was forced.', 'De achterdeur is aan de keukenkant op slot; de grendel van de voordeur werkt alleen van binnenuit. Niets is geforceerd.'] },
        receipt: { k: 'f', n: ['Receipt from Salomon Groen', 'Kwitantie van Salomon Groen'], t: ['On 9 January Pieter sold an 18th-century French movement signed Lepaute to a dealer in Amsterdam for f 340.', 'Pieter verkocht op 9 januari een 18e-eeuws Frans uurwerk, gesigneerd Lepaute, voor f 340 aan een antiquair in Amsterdam.'] },
        cuffs: { k: 'f', n: ['Washed cuffs', 'Gewassen manchetten'], t: ['Pieter’s shirt cuffs were washed tonight. A faint pink rim, no ink.', 'De manchetten van Pieters overhemd zijn vanavond gewassen. Een vage roze rand, geen inkt.'] },
        replica: { k: 'f', n: ['A copy in the making', 'Een kopie in wording'], t: ['On Pieter’s bench: a new movement with a half-engraved signature “Lepaute à Paris”.', 'Op Pieters werkbank: een nieuw uurwerk met een half gegraveerde signatuur “Lepaute à Paris”.'] },
        pawn: { k: 'f', n: ['Pawn ticket and a note', 'Lommerdbriefje en een briefje'], t: ['Adriaan pawned a gold Breguet on 14 January. Note: “V.R., Achterom, half past nine. Bring it.”', 'Adriaan beleende op 14 januari een gouden Breguet. Briefje: “V.R., Achterom, half tien. Neem het mee.”'] },
        cafe: { k: 'f', n: ['Adriaan left the café', 'Adriaan verliet het café'], t: ['The landlord: Adriaan was out from about 21:20 to 21:45.', 'De kastelein: Adriaan was van ongeveer 21:20 tot 21:45 weg.'] },
        bang: { k: 's', by: 'tjallema', n: ['A thud at half past nine', 'Een klap om half tien'], t: ['Mrs Tjallema heard a thud and a cry from the workshop as the carillon played half past nine.', 'Mevrouw Tjallema hoorde een klap en een kreet uit de werkplaats toen de beiaard half tien speelde.'] },
        shadow: { k: 's', by: 'tjallema', n: ['A shadow by the clocks', 'Een schaduw bij de klokken'], t: ['Shortly after the thud someone walked along the workshop walls, stopping at every clock.', 'Kort na de klap liep iemand langs de muren van de werkplaats en bleef bij elke klok staan.'] },
        adr_home: { k: 's', by: 'tjallema', n: ['Adriaan home at eleven', 'Adriaan om elf uur thuis'], t: ['Mrs Tjallema saw Adriaan come home around eleven; the housekeeper let him in.', 'Mevrouw Tjallema zag Adriaan rond elf uur thuiskomen; de huishoudster liet hem binnen.'] },
        adr_alibi: { k: 's', by: 'adriaan', n: ['Adriaan: all evening in the café', 'Adriaan: de hele avond in het café'], t: ['From 20:45 to 23:00 in ’t Wapen van Delft, then home to bed.', 'Van 20:45 tot 23:00 in ’t Wapen van Delft, daarna naar huis en naar bed.'] },
        adr_debts: { k: 's', by: 'adriaan', n: ['Adriaan’s debts', 'Adriaans schulden'], t: ['Adriaan owes money; his father refused to help.', 'Adriaan heeft schulden; zijn vader weigerde te helpen.'] },
        adr_vanrijn: { k: 's', by: 'adriaan', n: ['Adriaan met a moneylender', 'Adriaan zag een geldschieter'], t: ['From 21:20 to 21:45 Adriaan met moneylender Van Rijn in the Achterom to pay off debts.', 'Van 21:20 tot 21:45 zag Adriaan geldschieter Van Rijn in de Achterom om schuld af te lossen.'] },
        adr_watch: { k: 's', by: 'adriaan', n: ['Adriaan took the Breguet', 'Adriaan nam de Breguet mee'], t: ['Adriaan took his father’s gold watch from the workshop yesterday and pawned it.', 'Adriaan nam gisteren het gouden horloge van zijn vader uit de werkplaats en beleende het.'] },
        bolt: { k: 's', by: 'margriet', n: ['The bolt on the front door', 'De grendel op de voordeur'], t: ['Margriet bolted the front door at 21:05 after the doctor left, and only opened it again at 23:00 for Adriaan.', 'Margriet deed om 21:05 de grendel op de voordeur na het vertrek van de dokter en deed pas om 23:00 weer open voor Adriaan.'] },
        mar_kitchen: { k: 's', by: 'margriet', n: ['Margriet: tea at 21:15, then the kitchen', 'Margriet: thee om 21:15, daarna de keuken'], t: ['She brought tea at 21:15 and stayed in the kitchen until 23:35.', 'Ze bracht om 21:15 de thee en bleef tot 23:35 in de keuken.'] },
        summons: { k: 's', by: 'margriet', n: ['Pieter was sent for', 'Pieter werd ontboden'], t: ['At 21:15 Vos, writing, asked for Pieter to be sent up at half past nine. Margriet told Pieter.', 'Om 21:15 vroeg Vos, aan het schrijven, om Pieter om half tien naar boven te sturen. Margriet zei het tegen Pieter.'] },
        quarrel: { k: 's', by: 'margriet', n: ['Raised voices at half past eight', 'Ruzie om half negen'], t: ['While the doctor was there: raised voices, “Friday” and “two thousand”.', 'Toen de dokter er was: verheffen van stemmen, “vrijdag” en “tweeduizend”.'] },
        wet: { k: 's', by: 'margriet', n: ['Wet sleeves at ten to ten', 'Natte mouwen om tien voor tien'], t: ['Pieter came down at 21:50 with wet sleeves, “spilt ink”, and suggested a game of cards, which he never does.', 'Pieter kwam om 21:50 naar beneden met natte mouwen, “inkt gemorst”, en stelde voor te kaarten, wat hij nooit doet.'] },
        cards: { k: 's', by: 'margriet', n: ['Cards from ten to half past', 'Kaarten van tien tot half elf'], t: ['Margriet and Pieter played cards in the kitchen from 22:00 to 22:30.', 'Margriet en Pieter kaartten van 22:00 tot 22:30 in de keuken.'] },
        stairs: { k: 's', by: 'margriet', n: ['The creaking stair', 'De krakende traptree'], t: ['Around 21:25 Margriet heard the attic stair creak: someone went up to the workshop. Only she and Pieter were in the house.', 'Rond 21:25 hoorde Margriet de zoldertrap kraken: iemand ging naar de werkplaats. Alleen zij en Pieter waren in huis.'] },
        mar_will: { k: 's', by: 'margriet', n: ['A legacy for Margriet', 'Een legaat voor Margriet'], t: ['Vos left Margriet five thousand guilders. She knew.', 'Vos liet Margriet vijfduizend gulden na. Ze wist het.'] },
        bra_visit: { k: 's', by: 'brandt', n: ['Brandt: a medical visit', 'Brandt: een medisch bezoek'], t: ['Brandt says he came about Vos’s heart, left at 21:05 and was home at 21:30.', 'Brandt zegt dat hij kwam voor het hart van Vos, om 21:05 vertrok en om 21:30 thuis was.'] },
        bra_debt: { k: 's', by: 'brandt', n: ['Brandt’s debt', 'De schuld van Brandt'], t: ['Brandt owed Vos two thousand guilders, due on Friday, and could not pay.', 'Brandt was Vos tweeduizend gulden schuldig, te betalen op vrijdag, en kon niet betalen.'] },
        pie_alibi: { k: 's', by: 'pieter', n: ['Pieter: in his room until 21:50', 'Pieter: tot 21:50 op zijn kamer'], t: ['Pieter says he read in his room from 21:00 to 21:50, then played cards until 22:30.', 'Pieter zegt dat hij van 21:00 tot 21:50 op zijn kamer las en daarna tot 22:30 kaartte.'] },
        pie_knock: { k: 's', by: 'pieter', n: ['Pieter: knocked, no answer', 'Pieter: geklopt, geen antwoord'], t: ['Pieter now says he did go up, knocked, got no answer and went back to his room.', 'Pieter zegt nu dat hij wél naar boven ging, klopte, geen antwoord kreeg en terugging naar zijn kamer.'] },
        pie_inherit: { k: 's', by: 'pieter', n: ['Pieter: an inherited movement', 'Pieter: een geërfd uurwerk'], t: ['Pieter says the Lepaute movement he sold was inherited from his grandfather.', 'Pieter zegt dat het verkochte Lepaute-uurwerk een erfstuk van zijn grootvader was.'] },
      },
      culprit: 'pieter',
      motives: [
        ['inherit', ['To inherit the estate and pay off gambling debts', 'Om het vermogen te erven en speelschulden af te lossen']],
        ['exposed', ['He was about to be exposed for replacing collection movements with copies and selling the originals', 'Hij stond op het punt ontmaskerd te worden: hij verving uurwerken uit de collectie door kopieën en verkocht de originelen']],
        ['loan', ['To escape repaying a loan of two thousand guilders', 'Om onder een lening van tweeduizend gulden uit te komen']],
        ['legacy', ['To collect a legacy of five thousand guilders', 'Om een legaat van vijfduizend gulden te krijgen']],
        ['envy', ['Jealousy of the master’s talent', 'Jaloezie op het talent van de meester']],
      ],
      motive: 'exposed',
      methods: [
        ['weight', ['Struck with a brass weight from De Reiger around 21:30, then stopped every clock at 22:15 to create an alibi', 'Geslagen met een koperen gewicht van De Reiger rond 21:30, daarna alle klokken op 22:15 stilgezet voor een alibi']],
        ['fall', ['A quarrel and a push around 22:15: a fatal fall against the workbench', 'Een ruzie en een duw rond 22:15: een dodelijke val tegen de werkbank']],
        ['poker', ['Struck with the poker at 22:15; the blow shook the clocks to a stop', 'Geslagen met de pook om 22:15; door de klap vielen de klokken stil']],
        ['poison', ['Poison in the tea, then a fall', 'Gif in de thee, daarna een val']],
      ],
      method: 'weight',
      key: ['bang', 'strike', 'stopped', 'weight', 'blotter', 'stairs', 'summons', 'reminder', 'receipt', 'cuffs', 'replica', 'towel', 'ledger', 'wet', 'shadow'],
      hints: [
        { until: 'stopped', h: ['Five clocks that stop at the same moment… Look closely at how they stopped.', 'Vijf klokken die op hetzelfde moment stilstaan… Kijk eens goed hoe ze stilstaan.'] },
        { until: 'bang', h: ['Someone across the canal was still awake.', 'Aan de overkant van de gracht was nog iemand wakker.'] },
        { until: 'bolt', h: ['Who could still get into the house after the doctor left? The housekeeper locks up.', 'Wie kon er na het vertrek van de dokter nog binnenkomen? De huishoudster sluit af.'] },
        { until: 'blotter', h: ['A letter can vanish, but sometimes it leaves a mirror image behind.', 'Een brief kan verdwijnen, maar laat soms een spiegelbeeld achter.'] },
        { until: 'strike', h: ['A striking clock remembers more than its hands show.', 'Een klok die slaat, onthoudt meer dan zijn wijzers laten zien.'] },
        { h: ['Who in this house could make the clocks lie, and who was sent for at half past nine?', 'Wie in dit huis kon de klokken laten liegen, en wie werd om half tien ontboden?'] },
      ],
      story: [
        ['For months Pieter Lankhorst had been taking original 18th-century movements out of the collection, replacing them with his own skilful copies and selling the originals to a dealer in Amsterdam. This week Vos began to suspect it. On the evening of the murder he was writing a letter to the police.',
          'Pieter Lankhorst haalde al maanden originele 18e-eeuwse uurwerken uit de collectie, verving ze door zijn eigen knappe kopieën en verkocht de originelen aan een antiquair in Amsterdam. Deze week kreeg Vos argwaan. Op de avond van de moord schreef hij een brief aan de politie.'],
        ['At 21:15 Vos asked Margriet to send Pieter up at half past nine. Pieter climbed the creaking attic stair at about 21:25. Vos confronted him; at half past nine Pieter seized the right-hand brass weight of De Reiger and struck him down. Mrs Tjallema heard the thud as the carillon played.',
          'Om 21:15 vroeg Vos aan Margriet om Pieter om half tien naar boven te sturen. Rond 21:25 liep Pieter de krakende zoldertrap op. Vos confronteerde hem; om half tien greep Pieter het rechter koperen gewicht van De Reiger en sloeg hem neer. Mevrouw Tjallema hoorde de klap toen de beiaard speelde.'],
        ['Then the clockmaker in him took over. He rinsed the weight and his hands at the basin, hung the weight back and took the letter, not noticing the blotter. He stopped every clock and set it to 22:15, a time when he planned to be sitting in the kitchen with a witness. Out of habit he silenced the strike of the Frisian clock as he turned it past ten, and that left it an hour behind. At 21:50 he came down with wet sleeves and, for the first time ever, suggested a game of cards.',
          'Daarna nam de uurwerkmaker in hem het over. Hij spoelde het gewicht en zijn handen af bij de wasbak, hing het gewicht terug en nam de brief mee, zonder aan het vloeiblad te denken. Hij zette alle klokken stil op 22:15, een tijdstip waarop hij met een getuige in de keuken wilde zitten. Uit gewoonte hield hij het slagwerk van de Friese klok stil toen hij die voorbij tien draaide, en daardoor liep die een uur achter. Om 21:50 kwam hij met natte mouwen naar beneden en stelde voor het eerst van zijn leven voor om te kaarten.'],
        ['Adriaan, Dr Brandt and Margriet all had a motive and a secret, but none of them was the killer. The front door was bolted from 21:05 until 23:00, which rules out the doctor and the son at half past nine.',
          'Adriaan, dokter Brandt en Margriet hadden allemaal een motief en een geheim, maar geen van hen was de dader. De voordeur zat van 21:05 tot 23:00 op de grendel, en dat sluit de dokter en de zoon om half tien uit.'],
      ],
      timeline: [
        ['20:00', ['Dr Brandt arrives; around 20:30 a quarrel about his debt.', 'Dr. Brandt komt; rond 20:30 ruzie over zijn schuld.']],
        ['21:05', ['Brandt leaves. Margriet bolts the front door.', 'Brandt vertrekt. Margriet doet de voordeur op de grendel.']],
        ['21:15', ['Tea upstairs. Vos, writing, sends for Pieter at half past nine.', 'Thee boven. Vos, aan het schrijven, laat Pieter om half tien komen.']],
        ['21:20', ['Adriaan leaves the café to meet moneylender Van Rijn.', 'Adriaan verlaat het café voor geldschieter Van Rijn.']],
        ['21:25', ['The attic stair creaks: Pieter goes up.', 'De zoldertrap kraakt: Pieter gaat naar boven.']],
        ['21:30', ['The carillon plays. Pieter strikes Vos with the brass weight.', 'De beiaard speelt. Pieter slaat Vos neer met het koperen gewicht.']],
        ['21:35', ['Pieter cleans the weight, takes the letter and sets every clock to 22:15.', 'Pieter maakt het gewicht schoon, neemt de brief mee en zet alle klokken op 22:15.']],
        ['21:50', ['Pieter comes down with wet sleeves and proposes cards.', 'Pieter komt met natte mouwen beneden en stelt voor te kaarten.']],
        ['22:00', ['Cards in the kitchen until 22:30: the alibi for “22:15”.', 'Kaarten in de keuken tot 22:30: het alibi voor “22:15”.']],
        ['23:00', ['Margriet unbolts the door for Adriaan.', 'Margriet doet de grendel open voor Adriaan.']],
        ['23:35', ['Margriet finds the body.', 'Margriet vindt het lichaam.']],
      ],
      why: [
        ['stopped', ['The clocks were stopped by hand: the time of death was staged.', 'De klokken zijn met de hand stilgezet: het tijdstip is in scène gezet.']],
        ['bang', ['The real moment: the thud at half past nine.', 'Het echte moment: de klap om half tien.']],
        ['strike', ['The killer knew clocks well enough to silence a strike.', 'De dader had genoeg verstand van klokken om het slagwerk stil te houden.']],
        ['bolt', ['With the door bolted, only Margriet and Pieter were inside at 21:30.', 'Met de grendel erop waren om 21:30 alleen Margriet en Pieter binnen.']],
        ['stairs', ['Someone went up at 21:25, while Pieter claimed to be reading.', 'Iemand ging om 21:25 naar boven, terwijl Pieter zegt dat hij las.']],
        ['blotter', ['The missing letter named “P. L.”: the motive.', 'De verdwenen brief noemde “P. L.”: het motief.']],
        ['receipt', ['The sold Lepaute movement matches the question mark in the inventory and the copy on his bench.', 'Het verkochte Lepaute-uurwerk past bij het vraagteken in de inventaris en de kopie op zijn werkbank.']],
        ['weight', ['The clean, damp weight was the weapon.', 'Het schone, vochtige gewicht was het wapen.']],
        ['cuffs', ['No ink on the cuffs: he washed blood off.', 'Geen inkt op de manchetten: hij waste bloed af.']],
      ],
      next: ['Next case: a painting vanishes in the middle of a crowded reception. Eighty guests, one guard, and not a single one of them left with a parcel.', 'Volgende zaak: midden op een drukke receptie verdwijnt een schilderij. Tachtig gasten, één bewaker, en niemand ging met een pakket naar buiten.'],
    },

    /* ------------------------------------------------------------------------------------------------------------- */
    {
      id: 'frame', kind: 'theft', diff: 2,
      title: ['The Empty Frame', 'De Lege Lijst'],
      where: ['Haarlem, 15 November 1974', 'Haarlem, 15 november 1974'],
      start: 22 * 60 + 40, step: 10, budget: 32, par: 20,
      intro: [
        ['Museum Van Heel held a reception tonight for its new wing. At 22:10, curator Hendrik Molenaar led a guest into Gallery 3 and found the museum’s pride, “Girl with a Green Shawl” by Jacoba Rensink (1661), cut out of its frame.',
          'Museum Van Heel gaf vanavond een receptie voor de nieuwe vleugel. Om 22:10 liep conservator Hendrik Molenaar met een gast Zaal 3 binnen en zag dat de trots van het museum, “Meisje met de groene sjaal” van Jacoba Rensink (1661), uit de lijst was gesneden.'],
        ['Eighty guests, one guard, one doorman, and rain outside. Nobody has left the building since the alarm. The painting must still be here somewhere.',
          'Tachtig gasten, één bewaker, één portier, en buiten regent het. Sinds het alarm heeft niemand het gebouw verlaten. Het schilderij moet hier nog ergens zijn.'],
      ],
      task: ['Find out who took the painting, why and how. The guests may be held until 03:00.', 'Ontdek wie het schilderij heeft meegenomen, waarom en hoe. De gasten mogen tot 03:00 worden vastgehouden.'],
      begin: ['emptyframe', 'alarm', 'doorman', 'lastseen'],
      people: [
        {
          id: 'molenaar', suspect: true, name: 'Hendrik Molenaar', role: ['curator, 58', 'conservator, 58'],
          about: ['Silver hair, a velvet bow tie, a voice made for speeches. He has run the collection for twenty years.', 'Zilvergrijs haar, een fluwelen strik en een stem voor toespraken. Hij beheert de collectie al twintig jaar.'],
          quote: ['“Our pearl! Cut out like a piece of cloth. Whoever did this is a barbarian.”', '“Onze parel! Eruit gesneden als een lap stof. Wie dit deed, is een barbaar.”'],
          ask: [
            { id: 'evening', q: ['Where were you during the reception?', 'Waar was u tijdens de receptie?'], a: ['“I gave my speech at nine and stayed in the great hall with our guests until ten past ten, when I took the baron to see the Rensink.”', '“Om negen uur hield ik mijn toespraak en daarna bleef ik in de grote hal bij de gasten, tot ik om tien over tien met de baron naar de Rensink liep.”'], gives: ['mol_hall'] },
            { id: 'alarm', q: ['Why was the alarm in Gallery 3 not working?', 'Waarom werkte het alarm in Zaal 3 niet?'], a: ['“A faulty sensor since Monday. The engineer simply could not come before the reception. Bad luck.”', '“Een defecte sensor sinds maandag. De monteur kon gewoon niet vóór de receptie komen. Pech.”'], gives: ['mol_alarm'] },
            { id: 'painting', q: ['Tell me about the painting.', 'Vertel eens over het schilderij.'], a: ['“Rensink painted only nine works. This is her best. It was due for a technical examination on Tuesday, a routine matter, Miss Bakema’s idea.”', '“Rensink schilderde maar negen werken. Dit is haar beste. Dinsdag zou het technisch onderzocht worden, een routinekwestie, een idee van juffrouw Bakema.”'], gives: ['exam'] },
          ],
          show: {
            repair: { a: ['A short silence. “I postponed it, yes. The noise of drilling during the preparations… One must set priorities.”', 'Een korte stilte. “Ik heb het uitgesteld, ja. Dat geboor tijdens de voorbereidingen… Je moet prioriteiten stellen.”'], exposes: ['mol_alarm'] },
            sanne_saw: { a: ['“I… went to the gentlemen’s room. Is that a crime now?” He dabs his forehead.', '“Ik… ging naar het herentoilet. Is dat tegenwoordig een misdaad?” Hij dept zijn voorhoofd.'], exposes: ['mol_hall'], gives: ['mol_toilet'] },
            copy: { a: ['“Absurd. That painting has hung here for forty years. Miss Bakema is overworked.”', '“Absurd. Dat schilderij hangt hier al veertig jaar. Juffrouw Bakema is overwerkt.”'] },
            telegram: { a: ['He looks at the telegram for a long time. Then he sits down. “I would like to call my solicitor.”', 'Hij kijkt lang naar het telegram. Dan gaat hij zitten. “Ik wil graag mijn advocaat bellen.”'] },
            crackle: { a: ['“Old restorations. I told her so at the time. She sees ghosts.”', '“Oude restauraties. Dat heb ik haar toen al gezegd. Ze ziet spoken.”'] },
          },
          deny: ['“I fail to see the relevance, Inspector.”', '“Ik zie het belang daarvan niet, inspecteur.”'],
        },
        {
          id: 'lotte', suspect: true, name: 'Lotte Bakema', role: ['restorer, 31', 'restauratrice, 31'],
          about: ['Sharp eyes, ink on her fingers. She was passed over for the deputy curator post this spring.', 'Scherpe blik, inkt op haar vingers. Dit voorjaar werd ze gepasseerd voor de functie van adjunct-conservator.'],
          quote: ['“If anything happened to that painting, I want to know exactly what.”', '“Als er iets met dat schilderij is gebeurd, wil ik precies weten wat.”'],
          ask: [
            { id: 'evening', q: ['Where were you this evening?', 'Waar was u vanavond?'], a: ['“At the reception the whole time, mostly with the press. I locked the restoration studio at six and haven’t been back.”', '“De hele tijd op de receptie, vooral bij de pers. Om zes uur heb ik het restauratieatelier afgesloten en ik ben er niet meer geweest.”'], gives: ['lot_evening'] },
            { id: 'painting', q: ['What did you think of the painting lately?', 'Wat vond u de laatste tijd van het schilderij?'], a: ['“On 3 November I noticed the crackle looked too even, almost drawn. I told Mr Molenaar. He said it was an old restoration. I booked an X-ray and a paint sample for Tuesday anyway.”', '“Op 3 november viel me op dat het craquelé te regelmatig was, bijna getekend. Ik heb het meneer Molenaar gezegd. Hij zei dat het een oude restauratie was. Ik heb toch röntgenonderzoek en een verfmonster voor dinsdag gepland.”'], gives: ['crackle'] },
            { id: 'keys', q: ['Who has keys to the studio?', 'Wie heeft sleutels van het atelier?'], a: ['“Only two people: me and Mr Molenaar. The guard doesn’t, not even a master key.”', '“Maar twee mensen: ik en meneer Molenaar. De bewaker niet, zelfs geen loper.”'], gives: ['keys'] },
          ],
          show: {
            canvas: { a: ['She unrolls the canvas under a lamp, takes a scraping from the edge and tests it. “Titanium white. That pigment didn’t exist before the 1920s. Inspector, this is a copy. A good one. The canvas that hung here was not painted in 1661.”', 'Ze rolt het doek uit onder een lamp, schraapt een beetje verf van de rand en test het. “Titaanwit. Dat pigment bestond niet vóór de jaren twintig. Inspecteur, dit is een kopie. Een goede. Het doek dat hier hing, is niet in 1661 geschilderd.”'], gives: ['copy'] },
            scalpel: { a: ['“One of my No. 10 scalpels. That set was complete at six o’clock, I’d swear to it.”', '“Een van mijn scalpels nummer 10. Die set was om zes uur compleet, dat zweer ik.”'] },
            cut: { a: ['“A scalpel, not a knife. Whoever did this has cut canvas before.”', '“Een scalpel, geen mes. Wie dit deed, heeft eerder doek gesneden.”'] },
          },
          deny: ['“That isn’t my department, I’m afraid.”', '“Dat is niet mijn afdeling, vrees ik.”'],
        },
        {
          id: 'ruud', suspect: true, name: 'Ruud Vermeulen', role: ['security guard, 45', 'bewaker, 45'],
          about: ['A big man in a uniform that is too tight. The only guard on duty tonight.', 'Een grote man in een te strak uniform. De enige bewaker van dienst vanavond.'],
          quote: ['“I was at my post all evening, Inspector. All evening.”', '“Ik heb de hele avond op mijn post gestaan, inspecteur. De hele avond.”'],
          ask: [
            { id: 'post', q: ['Where exactly was your post?', 'Waar was uw post precies?'], a: ['“At the top of the stairs, between Galleries 2 and 4. I didn’t leave it once.”', '“Boven aan de trap, tussen Zaal 2 en 4. Ik ben er geen moment weggeweest.”'], gives: ['ruud_post'] },
            { id: 'alarm', q: ['What do you know about the broken alarm?', 'Wat weet u van het kapotte alarm?'], a: ['“Mr Molenaar told me on Monday not to worry, it would be fixed after the reception. I wrote it in my book.”', '“Meneer Molenaar zei maandag dat ik me geen zorgen hoefde te maken, het werd na de receptie gemaakt. Ik heb het in mijn boekje gezet.”'], gives: ['ruud_alarm'] },
          ],
          show: {
            phone: { a: ['He goes red. “Twenty minutes. I had money on the racing in Vincennes and needed to call my bookmaker. Please don’t tell my wife. When I came back, Gallery 3 was dark like always.”', 'Hij wordt rood. “Twintig minuten. Ik had geld op de draverij in Vincennes en moest mijn bookmaker bellen. Zeg het alstublieft niet tegen mijn vrouw. Toen ik terugkwam, was Zaal 3 donker zoals altijd.”'], gives: ['ruud_out'], exposes: ['ruud_post'] },
          },
          deny: ['“Couldn’t tell you, Inspector.”', '“Geen idee, inspecteur.”'],
        },
        {
          id: 'baron', suspect: true, name: 'Baron Frederik van Asperen', role: ['collector and donor, 66', 'verzamelaar en donateur, 66'],
          about: ['Old money, a monocle on a ribbon, and a large leather portfolio he will not put down.', 'Oud geld, een monocle aan een lint en een grote leren portfolio die hij niet loslaat.'],
          quote: ['“A tragedy. That girl deserves better than some thief’s attic.”', '“Een tragedie. Dat meisje verdient beter dan de zolder van een dief.”'],
          ask: [
            { id: 'offer', q: ['Did you ever want to buy the painting?', 'Wilde u het schilderij ooit kopen?'], a: ['“Buy it? From a museum? My dear Inspector, one does not do such things.”', '“Kopen? Van een museum? Beste inspecteur, zoiets doet men niet.”'], gives: ['bar_never'] },
            { id: 'portfolio', q: ['What is in your portfolio?', 'Wat zit er in uw portfolio?'], a: ['He opens it without fuss: twelve Rembrandt etchings, each in its own sleeve. “I brought them to show Molenaar. A loan for the new wing.” No rolled canvas.', 'Hij opent hem zonder gedoe: twaalf etsen van Rembrandt, elk in een eigen hoes. “Ik had ze meegenomen voor Molenaar. Een bruikleen voor de nieuwe vleugel.” Geen opgerold doek.'], gives: ['portfolio'] },
          ],
          show: {
            offerletter: { a: ['He sighs. “Very well. I offered nine hundred thousand last summer and was refused. But one doesn’t steal what one cannot hang, Inspector. Where would I show it?”', 'Hij zucht. “Goed dan. Ik heb vorige zomer negenhonderdduizend geboden en kreeg nee. Maar je steelt niet wat je niet kunt ophangen, inspecteur. Waar zou ik het moeten laten zien?”'], gives: ['bar_offer'], exposes: ['bar_never'] },
          },
          deny: ['“I wouldn’t know, I’m sure.”', '“Daar zou ik werkelijk niets van weten.”'],
        },
        {
          id: 'sanne', name: 'Sanne Dijkhuis', role: ['waitress from the caterer, witness', 'serveerster van de catering, getuige'],
          about: ['Twenty-two, quick, and she notices everything that happens around her tray.', 'Tweeëntwintig, vlot, en ze ziet alles wat er rond haar dienblad gebeurt.'],
          quote: ['“People never look at the waitress. But the waitress looks at them.”', '“Mensen kijken nooit naar de serveerster. Maar de serveerster kijkt wel naar hen.”'],
          ask: [
            { id: 'saw', q: ['Did you notice anything unusual?', 'Is u iets vreemds opgevallen?'], a: ['“At about a quarter to ten I was fetching glasses from the service corridor. Mr Molenaar came out of it, from the gallery side, wiping his hands on a handkerchief. He was red in the face and walked straight past me.”', '“Rond kwart voor tien haalde ik glazen uit de dienstgang. Meneer Molenaar kwam daar vandaan, van de kant van de zalen, en veegde zijn handen af aan een zakdoek. Hij had een rood hoofd en liep me straal voorbij.”'], gives: ['sanne_saw'] },
            { id: 'baron', q: ['Where was the baron during the evening?', 'Waar was de baron tijdens de avond?'], a: ['“By the buffet with the mayor’s wife, from half past nine until Mr Molenaar came to fetch him. He ate four salmon toasts.”', '“Bij het buffet met de vrouw van de burgemeester, van half tien tot meneer Molenaar hem kwam halen. Hij at vier toastjes zalm.”'], gives: ['baron_ok'] },
          ],
          show: {},
          deny: ['“Sorry, I only did the drinks.”', '“Sorry, ik deed alleen de drankjes.”'],
        },
      ],
      places: [
        {
          id: 'gallery', name: ['Gallery 3', 'Zaal 3'],
          about: ['A small, dark-panelled room. On the far wall hangs a gilded frame with a hole where a girl used to look at you.', 'Een kleine zaal met donkere lambrisering. Aan de achterwand hangt een vergulde lijst met een gat waar een meisje je vroeger aankeek.'],
          spots: [
            { id: 'cut', q: ['Examine the cut edges', 'Bekijk de snijranden'], a: ['The canvas was cut along the inside of the frame in four long, clean strokes, without a single false start. A very sharp, short blade: a scalpel, not a knife.', 'Het doek is langs de binnenkant van de lijst losgesneden in vier lange, strakke halen, zonder één misser. Een zeer scherp, kort lemmet: een scalpel, geen mes.'], gives: ['cut'] },
            { id: 'floor', q: ['Search the floor', 'Doorzoek de vloer'], a: ['Under the frame lie a few flakes of paint and, half under the radiator, the paper wrapper of a No. 10 surgical scalpel blade.', 'Onder de lijst liggen een paar verfschilfers en half onder de radiator het papieren hoesje van een chirurgisch scalpelmesje nummer 10.'], gives: ['wrapper'] },
          ],
        },
        {
          id: 'studio', name: ['The restoration studio', 'Het restauratieatelier'],
          about: ['A white room with easels, lamps and the sharp smell of solvents. The door was locked; it has not been forced.', 'Een witte ruimte met ezels, lampen en een scherpe lucht van oplosmiddelen. De deur zat op slot en is niet geforceerd.'],
          spots: [
            { id: 'scalpels', q: ['Check the instruments', 'Bekijk de instrumenten'], a: ['A roll of scalpels in numbered loops. Loop No. 10 is empty.', 'Een rol met scalpels in genummerde lusjes. Lusje nummer 10 is leeg.'], gives: ['scalpel'] },
            { id: 'planning', q: ['Read the planning board', 'Lees het planbord'], a: ['On the board, in Lotte’s writing: “Tue 19/11: Rensink, X-ray + paint sample. Crackle too even?”', 'Op het bord, in het handschrift van Lotte: “di 19/11: Rensink, röntgen + verfmonster. Craquelé te regelmatig?”'], gives: ['schedule'] },
          ],
        },
        {
          id: 'office', name: ['The curator’s office', 'Kantoor van de conservator'],
          about: ['Leather chairs, stacks of catalogues and a desk with locked drawers.', 'Leren stoelen, stapels catalogi en een bureau met afgesloten laden.'],
          spots: [
            { id: 'correspondence', q: ['Go through the correspondence', 'Neem de correspondentie door'], a: ['A carbon copy of a repair order for the Gallery 3 sensor, dated Monday, and a note in Molenaar’s hand: “Phoned Tuesday: engineer cancelled until after the reception. HM.” Further down: a letter from Baron van Asperen, last July, offering f 900,000 for the Rensink, with “refused” across it in pencil.', 'Een doorslag van een reparatieopdracht voor de sensor van Zaal 3, gedateerd maandag, en een briefje in het handschrift van Molenaar: “Dinsdag gebeld: monteur afgezegd tot na de receptie. HM.” Verderop: een brief van baron Van Asperen van afgelopen juli, met een bod van f 900.000 op de Rensink, met potlood erover: “afgewezen”.'], gives: ['repair', 'offerletter'] },
            { id: 'insurance', q: ['Look at the insurance file', 'Bekijk het verzekeringsdossier'], a: ['In October the insured value of the Rensink was raised from f 1.2 million to f 2 million, at the curator’s request.', 'In oktober is de verzekerde waarde van de Rensink verhoogd van f 1,2 miljoen naar f 2 miljoen, op verzoek van de conservator.'], gives: ['insurance'] },
            { id: 'drawer', needs: ['copy'], q: ['Have the locked drawer opened', 'Laat de afgesloten la openmaken'], a: ['Under the stationery: a telegram from Geneva, 2 October. “PAYMENT RECEIVED STOP GOODS ARRIVED IN GOOD ORDER STOP DISCRETION AS AGREED STOP R.” And a bank slip from a Swiss bank in Molenaar’s name.', 'Onder het briefpapier: een telegram uit Genève, 2 oktober. “BETALING ONTVANGEN STOP GOEDEREN IN GOEDE STAAT AANGEKOMEN STOP DISCRETIE ZOALS AFGESPROKEN STOP R.” En een bankbewijs van een Zwitserse bank op naam van Molenaar.'], gives: ['telegram'] },
          ],
        },
        {
          id: 'corridor', name: ['The service corridor', 'De dienstgang'],
          about: ['A bare corridor between the galleries and the kitchen, full of crates, coats and folded exhibition banners on aluminium poles.', 'Een kale gang tussen de zalen en de keuken, vol kratten, jassen en opgevouwen tentoonstellingsbanieren aan aluminium stokken.'],
          spots: [
            { id: 'banners', needs: ['sanne_saw'], q: ['Search the banners and their poles', 'Doorzoek de banieren en hun stokken'], a: ['One pole has its end cap pushed in crooked. Inside the hollow aluminium tube: a tightly rolled canvas. A girl in a green shawl looks up at you.', 'Bij één stok zit het eindkapje er scheef in. In de holle aluminium buis: een strak opgerold doek. Een meisje met een groene sjaal kijkt je aan.'], gives: ['canvas'] },
            { id: 'crates', q: ['Check the crates', 'Controleer de kratten'], a: ['Glasses, napkins and empty wine bottles. Nothing that could hold a painting.', 'Glazen, servetten en lege wijnflessen. Niets waar een schilderij in past.'] },
          ],
        },
        {
          id: 'pub', name: ['Café De Gouden Leeuw, across the street', 'Café De Gouden Leeuw, aan de overkant'],
          about: ['A brown café with a payphone by the toilets.', 'Een bruin café met een munttelefoon bij de toiletten.'],
          spots: [
            { id: 'barman', q: ['Ask the barman about visitors from the museum', 'Vraag de barman naar bezoekers uit het museum'], a: ['“The guard from over there? Came in at half past nine in uniform, used the phone for twenty minutes and went back. Shouting about a horse called Mistral.”', '“De bewaker van de overkant? Kwam om half tien in uniform binnen, belde twintig minuten en ging weer terug. Riep iets over een paard dat Mistral heette.”'], gives: ['phone'] },
          ],
        },
      ],
      clues: {
        emptyframe: { k: 'f', n: ['The empty frame', 'De lege lijst'], t: ['The canvas was cut out of its frame in Gallery 3. Discovered at 22:10 by the curator.', 'Het doek is in Zaal 3 uit de lijst gesneden. Om 22:10 ontdekt door de conservator.'] },
        alarm: { k: 'f', n: ['Broken alarm', 'Kapot alarm'], t: ['The alarm sensor in Gallery 3 has not worked since Monday.', 'De alarmsensor in Zaal 3 werkt sinds maandag niet.'] },
        doorman: { k: 'f', n: ['Nobody left with a parcel', 'Niemand ging weg met een pakket'], t: ['The doorman checked the only exit all evening: until 22:10 nobody left carrying anything larger than a handbag. The painting is still inside.', 'De portier hield de enige uitgang de hele avond in de gaten: tot 22:10 ging niemand weg met iets groters dan een handtas. Het schilderij is nog binnen.'] },
        lastseen: { k: 's', by: 'molenaar', n: ['Last seen at 21:15', 'Voor het laatst gezien om 21:15'], t: ['Guests admired the painting in Gallery 3 at about 21:15.', 'Gasten bewonderden het schilderij in Zaal 3 rond 21:15.'] },
        cut: { k: 'f', n: ['A practised cut', 'Een geoefende snede'], t: ['Four clean strokes along the frame with a scalpel, not a knife, by a practised hand.', 'Vier strakke halen langs de lijst met een scalpel, geen mes, door een geoefende hand.'] },
        wrapper: { k: 'f', n: ['Scalpel blade wrapper', 'Hoesje van een scalpelmesje'], t: ['Under the radiator in Gallery 3: the wrapper of a No. 10 scalpel blade.', 'Onder de radiator in Zaal 3: het hoesje van een scalpelmesje nummer 10.'] },
        scalpel: { k: 'f', n: ['A scalpel is missing', 'Er ontbreekt een scalpel'], t: ['Scalpel No. 10 is missing from the locked studio. Only two people have keys.', 'Scalpel nummer 10 ontbreekt in het afgesloten atelier. Maar twee mensen hebben een sleutel.'] },
        schedule: { k: 'f', n: ['Examination planned', 'Onderzoek gepland'], t: ['Tuesday 19 November: X-ray and paint sample of the Rensink. “Crackle too even?”', 'Dinsdag 19 november: röntgen en verfmonster van de Rensink. “Craquelé te regelmatig?”'] },
        repair: { k: 'f', n: ['Repair cancelled', 'Reparatie afgezegd'], t: ['The curator ordered the sensor repair on Monday and cancelled it himself on Tuesday “until after the reception”.', 'De conservator bestelde maandag de reparatie van de sensor en zegde die dinsdag zelf af “tot na de receptie”.'] },
        offerletter: { k: 'f', n: ['The baron’s offer', 'Het bod van de baron'], t: ['Last July Baron van Asperen offered f 900,000 for the Rensink. Refused.', 'Baron van Asperen bood afgelopen juli f 900.000 voor de Rensink. Afgewezen.'] },
        insurance: { k: 'f', n: ['Insurance raised', 'Verzekering verhoogd'], t: ['In October the insured value rose to f 2 million at the curator’s request.', 'In oktober werd de verzekerde waarde op verzoek van de conservator verhoogd naar f 2 miljoen.'] },
        telegram: { k: 'f', n: ['Telegram from Geneva', 'Telegram uit Genève'], t: ['2 October: “Payment received, goods arrived in good order, discretion as agreed. R.” With a Swiss bank slip in Molenaar’s name.', '2 oktober: “Betaling ontvangen, goederen in goede staat aangekomen, discretie zoals afgesproken. R.” Met een Zwitsers bankbewijs op naam van Molenaar.'] },
        canvas: { k: 'f', n: ['The canvas found', 'Het doek gevonden'], t: ['The painting was rolled up inside a hollow banner pole in the service corridor.', 'Het schilderij zat opgerold in een holle baniersstok in de dienstgang.'] },
        copy: { k: 'f', n: ['It is a copy', 'Het is een kopie'], t: ['Lotte’s test: titanium white, a pigment from after 1920. The stolen canvas is a modern copy.', 'Test van Lotte: titaanwit, een pigment van na 1920. Het gestolen doek is een moderne kopie.'] },
        phone: { k: 'f', n: ['The guard in the café', 'De bewaker in het café'], t: ['The guard phoned from the café across the street from 21:30 to 21:50.', 'De bewaker belde van 21:30 tot 21:50 vanuit het café aan de overkant.'] },
        mol_hall: { k: 's', by: 'molenaar', n: ['Molenaar: never left the hall', 'Molenaar: nooit uit de hal'], t: ['Molenaar says he stayed in the great hall from his speech at 21:00 until 22:10.', 'Molenaar zegt dat hij van zijn toespraak om 21:00 tot 22:10 in de grote hal bleef.'] },
        mol_alarm: { k: 's', by: 'molenaar', n: ['Molenaar: the engineer couldn’t come', 'Molenaar: de monteur kon niet komen'], t: ['Molenaar says the engineer could not come before the reception.', 'Molenaar zegt dat de monteur niet vóór de receptie kon komen.'] },
        mol_toilet: { k: 's', by: 'molenaar', n: ['Molenaar: to the toilet', 'Molenaar: naar het toilet'], t: ['Confronted, Molenaar says he went to the gentlemen’s room around 21:45.', 'Geconfronteerd zegt Molenaar dat hij rond 21:45 naar het herentoilet ging.'] },
        exam: { k: 's', by: 'molenaar', n: ['Technical examination', 'Technisch onderzoek'], t: ['The painting was due for a technical examination on Tuesday.', 'Het schilderij zou dinsdag technisch onderzocht worden.'] },
        lot_evening: { k: 's', by: 'lotte', n: ['Lotte: studio locked at six', 'Lotte: atelier om zes uur dicht'], t: ['Lotte says she locked the studio at 18:00 and spent the evening with the press.', 'Lotte zegt dat ze het atelier om 18:00 afsloot en de avond bij de pers was.'] },
        crackle: { k: 's', by: 'lotte', n: ['Crackle too even', 'Craquelé te regelmatig'], t: ['On 3 November Lotte told Molenaar the crackle looked drawn. He called it an old restoration.', 'Op 3 november zei Lotte tegen Molenaar dat het craquelé getekend leek. Hij noemde het een oude restauratie.'] },
        keys: { k: 's', by: 'lotte', n: ['Two studio keys', 'Twee ateliersleutels'], t: ['Only Lotte and Molenaar have keys to the restoration studio.', 'Alleen Lotte en Molenaar hebben een sleutel van het restauratieatelier.'] },
        ruud_post: { k: 's', by: 'ruud', n: ['Ruud: never left his post', 'Ruud: nooit van zijn post'], t: ['The guard says he never left the top of the stairs.', 'De bewaker zegt dat hij nooit van boven aan de trap is weggegaan.'] },
        ruud_alarm: { k: 's', by: 'ruud', n: ['“Fixed after the reception”', '“Na de receptie gemaakt”'], t: ['On Monday Molenaar told the guard the alarm would be fixed after the reception.', 'Molenaar zei maandag tegen de bewaker dat het alarm na de receptie gemaakt zou worden.'] },
        ruud_out: { k: 's', by: 'ruud', n: ['Ruud phoned his bookmaker', 'Ruud belde zijn bookmaker'], t: ['From 21:30 to 21:50 the guard was across the street, betting on horses.', 'Van 21:30 tot 21:50 zat de bewaker aan de overkant, op paarden te wedden.'] },
        bar_never: { k: 's', by: 'baron', n: ['Baron: never wanted to buy', 'Baron: nooit willen kopen'], t: ['The baron says one does not buy from a museum.', 'De baron zegt dat men niet van een museum koopt.'] },
        bar_offer: { k: 's', by: 'baron', n: ['Baron admits his offer', 'Baron geeft zijn bod toe'], t: ['The baron admits his refused offer, but says he could never show a stolen painting.', 'De baron geeft zijn afgewezen bod toe, maar zegt dat hij een gestolen schilderij nooit zou kunnen laten zien.'] },
        portfolio: { k: 's', by: 'baron', n: ['The baron’s portfolio', 'De portfolio van de baron'], t: ['The portfolio holds twelve Rembrandt etchings and no canvas.', 'In de portfolio zitten twaalf etsen van Rembrandt en geen doek.'] },
        sanne_saw: { k: 's', by: 'sanne', n: ['Molenaar in the service corridor', 'Molenaar in de dienstgang'], t: ['Around 21:45 Sanne saw Molenaar come out of the service corridor from the galleries, wiping his hands, red in the face.', 'Rond 21:45 zag Sanne Molenaar uit de dienstgang komen, van de kant van de zalen, zijn handen afvegend, met een rood hoofd.'] },
        baron_ok: { k: 's', by: 'sanne', n: ['The baron at the buffet', 'De baron bij het buffet'], t: ['From 21:30 until Molenaar fetched him, the baron stood at the buffet with the mayor’s wife.', 'Vanaf 21:30 tot Molenaar hem kwam halen, stond de baron bij het buffet met de vrouw van de burgemeester.'] },
      },
      culprit: 'molenaar',
      motives: [
        ['cover', ['To hide that the original had already been sold in secret and replaced by a copy, before Tuesday’s examination exposed it', 'Om te verbergen dat het origineel al stiekem verkocht en door een kopie vervangen was, voordat het onderzoek van dinsdag het zou onthullen']],
        ['collector', ['To own the painting after the museum refused to sell it', 'Om het schilderij te bezitten nadat het museum weigerde het te verkopen']],
        ['bets', ['To pay off gambling debts', 'Om gokschulden af te betalen']],
        ['revenge', ['Revenge for being passed over for promotion', 'Wraak omdat ze gepasseerd werd voor promotie']],
        ['insure', ['To collect the insurance money for the museum', 'Om het verzekeringsgeld voor het museum te innen']],
      ],
      motive: 'cover',
      methods: [
        ['banner', ['Cut the canvas out with a studio scalpel during the reception, hid it in a banner pole, and kept the alarm broken on purpose', 'Het doek tijdens de receptie met een scalpel uit het atelier eruit gesneden, verstopt in een baniersstok, en het alarm met opzet kapot gelaten']],
        ['portfolio', ['Carried out in the baron’s leather portfolio', 'Naar buiten gebracht in de leren portfolio van de baron']],
        ['window', ['Lowered from a window into the rain while the guard was away', 'Uit een raam in de regen neergelaten terwijl de bewaker weg was']],
        ['transport', ['Swapped for a copy during transport to the new wing', 'Verwisseld voor een kopie tijdens het transport naar de nieuwe vleugel']],
      ],
      method: 'banner',
      key: ['sanne_saw', 'repair', 'copy', 'canvas', 'telegram', 'keys', 'scalpel', 'wrapper', 'cut', 'schedule', 'crackle', 'ruud_alarm', 'insurance'],
      hints: [
        { until: 'cut', h: ['The frame tells you something about the tool, and the tool about the thief.', 'De lijst vertelt iets over het gereedschap, en het gereedschap iets over de dief.'] },
        { until: 'sanne_saw', h: ['The staff see more than the guests. Talk to the people carrying trays.', 'Het personeel ziet meer dan de gasten. Praat met de mensen met dienbladen.'] },
        { until: 'canvas', h: ['The painting never left the building. Where would you hide a long roll in plain sight?', 'Het schilderij is het gebouw nooit uit geweest. Waar verstop je een lange rol in het volle zicht?'] },
        { until: 'copy', h: ['A restorer can tell you more about a canvas than its thief would like.', 'Een restauratrice kan je meer over een doek vertellen dan de dief lief is.'] },
        { until: 'repair', h: ['Who decided the alarm could wait?', 'Wie besloot dat het alarm kon wachten?'] },
        { h: ['Why would anyone steal a painting just days before it was to be examined?', 'Waarom zou iemand een schilderij stelen, een paar dagen voor het onderzocht zou worden?'] },
      ],
      story: [
        ['In September Hendrik Molenaar secretly sold the real “Girl with a Green Shawl” to a private collector in Geneva and hung a skilful copy in its place. Nobody noticed, until Lotte Bakema found the crackle too even and booked an X-ray for Tuesday. The examination would have revealed the copy within minutes.',
          'In september verkocht Hendrik Molenaar het echte “Meisje met de groene sjaal” in het geheim aan een privéverzamelaar in Genève en hing hij er een knappe kopie voor in de plaats. Niemand merkte het, tot Lotte Bakema het craquelé te regelmatig vond en voor dinsdag röntgenonderzoek plande. Dat onderzoek zou de kopie binnen een paar minuten ontmaskeren.'],
        ['So the copy had to disappear first. When the alarm sensor failed on Monday, Molenaar cancelled the repair himself. During the reception, while the guard was across the street phoning his bookmaker, he slipped into the locked studio with his own key, took scalpel No. 10, cut the copy out of the frame with four practised strokes, rolled it up and pushed it into a hollow banner pole in the service corridor. At 21:45 the waitress saw him come out of the corridor wiping his hands.',
          'Dus moest de kopie eerst verdwijnen. Toen de alarmsensor maandag uitviel, zegde Molenaar de reparatie zelf af. Tijdens de receptie, terwijl de bewaker aan de overkant zijn bookmaker belde, ging hij met zijn eigen sleutel het atelier in, pakte scalpel nummer 10, sneed de kopie met vier geoefende halen uit de lijst, rolde haar op en schoof haar in een holle baniersstok in de dienstgang. Om 21:45 zag de serveerster hem uit de gang komen terwijl hij zijn handen afveegde.'],
        ['At 22:10 he “discovered” the theft in front of the baron, the ideal witness and the ideal suspect. With the painting stolen, no examination could ever expose the copy, and the higher insurance would have kept the museum quiet.',
          'Om 22:10 “ontdekte” hij de diefstal in het bijzijn van de baron, de ideale getuige en de ideale verdachte. Met het schilderij gestolen kon geen onderzoek de kopie nog ontmaskeren, en de hogere verzekering zou het museum stil houden.'],
      ],
      timeline: [
        ['2 Oct', ['Telegram from Geneva: payment for the original received.', 'Telegram uit Genève: betaling voor het origineel ontvangen.']],
        ['Oct', ['Insured value raised to f 2 million.', 'Verzekerde waarde verhoogd naar f 2 miljoen.']],
        ['3 Nov', ['Lotte notices the crackle and plans an examination for 19 November.', 'Lotte ziet het craquelé en plant onderzoek voor 19 november.']],
        ['11 Nov', ['The sensor fails; Molenaar orders a repair.', 'De sensor valt uit; Molenaar bestelt een reparatie.']],
        ['12 Nov', ['Molenaar cancels the repair himself.', 'Molenaar zegt de reparatie zelf af.']],
        ['21:00', ['Molenaar’s speech.', 'Toespraak van Molenaar.']],
        ['21:30', ['The guard leaves to phone his bookmaker.', 'De bewaker gaat zijn bookmaker bellen.']],
        ['21:35', ['Molenaar takes the scalpel, cuts out the copy and hides it in a banner pole.', 'Molenaar pakt de scalpel, snijdt de kopie eruit en verstopt die in een baniersstok.']],
        ['21:45', ['Sanne sees him leave the service corridor.', 'Sanne ziet hem uit de dienstgang komen.']],
        ['21:50', ['The guard is back; the gallery is dark.', 'De bewaker is terug; de zaal is donker.']],
        ['22:10', ['Molenaar “discovers” the theft with the baron.', 'Molenaar “ontdekt” de diefstal met de baron.']],
      ],
      why: [
        ['doorman', ['Nothing left the building: the thief hid the painting inside.', 'Er ging niets het gebouw uit: de dief verstopte het schilderij binnen.']],
        ['cut', ['A practised scalpel cut points to the museum’s own people.', 'Een geoefende snede met een scalpel wijst naar de eigen mensen van het museum.']],
        ['keys', ['Only Lotte and Molenaar could take the scalpel from the locked studio.', 'Alleen Lotte en Molenaar konden de scalpel uit het afgesloten atelier halen.']],
        ['sanne_saw', ['Molenaar left the hall after all, at exactly the right time.', 'Molenaar was wél uit de hal weg, precies op het goede moment.']],
        ['repair', ['He kept the alarm broken himself.', 'Hij hield het alarm zelf buiten werking.']],
        ['copy', ['The stolen canvas was a copy: the original was already gone.', 'Het gestolen doek was een kopie: het origineel was al weg.']],
        ['telegram', ['The payment from Geneva is the real sale.', 'De betaling uit Genève is de echte verkoop.']],
        ['schedule', ['Tuesday’s examination is why it had to happen now.', 'Het onderzoek van dinsdag is waarom het nu moest gebeuren.']],
      ],
      next: ['Next case: a letter arrives at a campaign office. It knows a secret only three people could know, and the deadline is five o’clock today.', 'Volgende zaak: op een campagnekantoor komt een brief binnen. Hij kent een geheim dat maar drie mensen konden kennen, en de deadline is vandaag om vijf uur.'],
    },

    /* ------------------------------------------------------------------------------------------------------------- */
    {
      id: 'letters', kind: 'blackmail', diff: 1,
      title: ['Printed at Night', 'Bij Nacht Geprint'],
      where: ['Utrecht, Friday 15 May 2026', 'Utrecht, vrijdag 15 mei 2026'],
      start: 9 * 60, step: 15, budget: 32, par: 18,
      intro: [
        ['Floor de Wit (44) is running to lead her party into the national election. The members vote at 17:00 today. Two anonymous letters have reached her home this month, each with a photograph of an old internal memo: in 2019, as a civil servant, she signed a permit for a company owned by her brother.',
          'Floor de Wit (44) wil lijsttrekker worden van haar partij. Vandaag om 17:00 stemmen de leden. Deze maand kreeg ze thuis twee anonieme brieven, elk met een foto van een oud intern memo: in 2019 tekende ze als ambtenaar een vergunning voor het bedrijf van haar broer.'],
        ['“Withdraw before five on Friday, or everyone will see this.” She has not told the party. She has asked you, quietly, to find out who is doing this before the deadline.',
          '“Trek je terug vóór vrijdag vijf uur, of iedereen ziet dit.” Ze heeft het de partij niet verteld. Ze heeft jou in stilte gevraagd om vóór de deadline uit te zoeken wie hierachter zit.'],
      ],
      task: ['Unmask the blackmailer, the motive and how it was done. The vote closes at 17:00.', 'Ontmasker de afperser, het motief en de werkwijze. De stemming sluit om 17:00.'],
      begin: ['letter1', 'letter2', 'photo'],
      people: [
        {
          id: 'floor', name: 'Floor de Wit', role: ['the candidate, your client', 'de kandidaat, je opdrachtgever'],
          about: ['Composed in public, exhausted in private. She has not slept properly in a week.', 'Beheerst in het openbaar, uitgeput in privé. Ze slaapt al een week slecht.'],
          quote: ['“I made a mistake in 2019. I won’t be blackmailed over it.”', '“Ik heb in 2019 een fout gemaakt. Ik laat me daar niet mee chanteren.”'],
          ask: [
            { id: 'memo', q: ['Who knew about this memo?', 'Wie wist van dit memo?'], a: ['“It lives in my safe at home. I took it out exactly once: in March, for the vetting session at the campaign office, to discuss skeletons in the cupboard. Bart and Ilse were there. And Joost knows, of course; he was my husband in 2019.”', '“Het ligt in mijn kluis thuis. Ik heb het precies één keer meegenomen: in maart, voor de vetting op het campagnekantoor, om lijken in de kast te bespreken. Bart en Ilse waren erbij. En Joost weet het natuurlijk; hij was in 2019 mijn man.”'], gives: ['march'] },
            { id: 'advice', q: ['What does your team advise?', 'Wat adviseert je team?'], a: ['“Bart thinks I should withdraw. ‘For your family’s sake,’ he says. If I withdraw, the campaign foundation is wound up and he signs off the books as treasurer. Ilse wants me to fight on.”', '“Bart vindt dat ik me moet terugtrekken. ‘Voor je gezin,’ zegt hij. Als ik me terugtrek, wordt de campagnestichting opgeheven en tekent hij als penningmeester de boeken af. Ilse wil dat ik doorvecht.”'], gives: ['advice'] },
            { id: 'money', q: ['Have there been any money problems in the campaign?', 'Waren er geldproblemen in de campagne?'], a: ['“On 28 April I asked Bart for an external audit of the campaign funds before the vote. Donors were asking questions. He said it could wait until after the election. Three days later the first letter came.”', '“Op 28 april vroeg ik Bart om een externe controle van de campagnegelden vóór de stemming. Donateurs stelden vragen. Hij zei dat het tot na de verkiezing kon wachten. Drie dagen later kwam de eerste brief.”'], gives: ['audit'] },
          ],
          show: {
            safe: { a: ['“Exactly. Nobody else has the code. The photograph wasn’t taken here.”', '“Precies. Niemand anders kent de code. Die foto is hier niet gemaakt.”'] },
          },
          deny: ['“I don’t know what that means, I’m sorry.”', '“Ik weet niet wat dat betekent, sorry.”'],
        },
        {
          id: 'bart', suspect: true, name: 'Bart Kok', role: ['campaign manager and treasurer, 52', 'campagneleider en penningmeester, 52'],
          about: ['An old friend of Floor’s, in a quilted gilet, phone always in hand. He runs everything, including the money.', 'Een oude vriend van Floor, in een bodywarmer, altijd met zijn telefoon in de hand. Hij regelt alles, ook het geld.'],
          quote: ['“Whoever does this to Floor is scum. I’d just like her to be safe.”', '“Wie Floor dit aandoet, is tuig. Ik wil gewoon dat zij veilig is.”'],
          ask: [
            { id: 'evenings', q: ['Where were you on the evenings of 30 April and 3 May?', 'Waar was je op de avonden van 30 april en 3 mei?'], a: ['“At home, both evenings. Netflix and an early night. Campaigns are exhausting.”', '“Thuis, allebei de avonden. Netflix en vroeg naar bed. Campagnes zijn slopend.”'], gives: ['bart_home'] },
            { id: 'march', q: ['What happened at the vetting session in March?', 'Wat gebeurde er bij de vetting in maart?'], a: ['“Floor showed us the memo, we agreed how to handle it if it ever came out, and she took it home again. That’s all.”', '“Floor liet ons het memo zien, we spraken af hoe we het zouden aanpakken als het ooit uitlekte, en ze nam het weer mee naar huis. Meer niet.”'] },
          ],
          show: {
            badges: { a: ['A beat too long. “Oh. Was that those evenings? I forgot my charger, I popped in to get it. I didn’t think of it.”', 'Een tel te lang stil. “O. Waren dat die avonden? Ik was mijn oplader vergeten en ben hem even gaan halen. Daar dacht ik niet aan.”'], gives: ['bart_charger'], exposes: ['bart_home'] },
            printlog: { a: ['“Anyone can use the guest account. The password is on a sticky note on the printer.”', '“Iedereen kan het gastaccount gebruiken. Het wachtwoord hangt op een geeltje op de printer.”'] },
            payments: { a: ['“Legitimate consultancy. Strategy work. It’s all invoiced.”', '“Legitiem advieswerk. Strategie. Alles is gefactureerd.”'] },
            kvk: { a: ['He puts his phone down for the first time. “I want to talk to a lawyer before I say anything else.”', 'Hij legt voor het eerst zijn telefoon neer. “Ik wil een advocaat spreken voor ik nog iets zeg.”'] },
            audit: { a: ['“An audit costs money we don’t have. After the vote, I said. That’s just common sense.”', '“Een controle kost geld dat we niet hebben. Na de stemming, zei ik. Dat is gewoon gezond verstand.”'] },
          },
          deny: ['“Not my area, mate.”', '“Daar ga ik niet over.”'],
        },
        {
          id: 'ilse', suspect: true, name: 'Ilse Brouwer', role: ['volunteer coordinator, 29', 'vrijwilligerscoördinator, 29'],
          about: ['Energetic and outspoken, with a coffee in each hand. She was at the vetting session in March.', 'Energiek en uitgesproken, met in elke hand een koffie. Ze was bij de vetting in maart.'],
          quote: ['“Floor is the best thing that ever happened to this party.”', '“Floor is het beste wat deze partij ooit is overkomen.”'],
          ask: [
            { id: 'evenings', q: ['Where were you on 30 April and 3 May?', 'Waar was je op 30 april en 3 mei?'], a: ['“Home with my girlfriend both nights. I leave the office at six, I have a life.”', '“Thuis met mijn vriendin, allebei de avonden. Ik ga om zes uur weg van kantoor, ik heb ook een leven.”'], gives: ['ilse_home'] },
            { id: 'leaks', q: ['Do you ever share internal information outside the team?', 'Deel je weleens interne informatie buiten het team?'], a: ['“Never. What happens in the team stays in the team.”', '“Nooit. Wat in het team gebeurt, blijft in het team.”'], gives: ['ilse_noleak'] },
            { id: 'march', q: ['Tell me about the vetting session in March.', 'Vertel eens over de vetting in maart.'], a: ['“Floor put the memo on Bart’s desk. Then she and I went out for twenty minutes for a call with the party chair. Bart stayed behind with the papers. When we came back he was typing on his phone.”', '“Floor legde het memo op het bureau van Bart. Daarna gingen zij en ik twintig minuten de gang op voor een gesprek met de partijvoorzitter. Bart bleef achter met de papieren. Toen we terugkwamen, zat hij op zijn telefoon te typen.”'], gives: ['alone'] },
          ],
          show: {
            article: { a: ['She closes her eyes. “Fine. I gave the poll to a journalist. I wanted to show the party Floor can win. It was stupid. But I would never threaten her.”', 'Ze sluit haar ogen. “Goed. Ik heb die peiling aan een journalist gegeven. Ik wilde de partij laten zien dat Floor kan winnen. Dat was dom. Maar ik zou haar nooit bedreigen.”'], gives: ['ilse_leak'], exposes: ['ilse_noleak'] },
          },
          deny: ['“No idea, honestly.”', '“Echt geen idee.”'],
        },
        {
          id: 'joost', suspect: true, name: 'Joost de Wit', role: ['Floor’s ex-husband, 47', 'ex-man van Floor, 47'],
          about: ['Bitter about the divorce and fighting over custody. He sent Floor a text in April: “I know things.”', 'Verbitterd over de scheiding en verwikkeld in een voogdijzaak. Hij stuurde Floor in april een sms: “Ik weet dingen.”'],
          quote: ['“If Floor wants to play saint, that’s her business. I’ve got nothing to do with this.”', '“Als Floor de heilige wil uithangen, moet ze dat zelf weten. Ik heb hier niets mee te maken.”'],
          ask: [
            { id: 'text', q: ['What did you mean by “I know things”?', 'Wat bedoelde je met “Ik weet dingen”?'], a: ['“That her new boyfriend sleeps over when the kids are there. That was about custody, not about some memo.”', '“Dat haar nieuwe vriend blijft slapen als de kinderen er zijn. Dat ging over de voogdij, niet over een memo.”'], gives: ['joost_text'] },
            { id: 'office', q: ['Have you ever been to the campaign office?', 'Ben je weleens op het campagnekantoor geweest?'], a: ['“Never. Why would I set foot in that place?”', '“Nooit. Waarom zou ik daar een voet zetten?”'], gives: ['joost_never'] },
          ],
          show: {},
          deny: ['“Ask her. Not me.”', '“Vraag het haar. Niet mij.”'],
        },
        {
          id: 'ingrid', suspect: true, name: 'Ingrid Laan', role: ['rival candidate, 51', 'rivaliserende kandidaat, 51'],
          about: ['Floor’s opponent in the leadership vote. If Floor withdraws, Ingrid wins unopposed.', 'De tegenkandidaat van Floor. Als Floor zich terugtrekt, wint Ingrid zonder tegenstand.'],
          quote: ['“I want to win, Inspector. On the merits.”', '“Ik wil winnen, inspecteur. Op inhoud.”'],
          ask: [
            { id: 'received', q: ['Have you received anything about Floor?', 'Hebt u iets over Floor ontvangen?'], a: ['“No. Nothing at all.”', '“Nee. Helemaal niets.”'], gives: ['ingrid_no'] },
          ],
          show: {
            ingrid_call: { a: ['She is quiet for a moment, then takes an envelope from her bag. “It came on 2 May. The same photograph, and a note: ‘Use it, or I will.’ I didn’t want to touch it. I called her office to check she was all right.” The letter has a thin grey line down its left margin.', 'Ze is even stil en haalt dan een envelop uit haar tas. “Die kwam op 2 mei. Dezelfde foto, en een briefje: ‘Gebruik het, of ik doe het.’ Ik wilde er niet aankomen. Ik heb haar kantoor gebeld om te vragen of het goed met haar ging.” De brief heeft een dunne grijze streep langs de linkermarge.'], gives: ['ingrid_letter'], exposes: ['ingrid_no'] },
          },
          deny: ['“I have no comment on that.”', '“Daar heb ik geen commentaar op.”'],
        },
        {
          id: 'noor', name: 'Noor Aydın', role: ['campaign office assistant, witness', 'assistent op het campagnekantoor, getuige'],
          about: ['Started in April. She runs the office systems and knows where everything is.', 'Begon in april. Ze beheert de systemen van het kantoor en weet waar alles staat.'],
          quote: ['“I can look anything up, as long as nobody asks me to lie.”', '“Ik kan alles opzoeken, zolang niemand me vraagt te liegen.”'],
          ask: [
            { id: 'printlog', q: ['Can you pull the printer’s job history?', 'Kun je de printgeschiedenis van de printer opvragen?'], a: ['She clicks through the admin screen. “Only two jobs from the guest account this spring: 30 April at 22:47 and 3 May at 23:15. Both a single page plus a photo page. Everyone else prints under their own name.”', 'Ze klikt door het beheerscherm. “Maar twee opdrachten vanaf het gastaccount dit voorjaar: 30 april om 22:47 en 3 mei om 23:15. Allebei één pagina plus een fotopagina. Iedereen anders print onder eigen naam.”'], gives: ['printlog'] },
            { id: 'badges', needs: ['printlog'], q: ['Who was in the office at those times?', 'Wie was er op die tijden op kantoor?'], a: ['“The door badge system logs everyone. 30 April: Bart Kok in at 22:31, out at 23:05. 3 May: Bart Kok in at 23:02, out at 23:24. Nobody else.”', '“Het pasjessysteem van de deur registreert iedereen. 30 april: Bart Kok binnen om 22:31, buiten om 23:05. 3 mei: Bart Kok binnen om 23:02, buiten om 23:24. Verder niemand.”'], gives: ['badges'] },
            { id: 'kvk', needs: ['payments'], q: ['Who is behind KA Strategie BV?', 'Wie zit er achter KA Strategie BV?'], a: ['She looks it up in the business register. “Sole director: B. Kok. Registered last November.”', 'Ze zoekt het op in het Handelsregister. “Enig bestuurder: B. Kok. Ingeschreven afgelopen november.”'], gives: ['kvk'] },
            { id: 'odd', q: ['Has anything odd happened at the office lately?', 'Is er de laatste tijd iets vreemds gebeurd op kantoor?'], a: ['“On 3 May someone from Ingrid Laan’s office rang to ask whether Floor was ‘all right’. I thought that was a strange thing for a rival to ask.”', '“Op 3 mei belde iemand van het kantoor van Ingrid Laan om te vragen of het ‘wel goed ging’ met Floor. Vreemde vraag van een tegenstander, vond ik.”'], gives: ['ingrid_call'] },
          ],
          show: {},
          deny: ['“I can’t find anything about that.”', '“Daar kan ik niets over vinden.”'],
        },
      ],
      places: [
        {
          id: 'home', name: ['Floor’s home', 'Het huis van Floor'],
          about: ['A terraced house in Lombok, with campaign posters still rolled up in the hall.', 'Een rijtjeshuis in Lombok, met opgerolde campagneposters in de gang.'],
          spots: [
            { id: 'letters', q: ['Examine both letters and envelopes', 'Bekijk beide brieven en enveloppen'], a: ['Laser-printed on plain paper, posted in Utrecht Centraal on 30 April and 4 May. On both pages, and on both photo prints, runs the same thin grey streak down the left margin: a printer fault.', 'Met een laserprinter op gewoon papier geprint, gepost in Utrecht Centraal op 30 april en 4 mei. Op beide pagina’s, en op beide fotoafdrukken, loopt dezelfde dunne grijze streep langs de linkermarge: een printerfout.'], gives: ['streak'] },
            { id: 'safe', q: ['Check the safe', 'Controleer de kluis'], a: ['The original memo is still in the safe, folded exactly as Floor describes. Her diary shows she opened the safe for it only once this year: 12 March.', 'Het originele memo ligt nog in de kluis, gevouwen zoals Floor beschrijft. Volgens haar agenda heeft ze de kluis er dit jaar maar één keer voor geopend: 12 maart.'], gives: ['safe'] },
          ],
        },
        {
          id: 'office', name: ['The campaign office', 'Het campagnekantoor'],
          about: ['A former shop on the Oudegracht: desks, flyers, a coffee machine, and a big laser printer in the corner.', 'Een voormalige winkel aan de Oudegracht: bureaus, folders, een koffiemachine en een grote laserprinter in de hoek.'],
          spots: [
            { id: 'printer', q: ['Print a test page on the office printer', 'Print een testpagina op de kantoorprinter'], a: ['The test page comes out with a thin grey streak down the left margin, identical to the letters. A note on the printer: “Toner leak 14/4, engineer requested. Guest login: gast / campagne26.”', 'De testpagina komt eruit met een dunne grijze streep langs de linkermarge, precies als bij de brieven. Een briefje op de printer: “Tonerlek 14/4, monteur aangevraagd. Gastlogin: gast / campagne26.”'], gives: ['printer'] },
            { id: 'calendar', q: ['Compare the photo with the room', 'Vergelijk de foto met de ruimte'], a: ['The desk in the photo is Bart’s: the same scratched oak top and the same “Team Floor” wall calendar behind it. In the photo the calendar shows March.', 'Het bureau op de foto is dat van Bart: hetzelfde bekraste eikenblad en dezelfde “Team Floor”-kalender aan de muur erachter. Op de foto staat de kalender op maart.'], gives: ['calendar'] },
            { id: 'books', needs: ['audit'], q: ['Go through the campaign bank statements', 'Neem de bankafschriften van de campagne door'], a: ['Four payments since December to KA Strategie BV, “strategic advice”, totalling € 38,000. Nobody else on the team has heard of KA Strategie.', 'Sinds december vier betalingen aan KA Strategie BV, “strategisch advies”, samen € 38.000. Niemand anders in het team heeft ooit van KA Strategie gehoord.'], gives: ['payments'] },
            { id: 'newspaper', q: ['Look through the newspaper pile', 'Bekijk de stapel kranten'], a: ['A clipping from 6 May: “Internal poll: De Wit far ahead of Laan.” The figures match an internal poll that only went to the team.', 'Een knipsel van 6 mei: “Interne peiling: De Wit ruim voor Laan.” De cijfers komen uit een interne peiling die alleen naar het team ging.'], gives: ['article'] },
          ],
        },
      ],
      clues: {
        letter1: { k: 'f', n: ['First letter, 30 April', 'Eerste brief, 30 april'], t: ['“Withdraw before Friday 17:00 or the world sees this.” With a photograph of the 2019 memo.', '“Trek je terug vóór vrijdag 17:00 of de wereld ziet dit.” Met een foto van het memo uit 2019.'] },
        letter2: { k: 'f', n: ['Second letter, 4 May', 'Tweede brief, 4 mei'], t: ['“The clock is ticking. Think of your children.”', '“De klok tikt. Denk aan je kinderen.”'] },
        photo: { k: 'f', n: ['The photograph', 'De foto'], t: ['The memo lies on a scratched oak desk. Behind it, part of a wall calendar.', 'Het memo ligt op een bekrast eikenhouten bureau. Erachter een stukje van een wandkalender.'] },
        streak: { k: 'f', n: ['A grey streak', 'Een grijze streep'], t: ['Both letters have the same thin grey streak down the left margin: a printer fault.', 'Beide brieven hebben dezelfde dunne grijze streep langs de linkermarge: een printerfout.'] },
        safe: { k: 'f', n: ['The original in the safe', 'Het origineel in de kluis'], t: ['The memo never left Floor’s safe except on 12 March.', 'Het memo is alleen op 12 maart uit Floors kluis geweest.'] },
        printer: { k: 'f', n: ['The office printer', 'De kantoorprinter'], t: ['The office printer has made exactly that streak since a toner leak on 14 April. Guest login on a note.', 'De kantoorprinter maakt sinds een tonerlek op 14 april precies die streep. Gastlogin op een briefje.'] },
        calendar: { k: 'f', n: ['Bart’s desk, March', 'Barts bureau, maart'], t: ['The photo was taken on Bart’s desk at the office, with the calendar on March.', 'De foto is gemaakt op het bureau van Bart op kantoor, met de kalender op maart.'] },
        payments: { k: 'f', n: ['€ 38,000 to KA Strategie', '€ 38.000 naar KA Strategie'], t: ['Four campaign payments since December to KA Strategie BV for “advice”.', 'Sinds december vier betalingen van de campagne aan KA Strategie BV voor “advies”.'] },
        article: { k: 'f', n: ['Leaked poll', 'Gelekte peiling'], t: ['On 6 May a newspaper printed the team’s internal poll.', 'Op 6 mei stond de interne peiling van het team in de krant.'] },
        printlog: { k: 'f', n: ['Guest account print jobs', 'Printopdrachten van het gastaccount'], t: ['Guest account: 30 April 22:47 and 3 May 23:15, each a letter plus a photo page.', 'Gastaccount: 30 april 22:47 en 3 mei 23:15, telkens een brief plus een fotopagina.'] },
        badges: { k: 'f', n: ['Door badge log', 'Pasjeslog van de deur'], t: ['30 April 22:31 to 23:05 and 3 May 23:02 to 23:24: only Bart Kok’s badge.', '30 april 22:31 tot 23:05 en 3 mei 23:02 tot 23:24: alleen het pasje van Bart Kok.'] },
        kvk: { k: 'f', n: ['KA Strategie is Bart', 'KA Strategie is Bart'], t: ['Sole director of KA Strategie BV: B. Kok, registered last November.', 'Enig bestuurder van KA Strategie BV: B. Kok, ingeschreven afgelopen november.'] },
        ingrid_call: { k: 's', by: 'noor', n: ['A call from the rival', 'Een telefoontje van de rivaal'], t: ['On 3 May Ingrid Laan’s office called to ask whether Floor was all right.', 'Op 3 mei belde het kantoor van Ingrid Laan om te vragen of het goed ging met Floor.'] },
        march: { k: 's', by: 'floor', n: ['Three people saw the memo', 'Drie mensen zagen het memo'], t: ['Floor took the memo out once, for the vetting in March with Bart and Ilse. Joost knew of it from their marriage.', 'Floor nam het memo één keer mee, voor de vetting in maart met Bart en Ilse. Joost kende het uit hun huwelijk.'] },
        advice: { k: 's', by: 'floor', n: ['Bart advises withdrawing', 'Bart adviseert terugtrekken'], t: ['Bart urges Floor to withdraw. Then the campaign foundation is wound up and he signs off the books.', 'Bart dringt aan op terugtrekken. Dan wordt de campagnestichting opgeheven en tekent hij de boeken af.'] },
        audit: { k: 's', by: 'floor', n: ['An audit requested', 'Een controle gevraagd'], t: ['On 28 April Floor asked Bart for an external audit before the vote; he wanted to wait. The first letter came three days later.', 'Op 28 april vroeg Floor Bart om een externe controle vóór de stemming; hij wilde wachten. Drie dagen later kwam de eerste brief.'] },
        bart_home: { k: 's', by: 'bart', n: ['Bart: home both evenings', 'Bart: beide avonden thuis'], t: ['Bart says he was at home on 30 April and 3 May.', 'Bart zegt dat hij op 30 april en 3 mei thuis was.'] },
        bart_charger: { k: 's', by: 'bart', n: ['Bart: fetching a charger', 'Bart: oplader halen'], t: ['Bart now says he popped into the office both nights for a charger.', 'Bart zegt nu dat hij beide avonden even een oplader ging halen op kantoor.'] },
        ilse_home: { k: 's', by: 'ilse', n: ['Ilse: home both evenings', 'Ilse: beide avonden thuis'], t: ['Ilse leaves the office at six; she was at home both evenings.', 'Ilse gaat om zes uur weg van kantoor; ze was beide avonden thuis.'] },
        ilse_noleak: { k: 's', by: 'ilse', n: ['Ilse: never leaks', 'Ilse: lekt nooit'], t: ['Ilse says she never shares internal information.', 'Ilse zegt dat ze nooit interne informatie deelt.'] },
        ilse_leak: { k: 's', by: 'ilse', n: ['Ilse leaked the poll', 'Ilse lekte de peiling'], t: ['Ilse gave the internal poll to a journalist to help Floor.', 'Ilse gaf de interne peiling aan een journalist om Floor te helpen.'] },
        alone: { k: 's', by: 'ilse', n: ['Bart alone with the memo', 'Bart alleen met het memo'], t: ['During the March vetting, Bart was alone with the memo on his desk for twenty minutes.', 'Tijdens de vetting in maart was Bart twintig minuten alleen met het memo op zijn bureau.'] },
        joost_text: { k: 's', by: 'joost', n: ['Joost’s text', 'De sms van Joost'], t: ['Joost says “I know things” was about custody, not the memo.', 'Joost zegt dat “Ik weet dingen” over de voogdij ging, niet over het memo.'] },
        joost_never: { k: 's', by: 'joost', n: ['Joost never at the office', 'Joost nooit op kantoor'], t: ['Joost says he has never been to the campaign office.', 'Joost zegt dat hij nooit op het campagnekantoor is geweest.'] },
        ingrid_no: { k: 's', by: 'ingrid', n: ['Ingrid: received nothing', 'Ingrid: niets ontvangen'], t: ['Ingrid says she received nothing about Floor.', 'Ingrid zegt dat ze niets over Floor heeft ontvangen.'] },
        ingrid_letter: { k: 's', by: 'ingrid', n: ['Ingrid got a letter too', 'Ingrid kreeg ook een brief'], t: ['On 2 May Ingrid received the same photo: “Use it, or I will.” Same grey streak. She did not use it.', 'Op 2 mei kreeg Ingrid dezelfde foto: “Gebruik het, of ik doe het.” Dezelfde grijze streep. Ze heeft er niets mee gedaan.'] },
      },
      culprit: 'bart',
      motives: [
        ['books', ['To stop the audit: if Floor withdrew, the foundation would be wound up and nobody would find the € 38,000 he paid himself', 'Om de controle te stoppen: als Floor zich terugtrok, werd de stichting opgeheven en vond niemand de € 38.000 die hij zichzelf betaalde']],
        ['custody', ['Revenge and the custody case', 'Wraak en de voogdijzaak']],
        ['win', ['To win the leadership vote unopposed', 'Om de lijsttrekkersverkiezing zonder tegenstand te winnen']],
        ['press', ['To sell a scoop to a journalist', 'Om een primeur aan een journalist te verkopen']],
        ['brother', ['To protect the brother’s company from an investigation', 'Om het bedrijf van de broer tegen een onderzoek te beschermen']],
      ],
      motive: 'books',
      methods: [
        ['office', ['Photographed the memo when left alone with it in March, and printed the letters at night on the office printer under the guest account', 'Het memo gefotografeerd toen hij er in maart alleen mee was, en de brieven ’s nachts op de kantoorprinter geprint onder het gastaccount']],
        ['safe', ['Took the memo from Floor’s home safe', 'Het memo uit de kluis bij Floor thuis gehaald']],
        ['archive', ['Found a copy of the memo in the municipal archive', 'Een kopie van het memo gevonden in het gemeentearchief']],
        ['hack', ['Hacked Floor’s email and found a scan of the memo', 'De mail van Floor gehackt en een scan van het memo gevonden']],
      ],
      method: 'office',
      key: ['streak', 'printer', 'printlog', 'badges', 'calendar', 'alone', 'payments', 'kvk', 'audit', 'advice', 'safe', 'march', 'ingrid_letter'],
      hints: [
        { until: 'streak', h: ['Look at the letters themselves, not just the words.', 'Kijk naar de brieven zelf, niet alleen naar de woorden.'] },
        { until: 'march', h: ['Who could ever have seen that memo? Ask the person who keeps it.', 'Wie kan dat memo ooit gezien hebben? Vraag het degene die het bewaart.'] },
        { until: 'printer', h: ['Printers have fingerprints too.', 'Ook printers hebben vingerafdrukken.'] },
        { until: 'badges', h: ['An office keeps records of more than just its printing.', 'Een kantoor houdt meer bij dan alleen wat er geprint wordt.'] },
        { until: 'audit', h: ['What would actually change for each person if Floor withdrew?', 'Wat zou er voor ieder persoon echt veranderen als Floor zich terugtrok?'] },
        { h: ['Follow the money: who signs off the books if the campaign ends?', 'Volg het geld: wie tekent de boeken af als de campagne stopt?'] },
      ],
      story: [
        ['Since December Bart Kok had paid himself € 38,000 from the campaign funds through his own company, KA Strategie BV. On 28 April Floor asked for an external audit before the vote. An audit would find the payments within an hour.',
          'Sinds december betaalde Bart Kok zichzelf via zijn eigen bedrijf KA Strategie BV € 38.000 uit de campagnekas. Op 28 april vroeg Floor om een externe controle vóór de stemming. Een controle zou de betalingen binnen een uur vinden.'],
        ['But if Floor withdrew, the campaign foundation would be wound up and he, as treasurer, would sign off the books. So he used what he had: a photo of the 2019 memo, taken on his phone in March when Floor and Ilse left him alone with it. On 30 April and 3 May he let himself into the office late at night with his own badge and printed the letters under the guest account on the printer with the leaking toner. He also sent the photo to the rival, Ingrid, to raise the pressure.',
          'Maar als Floor zich terugtrok, werd de campagnestichting opgeheven en tekende hij als penningmeester de boeken af. Dus gebruikte hij wat hij had: een foto van het memo uit 2019, in maart met zijn telefoon gemaakt toen Floor en Ilse hem ermee alleen lieten. Op 30 april en 3 mei ging hij laat op de avond met zijn eigen pasje het kantoor in en printte de brieven onder het gastaccount op de printer met het tonerlek. Om de druk op te voeren stuurde hij de foto ook naar de rivaal, Ingrid.'],
        ['Meanwhile he urged Floor, as a caring friend, to withdraw “for her family”. Ilse’s leak and Joost’s bitter text were real, but had nothing to do with the letters.',
          'Ondertussen drong hij er als bezorgde vriend bij Floor op aan zich terug te trekken “voor haar gezin”. Het lek van Ilse en de bittere sms van Joost waren echt, maar hadden niets met de brieven te maken.'],
      ],
      timeline: [
        ['Dec', ['First payment to KA Strategie BV.', 'Eerste betaling aan KA Strategie BV.']],
        ['12 Mar', ['Vetting session: Bart alone with the memo for twenty minutes.', 'Vetting: Bart twintig minuten alleen met het memo.']],
        ['14 Apr', ['Toner leak: the office printer starts making a grey streak.', 'Tonerlek: de kantoorprinter maakt voortaan een grijze streep.']],
        ['28 Apr', ['Floor asks for an external audit.', 'Floor vraagt om een externe controle.']],
        ['30 Apr', ['22:31 Bart badges in; 22:47 first letter printed; posted the same night.', '22:31 Bart badget binnen; 22:47 eerste brief geprint; dezelfde nacht gepost.']],
        ['2 May', ['Ingrid receives the photo too.', 'Ingrid krijgt de foto ook.']],
        ['3 May', ['23:02 Bart badges in; 23:15 second letter printed.', '23:02 Bart badget binnen; 23:15 tweede brief geprint.']],
        ['6 May', ['Ilse’s leaked poll appears in the paper.', 'De door Ilse gelekte peiling staat in de krant.']],
        ['15 May', ['17:00: the vote.', '17:00: de stemming.']],
      ],
      why: [
        ['streak', ['The letters came from the office printer.', 'De brieven kwamen van de kantoorprinter.']],
        ['calendar', ['The photo was taken in March, on Bart’s desk.', 'De foto is in maart gemaakt, op het bureau van Bart.']],
        ['alone', ['Bart was alone with the memo long enough to photograph it.', 'Bart was lang genoeg alleen met het memo om het te fotograferen.']],
        ['printlog', ['The guest account printed exactly two letters, late at night.', 'Het gastaccount printte precies twee brieven, laat op de avond.']],
        ['badges', ['Only Bart was in the office at both times.', 'Alleen Bart was op beide tijden op kantoor.']],
        ['kvk', ['The € 38,000 went to Bart’s own company: the motive.', 'De € 38.000 ging naar Barts eigen bedrijf: het motief.']],
        ['audit', ['The audit request explains the timing of the first letter.', 'Het verzoek om een controle verklaart het moment van de eerste brief.']],
      ],
      next: ['Next case: the morning after a storm, a lighthouse keeper’s oilskin lies on a Wadden beach. Everyone on the island says he drowned. The tide says otherwise.', 'Volgende zaak: de ochtend na een storm ligt de oliejas van een lichtwachter op een Waddenstrand. Het hele eiland zegt dat hij verdronken is. Het tij zegt iets anders.'],
    },

    /* ------------------------------------------------------------------------------------------------------------- */
    {
      id: 'lighthouse', kind: 'missing', diff: 3,
      title: ['The Light on Kwelderoog', 'Het Licht van Kwelderoog'],
      where: ['Kwelderoog, 4 February 1958', 'Kwelderoog, 4 februari 1958'],
      start: 7 * 60 + 30, step: 10, budget: 36, par: 24,
      intro: [
        ['A north-westerly gale raged over the small Wadden island of Kwelderoog all night. This morning, at ten to seven, a beachcomber found the oilskin of assistant lighthouse keeper Wessel Ruiter (29) on the north beach. The lighthouse dinghy is gone from the boathouse.',
          'De hele nacht raasde een noordwesterstorm over het kleine Waddeneiland Kwelderoog. Vanochtend om tien voor zeven vond een jutter op het noordstrand de oliejas van hulplichtwachter Wessel Ruiter (29). De bijboot van de vuurtoren is weg uit het boothuis.'],
        ['The island has made up its mind: Wessel went out in the storm and drowned. You came over on the first ferry. If Wessel is somewhere on this island, he will not survive another freezing night.',
          'Het eiland heeft zijn oordeel al klaar: Wessel ging de storm in en verdronk. Jij kwam met de eerste veerboot over. Als Wessel ergens op dit eiland is, overleeft hij geen tweede ijskoude nacht.'],
      ],
      task: ['Find out what happened to Wessel Ruiter, who is responsible, why and how. The last ferry leaves at 13:30.', 'Zoek uit wat er met Wessel Ruiter is gebeurd, wie erachter zit, waarom en hoe. De laatste boot vertrekt om 13:30.'],
      begin: ['oilskin', 'dinghy', 'lastseen', 'storm'],
      people: [
        {
          id: 'henk', suspect: true, name: 'Henk Zijlstra', role: ['head lighthouse keeper, 60', 'hoofdlichtwachter, 60'],
          about: ['Thirty years on the light, a face like weathered oak. He drinks more than he used to.', 'Dertig jaar op de toren, een gezicht als verweerd eikenhout. Hij drinkt meer dan vroeger.'],
          quote: ['“The sea takes who it wants. It always has.”', '“De zee neemt wie ze wil. Dat heeft ze altijd gedaan.”'],
          ask: [
            { id: 'night', q: ['What happened last night?', 'Wat gebeurde er vannacht?'], a: ['“At a quarter to ten Wessel said he was going to check the boathouse, storm or no storm. Never came back. I stayed with the light all night, as is my duty.”', '“Om kwart voor tien zei Wessel dat hij het boothuis ging nakijken, storm of geen storm. Hij kwam nooit terug. Ik ben de hele nacht bij het licht gebleven, zoals het hoort.”'], gives: ['henk_night'] },
            { id: 'log', needs: ['torn'], q: ['Why is a page missing from the logbook?', 'Waarom ontbreekt er een bladzijde uit het logboek?'], a: ['“Missing? The binding is old. Pages come loose.”', '“Ontbreekt? Die binding is oud. Er laten wel vaker bladzijden los.”'], gives: ['henk_log'] },
          ],
          show: {
            notes: { a: ['He sits down heavily. “All right. I tore it out. Wessel had written that the light was unattended for twenty minutes on the second, while I was at the inn. That would have cost me my post. He had also written about signals from the harbour.” He takes the crumpled page from his jacket.', 'Hij laat zich zwaar op een stoel zakken. “Goed. Ik heb hem eruit gescheurd. Wessel had opgeschreven dat het licht op de tweede twintig minuten onbemand was, toen ik in de herberg zat. Dat had me mijn baan gekost. Hij had ook iets geschreven over signalen vanaf de haven.” Hij haalt de verfrommelde bladzijde uit zijn jas.'], gives: ['signal'], exposes: ['henk_log'] },
            margaretha: { a: ['“The Margaretha? A German coaster. She anchors in the roads more often than a coaster should.”', '“De Margaretha? Een Duitse kustvaarder. Ze ligt vaker op de rede dan een kustvaarder hoort.”'] },
          },
          deny: ['“Don’t know anything about that.”', '“Daar weet ik niets van.”'],
        },
        {
          id: 'aaltje', suspect: true, name: 'Aaltje Ruiter', role: ['Wessel’s wife, 27', 'vrouw van Wessel, 27'],
          about: ['Pale, dry-eyed, very still. The neighbours say the marriage has been unhappy for a year.', 'Bleek, zonder tranen, heel stil. Volgens de buren is het huwelijk al een jaar ongelukkig.'],
          quote: ['“He wouldn’t take the dinghy out in that. Wessel is reckless, but he isn’t a fool.”', '“Hij zou in dat weer de bijboot nooit nemen. Wessel is roekeloos, maar geen dwaas.”'],
          ask: [
            { id: 'night', q: ['Where were you last night?', 'Waar was je vannacht?'], a: ['“At home, all night. I thought Wessel was with Henk at the light.”', '“Thuis, de hele nacht. Ik dacht dat Wessel bij Henk op de toren was.”'], gives: ['aal_home'] },
            { id: 'wessel', q: ['Was Wessel worried about anything lately?', 'Maakte Wessel zich de laatste tijd zorgen?'], a: ['“He was up on the gallery with his binoculars every night, writing things in a little book. He wouldn’t tell me what.”', '“Hij stond elke nacht met zijn verrekijker op de omloop en schreef dingen op in een boekje. Wat, wilde hij niet zeggen.”'] },
          ],
          show: {
            suitcase: { a: ['“I was leaving him. Today, on the half past one boat. He didn’t know. That’s not a crime.”', '“Ik ging bij hem weg. Vandaag, met de boot van half twee. Hij wist het niet. Dat is geen misdaad.”'], gives: ['aal_leaving'] },
            dletter: { a: ['She flushes. “I met Douwe at the pumping station from half past ten until half past eleven. We were planning how I would leave. Nothing else.”', 'Ze kleurt rood. “Ik was van half elf tot half twaalf bij het gemaal met Douwe. We bespraken hoe ik zou vertrekken. Verder niets.”'], gives: ['aal_douwe'], exposes: ['aal_home'] },
          },
          deny: ['“I don’t know.”', '“Dat weet ik niet.”'],
        },
        {
          id: 'douwe', suspect: true, name: 'Douwe Visser', role: ['fisherman, 34', 'visser, 34'],
          about: ['Broad-shouldered and quick-tempered. He and Wessel came to blows at the inn last summer.', 'Breedgeschouderd en opvliegend. Hij en Wessel vochten afgelopen zomer in de herberg.'],
          quote: ['“I didn’t like him. That’s no secret. But I didn’t touch him.”', '“Ik mocht hem niet. Dat is geen geheim. Maar ik heb hem niet aangeraakt.”'],
          ask: [
            { id: 'night', q: ['Where were you last night?', 'Waar was je vannacht?'], a: ['“Home, mending nets. Where else would you be in a force nine?”', '“Thuis, netten boeten. Waar zou je anders zijn bij windkracht negen?”'], gives: ['douwe_home'] },
          ],
          show: {
            dletter: { a: ['“Fine. I was at the pumping station with Aaltje, half ten to half eleven-ish.” He hesitates. “Around a quarter to eleven I saw a storm lantern going from the harbour towards the dunes. Someone pushing a handcart, bent double. In that weather. I thought: smugglers. I kept my mouth shut.”', '“Goed dan. Ik was bij het gemaal met Aaltje, van half elf tot een uur of half twaalf.” Hij aarzelt. “Rond kwart voor elf zag ik een stormlantaarn van de haven naar de duinen gaan. Iemand die een handkar duwde, helemaal voorovergebogen. In dat weer. Ik dacht: smokkelaars. Ik heb mijn mond gehouden.”'], gives: ['lantern'], exposes: ['douwe_home'] },
            aal_douwe: { a: ['“Fine. I was at the pumping station with Aaltje.” He hesitates. “Around a quarter to eleven I saw a storm lantern going from the harbour towards the dunes. Someone pushing a handcart, bent double. I thought: smugglers. I kept my mouth shut.”', '“Goed dan. Ik was bij het gemaal met Aaltje.” Hij aarzelt. “Rond kwart voor elf zag ik een stormlantaarn van de haven naar de duinen gaan. Iemand die een handkar duwde, helemaal voorovergebogen. Ik dacht: smokkelaars. Ik heb mijn mond gehouden.”'], gives: ['lantern'], exposes: ['douwe_home'] },
          },
          deny: ['“Never seen it.”', '“Nooit gezien.”'],
        },
        {
          id: 'klaas', suspect: true, name: 'Klaas Hoekstra', role: ['harbour master, 52', 'havenmeester, 52'],
          about: ['Calm, helpful, respected. He organised this morning’s search along the beach himself.', 'Kalm, behulpzaam, gerespecteerd. Hij organiseerde vanochtend zelf de zoektocht langs het strand.'],
          quote: ['“Poor lad. I told him a hundred times: you don’t take that dinghy out in a blow.”', '“Arme jongen. Ik heb het hem honderd keer gezegd: met die bijboot ga je niet het water op als het waait.”'],
          ask: [
            { id: 'night', q: ['Where were you last night?', 'Waar was u vannacht?'], a: ['“In the harbour office until nine, then home to bed. Nobody goes out in a force nine.”', '“Tot negen uur op het havenkantoor, daarna naar huis en naar bed. Niemand gaat de deur uit bij windkracht negen.”'], gives: ['klaas_home'] },
            { id: 'margaretha', needs: ['margaretha'], q: ['What is the Margaretha doing in the roads?', 'Wat doet de Margaretha op de rede?'], a: ['“Sheltering from the weather. Ships do. None of my business as long as she doesn’t come in.”', '“Schuilen voor het weer. Dat doen schepen. Gaat mij niet aan, zolang ze niet binnenkomt.”'] },
          ],
          show: {
            call: { a: ['A small pause. “I had to call the ferry company about the storm. I forgot. One forgets, at my age.”', 'Een korte stilte. “Ik moest de rederij bellen over de storm. Vergeten. Op mijn leeftijd vergeet je weleens wat.”'], gives: ['klaas_ferry'], exposes: ['klaas_home'] },
            boots: { a: ['“I walk the dunes every morning to check the sea wall. Of course there is sand on my boots.”', '“Ik loop elke ochtend door de duinen om de zeewering te controleren. Natuurlijk zit er zand aan mijn laarzen.”'] },
            grease: { a: ['“Every boat on this island uses that grease.”', '“Elke boot op dit eiland gebruikt dat vet.”'] },
            padlock: { a: ['“For the net shed. Thieves everywhere these days.”', '“Voor de nettenschuur. Overal dieven tegenwoordig.”'] },
            signal: { a: ['He says nothing at all. His jaw works.', 'Hij zegt helemaal niets. Zijn kaken malen.'] },
            found: { a: ['The colour drains from his face. “I want a lawyer from the mainland.”', 'Alle kleur trekt uit zijn gezicht. “Ik wil een advocaat van de vaste wal.”'] },
          },
          deny: ['“I wouldn’t know, Inspector.”', '“Geen idee, inspecteur.”'],
        },
        {
          id: 'grietje', name: 'Grietje Tolsma', role: ['postmistress and telephonist, witness', 'postkantoorhoudster en telefoniste, getuige'],
          about: ['She runs the shop, the post office and the island’s only telephone exchange from one small room.', 'Ze runt de winkel, het postkantoor en de enige telefooncentrale van het eiland vanuit één klein kamertje.'],
          quote: ['“Every call on this island goes through my switchboard. Every one.”', '“Elk telefoongesprek op dit eiland gaat via mijn schakelbord. Elk.”'],
          ask: [
            { id: 'calls', q: ['Were there any calls last night?', 'Is er vannacht gebeld?'], a: ['“Just one. Twenty past eleven, from the harbour office to a number in Harlingen. A man’s voice: ‘The parcel is dry. There is a problem at the tower.’ Then he hung up. I don’t listen, you understand. It’s just that the line crackles.”', '“Eén keer. Twintig over elf, van het havenkantoor naar een nummer in Harlingen. Een mannenstem: ‘Het pakket ligt droog. Er is een probleem bij de toren.’ Toen hing hij op. Ik luister niet, begrijpt u. Het is alleen dat de lijn zo kraakt.”'], gives: ['call'] },
            { id: 'shop', q: ['Have you sold anything unusual lately?', 'Hebt u de laatste tijd iets ongewoons verkocht?'], a: ['She checks her ledger. “Saturday, the first: one heavy padlock, the big brass kind. Mr Hoekstra. I had to order it specially.”', 'Ze kijkt in haar kasboek. “Zaterdag de eerste: één zwaar hangslot, het grote koperen soort. Meneer Hoekstra. Moest ik speciaal bestellen.”'], gives: ['padlock'] },
          ],
          show: {},
          deny: ['“Can’t help you there, dear.”', '“Daar kan ik je niet mee helpen, jongen.”'],
        },
      ],
      places: [
        {
          id: 'beach', name: ['The north beach', 'Het noordstrand'],
          about: ['Grey surf, a wall of foam, and a line of fresh seaweed where last night’s high tide reached.', 'Grijze branding, een muur van schuim en een lijn van vers zeewier waar het hoogwater van vannacht kwam.'],
          spots: [
            { id: 'tideline', q: ['Look at where the oilskin lay', 'Kijk waar de oliejas lag'], a: ['It lay a good ten metres above the line of fresh seaweed from the 01:40 high tide. The sand beneath it is dry, and only the top is damp from rain. The sea did not put it here.', 'Hij lag een flinke tien meter boven de lijn van vers zeewier van het hoogwater van 01:40. Het zand eronder is droog en alleen de bovenkant is nat van de regen. De zee heeft hem hier niet neergelegd.'], gives: ['tideline'] },
            { id: 'oilskin', q: ['Examine the oilskin', 'Onderzoek de oliejas'], a: ['Every button is done up, which is odd for a coat that came off a drowning man. The right sleeve is smeared with thick black grease that smells of fish oil. In the pocket: his pipe and tobacco pouch, dry.', 'Alle knopen zitten dicht, vreemd voor een jas die van een drenkeling af kwam. Op de rechtermouw zit dik zwart vet dat naar traan ruikt. In de zak: zijn pijp en tabakszak, droog.'], gives: ['grease'] },
            { id: 'tracks', q: ['Look for tracks', 'Zoek naar sporen'], a: ['One set of footprints comes down from the dune path to the oilskin and goes back again: heavy boots, size 45, with iron heel plates. They were made after the tide went out.', 'Eén spoor van voetstappen komt van het duinpad naar de oliejas en gaat weer terug: zware laarzen, maat 45, met ijzeren hakplaatjes. Ze zijn gemaakt nadat het water was gezakt.'], gives: ['tracks'] },
          ],
        },
        {
          id: 'light', name: ['The lighthouse', 'De vuurtoren'],
          about: ['A red and white tower, its lamp still warm. The keepers’ logbook lies on a desk at the foot of the stairs.', 'Een rood-witte toren, de lamp nog warm. Het logboek van de wachters ligt op een bureau onder aan de trap.'],
          spots: [
            { id: 'logbook', q: ['Read the logbook', 'Lees het logboek'], a: ['Neat entries every hour, in two hands. But between the entries for 2 and 3 February a page has been torn out; you can see the ragged edge close to the stitching.', 'Keurige notities, elk uur, in twee handschriften. Maar tussen 2 en 3 februari is een bladzijde uitgescheurd; vlak bij het naaisel zie je de rafelige rand.'], gives: ['torn'] },
            { id: 'gallery', q: ['Climb to the gallery', 'Klim naar de omloop'], a: ['Wessel’s binoculars are wedged against the rail, pointing at the harbour. Next to them, under a stone, a soaked notebook: “2/2 23:10. Light from the harbour head, 3 short 1 long. Answered by ship in roads. Check harbour office tomorrow.”', 'Wessels verrekijker staat tegen de reling geklemd, gericht op de haven. Ernaast, onder een steen, een doorweekt boekje: “2/2 23:10. Licht vanaf het havenhoofd, 3 kort 1 lang. Beantwoord door schip op de rede. Morgen havenkantoor nakijken.”'], gives: ['notes'] },
          ],
        },
        {
          id: 'cottage', name: ['The Ruiters’ cottage', 'Het huisje van de Ruiters'],
          about: ['A small keeper’s cottage behind the dyke. The stove is out.', 'Een klein wachtershuisje achter de dijk. De kachel is uit.'],
          spots: [
            { id: 'bedroom', q: ['Search the bedroom', 'Doorzoek de slaapkamer'], a: ['Under the bed: a packed woman’s suitcase and a single ferry ticket for today, 13:30.', 'Onder het bed: een gepakte vrouwenkoffer en één enkeltje voor de veerboot van vandaag, 13:30.'], gives: ['suitcase'] },
            { id: 'coat', q: ['Search Aaltje’s coat', 'Doorzoek de jas van Aaltje'], a: ['A folded note in a man’s blocky hand: “Tomorrow night half past ten at the pumping station. D.”', 'Een opgevouwen briefje in hoekige mannenletters: “Morgenavond half elf bij het gemaal. D.”'], gives: ['dletter'] },
          ],
        },
        {
          id: 'harbour', name: ['The harbour and office', 'De haven en het havenkantoor'],
          about: ['A small harbour on the lee side, a winch, a boathouse and a wooden office with a telephone.', 'Een kleine haven aan de luwe kant, een lier, een boothuis en een houten kantoortje met een telefoon.'],
          spots: [
            { id: 'boathouse', q: ['Inspect the boathouse', 'Bekijk het boothuis'], a: ['The dinghy’s mooring rope has been cut clean through with a knife, not chafed. And it is on the lee side: in a north-westerly, a dinghy from here drifts onto the mudflats to the south, nowhere near the north beach.', 'De meertros van de bijboot is met een mes doorgesneden, niet doorgeschuurd. En het boothuis ligt aan de luwe kant: bij noordwesterwind drijft een bijboot vanaf hier naar het wad in het zuiden, nergens in de buurt van het noordstrand.'], gives: ['rope'] },
            { id: 'winch', q: ['Look at the harbour winch', 'Bekijk de lier in de haven'], a: ['Freshly greased with the same thick black fish-oil grease. On the edge of the drum, a smear where someone pressed hard against it, and a fibre of yellow oilskin.', 'Vers ingevet met hetzelfde dikke zwarte traanvet. Op de rand van de trommel een veeg waar iemand hard tegenaan is gedrukt, en een vezel van gele oliejas.'], gives: ['winch'] },
            { id: 'boots', q: ['Search the office', 'Doorzoek het kantoor'], a: ['By the stove stand Klaas Hoekstra’s sea boots, size 45, with iron heel plates, still wet. Marram grass and dune sand are caught in the treads.', 'Bij de kachel staan de zeelaarzen van Klaas Hoekstra, maat 45, met ijzeren hakplaatjes, nog nat. In het profiel zitten helmgras en duinzand.'], gives: ['boots'] },
            { id: 'harbourlog', q: ['Read the harbour register', 'Lees het havenregister'], a: ['The German coaster Margaretha (Hamburg) has been anchored in the roads on 2 and 3 February without a landing permit. The entry for 3 February, “nothing to report”, is in fresher ink than the rest of the page.', 'De Duitse kustvaarder Margaretha (Hamburg) ligt op 2 en 3 februari op de rede, zonder vergunning om te lossen. De notitie bij 3 februari, “geen bijzonderheden”, is in verser inkt dan de rest van de bladzijde.'], gives: ['margaretha'] },
          ],
        },
        {
          id: 'dunes', name: ['The dunes', 'De duinen'],
          about: ['Marram grass bent flat by the wind. The remains of a German bunker from the war lie half buried in the sand.', 'Helmgras, plat gedrukt door de wind. Half in het zand liggen de resten van een Duitse bunker uit de oorlog.'],
          spots: [
            { id: 'path', needs: ['tracks'], q: ['Follow the boot prints along the dune path', 'Volg de laarzensporen langs het duinpad'], a: ['The heel-plated prints lead from the beach to the old bunker. There, next to them, two deep parallel ruts: the wheels of a handcart. The rusty bunker door is fastened with a new, heavy brass padlock.', 'De sporen met hakplaatjes leiden van het strand naar de oude bunker. Daar lopen er twee diepe evenwijdige groeven naast: de wielen van een handkar. De roestige bunkerdeur zit dicht met een nieuw, zwaar koperen hangslot.'], gives: ['bunker'] },
            { id: 'open', needs: ['bunker'], q: ['Break open the bunker door', 'Breek de bunkerdeur open'], a: ['Behind the door, in the dark: crates of cigarettes and jenever stacked to the ceiling. And in the corner, tied hand and foot under a tarpaulin, Wessel Ruiter. Alive, frozen, with a lump on the back of his head. “I went to the harbour office,” he whispers. “Someone hit me from behind. I never saw who.”', 'Achter de deur, in het donker: kratten sigaretten en jenever tot aan het plafond. En in de hoek, aan handen en voeten vastgebonden onder een zeil, Wessel Ruiter. Levend, verkleumd, met een buil op zijn achterhoofd. “Ik ging naar het havenkantoor,” fluistert hij. “Iemand sloeg me van achteren. Ik heb niet gezien wie.”'], gives: ['found'] },
          ],
        },
      ],
      clues: {
        oilskin: { k: 'f', n: ['The oilskin on the beach', 'De oliejas op het strand'], t: ['Wessel’s oilskin was found on the north beach at 06:50.', 'Wessels oliejas werd om 06:50 op het noordstrand gevonden.'] },
        dinghy: { k: 'f', n: ['The dinghy is gone', 'De bijboot is weg'], t: ['The lighthouse dinghy is missing from the boathouse at the harbour.', 'De bijboot van de vuurtoren ontbreekt in het boothuis bij de haven.'] },
        lastseen: { k: 's', by: 'henk', n: ['Last seen at 21:45', 'Voor het laatst gezien om 21:45'], t: ['Henk saw Wessel leave the lighthouse at 21:45 “to check the boathouse”.', 'Henk zag Wessel om 21:45 de vuurtoren verlaten “om het boothuis na te kijken”.'] },
        storm: { k: 'f', n: ['The storm and the tide', 'De storm en het tij'], t: ['North-westerly gale, force 9, from 20:00. High water at 01:40.', 'Noordwesterstorm, windkracht 9, vanaf 20:00. Hoogwater om 01:40.'] },
        tideline: { k: 'f', n: ['Above the tideline', 'Boven de vloedlijn'], t: ['The oilskin lay far above the 01:40 tideline on dry sand: it was placed there after the tide went out.', 'De oliejas lag ver boven de vloedlijn van 01:40 op droog zand: hij is er na het zakken van het water neergelegd.'] },
        grease: { k: 'f', n: ['Grease on the sleeve', 'Vet op de mouw'], t: ['The oilskin is buttoned up; its sleeve is smeared with black fish-oil grease.', 'De oliejas is dichtgeknoopt; de mouw zit onder het zwarte traanvet.'] },
        tracks: { k: 'f', n: ['Boot prints', 'Laarzensporen'], t: ['One person in size 45 boots with iron heel plates walked from the dune path to the oilskin and back, after the tide.', 'Eén persoon met laarzen maat 45 en ijzeren hakplaatjes liep na het tij van het duinpad naar de oliejas en terug.'] },
        torn: { k: 'f', n: ['A page torn out', 'Een bladzijde uitgescheurd'], t: ['A page between 2 and 3 February is missing from the lighthouse log.', 'Uit het logboek van de vuurtoren ontbreekt een bladzijde tussen 2 en 3 februari.'] },
        notes: { k: 'f', n: ['Wessel’s notebook', 'Het boekje van Wessel'], t: ['“2/2 23:10. Light from the harbour head, 3 short 1 long. Answered by ship in roads. Check harbour office tomorrow.”', '“2/2 23:10. Licht vanaf het havenhoofd, 3 kort 1 lang. Beantwoord door schip op de rede. Morgen havenkantoor nakijken.”'] },
        suitcase: { k: 'f', n: ['A packed suitcase', 'Een gepakte koffer'], t: ['Aaltje packed a suitcase and bought a single ticket for today’s 13:30 ferry.', 'Aaltje heeft een koffer gepakt en een enkeltje gekocht voor de boot van 13:30 vandaag.'] },
        dletter: { k: 'f', n: ['A note from “D.”', 'Een briefje van “D.”'], t: ['“Tomorrow night half past ten at the pumping station. D.”', '“Morgenavond half elf bij het gemaal. D.”'] },
        rope: { k: 'f', n: ['A cut rope', 'Een doorgesneden tros'], t: ['The dinghy’s rope was cut with a knife; from the lee-side harbour it would drift south, away from the north beach.', 'De tros van de bijboot is met een mes doorgesneden; vanuit de haven aan de luwe kant drijft hij naar het zuiden, weg van het noordstrand.'] },
        winch: { k: 'f', n: ['The harbour winch', 'De lier in de haven'], t: ['The winch has the same fish-oil grease, a smear and a fibre of yellow oilskin.', 'Op de lier zit hetzelfde traanvet, een veeg en een vezel van gele oliejas.'] },
        boots: { k: 'f', n: ['Klaas’s boots', 'De laarzen van Klaas'], t: ['Klaas Hoekstra’s boots: size 45, iron heel plates, wet, with dune sand and marram grass.', 'De laarzen van Klaas Hoekstra: maat 45, ijzeren hakplaatjes, nat, met duinzand en helmgras.'] },
        margaretha: { k: 'f', n: ['The Margaretha', 'De Margaretha'], t: ['A German coaster anchored in the roads on 2 and 3 February without a landing permit. The 3 February entry was written later.', 'Een Duitse kustvaarder ligt op 2 en 3 februari op de rede zonder losvergunning. De notitie van 3 februari is later geschreven.'] },
        bunker: { k: 'f', n: ['The bunker in the dunes', 'De bunker in de duinen'], t: ['The boot prints and a handcart’s ruts lead to an old bunker locked with a new brass padlock.', 'De laarzensporen en de groeven van een handkar leiden naar een oude bunker met een nieuw koperen hangslot.'] },
        found: { k: 'f', n: ['Wessel is alive', 'Wessel leeft'], t: ['Wessel was tied up in the bunker among crates of contraband. He was struck from behind at the harbour office and never saw by whom.', 'Wessel lag vastgebonden in de bunker tussen kratten smokkelwaar. Hij werd bij het havenkantoor van achteren neergeslagen en zag niet door wie.'] },
        henk_night: { k: 's', by: 'henk', n: ['Henk: all night at the light', 'Henk: de hele nacht bij het licht'], t: ['Henk says he stayed with the light all night.', 'Henk zegt dat hij de hele nacht bij het licht bleef.'] },
        henk_log: { k: 's', by: 'henk', n: ['Henk: the page came loose', 'Henk: de bladzijde liet los'], t: ['Henk says the missing page simply came loose.', 'Henk zegt dat de ontbrekende bladzijde gewoon losliet.'] },
        signal: { k: 's', by: 'henk', n: ['The torn-out page', 'De uitgescheurde bladzijde'], t: ['Wessel logged that Henk left the light unattended on 2 February and that someone signalled from the harbour to a ship at 23:10.', 'Wessel noteerde dat Henk op 2 februari het licht onbemand liet en dat iemand om 23:10 vanaf de haven seinde naar een schip.'] },
        aal_home: { k: 's', by: 'aaltje', n: ['Aaltje: home all night', 'Aaltje: de hele nacht thuis'], t: ['Aaltje says she stayed at home all night.', 'Aaltje zegt dat ze de hele nacht thuis was.'] },
        aal_leaving: { k: 's', by: 'aaltje', n: ['Aaltje was leaving him', 'Aaltje ging bij hem weg'], t: ['Aaltje planned to leave Wessel today. He did not know.', 'Aaltje wilde vandaag bij Wessel weggaan. Hij wist het niet.'] },
        aal_douwe: { k: 's', by: 'aaltje', n: ['Aaltje met Douwe', 'Aaltje zag Douwe'], t: ['Aaltje was at the pumping station with Douwe from 22:30 to 23:30.', 'Aaltje was van 22:30 tot 23:30 bij het gemaal met Douwe.'] },
        douwe_home: { k: 's', by: 'douwe', n: ['Douwe: home mending nets', 'Douwe: thuis netten boeten'], t: ['Douwe says he was at home all night.', 'Douwe zegt dat hij de hele nacht thuis was.'] },
        lantern: { k: 's', by: 'douwe', n: ['A lantern towards the dunes', 'Een lantaarn naar de duinen'], t: ['Around 22:45 Douwe saw someone push a handcart with a storm lantern from the harbour towards the dunes.', 'Rond 22:45 zag Douwe iemand met een stormlantaarn een handkar van de haven naar de duinen duwen.'] },
        klaas_home: { k: 's', by: 'klaas', n: ['Klaas: home in bed from nine', 'Klaas: vanaf negen uur in bed'], t: ['Klaas says he left the harbour office at 21:00 and went to bed.', 'Klaas zegt dat hij om 21:00 het havenkantoor verliet en naar bed ging.'] },
        klaas_ferry: { k: 's', by: 'klaas', n: ['Klaas: “calling the ferry company”', 'Klaas: “de rederij bellen”'], t: ['Klaas now says he went back to the office to call the ferry company about the storm.', 'Klaas zegt nu dat hij terugging naar kantoor om de rederij te bellen over de storm.'] },
        call: { k: 's', by: 'grietje', n: ['A call at 23:20', 'Een gesprek om 23:20'], t: ['23:20, from the harbour office to Harlingen: “The parcel is dry. There is a problem at the tower.”', '23:20, van het havenkantoor naar Harlingen: “Het pakket ligt droog. Er is een probleem bij de toren.”'] },
        padlock: { k: 's', by: 'grietje', n: ['A padlock for Hoekstra', 'Een hangslot voor Hoekstra'], t: ['On 1 February Grietje sold Klaas Hoekstra a heavy brass padlock.', 'Op 1 februari verkocht Grietje Klaas Hoekstra een zwaar koperen hangslot.'] },
      },
      culprit: 'klaas',
      motives: [
        ['smuggling', ['Wessel had discovered the signals between the harbour and a smuggling ship, and was about to expose the smuggling', 'Wessel had de signalen tussen de haven en een smokkelschip ontdekt en stond op het punt de smokkel te onthullen']],
        ['freedom', ['To be free of an unhappy marriage', 'Om vrij te zijn van een ongelukkig huwelijk']],
        ['rival', ['Jealousy: to have Aaltje for himself', 'Jaloezie: om Aaltje voor zichzelf te hebben']],
        ['post', ['To stop Wessel reporting that the light was left unattended', 'Om te voorkomen dat Wessel meldde dat het licht onbemand was']],
        ['money', ['Money: Wessel owed him a large sum', 'Geld: Wessel was hem een groot bedrag schuldig']],
      ],
      motive: 'smuggling',
      methods: [
        ['bunker', ['Struck him down at the harbour office, carted him to the dune bunker and locked him in, then cut the dinghy loose and laid the oilskin on the beach to fake a drowning', 'Hem bij het havenkantoor neergeslagen, met een handkar naar de duinbunker gebracht en opgesloten, daarna de bijboot losgesneden en de oliejas op het strand gelegd om een verdrinking te veinzen']],
        ['sea', ['A fight in the dinghy at sea; Wessel went overboard and drowned', 'Een gevecht in de bijboot op zee; Wessel ging overboord en verdronk']],
        ['tower', ['Pushed from the lighthouse gallery into the sea', 'Van de omloop van de vuurtoren in zee geduwd']],
        ['ferry', ['Smuggled him off the island on the Margaretha', 'Hem met de Margaretha van het eiland gesmokkeld']],
      ],
      method: 'bunker',
      key: ['tideline', 'tracks', 'boots', 'grease', 'winch', 'rope', 'call', 'padlock', 'bunker', 'found', 'notes', 'signal', 'margaretha', 'lantern'],
      hints: [
        { until: 'tideline', h: ['The sea leaves a mark of how far it reached. Did it reach the oilskin?', 'De zee laat een spoor na van hoe ver ze kwam. Kwam ze tot de oliejas?'] },
        { until: 'tracks', h: ['Someone walked on that beach after the storm. Look down.', 'Iemand liep na de storm over dat strand. Kijk naar beneden.'] },
        { until: 'notes', h: ['What was Wessel watching through his binoculars every night?', 'Waar keek Wessel elke nacht naar door zijn verrekijker?'] },
        { until: 'call', h: ['On a small island, someone always hears the telephone ring.', 'Op een klein eiland hoort altijd iemand de telefoon gaan.'] },
        { until: 'found', h: ['If he did not drown, he may still be somewhere on the island. Follow the prints.', 'Als hij niet verdronken is, is hij misschien nog ergens op het eiland. Volg de sporen.'] },
        { h: ['Who on this island owns boots, grease, a padlock and a telephone, and gains from Wessel’s silence?', 'Wie op dit eiland heeft laarzen, vet, een hangslot en een telefoon, en heeft baat bij Wessels zwijgen?'] },
      ],
      story: [
        ['Harbour master Klaas Hoekstra had been landing contraband from the German coaster Margaretha for months, signalling to her from the harbour head at night and storing the goods in an old bunker in the dunes. On 2 February Wessel saw the signals from the lighthouse gallery and wrote them down.',
          'Havenmeester Klaas Hoekstra loste al maanden smokkelwaar van de Duitse kustvaarder Margaretha. ’s Nachts seinde hij vanaf het havenhoofd naar het schip en de waar sloeg hij op in een oude bunker in de duinen. Op 2 februari zag Wessel de signalen vanaf de omloop van de vuurtoren en schreef ze op.'],
        ['Last night Wessel told Henk he was checking the boathouse, but went to the harbour office instead. Klaas struck him from behind, Wessel’s sleeve dragging over the greased winch as he fell. Klaas tied him up and at about 22:45 pushed him on a handcart to the bunker, which Douwe saw by the light of a storm lantern. At 23:20 he phoned his contact in Harlingen: “There is a problem at the tower.”',
          'Gisteravond zei Wessel tegen Henk dat hij het boothuis ging nakijken, maar hij ging naar het havenkantoor. Klaas sloeg hem van achteren neer, en bij het vallen sleepte Wessels mouw over de ingevette lier. Klaas bond hem vast en duwde hem rond 22:45 op een handkar naar de bunker, wat Douwe zag bij het licht van een stormlantaarn. Om 23:20 belde hij zijn contact in Harlingen: “Er is een probleem bij de toren.”'],
        ['To make the island believe in a drowning, he cut the dinghy loose and, after the tide had gone out, laid the buttoned-up oilskin on the north beach. That was his mistake: the oilskin lay far above the tideline, his own boot prints led to it, and a dinghy from the lee-side harbour could never have drifted north. Henk, Aaltje and Douwe each lied, but to hide their own secrets, not this one.',
          'Om het eiland in een verdrinking te laten geloven, sneed hij de bijboot los en legde hij na het zakken van het water de dichtgeknoopte oliejas op het noordstrand. Dat was zijn fout: de jas lag ver boven de vloedlijn, zijn eigen laarzensporen liepen ernaartoe, en een bijboot uit de haven aan de luwe kant kon nooit naar het noorden drijven. Henk, Aaltje en Douwe logen alle drie, maar om hun eigen geheimen te verbergen, niet dit.'],
      ],
      timeline: [
        ['1 Feb', ['Klaas buys a heavy padlock for the bunker.', 'Klaas koopt een zwaar hangslot voor de bunker.']],
        ['2 Feb 23:10', ['Wessel sees the signals; Henk is at the inn.', 'Wessel ziet de signalen; Henk zit in de herberg.']],
        ['3 Feb', ['Henk tears the page from the log.', 'Henk scheurt de bladzijde uit het logboek.']],
        ['21:45', ['Wessel leaves the lighthouse and goes to the harbour office.', 'Wessel verlaat de vuurtoren en gaat naar het havenkantoor.']],
        ['22:00', ['Klaas strikes him down by the winch and ties him up.', 'Klaas slaat hem bij de lier neer en bindt hem vast.']],
        ['22:30', ['Aaltje and Douwe meet at the pumping station.', 'Aaltje en Douwe ontmoeten elkaar bij het gemaal.']],
        ['22:45', ['A lantern and a handcart move towards the dunes.', 'Een lantaarn en een handkar gaan richting de duinen.']],
        ['23:20', ['Klaas phones Harlingen from the harbour office.', 'Klaas belt vanaf het havenkantoor naar Harlingen.']],
        ['01:40', ['High water.', 'Hoogwater.']],
        ['± 03:00', ['Klaas cuts the dinghy loose and lays the oilskin on the beach.', 'Klaas snijdt de bijboot los en legt de oliejas op het strand.']],
        ['06:50', ['The oilskin is found.', 'De oliejas wordt gevonden.']],
      ],
      why: [
        ['tideline', ['The sea never touched the oilskin: it was placed there.', 'De zee heeft de oliejas nooit geraakt: hij is neergelegd.']],
        ['rope', ['The dinghy was cut loose and could not drift to the north beach.', 'De bijboot is losgesneden en kon niet naar het noordstrand drijven.']],
        ['tracks', ['The boot prints match Klaas’s sea boots.', 'De laarzensporen passen bij de zeelaarzen van Klaas.']],
        ['winch', ['The grease on the sleeve comes from the harbour winch.', 'Het vet op de mouw komt van de lier in de haven.']],
        ['call', ['Klaas was not in bed: he made the call at 23:20.', 'Klaas lag niet in bed: hij belde om 23:20.']],
        ['padlock', ['The padlock on the bunker was bought by Klaas.', 'Het hangslot op de bunker is door Klaas gekocht.']],
        ['notes', ['Wessel had seen the smuggling signals: the motive.', 'Wessel had de smokkelsignalen gezien: het motief.']],
        ['found', ['Wessel was alive in the bunker among the contraband.', 'Wessel lag levend in de bunker tussen de smokkelwaar.']],
      ],
      next: ['That was the last case in the files for now. Play them again for a perfect score, or wait for new cases in a future update.', 'Dat was voorlopig de laatste zaak in het archief. Speel ze nog eens voor een perfecte score, of wacht op nieuwe zaken in een volgende update.'],
    },
  ];
  const BY_ID = Object.fromEntries(CASES.map((c) => [c.id, c]));

  /* ---------- small helpers ---------- */
  const KIND = { murder: T('Murder', 'Moord'), theft: T('Art theft', 'Kunstroof'), missing: T('Disappearance', 'Verdwijning'), blackmail: T('Blackmail', 'Chantage') };
  const DIFF = ['', T('Easy', 'Makkelijk'), T('Normal', 'Normaal'), T('Hard', 'Lastig')];
  const pad2 = (n) => String(n).padStart(2, '0');
  const clockOf = (min) => { const m = ((Math.round(min) % 1440) + 1440) % 1440; return pad2(Math.floor(m / 60)) + ':' + pad2(m % 60); };
  const pct = (v) => Math.round(v * 100) + '%';
  const RATING = [
    [95, T('Master detective. Sharp, fast and not one wrong turn.', 'Meesterdetective. Scherp, snel en geen enkele verkeerde afslag.')],
    [80, T('Excellent detective work. The case is closed and it will stand up in court.', 'Uitstekend speurwerk. De zaak is rond en houdt stand voor de rechter.')],
    [60, T('Good work, though not every piece fitted.', 'Goed werk, al paste niet elk stukje.')],
    [40, T('You were on the right track, but the case is shaky.', 'Je zat op het goede spoor, maar de zaak staat wankel.')],
    [0, T('The case went cold. The truth is below; read it and try again.', 'De zaak is vastgelopen. De waarheid staat hieronder; lees haar en probeer het opnieuw.')],
  ];

  /** Score out of 100 for an accusation. Exported (App.detective) for the spec. */
  function scoreOf(c, acc, used, hints, hintCost) {
    const who = acc.who === c.culprit;
    const ev = (acc.evidence || []).filter((id) => c.key.includes(id)).length;
    const pts = {
      who: who ? 40 : 0,
      motive: acc.motive === c.motive ? (who ? 20 : 10) : 0,
      method: acc.method === c.method ? (who ? 20 : 10) : 0,
      evidence: [0, 7, 14, 20][Math.min(3, ev)],
      time: -Math.min(10, Math.ceil(Math.max(0, used - c.par) / 2)),
      hints: -Math.round(hints * hintCost),
    };
    const total = Math.max(0, Math.min(100, Object.values(pts).reduce((a, b) => a + b, 0)));
    return { pts, total, who, ev };
  }

  const css = `
  .dt { --dt-acc: var(--c-logic); width: 100%; max-width: 760px; margin: 0 auto; display: grid; gap: 14px; text-align: left; color: var(--ink); }
  [data-theme="dark"] .dt { --dt-acc: #A78BF0; }
  .dt-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  .dt h2, .dt h3, .dt h4 { margin: 0; font-family: var(--round); color: var(--ink); letter-spacing: -.01em; }
  .dt h3 { font-size: 17px; font-weight: 850; line-height: 1.25; }
  .dt h4 { font-size: 12px; font-weight: 850; text-transform: uppercase; letter-spacing: .07em; color: var(--muted); }
  .dt p { margin: 0; line-height: 1.55; }
  .dt-stack { display: grid; gap: 12px; min-width: 0; }
  .dt-card { min-width: 0; display: grid; gap: 12px; padding: 16px; border: 2px solid var(--edge); border-radius: var(--r); background: var(--surface); box-shadow: var(--toy); }
  .dt-card-h { display: flex; align-items: center; gap: 10px; }
  .dt-muted { color: var(--muted); font-size: 13.5px; }

  /* small pieces: icon tile, chips, avatars */
  .dt-ic { --dt-c: var(--c-logic); flex: none; width: 36px; height: 36px; display: grid; place-items: center; border: 2px solid var(--edge); border-radius: 11px; background: color-mix(in srgb, var(--dt-c) 24%, var(--surface)); color: var(--ink); box-shadow: var(--toy-sm); }
  .dt-ic svg { width: 18px; height: 18px; stroke-width: 2.3; }
  .dt-chips { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
  .dt-chip { display: inline-flex; align-items: center; gap: 5px; height: 26px; padding: 0 10px; border: 2px solid var(--edge); border-radius: 99px; background: var(--surface); color: var(--ink); font: 800 12.5px/1 var(--round); white-space: nowrap; }
  .dt-chip svg { width: 13px; height: 13px; stroke-width: 2.6; }
  .dt-chip.acc { background: color-mix(in srgb, var(--c-logic) 24%, var(--surface)); }
  .dt-chip.hi { background: var(--hi); color: var(--hi-ink); }
  .dt-chip.ok { background: var(--ok-soft); }
  .dt-chip.bad { background: var(--bad-soft); }
  .dt-chip.soft { background: var(--surface-2); color: var(--ink-2); border-color: var(--line-2); }
  .dt-new { display: inline-grid; place-items: center; height: 20px; padding: 0 7px; border: 2px solid var(--edge); border-radius: 99px; background: #BD4378; color: #fff; font: 800 10.5px/1 var(--round); letter-spacing: .03em; text-transform: uppercase; }
  .dt-ava { --dt-c: var(--p-blue); flex: none; width: 46px; height: 46px; display: grid; place-items: center; border: 2px solid var(--edge); border-radius: 50%; background: color-mix(in srgb, var(--dt-c) 32%, var(--surface)); color: var(--ink); font: 900 15px/1 var(--round); box-shadow: var(--toy-sm); }
  .dt-ava.big { width: 64px; height: 64px; font-size: 21px; }
  .dt-ava.sm { width: 32px; height: 32px; font-size: 11.5px; box-shadow: none; }

  /* the case file at the top of the Case tab */
  .dt-hero { padding: 0; gap: 0; grid-template-columns: minmax(0, 1fr) 128px; overflow: hidden; }
  .dt-hero-body { padding: 18px; display: grid; gap: 8px; align-content: center; }
  .dt-hero h2 { font-size: clamp(23px, 5.4vw, 31px); font-weight: 900; line-height: 1.08; }
  .dt-where { color: var(--ink-2); font-size: 14px; font-weight: 600; }
  .dt-hero-art { display: grid; place-items: center; padding: 12px; border-left: 2px solid var(--edge); background: color-mix(in srgb, var(--c-logic) 24%, var(--surface-2)) var(--dots); background-size: 14px 14px; }
  .dt-hero-art .gi { width: 88px; height: 88px; }
  .dt-hero-art svg { width: 100%; height: 100%; }
  @media (max-width: 460px) { .dt-hero { grid-template-columns: minmax(0, 1fr) 84px; } .dt-hero-art .gi { width: 60px; height: 60px; } .dt-hero-body { padding: 14px; } }
  .dt-intro { gap: 10px; }
  .dt-task { grid-template-columns: auto minmax(0, 1fr); align-items: start; background: color-mix(in srgb, var(--hi) 26%, var(--surface)); }
  .dt-task .dt-ic { --dt-c: var(--hi); }
  .dt-task b { font-family: var(--round); font-size: 15.5px; }
  .dt-prog { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
  .dt-prog div { display: grid; gap: 2px; padding: 10px 12px; border: 2px solid var(--edge); border-radius: var(--r-md); background: var(--surface-2); }
  .dt-prog b { font: 900 21px/1.1 var(--round); font-variant-numeric: tabular-nums; }
  .dt-prog span { color: var(--muted); font-size: 12px; font-weight: 700; }
  .dt-btns { display: flex; flex-wrap: wrap; gap: 8px; }
  .dt-btns .btn { flex: 1 1 auto; }
  .dt-hintcard { background: color-mix(in srgb, var(--warn) 12%, var(--surface)); }
  .dt-hintcard .dt-ic { --dt-c: var(--warn); }
  .dt-hintcard ol { margin: 0; padding-left: 20px; display: grid; gap: 6px; line-height: 1.5; }

  /* tabs: the same segmented look as the shell, with an icon per part */
  .dt-tabs { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 3px; padding: 3px; border: 2px solid var(--edge); border-radius: 16px; background: var(--surface-2); box-shadow: var(--toy-sm); }
  .dt-tabs button { all: unset; box-sizing: border-box; position: relative; cursor: pointer; display: grid; justify-items: center; align-content: center; gap: 3px; min-height: 52px; padding: 5px 2px; border-radius: 12px; color: var(--ink-2); font: 800 11.5px/1.1 var(--round); text-align: center; }
  .dt-tabs button svg { width: 19px; height: 19px; stroke-width: 2.3; }
  .dt-tabs button:hover { background: var(--surface); }
  .dt-tabs button[aria-pressed="true"] { background: var(--hi); color: var(--hi-ink); box-shadow: 0 0 0 2px var(--edge); }
  .dt-tabs button:focus-visible { outline: 3px solid var(--c-puzzle); outline-offset: -3px; }
  .dt-tabs .dt-new { position: absolute; top: 1px; left: calc(50% + 6px); }
  @media (min-width: 600px) { .dt-tabs button { grid-auto-flow: column; gap: 7px; min-height: 44px; font-size: 13.5px; } .dt-tabs .dt-new { top: -8px; left: auto; right: 2px; } }

  /* places and people: tiles that open a page */
  .dt-grid { display: grid; gap: 10px; grid-template-columns: repeat(auto-fill, minmax(min(100%, 280px), 1fr)); }
  .dt-tile { all: unset; box-sizing: border-box; cursor: pointer; display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 3px 12px; align-items: center; align-content: start; padding: 12px 14px; border: 2px solid var(--edge); border-radius: var(--r-md); background: var(--surface); box-shadow: var(--toy); transition: transform .12s var(--ease), box-shadow .12s var(--ease); }
  @media (hover: hover) { .dt-tile:hover { transform: translateY(-2px); box-shadow: var(--toy-up); } }
  .dt-tile:active { transform: translateY(3px); box-shadow: none; }
  .dt-tile:focus-visible { outline: 3px solid var(--c-puzzle); outline-offset: 2px; }
  .dt-tile > .dt-ic, .dt-tile > .dt-ava { grid-row: 1 / span 3; align-self: start; }
  .dt-tile b { font: 850 15.5px/1.25 var(--round); color: var(--ink); }
  .dt-tile small { color: var(--muted); font-size: 13px; line-height: 1.4; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .dt-tile .dt-chips { margin-top: 5px; }
  .dt-tile.done { background: var(--surface-2); box-shadow: var(--toy-sm); }
  .dt-sec { display: grid; gap: 10px; }
  .dt-sec > h4 { display: flex; align-items: center; gap: 8px; }

  /* a place or a person */
  .dt-back { justify-self: start; }
  .dt-who { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 14px; align-items: center; }
  .dt-who h3 { font-size: 21px; font-weight: 900; }
  .dt-who .dt-chips { margin-top: 6px; }
  .dt-quote { position: relative; margin: 2px 0 0; padding: 10px 14px; border: 2px solid var(--edge); border-radius: 14px; background: var(--surface-2); font-style: italic; color: var(--ink-2); }
  .dt-quote::before { content: ""; position: absolute; top: -9px; left: 22px; width: 14px; height: 14px; background: var(--surface-2); border-left: 2px solid var(--edge); border-top: 2px solid var(--edge); transform: rotate(45deg); }

  /* conversation: your questions right, the answers left */
  .dt-thread { display: grid; gap: 10px; }
  .dt-q { justify-self: end; max-width: 86%; padding: 8px 12px; border: 2px solid var(--edge); border-radius: 15px 15px 4px 15px; background: color-mix(in srgb, var(--hi) 38%, var(--surface)); font-weight: 700; font-size: 14px; line-height: 1.4; }
  .dt-a { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 8px; align-items: end; max-width: 94%; }
  .dt-a > .dt-ic { width: 32px; height: 32px; box-shadow: none; }
  .dt-a > .dt-ic svg { width: 16px; height: 16px; }
  .dt-bubble { display: grid; gap: 8px; padding: 10px 13px; border: 2px solid var(--edge); border-radius: 15px 15px 15px 4px; background: var(--surface-2); font-size: 14.5px; line-height: 1.55; }
  .dt-a.last .dt-bubble { box-shadow: 0 0 0 3px color-mix(in srgb, var(--c-logic) 40%, transparent); }
  .dt-gain { display: flex; flex-wrap: wrap; gap: 5px; }
  .dt-gain .dt-chip { height: auto; min-height: 24px; padding: 3px 9px; white-space: normal; line-height: 1.25; border-width: 1.5px; }

  /* things to do: each costs time on the case clock */
  .dt-acts { display: grid; gap: 8px; }
  .dt-act { all: unset; box-sizing: border-box; cursor: pointer; display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 10px; align-items: center; padding: 11px 12px 11px 14px; border: 2px solid var(--edge); border-radius: var(--r-md); background: var(--surface); box-shadow: var(--toy-sm); font-size: 14.5px; font-weight: 650; line-height: 1.35; transition: transform .1s, box-shadow .1s, background .15s; }
  .dt-act:hover { transform: translateY(-1px); box-shadow: var(--toy); background: color-mix(in srgb, var(--hi) 14%, var(--surface)); }
  .dt-act:active { transform: translateY(2px); box-shadow: none; }
  .dt-act:focus-visible { outline: 3px solid var(--c-puzzle); outline-offset: 2px; }
  .dt-act[aria-disabled="true"] { opacity: .5; cursor: not-allowed; transform: none; box-shadow: none; background: var(--surface); }
  .dt-cost { display: inline-flex; align-items: center; gap: 4px; height: 24px; padding: 0 8px; border-radius: 99px; background: var(--surface-3); color: var(--ink-2); font: 800 12px/1 var(--round); white-space: nowrap; }
  .dt-cost svg { width: 13px; height: 13px; stroke-width: 2.5; }
  .dt-show { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
  .dt-show .choice { flex: 1 1 220px; min-width: 0; }
  .dt-show .choice-btn { width: 100%; justify-content: space-between; }
  .dt-show .choice-btn > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .dt-empty { padding: 12px 14px; border: 2px dashed var(--line-2); border-radius: var(--r-md); color: var(--muted); font-size: 14px; }

  /* notebook */
  .dt-filter { justify-self: start; max-width: 100%; }
  .dt-clue { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 3px 12px; padding: 12px 14px; border: 2px solid var(--edge); border-radius: var(--r-md); background: var(--surface); box-shadow: var(--toy-sm); }
  .dt-clue > .dt-ic { grid-row: 1 / span 3; width: 32px; height: 32px; box-shadow: none; }
  .dt-clue > .dt-ic svg { width: 16px; height: 16px; }
  .dt-cn { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; font: 850 15px/1.3 var(--round); }
  .dt-clue p { font-size: 14px; color: var(--ink-2); }
  .dt-src { color: var(--muted); font-size: 12px; font-weight: 700; }
  .dt-clue.lie { background: var(--bad-soft); }
  .dt-clue.lie .dt-cn > span:first-child { text-decoration: line-through; text-decoration-thickness: 2px; }
  .dt-notes textarea { width: 100%; min-height: 120px; box-sizing: border-box; padding: 12px; border: 2px solid var(--edge); border-radius: var(--r-md); background: var(--surface-2); color: var(--ink); font: inherit; font-size: 14.5px; line-height: 1.5; resize: vertical; }
  .dt-notes textarea:focus { outline: none; box-shadow: 0 0 0 4px var(--accent-soft); }

  /* accusation */
  .dt-warn { grid-template-columns: auto minmax(0, 1fr); align-items: start; background: var(--bad-soft); }
  .dt-warn .dt-ic { --dt-c: var(--bad); }
  .dt-step { margin: 0; min-inline-size: 0; }
  .dt-step legend { float: left; width: 100%; display: flex; align-items: center; gap: 10px; padding: 0; font: 850 17px/1.25 var(--round); }
  .dt-step legend + * { clear: both; }
  .dt-num { flex: none; width: 30px; height: 30px; display: grid; place-items: center; border: 2px solid var(--edge); border-radius: 50%; background: var(--surface-2); font: 900 14px/1 var(--round); }
  .dt-num svg { width: 15px; height: 15px; stroke-width: 3; }
  .dt-step.ok .dt-num { background: var(--hi); color: var(--hi-ink); }
  .dt-step legend small { margin-left: auto; color: var(--muted); font: 700 12.5px/1 var(--font); }
  .dt-picks { display: grid; gap: 8px; }
  .dt-picks.cols { grid-template-columns: repeat(auto-fill, minmax(min(100%, 220px), 1fr)); }
  .dt-pick { position: relative; display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 10px; align-items: center; padding: 10px 12px; border: 2px solid var(--edge); border-radius: var(--r-md); background: var(--surface); box-shadow: var(--toy-sm); cursor: pointer; font-size: 14.5px; line-height: 1.4; transition: background .15s, transform .1s, box-shadow .1s; }
  .dt-pick:active { transform: translateY(2px); box-shadow: none; }
  .dt-pick input { position: absolute; opacity: 0; width: 1px; height: 1px; margin: 0; pointer-events: none; }
  .dt-pick:has(input:checked) { background: color-mix(in srgb, var(--hi) 42%, var(--surface)); }
  .dt-pick:has(input:focus-visible) { outline: 3px solid var(--c-puzzle); outline-offset: 2px; }
  .dt-pick.off { opacity: .45; }
  .dt-pick small { display: block; color: var(--muted); font-size: 12.5px; }
  .dt-pick .dt-ava { width: 36px; height: 36px; font-size: 13px; box-shadow: none; }
  .dt-box { flex: none; width: 22px; height: 22px; display: grid; place-items: center; border: 2px solid var(--edge); border-radius: 7px; background: var(--surface); color: transparent; }
  .dt-box.round { border-radius: 50%; }
  .dt-box svg { width: 14px; height: 14px; stroke-width: 3.2; }
  .dt-pick input:checked ~ .dt-box { background: var(--edge); color: var(--surface); }
  .dt-pick .dt-pickmain { display: flex; align-items: center; gap: 10px; min-width: 0; }
  .dt-confirm { background: var(--bad-soft); }
  .dt-submit { width: 100%; }
  .dt-submit[aria-disabled="true"] { filter: saturate(.4); opacity: .75; }

  /* the reveal */
  .dt-verdict { justify-items: center; text-align: center; gap: 10px; padding: 22px 16px; background: color-mix(in srgb, var(--ok) 16%, var(--surface)); }
  .dt-verdict.no { background: color-mix(in srgb, var(--bad) 14%, var(--surface)); }
  .dt-verdict h2 { font-size: clamp(22px, 5vw, 28px); font-weight: 900; line-height: 1.15; }
  .dt-score { font: 900 60px/1 var(--round); letter-spacing: -.03em; font-variant-numeric: tabular-nums; }
  .dt-score small { font-size: 20px; color: var(--muted); font-weight: 800; letter-spacing: 0; }
  .dt-stars { display: flex; gap: 6px; }
  .dt-stars svg { width: 32px; height: 32px; color: var(--line-2); }
  .dt-stars .on { color: var(--hi); filter: drop-shadow(0 2px 0 var(--edge)); }
  .dt-rows { display: grid; gap: 0; }
  .dt-row { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 10px; align-items: center; padding: 9px 0; border-bottom: 2px dashed var(--line); font-size: 14.5px; }
  .dt-row:last-child { border-bottom: 0; }
  .dt-row .pts { font: 850 15px/1 var(--round); font-variant-numeric: tabular-nums; white-space: nowrap; }
  .dt-row.total { border-top: 2px solid var(--edge); border-bottom: 0; margin-top: 4px; padding-top: 12px; font-weight: 800; }
  .dt-mark { flex: none; width: 24px; height: 24px; display: grid; place-items: center; border: 2px solid var(--edge); border-radius: 50%; }
  .dt-mark svg { width: 13px; height: 13px; stroke-width: 3.2; }
  .dt-mark.ok { background: var(--ok-soft); color: var(--ok); }
  .dt-mark.no { background: var(--bad-soft); color: var(--bad); }
  .dt-mark.na { border-color: transparent; }
  .dt-truth dl { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 6px 12px; margin: 0; font-size: 14.5px; }
  .dt-truth dt { font-weight: 800; font-family: var(--round); }
  .dt-truth dd { margin: 0; }
  .dt-time { position: relative; display: grid; gap: 12px; margin: 0; padding: 0 0 0 22px; list-style: none; }
  .dt-time::before { content: ""; position: absolute; left: 6px; top: 6px; bottom: 6px; width: 2px; background: var(--line-2); }
  .dt-time li { position: relative; display: grid; gap: 2px; font-size: 14.5px; line-height: 1.5; }
  .dt-time li::before { content: ""; position: absolute; left: -22px; top: 4px; width: 10px; height: 10px; border: 2px solid var(--edge); border-radius: 50%; background: var(--hi); }
  .dt-time b { font: 850 13px/1.2 var(--round); font-variant-numeric: tabular-nums; color: var(--ink-2); }
  .dt-why { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; }
  .dt-why li { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 10px; align-items: start; font-size: 14.5px; line-height: 1.5; }
  .dt-next { background: color-mix(in srgb, var(--c-logic) 14%, var(--surface)); }
  `;

  const TUNE = [
    { key: 'time', name: T('Time available', 'Beschikbare tijd'), desc: T('How many actions fit on the case clock.', 'Hoeveel acties er op de klok van de zaak passen.'), min: 0.5, max: 2, step: 0.25, def: 1, restart: true, fmt: pct },
    { key: 'hintcost', name: T('Points per hint', 'Punten per hint'), min: 0, max: 10, step: 1, def: 5 },
  ];
  /* an icon per place (by id; others get the magnifier) and a colour per tile */
  const PLACE_IC = { workshop: 'pencil', kitchen: 'flame', pieterroom: 'home', adriaanroom: 'home', cafe: 'users', gallery: 'image', studio: 'pencil', office: 'mail', corridor: 'arrowR', pub: 'users', home: 'home', beach: 'sun', light: 'bulb', cottage: 'home', harbour: 'flag', dunes: 'globe' };
  const TINTS = ['var(--p-orange)', 'var(--p-teal)', 'var(--p-blue)', 'var(--p-green)', 'var(--p-pink)', 'var(--p-purple)'];
  const AVA = ['var(--p-red)', 'var(--p-blue)', 'var(--p-green)', 'var(--p-orange)', 'var(--p-purple)', 'var(--p-teal)', 'var(--p-pink)'];
  const initials = (name) => name.replace(/^(Dr|Mrs|Mr|Baron)\.? /, '').split(/\s+/).filter((w) => /^[A-ZÀ-Þ]/.test(w)).slice(0, 2).map((w) => w[0]).join('');

  App.register({
    id: 'detective',
    by: 'IAMichan', added: '2026-12-13',
    name: T('Detective', 'Detective'),
    cat: 'logic',
    badge: T('New', 'Nieuw'),
    desc: T('Question suspects, catch their lies and unmask the culprit in hand-written mystery cases.', 'Verhoor verdachten, betrap ze op leugens en ontmasker de dader in uitgeschreven misdaadzaken.'),
    tags: 'detective mystery murder moord misdaad verhoor case zaak whodunit speurder cluedo',
    icon: '<path d="M4 8.5c0-1.4 3.6-2.5 8-2.5s8 1.1 8 2.5"/><path d="M6.5 8.2 8 4h8l1.5 4.2"/><circle cx="8.5" cy="14" r="2.6"/><circle cx="15.5" cy="14" r="2.6"/><path d="M11.1 14h1.8M6 19.5c1.6-1 3.6-1.5 6-1.5s4.4.5 6 1.5"/>',
    score: { unit: 'points', better: 'max' },
    duel: false,
    hints: { max: 3, cost: T('Costs points', 'Kost punten') },
    surprise: true,
    help: T(`<p>You are the detective. Each case is a hand-written mystery with one fixed solution: the culprit, the motive and the method never change, and every clue fits.</p>
      <h3>How to investigate</h3><ul>
      <li><b>Places</b>: search the scene and other rooms. Every search costs time.</li>
      <li><b>People</b>: question suspects and witnesses, and <b>show them evidence</b> from your notebook. The right piece of evidence can break a lie or open up a new line.</li>
      <li><b>Notes</b>: every clue you find, split into facts, statements and exposed lies. Statements can be lies until proven otherwise. There is room for your own theories.</li>
      <li>The <b>clock</b> runs with every new action. When time is up you can only accuse.</li></ul>
      <h3>Solving the case</h3>
      <p>Under <b>Accuse</b> you name the culprit, the motive, the method and up to three pieces of evidence. You get one chance. Then the case tells you what really happened and scores your work out of 100: culprit 40, motive 20, method 20, evidence 20, minus points for hints and for taking much longer than needed.</p>
      <p>Hints only nudge you in a direction, and they cost points. Every case is also a level.</p>`,
    `<p>Jij bent de detective. Elke zaak is een uitgeschreven mysterie met één vaste oplossing: de dader, het motief en de werkwijze veranderen nooit, en elke aanwijzing past.</p>
      <h3>Zo onderzoek je</h3><ul>
      <li><b>Plekken</b>: doorzoek de plaats delict en andere ruimtes. Elk onderzoek kost tijd.</li>
      <li><b>Mensen</b>: verhoor verdachten en getuigen, en <b>toon ze bewijs</b> uit je notitieboek. Het juiste bewijsstuk kan een leugen breken of een nieuw spoor openen.</li>
      <li><b>Notities</b>: alle aanwijzingen die je vindt, verdeeld in feiten, verklaringen en ontmaskerde leugens. Een verklaring kan een leugen zijn tot het tegendeel bewezen is. Er is ruimte voor je eigen vermoedens.</li>
      <li>De <b>klok</b> loopt door bij elke nieuwe actie. Is de tijd op, dan kun je alleen nog beschuldigen.</li></ul>
      <h3>De zaak oplossen</h3>
      <p>Bij <b>Beschuldig</b> noem je de dader, het motief, de werkwijze en maximaal drie bewijsstukken. Je hebt één kans. Daarna vertelt de zaak wat er echt gebeurde en krijg je een score op 100: dader 40, motief 20, werkwijze 20, bewijs 20, min punten voor hints en voor veel meer tijd dan nodig.</p>
      <p>Hints geven alleen een duwtje in de goede richting en kosten punten. Elke zaak is ook een level.</p>`),
    controls: [
      { keys: 'Tab', do: T('Move between buttons', 'Ga naar de volgende knop') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Tap a place, person or question', 'Tik op een plek, persoon of vraag'), do: T('Search, ask or choose', 'Onderzoek, vraag of kies') },
      { keys: '1-5', touch: T('Tap the tabs at the top', 'Tik op de tabs bovenaan'), do: T('Case, Places, People, Notes, Accuse', 'Zaak, Plekken, Mensen, Notities, Beschuldig') },
    ],
    bestLabel: (rec) => { const v = rec.get('stat:solvedN', 0); return v ? T(`${v} of ${CASES.length} solved`, `${v} van ${CASES.length} opgelost`) : null; },
    levels: {
      count: CASES.length,
      endless: false, // hand-written cases: no endless ones
      worlds: [[T('Case files', 'Dossiers'), 1]],
      get: (n) => ({
        options: { case: CASES[Math.max(0, Math.min(CASES.length - 1, n - 1))].id },
        goal: T('Unmask the culprit', 'Ontmasker de dader'),
        pass: (res) => !!res.win,
        stars: [50, 75, 90],
        starsText: T('Stars: 3★ 90 points or more · 2★ 75 or more', 'Sterren: 3★ vanaf 90 punten · 2★ vanaf 75'),
      }),
    },
    achievements: [
      { id: 'first', name: T('Case Closed', 'Zaak gesloten'), desc: T('Unmask your first culprit.', 'Ontmasker je eerste dader.'), icon: 'check', test: (e) => !!e.win },
      { id: 'clean', name: T('By the Book', 'Volgens het boekje'), desc: T('Solve a case without a single hint.', 'Los een zaak op zonder één hint.'), icon: 'medal', test: (e) => !!e.win && !(e.hints > 0) },
      { id: 'liars', name: T('Lie Detector', 'Leugendetector'), desc: T('Expose 3 lies in one case.', 'Ontmasker 3 leugens in één zaak.'), icon: 'bolt', test: (e) => !!(e.data && e.data.lies >= 3) },
      { id: 'perfect', name: T('Watertight', 'Waterdicht'), desc: T('Score 100 points on a case.', 'Haal 100 punten bij een zaak.'), icon: 'starFill', test: (e) => !!e.win && e.score >= 100 },
      { id: 'all', name: T('The Whole Archive', 'Het hele archief'), desc: T('Solve every case in the files.', 'Los alle zaken in het archief op.'), icon: 'crown', test: (e) => !!(e.data && e.data.solvedAll) },
    ],
    css,
    tune: TUNE,

    mount(root, ctx) {
      const { h, icon } = ctx;
      const lvl = ctx.mode === 'level';
      const hintCost = () => ctx.tune('hintcost');
      // the case: fixed in a level; in free play the one chosen above the case (the first unsolved one at the start)
      const firstOpen = (CASES.find((c) => !ctx.stat('solved:' + c.id, 0)) || CASES[0]).id;
      const C = BY_ID[lvl ? ctx.option('case', CASES[0].id) : ctx.setting('case', firstOpen)] || CASES[0];
      const budget = Math.max(8, Math.round(C.budget * ctx.tune('time')));
      // progress is kept per case, so switching cases never throws an investigation away
      const saved = ctx.load();
      const files = saved && saved.cases && typeof saved.cases === 'object' ? saved.cases : {};
      const blank = () => ({ c: C.id, found: C.begin.slice(), fresh: [], done: {}, lies: [], log: [], used: 0, hints: 0, hintLog: [], notes: '' });
      const old = files[C.id];
      const st = old && !old.result && Array.isArray(old.found) ? Object.assign(blank(), old) : blank();
      let view = { tab: 'case' };

      const live = h('div', { class: 'dt-sr', 'aria-live': 'polite' });
      const box = h('div', { class: 'dt' });
      const say = (text) => { live.textContent = ''; ctx.timeout(() => { live.textContent = text; }, 30); };
      const bar = ctx.bar([
        { key: 'time', label: T('Clock', 'Klok'), value: clockOf(C.start) },
        { key: 'left', label: T('Actions left', 'Acties over'), value: budget },
        { key: 'clues', label: T('Clues', 'Sporen'), value: C.begin.length },
      ]);
      const caseRow = lvl ? null : h('div', { class: 'g-row' }, ctx.choice(CASES.map((c, i) => [c.id, (i + 1) + '. ' + L(c.title) + (ctx.stat('solved:' + c.id, 0) ? ' ✓' : '')]), C.id, (v) => { ctx.setSetting('case', v); ctx.restart(); }, T('Case', 'Zaak')));
      const main = h('div', { class: 'dt-stack' });
      box.append(bar, caseRow || '', main);
      root.append(box, live);

      ctx.onHint(giveHint);
      ctx.canHint(true);
      ctx.on(document, 'keydown', (e) => {
        if (st.result || e.ctrlKey || e.metaKey || e.altKey) return;
        const tag = (e.target && e.target.tagName) || '';
        if (/INPUT|TEXTAREA|SELECT/.test(tag) || document.querySelector('.modal-bg, .choice-menu')) return;
        const i = '12345'.indexOf(e.key);
        if (i < 0) return;
        e.preventDefault();
        go({ tab: TABS[i][0] });
      });

      /* ---------- state ---------- */
      const found = (id) => st.found.includes(id);
      const has = (needs) => !needs || needs.every(found);
      const timeLeft = () => Math.max(0, budget - st.used);
      const nameOf = (pid) => { const p = C.people.find((x) => x.id === pid); return p ? p.name : ''; };
      const spotKey = (p, s) => 'spot:' + p.id + ':' + s.id;
      const askKey = (p, a) => 'ask:' + p.id + ':' + a.id;
      function save() {
        if (st.result) delete files[C.id]; else files[C.id] = st;
        ctx.save({ cases: files });
      }

      /* ---------- doing things ---------- */
      /** Do an action once: the first time costs time and gives its clues; later it only shows the result again. */
      function act(key, res, log) {
        if (!st.done[key]) {
          if (timeLeft() <= 0) { ctx.toast(T('Time is up. You can only make your accusation now.', 'De tijd is op. Je kunt alleen nog beschuldigen.')); ctx.sfx.bad(); return; }
          st.done[key] = 1;
          st.used++;
          st.log.push(log);
          const news = (res.gives || []).filter((id) => !found(id));
          news.forEach((id) => { st.found.push(id); st.fresh.push(id); });
          const exposed = (res.exposes || []).filter((id) => !st.lies.includes(id));
          st.lies.push(...exposed);
          if (exposed.some(found)) { ctx.sfx.good(); ctx.vibrate(30); ctx.toast(T('Lie exposed!', 'Leugen ontmaskerd!')); }
          else if (news.length) { ctx.sfx.tap(); ctx.toast(news.length === 1 ? T('New clue: ', 'Nieuwe aanwijzing: ') + L(C.clues[news[0]].n) : T(`${news.length} new clues`, `${news.length} nieuwe aanwijzingen`)); }
          else ctx.sfx.tap();
          if (timeLeft() === 0) ctx.toast(T('Time is up. Make your accusation.', 'De tijd is op. Doe je beschuldiging.'));
          save();
        }
        view.last = key;
        draw();
        say(L(res.a));
        const el = box.querySelector('.dt-a.last');
        if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest', behavior: App.reducedMotion() ? 'auto' : 'smooth' });
      }

      function giveHint() {
        if (st.result || st.hints >= 3) return false;
        const hint = C.hints.find((x) => !x.until || !found(x.until));
        if (!hint) return false;
        st.hints++;
        st.hintLog.push(C.hints.indexOf(hint));
        save();
        ctx.toast(L(hint.h));
        draw();
        say(L(hint.h));
        return true;
      }

      const TABS = [
        ['case', T('Case', 'Zaak'), 'flag'],
        ['places', T('Places', 'Plekken'), 'search'],
        ['people', T('People', 'Mensen'), 'users'],
        ['notes', T('Notes', 'Notities'), 'pencil'],
        ['accuse', T('Accuse', 'Beschuldig'), 'swords'],
      ];
      function go(v) {
        view = v;
        draw();
        const f = main.querySelector('[data-focus]');
        if (f) f.focus({ preventScroll: true });
        const top = box.querySelector('.dt-tabs');
        if (top && top.getBoundingClientRect().top < 0) top.scrollIntoView({ block: 'start', behavior: App.reducedMotion() ? 'auto' : 'smooth' });
      }

      /* ---------- small pieces ---------- */
      const chip = (cls, ...kids) => h('span', { class: 'dt-chip ' + (cls || '') }, ...kids);
      const tileIcon = (name, color) => h('span', { class: 'dt-ic', style: color ? { '--dt-c': color } : null, 'aria-hidden': 'true' }, icon(name));
      const heading = (text, ic, color) => h('div', { class: 'dt-card-h' }, ic ? tileIcon(ic, color) : null, h('h3', { tabindex: '-1', 'data-focus': '' }, text));
      function avatar(p, size) {
        const i = C.people.indexOf(p);
        return h('span', { class: 'dt-ava' + (size ? ' ' + size : ''), style: { '--dt-c': AVA[i % AVA.length] }, 'aria-hidden': 'true' }, initials(p.name));
      }
      const back = (label, tab) => ctx.btn(label, () => go({ tab }), 'sm ghost dt-back', 'back');

      /* ---------- drawing ---------- */
      function draw() {
        bar.set('time', clockOf(C.start + st.used * C.step));
        bar.set('left', timeLeft());
        bar.set('clues', st.found.length);
        if (st.result) { main.replaceChildren(h('div', { class: 'dt-stack' }, reveal())); return; }
        const fresh = st.fresh.length;
        const tabs = h('nav', { class: 'dt-tabs', 'aria-label': T('Parts of the case', 'Onderdelen van de zaak') }, TABS.map(([id, label, ic], i) =>
          h('button', { type: 'button', 'aria-pressed': String(view.tab === id), title: label + ' (' + (i + 1) + ')', onclick: () => go({ tab: id }) },
            icon(ic), h('span', null, label),
            id === 'notes' && fresh ? h('span', { class: 'dt-new', 'aria-label': T(`${fresh} new`, `${fresh} nieuw`) }, '+' + fresh) : null)));
        let panel;
        if (view.tab === 'places') panel = view.place ? placePanel(C.places.find((p) => p.id === view.place)) : placesPanel();
        else if (view.tab === 'people') panel = view.person ? personPanel(C.people.find((p) => p.id === view.person)) : peoplePanel();
        else if (view.tab === 'notes') panel = notesPanel();
        else if (view.tab === 'accuse') panel = accusePanel();
        else panel = casePanel();
        main.replaceChildren(tabs, h('div', { class: 'dt-stack dt-panel' }, panel));
        if (view.tab === 'notes' && st.fresh.length) { st.fresh = []; save(); }
      }

      function outBanner() {
        return timeLeft() > 0 ? null : h('section', { class: 'dt-card dt-warn', role: 'note' },
          tileIcon('clock'),
          h('div', { class: 'dt-stack' },
            h('p', null, h('b', null, T('Time is up. ', 'De tijd is op. ')), T('Nobody will answer any more questions. Make your accusation.', 'Niemand beantwoordt nog vragen. Doe je beschuldiging.')),
            h('div', null, ctx.btn(T('Accuse', 'Beschuldig'), () => go({ tab: 'accuse' }), 'primary', 'swords'))));
      }

      function casePanel() {
        const art = App.GAME_ART && App.GAME_ART.detective;
        const hints = st.hintLog.map((i) => C.hints[i]).filter(Boolean);
        const placesDone = C.places.filter((p) => p.spots.some((s) => st.done[spotKey(p, s)])).length;
        const talked = C.people.filter((p) => st.log.some((x) => x.p === p.id)).length;
        const lies = st.lies.filter(found).length;
        return [
          outBanner(),
          h('section', { class: 'dt-card dt-hero' },
            h('div', { class: 'dt-hero-body' },
              h('div', { class: 'dt-chips' },
                chip('acc', lvl ? 'Level ' + ctx.session.level : T(`Case ${CASES.indexOf(C) + 1}`, `Zaak ${CASES.indexOf(C) + 1}`)),
                chip('', KIND[C.kind]), chip('soft', DIFF[C.diff])),
              h('h2', { tabindex: '-1', 'data-focus': '' }, L(C.title)),
              h('div', { class: 'dt-where' }, L(C.where))),
            h('div', { class: 'dt-hero-art', 'aria-hidden': 'true' }, art ? h('div', { class: 'gi art' }, App.svg(art, null, '0 0 48 48')) : icon('search'))),
          h('section', { class: 'dt-card dt-intro' }, C.intro.map((p) => h('p', null, L(p)))),
          h('section', { class: 'dt-card dt-task' }, tileIcon('flag'), h('div', { class: 'dt-stack' }, h('h4', null, T('Your task', 'Je opdracht')), h('b', null, L(C.task)))),
          hints.length ? h('section', { class: 'dt-card dt-hintcard' }, heading(T('Your hints', 'Je hints'), 'bulb'), h('ol', null, hints.map((x) => h('li', null, L(x.h))))) : null,
          h('section', { class: 'dt-card' },
            heading(T('Investigation', 'Onderzoek'), 'chart'),
            h('div', { class: 'dt-prog' },
              h('div', null, h('b', null, placesDone + '/' + C.places.length), h('span', null, T('places searched', 'plekken doorzocht'))),
              h('div', null, h('b', null, talked + '/' + C.people.length), h('span', null, T('people heard', 'mensen gehoord'))),
              h('div', null, h('b', null, String(lies)), h('span', null, T(lies === 1 ? 'lie exposed' : 'lies exposed', lies === 1 ? 'leugen ontmaskerd' : 'leugens ontmaskerd')))),
            h('p', { class: 'dt-muted' }, T(`Every new search, question or piece of evidence costs ${C.step} minutes. You have ${budget} actions; a sharp detective needs about ${C.par}.`, `Elk nieuw onderzoek, elke vraag en elk getoond bewijsstuk kost ${C.step} minuten. Je hebt ${budget} acties; een scherpe speurder heeft er ongeveer ${C.par} nodig.`)),
            h('div', { class: 'dt-btns' },
              ctx.btn(T('Search the places', 'Doorzoek de plekken'), () => go({ tab: 'places' }), 'primary', 'search'),
              ctx.btn(T('Talk to people', 'Praat met mensen'), () => go({ tab: 'people' }), '', 'users'))),
        ];
      }

      function placesPanel() {
        return [outBanner(), h('h3', { class: 'dt-sr', tabindex: '-1', 'data-focus': '' }, T('Places', 'Plekken')),
          h('div', { class: 'dt-grid' }, C.places.map((p, i) => {
            const open = p.spots.filter((s) => has(s.needs) && !st.done[spotKey(p, s)]).length;
            const done = p.spots.filter((s) => st.done[spotKey(p, s)]).length;
            return h('button', { type: 'button', class: 'dt-tile' + (!open && done ? ' done' : ''), onclick: () => go({ tab: 'places', place: p.id }) },
              tileIcon(PLACE_IC[p.id] || 'search', TINTS[i % TINTS.length]),
              h('b', null, L(p.name)), h('small', null, L(p.about)),
              h('span', { class: 'dt-chips' },
                open ? chip('hi', T(`${open} to search`, `${open} te onderzoeken`)) : done ? chip('ok', icon('check'), T('Searched', 'Doorzocht')) : chip('soft', T('Nothing yet', 'Nog niets')),
                done && open ? chip('soft', icon('check'), String(done)) : null));
          }))];
      }

      function placePanel(p) {
        const i = C.places.indexOf(p);
        const done = p.spots.filter((s) => st.done[spotKey(p, s)]);
        const open = p.spots.filter((s) => has(s.needs) && !st.done[spotKey(p, s)]);
        return [
          back(T('All places', 'Alle plekken'), 'places'),
          outBanner(),
          h('section', { class: 'dt-card' },
            h('div', { class: 'dt-who' }, tileIcon(PLACE_IC[p.id] || 'search', TINTS[i % TINTS.length]),
              h('div', null, h('h3', { tabindex: '-1', 'data-focus': '' }, L(p.name)), h('div', { class: 'dt-muted' }, L(p.about)))),
            done.length ? h('div', { class: 'dt-thread' }, done.map((s) => exchange(spotKey(p, s), L(s.q), s, tileIcon('search')))) : null),
          h('section', { class: 'dt-card' },
            h('h4', null, T('Search', 'Onderzoek')),
            open.length ? h('div', { class: 'dt-acts' }, open.map((s) => action(L(s.q), () => act(spotKey(p, s), s, { t: 'spot', p: p.id, s: s.id })))) :
              h('div', { class: 'dt-empty' }, T('Nothing more to search here for now. New clues may open up more.', 'Hier valt voorlopig niets meer te onderzoeken. Nieuwe aanwijzingen kunnen meer openen.'))),
        ];
      }

      function action(label, fn) {
        const out = timeLeft() <= 0;
        return h('button', { type: 'button', class: 'dt-act', 'aria-disabled': String(out), onclick: () => (out ? ctx.toast(T('Time is up.', 'De tijd is op.')) : fn()) },
          h('span', null, label), h('span', { class: 'dt-cost' }, icon('clock'), '+' + C.step + ' min'));
      }

      /** One question (or search) with its answer, and the clues it gave. */
      function exchange(key, q, res, who) {
        const got = (res.gives || []).filter(found);
        const lies = (res.exposes || []).filter((id) => found(id) && st.lies.includes(id));
        return [
          h('div', { class: 'dt-q' }, q),
          h('div', { class: 'dt-a' + (view.last === key ? ' last' : '') }, who,
            h('div', { class: 'dt-bubble' },
              h('div', null, L(res.a)),
              got.length || lies.length ? h('div', { class: 'dt-gain' },
                got.map((id) => chip('ok', icon('plus'), L(C.clues[id].n))),
                lies.map((id) => chip('bad', icon('x'), T('Lie: ', 'Leugen: ') + L(C.clues[id].n)))) : null)),
        ];
      }

      function peoplePanel() {
        const group = (title, list) => list.length ? h('section', { class: 'dt-sec' }, h('h4', null, title + ' · ' + list.length),
          h('div', { class: 'dt-grid' }, list.map((p) => {
            const open = p.ask.filter((a) => has(a.needs) && !st.done[askKey(p, a)]).length;
            const heard = st.log.some((x) => x.p === p.id);
            return h('button', { type: 'button', class: 'dt-tile', onclick: () => go({ tab: 'people', person: p.id }) },
              avatar(p), h('b', null, p.name), h('small', null, L(p.role)),
              h('span', { class: 'dt-chips' },
                open ? chip('hi', T(`${open} ${open === 1 ? 'question' : 'questions'}`, `${open} ${open === 1 ? 'vraag' : 'vragen'}`)) : null,
                heard ? chip('soft', icon('check'), T('Heard', 'Gehoord')) : null));
          }))) : null;
        return [outBanner(), h('h3', { class: 'dt-sr', tabindex: '-1', 'data-focus': '' }, T('People', 'Mensen')),
          group(T('Suspects', 'Verdachten'), C.people.filter((p) => p.suspect)),
          group(T('Witnesses', 'Getuigen'), C.people.filter((p) => !p.suspect))];
      }

      function personPanel(p) {
        const asked = st.log.filter((x) => x.p === p.id && (x.t === 'ask' || x.t === 'show'));
        const open = p.ask.filter((a) => has(a.needs) && !st.done[askKey(p, a)]);
        const evidence = st.found.filter((id) => C.clues[id] && C.clues[id].by !== p.id);
        let pick = '';
        const sel = ctx.choice([['', T('Choose a clue…', 'Kies een aanwijzing…')]].concat(evidence.map((id) => [id, L(C.clues[id].n) + (st.done['show:' + p.id + ':' + id] ? ' ✓' : '')])), '', (v) => { pick = v; }, T('Evidence', 'Bewijs'));
        const show = () => {
          if (!pick) { ctx.toast(T('Choose a clue first.', 'Kies eerst een aanwijzing.')); return; }
          act('show:' + p.id + ':' + pick, p.show[pick] || { a: p.deny }, { t: 'show', p: p.id, id: pick });
        };
        return [
          back(T('All people', 'Alle mensen'), 'people'),
          outBanner(),
          h('section', { class: 'dt-card' },
            h('div', { class: 'dt-who' }, avatar(p, 'big'),
              h('div', null, h('h3', { tabindex: '-1', 'data-focus': '' }, p.name), h('div', { class: 'dt-muted' }, L(p.role)),
                h('div', { class: 'dt-chips' }, p.suspect ? chip('bad', T('Suspect', 'Verdachte')) : chip('soft', T('Witness', 'Getuige'))))),
            h('p', null, L(p.about)),
            h('p', { class: 'dt-quote' }, L(p.quote)),
            asked.length ? h('div', { class: 'dt-thread' }, asked.map((x) => {
              if (x.t === 'ask') { const a = p.ask.find((y) => y.id === x.id); return a ? exchange(askKey(p, a), L(a.q), a, avatar(p, 'sm')) : null; }
              return exchange('show:' + p.id + ':' + x.id, T('You show: ', 'Je toont: ') + L(C.clues[x.id].n), p.show[x.id] || { a: p.deny }, avatar(p, 'sm'));
            })) : null),
          h('section', { class: 'dt-card' },
            h('h4', null, T('Ask', 'Vraag')),
            open.length ? h('div', { class: 'dt-acts' }, open.map((a) => action(L(a.q), () => act(askKey(p, a), a, { t: 'ask', p: p.id, id: a.id })))) :
              h('div', { class: 'dt-empty' }, T('No new questions for now. Show some evidence, or find more clues first.', 'Voorlopig geen nieuwe vragen. Toon bewijs, of zoek eerst meer aanwijzingen.')),
            h('h4', null, T('Confront with evidence', 'Confronteer met bewijs')),
            h('div', { class: 'dt-show' }, sel, ctx.btn(T('Show', 'Toon') + ' · +' + C.step + ' min', show, '', 'arrowR'))),
        ];
      }

      function notesPanel() {
        const filter = view.filter || 'all';
        const lieList = st.found.filter((id) => st.lies.includes(id));
        const facts = st.found.filter((id) => C.clues[id].k === 'f' && !st.lies.includes(id));
        const says = st.found.filter((id) => C.clues[id].k === 's' && !st.lies.includes(id));
        const list = { all: st.found, f: facts, s: says, lie: lieList }[filter] || st.found;
        const card = (id) => {
          const c = C.clues[id], lie = st.lies.includes(id);
          return h('div', { class: 'dt-clue' + (lie ? ' lie' : '') },
            lie ? tileIcon('x', 'var(--bad)') : c.by ? tileIcon('user', 'var(--p-blue)') : tileIcon('check', 'var(--p-green)'),
            h('div', { class: 'dt-cn' }, h('span', null, L(c.n)), lie ? chip('bad', T('Lie', 'Leugen')) : null, st.fresh.includes(id) ? h('span', { class: 'dt-new' }, T('New', 'Nieuw')) : null),
            h('p', null, L(c.t)),
            h('div', { class: 'dt-src' }, c.by ? T('Statement by ', 'Verklaring van ') + nameOf(c.by) : T('Fact', 'Feit')));
        };
        const ta = h('textarea', { 'aria-label': T('Your theories', 'Je vermoedens'), placeholder: T('Who is lying? What doesn’t fit? Write it down here.', 'Wie liegt er? Wat klopt er niet? Schrijf het hier op.') }, st.notes || '');
        ta.addEventListener('input', () => { st.notes = ta.value.slice(0, 4000); save(); });
        const seg = ctx.seg([
          ['all', T('All', 'Alles') + ' ' + st.found.length], ['f', T('Facts', 'Feiten') + ' ' + facts.length],
          ['s', T('Statements', 'Verklaringen') + ' ' + says.length], ['lie', T('Lies', 'Leugens') + ' ' + lieList.length],
        ], filter, (v) => { view.filter = v; draw(); });
        seg.classList.add('dt-filter');
        seg.setAttribute('aria-label', T('Show', 'Toon'));
        return [
          h('h3', { class: 'dt-sr', tabindex: '-1', 'data-focus': '' }, T('Notes', 'Notities')),
          seg,
          list.length ? h('div', { class: 'dt-stack' }, list.slice().reverse().map(card)) :
            h('div', { class: 'dt-empty' }, filter === 'lie' ? T('No lies exposed yet. Show people evidence that contradicts them.', 'Nog geen leugens ontmaskerd. Toon mensen bewijs dat hen tegenspreekt.') : T('Nothing here yet.', 'Hier staat nog niets.')),
          h('section', { class: 'dt-card dt-notes' }, heading(T('Your theories', 'Je vermoedens'), 'pencil'), ta),
        ];
      }

      function accusePanel() {
        const acc = view.acc || (view.acc = { who: null, motive: null, method: null, evidence: [] });
        const suspects = C.people.filter((p) => p.suspect);
        const box2 = (round) => h('span', { class: 'dt-box' + (round ? ' round' : ''), 'aria-hidden': 'true' }, icon('check'));
        const radio = (key, value, ...label) => h('label', { class: 'dt-pick' },
          h('input', { type: 'radio', name: 'dt-' + key, value, checked: acc[key] === value, onchange: () => { acc[key] = value; draw(); } }),
          box2(true), h('span', { class: 'dt-pickmain' }, ...label));
        const evOpts = st.found.map((id) => {
          const on = acc.evidence.includes(id), full = !on && acc.evidence.length >= 3;
          return h('label', { class: 'dt-pick' + (full ? ' off' : '') },
            h('input', { type: 'checkbox', checked: on, onchange: (e) => {
              if (e.target.checked) { if (acc.evidence.length >= 3) { e.target.checked = false; ctx.toast(T('Choose at most three pieces of evidence.', 'Kies maximaal drie bewijsstukken.')); return; } acc.evidence.push(id); }
              else acc.evidence = acc.evidence.filter((x) => x !== id);
              draw();
            } }),
            box2(false), h('span', null, L(C.clues[id].n), st.lies.includes(id) ? h('small', null, T('exposed lie', 'ontmaskerde leugen')) : null));
        });
        const ready = acc.who && acc.motive && acc.method && acc.evidence.length > 0;
        const step = (n, done, title, extra, picks, cols) => h('fieldset', { class: 'dt-card dt-step' + (done ? ' ok' : '') },
          h('legend', null, h('span', { class: 'dt-num', 'aria-hidden': 'true' }, done ? icon('check') : String(n)), h('span', null, title), extra ? h('small', null, extra) : null),
          h('div', { class: 'dt-picks' + (cols ? ' cols' : '') }, picks));
        return [
          h('section', { class: 'dt-card dt-warn' }, tileIcon('swords'),
            h('div', { class: 'dt-stack' },
              h('h3', { tabindex: '-1', 'data-focus': '' }, T('Official accusation', 'Officiële beschuldiging')),
              h('p', null, T('You get one chance. Name the culprit, the motive and the method, and pick up to three pieces of evidence that prove it.', 'Je hebt één kans. Noem de dader, het motief en de werkwijze, en kies maximaal drie bewijsstukken die het bewijzen.')))),
          step(1, !!acc.who, T('Who did it?', 'Wie heeft het gedaan?'), null, suspects.map((p) => radio('who', p.id, avatar(p, 'sm'), h('span', null, p.name, h('small', null, L(p.role))))), true),
          step(2, !!acc.motive, T('Why?', 'Waarom?'), null, C.motives.map(([id, t]) => radio('motive', id, h('span', null, L(t))))),
          step(3, !!acc.method, T('How?', 'Hoe?'), null, C.methods.map(([id, t]) => radio('method', id, h('span', null, L(t))))),
          step(4, acc.evidence.length > 0, T('Which evidence proves it?', 'Welk bewijs onderbouwt het?'), acc.evidence.length + '/3', evOpts, true),
          view.confirm && ready ? h('section', { class: 'dt-card dt-confirm', role: 'alertdialog', 'aria-label': T('Confirm the accusation', 'Bevestig de beschuldiging') },
            h('p', null, h('b', null, T(`You accuse ${nameOf(acc.who)}. `, `Je beschuldigt ${nameOf(acc.who)}. `)), T('This cannot be undone. Are you sure?', 'Dit kun je niet terugdraaien. Weet je het zeker?')),
            h('div', { class: 'dt-btns' },
              ctx.btn(T('Yes, accuse', 'Ja, beschuldig'), () => accuse(acc), 'primary', 'check'),
              ctx.btn(T('Not yet', 'Nog niet'), () => { view.confirm = false; draw(); }))) :
            h('button', { type: 'button', class: 'btn primary lg dt-submit', 'aria-disabled': String(!ready), onclick: () => {
              if (!ready) { ctx.toast(T('Choose a culprit, a motive, a method and at least one piece of evidence.', 'Kies een dader, een motief, een werkwijze en minstens één bewijsstuk.')); return; }
              view.confirm = true; draw();
              const y = main.querySelector('.dt-confirm .btn'); if (y) y.focus();
            } }, icon('swords'), T('Make the official accusation', 'Doe de officiële beschuldiging')),
        ];
      }

      function accuse(acc) {
        const r = scoreOf(C, acc, st.used, st.hints, hintCost());
        st.result = { acc: { who: acc.who, motive: acc.motive, method: acc.method, evidence: acc.evidence.slice() }, total: r.total, pts: r.pts, who: r.who };
        save();
        ctx.canHint(false);
        let solvedAll = false;
        if (r.who && !ctx.sandbox) {
          ctx.setStat('solved:' + C.id, 1);
          const n = CASES.filter((c) => ctx.stat('solved:' + c.id, 0)).length;
          ctx.setStat('solvedN', n);
          solvedAll = n === CASES.length;
        }
        ctx.setBest('case:' + C.id, r.total, 'max');
        r.who ? ctx.sfx.win() : ctx.sfx.bad();
        draw();
        window.scrollTo({ top: 0, behavior: App.reducedMotion() ? 'auto' : 'smooth' });
        const nextCase = CASES[CASES.indexOf(C) + 1];
        ctx.finish({
          win: r.who, score: r.total, hints: st.hints,
          title: r.who ? T('Case solved!', 'Zaak opgelost!') : T('Wrong suspect', 'Verkeerde verdachte'),
          text: T(`${r.total} of 100 points`, `${r.total} van de 100 punten`),
          stats: [[T('Actions', 'Acties'), st.used], [T('Clues', 'Aanwijzingen'), st.found.length], [T('Lies exposed', 'Leugens ontmaskerd'), st.lies.filter(found).length]],
          data: { case: C.id, lies: st.lies.filter(found).length, solvedAll },
          finishExtra: (close) => [h('button', { class: 'btn block', onclick: close }, icon('search'), T('Read what really happened', 'Lees wat er echt gebeurde'))],
          again: lvl || !nextCase ? undefined : T('Next case', 'Volgende zaak'),
          onAgain: lvl || !nextCase ? undefined : () => { ctx.setSetting('case', nextCase.id); ctx.restart(); },
        });
      }

      const STARS = [50, 75, 90];
      function reveal() {
        const res = st.result, acc = res.acc, p = res.pts;
        const rating = RATING.find(([min]) => res.total >= min)[1];
        const stars = res.who ? STARS.filter((x) => res.total >= x).length : 0;
        const mark = (ok) => h('span', { class: 'dt-mark ' + (ok ? 'ok' : 'no'), role: 'img', 'aria-label': ok ? T('correct', 'goed') : T('wrong', 'fout') }, icon(ok ? 'check' : 'x'));
        const row = (ok, label, v) => h('div', { class: 'dt-row' }, ok == null ? h('span', { class: 'dt-mark na' }) : mark(ok), h('span', null, label), h('span', { class: 'pts' }, (v > 0 ? '+' : '') + v));
        const culprit = C.people.find((x) => x.id === C.culprit);
        const nextCase = CASES[CASES.indexOf(C) + 1];
        return [
          h('section', { class: 'dt-card dt-verdict' + (res.who ? '' : ' no') },
            h('div', { class: 'dt-chips' }, chip('acc', KIND[C.kind]), chip('', L(C.title))),
            h('h2', { tabindex: '-1' }, res.who ? T(`Case closed: ${culprit.name}`, `Zaak gesloten: ${culprit.name}`) : T(`${nameOf(acc.who)} is innocent`, `${nameOf(acc.who)} is onschuldig`)),
            h('div', { class: 'dt-score' }, String(res.total), h('small', null, ' / 100')),
            h('div', { class: 'dt-stars', role: 'img', 'aria-label': T(`${stars} of 3 stars`, `${stars} van 3 sterren`) }, [0, 1, 2].map((i) => icon('starFill', i < stars ? 'on' : ''))),
            h('p', null, rating)),
          h('section', { class: 'dt-card' },
            heading(T('Your accusation', 'Je beschuldiging'), 'swords'),
            h('div', { class: 'dt-rows' },
              row(res.who, T('Culprit: ', 'Dader: ') + nameOf(acc.who), p.who),
              row(acc.motive === C.motive, T('Motive', 'Motief'), p.motive),
              row(acc.method === C.method, T('Method', 'Werkwijze'), p.method),
              h('div', { class: 'dt-row' }, mark(acc.evidence.some((id) => C.key.includes(id))),
                h('span', null, T('Evidence: ', 'Bewijs: '), acc.evidence.map((id, i) => [i ? ', ' : '', L(C.clues[id].n), C.key.includes(id) ? ' ✓' : ' ✗'])), h('span', { class: 'pts' }, '+' + p.evidence)),
              p.time ? row(null, T(`Time: ${st.used} actions, about ${C.par} needed`, `Tijd: ${st.used} acties, ongeveer ${C.par} nodig`), p.time) : null,
              p.hints ? row(null, T(`Hints: ${st.hints}`, `Hints: ${st.hints}`), p.hints) : null,
              h('div', { class: 'dt-row total' }, h('span', { class: 'dt-mark na' }), h('span', null, T('Total', 'Totaal')), h('span', { class: 'pts' }, res.total + ' / 100')))),
          h('section', { class: 'dt-card dt-truth' },
            heading(T('What really happened', 'Wat er echt gebeurde'), 'search'),
            h('dl', null,
              h('dt', null, T('Culprit', 'Dader')), h('dd', null, culprit.name + ', ' + L(culprit.role)),
              h('dt', null, T('Motive', 'Motief')), h('dd', null, L(C.motives.find((m) => m[0] === C.motive)[1])),
              h('dt', null, T('Method', 'Werkwijze')), h('dd', null, L(C.methods.find((m) => m[0] === C.method)[1]))),
            C.story.map((x) => h('p', null, L(x)))),
          h('section', { class: 'dt-card' },
            heading(T('Timeline', 'Tijdlijn'), 'clock'),
            h('ol', { class: 'dt-time' }, C.timeline.map(([t, x]) => h('li', null, h('b', null, t), h('span', null, L(x)))))),
          h('section', { class: 'dt-card' },
            heading(T('How the clues fit', 'Hoe de aanwijzingen passen'), 'check'),
            h('ul', { class: 'dt-why' }, C.why.map(([id, x]) => h('li', null, mark(found(id)), h('span', null, h('b', null, L(C.clues[id].n) + ': '), L(x))))),
            h('p', { class: 'dt-muted' }, T('Green: found by you. Red: missed.', 'Groen: door jou gevonden. Rood: gemist.'))),
          h('section', { class: 'dt-card dt-next' }, heading(T('Coming up', 'Hierna'), 'arrowR'), h('p', null, L(C.next)),
            lvl ? null : h('div', { class: 'dt-btns' },
              nextCase ? ctx.btn(T('Next case', 'Volgende zaak'), () => { ctx.setSetting('case', nextCase.id); ctx.restart(); }, 'primary', 'arrowR') : null,
              ctx.btn(T('Play this case again', 'Speel deze zaak opnieuw'), () => ctx.restart(), nextCase ? '' : 'primary', 'restart'))),
        ];
      }

      draw();
    },
  });

  /* For tests/detective.spec.mjs: the cases and the scoring. */
  App.detective = { CASES, scoreOf };
})();
