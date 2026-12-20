/* Registry: namespace, categories and the game contract.
   Every game calls App.register({...}). The contract is described in docs/game-contract.md. */
(function () {
  'use strict';
  const App = (window.App = window.App || {});
  App.games = [];
  App.byId = {};

  /** Categories. Adding a new category = one line here + a colour in css/app.css. */
  /* The key (logic, puzzle, ...) is internal; always display App.catLabel(cat). */
  const T = App.T;
  App.CATS = {
    logic: { color: 'var(--c-logic)', label: T('Logic', 'Logica') },
    puzzle: { color: 'var(--c-puzzle)', label: T('Puzzle', 'Puzzel') },
    words: { color: 'var(--c-words)', label: T('Words', 'Woord') },
    arcade: { color: 'var(--c-arcade)', label: T('Arcade', 'Arcade') },
    board: { color: 'var(--c-board)', label: T('Board', 'Bord') },
    cards: { color: 'var(--c-cards)', label: T('Cards', 'Kaart') },
    trivia: { color: 'var(--c-trivia)', label: T('Trivia', 'Kennis') },
  };
  App.catLabel = (c) => (App.CATS[c] ? App.CATS[c].label : c);

  const REQUIRED = { id: 'string', name: 'string', cat: 'string', desc: 'string', icon: 'string', mount: 'function' };
  const OPTIONAL = {
    help: 'string', css: 'string', tags: 'string', badge: 'string', order: 'number',
    bestLabel: 'function', // (records) => string|null, short line on the card
    preview: 'function', // optional illustration for the home screen suggestion, used once the game file is loaded
    score: 'object', // { unit: 'time'|'points'|'moves', better: 'min'|'max' } → duels, records, leaderboards
    daily: 'boolean', // takes part in the daily challenge (requires score and ctx.rng)
    duel: 'boolean', // false = no duel codes (on by default when score exists)
    players: 'object', // { min, max } players on one device (ctx.players)
    setup: 'boolean', // true = the game picks players/opponent itself (otherwise the shell shows 'Play together')
    online: 'boolean', // playable via Nearby/Online (ctx.net / ctx.room), see js/core/turnbased.js
    multiplayer: 'any', // true or { min?, max?, devicesOnly? }: uses ctx.multiplayer() (2..6+ devices Nearby & Online)
    computer: 'boolean', // true = has its own computer opponent (board games always have one); shown on the game's web page
    board: 'boolean', // set by App.registerBoardGame so lazy-loaded stubs still report board-game capabilities
    async: 'boolean', // playable At your pace (taking turns via the server), see js/shell/turns.js
    surprise: 'boolean', // false = needs other players or devices: left out of 'Surprise me' on the home screen
    art: 'string', // illustrated game icon, SVG content for viewBox 0 0 48 48 (otherwise App.GAME_ART[id] or icon)
    levels: 'object', // { count, get(n) → { options, goal?, pass?, stars? }, worlds? }, see js/core/levels.js
    achievements: 'object', // [{ id, name, desc, test(ev, stats) }] the game's own achievements
    by: 'any', // who made the game: a GitHub username, or a list of them (credits, changelog and the help dialog)
    added: 'string', // when the game was added, 'YYYY-MM-DD' (changelog in Settings)
    credits: 'string', // optional thanks: inspiration, sounds, word lists or other work by others
    changes: 'object', // changes to the game after it was added: [{ by, date: 'YYYY-MM-DD', what }], oldest first
    tune: 'object', // values players may change, each within the range the maker chose: [{ key, name, min, max, def, step?, feel?, restart?, desc?, fmt? }]
                    //   feel: true → in the game's settings in every mode; the rest only in the Sandbox (#/<id>/sandbox), see App.tuneErrors
    create: 'object', // Make: players build their own puzzles/maps in an editor and share them, see js/core/creator.js
    needs: 'object', // ids of other games whose file this game uses (e.g. ['chess']): loaded first (js/core/loader.js)
    data: 'object', // shared data files this game reads (js/data/<name>.js, e.g. ['dict-nl']): loaded first, into App.DATA
    tutorial: 'object', // { steps: [{ text, target?, waitFor? }], options?, seed? }: guided first round, see js/core/tutorial.js
    zen: 'any', // true or { hide?: [bar keys] }: offers Zen (no timer shown, no fail state, no records), the game reads ctx.zen
    undo: 'boolean', // true = the shell shows an Undo button (Ctrl/Cmd+Z) once the game calls ctx.onUndo(fn)
    hints: 'any', // true or { max?, cost?, explain? }: the shell shows a Hint button (H) once the game calls ctx.onHint(fn)
    tv: 'object', // big screen layout: { min, max, options?, screen(stage, room, info, api), phone(...) }, see js/shell/tv.js
    replay: 'boolean', // false = don't record replays of this game (js/core/clip.js; board games: App.registerBoardGame)
    controls: 'object', // keys and controller buttons: [{ keys: 'F', pad: 'X', do: 'Flag' }], shown in the help (js/core/input.js)
  };
  /** Controller buttons a `controls` entry may name (dpad and stick are the arrows). */
  App.PAD_BUTTONS = ['dpad', 'stick', 'A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Start', 'Select'];
  /** Errors in a game's `controls` (empty = OK). */
  App.controlsErrors = function (list) {
    if (!Array.isArray(list)) return ['"controls" must be a list of { keys?, pad?, touch?, do }'];
    const errors = [], strs = (v) => [].concat(v == null ? [] : v).every((x) => typeof x === 'string' && x.length > 0 && x.length < 24);
    list.forEach((c, i) => {
      const at = `"controls"[${i}]`;
      if (!c || typeof c !== 'object') { errors.push(`${at} must be { keys?, pad?, touch?, do }`); return; }
      if (typeof c.do !== 'string' || !c.do.trim()) errors.push(`${at}.do must say what the keys do`);
      if (c.keys == null && c.pad == null && c.touch == null) errors.push(`${at} needs keys, pad or touch`);
      if (!strs(c.keys)) errors.push(`${at}.keys must be a key name or a list of them`);
      if (!strs(c.pad) || ![].concat(c.pad || []).every((p) => App.PAD_BUTTONS.includes(p))) errors.push(`${at}.pad must be one or more of ${App.PAD_BUTTONS.join(', ')}`);
      if (c.touch != null && (typeof c.touch !== 'string' || !c.touch.trim() || c.touch.length > 48)) errors.push(`${at}.touch must be a text of at most 48 characters`);
      for (const k of Object.keys(c)) if (!['keys', 'pad', 'touch', 'do'].includes(k)) errors.push(`${at} has an unknown field "${k}"`);
    });
    return errors;
  };
  const GITHUB_NAME = /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/;
  /** The makers of a game as a list of GitHub usernames (empty if unknown). */
  App.authors = (g) => (g && g.by ? [].concat(g.by) : []);
  /** Changes made to a game after it was added, newest first, each with its makers as a list. */
  App.changes = (g) => (g && Array.isArray(g.changes) ? g.changes : []).map((c, i) => ({ by: [].concat(c.by), date: c.date, what: c.what, i }))
    .sort((a, b) => b.date.localeCompare(a.date) || b.i - a.i);
  /** Everyone who worked on a game: the makers first, then whoever changed it (most changes first). */
  App.contributors = function (g) {
    const makers = App.authors(g), count = {};
    App.changes(g).forEach((c) => c.by.forEach((n) => { count[n] = (count[n] || 0) + 1; }));
    const others = Object.keys(count).filter((n) => !makers.includes(n)).sort((a, b) => count[b] - count[a] || a.localeCompare(b));
    return makers.concat(others).map((name) => ({ name, maker: makers.includes(name), changes: count[name] || 0 }));
  };
  /** Errors in a game's list of changes (empty = OK); shared with tools/check.mjs. */
  App.changeErrors = function (changes) {
    if (changes == null) return [];
    if (!Array.isArray(changes)) return ['"changes" must be a list of { by, date, what }'];
    const errors = [];
    changes.forEach((c, i) => {
      const at = `"changes"[${i}]`;
      if (!c || typeof c !== 'object') { errors.push(`${at} must be { by, date, what }`); return; }
      const by = [].concat(c.by == null ? [] : c.by);
      if (!by.length || !by.every((n) => typeof n === 'string' && GITHUB_NAME.test(n) && n !== 'your-github-name')) errors.push(`${at}.by must be a GitHub username or a list of them`);
      if (typeof c.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(c.date)) errors.push(`${at}.date must be a date as YYYY-MM-DD`);
      if (typeof c.what !== 'string' || !c.what.trim()) errors.push(`${at}.what must say in a short sentence what changed`);
      for (const k of Object.keys(c)) if (!['by', 'date', 'what'].includes(k)) errors.push(`${at} has an unknown field "${k}"`);
    });
    return errors;
  };
  /** Link to a maker's GitHub profile. */
  App.authorUrl = (name) => 'https://github.com/' + encodeURIComponent(name);

  /** How a game plays over Nearby/Online: { min, max, kind } devices, or null when it doesn't. Kinds: 'component'
      (`multiplayer`, its own lobby), 'board' (App.registerBoardGame), 'versus' (`players` up to 2 or more: head to head
      on two devices) and 'race' (a `score`: the same puzzle at the same time). A component game with
      `multiplayer.nearbyOnly` (real time that needs a direct connection) gets nearbyOnly: never offered Online. The lobby (js/shell/lobby.js) and the
      static game pages (tools/pages.mjs) both use this, so they always agree. */
  App.netRange = function (g) {
    if (!g) return null;
    const p = g.players;
    if (g.multiplayer) {
      const m = typeof g.multiplayer === 'object' ? g.multiplayer : {};
      const min = Math.max(2, m.min || (p && p.min) || 2);
      const r = { min, max: Math.max(min, Math.min(6, m.max || (p && p.max) || 6)), kind: 'component' };
      if (m.nearbyOnly) r.nearbyOnly = true; // real time over a direct connection: never offered Online
      return r;
    }
    if (App.turnbased && App.turnbased.has(g) && g.online !== false) {
      const min = Math.max(2, (p && p.min) || 2);
      return { min, max: Math.max(min, Math.min(6, (p && p.max) || 2)), kind: 'board' };
    }
    if (p && p.max >= 2 && g.online !== false) return { min: 2, max: 2, kind: 'versus' };
    if (g.score && g.duel !== false && g.race !== false) return { min: 2, max: 6, kind: 'race' };
    return null;
  };

  /** Errors in a game's tune list (empty = OK); shared with tools/check.mjs.
      Every value has a range the maker tested: ctx.tune() never returns anything outside it, so no setting can break the game.
      feel: the value only changes how the game feels (sensitivity, smoothing), never how hard it is: it may be changed in
      every mode, also in daily challenges and duels. Without feel the value only changes in the Sandbox, where nothing counts. */
  App.tuneErrors = function (tune) {
    if (tune == null) return [];
    if (!Array.isArray(tune) || !tune.length) return ['"tune" must be a non-empty list of { key, name, min, max, def }'];
    const errors = [], seen = new Set();
    const num = (v) => typeof v === 'number' && Number.isFinite(v);
    tune.forEach((t, i) => {
      const at = `"tune"[${i}]`;
      if (!t || typeof t !== 'object') { errors.push(`${at} must be an object`); return; }
      if (typeof t.key !== 'string' || !/^[a-zA-Z][a-zA-Z0-9]*$/.test(t.key)) errors.push(`${at}.key must be letters and digits`);
      else if (seen.has(t.key)) errors.push(`${at}.key "${t.key}" is used twice`);
      else seen.add(t.key);
      if (typeof t.name !== 'string' || !t.name) errors.push(`${at}.name is missing`);
      if (!num(t.min) || !num(t.max) || !(t.min < t.max)) errors.push(`${at} needs numbers min < max`);
      else if (!num(t.def) || t.def < t.min || t.def > t.max) errors.push(`${at}.def must lie between min and max`);
      if (t.step != null && !(num(t.step) && t.step > 0)) errors.push(`${at}.step must be a positive number`);
      for (const k of ['feel', 'restart']) if (t[k] != null && typeof t[k] !== 'boolean') errors.push(`${at}.${k} must be true or false`);
      if (t.desc != null && typeof t.desc !== 'string') errors.push(`${at}.desc must be a string`);
      if (t.fmt != null && typeof t.fmt !== 'function') errors.push(`${at}.fmt must be a function (value) => text`);
      for (const k of Object.keys(t)) if (!['key', 'name', 'min', 'max', 'def', 'step', 'feel', 'restart', 'desc', 'fmt'].includes(k)) errors.push(`${at} has an unknown field "${k}"`);
    });
    return errors;
  };

  /** Checks a game against the contract. Returns a list of errors (empty = OK). */
  App.validateGame = function (g) {
    const errors = [];
    if (!g || typeof g !== 'object') return ['register() expects an object'];
    for (const [k, t] of Object.entries(REQUIRED)) if (typeof g[k] !== t) errors.push(`"${k}" is missing or not a ${t}`);
    for (const [k, t] of Object.entries(OPTIONAL)) if (g[k] != null && t !== 'any' && typeof g[k] !== t) errors.push(`"${k}" must be a ${t}`);
    if (g.by != null && !([].concat(g.by).length && [].concat(g.by).every((n) => typeof n === 'string' && GITHUB_NAME.test(n)))) errors.push('"by" must be a GitHub username or a list of them');
    if (g.added != null && !/^\d{4}-\d{2}-\d{2}$/.test(g.added)) errors.push('"added" must be a date as YYYY-MM-DD');
    errors.push(...App.changeErrors(g.changes));
    if (g.controls != null) errors.push(...App.controlsErrors(g.controls));
    errors.push(...App.tuneErrors(g.tune));
    if (g.create != null && App.creator) errors.push(...App.creator.specErrors(g.create));
    if (g.tutorial != null && App.coach) errors.push(...App.coach.specErrors(g.tutorial));
    for (const k of Object.keys(g)) if (!(k in REQUIRED) && !(k in OPTIONAL)) errors.push(`unknown field "${k}"`);
    if (typeof g.id === 'string' && !/^[a-z0-9-]+$/.test(g.id)) errors.push('"id" may only contain lowercase letters, digits and -');
    if (g.cat && !App.CATS[g.cat]) errors.push(`unknown category "${g.cat}" (choose from ${Object.keys(App.CATS).join(', ')})`);
    // a stub from js/games/meta.js (js/core/loader.js) is replaced by the real game, it doesn't count
    if (g.id && App.byId[g.id] && typeof App.byId[g.id].mount === 'function') errors.push(`id "${g.id}" is already registered`);
    if (g.score && (!['time', 'points', 'moves'].includes(g.score.unit) || !['min', 'max'].includes(g.score.better))) errors.push('"score" must be { unit: time|points|moves, better: min|max }');
    if (g.daily && !g.score) errors.push('"daily" requires "score"');
    if (g.players && !(g.players.min >= 1 && g.players.max >= g.players.min)) errors.push('"players" must be { min, max }');
    if (g.multiplayer != null && typeof g.multiplayer !== 'boolean') {
      if (typeof g.multiplayer !== 'object') errors.push('"multiplayer" must be true or { min?, max?, devicesOnly?, nearbyOnly? }');
      else if ((g.multiplayer.min != null && g.multiplayer.min < 2) || (g.multiplayer.max != null && g.multiplayer.max < (g.multiplayer.min || 2))) errors.push('"multiplayer" min/max must be >= 2 with max >= min');
    }
    if (g.zen != null && g.zen !== true && g.zen !== false) {
      if (typeof g.zen !== 'object' || (g.zen.hide != null && !(Array.isArray(g.zen.hide) && g.zen.hide.every((k) => typeof k === 'string')))) errors.push('"zen" must be true or { hide?: [bar item keys] }');
      else for (const k of Object.keys(g.zen)) if (k !== 'hide') errors.push(`"zen" has an unknown field "${k}"`);
    }
    if (g.hints != null && g.hints !== true && g.hints !== false) {
      if (typeof g.hints !== 'object') errors.push('"hints" must be true or { max?, cost?, explain? }');
      else {
        if (g.hints.max != null && !(Number.isInteger(g.hints.max) && g.hints.max > 0)) errors.push('"hints".max must be a whole number above 0');
        if (g.hints.cost != null && typeof g.hints.cost !== 'string') errors.push('"hints".cost must be a short text, e.g. T(\'+30 s\', \'+30 s\')');
        if (g.hints.explain != null && typeof g.hints.explain !== 'boolean') errors.push('"hints".explain must be true or false');
        for (const k of Object.keys(g.hints)) if (k !== 'max' && k !== 'cost' && k !== 'explain') errors.push(`"hints" has an unknown field "${k}"`);
      }
    }
    return errors;
  };

  App.register = function (g) {
    const errors = App.validateGame(g);
    if (errors.length) {
      const msg = `[Playdeck] game "${(g && g.id) || '?'}" not registered:\n  - ` + errors.join('\n  - ');
      console.error(msg);
      App.registerErrors = (App.registerErrors || []).concat({ id: g && g.id, errors });
      return false;
    }
    if (App.levels) App.levels.fill(g);
    const stub = App.byId[g.id];
    if (stub && stub.aka && !g.aka) g.aka = stub.aka; // the name in the other language, from meta (search: js/shell/home.js)
    const at = stub ? App.games.indexOf(stub) : -1;
    if (at >= 0) App.games[at] = g; else App.games.push(g);
    App.byId[g.id] = g;
    App._regVer = (App._regVer || 0) + 1;
    return true;
  };

  /** Adds a game's CSS to <head> once, only when the game opens. */
  const injected = new Set();
  App.injectCss = function (id, css) {
    if (!css || injected.has(id)) return;
    injected.add(id);
    const s = document.createElement('style');
    s.dataset.game = id;
    s.textContent = css;
    document.head.appendChild(s);
  };
})();
