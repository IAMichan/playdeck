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
        k: 'Santa Claus|Peter Pan|Cinderella|Spider-Man|Batman|Superman|Mickey Mouse|Elsa|Pinocchio|Robin Hood|Snow White|Tarzan|Super Mario|Pikachu|SpongeBob|Winnie the Pooh|Scooby-Doo|Tooth Fairy|Easter Bunny|Wonder Woman|Buzz Lightyear|Dora the Explorer|Bob the Builder|Little Red Riding Hood|Goldilocks|Captain Hook|Sleeping Beauty|Rapunzel|Aladdin|Father Christmas|Paddington Bear|Peppa Pig|The Grinch|Willy Wonka|Hulk|Iron Man|Sonic the Hedgehog|Donald Duck|Minnie Mouse|Ariel|Simba|Woody|Olaf|The Gruffalo|Postman Pat|Fireman Sam|Captain America|Jack Frost|Humpty Dumpty|Mother Goose|Princess Peach|Luigi|Bowser|Yoshi|Pac-Man|Kirby|Elmo|Cookie Monster|Big Bird|Kermit the Frog|Miss Piggy|Garfield|Snoopy|Bugs Bunny|Goofy|Belle|Lightning McQueen|Mr Potato Head|Rudolph the Red-Nosed Reindeer|Frosty the Snowman|Puss in Boots|The Cat in the Hat|Horrid Henry|Captain Underpants|Noddy|Thor|Groot|Catwoman|Aquaman|Hello Kitty|Prince Charming|Fairy Godmother|Big Bad Wolf|The Three Little Pigs|Hansel and Gretel|Rumpelstiltskin|Gru|Ninja Turtles|Shaggy|Asterix',
        n: 'Albert Einstein|Mona Lisa|Cleopatra|Napoleon|Queen Elizabeth|Shakespeare|Mozart|Beethoven|Michael Jackson|Elvis Presley|The Beatles|Taylor Swift|Lionel Messi|Cristiano Ronaldo|Usain Bolt|Serena Williams|Leonardo da Vinci|Vincent van Gogh|Pablo Picasso|Charlie Chaplin|Marilyn Monroe|Nelson Mandela|Abraham Lincoln|Julius Caesar|Neil Armstrong|Isaac Newton|Sherlock Holmes|James Bond|Darth Vader|Indiana Jones|Ed Sheeran|Adele|Beyoncé|Lady Gaga|Elton John|Freddie Mercury|David Attenborough|Walt Disney|Steve Jobs|Harry Potter|Barack Obama|Oprah Winfrey|Bill Gates|Elon Musk|Mark Zuckerberg|Kim Kardashian|Rihanna|Justin Bieber|Billie Eilish|Harry Styles|Madonna|Bruce Springsteen|Bob Dylan|Muhammad Ali|Michael Jordan|Roger Federer|Tiger Woods|David Beckham|Lewis Hamilton|Princess Diana|King Charles|Tom Cruise|Leonardo DiCaprio|Brad Pitt|Meryl Streep|Tom Hanks|Johnny Depp|Jackie Chan|Arnold Schwarzenegger|Dracula|Frankenstein|Tinker Bell|Prince Harry|Prince William|Kylie Minogue|Mariah Carey|Whitney Houston|Celine Dion|Shakira|Bruno Mars|Eminem|Ariana Grande|Dua Lipa|Miley Cyrus|Britney Spears|Robbie Williams|Paul McCartney|John Lennon|Mick Jagger|David Bowie|Tina Turner|Kylian Mbappé|Pelé|Diego Maradona|Zinedine Zidane|Rafael Nadal|Novak Djokovic|Simone Biles|Michael Phelps|LeBron James|Will Smith|Morgan Freeman|Julia Roberts|Angelina Jolie|Keanu Reeves|Dwayne Johnson|Daniel Craig|Emma Watson|Hugh Grant|Jim Carrey|Steven Spielberg|Alfred Hitchcock',
        h: 'Marie Curie|Charles Darwin|Galileo|Nikola Tesla|Florence Nightingale|Frida Kahlo|Rembrandt|Michelangelo|Tutankhamun|Genghis Khan|Joan of Arc|Christopher Columbus|Marco Polo|Amelia Earhart|Jane Austen|Agatha Christie|Roald Dahl|Mahatma Gandhi|Martin Luther King|Winston Churchill|Bob Marley|Stevie Wonder|Dolly Parton|Banksy|Gordon Ramsay|Mr Bean|Houdini|Stephen Hawking|Ada Lovelace|King Arthur|Archimedes|Aristotle|Socrates|Confucius|Buddha|Alexander the Great|Attila the Hun|Henry VIII|Queen Victoria|Catherine the Great|Rasputin|Che Guevara|Karl Marx|Sigmund Freud|Ernest Hemingway|Mark Twain|Charles Dickens|Edgar Allan Poe|J.R.R. Tolkien|Salvador Dalí|Andy Warhol|Claude Monet|Coco Chanel|Audrey Hepburn|Greta Thunberg|Malala|Rosa Parks|Yuri Gagarin|Robinson Crusoe|Don Quixote|William the Conqueror|Anne Boleyn|Richard the Lionheart|Guy Fawkes|Oliver Cromwell|Marie Antoinette|Louis XIV|Charlemagne|Spartacus|Nero|Nefertiti|Ferdinand Magellan|Vasco da Gama|Captain Cook|Roald Amundsen|Edmund Hillary|Wright brothers|Thomas Edison|Alexander Graham Bell|Johannes Gutenberg|Louis Pasteur|Alexander Fleming|Copernicus|Pythagoras|Plato|Bach|Chopin|Vivaldi|Tolstoy|Victor Hugo|Oscar Wilde|George Orwell|Hans Christian Andersen|Brothers Grimm|Jules Verne|Lewis Carroll|Botticelli|Alan Turing|George Washington|John F. Kennedy',
      },
      places: {
        k: 'Beach|Zoo|School|Playground|Farm|Castle|Hospital|Supermarket|Swimming pool|Airport|Forest|Jungle|Desert|North Pole|Moon|Library|Bakery|Cinema|Circus|Fire station|Park|Island|Mountain|Bathroom|Kitchen|Garden|Train station|Funfair|Volcano|Toy shop|Bedroom|Garage|Attic|Cellar|Treehouse|Igloo|Sandpit|Aquarium|Pet shop|Ice cream van|Bus stop|Pirate ship|Haunted house|Doctor\'s surgery|Post office|Car wash|Bouncy castle|Spaceship|Ocean|River|Cave|Waterfall|Living room|Sweet shop|Theatre|Classroom|Nursery|Ice rink|Skate park|Soft play|Petting zoo|Hill|Seaside|Water park|Palace|Barn|Stable|Kennel|Bird\'s nest|Beehive|Shed|Greenhouse|Dining room|Paddling pool|Desert island|Space station|Pier|Village|City|Market|Bookshop|Butcher\'s|Zebra crossing|Trampoline park|Ski slope|Santa\'s workshop|Gingerbread house|Fort|Cottage|Caravan|Houseboat|Balcony|Tunnel|Bridge|Maze',
        n: 'Paris|London|New York|Rome|Venice|Amsterdam|Egypt|Australia|Japan|China|Brazil|Canada|Mexico|Iceland|Hawaii|Las Vegas|Hollywood|Eiffel Tower|Big Ben|Statue of Liberty|Great Wall of China|Pyramids|Niagara Falls|Mount Everest|Grand Canyon|Sahara|Amazon|Antarctica|Disneyland|Lighthouse|Museum|Prison|Stadium|Church|Campsite|Car park|Petrol station|Dentist|Hairdresser|Gym|Berlin|Madrid|Barcelona|Lisbon|Dublin|Edinburgh|Moscow|Tokyo|Beijing|India|Africa|Spain|Italy|Greece|Switzerland|Sweden|Norway|Scotland|Wales|Ireland|Hotel|Restaurant|Bank|Pharmacy|Police station|Bowling alley|Ski resort|Theme park|Harbour|Motorway|Shopping centre|Nightclub|University|Launderette|Pub|Chip shop|Florida|California|Texas|Miami|Los Angeles|San Francisco|Chicago|Brussels|Vienna|Prague|Budapest|Copenhagen|Stockholm|Istanbul|Thailand|Singapore|Hong Kong|Rio de Janeiro|Argentina|South Africa|Morocco|New Zealand|Netherlands|Belgium|Germany|France|Portugal|Austria|Croatia|Majorca|Ibiza|Tenerife|Cornwall|Oxford|Bali|Maldives|Caribbean|Alps|Office|Factory',
        h: 'Machu Picchu|Stonehenge|Colosseum|Taj Mahal|Leaning Tower of Pisa|Sydney Opera House|Golden Gate Bridge|Kremlin|Buckingham Palace|Vatican|Bermuda Triangle|Silicon Valley|Wall Street|Kilimanjaro|Dead Sea|Galápagos|Atlantis|Timbuktu|Transylvania|Area 51|Loch Ness|Pompeii|Times Square|Alcatraz|Monaco|Greenland|Madagascar|Siberia|Dubai|Mount Rushmore|Petra|Angkor Wat|Chichén Itzá|Easter Island|Uluru|Victoria Falls|Mount Fuji|Versailles|Neuschwanstein|Acropolis|Sagrada Família|Louvre|Notre-Dame|Westminster Abbey|Tower of London|Brooklyn Bridge|White House|Pentagon|Panama Canal|Suez Canal|Gobi Desert|Mariana Trench|Great Barrier Reef|Yellowstone|Chernobyl|Hadrian\'s Wall|Mont Blanc|Cape of Good Hope|Bora Bora|Route 66|Christ the Redeemer|Table Mountain|Matterhorn|White Cliffs of Dover|Giant\'s Causeway|Lake District|Ben Nevis|Isle of Skye|Windsor Castle|Trafalgar Square|Piccadilly Circus|London Eye|Central Park|Empire State Building|Burj Khalifa|Forbidden City|Red Square|Berlin Wall|Brandenburg Gate|Arc de Triomphe|Champs-Élysées|Mont Saint-Michel|Trevi Fountain|Alhambra|Santorini|Dubrovnik|Hagia Sophia|Amalfi Coast|Death Valley|Hoover Dam|Nile|Danube|Himalayas|Andes|Rocky Mountains|Serengeti|Bondi Beach|Copacabana|Ellis Island|Graceland',
      },
      things: {
        k: 'Umbrella|Bicycle|Balloon|Toothbrush|Pillow|Scissors|Clock|Teddy bear|Crayon|Kite|Sandcastle|Snowman|Rainbow|Glasses|Backpack|Ladder|Candle|Mirror|Key|Phone|Television|Crown|Trampoline|Sunglasses|Socks|Pyjamas|Slide|Rocket|Treasure chest|Magic wand|Spoon|Fork|Cup|Bucket|Spade|Shoe|Hat|Gloves|Scarf|Book|Pencil|Rubber|Jigsaw|Doll|Ball|Whistle|Bubbles|Bed|Chair|Table|Door|Window|Swing|Robot|Train set|Lunchbox|Toilet|Bath|Wellies|Torch|Dummy|Paintbrush|Glue stick|Ruler|Pencil case|Pencil sharpener|Felt-tip pen|Colouring book|Stickers|Yo-yo|Spinning top|Water pistol|Building blocks|Play-Doh|Rocking horse|Doll\'s house|Toy car|Jack-in-the-box|Puppet|Mask|Party hat|Present|Wrapping paper|Advent calendar|Sledge|Roller skates|Helmet|Armbands|Beach ball|Sun cream|Nappy|Bib|Highchair|Cot|Bunk bed|Blanket|Hairbrush|Towel|Plate|Bowl|Straw',
        n: 'Microwave|Vacuum cleaner|Laptop|Headphones|Remote control|Hairdryer|Suitcase|Passport|Wallet|Calculator|Dishwasher|Washing machine|Fridge|Lawnmower|Wheelbarrow|Tent|Sleeping bag|Hammock|Fireworks|Snow globe|Selfie stick|Charger|Battery|Light bulb|Thermometer|Compass|Map|Telescope|Microscope|Piggy bank|Alarm clock|Doorbell|Paperclip|Stapler|Sticky tape|Chopsticks|Corkscrew|Ironing board|Shopping trolley|Escalator|Coffee machine|Kettle|Toaster|Blender|Frying pan|Oven glove|Tin opener|Cheese grater|Rolling pin|Smoke alarm|Fire extinguisher|Plaster|Toothpaste|Shampoo|Deodorant|Perfume|Lipstick|Nail polish|Hair straighteners|Electric toothbrush|Smartwatch|Tablet|Printer|Keyboard|USB stick|Power bank|Speaker|Projector|Drone|Scooter|Skateboard|Car seat|Pram|Satnav|Windscreen wiper|Number plate|Traffic light|Speed camera|Parking meter|Bike lock|Air fryer|Slow cooker|Colander|Sieve|Ladle|Whisk|Spatula|Tongs|Potato peeler|Tea towel|Cling film|Tin foil|Bin bag|Mop|Broom|Dustpan and brush|Clothes peg|Tumble dryer|Radiator|Extension lead|Light switch|Hot water bottle|Bathroom scales|Razor|Tweezers|Nail clippers|Cotton buds|Mascara|Contact lenses|Hearing aid|Walking stick|Wheelchair|Crutches|Wedding ring|Handbag|Briefcase|Credit card|Receipt|Gift card|Boarding pass',
        h: 'Boomerang|Hourglass|Metronome|Periscope|Parachute|Submarine|Hot air balloon|Typewriter|Gramophone|Jukebox|Defibrillator|Satellite|Windmill|Treadmill|Stethoscope|Bagpipes|Accordion|Sundial|Abacus|Kaleidoscope|Catapult|Barcode|Password|Wi-Fi|Emoji|Hashtag|Podcast|Algorithm|Déjà vu|Cash machine|Pendulum|Magnifying glass|Anchor|Harpoon|Crossbow|Chainsaw|Pneumatic drill|Spirit level|Tuning fork|Lava lamp|Rubik\'s cube|Fidget spinner|Tamagotchi|Walkie-talkie|Fax machine|Floppy disk|Cassette tape|VHS tape|Pager|Hologram|Virtual reality|Artificial intelligence|QR code|Bitcoin|Cookie banner|Spam|Screenshot|Autocorrect|Ringtone|Steam engine|Seismograph|Barometer|Pacemaker|Incubator|X-ray machine|MRI scanner|Breathalyser|Lie detector|Metal detector|Night-vision goggles|Gas mask|Bulletproof vest|Handcuffs|Straitjacket|Guillotine|Cannon|Battering ram|Suit of armour|Quill|Fountain pen|Wax seal|Printing press|Morse code|Phone box|Polaroid camera|Slot machine|Pinball machine|Roulette wheel|Cuckoo clock|Grandfather clock|Weather vane|Bunsen burner|Test tube|Solar panel|Wind turbine|Lightning rod|Fuse box|Disco ball|Karaoke machine|Clapperboard',
      },
      screen: {
        k: 'Frozen|Toy Story|The Lion King|Finding Nemo|Cars|Minions|Paw Patrol|The Little Mermaid|Moana|Encanto|Inside Out|Coco|Ratatouille|Up|Monsters, Inc.|The Incredibles|Kung Fu Panda|Ice Age|Zootopia|Bluey|Teletubbies|Sesame Street|Pokémon|Matilda|Mary Poppins|Wall-E|The Smurfs|Mulan|Tangled|Thomas the Tank Engine|Hey Duggee|Ben and Holly|PJ Masks|Peter Rabbit|Bambi|Dumbo|Lilo & Stitch|Brave|Wreck-It Ralph|Despicable Me|Trolls|Sing|Luca|Turning Red|Elemental|Wish|Bolt|Big Hero 6|Hotel Transylvania|How to Train Your Dragon|The Lego Movie|Pocahontas|Hercules|The Aristocats|Lady and the Tramp|The Gruffalo\'s Child|Room on the Broom|In the Night Garden|Numberblocks|Octonauts|The Secret Life of Pets|Ferdinand|The Boss Baby|Chicken Run|Flushed Away|Shaun the Sheep|Arthur Christmas|The Croods|Abominable|Raya and the Last Dragon|Onward|Lightyear|A Bug\'s Life|The Good Dinosaur|Zog|Stick Man|The Snail and the Whale|Gigantosaurus|Balamory|Blue\'s Clues|Sofia the First|Doc McStuffins|Mickey Mouse Clubhouse|Ninjago|Miraculous|Phineas and Ferb|Teen Titans Go!|The Amazing World of Gumball|Masha and the Bear|Timmy Time|Tom and Jerry|Looney Tunes|My Neighbour Totoro|Chitty Chitty Bang Bang|Nanny McPhee|Stuart Little|Night at the Museum|Diary of a Wimpy Kid|Charlotte\'s Web|The Super Mario Bros. Movie',
        n: 'Star Wars|Titanic|Jurassic Park|Home Alone|E.T.|Back to the Future|The Wizard of Oz|Ghostbusters|Jaws|Pirates of the Caribbean|The Lord of the Rings|Mamma Mia!|Grease|The Simpsons|Friends|Stranger Things|The Crown|Doctor Who|Top Gear|The Great British Bake Off|Who Wants to Be a Millionaire?|Big Brother|The Voice|Avatar|The Avengers|Barbie|Wallace & Gromit|Rocky|Top Gun|Mission: Impossible|Charlie and the Chocolate Factory|The Jungle Book|101 Dalmatians|Beauty and the Beast|Wednesday|The Muppets|The Addams Family|Pingu|Fawlty Towers|Shrek|Squid Game|Game of Thrones|Breaking Bad|The Walking Dead|Peaky Blinders|Bridgerton|Money Heist|Sherlock|Gilmore Girls|Grey\'s Anatomy|The Big Bang Theory|How I Met Your Mother|Family Guy|South Park|Coronation Street|EastEnders|Strictly Come Dancing|Britain\'s Got Talent|The X Factor|Love Island|Countdown|Fast & Furious|The Hunger Games|Twilight|Pretty Woman|Dune|Interstellar|Bohemian Rhapsody|Ghost|King Kong|Godzilla|Finding Dory|Mr. Bean\'s Holiday|Paddington|Mrs Doubtfire|Sister Act|Mean Girls|The Devil Wears Prada|Bridget Jones\'s Diary|Four Weddings and a Funeral|The Full Monty|Billy Elliot|The Greatest Showman|La La Land|Les Misérables|Men in Black|Bridesmaids|Ocean\'s Eleven|Kill Bill|The Hobbit|The Chronicles of Narnia|Transformers|Beetlejuice|Edward Scissorhands|Modern Family|Ted Lasso|The Mandalorian|Gavin & Stacey|Line of Duty|Killing Eve|MasterChef|Dragons\' Den|The Apprentice|Gogglebox|I\'m a Celebrity... Get Me Out of Here!|Match of the Day|Antiques Roadshow|Blue Planet|Emmerdale|Home and Away|Hollyoaks|The Last of Us|House of the Dragon|Desperate Housewives',
        h: 'The Godfather|Casablanca|The Matrix|Inception|Forrest Gump|Gladiator|The Sound of Music|Singin\' in the Rain|Groundhog Day|Jumanji|The Truman Show|Dirty Dancing|Notting Hill|Love Actually|Downton Abbey|The Office|Seinfeld|Lost|Planet Earth|Columbo|Baywatch|Knight Rider|The Flintstones|Star Trek|Blade Runner|Gremlins|Grand Designs|Planet of the Apes|Oppenheimer|Ferris Bueller\'s Day Off|Psycho|The Shining|The Exorcist|Alien|Terminator|RoboCop|Die Hard|Pulp Fiction|Fight Club|Schindler\'s List|Apocalypse Now|Taxi Driver|Citizen Kane|Some Like It Hot|Breakfast at Tiffany\'s|Gone with the Wind|Ben-Hur|Lawrence of Arabia|The Shawshank Redemption|Goodfellas|Trainspotting|Mad Max|Black Mirror|The Sopranos|The Wire|Twin Peaks|Monty Python|Blackadder|Only Fools and Horses|Dad\'s Army|Succession|Rear Window|North by Northwest|2001: A Space Odyssey|A Clockwork Orange|Dr. Strangelove|The Silence of the Lambs|The Great Escape|The Bridge on the River Kwai|The Good, the Bad and the Ugly|Rain Man|Dead Poets Society|Good Will Hunting|The Sixth Sense|American Beauty|Saving Private Ryan|Life of Brian|Amélie|Life Is Beautiful|Spirited Away|Slumdog Millionaire|The King\'s Speech|Memento|The Departed|No Country for Old Men|The Grand Budapest Hotel|Moulin Rouge!|Chariots of Fire|One Flew Over the Cuckoo\'s Nest|The Usual Suspects|Reservoir Dogs|The Big Lebowski|Mad Men|Frasier|The X-Files|M*A*S*H|Miami Vice|The A-Team|MacGyver|The Twilight Zone|Thunderbirds',
      },
      food: {
        k: 'Pizza|Ice cream|Banana|Apple|Chocolate|Pancake|Spaghetti|Popcorn|Strawberry|Carrot|Cheese|Egg|Sandwich|Chips|Lollipop|Birthday cake|Cookie|Watermelon|Hot dog|Hamburger|Milk|Orange juice|Cereal|Toast|Grapes|Candyfloss|Doughnut|Jelly|Sausage|Soup|Pear|Cherry|Lemon|Peas|Sweetcorn|Tomato|Potato|Bread|Butter|Jam|Yoghurt|Fish fingers|Chicken nuggets|Pasta|Rice|Biscuit|Marshmallow|Gingerbread man|Easter egg|Crisps|Jelly beans|Cucumber|Plum|Peach|Blueberry|Raspberry|Water|Raisins|Tangerine|Orange|Sweets|Chocolate milk|Melon|Lettuce|Pumpkin|Corn on the cob|Chocolate bar|Ham|Pie|Cake|Pudding|Apricot|Nuts|Peanut|Chewing gum|Candy cane|Chocolate cake|Sprinkles|Whipped cream|Fizzy drink|Apple juice|Hot cross bun|Gummy bears|Liquorice|Toffee|Cornflakes|Green beans|Radish|Sausage roll|Sugar|Bread roll|Boiled egg|Chocolate spread|Rice pudding|Cheese on toast|Fruit|Picnic|Cherry tomato|Chicken soup',
        n: 'Sushi|Lasagne|Croissant|Bagel|Burrito|Taco|Curry|Kebab|Fish and chips|Waffle|Muffin|Cupcake|Brownie|Smoothie|Milkshake|Avocado|Pineapple|Coconut|Broccoli|Mushroom|Garlic|Onion|Peanut butter|Honey|Ketchup|Mayonnaise|Mustard|Porridge|Omelette|Salad|Roast chicken|Meatballs|Noodles|Dumplings|Pretzel|Cheesecake|Tiramisu|Lemonade|Hot chocolate|Fruit salad|Steak|Bacon|Fried egg|Scrambled eggs|Baked beans|Jacket potato|Mashed potato|Roast potatoes|Gravy|Mince pie|Christmas pudding|Scone|Crumpet|Apple pie|Carrot cake|Trifle|Custard|Sorbet|Ice lolly|Nachos|Spring roll|Fried rice|Chicken wings|Kiwi|Mango|Lime|Pomegranate|Cauliflower|Sprouts|Spinach|Courgette|Aubergine|Pepper|Chilli|Olive|Vinegar|Salt|Coffee|Tea|Cola|Full English breakfast|Sunday roast|Garlic bread|Cheese toastie|Club sandwich|Cheeseburger|Spaghetti Bolognese|Macaroni cheese|Chilli con carne|Stir-fry|Potato salad|Coleslaw|Onion rings|Prawn cocktail|Fish pie|Bangers and mash|Victoria sponge|Flapjack|Shortbread|Cream tea|Banana bread|Cinnamon roll|Danish pastry|Éclair|Swiss roll|Granola|Muesli|Crackers|Tomato soup|Pepperoni|Salami|Sweet potato|Asparagus|Leek|Beetroot|Celery|Cabbage|Grapefruit|Blackberry|Almond|Walnut|Apple crumble',
        h: 'Paella|Risotto|Guacamole|Hummus|Falafel|Moussaka|Goulash|Fondue|Raclette|Ramen|Pad thai|Dim sum|Croque monsieur|Crème brûlée|Macaron|Baklava|Churros|Gazpacho|Bruschetta|Pesto|Wasabi|Kimchi|Quiche|Shepherd\'s pie|Scotch egg|Yorkshire pudding|Haggis|Clam chowder|Pavlova|Sauerkraut|Ceviche|Tapas|Gnocchi|Carbonara|Tzatziki|Couscous|Tagine|Biryani|Tandoori chicken|Naan|Samosa|Pho|Bibimbap|Teriyaki|Tempura|Miso soup|Tofu|Quinoa|Kombucha|Eggs Benedict|Beef Wellington|Bubble and squeak|Black pudding|Cornish pasty|Lobster bisque|Caviar|Truffle|Profiteroles|Soufflé|Welsh rarebit|Toad in the hole|Bread and butter pudding|Banoffee pie|Eton mess|Ploughman\'s lunch|Coronation chicken|Piccalilli|Marmite|Lancashire hotpot|Steak and kidney pie|Jellied eels|Pork pie|Black Forest gateau|Battenberg cake|Bakewell tart|Lemon meringue pie|Panna cotta|Cannoli|Apple strudel|Bratwurst|Schnitzel|Pierogi|Borscht|Shakshuka|Halloumi|Gorgonzola|Camembert|Prosciutto|Chorizo|Carpaccio|Focaccia|Ciabatta|Sourdough|Calzone|Minestrone|Bouillabaisse|Coq au vin|Foie gras|Steak tartare|Sashimi',
      },
      sports: {
        k: 'Football|Swimming|Running|Cycling|Tennis|Basketball|Skiing|Ice skating|Dancing|Skipping rope|Hide and seek|Tag|Hopscotch|Trampolining|Skateboarding|Fishing|Climbing|Horse riding|Bowling|Gymnastics|Karate|Surfing|Sledging|Roller skating|Mini golf|Table tennis|Sack race|Musical chairs|Tug of war|Yoga|Marbles|Leapfrog|Simon says|Duck duck goose|Musical statues|Egg and spoon race|Three-legged race|Treasure hunt|Snowball fight|Hula hoop|Frisbee|Snakes and ladders|Ludo|Memory|Dominoes|Pillow fight|Water fight|Climbing frame|Dodgeball|Rounders|Diving board|Piggyback|Cartwheel|Somersault|Pass the parcel|Rock paper scissors|I spy|Noughts and crosses|Snap|Go Fish|Connect Four|Hungry Hippos|Guess Who|Jigsaw puzzle|Pin the tail on the donkey|Bobbing for apples|Blind man\'s buff|Hot potato|Hangman|Cops and robbers|Stuck in the mud|Conkers|Pogo stick|Water slide|Wheelbarrow race|Space hopper|Uno|Draughts|Seesaw|Sports day|Bodyboarding|Handstand|Headstand|Splits|Jumping jacks|Swimming lesson|Keepy-uppy|Sprint|Goal|Race|Kick-off|Forward roll|Happy Families|Musical bumps',
        n: 'Golf|Rugby|Cricket|Volleyball|Hockey|Ice hockey|Badminton|Boxing|Judo|Rowing|Sailing|Canoeing|Diving|Snowboarding|Marathon|Triathlon|High jump|Long jump|Javelin|Pole vault|Darts|Snooker|Chess|Archery|Fencing|Wrestling|Formula 1|Tour de France|Olympic Games|World Cup|Penalty|Referee|Goalkeeper|Medal|Trophy|Stopwatch|Finish line|Warm-up|Water polo|Handball|Monopoly|Scrabble|Cluedo|Twister|Jenga|Pictionary|Poker|Bingo|Sudoku|Crossword|Mountain biking|Hiking|Jogging|Weightlifting|Pilates|Zumba|Aerobics|Kickboxing|Taekwondo|Abseiling|Rock climbing|Scuba diving|Snorkelling|Windsurfing|Rafting|Yellow card|Red card|Corner kick|Free kick|Header|Own goal|Extra time|Champions League|Super Bowl|Grand Slam|Personal best|Podium|Hide and seek champion|Charades|Pub quiz|Netball|Softball|Beach volleyball|Lawn bowls|Go-karting|Paintball|Laser tag|Escape room|Bouldering|Spinning|Half marathon|Fun run|Goal kick|Throw-in|Substitute|Supporter|Mascot|Scoreboard|Half-time|Gold medal|Starting pistol|Black belt|Shin pads|Risk|Trivial Pursuit|Battleship|Yahtzee|Backgammon|Solitaire|Blackjack|Roulette|Rummikub|Boggle|Taboo|Truth or dare|Table football|Air hockey|Pinball|Push-ups|Sit-ups',
        h: 'Curling|Bobsleigh|Biathlon|Decathlon|Synchronised swimming|Sumo wrestling|Polo|Lacrosse|Baseball|American football|Squash|Kitesurfing|Paragliding|Bungee jumping|Parkour|Speed skating|Figure skating|Water skiing|Orienteering|Hammer throw|Shot put|Steeplechase|Relay race|Photo finish|Offside|Hat-trick|Slam dunk|Hole in one|Checkmate|Wimbledon|Ultimate frisbee|Kabaddi|Hurling|Pétanque|Croquet|Skeleton|Luge|Ski jumping|Freestyle skiing|Heptathlon|Pentathlon|Discus|Hurdles|Butterfly stroke|Backstroke|Breaststroke|Tiebreak|Match point|Deuce|Birdie|Grand Prix|Pit stop|Pole position|Yellow jersey|Doping|VAR|Penalty shoot-out|Underdog|Mexican wave|Photo bomb|Dressage|Show jumping|Rhythmic gymnastics|Pommel horse|Balance beam|Triple jump|Canoe slalom|Dragon boat racing|Bodybuilding|Jiu-jitsu|Kendo|Capoeira|Muay Thai|Tai chi|Billiards|Pickleball|Australian rules football|Scrum|Line-out|Wicket|Innings|Bogey|Break point|Bicycle kick|Clean sheet|Golden goal|Injury time|Transfer window|Relegation|Chequered flag|Safety car|Peloton|Time trial|Polka dot jersey|False start|Olympic flame|Opening ceremony|Paralympics|Stalemate|Castling',
      },
      animals: {
        k: 'Dog|Cat|Horse|Cow|Pig|Sheep|Chicken|Duck|Rabbit|Mouse|Elephant|Giraffe|Lion|Monkey|Penguin|Fish|Frog|Butterfly|Bee|Snail|Dinosaur|Unicorn|Dragon|Tiger|Bear|Owl|Shark|Whale|Dolphin|Crocodile|Puppy|Kitten|Lamb|Pony|Goose|Turkey|Seagull|Pigeon|Robin|Fly|Gorilla|Reindeer|Piglet|Calf|Foal|Chick|Duckling|Tortoise|Puffin|Sparrow|Blackbird|Canary|Budgie|Alligator|Toad|Slug|Chimpanzee|Baboon|Hen|Rooster|Bull|Tyrannosaurus rex|Triceratops|Stegosaurus|Pterodactyl|Brontosaurus|Mammoth|Sabre-toothed tiger|Dalmatian|Poodle|Sausage dog|Labrador|Husky|Bulldog|Pug|Sheepdog|Clownfish|Swordfish|Sea lion|Alpaca|Gerbil|Woodlouse|Daddy long legs|Squid|Cub|Billy goat|Earwig|Snowy owl|Lioness|Brown bear|Grizzly bear|Hermit crab|Sea urchin',
        n: 'Kangaroo|Koala|Panda|Zebra|Hippo|Rhino|Camel|Ostrich|Flamingo|Peacock|Parrot|Eagle|Bat|Hedgehog|Squirrel|Fox|Wolf|Deer|Octopus|Jellyfish|Crab|Lobster|Seal|Polar bear|Turtle|Snake|Chameleon|Spider|Ladybird|Mosquito|Ant|Worm|Goldfish|Hamster|Guinea pig|Donkey|Goat|Swan|Stork|Seahorse|Raccoon|Skunk|Badger|Moose|Bison|Buffalo|Gazelle|Antelope|Jaguar|Panther|Puma|Lynx|Wild boar|Rat|Hare|Crow|Magpie|Heron|Kingfisher|Bumblebee|Wasp|Dragonfly|Moth|Beetle|Cockroach|Flea|Lizard|Gecko|Iguana|Salmon|Tuna|Eel|Piranha|Stingray|Orca|Mussel|Oyster|Shrimp|Pheasant|Chipmunk|Dormouse|Newt|Salamander|Tree frog|Bullfrog|Cobra|Python|Rattlesnake|Boa constrictor|Anaconda|Falcon|Hawk|Buzzard|Condor|Wren|Blue tit|Starling|Swallow|Macaw|Partridge|Quail|Cuttlefish|Barracuda|Humpback whale|Sperm whale|Beluga|Manatee|Sea otter|Hornet|Termite|Locust|Cicada|Black widow|Mandrill|Gibbon|Jackal|Coyote|Arctic fox|Red panda',
        h: 'Platypus|Sloth|Armadillo|Anteater|Orangutan|Meerkat|Lemur|Hyena|Cheetah|Leopard|Porcupine|Beaver|Otter|Walrus|Narwhal|Manta ray|Starfish|Pelican|Toucan|Vulture|Woodpecker|Hummingbird|Firefly|Scorpion|Tarantula|Grasshopper|Caterpillar|Tadpole|Llama|Mole|Axolotl|Komodo dragon|Tapir|Okapi|Aardvark|Pangolin|Wombat|Wallaby|Dingo|Tasmanian devil|Capybara|Chinchilla|Ferret|Mongoose|Warthog|Wildebeest|Yak|Albatross|Cuckoo|Emu|Kiwi bird|Praying mantis|Stick insect|Centipede|Leech|Barnacle|Pufferfish|Hammerhead shark|Blue whale|Spoonbill|Weasel|Vole|Shrew|Stoat|Pine marten|Polecat|Mink|Lemming|Marmot|Prairie dog|Bonobo|Howler monkey|Marmoset|Quokka|Echidna|Kookaburra|Cassowary|Hornbill|Ibis|Egret|Osprey|Kestrel|Peregrine falcon|Barn owl|Skylark|Goldfinch|Jackdaw|Raven|Moray eel|Marlin|Anglerfish|Lionfish|Sea cucumber|Sea anemone|Krill|Horseshoe crab|Box jellyfish|Dung beetle|Stag beetle|Mayfly|Glow-worm',
      },
      jobs: {
        k: 'Teacher|Doctor|Nurse|Firefighter|Police officer|Baker|Farmer|Pilot|Astronaut|Chef|Vet|Builder|Postman|Bus driver|Shopkeeper|Cleaner|Clown|Magician|Painter|Singer|Dancer|Footballer|Gardener|Fisherman|Pirate|Knight|Princess|Lifeguard|Zookeeper|Train driver|Librarian|Lollipop lady|Dinner lady|Head teacher|Artist|Writer|Cowboy|Sailor|Ballerina|Racing driver|Swimming teacher|Delivery driver|Milkman|Florist|Toy maker|Tailor|Pop star|YouTuber|Inventor|Explorer|Street sweeper|Tractor driver|Acrobat|Juggler|Ringmaster|Lion tamer|Tightrope walker|Puppeteer|Sheriff|King|Queen|Nanny|Ambulance driver|Pet shop owner|Park ranger|Shoemaker|Greengrocer|Paperboy',
        n: 'Plumber|Electrician|Carpenter|Mechanic|Lawyer|Judge|Journalist|Photographer|Architect|Engineer|Scientist|Programmer|Accountant|Waiter|Barista|Butcher|Receptionist|Secretary|Lorry driver|Flight attendant|Captain|Soldier|Detective|Spy|Actor|Film director|Musician|DJ|Influencer|Personal trainer|Tour guide|Estate agent|Cashier|Paramedic|Pharmacist|Surgeon|Optician|Window cleaner|Babysitter|Bin man|Crane driver|Barber|Beautician|Make-up artist|Tattoo artist|Personal assistant|Manager|Salesperson|Banker|Bricklayer|Roofer|Plasterer|Welder|Security guard|Prison guard|Traffic warden|Customs officer|Courier|Chauffeur|Ticket inspector|Physiotherapist|Dietitian|Care worker|Social worker|Childminder|Teaching assistant|Professor|Lab technician|Web designer|Graphic designer|Game developer|Editor|Newsreader|Weather presenter|TV presenter|Comedian|Model|Fashion designer|Interior designer|Wedding planner|Bartender',
        h: 'Archaeologist|Astronomer|Psychologist|Interpreter|Translator|Diplomat|Ambassador|Auctioneer|Undertaker|Locksmith|Chimney sweep|Blacksmith|Beekeeper|Sommelier|Stuntman|Ventriloquist|Lumberjack|Shepherd|Air traffic controller|Bodyguard|Bouncer|Lighthouse keeper|Stockbroker|Choreographer|Midwife|Mayor|Prime minister|Hacker|Miller|Notary|Anaesthetist|Radiologist|Psychiatrist|Pathologist|Forensic scientist|Coroner|Paediatrician|Dermatologist|Orthodontist|Chiropractor|Hypnotist|Taxidermist|Cartographer|Geologist|Meteorologist|Volcanologist|Marine biologist|Botanist|Palaeontologist|Economist|Actuary|Auditor|Bailiff|Barrister|Magistrate|Jester|Town crier|Valet|Concierge|Croupier|Bookmaker|Pawnbroker|Curator|Glassblower|Stonemason|Sculptor|Upholsterer|Farrier|Falconer|Gamekeeper',
      },
      music: {
        k: 'Piano|Guitar|Drums|Violin|Trumpet|Flute|Recorder|Triangle|Xylophone|Tambourine|Microphone|Happy Birthday|Twinkle Twinkle Little Star|Old MacDonald|Baby Shark|Let It Go|Lullaby|Choir|Concert|Disco|Karaoke|Song|Music box|Band|Clapping|Whistling|Singing|Jingle Bells|Rock-a-bye Baby|Wheels on the Bus|Maracas|Cymbals|Drumsticks|Drum kit|Toy piano|Kazoo|Bongos|Handbell|Wind chimes|Music note|Rock star|Stage|Conga line|Humming|Music lesson|Nursery rhyme|Talent show|Applause|Pop song|Drum roll|Ice cream van jingle|Dance party|Head, Shoulders, Knees and Toes|If You\'re Happy and You Know It|Hokey Cokey|Mary Had a Little Lamb|Baa Baa Black Sheep|Row, Row, Row Your Boat|Frère Jacques|London Bridge Is Falling Down|Hickory Dickory Dock|Itsy Bitsy Spider|Five Little Ducks|Hakuna Matata|Under the Sea|Bingo song|The Grand Old Duke of York|Marching band|Drumming',
        n: 'Saxophone|Cello|Double bass|Harp|Harmonica|Ukulele|Banjo|Electric guitar|Orchestra|Conductor|Festival|Eurovision|Rap|Hip hop|Jazz|Reggae|Rock and roll|Heavy metal|Opera|Musical|National anthem|Album|Playlist|Spotify|Radio|Record player|Vinyl|Encore|Backstage|Boy band|Girl band|Duet|Solo|Chorus|Lyrics|Air guitar|Dance floor|Ballet|Christmas carol|Top of the Pops|Acoustic guitar|Bass guitar|Grand piano|Mandolin|Panpipes|Headliner|Soundcheck|Tour bus|Concert ticket|Front row|Cover band|Tribute band|Pop music|Country music|Blues|Punk|Techno|Classical music|Gospel|Lift music|Music video|Number one hit|Single|Earworm|Sing-along|Headbanging|Ballad|Love song|Drum solo|Guitar solo|Plectrum|Recording studio|Record label|Silent disco|Sheet music|Stage fright|Mixtape|Boom box|Christmas number one',
        h: 'Bassoon|Oboe|Clarinet|Trombone|Tuba|French horn|Harpsichord|Didgeridoo|Sitar|Castanets|Church organ|Synthesiser|Symphony|Sonata|Requiem|Aria|A cappella|Soundtrack|Remix|Autotune|Mosh pit|Crowd surfing|Stage diving|Groupie|One-hit wonder|Woodstock|Glastonbury|Grammy|Gold record|Tone deaf|Treble clef|Timpani|Glockenspiel|Piccolo|Lute|Lyre|Theremin|Conductor\'s baton|Bass clef|Crescendo|Tempo|Melody|Rhythm|Octave|Falsetto|Vibrato|Soprano|Baritone|Tenor|Overture|Concerto|Serenade|Barbershop quartet|Gregorian chant|Yodelling|Beatboxing|Lip-syncing|Power ballad|Rock opera|Unplugged|Standing ovation|Orchestra pit|String quartet|Brass band|Jam session|Improvisation|Stradivarius|Royalties|Bootleg|Rave|Steel drums',
      },
      nature: {
        k: 'Sun|Rain|Snow|Wind|Cloud|Thunder|Lightning|Star|Tree|Flower|Grass|Leaf|Sand|Sea|Puddle|Stone|Rose|Sunflower|Apple tree|Autumn|Winter|Summer|Spring|Night|Fog|Hail|Icicle|Acorn|Shell|Sunset|Mud|Snowflake|Raindrop|Sunshine|Pinecone|Conker|Daisy chain|Rock pool|Pebble|Seaweed|Daffodil|Bluebell|Four-leaf clover|Seed|Branch|Tree trunk|Roots|Bush|Thunderstorm|Snowball|Frost|Ice|Earth|Sky|Moonlight|Mars|Saturn|Outer space|Rainy day|Cobweb|Twig|Water lily|Snowdrop|Holly|Stream|Sunbeam|Shadow|Petal|Half moon',
        n: 'Storm|Hurricane|Tornado|Flood|Drought|Heatwave|Earthquake|Avalanche|Tsunami|Northern lights|Full moon|Shooting star|Eclipse|Comet|Planet|Galaxy|Glacier|Iceberg|Swamp|Sand dune|Cliff|Valley|Lake|Pond|Canal|Meadow|Hedge|Oak tree|Palm tree|Christmas tree|Cactus|Tulip|Daisy|Dandelion|Nettle|Moss|Coral reef|Tide|Wave|Sunrise|Blizzard|Drizzle|Breeze|Dew|Weather forecast|Black ice|Sleet|Gale|Whirlwind|Wildfire|Landslide|Meteor|Asteroid|Solar system|Jupiter|Venus|Neptune|Moon landing|Constellation|Rapids|Hot spring|Oasis|Lagoon|Bay|Pine tree|Weeping willow|Birch tree|Maple leaf|Bamboo|Ivy|Fern|Lavender|Orchid|Poppy|Thistle|Heather|Snowdrift|Humidity|Weathervane',
        h: 'Monsoon|Equator|Solstice|Equinox|Gravity|Photosynthesis|Erosion|Fossil|Crater|Geyser|Fjord|Delta|Estuary|Peninsula|Archipelago|Rainforest|Tundra|Savanna|Permafrost|Black hole|Milky Way|Big Bang|Global warming|Ozone layer|Greenhouse effect|Climate change|Smog|Pollen|Hay fever|Mirage|Stalactite|Supernova|Nebula|Light year|Pluto|Orbit|Tectonic plates|Magma|Water cycle|Evaporation|Condensation|Air pressure|Jet stream|Gulf Stream|El Niño|Typhoon|Cyclone|Biodiversity|Ecosystem|Food chain|Deforestation|Acid rain|Carbon footprint|Rising sea levels|Stalagmite|Sinkhole|Quicksand|Gorge|Plateau|Atoll|Mangrove|Pollination|Evergreen|Venus flytrap|Giant sequoia|Baobab|Midnight sun|Hemisphere|Richter scale|Meteorite|Solar flare',
      },
      actions: {
        k: 'Brushing teeth|Sleeping|Eating|Laughing|Crying|Sneezing|Yawning|Jumping|Waving|Hugging|Kissing|Tickling|Painting|Drawing|Reading|Writing|Cooking|Washing up|Taking a bath|Getting dressed|Tidying up|Blowing bubbles|Building a sandcastle|Feeding the ducks|Riding a bike|Brushing hair|Whispering|Snoring|Shouting|Thumb sucking|Opening a present|Skipping|Hopping|Climbing a tree|Going on the swings|Building a snowman|Jumping in puddles|Blowing out candles|Licking an ice cream|Washing hands|Going to bed|Waking up|Putting on shoes|Tying shoelaces|Flying a kite|Picking flowers|Crawling|Rolling down a hill|Splashing|Making a wish|Pulling a face|Sticking out your tongue|Blowing your nose|Holding hands|High five|Eating spaghetti|Baking cookies|Watering the plants|Feeding the cat|Going to school|Setting the table|Making the bed|Doing homework|Colouring in|Counting sheep|Taking a nap|Doing a jigsaw|Bouncing a ball|Going down the slide|Hunting for Easter eggs|Trick or treating',
        n: 'Hoovering|Ironing|Doing the laundry|Mowing the lawn|Washing the car|Walking the dog|Grocery shopping|Taking a selfie|Sending a text|Video calling|Binge-watching|Sunbathing|Camping|Barbecuing|Moving house|Job interview|First date|Proposing|Getting married|Changing a nappy|Hitchhiking|Queueing|Sleepwalking|Daydreaming|Hiccups|Gossiping|Arguing|Apologising|Flirting|Bargaining|Packing a suitcase|Missing the bus|Oversleeping|Losing your keys|Getting lost|Stubbing your toe|Brain freeze|Paying the bill|Leaving a tip|Fixing a flat tyre|Taking out the bins|Cleaning the windows|Defrosting the freezer|Assembling flat-pack furniture|Wallpapering|Hanging out the washing|Making coffee|Ordering a takeaway|Online shopping|Returning a parcel|Running late|Forgetting someone\'s name|Taking a shower|Falling asleep on the sofa|Watching the news|Doing a crossword|Gardening|Weeding|Raking leaves|Shovelling snow|Decorating the Christmas tree|Wrapping presents|Splitting the bill|Asking for directions|Knitting|Sewing on a button|Unblocking the toilet|Spilling coffee|Dropping your phone|Forgetting your password|Snoozing the alarm|Locking yourself out|Talking to yourself|Biting your nails|Giving a speech|Raising a toast|Winking|Shaking hands|Rolling your eyes|Burning the toast',
        h: 'Procrastinating|Multitasking|Meditating|Sleep talking|Eavesdropping|Photobombing|Ghosting|Humblebragging|Doomscrolling|Name-dropping|Moonwalking|Juggling|Ballroom dancing|Breakdancing|Tightrope walking|Sword swallowing|Fire breathing|Busking|Haggling|Shoplifting|Jaywalking|Tax return|Speeding ticket|Hangover|Jet lag|Midlife crisis|Spring cleaning|Housewarming|Baby shower|Gender reveal|Stand-up comedy|Speed dating|Window shopping|Couch surfing|Backpacking|Fortune telling|Hypnotising|Lip reading|Speed reading|Card tricks|Pickpocketing|Bribing|Blackmailing|Sweet-talking|Brainstorming|Networking|Small talk|Overthinking|People-watching|Stargazing|Birdwatching|Fasting|Decluttering|Upcycling|Wild swimming|Showing off|Pulling an all-nighter|Cramming for an exam|Fishing for compliments|Telling a white lie|Playing devil\'s advocate|Jumping the queue|Sitting on the fence|Throwing a tantrum|Giving the silent treatment|Regifting|Breaking up|Surprise party|Talking behind someone\'s back|House-sitting|Downsizing',
      },
      body: {
        k: 'Nose|Ear|Eye|Mouth|Hand|Foot|Knee|Elbow|Tooth|Tongue|Hair|Belly button|Finger|Thumb|Toe|Shoulder|Neck|Chin|Cheek|Eyebrow|Eyelashes|Fingernail|Heart|Belly|Wobbly tooth|Bruise|Runny nose|Cough|Tummy ache|Freckles|Muscles|Lips|Brain|Bump on the head|Chickenpox|Eyelash|Little finger|Sneeze|Yawn|Burp|Scratch|Tickle|Tears|Medicine|Toenail|Knuckle|Palm|Fist|Bottom|Back|Eyeball|Baby tooth|Ponytail|Plait|Haircut|Bath time|Nap|Bedtime|Growing tall|Bones|Sweat|Sticking plaster|Cold|Earache|Nosebleed|Grazed knee|Hearing|Seeing|Smelling',
        n: 'Wrist|Ankle|Forehead|Lungs|Stomach|Liver|Kidney|Spine|Ribs|Skull|Hip|Heel|Armpit|Earlobe|Nostril|Eyelid|Dimple|Blood|Pulse|Sore throat|Headache|Flu|Fever|Broken arm|Sprained ankle|Sunburn|Blister|Allergy|Vaccination|Plaster cast|Prescription|X-ray|Braces|Stitches|Heartbeat|Cough syrup|Painkiller|Sling|Flu jab|Check-up|Splinter|Mosquito bite|Muscle ache|Push-up|Stretching|Healthy diet|Vitamins|Eye test|Waiting room|Dimples|Birthmark|Wrinkles|Grey hair|Bald head|Beard|Moustache|Sideburns|Tattoo|Piercing|Pimple|Dandruff|Stiff neck|Back pain|Nausea|Sea sickness|Car sickness|Heatstroke|Dehydration|Ice pack|First aid kit|Bandage|Operation|Hospital bed|Drip|Blood test|Weighing scales|Height chart|Meditation|Massage|Sauna|Power nap',
        h: 'Appendix|Tonsils|Pancreas|Bladder|Adam\'s apple|Funny bone|Achilles tendon|Collarbone|Kneecap|Wisdom tooth|Taste buds|Eardrum|Vocal cords|Windpipe|Blood pressure|Concussion|Migraine|Asthma|Diabetes|Food poisoning|Pins and needles|Cramp|Goosebumps|Whiplash|Anaesthetic|MRI scan|Inhaler|Physiotherapy|Antibiotics|Immune system|Tennis elbow|Double-jointed|Blood donor|Spleen|Kidney stone|Diaphragm|Spinal cord|Rib cage|Pelvis|Cartilage|Adrenaline|Insulin|Placebo|Keyhole surgery|Organ donor|Blood transfusion|Tinnitus|Insomnia|Metabolism|Cholesterol|Nervous system|Acupuncture|Ultrasound|DNA|Hamstring|Biceps|Triceps|Six-pack|Oesophagus|Gall bladder|Thyroid|Retina|Pupil|Sinuses|Hormones|Endorphins|Gut bacteria|Reflex|Muscle memory|Left-handed|Colour blindness|Short-sighted|Hypochondriac|Second opinion|Side effects|Generic medicine|Intensive care|Quarantine|Pandemic|Herd immunity|Life expectancy|Body mass index|Calorie|Protein shake|Intermittent fasting|Sleep apnoea|Restless legs|Lactose intolerance',
      },
      clothes: {
        k: 'T-shirt|Jumper|Trousers|Shorts|Skirt|Dress|Coat|Raincoat|Boots|Trainers|Slippers|Sandals|Flip-flops|Swimsuit|Swimming trunks|Dressing gown|Underpants|Mittens|Woolly hat|Baseball cap|Bow tie|Belt|Tie|Hoodie|Tights|Onesie|Fancy dress|Tutu|Necklace|Bracelet|Hair clip|Zip|Pocket|Cape|Jacket|Cap|Button|Shoelaces|Pants|Vest|Costume|Hood|Earmuffs|Ring|Wellington boots|Rain hat|Swimming cap|Goggles|Ballet shoes|Football shirt|School uniform|Party dress|Princess dress|Superhero cape|Wig|Fairy wings|Pirate hat|Fancy dress box|Odd socks|Slipper socks|Bobble hat|Hair bow|Velcro|Snow suit|Babygrow|Laces|Hanger|Shoe box|Lost property|Back to front|Too big|Muddy boots|Name tag',
        n: 'Jeans|Suit|Blazer|Cardigan|Waistcoat|Leggings|Polo shirt|Blouse|Bikini|Wedding dress|Ball gown|Tracksuit|Puffer jacket|Leather jacket|Denim jacket|Fleece|Turtleneck|Crop top|Dungarees|High heels|Loafers|Earrings|Wristwatch|Beanie|Bucket hat|Sun hat|Bandana|Headband|Scrunchie|Christmas jumper|Apron|Wetsuit|Clogs|Socks and sandals|Ankle boots|Watch|Sunhat|Overalls|Uniform|Pyjama party|Vintage|Second-hand shop|Fitting room|Coat hanger|Iron|Sewing machine|Fashion show|Designer|Sale|Price tag|Little black dress|Pencil skirt|Maxi dress|Tank top|Sweatpants|Joggers|Chinos|Cargo pants|Bomber jacket|Raincoat hood|Snow boots|Ballet flats|Wedges|Brogues|Sunglasses case|Tote bag|Clutch bag|Hair tie|Ripped jeans|Matching outfit|Dress-down Friday|Ugly Christmas jumper|Outfit of the day|Shopping spree|Personal shopper|Size label|Shoe size|Stain|Lint roller|Moth holes',
        h: 'Tuxedo|Kilt|Kimono|Sari|Poncho|Sombrero|Beret|Top hat|Bowler hat|Fedora|Cowboy hat|Corset|Monocle|Cufflinks|Brooch|Tiara|Veil|Stilettos|Espadrilles|Moccasins|Cravat|Trench coat|Duffel coat|Bell-bottoms|Lederhosen|Toga|Balaclava|Shoulder pads|Platform shoes|Corduroy|Tartan|Polka dots|Sequins|Catwalk|Hand-me-downs|Crinoline|Suspenders|Parka|Culottes|Jumpsuit|Haute couture|Seamstress|Embroidery|Velvet|Denim|Linen|Cashmere|Polyester|Dress code|Fast fashion|Capsule wardrobe|Hand-me-down|Dry cleaner|Ascot|Bolero|Shawl|Pashmina|Sarong|Dirndl|Burqa|Hijab|Turban|Fez|Panama hat|Deerstalker|Plimsolls|Winklepickers|Mules|Gaiters|Spats|Garter|Petticoat|Bustle|Ruff|Doublet|Mini skirt|Power suit|Athleisure|Sweatshop|Thread count|Pleats|Hemline|Lapel',
      },
      vehicles: {
        k: 'Car|Bus|Train|Aeroplane|Helicopter|Boat|Ship|Tractor|Fire engine|Police car|Ambulance|Taxi|Motorbike|Lorry|Digger|Bin lorry|Tricycle|Sailing boat|Rowing boat|Racing car|Tram|Double-decker bus|School bus|Horse and cart|Balance bike|Go-kart|Cement mixer|Seat belt|Steering wheel|Wheel|Dump truck|Tow truck|Bike|Plane|Hot-air balloon|Canoe|Bulldozer|Crane|Rubber dinghy|Garbage truck|Horn|Seat|Bike bell|Stabilisers|Train ticket|Petrol|Flat tyre|Puddle splash|Race car|Recycling lorry|Milk float|Postman\'s van|Ice-cream bike|Pedal car|Scooter helmet|Speedometer|Honk|Beep beep|Choo choo|Driver',
        n: 'Ferry|Cruise ship|Yacht|Speedboat|Jet ski|Cable car|Ski lift|Gondola|Metro|Camper van|Limousine|Convertible|Electric car|Mobility scooter|Moped|Tandem|Unicycle|Segway|Glider|Private jet|Fighter jet|High-speed train|Roundabout|Traffic jam|Speed bump|Driving test|Learner driver|Cycle lane|Rush hour|Roadworks|Handbrake|Gear stick|Rear-view mirror|Car horn|Charging point|Parking ticket|Driving lesson|Driving licence|Spare tyre|Lift|Underground|Night train|Delay|Car sharing|E-scooter|Rickshaw|Windscreen wipers|Headlights|Indicator|Dashboard|Glovebox|Boot|Bonnet|Exhaust|Engine|Air bag|Parking sensor|Reversing|Parallel parking|L-plates|Carpool|Park and ride|Commuting|Season ticket|Platform|Timetable|Departure board|Lost luggage|Window seat|Aisle seat|Legroom|In-flight meal|Overbooked|Cancelled train|Rail replacement bus|Moving walkway|Pedalo',
        h: 'Hovercraft|Airship|Tuk-tuk|Narrowboat|Catamaran|Tugboat|Container ship|Oil tanker|Aircraft carrier|Lifeboat|Icebreaker|Space shuttle|Moon buggy|Quad bike|Snowmobile|Penny-farthing|Stagecoach|Chariot|Funicular|Concorde|Black cab|Army tank|Monster truck|Hearse|Forklift|Steamroller|Paddle steamer|Hard shoulder|Level crossing|Black box|Autopilot|Cruise control|Blind spot|Toll booth|Zeppelin|Hydrofoil|Maglev train|Monorail|Paraglider|Seaplane|Jumbo jet|Bullet train|Hybrid car|Signal box|Air traffic control|Turbulence|Cockpit|Toll road|Breakdown truck|Hand brake|Gearbox|Diesel|Clutch|Accelerator|Rev counter|Cylinder|Spark plug|Radiator grille|Catalytic converter|Turbocharger|Four-wheel drive|Stealth bomber|Lunar rover|Mars rover|Rocket launch|Re-entry|Sonic boom|Speed of sound|Runway|Control tower|Hangar|Jet engine|Propeller|Rudder|Port and starboard|Knots|Cargo hold|Shipping container|Freight train|Sleeper carriage|Dining car|Points failure|Leaves on the line|Congestion charge|Emissions zone|MOT|Road rage',
      },
      home: {
        k: 'Sofa|Shower|Lamp|Front door|Stairs|Dining table|Oven|Cupboard|Back garden|Carpet|Curtains|Soap|Dustbin|Letterbox|Wardrobe|Duvet|Bookshelf|Cushion|Tap|Toy box|Nightlight|Plant pot|Bath toys|Bubble bath|Step stool|Coat hook|Front garden|Swing set|Garden gate|Fence|Sink|Dustpan|Bin|Roof|Chimney|Back door|Key hole|Bathroom mat|Rubber duck|Potty|Night-night|Teddy|Bedtime story|Bunk|High chair|Playpen|Fridge magnet|Biscuit tin|Tidy up|Den|Pillow fort|Hamster cage|Dog basket|Cat flap|Fish tank|Flower bed|Watering can|Garden gnome|Bird table|Welcome mat',
        n: 'Hoover bag|Laundry basket|Washing line|Chest of drawers|Bedside table|Coat rack|Doormat|Hallway|Landing|Loft ladder|Fireplace|Extractor fan|Mop and bucket|Chopping board|Spice rack|Cutlery drawer|Recycling bin|Patio|Garden hose|Key hook|Shoe rack|Bath mat|Shower curtain|Toilet roll|Fitted sheet|Spare room|Utility room|Laundry rack|Extension cable|Plug socket|Doorknob|Spare key|Loft|Basement|Driveway|Removal van|Cardboard boxes|Wallpaper|Toolbox|Drill|Screwdriver|Flat-pack furniture|Recliner|Neighbours|Junk drawer|Oven gloves|Ice maker|Freezer|Wine rack|Coffee table|Bookcase|Footstool|Armchair|Rocking chair|Beanbag|Photo frame|Wall clock|Houseplant|Doorstop|Letter opener|Sofa bed|Guest room|Home office|Medicine cabinet|Hot tub',
        h: 'Boiler|Thermostat|Water meter|Double glazing|Skirting board|Loft insulation|Damp patch|Grout|U-bend|Plunger|Draught excluder|Lampshade|Dimmer switch|Window sill|Conservatory|Walk-in wardrobe|En suite|Bay window|Gutter|Drainpipe|Banister|Underfloor heating|Airing cupboard|Pantry|Larder|Sash window|Skylight|Ottoman|Futon|Chaise longue|Kitchen island|Range hood|Wallpaper paste|Mortgage|Landlord|Tenant|Rent|Deposit|Viewing|Floor plan|Extension|Renovation|Insulation|Solar panels|Heat pump|Damp|Mould|Leaking tap|Interior design|Feng shui|Minimalism|Open-plan kitchen|Granny flat|Semi-detached house|Terraced house|Bungalow|Penthouse|Tiny house|Smart home|Doorbell camera|Burglar alarm|Home insurance|Council tax|Housekeeping|Dado rail|Cornice|Dormer|Gable|Porch|Veranda|Pergola|Gazebo|Rockery|Water feature|Compost heap|Water butt|Septic tank|Stopcock|Meter reading|Energy bill|Standby mode|Feature wall|Statement piece|Chesterfield|Four-poster bed|Chandelier|Dumbwaiter|Laundry chute|Panic room|Wine cellar|Home cinema|Man cave|She shed|Self-build|Listed building|Planning permission',
      },
      holidays: {
        k: 'Candles|Presents|Halloween|Pumpkin lantern|Trick or treat|Balloons|Stocking|Sleigh|Campfire|Beach holiday|Bucket and spade|Party games|Piñata|Tooth under the pillow|Birthday card|Sparkler|Marshmallows|Summer holiday|Holiday photos|Costume party|Christmas morning|Easter basket|Birthday party|Holiday camp|Holiday cottage|Roasting marshmallows|Party bag|Christmas carols|Christmas lights|Birthday|Christmas|Santa|Easter|Egg hunt|New Year|Party|Face paint|Goody bag|Holiday|Beach towel|Valentine|Bunting|Wrapping a present|Sleepover|Magic show|Balloon animal|Ice cream cake|Jelly and ice cream|Elf on the shelf|Chocolate egg|Bunny ears|Dressing up|Spooky costume|Lantern|Crabbing|Paddling|Day trip|Roller coaster|Holiday club|School holidays|Snow day|Summer camp|Tooth fairy visit',
        n: 'New Year\'s Eve|Valentine\'s Day|Mother\'s Day|Father\'s Day|Bonfire Night|Pancake Day|Boxing Day|Christmas cracker|Mistletoe|Tinsel|Fairy lights|Nativity play|Carol singing|Wedding anniversary|Hen party|Stag do|Check-in desk|Hand luggage|Duty free|Passport control|Travel adapter|Airbed|Road trip|Hotel room|Room service|All-inclusive|Souvenir|Postcard|Travel insurance|Wedding|Bride|Groom|Bridesmaid|Honeymoon|Anniversary|Champagne|Confetti|Invitation|Guest list|Barbecue|Carnival|Parade|Street party|Christmas dinner|Sunscreen|Holiday romance|New Year\'s resolution|Midnight kiss|Auld Lang Syne|Bucks fizz|Party popper|Cake topper|Photo booth|Selfie wall|Plus one|Seating plan|First dance|Bouquet toss|Wedding cake|Ring bearer|Vows|Reception|Gift registry|Thank-you card|Leaving do|Office party|Christmas market|Mulled wine|Pantomime|Stuffing|Brussels sprouts|Easter bonnet|Apple bobbing|Hotel breakfast|Sun lounger|Pool party|Late check-out',
        h: 'Hanukkah|Diwali|Eid|Chinese New Year|Thanksgiving|Midsummer|Oktoberfest|Mardi Gras|Day of the Dead|St Patrick\'s Day|Burns Night|Hogmanay|Shrove Tuesday|Ash Wednesday|Good Friday|Whitsun|Epiphany|Twelfth Night|Yule log|Secret Santa|White elephant gift|Layover|Stopover|Baggage reclaim|Departure lounge|Security check|Customs|Visa|Travel itinerary|Package holiday|Glamping|Interrail|Gap year|Ramadan|April Fools\' Day|Harvest festival|Pentecost|Lent|Bar mitzvah|Christening|Retirement party|Wake|Masquerade ball|Gala|Banquet|Speech|Best man|Interrailing|Staycation|City break|Timeshare|Cruise|Safari|Pilgrimage|Bucket list|Candlemas|Maundy Thursday|Ascension Day|All Saints\' Day|Advent wreath|Wassailing|Morris dancing|Maypole|May Day|Notting Hill Carnival|Holi|Songkran|Lunar New Year|Rosh Hashanah|Yom Kippur|Passover|Kwanzaa|Juneteenth|Cinco de Mayo|Bastille Day|Golden wedding|Silver jubilee|Coming-of-age|Quinceañera|Sweet sixteen|Debutante ball|Prom|Graduation|Freshers\' week|Housewarming gift|Gift etiquette|Re-gifting|Overtourism',
      },
      fantasy: {
        k: 'Witch|Wizard|Fairy|Mermaid|Giant|Troll|Elf|Goblin|Prince|Flying carpet|Genie|Magic lamp|Glass slipper|Poisoned apple|Beanstalk|Golden egg|Crystal ball|Broomstick|Cauldron|Spell book|Witch\'s hat|Three wishes|Frog prince|Three little pigs|Magic beans|Pixie dust|Wishing well|Magic mirror|Goose that lays golden eggs|Pea under the mattress|Monster|Treasure|Magic carpet|Flying broom|Spell|Pumpkin coach|Talking cat|Pixie|Magic hat|Rabbit in a hat|Fairy dust|Wings|Talking animals|Toy soldier|Enchanted castle|Ice palace|Snow queen|Sea witch|Little mermaid|Three bears|Ugly duckling|Little match girl|Tin soldier|Gingerbread boy|Elves and the shoemaker|Pied Piper|Fairy ring|Toadstool|Magic forest|Rainbow bridge|Dragon egg|Baby dragon|Friendly ghost|Haunted castle|Witch\'s cat|Magic word|Abracadabra|Once upon a time',
        n: 'Phoenix|Pegasus|Centaur|Minotaur|Cyclops|Griffin|Kraken|Werewolf|Vampire|Zombie|Mummy|Ogre|Dwarf|Gnome|Leprechaun|Pot of gold|Sea serpent|Loch Ness Monster|Bigfoot|Yeti|Sphinx|Medusa|Zeus|Poseidon|Odin|Excalibur|Merlin|Camelot|Holy Grail|Magic potion|Invisibility cloak|Seven-league boots|Sea monster|Curse|Potion|Time machine|Enchanted forest|Sleeping spell|Evil stepmother|Wicked witch|Talking tree|Shapeshifter|Superpower|Teleport|Portal|Prophecy|Quest|Hero|Villain|Sidekick|Secret passage|Hidden door|Magic school|Spellbook|Fortune teller|Happily ever after|Bluebeard|The Emperor\'s New Clothes|The Princess and the Pea|Thumbelina|Jack and the Beanstalk|Ali Baba|Sinbad|Arabian Nights|Moral of the story|Golden goose|Magic porridge pot|Wishing star|Fairy tale castle|Tower prison|Dragon slayer|Damsel in distress|Knight in shining armour|Magic sword|Shield of invisibility|Crystal cave|Floating island|Underwater kingdom|Cloud kingdom|Ice dragon|Spell caster|Love potion|Frog spell|True love\'s kiss',
        h: 'Pandora\'s box|Achilles heel|Mount Olympus|Hades|Athena|Apollo|Aphrodite|Ares|Hermes|Artemis|Loki|Valhalla|Valkyrie|Mjolnir|Odysseus|Icarus|Prometheus|Narcissus|King Midas|Golden Fleece|Labyrinth|Siren|Banshee|Basilisk|Hydra|Chimera|Cerberus|Harpy|Nymph|Satyr|Changeling|Doppelganger|Elixir of life|Philosopher\'s stone|Alchemist|Sorcerer|Necromancer|Avalon|Olympus|Doppelgänger|Golem|Kelpie|Familiar|Rune|Amulet|Talisman|Oracle|Parallel universe|Dystopia|Utopia|Folklore|Fable|Achilles|Trojan horse|Pan|Fates|Underworld|Elysium|El Dorado|Shangri-La|Lost city|Dark lord|Chosen one|Prophecy fulfilled|Sword in the stone|Round Table|Lady of the Lake|Morgan le Fay|Baba Yaga|Firebird|Djinn|Kitsune|Thunderbird|Will-o\'-the-wisp|Wendigo|Selkie|Faerie court',
      },
      tech: {
        k: 'Computer|Mobile phone|Games console|Camera|Video call|Selfie|Internet|Email|YouTube|Minecraft|Roblox|Loudspeaker|Computer screen|Touchscreen|App|Download|Photo|Joystick|Game controller|Bluetooth speaker|Video game|Robot vacuum|Digital clock|Online game|Video chat|Remote control car|Torch app|Photo filter|GIF|Smart TV|E-book|Text message|Phone case|Screen time|Game console|Cable|Plug|Screen|Swipe|Volume|Like|Sticker|Game over|Level up|High score|Loading|Charging cable|Earphones|Screen saver|Icon|Folder|Delete|Save|Print|Scan|Mouse pad|Keyboard key|Space bar|Caps lock|Smiley|Thumbs up|Cartoon app|Drawing tablet|Remote car|Toy robot|Talking toy|Coding|Typing|Gaming headset|Kids\' tablet|Game cartridge|Handheld console|Batteries|Low battery|No signal|Volume button|Home button|Lock screen|Video|Emoji face',
        n: 'Smartphone|Social media|Search engine|Website|Browser|Password manager|Cloud storage|Streaming|Contactless payment|Smart speaker|Voice assistant|E-reader|Webcam|Router|Software update|Group chat|Voice message|Virus|Vlog|Like button|Follower|Notification|Airplane mode|Dark mode|GPS|Sat nav|Fitness tracker|3D printer|Electric scooter|Self-driving car|Selfie mode|Wireless earbuds|Smart doorbell|Online banking|Livestream|Memory card|Update|Reboot|Pop-up|Cookies|Username|Profile picture|Followers|Unfollow|Trending|Going viral|Gaming chair|Esports|Copy and paste|Undo|App store|In-app purchase|Subscription|Free trial|Ad blocker|Online shopping cart|Delivery tracking|Online review|Five stars|Comment section|Direct message|Seen|Typing…|Read receipts|Last seen|Status update|Stories|Filter|Face swap|Photo editing|Cloud backup|Sync|Offline|Data bundle|Roaming|Hotspot|Dongle|Smart plug|Smart lights|Video doorbell|Baby monitor|Dashcam|Action camera|Selfie light|Ring light|Green screen|Streaming service|Spoiler alert|Pause',
        h: 'Blockchain|Cryptocurrency|Phishing|Two-factor authentication|Firewall|VPN|Encryption|Captcha|Bandwidth|Broadband|Fibre optic|5G|Internet of Things|Operating system|Open source|Programming|Bug|Beta version|Pixel|Resolution|Megabyte|Gigabyte|Processor|Motherboard|Hard drive|Cloud computing|Data centre|Server|Domain name|URL|Meme|Viral video|Clickbait|Deepfake|Chatbot|Machine learning|Augmented reality|Metaverse|Quantum computer|Supercomputer|Malware|Ransomware|Virus scanner|Backup|Cyber attack|Debugging|Source code|Bluetooth|IP address|Search engine optimisation|Big data|Privacy settings|Terms and conditions|Patch|Microchip|Semiconductor|Silicon chip|Lithium battery|Touch ID|Face recognition|Encryption key|End-to-end encryption|Zero-day|Botnet|Denial of service|Social engineering|Identity theft|Password leak|Dark web|Cryptocurrency wallet|Bitcoin mining|NFT|Smart contract|API|Database|Spreadsheet formula|Programming language|Open-source software|Version control|Bug bounty|Hackathon|Start-up|Unicorn company|Venture capital|Tech giant|Moore\'s law|Turing test|Neural network|Large language model|Prompt|Hallucination|Robotics|Exoskeleton|3D printing|Nanotechnology|Fibre optic cable|Undersea cable|E-waste',
      },
      history: {
        k: 'Dinosaurs|Cavemen|Castle walls|Knights in armour|Pirates|Vikings|Egyptian pyramids|Romans|Stone Age|Steam train|Fire|Telephone box|Treasure map|Sword and shield|Crown jewels|Cave painting|First aeroplane|Old coins|Spinning wheel|Candle lantern|Quill pen|Messenger pigeon|Roman soldier|Drawbridge|Moat|Egyptian pharaoh|Woolly mammoth|Steam boat|Viking ship|Pyramid|Caveman|Sword|Shield|Armour|Throne|Old map|Sailing ship|Horse and carriage|Candlelight|Ink pot|Scroll|Tower|Dungeon|Bow and arrow|Castle kitchen|Feast|Banquet hall|Messenger|Carrier pigeon|Horse rider|Bow maker|Farmer\'s cart|Water well|Old bridge|Ruins|Statue|Monument|Old coin|Old photo|Grandma\'s toys|Hoop and stick|Chalkboard|Slate|Ink well|Oil lamp|Candlestick|Spyglass|Galleon|Shipwreck|Message in a bottle',
        n: 'Ancient Egypt|Ancient Greece|Roman Empire|Middle Ages|Renaissance|Industrial Revolution|Iron Age|Bronze Age|Hieroglyphs|Magna Carta|Great Fire of London|Gold rush|Silk Road|Wild West|Telegraph|Model T Ford|Space race|Sputnik|Apollo 11|Crusades|Black Death|Gutenberg|Viking longship|Anglo-Saxons|Tudors|Victorians|Stuarts|Normans|Celts|Mayflower|Roman roads|Pilgrim Fathers|Ancient Rome|Cowboys|Maya|Samurai|Ninja|Pharaoh|Emperor|Columbus|First World War|Second World War|Telephone|First car|Black-and-white photo|Silent film|Castle siege|Plague|Royal family|Revolution|Independence|Treaty|Time capsule|Stone circle|Burial mound|Roman road|Aqueduct|Amphitheatre|Legionnaire|Senate|Democracy|Philosopher|Monk|Monastery|Cathedral|Jousting|Coat of arms|Banner|Squire|Lord of the manor|Peasant|Serf|Witch hunt|Explorer ship|Spice trade|Trading post|Telegram|Steam ship|Biplane|Air raid|Bomb shelter|Ration book|Evacuee|Victory parade|Hippies|Disco era|Millennium bug',
        h: 'Battle of Hastings|Bayeux Tapestry|Domesday Book|Spanish Armada|Elizabeth I|Shakespeare\'s Globe|Hundred Years\' War|Wars of the Roses|French Revolution|American Revolution|Declaration of Independence|Suffragettes|Cold War|Iron Curtain|Rosetta Stone|Terracotta Army|Mayan calendar|Aztecs|Incas|Ottoman Empire|Byzantine Empire|Feudalism|Reformation|Enlightenment|Penicillin|Emmeline Pankhurst|Gandhi|Ivan the Terrible|Spinning Jenny|Elizabeth Fry|Norman Conquest|Spanish Inquisition|Napoleonic Wars|Battle of Waterloo|Victorian era|British Empire|Slave trade|Abolition|Great Depression|Wall Street Crash|D-Day|Holocaust|Marshall Plan|Cuban Missile Crisis|Apartheid|Fall of the Berlin Wall|Mongol Empire|Colonialism|Armistice|Dynasty|Archaeology|Mesopotamia|Babylon|Hammurabi|Sumerians|Phoenicians|Carthage|Hannibal|Spartans|Battle of Thermopylae|Pax Romana|Fall of Rome|Holy Roman Empire|Hanseatic League|Medici|Martin Luther|Thirty Years\' War|Peace of Westphalia|Glorious Revolution|Boston Tea Party|American Civil War|Meiji Restoration|Russian Revolution|Treaty of Versailles|League of Nations|Weimar Republic|Spanish Civil War|Manhattan Project|Hiroshima|United Nations|Korean War|Vietnam War|Prague Spring|Tiananmen Square',
      },
    },
    nl: {
      people: {
        k: 'Sinterklaas|De Kerstman|Pippi Langkous|Nijntje|Dikkie Dik|Kabouter Plop|Pinkeltje|Jip en Janneke|Woezel en Pip|Bumba|Samson en Gert|K3|Spider-Man|Batman|Assepoester|Sneeuwwitje|Roodkapje|Pinokkio|Mickey Mouse|Elsa|Super Mario|Pikachu|SpongeBob|De Paashaas|De tandenfee|Bassie en Adriaan|Doornroosje|Repelsteeltje|Hans en Grietje|Dribbel|Paulus de boskabouter|Bert en Ernie|Peppa Big|Bob de Bouwer|Dora|Olaf|Simba|Woody|Buzz Lightyear|Donald Duck|Minnie Mouse|Ariël|De Grinch|Shrek|Paddington|Rapunzel|Rupsje Nooitgenoeg|Mega Mindy|Piet Piraat|Smurfin|Kapitein Haak|Peter Pan|Tarzan|Juf Ank|Hulk|Iron Man|Sonic|Tinkerbel|Klein Duimpje|Wickie de Viking|Barbapapa|Maya de Bij|Heidi|Calimero|Meneer de Uil|Jan Klaassen|Amerigo|Prinses Peach|Luigi|Bowser|Yoshi|Pac-Man|Elmo|Koekiemonster|Pino|Tommie|Kermit de Kikker|Miss Piggy|Garfield|Snoopy|Bugs Bunny|Goofy|Bliksem McQueen|Rudolf het rendier|De Gelaarsde Kat|De grote boze wolf|De drie biggetjes|De goede fee|Gru|Asterix|Obelix|Mowgli|Baloe|Teigetje|Iejoor|Alice in Wonderland|Fred Flintstone|Lucky Luke|Grote Smurf',
        n: 'Koning Willem-Alexander|Koningin Máxima|Prinses Amalia|Johan Cruijff|Max Verstappen|Virgil van Dijk|Arjen Robben|Sven Kramer|Femke Bol|Sifan Hassan|André Hazes|Guus Meeuwis|Frans Bauer|Anouk|Linda de Mol|Chantal Janzen|Paul de Leeuw|Jochem Myjer|Najib Amhali|Duncan Laurence|Armin van Buuren|Tiësto|Martin Garrix|Vincent van Gogh|Rembrandt|Anne Frank|Eddy Merckx|Kim Clijsters|Stromae|Kevin De Bruyne|Kuifje|Suske en Wiske|Jommeke|Albert Einstein|Mona Lisa|Michael Jackson|Taylor Swift|Lionel Messi|Napoleon|Cleopatra|Mark Rutte|Geert Wilders|Prinses Beatrix|Marco Borsato|Ali B|Davina Michelle|Snelle|Roxy Dekker|Within Temptation|Hardwell|Afrojack|Lieke Martens|Vivianne Miedema|Dafne Schippers|Ireen Wüst|Mathieu van der Poel|Wout van Aert|Remco Evenepoel|Humberto Tan|Matthijs van Nieuwkerk|Eva Jinek|Arjen Lubach|Tim Hofman|Enzo Knol|Gordon|Gerard Joling|Hans Teeuwen|Freek de Jonge|Barack Obama|Elon Musk|Beyoncé|Cristiano Ronaldo|Elvis Presley|Sherlock Holmes|James Bond|Darth Vader|Dracula|Frankenstein|Prinses Diana|Carice van Houten|Rutger Hauer|Paul Verhoeven|Doutzen Kroes|Wesley Sneijder|Robin van Persie|Ruud Gullit|Dennis Bergkamp|Edwin van der Sar|Frenkie de Jong|Memphis Depay|Louis van Gaal|Ronald Koeman|Pieter van den Hoogenband|Ranomi Kromowidjojo|Johnny de Mol|Ruben Nicolai|Wendy van Dijk|Yvon Jaspers|Rob Kemps|Philip Freriks|André van Duin|Lil Kleine|Ronnie Flex|Glennis Grace|Trijntje Oosterhuis|Ilse DeLange|Jan Smit|Acda en De Munnik|Clouseau|Helmut Lotti|Dana Winner|Lost Frequencies|Jean-Claude Van Damme|Romelu Lukaku|Eden Hazard|Thibaut Courtois|Tom Boonen|Nafi Thiam|Koning Filip',
        h: 'Michiel de Ruyter|Willem van Oranje|Erasmus|Piet Mondriaan|M.C. Escher|Johannes Vermeer|Jeroen Bosch|Christiaan Huygens|Antoni van Leeuwenhoek|Annie M.G. Schmidt|Dick Bruna|Toon Hermans|Herman Finkers|Youp van \'t Hek|Willeke Alberti|Ramses Shaffy|Doe Maar|Golden Earring|Snollebollekes|Joost Klein|Fanny Blankers-Koen|Epke Zonderland|Joop Zoetemelk|Urbanus|Jacques Brel|Pieter Bruegel|Adolphe Sax|Mata Hari|Hans Brinker|Abel Tasman|Johan de Witt|Hugo de Groot|Spinoza|Multatuli|Thorbecke|Aletta Jacobs|Karel de Grote|Jan Pieterszoon Coen|Piet Hein|Willem Barentsz|Lodewijk Napoleon|Hendrik Lorentz|Cornelis Lely|Jan Steen|Frans Hals|Karel Appel|Harry Mulisch|Godfried Bomans|Gerard Reve|Wim Sonneveld|Rinus Michels|Marco van Basten|Marie Curie|Charles Darwin|Nikola Tesla|Frida Kahlo|Galileo|Michelangelo|Gandhi|Alexander de Grote|Robinson Crusoë|Karel V|Filips II|Floris V|Hertog van Alva|Prins Maurits|Koningin Wilhelmina|Koningin Juliana|Prins Bernhard|Prins Claus|Erik Hazelhoff Roelfzema|Hannie Schaft|Corrie ten Boom|Anton Geesink|Willem Drees|Dik Trom|Ot en Sien|Tom Poes|Olivier B. Bommel|Kapitein Haddock|Baron van Münchhausen|Tijl Uilenspiegel|Reynaert de Vos|Peter Stuyvesant|Rubens|Jan van Eyck|René Magritte|Hergé|Pater Damiaan|Ambiorix|Gerard Mercator|Joost van den Vondel|Hendrik Conscience|Thea Beckman|Jan Wolkers|Herman van Veen|Boudewijn de Groot|Rob de Nijs|Johnny Jordaan|Thomas Edison|Johannes Gutenberg',
      },
      places: {
        k: 'Strand|Dierentuin|School|Speeltuin|Boerderij|Kasteel|Ziekenhuis|Supermarkt|Zwembad|Vliegveld|Bos|Oerwoud|Woestijn|Noordpool|Maan|Bibliotheek|Bakkerij|Bioscoop|Circus|Brandweerkazerne|Park|Eiland|Berg|Badkamer|Keuken|Tuin|Treinstation|Kermis|Efteling|Speelgoedwinkel|Slaapkamer|Garage|Zolder|Kelder|Boomhut|Iglo|Zandbak|Aquarium|Dierenwinkel|IJscokar|Bushalte|Piratenschip|Spookhuis|Huisarts|Postkantoor|Wasstraat|Springkussen|Ruimteschip|Zee|Rivier|Grot|Waterval|Woonkamer|Kinderboerderij|Snoepwinkel|Vuurtoren|Schoolplein|Theater|Klaslokaal|Gymzaal|Voetbalveld|IJsbaan|Skatepark|Ballenbak|Crèche|Heuvel|Duinen|Paleis|Schuur|Kippenhok|Hondenhok|Vogelnest|Tuinhuisje|Kas|Eetkamer|Pierenbadje|Onbewoond eiland|Ruimtestation|Pier|Dorp|Markt|Boekwinkel|Slagerij|Zebrapad|Trampolinepark|Skipiste|Snoephuisje|Fort|Caravan|Woonboot|Balkon|Tunnel|Brug|Doolhof|Pannenkoekenhuis|IJssalon|Manege|Patatkraam',
        n: 'Amsterdam|Rotterdam|Den Haag|Utrecht|Maastricht|Groningen|Texel|Ameland|Schiermonnikoog|Zandvoort|Scheveningen|Volendam|Giethoorn|Kinderdijk|Keukenhof|Waddenzee|Veluwe|Afsluitdijk|Schiphol|De Dam|Madurodam|Ahoy|Johan Cruijff ArenA|Brussel|Antwerpen|Brugge|Gent|Parijs|Londen|Rome|Venetië|New York|Egypte|Australië|Japan|Ardennen|Oostenrijk|Gardameer|Camping|Tankstation|Eindhoven|Haarlem|Leiden|Delft|Zwolle|Arnhem|Nijmegen|Den Bosch|Breda|Tilburg|Leeuwarden|Middelburg|Urk|Marken|Valkenburg|Terschelling|Vlieland|Berlijn|Barcelona|Madrid|Lissabon|Praag|Wenen|Kopenhagen|Noorwegen|Zweden|Griekenland|Turkije|Spanje|Italië|Frankrijk|Duitsland|Engeland|Schotland|Zwitserland|Curaçao|Suriname|Hotel|Restaurant|Apotheek|Politiebureau|Bowlingbaan|Pretpark|Haven|Snelweg|Winkelcentrum|Universiteit|Kroeg|Snackbar|Eiffeltoren|Vrijheidsbeeld|Big Ben|Piramides|Niagarawatervallen|Alkmaar|Zaandam|Amersfoort|Apeldoorn|Enschede|Deventer|Dordrecht|Lelystad|Almere|Venlo|Vlissingen|Den Helder|Noordwijk|Domburg|Leuven|Mechelen|Oostende|Knokke|Hasselt|Drenthe|Friesland|Zeeland|Limburg|Brabant|Twente|Vlaanderen|Wallonië|Kreta|Mallorca|Tenerife|Gran Canaria|Toscane|Thailand|Marokko|Kroatië',
        h: 'Binnenhof|Rijksmuseum|Anne Frank Huis|Erasmusbrug|Euromast|Paleis het Loo|Zaanse Schans|Deltawerken|Markthal|Vaalserberg|Biesbosch|Hoge Veluwe|Domtoren|Pieterburen|Walibi|Duinrell|Atomium|Manneken Pis|Machu Picchu|Stonehenge|Colosseum|Taj Mahal|Toren van Pisa|Chinese Muur|Bermudadriehoek|Mount Everest|Grand Canyon|Pompeii|Vaticaanstad|Dode Zee|Oostvaardersplassen|Oosterschelde|Kröller-Müller Museum|Van Gogh Museum|Concertgebouw|Mauritshuis|Ridderzaal|Paleis op de Dam|Martinitoren|Kubuswoningen|Beemster|Flevoland|Noordoostpolder|Kaap de Goede Hoop|Petra|Angkor Wat|Paaseiland|Victoriawatervallen|Fuji|Versailles|Akropolis|Sagrada Família|Louvre|Notre-Dame|Witte Huis|Panamakanaal|Suezkanaal|Groot Barrièrerif|Tsjernobyl|Mont Blanc|Bora Bora|Kilimanjaro|Alcatraz|Dubai|Siberië|Stedelijk Museum|NEMO Science Museum|Artis|Blijdorp|Burgers\' Zoo|Beekse Bergen|Apenheul|Slagharen|Toverland|Maeslantkering|IJsselmeer|Sint-Pietersberg|Drielandenpunt|De Wallen|Vondelpark|Kalverstraat|Leidseplein|Albert Cuypmarkt|Westerkerk|Magere Brug|Vredespaleis|Depot Boijmans|Grote Markt van Brussel|Belfort van Brugge|Gravensteen|Plopsaland|Bobbejaanland|Grotten van Han|Menenpoort|Waterloo|Christus de Verlosser|Tafelberg|Matterhorn|Burj Khalifa|Verboden Stad|Rode Plein|Berlijnse Muur|Brandenburger Tor|Arc de Triomphe|Champs-Élysées',
      },
      things: {
        k: 'Paraplu|Fiets|Ballon|Tandenborstel|Kussen|Schaar|Klok|Knuffel|Krijtje|Vlieger|Zandkasteel|Sneeuwpop|Regenboog|Bril|Rugzak|Ladder|Kaars|Spiegel|Sleutel|Telefoon|Televisie|Kroon|Trampoline|Zonnebril|Sokken|Pyjama|Glijbaan|Raket|Schatkist|Toverstaf|Klompen|Lepel|Vork|Beker|Emmer|Schep|Schoen|Hoed|Handschoenen|Sjaal|Boek|Potlood|Gum|Puzzel|Pop|Bal|Fluitje|Bed|Stoel|Tafel|Deur|Raam|Schommel|Robot|Treinbaan|Broodtrommel|Wc|Bad|Regenlaarzen|Zaklamp|Speen|Penseel|Lijmstift|Liniaal|Etui|Puntenslijper|Stift|Kleurboek|Stickers|Knikkers|Jojo|Tol|Springtouw|Hoepel|Waterpistool|Blokken|Klei|Hobbelpaard|Poppenhuis|Speelgoedauto|Handpop|Masker|Feesthoed|Cadeautje|Inpakpapier|Adventskalender|Slee|Rolschaatsen|Helm|Zwembandjes|Strandbal|Zonnebrandcrème|Luier|Slabbetje|Kinderstoel|Stapelbed|Deken|Haarborstel|Handdoek|Bord|Rietje',
        n: 'Magnetron|Stofzuiger|Laptop|Koptelefoon|Afstandsbediening|Föhn|Koffer|Paspoort|Portemonnee|Rekenmachine|Vaatwasser|Wasmachine|Koelkast|Grasmaaier|Kruiwagen|Tent|Slaapzak|Hangmat|Vuurwerk|Sneeuwbol|Oplader|Batterij|Gloeilamp|Thermometer|Kompas|Telescoop|Microscoop|Spaarvarken|Wekker|Deurbel|Paperclip|Nietmachine|Plakband|Eetstokjes|Kurkentrekker|Strijkplank|Winkelwagen|Roltrap|Bakfiets|Kaasschaaf|OV-chipkaart|Bolderkar|Koffiezetapparaat|Waterkoker|Broodrooster|Blender|Koekenpan|Ovenwant|Blikopener|Deegroller|Rookmelder|Brandblusser|Pleister|Tandpasta|Shampoo|Deodorant|Parfum|Lippenstift|Nagellak|Stijltang|Elektrische tandenborstel|Smartwatch|Tablet|Printer|Toetsenbord|USB-stick|Powerbank|Speaker|Beamer|Drone|Step|Skateboard|Autostoeltje|Kinderwagen|Navigatie|Ruitenwisser|Kenteken|Stoplicht|Flitspaal|Parkeermeter|Fietsslot|Fietsbel|Dakkoffer|Strippenkaart|Airfryer|Vergiet|Zeef|Garde|Dunschiller|Theedoek|Vershoudfolie|Aluminiumfolie|Vuilniszak|Dweil|Bezem|Stoffer en blik|Wasknijper|Droogrek|Wasdroger|Verlengsnoer|Lichtschakelaar|Kruik|Scheermes|Pincet|Nagelknipper|Wattenstaafje|Mascara|Contactlenzen|Gehoorapparaat|Rolstoel|Krukken|Trouwring|Handtas|Pinpas|Bonnetje|Cadeaubon|Oordopjes|Koelbox|Tuinslang|Gieter|Hark|Schroevendraaier|Rolmaat|Hangslot',
        h: 'Boemerang|Zandloper|Metronoom|Periscoop|Parachute|Onderzeeër|Luchtballon|Typemachine|Grammofoon|Jukebox|Defibrillator|Satelliet|Windmolen|Loopband|Stethoscoop|Doedelzak|Accordeon|Zonnewijzer|Telraam|Caleidoscoop|Katapult|Streepjescode|Wachtwoord|Wifi|Emoji|Hashtag|Podcast|Draaiorgel|Pinautomaat|Stoomstrijkijzer|Vergrootglas|Anker|Harpoen|Kruisboog|Kettingzaag|Drilboor|Waterpas|Stemvork|Lavalamp|Rubiks kubus|Fidget spinner|Tamagotchi|Walkietalkie|Faxapparaat|Diskette|Cassettebandje|Videoband|Pieper|Hologram|Virtual reality|Kunstmatige intelligentie|QR-code|Bitcoin|Cookiemelding|Spam|Screenshot|Autocorrectie|Ringtone|Stoomtrein|Wekkerradio|Seismograaf|Barometer|Pacemaker|Couveuse|Röntgenapparaat|MRI-scanner|Blaaspijpje|Leugendetector|Metaaldetector|Nachtkijker|Gasmasker|Kogelwerend vest|Handboeien|Dwangbuis|Guillotine|Kanon|Stormram|Harnas|Ganzenveer|Vulpen|Lakzegel|Drukpers|Morsecode|Telefooncel|Polaroidcamera|Gokkast|Flipperkast|Roulettewiel|Koekoeksklok|Staande klok|Weerhaan|Bunsenbrander|Reageerbuisje|Zonnepaneel|Windturbine|Bliksemafleider|Stoppenkast|Discobal|Karaokemachine|Klapbord',
      },
      screen: {
        k: 'Frozen|Toy Story|De Leeuwenkoning|Finding Nemo|Cars|Minions|Paw Patrol|De Kleine Zeemeermin|Vaiana|Encanto|Binnenstebuiten|Coco|Ratatouille|Up|Monsters en Co.|De Incredibles|Kung Fu Panda|Ice Age|Zootropolis|Bluey|Teletubbies|Sesamstraat|Pokémon|Brandweerman Sam|De Smurfen|Alfred J. Kwak|Sprookjesboom|De Fabeltjeskrant|Het Klokhuis|Pluk van de Petteflet|Hey Duggee|Bambi|Dombo|Lilo & Stitch|Merida|Verschrikkelijke Ikke|Trolls|Sing|Luca|Red|Bolt|Big Hero 6|Hotel Transsylvanië|Hoe tem je een draak|De Lego Film|Pocahontas|Hercules|De Aristokatten|Lady en de Vagebond|Ernst, Bobbie en de rest|Het Zandkasteel|Kikker en zijn vriendjes|Huisje Boompje Beestje|Zappelin|De Gruffalo|Peter Konijn|Ratjetoe|Buurman en Buurman|Pingu|Shaun het Schaap|De Club van Sinterklaas|Jeugdjournaal|Mees Kees|Dolfje Weerwolfje|Tik Tak|Huisdiergeheimen|De Baas in Huis|Chicken Run|De Croods|Raya en de Laatste Draak|Onward|Lightyear|Een Luizenleven|Ninjago|Miraculous|Phineas en Ferb|Masha en de Beer|Tom en Jerry|Looney Tunes|Mijn Buurman Totoro|Nanny McPhee|Stuart Little|Nachts in het Museum|Het Leven van een Loser|De Super Mario Bros. Film|Wreck-It Ralph|Mulan|Wall-E|Matilda|Mary Poppins|Thomas de Stoomlocomotief|PJ Masks|Octonauts|Elemental|Wish|Gravity Falls|Sofia het Prinsesje|Doc McStuffins|Mickey Mouse Clubhouse|De Prinses en de Kikker',
        n: 'Star Wars|Titanic|Jurassic Park|Home Alone|E.T.|Back to the Future|Harry Potter|Mamma Mia!|Grease|The Simpsons|Friends|Stranger Things|The Avengers|Barbie|Wallace & Gromit|Sjakie en de chocoladefabriek|Jungle Book|101 Dalmatiërs|Belle en het Beest|Wednesday|Goede Tijden, Slechte Tijden|Boer zoekt Vrouw|Wie is de Mol?|Heel Holland Bakt|Het Journaal|De Slimste Mens|Lingo|Ik hou van Holland|Expeditie Robinson|Flikken Maastricht|Baantjer|Undercover|Gooische Vrouwen|Kinderen voor Kinderen|SpangaS|Het Huis Anubis|Sinterklaasjournaal|Mr. Bean|Spoorloos|Floris|Squid Game|Game of Thrones|Breaking Bad|Peaky Blinders|Bridgerton|La Casa de Papel|Sherlock|Grey\'s Anatomy|The Big Bang Theory|Family Guy|South Park|Fast & Furious|The Hunger Games|Twilight|Pretty Woman|Dune|Interstellar|Bohemian Rhapsody|King Kong|Godzilla|Finding Dory|Love Island|Temptation Island|Utopia|Kopen zonder kijken|Eigen Huis & Tuin|Studio Sport|Jinek|Op1|Zondag met Lubach|Dit was het nieuws|All You Need Is Love|Ranking the Stars|First Dates|Married at First Sight|The Masked Singer|Wat Zien Ik?!|New Kids|Avatar|De Wereld Draait Door|RTL Boulevard|Hart van Nederland|Opsporing Verzocht|Man bijt hond|Nieuwsuur|EenVandaag|Twee voor Twaalf|Per Seconde Wijzer|Rad van Fortuin|Miljoenenjacht|Big Brother|Idols|The Voice of Holland|Holland\'s Got Talent|Ik Vertrek|Steenrijk, Straatarm|B&B Vol Liefde|F.C. De Kampioenen|Witse|Bankier van het Verzet|Alles is Familie|Bon Bini Holland|Mrs. Doubtfire|Sister Act|Mean Girls|The Devil Wears Prada|La La Land|Men in Black|Ocean\'s Eleven|The Hobbit|The Lord of the Rings|Pirates of the Caribbean|Top Gun|Jaws|Ghostbusters|Mission: Impossible|Modern Family|The Last of Us|Desperate Housewives',
        h: 'The Godfather|Casablanca|The Matrix|Inception|Forrest Gump|Gladiator|The Sound of Music|Groundhog Day|Jumanji|Dirty Dancing|Notting Hill|Love Actually|Soldaat van Oranje|Karakter|Alles is Liefde|Ciske de Rat|Kruimeltje|Pietje Bell|Abeltje|Oppassen!!!|Medisch Centrum West|Zeg \'ns Aaa|Toen was geluk heel gewoon|De Luizenmoeder|Pipo de Clown|Ja zuster, nee zuster|Q & Q|Willem Wever|Swiebertje|Star Trek|Psycho|The Shining|The Exorcist|Alien|Terminator|RoboCop|Die Hard|Pulp Fiction|Fight Club|Schindler\'s List|Apocalypse Now|Citizen Kane|Breakfast at Tiffany\'s|Gone with the Wind|Ben-Hur|The Shawshank Redemption|Goodfellas|Mad Max|Black Mirror|The Sopranos|Twin Peaks|Monty Python|Turks Fruit|Fanfare|Zwartboek|Amsterdamned|Spetters|Flodder|Het Zonnetje in Huis|De Kameleon|Theo en Thea|Koefnoen|Kees & Co|Jiskefet|Van Kooten en De Bie|Kopspijkers|Spijkers met Koppen|Draadstaal|Andere Tijden|Zembla|Vrienden voor het Leven|De Lift|De Aanslag|Hoe Duur was de Suiker|Het Meisje met het Rode Haar|Daens|De Zaak Alzheimer|Hollands Glorie|In de Vlaamse Pot|The Silence of the Lambs|The Great Escape|The Good, the Bad and the Ugly|Rain Man|Dead Poets Society|Good Will Hunting|The Sixth Sense|Saving Private Ryan|Life of Brian|Amélie|La vita è bella|Spirited Away|Slumdog Millionaire|One Flew Over the Cuckoo\'s Nest|Reservoir Dogs|The X-Files|The A-Team|MacGyver|Fawlty Towers|Seinfeld|The Office|Columbo|Baywatch',
      },
      food: {
        k: 'Pizza|IJsje|Banaan|Appel|Chocola|Pannenkoek|Spaghetti|Popcorn|Aardbei|Wortel|Kaas|Ei|Boterham|Patat|Lolly|Verjaardagstaart|Koekje|Watermeloen|Hagelslag|Hamburger|Melk|Sinaasappelsap|Pindakaas|Tosti|Druiven|Suikerspin|Poffertjes|Frikandel|Pepernoten|Appelmoes|Knakworst|Peer|Kers|Citroen|Doperwten|Maïs|Tomaat|Aardappel|Brood|Boter|Jam|Yoghurt|Vissticks|Kipnuggets|Macaroni|Rijst|Marshmallow|Paasei|Snoepje|Chips|Komkommer|Pruim|Perzik|Blauwe bes|Framboos|Water|Limonade|Rozijnen|Mandarijn|Soep|Worstenbroodje|Sinaasappel|Chocolademelk|Meloen|Sla|Pompoen|Maïskolf|Chocoladereep|Ham|Taart|Pudding|Abrikoos|Nootjes|Pinda|Kauwgom|Zuurstok|Frisdrank|Appelsap|Winegums|Toffee|Cornflakes|Sperziebonen|Radijs|Suiker|Gekookt ei|Chocopasta|Rijstpap|Fruit|Picknick|Cherrytomaatje|Pakje drinken|Fristi|Braam|Chocoladeletter|Taaitaai|Schuimpje|Kinderchampagne|Ranja|Smeerkaas|Tomatensoep|Kaasbroodje',
        n: 'Stroopwafel|Bitterbal|Kroket|Oliebol|Appelflap|Drop|Speculaas|Kruidnoten|Tompouce|Haring|Kibbeling|Stamppot|Hutspot|Boerenkool|Erwtensoep|Rookworst|Bami|Nasi|Saté|Kapsalon|Shoarma|Sushi|Lasagne|Croissant|Wafel|Muffin|Brownie|Smoothie|Milkshake|Avocado|Ananas|Kokosnoot|Broccoli|Champignon|Knoflook|Ui|Mayonaise|Pindasaus|Chocomel|Vla|Biefstuk|Spek|Spiegelei|Roerei|Bruine bonen|Gebakken aardappelen|Aardappelpuree|Jus|Kerststol|Appeltaart|Worteltaart|Slagroom|Sorbet|Waterijsje|Nacho\'s|Kroepoek|Kipkluifjes|Kiwi|Mango|Limoen|Granaatappel|Bloemkool|Spruitjes|Spinazie|Courgette|Aubergine|Paprika|Olijf|Azijn|Zout|Koffie|Thee|Cola|Patatje oorlog|Uitsmijter|Mosterd|Ketchup|Gevulde koek|Kaasstengel|Gehakt|Knoflookbrood|Clubsandwich|Cheeseburger|Spaghetti bolognese|Chili con carne|Aardappelsalade|Koolsla|Uienringen|Garnalencocktail|Bananenbrood|Kaneelbroodje|Rijstwafel|Muesli|Crackers|Salami|Zoete aardappel|Asperges|Prei|Rode biet|Selderij|Witlof|Andijvie|Grapefruit|Amandel|Walnoot|Kruimeltaart|Sojasaus|Olijfolie|Mozzarella|Parmezaan|Brunch|IJsthee|Bamischijf|Döner kebab|Vol-au-vent|Croque monsieur|Pistolet|Filet americain|Borrelplank|Spekpannenkoek',
        h: 'Ontbijtkoek|Krentenbol|Beschuit met muisjes|Hollandse nieuwe|Zuurkool|Hachee|Slavink|Gehaktbal|Kaassoufflé|Frikandel speciaal|Advocaat|Karnemelk|Limburgse vlaai|Bossche bol|Zeeuwse bolus|Tijgerbrood|Ossenworst|Babi pangang|Loempia|Stoofvlees met friet|Paella|Risotto|Guacamole|Hummus|Falafel|Kaasfondue|Gourmetten|Ramen|Macaron|Crème brûlée|Ceviche|Tapas|Gnocchi|Carbonara|Tzatziki|Couscous|Tajine|Biryani|Tandoori|Naanbrood|Samosa|Pho|Bibimbap|Teriyaki|Tempura|Misosoep|Tofu|Quinoa|Kombucha|Eggs Benedict|Kaviaar|Truffel|Soezen|Soufflé|Boerenjongens|Balkenbrij|Zult|Bokkenpootjes|Moorkop|Kwarktaart|Huzarensalade|Rolmops|Groninger koek|Hopjes|Sudderlapjes|Waterzooi|Luikse wafel|Gado gado|Atjar|Rendang|Tjap tjoy|Draadjesvlees|Garnalenkroket|Mergpijp|Jan Hagel|Bitterkoekjes|Banketstaaf|Kerstkrans|Boterletter|Vlaflip|Hangop|Griesmeelpudding|Raclette|Steak tartaar|Carpaccio|Bouillabaisse|Coq au vin|Foie gras|Sashimi|Gyoza|Edamame|Dim sum|Pekingeend|Bapao|Mexicano|Lahmacun|Shakshuka|Halloumi|Gorgonzola|Camembert|Chorizo|Focaccia|Ciabatta|Calzone|Minestrone',
      },
      sports: {
        k: 'Voetbal|Zwemmen|Hardlopen|Fietsen|Tennis|Basketbal|Skiën|Schaatsen|Dansen|Touwtjespringen|Verstoppertje|Tikkertje|Hinkelen|Trampolinespringen|Skateboarden|Vissen|Klimmen|Paardrijden|Bowlen|Turnen|Karate|Surfen|Sleeën|Skeeleren|Midgetgolf|Tafeltennis|Zaklopen|Stoelendans|Touwtrekken|Koekhappen|Knikkeren|Haasje-over|Annemaria Koekoek|Zakdoekje leggen|Stoepkrijten|Eierlopen|Driebeenrace|Speurtocht|Sneeuwballengevecht|Hoepelen|Frisbee|Mens-erger-je-niet|Ganzenbord|Memory|Domino|Legpuzzel|Kussengevecht|Watergevecht|Klimrek|Trefbal|Apenkooien|Schommelen|Kat en muis|Slootje springen|Radslag|Koprol|Boompje klimmen|Steen-papier-schaar|Ik zie, ik zie wat jij niet ziet|Boter-kaas-en-eieren|Kwartetten|Vier op een rij|Hungry Hippos|Wie is het?|Mikado|Galgje|Politie en boefje|Pogostick|Steppen|Waterglijbaan|Skippybal|Uno|Wipwap|Koningsspelen|Zwemdiploma|Bodyboarden|Handstand|Spagaat|Diabolo|Tollen|Elastiekspringen|Stoepranden|Lummelen|Vlaggenroof|Spijkerpoepen|Blikgooien|Zwemles|Hutten bouwen|Kegelen|Hooghouden|Schipper mag ik overvaren|Slagbal|Sportdag|Doelpunt|Verlos',
        n: 'Golf|Rugby|Korfbal|Volleybal|Hockey|IJshockey|Badminton|Boksen|Judo|Roeien|Zeilen|Kanoën|Schoonspringen|Snowboarden|Marathon|Triatlon|Hoogspringen|Verspringen|Speerwerpen|Polsstokhoogspringen|Darten|Biljarten|Dammen|Schaken|Handboogschieten|Schermen|Worstelen|Formule 1|Tour de France|Olympische Spelen|WK voetbal|Strafschop|Scheidsrechter|Keeper|Medaille|Elfstedentocht|Fierljeppen|Waterpolo|Handbal|Wielrennen|Monopoly|Scrabble|Cluedo|Twister|Jenga|Pictionary|Poker|Bingo|Sudoku|Kruiswoordpuzzel|Mountainbiken|Wandelen|Joggen|Gewichtheffen|Pilates|Zumba|Spinning|Kickboksen|Taekwondo|Abseilen|Duiken|Snorkelen|Windsurfen|Raften|Gele kaart|Rode kaart|Corner|Vrije trap|Kopbal|Eigen doelpunt|Verlenging|Champions League|Eredivisie|De Klassieker|Persoonlijk record|Podium|Sjoelen|Klaverjassen|Jeu de boules|Pubquiz|Softbal|Beachvolleybal|Karten|Paintball|Lasergamen|Escape room|Boulderen|Halve marathon|Dam tot Damloop|Vierdaagse|Doelschop|Inworp|Wisselspeler|Supporter|Mascotte|Scorebord|Aftrap|Startschot|Zwarte band|Scheenbeschermers|Risk|Triviant|Zeeslag|Yahtzee|Backgammon|Blackjack|Roulette|Rummikub|Boggle|Stratego|Pim Pam Pet|Wie ben ik?|Weerwolven|Tafelvoetbal|Airhockey|Flipperen|Opdrukken|Sit-ups|Trainingspak|Ereronde',
        h: 'Curling|Bobsleeën|Biatlon|Tienkamp|Synchroonzwemmen|Sumoworstelen|Polo|Honkbal|American football|Squash|Kitesurfen|Paragliden|Bungeejumpen|Parkour|Shorttrack|Kunstrijden|Waterskiën|Oriëntatieloop|Kogelstoten|Kogelslingeren|Estafette|Fotofinish|Buitenspel|Hattrick|Slam dunk|Hole-in-one|Schaakmat|Wimbledon|Klapschaats|Wadlopen|Kaatsen|Klootschieten|Ultimate frisbee|Kabaddi|Hurling|Croquet|Skeleton|Rodelen|Schansspringen|Freestyle skiën|Zevenkamp|Vijfkamp|Discuswerpen|Hordelopen|Vlinderslag|Rugslag|Schoolslag|Tiebreak|Matchpoint|Birdie|Grand Prix|Pitstop|Poleposition|Gele trui|Bolletjestrui|Doping|VAR|Strafschoppenserie|Wave in het stadion|Ringsteken|Boerengolf|Ronde van Vlaanderen|Amstel Gold Race|Dressuur|Springconcours|Ritmische gymnastiek|Voltige|Evenwichtsbalk|Hink-stap-sprong|Kanoslalom|Drakenbootrace|Bodybuilding|Jiujitsu|Kendo|Capoeira|Thaiboksen|Tai chi|Pickleball|Scrum|Strafcorner|Breakpoint|Omhaal|Golden goal|Blessuretijd|Transferperiode|Degradatie|Play-offs|Geblokte vlag|Safety car|Peloton|Tijdrit|Groene trui|Valse start|Olympische vlam|Openingsceremonie|Paralympische Spelen|Rokade|Grootmeester|Royal flush|Bluffen|Dungeons & Dragons|Codenames|Kolonisten van Catan',
      },
      animals: {
        k: 'Hond|Kat|Paard|Koe|Varken|Schaap|Kip|Eend|Konijn|Muis|Olifant|Giraf|Leeuw|Aap|Pinguïn|Vis|Kikker|Vlinder|Bij|Slak|Dinosaurus|Eenhoorn|Draak|Tijger|Beer|Uil|Haai|Walvis|Dolfijn|Krokodil|Puppy|Kitten|Lammetje|Pony|Gans|Kalkoen|Meeuw|Duif|Roodborstje|Vlieg|Gorilla|Rendier|Biggetje|Kalf|Veulen|Kuikentje|Eendje|Papegaaiduiker|Mus|Merel|Kanarie|Parkiet|Alligator|Naaktslak|Chimpansee|Baviaan|Haan|Stier|Tyrannosaurus rex|Triceratops|Stegosaurus|Pterodactylus|Brontosaurus|Velociraptor|Mammoet|Sabeltandtijger|Dalmatiër|Poedel|Teckel|Labrador|Husky|Bulldog|Mopshond|Herdershond|Sint-Bernard|Clownvis|Zwaardvis|Zeeleeuw|Alpaca|Pissebed|Oorworm|Hooiwagen|Sneeuwuil|Leeuwin|Bruine beer|Grizzlybeer|Heremietkreeft|Kaketoe|Zee-egel|Welp|Hangbuikzwijn|Dwerggeit',
        n: 'Kangoeroe|Koala|Panda|Zebra|Nijlpaard|Neushoorn|Kameel|Struisvogel|Flamingo|Pauw|Papegaai|Arend|Vleermuis|Egel|Eekhoorn|Vos|Wolf|Hert|Inktvis|Kwal|Krab|Kreeft|Zeehond|IJsbeer|Schildpad|Slang|Kameleon|Spin|Lieveheersbeestje|Mug|Mier|Regenworm|Goudvis|Hamster|Cavia|Ezel|Geit|Zwaan|Ooievaar|Zeepaardje|Wasbeer|Stinkdier|Das|Eland|Bizon|Buffel|Gazelle|Antilope|Jaguar|Panter|Poema|Lynx|Wild zwijn|Rat|Haas|Kraai|Ekster|Reiger|IJsvogel|Hommel|Wesp|Libelle|Mot|Kever|Kakkerlak|Vlo|Hagedis|Gekko|Leguaan|Zalm|Tonijn|Paling|Piranha|Pijlstaartrog|Orka|Mossel|Oester|Garnaal|Fazant|Koolmees|Relmuis|Salamander|Boomkikker|Brulkikker|Cobra|Python|Ratelslang|Boa constrictor|Anaconda|Valk|Havik|Buizerd|Condor|Winterkoning|Pimpelmees|Spreeuw|Zwaluw|Ara|Patrijs|Kwartel|Zeekat|Barracuda|Bultrug|Potvis|Beloega|Zeekoe|Hoornaar|Termiet|Cicade|Zwarte weduwe|Mandril|Gibbon|Jakhals|Coyote|Poolvos|Rode panda|Sneeuwluipaard|Steenbok|Impala|Dromedaris',
        h: 'Vogelbekdier|Luiaard|Gordeldier|Miereneter|Orang-oetan|Stokstaartje|Maki|Hyena|Jachtluipaard|Luipaard|Stekelvarken|Bever|Otter|Walrus|Narwal|Manta|Zeester|Pelikaan|Toekan|Gier|Specht|Kolibrie|Vuurvliegje|Schorpioen|Vogelspin|Sprinkhaan|Rups|Kikkervisje|Lama|Mol|Grutto|Kievit|Axolotl|Komodovaraan|Tapir|Okapi|Aardvarken|Schubdier|Wombat|Wallaby|Dingo|Tasmaanse duivel|Capibara|Chinchilla|Fret|Mangoeste|Wrattenzwijn|Gnoe|Jak|Albatros|Koekoek|Emoe|Kiwivogel|Bidsprinkhaan|Wandelende tak|Duizendpoot|Bloedzuiger|Zeepok|Kogelvis|Hamerhaai|Blauwe vinvis|Lepelaar|Steenmarter|Wezel|Woelmuis|Spitsmuis|Hermelijn|Boommarter|Nerts|Lemming|Marmot|Prairiehond|Bonobo|Brulaap|Quokka|Mierenegel|Kookaburra|Kasuaris|Neushoornvogel|Ibis|Visarend|Torenvalk|Slechtvalk|Kerkuil|Veldleeuwerik|Putter|Raaf|Murene|Zeekomkommer|Zeeanemoon|Krill|Degenkrab|Mestkever|Vliegend hert|Glimworm|Bladluis|Varaan|Kaaiman|Pijlgifkikker|Zeeolifant|Woestijnvos|Ocelot|Honingdas|Vliegende eekhoorn',
      },
      jobs: {
        k: 'Juf|Meester|Dokter|Verpleegkundige|Brandweerman|Politieagent|Bakker|Boer|Piloot|Astronaut|Kok|Tandarts|Dierenarts|Bouwvakker|Postbode|Kapper|Buschauffeur|Winkelier|Schoonmaker|Clown|Goochelaar|Schilder|Zanger|Danser|Voetballer|Tuinman|Visser|Piraat|Ridder|Prinses|Badmeester|Dierenverzorger|Machinist|Bibliothecaris|Klaar-over|Schooldirecteur|Kunstenaar|Schrijver|Cowboy|Matroos|Ballerina|Coureur|Zwemjuf|Bezorger|Melkboer|Bloemist|Speelgoedmaker|Kleermaker|Popster|YouTuber|Uitvinder|Ontdekkingsreiziger|Straatveger|Acrobaat|Jongleur|Circusdirecteur|Leeuwentemmer|Koorddanser|Poppenspeler|Sheriff|Koning|Koningin|IJscoman|Groenteboer|Kaasboer|Gymleraar|Prins|Boswachter|Schoenmaker|Visboer|Kinderarts',
        n: 'Loodgieter|Elektricien|Timmerman|Monteur|Rechter|Journalist|Fotograaf|Architect|Ingenieur|Wetenschapper|Programmeur|Boekhouder|Ober|Barista|Slager|Receptioniste|Secretaresse|Taxichauffeur|Vrachtwagenchauffeur|Stewardess|Kapitein|Soldaat|Rechercheur|Spion|Acteur|Regisseur|Muzikant|DJ|Influencer|Personal trainer|Gids|Makelaar|Caissière|Ambulancebroeder|Apotheker|Chirurg|Opticien|Glazenwasser|Oppas|Notaris|Conducteur|Vuilnisman|Kraanmachinist|Barbier|Schoonheidsspecialist|Visagist|Tatoeëerder|Manager|Verkoper|Bankier|Metselaar|Dakdekker|Stukadoor|Lasser|Beveiliger|Gevangenisbewaarder|Parkeerwachter|Douanier|Koerier|Fysiotherapeut|Diëtist|Wijkverpleegkundige|Maatschappelijk werker|Gastouder|Onderwijsassistent|Professor|Laborant|Webdesigner|Grafisch ontwerper|Gameontwikkelaar|Redacteur|Nieuwslezer|Weerman|Presentator|Cabaretier|Model|Modeontwerper|Binnenhuisarchitect|Weddingplanner|Barman|Butler|Au pair|Hondenuitlater',
        h: 'Archeoloog|Sterrenkundige|Psycholoog|Tolk|Vertaler|Diplomaat|Ambassadeur|Veilingmeester|Begrafenisondernemer|Slotenmaker|Schoorsteenveger|Smid|Imker|Sommelier|Stuntman|Buikspreker|Houthakker|Herder|Luchtverkeersleider|Lijfwacht|Portier|Vuurtorenwachter|Beurshandelaar|Choreograaf|Verloskundige|Burgemeester|Minister-president|Hacker|Molenaar|Sluiswachter|Klompenmaker|Anesthesist|Radioloog|Psychiater|Patholoog|Forensisch onderzoeker|Lijkschouwer|Dermatoloog|Orthodontist|Chiropractor|Hypnotiseur|Taxidermist|Cartograaf|Geoloog|Meteoroloog|Vulkanoloog|Mariene bioloog|Botanicus|Paleontoloog|Econoom|Actuaris|Deurwaarder|Officier van justitie|Griffier|Hofnar|Stadsomroeper|Croupier|Bookmaker|Pandjesbaas|Conservator|Glasblazer|Steenhouwer|Beeldhouwer|Stoffeerder|Hoefsmid|Valkenier|Jachtopziener|Gondelier|Havenmeester|Testpiloot|Mimespeler',
      },
      music: {
        k: 'Piano|Gitaar|Trommel|Viool|Trompet|Fluit|Blokfluit|Triangel|Xylofoon|Tamboerijn|Microfoon|Lang zal ze leven|Altijd is Kortjakje ziek|Hoedje van papier|Baby Shark|Let It Go|Slaapliedje|Koor|Concert|Disco|Karaoke|Liedje|Muziekdoosje|Band|Klappen|Fluiten|Zingen|Sinterklaasliedje|Jingle Bells|Vader Jacob|Smurfenlied|Sambaballen|Bekkens|Drumstel|Trommelstokken|Speelgoedpiano|Bongo\'s|Belletje|Windgong|Muzieknoot|Rockster|Muziekinstrument|Kinderkoor|Neuriën|Muziekles|Kinderliedje|Talentenjacht|Applaus|Tromgeroffel|Stopdans|Hoofd, schouders, knie en teen|Klap eens in je handjes|Op een grote paddenstoel|In de maneschijn|Alle eendjes zwemmen in het water|Berend Botje|Zie ginds komt de stoomboot|Sinterklaas kapoentje|Schuitje varen|Twee emmertjes water halen|Poesje mauw|Ik zag twee beren|Hakuna Matata|Dikkertje Dap|Slaap kindje slaap|Toeter|Dansfeestje|Hansje Pansje Kevertje|Het regent, het zegent|Trommelen',
        n: 'Saxofoon|Cello|Contrabas|Harp|Mondharmonica|Ukelele|Banjo|Elektrische gitaar|Orkest|Dirigent|Festival|Songfestival|Rap|Hiphop|Jazz|Reggae|Rock-\'n-roll|Heavy metal|Opera|Musical|Volkslied|Album|Afspeellijst|Spotify|Radio|Platenspeler|Langspeelplaat|Toegift|Backstage|Boyband|Meidengroep|Duet|Solo|Refrein|Songtekst|Luchtgitaar|Dansvloer|Smartlap|Carnavalskraker|Top 2000|Levenslied|Hardstyle|Akoestische gitaar|Basgitaar|Vleugel|Mandoline|Panfluit|Headliner|Soundcheck|Tourbus|Concertkaartje|Eerste rij|Coverband|Tributeband|Popmuziek|Countrymuziek|Blues|Punk|Techno|Klassieke muziek|Gospel|Liftmuziek|Videoclip|Nummer 1-hit|Single|Oorwurm|Meezinger|Headbangen|Ballade|Liefdesliedje|Drumsolo|Gitaarsolo|Plectrum|Opnamestudio|Platenlabel|Silent disco|Bladmuziek|Plankenkoorts|Harmonieorkest|Kerstlied|Drumband',
        h: 'Fagot|Hobo|Klarinet|Trombone|Tuba|Hoorn|Klavecimbel|Didgeridoo|Sitar|Castagnetten|Kerkorgel|Synthesizer|Symfonie|Sonate|Requiem|Aria|A capella|Soundtrack|Remix|Autotune|Moshpit|Crowdsurfen|Stagediven|Groupie|Eendagsvlieg|Woodstock|Pinkpop|Lowlands|Grammy|Gouden plaat|Toondoof|Solsleutel|Pauken|Klokkenspel|Piccolo|Luit|Lier|Theremin|Dirigeerstok|Bassleutel|Crescendo|Tempo|Melodie|Ritme|Octaaf|Falset|Vibrato|Sopraan|Bariton|Tenor|Ouverture|Concerto|Serenade|Barbershopkwartet|Gregoriaans gezang|Jodelen|Beatboxen|Playbacken|Powerballad|Rockopera|Unplugged|Staande ovatie|Orkestbak|Strijkkwartet|Jamsessie|Improviseren|Stradivarius|Dweilorkest|Beiaard|Zij gelooft in mij|Het is een nacht|Rave',
      },
      nature: {
        k: 'Zon|Regen|Sneeuw|Wind|Wolk|Donder|Bliksem|Ster|Boom|Bloem|Gras|Blad|Zand|Plas|Steen|Roos|Zonnebloem|Appelboom|Herfst|Winter|Zomer|Lente|Nacht|Mist|Hagel|IJspegel|Eikel|Schelp|Zonsondergang|Modder|Sneeuwvlok|Regendruppel|Zonneschijn|Dennenappel|Kastanje|Paddenstoel|Kiezelsteen|Zeewier|Narcis|Boterbloem|Klavertjevier|Zaadje|Tak|Boomstam|Struik|Onweer|Sneeuwbal|Aarde|Blauwe lucht|Maanlicht|Mars|Saturnus|Heelal|Regenbui|Spinnenweb|Waterlelie|Sneeuwklokje|Hulst|Beekje|Zonnestraal|Schaduw|Bloemblaadje|Halve maan|Krokus|Donderwolk|Herfstblad|Grashalm|Natuurijs',
        n: 'Storm|Orkaan|Tornado|Overstroming|Droogte|Hittegolf|Aardbeving|Lawine|Tsunami|Noorderlicht|Volle maan|Vallende ster|Zonsverduistering|Komeet|Planeet|Sterrenstelsel|Gletsjer|IJsberg|Moeras|Duin|Klif|Vallei|Meer|Vijver|Sloot|Weiland|Heg|Eik|Palmboom|Kerstboom|Cactus|Tulp|Madeliefje|Paardenbloem|Brandnetel|Mos|Koraalrif|Eb en vloed|Polder|Dijk|Hunebed|Zonsopgang|Sneeuwstorm|Motregen|Bries|Dauw|Weerbericht|IJzel|Natte sneeuw|Windhoos|Bosbrand|Aardverschuiving|Meteoor|Planetoïde|Zonnestelsel|Jupiter|Venus|Neptunus|Maanlanding|Sterrenbeeld|Stroomversnelling|Warmwaterbron|Oase|Lagune|Baai|Dennenboom|Treurwilg|Berk|Esdoornblad|Bamboe|Klimop|Lavendel|Orchidee|Klaproos|Distel|Heide|Luchtvochtigheid|Windwijzer|Knotwilg|Wolkbreuk|Code oranje',
        h: 'Moesson|Evenaar|Zonnewende|Nachtevening|Zwaartekracht|Fotosynthese|Erosie|Fossiel|Krater|Geiser|Fjord|Delta|Riviermonding|Schiereiland|Archipel|Regenwoud|Toendra|Savanne|Permafrost|Zwart gat|Melkweg|Oerknal|Opwarming van de aarde|Ozonlaag|Broeikaseffect|Klimaatverandering|Smog|Stuifmeel|Hooikoorts|Luchtspiegeling|Stalactiet|Kwelder|Stuifzand|Supernova|Lichtjaar|Pluto|Omloopbaan|Tektonische platen|Magma|Waterkringloop|Verdamping|Condensatie|Luchtdruk|Straalstroom|Golfstroom|El Niño|Tyfoon|Cycloon|Biodiversiteit|Ecosysteem|Voedselketen|Ontbossing|Zure regen|CO2-uitstoot|Zeespiegelstijging|Stalagmiet|Zinkgat|Drijfzand|Kloof|Hoogvlakte|Atol|Mangrove|Bestuiving|Venusvliegenvanger|Mammoetboom|Baobab|Middernachtzon|Halfrond|Schaal van Richter|Meteoriet|Zonnevlam|Springtij|Stikstof',
      },
      actions: {
        k: 'Tandenpoetsen|Slapen|Eten|Lachen|Huilen|Niezen|Gapen|Springen|Zwaaien|Knuffelen|Een kusje geven|Kietelen|Schilderen|Tekenen|Lezen|Schrijven|Koken|Afwassen|In bad gaan|Aankleden|Opruimen|Bellen blazen|Eendjes voeren|Haren kammen|Fluisteren|Snurken|Schreeuwen|Duimzuigen|Bouwen met blokken|Een cadeautje uitpakken|Huppelen|In een boom klimmen|Wipwappen|Sneeuwpop maken|In plassen springen|Kaarsjes uitblazen|IJsje likken|Handen wassen|Naar bed gaan|Wakker worden|Schoenen aantrekken|Veters strikken|Vliegeren|Bloemen plukken|Kruipen|Van een heuvel rollen|Spetteren|Een wens doen|Gek gezicht trekken|Tong uitsteken|Neus snuiten|Hand in hand lopen|High five geven|Spaghetti eten|Koekjes bakken|Plantjes water geven|De kat voeren|Naar school gaan|Tafel dekken|Bed opmaken|Huiswerk maken|Kleuren|Schaapjes tellen|Dutje doen|Puzzelen|Bal stuiteren|Van de glijbaan gaan|Schoen zetten|Paaseieren zoeken|Sint-Maarten lopen',
        n: 'Stofzuigen|Strijken|De was doen|Gras maaien|Auto wassen|Hond uitlaten|Boodschappen doen|Selfie maken|Appje sturen|Videobellen|Bingewatchen|Zonnebaden|Kamperen|Barbecueën|Verhuizen|Sollicitatiegesprek|Eerste date|Aanzoek doen|Trouwen|Luier verschonen|Liften|In de rij staan|Slaapwandelen|Dagdromen|De hik|Roddelen|Ruziemaken|Sorry zeggen|Flirten|Afdingen|Koffer pakken|Bus missen|Verslapen|Sleutels kwijt|Verdwalen|Teen stoten|Hersenvriezing|Afrekenen|Fooi geven|Band plakken|Tegen de wind in fietsen|Kliko aan de straat zetten|Ramen lappen|Vriezer ontdooien|IKEA-kast in elkaar zetten|Behangen|Was ophangen|Koffie zetten|Eten bestellen|Online shoppen|Pakketje retourneren|Te laat komen|Naam vergeten|Douchen|Op de bank in slaap vallen|Journaal kijken|Kruiswoordpuzzel maken|Tuinieren|Onkruid wieden|Bladeren harken|Sneeuw scheppen|Kerstboom optuigen|Cadeautjes inpakken|Tikkie sturen|De weg vragen|Breien|Knoop aannaaien|Wc ontstoppen|Koffie morsen|Telefoon laten vallen|Wachtwoord vergeten|Wekker snoozen|Jezelf buitensluiten|Tegen jezelf praten|Nagelbijten|Speech geven|Proosten|Knipogen|Handen schudden|Oliebollen bakken|Sinterklaasgedicht schrijven',
        h: 'Uitstellen|Multitasken|Mediteren|Praten in je slaap|Afluisteren|Photobomben|Ghosten|Doomscrollen|Opscheppen|Moonwalken|Jongleren|Stijldansen|Breakdancen|Koorddansen|Zwaardslikken|Vuurspuwen|Straatmuziek maken|Winkeldiefstal|Door rood rijden|Belastingaangifte|Snelheidsboete|Kater|Jetlag|Midlifecrisis|Voorjaarsschoonmaak|Housewarming|Babyshower|Gender reveal|Stand-upcomedy|Carnaval vieren|Vrijmarkt|Polonaise lopen|Speeddaten|Etalages kijken|Couchsurfen|Backpacken|Waarzeggen|Hypnotiseren|Liplezen|Snellezen|Kaarttrucs doen|Zakkenrollen|Omkopen|Chanteren|Slijmen|Brainstormen|Netwerken|Over koetjes en kalfjes praten|Piekeren|Mensen kijken|Sterrenkijken|Vogels spotten|Vasten|Ontspullen|Upcyclen|Wildzwemmen|Een nachtje doorhalen|Blokken voor een tentamen|Vissen naar complimentjes|Leugentje om bestwil|Advocaat van de duivel spelen|Voordringen|Op twee gedachten hinken|Driftbui|Iemand doodzwijgen|Cadeau doorgeven|Het uitmaken|Surpriseparty|Achter iemands rug praten|Huisoppassen|Geocachen|Hamsteren',
      },
      body: {
        k: 'Neus|Oor|Oog|Mond|Hand|Voet|Knie|Elleboog|Tand|Tong|Haar|Navel|Vinger|Duim|Teen|Schouder|Nek|Kin|Wang|Wenkbrauw|Wimpers|Vingernagel|Hart|Skelet|Wiebeltand|Blauwe plek|Snotneus|Hoest|Buikpijn|Sproeten|Spieren|Lippen|Hersenen|Bult op je hoofd|Waterpokken|Wimper|Pink|Hik|Boer laten|Schaafwond|Losse tand|Tranen|Medicijn|Teennagel|Knokkel|Handpalm|Vuist|Billen|Rug|Buik|Oogbal|Melktand|Paardenstaart|Vlecht|Knippen|Badtijd|Middagslaapje|Bedtijd|Groeien|Botten|Zweet|Snot|Verkoudheid|Oorpijn|Bloedneus|Geschaafde knie|Horen|Zien|Ruiken|Proeven',
        n: 'Pols|Enkel|Voorhoofd|Longen|Maag|Lever|Nier|Ruggengraat|Ribben|Schedel|Heup|Hiel|Oksel|Oorlel|Neusgat|Ooglid|Kuiltje|Bloed|Hartslag|Keelpijn|Hoofdpijn|Griep|Koorts|Gebroken arm|Verstuikte enkel|Zonnesteek|Blaar|Allergie|Inenting|Gips|Röntgenfoto|Beugel|Hechtingen|Kiespijn|Hoestdrank|Pijnstiller|Mitella|Vaccinatie|Griepprik|Controle|Splinter|Muggenbult|Spierpijn|Rekken en strekken|Gezond eten|Vitamines|Oogtest|Wachtkamer|Kuiltjes|Moedervlek|Rimpels|Grijs haar|Kaal hoofd|Baard|Snor|Bakkebaarden|Tatoeage|Piercing|Puistje|Slapende voet|Stijve nek|Rugpijn|Misselijkheid|Zeeziekte|Wagenziekte|Uitdroging|Coldpack|Verbandtrommel|Verband|Operatie|Ziekenhuisbed|Infuus|Bloedprikken|Weegschaal|Groeimeter|Yoga|Meditatie|Massage|Sauna|Powernap|Wondzalf',
        h: 'Blindedarm|Keelamandelen|Alvleesklier|Blaas|Adamsappel|Telefoonbotje|Achillespees|Sleutelbeen|Knieschijf|Verstandskies|Smaakpapillen|Trommelvlies|Stembanden|Luchtpijp|Bloeddruk|Hersenschudding|Migraine|Astma|Diabetes|Voedselvergiftiging|Slapend been|Kramp|Kippenvel|Whiplash|Narcose|MRI-scan|Puffer|Fysiotherapie|Antibiotica|Afweersysteem|Tennisarm|Bloeddonor|Spit|Amandelen|Milt|Nierstenen|Middenrif|Ruggenmerg|Ribbenkast|Bekken|Kraakbeen|Adrenaline|Insuline|Placebo|Verdoving|Kijkoperatie|Orgaandonor|Bloedtransfusie|Tinnitus|Slapeloosheid|Stofwisseling|Cholesterol|Immuunsysteem|Zenuwstelsel|Acupunctuur|Echo|DNA|Hamstring|Biceps|Triceps|Sixpack|Slokdarm|Galblaas|Schildklier|Netvlies|Pupil|Bijholtes|Hormonen|Endorfine|Darmflora|Reflex|Spiergeheugen|Linkshandig|Hypermobiel|Kleurenblindheid|Bijziend|Hypochonder|Second opinion|Bijwerkingen|Recept|Merkloos medicijn|Intensive care|Quarantaine|Pandemie|Groepsimmuniteit|Levensverwachting|BMI|Calorie|Eiwitshake|Periodiek vasten|Slaapapneu|Rusteloze benen|Lactose-intolerantie',
      },
      clothes: {
        k: 'T-shirt|Trui|Broek|Korte broek|Rok|Jurk|Jas|Regenjas|Laarzen|Sportschoenen|Pantoffels|Sandalen|Teenslippers|Badpak|Zwembroek|Badjas|Onderbroek|Wanten|Muts|Pet|Strikje|Riem|Stropdas|Hoodie|Maillot|Onesie|Verkleedkleren|Tutu|Halsketting|Armband|Haarspeldje|Rits|Broekzak|Cape|Zak|Knoop|Veters|Hemd|Verkleedpak|Capuchon|Oorwarmers|Haarspeld|Ketting|Ring|Zonnehoedje|Badmuts|Duikbril|Balletschoenen|Voetbalshirt|Schooluniform|Feestjurk|Prinsessenjurk|Superheldencape|Pruik|Feeënvleugels|Piratenhoed|Verkleedkist|Verschillende sokken|Antislipsokken|Pompommuts|Haarstrik|Klittenband|Skipak|Rompertje|Kleerhanger|Schoenendoos|Gevonden voorwerpen|Achterstevoren|Te groot|Modderlaarzen|Naamlabel|Knopen dichtdoen|Lievelingstrui|Regenponcho|Zakdoek',
        n: 'Spijkerbroek|Maatpak|Colbert|Vest|Legging|Poloshirt|Blouse|Bikini|Trouwjurk|Galajurk|Donsjas|Leren jas|Spijkerjasje|Fleecetrui|Coltrui|Croptop|Tuinbroek|Hoge hakken|Instappers|Oorbellen|Horloge|Vissershoedje|Zonnehoed|Bandana|Haarband|Scrunchie|Foute kersttrui|Schort|Wetsuit|Sokken in sandalen|Bodywarmer|Joggingbroek|Regenpak|Pak|Enkellaarsjes|Beanie|Uniform|Vintage|Kringloopwinkel|Paskamer|Kledinghanger|Strijkijzer|Naaimachine|Modeshow|Ontwerper|Uitverkoop|Prijskaartje|Kokerrok|Maxi-jurk|Hemdje|Chino|Cargobroek|Bomberjack|Spijkerjas|Pufferjas|Fleecevest|Snowboots|Loafers|Ballerina\'s|Sleehakken|Brogues|Honkbalpet|Shopper|Clutch|Haarelastiekje|Gescheurde spijkerbroek|Bijpassende outfit|Outfit van de dag|Shoppen|Personal shopper|Maatlabel|Schoenmaat|Vlek|Pluizenroller|Mottengaten|Tweedehands|Sneakers|Regenbroek|Zwemvest|Werkkleding',
        h: 'Smoking|Kilt|Kimono|Sari|Poncho|Sombrero|Baret|Hoge hoed|Bolhoed|Gleufhoed|Cowboyhoed|Korset|Monocle|Manchetknopen|Broche|Tiara|Sluier|Naaldhakken|Espadrilles|Mocassins|Trenchcoat|Duffelcoat|Olifantenpijpen|Lederhosen|Toga|Bivakmuts|Schoudervullingen|Plateauzolen|Ribstof|Schotse ruit|Stippen|Pailletten|Catwalk|Afdankertjes|Klederdracht|Hoepelrok|Bretels|Parka|Gilet|Culotte|Jumpsuit|Haute couture|Naaister|Borduurwerk|Fluweel|Ribfluweel|Denim|Linnen|Kasjmier|Polyester|Dresscode|Fast fashion|Capsulegarderobe|Afdankertje|Stomerij|Plastron|Bolero|Omslagdoek|Pashmina|Sarong|Dirndl|Boerka|Hoofddoek|Tulband|Fez|Panamahoed|Gympen|Muiltjes|Beenkappen|Jarretel|Onderrok|Kanten kraag|Wambuis|Wijde pijpen|Minirok|Mantelpak|Athleisure|Sweatshop|Plooien|Zoom|Revers|Volendammer muts|Zondagse kleren|Merkkleding|Namaaktas|Huurpak|Maatwerk|Confectie',
      },
      vehicles: {
        k: 'Auto|Bus|Trein|Vliegtuig|Helikopter|Boot|Schip|Tractor|Brandweerauto|Politieauto|Ambulance|Taxi|Motorfiets|Vrachtwagen|Graafmachine|Vuilniswagen|Driewieler|Zeilboot|Roeiboot|Raceauto|Tram|Dubbeldekker|Schoolbus|Paard en wagen|Loopfiets|Skelter|Betonmixer|Autogordel|Stuur|Wiel|Kiepwagen|Takelwagen|Kano|Motor|Bulldozer|IJscowagen|Rubberbootje|Zijwieltjes|Fietshelm|Treinkaartje|Parkeerplaats|Benzine|Lekke band|Plassen spatten|Betonmolen|Trapauto|Snelheidsmeter|Tuut tuut|Chauffeur|Fietsenrek|Fietspomp|Fietsstoeltje',
        n: 'Veerpont|Cruiseschip|Luxe jacht|Speedboot|Waterscooter|Kabelbaan|Skilift|Gondel|Metro|Camper|Limousine|Cabrio|Elektrische auto|Scootmobiel|Brommer|Tandem|Eenwieler|Fatbike|Zweefvliegtuig|Privéjet|Straaljager|Intercity|Rotonde|File|Verkeersdrempel|Rijexamen|Lesauto|Fietspad|Spitsuur|Wegwerkzaamheden|Handrem|Versnellingspook|Achteruitkijkspiegel|Claxon|Laadpaal|Parkeerbon|Rijles|Rijbewijs|Gordel|Reservewiel|Autowasstraat|Jacht|Lift|Nachttrein|Vertraging|Spits|Deelauto|Deelscooter|Riksja|Ruitenwissers|Koplampen|Richtingaanwijzer|Dashboard|Handschoenenkastje|Kofferbak|Motorkap|Uitlaat|Airbag|Parkeersensor|Achteruitrijden|Fileparkeren|Carpoolen|P+R|Woon-werkverkeer|Perron|Dienstregeling|Vertrekbord|Zoekgeraakte bagage|Douanecontrole|Plekje bij het raam|Gangpad|Beenruimte|Vliegtuigmaaltijd|Overboekt|Treinstoring|Bus in plaats van trein|Rolpad|Waterfiets',
        h: 'Hovercraft|Zeppelin|Tuktuk|Catamaran|Sleepboot|Containerschip|Olietanker|Vliegdekschip|Reddingsboot|IJsbreker|Spaceshuttle|Rondvaartboot|Quad|Sneeuwscooter|Postkoets|Strijdwagen|Concorde|Legertank|Monstertruck|Lijkwagen|Heftruck|Stoomwals|Raderboot|Vluchtstrook|Spoorwegovergang|Zwarte doos|Automatische piloot|Cruisecontrol|Dode hoek|Tolpoort|Duwbak|Platbodem|Snorfiets|Marsrover|Draagvleugelboot|Zweeftrein|Monorail|Kabelspoorweg|Paraglider|Watervliegtuig|Jumbojet|Hogesnelheidstrein|Hybride auto|Segway|Hoge bi|Seinhuis|Luchtverkeersleiding|Turbulentie|Cockpit|Tolweg|Versnellingsbak|Diesel|Koppeling|Gaspedaal|Toerenteller|Cilinder|Bougie|Grille|Katalysator|Turbo|Vierwielaandrijving|Stealthbommenwerper|Maanwagen|Raketlancering|Terugkeer in de dampkring|Geluidsbarrière|Geluidssnelheid|Landingsbaan|Verkeerstoren|Hangar|Straalmotor|Propeller|Roer|Bakboord en stuurboord|Knopen|Laadruim|Zeecontainer|Goederentrein|Slaaprijtuig|Restauratiewagen|Wisselstoring|Gladde sporen|Milieuzone|Apk|Blaastest|Verkeersagressie|Wegenbelasting|Kilometerheffing',
      },
      home: {
        k: 'Bankstel|Douche|Lamp|Voordeur|Trap|Eettafel|Oven|Kast|Achtertuin|Vloerkleed|Gordijnen|Zeep|Prullenbak|Brievenbus|Kledingkast|Dekbed|Boekenkast|Kraan|Lichtknopje|Speelgoedkist|Nachtlampje|Bloempot|Deurmat|Badspeeltjes|Badschuim|Opstapje|Kapstokhaakje|Voortuin|Tuinhek|Schutting|Aanrecht|Bank|Wastafel|Kleed|Dak|Schoorsteen|Achterdeur|Sleutelgat|Badeendje|Potje|Welterusten|Voorleesverhaal|Wieg|Box|Koelkastmagneet|Koektrommel|Hut bouwen|Kussenfort|Hamsterkooi|Hondenmand|Kattenluik|Bloemperk|Opblaaszwembad|Tuinkabouter|Vogelhuisje|Welkomstmat',
        n: 'Wasmand|Waslijn|Droger|Ladekast|Nachtkastje|Kapstok|Gang|Overloop|Vlizotrap|Radiator|Open haard|Afzuigkap|Dweil en emmer|Snijplank|Kruidenrek|Bestekla|Kliko|Terras|Sleutelkastje|Schoenenrek|Badmat|Douchegordijn|Wc-rol|Hoeslaken|Logeerkamer|Bijkeuken|Wasrek|Fruitschaal|Verwarming|Stopcontact|Deurklink|Reservesleutel|Oprit|Verhuiswagen|Verhuisdozen|Behang|Kwast|Gereedschapskist|Boormachine|Bouwpakket|Relaxstoel|Buren|Rommella|Ovenwanten|Slowcooker|Vriezer|Voorraadkast|Wijnrek|Salontafel|Fauteuil|Schommelstoel|Zitzak|Lichtsnoer|Fotolijst|Kamerplant|Deurstopper|Slaapbank|Thuiswerkplek|Badkamerweegschaal|Medicijnkastje|Jacuzzi|Vensterbankplant|Boodschappenlijstje|Doorgeefluik',
        h: 'Cv-ketel|Thermostaat|Meterkast|Watermeter|Dubbel glas|Plint|Isolatie|Vochtplek|Voegsel|Sifon|Ontstopper|Tochtstrip|Lampenkap|Dimmer|Vensterbank|Serre|Inloopkast|Dakkapel|Erker|Dakgoot|Regenpijp|Trapleuning|Vloerverwarming|Provisiekast|Schuifraam|Dakraam|Poef|Kookeiland|Behangplaksel|Ontvochtiger|Kalkaanslag|Hor|Rolluik|Zonnescherm|Hypotheek|Huisbaas|Huurder|Huur|Borg|Bezichtiging|Plattegrond|Aanbouw|Verbouwing|Zonnepanelen|Warmtepomp|Vocht|Schimmel|Lekkende kraan|Interieurontwerp|Feng shui|Minimalisme|Open keuken|Mantelzorgwoning|Twee-onder-een-kap|Rijtjeshuis|Bungalow|Penthouse|Tiny house|Slim huis|Videodeurbel|Inbraakalarm|Inboedelverzekering|Gemeentelijke belastingen|Huishouden|Lambrisering|Sierlijst|Topgevel|Portiek|Veranda|Pergola|Prieel|Rotstuin|Composthoop|Regenton|Septic tank|Hoofdkraan|Meterstand|Energierekening|Sluipverbruik|Accentmuur|Chesterfield|Chaise longue|Hemelbed|Kroonluchter|Wijnkelder|Thuisbioscoop|Mancave|Zelfbouw|Rijksmonument|Omgevingsvergunning|Vereniging van Eigenaren|Erfpacht|Kadaster|Hypotheekrente|Overwaarde',
      },
      holidays: {
        k: 'Kaarsjes|Cadeautjes|Paashaas|Halloween|Ballonnen|Feestmuts|Arreslee|Kampvuur|Strandvakantie|Emmer en schep|Slingers|Stoomboot|Verjaardagskaart|Sterretje|Marshmallows|Zomervakantie|Verkleedfeest|Eieren zoeken|Kerstman|Kinderfeestje|Kerstochtend|Paasontbijt|Verjaardagsfeest|Zwembadvakantie|Waterpark|Vakantiehuisje|Uitdeelzakje|Kerstliedjes|Verjaardag|Feesthoedje|Kerstmis|Pasen|Oud en nieuw|Feestje|Schminken|Piñata|Traktatie|Vakantie|Strandlaken|Emmer en schepje|Valentijn|Cadeautje inpakken|Wens doen|Logeerpartijtje|Pyjamafeestje|Goochelshow|Ballondier|IJstaart|Slingers ophangen|Arrenslee|Peperkoekmannetje|Verkleden|Griezelpak|Lampion|Krabbetjes vangen|Pootjebaden|Dagje uit|Achtbaan|Zwemparadijs|Schoolvakantie|Sneeuwdag|Zomerkamp',
        n: 'Oudejaarsavond|Oliebollen|Nieuwjaarsduik|Valentijnsdag|Moederdag|Vaderdag|Koningsdag|Oranje tompouce|Bevrijdingsdag|Carnaval|Kerstpakket|Kerstdiner|Kerstmarkt|Surprise|Sinterklaasgedicht|Lootjes trekken|Pakjesavond|Bruiloft|Vrijgezellenfeest|Kraamfeest|Instapkaart|Incheckbalie|Handbagage|Taxfree|Douane|Wereldstekker|Zonnebrand|Slippers|Luchtbed|Hotelkamer|Roomservice|All-inclusive|Souvenir|Ansichtkaart|Bruid|Bruidegom|Bruidsmeisje|Huwelijksreis|Jubileum|Champagne|Confetti|Uitnodiging|Gastenlijst|Gezelschapsspel|Barbecue|Optocht|Straatfeest|Aftellen|Maretak|Kersttrui|Tweede kerstdag|Roadtrip|Vakantieliefde|Goede voornemens|Appelflappen|Champagne om twaalf uur|Knalconfetti|Taarttopper|Fotohokje|Fotomuur|Plus één|Tafelschikking|Openingsdans|Bruidsboeket gooien|Bruidstaart|Ringdrager|Trouwgeloften|Receptie|Cadeaulijst|Bedankkaartje|Afscheidsborrel|Personeelsfeest|Schaatsbaan|Glühwein|Kerstverlichting|Paasbrood|Palmpasen|Hotelontbijt|Ligbed|Zwembadfeest|Laat uitchecken|Reisverzekering',
        h: 'Chanoeka|Divali|Suikerfeest|Chinees Nieuwjaar|Thanksgiving|Sint-Maarten|Driekoningen|Pinksteren|Aswoensdag|Goede Vrijdag|Witte Donderdag|Prinsjesdag|Dodenherdenking|Keti Koti|Verloren Maandag|Sint-Jan|Oktoberfest|Mardi Gras|Dag van de Doden|Sint-Patrick|Kerststal|Sinterklaasintocht|Pietenhuis|Bonte Avond|Transfer|Overstap|Bagageband|Vertrekhal|Paspoortcontrole|Visum|Reisschema|Pakketreis|Glamping|Interrail|Ramadan|Eerste april|Midzomer|Oogstfeest|Vastentijd|Bar mitswa|Doopfeest|Afscheidsreceptie|Condoleance|Gemaskerd bal|Gala|Banket|Speech|Ceremoniemeester|Tussenjaar|Interrailen|Vakantie in eigen land|Stedentrip|Timeshare|Cruise|Safari|Pelgrimstocht|Bucketlist|Hemelvaart|Hemelvaartsdag|Allerheiligen|Allerzielen|Adventskrans|Midwinterhoorn|Meiboom|Dag van de Arbeid|Holi|Songkran|Rosj Hasjana|Jom Kipoer|Pesach|Kwanzaa|Cinco de Mayo|Quatorze juillet|Gouden bruiloft|Zilveren jubileum|Quinceañera|Sweet sixteen|Gala-avond|Diploma-uitreiking|Ontgroening|Cadeau-etiquette|Massatoerisme|Vakantiespreiding|Brugdag|Carnavalsoptocht|Elfde van de elfde|Prins Carnaval|Braderie|Bloemencorso|Sail Amsterdam',
      },
      fantasy: {
        k: 'Heks|Tovenaar|Fee|Zeemeermin|Reus|Trol|Elf|Kabouter|Spook|Vliegend tapijt|Geest uit de fles|Wonderlamp|Goede fee|Glazen muiltje|Vergiftigde appel|Peperkoekhuisje|Bonenstaak|Gouden ei|Glazen bol|Bezemsteel|Heksenketel|Toverboek|Heksenhoed|Toverspiegel|Kikkerprins|Drie biggetjes|Grote boze wolf|Toverbonen|Feeënstof|Wensput|Gans met de gouden eieren|Prinses op de erwt|Monster|Schat|Toverketel|Toverspreuk|Pompoenkoets|Tandenfee|Toverhoed|Konijn uit de hoed|Vleugels|Pratende dieren|Tinnen soldaatje|Betoverd kasteel|IJspaleis|Sneeuwkoningin|Zeeheks|Kleine zeemeermin|Drie beren|Lelijke eendje|Rattenvanger|Heksenkring|Toverbos|Regenboogbrug|Drakenei|Babydraakje|Lief spookje|Spookkasteel|Heksenkat|Toverwoord|Hocus pocus|Er was eens|Sprookjesbos|Langnek',
        n: 'Feniks|Pegasus|Centaur|Minotaurus|Cycloop|Griffioen|Kraken|Weerwolf|Vampier|Zombie|Mummie|Boeman|Dwerg|Leprechaun|Pot met goud|Zeeslang|Monster van Loch Ness|Bigfoot|Yeti|Sfinx|Medusa|Zeus|Poseidon|Thor|Odin|Atlantis|Excalibur|Koning Arthur|Merlijn|Heilige graal|Toverdrank|Onzichtbaarheidsmantel|Zevenmijlslaarzen|Raponsje|Gelaarsde Kat|Kobold|Zeemonster|Vloek|Tijdmachine|Betoverd bos|Honderdjarige slaap|Boze stiefmoeder|Boze heks|Pratende boom|Gedaanteverwisselaar|Superkracht|Teleporteren|Portaal|Voorspelling|Zoektocht|Held|Schurk|Hulpje|Geheime gang|Verborgen deur|Toverschool|Waarzegster|Wens|Nog lang en gelukkig|Blauwbaard|De nieuwe kleren van de keizer|De prinses op de erwt|Duimelijntje|Jaap en de bonenstaak|Aladdin|Ali Baba|Sinbad|Duizend-en-een-nacht|Gebroeders Grimm|Hans Christian Andersen|Moeder de Gans|Moraal van het verhaal|Gouden gans|Tafeltje-dek-je|Wensster|Drie wensen|Sprookjeskasteel|Torenkamer|Drakendoder|Jonkvrouw in nood|Ridder op het witte paard|Toverzwaard|Kristallen grot|Zwevend eiland|Onderwaterrijk|Wolkenrijk|IJsdraak|Liefdesdrankje|Kus van ware liefde|Holle Bolle Gijs|Fata Morgana|Vliegende Hollander|Klabautermann',
        h: 'Doos van Pandora|Achilleshiel|Olympus|Hades|Athena|Apollo|Aphrodite|Ares|Hermes|Artemis|Loki|Walhalla|Walkure|Odysseus|Icarus|Prometheus|Narcissus|Koning Midas|Gulden Vlies|Labyrint|Sirene|Banshee|Basilisk|Hydra|Chimaera|Cerberus|Harpij|Nimf|Sater|Wisselkind|Dubbelganger|Levenselixer|Steen der wijzen|Alchemist|Tovenaarsleerling|Magiër|Necromancer|Camelot|Avalon|Golem|Witte Wieven|Weerwolfvloek|Rune|Amulet|Talisman|Orakel|Parallel universum|Dystopie|Utopie|Volksverhaal|Fabel|Achilles|Paard van Troje|Pan|Schikgodinnen|Onderwereld|Elysium|El Dorado|Shangri-La|Verloren stad|Duistere heerser|De uitverkorene|Zwaard in de steen|Ronde Tafel|Vrouwe van het Meer|Morgana|Baba Jaga|Vuurvogel|Djinn|Kitsune|Dwaallicht|Wendigo|Selkie|Witte Juffer|Nikker|Waternimf|Elfenhof',
      },
      tech: {
        k: 'Computer|Mobiele telefoon|Computermuis|Spelcomputer|Fototoestel|Selfie|Internet|E-mail|YouTube|Minecraft|Roblox|Luidspreker|Beeldscherm|Touchscreen|App|Downloaden|Joystick|Controller|Bluetoothspeaker|Spraakbericht|Videospelletje|Sms\'je|Robotstofzuiger|Digitale klok|Speelgoedrobot|Bestuurbare auto|Zaklamp-app|Fotofilter|Gamestoel|Smart-tv|E-book|Telefoonhoesje|Spelletjescomputer|Videogame|Foto|Kabel|Stekker|Scherm|Knop|Swipen|Appje|Beltoon|Volume|Liken|Sticker|Game over|Level omhoog|Hoogste score|Laden|Tekenapp|Opladen|Aan-uitknop|Gamen|Oplaadkabel|Oortjes|Schermbeveiliging|Achtergrond|Icoontje|Map|Verwijderen|Opslaan|Afdrukken|Scannen|Muismat|Spatiebalk|Hoofdletters|Smiley|Duim omhoog|Gif|Tekentablet|Pratend speelgoed|Typen|Online spelletje|Gamingheadset|Kindertablet|Spelcassette|Handheld|Batterij bijna leeg|Geen bereik|Volumeknop|Thuisknop|Vergrendelscherm|Filmpje|Computerspel|Toetsen|Opnieuw proberen',
        n: 'Smartphone|Sociale media|Selfiestick|Zoekmachine|Website|Browser|Wachtwoordmanager|Cloudopslag|Streamen|Online winkelen|Contactloos betalen|Slimme speaker|Spraakassistent|E-reader|Webcam|Router|Software-update|Groepsapp|Computervirus|Vlog|Likeknop|Volger|Melding|Vliegtuigmodus|Donkere modus|Gps|Navigatiesysteem|Stappenteller|3D-printer|Elektrische step|Zelfrijdende auto|DigiD|Tikkie|Selfiemodus|Draadloze oordopjes|Livestream|Schermtijd|Internetbankieren|Geheugenkaart|Update|Herstarten|Pop-up|Cookies|Gebruikersnaam|Profielfoto|Volgers|Ontvolgen|Trending|Viraal gaan|E-sports|Kopiëren en plakken|Ongedaan maken|App Store|In-app-aankoop|Abonnement|Gratis proefperiode|Adblocker|Winkelmandje|Track-and-trace|Online recensie|Vijf sterren|Reacties|Privébericht|Gezien|Is aan het typen|Blauwe vinkjes|Laatst gezien|Statusupdate|Stories|Filter|Faceswap|Fotobewerking|Cloudback-up|Synchroniseren|Offline|Databundel|Roaming|Hotspot|Slimme stekker|Slimme lampen|Babyfoon|Dashcam|Actiecamera|Ringlamp|Greenscreen|Streamingdienst|Spoiler|Pauzeknop|Thuiswerken|Videovergadering|Schermdelen',
        h: 'Algoritme|Blockchain|Cryptomunt|Phishing|Tweestapsverificatie|Firewall|Vpn|Versleuteling|Captcha|Bandbreedte|Breedband|Glasvezel|5G|Internet of Things|Besturingssysteem|Open source|Programmeren|Bug|Bètaversie|Pixel|Resolutie|Megabyte|Gigabyte|Processor|Moederbord|Harde schijf|Cloudcomputing|Datacenter|Server|Domeinnaam|Url|Meme|Virale video|Clickbait|Deepfake|Chatbot|Machine learning|Augmented reality|Metaverse|Quantumcomputer|Supercomputer|Malware|Ransomware|Virusscanner|Back-up|Cyberaanval|Debuggen|Broncode|Bluetooth|IP-adres|Zoekmachineoptimalisatie|Big data|Privacy-instellingen|Algemene voorwaarden|Patch|Microchip|Halfgeleider|Siliciumchip|Lithiumbatterij|Vingerafdrukscanner|Gezichtsherkenning|Datalek|Encryptiesleutel|End-to-end-versleuteling|Zero-day|Botnet|DDoS-aanval|Social engineering|Identiteitsfraude|Wachtwoordlek|Dark web|Cryptowallet|Bitcoin minen|NFT|Smart contract|API|Database|Spreadsheetformule|Programmeertaal|Opensourcesoftware|Versiebeheer|Bugbounty|Hackathon|Start-up|Unicorn|Durfkapitaal|Techreus|Wet van Moore|Turingtest|Neuraal netwerk|Taalmodel|Prompt|Hallucinatie|Robotica|Exoskelet|3D-printen|Nanotechnologie|Zeekabel|E-waste|Phishingmail',
      },
      history: {
        k: 'Dinosaurussen|Holbewoners|Kasteelmuur|Ridders in harnas|Piraten|Vikingen|Romeinen|Steentijd|Het wiel|Vuur|Schatkaart|Zwaard en schild|Kroonjuwelen|Grottekening|Eerste vliegtuig|Oude munten|Spinnewiel|Postduif|Romeinse soldaat|Ophaalbrug|Slotgracht|Farao|Ridderzwaard|Kanonskogel|Piramide|Grotschildering|Zwaard|Schild|Troon|Oude kaart|Zeilschip|Koets|Kaarslicht|Inktpot|Perkamentrol|Fakkel|Toren|Kerker|Pijl en boog|Schatgraver|Nar|Kasteelkeuken|Feestmaal|Riddersaal|Boodschapper|Ruiter|Boerenkar|Waterput|Oude brug|Ruïne|Standbeeld|Monument|Oude munt|Oude foto|Speelgoed van opa|Schoolbord|Lei|Olielamp|Kandelaar|Verrekijker|Galjoen|Schipbreuk|Flessenpost|Boerderij van vroeger|Ridderhelm',
        n: 'Oude Egypte|Oude Grieken|Romeinse Rijk|Middeleeuwen|Renaissance|Industriële revolutie|IJzertijd|Bronstijd|Boekdrukkunst|Stoommachine|Gebroeders Wright|Christoffel Columbus|Julius Caesar|Toetanchamon|Hiërogliefen|Gouden Eeuw|VOC|Tachtigjarige Oorlog|Watersnoodramp|Achterhuis|Zijderoute|Wilde Westen|Telegraaf|Ruimtewedloop|Spoetnik|Kruistochten|Pest|Gutenberg|Beeldenstorm|Vikingschip|Bataven|Hanze|Atlantikwall|Nachtwacht|Oude Rome|IJstijd|Goudkoorts|Cowboys|Maya\'s|Samoerai|Ninja|Keizer|Eerste Wereldoorlog|Tweede Wereldoorlog|Eerste auto|Zwart-witfoto|Stomme film|Belegering|Koningshuis|Revolutie|Onafhankelijkheid|Verdrag|Museum|Tijdcapsule|Hunebedden|Steencirkel|Grafheuvel|Romeinse weg|Aquaduct|Amfitheater|Legionair|Senaat|Democratie|Filosoof|Monnik|Klooster|Kathedraal|Steekspel|Familiewapen|Banier|Schildknaap|Kasteelheer|Lijfeigene|Heksenjacht|Specerijenhandel|Handelspost|Telegram|Stoomschip|Luchtalarm|Schuilkelder|Distributiebon|Onderduiken|Bevrijding|Hippies|Disco-tijd|Millenniumbug',
        h: 'Slag om Hastings|Spaanse Armada|Unie van Utrecht|Slag bij Nieuwpoort|Leidens Ontzet|Hollandse Waterlinie|Tulpenmanie|Rampjaar|Van Leeuwenhoek|Franse Revolutie|Bataafse Republiek|Belgische Revolutie|Leopold I|Guldensporenslag|Bourgondiërs|Zuiderzeewerken|Marco Polo|Djengis Khan|Leonardo da Vinci|Galileo Galilei|Isaac Newton|Nelson Mandela|Martin Luther King|Koude Oorlog|IJzeren Gordijn|Steen van Rosetta|Terracottaleger|Azteken|Inca\'s|Reformatie|Penicilline|Magna Carta|Zwarte Dood|Honderdjarige Oorlog|Verlichting|Napoleontische oorlogen|Slag bij Waterloo|Victoriaanse tijd|Britse Rijk|Slavenhandel|Afschaffing van de slavernij|Suffragettes|Crisis van de jaren dertig|Beurskrach van 1929|D-Day|Holocaust|Marshallplan|Cubacrisis|Apartheid|Val van de Muur|Byzantijnse Rijk|Ottomaanse Rijk|Mongoolse Rijk|Feodalisme|Kolonialisme|Wapenstilstand|Dynastie|Archeologie|Hongerwinter|Mesopotamië|Babylon|Hammurabi|Soemeriërs|Feniciërs|Carthago|Hannibal|Spartanen|Slag bij Thermopylae|Pax Romana|Val van Rome|Heilige Roomse Rijk|Medici|Maarten Luther|Dertigjarige Oorlog|Vrede van Münster|Boston Tea Party|Onafhankelijkheidsverklaring|Amerikaanse Burgeroorlog|Abraham Lincoln|Russische Revolutie|Verdrag van Versailles|Volkenbond|Weimarrepubliek|Spaanse Burgeroorlog|Manhattanproject|Hiroshima|Verenigde Naties|Koreaanse Oorlog|Vietnamoorlog|Praagse Lente|Tiananmen|Politionele acties|Slag om Arnhem|Grondwet van 1848',
      },
    },
  };
  const CATS = [
    ['people', T('People', 'Personen')], ['places', T('Places', 'Plaatsen')], ['things', T('Things', 'Dingen')],
    ['screen', T('Films & TV', 'Films & tv')], ['food', T('Food & drink', 'Eten & drinken')], ['sports', T('Sports & games', 'Sport & spel')],
    ['animals', T('Animals', 'Dieren')], ['jobs', T('Jobs', 'Beroepen')], ['music', T('Music', 'Muziek')],
    ['nature', T('Nature & weather', 'Natuur & weer')], ['actions', T('Things people do', 'Bezigheden')],
    ['body', T('Body & health', 'Lichaam & gezondheid')], ['clothes', T('Clothes & fashion', 'Kleding & mode')], ['vehicles', T('Transport', 'Vervoer')],
    ['home', T('At home', 'In huis')], ['holidays', T('Parties & holidays', 'Feest & vakantie')], ['fantasy', T('Fairy tales & magic', 'Sprookjes & magie')],
    ['tech', T('Tech & internet', 'Techniek & internet')], ['history', T('History', 'Geschiedenis')],
  ];
  const CAT_KEYS = CATS.map((c) => c[0]);
  const FIRST_CATS = ['people', 'places', 'things', 'screen', 'food', 'sports', 'animals'];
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
    { name: T('Purple Unicorns', 'Paarse Eenhoorns'), emoji: '🦄', color: 'var(--p-purple)' },
    { name: T('Orange Tigers', 'Oranje Tijgers'), emoji: '🐯', color: 'var(--p-orange)' },
    { name: T('Pink Octopuses', 'Roze Octopussen'), emoji: '🐙', color: 'var(--p-pink)' },
    { name: T('Teal Turtles', 'Turquoise Schildpadden'), emoji: '🐢', color: 'var(--p-teal)' },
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
  .expl-count, .expl-step { display: flex; align-items: center; gap: 10px; font-size: 14px; color: var(--muted); }
  .expl-count b, .expl-step b { min-width: 1.6em; text-align: center; font-size: 18px; color: var(--ink); font-variant-numeric: tabular-nums; }
  .expl-count .btn, .expl-step .btn { width: 44px; height: 44px; padding: 0; justify-content: center; font-size: 22px; line-height: 1; }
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
        App.sfx.bell();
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
    changes: [{ by: 'IAMichan', date: '2026-12-15', what: T('Ticking off a word is silent now: during a turn the only sound is the bell when the time is up.', 'Een woord aantikken is nu stil: tijdens een beurt klinkt alleen de bel als de tijd om is.') }, { by: 'IAMichan', date: '2026-12-13', what: T('Over 6,000 new words, and twelve new categories, from jobs and music to fairy tales and history.', 'Ruim 6000 nieuwe woorden, en twaalf nieuwe categorieën, van beroepen en muziek tot sprookjes en geschiedenis.') }, { by: 'IAMichan', date: '2026-12-13', what: T('Pick your own icon for every team, next to its own name.', 'Kies voor elk team je eigen icoon, naast een eigen naam.') }, { by: 'IAMichan', date: '2026-12-09', what: T('Big screen: the TV keeps time and score, only the explainer\'s phone shows the words.', 'Groot scherm: de tv houdt tijd en stand bij, alleen de telefoon van de uitlegger toont de woorden.') }, { by: 'IAMichan', date: '2026-12-09', what: T('Set up a game step by step: one question per screen, then an overview with Change and Start.', 'Stel een potje stap voor stap in: één vraag per scherm, daarna een overzicht met Wijzig en Start.') }],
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
        /* A saved choice with every category of before (December 2026) also gets the categories added since. */
        cats: Array.isArray(savedCats) && !FIRST_CATS.every((k) => savedCats.includes(k)) ? savedCats.filter((k) => CAT_KEYS.includes(k)) : CAT_KEYS.slice(),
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
      const maxTeams = ps ? Math.min(TEAMS.length, Math.floor(ps.length / 2)) : TEAMS.length;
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
        /* Number of teams: a − n + stepper (2 up to 8, or as many as the players allow). */
        let teamSeg = null;
        if (maxTeams > 2) {
          const n = h('b', { 'aria-live': 'polite' }, String(nTeams));
          const less = h('button', { type: 'button', class: 'btn', 'aria-label': T('One team fewer', 'Eén team minder'), onclick: () => setTeams(nTeams - 1) }, '−');
          const more = h('button', { type: 'button', class: 'btn', 'aria-label': T('One team more', 'Eén team meer'), onclick: () => setTeams(nTeams + 1) }, '+');
          const sync = () => { n.textContent = String(nTeams); less.disabled = nTeams <= 2; more.disabled = nTeams >= maxTeams; };
          function setTeams(v) {
            v = Math.max(2, Math.min(maxTeams, v));
            if (v === nTeams) return;
            nTeams = v; ctx.setSetting('teams', v);
            if (picking >= nTeams) picking = -1;
            if (ps) { reSplit(); savePlayers(); }
            sync(); drawTeams(); ctx.sfx.tap();
          }
          sync();
          teamSeg = h('div', { class: 'expl-step', role: 'group', 'aria-label': T('Number of teams', 'Aantal teams') }, less, n, more);
        }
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
          // no sound while selecting: the only sound during a turn is the bell when the time is up
          if (x.ok) ctx.vibrate(25);
          got.textContent = String(nGot());
          if (nextT) { clearTimeout(nextT); nextT = null; }
          if (card.every((c) => c.ok)) {
            nextT = ctx.timeout(() => {
              nextT = null;
              if (phase !== 'play' || !card.every((c) => c.ok)) return;
              full++;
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
            ctx.sfx.bell();
            ctx.vibrate([80, 60, 80, 60, 300]);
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
