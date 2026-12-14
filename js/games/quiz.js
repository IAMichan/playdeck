(function () {
  const T = App.T;
  const CATS = { A: T('Geography', 'Aardrijkskunde'), G: T('History', 'Geschiedenis'), N: T('Nature', 'Natuur'), S: T('Sport', 'Sport'), M: T('Music', 'Muziek'), F: T('Film & TV', 'Film & tv'), W: T('Science', 'Wetenschap'), T: T('Language', 'Taal'), E: T('Food', 'Eten'), B: T('World Cultures', 'Nederland & België'), L: T('General', 'Algemeen'), K: T('Art & Books', 'Kunst & boeken'), R: T('Space', 'Ruimte'), Z: T('Human Body', 'Lichaam'), V: T('Technology', 'Techniek'), D: T('Animals', 'Dieren') };
  // Per line: category|question|correct answer|wrong|wrong|wrong
  const RAW = `A|Wat is de hoofdstad van Australië?|Canberra|Sydney|Melbourne|Perth
A|Wat is de hoofdstad van Canada?|Ottawa|Toronto|Montreal|Vancouver
A|Wat is de langste rivier van Europa?|Wolga|Donau|Rijn|Loire
A|Welk land heeft de grootste oppervlakte ter wereld?|Rusland|Canada|China|Verenigde Staten
A|Wat is de hoogste berg ter wereld?|Mount Everest|K2|Kilimanjaro|Mont Blanc
A|In welk werelddeel ligt Egypte?|Afrika|Azië|Europa|Oceanië
A|Wat is de hoofdstad van Spanje?|Madrid|Barcelona|Sevilla|Valencia
A|Welke oceaan is de grootste?|Grote Oceaan|Atlantische Oceaan|Indische Oceaan|Noordelijke IJszee
A|Wat is de hoofdstad van Noorwegen?|Oslo|Bergen|Stockholm|Kopenhagen
A|Door welke stad stroomt de Seine?|Parijs|Lyon|Marseille|Bordeaux
A|Wat is de hoofdstad van Japan?|Tokio|Kioto|Osaka|Seoul
A|Welk land heeft de vorm van een laars?|Italië|Griekenland|Spanje|Portugal
A|Wat is de grootste woestijn van Afrika?|Sahara|Kalahari|Namib|Gobi
A|Wat is de hoofdstad van Turkije?|Ankara|Istanboel|Izmir|Antalya
A|Op welk continent ligt de Amazone?|Zuid-Amerika|Afrika|Azië|Noord-Amerika
A|Wat is de hoofdstad van Portugal?|Lissabon|Porto|Faro|Madrid
A|Welke zee ligt tussen Europa en Afrika?|Middellandse Zee|Rode Zee|Zwarte Zee|Kaspische Zee
A|Wat is de hoofdstad van Griekenland?|Athene|Thessaloniki|Sparta|Kreta
A|Welk land ligt tussen Frankrijk en Spanje in de Pyreneeën?|Andorra|Monaco|Liechtenstein|San Marino
A|Wat is de hoofdstad van Ierland?|Dublin|Belfast|Cork|Galway
A|Op welk eiland ligt de vulkaan Etna?|Sicilië|Sardinië|Corsica|Kreta
A|Wat is de hoofdstad van Egypte?|Caïro|Alexandrië|Luxor|Gizeh
A|Welk land heeft de meeste inwoners van Zuid-Amerika?|Brazilië|Argentinië|Colombia|Peru
A|Wat is het kleinste land ter wereld?|Vaticaanstad|Monaco|San Marino|Malta
G|In welk jaar begon de Tweede Wereldoorlog in Europa?|1939|1914|1940|1945
G|In welk jaar viel de Berlijnse Muur?|1989|1991|1985|1979
G|Wie was de eerste mens op de maan?|Neil Armstrong|Buzz Aldrin|Joeri Gagarin|Michael Collins
G|In welk jaar landde de eerste mens op de maan?|1969|1965|1972|1959
G|Welk volk bouwde de piramides van Gizeh?|De oude Egyptenaren|De Romeinen|De Grieken|De Maya's
G|Wie ontdekte in 1492 Amerika voor de Spaanse kroon?|Christoffel Columbus|Vasco da Gama|Ferdinand Magellaan|Abel Tasman
G|In welk jaar eindigde de Tweede Wereldoorlog?|1945|1944|1946|1950
G|Welke Franse keizer verloor de slag bij Waterloo?|Napoleon Bonaparte|Lodewijk XIV|Karel de Grote|Lodewijk XVI
G|In welk land staat de Chinese Muur?|China|Mongolië|Japan|Korea
G|Welk schip zonk in 1912 na een botsing met een ijsberg?|Titanic|Lusitania|Bismarck|Britannic
G|Wie was de eerste president van de Verenigde Staten?|George Washington|Abraham Lincoln|Thomas Jefferson|John Adams
G|In welke stad werd Julius Caesar vermoord?|Rome|Athene|Alexandrië|Napels
G|In welk jaar begon de Eerste Wereldoorlog?|1914|1912|1916|1918
G|Wie schreef het dagboek dat in het Achterhuis in Amsterdam ontstond?|Anne Frank|Etty Hillesum|Corrie ten Boom|Annie M.G. Schmidt
G|Welke beschaving bouwde Machu Picchu?|De Inca's|De Azteken|De Maya's|De Olmeken
G|In welk jaar vond de Franse Revolutie plaats (bestorming van de Bastille)?|1789|1689|1815|1848
G|Wie vond de boekdrukkunst met losse letters uit in Europa?|Johannes Gutenberg|Leonardo da Vinci|Galileo Galilei|Erasmus
G|Welke stad werd in het jaar 79 bedolven door de Vesuvius?|Pompeii|Rome|Florence|Venetië
G|Wie was de eerste mens in de ruimte?|Joeri Gagarin|Neil Armstrong|John Glenn|Valentina Teresjkova
G|Hoe heette de Nederlandse ontdekkingsreiziger naar wie Tasmanië is vernoemd?|Abel Tasman|Willem Barentsz|Michiel de Ruyter|Jan van Riebeeck
G|In welk jaar werd de euro als munt in omloop gebracht?|2002|1999|2000|2004
G|Welke koningin regeerde ruim 63 jaar over het Verenigd Koninkrijk in de 19e eeuw?|Victoria|Elizabeth I|Anne|Mary
G|Welke Romeinse godin is de naamgever van de planeet Venus?|De godin van de liefde|De godin van de oorlog|De godin van de jacht|De godin van de oogst
G|Welke Nederlandse schilder maakte 'De Nachtwacht'?|Rembrandt van Rijn|Johannes Vermeer|Vincent van Gogh|Frans Hals
G|Welk land schonk het Vrijheidsbeeld aan de Verenigde Staten?|Frankrijk|Engeland|Spanje|Nederland
N|Hoeveel poten heeft een spin?|Acht|Zes|Tien|Twaalf
N|Wat is het grootste dier dat ooit heeft geleefd?|Blauwe vinvis|Afrikaanse olifant|Tyrannosaurus|Potvis
N|Hoe heet een jong van een kangoeroe?|Joey|Kalf|Welp|Veulen
N|Welk dier is het snelste landdier?|Jachtluipaard|Leeuw|Antilope|Paard
N|Hoeveel harten heeft een octopus?|Drie|Eén|Twee|Acht
N|Wat eet een panda vooral?|Bamboe|Vis|Bessen|Insecten
N|Welke vogel kan achteruit vliegen?|Kolibrie|Zwaluw|Mus|Valk
N|Hoe heet het proces waarbij planten met zonlicht suiker maken?|Fotosynthese|Verdamping|Bestuiving|Kieming
N|Welk zoogdier kan echt vliegen?|Vleermuis|Vliegende eekhoorn|Vliegende vis|Suikereekhoorn
N|Hoeveel poten heeft een insect?|Zes|Vier|Acht|Tien
N|Wat is een groep wolven?|Roedel|Kudde|Zwerm|School
N|Welk dier heeft de langste nek?|Giraffe|Struisvogel|Kameel|Lama
N|Hoe heet de larve van een kikker?|Kikkervisje|Rups|Made|Pop
N|Welke boom draagt eikels?|Eik|Beuk|Kastanje|Berk
N|Uit welke bloem wordt vanille gewonnen?|Orchidee|Lelie|Roos|Tulp
N|Wat is het grootste orgaan van het menselijk lichaam?|De huid|De lever|De longen|De darmen
N|Hoeveel botten heeft een volwassen mens ongeveer?|206|156|306|256
N|Welk dier legt de grootste eieren?|Struisvogel|Emoe|Krokodil|Pinguïn
N|Wat zijn walvissen?|Zoogdieren|Vissen|Reptielen|Amfibieën
N|Waar slaat een kameel vooral vet in op?|In de bult|In de poten|In de staart|In de nek
N|Welk dier staat bekend als de koning van de jungle?|Leeuw|Tijger|Olifant|Gorilla
N|Hoe heet een mannetjesbij?|Dar|Hommel|Werkster|Koningin
N|Welk seizoen begint op het noordelijk halfrond rond 21 juni?|Zomer|Lente|Herfst|Winter
S|Hoeveel spelers staan er per team op het veld bij voetbal?|Elf|Tien|Twaalf|Negen
S|Om de hoeveel jaar worden de Olympische Zomerspelen gehouden?|Vier jaar|Twee jaar|Drie jaar|Vijf jaar
S|Hoeveel punten is een touchdown waard in American football?|Zes|Drie|Zeven|Twee
S|Welke sport speel je op Wimbledon?|Tennis|Golf|Cricket|Polo
S|Hoe lang is een marathon ongeveer?|42,195 km|40 km|21,1 km|50 km
S|Hoeveel ringen heeft het olympisch symbool?|Vijf|Vier|Zes|Zeven
S|In welke sport kun je een hole-in-one slaan?|Golf|Tennis|Honkbal|Hockey
S|Hoeveel spelers heeft een basketbalteam tegelijk op het veld?|Vijf|Zes|Zeven|Vier
S|Welke kleur heeft de trui van de klassementsleider in de Tour de France?|Geel|Groen|Rood|Wit
S|Hoeveel velden heeft een schaakbord?|64|81|100|49
S|Bij welke sport gebruik je een shuttle?|Badminton|Squash|Tafeltennis|Tennis
S|Hoe heet de Nederlandse sport waarbij je een bal in een mand gooit zonder bord?|Korfbal|Handbal|Netbal|Basketbal
S|In welk land zijn de Olympische Spelen ontstaan?|Griekenland|Italië|Frankrijk|Egypte
S|Hoeveel pinnen staan er bij bowlen klaar?|Tien|Negen|Twaalf|Acht
S|Welk land won het eerste WK voetbal in 1930?|Uruguay|Brazilië|Argentinië|Italië
S|Hoeveel sets moet je bij de mannen op een Grand Slam winnen om een partij te winnen?|Drie|Twee|Vier|Vijf
S|Wat is bij darts de hoogste score met drie pijlen?|180|150|200|120
S|Bij welke sport hoort de term 'love' voor nul punten?|Tennis|Golf|Cricket|Badminton
S|Hoeveel minuten duurt een officiële voetbalwedstrijd zonder blessuretijd?|90|80|100|60
S|In welke sport worden de termen 'strike' en 'homerun' gebruikt?|Honkbal|Cricket|Golf|Rugby
S|Welke vorm heeft een rugbybal?|Ovaal|Rond|Vierkant|Plat
S|Hoeveel spelers telt een volleybalteam op het veld?|Zes|Vijf|Zeven|Acht
S|Welke stad organiseerde in 1928 de Olympische Zomerspelen?|Amsterdam|Antwerpen|Parijs|Londen
M|Hoeveel snaren heeft een standaard gitaar?|Zes|Vier|Vijf|Zeven
M|Welke componist werd doof en schreef toch zijn Negende symfonie?|Ludwig van Beethoven|Wolfgang Amadeus Mozart|Johann Sebastian Bach|Joseph Haydn
M|Hoeveel toetsen heeft een standaard piano?|88|76|96|72
M|Uit welk land komt de band ABBA?|Zweden|Noorwegen|Denemarken|Finland
M|Uit welke stad kwam de band The Beatles?|Liverpool|Londen|Manchester|Birmingham
M|Welk instrument bespeelt een drummer niet?|Viool|Snaredrum|Bekken|Basdrum
M|Welke componist schreef 'Die Zauberflöte'?|Wolfgang Amadeus Mozart|Ludwig van Beethoven|Richard Wagner|Franz Schubert
M|Hoeveel lijnen heeft een notenbalk?|Vijf|Vier|Zes|Zeven
M|Welke zanger werd 'The King of Pop' genoemd?|Michael Jackson|Elvis Presley|Prince|Freddie Mercury
M|Welke zanger werd 'The King' of 'The King of Rock and Roll' genoemd?|Elvis Presley|Chuck Berry|Little Richard|Johnny Cash
M|Welke band had Freddie Mercury als zanger?|Queen|The Rolling Stones|Led Zeppelin|U2
M|Tot welke instrumentfamilie hoort de saxofoon?|Houtblazers|Koperblazers|Strijkers|Slagwerk
M|Wat betekent 'forte' in muziek?|Hard|Zacht|Snel|Langzaam
M|Hoeveel spelers telt een strijkkwartet?|Vier|Drie|Vijf|Zes
M|Welke dans komt oorspronkelijk uit Argentinië?|Tango|Wals|Salsa|Flamenco
M|Welk land won in 1975 het Eurovisiesongfestival met 'Ding-a-dong'?|Nederland|België|Zweden|Ierland
M|Welk instrument heeft pedalen en snaren en wordt bespeeld met de vingers, vaak in een orkest?|Harp|Cello|Contrabas|Gitaar
M|Hoe heet het grootste strijkinstrument in een orkest?|Contrabas|Cello|Altviool|Viool
M|Welke componist schreef 'De vier jaargetijden'?|Antonio Vivaldi|Johann Sebastian Bach|Georg Friedrich Händel|Frédéric Chopin
M|Welke componist uit Polen schreef vooral voor de piano?|Frédéric Chopin|Franz Liszt|Johannes Brahms|Edvard Grieg
M|Welk land won met 'Waterloo' het Eurovisiesongfestival van 1974?|Zweden|Nederland|Engeland|Frankrijk
M|Wat is de naam voor een muziekstuk voor één zanger in een opera?|Aria|Koraal|Ouverture|Finale
M|Hoeveel tellen heeft een hele noot in een 4/4-maat?|Vier|Twee|Drie|Een
F|Welke kleur heeft Shrek?|Groen|Blauw|Geel|Grijs
F|Hoe heet het speelgoedcowboytje in 'Toy Story'?|Woody|Buzz|Andy|Rex
F|In welke film zingt Elsa 'Let It Go'?|Frozen|Tangled|Moana|Brave
F|Hoe heet de leeuwenwelp in 'The Lion King'?|Simba|Nala|Mufasa|Scar
F|Welke tovenaarsschool bezoekt Harry Potter?|Zweinstein|Klammerburcht|Avondrood|Beauxbatons
F|Welke dinosaurus-film van Steven Spielberg verscheen in 1993?|Jurassic Park|King Kong|Godzilla|Land of the Lost
F|Hoe heet de vis die Marlin zoekt in de Pixar-film uit 2003?|Nemo|Dory|Gill|Bruce
F|Welk huisdier heeft Kuifje?|Een hond, Bobbie|Een kat, Minoes|Een papegaai, Rocco|Een paard, Bles
F|Hoe heet de beroemde muis van Walt Disney?|Mickey Mouse|Jerry|Speedy Gonzales|Stuart Little
F|Welke kleur hebben de Smurfen?|Blauw|Groen|Rood|Paars
F|Wie is de grote vijand van Batman met een eeuwige grijns?|De Joker|Lex Luthor|Magneto|Darth Vader
F|Welk personage zegt 'Ik ben je vader' in 'Star Wars'?|Darth Vader|Obi-Wan Kenobi|Yoda|Han Solo
F|Hoe heet de stad waar de Simpsons wonen?|Springfield|Shelbyville|Riverdale|Quahog
F|In welke stripreeks komt Obelix voor?|Asterix|Suske en Wiske|Lucky Luke|Kuifje
F|Welke Nederlandse animatiefiguur is een eendje?|Alfred J. Kwak|Paulus de boskabouter|Bolke de beer|Pluk
F|Welke filmprijs is een gouden beeldje dat in Hollywood wordt uitgereikt?|Oscar|Gouden Kalf|Gouden Palm|Gouden Beer
F|Welke prijs wordt uitgereikt op het Nederlands Film Festival in Utrecht?|Gouden Kalf|Gouden Leeuw|Oscar|Zilveren Beer
F|Hoe heet de sneeuwpop in 'Frozen'?|Olaf|Sven|Kristoff|Hans
F|Welke superheld komt van de planeet Krypton?|Superman|Spider-Man|Batman|Iron Man
F|Hoe heet de vriend van Suske?|Wiske|Lambik|Jerom|Sidonia
F|Wat gebeurt er met Pinokkio als hij liegt?|Zijn neus groeit|Zijn oren groeien|Hij wordt blauw|Hij krimpt
F|In welk sprookje verliest een meisje een glazen muiltje?|Assepoester|Sneeuwwitje|Doornroosje|Roodkapje
F|Hoeveel dwergen wonen er bij Sneeuwwitje?|Zeven|Vijf|Zes|Acht
F|Welk personage woont in een ananas onder de zee?|SpongeBob|Patrick|Octo|Meneer Krabs
W|Wat is het scheikundig symbool van water?|H2O|CO2|O2|NaCl
W|Welke planeet staat het dichtst bij de zon?|Mercurius|Venus|Mars|Aarde
W|Wat is de grootste planeet van ons zonnestelsel?|Jupiter|Saturnus|Neptunus|Uranus
W|Bij hoeveel graden Celsius kookt water op zeeniveau?|100|90|80|120
W|Welke planeet staat bekend als de rode planeet?|Mars|Venus|Jupiter|Mercurius
W|Wat is het scheikundig symbool van goud?|Au|Ag|Go|Gd
W|Hoeveel planeten heeft ons zonnestelsel?|Acht|Negen|Zeven|Tien
W|Welk gas ademen mensen vooral in om te overleven?|Zuurstof|Stikstof|Koolstofdioxide|Helium
W|Wie bedacht de relativiteitstheorie?|Albert Einstein|Isaac Newton|Niels Bohr|Stephen Hawking
W|Wat meet een thermometer?|Temperatuur|Luchtdruk|Windsnelheid|Vochtigheid
W|Bij welke temperatuur bevriest water?|0 °C|−10 °C|4 °C|−4 °C
W|Welke planeet heeft de opvallendste ringen?|Saturnus|Jupiter|Mars|Venus
W|Wat is het scheikundig symbool van ijzer?|Fe|Ir|Ij|Zn
W|Hoe heet de kracht die dingen naar de aarde laat vallen?|Zwaartekracht|Magnetisme|Wrijving|Stuwkracht
W|Hoeveel graden telt een rechte hoek?|90|45|180|60
W|Wat is de natuurkundige eenheid van elektrische stroom?|Ampère|Volt|Watt|Ohm
W|Wat is het snelste in het heelal?|Licht|Geluid|Een raket|Een komeet
W|Hoe heet het dichtstbijzijnde hemellichaam bij de aarde?|De maan|Mars|De zon|Venus
W|Welke wetenschapper ontdekte penicilline?|Alexander Fleming|Louis Pasteur|Marie Curie|Robert Koch
W|Hoeveel zijden heeft een zeshoek?|Zes|Vijf|Zeven|Acht
W|Wat is de wortel van 144?|12|14|11|16
W|Welk deel van de cel bevat het DNA?|De celkern|Het celmembraan|Het cytoplasma|De celwand
W|Welke Nederlandse wetenschapper zag als een van de eersten bacteriën door een zelfgemaakte microscoop?|Antoni van Leeuwenhoek|Christiaan Huygens|Hendrik Lorentz|Herman Boerhaave
W|Hoeveel is 7 maal 8?|56|54|48|64
T|Wat is het meervoud van 'kind'?|Kinderen|Kinds|Kinden|Kinderes
T|Wat is een synoniem van 'snel'?|Vlug|Traag|Groot|Zwaar
T|Wat is het tegenovergestelde van 'oud'?|Jong|Groot|Klein|Wijs
T|Hoe noem je een woord dat van achter naar voren hetzelfde is, zoals 'lepel'?|Palindroom|Anagram|Synoniem|Homoniem
T|Wat is de verleden tijd van 'lopen' (ik)?|Liep|Loopte|Lopte|Gelopen
T|Wat betekent het spreekwoord 'De appel valt niet ver van de boom'?|Kinderen lijken op hun ouders|Fruit is gezond|Wie wacht krijgt|Haast je niet
T|Welk woord is een lidwoord?|De|En|Op|Met
T|Hoeveel letters heeft het Nederlandse alfabet?|26|24|28|25
T|Wat is het verkleinwoord van 'boom'?|Boompje|Boomtje|Boomje|Boometje
T|Wat is de juiste spelling?|Eigenlijk|Eigelijk|Eigenlek|Eigelijks
T|Wat betekent 'met de deur in huis vallen'?|Meteen ter zake komen|Struikelen|Te laat komen|Iets breken
T|Welk woord is een werkwoord?|Fietsen|Fiets|Fietser|Fietspad
T|Hoe noem je woorden met dezelfde betekenis?|Synoniemen|Antoniemen|Homofonen|Anagrammen
T|Wat betekent 'iemand een hart onder de riem steken'?|Iemand moed inspreken|Iemand pijn doen|Iemand verrassen|Iemand vastbinden
T|Welke taal wordt in Suriname officieel gesproken?|Nederlands|Engels|Spaans|Portugees
T|Wat is de verleden tijd van 'zijn' (wij)?|Waren|Zijnden|Waarden|Wassen
T|Hoe heet het teken '?'?|Vraagteken|Uitroepteken|Puntkomma|Dubbele punt
T|Wat betekent 'twee vliegen in één klap slaan'?|Twee dingen tegelijk bereiken|Een wedstrijd winnen|Ruzie maken|Hard werken
T|Wat is het vrouwelijk woord voor 'leeuw'?|Leeuwin|Leeuwes|Leeuwster|Leeuwse
T|In welke taal betekent 'merci' dank je?|Frans|Spaans|Italiaans|Duits
T|Wat betekent het Engelse woord 'butterfly'?|Vlinder|Boter|Vlieg|Bij
T|Welke van deze woorden is een bijvoeglijk naamwoord?|Mooi|Lopen|Huis|Onder
E|Uit welk land komt de pizza oorspronkelijk?|Italië|Griekenland|Frankrijk|Spanje
E|Wat is de hoofdingrediënt van guacamole?|Avocado|Tomaat|Komkommer|Erwten
E|Van welke plant komt chocolade?|Cacaoboom|Koffieplant|Suikerriet|Vanilleplant
E|Uit welk land komt sushi?|Japan|China|Thailand|Korea
E|Wat is tofu gemaakt van?|Sojabonen|Rijst|Melk|Kikkererwten
E|Welke groente wordt gebruikt voor zuurkool?|Witte kool|Spinazie|Andijvie|Bloemkool
E|Van welk graan wordt het meeste brood gebakken?|Tarwe|Rijst|Mais|Gierst
E|Wat is hummus vooral gemaakt van?|Kikkererwten|Linzen|Bonen|Aardappelen
E|Welke kaas heeft grote gaten?|Emmentaler|Brie|Feta|Mozzarella
E|Uit welke stad komt de Wiener Schnitzel van oorsprong (naam)?|Wenen|Berlijn|München|Zürich
E|Welke vrucht is geel en krom?|Banaan|Citroen|Peer|Ananas
E|Wat is het hoofdingrediënt van paella?|Rijst|Pasta|Aardappel|Couscous
E|Welk land staat bekend om croissants en stokbrood?|Frankrijk|Italië|België|Oostenrijk
E|Wat wordt er van druiven gemaakt?|Wijn|Bier|Cider|Sake
E|Waar wordt bier vooral van gemaakt?|Gerst|Rijst|Aardappel|Druiven
E|Welk kruid hoort typisch bij pesto?|Basilicum|Peterselie|Dille|Rozemarijn
E|Wat is een kiwi aan de binnenkant meestal?|Groen|Oranje|Rood|Geel
E|Uit welk land komt de taco?|Mexico|Spanje|Brazilië|Argentinië
E|Wat voor soort voedsel is een cantharel?|Paddenstoel|Vis|Kaas|Groente
E|Welke noot zit in marsepein?|Amandel|Walnoot|Hazelnoot|Pinda
E|Welk vlees zit traditioneel in een Hollandse kroket?|Rundvlees|Kip|Vis|Lam
E|Wat is de hoofdingrediënt van friet?|Aardappel|Maïs|Rijst|Bloem
E|Wat is een pinda eigenlijk?|Een peulvrucht|Een noot van een boom|Een zaad van een bloem|Een graan
E|Welk land is bekend om de pastasoort spaghetti?|Italië|Griekenland|Spanje|Turkije
B|Wat is de hoofdstad van België?|Brussel|Antwerpen|Gent|Brugge
B|Wat is volgens de Grondwet de hoofdstad van Nederland?|Amsterdam|Den Haag|Rotterdam|Utrecht
B|In welke stad zetelt de Nederlandse regering?|Den Haag|Amsterdam|Rotterdam|Utrecht
B|Hoeveel provincies heeft Nederland?|Twaalf|Tien|Elf|Dertien
B|Hoeveel provincies heeft België?|Tien|Negen|Twaalf|Elf
B|Welke Nederlandse provincie heeft Leeuwarden als hoofdstad?|Friesland|Groningen|Drenthe|Overijssel
B|Op welke datum vieren we Koningsdag in Nederland?|27 april|30 april|5 mei|4 mei
B|Welke rivier stroomt door Antwerpen?|Schelde|Maas|Rijn|IJzer
B|Welk beroemd beeldje in Brussel stelt een plassend jongetje voor?|Manneken Pis|Atomium|Jeanneke Pis|Zinneke
B|Wat is het hoogste punt van het Europese deel van Nederland?|Vaalserberg|Amerongse Berg|Posbank|Holterberg
B|Welk Waddeneiland is het grootste van Nederland?|Texel|Terschelling|Vlieland|Ameland
B|Welke dam verbindt Noord-Holland met Friesland?|Afsluitdijk|Oosterscheldekering|Houtribdijk|Brouwersdam
B|Wat vieren we op 5 mei in Nederland?|Bevrijdingsdag|Koningsdag|Dodenherdenking|Prinsjesdag
B|Op welke dag in september is Prinsjesdag?|De derde dinsdag|De eerste maandag|De laatste vrijdag|De tweede woensdag
B|Welke Belgische stad staat bekend om zijn kanalen en wordt 'het Venetië van het Noorden' genoemd?|Brugge|Leuven|Luik|Namen
B|Welk bouwwerk werd voor de Wereldtentoonstelling van 1958 in Brussel gebouwd?|Atomium|Manneken Pis|Koninklijk Paleis|Berlaymont
B|Welke drie talen zijn officieel in België?|Nederlands, Frans en Duits|Nederlands, Frans en Engels|Frans, Duits en Luxemburgs|Nederlands en Frans alleen
B|Welke kleuren heeft de Nederlandse vlag van boven naar beneden?|Rood, wit, blauw|Blauw, wit, rood|Oranje, wit, blauw|Rood, blauw, wit
B|Welke kleuren heeft de Belgische vlag?|Zwart, geel, rood|Rood, wit, blauw|Zwart, rood, goud|Groen, wit, rood
B|In welke provincie ligt Maastricht?|Limburg|Noord-Brabant|Gelderland|Zeeland
B|Wat is de grootste stad van Vlaanderen?|Antwerpen|Gent|Brussel|Leuven
B|Wat is de hoofdstad van de provincie Noord-Brabant?|'s-Hertogenbosch|Eindhoven|Tilburg|Breda
B|Welk werk van Van Eyck hangt in de Sint-Baafskathedraal in Gent?|Het Lam Gods|De Nachtwacht|Het Melkmeisje|De Aardappeleters
B|Welke schilder maakte 'Meisje met de parel'?|Johannes Vermeer|Rembrandt van Rijn|Jan Steen|Pieter Bruegel
B|Hoe heet het nationale volkslied van Nederland?|Het Wilhelmus|De Brabançonne|Waar de blanke top der duinen|Het Vlaamse leeuw
B|Hoe heet het nationale volkslied van België?|De Brabançonne|Het Wilhelmus|De Vlaamse Leeuw|La Marseillaise
L|Hoeveel dagen heeft een schrikkeljaar?|366|365|364|367
L|Hoeveel minuten zitten er in een uur?|60|100|50|90
L|Hoeveel seconden zitten er in een minuut?|60|100|30|120
L|Welke kleur krijg je als je blauw en geel mengt?|Groen|Paars|Oranje|Bruin
L|Welke kleur krijg je als je rood en wit mengt?|Roze|Oranje|Paars|Bruin
L|Hoeveel dagen heeft de maand februari in een gewoon jaar?|28|29|30|31
L|Hoeveel weken zitten er in een jaar ongeveer?|52|48|50|56
L|Hoeveel zijden heeft een driehoek?|Drie|Vier|Vijf|Zes
L|Wat is de achtste maand van het jaar?|Augustus|Juli|September|Oktober
L|Hoeveel nullen heeft een miljoen?|Zes|Vijf|Zeven|Negen
L|Welke vorm heeft een stopbord in Nederland?|Achthoek|Driehoek|Cirkel|Vierkant
L|Hoeveel kleuren heeft een regenboog traditioneel?|Zeven|Vijf|Zes|Acht
L|Hoeveel centimeter zit er in een meter?|100|10|1000|50
L|Hoeveel gram zit er in een kilogram?|1000|100|500|10000
L|Wat is het Romeinse cijfer voor 10?|X|V|L|C
L|Wat is het Romeinse cijfer voor 50?|L|C|D|X
L|Hoeveel spelers zijn er nodig voor een potje schaak?|Twee|Eén|Drie|Vier
L|Hoeveel ogen heeft een dobbelsteen in totaal?|21|18|24|20
L|Welke dag komt na woensdag?|Donderdag|Dinsdag|Vrijdag|Zaterdag
L|Hoeveel uur zit er in een etmaal?|24|12|36|48
L|Hoe heet het jaarlijkse feest op 5 december in Nederland?|Sinterklaas|Kerstmis|Pasen|Koningsdag
L|Hoeveel kaarten zitten er in een standaard kaartspel zonder jokers?|52|54|48|50
L|Welke edelsteen is het hardst?|Diamant|Robijn|Saffier|Smaragd
L|Hoe lang ben je getrouwd bij een zilveren bruiloft?|25 jaar|10 jaar|40 jaar|50 jaar
L|Hoeveel jaar is een eeuw?|100|10|1000|50
A|Wat is de hoofdstad van Italië?|Rome|Milaan|Napels|Turijn
A|Wat is de hoofdstad van Zweden?|Stockholm|Göteborg|Malmö|Uppsala
A|Wat is de hoofdstad van Denemarken?|Kopenhagen|Aarhus|Odense|Oslo
A|Wat is de hoofdstad van Finland?|Helsinki|Turku|Tampere|Tallinn
A|Wat is de hoofdstad van Oostenrijk?|Wenen|Salzburg|Innsbruck|Graz
A|Wat is de hoofdstad van Polen?|Warschau|Krakau|Gdańsk|Wrocław
A|Wat is de hoofdstad van Hongarije?|Boedapest|Debrecen|Wenen|Praag
A|Wat is de hoofdstad van Tsjechië?|Praag|Brno|Bratislava|Wenen
A|Wat is de hoofdstad van Argentinië?|Buenos Aires|Córdoba|Rosario|Montevideo
A|Wat is de hoofdstad van Kenia?|Nairobi|Mombasa|Kampala|Dar es Salaam
A|Wat is de hoofdstad van India?|New Delhi|Mumbai|Kolkata|Bangalore
A|Wat is de hoofdstad van China?|Peking|Shanghai|Hongkong|Kanton
A|Wat is de hoofdstad van Brazilië?|Brasília|Rio de Janeiro|São Paulo|Salvador
A|Wat is de hoofdstad van de Verenigde Staten?|Washington D.C.|New York|Los Angeles|Chicago
A|Wat is de hoofdstad van Rusland?|Moskou|Sint-Petersburg|Kiev|Minsk
A|Welke rivier stroomt door Londen?|Theems|Seine|Donau|Tyne
A|Welke rivier stroomt door zowel Wenen als Boedapest?|Donau|Rijn|Elbe|Wolga
A|Wat is de langste rivier van Afrika?|Nijl|Kongo|Niger|Zambezi
A|In welk land ligt de stad Marrakesh?|Marokko|Egypte|Tunesië|Algerije
A|Welk land heeft als enige een nationale vlag die niet rechthoekig of vierkant is?|Nepal|Bhutan|Zwitserland|Vaticaanstad
A|Op welk continent ligt Mongolië?|Azië|Europa|Afrika|Oceanië
A|Welke oceaan ligt tussen Afrika en Australië?|Indische Oceaan|Grote Oceaan|Atlantische Oceaan|Noordelijke IJszee
A|Wat is de hoogste berg van Afrika?|Kilimanjaro|Mount Kenya|Toubkal|Mount Stanley
A|Welk land wordt ook wel het land van de rijzende zon genoemd?|Japan|China|Thailand|Zuid-Korea
A|In welk land ligt Kaap de Goede Hoop?|Zuid-Afrika|Namibië|Australië|Chili
A|Welke grote stad ligt zowel in Europa als in Azië?|Istanboel|Caïro|Athene|Moskou
A|In welke zee blijf je door het vele zout gemakkelijk drijven?|Dode Zee|Rode Zee|Noordzee|Oostzee
G|Wie was de eerste keizer van het Romeinse Rijk?|Augustus|Julius Caesar|Nero|Caligula
G|In welk jaar werd de Berlijnse Muur gebouwd?|1961|1945|1953|1968
G|Welke Franse heldin stierf in 1431 op de brandstapel?|Jeanne d'Arc|Marie Antoinette|Marie Curie|Catharina de' Medici
G|Het graf van welke farao werd in 1922 vrijwel ongeschonden gevonden?|Toetanchamon|Ramses II|Cheops|Achnaton
G|Welke Amerikaanse president schafte de slavernij af tijdens de Burgeroorlog?|Abraham Lincoln|George Washington|Thomas Jefferson|Ulysses S. Grant
G|Wie leidde de Indiase onafhankelijkheidsbeweging met geweldloos verzet?|Mahatma Gandhi|Jawaharlal Nehru|Nelson Mandela|Martin Luther King
G|Welke Zuid-Afrikaan zat 27 jaar gevangen en werd daarna president?|Nelson Mandela|Desmond Tutu|Thabo Mbeki|Steve Biko
G|Welke Amerikaanse dominee hield de toespraak 'I have a dream'?|Martin Luther King|Malcolm X|Barack Obama|Jesse Jackson
G|In welk jaar werd de Republiek der Nederlanden officieel onafhankelijk bij de Vrede van Münster?|1648|1568|1588|1672
G|In welk jaar begon de Tachtigjarige Oorlog volgens de gangbare telling?|1568|1500|1600|1648
G|Wie wordt de Vader des Vaderlands genoemd?|Willem van Oranje|Johan de Witt|Michiel de Ruyter|Lodewijk Napoleon
G|In welke stad werd Willem van Oranje in 1584 vermoord?|Delft|Den Haag|Leiden|Breda
G|Welk jaar staat in Nederland bekend als het Rampjaar?|1672|1572|1795|1813
G|Welke Portugese ontdekkingsreiziger bereikte in 1498 als eerste Europeaan India over zee?|Vasco da Gama|Christoffel Columbus|James Cook|Abel Tasman
G|Welk wereldwonder uit de oudheid bestaat nog steeds?|De piramide van Cheops|De vuurtoren van Alexandrië|De hangende tuinen van Babylon|Het beeld van Zeus
G|Wie bereikte in 1911 als eerste de Zuidpool?|Roald Amundsen|Robert Scott|Ernest Shackleton|Fridtjof Nansen
G|Welke veldheer uit Carthago trok met olifanten over de Alpen?|Hannibal|Scipio|Julius Caesar|Alexander de Grote
G|Welk land verklaarde zich in 1830 onafhankelijk van het Verenigd Koninkrijk der Nederlanden?|België|Luxemburg|Indonesië|Suriname
G|In welk jaar werd Suriname onafhankelijk?|1975|1954|1962|1980
G|Met welk schip voeren de Pilgrim Fathers in 1620 naar Amerika?|Mayflower|Santa Maria|Batavia|Endeavour
N|Hoeveel poten heeft een kreeft?|Tien|Acht|Zes|Twaalf
N|Welk gestreept dier hoort bij de paardachtigen?|Zebra|Okapi|Tapir|Giraffe
N|Hoe heet een jonge koe?|Kalf|Veulen|Lam|Big
N|Hoe heet een jong paard?|Veulen|Kalf|Big|Lam
N|Hoe heet een jong varken?|Big|Lam|Kalf|Welp
N|Hoe heet het nest van een eekhoorn?|Kobel|Hol|Burcht|Leger
N|Hoe heet het hol van een das?|Burcht|Kobel|Leger|Nest
N|Welke naaldboom verliest in de herfst zijn naalden?|Lariks|Den|Spar|Taxus
N|Waaruit groeit een tulp in de tuin meestal?|Een bol|Een knol|Een stek|Een wortelstok
N|Welke vogel is het symbool van vrede?|Duif|Zwaan|Ooievaar|Adelaar
N|Hoeveel ogen heeft een spin meestal?|Acht|Twee|Zes|Vier
N|Welk dier slaapt ondersteboven hangend?|Vleermuis|Uil|Eekhoorn|Koala
N|Wat is de grootste vogel ter wereld?|Struisvogel|Albatros|Condor|Emoe
N|Welke stof maakt bladeren groen?|Bladgroen|Melanine|Caroteen|Hemoglobine
N|Welk insect houden imkers voor de honing?|Honingbij|Wesp|Hommel|Mier
N|Hoe heten de witte bloemetjes met een geel hart die vaak in gazons groeien?|Madeliefjes|Boterbloemen|Paardenbloemen|Klaprozen
N|Wat doen veel zwaluwen in de herfst?|Naar het zuiden trekken|Een winterslaap houden|Van kleur veranderen|Een nest onder de grond graven
S|Hoeveel holes heeft een standaard golfbaan?|18|9|12|21
S|In welke sport maak je een 'slam dunk'?|Basketbal|Volleybal|Tennis|Handbal
S|Hoe lang is een olympisch zwembad?|50 meter|25 meter|100 meter|75 meter
S|Hoe lang is een halve marathon ongeveer?|21,1 km|10 km|25 km|30 km
S|Welk land werd in 2010 wereldkampioen voetbal?|Spanje|Nederland|Duitsland|Brazilië
S|Welk land werd in 2014 wereldkampioen voetbal?|Duitsland|Argentinië|Brazilië|Spanje
S|Welk land werd in 2018 wereldkampioen voetbal?|Frankrijk|Kroatië|België|Engeland
S|Welk land werd in 2022 wereldkampioen voetbal?|Argentinië|Frankrijk|Marokko|Kroatië
S|Hoeveel spelers per team staan er bij ijshockey tegelijk op het ijs, de keeper meegerekend?|Zes|Vijf|Zeven|Elf
S|Op welke ondergrond wordt het tennistoernooi Roland Garros gespeeld?|Gravel|Gras|Hardcourt|Tapijt
S|Hoe heet de schaatstocht langs elf Friese steden?|Elfstedentocht|Ronde van Friesland|Hollandse Schaatsdag|Waddentocht
S|In welke sport werd Max Verstappen wereldkampioen?|Formule 1|Rally|Motorcross|Wielrennen
S|In welke sport werd Sven Kramer wereldberoemd?|Schaatsen|Wielrennen|Zwemmen|Atletiek
S|Hoeveel punten is een rode bal waard bij snooker?|Eén|Twee|Vijf|Zeven
S|Hoeveel spelers telt een rugbyteam (rugby union) op het veld?|Vijftien|Elf|Dertien|Twaalf
S|Hoe heet de stand bij tennis als beide spelers op 40 staan?|Deuce|Love|Advantage|Tiebreak
M|Hoeveel snaren heeft een viool?|Vier|Vijf|Zes|Drie
M|Welke band nam 'Bohemian Rhapsody' op?|Queen|The Beatles|ABBA|Pink Floyd
M|Welke zangeres scoorde een wereldhit met 'Like a Prayer'?|Madonna|Whitney Houston|Cher|Kylie Minogue
M|Uit welk land kwam Johann Strauss, de componist van 'An der schönen blauen Donau'?|Oostenrijk|Duitsland|Hongarije|Tsjechië
M|Wat betekent 'piano' als aanwijzing in bladmuziek?|Zacht|Hard|Snel|Langzaam
M|Welke componist schreef 'Für Elise'?|Ludwig van Beethoven|Wolfgang Amadeus Mozart|Frédéric Chopin|Johann Sebastian Bach
M|Met welk lied won Duncan Laurence in 2019 het Eurovisiesongfestival?|Arcade|Calm After the Storm|Birds|Grow
M|In welke stad werd het Eurovisiesongfestival van 2021 gehouden?|Rotterdam|Amsterdam|Turijn|Tel Aviv
M|Welke componist reisde al als wonderkind door Europa en schreef 'Eine kleine Nachtmusik'?|Wolfgang Amadeus Mozart|Joseph Haydn|Franz Schubert|Gustav Mahler
M|Welk instrument bespeelde Jimi Hendrix?|Elektrische gitaar|Drums|Piano|Saxofoon
M|Welke band bestond uit John, Paul, George en Ringo?|The Beatles|The Rolling Stones|The Who|The Kinks
M|Wat is een duet?|Een stuk voor twee uitvoerders|Een stuk voor één zanger|Een stuk voor vier strijkers|Een langzame dans
M|Hoe heet het stokje waarmee een dirigent het orkest leidt?|Dirigeerstok|Strijkstok|Trommelstok|Plectrum
M|Waarmee bespeel je een viool meestal?|Een strijkstok|Een plectrum|Een hamertje|Een trommelstok
M|Welke muziekstijl komt oorspronkelijk uit Jamaica?|Reggae|Tango|Flamenco|Polka
M|Welke Britse zanger scoorde een wereldhit met 'Shape of You'?|Ed Sheeran|Harry Styles|Sam Smith|Lewis Capaldi
F|Hoe heet de grijze tovenaar die Frodo helpt in 'The Lord of the Rings'?|Gandalf|Perkamentus|Merlijn|Radagast
F|Wie is het schoolhoofd van Zweinstein in de eerste Harry Potter-boeken?|Albus Perkamentus|Severus Sneep|Minerva Anderling|Rubeus Hagrid
F|Welk dier is Nijntje?|Een konijn|Een beer|Een kat|Een muis
F|Wie bedacht Nijntje?|Dick Bruna|Annie M.G. Schmidt|Paul Biegel|Max Velthuijs
F|Hoe heet de honingetende beer uit het Honderd Bunderbos?|Winnie de Poeh|Paddington|Baloe|Bolke
F|Welke kleur heeft de Pink Panther?|Roze|Paars|Rood|Oranje
F|Hoe heet de prinses in de Disneyfilm 'Aladdin'?|Jasmine|Ariël|Belle|Mulan
F|In welke Pixar-film is een clownvis de hoofdpersoon?|Finding Nemo|Shark Tale|The Little Mermaid|Ice Age
F|Hoe heet de zeemeermin in de Disneyfilm 'De kleine zeemeermin'?|Ariël|Elsa|Moana|Aurora
F|Hoe heet het ruimteschip van Han Solo in 'Star Wars'?|Millennium Falcon|Enterprise|Death Star|Nostromo
F|Welke superheld heet in het dagelijks leven Peter Parker?|Spider-Man|Batman|Superman|Iron Man
F|Welke acteur speelde Jack in de film 'Titanic' uit 1997?|Leonardo DiCaprio|Brad Pitt|Tom Cruise|Matt Damon
F|In welke stad speelt de televisieserie 'Friends' zich af?|New York|Los Angeles|Chicago|Boston
F|Welke film van Marleen Gorris won in 1996 de Oscar voor beste niet-Engelstalige film?|Antonia|Karakter|Zwartboek|Soldaat van Oranje
F|Welke stripheld schiet sneller dan zijn schaduw?|Lucky Luke|Kuifje|Asterix|Robbedoes
F|Welke Disneyfiguur is een eend in een matrozenpakje?|Donald Duck|Dagobert Duck|Guus Geluk|Willie Wortel
F|Welke oom van Donald Duck zwemt graag in zijn geldpakhuis?|Dagobert Duck|Gijs Gans|Guus Geluk|Willie Wortel
F|Hoe heten de drie neefjes van Donald Duck?|Kwik, Kwek en Kwak|Tik, Tak en Tuk|Guus, Gijs en Gerrit|Knabbel, Babbel en Bobbel
F|In welk land speelt het verhaal van Heidi zich af?|Zwitserland|Oostenrijk|Duitsland|Noorwegen
W|Wat is het scheikundig symbool van zilver?|Ag|Au|Si|Zi
W|Wat is het scheikundig symbool van natrium?|Na|N|Nt|So
W|Welk gas geven planten af bij fotosynthese?|Zuurstof|Koolstofdioxide|Stikstof|Waterstof
W|Wat is de chemische formule van koolstofdioxide?|CO2|CO|C2O|H2O
W|Bij hoeveel graden Fahrenheit kookt water op zeeniveau?|212|100|180|32
W|Welke wetenschapper beschreef de zwaartekracht, volgens het verhaal na een vallende appel?|Isaac Newton|Galileo Galilei|Albert Einstein|Johannes Kepler
W|Wie won als eerste vrouw een Nobelprijs?|Marie Curie|Rosalind Franklin|Lise Meitner|Ada Lovelace
W|Wat is 15 procent van 200?|30|15|20|35
W|Hoeveel graden zijn de drie hoeken van een driehoek samen?|180|90|360|270
W|Wat is het kleinste priemgetal?|2|1|3|0
W|Hoe heet een getal dat alleen deelbaar is door 1 en door zichzelf?|Priemgetal|Kwadraat|Breuk|Even getal
W|Wat meet een barometer?|Luchtdruk|Temperatuur|Windsnelheid|Neerslag
W|Welk metaal is bij kamertemperatuur vloeibaar?|Kwik|Lood|Tin|Aluminium
W|Wat is de hardste natuurlijke stof?|Diamant|Graniet|IJzer|Kwarts
W|Uit hoeveel atomen bestaat een watermolecuul?|Drie|Twee|Vier|Vijf
T|Wat is het meervoud van 'stad'?|Steden|Stadden|Stads|Staden
T|Wat is het meervoud van 'schip'?|Schepen|Schippen|Schips|Schipen
T|Wat is de verleden tijd van 'vliegen' (ik)?|Vloog|Vliegde|Vlieg|Gevlogen
T|Wat is de verleden tijd van 'denken' (ik)?|Dacht|Denkte|Dachte|Gedacht
T|Wat is het tegenovergestelde van 'zwaar'?|Licht|Dik|Hard|Groot
T|Wat betekent 'de kat uit de boom kijken'?|Eerst afwachten hoe iets loopt|Een kat redden|Lui zijn|Iets stiekem doen
T|Wat betekent 'iets voor een appel en een ei kopen'?|Iets heel goedkoop kopen|Boodschappen doen|Gezond eten|Iets ruilen
T|Wat betekent 'de spijker op zijn kop slaan'?|Precies zeggen hoe het zit|Iets kapotmaken|Hard werken|Boos worden
T|Wat betekent 'boter op je hoofd hebben'?|Zelf doen wat je een ander verwijt|Erg verlegen zijn|Veel geld hebben|Ziek zijn
T|Wat betekent 'een oogje in het zeil houden'?|Opletten|Gaan zeilen|Slapen|Knipogen
T|Hoe heet een woord met de tegengestelde betekenis?|Antoniem|Synoniem|Homoniem|Pseudoniem
T|Wat is het verkleinwoord van 'koning'?|Koninkje|Koningje|Koninggetje|Koningtje
T|Welk leesteken staat aan het eind van een uitroep?|Uitroepteken|Vraagteken|Komma|Puntkomma
T|In welke taal betekent 'gracias' dank je?|Spaans|Italiaans|Portugees|Frans
T|In welke taal betekent 'danke' dank je?|Duits|Zweeds|Engels|Pools
T|Wat is de juiste spelling?|Enthousiast|Entousiast|Enthoesiast|Enthousiats
E|Uit welk land komt de kaas parmezaan?|Italië|Frankrijk|Zwitserland|Spanje
E|Uit welk land komt feta?|Griekenland|Turkije|Italië|Bulgarije
E|Uit welk land komt camembert?|Frankrijk|België|Zwitserland|Italië
E|In welke Nederlandse stad werd de stroopwafel volgens de overlevering bedacht?|Gouda|Edam|Leiden|Delft
E|Waarvan wordt popcorn gemaakt?|Maïs|Rijst|Tarwe|Gerst
E|Welke vrucht is het hoofdingrediënt van ketchup?|Tomaat|Paprika|Aardbei|Rode biet
E|Waarvan wordt boter gemaakt?|Room|Olie|Kaas|Eieren
E|Welke vis eten veel Nederlanders rauw met uitjes?|Haring|Kabeljauw|Zalm|Makreel
E|Welke specerij geeft kerriepoeder vooral zijn gele kleur?|Kurkuma|Saffraan|Paprika|Kaneel
E|Uit welk land komt goulash?|Hongarije|Polen|Oostenrijk|Roemenië
E|Welk Gents gerecht is een romige soep of stoofpot met kip of vis?|Waterzooi|Stoemp|Stoofvlees|Hutspot
E|Welke stamppot bestaat uit aardappelen, wortels en uien?|Hutspot|Zuurkool|Boerenkool|Andijviestamppot
E|Wat eten veel Nederlanders traditioneel op oudejaarsavond?|Oliebollen|Pepernoten|Paasbrood|Tompoucen
E|Welke vrucht heeft zijn zaadjes aan de buitenkant?|Aardbei|Framboos|Kers|Druif
E|Van welke vis komt echte kaviaar?|Steur|Zalm|Kabeljauw|Tonijn
E|Wat is wasabi?|Een scherpe groene pasta|Een soort rijst|Een zoete saus|Een Japanse noedel
E|Uit welk land komt de bratwurst?|Duitsland|Oostenrijk|Polen|Zwitserland
E|Wat laat brooddeeg rijzen?|Gist|Zout|Suiker|Boter
B|Wat is de hoofdstad van de provincie Gelderland?|Arnhem|Nijmegen|Apeldoorn|Ede
B|Wat is de hoofdstad van de provincie Overijssel?|Zwolle|Enschede|Deventer|Hengelo
B|Wat is de hoofdstad van de provincie Zeeland?|Middelburg|Vlissingen|Goes|Terneuzen
B|Wat is de hoofdstad van de provincie Drenthe?|Assen|Emmen|Meppel|Hoogeveen
B|Wat is de hoofdstad van de provincie Noord-Holland?|Haarlem|Amsterdam|Alkmaar|Zaandam
B|Wat is de hoofdstad van de provincie Zuid-Holland?|Den Haag|Rotterdam|Leiden|Dordrecht
B|Wat is de hoofdstad van de provincie Flevoland?|Lelystad|Almere|Dronten|Emmeloord
B|Wat is de hoofdstad van de Belgische provincie Limburg?|Hasselt|Genk|Tongeren|Maaseik
B|Welke stad is de hoofdstad van Wallonië?|Namen|Luik|Charleroi|Bergen
B|Wie is sinds 2013 koning van Nederland?|Willem-Alexander|Willem III|Bernhard|Constantijn
B|Wie is sinds 2013 koning der Belgen?|Filip|Albert II|Boudewijn|Leopold III
B|Welke rivier stroomt door Maastricht?|Maas|Rijn|Schelde|IJssel
B|Hoe heet het parlement van Nederland?|Staten-Generaal|Bondsdag|Kamer van Volksvertegenwoordigers|Lagerhuis
B|Hoeveel zetels heeft de Tweede Kamer?|150|75|100|225
B|Hoeveel zetels heeft de Eerste Kamer?|75|150|50|100
B|Op welke datum is de Nationale Dodenherdenking in Nederland?|4 mei|5 mei|27 april|11 november
B|In welke stad staat het Rijksmuseum?|Amsterdam|Den Haag|Rotterdam|Utrecht
B|In welke stad staat het Mauritshuis?|Den Haag|Amsterdam|Delft|Haarlem
B|Op welke datum is de nationale feestdag van België?|21 juli|11 juli|15 november|27 september
B|Welke stripheld werd bedacht door de Belgische tekenaar Hergé?|Kuifje|Suske|Lucky Luke|Robbedoes
L|Hoeveel uur zitten er in een dag?|24|12|36|48
L|Hoeveel maanden van het jaar hebben 31 dagen?|Zeven|Zes|Vijf|Acht
L|Hoeveel jaar is een decennium?|10|100|5|12
L|Hoeveel is een dozijn?|12|10|20|6
L|Welke kleur krijg je als je rood en geel mengt?|Oranje|Groen|Paars|Bruin
L|Welke kleur krijg je als je rood en blauw mengt?|Paars|Groen|Oranje|Geel
L|Hoeveel ogen staan er in totaal op een gewone dobbelsteen?|21|18|24|36
L|Wat is het alarmnummer in Nederland en België?|112|911|999|110
L|Hoeveel zijden heeft een achthoek?|Acht|Zes|Tien|Twaalf
L|Hoeveel minuten duurt een kwartier?|15|20|25|10
L|Hoeveel hoeken heeft een vierkant?|Vier|Drie|Vijf|Zes
L|Hoeveel dagen heeft de maand april?|30|31|28|29
K|Wie schilderde de 'Mona Lisa'?|Leonardo da Vinci|Michelangelo|Rafaël|Rembrandt van Rijn
K|Wie schilderde 'De sterrennacht'?|Vincent van Gogh|Claude Monet|Pablo Picasso|Paul Gauguin
K|Welke schilder sneed een deel van zijn eigen oor af?|Vincent van Gogh|Pablo Picasso|Salvador Dalí|Edvard Munch
K|Wie schilderde 'De schreeuw'?|Edvard Munch|Vincent van Gogh|Gustav Klimt|Egon Schiele
K|Welke schilder maakte 'Het melkmeisje'?|Johannes Vermeer|Rembrandt van Rijn|Jan Steen|Frans Hals
K|Welke Spaanse kunstenaar schilderde 'Guernica'?|Pablo Picasso|Salvador Dalí|Joan Miró|Francisco Goya
K|Welke schilder is beroemd om zijn smeltende klokken?|Salvador Dalí|René Magritte|Pablo Picasso|Piet Mondriaan
K|Welke Nederlandse kunstenaar schilderde vlakken in rood, geel en blauw tussen zwarte lijnen?|Piet Mondriaan|Karel Appel|Kees van Dongen|M.C. Escher
K|Welke Nederlandse kunstenaar is beroemd om onmogelijke trappen en in elkaar passende figuren?|M.C. Escher|Piet Mondriaan|Karel Appel|Vincent van Gogh
K|Wie beschilderde het plafond van de Sixtijnse Kapel?|Michelangelo|Leonardo da Vinci|Rafaël|Donatello
K|In welk museum hangt de 'Mona Lisa'?|Het Louvre|Het Rijksmuseum|Het Prado|De Uffizi
K|Wie schreef 'Romeo en Julia'?|William Shakespeare|Charles Dickens|Jane Austen|Oscar Wilde
K|Wie schreef 'Max Havelaar' onder het pseudoniem Multatuli?|Eduard Douwes Dekker|Gerard Reve|Harry Mulisch|Willem Frederik Hermans
K|Wie schreef de verhaaltjes over Jip en Janneke?|Annie M.G. Schmidt|Thea Beckman|Paul Biegel|Guus Kuijer
K|Wie schreef de Harry Potter-boeken?|J.K. Rowling|Roald Dahl|J.R.R. Tolkien|C.S. Lewis
K|Wie schreef 'Sjakie en de chocoladefabriek'?|Roald Dahl|Astrid Lindgren|Enid Blyton|Lewis Carroll
K|Welke Zweedse schrijfster bedacht Pippi Langkous?|Astrid Lindgren|Selma Lagerlöf|Tove Jansson|Annie M.G. Schmidt
K|Welke Deense schrijver schreef 'Het lelijke jonge eendje'?|Hans Christian Andersen|De gebroeders Grimm|Charles Perrault|Roald Dahl
K|Wie schreef 'Don Quichot'?|Miguel de Cervantes|Dante Alighieri|Victor Hugo|Homerus
K|Welk Grieks dichtwerk vertelt over de lange zwerftocht van Odysseus?|De Odyssee|De Ilias|De Aeneis|De Goddelijke Komedie
K|Welke Belgische schilder zette 'Ceci n'est pas une pipe' onder een pijp?|René Magritte|James Ensor|Paul Delvaux|Peter Paul Rubens
K|Welke barokschilder uit Antwerpen staat bekend om zijn weelderige figuren?|Peter Paul Rubens|Jan van Eyck|Pieter Bruegel de Oude|Jeroen Bosch
K|Welke schilder uit 's-Hertogenbosch maakte 'De tuin der lusten'?|Jeroen Bosch|Rembrandt van Rijn|Pieter Bruegel de Oude|Jan Steen
K|Wat is een sonnet?|Een gedicht van veertien regels|Een toneelstuk in vijf bedrijven|Een kort verhaal|Een lied voor koor
K|Hoe heet het beroemde Griekse beeld van een vrouw zonder armen in het Louvre?|Venus van Milo|Nike van Samothrake|David|De denker
K|Wie maakte het beeld 'De denker'?|Auguste Rodin|Michelangelo|Donatello|Henry Moore
K|In welke stad staat het originele beeld 'David' van Michelangelo?|Florence|Rome|Venetië|Milaan
R|Hoe heet de ster in het midden van ons zonnestelsel?|De zon|Sirius|De Poolster|Vega
R|Welke planeet staat het verst van de zon?|Neptunus|Uranus|Saturnus|Jupiter
R|Hoe heet het sterrenstelsel waarin wij wonen?|De Melkweg|Andromeda|De Grote Beer|Orion
R|Hoe lang doet de aarde over één rondje om de zon?|Ongeveer een jaar|Een dag|Een maand|Een week
R|Hoe lang doet de aarde over één keer draaien om haar eigen as?|Ongeveer een dag|Een jaar|Een maand|Een uur
R|Welke planeet is na Jupiter de grootste?|Saturnus|Neptunus|Aarde|Uranus
R|Welke planeet is de heetste van ons zonnestelsel?|Venus|Mercurius|Mars|Jupiter
R|Welk hemellichaam telt sinds 2006 niet meer als planeet?|Pluto|Ceres|Eris|Mercurius
R|Wie was de eerste vrouw in de ruimte?|Valentina Teresjkova|Sally Ride|Joeri Gagarin|Mae Jemison
R|Hoe heette de eerste kunstmaan, gelanceerd in 1957?|Spoetnik 1|Apollo 1|Explorer 1|Vostok 1
R|Met welke missie landden in 1969 voor het eerst mensen op de maan?|Apollo 11|Apollo 13|Gemini 4|Spoetnik 2
R|Wat meet je in lichtjaren?|Afstand|Tijd|Snelheid|Helderheid
R|Wat is een vallende ster eigenlijk?|Een meteoor die in de dampkring opbrandt|Een ster die uit elkaar valt|Een botsende komeet|Een satelliet
R|Welke Nederlandse astronaut verbleef in 2011 en 2012 een half jaar in het ISS?|André Kuipers|Wubbo Ockels|Frank De Winne|Lodewijk van den Berg
R|Op welke planeet woedt de grote rode vlek, een enorme storm?|Jupiter|Mars|Saturnus|Neptunus
R|Hoe heet het internationale ruimtestation dat om de aarde draait?|ISS|Mir|Skylab|Hubble
R|Welke ruimtetelescoop draait sinds 1990 om de aarde?|Hubble|James Webb|Kepler|Spitzer
R|Hoeveel manen heeft Mars?|Twee|Eén|Geen|Vier
R|Welke planeet draait als het ware op zijn kant om de zon?|Uranus|Neptunus|Venus|Saturnus
R|In welk sterrenbeeld staat de Poolster?|Kleine Beer|Grote Beer|Orion|Cassiopeia
R|Hoe heet het als de maan de zon voor ons bedekt?|Zonsverduistering|Maansverduistering|Supernova|Zonnewende
R|Welke planeet wordt ook wel de avondster genoemd?|Venus|Mars|Jupiter|Mercurius
R|Hoe heette het ruimtevaartuig waarmee Joeri Gagarin in 1961 de ruimte in ging?|Vostok 1|Apollo 1|Spoetnik 1|Sojoez 1
Z|Hoeveel tanden heeft een volwassene met verstandskiezen meestal?|32|28|30|36
Z|Hoeveel melktanden heeft een kind meestal?|20|24|16|28
Z|Welk orgaan pompt het bloed door het lichaam?|Het hart|De longen|De lever|De nieren
Z|Welke organen filteren het bloed en maken urine?|De nieren|De lever|De maag|De milt
Z|Waar zit het kleinste botje van je lichaam?|In het oor|In de teen|In de vinger|In de neus
Z|Wat is het langste bot van het menselijk lichaam?|Het dijbeen|Het scheenbeen|Het opperarmbeen|Het sleutelbeen
Z|Welke bloedgroep heet de universele donor?|O negatief|AB positief|A positief|B negatief
Z|Welke vitamine maakt je huid aan onder invloed van zonlicht?|Vitamine D|Vitamine C|Vitamine A|Vitamine B12
Z|Welke vitamine zit veel in sinaasappels?|Vitamine C|Vitamine D|Vitamine K|Vitamine E
Z|Hoe heet de stof in rode bloedcellen die zuurstof vervoert?|Hemoglobine|Melanine|Insuline|Keratine
Z|Welk hormoon verlaagt de hoeveelheid suiker in je bloed?|Insuline|Adrenaline|Melatonine|Cortisol
Z|Welke spier is de grootste van het menselijk lichaam?|De grote bilspier|De biceps|De hartspier|De kuitspier
Z|Hoeveel kamers heeft het menselijk hart?|Vier|Twee|Drie|Zes
Z|Welk orgaan maakt gal en is het grootste orgaan in je buik?|De lever|De maag|De milt|De alvleesklier
Z|Hoe heet het gekleurde deel van je oog?|Iris|Pupil|Netvlies|Hoornvlies
Z|Hoe heet het zwarte rondje midden in je oog?|Pupil|Iris|Lens|Netvlies
Z|Wat is de normale lichaamstemperatuur van een mens ongeveer?|37 °C|35 °C|39 °C|40 °C
Z|Hoe heten de bloedvaten die bloed van het hart af voeren?|Slagaders|Aders|Lymfevaten|Zenuwen
Z|Hoeveel liter bloed heeft een volwassene ongeveer?|5 liter|2 liter|10 liter|1 liter
Z|Waar maakt je lichaam rode bloedcellen aan?|In het beenmerg|In het hart|In de longen|In de maag
Z|Waar zit de achillespees?|Boven de hiel|In de knie|In de schouder|In de pols
Z|Wat beschermt de schedel?|De hersenen|Het hart|De longen|De maag
Z|Hoeveel ribben heeft een mens meestal?|24|20|12|32
Z|Wat doet een vaccin?|Het leert je afweer een ziekteverwekker herkennen|Het doodt alle bacteriën|Het verlaagt koorts|Het vervangt bloed
V|Welke broers maakten in 1903 de eerste gemotoriseerde vlucht?|De gebroeders Wright|De gebroeders Grimm|De gebroeders Lumière|De gebroeders Montgolfier
V|Wie wordt meestal gezien als de uitvinder van de telefoon?|Alexander Graham Bell|Thomas Edison|Guglielmo Marconi|Samuel Morse
V|Welke Nederlandse wetenschapper vond de slingerklok uit?|Christiaan Huygens|Antoni van Leeuwenhoek|Simon Stevin|Cornelis Drebbel
V|Welke Schotse uitvinder verbeterde de stoommachine en gaf zijn naam aan de eenheid van vermogen?|James Watt|Isaac Newton|George Stephenson|Michael Faraday
V|Waar staat de afkorting 'www' voor?|World Wide Web|Wide World Web|Web World Wide|World Web Wide
V|Welke Brit bedacht het World Wide Web?|Tim Berners-Lee|Bill Gates|Steve Jobs|Alan Turing
V|Wat is de eenheid van elektrische spanning?|Volt|Watt|Ohm|Newton
V|Wat is de eenheid van kracht?|Newton|Joule|Pascal|Watt
V|Welk apparaat zet geluid om in een elektrisch signaal?|Microfoon|Luidspreker|Versterker|Batterij
V|Welk Nederlands bedrijf bracht in 1963 de compactcassette op de markt?|Philips|Sony|Grundig|Panasonic
V|Welke twee bedrijven ontwikkelden samen de cd?|Philips en Sony|Apple en IBM|Samsung en LG|Nokia en Ericsson
V|Hoeveel bits zitten er in een byte?|Acht|Vier|Tien|Zestien
V|Met welke cijfers rekent een computer intern?|Nullen en enen|De cijfers 0 tot en met 9|Romeinse cijfers|Alleen even getallen
V|Waar staat de afkorting 'gps' voor?|Global Positioning System|General Position Service|Global Path Sensor|Geo Pointing System
V|Wat zet een windturbine om in elektriciteit?|De beweging van de wind|Zonlicht|Warmte uit de grond|Getijden
V|Welk metaal wordt veel in elektriciteitskabels gebruikt omdat het stroom goed geleidt?|Koper|Lood|IJzer|Zink
V|Welke stormvloedkering in Zeeland hoort bij de Deltawerken?|Oosterscheldekering|Afsluitdijk|Houtribdijk|Hoover Dam
V|Hoe heet de beweegbare stormvloedkering bij Hoek van Holland?|Maeslantkering|Oosterscheldekering|Haringvlietdam|Afsluitdijk
V|In welk jaar kwam de eerste iPhone uit?|2007|2004|2010|2001
V|Wie schreef in de 19e eeuw al een programma voor de rekenmachine van Charles Babbage?|Ada Lovelace|Grace Hopper|Marie Curie|Alan Turing
V|Hoe heet het schrift van voelbare puntjes waarmee blinde mensen lezen?|Braille|Morse|Semafoor|Gebarentaal
V|Welke code gebruikt korte en lange signalen, zoals drie kort, drie lang, drie kort voor SOS?|Morsecode|Braille|Binaire code|Streepjescode
D|Welk zoogdier legt eieren?|Vogelbekdier|Dolfijn|Vleermuis|Kangoeroe
D|Hoe heet een jonge hond?|Pup|Welp|Kalf|Veulen
D|Hoe heet een jonge leeuw?|Welp|Pup|Kalf|Veulen
D|Welk dier kan van kleur veranderen om op te gaan in zijn omgeving?|Kameleon|Leguaan|Krokodil|Schildpad
D|Hoeveel poten heeft een vlinder?|Zes|Vier|Acht|Tien
D|Wat eet een koala vooral?|Eucalyptusbladeren|Bamboe|Gras|Insecten
D|Wat is het grootste landdier?|Afrikaanse olifant|Neushoorn|Nijlpaard|Giraffe
D|Wat is het hoogste dier ter wereld?|Giraffe|Olifant|Struisvogel|Eland
D|Welke vogel kan niet vliegen en broedt op Antarctica?|Keizerspinguïn|Albatros|Stormvogel|Jan-van-gent
D|Hoe noem je dieren die alleen planten eten?|Herbivoren|Carnivoren|Omnivoren|Insectivoren
D|Hoe noem je een dier dat zowel planten als vlees eet?|Alleseter|Planteneter|Vleeseter|Aaseter
D|Welke slang is de langste ter wereld?|Netpython|Anaconda|Cobra|Boa constrictor
D|In welk lichaamsdeel groeit een jonge kangoeroe op?|In de buidel|In een nest|In een hol|Op de rug
D|Hoeveel armen heeft een octopus?|Acht|Zes|Tien|Twaalf
D|Welk dier wordt het schip van de woestijn genoemd?|Kameel|Paard|Ezel|Olifant
D|Waarmee ademt een vis?|Met kieuwen|Met longen|Met een blaasgat|Met de vinnen
D|Welk dier houdt een winterslaap?|Egel|Vos|Konijn|Hert
D|Hoe heet het geluid dat een ezel maakt?|Balken|Hinniken|Loeien|Blaten
D|Hoe heet het geluid dat een paard maakt?|Hinniken|Balken|Loeien|Mekkeren
D|Hoe heet een groep vissen die samen zwemt?|School|Kudde|Roedel|Zwerm
D|Wat is het grootste katachtige roofdier?|Tijger|Leeuw|Jaguar|Luipaard
D|Hoeveel bulten heeft een dromedaris?|Eén|Twee|Drie|Geen
D|Waar leeft de ijsbeer in het wild?|Rond de Noordpool|Op Antarctica|In de Himalaya|In de Sahara
D|Hoe heet het stadium tussen rups en vlinder?|Pop|Larve|Ei|Nimf
D|Welk dier kan zijn staart loslaten om te ontsnappen?|Hagedis|Slang|Kikker|Schildpad
D|Hoe heet een mannetjeseend?|Woerd|Gander|Haan|Ram
D|Hoe heet een vrouwtjesvarken?|Zeug|Ooi|Merrie|Hinde`;
  // English question bank: same categories and structure. Netherlands-specific questions are replaced by international ones.
  const RAW_EN = `A|What is the capital of Australia?|Canberra|Sydney|Melbourne|Perth
A|What is the capital of Canada?|Ottawa|Toronto|Montreal|Vancouver
A|What is the longest river in Europe?|Volga|Danube|Rhine|Loire
A|Which country has the largest area in the world?|Russia|Canada|China|United States
A|What is the highest mountain in the world?|Mount Everest|K2|Kilimanjaro|Mont Blanc
A|On which continent is Egypt?|Africa|Asia|Europe|Oceania
A|What is the capital of Spain?|Madrid|Barcelona|Seville|Valencia
A|Which ocean is the largest?|Pacific Ocean|Atlantic Ocean|Indian Ocean|Arctic Ocean
A|What is the capital of Norway?|Oslo|Bergen|Stockholm|Copenhagen
A|Which city does the Seine flow through?|Paris|Lyon|Marseille|Bordeaux
A|What is the capital of Japan?|Tokyo|Kyoto|Osaka|Seoul
A|Which country is shaped like a boot?|Italy|Greece|Spain|Portugal
A|What is the largest desert in Africa?|Sahara|Kalahari|Namib|Gobi
A|What is the capital of Turkey?|Ankara|Istanbul|Izmir|Antalya
A|On which continent is the Amazon?|South America|Africa|Asia|North America
A|What is the capital of Portugal?|Lisbon|Porto|Faro|Madrid
A|Which sea lies between Europe and Africa?|Mediterranean Sea|Red Sea|Black Sea|Caspian Sea
A|What is the capital of Greece?|Athens|Thessaloniki|Sparta|Heraklion
A|Which country lies in the Pyrenees between France and Spain?|Andorra|Monaco|Liechtenstein|San Marino
A|What is the capital of Ireland?|Dublin|Belfast|Cork|Galway
A|On which island is the volcano Mount Etna?|Sicily|Sardinia|Corsica|Crete
A|What is the capital of Egypt?|Cairo|Alexandria|Luxor|Giza
A|Which country has the most people in South America?|Brazil|Argentina|Colombia|Peru
A|What is the smallest country in the world?|Vatican City|Monaco|San Marino|Malta
A|What is the capital of Italy?|Rome|Milan|Naples|Turin
A|What is the capital of Sweden?|Stockholm|Gothenburg|Malmö|Uppsala
A|What is the capital of Denmark?|Copenhagen|Aarhus|Odense|Oslo
A|What is the capital of Finland?|Helsinki|Turku|Tampere|Tallinn
A|What is the capital of Austria?|Vienna|Salzburg|Innsbruck|Graz
A|What is the capital of Poland?|Warsaw|Kraków|Gdańsk|Wrocław
A|What is the capital of Hungary?|Budapest|Debrecen|Vienna|Prague
A|What is the capital of the Czech Republic?|Prague|Brno|Bratislava|Vienna
A|What is the capital of Argentina?|Buenos Aires|Córdoba|Rosario|Montevideo
A|What is the capital of Kenya?|Nairobi|Mombasa|Kampala|Dar es Salaam
A|What is the capital of India?|New Delhi|Mumbai|Kolkata|Bangalore
A|What is the capital of China?|Beijing|Shanghai|Hong Kong|Guangzhou
A|What is the capital of Brazil?|Brasília|Rio de Janeiro|São Paulo|Salvador
A|What is the capital of the United States?|Washington, D.C.|New York|Los Angeles|Chicago
A|What is the capital of Russia?|Moscow|Saint Petersburg|Kyiv|Minsk
A|Which river flows through London?|Thames|Seine|Danube|Tyne
A|Which river flows through both Vienna and Budapest?|Danube|Rhine|Elbe|Volga
A|What is the longest river in Africa?|Nile|Congo|Niger|Zambezi
A|In which country is the city of Marrakesh?|Morocco|Egypt|Tunisia|Algeria
A|Which country is the only one with a national flag that is not rectangular or square?|Nepal|Bhutan|Switzerland|Vatican City
A|On which continent is Mongolia?|Asia|Europe|Africa|Oceania
A|Which ocean lies between Africa and Australia?|Indian Ocean|Pacific Ocean|Atlantic Ocean|Arctic Ocean
A|What is the highest mountain in Africa?|Kilimanjaro|Mount Kenya|Toubkal|Mount Stanley
A|Which country is known as the Land of the Rising Sun?|Japan|China|Thailand|South Korea
A|In which country is the Cape of Good Hope?|South Africa|Namibia|Australia|Chile
A|Which major city lies in both Europe and Asia?|Istanbul|Cairo|Athens|Moscow
A|In which sea do you float easily because of all the salt?|Dead Sea|Red Sea|North Sea|Baltic Sea
G|In which year did World War II begin in Europe?|1939|1914|1940|1945
G|In which year did the Berlin Wall fall?|1989|1991|1985|1979
G|Who was the first person to walk on the Moon?|Neil Armstrong|Buzz Aldrin|Yuri Gagarin|Michael Collins
G|In which year did humans first land on the Moon?|1969|1965|1972|1959
G|Which people built the pyramids of Giza?|The ancient Egyptians|The Romans|The Greeks|The Maya
G|Who reached the Americas in 1492 for the Spanish crown?|Christopher Columbus|Vasco da Gama|Ferdinand Magellan|Abel Tasman
G|In which year did World War II end?|1945|1944|1946|1950
G|Which French emperor lost the Battle of Waterloo?|Napoleon Bonaparte|Louis XIV|Charlemagne|Louis XVI
G|In which country is the Great Wall?|China|Mongolia|Japan|Korea
G|Which ship sank in 1912 after hitting an iceberg?|Titanic|Lusitania|Bismarck|Britannic
G|Who was the first president of the United States?|George Washington|Abraham Lincoln|Thomas Jefferson|John Adams
G|In which city was Julius Caesar assassinated?|Rome|Athens|Alexandria|Naples
G|In which year did World War I begin?|1914|1912|1916|1918
G|Who wrote a famous diary while hiding in a secret annexe in Amsterdam?|Anne Frank|Helen Keller|Virginia Woolf|Marie Curie
G|Which civilisation built Machu Picchu?|The Inca|The Aztecs|The Maya|The Olmecs
G|In which year was the Bastille stormed, starting the French Revolution?|1789|1689|1815|1848
G|Who invented printing with movable type in Europe?|Johannes Gutenberg|Leonardo da Vinci|Galileo Galilei|Erasmus
G|Which city was buried by Mount Vesuvius in the year 79?|Pompeii|Rome|Florence|Venice
G|Who was the first person in space?|Yuri Gagarin|Neil Armstrong|John Glenn|Valentina Tereshkova
G|Which Dutch explorer is Tasmania named after?|Abel Tasman|Willem Barentsz|James Cook|Henry Hudson
G|In which year did euro coins and notes come into circulation?|2002|1999|2000|2004
G|Which queen ruled the United Kingdom for more than 63 years in the 19th century?|Victoria|Elizabeth I|Anne|Mary
G|The planet Venus is named after the Roman goddess of what?|Love|War|The hunt|The harvest
G|Who painted 'The Night Watch'?|Rembrandt van Rijn|Johannes Vermeer|Vincent van Gogh|Frans Hals
G|Which country gave the Statue of Liberty to the United States?|France|England|Spain|The Netherlands
G|Who was the first emperor of the Roman Empire?|Augustus|Julius Caesar|Nero|Caligula
G|In which year was the Berlin Wall built?|1961|1945|1953|1968
G|Which French heroine was burned at the stake in 1431?|Joan of Arc|Marie Antoinette|Marie Curie|Catherine de' Medici
G|Whose almost untouched tomb was discovered in 1922?|Tutankhamun|Ramesses II|Khufu|Akhenaten
G|Which US president issued the Emancipation Proclamation during the Civil War?|Abraham Lincoln|George Washington|Thomas Jefferson|Ulysses S. Grant
G|Who led India's independence movement through non-violent resistance?|Mahatma Gandhi|Jawaharlal Nehru|Nelson Mandela|Martin Luther King Jr.
G|Which South African spent 27 years in prison and later became president?|Nelson Mandela|Desmond Tutu|Thabo Mbeki|Steve Biko
G|Which American minister gave the 'I Have a Dream' speech?|Martin Luther King Jr.|Malcolm X|Barack Obama|Jesse Jackson
G|In which year was the Battle of Hastings fought?|1066|966|1166|1215
G|Which charter did King John of England agree to in 1215?|Magna Carta|Bill of Rights|Domesday Book|Act of Union
G|Which empire was founded by Genghis Khan?|The Mongol Empire|The Ottoman Empire|The Persian Empire|The Roman Empire
G|In which year was the US Declaration of Independence adopted?|1776|1789|1812|1607
G|Who was the British prime minister for most of World War II?|Winston Churchill|Neville Chamberlain|Clement Attlee|Margaret Thatcher
G|On which ship did Charles Darwin sail around the world?|HMS Beagle|HMS Victory|Endeavour|Mayflower
G|Which Roman emperor ordered a wall to be built across northern Britain in AD 122?|Hadrian|Nero|Augustus|Trajan
G|Who was the first woman to fly solo across the Atlantic?|Amelia Earhart|Bessie Coleman|Amy Johnson|Valentina Tereshkova
G|Which Portuguese explorer was the first European to reach India by sea, in 1498?|Vasco da Gama|Christopher Columbus|James Cook|Abel Tasman
G|Which of the Seven Wonders of the Ancient World still stands?|The Great Pyramid of Giza|The Lighthouse of Alexandria|The Hanging Gardens of Babylon|The Statue of Zeus
G|Who was the first to reach the South Pole, in 1911?|Roald Amundsen|Robert Scott|Ernest Shackleton|Fridtjof Nansen
G|Which general from Carthage crossed the Alps with elephants?|Hannibal|Scipio|Julius Caesar|Alexander the Great
G|On which ship did the Pilgrim Fathers sail to America in 1620?|Mayflower|Santa María|Batavia|Endeavour
N|How many legs does a spider have?|Eight|Six|Ten|Twelve
N|What is the largest animal that has ever lived?|Blue whale|African elephant|Tyrannosaurus|Sperm whale
N|What is a baby kangaroo called?|Joey|Calf|Cub|Foal
N|What is the fastest land animal?|Cheetah|Lion|Antelope|Horse
N|How many hearts does an octopus have?|Three|One|Two|Eight
N|What does a panda mainly eat?|Bamboo|Fish|Berries|Insects
N|Which bird can fly backwards?|Hummingbird|Swallow|Sparrow|Falcon
N|What is the process in which plants use sunlight to make sugar?|Photosynthesis|Evaporation|Pollination|Germination
N|Which mammal can truly fly?|Bat|Flying squirrel|Flying fish|Sugar glider
N|How many legs does an insect have?|Six|Four|Eight|Ten
N|What is a group of wolves called?|Pack|Herd|Swarm|School
N|Which animal has the longest neck?|Giraffe|Ostrich|Camel|Llama
N|What is the larva of a frog called?|Tadpole|Caterpillar|Maggot|Pupa
N|Which tree produces acorns?|Oak|Beech|Chestnut|Birch
N|Which kind of flower does vanilla come from?|Orchid|Lily|Rose|Tulip
N|What is the largest organ of the human body?|The skin|The liver|The lungs|The intestines
N|Roughly how many bones does an adult human have?|206|156|306|256
N|Which animal lays the largest eggs?|Ostrich|Emu|Crocodile|Penguin
N|What are whales?|Mammals|Fish|Reptiles|Amphibians
N|Where does a camel mainly store fat?|In its hump|In its legs|In its tail|In its neck
N|Which animal is known as the king of the jungle?|Lion|Tiger|Elephant|Gorilla
N|What is a male bee called?|Drone|Bumblebee|Worker|Queen
N|Which season begins around 21 June in the northern hemisphere?|Summer|Spring|Autumn|Winter
N|How many legs does a lobster have?|Ten|Eight|Six|Twelve
N|Which striped animal belongs to the horse family?|Zebra|Okapi|Tapir|Giraffe
N|What is a young cow called?|Calf|Foal|Lamb|Piglet
N|What is a young horse called?|Foal|Calf|Piglet|Lamb
N|What is a young pig called?|Piglet|Lamb|Calf|Cub
N|What is a squirrel's nest called?|Drey|Den|Sett|Burrow
N|What is a badger's home called?|Sett|Drey|Form|Nest
N|Which conifer loses its needles in autumn?|Larch|Pine|Spruce|Yew
N|What does a garden tulip usually grow from?|A bulb|A tuber|A cutting|A rhizome
N|Which bird is a symbol of peace?|Dove|Swan|Stork|Eagle
N|How many eyes does a spider usually have?|Eight|Two|Six|Four
N|Which animal sleeps hanging upside down?|Bat|Owl|Squirrel|Koala
N|What is the largest bird in the world?|Ostrich|Albatross|Condor|Emu
N|Which substance makes leaves green?|Chlorophyll|Melanin|Carotene|Haemoglobin
N|Which insect do beekeepers keep for honey?|Honeybee|Wasp|Bumblebee|Ant
N|What are the small white flowers with a yellow centre that often grow in lawns?|Daisies|Buttercups|Dandelions|Poppies
N|What do many swallows do in autumn?|Fly south|Hibernate|Change colour|Dig a nest underground
S|How many players per team are on the pitch in football?|Eleven|Ten|Twelve|Nine
S|How often are the Summer Olympic Games held?|Every four years|Every two years|Every three years|Every five years
S|How many points is a touchdown worth in American football?|Six|Three|Seven|Two
S|Which sport is played at Wimbledon?|Tennis|Golf|Cricket|Polo
S|How long is a marathon?|42.195 km|40 km|21.1 km|50 km
S|How many rings are in the Olympic symbol?|Five|Four|Six|Seven
S|In which sport can you hit a hole-in-one?|Golf|Tennis|Baseball|Hockey
S|How many players does a basketball team have on the court at once?|Five|Six|Seven|Four
S|What colour is the jersey worn by the overall leader of the Tour de France?|Yellow|Green|Red|White
S|How many squares are on a chessboard?|64|81|100|49
S|In which sport do you hit a shuttlecock?|Badminton|Squash|Table tennis|Tennis
S|In which sport do teams compete for the Stanley Cup?|Ice hockey|Basketball|Baseball|American football
S|In which country did the Olympic Games originate?|Greece|Italy|France|Egypt
S|How many pins are set up in ten-pin bowling?|Ten|Nine|Twelve|Eight
S|Which country won the first football World Cup in 1930?|Uruguay|Brazil|Argentina|Italy
S|How many sets must a man win to win a Grand Slam match?|Three|Two|Four|Five
S|What is the highest possible score with three darts?|180|150|200|120
S|In which sport does 'love' mean zero points?|Tennis|Golf|Cricket|Badminton
S|How many minutes does a regular football match last, without stoppage time?|90|80|100|60
S|In which sport are the terms 'strike' and 'home run' used?|Baseball|Cricket|Golf|Rugby
S|What shape is a rugby ball?|Oval|Round|Square|Flat
S|How many players does a volleyball team have on the court?|Six|Five|Seven|Eight
S|Which city hosted the 2012 Summer Olympics?|London|Paris|Beijing|Madrid
S|How many holes does a standard golf course have?|18|9|12|21
S|In which sport do you do a 'slam dunk'?|Basketball|Volleyball|Tennis|Handball
S|How long is an Olympic swimming pool?|50 metres|25 metres|100 metres|75 metres
S|How long is a half marathon?|21.1 km|10 km|25 km|30 km
S|Which country won the 2010 football World Cup?|Spain|Netherlands|Germany|Brazil
S|Which country won the 2014 football World Cup?|Germany|Argentina|Brazil|Spain
S|Which country won the 2018 football World Cup?|France|Croatia|Belgium|England
S|Which country won the 2022 football World Cup?|Argentina|France|Morocco|Croatia
S|How many players per team are on the ice in ice hockey, including the goalie?|Six|Five|Seven|Eleven
S|On which surface is the French Open (Roland Garros) played?|Clay|Grass|Hard court|Carpet
S|How many players are in a cricket team?|Eleven|Nine|Ten|Twelve
S|In which sport did Lewis Hamilton win seven world titles?|Formula 1|Rallying|MotoGP|Cycling
S|Which sprinter set the 100 metres world record of 9.58 seconds?|Usain Bolt|Carl Lewis|Tyson Gay|Yohan Blake
S|How many points is a red ball worth in snooker?|One|Two|Five|Seven
S|How many players does a rugby union team have on the pitch?|Fifteen|Eleven|Thirteen|Twelve
S|What is the score in tennis called when both players have 40?|Deuce|Love|Advantage|Tiebreak
M|How many strings does a standard guitar have?|Six|Four|Five|Seven
M|Which composer went deaf and still wrote his Ninth Symphony?|Ludwig van Beethoven|Wolfgang Amadeus Mozart|Johann Sebastian Bach|Joseph Haydn
M|How many keys does a standard piano have?|88|76|96|72
M|Which country does the band ABBA come from?|Sweden|Norway|Denmark|Finland
M|Which city did The Beatles come from?|Liverpool|London|Manchester|Birmingham
M|Which instrument is not part of a drum kit?|Violin|Snare drum|Cymbal|Bass drum
M|Who composed the opera 'The Magic Flute'?|Wolfgang Amadeus Mozart|Ludwig van Beethoven|Richard Wagner|Franz Schubert
M|How many lines does a musical staff have?|Five|Four|Six|Seven
M|Which singer was called 'The King of Pop'?|Michael Jackson|Elvis Presley|Prince|Freddie Mercury
M|Which singer was called 'The King of Rock and Roll'?|Elvis Presley|Chuck Berry|Little Richard|Johnny Cash
M|Which band had Freddie Mercury as its lead singer?|Queen|The Rolling Stones|Led Zeppelin|U2
M|Which instrument family does the saxophone belong to?|Woodwind|Brass|Strings|Percussion
M|What does 'forte' mean in music?|Loud|Soft|Fast|Slow
M|How many players are in a string quartet?|Four|Three|Five|Six
M|Which dance originally comes from Argentina?|Tango|Waltz|Salsa|Flamenco
M|Who composed the ballet 'The Nutcracker'?|Pyotr Tchaikovsky|Igor Stravinsky|Sergei Rachmaninoff|Modest Mussorgsky
M|Which instrument has pedals and strings, is plucked with the fingers and is often found in an orchestra?|Harp|Cello|Double bass|Guitar
M|What is the largest string instrument in an orchestra?|Double bass|Cello|Viola|Violin
M|Who composed 'The Four Seasons'?|Antonio Vivaldi|Johann Sebastian Bach|George Frideric Handel|Frédéric Chopin
M|Which Polish composer wrote mainly for the piano?|Frédéric Chopin|Franz Liszt|Johannes Brahms|Edvard Grieg
M|Which country won the 1974 Eurovision Song Contest with 'Waterloo'?|Sweden|Netherlands|United Kingdom|France
M|What is a song for a solo singer in an opera called?|Aria|Chorale|Overture|Finale
M|How many beats does a whole note (semibreve) last in 4/4 time?|Four|Two|Three|One
M|How many strings does a violin have?|Four|Five|Six|Three
M|Which band recorded 'Bohemian Rhapsody'?|Queen|The Beatles|ABBA|Pink Floyd
M|Which singer had a worldwide hit with 'Like a Prayer'?|Madonna|Whitney Houston|Cher|Kylie Minogue
M|Which country did Johann Strauss II, composer of 'The Blue Danube', come from?|Austria|Germany|Hungary|Czech Republic
M|What does 'piano' mean as an instruction in sheet music?|Soft|Loud|Fast|Slow
M|Who composed 'Für Elise'?|Ludwig van Beethoven|Wolfgang Amadeus Mozart|Frédéric Chopin|Johann Sebastian Bach
M|Which singer released the album '21', featuring 'Rolling in the Deep'?|Adele|Amy Winehouse|Lady Gaga|Taylor Swift
M|Which American singer is known as the 'Queen of Soul'?|Aretha Franklin|Whitney Houston|Diana Ross|Tina Turner
M|Which composer toured Europe as a child prodigy and wrote 'Eine kleine Nachtmusik'?|Wolfgang Amadeus Mozart|Joseph Haydn|Franz Schubert|Gustav Mahler
M|Which instrument did Jimi Hendrix play?|Electric guitar|Drums|Piano|Saxophone
M|Which band was made up of John, Paul, George and Ringo?|The Beatles|The Rolling Stones|The Who|The Kinks
M|What is a duet?|A piece for two performers|A piece for one singer|A piece for four string players|A slow dance
M|What is the stick a conductor uses to lead an orchestra called?|Baton|Bow|Drumstick|Plectrum
M|What do you usually play a violin with?|A bow|A plectrum|A small hammer|A drumstick
M|Which style of music originally comes from Jamaica?|Reggae|Tango|Flamenco|Polka
M|Which British singer had a worldwide hit with 'Shape of You'?|Ed Sheeran|Harry Styles|Sam Smith|Lewis Capaldi
F|What colour is Shrek?|Green|Blue|Yellow|Grey
F|What is the name of the toy cowboy in 'Toy Story'?|Woody|Buzz|Andy|Rex
F|In which film does Elsa sing 'Let It Go'?|Frozen|Tangled|Moana|Brave
F|What is the name of the lion cub in 'The Lion King'?|Simba|Nala|Mufasa|Scar
F|Which school of witchcraft and wizardry does Harry Potter attend?|Hogwarts|Durmstrang|Ilvermorny|Beauxbatons
F|Which Steven Spielberg dinosaur film came out in 1993?|Jurassic Park|King Kong|Godzilla|Land of the Lost
F|What is the name of the fish Marlin searches for in the 2003 Pixar film?|Nemo|Dory|Gill|Bruce
F|What is the name of Tintin's dog?|Snowy|Scooby|Odie|Pluto
F|What is the name of Walt Disney's famous mouse?|Mickey Mouse|Jerry|Speedy Gonzales|Stuart Little
F|What colour are the Smurfs?|Blue|Green|Red|Purple
F|Which villain with a permanent grin is Batman's great enemy?|The Joker|Lex Luthor|Magneto|Darth Vader
F|Which 'Star Wars' character reveals 'I am your father'?|Darth Vader|Obi-Wan Kenobi|Yoda|Han Solo
F|What is the name of the town where the Simpsons live?|Springfield|Shelbyville|Riverdale|Quahog
F|In which comic series does Obelix appear?|Asterix|Tintin|Lucky Luke|The Smurfs
F|Which cartoon character asks 'What's up, Doc?'|Bugs Bunny|Daffy Duck|Porky Pig|Tweety
F|Which film award is a golden statuette presented in Hollywood?|Oscar|BAFTA|Palme d'Or|Golden Bear
F|What is the top prize at the Cannes Film Festival called?|Palme d'Or|Golden Lion|Golden Bear|Golden Globe
F|What is the name of the snowman in 'Frozen'?|Olaf|Sven|Kristoff|Hans
F|Which superhero comes from the planet Krypton?|Superman|Spider-Man|Batman|Iron Man
F|What is the name of Harry Potter's owl?|Hedwig|Errol|Pigwidgeon|Fawkes
F|What happens to Pinocchio when he lies?|His nose grows|His ears grow|He turns blue|He shrinks
F|In which fairy tale does a girl lose a glass slipper?|Cinderella|Snow White|Sleeping Beauty|Little Red Riding Hood
F|How many dwarfs live with Snow White?|Seven|Five|Six|Eight
F|Which character lives in a pineapple under the sea?|SpongeBob|Patrick|Squidward|Mr. Krabs
F|What is the name of the grey wizard who helps Frodo in 'The Lord of the Rings'?|Gandalf|Dumbledore|Merlin|Radagast
F|Who is the headmaster of Hogwarts in the first Harry Potter books?|Albus Dumbledore|Severus Snape|Minerva McGonagall|Rubeus Hagrid
F|What kind of animal is Miffy?|A rabbit|A bear|A cat|A mouse
F|Who created Miffy?|Dick Bruna|Beatrix Potter|Roald Dahl|A.A. Milne
F|What is the name of the honey-loving bear from the Hundred Acre Wood?|Winnie-the-Pooh|Paddington|Baloo|Rupert
F|What colour is the Pink Panther?|Pink|Purple|Red|Orange
F|What is the name of the princess in Disney's 'Aladdin'?|Jasmine|Ariel|Belle|Mulan
F|In which Pixar film is a clownfish the main character?|Finding Nemo|Shark Tale|The Little Mermaid|Ice Age
F|What is the name of the mermaid in Disney's 'The Little Mermaid'?|Ariel|Elsa|Moana|Aurora
F|What is the name of Han Solo's spaceship in 'Star Wars'?|Millennium Falcon|Enterprise|Death Star|Nostromo
F|Which superhero is Peter Parker in everyday life?|Spider-Man|Batman|Superman|Iron Man
F|Which actor played Jack in the 1997 film 'Titanic'?|Leonardo DiCaprio|Brad Pitt|Tom Cruise|Matt Damon
F|In which city is the TV series 'Friends' set?|New York|Los Angeles|Chicago|Boston
F|Which film won the very first Oscar for Best Animated Feature?|Shrek|Monsters, Inc.|Ice Age|Spirited Away
F|Which comic cowboy shoots faster than his shadow?|Lucky Luke|Tintin|Asterix|Spirou
F|Which Disney character is a duck in a sailor suit?|Donald Duck|Scrooge McDuck|Gladstone Gander|Gyro Gearloose
F|Which uncle of Donald Duck loves to swim in his money bin?|Scrooge McDuck|Gladstone Gander|Gyro Gearloose|Ludwig Von Drake
F|What are the names of Donald Duck's three nephews?|Huey, Dewey and Louie|Chip, Dale and Dot|Tom, Dick and Harry|Larry, Moe and Curly
F|In which country is the story of Heidi set?|Switzerland|Austria|Germany|Norway
W|What is the chemical formula of water?|H2O|CO2|O2|NaCl
W|Which planet is closest to the Sun?|Mercury|Venus|Mars|Earth
W|What is the largest planet in our solar system?|Jupiter|Saturn|Neptune|Uranus
W|At how many degrees Celsius does water boil at sea level?|100|90|80|120
W|Which planet is known as the Red Planet?|Mars|Venus|Jupiter|Mercury
W|What is the chemical symbol for gold?|Au|Ag|Go|Gd
W|How many planets are in our solar system?|Eight|Nine|Seven|Ten
W|Which gas do people mainly need to breathe in to survive?|Oxygen|Nitrogen|Carbon dioxide|Helium
W|Who came up with the theory of relativity?|Albert Einstein|Isaac Newton|Niels Bohr|Stephen Hawking
W|What does a thermometer measure?|Temperature|Air pressure|Wind speed|Humidity
W|At what temperature does water freeze?|0 °C|−10 °C|4 °C|−4 °C
W|Which planet has the most striking rings?|Saturn|Jupiter|Mars|Venus
W|What is the chemical symbol for iron?|Fe|Ir|In|Zn
W|What is the force that makes things fall to the ground?|Gravity|Magnetism|Friction|Thrust
W|How many degrees are in a right angle?|90|45|180|60
W|What is the unit of electric current?|Ampere|Volt|Watt|Ohm
W|What is the fastest thing in the universe?|Light|Sound|A rocket|A comet
W|What is the closest celestial body to Earth?|The Moon|Mars|The Sun|Venus
W|Which scientist discovered penicillin?|Alexander Fleming|Louis Pasteur|Marie Curie|Robert Koch
W|How many sides does a hexagon have?|Six|Five|Seven|Eight
W|What is the square root of 144?|12|14|11|16
W|Which part of a cell contains the DNA?|The nucleus|The cell membrane|The cytoplasm|The cell wall
W|Which Dutch scientist was one of the first to see bacteria through a microscope he made himself?|Antonie van Leeuwenhoek|Robert Hooke|Galileo Galilei|Louis Pasteur
W|What is 7 times 8?|56|54|48|64
W|What is the chemical symbol for silver?|Ag|Au|Si|Sv
W|What is the chemical symbol for sodium?|Na|N|So|Sd
W|Which gas do plants give off during photosynthesis?|Oxygen|Carbon dioxide|Nitrogen|Hydrogen
W|What is the chemical formula of carbon dioxide?|CO2|CO|C2O|H2O
W|At how many degrees Fahrenheit does water boil at sea level?|212|100|180|32
W|Which scientist described gravity, supposedly after seeing an apple fall?|Isaac Newton|Galileo Galilei|Albert Einstein|Johannes Kepler
W|Who was the first woman to win a Nobel Prize?|Marie Curie|Rosalind Franklin|Lise Meitner|Ada Lovelace
W|What is 15 percent of 200?|30|15|20|35
W|What do the three angles of a triangle add up to?|180°|90°|360°|270°
W|What is the smallest prime number?|2|1|3|0
W|What do you call a number that can only be divided by 1 and itself?|Prime number|Square number|Fraction|Even number
W|What does a barometer measure?|Air pressure|Temperature|Wind speed|Rainfall
W|Which metal is liquid at room temperature?|Mercury|Lead|Tin|Aluminium
W|What is the hardest natural substance?|Diamond|Granite|Iron|Quartz
W|How many atoms make up a water molecule?|Three|Two|Four|Five
T|What is the plural of 'child'?|Children|Childs|Childes|Childrens
T|What is the plural of 'mouse' (the animal)?|Mice|Mouses|Meese|Mousen
T|What is the plural of 'goose'?|Geese|Gooses|Geeses|Goosen
T|What is a synonym for 'fast'?|Quick|Slow|Heavy|Large
T|What is the opposite of 'old'?|Young|Big|Small|Wise
T|What do you call a word that reads the same backwards, like 'level'?|Palindrome|Anagram|Synonym|Homonym
T|What is the past tense of 'run'?|Ran|Runned|Runs|Running
T|What does 'the apple doesn't fall far from the tree' mean?|Children take after their parents|Fruit is healthy|Good things come to those who wait|Don't rush
T|Which of these words is an article?|The|And|On|With
T|How many letters are there in the English alphabet?|26|24|28|25
T|Which spelling is correct?|Necessary|Neccessary|Necesary|Neccesary
T|What does 'to beat around the bush' mean?|To avoid getting to the point|To go hiking|To arrive late|To break something
T|Which of these words is a verb?|Explain|Explanation|Explanatory|Explainer
T|What do you call words with the same meaning?|Synonyms|Antonyms|Homophones|Anagrams
T|What does 'to break the ice' mean?|To get a conversation going|To go skating|To ruin a plan|To cool something down
T|What is the official language of Brazil?|Portuguese|Spanish|English|French
T|What is the past tense of 'go'?|Went|Goed|Gone|Goes
T|What is the sign '?' called?|Question mark|Exclamation mark|Semicolon|Colon
T|What does 'to kill two birds with one stone' mean?|To achieve two things at once|To win a match|To start an argument|To work hard
T|What is the female form of 'lion'?|Lioness|Lionelle|Lionette|Lioner
T|In which language does 'merci' mean thank you?|French|Spanish|Italian|German
T|What does the French word 'papillon' mean?|Butterfly|Paper|Fly|Bee
T|Which of these words is an adjective?|Beautiful|Walk|House|Under
T|What is the plural of 'city'?|Cities|Citys|Cityes|Citties
T|What is the plural of 'knife'?|Knives|Knifes|Knifs|Knive
T|What is the past tense of 'fly'?|Flew|Flied|Flown|Flyed
T|What is the past tense of 'think'?|Thought|Thinked|Thank|Thunk
T|What is the opposite of 'heavy'?|Light|Thick|Hard|Big
T|What does 'to let the cat out of the bag' mean?|To reveal a secret|To rescue a pet|To be lazy|To go shopping
T|What does it mean to buy something 'for a song'?|To buy it very cheaply|To pay a musician|To buy it on credit|To swap it for something
T|What does 'to hit the nail on the head' mean?|To say exactly what is right|To break something|To work hard|To get angry
T|What does 'once in a blue moon' mean?|Very rarely|Every month|At night|When it is cold
T|What does 'a piece of cake' mean?|Something very easy|A dessert|A small part|A celebration
T|What do you call a word with the opposite meaning?|Antonym|Synonym|Homonym|Pseudonym
T|Which punctuation mark goes at the end of an exclamation?|Exclamation mark|Question mark|Comma|Semicolon
T|In which language does 'gracias' mean thank you?|Spanish|Italian|Portuguese|French
T|In which language does 'danke' mean thank you?|German|Swedish|English|Polish
T|Which spelling is correct?|Definitely|Definately|Definitly|Defenitely
T|What is the comparative of 'good'?|Better|Gooder|Best|More good
E|Which country does pizza originally come from?|Italy|Greece|France|Spain
E|What is the main ingredient of guacamole?|Avocado|Tomato|Cucumber|Peas
E|Which plant does chocolate come from?|Cacao tree|Coffee plant|Sugar cane|Vanilla plant
E|Which country does sushi come from?|Japan|China|Thailand|Korea
E|What is tofu made from?|Soybeans|Rice|Milk|Chickpeas
E|Which vegetable is used to make sauerkraut?|White cabbage|Spinach|Endive|Cauliflower
E|Which grain is most bread made from?|Wheat|Rice|Maize|Millet
E|What is hummus mainly made from?|Chickpeas|Lentils|Beans|Potatoes
E|Which cheese has big holes?|Emmental|Brie|Feta|Mozzarella
E|Which city is the Wiener Schnitzel named after?|Vienna|Berlin|Munich|Zurich
E|Which fruit is yellow and curved?|Banana|Lemon|Pear|Pineapple
E|What is the main ingredient of paella?|Rice|Pasta|Potato|Couscous
E|Which country is famous for croissants and baguettes?|France|Italy|Belgium|Austria
E|What is made from grapes?|Wine|Beer|Cider|Sake
E|What is beer mainly made from?|Barley|Rice|Potatoes|Grapes
E|Which herb is typical of pesto?|Basil|Parsley|Dill|Rosemary
E|What colour is a kiwi fruit inside, usually?|Green|Orange|Red|Yellow
E|Which country does the taco come from?|Mexico|Spain|Brazil|Argentina
E|What kind of food is a chanterelle?|A mushroom|A fish|A cheese|A vegetable
E|Which nut is used to make marzipan?|Almond|Walnut|Hazelnut|Peanut
E|Which country is famous for haggis?|Scotland|Ireland|Wales|Iceland
E|What are chips (fries) made from?|Potatoes|Corn|Rice|Flour
E|What is a peanut really?|A legume|A tree nut|A flower seed|A grain
E|Which country is famous for spaghetti?|Italy|Greece|Spain|Turkey
E|Which country does Parmesan cheese come from?|Italy|France|Switzerland|Spain
E|Which country does feta come from?|Greece|Turkey|Italy|Bulgaria
E|Which country does Camembert come from?|France|Belgium|Switzerland|Italy
E|Which country does the stroopwafel come from?|The Netherlands|Belgium|Denmark|Austria
E|What is popcorn made from?|Corn|Rice|Wheat|Barley
E|Which fruit is the main ingredient of ketchup?|Tomato|Red pepper|Strawberry|Beetroot
E|What is butter made from?|Cream|Oil|Cheese|Eggs
E|Which fish is traditionally used in British fish and chips?|Cod|Salmon|Tuna|Trout
E|Which spice mainly gives curry powder its yellow colour?|Turmeric|Saffron|Paprika|Cinnamon
E|Which country does goulash come from?|Hungary|Poland|Austria|Romania
E|Which Spanish dish is a cold tomato soup?|Gazpacho|Paella|Tortilla|Churros
E|Which Japanese dish is noodles served in a rich broth?|Ramen|Sushi|Tempura|Sashimi
E|Which country does kimchi come from?|Korea|Japan|China|Vietnam
E|Which fruit has its seeds on the outside?|Strawberry|Raspberry|Cherry|Grape
E|Which fish does real caviar come from?|Sturgeon|Salmon|Cod|Tuna
E|What is wasabi?|A spicy green paste|A type of rice|A sweet sauce|A Japanese noodle
E|Which country does bratwurst come from?|Germany|Austria|Poland|Switzerland
E|What makes bread dough rise?|Yeast|Salt|Sugar|Butter
B|In which city is the Eiffel Tower?|Paris|Lyon|Brussels|Geneva
B|In which country is the Taj Mahal?|India|Pakistan|Bangladesh|Nepal
B|In which city is the Colosseum?|Rome|Athens|Naples|Istanbul
B|In which country is the ancient rock city of Petra?|Jordan|Egypt|Syria|Lebanon
B|In which country is Machu Picchu?|Peru|Bolivia|Ecuador|Chile
B|Which city does the Christ the Redeemer statue look out over?|Rio de Janeiro|São Paulo|Lisbon|Buenos Aires
B|In which city is the Sagrada Família?|Barcelona|Madrid|Seville|Valencia
B|In which country is the temple complex of Angkor Wat?|Cambodia|Thailand|Vietnam|Laos
B|In which city is the clock tower known as Big Ben?|London|Edinburgh|Dublin|Manchester
B|In which country is Stonehenge?|England|Ireland|Scotland|France
B|In which Italian city is the famous leaning tower?|Pisa|Florence|Venice|Verona
B|Which city is home to the Kremlin and Red Square?|Moscow|Saint Petersburg|Warsaw|Kyiv
B|In which city is the Brandenburg Gate?|Berlin|Munich|Vienna|Hamburg
B|In which city is the Acropolis?|Athens|Rome|Istanbul|Sparta
B|Which colours are on the flag of Japan?|Red and white|Red and yellow|Blue and white|Black and red
B|What is in the middle of Canada's flag?|A maple leaf|A star|A beaver|A pine tree
B|How many stars are on the flag of the United States?|50|48|52|13
B|What are the colours of the Italian flag?|Green, white and red|Red, white and blue|Green, yellow and red|Blue, white and red
B|Which country's flag is a red circle on a green background?|Bangladesh|Japan|Palau|Laos
B|Which country's flag is a red square with a white cross in the middle?|Switzerland|Denmark|Norway|Austria
B|What are the colours of the German flag?|Black, red and gold|Red, white and blue|Black, white and red|Green, white and red
B|Which country's flag features a cedar tree?|Lebanon|Cyprus|Canada|Israel
B|Which country's national anthem is 'La Marseillaise'?|France|Belgium|Switzerland|Canada
B|Which country has the largest population in the world?|India|China|United States|Indonesia
B|What is the currency of Japan?|Yen|Won|Yuan|Ringgit
B|What is the currency of the United Kingdom?|Pound sterling|Euro|Dollar|Krone
B|What is the currency of India?|Rupee|Rupiah|Baht|Dinar
B|What is the currency of Switzerland?|Swiss franc|Euro|Krone|Schilling
B|Which Hindu festival is famous for throwing coloured powder?|Holi|Diwali|Eid|Hanukkah
B|In which country is the Day of the Dead (Día de los Muertos) a famous celebration?|Mexico|Spain|Brazil|Italy
B|Which country celebrates Thanksgiving on the fourth Thursday of November?|United States|Canada|United Kingdom|Australia
B|Which country is famous for its tulip fields and windmills?|The Netherlands|Denmark|Belgium|Switzerland
B|Which of these is NOT part of the United Kingdom?|Republic of Ireland|Wales|Scotland|Northern Ireland
B|Which two countries share the longest international border in the world?|Canada and the United States|Russia and China|Russia and Kazakhstan|Chile and Argentina
B|What is the capital of New Zealand?|Wellington|Auckland|Christchurch|Queenstown
B|Which country is the home of sumo wrestling?|Japan|China|Mongolia|Korea
B|In which city are the headquarters of the United Nations?|New York|Geneva|Brussels|Vienna
B|In which city is the official seat of the European Parliament?|Strasbourg|Brussels|Luxembourg|Geneva
B|Which Paris landmark was built for the 1889 World's Fair?|Eiffel Tower|Arc de Triomphe|Notre-Dame|Louvre Pyramid
B|Which landmark was built in Brussels for the 1958 World's Fair?|Atomium|Manneken Pis|Royal Palace|Berlaymont
B|Which city is home to the statue of a little boy peeing, Manneken Pis?|Brussels|Amsterdam|Antwerp|Copenhagen
B|Which city is home to the Little Mermaid statue?|Copenhagen|Oslo|Stockholm|Hamburg
B|Which city is nicknamed 'the Big Apple'?|New York|Chicago|Los Angeles|Boston
B|Which canal city is famous for its gondolas?|Venice|Amsterdam|Bruges|Stockholm
B|Off the coast of which country is the Great Barrier Reef?|Australia|Indonesia|Philippines|New Zealand
B|In which country is Mount Fuji?|Japan|China|South Korea|Indonesia
B|Which British monarch was crowned in 2023?|Charles III|William V|George VII|Edward IX
B|What is the national animal of Scotland?|The unicorn|The lion|The stag|The eagle
L|How many days are in a leap year?|366|365|364|367
L|How many minutes are in an hour?|60|100|50|90
L|How many seconds are in a minute?|60|100|30|120
L|Which colour do you get when you mix blue and yellow?|Green|Purple|Orange|Brown
L|Which colour do you get when you mix red and white?|Pink|Orange|Purple|Brown
L|How many days does February have in a normal year?|28|29|30|31
L|Roughly how many weeks are in a year?|52|48|50|56
L|How many sides does a triangle have?|Three|Four|Five|Six
L|What is the eighth month of the year?|August|July|September|October
L|How many zeros does a million have?|Six|Five|Seven|Nine
L|What shape is a stop sign?|Octagon|Triangle|Circle|Square
L|How many colours does a rainbow traditionally have?|Seven|Five|Six|Eight
L|How many centimetres are in a metre?|100|10|1000|50
L|How many grams are in a kilogram?|1000|100|500|10000
L|What is the Roman numeral for 10?|X|V|L|C
L|What is the Roman numeral for 50?|L|C|D|X
L|How many players does a game of chess need?|Two|One|Three|Four
L|How many dots are there in total on a standard die?|21|18|24|20
L|Which day comes after Wednesday?|Thursday|Tuesday|Friday|Saturday
L|How many hours are in a day?|24|12|36|48
L|On which date is Halloween?|31 October|1 November|31 December|15 October
L|How many cards are in a standard deck without jokers?|52|54|48|50
L|Which gemstone is the hardest?|Diamond|Ruby|Sapphire|Emerald
L|How many years have you been married at a silver wedding anniversary?|25|10|40|50
L|How many years are in a century?|100|10|1000|50
L|How many months of the year have 31 days?|Seven|Six|Five|Eight
L|How many years are in a decade?|10|100|5|12
L|How many is a dozen?|12|10|20|6
L|Which colour do you get when you mix red and yellow?|Orange|Green|Purple|Brown
L|Which colour do you get when you mix red and blue?|Purple|Green|Orange|Yellow
L|Which emergency number works across the European Union?|112|911|999|110
L|Which number do you call for emergencies in the United States?|911|112|999|000
L|How many sides does an octagon have?|Eight|Six|Ten|Twelve
L|How many minutes are in a quarter of an hour?|15|20|25|10
L|How many corners does a square have?|Four|Three|Five|Six
L|How many days does April have?|30|31|28|29
L|How many years have you been married at a golden wedding anniversary?|50|25|40|60
K|Who painted the 'Mona Lisa'?|Leonardo da Vinci|Michelangelo|Raphael|Rembrandt van Rijn
K|Who painted 'The Starry Night'?|Vincent van Gogh|Claude Monet|Pablo Picasso|Paul Gauguin
K|Which painter cut off part of his own ear?|Vincent van Gogh|Pablo Picasso|Salvador Dalí|Edvard Munch
K|Who painted 'The Scream'?|Edvard Munch|Vincent van Gogh|Gustav Klimt|Egon Schiele
K|Who painted 'The Milkmaid'?|Johannes Vermeer|Rembrandt van Rijn|Jan Steen|Frans Hals
K|Which Spanish artist painted 'Guernica'?|Pablo Picasso|Salvador Dalí|Joan Miró|Francisco Goya
K|Which painter is famous for his melting clocks?|Salvador Dalí|René Magritte|Pablo Picasso|Piet Mondrian
K|Which Dutch artist painted blocks of red, yellow and blue between black lines?|Piet Mondrian|Wassily Kandinsky|Mark Rothko|M.C. Escher
K|Which artist is famous for impossible staircases and interlocking figures?|M.C. Escher|Piet Mondrian|Andy Warhol|Vincent van Gogh
K|Who painted the ceiling of the Sistine Chapel?|Michelangelo|Leonardo da Vinci|Raphael|Donatello
K|In which museum does the 'Mona Lisa' hang?|The Louvre|The Rijksmuseum|The Prado|The Uffizi
K|Who wrote 'Romeo and Juliet'?|William Shakespeare|Charles Dickens|Jane Austen|Oscar Wilde
K|Who wrote 'Pride and Prejudice'?|Jane Austen|Charlotte Brontë|Emily Brontë|George Eliot
K|Who wrote 'The Very Hungry Caterpillar'?|Eric Carle|Dr. Seuss|Maurice Sendak|Julia Donaldson
K|Who wrote the Harry Potter books?|J.K. Rowling|Roald Dahl|J.R.R. Tolkien|C.S. Lewis
K|Who wrote 'Charlie and the Chocolate Factory'?|Roald Dahl|Astrid Lindgren|Enid Blyton|Lewis Carroll
K|Which Swedish author created Pippi Longstocking?|Astrid Lindgren|Selma Lagerlöf|Tove Jansson|Enid Blyton
K|Which Danish author wrote 'The Ugly Duckling'?|Hans Christian Andersen|The Brothers Grimm|Charles Perrault|Roald Dahl
K|Who wrote 'Don Quixote'?|Miguel de Cervantes|Dante Alighieri|Victor Hugo|Homer
K|Which Greek epic tells of the long journey home of Odysseus?|The Odyssey|The Iliad|The Aeneid|The Divine Comedy
K|Which Belgian painter wrote 'Ceci n'est pas une pipe' under a pipe?|René Magritte|James Ensor|Paul Delvaux|Peter Paul Rubens
K|Which Flemish Baroque painter is famous for his full-figured women?|Peter Paul Rubens|Jan van Eyck|Pieter Bruegel the Elder|Hieronymus Bosch
K|Who painted 'The Garden of Earthly Delights'?|Hieronymus Bosch|Rembrandt van Rijn|Pieter Bruegel the Elder|Jan Steen
K|What is a sonnet?|A poem of fourteen lines|A play in five acts|A short story|A song for a choir
K|What is the famous Greek statue of a woman without arms in the Louvre called?|Venus de Milo|Winged Victory of Samothrace|David|The Thinker
K|Who made the sculpture 'The Thinker'?|Auguste Rodin|Michelangelo|Donatello|Henry Moore
K|In which city is Michelangelo's original statue of 'David'?|Florence|Rome|Venice|Milan
K|Who wrote the novel '1984'?|George Orwell|Aldous Huxley|Ray Bradbury|H.G. Wells
K|Who wrote 'Alice's Adventures in Wonderland'?|Lewis Carroll|Charles Dickens|Beatrix Potter|Mark Twain
K|Which artist is famous for paintings of Campbell's soup cans?|Andy Warhol|Roy Lichtenstein|Jackson Pollock|Keith Haring
K|Who wrote 'The Hobbit'?|J.R.R. Tolkien|C.S. Lewis|Terry Pratchett|Philip Pullman
R|What is the name of the star at the centre of our solar system?|The Sun|Sirius|Polaris|Vega
R|Which planet is farthest from the Sun?|Neptune|Uranus|Saturn|Jupiter
R|What is the name of the galaxy we live in?|The Milky Way|Andromeda|The Great Bear|Orion
R|How long does Earth take to go once around the Sun?|About a year|A day|A month|A week
R|How long does Earth take to spin once on its axis?|About a day|A year|A month|An hour
R|Which planet is the largest after Jupiter?|Saturn|Neptune|Earth|Uranus
R|Which planet is the hottest in our solar system?|Venus|Mercury|Mars|Jupiter
R|Which body has no longer counted as a planet since 2006?|Pluto|Ceres|Eris|Mercury
R|Who was the first woman in space?|Valentina Tereshkova|Sally Ride|Yuri Gagarin|Mae Jemison
R|What was the name of the first artificial satellite, launched in 1957?|Sputnik 1|Apollo 1|Explorer 1|Vostok 1
R|Which mission first landed people on the Moon in 1969?|Apollo 11|Apollo 13|Gemini 4|Sputnik 2
R|What do you measure in light-years?|Distance|Time|Speed|Brightness
R|What is a shooting star really?|A meteor burning up in the atmosphere|A star falling apart|A colliding comet|A satellite
R|Who was the second person to walk on the Moon?|Buzz Aldrin|Michael Collins|John Glenn|Alan Shepard
R|On which planet does the Great Red Spot, a huge storm, rage?|Jupiter|Mars|Saturn|Neptune
R|What is the international space station orbiting Earth called?|ISS|Mir|Skylab|Hubble
R|Which space telescope has been orbiting Earth since 1990?|Hubble|James Webb|Kepler|Spitzer
R|Which space telescope was launched on Christmas Day 2021?|James Webb|Hubble|Kepler|Spitzer
R|How many moons does Mars have?|Two|One|None|Four
R|Which planet spins on its side as it orbits the Sun?|Uranus|Neptune|Venus|Saturn
R|In which constellation is the North Star?|Ursa Minor|Ursa Major|Orion|Cassiopeia
R|What is it called when the Moon blocks the Sun from our view?|Solar eclipse|Lunar eclipse|Supernova|Solstice
R|Which planet is also called the evening star?|Venus|Mars|Jupiter|Mercury
R|What was the name of the spacecraft that took Yuri Gagarin into space in 1961?|Vostok 1|Apollo 1|Sputnik 1|Soyuz 1
Z|How many teeth does an adult usually have, including wisdom teeth?|32|28|30|36
Z|How many baby teeth does a child usually have?|20|24|16|28
Z|Which organ pumps blood around the body?|The heart|The lungs|The liver|The kidneys
Z|Which organs filter the blood and make urine?|The kidneys|The liver|The stomach|The spleen
Z|Where is the smallest bone in your body?|In the ear|In the toe|In the finger|In the nose
Z|What is the longest bone in the human body?|The thigh bone (femur)|The shin bone|The upper arm bone|The collarbone
Z|Which blood type is known as the universal donor?|O negative|AB positive|A positive|B negative
Z|Which vitamin does your skin make in sunlight?|Vitamin D|Vitamin C|Vitamin A|Vitamin B12
Z|Which vitamin are oranges rich in?|Vitamin C|Vitamin D|Vitamin K|Vitamin E
Z|What is the substance in red blood cells that carries oxygen?|Haemoglobin|Melanin|Insulin|Keratin
Z|Which hormone lowers the amount of sugar in your blood?|Insulin|Adrenaline|Melatonin|Cortisol
Z|Which is the largest muscle in the human body?|The gluteus maximus|The biceps|The heart muscle|The calf muscle
Z|How many chambers does the human heart have?|Four|Two|Three|Six
Z|Which organ makes bile and is the largest organ in your abdomen?|The liver|The stomach|The spleen|The pancreas
Z|What is the coloured part of your eye called?|Iris|Pupil|Retina|Cornea
Z|What is the black circle in the middle of your eye called?|Pupil|Iris|Lens|Retina
Z|What is the normal human body temperature, roughly?|37 °C|35 °C|39 °C|40 °C
Z|What are the blood vessels that carry blood away from the heart called?|Arteries|Veins|Lymph vessels|Nerves
Z|Roughly how much blood does an adult have?|5 litres|2 litres|10 litres|1 litre
Z|Where does your body make red blood cells?|In the bone marrow|In the heart|In the lungs|In the stomach
Z|Where is the Achilles tendon?|Just above the heel|In the knee|In the shoulder|In the wrist
Z|What does the skull protect?|The brain|The heart|The lungs|The stomach
Z|How many ribs does a person usually have?|24|20|12|32
Z|What does a vaccine do?|It teaches your immune system to recognise a germ|It kills all bacteria|It lowers a fever|It replaces blood
V|Which brothers made the first powered flight in 1903?|The Wright brothers|The Brothers Grimm|The Lumière brothers|The Montgolfier brothers
V|Who is usually credited with inventing the telephone?|Alexander Graham Bell|Thomas Edison|Guglielmo Marconi|Samuel Morse
V|Which Dutch scientist invented the pendulum clock?|Christiaan Huygens|Galileo Galilei|Isaac Newton|Robert Hooke
V|Which Scottish inventor improved the steam engine and gave his name to the unit of power?|James Watt|Isaac Newton|George Stephenson|Michael Faraday
V|What does 'www' stand for?|World Wide Web|Wide World Web|Web World Wide|World Web Wide
V|Which Briton invented the World Wide Web?|Tim Berners-Lee|Bill Gates|Steve Jobs|Alan Turing
V|What is the unit of electrical voltage?|Volt|Watt|Ohm|Newton
V|What is the unit of force?|Newton|Joule|Pascal|Watt
V|Which device turns sound into an electrical signal?|Microphone|Loudspeaker|Amplifier|Battery
V|Which company introduced the compact cassette in 1963?|Philips|Sony|Grundig|Panasonic
V|Which two companies developed the CD together?|Philips and Sony|Apple and IBM|Samsung and LG|Nokia and Ericsson
V|How many bits are in a byte?|Eight|Four|Ten|Sixteen
V|Which digits does a computer use internally?|Zeros and ones|The digits 0 to 9|Roman numerals|Only even numbers
V|What does 'GPS' stand for?|Global Positioning System|General Position Service|Global Path Sensor|Geo Pointing System
V|What does a wind turbine turn into electricity?|The movement of the wind|Sunlight|Heat from the ground|Tides
V|Which metal is widely used in electrical cables because it conducts electricity well?|Copper|Lead|Iron|Zinc
V|Which canal connects the Mediterranean Sea and the Red Sea?|Suez Canal|Panama Canal|Kiel Canal|Corinth Canal
V|Which inventor is famous for a practical light bulb and the phonograph?|Thomas Edison|Nikola Tesla|Alexander Graham Bell|Michael Faraday
V|In which year did the first iPhone come out?|2007|2004|2010|2001
V|Who wrote a program for Charles Babbage's calculating machine back in the 19th century?|Ada Lovelace|Grace Hopper|Marie Curie|Alan Turing
V|What is the system of raised dots that blind people read by touch called?|Braille|Morse|Semaphore|Sign language
V|Which code uses short and long signals, such as three short, three long, three short for SOS?|Morse code|Braille|Binary code|Barcode
D|Which mammal lays eggs?|Platypus|Dolphin|Bat|Kangaroo
D|What is a young dog called?|Puppy|Cub|Calf|Foal
D|What is a young lion called?|Cub|Puppy|Calf|Foal
D|Which animal can change colour to blend in with its surroundings?|Chameleon|Iguana|Crocodile|Tortoise
D|How many legs does a butterfly have?|Six|Four|Eight|Ten
D|What does a koala mainly eat?|Eucalyptus leaves|Bamboo|Grass|Insects
D|What is the largest land animal?|African elephant|Rhinoceros|Hippopotamus|Giraffe
D|What is the tallest animal in the world?|Giraffe|Elephant|Ostrich|Moose
D|Which flightless bird breeds in Antarctica?|Emperor penguin|Albatross|Petrel|Gannet
D|What do you call animals that only eat plants?|Herbivores|Carnivores|Omnivores|Insectivores
D|What do you call an animal that eats both plants and meat?|Omnivore|Herbivore|Carnivore|Scavenger
D|Which snake is the longest in the world?|Reticulated python|Anaconda|Cobra|Boa constrictor
D|Where does a baby kangaroo grow up?|In its mother's pouch|In a nest|In a burrow|On its mother's back
D|How many arms does an octopus have?|Eight|Six|Ten|Twelve
D|Which animal is called the ship of the desert?|Camel|Horse|Donkey|Elephant
D|How does a fish breathe?|With gills|With lungs|With a blowhole|With its fins
D|Which of these animals hibernates?|Hedgehog|Fox|Rabbit|Deer
D|What is the sound a donkey makes called?|Bray|Neigh|Moo|Bleat
D|What is the sound a horse makes called?|Neigh|Bray|Moo|Bleat
D|What is a group of fish swimming together called?|School|Herd|Pack|Swarm
D|What is the largest big cat?|Tiger|Lion|Jaguar|Leopard
D|How many humps does a dromedary have?|One|Two|Three|None
D|Where do polar bears live in the wild?|Around the North Pole|In Antarctica|In the Himalayas|In the Sahara
D|What is the stage between caterpillar and butterfly called?|Pupa|Larva|Egg|Nymph
D|Which animal can shed its tail to escape?|Lizard|Snake|Frog|Tortoise
D|What is a male duck called?|Drake|Gander|Cockerel|Ram
D|What is a female pig called?|Sow|Ewe|Mare|Hind`;
  let QS = null;
  const questions = () => QS || (QS = (App.lang === 'nl' ? RAW : RAW_EN).trim().split('\n').map((l) => { const [c, q, ...a] = l.split('|'); return { c, q, a }; }));
  const SECS = 15, PER_ROUND = 10, PER_PLAYER = 5, RACE = 60;
  /* The values players may change in the Sandbox (App.tune, docs/game-contract.md). The levels and your own quizzes keep
     their own time per question; the number of questions only changes the regular round. */
  const TUNE = [
    { key: 'secs', name: T('Time per question', 'Tijd per vraag'), min: 3, max: 60, step: 1, def: SECS, fmt: (v) => v + ' s' },
    { key: 'count', name: T('Questions per round', 'Vragen per ronde'), min: 3, max: 40, step: 1, def: PER_ROUND, restart: true },
    { key: 'race', name: T('Time race length', 'Duur van de tijdrace'), min: 15, max: 180, step: 5, def: RACE, fmt: (v) => v + ' s' },
    { key: 'lives', name: T('Lives in sudden death', 'Levens bij sudden death'), desc: T('How many mistakes end a sudden death round.', 'Na hoeveel fouten een sudden death-ronde stopt.'), min: 1, max: 5, step: 1, def: 1 },
    { key: 'jokers', name: T('50:50 jokers', '50:50-jokers'), desc: T('Each one takes away two wrong answers.', 'Elke joker haalt twee foute antwoorden weg.'), min: 0, max: 5, step: 1, def: 0, restart: true },
    { key: 'speed', name: T('Speed bonus', 'Snelheidsbonus'), desc: T('The most you earn for answering at once.', 'Het meeste dat je krijgt als je meteen antwoordt.'), min: 0, max: 300, step: 10, def: 100 },
  ];
  const variant = (ctx, k, d, ok) => {
    const lk = ctx.session && ctx.session.options;
    if (lk && k in lk) return ctx.option(k, d);
    if (ctx.mode !== 'solo') return d;
    const v = ctx.setting(k, d);
    return v === d || (ok && !ok.includes(v)) ? d : ctx.option(k, d);
  };
  const variantSeg = (ctx, k, opts, d) => ctx.mode !== 'solo' ? null : ctx.choice(opts, (opts.find((o) => o[0] === ctx.setting(k, d)) || [d])[0], (nv) => { ctx.setSetting(k, nv); ctx.clearSave(); ctx.restart(); }, k);

  // Levels: first a round of everything, then theme worlds, and finally more questions, less time and fewer mistakes.
  const WORLDS = [[T('Warm-up', 'Opwarmen'), 1], [T('Globetrotter', 'Wereldburger'), 13], [T('Nature Buff', 'Natuurkenner'), 25], [T('Free Time', 'Vrije tijd'), 37], [T('Quiz Champion', 'Quizkampioen'), 49]];
  const LV_CATS = ['L', 'A', 'N', 'S', 'M', 'F', 'W', 'T', 'E', 'B', 'D', 'K'];
  /* Endless levels (after the fixed 60): mixed questions dealt from one shuffled deck of the whole pool, so no question
     comes back until the deck (about 580 questions, some 45 levels) is used up. The questions per level rise from 10
     towards 15 and the time per question shrinks from 9 towards 7 seconds; one or two mistakes are allowed in turn. */
  const endQ = (k) => Math.round(App.levels.grow(k, 10, 15.4, 40));
  function endlessCfg(k) {
    let deal = 0;
    for (let i = 1; i < k; i++) deal += endQ(i);
    const q = endQ(k);
    return { q, need: q - App.levels.cycle(k, [2, 1]), secs: Math.round(App.levels.grow(k, 9, 6.6, 40)), deal };
  }
  /** The endless questions: from position deal on in a deck of all questions, reshuffled (fixed) for every pass. */
  function dealt(src, deal, n) {
    const out = [], L = src.length, decks = {};
    const deck = (pass) => decks[pass] || (decks[pass] = App.makeRng(App.hash('quiz:deck:' + pass)).shuffle(src.slice()));
    for (let p = deal; out.length < n && p < deal + n + L; p++) {
      const q = deck(Math.floor(p / L))[p % L];
      if (!out.includes(q)) out.push(q);
    }
    return out;
  }
  function levelCfg(n, ek) {
    const w = Math.floor((n - 1) / 12), k = (n - 1) % 12;
    let cat, q, need, secs, deal;
    if (ek) { cat = 'mix'; ({ q, need, secs, deal } = endlessCfg(ek)); }
    else if (w === 0) { cat = LV_CATS[k]; q = 6; need = k < 6 ? 4 : 5; secs = 15; }
    else if (w === 1) { cat = ['A', 'G', 'B', 'K'][k % 4]; q = 8; need = k < 6 ? 5 : 6; secs = k < 6 ? 15 : 12; }
    else if (w === 2) { cat = ['N', 'D', 'R', 'Z', 'W', 'V'][k % 6]; q = 8; need = 6; secs = 12; }
    else if (w === 3) { cat = ['S', 'M', 'F', 'E', 'T', 'L'][k % 6]; q = 10; need = k < 6 ? 7 : 8; secs = k < 6 ? 12 : 10; }
    else { cat = 'mix'; q = 10; need = k < 4 ? 8 : 9; secs = k < 6 ? 10 : 8; }
    const name = cat === 'mix' ? T('mixed questions', 'gemengde vragen') : CATS[cat];
    return {
      options: Object.assign({ cat, n: q, need, secs }, ek ? { deal } : {}),
      goal: T(`${need} of ${q} correct · ${name} · ${secs} s per question`, need + ' van de ' + q + ' goed · ' + name + ' · ' + secs + ' s per vraag'),
      pass: (r) => !!r.data && r.data.right >= need,
      stars: (r) => (r.data.right >= q ? 3 : r.data.right >= need + Math.ceil((q - need) / 2) ? 2 : 1),
      ...(ek ? { starsText: T('Stars: 3★ all ' + q + ' correct · 2★ ' + (need + Math.ceil((q - need) / 2)) + ' correct', 'Sterren: 3★ alle ' + q + ' goed · 2★ ' + (need + Math.ceil((q - need) / 2)) + ' goed') } : {}),
    };
  }

  // Card colour and icon per category (viewBox 24, strokes in currentColor).
  const CAT_COL = { A: '#3A78C9', G: '#A8743F', N: '#4E9F5E', S: '#D6453D', M: '#7B5CC8', F: '#E0679A', W: '#2E9C9A', T: '#22324F', E: '#EE8E33', B: '#C99A1E', L: '#55607A', K: '#B5466B', R: '#3B3F8F', Z: '#B8562E', V: '#5C6B7A', D: '#6E8E3A' };
  const CAT_ICON = {
    A: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c3 3 3 14 0 17M12 3.5c-3 3-3 14 0 17"/>',
    G: '<path d="M7 3.5h10M7 20.5h10M8 3.5c0 5 8 5.5 8 8.5s-8 3.5-8 8.5M16 3.5c0 5-8 5.5-8 8.5s8 3.5 8 8.5"/>',
    N: '<path d="M5 19C5 10 10 5 19.5 4.5 19.5 14 14 19 5 19z"/><path d="M5 19l8.5-8.5"/>',
    S: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5l3.6 2.6-1.4 4.2H9.8l-1.4-4.2z"/><path d="M12 3.5v4M15.6 10.1l4-1M14.2 14.3l2.4 3.6M9.8 14.3l-2.4 3.6M8.4 10.1l-4-1"/>',
    M: '<path d="M9 17.5V5.5l10-2v12"/><circle cx="6.5" cy="17.5" r="2.5"/><circle cx="16.5" cy="15.5" r="2.5"/>',
    F: '<rect x="3.5" y="9" width="17" height="11" rx="1.5"/><path d="M3.5 9l16-4.5.8 3M8 7.7l2.6 3.3M13 6.3l2.6 3.3"/>',
    W: '<path d="M9.5 3.5h5M10.5 3.5v6l-5.5 9a1.6 1.6 0 0 0 1.4 2.4h11.2a1.6 1.6 0 0 0 1.4-2.4l-5.5-9v-6M7.5 15h9"/>',
    T: '<path d="M4 5.5h16v10H11l-4.5 3.5v-3.5H4z"/><path d="M8.5 12.5l2-5 2 5M9.2 11h2.6M14.5 9.5h2.5v3"/>',
    E: '<path d="M7 3.5v7a2 2 0 0 1-4 0v-7M5 3.5v17M16 20.5v-17c2.5 0 4 3 4 7h-4"/>',
    B: '<path d="M10 20.5l1-8h2l1 8z"/><path d="M12 11.5L6 5.5M12 11.5l6-6M12 11.5L6 17.5M12 11.5l6 6"/>',
    L: '<path d="M9 17.5h6M10 20.5h4M12 3.5a6 6 0 0 0-3.5 10.9c.4.4.5 1 .5 1.6v1.5h6V16c0-.6.1-1.2.5-1.6A6 6 0 0 0 12 3.5z"/>',
    K: '<path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.4 0 2-1 1.6-2-.5-1.2.3-2.5 1.7-2.5H17a3.5 3.5 0 0 0 3.5-3.5c0-5-3.8-9-8.5-9z"/><circle cx="8" cy="11" r="1.2"/><circle cx="11.5" cy="7.5" r="1.2"/><circle cx="16" cy="9" r="1.2"/>',
    R: '<path d="M12 3c3 2.5 4.5 6 4 11H8c-.5-5 1-8.5 4-11z"/><circle cx="12" cy="9.5" r="1.6"/><path d="M8 14l-2.5 3 .5 2.5 3-2M16 14l2.5 3-.5 2.5-3-2M10.5 17.5l1.5 3.5 1.5-3.5"/>',
    Z: '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/><path d="M6 12.5h3l1.5-2.5 2 4.5 1.5-2h4"/>',
    V: '<circle cx="12" cy="12" r="3"/><path d="M12 3.5V6M12 18v2.5M3.5 12H6M18 12h2.5M6 6l1.8 1.8M16.2 16.2L18 18M6 18l1.8-1.8M16.2 7.8L18 6"/>',
    D: '<circle cx="7" cy="10" r="1.8"/><circle cx="10.5" cy="6.5" r="1.8"/><circle cx="14.5" cy="6.5" r="1.8"/><circle cx="18" cy="10" r="1.8"/><path d="M12 11.5c-3 0-5.5 3.5-5.5 6 0 1.5 1.2 2.5 2.7 2.2 1-.2 1.8-.7 2.8-.7s1.8.5 2.8.7c1.5.3 2.7-.7 2.7-2.2 0-2.5-2.5-6-5.5-6z"/>',
  };
  const OPT_COL = ['#D6453D', '#3A78C9', '#F2C641', '#4E9F5E'];

  const css = `
  .qz-card { width: min(100%, 560px); display: flex; flex-direction: column; gap: 14px; }
  .qz-qc { position: relative; border: 2px solid var(--ill-ink); border-radius: 14px; background: var(--p-paper); box-shadow: 0 5px 0 var(--ill-shadow); overflow: hidden; color: #231F2A; animation: qzDeal .4s var(--ease) both; }
  [data-theme="dark"] .qz-qc { box-shadow: 0 5px 0 rgba(0,0,0,.55); }
  @keyframes qzDeal { from { transform: translateY(14px) rotate(-2deg); opacity: 0; } to { transform: none; opacity: 1; } }
  .qz-head { display: flex; align-items: center; gap: 10px; padding: 10px 14px; background: var(--cc); border-bottom: 2px solid var(--ill-ink); color: #fff;
    background-image: radial-gradient(circle at 1px 1px, rgba(255,255,255,.18) 1.4px, transparent 1.8px); background-size: 10px 10px; }
  .qz-badge { flex: none; width: 34px; height: 34px; border-radius: 50%; background: var(--p-paper); border: 2px solid var(--ill-ink); display: grid; place-items: center; color: var(--cc); box-shadow: 0 2px 0 rgba(35,31,42,.35); }
  .qz-badge svg { width: 20px; height: 20px; stroke-width: 2.1; }
  .qz-cat { font-size: 12px; font-weight: 800; text-transform: uppercase; letter-spacing: .08em; text-shadow: 0 1.5px 0 rgba(35,31,42,.35); }
  .qz-num { margin-left: auto; font-size: 12px; font-weight: 750; padding: 3px 9px; border-radius: 99px; background: rgba(35,31,42,.28); white-space: nowrap; }
  .qz-body { padding: 14px 16px 16px; display: flex; flex-direction: column; gap: 12px; }
  .qz-time { height: 12px; border-radius: 99px; background: var(--p-cream); border: 2px solid var(--ill-ink); overflow: hidden; }
  .qz-time i { display: block; height: 100%; width: 100%; background: var(--cc); transform-origin: left; background-image: repeating-linear-gradient(-45deg, rgba(255,255,255,.25) 0 5px, transparent 5px 10px); }
  .qz-time.low i { background-color: var(--p-red); }
  .qz-q { font-size: clamp(19px, 5vw, 23px); font-weight: 720; letter-spacing: -.02em; line-height: 1.3; margin: 0; min-height: 2.6em; text-wrap: balance; }
  .qz-opts { display: grid; gap: 9px; }
  .qz-opts button { display: flex; align-items: center; gap: 12px; min-height: 54px; padding: 9px 14px 9px 9px; border-radius: 11px; border: 2px solid var(--ill-ink); background: var(--p-paper); box-shadow: 0 3px 0 var(--ill-shadow); text-align: left; font-size: 15.5px; font-weight: 620; cursor: pointer; color: #231F2A; transition: background .15s, transform .08s, box-shadow .08s, opacity .2s; }
  [data-theme="dark"] .qz-opts button { box-shadow: 0 3px 0 rgba(0,0,0,.55); }
  @media (hover: hover) { .qz-opts button:hover { transform: translateY(-1px); background: #fff; } }
  .qz-opts button:active { transform: translateY(2px); box-shadow: 0 1px 0 var(--ill-shadow); }
  .qz-opts button kbd { flex: none; width: 30px; height: 30px; border-radius: 8px; display: grid; place-items: center; background: var(--oc); border: 2px solid var(--ill-ink); font: 800 13px var(--font); color: #fff; text-shadow: 0 1px 0 rgba(35,31,42,.4); }
  .qz-opts button:nth-child(3) kbd { color: #231F2A; text-shadow: none; }
  .qz-opts.locked button { pointer-events: none; }
  .qz-opts button.ok { background: #D7EFD9; animation: qz-bump .35s var(--ease); }
  /* a smaller bump than the shared one: at 1.12 a full-width answer sticks out past a phone's edge and the page scrolls sideways */
  @keyframes qz-bump { 40% { transform: scale(1.035); } }
  .qz-opts button.ok kbd { background: var(--p-green); color: #fff; }
  .qz-opts button.bad { background: #F7D3CF; animation: shake .35s; }
  .qz-opts button.bad kbd { background: var(--p-red); color: #fff; }
  .qz-opts button.dim { background: #E6DDCB; color: #7D7484; box-shadow: none; transform: translateY(2px); }
  .qz-opts button.dim kbd { opacity: .45; }
  .qz-fb { min-height: 40px; display: flex; align-items: center; justify-content: space-between; gap: 10px; font-size: 14px; color: var(--muted); }
  .qz-fb b.ok { color: var(--ok); } .qz-fb b.bad { color: var(--bad); }
  .qz-fb .gain { font-weight: 800; color: #231F2A; padding: 3px 10px; border-radius: 99px; background: var(--p-yellow); border: 2px solid var(--ill-ink); animation: pop .3s var(--ease); }
  .qz-pass { display: flex; flex-direction: column; align-items: center; gap: 12px; text-align: center; width: min(100%, 420px); padding: 26px 20px; border: 1px solid var(--line); border-radius: var(--r); background: var(--surface); box-shadow: var(--shadow-sm); animation: rise .3s var(--ease); }
  .qz-pass .av { width: 64px; height: 64px; border-radius: 50%; display: grid; place-items: center; font-size: 34px; }
  .qz-pass h3 { margin: 0; font-size: 19px; letter-spacing: -.02em; }
  .qz-pass p { margin: 0; color: var(--muted); font-size: 14px; }
  .qz-board { width: 100%; display: flex; flex-direction: column; gap: 6px; }
  .qz-board div { display: flex; align-items: center; gap: 10px; padding: 8px 12px; border-radius: 11px; background: var(--surface-2); font-size: 14px; text-align: left; }
  .qz-board div.me { box-shadow: inset 0 0 0 1.5px var(--accent); }
  .qz-board div b { margin-left: auto; font-variant-numeric: tabular-nums; }
  .qz-board div i { width: 8px; height: 8px; border-radius: 50%; flex: none; }
  .qz-who { display: flex; align-items: center; gap: 8px; font-size: 14px; color: var(--muted); } .qz-who b { color: var(--ink); }
  .qz-who i { width: 10px; height: 10px; border-radius: 50%; }
  `;

  /* ---------- Make: a quiz of your own (js/core/creator.js) ----------
     data: { v: 1, topic: 'Family' (optional), secs: 10 | 15 | 20 | 30, mix: true, qs: [{ q, a: [2 to 4 answers], ok: index of the right one, c: category key or '' }] }
     The check is 'valid': the questions are the creation. */
  const MK = { MIN: 5, MAX: 50, QLEN: 140, ALEN: 60, TOPIC: 24, SECS: [10, 15, 20, 30] };
  /** Control characters and invisible direction marks have no place in a quiz. */
  const MK_BAD = { test: (s) => App.creator.badChars(s) };
  const mkClean = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  const mkKey = (s) => mkClean(s).toLowerCase();
  const blankQ = () => ({ q: '', a: ['', '', '', ''], ok: 0, c: '' });
  /** Problems of one question, in words (also for the inline hints in the editor). */
  function qProblems(q) {
    const e = [];
    if (!q || typeof q !== 'object' || typeof q.q !== 'string' || !Array.isArray(q.a) || q.a.some((x) => typeof x !== 'string')) return [T('This question is damaged.', 'Deze vraag is beschadigd.')];
    const qt = mkClean(q.q), ans = q.a.map(mkClean);
    if (qt.length < 3) e.push(T('Type the question.', 'Typ de vraag.'));
    else if (qt.length > MK.QLEN) e.push(T(`The question can be at most ${MK.QLEN} characters.`, `De vraag mag maximaal ${MK.QLEN} tekens zijn.`));
    if (q.a.length < 2 || q.a.length > 4) e.push(T('Give 2 to 4 answers.', 'Geef 2 tot 4 antwoorden.'));
    else if (ans.some((x) => !x)) e.push(T('Fill in every answer, or remove the empty one.', 'Vul elk antwoord in, of haal het lege weg.'));
    if (ans.some((x) => x.length > MK.ALEN)) e.push(T(`An answer can be at most ${MK.ALEN} characters.`, `Een antwoord mag maximaal ${MK.ALEN} tekens zijn.`));
    if (new Set(ans.filter(Boolean).map((x) => x.toLowerCase())).size !== ans.filter(Boolean).length) e.push(T('Two answers are the same.', 'Twee antwoorden zijn gelijk.'));
    if (!Number.isInteger(q.ok) || q.ok < 0 || q.ok >= q.a.length) e.push(T('Mark exactly one answer as the right one.', 'Markeer precies één antwoord als het goede.'));
    if (MK_BAD.test(q.q) || q.a.some((x) => MK_BAD.test(x))) e.push(T('There is an invisible or control character in it.', 'Er zit een onzichtbaar teken of stuurteken in.'));
    if (q.c != null && q.c !== '' && !CATS[q.c]) e.push(T('Unknown category.', 'Onbekende categorie.'));
    return e;
  }
  function validateQuiz(d) {
    if (!d || typeof d !== 'object' || !Array.isArray(d.qs)) return [T('This quiz is damaged.', 'Deze quiz is beschadigd.')];
    const e = [];
    const n = d.qs.length;
    if (n < MK.MIN) e.push(T(`Make at least ${MK.MIN} questions (${n} now).`, `Maak minstens ${MK.MIN} vragen (nu ${n}).`));
    if (n > MK.MAX) e.push(T(`Use at most ${MK.MAX} questions.`, `Gebruik maximaal ${MK.MAX} vragen.`));
    if (!MK.SECS.includes(d.secs)) e.push(T('Pick the time per question.', 'Kies de tijd per vraag.'));
    if (d.topic != null && (typeof d.topic !== 'string' || mkClean(d.topic).length > MK.TOPIC || MK_BAD.test(d.topic))) e.push(T(`The topic can be at most ${MK.TOPIC} characters.`, `Het onderwerp mag maximaal ${MK.TOPIC} tekens zijn.`));
    const bad = [];
    d.qs.slice(0, MK.MAX + 1).forEach((q, i) => { const p = qProblems(q); if (p.length) bad.push(i + 1); });
    if (bad.length) e.push(T('Check question ' + bad.slice(0, 5).join(', ') + (bad.length > 5 ? '…' : '') + '.', 'Kijk vraag ' + bad.slice(0, 5).join(', ') + (bad.length > 5 ? '…' : '') + ' na.'));
    else {
      const keys = d.qs.map((q) => mkKey(q.q));
      const dup = keys.findIndex((k, i) => keys.indexOf(k) !== i);
      if (dup >= 0) e.push(T(`Question ${dup + 1} is asked twice.`, `Vraag ${dup + 1} komt twee keer voor.`));
    }
    return e;
  }
  /** Questions of a creation in the shape the game plays: the right answer first, as in the built-in bank. */
  function customQuestions(d) {
    const topic = mkClean(d.topic);
    return d.qs.map((q) => {
      const a = q.a.map(mkClean), right = a[q.ok];
      return { c: q.c && CATS[q.c] ? q.c : 'L', q: mkClean(q.q), a: [right].concat(a.filter((_, i) => i !== q.ok)), label: q.c && CATS[q.c] ? CATS[q.c] : topic || T('Your quiz', 'Eigen quiz') };
    });
  }
  /** Paste: one question per line, 'question | right answer | wrong | wrong'. */
  function parseQuiz(text) {
    return String(text || '').split(/\r?\n/).map((l) => l.split('|').map(mkClean)).filter((p) => p[0])
      .map((p) => ({ q: p[0].slice(0, MK.QLEN), a: p.slice(1, 5).map((x) => x.slice(0, MK.ALEN)).concat(['', '']).slice(0, Math.max(2, Math.min(4, p.length - 1))), ok: 0, c: '' }));
  }

  function quizEditor(root, ed) {
    const { h } = ed;
    const d = ed.data;
    if (!Array.isArray(d.qs)) d.qs = [];
    if (!MK.SECS.includes(d.secs)) d.secs = 15;
    const list = h('div', { class: 'qzm-list' });
    const count = h('p', { class: 'qzm-count', 'aria-live': 'polite' });
    const catOpts = [['', T('No category', 'Geen categorie')]].concat(Object.keys(CATS).map((k) => [k, CATS[k]]));
    const changed = () => { ed.change(); count.textContent = T(`${d.qs.length} questions · at least ${MK.MIN}, at most ${MK.MAX}`, `${d.qs.length} vragen · minstens ${MK.MIN}, hoogstens ${MK.MAX}`); count.classList.toggle('bad', d.qs.length < MK.MIN || d.qs.length > MK.MAX); };

    const topic = h('input', { class: 'input', value: d.topic || '', maxlength: MK.TOPIC, placeholder: T('Topic, e.g. Grandpa', 'Onderwerp, bijv. Opa'), 'aria-label': T('Topic', 'Onderwerp'),
      oninput: () => { d.topic = topic.value; changed(); } });
    const secs = ed.seg(MK.SECS.map((s) => [s, s + ' s']), d.secs, (v) => { d.secs = v; changed(); });
    const mix = ed.toggle(T('Mix the order', 'Volgorde husselen'), d.mix !== false, (on) => { d.mix = on; changed(); });

    function card(q, i) {
      const errs = h('ul', { class: 'qzm-errs', 'aria-live': 'polite' });
      const showErrs = () => {
        const p = qProblems(q);
        const dirty = mkClean(q.q) || q.a.some((x) => mkClean(x));
        errs.replaceChildren(...(dirty ? p : []).map((m) => h('li', null, m)));
        el.classList.toggle('bad', dirty && p.length > 0);
      };
      const qIn = h('textarea', { class: 'input qzm-q', rows: 2, maxlength: MK.QLEN, placeholder: T('Type a question…', 'Typ een vraag…'), 'aria-label': T('Question ' + (i + 1), 'Vraag ' + (i + 1)),
        oninput: () => { q.q = qIn.value.replace(/[\t\r\n]+/g, ' '); showErrs(); changed(); } }, q.q);
      const answers = h('div', { class: 'qzm-ans' }, q.a.map((a, k) => {
        const inp = h('input', { class: 'input', value: a, maxlength: MK.ALEN, placeholder: k === q.ok ? T('Right answer', 'Goed antwoord') : T('Wrong answer', 'Fout antwoord'), 'aria-label': T('Answer ' + (k + 1), 'Antwoord ' + (k + 1)),
          oninput: () => { q.a[k] = inp.value.replace(/\t/g, ' '); showErrs(); changed(); } });
        return h('div', { class: 'qzm-a' + (k === q.ok ? ' ok' : '') },
          h('button', { type: 'button', class: 'qzm-ok', 'aria-pressed': String(k === q.ok), 'aria-label': T('This is the right answer', 'Dit is het goede antwoord'), title: T('Right answer', 'Goed antwoord'),
            onclick: () => { q.ok = k; changed(); render(); } }, App.icon('check')),
          inp,
          q.a.length > 2 ? h('button', { type: 'button', class: 'icon-btn', 'aria-label': T('Remove answer', 'Antwoord weg'), onclick: () => {
            q.a.splice(k, 1); if (q.ok === k) q.ok = 0; else if (q.ok > k) q.ok--; changed(); render();
          } }, App.icon('x')) : null);
      }));
      const cat = h('select', { class: 'qzm-cat', 'aria-label': T('Category', 'Categorie'), onchange: () => { q.c = cat.value; changed(); } },
        catOpts.map(([k, label]) => h('option', { value: k, selected: (q.c || '') === k }, label)));
      const move = (to) => { if (to < 0 || to >= d.qs.length) return; d.qs.splice(i, 1); d.qs.splice(to, 0, q); changed(); render(); };
      const el = h('div', { class: 'qzm-card' },
        h('div', { class: 'qzm-head' },
          h('b', null, T('Question ', 'Vraag ') + (i + 1)), cat,
          h('span', { class: 'qzm-tools' },
            h('button', { type: 'button', class: 'icon-btn qzm-up', disabled: i === 0, 'aria-label': T('Move up', 'Omhoog'), onclick: () => move(i - 1) }, App.icon('chevD')),
            h('button', { type: 'button', class: 'icon-btn', disabled: i === d.qs.length - 1, 'aria-label': T('Move down', 'Omlaag'), onclick: () => move(i + 1) }, App.icon('chevD')),
            h('button', { type: 'button', class: 'icon-btn', 'aria-label': T('Remove question', 'Vraag weg'), onclick: () => { d.qs.splice(i, 1); changed(); render(); } }, App.icon('x')))),
        qIn, answers,
        q.a.length < 4 ? h('button', { type: 'button', class: 'btn sm ghost qzm-add-a', onclick: () => { q.a.push(''); changed(); render(); } }, App.icon('plus'), T('Answer', 'Antwoord')) : null,
        errs);
      showErrs();
      return el;
    }
    function render() {
      list.replaceChildren(...d.qs.map(card));
      if (!d.qs.length) list.appendChild(h('p', { class: 'mk-hint qzm-empty' }, T('No questions yet. Add one, or paste a list.', 'Nog geen vragen. Voeg er een toe, of plak een lijst.')));
    }
    function add() {
      if (d.qs.length >= MK.MAX) { App.toast(T('That is the maximum', 'Dat is het maximum')); return; }
      d.qs.push(blankQ()); changed(); render();
      const last = list.lastElementChild && list.lastElementChild.querySelector('textarea');
      if (last) last.focus();
    }
    function paste() {
      App.modal((close) => {
        const ta = h('textarea', { class: 'input qzm-paste', rows: 8, placeholder: T('Where was grandpa born? | Utrecht | Amsterdam | Delft\nWhat is his favourite food? | Pea soup | Pizza', 'Waar is opa geboren? | Utrecht | Amsterdam | Delft\nWat eet hij het liefst? | Erwtensoep | Pizza') });
        return [h('h2', null, T('Paste questions', 'Vragen plakken')),
          h('p', { class: 'sub' }, T('One question per line. Put | between the question and the answers; the first answer is the right one.', 'Eén vraag per regel. Zet | tussen de vraag en de antwoorden; het eerste antwoord is het goede.')),
          ta,
          h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: close }, T('Cancel', 'Annuleren')),
            h('button', { class: 'btn primary', onclick: () => {
              const got = parseQuiz(ta.value).slice(0, Math.max(0, MK.MAX - d.qs.length));
              if (!got.length) { App.toast(T('Nothing to add', 'Niets om toe te voegen')); return; }
              // replace an untouched empty question
              if (d.qs.length === 1 && !mkClean(d.qs[0].q) && !d.qs[0].a.some((x) => mkClean(x))) d.qs.length = 0;
              d.qs.push(...got); changed(); render(); close();
              App.toast(T(got.length + ' added', got.length + ' toegevoegd'));
            } }, T('Add', 'Toevoegen')))];
      }, { wide: true });
    }
    topic.id = 'qzm-topic';
    root.append(h('div', { class: 'qzm' },
      ed.panel(T('Settings', 'Instellingen'),
        h('label', { class: 'qzm-lbl', for: 'qzm-topic' }, T('Topic (optional)', 'Onderwerp (optioneel)')),
        topic,
        h('p', { class: 'qzm-lbl' }, T('Time per question', 'Tijd per vraag')),
        secs,
        mix),
      ed.panel(T('Questions', 'Vragen'),
        count,
        ed.hint(T('Tap the circle in front of an answer to make it the right one.', 'Tik op het rondje voor een antwoord om dat het goede te maken.')),
        ed.tools(ed.btn(T('Add question', 'Vraag toevoegen'), add, '', 'plus'), ed.btn(T('Paste list', 'Lijst plakken'), paste, '', 'copy'))),
      list));
    render();
    changed();
  }

  const CREATE = {
    check: 'valid',
    blank: () => ({ v: 1, topic: '', secs: 15, mix: true, qs: [blankQ()] }),
    editor: quizEditor,
    validate: validateQuiz,
    texts: (d) => [d.topic || ''].concat(...(Array.isArray(d.qs) ? d.qs : []).map((q) => [q && q.q].concat(q && Array.isArray(q.a) ? q.a : []))).filter((s) => typeof s === 'string' && s.trim()),
    summary: (d) => { const n = (d.qs || []).length, t = mkClean(d.topic); return T(n + (n === 1 ? ' question' : ' questions'), n + (n === 1 ? ' vraag' : ' vragen')) + (t ? ' · ' + t : ''); },
    thumb: (d) => {
      const n = Math.min(4, Math.max(2, ...(d.qs || []).map((q) => (q && Array.isArray(q.a) ? q.a.length : 2))));
      let s = '<rect x="3" y="3" width="42" height="18" rx="4" fill="#F6EBD3" stroke="#231F2A" stroke-width="1.6"/><path d="M21 9.5a3 3 0 1 1 4 2.8c-.7.3-1 .8-1 1.4v.6M24 17h.01" stroke="#231F2A" stroke-width="2" fill="none" stroke-linecap="round"/>';
      for (let i = 0; i < n; i++) s += `<rect x="${i % 2 ? 25 : 3}" y="${i < 2 ? 25 : 36}" width="20" height="8.5" rx="2.5" fill="${OPT_COL[i]}" stroke="#231F2A" stroke-width="1.4"/>`;
      return s;
    },
    css: `
    .qzm { display: flex; flex-direction: column; gap: 14px; width: 100%; max-width: 620px; margin: 0 auto; }
    .qzm-lbl { margin: 0 0 -4px; font: 750 13px var(--round); color: var(--ink-2); }
    .qzm-count { margin: 0; font: 850 15px var(--round); color: var(--ink); font-variant-numeric: tabular-nums; }
    .qzm-count.bad { color: var(--bad); }
    .qzm-list { display: flex; flex-direction: column; gap: 12px; }
    .qzm-empty { text-align: center; }
    .qzm-card { display: flex; flex-direction: column; gap: 10px; padding: 12px 14px 14px; border-radius: var(--r); background: var(--surface); border: 2px solid var(--edge); box-shadow: var(--toy-sm); }
    .qzm-card.bad { border-color: var(--bad); }
    .qzm-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .qzm-head b { font: 850 15px var(--round); }
    .qzm-cat { flex: 1 1 120px; min-width: 0; max-width: 200px; height: 34px; border-radius: 10px; border: 2px solid var(--line-2, var(--line)); background: var(--surface-2); color: var(--ink); font: 700 13px var(--round); padding: 0 6px; }
    .qzm-tools { display: flex; gap: 2px; margin-left: auto; }
    .qzm-tools .icon-btn { width: 34px; height: 34px; }
    .qzm-tools .icon-btn:disabled { opacity: .3; }
    .qzm-up svg { transform: rotate(180deg); }
    .qzm-q { height: auto; min-height: 60px; padding: 10px 12px; resize: vertical; line-height: 1.35; }
    .qzm-ans { display: grid; grid-template-columns: 1fr; gap: 6px; }
    @container mk-stage (min-width: 560px) { .qzm-ans { grid-template-columns: 1fr 1fr; } }
    .qzm-a { display: flex; align-items: center; gap: 6px; }
    .qzm-a .input { height: 40px; min-width: 0; }
    .qzm-a .icon-btn { width: 32px; height: 32px; flex: none; }
    .qzm-ok { flex: none; width: 34px; height: 34px; border-radius: 50%; border: 2px solid var(--line-2, var(--line)); background: var(--surface-2); color: transparent; display: grid; place-items: center; cursor: pointer; padding: 0; }
    .qzm-ok svg { width: 18px; height: 18px; }
    .qzm-a.ok .qzm-ok { background: var(--ok); border-color: var(--edge); color: #fff; }
    .qzm-a.ok .input { border-color: color-mix(in srgb, var(--ok) 60%, var(--line)); }
    .qzm-add-a { align-self: flex-start; }
    .qzm-errs { margin: 0; padding-left: 18px; color: var(--bad); font-size: 12.5px; }
    .qzm-errs:empty { display: none; }
    .qzm-paste { height: auto; padding: 10px 12px; resize: vertical; font-size: 14px; margin: 10px 0; }
    `,
  };

  /* ---------- Big screen (js/shell/tv.js): the question on the TV, everyone answers on their own phone ----------
     Screen → phones: { t: 'qq', i, n, q, a, secs } a question, { t: 'qr', i, ok, pts, total } your own result (private),
     { t: 'qe' } the end. Phone → screen: { t: 'qa', i, k } an answer. Fast and right = more points, like the solo quiz. */
  const LETTERS = ['A', 'B', 'C', 'D'];
  const TV = {
    min: 1, max: 8,
    options: [
      { key: 'n', label: T('Questions', 'Vragen'), choices: [['5', '5'], ['10', '10'], ['15', '15']], def: '10' },
      { key: 'secs', label: T('Time per question', 'Tijd per vraag'), choices: [['10', '10 s'], ['15', '15 s'], ['20', '20 s']], def: '15' },
    ],
    screen(stage, room, info, api) {
      const h = App.h;
      const n = Math.max(1, Math.min(30, +api.options.n || 10)), secs = Math.max(5, Math.min(60, +api.options.secs || SECS));
      const qs = api.rng.shuffle(questions().slice()).slice(0, n).map((q) => {
        const order = api.rng.shuffle([0, 1, 2, 3]);
        return { c: q.c, q: q.q, a: order.map((k) => q.a[k]), ok: order.indexOf(0) };
      });
      const score = room.players.map(() => 0);
      let i = -1, answers = {}, timer = null, phase = 'wait';
      const live = () => room.players.filter((p) => p.connected).length;
      api.fromPhone((m, seat) => {
        if (m.t !== 'qa' || phase !== 'q' || m.i !== i || answers[seat]) return;
        const k = m.k | 0;
        if (k < 0 || k > 3) return;
        answers[seat] = { k, ms: secs * 1000 - timer.left() };
        draw();
        if (Object.keys(answers).length >= live()) reveal();
      });
      function draw() {
        const q = qs[i];
        const shown = phase === 'r';
        const count = (k) => Object.values(answers).filter((x) => x.k === k).length;
        stage.replaceChildren(h('div', { class: 'tvg-cols' },
          h('div', { class: 'tvg-card' },
            h('div', { class: 'tvg-row' }, h('span', { class: 'sx-chip' }, (CATS[q.c] || '') + ' · ' + T(`Question ${i + 1} of ${qs.length}`, `Vraag ${i + 1} van ${qs.length}`))),
            h('p', { class: 'tvg-big' }, q.q), phase === 'q' ? timer.el : null,
            h('div', { class: 'tvg-opts' }, q.a.map((a, k) => h('div', { class: 'tvg-opt' + (shown ? (k === q.ok ? ' ok' : ' dim') : ''), style: { '--oc': OPT_COL[k] } },
              h('kbd', null, LETTERS[k]), h('span', null, a), shown ? h('small', null, String(count(k))) : null))),
            h('p', { class: 'tvg-sub', 'aria-live': 'polite' }, phase === 'q'
              ? T(`${Object.keys(answers).length} of ${live()} answered`, `${Object.keys(answers).length} van ${live()} beantwoord`)
              : T('The right answer: ', 'Het goede antwoord: ') + LETTERS[q.ok] + ' · ' + q.a[q.ok])),
          h('div', { class: 'tvg-card' }, h('h2', { class: 'tv-h' }, T('Scores', 'Stand')),
            api.board(score, (s) => (shown && answers[s] && answers[s].k === q.ok ? h('span', { class: 'tvg-sub' }, '✓') : null)))));
      }
      function next() {
        i++;
        if (i >= qs.length) return end();
        answers = {};
        phase = 'q';
        const q = qs[i];
        timer = api.timer(secs, reveal);
        room.send({ t: 'qq', i, n: qs.length, q: q.q, a: q.a, secs });
        draw();
      }
      function reveal() {
        if (phase !== 'q') return;
        phase = 'r';
        timer.stop();
        const q = qs[i];
        room.players.forEach((p) => {
          const a = answers[p.seat];
          const ok = !!a && a.k === q.ok;
          const pts = ok ? 100 + Math.round(100 * Math.max(0, 1 - a.ms / (secs * 1000))) : 0;
          score[p.seat] += pts;
          room.sendTo(p.seat, { t: 'qr', i, ok, pts, total: score[p.seat] });
        });
        draw();
        api.timeout(next, 4500);
      }
      function end() {
        phase = 'end';
        room.send({ t: 'qe' });
        const best = Math.max(...score);
        const winners = room.players.filter((p) => score[p.seat] === best && best > 0).map((p) => p.name);
        stage.replaceChildren(h('div', { class: 'tvg-card' },
          h('p', { class: 'tvg-big' }, winners.length ? '🏆 ' + winners.join(' & ') : T('Nobody scored this time', 'Niemand scoorde deze keer')),
          api.board(score),
          h('div', { class: 'tvg-row' },
            h('button', { class: 'btn primary lg', type: 'button', onclick: () => api.again() }, T('Play again', 'Nog een keer')),
            h('button', { class: 'btn lg', type: 'button', onclick: () => api.lobby() }, T('Back to the room', 'Terug naar de kamer')))));
      }
      stage.replaceChildren(h('div', { class: 'tvg-card' }, h('p', { class: 'tvg-big' }, T('Get ready…', 'Maak je klaar…')),
        h('p', { class: 'tvg-sub' }, T(`${qs.length} questions, ${secs} seconds each. Answer on your phone: fast and right gives the most points.`, `${qs.length} vragen, ${secs} seconden per vraag. Antwoord op je telefoon: snel en goed geeft de meeste punten.`))));
      api.timeout(next, 2500);
    },
    phone(stage, room, info, api) {
      const h = App.h;
      let cur = null, picked = -1;
      const wait = (big, sub) => stage.replaceChildren(h('div', { class: 'tvg-phone', 'aria-live': 'polite' }, h('p', { class: 'tvg-big' }, big), sub ? h('p', { class: 'tvg-sub' }, sub) : null));
      function draw() {
        stage.replaceChildren(h('div', { class: 'tvg-phone' },
          h('p', { class: 'tvg-sub' }, T(`Question ${cur.i + 1} of ${cur.n}`, `Vraag ${cur.i + 1} van ${cur.n}`)),
          h('p', { class: 'tvg-q' }, cur.q),
          h('div', { class: 'tvg-opts' }, cur.a.map((a, k) => h('button', {
            class: 'tvg-opt', type: 'button', style: { '--oc': OPT_COL[k] }, 'aria-pressed': String(picked === k), disabled: picked >= 0,
            onclick: () => { if (picked >= 0) return; picked = k; room.sendToHost({ t: 'qa', i: cur.i, k }); draw(); },
          }, h('kbd', null, LETTERS[k]), h('span', null, a)))),
          picked >= 0 ? h('p', { class: 'tvg-sub' }, T('Answer locked in. Look at the big screen!', 'Antwoord staat vast. Kijk op het grote scherm!')) : null));
      }
      api.fromScreen((m) => {
        if (m.t === 'qq' && Array.isArray(m.a)) { cur = { i: m.i | 0, n: m.n | 0, q: String(m.q || ''), a: m.a.slice(0, 4).map(String) }; picked = -1; draw(); }
        else if (m.t === 'qr' && cur && m.i === cur.i) wait(m.ok ? T(`Right! +${m.pts | 0}`, `Goed! +${m.pts | 0}`) : picked < 0 ? T('Too late…', 'Te laat…') : T('Wrong…', 'Fout…'), T(`You have ${m.total | 0} points`, `Je hebt ${m.total | 0} punten`));
        else if (m.t === 'qe') wait(T('Done!', 'Klaar!'), T('The scores are on the big screen.', 'De stand staat op het grote scherm.'));
      });
      wait(T('Get ready…', 'Maak je klaar…'), T('The questions are on the big screen; you answer here.', 'De vragen staan op het grote scherm; jij antwoordt hier.'));
    },
  };

  App.register({
    id: 'quiz', name: 'Quiz', cat: 'trivia',
    by: 'IAMichan', added: '2026-12-07',
    changes: [{ by: 'IAMichan', date: '2026-12-08', what: T('Make your own sets in the editor and share them in the gallery.', 'Maak je eigen sets in de editor en deel ze in de galerij.') },
      { by: 'IAMichan', date: '2026-12-09', what: T('Big screen: the questions on a TV, everyone answers on their own phone.', 'Groot scherm: de vragen op een tv, iedereen antwoordt op de eigen telefoon.') },
      { by: 'IAMichan', date: '2026-12-09', what: T('Sandbox: play with the time per question, the number of questions, the time race, lives, jokers and the speed bonus.', 'Zandbak: speel met de tijd per vraag, het aantal vragen, de tijdrace, levens, jokers en de snelheidsbonus.') },
      { by: 'IAMichan', date: '2026-12-11', what: T('Endless levels after the last level, each a little harder.', 'Eindeloze levels na het laatste level, telkens iets moeilijker.') }],
    tune: TUNE,
    desc: T('Ten questions, fifteen seconds each. Fast and right = lots of points.', 'Tien vragen, vijftien seconden per vraag. Snel en goed = veel punten.'),
    tags: T('quiz trivia knowledge questions party game', 'quiz trivia kennis vragen partyspel'),
    badge: T('New', 'Nieuw'),
    daily: true,
    score: { unit: 'points', better: 'max' },
    players: { min: 1, max: 8 },
    icon: '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v9a1.5 1.5 0 0 1-1.5 1.5H10l-4 3.5V16h-.5A1.5 1.5 0 0 1 4 14.5z"/><path d="M10 8.3a2 2 0 1 1 2.6 1.9c-.4.2-.6.5-.6.9v.4M12 13.4h.01"/>',
    bestLabel: (s) => { const v = s.get('best:pts', null); return v != null ? T(`${v} points`, v + ' punten') : null; },
    controls: [
      { keys: ['Arrows', 'Tab'], pad: 'dpad', do: T('Choose an answer', 'Kies een antwoord') },
      { keys: 'Enter', pad: 'A', touch: T('Tap an answer or Next', 'Tik op een antwoord of Volgende'), do: T('Answer, or go on', 'Antwoorden, of verder') },
    ],
    help: T(`<p>Answer ten multiple-choice questions from all kinds of categories. You have <b>15 seconds</b> per question.</p>
      <ul><li>Correct answer: 100 points plus a speed bonus of up to 100.</li><li>Several correct in a row: a streak bonus of 25 for the second, 50 for the third and so on, up to 100.</li>
      <li>Choose with a tap or with the keys 1 to 4.</li>
      <li>Play together: take turns answering, 5 questions each, with a screen in between showing whose turn it is. Most points wins.</li></ul>
      <h3>Variants</h3><ul>
      <li><b>Sudden death</b>: keep going until your first mistake. How far can you get?</li>
      <li><b>Time race</b>: 60 seconds in total. Answer as many questions correctly as you can (no speed bonus).</li></ul>
      <p>Nearly 600 questions in 16 categories, from geography and sport to space, animals and art.</p>
      <h3>Levels</h3><p>Sixty levels by category and mixed: get enough answers right. All correct earns three stars.</p>`, `<p>Beantwoord tien meerkeuzevragen uit allerlei categorieën. Je hebt <b>15 seconden</b> per vraag.</p>
      <ul><li>Goed antwoord: 100 punten plus een snelheidsbonus tot 100.</li><li>Meerdere goed op rij: een reeksbonus van 25 voor de tweede, 50 voor de derde enzovoort, tot 100.</li>
      <li>Kies met een tik of met de toetsen 1 tot en met 4.</li>
      <li>Samen spelen: om de beurt een vraag, 5 vragen per speler, met een tussenscherm wie er aan de beurt is. De meeste punten wint.</li></ul>
      <h3>Varianten</h3><ul>
      <li><b>Sudden death</b>: vragen tot je eerste fout. Hoe ver kom je?</li>
      <li><b>Tijdrace</b>: 60 seconden in totaal. Beantwoord zoveel mogelijk vragen goed (zonder snelheidsbonus).</li></ul>
      <p>Bijna 600 vragen in 16 categorieën, van aardrijkskunde en sport tot ruimte, dieren en kunst.</p>
      <h3>Levels</h3><p>Zestig levels per categorie en gemengd: haal genoeg goede antwoorden. Alles goed geeft drie sterren.</p>`),
    css,
    levels: { count: 60, get: (n) => levelCfg(n), endless: (k, n) => levelCfg(n, k), worlds: WORLDS },
    create: CREATE,
    tv: TV,
    achievements: [
      { id: 'perfect', name: T('Know-It-All', 'Alleskenner'), desc: T('Answer all ten questions of a regular round correctly.', 'Beantwoord alle tien vragen van een gewone ronde goed.'), icon: 'crown', test: (e) => e.mode !== 'level' && e.data && e.data.mode === 'std' && e.data.right === 10 && e.data.total === 10 },
      { id: 'sudden', name: T('Unbeatable', 'Onverslaanbaar'), desc: T('Answer 20 questions in a row correctly in sudden death.', 'Beantwoord 20 vragen op rij goed in sudden death.'), icon: 'flame', test: (e) => e.data && e.data.mode === 'sudden' && e.data.right >= 20 },
      { id: 'race', name: T('Express Train', 'Sneltrein'), desc: T('Answer 15 questions correctly in a time race.', 'Beantwoord 15 vragen goed in een tijdrace.'), icon: 'clock', test: (e) => e.data && e.data.mode === 'race' && e.data.right >= 15 },
      { id: 'streak', name: T('Streak King', 'Reeksenkoning'), desc: T('Get a streak of 10 correct answers.', 'Haal een reeks van 10 goede antwoorden.'), icon: 'starFill', test: (e) => e.data && e.data.streak >= 10 },
      { id: 'flash', name: T('Lightning Fast', 'Bliksemsnel'), desc: T('Answer a question correctly within 2 seconds.', 'Beantwoord een vraag goed binnen 2 seconden.'), icon: 'bolt', test: (e) => e.data && e.data.fastest != null && e.data.fastest <= 2 },
      { id: 'cats', name: T('Polymath', 'Veelweter'), desc: T('Give correct answers in all 16 categories.', 'Geef goede antwoorden in alle 16 categorieën.'), icon: 'globe', test: () => App.records('quiz').get('stat:cats', []).length >= 16 },
      { id: 'vault', name: T('Knowledge Vault', 'Kenniskluis'), desc: T('Give 500 correct answers in total.', 'Geef in totaal 500 goede antwoorden.'), icon: 'medal', test: () => App.records('quiz').get('stat:right', 0) >= 500 },
    ],
    mount(root, ctx) {
      const { h } = ctx;
      // Make: a quiz someone made themselves (ctx.custom); a damaged one (a hand-made link) is refused
      const custom = ctx.custom ? (validateQuiz(ctx.custom).length ? false : ctx.custom) : null;
      if (custom === false) { root.append(ctx.placeholder({ big: true, alert: true, art: 'x', text: T('This quiz is damaged and cannot be played.', 'Deze quiz is beschadigd en kan niet gespeeld worden.') })); return; }
      const local = ctx.mode === 'local' && ctx.players && ctx.players.length >= 2;
      const players = local ? ctx.players : [null];
      const isLevel = ctx.mode === 'level';
      const mode = local || isLevel || custom ? 'std' : variant(ctx, 'mode', 'std', ['std', 'sudden', 'race']);
      const endless = mode !== 'std';
      const cat = isLevel ? ctx.option('cat', 'mix') : 'mix';
      // time per question: read every tick, so the slider applies at once
      const lvSecs = isLevel ? ctx.option('secs', SECS) : custom ? custom.secs : 0;
      const qsecs = () => lvSecs || ctx.tune('secs');
      const raceLen = () => ctx.tune('race');
      const need = isLevel ? ctx.option('need', 0) : 0;
      const src = custom ? customQuestions(custom) : questions().filter((q) => cat === 'mix' || q.c === cat);
      const total = custom ? src.length : local ? players.length * PER_PLAYER : isLevel ? Math.min(src.length, ctx.option('n', PER_ROUND)) : endless ? src.length : Math.min(src.length, ctx.tune('count'));
      // pick questions: random, never the same category twice in a row (your own quiz: in its order, or shuffled)
      const deal = isLevel && 'deal' in (ctx.session.options || {}) ? ctx.option('deal', 0) : -1; // endless levels: dealt from a deck
      const pool = deal >= 0 ? dealt(src, deal, total) : custom && custom.mix === false ? src.slice() : ctx.shuffle(src.slice());
      const set = [];
      if (custom) set.push(...pool.splice(0));
      while (set.length < total && pool.length) {
        const last = set.length ? set[set.length - 1].c : null;
        let k = pool.findIndex((q) => q.c !== last);
        if (k < 0) k = 0;
        set.push(pool.splice(k, 1)[0]);
      }
      const score = players.map(() => 0), streak = players.map(() => 0), right = players.map(() => 0);
      let qi = 0, bestStreak = 0, fastest = null, raceOver = false, misses = 0, jokers = local ? 0 : ctx.tune('jokers');
      const catsRight = new Set();
      const label = () => (endless ? String(qi + 1) : qi + 1 + ' / ' + total);
      const box = h('div', { style: { display: 'contents' } });
      root.append(box);
      let bar = null;
      if (!local) {
        bar = ctx.bar([{ key: 'q', label: T('Question', 'Vraag'), value: label() }, { key: 'p', label: T('Points', 'Punten'), value: 0, hl: true }, mode === 'race' ? { key: 't', label: T('Time', 'Tijd'), value: raceLen() + 's' } : { key: 's', label: T('Streak', 'Reeks'), value: 0 }]);
        root.insertBefore(bar, box);
        const modeSeg = variantSeg(ctx, 'mode', [['std', T('Ten questions', 'Tien vragen')], ['sudden', 'Sudden death'], ['race', T('Time race', 'Tijdrace')]], 'std');
        if (modeSeg) root.insertBefore(h('div', { class: 'g-row' }, modeSeg), bar);
      }
      const raceTimer = mode === 'race' ? ctx.timer((sec) => {
        const left = Math.max(0, raceLen() - sec);
        bar.set('t', left + 's');
        if (left <= 0 && !raceOver) { raceOver = true; raceTimer.stop(); token++; ctx.timeout(end, 300); }
      }) : null;
      let keyFn = null, token = 0;
      ctx.keys((e) => { if (keyFn) keyFn(e); });

      next();

      function next() {
        if (raceOver) return;
        if (qi >= set.length) return end();
        if (local) pass(); else ask();
      }
      function board(hl) {
        const order = players.map((_, i) => i).sort((a, b) => score[b] - score[a]);
        return h('div', { class: 'qz-board' }, order.map((i) => h('div', { class: i === hl ? 'me' : '' }, h('i', { style: { background: players[i].color } }), players[i].avatar ? App.profile.avatar(players[i].avatar, 20) : null, players[i].name, h('b', null, score[i]))));
      }
      function pass() {
        const pi = qi % players.length, p = players[pi];
        keyFn = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ask(); } };
        box.replaceChildren(h('div', { class: 'qz-pass' },
          h('div', { class: 'av', style: { background: p.color + '22' } }, App.profile.art(p.avatar)),
          h('h3', null, qi === 0 ? T(`${p.name} starts`, p.name + ' begint') : T(`${p.name}'s turn`, p.name + ' is aan de beurt')),
          h('p', null, T(`Question ${qi + 1} of ${total}`, 'Vraag ' + (qi + 1) + ' van ' + total) + ' · ' + (set[qi].label || CATS[set[qi].c])),
          qi > 0 ? board(pi) : null,
          h('button', { class: 'btn primary block', onclick: ask }, T("I'm ready", 'Ik ben er klaar voor'))));
      }
      function ask() {
        const my = ++token;
        const pi = local ? qi % players.length : 0, p = players[pi];
        const q = set[qi];
        const opts = ctx.shuffle(q.a.map((t, i) => ({ t, ok: i === 0 })));
        let answered = false;
        const started = performance.now();
        const timeEl = h('div', { class: 'qz-time' }, h('i'));
        const fb = h('div', { class: 'qz-fb' });
        const optsEl = h('div', { class: 'qz-opts' }, opts.map((o, i) => (o.el = h('button', { onclick: () => answer(i), style: { '--oc': OPT_COL[i % 4] } }, h('kbd', null, i + 1), h('span', null, o.t)))));
        // 50:50 joker (Sandbox): two wrong answers go, without drawing from ctx.rng
        if (jokers > 0 && opts.length > 2) {
          const jb = h('button', { class: 'btn sm', type: 'button', onclick: () => {
            if (answered || my !== token || jokers <= 0) return;
            jokers--;
            opts.filter((o) => !o.ok).slice(0, 2).forEach((o) => { o.gone = true; o.el.disabled = true; o.el.classList.add('dim'); });
            jb.remove();
          } }, '50:50 (' + jokers + ')');
          fb.append(jb);
        }
        const card = h('div', { class: 'qz-card', style: { '--cc': CAT_COL[q.c] || CAT_COL.L } },
          local ? h('div', { class: 'qz-who' }, h('i', { style: { background: p.color } }), h('span', null, h('b', null, p.name), ' · ' + T(`${score[pi]} points`, score[pi] + ' punten'))) : null,
          h('div', { class: 'qz-qc' },
            h('div', { class: 'qz-head' }, h('span', { class: 'qz-badge' }, ctx.svg(CAT_ICON[q.c] || CAT_ICON.L)), h('span', { class: 'qz-cat' }, q.label || CATS[q.c]), h('span', { class: 'qz-num' }, label())),
            h('div', { class: 'qz-body' }, mode === 'race' ? null : timeEl, h('div', { class: 'qz-q' }, q.q))),
          optsEl, fb);
        box.replaceChildren(card);
        if (bar) bar.set('q', label());
        if (raceTimer && !raceTimer.running) raceTimer.start();
        keyFn = (e) => { if (/^[1-4]$/.test(e.key)) answer(+e.key - 1); };
        const tick = ctx.interval(() => {
          if (my !== token) { clearInterval(tick); return; }
          if (answered || mode === 'race') return;
          const S = qsecs(), left = Math.max(0, S - (performance.now() - started) / 1000);
          timeEl.firstChild.style.transform = `scaleX(${left / S})`;
          timeEl.classList.toggle('low', left <= 4);
          if (left <= 0) answer(-1);
        }, 50);
        function answer(i) {
          if (answered || my !== token || (i >= 0 && (!opts[i] || opts[i].gone))) return;
          answered = true; clearInterval(tick);
          const used = (performance.now() - started) / 1000;
          const S = qsecs(), left = Math.max(0, S - used);
          const good = i >= 0 && opts[i].ok;
          optsEl.classList.add('locked');
          opts.forEach((o, k) => { if (o.ok) o.el.classList.add('ok'); else if (k === i) o.el.classList.add('bad'); else o.el.classList.add('dim'); });
          let gain = 0;
          if (good) {
            streak[pi]++; right[pi]++; bestStreak = Math.max(bestStreak, streak[pi]);
            if (!local && !custom) { catsRight.add(q.c); fastest = fastest == null ? used : Math.min(fastest, used); }
            const speed = mode === 'race' ? 0 : Math.round((left / S) * ctx.tune('speed')), bonus = streak[pi] >= 2 ? Math.min(100, (streak[pi] - 1) * 25) : 0;
            gain = 100 + speed + bonus; score[pi] += gain;
            ctx.sfx.good(); ctx.vibrate(10);
            fb.replaceChildren(h('span', null, h('b', { class: 'ok' }, T('Correct! ', 'Goed! ')), T('Speed +', 'Snelheid +') + speed + (bonus ? T(' · streak +', ' · reeks +') + bonus : '')), h('span', { class: 'gain' }, '+' + gain));
          } else {
            streak[pi] = 0; ctx.sfx.bad(); ctx.vibrate(25);
            fb.replaceChildren(h('span', null, h('b', { class: 'bad' }, i < 0 ? T("Time's up. ", 'Tijd is om. ') : T('Too bad. ', 'Helaas. ')), T('The answer is ', 'Het antwoord is '), h('b', null, q.a[0]), '.'));
          }
          if (bar) { bar.set('p', score[0]); bar.set('s', streak[0]); }
          if (!good) misses++;
          const lives = ctx.tune('lives'), stop = mode === 'sudden' && !good && misses >= lives;
          if (mode === 'sudden' && !good && !stop) fb.firstChild.append(' ' + T(`Lives left: ${lives - misses}.`, 'Nog ' + (lives - misses) + (lives - misses === 1 ? ' leven.' : ' levens.')));
          const nextBtn = h('button', { class: 'btn sm primary', onclick: go }, qi + 1 >= set.length || stop ? T('Results', 'Uitslag') : T('Next', 'Volgende'), ctx.icon('arrowR'));
          fb.appendChild(nextBtn);
          let moved = false;
          function go() { if (moved || my !== token) return; moved = true; if (stop) return end(); qi++; next(); }
          keyFn = (e) => { if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') { e.preventDefault(); go(); } };
          ctx.timeout(go, mode === 'race' ? (good ? 600 : 1300) : good ? 1800 : 2800);
        }
      }
      let ended = false;
      function end() {
        if (ended) return;
        ended = true;
        keyFn = null;
        if (!local) {
          if (raceTimer) raceTimer.stop();
          token++;
          const r0 = right[0], asked = endless ? Math.min(set.length, qi + 1) : total;
          const bk = mode === 'std' ? 'pts' : 'pts:' + mode;
          const pts = score[0], nb = !isLevel && !custom && ctx.best(bk) != null & ctx.setBest(bk, pts, 'max');
          if (!custom) {
            ctx.setStat('right', ctx.stat('right', 0) + r0);
            const cs = ctx.stat('cats', []), add = [...catsRight].filter((c) => !cs.includes(c));
            if (add.length) ctx.setStat('cats', cs.concat(add));
          }
          // your own quiz has its own leaderboard: it does not count for the records of the built-in rounds
          const data = { mode: custom ? 'custom' : mode, right: r0, total: asked, streak: custom ? 0 : bestStreak, fastest: custom ? null : fastest };
          const win = isLevel ? r0 >= need : endless ? r0 >= 10 : r0 >= total / 2;
          const lives = ctx.tune('lives');
          const title = endless ? (mode === 'sudden' ? (lives > 1 ? T(`${r0} correct`, r0 + ' goed') : T(`${r0} in a row`, r0 + ' op rij goed')) : (raceLen() === 60 ? T(`${r0} correct in a minute`, r0 + ' goed in een minuut') : T(`${r0} correct in ${raceLen()} s`, r0 + ' goed in ' + raceLen() + ' s'))) : r0 === total ? T('All correct!', 'Alles goed!') : isLevel ? (win ? T('Level complete', 'Level gehaald') : T('So close', 'Net niet')) : r0 >= 7 ? T('Great game', 'Sterk gespeeld') : r0 >= 5 ? T('Well done', 'Goed gedaan') : T('Better luck next time', 'Volgende keer beter');
          const text = mode === 'sudden' ? (lives > 1 ? T(`Your last life was gone at question ${asked}.`, 'Je laatste leven was op bij vraag ' + asked + '.') : T(`Your first mistake came at question ${asked}.`, 'Je eerste fout kwam bij vraag ' + asked + '.')) : mode === 'race' ? T(`${r0} of ${asked} questions correct in ${raceLen()} seconds.`, r0 + ' van de ' + asked + ' vragen goed in ' + raceLen() + ' seconden.') : T(`${r0} of ${total} questions correct.`, r0 + ' van de ' + total + ' vragen goed.') + (isLevel ? T(` Needed: ${need}.`, ' Nodig: ' + need + '.') : '');
          ctx.finish({ win, score: pts, data, title, text, stats: [[T('Points', 'Punten'), pts, nb], [T('Correct', 'Goed'), r0 + ' / ' + asked], [T('Longest streak', 'Langste reeks'), bestStreak]] });
          return;
        }
        const ranking = players.map((_, i) => i).sort((a, b) => score[b] - score[a]);
        const top = score[ranking[0]], tied = ranking.filter((i) => score[i] === top);
        const winner = tied.length > 1 ? -1 : ranking[0];
        box.replaceChildren(h('div', { class: 'qz-pass' }, h('h3', null, T('Final standings', 'Eindstand')), board(winner)));
        ctx.finish({
          win: true, winner, ranking, points: score.slice(), score: top,
          title: winner < 0 ? T('Draw', 'Gelijkspel') : T(`${players[winner].name} wins`, players[winner].name + ' wint'),
          text: winner < 0 ? T(`${tied.map((i) => players[i].name).join(' and ')} share first place with ${top} points.`, tied.map((i) => players[i].name).join(' en ') + ' delen de eerste plaats met ' + top + ' punten.') : T(`With ${top} points and ${right[winner]} of ${PER_PLAYER} questions correct.`, 'Met ' + top + ' punten en ' + right[winner] + ' van de ' + PER_PLAYER + ' vragen goed.'),
          stats: ranking.map((i) => [players[i].name + ' · ' + T(`${right[i]}/${PER_PLAYER} correct`, right[i] + '/' + PER_PLAYER + ' goed'), score[i]]),
        });
      }
    },
  });
})();
