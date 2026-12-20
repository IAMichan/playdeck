/* Letter Lock: crack a five-letter combination lock in six tries.
   Every try turns the dials: a pin that clicks into place (right letter, right spot),
   a ring (the letter is in the word, but elsewhere) or a dead dial (not in the word).
   Word lists for English and Dutch: ANSWERS are common words that can come up, EXTRA are
   other words that are accepted as a try. The answer comes from ctx.rng, so the daily lock
   is the same for everyone per language. */
(function (App) {
  'use strict';
  const T = App.T;

  /* ---------- word lists ---------- */
  const WORDS = {
    en: {
      answers: 'about above actor acute adapt admit adopt adult after again agent agree ahead alarm album alert alike alive allow alone along alter amber among angel anger angle angry ankle apart apple apply apron arena argue arise armor arrow aside asset attic audio audit avoid awake award aware awful bacon badge badly baker basic basin basis batch beach beard beast begin being belly below bench berry birth black blade blame bland blank blast blaze bleak blend bless blind blink block blond blood bloom blown board boast bonus boost booth bored bound brain brake brand brass brave bread break breed brick bride brief bring brisk broad broke brook broom brown brush build built bunch burst buyer cabin cable camel canal candy canoe cargo carry carve catch cause cedar chain chair chalk charm chart chase cheap check cheek cheer chess chest chief child chill choir chord civic civil claim clamp clash class clean clear clerk click cliff climb clock close cloth cloud clown coach coast cocoa color comet comic coral couch cough could count court cover crack craft crane crash crate crawl crazy cream creek crest crisp cross crowd crown crude cruel crumb crust curve cycle daily dairy daisy dance dated dealt death debut decay delay delta dense depth diary dirty disco ditch diver dizzy dodge doing donor doubt dough dozen draft drain drama drank drawn dread dream dress dried drift drill drink drive drove dwarf eager eagle early earth easel eaten eight elbow elder elect elite empty enemy enjoy enter entry equal error essay event every exact exist extra fable faint fairy faith false fancy fault feast fence ferry fetch fever fewer fiber field fifth fifty fight final first flame flash fleet flesh float flock flood floor flour fluid flush flute focus foggy force forge forth forty forum found frame fresh front frost fruit fully funny gauge ghost giant given glass gleam globe glove goose grace grade grain grand grant grape graph grasp grass grave gravy great green greet grief grill grind groan group grove growl grown guard guess guest guide habit happy harsh haste hatch haunt heart heavy hedge hello hence herbs hobby honey honor horse hotel house human humid humor hurry ideal image imply inbox index inner input issue ivory jelly jewel joint jolly judge juice jumbo kayak knife knock known label labor large laser later laugh layer learn lease least leave legal lemon level lever light limit linen liver local lodge logic loose lorry lover lower loyal lucky lunar lunch lyric magic major maker mango manor maple march match mayor medal media melon mercy merit merry metal meter might minor minus mirth model moist money month moral motor mount mouse mouth movie muddy music naive nasty naval nerve never newly night ninja noble noise north notch novel nurse nylon oasis occur ocean offer often olive onion opera orbit order organ other otter ought ounce outer owner oxide ozone paint panel panic paper party pasta paste patch pause peace peach pearl pedal penny perch phase phone photo piano piece pilot pinch pitch pizza place plain plane plant plate plaza plead pluck plumb plump point polar porch pouch pound power press price pride prime print prior prize probe proof proud prove pulse punch pupil puppy purse quack queen query quest quick quiet quilt quite quota quote radar radio rainy raise rally ranch range rapid ratio raven reach react ready realm rebel relax relay reply rider ridge rifle right rigid rinse risky rival river roast robin robot rocky roost rough round route royal rugby ruler rural salad salon sandy sauce scale scarf scene scent scone scoop scope score scout scrap screw seize sense serve seven shade shake shall shape share shark sharp sheep sheet shelf shell shift shine shiny shirt shock shore short shout sight silly since siren sixth sixty skate skill skirt skull slate sleep slice slide slope small smart smell smile smoke snack snail snake sneak snowy solar solid solve sorry sound south space spare spark speak spear speed spell spend spice spicy spike spine spoon sport spray squad stack staff stage stair stake stamp stand stare start state steak steam steel steep steer stick stiff still sting stock stone stool storm story stove straw strip stuck study stuff style sugar suite sunny super surge swamp swarm sweat sweep sweet swift swing sword syrup table taken taste teach tempo tenth thank theme there thick thief thing think third thorn those three threw throw thumb tiger tight timer tired title toast today token tooth topic torch total touch tough towel tower toxic trace track trade trail train trait tread treat trend trial tribe trick tried troop truck truly trunk trust truth tulip tutor twice twist uncle under union unite unity until upper upset urban usage usual vague valid value valve vapor vault venue verse video vigor villa vinyl viola virus visit vital vivid vocal voice voter wagon waist waste watch water weary weave wedge weigh weird whale wheat wheel where which while whisk white whole whose widow width witch woman world worry worth would wound woven wrist write wrong yacht yeast yield young youth zebra',
      extra: 'aback abbey abbot abide abled abode abort abuse abyss acorn acres acrid adage adept admin adobe adorn afoot afoul agape agate agile aging aglow agony aided aider aides aimed aimer aired aisle alias alibi alien align allay alley allot alloy aloft aloha aloud alpha altar amass amaze amble amend amiss amity ample amply amuse angst anime annex annoy annul antes anvil aorta apace aphid apnea appal aptly arbor ardor areas argon argot armed aroma arose array arson ascot ashen ashes asked aspen assay atoll atoms atone auger aught augur aunts aunty autos avail avert avian awash awoke axial axiom axion azure babes backs bagel baggy bails bairn baits baked bakes balds balls balmy balsa banal bands bandy bangs banjo banks barbs bards bared barer bares barge barks barns baron barre basal based bases basil baste baths baton batty bawdy bawls bayou beads beady beaks beams beans bears beats beech beefs beefy beeps beers beets befit began begat beget begun beige belch belie belle bells belts bends beret berth beset bests bevel bezel bible bight bikes bilge bills binds binge bingo biome biped birch birds bison bites bitty blahs blare blase bleat bleed bleep blimp blips bliss blitz bloat blobs blocs blogs bloke blots blows blued bluer blues bluff blunt blurb blurs blurt blush boars boats bobby boded bodes boggy bogus boils bolts bombs bonds boned bones boney bongo bonny books booms boons boors boots booty booze borax bores borne bosom bossy botch bough bouts bowed bowel bower bowls boxed boxer boxes brace brags braid brash brats brawl brawn braze bream brews briar bribe brims brine brink briny broil brood brunt brute bucks buddy budge buffs buggy bugle bulbs bulge bulks bulky bulls bully bumps bumpy bunks bunny buoys burly burns burnt burps burro burrs bushy busts butte buxom bylaw byway cabby cache cacti caddy cadet cafes cages cagey cairn caked cakes calls calms camps canes canny canon caper capes caput carat cards cared cares carol carps carts cased cases casks caste casts catty caulk caves cavil cease cello cells cents chafe chaff champ chant chaos chaps chard chars chats cheat chefs chewy chick chide chili chime chimp china chink chips chirp choke chomp chops chore chose chows chuck chump chunk churn chute cider cigar cinch circa cited cites civet clack clads clams clang clank clans claps claws clays cleat cleft clime cling clink clips cloak clods clogs clone clots clout clove cloys clubs cluck clued clues clump clung clunk coals coats cobra cocky coded coder codes coils coins cokes colas colds colon colts combo combs comer comes comfy comma conch cones conic cooks cools coops copes copse cords cored cores corgi corks corns corny corps costs coupe coups coven coves covet cower cowls crabs crags cramp crank craps crass crave craze creak creed creep crepe crept cress crews cribs cried crier cries crimp croak crock crone crony crook croon crops crows crush cubed cubes cubic cubit cuffs culls cults cumin cupid curbs curds cured cures curio curls curly curry curse curvy cushy cuter cutie cyber cynic daddy dally dames damps dandy dares darks darns darts dates daunt dawns deals deans dears debit debts debug decal decks decor decoy decry deeds deems deeps deign deity delve demon demur denim dents depot desks deter detox deuce devil dials diced dices dicey diets digit dimes dimly diner dines dingy dinky diode dirge discs disks ditto ditty divan divas dived dives divot docks dodgy doers doggy dogma dolls dolly domes donut dooms doors doped dopey dorky dorms dosed doses doted dotes dotty dowdy dowel downs downy dowry dozed dozes drabs drags drake drape drawl draws drays dregs dribs drier dries drily drips drone drool droop drops dross drown drugs drums drunk dryer dryly ducal ducks ducts duels duets dukes dulls dully dumbo dummy dumps dumpy dunce dunes dusks dusky dusts dusty duvet dwell dwelt dying eared earls earns eased eases eater eaves ebbed ebony eclat edged edges edict edify edits eerie egged egret eject eking elate elfin elide elope elude elves email embed ember emcee emery emits emote enact ended endow enema ennui ensue envoy epics epoch epoxy equip erase erect erode erupt ester ethic ethos euros evade evens evict evils evoke exalt exams excel exert exile exits expat expel extol exude exult eying faced faces facet facts faded fades fails fairs faked faker fakes falls famed fangs fared fares farms fasts fatal fated fates fatty fauna favor fawns faxed faxes fazed fears feats fecal feeds feels feign feint fella felon felts femur fends feral ferns fetal fetid feuds fiend fiery fifes figgy filch filed filer files fills filly films filmy filth finch finds fined finer fines fired fires firms firth fishy fists fitly fives fixed fixer fixes fizzy fjord flack flags flail flair flaky flank flaps flare flask flats flaws flays fleas fleck flees flick flier flies fling flint flips flirt flits flogs flops flora floss flown flows flubs flues fluff fluke flung flunk flyer foals foams foamy focal foils foist folds folio folks folly fonts foods fools foots foray fords forgo forks forms forte forts fouls fours fowls foxed foxes foyer frail franc frank fraud frays freak freed freer frees fried fries frill frisk fritz frizz frock frogs frond froth frown froze frump fudge fuels fugue fumed fumes funds fungi funky furor furry fused fuses fussy fusty fuzzy gable gaffe gains gaits galas gales galls gamer games gamma gamut gangs gaped gapes garbs gasps gassy gated gates gaudy gaunt gauze gauzy gavel gawky gazed gazer gazes gears gecko geeks geeky geese genie genre gents genus germs ghoul gifts gilds gills gimme girls girth gists giver gives gizmo glade glads gland glare glaze glean glide glint gloat globs gloom glory gloss glows glued glues glyph gnarl gnash gnats gnome goads goals goats godly goers going golds golfs goner gongs gooey goofs goofy gorge gouge gourd gowns grabs graft grail grams grate grays graze greed greys grids grime grimy grins gripe grips grist grits groin groom grope gross grout grows grubs gruel gruff grunt guano guava guild guile guilt guise gulch gulfs gulls gully gulps gumbo gummy gunky gusto gusts gusty gutsy hacks haiku hails hairs hairy halls halos halts halve hands handy hangs hanky hardy harem harms harps harpy harry hasty hated hater hates hauls haven havoc hawks hazel heads heady heals heaps heard hears heath heats heave heeds heels hefty heirs heist helix helms helps hemps henna herds heron hertz hewed hexed hides highs hiked hiker hikes hills hilly hilts hinds hinge hints hippo hippy hired hires hitch hives hoard hoary hobos hocks hoist holds holed holes holly homes homey honed hones honks hooch hoods hoofs hooks hoops hoots hoped hopes horde horns hosed hoses hosts hotly hound hours hovel hover howdy howls hubby huffs huffy hulks hulls humps humus hunch hunks hunky hunts hurls hurts husky hutch hydra hyena hymns hyped hyper hypes icier icily icing icons ideas idiom idler idles idols idyll igloo iliac imbue impel inane inapt incur inept inert infer ingot inked inlay inlet inset inter intro ionic irate irked irons irony isles islet itchy items jabot jacks jaded jails jambs japes jaunt jawed jazzy jeans jeeps jeers jerks jerky jests jetty jiffy jilts jingo jived jives jocks joins joked joker jokes jolts joust jowls joyed juicy jumps jumpy junks junky juror karma kebab keels keeps ketch keyed khaki kicks kiddo kills kilns kilts kinds kings kiosk kites kitty kiwis knack knave knead kneed kneel knees knell knelt knits knobs knots koala kudos laced laces lacks laden ladle lager lairs laity lakes lambs lamed lamer lamps lance lands lanes lanky lapel lapse larch largo larks larva lasso lasts latch latex lathe latte lauds lawns leads leafs leafy leaks leaky leans leant leaps leapt leash leech leeks leery lefts lefty legit lemur lends leper letup levee liars libel licks liege liens lifts liked liken likes lilac limbo limbs limes limps lined liner lines lingo links lions lisps lists lithe lived lives llama loads loafs loamy loans loath lobby lobed lobes locks locus lofts lofty logos loins loner longs looks looms loons loony loops loopy loots loped lopes lords lores loser loses lotto lotus louse lousy loved loves lowed lowly lucid lucre lulls lumen lumps lumpy lunge lungs lurch lured lures lurid lurks lusty lying lymph maces macho macro madam madly mafia magma maids mails maize makes males malls malts mamas mambo manes mange mangy mania manic manly manna mares marks marry marsh masks mason masts mates matte mauve maxim maybe mazes meals mealy means meant meats meaty meets melds melts memos mends menus meows merge mesas messy metro mewed midst miffs miles milks mills mimed mimes mimic mince minds mined miner mines mints minty mired mires mists misty miter mites mixed mixer mixes moans moats mocha mocks modal modem modes mogul molar molds moldy moles molts mommy monks moods moody mooed moons moors moose moped mopes morel morph mossy motel moths motif motto mound mourn mousy mover moves mower mucky mucus muffs mulch mules mummy munch mural murky mused muses mushy musky musts musty muted mutes myths nabob nacho nadir naiad nails naked named names nanny napes nappy nasal natal natty navel nears neath necks needs needy neigh neons nerds nerdy nests newer newts nicer niche nicks niece nifty nines ninth nippy nitro nodes noisy nomad nooks noons noose norms nosed noses nosey noted notes nouns novas nudge nuked nukes nulls numbs nutty nymph oaken oaths obese obeys oboes octal octet odder oddly odors offal offed ogled ogles ogres oiled okays olden older oldie omega omens omits onset oozed oozes opals opens opted optic orals orate orcas ousts outdo outed outgo ovals ovary ovens overt owing owlet owned oxbow paced paces packs pacts paddy padre pagan paged pager pages pails pains pairs paled paler pales palms palsy panes pangs pansy pants papal papas parch pared pares parka parks parry parse parts pasts pasty pater paths patio patsy patty paved paves pawed pawns payee payer peaks peals pears peaty pecan pecks peeks peels peeps peers peeve pelts pence penne peony peppy perks perky perms pesky pesto pests petal peter petty phony picks picky piers piety piggy piker pikes piled piles pills pines pinks pinky pinto pints pious piped piper pipes pique piths pithy pivot pixel pixie plaid plans plays pleas pleat plods plops plots plows ploys plugs plums plunk plush poach pocks podgy poems poesy poets poked poker pokes pokey poles polka polls polyp pomps ponds pooch pools poops popes poppy pores porks porky ports posed poser poses posit posse posts potty pours pouts pouty prank prawn prays preen preps preys pried pries prigs primp prims prism privy prods prone prong props prose prowl prude prune pudgy puffs puffy pulls pulps pulpy pumas pumps punks punts pupal puree purer purge purls purrs pushy putts putty pylon quads quail quake qualm quash quasi quell quips quirk quits rabbi rabid raced racer races racks radii rafts raged rages raids rails rains rakes ramps rangy ranks rants rarer rated rates raved raves rayon razed razes razor reads reams reaps rears rebus recap recur redid reeds reedy reefs reeks reels refer refit regal reign reins relic remit remix renal renew rents repay repel resin rests retch retro retry reuse revel revue rheas rhino rhyme ricks rides riffs rifts riled riles rinds rings rinks riots ripen riper risen rises risks rites ritzy rivet roads roams roars robes rocks rodeo rogue roils roles rolls romps roofs rooks rooms roomy roots roped ropes roses rosin rotor rouge rouse roust routs roved rover roves rowdy rowed rower rubes ruddy ruder ruffs ruins ruled rules rummy rumor rumps runes rungs runny runts rupee ruses rusts rusty sable sacks sadly safer safes sagas sager sages sails saint sakes sales salsa salts salty salve salvo samba sands saner sappy sassy satin satyr sauna saved saver saves savor savvy sawed saxes scabs scald scalp scaly scamp scams scans scant scare scars scary scats scoff scold scorn scour scowl scram scree scrub scuba scuff seals seams seamy sears seats sects sedan seeds seedy seeks seems seeps seers sells sends sepia serfs serum setup sever sewed sewer sexes shack shady shaft shags shaky shale shame shams shank shard shave shawl sheaf shear sheds sheen sheer sheik shied shies shins ships shire shirk shoal shoed shoes shone shook shoot shops shorn shots shove shown shows showy shred shrew shrub shrug shuck shuns shunt shush shuts shyly sided sides siege sieve sighs sigma signs silks silky sills silos silty sinew singe sings sinks sinus sired sires sitar sited sites sixes sized sizes skein skids skied skier skies skiff skimp skims skins skips skits skulk skunk slabs slack slain slams slang slant slaps slash slats slaws slays sleds sleek sleet slept slews slick slier slime slimy sling slink slips slits slobs slogs slops sloth slots slows slugs slump slums slung slunk slurp slush slyly smack smash smear smelt smirk smite smith smock smogs snags snaps snare snarl sneer snide sniff snipe snips snobs snoop snore snort snout snows snubs snuck snuff soaks soaps soapy soars sober socks sodas sofas softy soggy soils soles solos sonar songs sonic sooth soots sooty soppy sorts souls soups soupy sowed sower spade spams spank spans spars spasm spats spawn spays speck specs spent spews spied spies spill spilt spins spiny spire spite spits splat splay split spoil spoke spoof spook spool spore spots spout sprig spurn spurs spurt squat squib squid stabs stags staid stain stale stalk stall stank staph stars stash stats stave stays steal stems steps stern stews sties stilt stint stirs stoic stoke stole stomp stony stood stoop stops store stork stout strap stray strew strum strut stubs studs stump stung stunk stuns stunt suave sucks suede suing suits sulks sulky sully sumac sumps surer surfs surly sushi swabs swags swami swans swaps swath sways swear swell swept swigs swill swims swine swipe swirl swish swoon swoop sworn swung synod tabby tacit tacks tacky tacos taffy tails taint takes tales talks tally talon tamed tamer tames tango tangy tanks taped taper tapes tapir tardy tarot tarps tarry tarts tasks tasty tatty taunt tawny taxed taxes taxis teams tears teary tease teens teeth tells temps tench tends tenet tenor tense tents tepid terms terse tests testy texts thaws theft their thigh thine thong thuds thugs thump tiara tibia ticks tidal tided tides tiers tiled tiles tills tilts times timid tinge tings tints tipsy tires titan tithe toads toddy togas toils tolls tombs tomes tones tongs tonic tools toots topaz toque torso torte toted totem totes tours touts towed towns toyed tramp trams traps trash trawl trays trees treks tress triad trims trios tripe trips trite troll trots trout trove truce trued truer trues trump tubas tubby tubed tuber tubes tucks tufts tummy tumor tunas tuned tuner tunes tunic turbo turfs turns tusks tutus twang tweak tweed tweet twerp twigs twine twins twirl tying types udder ulcer ultra umbra unbox uncut undid undue unfed unfit unify units unlit unmet untie unwed unzip upend urges usher utter vales valor vamps vanes vapid vases vaunt veers vegan veils veins velum venom vents verbs verge verve vests vetch vexed vexes vials vibes vicar vices views vigil vines viper vireo visas visor vista vixen vodka vogue voids voile volts vomit votes vowed vowel vying wacky waded wader wades wafer wafts waged wager wages waifs wails waits waive waked wakes walks walls waltz wands waned wanes wants wards wares warms warns warps warts warty washy wasps watts waved waver waves waxed waxen waxes weans wears weeds weedy weeks weeps weepy wefts wells welts wends whack wharf wheal whelk whelp whiff whims whine whiny whips whirl whist whits whizz whoop wicks widen wider wiled wiles wilts wimpy wince winch winds windy wines wings winks wiped wiper wipes wired wires wiser wisps wispy witty wives wizen woken wolfs wombs wonky woods woody wooed wooer woofs wools wooly woozy words wordy works worms wormy worse worst wowed wraps wrath wreak wreck wrens wring wrote wrung wryly yanks yards yarns yawns yearn years yells yelps yodel yokel yokes yolks yours yummy zappy zeros zesty zilch zincs zingy zippy zonal zoned zones zooms',
    },
    nl: {
      answers: 'aapje aarde abdij acryl adder adres afdak afrit afval agent akker alarm album ander angst anker appel april arena arend armen aroma asiel atlas atoom avond azijn baard baars baden bagel baken bakje balen balie banen barak baron basis begin beide beker bende benen beren beste beton beurs beven bezem bezig bezit bidon bijen bijna bingo blaar blaas blank blauw bleek blind bloed bloei bloem blond bocht bodem boete bomen bonen boord boren borst bosje boter boven braaf brand breed brein brief bries brink broek broer brons brood bruid bruin buren buurt cacao cadet canon cavia cello chaos chips cider clown cobra cocon combi coupe curve dadel dagen daken dalen datum degen deken delen delta demon depot derde dicht dieet dikte donut doorn dozen draad draai draak drank dreef dreun drift droog droom druif dwaas dweil effen eigen eiken einde eland elfde emmer engel enkel enorm erger etage fabel fauna feest fiets films firma flard flink flits fluit focus fonds forel frame fruit fusie galop gamba garde garen gaten gazon gebak gebed gebit gedag gedoe geest gegil geluk gemak genie genot gevel geven gewei gezin gilde giraf glans gleuf glimp gloed godin gokje goten graad graaf graan griep grijs grill groef groen groep groet grond groot gunst haard haast hagel haken halen hallo halte hamer hanen haren haven havik heide hekel hekje helft hemel heren hevig hinde hobby hoest hoger hokje hoofd hoorn horde hotel hulde humor humus hutje idool ijzel index inham inzet ivoor jacht jager jaren jarig jeans jeugd joker jolig juist kaars kaart kabel kader kajak kamer kanon kapel kapot karaf kassa kater kegel kerel kerst ketel keten keuze kever kilte kiosk klant klauw kleed klein kleur klink klomp kluis kluit knaap kneep knoop knots koala koers koets koken kolen komma koord kopen kopje korst kraag kraai kraal kraam kraan kramp krans krant kreet krent kreuk krijt kring kroeg kroon kruid kruik kruim kruis kruit kudde kunst kwaad kwart kwast laars laden lager laken laser later latte leder leeuw leger lelie lente lepel leren leven lever lezen licht lijst linde links lobby lolly loods lopen loper lotus lucht luier lunch maand maart macht magie maker manen mango markt meeuw melig merel mesje meter model molen motor muren naald nabij nacht nadat nagel negen netto neven nicht nieuw nobel nodig nogal nooit noord noten oever olijf omweg onder oogst ophef orgel ouder paard paars pakje palen panda parel pasta pater pauze peper peren piano pinda pixel pizza plaag plaat plank plant plein ploeg plons pluim poema poets polis poort poten potig praat prijs prins proef proza pruik puber radar raden radio raket ramen ratel recht regel regen reken rente riool ritme robot roest roman ronde rover rozen rugby ruzie sabel samba samen sapje sauna schat schep schip schot score sfeer sinds sjaal slaap slang sleep sleuf sloep sloot sluis smaak smoes snaar snoek snoep snoer sonde soort spaak spaan spade speer speld spier spijt spons spook spoor sport staaf staal staat stang stank start steeg steen stier stoel stoep stoof stoom storm straf strik stunt suite taart tabak tafel takel talen tango tante tegel teken tekst tempo tenen tenor terug thema thuis tiara titel toast tocht toets tonen toren trein trend troef troep troon truck twijg uilen uitje uniek vaart vacht vader varen vegen veger veren verre vezel video viool visje vlaag vlaai vlees vlieg vloed vloer vocht vodka vogel vorig vorst vrede vrees vroeg vrouw vuist waard wafel wagen wasem water wegen weide woede woord worst zadel zaken zebra zegel zegen zeker zenuw zesde zicht zomer zwaan zwaar zwart zweet',
      extra: 'aaide aaien aapte aards aardt aarts aasde abces abdis abeel abten abuis actie acute acuut adelt adems ademt adept aders adieu afgaf afgod afnam afwas afzag afzet agaat agave ahorn akela akten aktes aldus alert algen alias alibi alken allee allen alles alsof aluin amant amber amice amorf ampel amper ampul amuse angel anijs anime anjer annex anode aorta apart apert appen appje argon arken armee armer armoe armst asbak asper assen aster astma atjar audio audit azuur baadt baalt baant baart bacil badje bajes bakte balde balkt balts bande bands bange banjo baren baret barok barre barse barst basen bases basta baten batig batik bazen bazig bazin beaam bedar bedek bedel beden bedje beeft beeld beemd beest begaf begon beige beits bekaf beken bekje bekom belde beleg belet beman bemin benam benig benut bergt beril besef besje betel beten beter beukt beurt beval bevat bevel bever bezag bezat bezet bezie bezon bidet biedt biels biest bigot bijou bikte bindt biopt bisam bitse bivak bizar bizon blaag blaak blaam blaat blaft bleef blein bleke blies blije blijf blijk blikt blink blits bloes blokt blonk bloos bloot blote blues bluft blust bluts boden bodes boeit boekt boent boers boert boets bofte bogen bokje bokst bokte bolde bolle bolus bonje bonkt bonst bonte bonus boort borax borgt bosui boten botje botst botte boude bouwt bozer braad braak braam bralt brave bravo brede breek breit breng breuk brijn brits broed broei bromt broos brouw broze bruis brult brute bruto bruut buggy buien buigt buiig bukte bulkt busje buste buxus cakes cargo casus ceder cents check chefs circa citer claim clans clips clubs coach codes combo comma conus corps crash crawl credo crime curry cyste daags daagt daalt dacht daden dader dagje dakje damde dames dampt danig dankt danst darts dasje daten daver debat deden deels deelt deert deins deint dekje dekte deler delft dempt denim denkt depte derby deren deugd deugt deukt dezen dient diepe diept dijen dikke dikst dille dimde dinar diner dingt diode dipte disco ditto divan docht doden doelt doemt doend doffe dogma doken dokte dolde dolen dolle domme domst donor doodt dooft dooie dooit doolt doopt dopen dopje dopte dorde dorps dorre dorst dosis dotje douwt doven dover draaf draag draal drama dramt drang dreig drenk drijf drilt dring drink droef droeg droge drong dronk droop dropt druip drukt drums ducht duffe duidt duikt duimt duldt dumpt dunde dunkt dunne dunst duren durft dutte duurt duvel duwde duwen dwaal dwang dwars dwaze dweep dwerg dwing dwong ebben echte edele eerde eerst egaal egale egden egels eggen eikel eisen eiste eitje eiwit elfen elfje elite elpee elzen enfin enger engst engte enige enten entte enzym epiek eraan erbij erfde ergst erken erker ermee ernst ertoe eruit ervan erven essay essen etend ether ethos etsen etser etste etter euvel exact exces extra ezels faalt facet fakir falen farce fasen fases faxen feeks feilt felle felst ferme ferry fiche fiere fijne fikse fikst files filet filmt fiool fitte fixen fjord flair flank flans flapt flats flauw fleem fleur flikt flipt flirt floot flops flopt flora fluim fluks fluor fobie fokte folie fooie fopte forse forts forum foton foute fraai frank frees fries friet frons front fuift furie futen gaand gaapt gaart gaden galei galmt gamen games gapen gapte gauwe gaven gaver gebod gedut geeft geeuw gehad geint gejat gekef gekke gekko gekst gekte gelag geldt gelei geler gelet gelid gelig gemis gemok gemor genas genen genre gered gerei gerst gesel gesis gesol getal getij getik geurt geval gevat gever gevit gewas gewed gewin gewis gezag gezel gezet gidst giert gilet ginds giste gleed glijd glimt glipt globe gloei gloor gluur goden goede goeie gokte golft gonst gooit graag graai graal graas graat grage grauw greep grens grief grien griet grift grijp grilt grind grist groei gromt grote grove gruis guave gulle gulpt gunde guppy gutst haaks haakt haalt hagen haiku hakje hakte halma halve hangt haper hapje hapte harde harem harig harkt haten haver hazen hecht heden heeft heelt heers heien heiig helde helen heler helix helpt heten heter heugt hevel hiaat hield hielp hijgt hijst hikte hinkt hippe hitst hitte hoede hoedt hoeft hoera hoeve hoezo hofje hokte holde holen holle holte honen hooit hoont hoopt hoort hopen hopje hopte horen horst hoste hotst houdt houwt hoven hozen huilt huist hulst huren hurkt huurt huwde huwen hyena hymne icoon ieder iepen ijdel ijken ijkte ijlde ijlen ijler ijsje ijver ijzer ijzig imago imker immer inbel inbox inden inkom inlas inleg innen innig input inrit inval inzag ionen jaagt jagen jakje jankt japon jasje jatte jawel jeukt jicht jodel joelt jokte jonge jouwe jouwt jubel juich jumbo jutte juwel kaapt kaats kaden kades kakel kaken kaler kalft kalkt kalme kalot kamde kamee kampt kapen kaper kapje kapte karig karma karnt katje kauwt kavel kazen kebab keert keien keilt keken kelen kelim kende keper keren kerft kerkt ketst keurt kiekt kiemt kiept kiert kiest kijft kijkt kille kilst kinds kipje kirde kitte klaag klaar klank klapt klare kleef klemt klept klerk klets klief kliek klier klikt klimt kloek klokt klonk klont kloof klooi kloon klopt klost klots kluif klust kluts kluut knaag knakt knalt knapt knars kneed knelt kniel knijp knikt knipt knoei knort kocht koele koelt koert koest kogel koker koket kokos kolkt kolom komaf komen komst kooit kookt koopt koper kopie kopra kopte koren korps korte koter koude kozen kraak krabt krast kreeg kreek kreun kriek krijg krijs krikt krimp kroel kroep kroes kromp kroop kroos kruin kruip krult kubus kucht kuier kuise kuist kukel kunde kuren kurkt kusje kuste kwaak kwaal kwade kwakt kwalm kwark kweek kwekt kwelt kwets kwiek kwijl kwijn kwijt kwint laadt laait laakt label lacht lades laffe lafst lagen lakei lakse lakte lalde lamel lamme landt lanen lange langs lapje lapte larie larve lasso laste latei laten latex latje lauwe laven lazen leden ledig leeft leegt leent leert leest legde legen leidt leien leken lekke lekte lemen lemma lende lenen lenig lesje leste lette leuke leunt leurt leuze lezer liaan libel liefs liegt lieve lijdt lijkt lijmt lijnt likje likte lilde lingo linie linkt linze lipje liter loden loeit loens loert logee logen loges logge loket lokje lokte lomer lompe lonen lonkt looft looit loont loopt loost losse loste loten lotto loven lozen luide luidt lukte lurkt lusje luste luwen luwte maagd maait maakt maalt maant macho madam maden maffe magen mager magma maken makke malde malen maler malle malse manco manie manke manna mapje marge massa maten matig matje matte mauve mazen media meent meert meest melde meldt melkt mende menen mengt menie menig meren merkt meten metro mezen miauw mijdt mijne mijnt mikte milde minde minst minus mirre miste mixen mixer mocht modem modus moede moeit moest mogen moker mokte molde mondt mooie moord mopje morde morel morst motel motet motie motje motto muffe murwe musea musje muzen mythe naait naakt naast nacho naden nader nadir namen natie natje natst natte nauwe navel naven neemt neigt nekje nekte nemen nerts netel neten netje nette neust nevel niche niest niets nijgt nijpt nipte nisje noemt noest nokje nokte noopt nopen norse notie nurks nylon oasen oases obers octet odeur odium oefen offer ofwel ogief okapi oksel olies olijk omdat omver omzet onwel onzin oogde oogje ooien opaal opbel opbod opdat opeen opeet opent opera opium oppas oprit optel optie opzei opzet opzij orden ordes otter oudje oudst ovaal ovens oxide paait paart pacht paden padje pafte pakte palet panel papje paren parkt pasje paste patat pedel pegel peilt peins pekel pelde pende penen pepte perst pesto petje pezen pezig piekt piept pijlt pikte pinde pinkt pioen piste pitje pitte plakt plast pleeg pleit pleng plens ploft plomp plooi plots pluis plukt pocht podia pogen poken poker polen polio polka polst pompt poogt pookt popje porde porie poses potje potte poule pozen praal praam prakt prang preek prees prent prijk prikt prima prior pronk prooi propt pruil pruim psalm pufte puien puike puist pulkt punch pupil puree putje putte quasi raadt raakt raamt raapt raast racen racet rafel ragen rails rakel raken ramde ranja ranke rapen rappe raspt ratio rauwe raven razen rebel redde reden reeks regio reikt reist rekje rekte remde rende repen repte reuma reuze rezen ribbe richt riekt rijdt rijen rijgt rijke rijmt rijpe rijpt rijst rilde ringt ritje ritst roder roede roeit roemt roept roert rogge roken roker rokje rolde romig ronkt rooft rooit rookt roost roste rotor rotte route rouwt roven rozig rugje ruien ruige ruikt ruilt ruime ruimt ruist rukte runde runen ruwer ruwst saaie sacht sakte saldo salie salon salsa salvo sater scala schar schel schik schil schim schok schol schop schor schub schud schut schuw scoor sedan seint sekse sekte serie serre sfinx shirt siert sikje sinas sinus siste sjeik sjerp sjiek sjokt sjort sjouw skate skiet slaaf slaak slaan slaat slank slede sleet slept sleur sliep slijk slijm slijp slijt slikt slink slipt slist sloeg sloft slokt slome slonk slons sloof sloom sloop sluik sluip sluit slurf slurp sluwe smaad smaal smakt smart smeed smeek smeer smeet smelt smeul smijt smoel smolt smoor smult snaai snack snakt snapt snauw sneed sneer snelt snerp snert snijd snikt snode snoef snoei snoes snoet snoof snort snuif snuit snurk sober soest sokje solde somde sonar sopje sopte sorry spaar spalk spant speel speen speet spelt spert speur spied spies spijl spijs spilt spint spion spits split spoed spoel spoog spoot spouw sprak sprei sprot spuit spurt spuug spuwt staak staan staar stage stalt stamp stamt stand stapt steek steel steil stelp stelt stemt sterf sterk stern steun stift stijf stijg stijl stikt stilt stink stipt stoei stoer stoet stoft stola stolp stolt stomp stond stonk stook stoor stoot stopt stort stout strak stram strek strop stuif stuik stuit stuur suffe sufte suist super surft sushi suste taaie taalt taant tabel taken takje talmt tamde tamme tamst tanen tanig tanks tankt tapas tapir tapte tarot tarwe tasje tater taxus teams teder teelt teert tegen teint telde telen teler temde tenue teren tergt terts tests thans tiert tijgt tikje tikte tilde tipje tipte tjalk tobbe tobde toert toffe tolde tolkt tomen tooit toont toorn toost topje topte torso torst toste tosti totem tover traag traan trage tramp trams trant trapt trede treed treft trekt trema treur trilt trimt trips tronk trots trouw tubes tucht tufte tuigt tuint tukte tumor turen turft tutor tutte tuurt tweed tweet twist typen types typje typte uiers uiten uitga uitte ultra urine urnen vaars vadem vager vakje valer valse vanaf vangt vaste vaten vatte vazal vazen vecht veder veegt veert veilt veins velde velen veler venen veraf verft vergt verse verst verte veter vetes vetst vette viert vieze vijlt vilde villa vindt vinkt virus visie viste vitte vlamt vleit vlekt vlerk vleug vlier vlies vliet vlijm vlijt vloei vloek vlokt vlood vloog vloot voedt voegt voelt voert volgt volle vonkt voogd voorn voort voren vormt vosje vouwt vraag vries vrije vrijt vrome vroom vroor vuile vulde vuren vurig vuurt waadt waagt waait waakt waant waart wacht waden wagon waken walgt walmt walst wanen wapen waren warme warmt wasje waste wazig wedde weeft weegt weekt weent weert weest wegje weidt weken wekte welde welft welig welke welkt wemel wende wendt wenen wenkt wenst werft werkt werpt weten wetje wette weven wever wezel wezen wiedt wiegt wiekt wiens wierf wierp wijde wijdt wijkt wijst wijze wikte wilde winde windt winst wipte wisse wiste witje witst witte woedt woelt woest wogen wonde wonen woont wordt worgt wraak wrang wrede wreed wreef wreek wrijf wrikt wring wroet wrong wuift wurgt zaagt zaait zacht zaden zagen zakje zakte zalen zalft zalig zanik zaten zeden zeeft zeemt zeept zegde zeilt zelfs zemel zemen zendt zengt zepen zesje zetel zetje zette zeult zeurt zeven ziedt zieke ziend zijde zijgt zijne zilte zingt zinkt zitje zoals zocht zodat zoden zodra zoekt zoemt zoent zoete zogen zolen zomen zonde zonen zones zoogt zopas zorgt zotte zoute zowel zucht zuigt zulke zurig zusje zwaai zwakt zwalk zwamt zwang zware zweef zweeg zweem zweep zweer zwelg zwelt zwemt zwerf zwerm zwets zwiep zwier zwijg zwijm zwijn zwikt zwoeg zwoel zwoer',
    },
  };
  const cache = {};
  function lists(lang) {
    if (!cache[lang]) {
      const w = WORDS[lang] || WORDS.en, answers = w.answers.split(' ');
      cache[lang] = { answers, valid: new Set(answers.concat(w.extra.split(' '))) };
    }
    return cache[lang];
  }

  /** Feedback per letter: 2 = right spot, 1 = elsewhere in the word, 0 = not in the word.
      Duplicates: a letter only counts as often as it occurs in the answer, right spots first. */
  function feedback(guess, answer) {
    const out = [0, 0, 0, 0, 0], left = {};
    for (let i = 0; i < 5; i++) {
      if (guess[i] === answer[i]) out[i] = 2;
      else left[answer[i]] = (left[answer[i]] || 0) + 1;
    }
    for (let i = 0; i < 5; i++) if (out[i] !== 2 && left[guess[i]] > 0) { out[i] = 1; left[guess[i]]--; }
    return out;
  }
  /** Strict mode: every pin must stay in place and every ring letter must be used again. */
  function strictError(guess, tries) {
    for (const t of tries) {
      for (let i = 0; i < 5; i++) if (t.fb[i] === 2 && guess[i] !== t.word[i]) return T('Letter ' + (i + 1) + ' must be ' + t.word[i].toUpperCase(), 'Letter ' + (i + 1) + ' moet een ' + t.word[i].toUpperCase() + ' zijn');
      const need = {};
      for (let i = 0; i < 5; i++) if (t.fb[i]) need[t.word[i]] = (need[t.word[i]] || 0) + 1;
      for (const c in need) if (guess.split(c).length - 1 < need[c]) return T('Use the letter ' + c.toUpperCase(), 'Gebruik de letter ' + c.toUpperCase());
    }
    return '';
  }

  const ROWS = ['qwertyuiop', 'asdfghjkl', '+zxcvbnm-'];
  const MAXTRY = 6;
  /* Sandbox values (docs/game-contract.md). MAXTRY itself stays: the achievements and your own locks use it. */
  const pct = (d) => (v) => Math.round((v / d) * 100) + '%';
  const TUNE = [
    { key: 'tries', name: T('Tries', 'Pogingen'), desc: T('How many words you may try.', 'Hoeveel woorden je mag proberen.'), min: 1, max: 10, step: 1, def: MAXTRY, restart: true },
    { key: 'time', name: T('Time limit', 'Tijdslimiet'), desc: T('0: no clock.', '0: geen klok.'), min: 0, max: 300, step: 10, def: 0, restart: true, fmt: (v) => (v ? App.fmtTime(v) : T('Off', 'Uit')) },
    { key: 'roll', name: T('Dial speed', 'Draaitempo'), desc: T('Time between the dials clicking into place. Typing waits until they are done.', 'Tijd tussen het vastklikken van de draaischijven. Typen wacht tot ze klaar zijn.'), min: 20, max: 500, step: 20, def: 140, fmt: pct(140) },
  ];
  const SHARE = ['⬛', '🟧', '🟦'];
  const STATE = ['letter-lock-off', 'letter-lock-near', 'letter-lock-set'];

  const css = `
  .letter-lock { --ll-metal: color-mix(in srgb, var(--p-navy) 10%, var(--surface-2)); --ll-dial: 50px; display: flex; flex-direction: column; align-items: center; width: 100%; max-width: 420px; margin: 0 auto 10px; }
  .letter-lock-shackle { width: 128px; height: 46px; margin-bottom: -6px; transition: transform .5s cubic-bezier(.3, 1.6, .5, 1); }
  .letter-lock-shackle path { fill: none; stroke: var(--line-2); stroke-width: 13; stroke-linecap: butt; }
  .letter-lock-shackle path + path { stroke: var(--surface-3); stroke-width: 7; }
  .letter-lock.letter-lock-open .letter-lock-shackle { transform: translateY(-14px); }
  .letter-lock-plate { position: relative; width: 100%; padding: 14px 12px 12px; border-radius: 18px; background: linear-gradient(170deg, var(--surface) 0%, var(--ll-metal) 60%, var(--surface-2) 100%); border: 2px solid var(--line-2); box-shadow: 0 3px 0 var(--line-2), inset 0 1px 0 var(--surface); display: flex; flex-direction: column; gap: 6px; }
  .letter-lock-plate::before, .letter-lock-plate::after { content: ""; position: absolute; top: 7px; width: 7px; height: 7px; border-radius: 50%; background: var(--line-2); box-shadow: 0 0 0 1px var(--surface-3); }
  .letter-lock-plate::before { left: 7px; } .letter-lock-plate::after { right: 7px; }
  .letter-lock-row { display: grid; grid-template-columns: repeat(5, minmax(0, var(--ll-dial))) 16px; gap: 6px; justify-content: center; align-items: center; }
  .letter-lock-row.shake { animation: shake .35s; }
  .letter-lock-dial { position: relative; width: 100%; min-width: 0; aspect-ratio: 5 / 6; display: grid; place-items: center; border-radius: 10px; border: 2px solid var(--line-2); color: var(--ink); font: 700 clamp(20px, 6.4vw, 27px)/1 var(--mono); text-transform: uppercase; overflow: hidden;
    background: linear-gradient(180deg, var(--surface-3) 0%, var(--surface) 22%, var(--surface) 78%, var(--surface-3) 100%); }
  .letter-lock-dial::before { content: ""; position: absolute; left: 0; right: 0; top: 50%; border-top: 1px dashed var(--line); opacity: .7; }
  .letter-lock-dial span { position: relative; display: block; height: 1em; line-height: 1; }
  .letter-lock-dial.letter-lock-blank { background: transparent; border-style: dashed; border-color: var(--line); }
  .letter-lock-dial.letter-lock-blank::before { display: none; }
  .letter-lock-row.letter-lock-cur .letter-lock-dial { border-color: var(--line-2); background: linear-gradient(180deg, var(--surface-2), var(--surface) 30%, var(--surface) 70%, var(--surface-2)); border-style: solid; }
  .letter-lock-row.letter-lock-cur .letter-lock-dial.letter-lock-filled { border-color: var(--ink-2); }
  .letter-lock-row.letter-lock-cur .letter-lock-dial.letter-lock-caret { box-shadow: inset 0 -3px 0 var(--ink); }
  .letter-lock-dial.letter-lock-filled span { animation: bump .15s; }
  .letter-lock-dial.letter-lock-set { background: var(--p-teal); border-color: color-mix(in srgb, var(--p-teal) 60%, var(--ill-ink)); color: var(--p-paper); }
  .letter-lock-dial.letter-lock-set::before { display: none; }
  .letter-lock-dial.letter-lock-set::after { content: ""; position: absolute; bottom: 5px; left: 32%; right: 32%; height: 4px; border-radius: 2px; background: var(--p-paper); opacity: .85; }
  .letter-lock-dial.letter-lock-near { background: var(--surface); border-color: var(--p-orange); }
  .letter-lock-dial.letter-lock-near::before { top: 50%; left: 50%; width: 78%; aspect-ratio: 1; height: auto; border: 3px solid var(--p-orange); border-radius: 50%; transform: translate(-50%, -50%); opacity: 1; }
  .letter-lock-dial.letter-lock-off { background: var(--surface-2); border-color: var(--line); color: var(--muted); }
  .letter-lock-dial.letter-lock-off::before { opacity: .35; }
  .letter-lock-dial.letter-lock-roll span { animation: letter-lock-roll .42s cubic-bezier(.2, .9, .3, 1.2) both; }
  @keyframes letter-lock-roll { 0% { transform: translateY(-120%); opacity: 0; } 60% { opacity: 1; } 100% { transform: none; } }
  .letter-lock-pins { display: flex; flex-direction: column; gap: 2px; justify-self: start; }
  .letter-lock-pins i { width: 12px; height: 4px; border-radius: 2px; background: var(--line); }
  .letter-lock-pins i.letter-lock-set { background: var(--p-teal); }
  .letter-lock-pins i.letter-lock-near { background: var(--p-orange); }
  .letter-lock-msg { min-height: 20px; text-align: center; font-size: 14px; color: var(--ink-2); margin: 2px 0 6px; }
  .letter-lock-msg b { letter-spacing: .12em; }
  .letter-lock-kb { max-width: 440px; }
  .letter-lock-kb button { position: relative; text-transform: uppercase; }
  .letter-lock-kb button.letter-lock-set { background: var(--p-teal); color: var(--p-paper); }
  .letter-lock-kb button.letter-lock-near { background: var(--surface); color: var(--ink); box-shadow: inset 0 0 0 2px var(--p-orange); }
  .letter-lock-kb button.letter-lock-off { background: var(--surface-2); color: var(--muted); opacity: .5; }
  .letter-lock-kb button.wide { text-transform: none; }
  .letter-lock-legend { display: flex; gap: 12px; justify-content: center; flex-wrap: wrap; font-size: 12px; color: var(--muted); margin: 8px 0 0; }
  .letter-lock-legend span { display: inline-flex; align-items: center; gap: 5px; }
  .letter-lock-legend i { width: 14px; height: 14px; border-radius: 4px; display: inline-block; }
  .letter-lock-legend .letter-lock-set { background: var(--p-teal); }
  .letter-lock-legend .letter-lock-near { box-shadow: inset 0 0 0 2px var(--p-orange); border-radius: 50%; }
  .letter-lock-legend .letter-lock-off { background: var(--surface-3); }
  @media (max-width: 380px), (max-height: 760px) { .letter-lock { --ll-dial: 44px; } .letter-lock-dial { aspect-ratio: 1 / 1.05; } .letter-lock-row { gap: 5px; } .letter-lock-plate { padding: 10px 8px 8px; gap: 5px; } .letter-lock-shackle { width: 104px; height: 34px; } .letter-lock-kb button { height: 48px; } }
  `;

  /* ---------- Make: a lock of your own (js/core/creator.js) ----------
     data: { v: 1, lang: 'en' | 'nl', mode: 'std' | 'strict', word: 'apple' }
     The secret word must be in the word list of its language: players can only try real words, so a made-up
     combination could never be opened. The check is 'valid' (the rules). */
  const LANG_NAME = () => ({ en: T('English', 'Engels'), nl: T('Dutch', 'Nederlands') });
  const LIST_NAME = () => ({ en: T('the English word list', 'de Engelse woordenlijst'), nl: T('the Dutch word list', 'de Nederlandse woordenlijst') });
  function validateLock(d) {
    if (!d || typeof d !== 'object') return [T('This lock is damaged.', 'Dit slot is beschadigd.')];
    if (!WORDS[d.lang]) return [T('Choose a language.', 'Kies een taal.')];
    const e = [], w = typeof d.word === 'string' ? d.word : '';
    if (!['std', 'strict'].includes(d.mode)) e.push(T('Choose Classic or Strict.', 'Kies Klassiek of Streng.'));
    if (!w) e.push(T('Type the secret word.', 'Typ het geheime woord.'));
    else if (!/^[a-z]{5}$/.test(w)) e.push(T('The secret word needs exactly five letters a to z.', 'Het geheime woord heeft precies vijf letters a tot z nodig.'));
    else if (!lists(d.lang).valid.has(w)) e.push(T(`"${w.toUpperCase()}" is not in ${LIST_NAME()[d.lang]}. Players can only try real words, so pick one that is.`, `"${w.toUpperCase()}" staat niet in ${LIST_NAME()[d.lang]}. Spelers kunnen alleen echte woorden proberen, dus kies er een die erin staat.`));
    return e;
  }
  function lockEditor(root, ed) {
    const { h } = ed;
    const d = ed.data;
    if (!WORDS[d.lang]) d.lang = App.lang === 'nl' ? 'nl' : 'en';
    if (!['std', 'strict'].includes(d.mode)) d.mode = 'std';
    if (typeof d.word !== 'string') d.word = '';
    const clean = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]/g, '').slice(0, 5);
    const dials = ed.range(5).map(() => h('div', { class: 'letter-lock-dial letter-lock-blank' }, h('span')));
    const status = h('p', { class: 'll-mk-status', 'aria-live': 'polite' });
    const input = h('input', { class: 'input ll-mk-input', value: d.word, maxlength: 5, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false',
      placeholder: T('5 letters', '5 letters'), 'aria-label': T('Secret word', 'Geheim woord'),
      oninput: () => { const v = clean(input.value); if (v !== input.value) input.value = v; d.word = v; ed.change(); paint(); } });
    function paint() {
      const w = d.word, ok = w.length === 5 && lists(d.lang).valid.has(w);
      dials.forEach((el, i) => {
        el.className = 'letter-lock-dial' + (!w[i] ? ' letter-lock-blank' : ok ? ' letter-lock-set' : w.length === 5 ? ' letter-lock-off' : '');
        el.firstChild.textContent = w[i] || '';
      });
      status.className = 'll-mk-status' + (w.length === 5 ? (ok ? ' ok' : ' bad') : '');
      status.textContent = w.length < 5 ? T((5 - w.length) + ' more ' + (5 - w.length === 1 ? 'letter' : 'letters'), 'Nog ' + (5 - w.length) + (5 - w.length === 1 ? ' letter' : ' letters'))
        : ok ? T('In ' + LIST_NAME()[d.lang] + '. Players can open this lock.', 'Staat in ' + LIST_NAME()[d.lang] + '. Spelers kunnen dit slot openen.')
          : T('Not in ' + LIST_NAME()[d.lang] + '.', 'Staat niet in ' + LIST_NAME()[d.lang] + '.');
    }
    const lang = ed.seg([['en', LANG_NAME().en], ['nl', LANG_NAME().nl]], d.lang, (v) => { d.lang = v; ed.change(); paint(); });
    const mode = ed.seg([['std', T('Classic', 'Klassiek')], ['strict', T('Strict', 'Streng')]], d.mode, (v) => { d.mode = v; ed.change(); });
    const random = ed.btn(T('Surprise me', 'Verras me'), () => { d.word = ed.pick(lists(d.lang).answers); input.value = d.word; ed.change(); paint(); }, '', 'restart');
    root.append(h('div', { class: 'll-mk' },
      h('div', { class: 'll-mk-main' },
        h('div', { class: 'letter-lock ll-mk-lock' }, h('div', { class: 'letter-lock-plate' }, h('div', { class: 'letter-lock-row ll-mk-row' }, dials))),
        input),
      h('div', { class: 'll-mk-side' },
        ed.panel(T('Secret word', 'Geheim woord'),
          status,
          ed.hint(T('Pick the five-letter combination. It must be a real word from the word list, because players can only try real words.', 'Kies de combinatie van vijf letters. Het moet een echt woord uit de woordenlijst zijn, want spelers kunnen alleen echte woorden proberen.')),
          ed.tools(random)),
        ed.panel(T('Language', 'Taal'), lang),
        ed.panel(T('Mode', 'Modus'), mode,
          ed.hint(T('Strict: pins must stay put and ring letters must be used again.', 'Streng: pinnen blijven staan en ringletters moet je opnieuw gebruiken.'))))));
    paint();
  }
  const CREATE = {
    check: 'valid',
    blank: () => ({ v: 1, lang: App.lang === 'nl' ? 'nl' : 'en', mode: 'std', word: '' }),
    editor: lockEditor,
    validate: validateLock,
    texts: (d) => [d && typeof d.word === 'string' ? d.word : ''].filter(Boolean),
    summary: (d) => [T('5 letters', '5 letters'), LANG_NAME()[d.lang] || '', d.mode === 'strict' ? T('Strict', 'Streng') : T('Classic', 'Klassiek')].filter(Boolean).join(' · '),
    // a closed lock with five blank dials: the word stays secret in the gallery
    thumb: (d) => '<rect x="1" y="1" width="46" height="46" rx="10" fill="#4E9F5E" stroke="#231F2A" stroke-width="2"/>' +
      '<path d="M15 20v-5a9 9 0 0 1 18 0v5" fill="none" stroke="#231F2A" stroke-width="7" stroke-linecap="round"/>' +
      '<path d="M15 20v-5a9 9 0 0 1 18 0v5" fill="none" stroke="#D9DEE6" stroke-width="3.6" stroke-linecap="round"/>' +
      '<rect x="5" y="19" width="38" height="21" rx="5" fill="#F2C641" stroke="#231F2A" stroke-width="2"/>' +
      [0, 1, 2, 3, 4].map((i) => `<rect x="${8 + i * 6.6}" y="24" width="5.4" height="11" rx="1.4" fill="${d && d.mode === 'strict' && i === 2 ? '#2E9C9A' : '#FBF6EA'}" stroke="#231F2A" stroke-width="1.2"/>`).join(''),
    css: `
    .ll-mk { display: flex; flex-direction: column; gap: 16px; align-items: center; width: 100%; }
    .ll-mk-main { display: flex; flex-direction: column; align-items: center; gap: 14px; width: 100%; max-width: 470px; }
    .ll-mk-side { display: flex; flex-direction: column; gap: 14px; width: 100%; max-width: 470px; }
    .ll-mk-lock { margin: 0 auto; max-width: 340px; }
    .ll-mk-row { grid-template-columns: repeat(5, minmax(0, var(--ll-dial))); }
    .ll-mk-input { width: min(100%, 340px); font: 700 20px/1 var(--mono); letter-spacing: .3em; text-transform: uppercase; text-align: center; }
    .ll-mk-input::placeholder { letter-spacing: 0; text-transform: none; font: 450 15px/1 inherit; }
    .ll-mk-status { margin: 0; min-height: 20px; font: 850 15px/1.3 var(--round); color: var(--ink); }
    .ll-mk-status.ok { color: var(--ok); }
    .ll-mk-status.bad { color: var(--bad); }
    @container mk-stage (min-width: 740px) {
      .ll-mk { display: grid; grid-template-columns: minmax(0, 470px) minmax(240px, 300px); justify-content: center; align-items: start; gap: 22px; }
      .ll-mk-main { padding-top: 8px; }
    }
    `,
  };

  App.register({
    id: 'letter-lock',
    by: 'IAMichan', added: '2026-12-07',
    changes: [{ by: 'IAMichan', date: '2026-12-08', what: T('Make your own word puzzles in the editor and share them in the gallery.', 'Maak je eigen woordpuzzels in de editor en deel ze in de galerij.') },
      { by: 'IAMichan', date: '2026-12-09', what: T('Play with the keyboard or a game controller; the help lists the controls.', 'Speel met toetsenbord of gamecontroller; de uitleg noemt de besturing.') },
      { by: 'IAMichan', date: '2026-12-09', what: T('Sandbox: play with the number of tries, a clock and the dial speed.', 'Zandbak: speel met het aantal pogingen, een klok en het draaitempo.') }],
    tune: TUNE,
    name: T('Letter Lock', 'Letterslot'),
    cat: 'words',
    desc: T('Crack the five-letter combination in six tries. Every dial tells you a little more.', 'Kraak de combinatie van vijf letters in zes pogingen. Elke draaischijf verraadt iets meer.'),
    tags: 'letter lock letterslot word guess five letters woord raden vijf letters lingo combination slot wordle',
    daily: true,
    score: { unit: 'moves', better: 'min' },
    icon: '<path d="M7.5 10V7.5a4.5 4.5 0 0 1 9 0V10"/><rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M8 14v3M12 14v3M16 14v3"/>',
    art: '<rect x="1" y="1" width="46" height="46" rx="11" fill="#4E9F5E" stroke="#231F2A" stroke-width="2"/><path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/>' +
      '<ellipse cx="24" cy="42" rx="15" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
      '<path d="M14.5 21v-5.5a9.5 9.5 0 0 1 19 0V17" fill="none" stroke="#231F2A" stroke-width="7.6" stroke-linecap="round"/>' +
      '<path d="M14.5 21v-5.5a9.5 9.5 0 0 1 19 0V17" fill="none" stroke="#D9DEE6" stroke-width="4" stroke-linecap="round"/>' +
      '<path d="M17.3 14.2a7 7 0 0 1 4.4-4.6" fill="none" stroke="rgba(255,255,255,.7)" stroke-width="1.4" stroke-linecap="round"/>' +
      '<rect x="7" y="19" width="34" height="21" rx="5" fill="#F2C641" stroke="#231F2A" stroke-width="2"/>' +
      '<path d="M9.5 22.5h29" stroke="rgba(255,255,255,.55)" stroke-width="1.6" stroke-linecap="round"/>' +
      '<rect x="10" y="25" width="8" height="11" rx="2" fill="#2E9C9A" stroke="#231F2A" stroke-width="1.5"/>' +
      '<rect x="20" y="25" width="8" height="11" rx="2" fill="#FBF6EA" stroke="#231F2A" stroke-width="1.5"/>' +
      '<rect x="30" y="25" width="8" height="11" rx="2" fill="#FBF6EA" stroke="#231F2A" stroke-width="1.5"/>' +
      '<path d="M12.3 33.2l1.7-5.4 1.7 5.4M12.9 31.5h2.2" fill="none" stroke="#FBF6EA" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="24" cy="30.5" r="2.9" fill="none" stroke="#EE8E33" stroke-width="1.5"/>' +
      '<path d="M22.9 29.2v2.6h2.2" fill="none" stroke="#231F2A" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="M32.6 28.2h2.8M34 28.2v5" fill="none" stroke="#8A8273" stroke-width="1.3" stroke-linecap="round"/>',
    bestLabel: (s) => { const w = s.get('stat:wins', 0); return w ? T(w + ' opened', w + ' geopend') : null; },
    controls: [
      { keys: 'A-Z', touch: T('Tap a letter key', 'Tik op een lettertoets'), do: T('Type a letter', 'Letter typen') },
      { keys: ['Arrows', 'Tab'], pad: 'dpad', do: T('Choose a key on the screen', 'Kies een toets op het scherm') },
      { keys: 'Enter', pad: 'Y', touch: T('Tap Try', 'Tik op Raad'), do: T('Try the combination', 'Combinatie proberen') },
      { keys: 'Backspace', pad: 'X', touch: T('Tap the delete key', 'Tik op de wistoets'), do: T('Delete a letter', 'Letter wissen') },
    ],
    help: T(`<p>Crack the lock: find the hidden five-letter word in at most <b>six tries</b>. Type a word and press <b>Try</b>; only real words count.</p>
      <p>After each try every dial shows what it knows:</p><ul>
      <li><b>Pin</b> (solid teal with a bar): the right letter in the right spot.</li>
      <li><b>Ring</b> (orange circle): the letter is in the word, but in another spot.</li>
      <li><b>Dead</b> (grey): the letter is not in the word (or not that many times).</li></ul>
      <p>A letter that appears twice in your try only gets a pin or ring as often as it appears in the word. The little bars next to each row count your pins and rings; the keyboard remembers every letter.</p>
      <p><b>Strict</b> mode: pins must stay put and ring letters must be used again. The daily lock is the same for everyone who plays in your language. Fewer tries is better.</p>`,
    `<p>Kraak het slot: vind het verborgen woord van vijf letters in hooguit <b>zes pogingen</b>. Typ een woord en druk op <b>Raad</b>; alleen echte woorden tellen.</p>
      <p>Na elke poging laat elke draaischijf zien wat hij weet:</p><ul>
      <li><b>Pin</b> (effen blauwgroen met een streepje): de goede letter op de goede plek.</li>
      <li><b>Ring</b> (oranje cirkel): de letter zit in het woord, maar op een andere plek.</li>
      <li><b>Dood</b> (grijs): de letter zit niet in het woord (of niet zo vaak).</li></ul>
      <p>Een letter die twee keer in je poging staat, krijgt alleen zo vaak een pin of ring als hij in het woord voorkomt. De streepjes naast elke rij tellen je pinnen en ringen; het toetsenbord onthoudt elke letter. De ij telt als twee letters.</p>
      <p><b>Streng</b>: pinnen blijven staan en ringletters moet je opnieuw gebruiken. Het dagelijkse slot is voor iedereen in jouw taal hetzelfde. Minder pogingen is beter.</p>`),
    css,
    create: CREATE,
    achievements: [
      { id: 'first', name: T('Lucky pick', 'Gelukstreffer'), desc: T('Open the lock on your first try.', 'Open het slot in één poging.'), icon: 'star', test: (e) => e.win && e.score === 1 },
      { id: 'two', name: T('Safecracker', 'Kluiskraker'), desc: T('Open the lock in two tries.', 'Open het slot in twee pogingen.'), icon: 'bolt', test: (e) => e.win && e.score === 2 },
      { id: 'strict', name: T('By the book', 'Volgens het boekje'), desc: T('Open a lock in Strict mode.', 'Open een slot in de strenge modus.'), icon: 'check', test: (e) => e.win && e.data && e.data.mode === 'strict' },
      { id: 'last', name: T('Last click', 'Laatste klik'), desc: T('Open the lock on your sixth try.', 'Open het slot bij je zesde poging.'), icon: 'flame', test: (e) => e.win && e.score === MAXTRY },
      { id: 'w50', name: T('Locksmith', 'Slotenmaker'), desc: T('Open 50 locks.', 'Open 50 sloten.'), icon: 'trophy', test: () => App.records('letter-lock').get('stat:wins', 0) >= 50 },
    ],

    mount(root, ctx) {
      const { h } = ctx;
      // The language is fixed in daily/duel, so everyone gets a word from the same list.
      // Make: someone's own lock (damaged data falls back to a normal round)
      const custom = ctx.custom && !validateLock(ctx.custom).length ? ctx.custom : null;
      const lang = custom ? custom.lang : ctx.option('lang', App.lang) === 'nl' ? 'nl' : 'en';
      const mode = custom ? custom.mode : ctx.option('mode', 'std');
      const L = lists(lang);
      const answer = custom ? custom.word : ctx.pick(L.answers);
      const TRIES = custom ? MAXTRY : ctx.tune('tries'), TIME = custom ? 0 : ctx.tune('time');
      let st = ctx.load();
      // a saved round with more tries than this one allows (the Sandbox) starts over
      if (!st || st.done || st.answer !== answer || st.mode !== mode || !Array.isArray(st.tries) || st.tries.length >= TRIES) st = { answer, mode, tries: [] };
      let cur = '', busy = false;

      const seg = custom ? null : ctx.optionSeg('mode', [['std', T('Classic', 'Klassiek')], ['strict', T('Strict', 'Streng')]], 'std');
      const bar = ctx.bar([{ key: 't', label: T('Try', 'Poging'), value: '1 / ' + TRIES }, { key: 'p', label: T('Pins', 'Pinnen'), value: '0 / 5', hl: true }, TIME ? { key: 'c', label: T('Time', 'Tijd'), value: App.fmtTime(TIME) } : null].filter(Boolean));
      const ROLL = () => ctx.tune('roll'); // ms between two dials clicking into place
      // the Sandbox's clock: when it runs out the lock stays shut (an animation that is still running finishes first)
      const clock = TIME ? ctx.timer((sec) => {
        const left = Math.max(0, TIME - sec);
        bar.set('c', App.fmtTime(left));
        if (left <= 0 && !st.done && !busy) { st.done = true; end(false, true); }
      }) : null;
      const shackle = ctx.svg('<path d="M20 50V26a44 22 0 0 1 88 0v24"/><path d="M20 50V26a44 22 0 0 1 88 0v24"/>', 'letter-lock-shackle', '0 0 128 46');
      const plate = h('div', { class: 'letter-lock-plate', role: 'grid', 'aria-label': T('Combination lock', 'Combinatieslot') });
      const lock = h('div', { class: 'letter-lock' }, shackle, plate);
      const rows = ctx.range(TRIES).map(() => {
        const dials = ctx.range(5).map(() => h('div', { class: 'letter-lock-dial letter-lock-blank', role: 'gridcell' }, h('span')));
        const pins = h('div', { class: 'letter-lock-pins', 'aria-hidden': 'true' }, ctx.range(5).map(() => h('i')));
        const el = h('div', { class: 'letter-lock-row', role: 'row' }, dials, pins);
        plate.appendChild(el);
        return { el, dials, pins };
      });
      const msg = h('div', { class: 'letter-lock-msg', 'aria-live': 'polite' });
      const keyEls = {};
      const kb = h('div', { class: 'kb letter-lock-kb' }, ROWS.map((row) => h('div', { class: 'r' }, row.split('').map((c) => {
        if (c === '+') return h('button', { class: 'wide', onclick: submit }, T('Try', 'Raad'));
        if (c === '-') return h('button', { class: 'wide', 'aria-label': T('Delete', 'Wissen'), onclick: back }, ctx.icon('backspace'));
        return (keyEls[c] = h('button', { onclick: () => type(c) }, c));
      }))));
      const legend = h('div', { class: 'letter-lock-legend' },
        h('span', null, h('i', { class: STATE[2] }), T('pin: right spot', 'pin: goede plek')),
        h('span', null, h('i', { class: STATE[1] }), T('ring: elsewhere', 'ring: andere plek')),
        h('span', null, h('i', { class: STATE[0] }), T('not in word', 'zit er niet in')));

      function paintRow(k, word, fb, roll) {
        const r = rows[k];
        r.el.classList.remove('letter-lock-cur');
        r.dials.forEach((d, i) => {
          d.className = 'letter-lock-dial';
          d.firstChild.textContent = word[i] || '';
          if (fb) {
            const apply = () => { d.classList.add(STATE[fb[i]]); if (roll) d.classList.add('letter-lock-roll'); };
            if (roll) ctx.timeout(apply, i * ROLL()); else apply();
            d.setAttribute('aria-label', word[i].toUpperCase() + ': ' + [T('not in the word', 'niet in het woord'), T('elsewhere', 'andere plek'), T('right spot', 'goede plek')][fb[i]]);
          } else if (!word[i]) d.classList.add('letter-lock-blank');
        });
        const sorted = fb ? fb.slice().sort((a, b) => b - a) : [];
        r.pins.querySelectorAll('i').forEach((p, i) => { p.className = sorted[i] ? STATE[sorted[i]] : ''; });
      }
      function paintCurrent() {
        const k = st.tries.length;
        if (k >= TRIES || st.done) return;
        const r = rows[k];
        r.el.classList.add('letter-lock-cur');
        r.dials.forEach((d, i) => {
          d.className = 'letter-lock-dial' + (cur[i] ? ' letter-lock-filled' : '') + (i === cur.length ? ' letter-lock-caret' : '');
          d.firstChild.textContent = cur[i] || '';
        });
      }
      function paintKeys() {
        const best = {};
        for (const t of st.tries) for (let i = 0; i < 5; i++) best[t.word[i]] = Math.max(best[t.word[i]] ?? -1, t.fb[i]);
        for (const c in keyEls) { keyEls[c].classList.remove(...STATE); if (c in best) keyEls[c].classList.add(STATE[best[c]]); }
      }
      function status() {
        const k = st.tries.length;
        bar.set('t', Math.min(k + 1, TRIES) + ' / ' + TRIES);
        const last = st.tries[k - 1];
        bar.set('p', (last ? last.fb.filter((x) => x === 2).length : 0) + ' / 5');
      }
      function say(text, shake) {
        msg.textContent = text;
        if (shake) { const r = rows[st.tries.length].el; r.classList.remove('shake'); void r.offsetWidth; r.classList.add('shake'); ctx.sfx.bad(); ctx.vibrate(20); }
      }

      function type(c) {
        if (busy || st.done || cur.length >= 5) return;
        cur += c; msg.textContent = '';
        ctx.sfx.tap();
        paintCurrent();
      }
      function back() {
        if (busy || st.done || !cur) return;
        cur = cur.slice(0, -1); msg.textContent = '';
        paintCurrent();
      }
      function submit() {
        if (busy || st.done) return;
        if (cur.length < 5) return say(T('Five letters needed', 'Er zijn vijf letters nodig'), true);
        if (!L.valid.has(cur) && cur !== answer) return say(T('Not in the word list', 'Staat niet in de woordenlijst'), true);
        if (st.tries.some((t) => t.word === cur)) return say(T('You already tried that word', 'Dat woord heb je al geprobeerd'), true);
        if (mode === 'strict') { const err = strictError(cur, st.tries); if (err) return say(err, true); }
        const fb = feedback(cur, answer);
        st.tries.push({ word: cur, fb });
        const k = st.tries.length - 1, won = cur === answer;
        cur = '';
        busy = true;
        paintRow(k, st.tries[k].word, fb, true);
        if (won || st.tries.length >= TRIES) st.done = true;
        ctx.save(st);
        ctx.timeout(() => {
          busy = false;
          paintKeys(); status();
          if (won) end(true);
          else if (st.done) end(false);
          else { ctx.sfx.good(); paintCurrent(); }
        }, 5 * ROLL() + 260);
      }
      function end(won, timeUp) {
        if (clock) clock.stop();
        const n = st.tries.length, W = answer.toUpperCase();
        const shareGrid = st.tries.map((t) => t.fb.map((x) => SHARE[x]).join(''));
        const data = { mode, lang, tries: n };
        ctx.clearSave();
        if (won) {
          lock.classList.add('letter-lock-open');
          ctx.setStat('wins', ctx.stat('wins', 0) + 1);
          const had = !custom && ctx.best(mode) != null, nb = !custom && ctx.setBest(mode, n, 'min') && had;
          msg.replaceChildren(T('Click! ', 'Klik! '), h('b', null, W));
          ctx.timeout(() => ctx.finish({ win: true, score: n, data, shareGrid, title: n === 1 ? T('First try!', 'In één keer!') : T('Lock opened', 'Slot open'),
            text: T('The word was <b>' + W + '</b>.', 'Het woord was <b>' + W + '</b>.'), stats: [[T('Tries', 'Pogingen'), n + ' / ' + TRIES, nb], [T('Word', 'Woord'), W]] }), 700);
        } else {
          msg.replaceChildren(T('The word was ', 'Het woord was '), h('b', null, W));
          ctx.timeout(() => ctx.finish({ win: false, score: TRIES + 1, data, shareGrid, title: timeUp ? T("Time's up", 'Tijd is om') : T('Still locked', 'Nog op slot'),
            text: T('The word was <b>' + W + '</b>.', 'Het woord was <b>' + W + '</b>.'), stats: [[T('Word', 'Woord'), W]] }), 900);
        }
      }

      ctx.keys((e) => {
        if (e.metaKey || e.ctrlKey || e.altKey) return;
        if (/^[a-zA-Z]$/.test(e.key)) type(e.key.toLowerCase());
        else if (e.key === 'Backspace') { e.preventDefault(); back(); }
        else if (e.key === 'Enter') { e.preventDefault(); submit(); }
      });

      root.append(...[seg ? h('div', { class: 'g-row' }, seg) : null, bar, lock, msg, kb, legend].filter(Boolean));
      if (custom && mode === 'strict') msg.textContent = T('Strict: pins stay put and ring letters must be used again.', 'Streng: pinnen blijven staan en ringletters moet je opnieuw gebruiken.');
      st.tries.forEach((t, k) => paintRow(k, t.word, t.fb, false));
      paintKeys(); status(); paintCurrent();
      if (clock) clock.start();
    },
  });
  // for the tests
  if (App.byId && App.byId['letter-lock']) App.byId['letter-lock']._ll = { feedback, lists, strictError, WORDS };
})(window.App);
