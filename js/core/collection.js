/* Sticker book (App.collection): a sticker per game in App.games, so a new game gets one by itself. Tiers:
   1 bronze = played a round, 2 silver = won a round or cleared a level, 3 gold = 15 levels cleared (all, with fewer)
   or, without levels, 10 wins. Derived from the stats and level stars the profile already has, so returning players
   keep what they earned. Stickers unlock cosmetics only (UNLOCKS). Per profile under 'stickers':
   { seen: { game: tier }, n: count at the last round, frame, theme }. The screens: js/shell/stickers.js.
   Not part of the startup: js/core/loader.js loads it while idle (App.loadStickers), and js/core/profile.js applies the
   chosen colour and frame before the first paint (App.profile.look). Rounds finished before this file is in are
   listed in App.progress.early: their stickers count anyway (they come from the stats), and catchUp() below
   announces them and gives the collecting achievements they earned. */
(function (App) {
  'use strict';
  const T = App.T, P = App.profile, PR = App.progress, KEY = 'stickers';
  const GOLD_WINS = 10, GOLD_LEVELS = 15;
  const TIERS = [null, { id: 'bronze', name: T('Bronze', 'Brons') }, { id: 'silver', name: T('Silver', 'Zilver') }, { id: 'gold', name: T('Gold', 'Goud') }];
  /** Rewards by sticker count; the colours are --acc-<id> in css/shell.css. */
  const UNLOCKS = [
    { id: 'ring', kind: 'frame', at: 5, name: T('Ring frame', 'Ringkader') },
    { id: 'mint', kind: 'theme', at: 10, name: T('Mint colour', 'Muntkleur') },
    { id: 'dots', kind: 'frame', at: 15, name: T('Dotted frame', 'Stippelkader') },
    { id: 'sky', kind: 'theme', at: 20, name: T('Sky colour', 'Luchtkleur') },
    { id: 'gold', kind: 'frame', at: 30, name: T('Gold frame', 'Gouden kader') },
    { id: 'coral', kind: 'theme', at: 40, name: T('Coral colour', 'Koraalkleur') },
    { id: 'rainbow', kind: 'frame', at: 50, name: T('Rainbow frame', 'Regenboogkader') },
    { id: 'lilac', kind: 'theme', at: 65, name: T('Lilac colour', 'Lilakleur') },
  ];

  const hasLevels = (g) => !!(App.levels && App.levels.has(g));
  /** Towards gold: { have, need } levels cleared or rounds won. */
  const goldProgress = (g, s) => hasLevels(g) ? { have: App.levels.totals(g).passed, need: Math.min(GOLD_LEVELS, g.levels.count) }
    : { have: ((s || PR.stats()).perGame[g.id] || {}).wins || 0, need: GOLD_WINS };
  /** Tier 0 (none) to 3 (gold) of game g for stats s. */
  function tier(g, s) {
    s = s || PR.stats();
    const pg = s.perGame[g.id] || {};
    const hl = hasLevels(g);
    const lv = hl ? App.levels.totals(g).passed : 0;
    const have = hl ? lv : (pg.wins || 0);
    const need = hl ? Math.min(GOLD_LEVELS, g.levels.count) : GOLD_WINS;
    return !pg.played && !lv ? 0 : have >= need ? 3 : pg.wins || lv ? 2 : 1;
  }
  /** { games: [{ game, tier }], count, total, gold, next: the next reward or null }. */
  let memo = null;
  function state(s) {
    if (s && memo && memo.s === s) return memo.r; // a round tests every achievement with the same stats
    const st = s || PR.stats();
    const games = App.games.map((game) => ({ game, tier: tier(game, st) }));
    let count = 0, gold = 0;
    for (const x of games) { if (x.tier) count++; if (x.tier === 3) gold++; }
    const r = { games, count, total: games.length, gold, next: UNLOCKS.find((u) => u.at > count) || null };
    if (s) memo = { s, r };
    return r;
  }
  /** Per category the tier all its games have at least (0: no full set). */
  function sets(st) {
    const o = {};
    (st || state()).games.forEach((x) => { o[x.game.cat] = Math.min(o[x.game.cat] == null ? 3 : o[x.game.cat], x.tier); });
    return o;
  }

  /** The first time on a profile, everything earned so far counts as seen: no pile of announcements. */
  function data() {
    let d = P.get(KEY, null);
    if (!d || !d.seen) {
      const st = state(), seen = {};
      st.games.forEach((x) => { if (x.tier) seen[x.game.id] = x.tier; });
      d = Object.assign({ frame: null, theme: null }, d, { seen, n: st.count });
      // a profile without any progress stays empty in the store: an untouched device must not look like it has
      // progress of its own (the cloud would then ask which side to keep instead of downloading)
      if (st.count || d.frame || d.theme) P.set(KEY, d);
    }
    return d;
  }
  /** After a round: { got: new or better stickers of the games played (ids), unlocks, count, total, next } or null.
      Tiers that changed without playing (a sync, a restored backup) become seen quietly. */
  function after(ids, d) {
    const st = state(), got = [];
    st.games.forEach((x) => {
      const was = d.seen[x.game.id] || 0;
      if (x.tier <= was) return;
      d.seen[x.game.id] = x.tier;
      if (ids.includes(x.game.id)) got.push({ game: x.game, tier: x.tier, was });
    });
    const unlocks = UNLOCKS.filter((u) => u.at > (d.n || 0) && u.at <= st.count);
    d.n = Math.max(d.n || 0, st.count);
    P.set(KEY, d);
    return got.length || unlocks.length ? { got, unlocks, count: st.count, total: st.total, next: st.next } : null;
  }
  // every finished round passes App.progress.record: its result gets .stickers
  const record = PR.record;
  PR.record = (...a) => {
    let d = null;
    try { d = data(); } catch (e) { console.error('[Playdeck] stickers', e); }
    const res = record(...a);
    if (res && d) try { res.stickers = after([a[0] && a[0].game], d); } catch (e) { console.error('[Playdeck] stickers', e); }
    return res;
  };

  /* ---------- rewards ---------- */
  /** Frame or colour of the active profile (null: default), straight from the store (js/core/profile.js). */
  const chosen = P.look;
  /** Use an unlocked reward (id null: the default). Returns whether it did. */
  function choose(kind, id) {
    const u = id && UNLOCKS.find((x) => x.id === id && x.kind === kind);
    // frames and colours from levels (js/core/progress.js) share this storage
    if (id && (!u || state().count < u.at) && !PR.rewardOpen(kind, id)) return false;
    const d = data();
    d[kind] = id || null;
    P.set(KEY, d);
    P.paint();
    return true;
  }
  /** Adds the chosen frame (or frame id, for a preview) to an avatar from App.profile.avatar. */
  function frame(el, id) {
    const f = id === undefined ? chosen('frame') : id;
    if (f && el) el.classList.add('fr-' + f);
    return el;
  }

  /** Collecting achievements, part of App.progress.allAchievements. */
  const achievements = () => [
    { id: 'stk10', name: T('Sticker fan', 'Stickerfan'), desc: T('Collect 10 stickers.', 'Verzamel 10 stickers.'), icon: 'star', test: (e, s) => state(s).count >= 10 },
    { id: 'stk25', name: T('Collector', 'Verzamelaar'), desc: T('Collect 25 stickers.', 'Verzamel 25 stickers.'), icon: 'medal', test: (e, s) => state(s).count >= 25 },
    { id: 'stkset', name: T('Full set', 'Complete set'), desc: T('Get a sticker for every game in one category.', 'Haal een sticker voor elk spel in één categorie.'), icon: 'crown', test: (e, s) => Object.values(sets(state(s))).some((t) => t > 0) },
    { id: 'stkgold', name: T('Golden touch', 'Gouden handje'), desc: T('Collect 10 gold stickers.', 'Verzamel 10 gouden stickers.'), icon: 'trophy', test: (e, s) => state(s).gold >= 10 },
  ];

  /** Rounds finished before this file was in (App.progress.early, js/core/progress.js): their stickers, the rewards
      they unlocked and the collecting achievements they earned. Returns { stickers, newAch } or null. */
  function catchUp() {
    const early = PR.early || [];
    PR.early = null;
    // a first time on this profile counts everything as seen (data()): earned, without announcements
    const d = P.get(KEY, null), stickers = d && d.seen ? after(early, d) : (data(), null);
    const s = PR.stats(), got = PR.unlocked(), newAch = achievements().filter((a) => !got[a.id] && a.test(null, s));
    newAch.forEach((a) => { got[a.id] = Date.now(); });
    if (newAch.length) P.set('ach', got);
    return stickers || newAch.length ? { stickers, newAch } : null;
  }

  App.collection = { TIERS, UNLOCKS, GOLD_WINS, GOLD_LEVELS, hasLevels, goldProgress, tier, state, sets, data, chosen, choose, frame, achievements, catchUp };
  // announced by js/shell/stickers.js once it is in
  try { App.collection.missed = catchUp(); } catch (e) { console.error('[Playdeck] stickers', e); }
})(window.App);
