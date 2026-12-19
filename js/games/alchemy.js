/* Alchemy: an element-combining discovery game. Start with Water, Fire, Earth and Air,
   and mix pairs of elements (including an element with itself) to discover 120 creations
   across Nature, Life, Craft, Tech and Myth.
   - Free play: persistent discovery encyclopedia with smart hints, search, filters and recipe book.
   - Challenge / Daily / Duel / Levels: craft a specific target element in as few combinations as possible. */
(function (App) {
  'use strict';
  const T = App.T;

  /* ---------- catalog (120 elements) ---------- */
  // [id, English, Dutch, emoji, category]
  const ELEMENTS = [
    // Nature (34)
    ['water', 'Water', 'Water', '💧', 'nature'],
    ['fire', 'Fire', 'Vuur', '🔥', 'nature'],
    ['earth', 'Earth', 'Aarde', '🌍', 'nature'],
    ['air', 'Air', 'Lucht', '🌬️', 'nature'],
    ['steam', 'Steam', 'Stoom', '♨️', 'nature'],
    ['mud', 'Mud', 'Modder', '🟤', 'nature'],
    ['lava', 'Lava', 'Lava', '☄️', 'nature'],
    ['dust', 'Dust', 'Stof', '🌫️', 'nature'],
    ['rain', 'Rain', 'Regen', '🌧️', 'nature'],
    ['wind', 'Wind', 'Wind', '💨', 'nature'],
    ['sea', 'Sea', 'Zee', '🌊', 'nature'],
    ['stone', 'Stone', 'Steen', '🪨', 'nature'],
    ['cloud', 'Cloud', 'Wolk', '☁️', 'nature'],
    ['sky', 'Sky', 'Hemel', '🌤️', 'nature'],
    ['sand', 'Sand', 'Zand', '🏖️', 'nature'],
    ['clay', 'Clay', 'Klei', '🏺', 'nature'],
    ['mountain', 'Mountain', 'Berg', '⛰️', 'nature'],
    ['volcano', 'Volcano', 'Vulkaan', '🌋', 'nature'],
    ['island', 'Island', 'Eiland', '🏝️', 'nature'],
    ['desert', 'Desert', 'Woestijn', '🏜️', 'nature'],
    ['storm', 'Storm', 'Storm', '⛈️', 'nature'],
    ['lightning', 'Lightning', 'Bliksem', '🌩️', 'nature'],
    ['rainbow', 'Rainbow', 'Regenboog', '🌈', 'nature'],
    ['snow', 'Snow', 'Sneeuw', '❄️', 'nature'],
    ['ice', 'Ice', 'IJs', '🧊', 'nature'],
    ['sun', 'Sun', 'Zon', '☀️', 'nature'],
    ['moon', 'Moon', 'Maan', '🌙', 'nature'],
    ['star', 'Star', 'Ster', '⭐', 'nature'],
    ['comet', 'Comet', 'Komeet', '🌠', 'nature'],
    ['galaxy', 'Galaxy', 'Sterrenstelsel', '🌌', 'nature'],
    ['coal', 'Coal', 'Steenkool', '⚫', 'nature'],
    ['diamond', 'Diamond', 'Diamant', '💎', 'nature'],
    ['crystal', 'Crystal', 'Kristal', '💠', 'nature'],
    ['swamp', 'Swamp', 'Moeras', '🪷', 'nature'],

    // Life (25)
    ['plant', 'Plant', 'Plant', '🌱', 'life'],
    ['grass', 'Grass', 'Gras', '🌿', 'life'],
    ['flower', 'Flower', 'Bloem', '🌸', 'life'],
    ['tree', 'Tree', 'Boom', '🌳', 'life'],
    ['forest', 'Forest', 'Bos', '🌲', 'life'],
    ['cactus', 'Cactus', 'Cactus', '🌵', 'life'],
    ['mushroom', 'Mushroom', 'Paddenstoel', '🍄', 'life'],
    ['wheat', 'Wheat', 'Tarwe', '🌾', 'life'],
    ['fruit', 'Fruit', 'Fruit', '🍎', 'life'],
    ['life', 'Life', 'Leven', '🧬', 'life'],
    ['egg', 'Egg', 'Ei', '🥚', 'life'],
    ['fish', 'Fish', 'Vis', '🐟', 'life'],
    ['bird', 'Bird', 'Vogel', '🐦', 'life'],
    ['frog', 'Frog', 'Kikker', '🐸', 'life'],
    ['snake', 'Snake', 'Slang', '🐍', 'life'],
    ['wolf', 'Wolf', 'Wolf', '🐺', 'life'],
    ['dog', 'Dog', 'Hond', '🐶', 'life'],
    ['cow', 'Cow', 'Koe', '🐄', 'life'],
    ['horse', 'Horse', 'Paard', '🐴', 'life'],
    ['bee', 'Bee', 'Bij', '🐝', 'life'],
    ['butterfly', 'Butterfly', 'Vlinder', '🦋', 'life'],
    ['whale', 'Whale', 'Walvis', '🐋', 'life'],
    ['penguin', 'Penguin', 'Pinguïn', '🐧', 'life'],
    ['human', 'Human', 'Mens', '🧑', 'life'],
    ['dinosaur', 'Dinosaur', 'Dinosaurus', '🦖', 'life'],

    // Craft (26)
    ['salt', 'Salt', 'Zout', '🧂', 'craft'],
    ['brick', 'Brick', 'Baksteen', '🧱', 'craft'],
    ['wood', 'Wood', 'Hout', '🪵', 'craft'],
    ['tool', 'Tool', 'Gereedschap', '🛠️', 'craft'],
    ['house', 'House', 'Huis', '🏠', 'craft'],
    ['village', 'Village', 'Dorp', '🏘️', 'craft'],
    ['castle', 'Castle', 'Kasteel', '🏰', 'craft'],
    ['lighthouse', 'Lighthouse', 'Vuurtoren', '🗼', 'craft'],
    ['glass', 'Glass', 'Glas', '🪟', 'craft'],
    ['mirror', 'Mirror', 'Spiegel', '🪞', 'craft'],
    ['paper', 'Paper', 'Papier', '📄', 'craft'],
    ['book', 'Book', 'Boek', '📖', 'craft'],
    ['boat', 'Boat', 'Boot', '⛵', 'craft'],
    ['ship', 'Ship', 'Schip', '🚢', 'craft'],
    ['wheel', 'Wheel', 'Wiel', '🛞', 'craft'],
    ['sword', 'Sword', 'Zwaard', '⚔️', 'craft'],
    ['gold', 'Gold', 'Goud', '🪙', 'craft'],
    ['crown', 'Crown', 'Kroon', '👑', 'craft'],
    ['flour', 'Flour', 'Meel', '🥣', 'craft'],
    ['bread', 'Bread', 'Brood', '🍞', 'craft'],
    ['milk', 'Milk', 'Melk', '🥛', 'craft'],
    ['cheese', 'Cheese', 'Kaas', '🧀', 'craft'],
    ['honey', 'Honey', 'Honing', '🍯', 'craft'],
    ['cake', 'Cake', 'Taart', '🎂', 'craft'],
    ['pizza', 'Pizza', 'Pizza', '🍕', 'craft'],
    ['music', 'Music', 'Muziek', '🎵', 'craft'],

    // Tech (19)
    ['energy', 'Energy', 'Energie', '⚡', 'tech'],
    ['metal', 'Metal', 'Metaal', '🔩', 'tech'],
    ['electricity', 'Electricity', 'Elektriciteit', '🔌', 'tech'],
    ['lightbulb', 'Lightbulb', 'Gloeilamp', '💡', 'tech'],
    ['magnet', 'Magnet', 'Magneet', '🧲', 'tech'],
    ['compass', 'Compass', 'Kompas', '🧭', 'tech'],
    ['hourglass', 'Hourglass', 'Zandloper', '⏳', 'tech'],
    ['clock', 'Clock', 'Klok', '🕰️', 'tech'],
    ['gear', 'Gear', 'Tandwiel', '⚙️', 'tech'],
    ['battery', 'Battery', 'Batterij', '🔋', 'tech'],
    ['train', 'Train', 'Trein', '🚂', 'tech'],
    ['car', 'Car', 'Auto', '🚗', 'tech'],
    ['airplane', 'Airplane', 'Vliegtuig', '✈️', 'tech'],
    ['rocket', 'Rocket', 'Raket', '🚀', 'tech'],
    ['satellite', 'Satellite', 'Satelliet', '🛰️', 'tech'],
    ['telescope', 'Telescope', 'Telescoop', '🔭', 'tech'],
    ['computer', 'Computer', 'Computer', '💻', 'tech'],
    ['robot', 'Robot', 'Robot', '🤖', 'tech'],
    ['internet', 'Internet', 'Internet', '🌐', 'tech'],

    // Myth & Cosmos (16)
    ['magic', 'Magic', 'Magie', '✨', 'magic'],
    ['potion', 'Potion', 'Toverdrank', '🧪', 'magic'],
    ['wand', 'Wand', 'Toverstaf', '🪄', 'magic'],
    ['wizard', 'Wizard', 'Tovenaar', '🧙', 'magic'],
    ['dragon', 'Dragon', 'Draak', '🐉', 'magic'],
    ['unicorn', 'Unicorn', 'Eenhoorn', '🦄', 'magic'],
    ['mermaid', 'Mermaid', 'Zeemeermin', '🧜', 'magic'],
    ['ghost', 'Ghost', 'Spook', '👻', 'magic'],
    ['vampire', 'Vampire', 'Vampier', '🧛', 'magic'],
    ['fairy', 'Fairy', 'Fee', '🧚', 'magic'],
    ['golem', 'Golem', 'Golem', '🗿', 'magic'],
    ['kraken', 'Kraken', 'Kraken', '🐙', 'magic'],
    ['alien', 'Alien', 'Ruimtewezen', '👽', 'magic'],
    ['time', 'Time', 'Tijd', '⌛', 'magic'],
    ['civilization', 'Civilization', 'Beschaving', '🌆', 'magic'],
    ['alchemy', 'Alchemy', 'Alchemie', '⚗️', 'magic'],
  ];

  const ROOTS = ['water', 'fire', 'earth', 'air'];
  const CATS = [
    ['all', 'All', 'Alles', 'var(--ink)'],
    ['nature', 'Nature', 'Natuur', 'var(--p-teal)'],
    ['life', 'Life', 'Leven', 'var(--p-green)'],
    ['craft', 'Craft', 'Ambacht', 'var(--p-orange)'],
    ['tech', 'Tech', 'Techniek', 'var(--p-blue)'],
    ['magic', 'Myth', 'Mythe', 'var(--p-purple)'],
  ];
  const CAT_COL = {
    nature: 'var(--p-teal)',
    life: 'var(--p-green)',
    craft: 'var(--p-orange)',
    tech: 'var(--p-blue)',
    magic: 'var(--p-purple)',
  };

  /* ---------- recipes (314 order-independent pairs) ---------- */
  const RECIPES = [
    // Basic Nature
    ['water', 'fire', 'steam'],
    ['water', 'earth', 'mud'],
    ['earth', 'fire', 'lava'],
    ['earth', 'air', 'dust'],
    ['water', 'air', 'rain'],
    ['air', 'air', 'wind'],
    ['water', 'water', 'sea'],
    ['earth', 'earth', 'mountain'],
    ['fire', 'air', 'energy'],

    // Secondary Nature
    ['lava', 'water', 'stone'],
    ['lava', 'air', 'stone'],
    ['air', 'steam', 'cloud'],
    ['rain', 'air', 'cloud'],
    ['air', 'cloud', 'sky'],
    ['wind', 'cloud', 'sky'],
    ['stone', 'wind', 'sand'],
    ['stone', 'air', 'sand'],
    ['stone', 'water', 'sand'],
    ['mud', 'sand', 'clay'],
    ['mud', 'stone', 'clay'],
    ['lava', 'mountain', 'volcano'],
    ['lava', 'earth', 'volcano'],
    ['fire', 'mountain', 'volcano'],
    ['sea', 'earth', 'island'],
    ['sea', 'volcano', 'island'],
    ['sea', 'sand', 'island'],
    ['sand', 'sand', 'desert'],
    ['sand', 'sun', 'desert'],
    ['cloud', 'energy', 'storm'],
    ['rain', 'wind', 'storm'],
    ['cloud', 'rain', 'storm'],
    ['storm', 'energy', 'lightning'],
    ['storm', 'fire', 'lightning'],
    ['cloud', 'fire', 'lightning'],
    ['fire', 'sky', 'sun'],
    ['energy', 'sky', 'sun'],
    ['stone', 'sky', 'moon'],
    ['earth', 'sky', 'moon'],
    ['sky', 'sun', 'star'],
    ['sky', 'dust', 'star'],
    ['sky', 'diamond', 'star'],
    ['rain', 'sun', 'rainbow'],
    ['water', 'sun', 'rainbow'],
    ['cloud', 'sun', 'rainbow'],
    ['cloud', 'mountain', 'snow'],
    ['rain', 'mountain', 'snow'],
    ['snow', 'water', 'ice'],
    ['snow', 'wind', 'ice'],
    ['snow', 'stone', 'ice'],
    ['star', 'ice', 'comet'],
    ['star', 'fire', 'comet'],
    ['stone', 'star', 'comet'],
    ['star', 'star', 'galaxy'],
    ['plant', 'stone', 'coal'],
    ['plant', 'mountain', 'coal'],
    ['wood', 'earth', 'coal'],
    ['coal', 'mountain', 'diamond'],
    ['coal', 'lava', 'diamond'],
    ['coal', 'fire', 'diamond'],
    ['glass', 'stone', 'crystal'],
    ['ice', 'stone', 'crystal'],
    ['sand', 'lightning', 'crystal'],
    ['mud', 'plant', 'swamp'],
    ['mud', 'grass', 'swamp'],
    ['water', 'grass', 'swamp'],

    // Life
    ['rain', 'earth', 'plant'],
    ['mud', 'sun', 'plant'],
    ['plant', 'earth', 'grass'],
    ['plant', 'rain', 'grass'],
    ['plant', 'sun', 'flower'],
    ['plant', 'rainbow', 'flower'],
    ['plant', 'plant', 'tree'],
    ['plant', 'water', 'tree'],
    ['tree', 'tree', 'forest'],
    ['tree', 'earth', 'forest'],
    ['tree', 'mountain', 'forest'],
    ['plant', 'desert', 'cactus'],
    ['plant', 'sand', 'cactus'],
    ['flower', 'desert', 'cactus'],
    ['plant', 'forest', 'mushroom'],
    ['rain', 'forest', 'mushroom'],
    ['grass', 'earth', 'wheat'],
    ['grass', 'sun', 'wheat'],
    ['grass', 'tool', 'wheat'],
    ['tree', 'sun', 'fruit'],
    ['tree', 'flower', 'fruit'],
    ['tree', 'rain', 'fruit'],
    ['swamp', 'energy', 'life'],
    ['sea', 'lightning', 'life'],
    ['mud', 'lightning', 'life'],
    ['life', 'stone', 'egg'],
    ['bird', 'bird', 'egg'],
    ['snake', 'snake', 'egg'],
    ['life', 'water', 'fish'],
    ['life', 'sea', 'fish'],
    ['egg', 'water', 'fish'],
    ['life', 'air', 'bird'],
    ['life', 'sky', 'bird'],
    ['egg', 'air', 'bird'],
    ['life', 'swamp', 'frog'],
    ['fish', 'mud', 'frog'],
    ['life', 'sand', 'snake'],
    ['life', 'desert', 'snake'],
    ['egg', 'sand', 'snake'],
    ['life', 'forest', 'wolf'],
    ['life', 'mountain', 'wolf'],
    ['dog', 'moon', 'wolf'],
    ['wolf', 'human', 'dog'],
    ['wolf', 'house', 'dog'],
    ['wolf', 'fire', 'dog'],
    ['life', 'grass', 'cow'],
    ['life', 'flower', 'cow'],
    ['life', 'wheat', 'horse'],
    ['life', 'wind', 'horse'],
    ['flower', 'bird', 'bee'],
    ['flower', 'sun', 'bee'],
    ['flower', 'wind', 'butterfly'],
    ['flower', 'air', 'butterfly'],
    ['bee', 'rainbow', 'butterfly'],
    ['fish', 'sea', 'whale'],
    ['fish', 'mountain', 'whale'],
    ['fish', 'ice', 'whale'],
    ['bird', 'ice', 'penguin'],
    ['bird', 'snow', 'penguin'],
    ['life', 'earth', 'human'],
    ['life', 'clay', 'human'],
    ['life', 'mud', 'human'],
    ['egg', 'volcano', 'dinosaur'],
    ['egg', 'mountain', 'dinosaur'],
    ['snake', 'mountain', 'dinosaur'],
    ['life', 'volcano', 'dinosaur'],

    // Craft & Food
    ['sea', 'sun', 'salt'],
    ['sea', 'fire', 'salt'],
    ['mud', 'fire', 'brick'],
    ['clay', 'fire', 'brick'],
    ['clay', 'sun', 'brick'],
    ['tree', 'tool', 'wood'],
    ['tree', 'stone', 'wood'],
    ['tree', 'human', 'wood'],
    ['human', 'stone', 'tool'],
    ['human', 'metal', 'tool'],
    ['brick', 'brick', 'house'],
    ['brick', 'wood', 'house'],
    ['human', 'brick', 'house'],
    ['human', 'wood', 'house'],
    ['house', 'house', 'village'],
    ['house', 'human', 'village'],
    ['house', 'stone', 'castle'],
    ['house', 'crown', 'castle'],
    ['village', 'stone', 'castle'],
    ['house', 'sword', 'castle'],
    ['house', 'sea', 'lighthouse'],
    ['island', 'fire', 'lighthouse'],
    ['house', 'lightbulb', 'lighthouse'],
    ['sea', 'lightbulb', 'lighthouse'],
    ['sand', 'fire', 'glass'],
    ['sand', 'lava', 'glass'],
    ['glass', 'metal', 'mirror'],
    ['glass', 'water', 'mirror'],
    ['glass', 'gold', 'mirror'],
    ['wood', 'water', 'paper'],
    ['wood', 'stone', 'paper'],
    ['paper', 'paper', 'book'],
    ['paper', 'wood', 'book'],
    ['paper', 'human', 'book'],
    ['wood', 'sea', 'boat'],
    ['wood', 'wind', 'boat'],
    ['boat', 'sea', 'ship'],
    ['boat', 'metal', 'ship'],
    ['boat', 'steam', 'ship'],
    ['wood', 'tool', 'wheel'],
    ['stone', 'tool', 'wheel'],
    ['metal', 'fire', 'sword'],
    ['metal', 'stone', 'sword'],
    ['metal', 'sun', 'gold'],
    ['metal', 'rainbow', 'gold'],
    ['stone', 'rainbow', 'gold'],
    ['gold', 'human', 'crown'],
    ['gold', 'diamond', 'crown'],
    ['gold', 'metal', 'crown'],
    ['wheat', 'stone', 'flour'],
    ['wheat', 'wind', 'flour'],
    ['wheat', 'tool', 'flour'],
    ['flour', 'fire', 'bread'],
    ['flour', 'water', 'bread'],
    ['wheat', 'fire', 'bread'],
    ['cow', 'human', 'milk'],
    ['cow', 'water', 'milk'],
    ['milk', 'salt', 'cheese'],
    ['milk', 'fire', 'cheese'],
    ['milk', 'time', 'cheese'],
    ['bee', 'flower', 'honey'],
    ['bee', 'tree', 'honey'],
    ['bee', 'house', 'honey'],
    ['bread', 'honey', 'cake'],
    ['flour', 'egg', 'cake'],
    ['bread', 'fruit', 'cake'],
    ['flour', 'milk', 'cake'],
    ['bread', 'cheese', 'pizza'],
    ['flour', 'cheese', 'pizza'],
    ['human', 'wind', 'music'],
    ['human', 'bird', 'music'],
    ['wood', 'air', 'music'],

    // Tech
    ['stone', 'fire', 'metal'],
    ['stone', 'lava', 'metal'],
    ['metal', 'lightning', 'electricity'],
    ['metal', 'energy', 'electricity'],
    ['water', 'lightning', 'electricity'],
    ['glass', 'electricity', 'lightbulb'],
    ['glass', 'energy', 'lightbulb'],
    ['glass', 'lightning', 'lightbulb'],
    ['metal', 'crystal', 'magnet'],
    ['metal', 'earth', 'magnet'],
    ['electricity', 'stone', 'magnet'],
    ['magnet', 'metal', 'compass'],
    ['magnet', 'glass', 'compass'],
    ['magnet', 'boat', 'compass'],
    ['magnet', 'tool', 'compass'],
    ['sand', 'glass', 'hourglass'],
    ['hourglass', 'metal', 'clock'],
    ['hourglass', 'electricity', 'clock'],
    ['gear', 'glass', 'clock'],
    ['wheel', 'metal', 'gear'],
    ['metal', 'tool', 'gear'],
    ['electricity', 'coal', 'battery'],
    ['electricity', 'salt', 'battery'],
    ['electricity', 'crystal', 'battery'],
    ['steam', 'wheel', 'train'],
    ['steam', 'metal', 'train'],
    ['steam', 'gear', 'train'],
    ['wheel', 'wheel', 'car'],
    ['wheel', 'battery', 'car'],
    ['wheel', 'gear', 'car'],
    ['bird', 'metal', 'airplane'],
    ['car', 'air', 'airplane'],
    ['car', 'bird', 'airplane'],
    ['metal', 'wind', 'airplane'],
    ['airplane', 'fire', 'rocket'],
    ['airplane', 'sky', 'rocket'],
    ['airplane', 'star', 'rocket'],
    ['metal', 'sky', 'rocket'],
    ['rocket', 'metal', 'satellite'],
    ['rocket', 'electricity', 'satellite'],
    ['moon', 'metal', 'satellite'],
    ['star', 'electricity', 'satellite'],
    ['glass', 'star', 'telescope'],
    ['glass', 'moon', 'telescope'],
    ['glass', 'sky', 'telescope'],
    ['mirror', 'star', 'telescope'],
    ['electricity', 'sand', 'computer'],
    ['electricity', 'book', 'computer'],
    ['battery', 'glass', 'computer'],
    ['metal', 'life', 'robot'],
    ['computer', 'human', 'robot'],
    ['computer', 'metal', 'robot'],
    ['computer', 'computer', 'internet'],
    ['computer', 'satellite', 'internet'],
    ['computer', 'lightning', 'internet'],

    // Myth & Cosmos
    ['star', 'human', 'magic'],
    ['crystal', 'energy', 'magic'],
    ['rainbow', 'star', 'magic'],
    ['magic', 'water', 'potion'],
    ['magic', 'glass', 'potion'],
    ['magic', 'plant', 'potion'],
    ['magic', 'mushroom', 'potion'],
    ['magic', 'wood', 'wand'],
    ['magic', 'star', 'wand'],
    ['magic', 'crystal', 'wand'],
    ['human', 'magic', 'wizard'],
    ['human', 'wand', 'wizard'],
    ['human', 'book', 'wizard'],
    ['human', 'potion', 'wizard'],
    ['dinosaur', 'fire', 'dragon'],
    ['snake', 'fire', 'dragon'],
    ['dinosaur', 'magic', 'dragon'],
    ['bird', 'lava', 'dragon'],
    ['horse', 'rainbow', 'unicorn'],
    ['horse', 'magic', 'unicorn'],
    ['horse', 'star', 'unicorn'],
    ['horse', 'diamond', 'unicorn'],
    ['human', 'fish', 'mermaid'],
    ['human', 'sea', 'mermaid'],
    ['fish', 'magic', 'mermaid'],
    ['human', 'moon', 'ghost'],
    ['human', 'dust', 'ghost'],
    ['magic', 'air', 'ghost'],
    ['human', 'castle', 'vampire'],
    ['ghost', 'castle', 'vampire'],
    ['butterfly', 'magic', 'fairy'],
    ['butterfly', 'human', 'fairy'],
    ['flower', 'magic', 'fairy'],
    ['clay', 'magic', 'golem'],
    ['stone', 'magic', 'golem'],
    ['mud', 'magic', 'golem'],
    ['sea', 'magic', 'kraken'],
    ['whale', 'magic', 'kraken'],
    ['ship', 'magic', 'kraken'],
    ['sea', 'dinosaur', 'kraken'],
    ['life', 'moon', 'alien'],
    ['life', 'star', 'alien'],
    ['life', 'galaxy', 'alien'],
    ['human', 'rocket', 'alien'],
    ['hourglass', 'magic', 'time'],
    ['clock', 'magic', 'time'],
    ['hourglass', 'sun', 'time'],
    ['clock', 'star', 'time'],
    ['village', 'village', 'civilization'],
    ['village', 'book', 'civilization'],
    ['village', 'electricity', 'civilization'],
    ['castle', 'village', 'civilization'],
    ['wizard', 'gold', 'alchemy'],
    ['potion', 'gold', 'alchemy'],
    ['magic', 'gold', 'alchemy'],
    ['wizard', 'potion', 'alchemy'],
  ];

  /* ---------- indices ---------- */
  const EL_MAP = Object.create(null);
  const EL_ORDER = Object.create(null);
  ELEMENTS.forEach(([id, en, nl, icon, cat], i) => {
    EL_MAP[id] = { id, en, nl, icon, cat };
    EL_ORDER[id] = i;
  });
  const pairKey = (a, b) => (a < b ? `${a}+${b}` : `${b}+${a}`);
  const PAIR_MAP = Object.create(null);
  RECIPES.forEach(([a, b, res]) => {
    PAIR_MAP[pairKey(a, b)] = res;
  });
  const elName = (id) => {
    const e = EL_MAP[id];
    return e ? T(e.en, e.nl) : id;
  };

  /** Fast bottom-up crafting planner: finds a valid, short sequence of steps from `have` to `target`. */
  function planTo(haveSet, target) {
    if (haveSet.has(target)) return [];
    const plan = new Map();
    haveSet.forEach((x) => plan.set(x, []));
    for (let it = 0; it < 16; it++) {
      let changed = false;
      for (let i = 0; i < RECIPES.length; i++) {
        const [a, b, res] = RECIPES[i];
        if (haveSet.has(res)) continue;
        const pa = plan.get(a);
        const pb = plan.get(b);
        if (!pa || !pb) continue;
        if (pa.some((s) => s[2] === res) || pb.some((s) => s[2] === res)) continue;
        const seen = new Set();
        const merged = [];
        for (let j = 0; j < pa.length; j++) {
          if (!seen.has(pa[j][2])) { seen.add(pa[j][2]); merged.push(pa[j]); }
        }
        for (let j = 0; j < pb.length; j++) {
          if (!seen.has(pb[j][2])) { seen.add(pb[j][2]); merged.push(pb[j]); }
        }
        merged.push([a, b, res]);
        const cur = plan.get(res);
        if (!cur || merged.length < cur.length) {
          plan.set(res, merged);
          changed = true;
        }
      }
      if (!changed) break;
    }
    return plan.get(target) || null;
  }

  /* ---------- levels (24 handcrafted targets, verified exact shortest paths) ---------- */
  // [targetId, exactMinSteps]
  const LEVELS = [
    // World 1: Apprentice (1–8)
    ['brick', 2],
    ['volcano', 2],
    ['house', 3],
    ['glass', 4],
    ['sword', 4],
    ['diamond', 5],
    ['rainbow', 5],
    ['hourglass', 5],
    // World 2: Alchemist (9–16)
    ['compass', 5],
    ['bread', 5],
    ['galaxy', 6],
    ['rocket', 6],
    ['castle', 6],
    ['butterfly', 7],
    ['computer', 7],
    ['robot', 8],
    // World 3: Grandmaster (17–24)
    ['dragon', 8],
    ['telescope', 8],
    ['internet', 8],
    ['crown', 9],
    ['time', 9],
    ['unicorn', 11],
    ['pizza', 12],
    ['alchemy', 11],
  ];

  // Curated mid-to-deep targets for Daily, Duel and Solo Challenge [id, exactMinSteps]
  const CHALLENGE_POOL = [
    ['diamond', 5], ['rainbow', 5], ['hourglass', 5], ['compass', 5], ['bread', 5],
    ['airplane', 5], ['train', 5], ['civilization', 5], ['crystal', 5], ['mirror', 5],
    ['galaxy', 6], ['rocket', 6], ['castle', 6], ['comet', 6], ['lightbulb', 6],
    ['cactus', 6], ['flower', 6], ['human', 6], ['battery', 7], ['butterfly', 7],
    ['clock', 7], ['computer', 7], ['mermaid', 7], ['music', 7], ['satellite', 7],
    ['whale', 7], ['magic', 7], ['alien', 8], ['boat', 8], ['book', 8],
    ['cake', 8], ['dinosaur', 8], ['dog', 8], ['dragon', 8], ['ghost', 8],
    ['gold', 8], ['golem', 8], ['honey', 8], ['internet', 8], ['potion', 8],
    ['robot', 8], ['telescope', 8], ['wand', 8], ['cheese', 9], ['crown', 9],
    ['kraken', 9], ['penguin', 9], ['ship', 9], ['time', 9], ['fairy', 10],
  ];

  /* ---------- tune: the values players may change (App.tune in js/core/context.js) ----------
     drag is a feel setting (how far you move the mouse before an element is picked up); the others only change in the
     Sandbox. start needs a new round: the extra elements are the simplest ones, never the target of a challenge. */
  const TUNE = [
    { key: 'start', name: T('Elements at the start', 'Elementen bij de start'), desc: T('The four classics, plus the simplest elements made from them.', 'De vier basiselementen, plus de eenvoudigste elementen die je ervan maakt.'), min: 4, max: 40, step: 1, def: 4, restart: true },
    { key: 'fail', name: T('Moves for a failed mix', 'Zetten voor een mislukte mix'), desc: T('What a mix that does not react costs.', 'Wat een mix die niet reageert kost.'), min: 0, max: 3, step: 1, def: 1 },
    { key: 'hint', name: T('Moves per hint', 'Zetten per hint'), min: 0, max: 5, step: 1, def: 0 },
    { key: 'drag', name: T('Drag distance', 'Sleepafstand'), desc: T('How far you move the mouse before an element is picked up.', 'Hoe ver je de muis beweegt voordat je een element oppakt.'), min: 3, max: 30, step: 1, def: 8, feel: true, fmt: (v) => `${v} px` },
  ];
  /** The elements in order of how simple they are: the roots, then what they make, and so on (catalog order within each round of mixing). */
  let simplest = null;
  function simplestOrder() {
    if (simplest) return simplest;
    const have = new Set(ROOTS);
    simplest = ROOTS.slice();
    for (let added = true; added;) {
      const now = [];
      for (const [a, b, res] of RECIPES) if (have.has(a) && have.has(b) && !have.has(res) && !now.includes(res)) now.push(res);
      now.sort((x, y) => EL_ORDER[x] - EL_ORDER[y]).forEach((x) => { have.add(x); simplest.push(x); });
      added = now.length > 0;
    }
    return simplest;
  }

  const EXACT_PAR = Object.create(null);
  LEVELS.forEach(([id, p]) => { EXACT_PAR[id] = p; });
  CHALLENGE_POOL.forEach(([id, p]) => { EXACT_PAR[id] = p; });

  /* ---------- styles ---------- */
  const css = `
  .al-wrap { width: 100%; max-width: 720px; display: flex; flex-direction: column; gap: 10px; box-sizing: border-box; }
  .al-target { display: flex; align-items: center; gap: 12px; padding: 10px 14px; border-radius: 15px; border: 2px solid var(--ill-ink);
    background: color-mix(in srgb, var(--p-yellow) 22%, var(--p-paper)); box-shadow: 0 3px 0 var(--al-sh, var(--ill-shadow)); }
  [data-theme="dark"] .al-target { --al-sh: rgba(0, 0, 0, .55); background: color-mix(in srgb, var(--p-purple) 24%, var(--surface)); }
  .al-tbadge { width: 44px; height: 44px; flex: none; display: grid; place-items: center; border-radius: 12px; border: 2px solid var(--ill-ink);
    background: var(--p-yellow); font-size: 24px; line-height: 1; box-shadow: inset 0 -3px 0 rgba(35, 31, 42, .16); }
  .al-tinfo { min-width: 0; flex: 1; }
  .al-tinfo b { display: block; font-size: 16px; line-height: 1.2; color: var(--ink); font-family: var(--round, var(--font)); }
  .al-tinfo span { display: block; font-size: 12px; color: var(--muted); margin-top: 2px; }
  .al-bench { position: relative; padding: 12px; border-radius: 16px; border: 2px solid var(--ill-ink);
    background: var(--p-paper); box-shadow: inset 0 -4px 0 color-mix(in srgb, var(--ill-ink) 8%, transparent), 0 4px 0 var(--al-sh, var(--ill-shadow));
    transition: border-color .15s; }
  [data-theme="dark"] .al-bench { --al-sh: rgba(0, 0, 0, .55); background: color-mix(in srgb, var(--surface) 92%, var(--p-purple)); }
  .al-bench.over { border-color: var(--p-purple); }
  .al-slots { display: grid; grid-template-columns: minmax(0, 1fr) 22px minmax(0, 1fr) 22px minmax(0, 1fr); align-items: center; gap: 6px; }
  .al-op { text-align: center; font-weight: 900; font-size: 18px; color: var(--muted); user-select: none; font-family: var(--round, var(--font)); }
  .al-slot { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; min-height: 76px; padding: 8px 4px;
    border-radius: 13px; border: 2px dashed var(--line-2); background: color-mix(in srgb, var(--surface) 72%, transparent);
    color: var(--muted); text-align: center; cursor: pointer; transition: transform .12s var(--ease), border-color .15s, background .15s, box-shadow .15s;
    font: inherit; min-width: 0; width: 100%; }
  .al-slot:focus-visible { outline: 2px solid var(--p-purple); outline-offset: 2px; }
  .al-slot.filled { border-style: solid; border-color: var(--ill-ink); background: var(--surface); color: var(--ink);
    box-shadow: 0 2px 0 var(--al-sh, var(--ill-shadow)); }
  @media (hover: hover) { .al-slot.filled:hover { transform: translateY(-1px); } }
  .al-slot.filled:active { transform: translateY(1px); box-shadow: none; }
  .al-slot.over { border-style: solid; border-color: var(--p-purple); background: color-mix(in srgb, var(--p-purple) 14%, var(--surface)); transform: scale(1.03); }
  .al-slot .al-em { width: 32px; height: 32px; display: grid; place-items: center; border-radius: 9px; font-size: 19px; line-height: 1;
    border: 1.5px solid var(--ill-ink); background: color-mix(in srgb, var(--al-c, var(--p-purple)) 22%, var(--surface)); }
  .al-slot .al-lb { font-size: 12px; font-weight: 700; line-height: 1.15; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .al-slot .al-ph { font-size: 11px; font-weight: 600; opacity: .8; line-height: 1.2; }
  .al-slot.res { position: relative; }
  .al-slot.res.new { border-style: solid; border-color: var(--ill-ink); background: color-mix(in srgb, var(--p-yellow) 26%, var(--surface));
    color: var(--ink); box-shadow: 0 2px 0 var(--al-sh, var(--ill-shadow)); animation: al-pop .42s var(--ease); }
  .al-slot.res.known { border-style: solid; border-color: var(--ill-ink); background: color-mix(in srgb, var(--p-teal) 14%, var(--surface));
    color: var(--ink); animation: al-soft .25s var(--ease); }
  .al-slot.res.nope { border-style: dashed; border-color: var(--bad); background: var(--bad-soft); color: var(--bad); animation: al-shake .34s var(--ease); }
  .al-newtag { position: absolute; top: -8px; right: -4px; padding: 1px 6px; border-radius: 99px; border: 1.5px solid var(--ill-ink);
    background: var(--p-yellow); color: #231F2A; font-size: 9px; font-weight: 900; letter-spacing: .04em; text-transform: uppercase;
    font-family: var(--round, var(--font)); pointer-events: none; }
  .al-sparks { position: absolute; inset: -6px; pointer-events: none; overflow: visible; }
  .al-spark { position: absolute; left: 50%; top: 50%; width: 8px; height: 8px; border-radius: 2px; border: 1px solid var(--ill-ink);
    background: var(--sc, var(--p-yellow)); animation: al-spark .55s var(--ease) forwards; }
  .al-msg { margin-top: 8px; min-height: 20px; text-align: center; font-size: 13px; font-weight: 650; color: var(--ink-2);
    display: flex; align-items: center; justify-content: center; gap: 6px; flex-wrap: wrap; }
  .al-msg.ok { color: var(--ok); }
  .al-msg.bad { color: var(--bad); }
  .al-msg.hint { color: var(--p-purple); }
  [data-theme="dark"] .al-msg.hint { color: #B79FF4; }

  .al-tools { display: flex; flex-direction: column; gap: 8px; }
  .al-srow { display: flex; gap: 6px; align-items: center; }
  .al-search { position: relative; flex: 1; min-width: 0; }
  .al-search svg { position: absolute; left: 10px; top: 50%; transform: translateY(-50%); width: 15px; height: 15px; color: var(--muted); pointer-events: none; }
  .al-search input { width: 100%; height: 34px; padding: 0 28px 0 32px; border-radius: 10px; border: 2px solid var(--line-2);
    background: var(--surface); color: var(--ink); font: inherit; font-size: 13px; outline: none; transition: border-color .15s; }
  .al-search input:focus { border-color: var(--ill-ink); }
  .al-search input::placeholder { color: var(--muted); }
  .al-clr { position: absolute; right: 5px; top: 50%; transform: translateY(-50%); width: 22px; height: 22px; border: 0; border-radius: 6px;
    background: transparent; color: var(--muted); display: grid; place-items: center; cursor: pointer; padding: 0; }
  .al-clr:hover { background: var(--surface-2); color: var(--ink); }
  .al-clr svg { position: static; transform: none; width: 13px; height: 13px; }
  .al-sort { height: 34px; padding: 0 10px; border-radius: 10px; border: 2px solid var(--line-2); background: var(--surface); color: var(--ink);
    font-size: 12px; font-weight: 700; cursor: pointer; white-space: nowrap; flex: none; font-family: var(--round, var(--font)); }
  .al-sort:hover { border-color: var(--ill-ink); }
  .al-cats { display: flex; gap: 5px; flex-wrap: wrap; }
  .al-cat { display: inline-flex; align-items: center; gap: 5px; height: 28px; padding: 0 9px; border-radius: 99px;
    border: 1.5px solid var(--line-2); background: var(--surface); color: var(--ink-2); font-size: 12px; font-weight: 700;
    cursor: pointer; transition: background .12s, border-color .12s, transform .1s; font-family: var(--round, var(--font)); }
  .al-cat i { width: 7px; height: 7px; border-radius: 50%; background: var(--cc); display: inline-block; flex: none; border: 1px solid var(--ill-ink); }
  .al-cat.on { border-color: var(--ill-ink); background: var(--ill-ink); color: var(--p-paper); }
  [data-theme="dark"] .al-cat.on { background: var(--ink); color: #16131C; border-color: var(--ink); }
  .al-cat:active { transform: translateY(1px); }

  .al-tray { display: grid; grid-template-columns: repeat(auto-fill, minmax(98px, 1fr)); gap: 7px; }
  .al-chip { position: relative; display: flex; align-items: center; gap: 7px; padding: 6px 8px 6px 6px; border-radius: 12px;
    border: 2px solid var(--ill-ink); background: var(--surface); color: var(--ink); text-align: left; cursor: pointer;
    box-shadow: 0 2px 0 var(--al-sh, var(--ill-shadow)); transition: transform .1s var(--ease), box-shadow .1s, background .15s, border-color .15s;
    min-width: 0; user-select: none; -webkit-user-select: none; }
  [data-theme="dark"] .al-chip { --al-sh: rgba(0, 0, 0, .55); }
  @media (hover: hover) { .al-chip:hover { transform: translateY(-1px); box-shadow: 0 3px 0 var(--al-sh, var(--ill-shadow)); } }
  .al-chip:active { transform: translateY(1px); box-shadow: none; }
  .al-chip:focus-visible { outline: 2px solid var(--p-purple); outline-offset: 2px; }
  .al-chip.sel { background: color-mix(in srgb, var(--p-yellow) 28%, var(--surface)); box-shadow: 0 0 0 2px var(--p-yellow), 0 2px 0 var(--ill-ink); }
  .al-chip.over { background: color-mix(in srgb, var(--p-purple) 18%, var(--surface)); transform: scale(1.04); }
  .al-chip.hint { animation: al-hint 1s ease-in-out infinite; box-shadow: 0 0 0 2.5px var(--p-purple), 0 2px 0 var(--ill-ink); }
  .al-chip.fresh::after { content: ""; position: absolute; top: -4px; right: -4px; width: 9px; height: 9px; border-radius: 50%;
    background: var(--p-yellow); border: 1.5px solid var(--ill-ink); }
  .al-ico { width: 28px; height: 28px; flex: none; display: grid; place-items: center; border-radius: 8px;
    border: 1.5px solid var(--ill-ink); background: color-mix(in srgb, var(--al-c, var(--p-teal)) 22%, var(--surface));
    font-size: 16px; line-height: 1; }
  .al-nm { font-size: 12.5px; font-weight: 700; line-height: 1.15; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
  .al-empty { grid-column: 1 / -1; text-align: center; padding: 18px 12px; color: var(--muted); font-size: 13px; }
  .al-keys { font-size: 12px; color: var(--muted); text-align: center; margin: 2px 0 0; }
  @media (pointer: coarse) { .al-keys { display: none; } }

  .al-ghost { position: fixed; left: 0; top: 0; z-index: 999; pointer-events: none; display: flex; align-items: center; gap: 7px;
    padding: 6px 10px 6px 6px; border-radius: 12px; border: 2px solid var(--ill-ink); background: var(--surface); color: var(--ink);
    box-shadow: 0 8px 20px rgba(0, 0, 0, .25), 0 3px 0 var(--ill-ink); transform: translate(-50%, -50%) rotate(-4deg) scale(1.06);
    font-weight: 700; font-size: 13px; white-space: nowrap; }

  .al-book { display: flex; flex-direction: column; gap: 10px; max-height: 74vh; }
  .al-book-hd { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
  .al-book-hd h3 { margin: 0; font-size: 18px; }
  .al-book-cats { display: grid; grid-template-columns: repeat(auto-fit, minmax(90px, 1fr)); gap: 6px; }
  .al-bcat { padding: 6px 8px; border-radius: 10px; border: 1.5px solid var(--line-2); background: var(--surface-2); font-size: 11.5px; }
  .al-bcat b { display: block; font-size: 13px; color: var(--ink); }
  .al-bcat span { color: var(--muted); }
  .al-book-list { overflow-y: auto; display: flex; flex-direction: column; gap: 6px; padding-right: 2px; max-height: 46vh; }
  .al-rec { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; padding: 7px 10px; border-radius: 11px;
    border: 1.5px solid var(--line); background: var(--surface-2); font-size: 13px; font-weight: 650; }
  .al-rec .al-req { margin-left: auto; color: var(--ink); font-weight: 800; }
  .al-rec .al-rop { color: var(--muted); font-weight: 800; }

  @media (max-width: 420px) {
    .al-bench { padding: 9px; }
    .al-slots { grid-template-columns: minmax(0, 1fr) 16px minmax(0, 1fr) 16px minmax(0, 1fr); gap: 4px; }
    .al-op { font-size: 15px; }
    .al-slot { min-height: 70px; padding: 6px 3px; }
    .al-slot .al-em { width: 28px; height: 28px; font-size: 17px; }
    .al-slot .al-lb { font-size: 11px; }
    .al-tray { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
    .al-chip { padding: 5px 6px 5px 5px; gap: 5px; }
    .al-ico { width: 24px; height: 24px; font-size: 14px; border-radius: 7px; }
    .al-nm { font-size: 11.5px; }
  }
  @keyframes al-pop { 0% { transform: scale(.86); } 55% { transform: scale(1.08); } 100% { transform: scale(1); } }
  @keyframes al-soft { 0% { transform: scale(.94); } 60% { transform: scale(1.03); } 100% { transform: scale(1); } }
  @keyframes al-shake { 0%, 100% { transform: translateX(0); } 25% { transform: translateX(-5px); } 75% { transform: translateX(5px); } }
  @keyframes al-hint { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.04); } }
  @keyframes al-spark { 0% { transform: translate(-50%, -50%) scale(.4) rotate(0deg); opacity: 1; }
    100% { transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(1.1) rotate(110deg); opacity: 0; } }
  @media (prefers-reduced-motion: reduce) {
    .al-slot.res, .al-chip.hint, .al-spark { animation: none !important; }
  }
  `;


  /* ---------- Make: a challenge of your own (js/core/creator.js) ----------
     data: { v: 1, start: [element ids to start with], target: element id, ban: [element ids that can't be made] }
     The check: the rules below, and the planner finds a way from the start elements to the target. */
  const MAX_START = 12, MAX_BAN = 12;
  /** Like planTo, but forbidden elements can never be made. */
  function planWith(haveSet, target, ban) {
    if (haveSet.has(target)) return [];
    if (!ban || !ban.size) return planTo(haveSet, target);
    const plan = new Map();
    haveSet.forEach((x) => plan.set(x, []));
    for (let it = 0; it < 24; it++) {
      let changed = false;
      for (let i = 0; i < RECIPES.length; i++) {
        const [a, b, res] = RECIPES[i];
        if (haveSet.has(res) || ban.has(res)) continue;
        const pa = plan.get(a), pb = plan.get(b);
        if (!pa || !pb) continue;
        if (pa.some((x) => x[2] === res) || pb.some((x) => x[2] === res)) continue;
        const seen = new Set(), merged = [];
        for (const st of pa.concat(pb)) if (!seen.has(st[2])) { seen.add(st[2]); merged.push(st); }
        merged.push([a, b, res]);
        const cur = plan.get(res);
        if (!cur || merged.length < cur.length) { plan.set(res, merged); changed = true; }
      }
      if (!changed) break;
    }
    return plan.get(target) || null;
  }
  const ids = (list) => Array.isArray(list) && list.every((x) => typeof x === 'string' && EL_MAP[x]) && new Set(list).size === list.length;
  function validChallenge(d) {
    if (!d || typeof d !== 'object' || !ids(d.start) || !ids(d.ban) || typeof d.target !== 'string') return [T('This challenge is damaged.', 'Deze uitdaging is beschadigd.')];
    const e = [];
    if (!d.target) return [T('Choose the element to craft.', 'Kies het element dat gemaakt moet worden.')];
    if (!EL_MAP[d.target]) return [T('This challenge is damaged.', 'Deze uitdaging is beschadigd.')];
    if (d.start.length < 2) e.push(T('Start with at least 2 elements.', 'Begin met minstens 2 elementen.'));
    if (d.start.length > MAX_START) e.push(T(`Start with at most ${MAX_START} elements.`, `Begin met maximaal ${MAX_START} elementen.`));
    if (d.ban.length > MAX_BAN) e.push(T(`Forbid at most ${MAX_BAN} elements.`, `Verbied maximaal ${MAX_BAN} elementen.`));
    if (d.start.includes(d.target)) e.push(T('The target is already one of the start elements.', 'Het doel zit al bij de startelementen.'));
    if (d.ban.includes(d.target)) e.push(T('The target can’t be forbidden.', 'Het doel kan niet verboden zijn.'));
    if (d.start.some((x) => d.ban.includes(x))) e.push(T('A start element can’t be forbidden.', 'Een startelement kan niet verboden zijn.'));
    if (e.length) return e;
    if (!planWith(new Set(d.start), d.target, new Set(d.ban))) e.push(T(`${elName(d.target)} can’t be made from these start elements.`, `${elName(d.target)} kan niet gemaakt worden met deze startelementen.`));
    return e;
  }
  const planOf = (d) => planWith(new Set(d.start), d.target, new Set(d.ban));
  function thumbChallenge(d) {
    const e = EL_MAP[d.target];
    const starts = (d.start || []).slice(0, 4).map((id, i) => `<text x="${7 + i * 11}" y="44" font-size="9" text-anchor="middle">${(EL_MAP[id] || {}).icon || ''}</text>`).join('');
    return `<rect x="0" y="0" width="48" height="48" rx="9" fill="#EDE6F8"/><rect x="9" y="5" width="30" height="27" rx="7" fill="#F2C641" stroke="#231F2A" stroke-width="1.6"/>` +
      `<text x="24" y="25.5" font-size="17" text-anchor="middle">${e ? e.icon : '?'}</text>` + starts;
  }
  function challengeEditor(root, ed) {
    const { h } = ed;
    const d = ed.data;
    let tab = ed.setting('mk-tab', d.target ? 'start' : 'target'), query = '', cat = 'all';
    const summary = h('div', { class: 'mk-al-sum' });
    const grid = h('div', { class: 'al-tray mk-al-grid', role: 'list' });
    const search = h('input', { type: 'search', placeholder: T('Search elements…', 'Zoek elementen…'), 'aria-label': T('Search elements', 'Zoek elementen'), oninput: () => { query = search.value.trim().toLowerCase(); renderGrid(); } });
    const cats = h('div', { class: 'al-cats' }, CATS.map(([id, en, nl, col]) => h('button', { type: 'button', class: 'al-cat' + (id === cat ? ' on' : ''), onclick: (ev) => { cat = id; cats.querySelectorAll('.al-cat').forEach((b) => b.classList.toggle('on', b === ev.currentTarget)); renderGrid(); } }, id === 'all' ? null : h('i', { style: { '--cc': col } }), T(en, nl))));
    const tabs = ed.seg([['target', T('Target', 'Doel')], ['start', T('Start with', 'Begin met')], ['ban', T('Forbidden', 'Verboden')]], tab, (v) => { tab = v; ed.setSetting('mk-tab', v); renderGrid(); renderHelp(); });
    const help = ed.hint('');
    help.classList.add('mk-al-help');
    function renderHelp() {
      help.textContent = tab === 'target' ? T('Tap the element players must craft.', 'Tik op het element dat spelers moeten maken.')
        : tab === 'start' ? T(`Tap the elements players start with (2 to ${MAX_START}).`, `Tik op de elementen waarmee spelers beginnen (2 tot ${MAX_START}).`)
          : T('Tap elements that can’t be made in this challenge, to block the easy way.', 'Tik op elementen die in deze uitdaging niet gemaakt kunnen worden, om de makkelijke weg af te sluiten.');
    }
    function toggle(list, id, max) {
      const i = list.indexOf(id);
      if (i >= 0) list.splice(i, 1);
      else if (list.length >= max) { App.toast(T(`At most ${max}`, `Maximaal ${max}`)); return false; }
      else list.push(id);
      return true;
    }
    function tap(id) {
      if (tab === 'target') {
        d.target = d.target === id ? '' : id;
        d.start = d.start.filter((x) => x !== id); d.ban = d.ban.filter((x) => x !== id);
      } else if (tab === 'start') {
        if (!toggle(d.start, id, MAX_START)) return;
        d.ban = d.ban.filter((x) => x !== id);
        if (d.target === id) d.target = '';
      } else {
        if (id === d.target || d.start.includes(id)) { App.toast(T('Start elements and the target can’t be forbidden', 'Startelementen en het doel kunnen niet verboden zijn')); return; }
        if (!toggle(d.ban, id, MAX_BAN)) return;
      }
      ed.change(); renderGrid(); renderSummary();
    }
    const chipOf = (id, cls) => { const e = EL_MAP[id]; return h('span', { class: 'mk-al-el ' + (cls || '') }, h('span', { class: 'al-ico', style: { '--al-c': CAT_COL[e.cat] } }, e.icon), h('span', null, elName(id))); };
    function renderSummary() {
      const plan = d.target && EL_MAP[d.target] && ids(d.start) && ids(d.ban) ? planOf(d) : null;
      summary.replaceChildren(...[
        h('div', { class: 'mk-al-row' }, h('b', null, T('Start', 'Start')), d.start.length ? d.start.map((id) => chipOf(id)) : h('span', { class: 'mk-al-none' }, T('none yet', 'nog niets'))),
        h('div', { class: 'mk-al-row' }, h('b', null, T('Craft', 'Maak')), d.target ? chipOf(d.target, 'tg') : h('span', { class: 'mk-al-none' }, T('choose a target', 'kies een doel'))),
        d.ban.length ? h('div', { class: 'mk-al-row' }, h('b', null, T('Forbidden', 'Verboden')), d.ban.map((id) => chipOf(id, 'ban'))) : null,
        plan ? h('div', { class: 'mk-al-plan' }, h('b', null, T(`Solvable in ${plan.length} ${plan.length === 1 ? 'move' : 'moves'}`, `Oplosbaar in ${plan.length} ${plan.length === 1 ? 'zet' : 'zetten'}`)),
          h('span', null, plan.map(([a, b, r]) => `${elName(a)} + ${elName(b)} = ${elName(r)}`).join(' · '))) : null].filter(Boolean));
    }
    function renderGrid() {
      const list = ELEMENTS.filter(([id, en, nl, , c]) => (cat === 'all' || c === cat) && (!query || en.toLowerCase().includes(query) || nl.toLowerCase().includes(query)));
      grid.replaceChildren(...list.map(([id]) => {
        const e = EL_MAP[id];
        const on = tab === 'target' ? d.target === id : tab === 'start' ? d.start.includes(id) : d.ban.includes(id);
        const mark = id === d.target ? ' tg' : d.start.includes(id) ? ' st' : d.ban.includes(id) ? ' ban' : '';
        return h('button', { type: 'button', class: 'al-chip' + (on ? ' sel' : '') + mark, role: 'listitem', 'aria-pressed': String(on), onclick: () => tap(id) },
          h('span', { class: 'al-ico', style: { '--al-c': CAT_COL[e.cat] } }, e.icon), h('span', { class: 'al-nm' }, elName(id)));
      }));
    }
    root.append(h('div', { class: 'al-wrap mk-al' },
      ed.panel(T('Your challenge', 'Jouw uitdaging'), summary),
      ed.panel(T('Pick elements', 'Kies elementen'), tabs, help,
        h('div', { class: 'al-tools' }, h('div', { class: 'al-search' }, App.icon('search'), search), cats), grid)));
    renderHelp(); renderSummary(); renderGrid();
  }
  const CREATE = {
    check: 'valid',
    blank: () => ({ v: 1, start: ROOTS.slice(), target: '', ban: [] }),
    editor: challengeEditor,
    validate: validChallenge,
    summary: (d) => { const p = EL_MAP[d.target] ? planOf(d) : null; return T('Craft ', 'Maak ') + elName(d.target) + (p ? ' · ' + T(`par ${p.length}`, `par ${p.length}`) : ''); },
    thumb: thumbChallenge,
    css: `
    .mk-al { max-width: none; gap: 16px; }
    @container mk-stage (min-width: 740px) {
      .mk-al { display: grid; grid-template-columns: minmax(0, 1fr) minmax(240px, 280px); align-items: start; gap: 22px; }
      .mk-al > .mk-tool:first-child { grid-column: 2; grid-row: 1; }
      .mk-al > .mk-tool:last-child { grid-column: 1; grid-row: 1; }
      .mk-al-grid { grid-template-columns: repeat(auto-fill, minmax(124px, 1fr)); }
    }
    .mk-al-sum { display: flex; flex-direction: column; gap: 12px; }
    .mk-al-row { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; font-size: 13px; }
    .mk-al-row > b { flex-basis: 100%; font: 750 12px var(--round); color: var(--muted); text-transform: uppercase; letter-spacing: .04em; }
    .mk-al-el { display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px 2px 2px; border-radius: 99px; background: var(--surface-2); border: 2px solid var(--line-2); font: 750 13px var(--round); }
    .mk-al-el .al-ico { width: 22px; height: 22px; font-size: 13px; border-radius: 50%; }
    .mk-al-el.tg { border-color: var(--edge); background: var(--hi); color: var(--hi-ink); }
    .mk-al-el.ban { text-decoration: line-through; color: var(--bad); border-color: var(--bad); }
    .mk-al-none { color: var(--muted); font-style: italic; }
    .mk-al-plan { display: flex; flex-direction: column; gap: 4px; padding-top: 10px; border-top: 2px dashed var(--line-2); font-size: 12.5px; color: var(--ink-2); line-height: 1.45; }
    .mk-al-plan b { font: 850 15px var(--round); color: var(--ok); }
    .mk-al-grid { max-height: 52vh; overflow-y: auto; padding: 4px 2px; }
    .mk-al-grid .al-chip.st::after, .mk-al-grid .al-chip.tg::after, .mk-al-grid .al-chip.ban::after { position: absolute; top: -6px; right: -4px; font-size: 9px; font-weight: 900; padding: 1px 5px; border-radius: 99px; border: 1.5px solid var(--ill-ink); color: #231F2A; }
    .mk-al-grid .al-chip.st::after { content: "${T('START', 'START')}"; background: var(--p-teal); color: #fff; }
    .mk-al-grid .al-chip.tg::after { content: "${T('TARGET', 'DOEL')}"; background: var(--p-yellow); }
    .mk-al-grid .al-chip.ban::after { content: "${T('NO', 'NEE')}"; background: var(--bad); color: #fff; }
    .mk-al-grid .al-chip.ban { opacity: .7; }
    `,
  };

  /* ---------- registration ---------- */
  App.register({
    id: 'alchemy',
    name: T('Alchemy', 'Alchemie'),
    cat: 'logic',
    by: 'IAMichan',
    added: '2026-12-08',
    changes: [{ by: 'IAMichan', date: '2026-12-08', what: T('Make your own levels in the editor and share them in the gallery.', 'Maak je eigen levels in de editor en deel ze in de galerij.') },
      { by: 'IAMichan', date: '2026-12-09', what: T('Play with the keyboard or a game controller; the help lists the controls.', 'Speel met toetsenbord of gamecontroller; de uitleg noemt de besturing.') },
      { by: 'IAMichan', date: '2026-12-09', what: T('Sandbox: play with the elements you start with and what failed mixes and hints cost. Under the gear: the drag distance.', 'Zandbak: speel met de elementen waarmee je begint en wat mislukte mixen en hints kosten. Onder het tandwiel: de sleepafstand.') }],
    desc: T('Combine Water, Fire, Earth and Air to discover 120 elements.', 'Combineer Water, Vuur, Aarde en Lucht en ontdek 120 elementen.'),
    tags: 'alchemy alchemie elements elementen combine craft ontdekken little alchemy science magie puzzel',
    badge: T('New', 'Nieuw'),
    daily: true,
    score: { unit: 'moves', better: 'min' },
    icon: '<path d="M9 3h6M10 3v5.5L5.2 17a2.5 2.5 0 0 0 2.2 3.7h9.2a2.5 2.5 0 0 0 2.2-3.7L14 8.5V3"/><path d="M7.5 14.5h9"/><circle cx="11" cy="17.2" r=".8"/><circle cx="14" cy="16.5" r=".6"/>',
    art: (function () {
      const K = '#231F2A';
      const O = `stroke="${K}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;
      const T2 = `stroke="${K}" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"`;
      const spark = (x, y, r, c) => `<path d="M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}z" fill="${c}" stroke="${K}" stroke-width="1.1" stroke-linejoin="round"/>`;
      return `<rect x="1" y="1" width="46" height="46" rx="11" fill="#7B5CC8" ${O}/>` +
        `<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/>` +
        `<ellipse cx="24" cy="40.5" rx="13.5" ry="2.6" fill="rgba(35,31,42,.24)"/>` +
        // flask glass silhouette
        `<path d="M20 12.5h8v6.2l7.4 12.5a4.8 4.8 0 0 1-4.1 7.3H16.7a4.8 4.8 0 0 1-4.1-7.3L20 18.7z" fill="#EAF7F6" ${O}/>` +
        // glowing teal liquid base
        `<path d="M15.4 27.2c3-1.4 5.6 1.5 8.6.2 2.8-1.2 5.4-1.3 8.6.2l2.8 4.6a4.1 4.1 0 0 1-3.5 6.3H16.1a4.1 4.1 0 0 1-3.5-6.3z" fill="#2E9C9A"/>` +
        // golden glow band along liquid surface
        `<path d="M15.5 27.6c3-1.4 5.6 1.4 8.5.2 2.9-1.2 5.4-1.2 8.5.2l1.2 2.2c-3.1-1-5.9-.2-9.5.9-3.1.9-6.2-.5-9.8.6z" fill="#F2C641"/>` +
        // liquid bubbles
        `<circle cx="20.5" cy="33.5" r="2.2" fill="#F2C641" ${T2}/>` +
        `<circle cx="27.8" cy="31.8" r="1.7" fill="#FBF6EA" ${T2}/>` +
        `<circle cx="24.5" cy="24.2" r="1.5" fill="#F2C641" ${T2}/>` +
        // flask outline redraw + neck lip
        `<path d="M20 12.5h8v6.2l7.4 12.5a4.8 4.8 0 0 1-4.1 7.3H16.7a4.8 4.8 0 0 1-4.1-7.3L20 18.7z" fill="none" ${O}/>` +
        `<rect x="18.2" y="10" width="11.6" height="3.2" rx="1.6" fill="#FBF6EA" ${O}/>` +
        // glass glint
        `<path d="M19.8 22.8l-4.2 7.2" fill="none" stroke="rgba(255,255,255,.7)" stroke-width="1.8" stroke-linecap="round"/>` +
        // floating sparkles & rising bubble
        `<circle cx="26.2" cy="6.8" r="1.6" fill="#F2C641" stroke="${K}" stroke-width="1.2"/>` +
        spark(12.2, 16.2, 3.6, '#F2C641') +
        spark(36.2, 14.5, 3.2, '#FBF6EA') +
        spark(37.2, 23.2, 2.2, '#F2C641');
    })(),
    bestLabel: (rec) => {
      const f = rec.get('stat:found', 0);
      if (f) return T(`${f}/${ELEMENTS.length} found`, `${f}/${ELEMENTS.length} gevonden`);
      const w = rec.get('stat:wins', 0);
      return w ? T(`${w} crafted`, `${w} gemaakt`) : null;
    },
    controls: [
      { keys: 'Arrows', pad: 'dpad', do: T('Move between your elements', 'Tussen je elementen bewegen') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Tap an element', 'Tik op een element'), do: T('Pick an element', 'Element kiezen') },
      { keys: 'H', pad: 'RB', touch: T('Tap Hint', 'Tik op Hint'), do: T('Hint', 'Hint') },
      { keys: 'Esc', touch: T('Tap the first slot', 'Tik op het eerste vak'), do: T('Clear your choice', 'Keuze wissen') },
    ],
    help: T(`<p>Start with the four classic elements (<b>Water</b>, <b>Fire</b>, <b>Earth</b> and <b>Air</b>) and combine any two to discover new creations. You can also combine an element with itself!</p>
      <ul><li><b>Tap or click</b> an element to place it in the workbench, then tap a second element to mix them. Tap the result card to keep chaining!</li>
      <li>On desktop you can also <b>drag &amp; drop</b> elements onto the workbench or directly onto another element.</li>
      <li><b>Free play</b>: build your full 120-element encyclopedia. Your discoveries stay saved between sessions.</li>
      <li><b>Challenge, Daily &amp; Levels</b>: craft a specific target element in as few combinations as possible.</li></ul>
      <p>Use <b>Hint</b> for a nudge, or open <b>Recipes</b> to review everything you have discovered. On a keyboard: press <b>H</b> for a hint and <b>Esc</b> to clear the slot.</p>`,
    `<p>Begin met de vier basiselementen (<b>Water</b>, <b>Vuur</b>, <b>Aarde</b> en <b>Lucht</b>) en combineer er twee om nieuwe dingen te ontdekken. Je kunt een element ook met zichzelf combineren!</p>
      <ul><li><b>Tik of klik</b> op een element om het op de werkbank te zetten en tik op een tweede element om te mengen. Tik op het resultaat om direct door te bouwen!</li>
      <li>Op een computer kun je elementen ook <b>slepen</b> naar de werkbank of rechtstreeks op een ander element.</li>
      <li><b>Vrij spel</b>: vul je eigen encyclopedie met alle 120 elementen. Je ontdekkingen blijven bewaard.</li>
      <li><b>Uitdaging, Dagelijks &amp; Levels</b>: maak een specifiek doelelement in zo min mogelijk combinaties.</li></ul>
      <p>Gebruik <b>Hint</b> voor een zetje in de goede richting, of open <b>Recepten</b> om je ontdekkingen terug te zien. Op een toetsenbord geeft <b>H</b> een hint en wist <b>Esc</b> de werkbank.</p>`),
    css,
    tune: TUNE,
    create: CREATE,
    levels: {
      count: LEVELS.length,
      endless: false, // hand-made levels: no endless ones
      get(k) {
        const [target, par] = LEVELS[k - 1];
        const three = par + (par >= 7 ? 1 : 0);
        const two = par + Math.max(2, Math.ceil(par * 0.6));
        const name = elName(target);
        return {
          options: { mode: 'target', target },
          goal: T(`Craft ${name}`, `Maak ${name}`),
          stars: (r) => (r.score <= three && !r.hints ? 3 : r.score <= two ? 2 : 1),
          starsText: T(
            `Stars: 3★ ≤ ${three} moves (no hints) · 2★ ≤ ${two} moves`,
            `Sterren: 3★ ≤ ${three} zetten (geen hints) · 2★ ≤ ${two} zetten`,
          ),
        };
      },
      worlds: [
        [T('Apprentice', 'Leerling'), 1],
        [T('Alchemist', 'Alchemist'), 9],
        [T('Grandmaster', 'Grootmeester'), 17],
      ],
    },
    achievements: [
      { id: 'spark', name: T('First spark', 'Eerste vonk'), desc: T('Discover 15 elements in Free play.', 'Ontdek 15 elementen in Vrij spel.'), icon: 'flame', test: () => App.records('alchemy').get('stat:found', 0) >= 15 },
      { id: 'scholar', name: T('Alchemist', 'Alchemist'), desc: T('Discover 50 elements in Free play.', 'Ontdek 50 elementen in Vrij spel.'), icon: 'star', test: () => App.records('alchemy').get('stat:found', 0) >= 50 },
      { id: 'master', name: T('Grand encyclopedia', 'Grote encyclopedie'), desc: T('Discover all 120 elements in Free play.', 'Ontdek alle 120 elementen in Vrij spel.'), icon: 'crown', test: () => App.records('alchemy').get('stat:found', 0) >= ELEMENTS.length },
      { id: 'pure', name: T('Pure formula', 'Zuivere formule'), desc: T('Finish a Challenge at or under par with no hints.', 'Voltooi een Uitdaging op of onder par zonder hints.'), icon: 'starFill', test: (e) => e.win && e.data && e.data.mode === 'target' && e.data.perfect && !e.hints },
      { id: 'mythic', name: T('Mythmaker', 'Mythenmaker'), desc: T('Craft Alchemy, Dragon or Unicorn in a Challenge.', 'Maak Alchemie, Draak of Eenhoorn in een Uitdaging.'), icon: 'bolt', test: (e) => e.win && e.data && (e.data.target === 'alchemy' || e.data.target === 'dragon' || e.data.target === 'unicorn') },
      { id: 'wins10', name: T('Lab regular', 'Vaste alchemist'), desc: T('Complete 10 Challenges or Levels.', 'Voltooi 10 Uitdagingen of Levels.'), icon: 'trophy', test: () => App.records('alchemy').get('stat:wins', 0) >= 10 },
    ],

    mount(root, ctx) {
      const { h } = ctx;
      // Make: a challenge someone made (own start elements, target and forbidden elements)
      const custom = ctx.custom && ids(ctx.custom.start) && ids(ctx.custom.ban || []) && EL_MAP[ctx.custom.target] ? ctx.custom : null;
      const ban = new Set(custom ? custom.ban || [] : []);
      const isForcedTarget = ctx.mode === 'daily' || ctx.mode === 'duel' || ctx.mode === 'level' || !!custom;
      const gameMode = isForcedTarget ? 'target' : ctx.option('mode', 'free');
      const isTarget = gameMode === 'target';

      /* ---------- state & persistence ---------- */
      let targetId = null;
      let targetPar = 0;
      let discovered = ROOTS.slice();
      let recipesFound = []; // array of [a, b, res]
      let moves = 0;
      let hintsUsed = 0;
      let done = false;
      // the elements a round starts with: the four roots, or in the Sandbox maybe more (never the target, see below)
      const nStart = custom ? ROOTS.length : ctx.tune('start');
      const startWith = (skip) => simplestOrder().filter((id) => id !== skip).slice(0, nStart);

      if (custom) {
        targetId = custom.target;
        discovered = custom.start.slice();
        targetPar = (planWith(new Set(discovered), targetId, ban) || []).length || 1;
      } else if (isTarget) {
        const lockedTarget = ctx.option('target', null);
        const st = ctx.load();
        const validSave = st && st.v === 1 && st.mode === 'target' && st.target && EL_MAP[st.target] &&
          Array.isArray(st.discovered) && (!lockedTarget || st.target === lockedTarget) && (st.start || ROOTS.length) === nStart;
        if (validSave) {
          targetId = st.target;
          discovered = st.discovered.filter((id) => EL_MAP[id]);
          ROOTS.forEach((r) => { if (!discovered.includes(r)) discovered.unshift(r); });
          recipesFound = Array.isArray(st.recipes) ? st.recipes : [];
          moves = st.moves | 0;
          hintsUsed = st.hints | 0;
        } else {
          if (lockedTarget && EL_MAP[lockedTarget]) {
            targetId = lockedTarget;
          } else {
            const pick = CHALLENGE_POOL[ctx.rand(CHALLENGE_POOL.length)];
            targetId = pick[0];
          }
          if (nStart > ROOTS.length) discovered = startWith(targetId);
        }
        targetPar = nStart > ROOTS.length ? (planTo(new Set(startWith(targetId)), targetId) || []).length || 1
          : EXACT_PAR[targetId] || (planTo(new Set(ROOTS), targetId) || []).length || 5;
        if (discovered.includes(targetId)) done = true;
      } else {
        // Free play persists in profile stats so switching to Challenge/Daily never wipes it; the Sandbox has its own
        // collection in its own save, so it never touches the real one
        const col = ctx.sandbox ? ctx.load() : ctx.stat('collection', null);
        if (ctx.sandbox && !(col && col.v === 1 && col.mode === 'free' && col.start === nStart && Array.isArray(col.discovered))) discovered = startWith(null);
        else if (col && col.v === 1 && Array.isArray(col.discovered)) {
          discovered = col.discovered.filter((id) => EL_MAP[id]);
          ROOTS.forEach((r) => { if (!discovered.includes(r)) discovered.unshift(r); });
          recipesFound = Array.isArray(col.recipes) ? col.recipes : [];
          moves = col.moves | 0;
        }
        ctx.setStat('found', discovered.length);
        if (discovered.length >= ELEMENTS.length) done = true;
      }

      const discSet = new Set(discovered);
      const recKeySet = new Set(recipesFound.map(([a, b]) => pairKey(a, b)));
      const recentSet = new Set();

      let slotA = null;
      let slotB = null;
      let lastRes = null; // { kind: 'new'|'known'|'nope', id?: string, a: string, b: string }
      let activeHint = null; // { a, b, res, stage: 1|2 }
      let filterCat = 'all';
      let query = '';
      let sortMode = 'recent'; // 'recent' | 'alpha'

      function persist() {
        if (isTarget) {
          ctx.save({ v: 1, mode: 'target', target: targetId, discovered, recipes: recipesFound, moves, hints: hintsUsed, start: nStart });
        } else if (ctx.sandbox) {
          ctx.save({ v: 1, mode: 'free', start: nStart, discovered, recipes: recipesFound, moves });
        } else {
          ctx.setStat('collection', { v: 1, discovered, recipes: recipesFound, moves });
          ctx.setStat('found', discovered.length);
        }
      }

      /* ---------- UI structure ---------- */
      const bar = isTarget
        ? ctx.bar([
          { key: 'm', label: T('Moves', 'Zetten'), value: moves, hl: true },
          { key: 'f', label: T('Found', 'Gevonden'), value: discovered.length },
          { key: 'p', label: 'Par', value: targetPar },
        ])
        : ctx.bar([
          { key: 'f', label: T('Found', 'Gevonden'), value: `${discovered.length}/${ELEMENTS.length}`, hl: true },
          { key: 'r', label: T('Recipes', 'Recepten'), value: recipesFound.length },
          { key: 'm', label: T('Mixes', 'Pogingen'), value: moves },
        ]);

      const controls = h('div', { class: 'g-row' },
        !isForcedTarget ? ctx.optionSeg('mode', [['free', T('Free play', 'Vrij spel')], ['target', T('Challenge', 'Uitdaging')]], 'free') : null,
        ctx.btn(T('Hint', 'Hint'), onHint, '', 'bulb'),
        ctx.btn(T('Recipes', 'Recepten'), openBook, '', 'star'),
        isTarget
          ? ctx.btn(T('Restart', 'Opnieuw'), () => { ctx.clearSave(); ctx.restart(); }, 'ghost', 'restart')
          : ctx.btn(T('Reset', 'Resetten'), confirmReset, 'ghost', 'restart'));

      let targetCard = null;
      if (isTarget) {
        const te = EL_MAP[targetId];
        targetCard = h('div', { class: 'al-target' },
          h('div', { class: 'al-tbadge', 'aria-hidden': 'true' }, te.icon),
          h('div', { class: 'al-tinfo' },
            h('b', null, T('Craft: ', 'Maak: ') + elName(targetId)),
            h('span', null, custom ? T(`Par: ${targetPar} moves`, `Par: ${targetPar} zetten`) + (ban.size ? T(` · ${ban.size} forbidden`, ` · ${ban.size} verboden`) : '') : T(`Shortest path: ${targetPar} moves`, `Kortste pad: ${targetPar} zetten`))),
          ctx.mode === 'solo' ? ctx.btn(T('New', 'Nieuw'), () => { ctx.clearSave(); ctx.restart(); }, 'ghost', 'restart') : null);
      }

      const slotAEl = h('button', { type: 'button', class: 'al-slot', 'aria-label': T('First element slot', 'Eerste vak'), onclick: () => {
        if (slotA) { slotA = null; slotB = null; lastRes = null; ctx.sfx.soft(); renderBench(); renderTray(); }
      } });
      const slotBEl = h('button', { type: 'button', class: 'al-slot', 'aria-label': T('Second element slot', 'Tweede vak'), onclick: () => {
        if (slotB) { slotB = null; lastRes = null; renderBench(); }
      } });
      const resEl = h('button', { type: 'button', class: 'al-slot res', 'aria-label': T('Result', 'Resultaat'), onclick: () => {
        if (lastRes && lastRes.id && discSet.has(lastRes.id)) {
          slotA = lastRes.id;
          slotB = null;
          lastRes = null;
          ctx.sfx.tap();
          ctx.vibrate(6);
          renderBench();
          renderTray();
        }
      } });
      const msgEl = h('div', { class: 'al-msg', 'aria-live': 'polite' });
      const bench = h('div', { class: 'al-bench' },
        h('div', { class: 'al-slots' },
          slotAEl,
          h('div', { class: 'al-op', 'aria-hidden': 'true' }, '+'),
          slotBEl,
          h('div', { class: 'al-op', 'aria-hidden': 'true' }, '='),
          resEl),
        msgEl);

      // Search + sort + categories
      const searchInput = h('input', {
        type: 'search',
        placeholder: T('Search elements…', 'Zoek elementen…'),
        'aria-label': T('Search elements', 'Zoek elementen'),
        oninput: () => {
          query = searchInput.value.trim().toLowerCase();
          clearBtn.hidden = !query;
          renderTray();
        },
      });
      const clearBtn = h('button', {
        type: 'button', class: 'al-clr', hidden: true, 'aria-label': T('Clear search', 'Zoekveld wissen'),
        onclick: () => { searchInput.value = ''; query = ''; clearBtn.hidden = true; renderTray(); searchInput.focus(); },
      }, App.icon('x'));
      const sortBtn = h('button', {
        type: 'button', class: 'al-sort',
        onclick: () => {
          sortMode = sortMode === 'recent' ? 'alpha' : 'recent';
          sortBtn.textContent = sortMode === 'recent' ? T('Newest', 'Nieuwste') : 'A–Z';
          renderTray();
        },
      }, T('Newest', 'Nieuwste'));

      const catBtns = CATS.map(([id, en, nl, col]) => {
        const b = h('button', {
          type: 'button',
          class: `al-cat${id === filterCat ? ' on' : ''}`,
          onclick: () => {
            filterCat = id;
            catBtns.forEach((x) => x.classList.toggle('on', x === b));
            renderTray();
          },
        }, id === 'all' ? null : h('i', { style: { '--cc': col } }), T(en, nl));
        return b;
      });
      const tools = h('div', { class: 'al-tools' },
        h('div', { class: 'al-srow' },
          h('div', { class: 'al-search' }, App.icon('search'), searchInput, clearBtn),
          sortBtn),
        h('div', { class: 'al-cats' }, catBtns));

      const tray = h('div', { class: 'al-tray', role: 'list', 'aria-label': T('Discovered elements', 'Ontdekte elementen') });
      const keysInfo = h('p', { class: 'al-keys' }, T('Click two elements or drag one onto another · H hint · Esc clear', 'Klik twee elementen of sleep ze op elkaar · H hint · Esc wissen'));

      const wrap = h('div', { class: 'al-wrap' }, targetCard, bench, tools, tray, keysInfo);
      root.append(bar, controls, wrap);

      /* ---------- mixing logic ---------- */
      function setMsg(text, cls) {
        msgEl.className = `al-msg${cls ? ` ${cls}` : ''}`;
        msgEl.textContent = text || '';
      }

      function spawnSparks(parent) {
        const cols = ['#F2C641', '#2E9C9A', '#7B5CC8', '#EE8E33', '#E0679A'];
        const box = h('div', { class: 'al-sparks' });
        for (let i = 0; i < 8; i++) {
          const ang = (i / 8) * Math.PI * 2 + 0.2;
          const dist = 28 + (i % 2) * 14;
          box.appendChild(h('i', {
            class: 'al-spark',
            style: {
              '--dx': `${Math.round(Math.cos(ang) * dist)}px`,
              '--dy': `${Math.round(Math.sin(ang) * dist)}px`,
              '--sc': cols[i % cols.length],
            },
          }));
        }
        parent.appendChild(box);
        ctx.timeout(() => box.remove(), 600);
      }

      function playDiscoveryChime() {
        [523, 659, 784, 1047].forEach((f, i) => {
          ctx.timeout(() => ctx.tone(f, 0.14, 'triangle', 0.06), i * 55);
        });
      }

      function mix(a, b) {
        if (done) return;
        slotA = a;
        slotB = b;
        const k = pairKey(a, b);
        const res = PAIR_MAP[k] || null;
        moves += res && !ban.has(res) ? 1 : ctx.tune('fail'); // a mix that does not react costs 1 move, or the Sandbox value

        if (res && ban.has(res)) {
          lastRes = { kind: 'nope', a, b };
          ctx.tone(190, 0.12, 'triangle', 0.04);
          ctx.vibrate(10);
          setMsg(T(`${elName(res)} is forbidden in this challenge`, `${elName(res)} is verboden in deze uitdaging`), 'bad');
          updateStats();
          renderBench();
          renderTray();
          return;
        }
        if (!res) {
          lastRes = { kind: 'nope', a, b };
          ctx.tone(190, 0.12, 'triangle', 0.04);
          ctx.vibrate(10);
          setMsg(T(`${elName(a)} + ${elName(b)} did not react`, `${elName(a)} + ${elName(b)} reageerde niet`), 'bad');
          persist();
          updateStats();
          renderBench();
          renderTray();
          return;
        }

        const isNew = !discSet.has(res);
        if (!recKeySet.has(k)) {
          recKeySet.add(k);
          recipesFound.unshift([a, b, res]);
        }
        if (isNew) {
          discSet.add(res);
          discovered.push(res);
          recentSet.add(res);
          // clear hint if we just discovered its target or ingredient step
          if (activeHint && (activeHint.res === res || discSet.has(activeHint.res))) activeHint = null;
          lastRes = { kind: 'new', id: res, a, b };
          playDiscoveryChime();
          ctx.vibrate([12, 24, 18]);
          setMsg(T(`New discovery: ${elName(res)}! Tap result to keep building.`, `Nieuw ontdekt: ${elName(res)}! Tik op het resultaat om door te bouwen.`), 'ok');
        } else {
          lastRes = { kind: 'known', id: res, a, b };
          ctx.tone(440, 0.08, 'triangle', 0.045);
          ctx.vibrate(6);
          setMsg(T(`Already discovered: ${elName(res)}`, `Al ontdekt: ${elName(res)}`), '');
        }

        persist();
        updateStats();
        renderBench();
        renderTray();

        // Check win conditions
        if (isTarget && res === targetId) {
          done = true;
          ctx.clearSave();
          const perfect = moves <= targetPar;
          ctx.timeout(() => {
            ctx.finish({
              win: true,
              score: moves,
              hints: hintsUsed,
              data: { mode: 'target', target: targetId, par: targetPar, perfect },
            });
          }, 520);
        } else if (!isTarget && discovered.length >= ELEMENTS.length) {
          done = true;
          ctx.timeout(() => {
            ctx.finish({
              win: true,
              score: moves,
              hints: hintsUsed,
              data: { mode: 'free', found: discovered.length },
            });
          }, 600);
        }
      }

      function selectElement(id) {
        if (done) return;
        // If previous mix finished, tapping starts fresh in Slot A
        if (lastRes) {
          slotA = id;
          slotB = null;
          lastRes = null;
          ctx.sfx.tap();
          ctx.vibrate(6);
          setMsg('', '');
          renderBench();
          renderTray();
          return;
        }
        if (!slotA) {
          slotA = id;
          ctx.sfx.tap();
          ctx.vibrate(6);
          setMsg(T(`Pick a second element to mix with ${elName(id)}`, `Kies een tweede element om met ${elName(id)} te mengen`), '');
          renderBench();
          renderTray();
        } else {
          mix(slotA, id);
        }
      }

      /* ---------- smart hints ---------- */
      function findNextHint() {
        if (isTarget) {
          const plan = custom ? planWith(discSet, targetId, ban) : planTo(discSet, targetId);
          if (plan && plan.length) {
            const [a, b, res] = plan[0];
            return { a, b, res };
          }
          return null;
        }
        // Free play: find all currently craftable undiscovered elements, prefer earliest in catalog
        let best = null;
        for (let i = 0; i < RECIPES.length; i++) {
          const [a, b, res] = RECIPES[i];
          if (discSet.has(a) && discSet.has(b) && !discSet.has(res)) {
            if (!best || EL_ORDER[res] < EL_ORDER[best.res]) best = { a, b, res };
          }
        }
        return best;
      }

      /** A hint is counted, and in the Sandbox it may cost moves too. */
      function useHint() {
        hintsUsed++;
        moves += ctx.tune('hint');
        updateStats();
        persist();
      }

      function onHint() {
        if (done) return;
        if (activeHint && !discSet.has(activeHint.res) && discSet.has(activeHint.a) && discSet.has(activeHint.b)) {
          if (activeHint.stage === 1) {
            activeHint.stage = 2;
            useHint();
          }
        } else {
          const next = findNextHint();
          if (!next) {
            setMsg(T('You have discovered everything!', 'Je hebt alles al ontdekt!'), 'ok');
            return;
          }
          activeHint = { a: next.a, b: next.b, res: next.res, stage: 1 };
          useHint();
        }
        ctx.sfx.soft();
        ctx.vibrate(8);
        if (activeHint.stage === 1) {
          setMsg(T(
            `Hint: try combining ${EL_MAP[activeHint.a].icon} ${elName(activeHint.a)} with something… (tap Hint again for both)`,
            `Hint: probeer ${EL_MAP[activeHint.a].icon} ${elName(activeHint.a)} met iets te combineren… (tik nog eens op Hint voor beide)`,
          ), 'hint');
        } else {
          setMsg(T(
            `Hint: combine ${EL_MAP[activeHint.a].icon} ${elName(activeHint.a)} + ${EL_MAP[activeHint.b].icon} ${elName(activeHint.b)}`,
            `Hint: combineer ${EL_MAP[activeHint.a].icon} ${elName(activeHint.a)} + ${EL_MAP[activeHint.b].icon} ${elName(activeHint.b)}`,
          ), 'hint');
        }
        // If current filter hides the hinted element, switch to All so the player sees it immediately
        if (filterCat !== 'all' || query) {
          filterCat = 'all';
          query = '';
          searchInput.value = '';
          clearBtn.hidden = true;
          catBtns.forEach((b, idx) => b.classList.toggle('on', idx === 0));
        }
        renderTray();
      }

      /* ---------- recipe book & reset modals ---------- */
      function openBook() {
        App.modal((close) => {
          let bQuery = '';
          const bSearch = h('input', {
            type: 'search',
            placeholder: T('Filter recipes…', 'Filter recepten…'),
            oninput: () => { bQuery = bSearch.value.trim().toLowerCase(); drawList(); },
          });
          const list = h('div', { class: 'al-book-list' });
          function drawList() {
            const shown = recipesFound.filter(([a, b, res]) => {
              if (!bQuery) return true;
              return elName(a).toLowerCase().includes(bQuery) || elName(b).toLowerCase().includes(bQuery) || elName(res).toLowerCase().includes(bQuery);
            });
            if (!shown.length) {
              list.replaceChildren(h('p', { class: 'al-empty' }, recipesFound.length
                ? T('No matching recipes.', 'Geen overeenkomende recepten.')
                : T('Combine elements to fill your recipe book!', 'Combineer elementen om je receptenboek te vullen!')));
              return;
            }
            list.replaceChildren(...shown.map(([a, b, res]) => h('div', { class: 'al-rec' },
              h('span', null, `${EL_MAP[a].icon} ${elName(a)}`),
              h('span', { class: 'al-rop' }, '+'),
              h('span', null, `${EL_MAP[b].icon} ${elName(b)}`),
              h('span', { class: 'al-rop' }, '='),
              h('span', { class: 'al-req' }, `${EL_MAP[res].icon} ${elName(res)}`))));
          }
          drawList();

          const catStats = !isTarget ? h('div', { class: 'al-book-cats' }, CATS.slice(1).map(([cid, en, nl]) => {
            const tot = ELEMENTS.filter((e) => e[4] === cid).length;
            const got = discovered.filter((id) => EL_MAP[id].cat === cid).length;
            return h('div', { class: 'al-bcat' }, h('b', null, `${got}/${tot}`), h('span', null, T(en, nl)));
          })) : null;

          return h('div', { class: 'al-book' },
            h('div', { class: 'al-book-hd' },
              h('h3', null, `${T('Recipe book', 'Receptenboek')} (${recipesFound.length})`),
              h('button', { type: 'button', class: 'icon-btn', 'aria-label': T('Close', 'Sluiten'), onclick: close }, App.icon('x'))),
            catStats,
            h('div', { class: 'al-search' }, App.icon('search'), bSearch),
            list);
        }, { wide: true });
      }

      function confirmReset() {
        App.modal((close) => h('div', null,
          h('h3', { style: { marginTop: 0 } }, T('Reset your collection?', 'Verzameling resetten?')),
          h('p', { style: { color: 'var(--muted)' } }, T(
            `This clears all ${discovered.length} discovered elements in Free play and starts again with the 4 basic elements.`,
            `Dit wist alle ${discovered.length} ontdekte elementen in Vrij spel en begint opnieuw met de 4 basiselementen.`,
          )),
          h('div', { class: 'g-row', style: { justifyContent: 'flex-end', marginTop: '14px' } },
            ctx.btn(T('Cancel', 'Annuleren'), close),
            ctx.btn(T('Reset', 'Resetten'), () => {
              close();
              discovered = ctx.sandbox ? startWith(null) : ROOTS.slice();
              discSet.clear();
              discovered.forEach((r) => discSet.add(r));
              recipesFound = [];
              recKeySet.clear();
              recentSet.clear();
              moves = 0;
              hintsUsed = 0;
              done = false;
              slotA = null;
              slotB = null;
              lastRes = null;
              activeHint = null;
              persist();
              updateStats();
              setMsg(T('Collection reset. Start mixing!', 'Verzameling gereset. Begin met mengen!'), '');
              renderBench();
              renderTray();
            }, 'danger'))));
      }

      /* ---------- rendering ---------- */
      function updateStats() {
        if (isTarget) {
          bar.set('m', moves);
          bar.set('f', discovered.length);
          bar.set('p', targetPar);
        } else {
          bar.set('f', `${discovered.length}/${ELEMENTS.length}`);
          bar.set('r', recipesFound.length);
          bar.set('m', moves);
        }
      }

      function fillSlot(el, id, placeholder) {
        el.classList.toggle('filled', !!id);
        if (!id) {
          el.replaceChildren(h('span', { class: 'al-ph' }, placeholder));
          return;
        }
        const e = EL_MAP[id];
        el.replaceChildren(
          h('span', { class: 'al-em', style: { '--al-c': CAT_COL[e.cat] } }, e.icon),
          h('span', { class: 'al-lb' }, elName(id)));
      }

      function renderBench() {
        fillSlot(slotAEl, slotA, T('Pick 1st', 'Kies 1e'));
        fillSlot(slotBEl, slotB, T('Pick 2nd', 'Kies 2e'));

        resEl.className = 'al-slot res';
        if (!lastRes) {
          resEl.replaceChildren(h('span', { class: 'al-ph' }, T('Result', 'Resultaat')));
          return;
        }
        if (lastRes.kind === 'nope') {
          resEl.classList.add('nope');
          resEl.replaceChildren(
            h('span', { class: 'al-em', style: { '--al-c': 'var(--bad)' } }, '💨'),
            h('span', { class: 'al-lb' }, T('No mix', 'Geen mix')));
          return;
        }
        const e = EL_MAP[lastRes.id];
        resEl.classList.add(lastRes.kind === 'new' ? 'new' : 'known');
        resEl.replaceChildren(
          lastRes.kind === 'new' ? h('span', { class: 'al-newtag' }, T('New', 'Nieuw')) : null,
          h('span', { class: 'al-em', style: { '--al-c': CAT_COL[e.cat] } }, e.icon),
          h('span', { class: 'al-lb' }, elName(lastRes.id)));
        if (lastRes.kind === 'new') spawnSparks(resEl);
      }

      function visibleElements() {
        const list = discovered.filter((id) => {
          const e = EL_MAP[id];
          if (filterCat !== 'all' && e.cat !== filterCat) return false;
          if (query && !elName(id).toLowerCase().includes(query)) return false;
          return true;
        });
        if (sortMode === 'alpha') {
          list.sort((a, b) => elName(a).localeCompare(elName(b)));
        } else {
          list.reverse(); // newest discoveries first
        }
        return list;
      }

      function renderTray() {
        const list = visibleElements();
        if (!list.length) {
          tray.replaceChildren(h('div', { class: 'al-empty' }, T('No elements match your filter.', 'Geen elementen gevonden voor dit filter.')));
          return;
        }
        const frag = document.createDocumentFragment();
        list.forEach((id) => {
          const e = EL_MAP[id];
          const isSel = slotA === id && !lastRes;
          const isHint = activeHint && !discSet.has(activeHint.res) &&
            (id === activeHint.a || (activeHint.stage === 2 && id === activeHint.b));
          const btn = h('button', {
            type: 'button',
            class: `al-chip${isSel ? ' sel' : ''}${isHint ? ' hint' : ''}${recentSet.has(id) ? ' fresh' : ''}`,
            dataset: { id },
            role: 'listitem',
            onclick: () => {
              if (suppressClick) { suppressClick = false; return; }
              selectElement(id);
            },
          },
          h('span', { class: 'al-ico', style: { '--al-c': CAT_COL[e.cat] } }, e.icon),
          h('span', { class: 'al-nm' }, elName(id)));
          frag.appendChild(btn);
        });
        tray.replaceChildren(frag);
      }

      /* ---------- pointer drag & drop (mouse/pen: drag onto workbench or another element) ---------- */
      let drag = null;
      let suppressClick = false;

      function clearDropTargets() {
        bench.classList.remove('over');
        slotAEl.classList.remove('over');
        slotBEl.classList.remove('over');
        tray.querySelectorAll('.al-chip.over').forEach((el) => el.classList.remove('over'));
      }

      function dropTargetAt(x, y) {
        const el = document.elementFromPoint(x, y);
        if (!el) return null;
        const chip = el.closest('.al-chip');
        if (chip && tray.contains(chip)) return { kind: 'chip', el: chip, id: chip.dataset.id };
        if (slotAEl.contains(el)) return { kind: 'slotA', el: slotAEl };
        if (slotBEl.contains(el)) return { kind: 'slotB', el: slotBEl };
        if (bench.contains(el)) return { kind: 'bench', el: bench };
        return null;
      }

      ctx.on(tray, 'pointerdown', (e) => {
        if (done || e.pointerType === 'touch' || e.button !== 0) return;
        const chip = e.target.closest('.al-chip');
        if (!chip) return;
        const id = chip.dataset.id;
        drag = { id, sx: e.clientX, sy: e.clientY, started: false, ghost: null };
      });

      ctx.on(window, 'pointermove', (e) => {
        if (!drag) return;
        if (!drag.started) {
          if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < ctx.tune('drag')) return;
          drag.started = true;
          const item = EL_MAP[drag.id];
          drag.ghost = h('div', { class: 'al-ghost' },
            h('span', { class: 'al-ico', style: { '--al-c': CAT_COL[item.cat] } }, item.icon),
            h('span', null, elName(drag.id)));
          document.body.appendChild(drag.ghost);
        }
        drag.ghost.style.left = `${e.clientX}px`;
        drag.ghost.style.top = `${e.clientY}px`;
        clearDropTargets();
        const hit = dropTargetAt(e.clientX, e.clientY);
        if (hit) hit.el.classList.add('over');
      });

      function endDrag(e) {
        if (!drag) return;
        const cur = drag;
        drag = null;
        clearDropTargets();
        if (!cur.started) return;
        cur.ghost.remove();
        suppressClick = true;
        ctx.timeout(() => { suppressClick = false; }, 50);
        const hit = e ? dropTargetAt(e.clientX, e.clientY) : null;
        if (!hit) return;
        if (hit.kind === 'chip') {
          mix(cur.id, hit.id);
        } else if (hit.kind === 'slotA') {
          slotA = cur.id;
          slotB = null;
          lastRes = null;
          ctx.sfx.tap();
          setMsg(T(`Pick a second element to mix with ${elName(cur.id)}`, `Kies een tweede element om met ${elName(cur.id)} te mengen`), '');
          renderBench();
          renderTray();
        } else if (hit.kind === 'slotB') {
          if (slotA && !lastRes) mix(slotA, cur.id);
          else {
            slotA = cur.id;
            slotB = null;
            lastRes = null;
            ctx.sfx.tap();
            renderBench();
            renderTray();
          }
        } else if (hit.kind === 'bench') {
          selectElement(cur.id);
        }
      }

      ctx.on(window, 'pointerup', endDrag);
      ctx.on(window, 'pointercancel', () => endDrag(null));
      ctx.cleanup(() => { if (drag && drag.ghost) drag.ghost.remove(); });

      /* ---------- keyboard navigation ---------- */
      ctx.keys((e) => {
        if (e.key === 'Escape') {
          if (slotA || lastRes || activeHint) {
            e.preventDefault();
            slotA = null;
            slotB = null;
            lastRes = null;
            activeHint = null;
            setMsg('', '');
            renderBench();
            renderTray();
          }
          return;
        }
        if (e.key === 'h' || e.key === 'H') {
          e.preventDefault();
          onHint();
          return;
        }
        if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
          const chips = Array.from(tray.querySelectorAll('.al-chip'));
          if (!chips.length) return;
          const idx = chips.indexOf(document.activeElement);
          e.preventDefault();
          if (idx < 0) {
            chips[0].focus();
            return;
          }
          const r0 = chips[0].getBoundingClientRect();
          const cols = Math.max(1, Math.round(tray.clientWidth / (r0.width + 6)));
          let next = idx;
          if (e.key === 'ArrowRight') next = Math.min(chips.length - 1, idx + 1);
          else if (e.key === 'ArrowLeft') next = Math.max(0, idx - 1);
          else if (e.key === 'ArrowDown') next = Math.min(chips.length - 1, idx + cols);
          else if (e.key === 'ArrowUp') next = Math.max(0, idx - cols);
          chips[next].focus();
        }
      });

      /* ---------- initial paint ---------- */
      if (isTarget) {
        setMsg(T(`Combine elements to craft ${elName(targetId)}!`, `Combineer elementen om ${elName(targetId)} te maken!`), '');
      } else if (discovered.length === ROOTS.length) {
        setMsg(T('Tap any two elements below to discover something new!', 'Tik hieronder op twee elementen om iets nieuws te ontdekken!'), '');
      } else if (done) {
        setMsg(T(`Encyclopedia complete! All ${ELEMENTS.length} elements discovered.`, `Encyclopedie compleet! Alle ${ELEMENTS.length} elementen ontdekt.`), 'ok');
      }
      renderBench();
      renderTray();
    },
  });
})(window.App);
