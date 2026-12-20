/* Groups: sixteen word tiles hide four groups of four. Select four tiles that share a hidden category and submit; a
   right guess locks the group in as a coloured row with its name, a wrong one costs a mistake. Every puzzle is built
   from ctx.rng out of a hand-made bank of categories (English and Dutch, picked by App.lang), and no word on the board
   belongs to the list of another category in the same puzzle, so there is exactly one way to split the board.

   Bank format, one category per string: 'tier|tag|Name|word,word,…;also,also,…'
     tier  0 easy theme · 1 narrower theme · 2 knowledge or "things that …" · 3 tricky (fill-ins, hidden words, sounds)
     tag   categories with the same tag never meet in one puzzle (near-duplicate themes, and one of each tricky kind)
     words 6 to 8 words the puzzle may show; after ';' words that also fit (never shown for this category, but a word
           in another chosen category that is listed here would be ambiguous, so the generator keeps it out). */
(function (App) {
  'use strict';
  const T = App.T;

  const EN = [
    // tier 0: everyday themes
    '0|fruit|Fruits|apple,banana,cherry,grape,mango,peach,pear,melon;orange,lime,lemon,plum,kiwi,date,fig,fruit,strawberry,raspberry,apricot,pineapple',
    '0|veg|Vegetables|carrot,potato,onion,leek,pea,cabbage,lettuce,spinach;bean,corn,pepper,squash,celery,tomato,cucumber,broccoli,radish,beetroot,vegetable',
    '0|colour|Colours|red,blue,green,yellow,purple,pink,brown,grey;orange,peach,plum,lime,olive,cherry,gold,silver,rose,violet,navy,cream,white,black,colour,tan,ruby,emerald,amber,jade,coral,lilac',
    '0|pet|Pets|dog,cat,hamster,rabbit,goldfish,parrot,tortoise,gerbil;pet,mouse,rat,budgie,canary,guinea pig,puppy,kitten',
    '0|farm|Farm animals|cow,pig,sheep,goat,horse,chicken,duck,donkey;hen,goose,turkey,rabbit,dog,cat,lamb,bull,pony',
    '0|body|Body parts|arm,leg,hand,foot,knee,elbow,neck,shoulder;head,eye,ear,nose,chin,toe,finger,back,heel,palm,hip,lip,thumb,shin,hair,body,wrist,heart',
    '0|clothes|Clothes|shirt,skirt,jacket,sweater,coat,dress,scarf,sock;hat,cap,glove,boot,shoe,tie,trousers,jeans,blouse,vest,clothes',
    '0|weather|Weather|rain,snow,wind,fog,hail,sleet,thunder,sunshine;storm,frost,cloud,mist,ice,sun,lightning,drizzle,weather',
    '0|kitchen|Kitchen utensils|spoon,fork,knife,whisk,ladle,spatula,grater,peeler;pan,pot,bowl,cup,plate,sieve,tongs',
    '0|sport|Ball sports|football,tennis,golf,hockey,cricket,rugby,baseball,volleyball;basketball,squash,polo,netball,bowling,handball,softball',
    '0|music|Instruments|piano,guitar,violin,drum,flute,trumpet,cello,harp;bass,organ,horn,triangle,recorder,tuba,saxophone,clarinet,banjo,ukulele',
    '0|vehicle|Vehicles|car,bus,truck,train,bicycle,tram,van,taxi;bike,boat,plane,ship,scooter,lorry,coach,motorbike',
    '0|shape|Shapes|circle,square,triangle,oval,star,heart,diamond,hexagon;cube,cone,sphere,cross,ring,pyramid,rectangle,shape',
    '0|furniture|Furniture|chair,table,sofa,bed,desk,wardrobe,bookcase,stool;bench,cupboard,shelf,dresser,cabinet,couch',
    '0|drink|Drinks|tea,coffee,juice,milk,water,lemonade,cocoa,smoothie;wine,beer,cola,soda,punch,drink,whiskey,rum',
    '0|bird|Birds|robin,sparrow,eagle,owl,crow,swan,pigeon,parrot;duck,goose,hen,swift,kite,jay,tit,wren,finch,gull,hawk,falcon,starling,chicken,turkey,penguin,ostrich,bird,dove,canary',
    '0|ocean|Sea creatures|shark,whale,dolphin,octopus,crab,jellyfish,seal,squid;lobster,cod,tuna,starfish,eel,shrimp,ray,turtle,clam,oyster,fish,mussel',
    '0|room|Rooms|kitchen,bedroom,bathroom,attic,cellar,hallway,study,lounge;garage,office,library,hall,pantry,loft,room,toilet',
    '0|tool|Tools|hammer,saw,drill,wrench,chisel,pliers,screwdriver,spanner;axe,file,level,plane,rake,spade,shovel,tool',
    '0|job|Jobs|doctor,teacher,baker,farmer,pilot,nurse,plumber,chef;cook,judge,singer,dancer,driver,waiter,builder,painter,actor,butcher,surgeon',
    '0|day|Days of the week|monday,tuesday,wednesday,thursday,friday,saturday,sunday;day',
    '0|month|Months|january,february,march,april,june,july,august,october;may,september,november,december,month',
    '0|number|Numbers|one,two,three,four,five,six,seven,eight;nine,ten,eleven,twelve,dozen,number,zero',
    '0|planet|Planets|mercury,venus,earth,mars,jupiter,saturn,uranus,neptune;pluto,planet',
    '0|flower|Flowers|rose,tulip,daisy,lily,orchid,poppy,sunflower,daffodil;iris,violet,lotus,lavender,jasmine,bluebell,flower,buttercup',
    '0|insect|Insects|ant,bee,beetle,butterfly,moth,wasp,ladybird,grasshopper;fly,flea,gnat,cricket,cockroach,termite,mosquito,dragonfly,bug,insect',
    '0|dessert|Desserts|cake,pie,pudding,trifle,mousse,sundae,brownie,cheesecake;tart,jelly,custard,ice cream,crumble,sorbet,dessert',
    '0|breakfast|Breakfast foods|cereal,toast,porridge,pancake,bacon,croissant,omelette,muesli;egg,waffle,muffin,yoghurt,jam,sausage,breakfast,tea,coffee,juice',
    '0|school|School subjects|maths,history,geography,science,art,music,french,biology;english,chemistry,physics,drama,latin,geology,botany,zoology,ecology,astronomy',
    '0|tree|Trees|oak,birch,willow,maple,pine,elm,beech,ash;fir,cedar,palm,yew,spruce,poplar,cherry,apple,plum,tree',
    '0|wild|Wild animals|lion,tiger,elephant,giraffe,zebra,bear,wolf,fox;deer,leopard,cheetah,hippo,rhino,monkey,gorilla,animal',
    '0|bath|Bathroom items|towel,soap,shampoo,toothbrush,sponge,mirror,razor,plug;sink,bath,shower,toilet,comb,brush',
    '0|tableware|On the table|plate,bowl,cup,glass,mug,saucer,napkin,jug;spoon,fork,knife,teapot,table',
    '0|emotion|Feelings|happy,sad,angry,scared,proud,jealous,bored,nervous;glad,calm,upset,lonely,excited,grumpy,sleepy',
    '0|continent|Continents|africa,asia,europe,antarctica,oceania,america;australia',
    '0|garden|In the garden|lawn,hedge,shed,pond,fence,flowerbed,greenhouse,patio;gate,path,tree,bench,swing,garden',
    '0|toy|Toys|doll,kite,yoyo,puzzle,teddy,marbles,robot,rattle;ball,train,blocks,top,toy',
    '0|camp|Camping gear|tent,torch,compass,lantern,backpack,stove,map,hammock;rope,knife,mat',
    '0|stationery|Stationery|pen,pencil,ruler,eraser,stapler,marker,crayon,notebook;paper,glue,tape,scissors,sharpener,rubber,clip',
    // tier 1: narrower themes
    '1|dog|Dog breeds|poodle,beagle,boxer,collie,dalmatian,labrador,pug,terrier;spaniel,husky,greyhound,bulldog,chihuahua,corgi,dachshund,dog',
    '1|cheese|Cheeses|cheddar,brie,gouda,feta,stilton,edam,camembert,parmesan;mozzarella,ricotta,halloumi,cheese',
    '1|pasta|Pasta shapes|penne,fusilli,spaghetti,lasagne,ravioli,farfalle,tagliatelle,macaroni;linguine,rigatoni,orzo,gnocchi,pasta',
    '1|dance|Dances|waltz,tango,salsa,polka,rumba,foxtrot,samba,ballet;jive,disco,twist,swing,charleston,flamenco,limbo,dance',
    '1|gem|Gemstones|ruby,emerald,sapphire,diamond,opal,pearl,topaz,amethyst;jade,amber,garnet,onyx,jet,coral,crystal',
    '1|metal|Metals|iron,copper,silver,gold,tin,zinc,lead,nickel;steel,brass,bronze,mercury,platinum,aluminium,chrome,metal',
    '1|herb|Herbs|basil,parsley,mint,thyme,rosemary,sage,dill,oregano;chive,coriander,bay,tarragon,lavender,herb',
    '1|spice|Spices|cinnamon,nutmeg,ginger,pepper,paprika,saffron,cumin,clove;turmeric,chilli,vanilla,mustard,curry,anise,spice',
    '1|nut|Nuts|almond,walnut,peanut,cashew,pecan,hazelnut,pistachio,chestnut;coconut,macadamia,acorn,nut',
    '1|bread|Breads|bagel,baguette,pitta,naan,brioche,ciabatta,focaccia,sourdough;roll,bun,toast,crumpet,croissant,loaf,rye,muffin,bread',
    '1|card|Card games|poker,snap,bridge,rummy,solitaire,blackjack,patience,canasta;whist,hearts,cheat,war,uno',
    '1|board|Board games|chess,draughts,ludo,monopoly,scrabble,backgammon,cluedo,checkers;go,risk,othello,mahjong,battleship',
    '1|capital|European capitals|paris,berlin,madrid,rome,vienna,lisbon,dublin,oslo;london,athens,prague,warsaw,brussels,amsterdam,helsinki,stockholm,copenhagen,budapest,bern',
    '1|africa|Countries in Africa|egypt,kenya,ghana,nigeria,morocco,ethiopia,senegal,uganda;chad,mali,niger,sudan,togo,angola,gabon,algeria,libya,tunisia',
    '1|asia|Countries in Asia|japan,china,india,nepal,thailand,vietnam,korea,laos;iran,iraq,oman,mongolia,bhutan,turkey,jordan',
    '1|river|Rivers|nile,amazon,thames,danube,rhine,seine,ganges,volga;mississippi,yangtze,congo,tiber,loire,mekong,indus,river',
    '1|car|Car parts|engine,wheel,bonnet,bumper,clutch,exhaust,gearbox,windscreen;boot,tyre,brake,mirror,seat,horn,door,trunk,hood,battery',
    '1|cocktail|Cocktails|mojito,martini,daiquiri,margarita,negroni,cosmopolitan,manhattan,bellini;punch,sangria,julep',
    '1|shoe|Footwear|sandal,boot,trainer,slipper,clog,loafer,flipflop,wellington;shoe,sneaker,heel,pump,mule,brogue',
    '1|hat|Hats|beret,bowler,fedora,beanie,sombrero,stetson,turban,helmet;cap,crown,bonnet,trilby,boater,panama,hat',
    '1|weapon|Medieval weapons|sword,lance,mace,axe,dagger,crossbow,spear,halberd;bow,club,pike,shield,flail,arrow',
    '1|fabric|Fabrics|cotton,silk,wool,linen,denim,velvet,satin,tweed;nylon,lace,leather,felt,suede,polyester,cashmere,corduroy',
    '1|sweet|Sweets|toffee,fudge,lollipop,liquorice,marshmallow,nougat,caramel,gumdrop;chocolate,mint,jellybean,bonbon,candy,truffle',
    '1|boat|Boats|canoe,kayak,yacht,ferry,dinghy,barge,gondola,raft;ship,liner,tug,junk,punt,schooner,trawler,sloop,boat',
    '1|aircraft|Aircraft|plane,helicopter,glider,balloon,drone,jet,airship,biplane;blimp,rocket,kite,zeppelin',
    '1|reptile|Reptiles|snake,lizard,crocodile,tortoise,turtle,gecko,iguana,chameleon;alligator,cobra,python,viper,adder,boa',
    '1|fish|Fish|salmon,trout,cod,tuna,herring,mackerel,haddock,carp;pike,perch,sole,plaice,bass,eel,sardine,anchovy,shark,ray,goldfish,fish',
    '1|baby|Baby animals|puppy,kitten,calf,lamb,foal,chick,cub,piglet;kid,joey,fawn,duckling,tadpole,gosling,cygnet,owlet',
    '1|home|Animal homes|nest,den,burrow,hive,kennel,stable,sty,lair;web,sett,warren,lodge,coop,shell,hutch,pen,barn,dam,eyrie',
    '1|school|Sciences|biology,chemistry,physics,geology,astronomy,botany,zoology,ecology;maths,science',
    '1|computer|Computer parts|keyboard,mouse,monitor,screen,printer,speaker,webcam,laptop;chip,cable,disk,drive,router,modem,memory,processor',
    '1|appliance|Kitchen appliances|oven,fridge,freezer,toaster,kettle,blender,microwave,dishwasher;mixer,grill,hob,cooker,stove',
    '1|winter|Winter sports|skiing,skating,curling,bobsleigh,luge,biathlon,snowboard,slalom;ice hockey,sledging',
    '1|athletics|Athletics events|sprint,marathon,hurdles,relay,javelin,discus,hammer,decathlon;steeplechase,shot put,long jump,high jump',
    '1|chess|Chess pieces|king,queen,rook,bishop,knight,pawn,castle',
    '1|royal|Royal titles|king,queen,prince,princess,duke,duchess,earl,baron;emperor,empress,count,countess,lord,lady,knight,sir',
    '1|currency|Currencies|euro,dollar,pound,yen,peso,rupee,franc,krona;yuan,rouble,lira,shilling,dinar,real,rand,won,mark,crown',
    '1|measure|Units of measure|metre,litre,gram,ounce,pound,inch,mile,acre;foot,yard,ton,tonne,pint,gallon,stone,second,hour,kilo',
    '1|time|Units of time|second,minute,hour,day,week,month,year,decade;century,moment,era,age,fortnight,millennium',
    '1|family|Family members|mother,father,sister,brother,aunt,uncle,cousin,nephew;niece,son,daughter,grandma,grandpa,mum,dad,papa',
    '1|bike|Bicycle parts|pedal,chain,saddle,spoke,frame,bell,brake,gear;wheel,tyre,handlebar,seat,light',
    '1|mountain|Mountains|everest,kilimanjaro,etna,fuji,olympus,matterhorn,vesuvius,elbrus;mont blanc,k2',
    '1|island|Islands|sicily,crete,cuba,iceland,bali,malta,tahiti,java;ireland,jamaica,borneo,cyprus,madagascar,greenland,corsica,sardinia',
    '1|greek|Greek gods|zeus,hera,apollo,athena,ares,hermes,poseidon,hades;artemis,aphrodite,demeter,dionysus,eros,nike',
    '1|shop|Shops|bakery,butcher,florist,chemist,grocer,newsagent,bookshop,jeweller;baker,greengrocer,pharmacy,boutique,deli,shop',
    '1|space|In space|comet,asteroid,galaxy,nebula,meteor,moon,star,satellite;planet,sun,rocket,orbit,quasar,pulsar',
    // tier 2: knowledge and "things that …"
    '2|keys|Things with keys|piano,keyboard,typewriter,lock,door,map,laptop,car;organ,computer,code,song,calculator',
    '2|teeth|Things with teeth|comb,saw,zip,gear,shark,rake,cog,crocodile;dog,mouth,key,fork,zipper',
    '2|legs|Things with legs|table,chair,stool,spider,trousers,tripod,easel,journey;race,relay,dog,cat,bed,sofa,desk,piano,bench,horse',
    '2|ringing|Things that ring|bell,phone,doorbell,alarm,ears,chime,buzzer;telephone,clock',
    '2|hands|Things with hands|clock,watch,stopwatch,poker,bridge,farm;cards,crew,deck',
    '2|faces|Things with faces|clock,watch,cliff,dice,cube,coin,rock,card;stopwatch,mountain,moon',
    '2|eyes|Things with eyes|needle,potato,storm,hurricane,peacock,hook;dice',
    '2|necks|Things with necks|bottle,guitar,giraffe,violin,swan,shirt,vase,flask;cello,banjo,ukulele,jumper',
    '2|spines|Things with spines|book,hedgehog,cactus,porcupine,urchin,thistle;fish',
    '2|shells|Things with shells|egg,snail,tortoise,turtle,crab,walnut,oyster,peanut;nut,mussel,clam,lobster,coconut,almond,pistachio,taco',
    '2|wings|Things with wings|plane,bat,angel,butterfly,hospital,dragon,fairy,stage;bird,bee,wasp,moth,fly,owl,eagle,duck,glider,mansion,palace,crow,swan,pigeon,parrot,robin,sparrow,goose,ladybird,dragonfly,beetle',
    '2|tails|Things with tails|comet,kite,coin,plane,tadpole,shirt;dog,cat,monkey,fox,mouse,horse,cow,pig,fish,lizard,whale,rat',
    '2|crowns|Things with crowns|king,queen,tooth,tree,pineapple,head,watch',
    '2|green|Things that are green|grass,frog,emerald,cucumber,shamrock,leaf,broccoli,moss;lime,pea,lettuce,mint,olive,cabbage,spinach,kiwi,jade,apple,pear,grape,celery,leek',
    '2|red|Things that are red|tomato,ruby,blood,strawberry,lobster,ladybird,postbox,brick;cherry,apple,rose,poppy,raspberry,radish,chilli,fire,rust,beetroot,wine,lips',
    '2|yellow|Things that are yellow|banana,lemon,canary,butter,yolk,mustard,daffodil,sunflower;sun,corn,gold,cheese,pineapple,taxi,bee,chick,duck',
    '2|white|Things that are white|snow,milk,chalk,ivory,salt,sugar,pearl,paper;swan,cloud,cotton,ghost,egg,tooth,rice,flour,daisy,lily,sheep,cream,bride',
    '2|sticky|Things that are sticky|glue,honey,tape,syrup,toffee,jam,gum,resin;caramel,tar,sap,treacle,candy,velcro',
    '2|cold|Cold things|ice,snow,frost,freezer,igloo,glacier,iceberg,icicle;fridge,winter,hail,penguin,popsicle,sleet',
    '2|hot|Hot things|sun,oven,lava,fire,sauna,desert,radiator,volcano;kettle,chilli,stove,toaster,grill,iron,summer,coal,candle,flame,pepper',
    '2|round|Things that are round|ball,coin,wheel,globe,pizza,button,ring,plate;moon,sun,orange,clock,record,bubble,doughnut,pearl,earth,tyre,circle,hoop,eye,disc,lid,apple,egg',
    '2|bounce|Things that bounce|ball,trampoline,cheque,kangaroo,email,spring',
    '2|fold|Things you fold|map,napkin,laundry,letter,arms,deckchair,umbrella,towel;paper,cards,sheet,clothes,chair,table,shirt,poker,tent',
    '2|pop|Things that pop|balloon,popcorn,cork,bubble,ears,toaster,question',
    '2|break|Things you can break|record,promise,news,ice,heart,rules,silence,code;glass,egg,leg,law,bread,window,habit,dawn,bank,neck,arm',
    '2|catch|Things you catch|cold,bus,train,breath,thief,fire,ball,fish;wave,glimpse,flu,eye,plane,taxi,sight,mouse,butterfly',
    '2|draw|Things you can draw|curtains,bath,sword,breath,picture,card,straws,crowd;blood,line,map,lots,water,conclusion,gun,attention,face,circle,horse',
    '2|run|Things that run|river,nose,tap,engine,mascara,program,ink;paint,race,business,shop,water,blood,bath,colour,dye,tights,clock,machine,computer,marathon',
    '2|cards|Playing card words|ace,king,queen,jack,joker,spade,heart,club;diamond,deck,suit,trump,knave',
    '2|genre|Music genres|jazz,blues,rock,reggae,punk,soul,disco,techno;metal,pop,folk,rap,funk,house,grunge,swing,country,opera,classical',
    '2|composer|Composers|bach,mozart,chopin,handel,haydn,verdi,vivaldi,wagner;beethoven,brahms,elgar,liszt,ravel,holst,strauss,schubert',
    '2|painter|Painters|monet,picasso,rembrandt,dali,vermeer,goya,turner,klimt;van gogh,matisse,munch,degas,renoir,cezanne,warhol,magritte',
    '2|bard|Shakespeare plays|hamlet,macbeth,othello,tempest,lear,cymbeline;romeo,juliet',
    '2|dwarf|Snow White\'s dwarfs|doc,grumpy,happy,sleepy,bashful,sneezy,dopey',
    '2|reindeer|Santa\'s reindeer|dasher,dancer,prancer,vixen,comet,cupid,donner,blitzen;rudolph',
    '2|zodiac|Star signs|aries,taurus,gemini,cancer,leo,virgo,libra,scorpio;sagittarius,capricorn,aquarius,pisces',
    '2|greekab|Greek letters|alpha,beta,gamma,delta,omega,sigma,theta,lambda;pi,mu,nu,xi,rho,tau,phi,chi,psi,epsilon,zeta,eta,iota,kappa,omicron,upsilon',
    '2|nato|NATO alphabet|alpha,bravo,charlie,delta,echo,foxtrot,golf,hotel;india,juliet,kilo,lima,mike,november,oscar,papa,quebec,romeo,sierra,tango,uniform,victor,whiskey,xray,yankee,zulu',
    '2|element|Chemical elements|oxygen,carbon,helium,neon,sodium,calcium,hydrogen,nitrogen;iron,gold,silver,tin,lead,zinc,copper,mercury,nickel,platinum,uranium,argon,iodine,chlorine,sulphur',
    '2|bone|Bones|skull,rib,femur,spine,pelvis,tibia,jaw,kneecap;sternum,humerus,radius,ulna,collarbone,vertebra,hip',
    '2|organ|Organs|heart,lung,liver,kidney,brain,stomach,bladder,spleen;skin,intestine,pancreas,appendix',
    '2|fairy|Fairy tale characters|cinderella,rapunzel,pinocchio,goldilocks,thumbelina,aladdin,gretel;hansel',
    '2|dino|Dinosaurs|raptor,stegosaurus,triceratops,diplodocus,iguanodon,allosaurus,pterodactyl',
    '2|language|Languages|french,german,spanish,dutch,italian,greek,polish,swedish;english,latin,welsh,hindi,arabic,chinese,japanese,russian,portuguese,turkish,danish,irish,finnish',
    '2|pirate|Pirate things|parrot,treasure,plank,cutlass,eyepatch,galleon,rum,cannon;ship,hook,map,flag,chest,gold,island,anchor',
    '2|circus|At the circus|clown,juggler,acrobat,tightrope,trapeze,ringmaster,unicycle,lion;tent,ring,elephant,magician,stilts',
    '2|wedding|At a wedding|bride,groom,veil,cake,vows,bouquet,confetti,toast;ring,dress,priest,speech,dance,rings,church',
    '2|beach|At the beach|sand,shell,wave,towel,bucket,spade,sunscreen,deckchair;sea,surf,pier,crab,umbrella,ice cream,parasol,sandcastle',
    '2|hospital|In a hospital|nurse,doctor,ward,stretcher,bandage,surgeon,plaster,syringe;bed,wheelchair,patient,pill,needle,mask',
    '2|magic|A magician\'s kit|wand,rabbit,cape,dove,cards,spell,potion,trick;hat,coin,box,saw,rope,assistant,illusion',
    '2|myth|Mythical creatures|dragon,unicorn,griffin,phoenix,mermaid,centaur,troll,goblin;elf,fairy,giant,ogre,pixie,dwarf,yeti,hydra,sphinx,minotaur,cyclops',
    '2|computer|Computer words|mouse,web,cloud,virus,bug,spam,cookie,tablet;tab,file,window,key,chip,net,apple,worm,stream,code,link,host',
    // tier 3: fill-ins (pre: ___ X, post: X ___), hidden words, sounds and rhymes
    '3|pre|___ ball|foot,snow,base,hand,basket,eye,fire,meat;net,volley,golf,cannon,gum,pin,soft,odd,moth,match,screw,fur,hair,dodge,curve,cotton,butter',
    '3|pre|___ fly|butter,dragon,fire,horse,house,green,black,may;fruit,gad,crane,saw,blue,bar,so,stone,white',
    '3|pre|___ cake|cup,pan,cheese,fish,sponge,carrot,birthday,wedding;rice,oat,tea,fruit,coffee,crab,hot,short,potato,cream,layer',
    '3|pre|___ house|green,light,tree,farm,club,ware,court,boat;dog,bath,mad,play,guest,opera,ice,hen,hot,full,power,coffee,town,sea,summer,road,school',
    '3|pre|___ man|snow,post,fire,police,straw,space,sales,chair;milk,dust,bin,show,gentle,sand,super,spider,bat,iron,frog,cave,horse,hang,mad,camera,door',
    '3|pre|___ box|post,lunch,juke,match,sand,shoe,tool,gear;letter,fuse,soap,chatter,ice,money,pill,jack,call,phone,music,cash,chocolate,horse,penalty',
    '3|pre|___ line|coast,dead,head,sky,hot,life,punch,washing;pipe,time,finish,side,base,tram,air,story,touch,hair,neck,water,shore,bread,date,power',
    '3|pre|___ ship|friend,hard,court,war,space,member,scholar,champion;relation,leader,owner,town,air,flag,battle,citizen,dictator,partner,sponsor,kin,worship,author',
    '3|pre|___ stone|mile,key,tomb,lime,sand,hail,flint,brim;gem,head,step,corner,birth,moon,blood,cobble,grave,whet,kidney,gall,lode,touch',
    '3|pre|___ board|key,skate,surf,chess,black,dart,card,floor;clip,cup,sound,snow,white,bill,score,dash,switch,ironing,bread,chalk,side,head,over,star,paddle,diving,drawing',
    '3|pre|___ light|moon,sun,star,flash,head,spot,candle,traffic;torch,day,lime,high,street,red,green,gas,flood,search,sky,lamp,night,fire,stop,tail,back,fan,pen,strobe',
    '3|pre|___ fish|gold,cat,sword,star,jelly,cray,shell,monk;angel,dog,blow,lion,flat,sun,cuttle,cod,parrot,zebra,clown,pipe,silver,lung,white,devil',
    '3|pre|___ corn|pop,uni,pepper,sweet,candy,barley;cap,acorn',
    '3|pre|___ ring|ear,key,boxing,wedding,nose,onion,toe,signet;tree,circus,teething,door,bull,napkin,curtain,smoke,spring,herring,oil,bell,piston,war',
    '3|pre|___ pot|tea,jack,crack,flower,hot,chimney,honey,melting;plant,coffee,stock,pepper,crock,flesh,ink,chamber,lobster',
    '3|pre|___ paper|news,sand,wall,toilet,tissue,wrapping,fly,rice;white,graph,brown,tracing,kitchen,crepe,litmus,blotting,note,waste,baking',
    '3|pre|___ bag|hand,sand,tea,bean,school,rag,wind,punch;sleeping,bum,doggy,mail,saddle,carrier,goody,air,money,bin,body,duffel,kit,tote,gas',
    '3|post|Fire ___|work,place,man,fly,truck,alarm,wood,side;ball,arm,cracker,engine,proof,fighter,brigade,escape,station,storm,light,bird',
    '3|post|Sun ___|flower,glasses,set,rise,burn,dial,shine,day;light,bed,beam,block,bathe,cream,hat,fish,spot,stroke,tan,roof,deck,dress,lamp',
    '3|post|Sea ___|horse,shell,weed,food,gull,lion,son,bed;side,salt,sick,water,front,man,dog,bird,port,plane,urchin,cucumber,breeze,level,star,serpent,snake,fish,way',
    '3|post|Book ___|shelf,case,worm,mark,keeper,end,shop,let;club,maker,binder,stall,store,stand,fair,plate',
    '3|post|Head ___|line,light,phones,ache,band,master,stand,rest;board,dress,lamp,set,start,way,wind,stone,count,hunter,land,lock,room,scarf,teacher,gear,first,strong,hunt,note,piece,quarters',
    '3|post|Water ___|fall,melon,mark,proof,lily,colour,front,slide;bed,bottle,cress,way,shed,park,polo,pistol,gun,side,tight,works,pipe,level,line,ski,spout,table,tower,wheel,board,hole,meter,mill,rat,snake,sport,vole,wings',
    '3|post|Butter ___|fly,cup,milk,scotch,nut,fingers,knife,bean;cream,ball,dish',
    '3|post|Rain ___|bow,coat,drop,fall,forest,storm,cloud,water;check,maker,proof,gauge,dance,boots,shower,wear',
    '3|post|Star ___|fish,light,dust,board,fruit,ship,burst,lit;gazer,let,dom,sign,chart,map,struck,ling',
    '3|post|Snow ___|man,ball,flake,drift,board,storm,drop,plough;fall,shoe,mobile,line,boot,cap,field,globe,white,angel',
    '3|post|Back ___|pack,ground,bone,fire,hand,log,yard,stage;side,space,lash,stroke,ache,door,drop,flip,gammon,rest,seat,slide,stab,stop,street,track,ward,water,wash,bench,date,end,fill,heel,light,office,order,pedal',
    '3|post|Key ___|board,hole,ring,stone,note,pad,word,chain;card,stroke,way,keeper,signature,worker,master,lock',
    '3|post|Hand ___|bag,shake,cuff,writing,ball,made,rail,stand;book,brake,cart,craft,gun,hold,kerchief,maiden,out,set,some,spring,picked,over,saw,print,work,glider,cream,towel',
    '3|post|Car ___|pet,rot,toon,go,pool,park,wash,ton;sick,boot,phone,seat,jack,alarm,port,key,d,e,t,ve,bon,amel,avan,riage,rier,nival,pent,goes',
    '3|hide|Hidden animals|scatter,bowling,pigment,dogma,batch,crowd,ratio,ramble',
    '3|hide|Hidden body parts|legend,clipper,shipment,chair,learn,armada,chinese;pharmacy,earth,heard,shinto',
    '3|hide|Hidden numbers|often,canine,weight,network,money,listen,freight,phone;stone,attention,bitten,gone,lone,bone',
    '3|hide|Hidden fruits|pearl,plumber,slime,update,figure,sublime;spear,appear,plumage,figurine',
    '3|homo|Sound like letters|bee,sea,tea,eye,pea,jay,you,why;queue,see,owe,are,ex,gee,cue,oh,ewe',
    '3|homo|Sound like numbers|won,too,for,ate,fore,to;two,four,eight,one',
    '3|homo|Sound like body parts|hare,knows,heal,mussel,hart,naval;sole,soul,eye,i',
    '3|homo|Sound like weather words|reign,hale,missed,son,whether,rein;rain,hail,mist,sun,weather',
    '3|homo|Sound like animals|dear,bare,hoarse,mousse,flee,links,yew;deer,bear,horse,moose,flea,lynx,ewe,hair',
    '3|rhyme|Rhymes with cat|hat,bat,mat,rat,flat,chat,spat,brat;sat,that,pat,vat,fat,gnat,splat,at,cat',
    '3|rhyme|Rhymes with moon|spoon,noon,tune,dune,june,balloon,baboon,raccoon;soon,loon,croon,prune,boon,lagoon,cartoon,typhoon,monsoon,maroon,cocoon,harpoon,saloon,platoon,tycoon,bassoon,buffoon,moon',
    '3|rhyme|Rhymes with bear|chair,pear,hair,stair,square,fair,glare,spare;bare,care,dare,air,where,there,wear,tear,flare,rare,share,mare,hare,pair,prayer,bear,heir',
  ];

  const NL = [
    // niveau 0: gewone thema's
    '0|fruit|Fruit|appel,banaan,kers,druif,mango,perzik,peer,meloen;sinaasappel,citroen,limoen,pruim,kiwi,dadel,vijg,aardbei,framboos,ananas,braam,fruit,mandarijn',
    '0|veg|Groenten|wortel,aardappel,ui,prei,erwt,kool,sla,spinazie;boon,mais,paprika,bloemkool,andijvie,biet,tomaat,komkommer,broccoli,radijs,groente',
    '0|colour|Kleuren|rood,blauw,groen,geel,paars,roze,bruin,grijs;oranje,zwart,wit,goud,zilver,beige,lila,turquoise,kleur,roomwit,olijf,perzik,kers,smaragd,robijn',
    '0|pet|Huisdieren|hond,kat,hamster,konijn,goudvis,papegaai,cavia,schildpad;muis,rat,parkiet,kanarie,huisdier,puppy,kitten',
    '0|farm|Boerderijdieren|koe,varken,schaap,geit,paard,kip,eend,ezel;haan,gans,kalkoen,konijn,hond,kat,lam,stier,pony',
    '0|body|Lichaamsdelen|arm,been,hand,voet,knie,elleboog,nek,schouder;hoofd,oog,oor,neus,kin,teen,vinger,rug,hiel,heup,buik,lip,duim,haar,pols,lichaam,hart',
    '0|clothes|Kleding|trui,rok,jas,broek,jurk,sjaal,sok,blouse;hoed,pet,want,laars,schoen,das,overhemd,vest,kleding',
    '0|weather|Weer|regen,sneeuw,wind,mist,hagel,onweer,zon,ijzel;storm,vorst,wolk,ijs,bliksem,donder,dauw,weer',
    '0|kitchen|Keukengerei|lepel,vork,mes,garde,pollepel,spatel,rasp,dunschiller;pan,pot,kom,kopje,bord,vergiet,zeef',
    '0|sport|Balsporten|voetbal,tennis,golf,hockey,korfbal,rugby,honkbal,volleybal;basketbal,handbal,squash,cricket,polo,bowling,softbal',
    '0|music|Muziekinstrumenten|piano,gitaar,viool,trommel,fluit,trompet,cello,harp;orgel,hoorn,triangel,tuba,saxofoon,klarinet,bas,drum,blokfluit,banjo,ukelele,contrabas',
    '0|vehicle|Voertuigen|auto,bus,vrachtwagen,trein,fiets,tram,busje,taxi;boot,vliegtuig,schip,scooter,brommer,metro,motor',
    '0|shape|Vormen|cirkel,vierkant,driehoek,ovaal,ster,hart,ruit,zeshoek;kubus,kegel,bol,kruis,ring,piramide,rechthoek,vorm',
    '0|furniture|Meubels|stoel,tafel,bank,bed,bureau,kledingkast,boekenkast,kruk;kast,ladekast,dressoir,fauteuil,bankje,meubel',
    '0|drink|Drankjes|thee,koffie,sap,melk,water,limonade,ranja,smoothie;wijn,bier,cola,frisdrank,karnemelk,drankje,rum,whiskey',
    '0|bird|Vogels|merel,mus,adelaar,uil,kraai,zwaan,duif,papegaai;eend,gans,kip,meeuw,specht,roodborst,ekster,valk,havik,spreeuw,pinguïn,struisvogel,kalkoen,reiger,ooievaar,koekoek,mees,vink,kievit,vogel,kanarie,parkiet',
    '0|ocean|Zeedieren|haai,walvis,dolfijn,octopus,krab,kwal,zeehond,inktvis;kreeft,kabeljauw,tonijn,zeester,paling,garnaal,rog,schildpad,mossel,oester,vis',
    '0|room|Kamers|keuken,slaapkamer,badkamer,zolder,kelder,gang,woonkamer,studeerkamer;garage,kantoor,bibliotheek,hal,bijkeuken,toilet,washok,kamer',
    '0|tool|Gereedschap|hamer,zaag,boor,moersleutel,beitel,tang,waterpas,vijl;bijl,schaaf,hark,schep,spade,schop,priem,gereedschap',
    '0|job|Beroepen|dokter,leraar,bakker,boer,piloot,loodgieter,kok,kapper;rechter,zanger,danser,chauffeur,ober,bouwvakker,schilder,acteur,slager,visser,chirurg,zuster',
    '0|day|Dagen van de week|maandag,dinsdag,woensdag,donderdag,vrijdag,zaterdag,zondag;dag',
    '0|month|Maanden|januari,februari,maart,april,juni,juli,augustus,oktober;mei,september,november,december,maand',
    '0|number|Getallen|twee,drie,vier,vijf,zes,zeven,acht,negen;een,tien,elf,twaalf,dozijn,nul,getal',
    '0|planet|Planeten|mercurius,venus,aarde,mars,jupiter,saturnus,uranus,neptunus;pluto,planeet',
    '0|flower|Bloemen|roos,tulp,madelief,lelie,orchidee,klaproos,zonnebloem,narcis;iris,viooltje,lotus,lavendel,jasmijn,hyacint,anjer,krokus,dahlia,bloem,boterbloem,sleutelbloem',
    '0|insect|Insecten|mier,bij,kever,vlinder,mot,wesp,libel,sprinkhaan;vlieg,vlo,mug,krekel,kakkerlak,termiet,lieveheersbeestje,insect,bug',
    '0|dessert|Toetjes|taart,vla,pudding,mousse,tiramisu,sorbet,pannacotta,brownie;ijs,cake,gebak,trifle,kwark,crumble,appeltaart,griesmeel,toetje,yoghurt,ijsje',
    '0|breakfast|Ontbijt|hagelslag,boterham,pap,croissant,ontbijtkoek,beschuit,muesli,cornflakes;ei,brood,jam,yoghurt,toast,pindakaas,kaas,thee,koffie,melk,sap,ontbijt',
    '0|school|Schoolvakken|wiskunde,geschiedenis,biologie,scheikunde,natuurkunde,tekenen,muziek,gym;frans,engels,duits,nederlands,latijn,grieks,economie,aardrijkskunde,geologie,sterrenkunde,plantkunde,dierkunde,ecologie',
    '0|tree|Bomen|eik,berk,wilg,esdoorn,den,iep,beuk,es;spar,ceder,palm,taxus,populier,kastanje,linde,kers,appel,pruim,lariks,boom',
    '0|wild|Wilde dieren|leeuw,tijger,olifant,giraf,zebra,beer,wolf,vos;hert,luipaard,jachtluipaard,nijlpaard,neushoorn,aap,gorilla,dier',
    '0|bath|In de badkamer|handdoek,zeep,shampoo,tandenborstel,spons,spiegel,scheermes,douche;wastafel,bad,toilet,kam,borstel,föhn',
    '0|tableware|Op tafel|bord,kom,kopje,glas,mok,schotel,servet,kan;lepel,vork,mes,theepot,tafel',
    '0|emotion|Gevoelens|blij,verdrietig,boos,bang,trots,jaloers,verveeld,zenuwachtig;vrolijk,kalm,eenzaam,opgewonden,droevig',
    '0|continent|Werelddelen|afrika,azië,europa,oceanië,antarctica,amerika;australië',
    '0|garden|In de tuin|gazon,heg,schuur,vijver,schutting,bloemperk,kas,terras;hek,pad,boom,bankje,schommel,gras,tuin',
    '0|toy|Speelgoed|pop,vlieger,jojo,puzzel,knuffel,knikkers,robot,rammelaar;bal,trein,blokken,tol,step,speelgoed',
    '0|camp|Kampeerspullen|tent,zaklamp,kompas,lantaarn,rugzak,brander,kaart,hangmat;touw,mes,matje,slaapzak,haringen',
    '0|stationery|Schrijfwaren|pen,potlood,liniaal,gum,nietmachine,stift,waskrijt,schrift;papier,lijm,plakband,schaar,puntenslijper,paperclip,etui',
    // niveau 1: smallere thema's
    '1|dog|Hondenrassen|poedel,beagle,boxer,collie,dalmatiër,labrador,mopshond,terriër;spaniel,husky,windhond,bulldog,chihuahua,corgi,tekkel,herder,keeshond,hond',
    '1|cheese|Kaassoorten|gouda,edam,brie,feta,cheddar,camembert,parmezaan,roquefort;mozzarella,ricotta,halloumi,kaas,maasdammer',
    '1|pasta|Pastasoorten|penne,fusilli,spaghetti,lasagne,ravioli,farfalle,tagliatelle,macaroni;linguine,rigatoni,orzo,gnocchi,pasta',
    '1|dance|Dansen|wals,tango,salsa,polka,rumba,foxtrot,samba,ballet;jive,disco,twist,swing,charleston,flamenco,limbo,hiphop,dans',
    '1|gem|Edelstenen|robijn,smaragd,saffier,diamant,opaal,parel,topaas,amethist;jade,barnsteen,granaat,onyx,koraal,kristal,edelsteen',
    '1|metal|Metalen|ijzer,koper,zilver,goud,tin,zink,lood,nikkel;staal,messing,brons,kwik,platina,aluminium,chroom,metaal',
    '1|herb|Kruiden|basilicum,peterselie,munt,tijm,rozemarijn,salie,dille,oregano;bieslook,koriander,laurier,dragon,lavendel,kruid',
    '1|spice|Specerijen|kaneel,nootmuskaat,gember,peper,paprika,saffraan,komijn,kruidnagel;kurkuma,chili,vanille,mosterd,kerrie,anijs',
    '1|nut|Noten|amandel,walnoot,pinda,cashew,pecan,hazelnoot,pistache,kastanje;kokosnoot,macadamia,eikel,noot',
    '1|bread|Broodsoorten|stokbrood,pistolet,krentenbol,ciabatta,focaccia,naan,bagel,brioche;croissant,roggebrood,toast,beschuit,bolletje,casino,tijgerbrood,pita,brood',
    '1|card|Kaartspellen|poker,klaverjassen,pesten,bridge,patience,blackjack,toepen,canasta;rikken,hartenjagen,eenentwintigen,uno,liegen,oorlogje',
    '1|board|Bordspellen|schaken,dammen,ganzenbord,monopoly,scrabble,backgammon,cluedo,risk;go,othello,mahjong,zeeslag,stratego,ludo',
    '1|capital|Europese hoofdsteden|parijs,berlijn,madrid,rome,wenen,lissabon,dublin,oslo;londen,athene,praag,warschau,brussel,amsterdam,helsinki,stockholm,kopenhagen,boedapest,bern',
    '1|africa|Landen in Afrika|egypte,kenia,ghana,nigeria,marokko,ethiopië,senegal,oeganda;tsjaad,mali,niger,soedan,togo,angola,gabon,algerije,libië,tunesië',
    '1|asia|Landen in Azië|japan,china,india,nepal,thailand,vietnam,korea,laos;iran,irak,oman,mongolië,bhutan,turkije,jordanië',
    '1|river|Rivieren|nijl,amazone,theems,donau,rijn,seine,ganges,maas;wolga,mississippi,schelde,ijssel,waal,congo,tiber,loire,mekong,rivier',
    '1|nlcity|Nederlandse steden|utrecht,groningen,leiden,haarlem,zwolle,maastricht,arnhem,breda;amsterdam,rotterdam,den haag,eindhoven,tilburg,delft,gouda,edam,alkmaar,stad',
    '1|car|Auto-onderdelen|motor,wiel,motorkap,kofferbak,bumper,koppeling,uitlaat,stuur;band,rem,spiegel,stoel,toeter,deur,accu,versnellingsbak,ruit',
    '1|cocktail|Cocktails|mojito,martini,daiquiri,margarita,negroni,cosmopolitan,manhattan,bellini;punch,sangria',
    '1|shoe|Schoeisel|sandaal,laars,sneaker,pantoffel,klomp,instapper,slipper,regenlaars;schoen,pump,muil,gympen,hak',
    '1|hat|Hoofddeksels|baret,bolhoed,fedora,muts,sombrero,cowboyhoed,tulband,helm;pet,kroon,hoed,petje,capuchon',
    '1|weapon|Middeleeuwse wapens|zwaard,lans,knots,bijl,dolk,kruisboog,speer,hellebaard;boog,schild,pijl,piek,strijdvlegel',
    '1|fabric|Stoffen|katoen,zijde,wol,linnen,denim,fluweel,satijn,tweed;nylon,kant,leer,vilt,suède,polyester,kasjmier,ribfluweel,stof',
    '1|sweet|Snoep|drop,toffee,lolly,spekje,zuurtje,nougat,karamel,winegum;chocola,pepermunt,suikerspin,dropje,kauwgom,snoep',
    '1|boat|Boten|kano,kajak,jacht,veerboot,sloep,aak,gondel,vlot;schip,onderzeeër,sleepboot,punter,schoener,trawler,rubberboot,botter,tjalk,boot',
    '1|aircraft|Luchtvaartuigen|vliegtuig,helikopter,luchtballon,drone,straaljager,zeppelin,watervliegtuig,tweedekker;raket,vlieger,luchtschip',
    '1|reptile|Reptielen|slang,hagedis,krokodil,schildpad,gekko,leguaan,kameleon,alligator;cobra,python,adder,boa,varaan',
    '1|fish|Vissen|zalm,forel,kabeljauw,tonijn,haring,makreel,schelvis,karper;snoek,baars,tong,schol,paling,sardine,ansjovis,haai,rog,goudvis,vis',
    '1|baby|Jonge dieren|puppy,kitten,kalf,lam,veulen,kuiken,welp,big;geitje,joey,reekalf,eendje,kikkervisje,gansje,jong',
    '1|home|Dierenverblijven|nest,hol,burcht,korf,hok,stal,kennel,kooi;web,bijenkorf,schelp,ren,schuur,dam,aquarium',
    '1|school|Wetenschappen|biologie,scheikunde,natuurkunde,geologie,sterrenkunde,plantkunde,dierkunde,ecologie;wiskunde,wetenschap',
    '1|computer|Computeronderdelen|toetsenbord,muis,monitor,beeldscherm,printer,speaker,webcam,laptop;chip,kabel,schijf,router,modem,geheugen,processor',
    '1|appliance|Keukenapparaten|oven,koelkast,vriezer,broodrooster,waterkoker,blender,magnetron,vaatwasser;mixer,grill,fornuis,kookplaat,airfryer,frituurpan',
    '1|winter|Wintersporten|skiën,schaatsen,curling,bobsleeën,rodelen,biatlon,snowboarden,ijshockey;langlaufen,skispringen',
    '1|athletics|Atletiekonderdelen|sprint,marathon,horden,estafette,speerwerpen,discuswerpen,kogelstoten,hoogspringen;polsstokhoogspringen,verspringen,tienkamp,kogel,speer',
    '1|chess|Schaakstukken|koning,dame,toren,loper,paard,pion',
    '1|royal|Adellijke titels|koning,koningin,prins,prinses,hertog,hertogin,graaf,baron;keizer,keizerin,gravin,jonkheer,ridder,heer,vorst,dame',
    '1|currency|Munteenheden|euro,dollar,pond,yen,peso,roepie,frank,kroon;yuan,roebel,lire,shilling,dinar,real,rand,won,mark,gulden',
    '1|measure|Maateenheden|meter,liter,gram,ons,pond,inch,mijl,kilo;voet,el,ton,pint,gallon,seconde,uur,hectare,are,duim',
    '1|time|Tijdseenheden|seconde,minuut,uur,dag,week,maand,jaar,eeuw;decennium,moment,tijdperk,millennium,kwartier',
    '1|family|Familieleden|moeder,vader,zus,broer,tante,oom,neef,nicht;zoon,dochter,oma,opa,mama,papa,kleinkind,zuster',
    '1|bike|Fietsonderdelen|trapper,ketting,zadel,spaak,frame,bel,rem,versnelling;wiel,band,stuur,lamp,bagagedrager,standaard,spatbord',
    '1|mountain|Bergen|everest,kilimanjaro,etna,fuji,olympus,matterhorn,vesuvius,elbroes;mont blanc,vaalserberg',
    '1|island|Eilanden|sicilië,kreta,cuba,ijsland,bali,malta,tahiti,texel;ierland,jamaica,borneo,cyprus,madagaskar,groenland,ameland,terschelling,vlieland,schiermonnikoog,java,corsica,sardinië',
    '1|greek|Griekse goden|zeus,hera,apollo,athena,ares,hermes,poseidon,hades;artemis,afrodite,demeter,dionysus,eros,nike',
    '1|shop|Winkels|bakker,slager,bloemist,apotheek,drogist,kruidenier,boekhandel,juwelier;groenteboer,visboer,kapper,supermarkt,markt,winkel',
    '1|space|In de ruimte|komeet,planetoïde,melkweg,nevel,meteoor,maan,ster,satelliet;planeet,zon,raket,baan,quasar,pulsar,sterrenstelsel',
    '1|snack|Hollandse lekkernijen|bitterbal,kroket,frikandel,stroopwafel,poffertjes,oliebol,pannenkoek,erwtensoep;haring,kibbeling,patat,friet,drop,hutspot,stamppot,kaas,hagelslag',
    // niveau 2: kennis en "dingen die …"
    '2|teeth|Dingen met tanden|kam,zaag,rits,tandwiel,haai,hark,vork,krokodil;mond,hond,leeuw,kaak',
    '2|legs|Dingen met poten|tafel,stoel,kruk,spin,statief,ezel,hond,kat;bed,bank,bureau,piano,koe,paard,varken,schaap,geit,insect,bankje,mier,kever',
    '2|hands|Dingen met wijzers|klok,horloge,kompas,stopwatch,weegschaal,barometer,toerenteller',
    '2|eyes|Dingen met ogen|naald,aardappel,dobbelsteen,pauw,storm,orkaan,kaas;haak',
    '2|necks|Dingen met een hals|fles,gitaar,giraf,viool,zwaan,vaas,cello,karaf;banjo,ukelele,contrabas,trui,jurk',
    '2|spines|Dingen met stekels|egel,cactus,distel,zee-egel,stekelvarken,hulst,braam,stekelbaars;roos',
    '2|shells|Dingen met een schaal of schelp|ei,slak,schildpad,krab,walnoot,oester,mossel,kreeft;noot,kokosnoot,amandel,pistache,hazelnoot,kokkel,garnaal',
    '2|wings|Dingen met vleugels|vliegtuig,vleermuis,engel,vlinder,draak,fee,piano,paleis;vogel,bij,wesp,mot,vlieg,uil,adelaar,eend,kraai,zwaan,duif,papegaai,mus,merel,kip,gans,libel,kever,ziekenhuis,meeuw,valk,havik',
    '2|tails|Dingen met een staart|komeet,vlieger,vliegtuig,kikkervisje,file,muis;hond,kat,aap,vos,paard,koe,varken,vis,hagedis,walvis,rat,eekhoorn,leeuw,tijger',
    '2|green|Dingen die groen zijn|gras,kikker,smaragd,komkommer,klaver,blad,broccoli,mos;limoen,erwt,sla,munt,olijf,kool,spinazie,kiwi,jade,appel,peer,druif,prei,boon,courgette',
    '2|red|Dingen die rood zijn|tomaat,robijn,bloed,aardbei,kreeft,baksteen,radijs,framboos;kers,appel,roos,klaproos,chili,vuur,roest,biet,wijn,lippen,paprika',
    '2|yellow|Dingen die geel zijn|banaan,citroen,kanarie,boter,dooier,mosterd,narcis,zonnebloem;zon,mais,goud,kaas,ananas,taxi,bij,kuiken,eend',
    '2|white|Dingen die wit zijn|sneeuw,melk,krijt,ivoor,zout,suiker,parel,papier;zwaan,wolk,katoen,spook,ei,tand,rijst,bloem,madelief,lelie,schaap,ijsbeer,room,bruid',
    '2|sticky|Dingen die plakken|lijm,honing,plakband,stroop,toffee,jam,kauwgom,hars;karamel,teer,sap,klittenband,snoep,pleister,etiket',
    '2|cold|Koude dingen|ijs,sneeuw,vorst,vriezer,iglo,gletsjer,ijsberg,ijspegel;koelkast,winter,hagel,pinguïn,ijsje,ijzel',
    '2|hot|Hete dingen|zon,oven,lava,vuur,sauna,woestijn,radiator,vulkaan;waterkoker,chili,fornuis,broodrooster,grill,strijkijzer,zomer,kolen,kaars,vlam,peper',
    '2|round|Ronde dingen|bal,munt,wiel,wereldbol,pizza,knoop,ring,bord;maan,zon,sinaasappel,klok,plaat,bel,donut,parel,aarde,band,cirkel,hoepel,oog,schijf,deksel,appel,ei,bolletje,bol,kogel',
    '2|break|Dingen die je kunt breken|record,belofte,ijs,hart,stilte,code,glas,ruit;ei,been,arm,nek,brood,raam,wet,regel,gewoonte,bank,dag',
    '2|run|Dingen die kunnen lopen|neus,kraan,klok,motor,horloge,tijd,film,contract;rivier,water,zaak,mens,hond,kat,dier,paard,computer,programma,verf',
    '2|draw|Dingen die je kunt trekken|lootje,conclusie,kies,gordijn,kaart,zwaard,thee,streep;tand,lijn,aandacht,publiek,kar,wagen,neus,bal,les,lering',
    '2|cards|Speelkaarten|aas,koning,vrouw,boer,joker,schoppen,harten,klaveren;ruiten,dek,troef,kaart,heer',
    '2|genre|Muziekstijlen|jazz,blues,rock,reggae,punk,soul,disco,techno;metal,pop,folk,rap,funk,house,grunge,swing,country,opera,klassiek,smartlap,levenslied',
    '2|composer|Componisten|bach,mozart,chopin,händel,haydn,verdi,vivaldi,wagner;beethoven,brahms,elgar,liszt,ravel,holst,strauss,schubert,sweelinck',
    '2|painter|Schilders|rembrandt,vermeer,mondriaan,escher,picasso,monet,dalí,goya;van gogh,hals,steen,bosch,appel,munch,degas,renoir,warhol,magritte,matisse',
    '2|dwarf|Dwergen van Sneeuwwitje|doc,giechel,niezel,stoetel,bloosje,droompje,mopperkont',
    '2|sint|Sinterklaas|mijter,staf,pepernoot,schoen,stoomboot,schimmel,surprise,marsepein;piet,sint,gedicht,zak,roe,amerigo,speculaas,letter,taaitaai',
    '2|zodiac|Sterrenbeelden|ram,stier,tweelingen,kreeft,leeuw,maagd,weegschaal,schorpioen;boogschutter,steenbok,waterman,vissen',
    '2|greekab|Griekse letters|alfa,bèta,gamma,delta,omega,sigma,theta,lambda;pi,mu,nu,xi,rho,tau,phi,chi,psi,epsilon,zèta,èta,jota,kappa,omikron,ypsilon,beta',
    '2|nato|NAVO-alfabet|alfa,bravo,charlie,delta,echo,foxtrot,golf,hotel;india,juliet,kilo,lima,mike,november,oscar,papa,quebec,romeo,sierra,tango,uniform,victor,whiskey,x-ray,yankee,zulu',
    '2|element|Scheikundige elementen|zuurstof,koolstof,helium,neon,natrium,calcium,waterstof,stikstof;ijzer,goud,zilver,tin,lood,zink,koper,kwik,nikkel,platina,uranium,argon,jodium,chloor,zwavel',
    '2|bone|Botten|schedel,rib,dijbeen,ruggengraat,bekken,scheenbeen,kaak,knieschijf;borstbeen,opperarmbeen,spaakbeen,ellepijp,sleutelbeen,wervel,heup,bot',
    '2|organ|Organen|hart,long,lever,nier,hersenen,maag,blaas,milt;huid,darm,alvleesklier,blindedarm',
    '2|fairy|Sprookjesfiguren|assepoester,rapunzel,pinokkio,roodkapje,sneeuwwitje,doornroosje,grietje,repelsteeltje;hans,duimelijntje',
    '2|dino|Dinosaurussen|stegosaurus,triceratops,diplodocus,brontosaurus,iguanodon,allosaurus,raptor',
    '2|language|Talen|frans,duits,spaans,nederlands,italiaans,grieks,pools,zweeds;engels,latijn,fries,hindi,arabisch,chinees,japans,russisch,portugees,turks,deens,iers,fins',
    '2|pirate|Piratenspullen|papegaai,schat,plank,sabel,ooglapje,galjoen,rum,kanon;schip,haak,kaart,vlag,kist,goud,eiland,anker',
    '2|circus|In het circus|clown,jongleur,acrobaat,koorddanser,trapeze,eenwieler,leeuw,piste;tent,olifant,goochelaar,stelten,paard',
    '2|wedding|Op een bruiloft|bruid,bruidegom,sluier,bruidstaart,ringen,boeket,confetti,getuige;ring,jurk,dominee,speech,dans,kerk,taart,gemeentehuis',
    '2|beach|Op het strand|zand,schelp,golf,handdoek,emmer,schep,zonnebrand,strandstoel;zee,surfplank,pier,krab,parasol,ijsje,zandkasteel,strandbal,windscherm',
    '2|hospital|In het ziekenhuis|zuster,brancard,verband,chirurg,gips,injectie,infuus,afdeling;dokter,bed,rolstoel,patiënt,röntgen,pil,naald,mondkapje',
    '2|magic|Goochelspullen|toverstok,konijn,cape,duif,kaarten,spreuk,toverdrank,truc;hoed,munt,doos,zaag,touw,assistent',
    '2|myth|Fabeldieren|draak,eenhoorn,griffioen,feniks,zeemeermin,centaur,trol,kabouter;elf,fee,reus,dwerg,yeti,hydra,sfinx,minotaurus,cycloop,weerwolf',
    '2|computer|Computertermen|muis,web,cloud,virus,bug,spam,cookie,tablet;tab,bestand,venster,toets,chip,net,app,worm,stream,code,link,host',
    // niveau 3: samenstellingen (pre: ___woord, post: woord___), verborgen woorden, klanken en rijm
    '3|pre|___bal|voet,sneeuw,hand,basket,korf,gehakt,honk,volley;net,golf,kanon,kauw,bitter,disco,straat,kerst,vuur,tennis,zaal,soft',
    '3|pre|___vlieg|paarden,huis,brom,steek,zweef,fruit,eendags,mest;vuur,dans',
    '3|pre|___taart|appel,kersen,slagroom,verjaardags,bruids,kwark,chocolade,noten;aardbeien,ijs,rijst,abrikozen,pruimen,vruchten,boter,kaas,mokka',
    '3|pre|___huis|boom,tuin,raad,zieken,waren,pak,gast,zomer;koffie,theater,school,stad,ouder,land,bad,dorp,club,poppen,glas,speel,woon,gemeente,ijs,opera',
    '3|pre|___man|brandweer,politie,zaken,tuin,kikvors,stuur,timmer,water;zee,vuilnis,melk,krant,boots,koop,spider,super,bat,ijzer,vak,buiten,klusjes,lands,sport,hulp,kerst,sneeuw',
    '3|pre|___doos|schoen,brood,lucifer,muziek,koek,spaar,gereedschap,sigaren;pennen,juwelen,naai,kartonnen,EHBO',
    '3|pre|___lijn|kust,tram,bus,was,levens,grens,tijd,hulp;start,zij,eind,doel,straf,hart,lucht,stip,haar,water,brood,nul,mid,richt,horizon,grond,telefoon',
    '3|pre|___schap|vriend,land,gezel,moeder,zwanger,kampioen,eigen,weten;vader,ouder,broeder,graaf,leider,lid,burger,koning',
    '3|pre|___steen|mijl,graf,kalk,zand,hagel,bak,hoek,nier;edel,gal,toets,kei,straat,kassei,maan,bloed,vuur,zeep,dobbel,grind,klinker',
    '3|pre|___bord|schaak,dam,dart,toetsen,school,verkeers,score,prik;ganzen,soep,uithang,naam,klem,schakel,ontbijt',
    '3|pre|___licht|maan,zon,sterren,flits,kaars,stop,zwaai,dag;rem,achter,nood,tegen,schemer,nacht,straat,kerst,neon,kunst,ster,waak,mist,groot,zoek',
    '3|pre|___vis|goud,zwaard,inkt,zilver,papegaai,zaag,koffer,kogel;maan,clown,plat,vlieg,zee,zoetwater,stok,zoet,zout,egel',
    '3|pre|___koek|ontbijt,pannen,peper,boter,kruid,eier,honing;kokos,gember,stroop',
    '3|pre|___ring|oor,sleutel,neus,trouw,uien,servet,boks,jaar;teen,verlovings,zegel,bijt,gordijn,vinger',
    '3|pre|___pot|thee,koffie,bloem,suiker,inkt,spaar,mosterd,honing;jam,plant,kook,hut,kamer',
    '3|pre|___papier|kranten,schuur,behang,toilet,vloei,cadeau,rijst,bak;inpak,schrijf,ruitjes,lijntjes,teken,kopieer,wc,keuken,boterham,zijde,klad,vet,lakmoes',
    '3|pre|___tas|hand,school,boodschappen,rug,sport,laptop,strand,toilet;fiets,schouder,heup,draag,koel,reis,plastic,linnen,jute,luier,gereedschap,post',
    '3|post|Vuur___|werk,toren,vreter,pijl,steen,vlieg,zee,proef;wapen,rood,vast,haard,kracht,bal,doop,linie,spuwer,salamander,tang,peloton',
    '3|post|Zonne___|bloem,bril,brand,straal,scherm,stelsel,wijzer,paneel;bank,kracht,vlek,hoed,dak,jurk,energie,klep,boiler,dauw,koning,cel,schijn',
    '3|post|Zee___|paard,schelp,wier,hond,meeuw,leeuw,ster,egel;zout,ziek,water,kant,man,vaart,slag,mijl,dijk,bodem,reis,lucht,golf,haven,arend,eend,koe,duivel,anemoon,bonk,bries,spiegel,vis,weg,straat,land',
    '3|post|Boeken___|plank,kast,worm,legger,winkel,beurs,week,bon;club,lijst,steun,rek,stal,stalletje',
    '3|post|Hoofd___|pijn,stad,kussen,letter,rol,zaak,doek,agent;telefoon,kantoor,lijn,gerecht,prijs,deksel,dorp,ingang,kwartier,taak,trainer,vak,weg,straat,stuk,persoon,regel,bureau,bord',
    '3|post|Water___|val,meloen,merk,dicht,lelie,verf,glijbaan,pas;bed,fles,kers,weg,park,polo,pistool,kant,werk,leiding,ski,niveau,lijn,toren,rad,ballet,stof,man,ijsje,kraan,koker,ratten,slang,sport,ruimte,kering,schade,kracht,hoen,hond,stand,spiegel,druppel,molen,vogel',
    '3|post|Boter___|bloem,ham,melk,koek,vloot,berg,letter,mes;bal,saus,zacht,thee,kaas,pot',
    '3|post|Regen___|boog,jas,druppel,bui,woud,water,wolk,meter;laars,pak,ton,kleding,kap,dans,seizoen,tijd,worm,put,pijp,buis,scherm,dag,val,bak',
    '3|post|Sneeuw___|pop,bal,vlok,storm,ploeg,schuiver,klokje,uil;val,man,schoen,scooter,grens,kanon,ketting,witje,vrij,wit,engel,blind,brij,hoop,jacht,laag,pret,ruimer,wereld,bui,duin,lucht,bril',
    '3|post|Rug___|zak,graat,leuning,pijn,slag,wervel,dekking,zwemmen;steun,nummer,tas,gedekt,spier,ligging,borstel',
    '3|post|Sleutel___|bos,gat,hanger,ring,woord,bloem,been,kind;rol,positie,figuur,stuk,kast,kaart,dienst,maker,haar',
    '3|post|Hand___|tas,schoen,doek,rem,boek,werk,schrift,bal;druk,vat,leiding,granaat,gebaar,lezer,boeien,kar,greep,tekening,vaardig,pop,zaag,veger,dienst,kracht,teken,bagage,bereik,palm',
    '3|post|Auto___|weg,band,ruit,sleutel,dief,maat,ped,stoel;deur,rit,gordel,bus,scooter,wrak,spuiter,wasstraat,mobiel,dealer,verhuur,radio,dak,lamp,spiegel,kerkhof',
    '3|hide|Verborgen dieren|ramp,spinazie,hertog,ratel,koekje,lampion,bijbel,valkuil;bijl,uilskuiken',
    '3|hide|Verborgen lichaamsdelen|armoede,boord,brug,standaard,zoogdier,hartstikke,kinkhoest,maagd;schoorsteen,noord,bruggen',
    '3|hide|Verborgen getallen|achter,zelf,meteen,gevierd,gracht,steen;nacht,pacht,tiener,vierkant',
    '3|hide|Verborgen fruit|kersvers,dadelijk,speer,besparen,mangoest,kerstman;kerst',
    '3|homo|Klinkt als een letter|thee,vee,wee,zee,el,es,ei,zet;en,ij,haa,kaa,pee,dee,tee,cee,bee',
    '3|homo|Dieren met een tweede betekenis|das,kraan,ezel,bok,muis,mol,bij,mot;spin,haan,vos,slak,kikker,rog,hond,kat',
    '3|rhyme|Rijmt op kat|nat,mat,lat,gat,vat,schat,plat,rat;stad,blad,pad,bad,wat,dat,kat,glad,zat,pat',
    '3|rhyme|Rijmt op boom|droom,room,stroom,zoom,oom,toom,gnoom,atoom;loom,schroom,boom,doom,chroom,tom',
    '3|rhyme|Rijmt op muis|huis,kruis,buis,thuis,luis,pluis,sluis,ruis;muis,gedruis,kluis,abuis',
  ];

  const norm = (w) => String(w).toLowerCase().replace(/[\s-]+/g, '');
  const banks = {};
  /** The bank of a content language: categories with their shown words (picks) and every word that fits (all). */
  function bank(lang) {
    const L = lang === 'nl' ? 'nl' : 'en';
    if (banks[L]) return banks[L];
    const cats = (L === 'nl' ? NL : EN).map((s, id) => {
      const [t, tag, name, rest] = s.split('|');
      const [pk, al] = rest.split(';');
      const list = (x) => (x ? x.split(',').map((w) => w.trim()).filter(Boolean) : []);
      const picks = list(pk), also = list(al);
      return { id, tier: Number(t), tag, name, picks, all: new Set(picks.concat(also).map(norm)) };
    });
    const byTier = [0, 1, 2, 3].map((t) => cats.filter((c) => c.tier === t));
    return (banks[L] = { lang: L, cats, byTier });
  }

  /* Difficulty: the tiers of the categories in a puzzle (one per group), and the extra tier for a fifth group. */
  const TIERS = { easy: [0, 0, 1, 1], normal: [0, 1, 2, 3], hard: [1, 2, 3, 3], expert: [2, 3, 3, 3] };
  const EXTRA = { easy: 2, normal: 2, hard: 2, expert: 3 };
  const LEVELS = ['easy', 'normal', 'hard', 'expert'];
  function tiersFor(level, n) {
    const base = (TIERS[level] || TIERS.normal).slice();
    if (n <= 3) return base.slice(1);
    if (n >= 5) return base.concat([EXTRA[level] != null ? EXTRA[level] : 2]);
    return base;
  }

  /** A puzzle: n categories (distinct tags), four words each, none of them listed in another chosen category. The
      groups come out sorted from the easiest to the trickiest: that order is their colour. */
  function generate(rng, lang, level, n) {
    const B = bank(lang), tiers = tiersFor(level, n);
    const rnd = (k) => Math.floor(rng() * k);
    const shuffle = (a) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = rnd(i + 1); [b[i], b[j]] = [b[j], b[i]]; } return b; };
    for (let attempt = 0; attempt < 600; attempt++) {
      const chosen = [], tags = new Set();
      for (const t of tiers) {
        let pool = [];
        // the wanted tier, or the nearest one that still has a category with a fresh tag
        for (const d of [0, -1, 1, -2, 2, -3, 3]) {
          const tt = t + d;
          if (tt < 0 || tt > 3) continue;
          pool = B.byTier[tt].filter((c) => !tags.has(c.tag) && !chosen.includes(c));
          if (pool.length) break;
        }
        const c = pool[rnd(pool.length)];
        chosen.push(c); tags.add(c.tag);
      }
      const groups = [];
      let ok = true;
      for (const c of chosen) {
        const elig = c.picks.filter((w) => chosen.every((o) => o === c || !o.all.has(norm(w))));
        if (elig.length < 4) { ok = false; break; }
        groups.push({ c, words: shuffle(elig).slice(0, 4), r: rng() });
      }
      if (!ok) continue;
      groups.sort((a, b) => a.c.tier - b.c.tier || a.r - b.r);
      const out = groups.map((g, rank) => ({ name: g.c.name, words: g.words, rank, tier: g.c.tier, id: g.c.id }));
      const tiles = shuffle(out.flatMap((g, gi) => g.words.map((w) => ({ w, g: gi }))));
      return { v: 1, lang: B.lang, level, groups: out, tiles: tiles.map((x) => x.w) };
    }
    return null;
  }

  /* A player's own puzzle (Make): four groups of four words, in the order the maker gave them (easiest first). */
  const MK_NAME = 32, MK_WORD = 16;
  const mkText = (s, max) => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim().slice(0, max) : '');
  function validateCustom(d) {
    const errs = [];
    if (!d || !Array.isArray(d.groups) || d.groups.length !== 4) return [T('A puzzle has exactly four groups.', 'Een puzzel heeft precies vier groepjes.')];
    const seen = new Set();
    let dup = false;
    d.groups.forEach((g, i) => {
      const name = g && mkText(g.name, MK_NAME);
      if (!name) errs.push(T(`Group ${i + 1} needs a name.`, `Groepje ${i + 1} heeft een naam nodig.`));
      const words = g && Array.isArray(g.words) ? g.words.map((w) => mkText(w, MK_WORD)) : [];
      if (words.length !== 4 || words.some((w) => !w)) errs.push(T(`Group ${i + 1} needs four words.`, `Groepje ${i + 1} heeft vier woorden nodig.`));
      words.forEach((w) => { if (!w) return; const k = norm(w); if (seen.has(k)) dup = true; seen.add(k); });
    });
    if (dup) errs.push(T('Every word may appear only once.', 'Elk woord mag maar één keer voorkomen.'));
    return errs;
  }
  function fromCustom(d, rng) {
    const groups = d.groups.map((g, rank) => ({ name: mkText(g.name, MK_NAME), words: g.words.map((w) => mkText(w, MK_WORD)), rank, tier: rank, id: -1 - rank }));
    const all = groups.flatMap((g) => g.words), out = all.slice();
    for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
    return { v: 1, lang: App.lang, level: 'custom', groups, tiles: out };
  }

  /* Colour and shape per group, from the easiest (yellow circle) to the trickiest (purple diamond); a fifth is pink. */
  const COLOURS = ['--p-yellow', '--p-green', '--p-blue', '--p-purple', '--p-pink'];
  const EMOJI = ['🟨', '🟩', '🟦', '🟪', '🟧'];
  const SHAPES = [
    '<circle cx="12" cy="12" r="7"/>',
    '<path d="M12 4.5 20 19H4z"/>',
    '<rect x="5.5" y="5.5" width="13" height="13" rx="1.5"/>',
    '<path d="M12 3.5 20.5 12 12 20.5 3.5 12z"/>',
    '<path d="m12 3.5 2.6 5.6 6 .7-4.5 4.1 1.2 6L12 17l-5.3 2.9 1.2-6L3.4 9.8l6-.7z"/>',
  ];
  const SHAPE_NAMES = [T('circle', 'cirkel'), T('triangle', 'driehoek'), T('square', 'vierkant'), T('diamond', 'ruit'), T('star', 'ster')];
  function shapeEl(i) {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'grp-shape');
    s.innerHTML = `<g fill="#231F2A" stroke="#FFFCF5" stroke-width="1.4" stroke-linejoin="round">${SHAPES[i % SHAPES.length]}</g>`;
    return s;
  }
  const PTS = [100, 150, 200, 250, 300];

  /* Levels: four worlds from easy to expert, with fewer mistakes allowed in the last ones; endless levels after that. */
  const WORLDS = [[T('Warm-up', 'Opwarmen'), 1], [T('Thinking cap', 'Denkpet op'), 16], [T('Tricky', 'Lastig'), 31], [T('Master', 'Meester'), 46]];
  const starsOf = (r) => (!r.win ? 0 : r.data && r.data.mistakes === 0 ? 3 : r.data && r.data.mistakes <= 1 ? 2 : 1);
  const STARS_TEXT = T('3★ without a mistake · 2★ with one mistake', '3★ zonder fout · 2★ met één fout');
  const goalText = (lives) => T(`Find every group with at most ${lives} mistakes`, `Vind alle groepjes met hoogstens ${lives} fouten`);
  function levelCfg(n) {
    const level = n <= 15 ? 'easy' : n <= 30 ? 'normal' : n <= 45 ? 'hard' : 'expert';
    const lives = n <= 38 ? 4 : n <= 52 ? 3 : 2;
    return { options: { level, lives }, goal: goalText(lives), stars: starsOf, starsText: STARS_TEXT };
  }
  function endlessCfg(k) {
    const G = App.levels, level = G.cycle(k, ['hard', 'expert', 'expert']), lives = G.cycle(k, [3, 3, 2]);
    return { options: { level, lives }, goal: goalText(lives), stars: starsOf, starsText: STARS_TEXT };
  }

  const css = `
  .grp { display: flex; flex-direction: column; align-items: center; gap: 12px; width: 100%; max-width: 560px; margin: 0 auto; }
  .grp-area { display: flex; flex-direction: column; gap: 8px; width: 100%; }
  .grp-board { container-type: inline-size; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; width: 100%; }
  .grp-tile { min-width: 0; min-height: 64px; padding: 6px 3px; border-radius: 10px; border: 2px solid var(--line-2); background: var(--surface-2); color: var(--ink);
    font: 800 15px/1.12 var(--round); letter-spacing: .02em; text-transform: uppercase; overflow-wrap: anywhere; hyphens: auto; cursor: pointer;
    box-shadow: 0 2px 0 var(--line-2); transition: transform .12s, background .12s, color .12s; touch-action: manipulation; user-select: none; -webkit-user-select: none; }
  .grp-tile.fit { font-size: clamp(9.5px, calc((25cqw - 16px) / (var(--n) * .72)), 15px); letter-spacing: 0; }
  .grp-tile[aria-pressed="true"] { background: var(--ink); color: var(--surface); border-color: var(--ink); box-shadow: 0 2px 0 var(--ink-2); }
  .grp-tile:active { transform: scale(.96); }
  .grp-tile.shake { animation: shake .35s; }
  .grp-row { --c: var(--p-yellow); position: relative; display: grid; grid-template-columns: 26px minmax(0, 1fr); align-items: center; gap: 10px; min-height: 64px; padding: 8px 12px;
    border-radius: 10px; border: 2px solid var(--ill-ink); background: color-mix(in srgb, var(--c) 58%, #fff); color: #231F2A; box-shadow: 0 2px 0 var(--ill-shadow); text-align: center; }
  .grp-row .grp-shape { width: 24px; height: 24px; }
  .grp-row b { display: block; font: 850 15px/1.15 var(--round); letter-spacing: .03em; text-transform: uppercase; overflow-wrap: anywhere; }
  .grp-row span { display: block; margin-top: 2px; font-size: 13.5px; font-weight: 650; text-transform: uppercase; overflow-wrap: anywhere; }
  .grp-row > div { padding-right: 26px; }
  .grp-row.lost { border-style: dashed; }
  .grp-row.new { animation: grp-pop .42s var(--ease) both; }
  @keyframes grp-pop { 0% { transform: scale(.85); opacity: 0; } 60% { transform: scale(1.03); opacity: 1; } 100% { transform: none; } }
  .grp-dots { display: flex; align-items: center; justify-content: center; gap: 7px; min-height: 22px; font-size: 14px; color: var(--ink-2); }
  .grp-dot { width: 14px; height: 14px; border-radius: 50%; background: var(--ink); }
  .grp-dot.used { background: transparent; border: 2px solid var(--line-2); }
  .grp-tools { display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; }
  .grp-tools .btn { min-width: 96px; }
  .grp-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  @media (max-width: 380px) { .grp-board, .grp-area { gap: 6px; } .grp-tile { min-height: 58px; } .grp-tools .btn { min-width: 0; } }
  @media (prefers-reduced-motion: reduce) { .grp-tile.shake, .grp-row.new { animation: none; } .grp-tile { transition: none; } }
  `;

  /* Illustrated tile: a board of word tiles with the top row locked in as a yellow group. */
  const K = '#231F2A', O = `stroke="${K}" stroke-width="2" stroke-linejoin="round"`;
  const xs = [12.2, 18.4, 24.6, 30.8], ys = [23.2, 28.6, 34];
  const art = `<rect x="1" y="1" width="46" height="46" rx="11" fill="#4E9F5E" ${O}/>` +
    '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/>' +
    '<ellipse cx="24" cy="43.2" rx="16" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
    `<rect x="8.5" y="13.5" width="31" height="28" rx="4.5" fill="#CDBF9F" ${O}/>` +
    `<rect x="8.5" y="11" width="31" height="28" rx="4.5" fill="#FBF6EA" ${O}/>` +
    `<rect x="11.5" y="14.2" width="25" height="6.4" rx="2" fill="#F2C641" stroke="${K}" stroke-width="1.6"/>` +
    '<circle cx="15.2" cy="17.4" r="1.7" fill="#231F2A"/><path d="M19 17.4h14" stroke="#231F2A" stroke-width="1.6" stroke-linecap="round"/>' +
    '<path d="M13 15.6h4" stroke="rgba(255,255,255,.7)" stroke-width="1.2" stroke-linecap="round"/>' +
    ys.map((y, r) => xs.map((x, c) => `<rect x="${x}" y="${y}" width="5" height="4.2" rx="1.1" fill="${(r === 1 && c === 2) || (r === 2 && c === 0) ? '#7B5CC8' : '#EADFC6'}" stroke="${K}" stroke-width="1.2"/>`).join('')).join('') +
    '<path d="M11.5 12.8h6" stroke="rgba(255,255,255,.9)" stroke-width="1.3" stroke-linecap="round"/>';

  /* Make: the editor, one card per group. */
  function editor(root, ed) {
    const { h } = ed;
    const d = ed.data;
    if (!Array.isArray(d.groups) || d.groups.length !== 4) d.groups = [0, 1, 2, 3].map(() => ({ name: '', words: ['', '', '', ''] }));
    d.groups.forEach((g, i) => {
      if (!g || typeof g !== 'object') d.groups[i] = g = { name: '', words: [] };
      if (typeof g.name !== 'string') g.name = '';
      if (!Array.isArray(g.words)) g.words = [];
      while (g.words.length < 4) g.words.push('');
      g.words.length = 4;
    });
    const inputs = [];
    const count = h('p', { class: 'grp-mk-count', 'aria-live': 'polite' });
    function mark() {
      const seen = new Map();
      inputs.forEach((inp) => { const k = norm(inp.value); if (k) seen.set(k, (seen.get(k) || 0) + 1); });
      inputs.forEach((inp) => inp.classList.toggle('bad', !!norm(inp.value) && seen.get(norm(inp.value)) > 1));
      const filled = inputs.filter((inp) => mkText(inp.value, MK_WORD)).length;
      count.textContent = T(`${filled} of 16 words`, `${filled} van de 16 woorden`);
    }
    const cards = d.groups.map((g, i) => {
      const name = h('input', { class: 'input grp-mk-name', value: g.name, maxlength: MK_NAME, autocomplete: 'off',
        placeholder: T('What they have in common', 'Wat ze gemeen hebben'), 'aria-label': T(`Name of group ${i + 1}`, `Naam van groepje ${i + 1}`),
        oninput: () => { g.name = name.value; ed.change(); } });
      const words = g.words.map((w, j) => {
        const inp = h('input', { class: 'input grp-mk-word', value: w, maxlength: MK_WORD, autocomplete: 'off', spellcheck: 'false',
          placeholder: T(`Word ${j + 1}`, `Woord ${j + 1}`), 'aria-label': T(`Group ${i + 1}, word ${j + 1}`, `Groepje ${i + 1}, woord ${j + 1}`),
          oninput: () => { g.words[j] = inp.value; ed.change(); mark(); } });
        inputs.push(inp);
        return inp;
      });
      const head = h('div', { class: 'grp-mk-head', style: { '--c': `var(${COLOURS[i]})` } }, shapeEl(i), h('span', null, [T('Easiest', 'Makkelijkst'), T('Medium', 'Gemiddeld'), T('Hard', 'Moeilijk'), T('Trickiest', 'Lastigst')][i]));
      return ed.panel(T(`Group ${i + 1}`, `Groepje ${i + 1}`), head, name, h('div', { class: 'grp-mk-words' }, ...words));
    });
    root.append(h('div', { class: 'grp-mk' },
      ed.panel(T('Your puzzle', 'Jouw puzzel'), count, ed.hint(T('Write four groups of four words that share something. Order them from easiest to trickiest: that sets their colour. A good puzzle has a word or two that seems to fit another group.',
        'Schrijf vier groepjes van vier woorden die iets gemeen hebben. Zet ze van makkelijk naar lastig: dat bepaalt hun kleur. Een goede puzzel heeft een woord dat ook bij een ander groepje lijkt te passen.'))),
      h('div', { class: 'grp-mk-grid' }, ...cards)));
    mark();
  }
  const CREATE = {
    check: 'valid',
    blank: () => ({ v: 1, groups: [0, 1, 2, 3].map(() => ({ name: '', words: ['', '', '', ''] })) }),
    editor,
    validate: validateCustom,
    texts: (d) => (d && Array.isArray(d.groups) ? d.groups.flatMap((g) => [g && g.name].concat(g && Array.isArray(g.words) ? g.words : [])) : []).filter((x) => typeof x === 'string' && x),
    summary: () => T('4 groups of 4 words', '4 groepjes van 4 woorden'),
    thumb: () => '<rect x="1" y="1" width="46" height="46" rx="8" fill="#FBF6EA" stroke="#231F2A" stroke-width="2"/>' +
      '<rect x="6" y="6" width="36" height="8" rx="2" fill="#F2C641" stroke="#231F2A" stroke-width="1.4"/>' +
      [17, 26, 35].map((y) => [6, 15.3, 24.6, 33.9].map((x) => `<rect x="${x}" y="${y}" width="8" height="7" rx="1.6" fill="#EADFC6" stroke="#231F2A" stroke-width="1.2"/>`).join('')).join(''),
    css: `
    .grp-mk { display: flex; flex-direction: column; gap: 14px; width: 100%; max-width: 760px; margin-inline: auto; }
    .grp-mk-count { margin: 0; font: 850 15px var(--round); color: var(--ink); font-variant-numeric: tabular-nums; }
    .grp-mk-grid { display: grid; grid-template-columns: 1fr; gap: 14px; }
    @container mk-stage (min-width: 640px) { .grp-mk-grid { grid-template-columns: 1fr 1fr; } }
    .grp-mk-head { --c: var(--p-yellow); display: flex; align-items: center; gap: 8px; padding: 6px 10px; border-radius: 8px; border: 2px solid var(--ill-ink);
      background: color-mix(in srgb, var(--c) 58%, #fff); color: #231F2A; font: 800 13px var(--round); }
    .grp-mk-head .grp-shape { width: 20px; height: 20px; }
    .grp-mk-words { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .grp-mk-word { font-weight: 700; text-transform: uppercase; }
    .grp-mk-word::placeholder { text-transform: none; font-weight: 450; }
    .grp-mk-word.bad { border-color: var(--bad); }
    `,
  };

  App.register({
    id: 'word-groups',
    name: T('Word Groups', 'Groepjes'),
    cat: 'words',
    by: 'IAMichan',
    added: '2026-12-13',
    desc: T('Sort sixteen words into four hidden groups of four, with only a few mistakes allowed.', 'Verdeel zestien woorden over vier verborgen groepjes van vier, met maar een paar fouten.'),
    tags: 'connections categories groups words link sort groepjes categorieën verbanden woorden indelen nyt connections puzzel',
    icon: '<rect x="3" y="3.5" width="18" height="5" rx="1.5"/><rect x="3" y="11" width="4" height="4" rx="1"/><rect x="8.7" y="11" width="4" height="4" rx="1"/><rect x="14.3" y="11" width="6.7" height="4" rx="1"/><rect x="3" y="17" width="7.5" height="4" rx="1"/><rect x="13" y="17" width="8" height="4" rx="1"/>',
    art,
    help: T(`<p>Sixteen words hide four groups of four. Find what each group has in common.</p>
      <ul><li><b>Tap</b> four words you think belong together and press <b>Submit</b>.</li>
      <li>Right: the group locks in as a coloured row and shows its name. Wrong: you lose one of your <b>mistakes</b> (the dots).</li>
      <li><b>One away!</b> means three of your four words belong together.</li>
      <li><b>Shuffle</b> mixes the board, which often shows you a new link. <b>Deselect</b> clears your choice.</li></ul>
      <p>Watch out for words that seem to fit two groups: every word belongs to exactly one. Groups go from easy to tricky:
      yellow ● and green ▲ are plain themes, blue ■ needs more thought and purple ◆ is wordplay, like words that go before
      another word, hidden words or sound-alikes.</p>
      <p>Points for every group (trickier ones are worth more), for every mistake you kept and for speed.</p>
      <h3>Levels</h3><p>Sixty levels from easy to expert, with fewer mistakes allowed further on, then endless levels. Three stars without a mistake.</p>`,
    `<p>Zestien woorden verbergen vier groepjes van vier. Ontdek wat elk groepje gemeen heeft.</p>
      <ul><li><b>Tik</b> vier woorden aan die volgens jou bij elkaar horen en druk op <b>Controleer</b>.</li>
      <li>Goed: het groepje wordt een gekleurde rij met zijn naam erbij. Fout: je verliest een van je <b>fouten</b> (de bolletjes).</li>
      <li><b>Eén ernaast!</b> betekent dat drie van je vier woorden bij elkaar horen.</li>
      <li><b>Husselen</b> zet de woorden anders neer, zo zie je vaak een nieuw verband. <b>Wissen</b> haalt je keuze weg.</li></ul>
      <p>Pas op voor woorden die bij twee groepjes lijken te passen: elk woord hoort bij precies één. De groepjes gaan van
      makkelijk naar lastig: geel ● en groen ▲ zijn gewone thema's, blauw ■ vraagt meer denkwerk en paars ◆ is woordspel,
      zoals samenstellingen, verborgen woorden of woorden die hetzelfde klinken.</p>
      <p>Punten voor elk groepje (lastigere zijn meer waard), voor elke fout die je overhoudt en voor snelheid.</p>
      <h3>Levels</h3><p>Zestig levels van makkelijk tot expert, met verderop minder fouten, daarna eindeloze levels. Drie sterren zonder fout.</p>`),
    controls: [
      { keys: 'Arrows', pad: 'dpad', do: T('Choose a word', 'Kies een woord') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Tap a word', 'Tik op een woord'), do: T('Select or deselect a word', 'Woord kiezen of weghalen') },
      { keys: 'S', pad: 'X', touch: T('Tap Submit', 'Tik op Controleer'), do: T('Submit your four words', 'Je vier woorden controleren') },
      { keys: 'R', pad: 'Y', touch: T('Tap Shuffle', 'Tik op Husselen'), do: T('Shuffle the board', 'Woorden husselen') },
      { keys: 'Backspace', touch: T('Tap Deselect', 'Tik op Wissen'), do: T('Clear your choice', 'Keuze wissen') },
    ],
    score: { unit: 'points', better: 'max' },
    daily: true,
    tune: [
      { key: 'lives', name: T('Mistakes allowed', 'Toegestane fouten'), min: 1, max: 8, step: 1, def: 4, restart: true },
      { key: 'groups', name: T('Groups', 'Groepjes'), desc: T('How many groups of four are on the board.', 'Hoeveel groepjes van vier er op het bord liggen.'), min: 3, max: 5, step: 1, def: 4, restart: true },
      { key: 'away', name: T('"One away" hint', 'Hint "Eén ernaast"'), desc: T('Say so when three of your four words belong together.', 'Laat weten wanneer drie van je vier woorden bij elkaar horen.'), min: 0, max: 1, step: 1, def: 1, fmt: (v) => (v ? T('On', 'Aan') : T('Off', 'Uit')) },
      { key: 'par', name: T('Time for a speed bonus', 'Tijd voor snelheidsbonus'), min: 60, max: 600, step: 30, def: 180, fmt: (v) => App.fmtTime(v) },
    ],
    levels: { count: 60, get: levelCfg, endless: (k) => endlessCfg(k), worlds: WORLDS },
    achievements: [
      { id: 'perfect', name: T('Flawless', 'Foutloos'), desc: T('Find every group without a mistake.', 'Vind alle groepjes zonder fout.'), icon: 'starFill', test: (e) => e.win && e.data && e.data.mistakes === 0 },
      { id: 'close', name: T('Close call', 'Op het nippertje'), desc: T('Win with no mistakes left.', 'Win zonder fouten over.'), icon: 'flame', test: (e) => e.win && e.data && e.data.left === 0 },
      { id: 'purple', name: T('Purple first', 'Paars eerst'), desc: T('Find the trickiest group first.', 'Vind het lastigste groepje als eerste.'), icon: 'sparkle', test: (e) => e.win && e.data && e.data.trickyFirst },
      { id: 'expert', name: T('Word master', 'Woordmeester'), desc: T('Win an expert puzzle.', 'Win een expertpuzzel.'), icon: 'crown', test: (e) => e.win && e.data && e.data.level === 'expert' },
      { id: 'fast', name: T('Quick thinker', 'Snelle denker'), desc: T('Win within one minute.', 'Win binnen een minuut.'), icon: 'bolt', test: (e) => e.win && e.data && e.data.t <= 60 },
    ],
    tutorial: {
      options: { level: 'easy' },
      seed: 7,
      steps: [
        { target: '.grp-board', text: T('Sixteen words hide four groups of four. Find what each group has in common.', 'Zestien woorden verbergen vier groepjes van vier. Ontdek wat elk groepje gemeen heeft.') },
        { target: '.grp-board', waitFor: (root) => root.querySelectorAll('.grp-tile[aria-pressed="true"]').length >= 4, text: T('Tap four words that you think belong together.', 'Tik vier woorden aan die volgens jou bij elkaar horen.') },
        { target: '.grp-submit', waitFor: 'submit', text: T('Now tap Submit. A right guess locks the group in, a wrong one costs a mistake.', 'Tik nu op Controleer. Goed geraden wordt een vaste rij, fout kost je een fout.') },
        { target: '.grp-dots', text: T('These dots are the mistakes you have left. Shuffle helps you spot new links. Good luck!', 'Deze bolletjes zijn je fouten die over zijn. Husselen helpt je nieuwe verbanden te zien. Succes!') },
      ],
    },
    create: CREATE,
    css,

    mount(root, ctx) {
      const { h } = ctx;
      const isLevel = ctx.mode === 'level';
      const custom = ctx.custom && !validateCustom(ctx.custom).length ? ctx.custom : null;
      const levelSeg = isLevel || custom ? null : ctx.optionSeg('level', [['easy', T('Easy', 'Makkelijk')], ['normal', T('Normal', 'Normaal')], ['hard', T('Hard', 'Moeilijk')], ['expert', T('Expert', 'Expert')]], 'normal');
      const lv = ctx.option('level', 'normal');
      const level = LEVELS.includes(lv) ? lv : 'normal';
      const lives = custom ? 4 : isLevel ? Math.max(1, Math.min(8, Number(ctx.option('lives', 4)) || 4)) : ctx.tune('lives');
      const n = custom ? 4 : ctx.tune('groups');
      const lang = App.lang === 'nl' ? 'nl' : 'en';
      const sig = [lang, level, lives, n, ctx.mode, ctx.session && ctx.session.level].join('|');

      // resume a round that was left, or make a new puzzle
      const saved = custom ? null : ctx.load();
      const resume = saved && saved.v === 1 && saved.sig === sig && saved.P;
      const P = resume ? saved.P : custom ? fromCustom(custom, ctx.rng.next) : generate(ctx.rng.next, lang, level, n);
      if (!P) { root.append(ctx.placeholder({ title: T('No puzzle', 'Geen puzzel'), text: T('No puzzle could be made.', 'Er kon geen puzzel worden gemaakt.') })); return; }
      const G = P.groups.length;
      const groupOf = new Map();
      P.groups.forEach((g, gi) => g.words.forEach((w) => groupOf.set(w, gi)));
      let order = resume ? saved.order.slice() : P.tiles.slice();
      const solved = resume ? saved.solved.slice() : []; // group indices, in the order they were found
      const guesses = resume ? saved.guesses.slice() : []; // per guess: the group of each chosen word
      const tried = new Set(resume ? saved.tried : []);
      let mistakes = resume ? saved.mistakes : 0;
      const sel = new Set();
      let done = false, busy = false;

      const bar = ctx.bar([{ key: 'g', label: T('Groups', 'Groepjes'), value: `0 / ${G}` }, { key: 't', label: T('Time', 'Tijd'), value: ctx.fmtTime(0) }]);
      const timer = ctx.timer((s) => bar.set('t', ctx.fmtTime(s)));
      const live = h('p', { class: 'grp-sr', role: 'status' });
      const rows = h('div', { class: 'grp-area' });
      const board = h('div', { class: 'grp-board', role: 'group', 'aria-label': T('Words', 'Woorden') });
      const dots = h('div', { class: 'grp-dots' });
      const shuffleBtn = ctx.btn(T('Shuffle', 'Husselen'), () => shuffle());
      const clearBtn = ctx.btn(T('Deselect', 'Wissen'), () => deselect());
      const submitBtn = ctx.btn(T('Submit', 'Controleer'), () => submit(), 'primary grp-submit');
      const tools = h('div', { class: 'grp-tools' }, shuffleBtn, clearBtn, submitBtn);

      const say = (text) => { live.textContent = ''; ctx.timeout(() => { live.textContent = text; }, 30); };
      const points = () => solved.reduce((a, gi) => a + PTS[Math.min(PTS.length - 1, P.groups[gi].rank)], 0);

      function rowEl(gi, fresh, lost) {
        const g = P.groups[gi];
        const el = h('div', { class: `grp-row${lost ? ' lost' : ''}`, style: { '--c': `var(${COLOURS[g.rank % COLOURS.length]})` }, role: 'group',
          'aria-label': `${g.name} (${SHAPE_NAMES[g.rank % SHAPE_NAMES.length]}): ${g.words.join(', ')}` },
          shapeEl(g.rank), h('div', null, h('b', null, g.name), h('span', null, g.words.join(', '))));
        if (fresh && !App.reducedMotion()) el.classList.add('new');
        return el;
      }
      function renderRows(fresh, lost) {
        rows.replaceChildren(...solved.map((gi, i) => rowEl(gi, fresh === gi, lost != null && i >= lost)));
        rows.hidden = !solved.length;
      }
      function renderBoard() {
        board.replaceChildren(...order.map((w) => {
          const len = [...w].length;
          const b = h('button', { type: 'button', class: `grp-tile${len > 6 ? ' fit' : ''}`, style: { '--n': len },'aria-pressed': sel.has(w) ? 'true' : 'false', lang: P.lang }, w);
          b.addEventListener('click', () => toggle(w, b));
          return b;
        }));
        board.hidden = !order.length;
      }
      function renderDots() {
        const left = Math.max(0, lives - mistakes);
        dots.replaceChildren(h('span', null, T('Mistakes left:', 'Fouten over:')),
          ...Array.from({ length: lives }, (_, i) => h('span', { class: `grp-dot${i < left ? '' : ' used'}`, 'aria-hidden': 'true' })),
          h('span', { class: 'grp-sr' }, String(left)));
        dots.setAttribute('aria-label', T(`Mistakes left: ${left} of ${lives}`, `Fouten over: ${left} van ${lives}`));
      }
      function renderTools() {
        submitBtn.disabled = done || sel.size !== 4;
        clearBtn.disabled = done || !sel.size;
        shuffleBtn.disabled = done || order.length < 2;
        bar.set('g', `${solved.length} / ${G}`);
      }
      function store() {
        if (done || custom) return;
        ctx.save({ v: 1, sig, P, order, solved, guesses, tried: [...tried], mistakes, t: timer.get() });
      }

      function toggle(w, b) {
        if (done || busy) return;
        if (!timer.running) timer.start();
        if (sel.has(w)) sel.delete(w);
        else if (sel.size < 4) sel.add(w);
        else { ctx.sfx.soft(); return; }
        b.setAttribute('aria-pressed', sel.has(w) ? 'true' : 'false');
        ctx.sfx.tap();
        ctx.tutorialStep('select');
        renderTools();
      }
      function deselect() {
        if (done || busy || !sel.size) return;
        sel.clear(); renderBoard(); renderTools();
      }
      function shuffle() {
        if (done || busy) return;
        const a = order.slice();
        for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(ctx.rng.next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
        order = a;
        ctx.sfx.tap(); renderBoard(); renderTools(); store();
      }
      function submit() {
        if (done || busy || sel.size !== 4) return;
        if (!timer.running) timer.start();
        const words = [...sel];
        const key = words.map(norm).sort().join('|');
        if (tried.has(key)) { ctx.toast(T('Already guessed!', 'Al geprobeerd!')); say(T('Already guessed', 'Al geprobeerd')); return; }
        tried.add(key);
        ctx.tutorialStep('submit');
        const gs = words.map((w) => groupOf.get(w));
        guesses.push(gs);
        const counts = {};
        gs.forEach((g) => { counts[g] = (counts[g] || 0) + 1; });
        const most = Math.max(...Object.values(counts));
        if (most === 4) {
          const gi = gs[0];
          solved.push(gi);
          order = order.filter((w) => groupOf.get(w) !== gi);
          sel.clear();
          ctx.sfx.good(); ctx.vibrate(15);
          ctx.live(points());
          renderRows(gi); renderBoard(); renderTools();
          say(T(`Right: ${P.groups[gi].name}`, `Goed: ${P.groups[gi].name}`));
          if (solved.length === G) end(true); else store();
          return;
        }
        mistakes++;
        ctx.sfx.bad(); ctx.vibrate(40);
        const away = most === 3 && ctx.tune('away');
        if (away) ctx.toast(T('One away!', 'Eén ernaast!'));
        say(away ? T('One away', 'Eén ernaast') : T('Not a group', 'Geen groepje'));
        renderDots();
        if (!App.reducedMotion()) {
          board.querySelectorAll('.grp-tile[aria-pressed="true"]').forEach((b) => { b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); });
        }
        if (mistakes >= lives) { end(false); return; }
        store();
      }

      function end(win) {
        done = true; timer.stop(); ctx.clearSave();
        sel.clear(); renderTools();
        const t = Math.max(1, timer.get()), left = Math.max(0, lives - mistakes);
        const found = solved.length;
        const finish = () => {
          let score = points();
          const bonus = win ? Math.max(0, Math.round((ctx.tune('par') - t) * 2)) : 0;
          if (win) score += left * 100 + bonus;
          const shareGrid = guesses.map((gs) => gs.map((g) => EMOJI[P.groups[g].rank % EMOJI.length]).join(''));
          const trickyFirst = solved.length > 0 && P.groups[solved[0]].rank === G - 1;
          ctx.finish({
            win, score,
            title: win ? (mistakes === 0 ? T('Flawless!', 'Foutloos!') : T('All groups found', 'Alle groepjes gevonden')) : T('Out of mistakes', 'Geen fouten meer over'),
            text: win ? T(`You found all ${G} groups.`, `Je vond alle ${G} groepjes.`) : T(`You found ${found} of the ${G} groups.`, `Je vond ${found} van de ${G} groepjes.`),
            shareGrid,
            data: { mistakes, left, solved: found, groups: G, level: custom ? 'custom' : level, trickyFirst, t, lang: P.lang },
            stats: [[T('Groups', 'Groepjes'), `${found} / ${G}`], [T('Mistakes', 'Fouten'), `${mistakes} / ${lives}`], [T('Time', 'Tijd'), ctx.fmtTime(t)], [T('Speed bonus', 'Snelheidsbonus'), bonus]],
          });
        };
        if (win) { ctx.timeout(finish, App.reducedMotion() ? 300 : 800); return; }
        // reveal the groups that were not found, one by one
        busy = true;
        const firstLost = solved.length;
        const rest = P.groups.map((_, gi) => gi).filter((gi) => !solved.includes(gi));
        const step = App.reducedMotion() ? 0 : 550;
        rest.forEach((gi, i) => ctx.timeout(() => {
          solved.push(gi);
          order = order.filter((w) => groupOf.get(w) !== gi);
          renderRows(gi, firstLost); renderBoard();
        }, step * (i + 1)));
        ctx.timeout(finish, step * (rest.length + 1) + 700);
      }

      const input = ctx.input.grid(board, '.grp-tile', { cols: 4, keys: { x: false } });
      void input;
      ctx.keys((e) => {
        if (done || e.metaKey || e.ctrlKey || e.altKey) return;
        const k = e.key;
        if (k === 's' || k === 'S') { e.preventDefault(); submit(); }
        else if (k === 'r' || k === 'R' || k === 'GamepadY') { e.preventDefault(); shuffle(); }
        else if (k === 'Backspace' || k === 'Delete') { e.preventDefault(); deselect(); }
      });

      const wrap = h('div', { class: 'grp' }, ...[levelSeg ? h('div', { class: 'g-row' }, levelSeg) : null, bar, rows, board, dots, tools, live].filter(Boolean));
      wrap.grp = { puzzle: () => P, solved, get mistakes() { return mistakes; }, lives }; // for the tests
      root.append(wrap);
      if (resume && saved.t) timer.reset(saved.t);
      renderRows(); renderBoard(); renderDots(); renderTools();
      if (resume && solved.length) ctx.live(points());
    },
  });

  if (App.byId && App.byId['word-groups']) App.byId['word-groups']._grp = { generate, bank, tiersFor, norm, validateCustom, LEVELS, EN, NL };
})(window.App);
