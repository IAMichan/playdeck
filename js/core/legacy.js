/* Legacy: Playdeck used Dutch internal names (game ids like 'galgje', categories like 'Logica', option values like
   'klassiek', achievement ids and the storage prefix 'speelkamer:'). Everything is English now; this file makes sure
   nothing gets lost:
   - migrate(): rewrites the stored progress once, on the first start after the update (before anything reads it)
   - gameId()/options(): normalize old ids and option values in duel codes, links and server data
   - seedId(): puzzles are generated from the OLD id, so daily challenges and levels stay exactly the same
   Loaded first, before i18n.js and store.js. The maps (GAMES, OPTIONS, ACH, ...) are the single source of truth for the
   rename; keep them as long as old links, duel codes or installations may still be around. */
(function () {
  'use strict';
  const App = (window.App = window.App || {});
  // the screen's address: js/boot.js sets it first; the build tools (tools/catalog.mjs) run this file without it
  if (!App.nav) App.nav = { virtual: false, hash: () => location.hash, replace: (h) => history.replaceState(history.state, '', location.pathname + location.search + h) };

  /* ---------- maps: old → new ---------- */
  const GAMES = {'moorddoku': 'murderdoku', 'codekraker': 'codebreaker', 'lichtjes': 'lights-out', 'verdubbel': 'double-up', 'mijnenveger': 'minesweeper', 'schuif': 'sliding-puzzle', 'woordjacht': 'word-hunt', 'galgje': 'hangman', 'woordzoeker': 'word-search', 'woordduel': 'word-duel', 'woordbord': 'word-board', 'slang': 'snake', 'steenbreker': 'brick-breaker', 'tafeltennis': 'table-tennis', 'reeks': 'sequence', 'reactieduel': 'reaction-duel', 'bke': 'tic-tac-toe', 'vieropeenrij': 'four-in-a-row', 'schaken': 'chess', 'kamertje': 'dots-and-boxes', 'zeeslag': 'sea-battle', 'pesten': 'crazy-eights'};
  const CATS = { Logica: 'logic', Puzzel: 'puzzle', Woord: 'words', Arcade: 'arcade', Bord: 'board', Kaart: 'cards', Kennis: 'trivia' };
  const FILTERS = { Alles: 'all', Favorieten: 'favs' };
  /** Per (new) game id: { optionKey: { oldValue: newValue } }. */
  const OPTIONS = {'codebreaker': {'var': {'uniek': 'unique', 'krap': 'tight', 'rijk': 'colours'}}, 'crazy-eights': {'rule': {'klassiek': 'classic', 'streng': 'strict', 'heer': 'king'}}, 'dots-and-boxes': {'rule': {'gewoon': 'normal', 'goud': 'gold', 'eenmaal': 'noextra'}}, 'double-up': {'var': {'blok': 'boulders'}}, 'hangman': {'mode': {'streng': 'strict'}}, 'memory': {'theme': {'dieren': 'animals', 'eten': 'food', 'ruimte': 'space', 'verkeer': 'traffic'}}, 'minesweeper': {'shape': {'ruit': 'diamond', 'kruis': 'cross', 'rooster': 'grid'}, 'mode': {'nogok': 'noguess'}}, 'reaction-duel': {'tasks': {'groen': 'green', 'vormen': 'shapes', 'sterren': 'stars', 'som': 'sum', 'woordkleur': 'wordcolor', 'pijlen': 'arrows'}}, 'reversi': {'start': {'kruis': 'cross', 'rij': 'side', 'gaten': 'holes'}}, 'sea-battle': {'fleet': {'klassiek': 'classic', 'klein': 'small', 'groot': 'large', 'snel': 'fast'}, 'sea': {'eilanden': 'islands'}}, 'snake': {'maze': {'pilaren': 'pillars', 'balken': 'beams', 'kader': 'frame', 'hoeken': 'corners', 'planken': 'planks', 'kruis': 'cross', 'kamers': 'rooms', 'kam': 'comb', 'ringen': 'rings', 'stippen': 'dots'}}, 'solitaire': {'kind': {'spin1': 'spider1', 'spin2': 'spider2'}, 'goal': {'af': 'foundation', 'los': 'solve', 'reeks': 'runs'}}, 'sudoku': {'var': {'foutloos': 'flawless'}}, 'tic-tac-toe': {'rule': {'klassiek': 'classic', 'omgekeerd': 'reverse', 'verdwijn': 'vanish'}}, 'word-duel': {'mode': {'lang': 'long'}}};
  /** Per (new) game id: { oldOptionKey: newOptionKey } (OPTIONS above uses the new keys). */
  const OPTION_KEYS = {'four-in-a-row': {'rij': 'line'}, 'sea-battle': {'zee': 'sea'}, 'solitaire': {'doel': 'goal', 'zetten': 'maxMoves'}};
  /** Per (new) game id: { oldAchievementId: newAchievementId }. */
  const ACH = {'binairo': {'snel6': 'fast6', 'vlot8': 'quick8', 'tien': 'ten'}, 'brick-breaker': {'vuur': 'fire', 'ballen5': 'balls5', 'eenleven': 'onelife', 'snel3': 'fast3', 'stenen5000': 'bricks5000'}, 'chess': {'snelmat': 'quickmate', 'promotie': 'promotion', 'meester': 'master', 'remise': 'draw'}, 'codebreaker': {'twee': 'two', 'scherp': 'sharp', 'nippertje': 'lastgasp', 'krap': 'tight', 'regenboog': 'rainbow', 'zes': 'six'}, 'crazy-eights': {'tafel': 'table', 'schoon': 'clean', 'stapel': 'stacker', 'boer': 'lastjack', 'streng': 'strict', 'reeks': 'streak'}, 'dots-and-boxes': {'goud': 'gold', 'keten': 'chain', 'groot': 'big', 'ruim': 'dominant', 'eenmaal': 'noextra', 'meester': 'master', 'feest': 'party'}, 'double-up': {'klein': 'small', 'keien': 'boulders', 'punten': 'points', 'ruim': 'roomy', 'terug': 'noundo'}, 'four-in-a-row': {'schuin': 'diagonal', 'snel': 'fast', 'vijf': 'five', 'groot': 'big', 'klein': 'small', 'meester': 'master', 'reeks': 'streak', 'vol': 'full'}, 'hangman': {'foutloos': 'flawless', 'streng': 'strict', 'nippertje': 'thread', 'honderd': 'hundred'}, 'lights-out': {'zuinig': 'thrifty', 'snel': 'fast', 'precies': 'precise'}, 'memory': {'foutloos': 'flawless', 'groot': 'elephant', 'schuif': 'unshaken', 'krap': 'lastmove', 'themas': 'themes', 'paren': 'pairs'}, 'minesweeper': {'snel': 'fast', 'novlag': 'noflags', 'vormen': 'shapes', 'logica': 'logic', 'duizend': 'springclean'}, 'murderdoku': {'snel': 'fast', 'z25': 'cases25', 'z100': 'cases100'}, 'nonogram': {'kunst10': 'art10', 'kunstall': 'artall', 'groot': 'large', 'snel10': 'fast10', 'zonder': 'nocheck', 'vijf': 'five'}, 'quiz': {'reeks': 'streak', 'flits': 'flash', 'kluis': 'vault'}, 'reaction-duel': {'vier': 'four', 'schoon': 'flawless', 'flits': 'quick', 'kort': 'short'}, 'reflex': {'flits': 'flash', 'ijskoud': 'icecold', 'scherp': 'sharp', 'honderd': 'hundred'}, 'reversi': {'hoeken': 'corners', 'leeg': 'wipeout', 'ruim': 'crushing', 'nipt': 'close', 'groot': 'big', 'gaten': 'holes', 'meester': 'master'}, 'sea-battle': {'scherp': 'sharpshooter', 'heel': 'unscathed', 'eiland': 'islands', 'groot': 'big', 'snel': 'fast', 'admiraal': 'admiral', 'reeks': 'streak'}, 'sliding-puzzle': {'zuinig3': 'thrifty3', 'vlot4': 'nimble4', 'groot': 'grandmaster', 'kunst': 'art', 'kleur': 'colour', 'limiet': 'limit'}, 'snake': {'lang30': 'long30', 'goud5': 'gold5', 'portaal10': 'portal10', 'krimp3': 'shrink3', 'rond25': 'wrap25', 'appels500': 'apples500'}, 'solitaire': {'snel': 'fast', 'trek3': 'draw3', 'zuinig': 'thrifty', 'puur': 'nopeek', 'spin1': 'spider1', 'spin2': 'spider2'}, 'sudoku': {'smet': 'spotless', 'bliksem': 'lightning', 'foutloos': 'flawless'}, 'table-tennis': {'nul': 'shutout', 'twee': 'twoballs', 'krimp': 'shrink', 'snel': 'fast'}, 'tic-tac-toe': {'muur': 'rock', 'groot': 'big', 'veld': 'field', 'omgekeerd': 'reversed', 'verdwijn': 'vanishing', 'bliksem': 'lightning', 'reeks': 'streak'}, 'word-board': {'volrek': 'fullrack', 'voltreffer': 'directhit', 'bouwer': 'builder', 'meester': 'master'}, 'word-duel': {'zeven': 'seven', 'honderd': 'century', 'waterval': 'waterfall', 'schat': 'vocab'}, 'word-hunt': {'een': 'one', 'twee': 'two', 'zeven': 'seven', 'nippertje': 'lastgasp', 'reeks': 'streak', 'lengtes': 'lengths'}, 'word-search': {'snel': 'fast', 'groot': 'big', 'themas': 'themes', 'woorden': 'words'}};
  /** Per (new) game id: { oldKey: newKey } for stored keys after 'g:<id>:' (e.g. 'best:all:streng', 'stat:...'). */
  const KEYS = {'hangman': {'best:all:streng': 'best:all:strict', 'best:short:streng': 'best:short:strict', 'best:long:streng': 'best:long:strict'}, 'minesweeper': {'stat:nogok': 'stat:noguess'}, 'word-duel': {'best:pts:lang': 'best:pts:long'}};
  /** Games whose saved in-progress round can't be converted; it is discarded once. */
  const DROP_SAVE = ['murderdoku'];
  const ROUTES = [[/^#\/beurten\/nieuw(?=\/|$)/, '#/turns/new'], [/^#\/beurten\/doe-mee(?=\/|$)/, '#/turns/join'], [/^#\/beurten(?=\/|$)/, '#/turns'], [/^#\/beurt(?=\/|$)/, '#/turn'], [/^#\/welkom$/, '#/welcome']];

  const OLD_PREFIX = 'speelkamer:', PREFIX = 'playdeck:';
  const OLD_OF = Object.fromEntries(Object.entries(GAMES).map(([o, n]) => [n, o]));

  const gameId = (id) => (typeof id === 'string' && GAMES[id]) || id;
  const cat = (c) => CATS[c] || c;
  const optKey = (game, k) => ((OPTION_KEYS[gameId(game)] || {})[k]) || k;
  const optValue = (game, k, v) => {
    const m = (OPTIONS[gameId(game)] || {})[optKey(game, k)];
    if (!m || typeof v !== 'string') return v;
    if (Object.hasOwn(m, v)) return m[v];
    return v.includes(',') ? v.split(',').map((x) => (Object.hasOwn(m, x) ? m[x] : x)).join(',') : v; // lists like 'groen,stroop'
  };
  /** Options of a game with old keys and values replaced. */
  const options = (game, o) => {
    if (!o || typeof o !== 'object' || Array.isArray(o)) return o;
    const r = {};
    for (const k of Object.keys(o)) r[optKey(game, k)] = optValue(game, k, o[k]);
    return r;
  };
  /** A value from any option key of this game (for keys like 'best:<value>'). */
  const anyOptValue = (game, v) => {
    const m = OPTIONS[gameId(game)] || {};
    for (const k of Object.keys(m)) if (Object.hasOwn(m[k], v)) return m[k][v];
    return v;
  };
  const achId = (id) => {
    const i = id.indexOf(':');
    if (i < 0) return id; // global achievement, already English
    const g = gameId(id.slice(0, i)), a = id.slice(i + 1);
    return g + ':' + ((ACH[g] && ACH[g][a]) || a);
  };
  const pick = (o, m) => Object.fromEntries(Object.keys(m || {}).filter((k) => Object.hasOwn(o, k)).map((k) => [k, o[k]]));
  const mapKeys = (o, fn) => (o && typeof o === 'object' && !Array.isArray(o) ? Object.fromEntries(Object.entries(o).map(([k, v]) => [fn(k), v])) : o);

  App.legacy = {
    PREFIX, OLD_PREFIX,
    gameId, cat, options,
    /** The id a game's puzzles are generated from: the old id, so seeds (daily, levels) never change. */
    seedId: (id) => String(id).replace(/^[a-z0-9-]+/, (g) => OLD_OF[g] || g), // also 'murderdoku:opts' → 'moorddoku:opts'
    /** Old hash routes (#/galgje, #/beurten/…) → new ones; null if nothing changes. */
    route(hash) {
      let h = String(hash || '');
      for (const [re, to] of ROUTES) h = h.replace(re, to);
      const sub = /^#\/(nearby|online|turns\/new)\/([a-z0-9-]+)(.*)$/.exec(h);
      if (sub && GAMES[sub[2]]) h = '#/' + sub[1] + '/' + GAMES[sub[2]] + sub[3];
      const m = /^#\/([a-z0-9-]+)(.*)$/.exec(h);
      if (m && GAMES[m[1]]) h = '#/' + GAMES[m[1]] + m[2];
      return h !== hash ? h : null;
    },
    /** Server data (rooms, async games, friends' daily results) that may still carry old ids. */
    fromServer(x) {
      if (Array.isArray(x)) return x.map(App.legacy.fromServer);
      if (!x || typeof x !== 'object') return x;
      const r = {};
      for (const [k, v] of Object.entries(x)) {
        const nk = GAMES[k] || k; // objects keyed by game id
        r[nk] = k === 'game' ? gameId(v) : v && typeof v === 'object' ? App.legacy.fromServer(v) : v;
      }
      if (typeof r.game === 'string' && r.options && typeof r.options === 'object') r.options = options(r.game, r.options);
      return r;
    },
  };

  /* ---------- one-time migration of localStorage ---------- */
  const recKey = (game, rest) => {
    // 'k=v&k=v' (sorted by key) or 'std', see js/shell/results.js
    if (rest === 'std') return rest;
    const o = Object.fromEntries(rest.split('&').map((p) => { const i = p.indexOf('='); return [p.slice(0, i), p.slice(i + 1)]; }));
    const n = options(game, o);
    return Object.keys(n).sort().map((k) => k + '=' + n[k]).join('&');
  };

  function gameKey(game, rest, v) {
    // rest is everything after 'g:<id>:'
    if (rest.startsWith('rec:')) return ['rec:' + recKey(game, rest.slice(4)), v];
    if (rest.startsWith('set:')) return ['set:' + optKey(game, rest.slice(4)), optValue(game, rest.slice(4), v)];
    if (KEYS[game] && Object.hasOwn(KEYS[game], rest)) return [KEYS[game][rest], v];
    if (rest === 'save' || rest.startsWith('save:')) {
      if (DROP_SAVE.includes(game)) return null;
      return [rest, v && typeof v === 'object' && !Array.isArray(v) ? Object.assign({}, v, options(game, pick(v, OPTIONS[game]))) : v];
    }
    if (rest.startsWith('stat:') && Array.isArray(v)) return [rest, v.map((x) => anyOptValue(game, x))]; // e.g. shapes/themes played
    if (rest.startsWith('best:')) return [rest.split(':').map((p, i) => (i ? anyOptValue(game, p) : p)).join(':'), v]; // best:<values>
    return [rest, v];
  }

  function profileKey(sub, v) {
    let m;
    if ((m = /^g:([a-z0-9-]+):(.*)$/.exec(sub))) {
      const g = gameId(m[1]), r = gameKey(g, m[2], v);
      return r && ['g:' + g + ':' + r[0], r[1]];
    }
    if ((m = /^lv:([a-z0-9-]+)$/.exec(sub))) return ['lv:' + gameId(m[1]), v];
    if ((m = /^daily:([^:]+):([a-z0-9-]+)$/.exec(sub))) return ['daily:' + m[1] + ':' + gameId(m[2]), v];
    if (sub === 'stats' && v && typeof v === 'object') return [sub, Object.assign({}, v, { perGame: mapKeys(v.perGame, gameId), cats: mapKeys(v.cats, cat) })];
    if (sub === 'ach') return [sub, mapKeys(v, achId)];
    if (sub === 'rivals' && v && typeof v === 'object') return [sub, Object.fromEntries(Object.entries(v).map(([k, x]) => [k, Object.assign({}, x, { games: mapKeys(x && x.games, gameId) })]))];
    if (sub === 'turns:inbox') return null; // a cache: fetched again
    return [sub, v];
  }

  function convert(k, v) {
    let m;
    if ((m = /^(p:[^:]+:)(.*)$/.exec(k))) { const r = profileKey(m[2], v); return r && [m[1] + r[0], r[1]]; }
    if ((m = /^seen:(.*)$/.exec(k))) return ['seen:' + gameId(m[1]), v];
    if (k === 'meta') return [k, mapKeys(v, gameId)];
    if (k === 'favs' && Array.isArray(v)) return [k, v.map(gameId)];
    if (k === 'filter') return [k, FILTERS[v] || cat(v)];
    if (k === 'welkom') return ['welcome', v]; // seen the welcome page
    if (k === 'party:last' && v && Array.isArray(v.games)) return [k, Object.assign({}, v, { games: v.games.map(gameId) })];
    return [k, v];
  }

  /** One stored key (without prefix) with its value in the new names; null if it should be dropped. */
  App.legacy.convertKey = (k, v) => { try { return convert(k, v); } catch (e) { return [k, v]; } };
  /** [oldKey, newKey | null] pairs migrated on this start (js/core/cloud.js pushes them). */
  App.legacy.migrated = [];

  App.legacy.migrate = function () {
    try {
      // the cloud session and sync state only move to the new prefix
      Object.keys(localStorage).filter((k) => k.startsWith('speelkamer-cloud:')).forEach((k) => {
        const n = 'playdeck-cloud:' + k.slice('speelkamer-cloud:'.length);
        if (localStorage.getItem(n) == null) localStorage.setItem(n, localStorage.getItem(k));
        localStorage.removeItem(k);
      });
      if (localStorage.getItem(PREFIX + 'migrated')) return;
      const old = Object.keys(localStorage).filter((k) => k.startsWith(OLD_PREFIX));
      for (const k of old) {
        const raw = localStorage.getItem(k);
        let v;
        try { v = JSON.parse(raw); } catch (e) { v = raw; }
        const ok = k.slice(OLD_PREFIX.length), r = App.legacy.convertKey(ok, v);
        if (r && localStorage.getItem(PREFIX + r[0]) == null) localStorage.setItem(PREFIX + r[0], JSON.stringify(r[1]));
        if (!r || r[0] !== ok || JSON.stringify(r[1]) !== JSON.stringify(v)) App.legacy.migrated.push([ok, r ? r[0] : null]);
      }
      old.forEach((k) => localStorage.removeItem(k));
      localStorage.setItem(PREFIX + 'migrated', '1');
    } catch (e) {
      console.warn('[Playdeck] migrating stored data failed', e);
    }
  };
  App.legacy.migrate();

  /* old links (#/galgje, #/beurten/doe-mee/…) keep working */
  const to = App.legacy.route(App.nav.hash());
  if (to) App.nav.replace(to);
})();
