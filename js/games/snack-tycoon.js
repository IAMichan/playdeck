/* Snack Tycoon: run a chain of snack stands for a season. Every morning you see the weather forecast and the news,
   then you buy stands, hire staff, set your prices and open up. The cash you have at the end is your score.
   The whole season (weather, events, how busy it is) is drawn from ctx.rng before the first day, so your choices
   never change what comes next: a daily challenge and a duel play the very same season for everyone.
   The rival stand, the health inspector and the supplier deals are drawn up front too, after the weather and the news,
   so a seed keeps the weather and news it always had.
   Career (solo): seasons in a row, kept per profile in App.records('snack-tycoon').get('career'). Every season earns
   stars to spend on permanent upgrades, and new snacks unlock as the career grows. Each career season has its own seed.
   Levels: 30 fixed scenarios (LEVELS) with their own goal; level n always plays the same season. */
(function (App) {
  'use strict';
  const T = App.T;

  /* ---------- the rules (pure, no DOM; App.snackTycoon exposes them for tests) ---------- */
  // the screen and the square draw icons (IC, by id); the emoji is only for the share text, which is plain text
  const PRODUCTS = [
    { id: 'lem', emoji: '🍋', name: T('Lemonade', 'Limonade'), cost: 0.3, price: 2, base: 40, stand: 120, rent: 4, w: { sun: 1.2, cloud: 0.8, rain: 0.45, heat: 1.9 } },
    { id: 'ice', emoji: '🍦', name: T('Ice cream', 'IJs'), cost: 0.8, price: 3.5, base: 36, stand: 300, rent: 8, w: { sun: 1.3, cloud: 0.7, rain: 0.3, heat: 2.1 } },
    { id: 'fry', emoji: '🍟', name: T('Fries', 'Friet'), cost: 1, price: 5, base: 34, stand: 600, rent: 15, w: { sun: 1, cloud: 1.1, rain: 1.3, heat: 0.8 } },
    { id: 'piz', emoji: '🍕', name: T('Pizza', 'Pizza'), cost: 2.5, price: 11, base: 28, stand: 1300, rent: 35, w: { sun: 0.9, cloud: 1.1, rain: 1.5, heat: 0.7 } },
    // only in the career (from season `from`) and in some levels
    { id: 'smo', emoji: '🥤', name: T('Smoothies', 'Smoothies'), cost: 1.2, price: 4.5, base: 32, stand: 450, rent: 10, w: { sun: 1.25, cloud: 0.85, rain: 0.5, heat: 1.8 }, from: 2 },
    { id: 'don', emoji: '🥙', name: T('Döner', 'Döner'), cost: 3, price: 12, base: 30, stand: 1800, rent: 40, w: { sun: 0.95, cloud: 1.1, rain: 1.35, heat: 0.8 }, from: 4 },
  ];
  const CLASSIC = 4; // the products of a normal season
  // icons by key (IC); the emoji is only for the share text
  const WEATHER = {
    sun: { emoji: '☀️', name: T('Sunny', 'Zonnig') },
    cloud: { emoji: '☁️', name: T('Cloudy', 'Bewolkt') },
    rain: { emoji: '🌧️', name: T('Rain', 'Regen') },
    heat: { emoji: '🔥', name: T('Heatwave', 'Hittegolf') },
  };
  const W_ODDS = [['sun', 35], ['cloud', 30], ['rain', 25], ['heat', 10]];
  const ODDS = {
    normal: W_ODDS,
    summer: [['sun', 45], ['cloud', 20], ['rain', 10], ['heat', 25]],
    autumn: [['sun', 20], ['cloud', 35], ['rain', 40], ['heat', 5]],
    rainy: [['sun', 10], ['cloud', 25], ['rain', 62], ['heat', 3]],
  };
  const EVENTS = {
    festival: { icon: 'festival', name: T('Festival', 'Festival'), text: T('Everything +50%', 'Alles +50%'), mult: 1.5 },
    bus: { icon: 'bus', name: T('Tour buses', 'Touringcars'), text: T('Everything +30%', 'Alles +30%'), mult: 1.3 },
    roadworks: { icon: 'roadworks', name: T('Roadworks', 'Wegwerkzaamheden'), text: T('Everything −40%', 'Alles −40%'), mult: 0.6 },
    craze: { icon: 'star', name: T('Trending', 'Hype'), text: null, mult: 2 }, // one product ×2
  };
  const E_ODDS = [['festival', 3], ['bus', 4], ['roadworks', 3], ['craze', 4]];
  // days with a choice: a rival next door (3 days in a row), the health inspector, a supplier deal
  const SPECIAL = {
    rival: { icon: 'shop', name: T('Rival stand', 'Concurrent'), text: T('Your busiest snack −35%', 'Je drukste snack −35%') },
    inspect: { icon: 'clipboard', name: T('Health inspector', 'Keuringsdienst'), text: T('Clean up or risk a fine', 'Schoonmaken of een boete riskeren') },
    deal: { icon: 'box', name: T('Supplier deal', 'Aanbieding leverancier'), text: T('Cheap ingredients for 5 days', '5 dagen goedkope inkoop') },
  };
  const RIVAL_HIT = 0.65, RIVAL_CHEAP = 0.9, FINE = 25, CLEAN_CAP = 0.8, DEAL_DAYS = 5;
  // [price ×, demand ×, reputation change per day]
  const PRICE = [[0.75, 1.35, 0.02], [1, 1, 0], [1.35, 0.68, -0.03]];
  const CAP = 30, STAFF_MAX = 4, WAGE = 20, AD_BOOST = 1.4;
  const DIFF = {
    easy: { demand: 1.2, rent: 0.8, goal: 4000 },
    normal: { demand: 1, rent: 1, goal: 5500 },
    hard: { demand: 0.85, rent: 1.25, goal: 6000 },
  };

  const weighted = (rng, list) => {
    let r = rng.next() * list.reduce((a, x) => a + x[1], 0);
    for (const [v, wt] of list) { r -= wt; if (r < 0) return v; }
    return list[list.length - 1][0];
  };
  /** The whole season, drawn up front: [{ w, ev, evp, noise[], sp }] for days 1..n (+2 to look ahead).
      o = { np: products in play (4), odds: 'normal' | 'summer' | 'autumn' | 'rainy' }. */
  function season(rng, n, eventChance, o) {
    const np = (o && o.np) || CLASSIC, odds = ODDS[o && o.odds] || W_ODDS;
    const out = [];
    let w = 'sun';
    for (let i = 0; i < n + 2; i++) {
      w = i === 0 ? 'sun' : rng.chance(0.45) ? w : weighted(rng, odds);
      const ev = i > 0 && rng.chance(eventChance) ? weighted(rng, E_ODDS) : null;
      const evp = rng.int(np);
      out.push({ w, ev, evp, noise: PRODUCTS.slice(0, np).map(() => Math.round((0.88 + rng.next() * 0.24) * 100) / 100), sp: null });
    }
    // the days with a choice come last, so the weather and the news of a seed stay what they were
    if (eventChance > 0) {
      const rival = rng.chance(Math.min(0.8, eventChance * 2)), from = 3 + rng.int(Math.max(1, n - 5));
      for (let i = 0; i < n + 2; i++) { const x = rng.next(); out[i].sp = i > 0 && x < eventChance * 0.15 ? 'inspect' : i > 0 && x < eventChance * 0.3 ? 'deal' : null; }
      if (rival) for (let i = from; i < Math.min(n + 2, from + 3); i++) out[i].sp = 'rival';
    }
    return out;
  }
  const standCost = (p, owned) => Math.round(p.stand * Math.pow(1.35, owned) / 10) * 10;
  const staffCost = (staff) => 200 * (staff + 1);
  const adCost = (day) => 25 + 5 * day;
  const dealCost = (day) => 50 + 15 * day;
  const capacity = (n, staff, capMul) => Math.round(CAP * capMul * n * (1 + 0.25 * staff));
  const evMult = (d, i) => !d.ev ? 1 : d.ev === 'craze' ? (d.evp === i ? EVENTS.craze.mult : 1) : EVENTS[d.ev].mult;
  /** The snack a rival opens next to: the one with the most stands (the first on a tie), or -1. */
  const rivalTarget = (s) => { let b = -1; s.stands.forEach((n, i) => { if (n && (b < 0 || n > s.stands[b])) b = i; }); return b; };
  const totalStands = (s) => s.stands.reduce((a, b) => a + (b || 0), 0);

  /* Career upgrades: tiers cost stars; effects() turns the tiers into multipliers for playDay. */
  const UPGRADES = [
    { id: 'rec', icon: 'book', name: T('Better recipes', 'Betere recepten'), desc: T('+8% customers per level', '+8% klanten per niveau'), cost: [2, 4, 6, 9, 13] },
    { id: 'cap', icon: 'grow', name: T('Bigger stands', 'Grotere kramen'), desc: T('Every stand serves 15% more per level', 'Elke kraam helpt 15% meer per niveau'), cost: [2, 4, 6, 9, 13] },
    { id: 'loyal', icon: 'card', name: T('Loyalty card', 'Klantenpas'), desc: T('Reputation drops 20% slower per level', 'Je naam zakt 20% trager per niveau'), cost: [2, 4, 7, 10] },
    { id: 'supp', icon: 'truck', name: T('Cheaper supplier', 'Goedkopere leverancier'), desc: T('Ingredients 10% cheaper per level', 'Inkoop 10% goedkoper per niveau'), cost: [2, 4, 7, 10] },
    { id: 'mkt', icon: 'megaphone', name: T('Marketing office', 'Marketingbureau'), desc: T('Ads bring 15% more and cost 15% less per level', 'Reclame brengt 15% meer en kost 15% minder per niveau'), cost: [3, 6, 10] },
  ];
  const UP = Object.fromEntries(UPGRADES.map((u) => [u.id, u]));
  const tier = (up, id) => Math.max(0, Math.min(UP[id].cost.length, (up && up[id]) | 0));
  function effects(up) {
    return { demand: 1 + 0.08 * tier(up, 'rec'), cap: 1 + 0.15 * tier(up, 'cap'), loss: 1 - 0.2 * tier(up, 'loyal'), cost: 1 - 0.1 * tier(up, 'supp'), ad: AD_BOOST + 0.15 * tier(up, 'mkt'), adCost: 1 - 0.15 * tier(up, 'mkt') };
  }
  const NONE = effects({});
  const adPrice = (day, e) => Math.round(adCost(day) * (e || NONE).adCost);

  /** Plays one day. Returns the report; changes s (cash, rep, day). e = effects() of the career upgrades. */
  function playDay(s, sched, diff, k, e) {
    e = e || NONE;
    const d = sched[s.day - 1];
    const growth = 1 + 0.05 * (s.day - 1);
    const rt = d.sp === 'rival' ? rivalTarget(s) : -1;
    const clean = d.sp === 'inspect' && !!s.clean;
    const fee = d.sp === 'deal' && s.takeDeal ? dealCost(s.day) : 0;
    if (fee) s.deal = DEAL_DAYS;
    const supply = s.deal > 0 ? 0.5 : 1;
    const lines = [];
    let rev = 0, cogs = 0, rent = 0, sold = 0, demand = 0, repPrice = 0, open = 0;
    PRODUCTS.forEach((p, i) => {
      const n = s.stands[i];
      if (!n) return;
      const pr = PRICE[s.price[i]];
      const riv = i === rt ? (s.price[i] === 0 ? RIVAL_CHEAP : RIVAL_HIT) : 1;
      const dem = Math.round(p.base * diff.demand * k.demand * growth * Math.sqrt(n) * p.w[d.w] * evMult(d, i) * (s.ad ? e.ad : 1) * pr[1] * s.rep * d.noise[i] * e.demand * riv);
      const cap = capacity(n, s.staff, k.cap * e.cap * (clean ? CLEAN_CAP : 1));
      const sd = Math.min(dem, cap);
      const r = Math.round(sd * p.price * pr[0]);
      const c = Math.round(sd * p.cost * e.cost * supply);
      const re = Math.round(p.rent * n * diff.rent);
      rev += r; cogs += c; rent += re; sold += sd; demand += dem; repPrice += pr[2]; open++;
      lines.push({ i, demand: dem, cap, sold: sd, rev: r, cost: c + re, rival: i === rt });
    });
    const fine = d.sp === 'inspect' && !clean ? FINE * totalStands(s) : 0;
    const wages = s.staff * WAGE, ad = s.ad ? adPrice(s.day, e) : 0;
    const profit = rev - cogs - rent - wages - ad - fine - fee;
    const served = demand ? sold / demand : 1;
    const rep0 = s.rep;
    let dr = open ? repPrice / open : 0;
    if (served >= 0.95) dr += 0.04; else if (served < 0.7) dr -= 0.06;
    if (d.sp === 'inspect') dr += clean ? 0.06 : -0.1;
    if (dr < 0) dr *= e.loss;
    s.rep = Math.round(Math.min(1.4, Math.max(0.6, s.rep + dr)) * 100) / 100;
    s.cash += profit;
    s.best = Math.max(s.best || 0, profit);
    const rep = { day: s.day, w: d.w, ev: d.ev, evp: d.evp, sp: d.sp || null, lines, rev, cogs, rent, wages, ad, fine, fee, clean, profit, served, dRep: Math.round((s.rep - rep0) * 100) };
    s.day++;
    s.ad = false;
    s.clean = false;
    s.takeDeal = false;
    if (s.deal > 0) s.deal--;
    return rep;
  }

  /** A fresh season: o = { days, cash, events, np, odds, only: [product indices] | null, rep }. */
  function newSeason(rng, o) {
    const np = o.np || CLASSIC;
    const first = o.only ? o.only[0] : 0;
    const arr = (v) => PRODUCTS.slice(0, np).map(() => v);
    const stands = arr(0);
    stands[first] = 1;
    return {
      v: 2, days: o.days, np, only: o.only || null, odds: o.odds || 'normal',
      sched: season(rng, o.days, o.events, { np, odds: o.odds }),
      s: { day: 1, cash: o.cash, rep: o.rep || 1, staff: 0, stands, price: arr(1), ad: false, best: 0, sold: arr(0), clean: false, takeDeal: false, deal: 0 },
      last: null,
    };
  }

  /* ---------- career ---------- */
  const CAREER_DAYS = 20;
  const THEMES = [
    { id: 'spring', icon: 'tulip', name: T('Spring', 'Lente'), odds: 'normal' },
    { id: 'summer', icon: 'beach', name: T('Summer', 'Zomer'), odds: 'summer' },
    { id: 'autumn', icon: 'leaf', name: T('Autumn', 'Herfst'), odds: 'autumn' },
  ];
  const career = {
    fresh: () => ({ v: 1, season: 1, stars: 0, earned: 0, up: {}, best: 0, cur: null }),
    theme: (n) => THEMES[(n - 1) % THEMES.length],
    goal: (n) => Math.round(4000 * Math.pow(1.3, Math.min(14, n - 1)) / 100) * 100,
    cash: (n) => 150 + 100 * Math.min(5, n - 1),
    /** How many products are in play in season n (the new ones unlock along the way). */
    products: (n) => PRODUCTS.filter((p) => (p.from || 1) <= n).length,
    /** Stars for a finished season: one per €2,000 (at most 10), three more for reaching the goal; nothing when bankrupt. */
    stars: (cash, goal, broke) => broke || cash <= 0 ? 0 : Math.min(10, Math.floor(cash / 2000)) + (cash >= goal ? 3 : 0),
    valid: (c) => !!(c && c.v === 1 && c.season >= 1 && typeof c.stars === 'number' && c.up && typeof c.up === 'object'),
    /** Buys the next tier of an upgrade. Returns false when it is maxed out or too expensive. */
    buy(c, id) {
      const u = UP[id], t = tier(c.up, id);
      if (!u || t >= u.cost.length || c.stars < u.cost[t]) return false;
      c.stars -= u.cost[t];
      c.up[id] = t + 1;
      return true;
    },
    /** The season to play now (its own seed: a career is yours alone). */
    start(c, rng) {
      const n = c.season;
      c.cur = newSeason(rng, { days: CAREER_DAYS, cash: career.cash(n), events: 0.3, np: career.products(n), odds: career.theme(n).odds, rep: Math.round((1 + 0.03 * tier(c.up, 'loyal')) * 100) / 100 });
      return c.cur;
    },
    /** Ends the current season: stars, record, next season. Returns { season, stars, goal, win }. */
    end(c, cash, broke) {
      const goal = career.goal(c.season), st = career.stars(cash, goal, broke);
      const out = { season: c.season, stars: st, goal, win: !broke && cash >= goal };
      c.stars += st; c.earned += st;
      c.best = Math.max(c.best || 0, broke ? 0 : cash);
      c.season++;
      c.cur = null;
      return out;
    },
    maxed: (c) => UPGRADES.some((u) => tier(c.up, u.id) >= u.cost.length),
  };

  /* ---------- levels: fixed scenarios ----------
     win: ['cash', €] end with at least; ['stands', n] own at least n stands at the end; ['rep', r] end with at least
     this reputation; ['day', €] make this much profit on one day. Never bankrupt. s: cash for the 2nd and 3rd star. */
  const P = (...ids) => ids.map((id) => PRODUCTS.findIndex((p) => p.id === id));
  const LEVELS = [
    // Lemonade Street
    { goal: T('Earn €500 with only lemonade', 'Verdien €500 met alleen limonade'), days: 8, only: P('lem'), lv: 'easy', win: ['cash', 500], s: [650, 800] },
    { goal: T('Earn €1,000 with lemonade and ice cream', 'Verdien €1.000 met limonade en ijs'), days: 10, only: P('lem', 'ice'), lv: 'easy', win: ['cash', 1000], s: [1200, 1400] },
    { goal: T('Own 4 stands by day 10', 'Heb 4 kramen op dag 10'), days: 10, lv: 'easy', win: ['stands', 4], s: [900, 1300] },
    { goal: T('Survive a rainy week with €300', 'Overleef een regenweek met €300'), days: 8, odds: 'rainy', lv: 'easy', win: ['cash', 300], s: [500, 700] },
    { goal: T('Earn €2,500 with only lemonade', 'Verdien €2.500 met alleen limonade'), days: 20, only: P('lem'), lv: 'easy', win: ['cash', 2500], s: [3000, 3400] },
    { goal: T('End with a four-star reputation', 'Eindig met een naam van vier sterren'), days: 12, lv: 'easy', win: ['rep', 1.2], s: [400, 700] },
    { goal: T('Make €300 profit in one day', 'Maak €300 winst op één dag'), days: 12, lv: 'easy', win: ['day', 300], s: [1500, 2200] },
    { goal: T('Earn €2,500 in a hot summer', 'Verdien €2.500 in een hete zomer'), days: 15, odds: 'summer', lv: 'easy', win: ['cash', 2500], s: [3200, 3800] },
    { goal: T('Own 6 stands by day 20', 'Heb 6 kramen op dag 20'), days: 20, lv: 'normal', win: ['stands', 6], s: [5000, 7500] },
    { goal: T('Earn €4,000 in a full season', 'Verdien €4.000 in een heel seizoen'), days: 20, lv: 'normal', win: ['cash', 4000], s: [5000, 6000] },
    // Boulevard
    { goal: T('Earn €3,500 with only fries and pizza', 'Verdien €3.500 met alleen friet en pizza'), days: 15, cash: 600, only: P('fry', 'piz'), lv: 'normal', win: ['cash', 3500], s: [4500, 5500] },
    { goal: T('Survive a rainy summer with €2,000', 'Overleef een natte zomer met €2.000'), days: 20, odds: 'rainy', lv: 'normal', win: ['cash', 2000], s: [2800, 3400] },
    { goal: T('Earn €5,000 in a busy town', 'Verdien €5.000 in een drukke stad'), days: 20, events: 0.65, lv: 'normal', win: ['cash', 5000], s: [6000, 7000] },
    { goal: T('Start with €50 and earn €4,000', 'Begin met €50 en verdien €4.000'), days: 20, cash: 50, lv: 'normal', win: ['cash', 4000], s: [5500, 7000] },
    { goal: T('Earn €1,200 with only ice cream', 'Verdien €1.200 met alleen ijs'), days: 15, cash: 300, only: P('ice'), odds: 'summer', lv: 'normal', win: ['cash', 1200], s: [1600, 2000] },
    { goal: T('Own 10 stands by day 20', 'Heb 10 kramen op dag 20'), days: 20, lv: 'normal', win: ['stands', 10], s: [6000, 9000] },
    { goal: T('Make €1,000 profit in one day', 'Maak €1.000 winst op één dag'), days: 20, lv: 'normal', win: ['day', 1000], s: [5000, 7000] },
    { goal: T('Earn €5,000 on hard', 'Verdien €5.000 op moeilijk'), days: 20, lv: 'hard', win: ['cash', 5000], s: [6000, 7000] },
    { goal: T('Earn €900 in 10 days', 'Verdien €900 in 10 dagen'), days: 10, lv: 'normal', win: ['cash', 900], s: [1100, 1300] },
    { goal: T('Earn €5,000 in a wet autumn', 'Verdien €5.000 in een natte herfst'), days: 20, odds: 'autumn', lv: 'normal', win: ['cash', 5000], s: [6500, 7500] },
    // Snack Empire
    { goal: T('Earn €2,500 with only smoothies', 'Verdien €2.500 met alleen smoothies'), days: 15, cash: 450, only: P('smo'), odds: 'summer', lv: 'normal', win: ['cash', 2500], s: [3200, 3800] },
    { goal: T('Earn €5,000 with only döner', 'Verdien €5.000 met alleen döner'), days: 15, cash: 1800, only: P('don'), odds: 'autumn', lv: 'normal', win: ['cash', 5000], s: [6500, 7500] },
    { goal: T('Earn €7,000 with all six snacks', 'Verdien €7.000 met alle zes de snacks'), days: 20, all: true, lv: 'normal', win: ['cash', 7000], s: [8500, 10000] },
    { goal: T('Own 12 stands by day 25', 'Heb 12 kramen op dag 25'), days: 25, all: true, lv: 'normal', win: ['stands', 12], s: [15000, 22000] },
    { goal: T('Earn €5,000 with fries and döner in the rain', 'Verdien €5.000 met friet en döner in de regen'), days: 20, cash: 600, only: P('fry', 'don'), odds: 'rainy', lv: 'normal', win: ['cash', 5000], s: [6500, 7500] },
    { goal: T('Survive a rainy summer on hard with €2,500', 'Overleef een natte zomer op moeilijk met €2.500'), days: 20, odds: 'rainy', lv: 'hard', win: ['cash', 2500], s: [3500, 4200] },
    { goal: T('Make €2,500 profit in one day', 'Maak €2.500 winst op één dag'), days: 25, all: true, lv: 'normal', win: ['day', 2500], s: [15000, 22000] },
    { goal: T('Earn €30,000 in a long season', 'Verdien €30.000 in een lang seizoen'), days: 30, all: true, lv: 'normal', win: ['cash', 30000], s: [40000, 50000] },
    { goal: T('Earn €14,000 with all six snacks on hard', 'Verdien €14.000 met alle zes de snacks op moeilijk'), days: 25, all: true, lv: 'hard', win: ['cash', 14000], s: [17000, 20000] },
    { goal: T('Snack empire: earn €20,000 on hard', 'Snackimperium: verdien €20.000 op moeilijk'), days: 30, all: true, events: 0.5, lv: 'hard', win: ['cash', 20000], s: [25000, 30000] },
  ];
  /* Endless levels (n > 30): the Snack Empire scenarios in turn, their goal and star amounts rising from ×1 towards
     ×1.25 (still below the three-star amounts of the fixed levels, so every goal stays within reach). */
  const eu = (v) => { const g = (sep) => '€' + String(v).replace(/\B(?=(\d{3})+(?!\d))/g, sep); return T(g(','), g('.')); };
  const ENDLESS = [
    { days: 15, cash: 450, only: P('smo'), odds: 'summer', lv: 'normal', win: ['cash', 2500], s: [3200, 3800], g: (v) => T('Earn ' + eu(v) + ' with only smoothies', 'Verdien ' + eu(v) + ' met alleen smoothies') },
    { days: 15, cash: 1800, only: P('don'), odds: 'autumn', lv: 'normal', win: ['cash', 5000], s: [6500, 7500], g: (v) => T('Earn ' + eu(v) + ' with only döner', 'Verdien ' + eu(v) + ' met alleen döner') },
    { days: 20, all: true, lv: 'normal', win: ['cash', 7000], s: [8500, 10000], g: (v) => T('Earn ' + eu(v) + ' with all six snacks', 'Verdien ' + eu(v) + ' met alle zes de snacks') },
    { days: 25, all: true, lv: 'normal', win: ['stands', 12], s: [15000, 22000], g: (v) => T('Own ' + v + ' stands by day 25', 'Heb ' + v + ' kramen op dag 25') },
    { days: 20, cash: 600, only: P('fry', 'don'), odds: 'rainy', lv: 'normal', win: ['cash', 5000], s: [6500, 7500], g: (v) => T('Earn ' + eu(v) + ' with fries and döner in the rain', 'Verdien ' + eu(v) + ' met friet en döner in de regen') },
    { days: 20, odds: 'rainy', lv: 'hard', win: ['cash', 2500], s: [3500, 4200], g: (v) => T('Survive a rainy summer on hard with ' + eu(v), 'Overleef een natte zomer op moeilijk met ' + eu(v)) },
    { days: 25, all: true, lv: 'normal', win: ['day', 2500], s: [15000, 22000], g: (v) => T('Make ' + eu(v) + ' profit in one day', 'Maak ' + eu(v) + ' winst op één dag') },
    { days: 30, all: true, lv: 'normal', win: ['cash', 30000], s: [40000, 50000], g: (v) => T('Earn ' + eu(v) + ' in a long season', 'Verdien ' + eu(v) + ' in een lang seizoen') },
    { days: 25, all: true, lv: 'hard', win: ['cash', 14000], s: [17000, 20000], g: (v) => T('Earn ' + eu(v) + ' with all six snacks on hard', 'Verdien ' + eu(v) + ' met alle zes de snacks op moeilijk') },
    { days: 30, all: true, events: 0.5, lv: 'hard', win: ['cash', 20000], s: [25000, 30000], g: (v) => T('Snack empire: earn ' + eu(v) + ' on hard', 'Snackimperium: verdien ' + eu(v) + ' op moeilijk') },
  ];
  function endlessLevel(k) {
    const t = App.levels.cycle(k, ENDLESS), f = App.levels.grow(k, 1, 1.25, 30), r = (x) => Math.round((x * f) / 100) * 100;
    const v = t.win[0] === 'stands' ? Math.round(t.win[1] * f) : r(t.win[1]);
    return Object.assign({}, t, { win: [t.win[0], v], s: t.s.map(r), goal: t.g(v) });
  }
  /** Level n with every default filled in (after the fixed levels: endlessLevel). */
  function level(n) {
    const L = (n | 0) > LEVELS.length ? endlessLevel((n | 0) - LEVELS.length) : LEVELS[Math.max(1, Math.min(LEVELS.length, n | 0)) - 1];
    const np = L.all ? PRODUCTS.length : L.only ? Math.max(CLASSIC, ...L.only.map((i) => i + 1)) : CLASSIC;
    return Object.assign({ days: 20, cash: 150, odds: 'normal', events: 0.3, only: null, lv: 'normal' }, L, { np, n });
  }
  /** Did the level's goal hold? r = { cash, broke, stands, rep, bestDay }. */
  function levelWin(L, r) {
    if (r.broke) return false;
    const [kind, v] = L.win;
    return kind === 'stands' ? r.stands >= v : kind === 'rep' ? r.rep >= v : kind === 'day' ? r.bestDay >= v : r.cash >= v;
  }
  const levelStars = (L, cash) => 1 + (cash >= L.s[0] ? 1 : 0) + (cash >= L.s[1] ? 1 : 0);

  App.snackTycoon = { PRODUCTS, PRICE, DIFF, UPGRADES, LEVELS, SPECIAL, season, newSeason, playDay, effects, standCost, staffCost, adCost, adPrice, dealCost, capacity, rivalTarget, career, level, levelWin, levelStars, STAFF_MAX, CLASSIC };

  /* ---------- icons ----------
     Drawn like the game icons (DESIGN.md): one object, a #231F2A outline, flat colours from the palette. One 24-unit
     square each; the same drawing goes in the screen (icon()) and, as a picture, in the 3D square (glyph()). */
  const IC = (() => {
    const R = '#D6453D', B = '#3A78C9', Y = '#F2C641', G = '#4E9F5E', P = '#7B5CC8', O = '#EE8E33', C = '#FBF6EA', BR = '#8A5A3B', GR = '#55505F', PK = '#F49AC1', SKY = '#BFE3F2', TAN = '#E9A15B', BOX = '#D9A066', FACE = '#F2C641';
    const cloud = (dy, fill) => `<path d="M7 ${18.5 + dy}h10.3a4.4 4.4 0 0 0 .4-8.8 6 6 0 0 0-11.5.9 4 4 0 0 0 .8 7.9z" fill="${fill}"/>`;
    const truck = `<path d="M2.5 6.5h11v10h-11z" fill="${B}"/><path d="M13.5 9.5h4.4l3.6 3.6v3.4h-8z" fill="${R}"/><path d="M15 11h2.5l2 2H15z" fill="${SKY}"/><circle cx="7" cy="17.5" r="2" fill="${GR}"/><circle cx="17" cy="17.5" r="2" fill="${GR}"/>`;
    const face = (fill, inner) => `<circle cx="12" cy="12" r="9" fill="${fill}"/>${inner}`;
    return {
      // snacks
      lem: `<ellipse cx="12" cy="13.5" rx="8.6" ry="6.4" transform="rotate(-22 12 13.5)" fill="${Y}"/><path d="M4.1 17.4l-1.3.9M19.9 9.6l1.3-.9"/><path d="M14.6 7c.9-2.6 3.4-3.4 5.2-2.8-.5 2.2-2.6 3.7-5.2 2.8z" fill="${G}"/><path d="M8 13c.8-1.8 2.4-3 4.4-3.5" stroke="#fff" stroke-opacity=".75"/>`,
      ice: `<circle cx="12" cy="8.6" r="5.6" fill="${PK}"/><path d="M6.6 10.8h10.8L12 22.2z" fill="${TAN}"/><path d="M9 13.5l4.6 4.6M15 13.5l-4.6 4.6" stroke-width="1.1"/><circle cx="12" cy="3.6" r="1.5" fill="${R}"/>`,
      fry: `<path d="M7.3 4.2h2.3v9H7.3zM10.7 2.8H13v10.4h-2.3zM14.1 3.8h2.3v9.4h-2.3z" fill="${Y}"/><path d="M5.2 9.8h13.6l-1.7 11.7H6.9z" fill="${R}"/><path d="M8.8 15.2a3.2 2.4 0 0 0 6.4 0" stroke="${C}"/>`,
      piz: `<path d="M3.2 6.8Q12 2.2 20.8 6.8L12 21.8z" fill="${Y}"/><path d="M3.2 6.8Q12 2.2 20.8 6.8l-1.1 2.3Q12 5.2 4.3 9.1z" fill="${TAN}"/><circle cx="10" cy="10.8" r="1.7" fill="${R}"/><circle cx="14.4" cy="12.6" r="1.5" fill="${R}"/><circle cx="11.6" cy="16" r="1.3" fill="${R}"/>`,
      smo: `<path d="M12.6 7l2.2-5h3.2" /><path d="M6.6 8.8h10.8l-1.5 12.7H8.1z" fill="${PK}"/><rect x="5.4" y="6.4" width="13.2" height="2.6" rx="1.1" fill="${C}"/><path d="M8 13.2h8" stroke="${C}" stroke-width="2"/>`,
      don: `<path d="M4.2 9.6c1-2.2 2.6-2.2 3.6-.9 1-2.1 3-2.1 4.2-.2 1.2-1.9 3.2-1.9 4.2.2 1-1.3 2.6-1.3 3.6.9z" fill="${G}"/><path d="M5 10.6h14" stroke="${BR}" stroke-width="3"/><path d="M3.8 9.8c0 7 4.2 11.8 8.2 11.8s8.2-4.8 8.2-11.8z" fill="${TAN}"/><circle cx="9" cy="10.4" r="1.2" fill="${R}"/><circle cx="15" cy="10.4" r="1.2" fill="${R}"/>`,
      candy: `<path d="M3 7.6l4.6 2.8v3.2L3 16.4z" fill="${PK}"/><path d="M21 7.6l-4.6 2.8v3.2L21 16.4z" fill="${PK}"/><circle cx="12" cy="12" r="5" fill="${P}"/><path d="M12 12a1.6 1.6 0 1 1 1.6 1.6A3 3 0 0 1 10.4 10" stroke="${C}" stroke-width="1.2"/>`,
      // weather
      sun: `<path d="M12 1.8v2.6M12 19.6v2.6M1.8 12h2.6M19.6 12h2.6M4.8 4.8l1.8 1.8M17.4 17.4l1.8 1.8M4.8 19.2l1.8-1.8M17.4 6.6l1.8-1.8"/><circle cx="12" cy="12" r="5.4" fill="${Y}"/>`,
      cloud: cloud(0, '#EDEAF2'),
      rain: `${cloud(-4, '#C9CFDA')}<path d="M8.4 17.6l-1.1 2.8M12.4 17.6l-1.1 2.8M16.4 17.6l-1.1 2.8" stroke="${B}" stroke-width="2"/>`,
      heat: `<path d="M12 22c-4.2 0-7-2.8-7-6.6 0-3.6 2.6-5.4 3.6-8.4.4 1.8 1.4 2.8 2.4 3.2C11 6.5 13 3.5 15.5 2c-.4 3 1 5 2.5 7 1 1.4 1.5 3 1.5 4.6C19.5 18.8 16.3 22 12 22z" fill="${O}"/><path d="M12 22c-2 0-3.3-1.4-3.3-3.2 0-2 1.6-2.8 2.2-4.6 1 1.2 1.6 1.4 2.4 1.4.6 1 1.6 2 1.6 3.4 0 1.7-1.2 3-2.9 3z" fill="${Y}"/>`,
      umbrella: `<path d="M12 11v8.2a2 2 0 0 1-4 0"/><path d="M2.5 11a9.5 8 0 0 1 19 0c-1.6-1.1-3.2-1.1-4.75 0-1.6-1.1-3.2-1.1-4.75 0-1.6-1.1-3.2-1.1-4.75 0-1.6-1.1-3.2-1.1-4.75 0z" fill="${B}"/>`,
      // news of the day
      festival: `<path d="M12 5.2V1.8l3 1.1-3 1.1"/><path d="M2.8 20.6L12 5.2l9.2 15.4z" fill="${R}"/><path d="M12 5.2L8.6 20.6h6.8z" fill="${C}"/><path d="M10.6 20.6a1.4 2.6 0 0 1 2.8 0"/>`,
      bus: `<rect x="2.5" y="4.5" width="19" height="12.5" rx="2.5" fill="${Y}"/><path d="M5 7.5h3.6v3.8H5zM10.2 7.5h3.6v3.8h-3.6zM15.4 7.5H19v3.8h-3.6z" fill="${SKY}"/><path d="M2.5 13.6h19" stroke-width="1.2"/><circle cx="7" cy="17.6" r="2" fill="${GR}"/><circle cx="17" cy="17.6" r="2" fill="${GR}"/>`,
      roadworks: `<path d="M6 13.5v7.5M18 13.5v7.5"/><path d="M5.6 7.5h3l-4.4 6h-1zM11.6 7.5h3l-4.4 6h-3zM17.6 7.5h3l-1.4 2v4h-.5l-4.5-.1z" fill="${R}" stroke="none"/><rect x="3" y="7.5" width="18" height="6" rx="1"/><circle cx="12" cy="4.8" r="1.7" fill="${O}"/><path d="M12 6.5v1"/>`,
      star: `<path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9z" fill="${Y}"/>`,
      shop: `<path d="M4.2 10.6v10h15.6v-10" fill="${C}"/><path d="M3 10.6L4.6 4h14.8l1.6 6.6z" fill="${R}"/><path d="M8.4 4l-.8 6.6M12 4v6.6M15.6 4l.8 6.6" stroke-width="1.2"/><rect x="10" y="14.2" width="4" height="6.4" fill="${B}"/>`,
      clipboard: `<rect x="4.6" y="4" width="14.8" height="18" rx="2" fill="${TAN}"/><rect x="7.2" y="6.6" width="9.6" height="13" rx=".8" fill="${C}"/><rect x="9" y="2.4" width="6" height="3.6" rx="1" fill="${GR}"/><path d="M9.6 10.4h4.8M9.6 13.2h4.8M9.6 16h3" stroke-width="1.3"/>`,
      box: `<path d="M3.5 8L12 4l8.5 4v9.6L12 21.6l-8.5-4z" fill="${BOX}"/><path d="M3.5 8L12 12l8.5-4M12 12v9.6"/><path d="M7.8 6l8.4 4v3" stroke="${C}" stroke-width="1.8"/>`,
      truck,
      // the career
      book: `<path d="M1.8 7v13.2h20.4V7" fill="${B}"/><path d="M2.8 5.6c3.4-1.4 6.4-.9 9.2 1v13c-2.8-1.9-5.8-2.4-9.2-1z" fill="${C}"/><path d="M21.2 5.6c-3.4-1.4-6.4-.9-9.2 1v13c2.8-1.9 5.8-2.4 9.2-1z" fill="${C}"/><path d="M5.2 9.2c1.6-.3 3.1-.1 4.4.6M5.2 12.4c1.6-.3 3.1-.1 4.4.6M14.4 9.8c1.3-.7 2.8-.9 4.4-.6M14.4 13c1.3-.7 2.8-.9 4.4-.6" stroke-width="1.1"/>`,
      grow: `<path d="M3.4 11.4h13v9.2h-13z" fill="${C}"/><path d="M2.4 11.4l1.4-5h11.2l1.4 5z" fill="${Y}"/><path d="M7.2 6.4l-.6 5M11 6.4l.6 5"/><circle cx="18" cy="17" r="4.2" fill="${G}"/><path d="M18 14.8v4.4M15.8 17h4.4" stroke="${C}" stroke-width="1.8"/>`,
      card: `<rect x="2.5" y="5.5" width="19" height="13" rx="2.2" fill="${P}"/><path d="M2.5 9.4h19" stroke-width="2.4"/><rect x="5" y="13" width="6.4" height="2.6" rx=".8" fill="${C}"/><path d="M17.6 13.1l.7 1.4 1.5.2-1.1 1 .3 1.5-1.4-.7-1.4.7.3-1.5-1.1-1 1.5-.2z" fill="${Y}" stroke-width="1"/>`,
      megaphone: `<path d="M7.2 14.4l1.6 5.2h3l-1.2-5.2" fill="${GR}"/><path d="M3.6 9.2h4.6l8.6-4.8v15.2l-8.6-4.8H3.6z" fill="${R}"/><ellipse cx="16.8" cy="12" rx="1.6" ry="7.6" fill="${C}"/><path d="M20 8.4l1.6-1M20.4 12H22M20 15.6l1.6 1"/>`,
      chef: `<path d="M7 13.6a4 4 0 0 1-.6-7.9 5.6 5.6 0 0 1 11.2 0 4 4 0 0 1-.6 7.9z" fill="${C}"/><path d="M7 13.4h10v6.4H7z" fill="${C}"/><path d="M7 16.4h10M10 9.6v3.6M14 9.6v3.6" stroke-width="1.2"/>`,
      trophy: `<path d="M7 5H4.4v1.6A3.6 3.6 0 0 0 8 10.2M17 5h2.6v1.6A3.6 3.6 0 0 1 16 10.2"/><path d="M7 3.2h10v5.4a5 5 0 0 1-10 0z" fill="${Y}"/><path d="M10.4 13.4h3.2l.6 3.8h-4.4z" fill="${Y}"/><rect x="7" y="17.2" width="10" height="4.2" rx="1" fill="${BR}"/><path d="M9.6 5.4v3" stroke="#fff" stroke-opacity=".8"/>`,
      lock: `<path d="M8 10.6V8a4 4 0 0 1 8 0v2.6"/><rect x="5" y="10.6" width="14" height="11" rx="2" fill="${Y}"/><path d="M12 14.6v3" stroke-width="2"/>`,
      tulip: `<path d="M12 11.6V22" stroke="${G}" stroke-width="2"/><path d="M12 20.6c-1-3.2-3.6-4.8-6.4-4.8.6 3.2 3.2 5 6.4 4.8z" fill="${G}"/><path d="M6.8 4.6l2.6 2.2L12 3.2l2.6 3.6 2.6-2.2v4.6a5.2 5.2 0 0 1-10.4 0z" fill="${PK}"/>`,
      beach: `<path d="M12 10.6l1.8 10.4"/><path d="M3.8 21.4h16.4"/><path d="M2.6 10.8a9.4 7.4 0 0 1 18.8 0c-1.6-1.1-3.1-1.1-4.7 0-1.6-1.1-3.1-1.1-4.7 0-1.6-1.1-3.1-1.1-4.7 0-1.6-1.1-3.1-1.1-4.7 0z" fill="${O}"/><path d="M12 3.4c-2 2-2.6 4.6-2.4 7.4M12 3.4c2 2 2.6 4.6 2.4 7.4" stroke-width="1.1"/>`,
      leaf: `<path d="M11.6 21.6C4.8 20 3.4 12.8 5 3.8c5.6.6 13.6 2.6 15 9.8-1.6 5-4.8 7.6-8.4 8z" fill="${O}"/><path d="M11.6 21.6c-.8-5.2-2.8-9.8-6.2-15.6M8.6 13.6l3.4-1.2M10.2 17.4l4.2-1.8" stroke-width="1.2"/>`,
      // the square
      coin: `<circle cx="12" cy="12" r="8.6" fill="${Y}"/><circle cx="12" cy="12" r="6" stroke-width="1.1"/><path d="M14.6 9.4a3.4 3.4 0 1 0 0 5.2M8.6 11.1h4.2M8.6 13h4.2" stroke-width="1.4"/>`,
      balloon: `<path d="M12 16c-4 0-6.6-3.6-6.6-7.2a6.6 6.6 0 0 1 13.2 0c0 3.6-2.6 7.2-6.6 7.2z" fill="${R}"/><path d="M11 16h2l-.5 1.4h-1zM12 17.4c-1.2 1.6 1.2 3 0 5"/><path d="M8.8 7.6c.4-1.2 1.2-2 2.4-2.4" stroke="#fff" stroke-opacity=".8"/>`,
      sparkle: `<path d="M12 2.4l2 7.6 7.6 2-7.6 2-2 7.6-2-7.6-7.6-2 7.6-2z" fill="${Y}"/>`,
      fly: `<ellipse cx="8.4" cy="8.6" rx="4.2" ry="2.6" transform="rotate(-32 8.4 8.6)" fill="${SKY}"/><ellipse cx="15.6" cy="8.6" rx="4.2" ry="2.6" transform="rotate(32 15.6 8.6)" fill="${SKY}"/><ellipse cx="12" cy="14.6" rx="3.4" ry="4.8" fill="${GR}"/>`,
      cone: `<path d="M9.6 4h4.8l4 15.2H5.6z" fill="${O}"/><path d="M8.4 9.4h7.2M7.2 14.2h9.6" stroke="${C}" stroke-width="2.2"/><rect x="3.4" y="19" width="17.2" height="2.6" rx="1" fill="${O}"/>`,
      angry: face('#E8734F', '<path d="M7.4 9.2l3.2 1.4M16.6 9.2l-3.2 1.4M8.8 16.6c2-1.6 4.4-1.6 6.4 0"/><circle cx="9.4" cy="12.2" r=".9" fill="#231F2A"/><circle cx="14.6" cy="12.2" r=".9" fill="#231F2A"/>'),
      yum: face(FACE, `<path d="M7.6 10.6q1.6-1.8 3.2 0M13.2 10.6q1.6-1.8 3.2 0"/><path d="M7.8 13.8q4.2 5.2 8.4 0z" fill="${C}"/><path d="M12.6 15.8q1.6.2 2-1" stroke="${R}" stroke-width="1.6"/>`),
      smile: face(FACE, '<circle cx="9" cy="10.4" r="1.1" fill="#231F2A"/><circle cx="15" cy="10.4" r="1.1" fill="#231F2A"/><path d="M8.2 14.2q3.8 3.8 7.6 0"/>'),
      hmm: face(FACE, `<path d="M7.4 9.4l3-.6"/><circle cx="9" cy="11.6" r="1" fill="#231F2A"/><circle cx="15" cy="10.8" r="2.6" fill="${SKY}"/><path d="M17.4 12.2l1 6"/><path d="M9.4 16.4h4.6"/>`),
    };
  })();
  const icSvg = (n) => '<svg viewBox="0 0 24 24" fill="none" stroke="#231F2A" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (IC[n] || '') + '</svg>';
  /** An icon in the screen, sized by the font (1.25em) unless its box says otherwise. */
  const icon = (n, cls) => App.h('span', { class: 'sty-ic' + (cls ? ' ' + cls : ''), 'aria-hidden': 'true', html: icSvg(n) });
  /** An icon as a picture for the 3D square, made once and kept. */
  const IMG = {};
  function icImg(n) {
    if (!IMG[n]) { const im = new Image(); im.src = 'data:image/svg+xml,' + encodeURIComponent(icSvg(n).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" ')); IMG[n] = im; }
    return IMG[n].complete && IMG[n].naturalWidth ? IMG[n] : null;
  }

  /* ---------- look ---------- */
  const css = `
  /* one column that never grows past the stage: a long word or a wide row wraps instead of making the page scroll sideways */
  .sty { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; width: 100%; max-width: 660px; }
  .sty-ic { display: inline-block; width: 1.3em; height: 1.3em; vertical-align: -.32em; flex: none; filter: drop-shadow(0 1px 0 rgb(35 31 42 / .22)); }
  .sty-ic svg { display: block; width: 100%; height: 100%; }
  .sty-card { background: var(--surface); border: 1px solid var(--line); border-radius: var(--r); padding: 12px 14px; }
  /* a phone on its side (the shell's own fitting steps aside, data-fit-self): the full width, so the stands sit three in a row */
  @media (orientation: landscape) and (max-height: 600px) {
    .game-main > .stage:has(> .sty) { max-width: none; }
    .sty { max-width: none; }
  }
  /* section headings with a hairline */
  .sty-h { display: flex; align-items: center; gap: 10px; margin: 6px 2px -4px; font-size: 11.5px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; color: var(--muted); }
  .sty-h::after { content: ''; flex: 1; height: 1px; background: var(--line); }
  /* an emoji on an illustrated tile, and a title with a line under it */
  .sty-head { display: flex; align-items: center; gap: 10px; }
  .sty-head .tx { flex: 1; min-width: 0; display: grid; gap: 1px; }
  .sty-head b { font-size: 15px; line-height: 1.25; }
  .sty-head span { font-size: 12.5px; color: var(--muted); line-height: 1.35; }
  .sty-em { font-size: 26px; line-height: 1; width: 44px; height: 44px; display: grid; place-items: center; background: var(--p-cream); background: color-mix(in srgb, var(--c, var(--p-cream)) 35%, var(--p-cream)); border: 2px solid var(--ill-ink); border-radius: 12px; flex: none; box-shadow: 0 2px 0 var(--ill-shadow); }
  .sty-count { flex: none; font-weight: 900; font-size: 13.5px; padding: 3px 10px; border-radius: 99px; background: var(--p-paper); color: var(--ill-ink); border: 2px solid var(--ill-ink); font-variant-numeric: tabular-nums; }

  /* the square */
  .sty-3d { position: relative; border: 2px solid var(--ill-ink); border-radius: calc(var(--r) + 4px); overflow: hidden; box-shadow: 0 4px 0 var(--ill-shadow); background: var(--p-cream); touch-action: pan-y; cursor: grab; user-select: none; -webkit-user-select: none; }
  .sty-3d:active { cursor: grabbing; }
  .sty-3d canvas { display: block; width: 100%; height: 260px; }
  .sty-3d small { position: absolute; right: 8px; bottom: 8px; font-size: 11px; font-weight: 700; padding: 2px 9px; border-radius: 99px; background: var(--p-paper); color: var(--ill-ink); border: 1px solid var(--ill-ink); opacity: .85; pointer-events: none; }

  /* the forecast: today large, the next two days small */
  .sty-fc { display: grid; grid-template-columns: minmax(0, 1.7fr) minmax(0, 1fr) minmax(0, 1fr); gap: 8px; }
  .sty-day { display: flex; gap: 10px; align-items: flex-start; border: 1px solid var(--line); border-radius: var(--r); padding: 10px; min-width: 0; background: var(--surface-2); }
  .sty-day .wi { flex: none; font-size: 20px; line-height: 1; width: 34px; height: 34px; display: grid; place-items: center; border-radius: 10px; background: var(--surface); border: 1px solid var(--line); }
  .sty-day .tx { min-width: 0; display: grid; gap: 2px; }
  .sty-day small { font-size: 10.5px; font-weight: 800; text-transform: uppercase; letter-spacing: .06em; opacity: .7; }
  .sty-day .w { font-size: 14px; font-weight: 750; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .sty-day .ev { font-size: 12px; line-height: 1.3; }
  .sty-day.now { color: var(--ill-ink); border: 2px solid var(--ill-ink); box-shadow: 0 3px 0 var(--ill-shadow); }
  .sty-day.now .wi { font-size: 28px; width: 48px; height: 48px; border: 2px solid var(--ill-ink); background: var(--p-paper); border-radius: 12px; }
  .sty-day.now .w { font-size: 17px; }
  .sty-day[data-w="sun"] { background: linear-gradient(160deg, rgb(95 184 232 / .3), transparent 75%), var(--surface-2); }
  .sty-day[data-w="cloud"] { background: linear-gradient(160deg, rgb(142 157 174 / .32), transparent 75%), var(--surface-2); }
  .sty-day[data-w="rain"] { background: linear-gradient(160deg, rgb(79 98 120 / .38), transparent 75%), var(--surface-2); }
  .sty-day[data-w="heat"] { background: linear-gradient(160deg, rgb(255 139 74 / .38), transparent 75%), var(--surface-2); }
  .sty-day.now[data-w] { background-color: var(--p-paper); background-image: linear-gradient(160deg, var(--sky, transparent), transparent 80%); }
  .sty-day.now[data-w="sun"] { --sky: rgb(95 184 232 / .35); }
  .sty-day.now[data-w="cloud"] { --sky: rgb(142 157 174 / .4); }
  .sty-day.now[data-w="rain"] { --sky: rgb(79 98 120 / .4); }
  .sty-day.now[data-w="heat"] { --sky: rgb(255 139 74 / .45); }

  /* the day's receipt */
  .sty-report { display: grid; gap: 8px; font-size: 13.5px; }
  .sty-report .hd { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding-bottom: 8px; border-bottom: 1px dashed var(--line); }
  .sty-report .hd b { font-size: 14.5px; min-width: 0; }
  .sty-report .ln { display: flex; justify-content: space-between; gap: 8px; }
  .sty-report .item { display: grid; grid-template-columns: 28px minmax(0, 1fr) minmax(40px, 90px) auto; align-items: center; gap: 10px; }
  .sty-report .item .em { font-size: 20px; text-align: center; }
  .sty-report .item .em .sty-ic { width: 24px; height: 24px; vertical-align: middle; }
  .sty-em .sty-ic { width: 30px; height: 30px; }
  .sty-day .wi .sty-ic { width: 24px; height: 24px; }
  .sty-day.now .wi .sty-ic { width: 34px; height: 34px; }
  .sty-report .item .nm { font-weight: 650; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .sty-report .item .nm small { display: block; font-weight: 500; color: var(--muted); font-size: 12px; }
  .sty-report .amt { font-variant-numeric: tabular-nums; font-weight: 700; text-align: right; min-width: 52px; }
  .sty-report .cost { color: var(--muted); font-size: 13px; }
  .sty-report .cost span:last-child { font-variant-numeric: tabular-nums; }
  .sty-report .tot { font-weight: 800; font-size: 15px; border-top: 1px solid var(--line); padding-top: 8px; }
  .sty-chip { flex: none; font-weight: 800; font-size: 13px; padding: 3px 10px; border-radius: 99px; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .sty-chip.sty-up { background: color-mix(in srgb, var(--ok) 14%, transparent); }
  .sty-chip.sty-down { background: color-mix(in srgb, var(--bad) 14%, transparent); }
  .sty-notes { display: flex; flex-wrap: wrap; gap: 6px; }
  .sty-notes .sty-chip { font-size: 12px; font-weight: 700; padding: 3px 10px; }

  /* a choice for today */
  .sty-sp { display: grid; gap: 8px; border-color: color-mix(in srgb, var(--p-yellow) 70%, var(--line)); background: color-mix(in srgb, var(--p-yellow) 12%, var(--surface)); }
  .sty-sp > span { font-size: 13px; color: var(--muted); }

  /* the stands */
  .sty-shops { display: grid; gap: 10px; grid-template-columns: repeat(auto-fill, minmax(270px, 1fr)); }
  .sty-shop { position: relative; overflow: hidden; display: grid; gap: 10px; align-content: start; background: var(--surface); border: 1px solid var(--line); border-radius: var(--r); padding: 24px 14px 12px; }
  .sty-shop::before { content: ''; position: absolute; inset: 0 0 auto; height: 11px; background: repeating-linear-gradient(90deg, var(--c, var(--accent)) 0 16px, var(--c2, var(--p-paper)) 16px 32px); border-bottom: 2px solid var(--ill-ink); }
  .sty-shop::after { content: ''; position: absolute; left: 0; right: 0; top: 11px; height: 6px; background: radial-gradient(circle at 8px 0, var(--c, var(--accent)) 5px, transparent 5.5px) 0 0 / 32px 6px repeat-x, radial-gradient(circle at 8px 0, var(--c2, var(--p-paper)) 5px, transparent 5.5px) 16px 0 / 32px 6px repeat-x; }
  .sty-shop.locked { background: var(--surface-2); }
  .sty-shop.locked::before, .sty-shop.locked::after { filter: grayscale(1); opacity: .5; }
  .sty-shop.locked .sty-em { filter: grayscale(1); opacity: .6; }
  .sty-shop.craze { border: 2px solid var(--p-yellow); }
  .sty-shop.rival { border: 2px dashed var(--bad); }
  .sty-shop.flash { animation: sty-flash .9s var(--ease); }
  @keyframes sty-flash { 30% { box-shadow: 0 0 0 4px var(--c, var(--accent)); transform: translateY(-2px); } }
  .sty-shop .seg { display: flex; width: 100%; }
  .sty-shop .seg button { flex: 1; padding-inline: 6px; font-variant-numeric: tabular-nums; }
  .sty-shop .btn, .sty-tool .btn, .sty-upg .btn { width: 100%; }
  .sty-alert { font-size: 12.5px; font-weight: 650; color: var(--bad); background: color-mix(in srgb, var(--bad) 10%, transparent); border-radius: var(--r-sm); padding: 6px 9px; }
  .sty-yd { display: grid; gap: 5px; }
  .sty-meter { height: 8px; border-radius: 4px; background: var(--surface-3); overflow: hidden; }
  .sty-meter i { display: block; height: 100%; background: var(--p-green); border-radius: 4px; transition: width .5s var(--ease); }
  .sty-meter.short i { background: var(--p-orange); }
  .sty-last { font-size: 12.5px; color: var(--muted); display: flex; justify-content: space-between; gap: 8px; }
  .sty-last span:last-child { font-variant-numeric: tabular-nums; font-weight: 650; }
  .sty-facts { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
  .sty-facts div { background: var(--surface); border: 1px solid var(--line); border-radius: var(--r-sm); padding: 6px 8px; display: grid; min-width: 0; }
  .sty-facts small { font-size: 11px; color: var(--muted); }
  .sty-facts b { font-size: 14px; font-variant-numeric: tabular-nums; }

  /* staff and ads */
  .sty-team { display: grid; gap: 10px; grid-template-columns: 1fr 1fr; }
  .sty-tool { display: grid; gap: 10px; align-content: space-between; }
  .sty-pips { display: flex; gap: 4px; align-items: center; font-size: 12.5px; font-weight: 700; }
  .sty-pips i { width: 16px; height: 8px; border-radius: 3px; background: var(--surface-3); border: 1px solid var(--line); }
  .sty-pips i.on { background: var(--accent); border-color: var(--accent); }
  .sty-pips em { font-style: normal; margin-left: 4px; }

  /* the bar at the bottom: the goal and the button to open */
  .sty-dock { position: sticky; bottom: calc(10px + env(safe-area-inset-bottom, 0px)); z-index: 3; display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 14px; align-items: center; padding: 10px 10px 10px 14px; background: var(--surface); border: 2px solid var(--ill-ink); border-radius: calc(var(--r) + 4px); box-shadow: 0 4px 0 var(--ill-shadow), 0 12px 28px rgb(0 0 0 / .12); }
  .sty-gl { display: grid; gap: 6px; min-width: 0; }
  .sty-gl .sty-last span:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .sty-goal { height: 10px; border-radius: 5px; background: var(--surface-3); overflow: hidden; }
  .sty-goal i { display: block; height: 100%; background: var(--c-logic); border-radius: 5px; transition: width .6s var(--ease); }
  .sty-goal.done i { background: var(--ok); }
  .sty-go { font-size: 17px; padding: 14px; width: 100%; }
  .sty-dock .sty-go { width: auto; padding: 12px 20px; font-size: 16px; white-space: nowrap; }

  /* banners, the career office and the call to the career */
  .sty-banner { display: flex; align-items: center; gap: 12px; }
  .sty-banner .sty-em { --c: var(--p-yellow); }
  .sty-banner > .sty-head { flex: 1; min-width: 0; }
  .sty-banner b { font-size: 16px; }
  .sty-note { font-size: 13px; color: var(--muted); margin: -4px 2px 0; }
  .sty-ups { display: grid; gap: 10px; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); }
  .sty-upg { display: grid; gap: 10px; align-content: space-between; }
  .sty-prods { display: flex; flex-wrap: wrap; gap: 6px; }
  .sty-prod { font-size: 13px; padding: 5px 10px; border: 1px solid var(--line); border-radius: 99px; background: var(--surface-2); }
  .sty-prod.locked { color: var(--muted); border-style: dashed; }
  .sty-cta { display: grid; gap: 10px; }
  .sty-cta .btn { justify-self: start; }
  .sty-row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
  .sty-row .btn { flex: 1 1 auto; }
  .sty-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  .sty-up { color: var(--ok); } .sty-down { color: var(--bad); }
  .sty-pop { animation: pop .35s var(--ease); }
  @media (max-width: 480px) {
    .sty-fc { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
    .sty-fc .sty-day.now { grid-column: 1 / -1; }
    .sty-team { grid-template-columns: 1fr; }
    .sty-dock { gap: 10px; padding: 8px 8px 8px 12px; }
    .sty-dock .sty-go { padding: 10px 14px; font-size: 15px; }
    .sty-gl .sty-last { font-size: 11.5px; }
    .sty-report .item { grid-template-columns: 26px minmax(0, 1fr) auto; }
    .sty-report .item .sty-meter { display: none; }
  }
  @media (prefers-reduced-motion: reduce) { .sty-pop, .sty-shop.flash { animation: none; } .sty-meter i, .sty-goal i { transition: none; } }
  `;


  /* ---------- the square in 3D ----------
     A small renderer of its own (no library: the games stay free of dependencies): boxes, flat shapes and paper
     figures on a market square, seen through a perspective camera you turn by dragging. Shapes are painted back to
     front (the painter's algorithm) with the ink outlines of the Playdeck illustrations. The square only reads the
     state, and its decoration draws from a fixed generator of its own, never from ctx.rng: a seed keeps its season. */
  const INK = '#231F2A';
  const LOOK = {
    lem: { a: '#F2C641', b: '#FBF6EA', wall: '#F7E3A1' },
    ice: { a: '#F49AC1', b: '#FBF6EA', wall: '#CDEBF7' },
    fry: { a: '#D6453D', b: '#F2C641', wall: '#F6D9A8' },
    piz: { a: '#3FA36B', b: '#FBF6EA', wall: '#F1C7B4' },
    smo: { a: '#7B5CC8', b: '#C9F0B8', wall: '#E3DAF6' },
    don: { a: '#B86F35', b: '#FBF6EA', wall: '#F2D7B8' },
    rival: { a: '#55505F', b: '#D6453D', wall: '#BDB8C6' },
  };
  const SKY = { sun: ['#5FB8E8', '#D7F0FF'], cloud: ['#8E9DAE', '#DCE3EA'], rain: ['#4F6278', '#98A8B8'], heat: ['#FF8B4A', '#FFE3A0'] };
  const LUX = { sun: 1, cloud: 0.9, rain: 0.76, heat: 1.04 };
  const SHIRTS = ['#D6453D', '#3FA36B', '#4C7FD9', '#F2C641', '#7B5CC8', '#E9A15B', '#2FA8A0', '#F49AC1', '#FBF6EA'];
  const SKIN = ['#F6D2B3', '#E8B48C', '#C98B5E', '#8D5A3B', '#5E3B26'];
  const HAIR = ['#231F2A', '#5A3A22', '#B8752F', '#E8C66A', '#9A9A9A', '#D6453D'];
  const HOUSES = ['#F2C641', '#E9A15B', '#F49AC1', '#8FD3F4', '#B8E0A0', '#FBF6EA', '#D9C2F0', '#F1C7B4'];
  const rgbs = {};
  const rgbOf = (c) => rgbs[c] || (rgbs[c] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
  const tint = (c, f) => 'rgb(' + rgbOf(c).map((v) => Math.max(0, Math.min(255, Math.round(v * f)))).join(',') + ')';
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const SUN = unit([-0.45, 0.85, 0.55]);
  const NEAR = 0.3;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const easeBack = (x) => { x = clamp(x, 0, 1) - 1; return 1 + 2.7 * x * x * x + 1.7 * x * x; };
  // the corners of a box: bit 0 is x, bit 1 is y, bit 2 is z; the bottom is never seen
  const FACES = [['l', [0, 2, 6, 4]], ['r', [1, 3, 7, 5]], ['t', [2, 3, 7, 6]], ['k', [0, 1, 3, 2]], ['f', [4, 5, 7, 6]]];

  /** The square. o = { ctx, avail: product indices, money(v), view(): the state to show, pick(i): a stand was tapped }.
      Returns { el, day(report), sync() }. */
  function square(o) {
    const { ctx } = o, h = ctx.h;
    let seed = 20261218;
    const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    const pickOf = (list) => list[(rnd() * list.length) | 0];
    const cv = h('canvas', { 'aria-hidden': 'true' });
    const el = h('div', { class: 'sty-3d', role: 'img' }, cv, h('small', { 'aria-hidden': 'true' }, T('Drag to turn', 'Sleep om te draaien')));
    const g = cv.getContext('2d');
    let W = 0, H = 0, F = 400, lw = 1.5, lux = 1, t = 0;
    let yaw = 0, drag = null, touched = -99;
    const cam = { tx: 0, ty: 0.8, tz: 0, D: 14, pitch: 0.36, p: [0, 0, 0], r: [1, 0, 0], u: [0, 1, 0], f: [0, 0, -1] };

    /* ----- the layout: the stands in an arc around the middle of the square ----- */
    const N = o.avail.length, STEP = 0.5, R = N > 1 ? 3.1 / STEP : 3, RP = R + 2;
    const SPAN = N > 1 ? (N - 1) * STEP / 2 : 0;
    const slots = o.avail.map((pi, k) => {
      const th = N > 1 ? (k - (N - 1) / 2) * STEP : 0;
      return { pi, id: PRODUCTS[pi].id, x: R * Math.sin(th), z: -R * Math.cos(th), rot: -th, dir: [-Math.sin(th), 0, Math.cos(th)], n: -1, grow: 1, sc: 1, q: [], left: 0 };
    });
    const houses = [];
    for (let x = -(R + 16); x < R + 16;) { const w = 2.4 + rnd() * 1.8; houses.push({ x0: x, x1: x + w - 0.2, h: 2.1 + rnd() * 1.6, c: pickOf(HOUSES), roof: rnd() < 0.55, z: -(R + 7.5 + rnd() * 0.8) }); x += w; }
    const trees = [];
    for (let a = -1.9; a <= 1.9; a += 0.38) trees.push({ x: (R + 3) * Math.sin(a + (rnd() - 0.5) * 0.12), z: -(R + 3) * Math.cos(a), s: 0.85 + rnd() * 0.4 });
    const LA = SPAN + 0.42;
    const lamps = [[-(R + 0.3) * Math.sin(LA), -(R + 0.3) * Math.cos(LA)], [(R + 0.3) * Math.sin(LA), -(R + 0.3) * Math.cos(LA)]];
    const clouds = Array.from({ length: 8 }, (_, k) => ({ az: -1.2 + k * 0.33 + rnd() * 0.2, el: 0.05 + rnd() * 0.12, s: 0.7 + rnd() * 0.6 }));
    const drops = Array.from({ length: 110 }, () => ({ x: rnd(), y: rnd(), v: 0.8 + rnd() * 0.5 }));

    /** A mapper from a stand's own coordinates (its front is +z) to the square. */
    function place(sl, sc, sy) {
      const c = Math.cos(sl.rot), s = Math.sin(sl.rot);
      return (x, y, z) => { x *= sc; z *= sc; return [sl.x + x * c + z * s, y * sc * sy, sl.z - x * s + z * c]; };
    }

    /* ----- the camera ----- */
    function aim(yw) {
      const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
      cam.p = [cam.tx + cam.D * Math.sin(yw) * cp, cam.ty + cam.D * sp, cam.tz + cam.D * Math.cos(yw) * cp];
      cam.f = unit(sub([cam.tx, cam.ty, cam.tz], cam.p));
      cam.r = unit([-cam.f[2], 0, cam.f[0]]);
      cam.u = cross(cam.r, cam.f);
    }
    const toCam = (p) => { const v = sub(p, cam.p); return [dot(v, cam.r), dot(v, cam.u), dot(v, cam.f)]; };
    const scr = (q) => [W / 2 + q[0] * F / q[2], H / 2 - q[1] * F / q[2]];
    const depth = (p) => toCam(p)[2];
    /** A direction far away (the sun, a cloud) on the screen, or null behind the camera. */
    const far = (d) => { const q = [dot(d, cam.r), dot(d, cam.u), dot(d, cam.f)]; return q[2] > 0.05 ? scr(q) : null; };
    /** Frames the stands and their queues, seen straight on; turning keeps that distance. */
    function fit() {
      F = H * 1.45;
      const pts = [];
      slots.forEach((sl) => { const m = place(sl, 1, 1); [[-1.4, 0, -0.7], [1.4, 0, -0.7], [-1.2, 3.2, -0.7], [1.2, 3.2, -0.7], [0, 0, 3.4]].forEach((p) => pts.push(m(...p))); });
      cam.tx = 0; cam.ty = 0.6; cam.tz = N > 1 ? -R * 0.6 : -1.6; cam.D = 14; cam.pitch = W < 440 ? 0.36 : 0.3;
      for (let it = 0; it < 8; it++) {
        aim(0);
        let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
        pts.forEach((p) => { const q = toCam(p); if (q[2] < NEAR) return; const s = scr(q); x0 = Math.min(x0, s[0]); x1 = Math.max(x1, s[0]); y0 = Math.min(y0, s[1]); y1 = Math.max(y1, s[1]); });
        const mx = ((x0 + x1) / 2 - W / 2) * cam.D / F, my = ((y0 + y1) / 2 - H * 0.6) * cam.D / F;
        cam.tx += cam.r[0] * mx - cam.u[0] * my; cam.ty -= cam.u[1] * my; cam.tz += cam.r[2] * mx - cam.u[2] * my;
        cam.D = clamp(cam.D * Math.max((x1 - x0) / (W * 0.94), (y1 - y0) / (H * 0.7)), 4, 60);
      }
      aim(yaw);
    }

    /* ----- drawing: flat shapes go straight onto the ground, everything else into `items`, sorted by depth ----- */
    let items = [], under = [];
    const add = (z, d) => items.push({ z, d });
    function clipNear(q) {
      const out = [];
      for (let i = 0; i < q.length; i++) {
        const a = q[i], b = q[(i + 1) % q.length], ai = a[2] >= NEAR, bi = b[2] >= NEAR;
        if (ai) out.push(a);
        if (ai !== bi) { const k = (NEAR - a[2]) / (b[2] - a[2]); out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, NEAR]); }
      }
      return out;
    }
    function trace(pts) {
      let q = pts.map(toCam);
      if (q.some((p) => p[2] < NEAR)) { q = clipNear(q); if (q.length < 3) return false; }
      g.beginPath();
      q.forEach((p, i) => { const s = scr(p); if (i) g.lineTo(s[0], s[1]); else g.moveTo(s[0], s[1]); });
      g.closePath();
      return true;
    }
    function poly(pts, fill, line) {
      if (!trace(pts)) return;
      g.fillStyle = fill; g.fill();
      if (line !== false) { g.strokeStyle = INK; g.lineWidth = line || lw; g.stroke(); }
    }
    const lit = (c, n) => tint(c, (0.62 + 0.42 * Math.max(0, dot(n, SUN))) * lux);
    const normal = (pts) => unit(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0])));
    const facing = (pts, n) => dot(n, sub(cam.p, pts[0])) > 0;
    /** A box between local corners a and b. opt: { top, front, deco(face, pts, n), bias }. */
    function box(m, a, b, col, opt) {
      opt = opt || {};
      const P = [];
      for (let i = 0; i < 8; i++) P.push(m(i & 1 ? b[0] : a[0], i & 2 ? b[1] : a[1], i & 4 ? b[2] : a[2]));
      const c = m((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
      add(depth(c) + (opt.bias || 0), () => {
        for (const [k, idx] of FACES) {
          const pts = idx.map((i) => P[i]);
          let n = normal(pts);
          const mid = pts.reduce((s, p) => [s[0] + p[0] / 4, s[1] + p[1] / 4, s[2] + p[2] / 4], [0, 0, 0]);
          if (dot(n, sub(mid, c)) < 0) n = [-n[0], -n[1], -n[2]];
          if (!facing(pts, n)) continue;
          poly(pts, lit(k === 't' && opt.top ? opt.top : k === 'f' && opt.front ? opt.front : col, n));
          if (opt.deco) opt.deco(k, n);
        }
      });
    }
    function glyph(n, x, y, px, alpha) {
      if (px < 4) return;
      const im = icImg(n);
      if (!im) return;
      if (alpha != null) g.globalAlpha = clamp(alpha, 0, 1);
      g.drawImage(im, x - px / 2, y - px / 2, px, px);
      g.globalAlpha = 1;
    }
    /** An icon standing in the square, its size in metres. */
    function sprite(e, p, size, opt) {
      opt = opt || {};
      add(depth(p) + (opt.bias || 0), () => {
        const q = toCam(p);
        if (q[2] < NEAR) return;
        const s = scr(q), px = size * F / q[2];
        if (opt.shadow) { g.fillStyle = 'rgba(35,31,42,.2)'; g.beginPath(); g.ellipse(s[0], scr(toCam([p[0], 0, p[2]]))[1], px * 0.4, px * 0.12, 0, 0, 7); g.fill(); }
        glyph(e, s[0], s[1], px, opt.alpha);
      });
    }
    function rrect(x, y, w, hh, r) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, hh, r); else g.rect(x, y, w, hh); }
    function pill(text, x, y, px, bg, fg) {
      g.font = '800 ' + Math.round(px) + 'px system-ui, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      const w = g.measureText(text).width + px * 0.9;
      rrect(x - w / 2, y - px * 0.72, w, px * 1.44, px * 0.72);
      g.fillStyle = bg; g.fill(); g.strokeStyle = INK; g.lineWidth = lw; g.stroke();
      g.fillStyle = fg; g.fillText(text, x, y + px * 0.04);
    }

    /* ----- people ----- */
    let people = [], floats = [], anim = null;
    const person = (o2) => Object.assign({ x: 0, z: 0, v: 3 + rnd() * 1.1, ph: rnd() * 6, walk: false, shirt: pickOf(SHIRTS), skin: pickOf(SKIN), hair: pickOf(HAIR), sc: 0.92 + rnd() * 0.16 }, o2);
    function figure(p, rain) {
      const pos = [p.x, 0, p.z];
      add(depth(pos) + (p.bias || 0), () => {
        const q = toCam(pos);
        if (q[2] < NEAR) return;
        const foot = scr(q), head = scr(toCam([p.x, 1, p.z]));
        const k = F / q[2] * p.sc, ky = (foot[1] - head[1]) * p.sc;
        const sw = p.walk ? Math.sin(p.ph) : 0, bob = p.walk ? Math.abs(Math.cos(p.ph)) * 0.05 * ky : (p.idle ? Math.sin(t * 2 + p.ph) * 0.015 * ky : 0);
        const X = foot[0], Y = foot[1] - bob;
        g.fillStyle = 'rgba(35,31,42,.2)'; g.beginPath(); g.ellipse(X, foot[1], 0.22 * k, 0.07 * k, 0, 0, 7); g.fill();
        g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = Math.max(1.4, 0.09 * k);
        g.beginPath();
        g.moveTo(X - 0.06 * k, Y - 0.4 * ky); g.lineTo(X - 0.06 * k + sw * 0.1 * k, Y);
        g.moveTo(X + 0.06 * k, Y - 0.4 * ky); g.lineTo(X + 0.06 * k - sw * 0.1 * k, Y);
        g.stroke();
        g.lineWidth = lw;
        rrect(X - 0.17 * k, Y - 0.8 * ky, 0.34 * k, 0.44 * ky, 0.1 * k);
        g.fillStyle = tint(p.shirt, lux); g.fill(); g.stroke();
        const hy = Y - 0.95 * ky, hr = 0.15 * k;
        g.beginPath(); g.arc(X, hy, hr, 0, 7); g.fillStyle = tint(p.skin, lux); g.fill(); g.stroke();
        g.beginPath(); g.arc(X, hy, hr, Math.PI * 1.08, Math.PI * 1.92); g.closePath(); g.fillStyle = p.hair; g.fill();
        if (p.tool) glyph(p.tool, X + 0.2 * k, Y - 0.6 * ky, 0.3 * k);
        if (p.carry) glyph(p.carry, X + 0.21 * k, Y - 0.58 * ky, 0.3 * k);
        const umb = rain && !p.idle;
        if (umb) glyph('umbrella', X + 0.06 * k, hy - 0.32 * k, 0.55 * k);
        if (p.mood) glyph(p.mood, X, hy - (umb ? 0.85 : 0.4) * k, 0.3 * k, p.moodT != null ? p.moodT * 2 : null);
      });
    }
    const queueAt = (sl, k) => {
      const m = place(sl, sl.sc, 1), d = 1.2 + 0.55 * k;
      return m(Math.sin(k * 1.7) * 0.08, 0, d / sl.sc);
    };
    const side = (s) => rnd() < 0.5 ? [s * (RP + 0.6), 0.5 + rnd() * 2] : [s * rnd() * RP * 0.8, RP * 0.85 + 1];
    const reduced = () => App.reducedMotion();

    /** The day just played: customers come, queue, buy (or give up) and leave. */
    function day(r) {
      people = people.filter((p) => p.amb);
      slots.forEach((sl) => { sl.q = []; sl.left = 0; });
      floats = [];
      anim = { r, t: 0, done: false, rival: null };
      const tot = r.lines.reduce((a, l) => a + l.demand, 0) || 1;
      if (reduced()) {
        r.lines.forEach((l) => { const sl = slots.find((x) => x.pi === l.i); if (sl) float(sl, o.money(l.rev), '#3FA36B'); });
        anim.done = true;
        return;
      }
      const rl = r.lines.find((l) => l.rival);
      if (rl) anim.rival = rivalSlot(slots.find((x) => x.pi === rl.i));
      r.lines.forEach((l) => {
        const sl = slots.find((x) => x.pi === l.i);
        if (!sl) return;
        const vis = clamp(Math.round(30 * l.demand / tot), 2, 9), srv = Math.round(vis * l.sold / Math.max(1, l.demand));
        sl.left = srv; sl.rev = l.rev; sl.serveT = Math.min(0.4, 2 / Math.max(1, srv));
        for (let j = 0; j < vis; j++) {
          const s0 = side(rnd() < 0.5 ? -1 : 1);
          people.push(person({ x: s0[0], z: s0[1], st: 'wait', at: j * (2 / vis) + rnd() * 0.2, sl, srv: j < srv, serve: 0, snack: PRODUCTS[l.i].id }));
        }
        if (srv === 0) float(sl, o.money(l.rev), '#3FA36B');
      });
      if (anim.rival) for (let j = 0; j < 3; j++) { const s0 = side(1); people.push(person({ x: s0[0], z: s0[1], st: 'wait', at: 0.3 + j * 0.7, sl: anim.rival, srv: true, serve: 0, snack: 'candy' })); }
    }
    function float(sl, text, col, big) {
      const m = place(sl, sl.sc, 1);
      floats.push({ p: m(0, 3.2, 0), text, col, t: 0, dur: big ? 3.2 : 2.4, big });
    }
    function leave(p, mood) {
      const i = p.sl.q.indexOf(p);
      if (i >= 0) p.sl.q.splice(i, 1);
      p.st = 'out'; p.mood = mood; p.moodT = 1.4;
      const s0 = side(p.x < 0 ? -1 : 1); p.ex = s0[0]; p.ez = s0[1];
    }
    function walk(p, x, z, dt) {
      const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
      if (d < 0.03) { p.walk = false; return true; }
      const s = Math.min(d, p.v * dt);
      p.x += dx / d * s; p.z += dz / d * s; p.walk = true; p.ph += dt * 10;
      return d < 0.08;
    }
    function stepPeople(dt) {
      for (const p of people) {
        if (p.moodT != null) { p.moodT -= dt; if (p.moodT <= 0) { p.mood = null; p.moodT = null; } }
        if (p.amb) {
          if (walk(p, p.ex, p.ez, dt * 0.5)) { p.rest = (p.rest || 0) + dt; if (p.rest > 1.5) { p.rest = 0; const a = rnd() * 6.3, d = rnd() * (R - 1.6); p.ex = Math.sin(a) * d; p.ez = Math.cos(a) * d * 0.7 - R * 0.35; } }
          continue;
        }
        if (p.st === 'wait') { p.at -= dt; if (p.at <= 0) p.st = 'in'; continue; }
        if (p.st === 'in') {
          const at = queueAt(p.sl, p.sl.q.length);
          if (walk(p, at[0], at[2], dt) || Math.hypot(at[0] - p.x, at[2] - p.z) < 0.35) { p.sl.q.push(p); p.st = 'q'; p.pat = 0.9 + rnd() * 0.6; }
        } else if (p.st === 'q') {
          const i = p.sl.q.indexOf(p), at = queueAt(p.sl, i), there = walk(p, at[0], at[2], dt);
          if (!p.srv) { p.pat -= dt; if (p.pat <= 0) leave(p, 'angry'); continue; }
          if (i === 0 && there) {
            p.serve += dt;
            if (p.serve >= (p.sl.serveT || 0.45)) {
              p.carry = p.snack;
              const m = place(p.sl, p.sl.sc, 1);
              floats.push({ p: m(0, 2.5, 0.4), text: '€', col: '#F2C641', t: 0, dur: 0.8, coin: true });
              if (p.sl.left > 0 && --p.sl.left === 0 && p.sl.rev != null) float(p.sl, o.money(p.sl.rev), '#3FA36B');
              leave(p, 'yum');
            }
          }
        } else if (p.st === 'out' && walk(p, p.ex, p.ez, dt)) p.st = 'gone';
      }
      people = people.filter((p) => p.st !== 'gone');
      if (anim && !anim.done) {
        anim.t += dt;
        if (anim.t > 1 && (!people.some((p) => !p.amb) || anim.t > 8)) {
          anim.done = true;
          const r = anim.r;
          floats.push({ p: [0, 3.6, -R * 0.55], text: (r.profit >= 0 ? '+' : '') + o.money(r.profit), col: r.profit >= 0 ? '#3FA36B' : '#D6453D', t: 0, dur: 3, big: true });
        }
      }
    }
    function wanderers(rep) {
      const want = reduced() ? 0 : clamp(Math.round(1 + (rep - 0.6) * 5), 1, 5);
      let have = people.filter((p) => p.amb).length;
      while (have < want) { const a = rnd() * 6.3, d = rnd() * (R - 1.6); people.push(person({ amb: true, idle: false, x: Math.sin(a) * d, z: Math.cos(a) * d * 0.7 - R * 0.35, ex: 0, ez: -R * 0.35, v: 1.6 })); have++; }
      if (have > want) { const p = people.find((x) => x.amb); people.splice(people.indexOf(p), 1); }
    }

    /* ----- the pieces of the square ----- */
    function rivalSlot(sl) {
      if (!sl) return null;
      const m = place(sl, 1, 1), p = m(1.55, 0, 1.75);
      return { pi: -1, id: 'rival', x: p[0], z: p[2], rot: sl.rot, dir: sl.dir, sc: 0.7, grow: 1, q: [], left: 0 };
    }
    /** A stand: a cart for one, a kiosk with a back wall from two, a sign on the roof from three, lights from five. */
    function stall(sl, n, look, sign) {
      const lv = Math.min(n, 5), w = 1.7 + 0.22 * (lv - 1), hw = w / 2;
      const gy = sl.grow < 1 ? Math.max(0.02, easeBack(sl.grow)) : 1;
      const m = place(sl, sl.sc, gy);
      under.push(() => poly([m(-hw - 0.25, 0, -0.75), m(hw + 0.25, 0, -0.75), m(hw + 0.45, 0, 0.95), m(-hw - 0.05, 0, 0.95)], 'rgba(35,31,42,.16)', false));
      if (lv >= 2) box(m, [-hw, 0, -0.62], [hw, 2.34, -0.5], look.wall);
      else {
        box(m, [-hw + 0.04, 0, -0.56], [-hw + 0.13, 2.38, -0.47], '#8A5A3B');
        box(m, [hw - 0.13, 0, -0.56], [hw - 0.04, 2.38, -0.47], '#8A5A3B');
      }
      box(m, [-hw, 0, -0.42], [hw, 0.95, 0.42], look.a, {
        deco: (k) => {
          if (k !== 'f') return;
          poly([m(-hw, 0.5, 0.425), m(hw, 0.5, 0.425), m(hw, 0.66, 0.425), m(-hw, 0.66, 0.425)], tint(look.b, lux), lw * 0.7);
          if (lv === 1 && sl.grow >= 1) { // a cart has wheels
            [-hw + 0.35, hw - 0.35].forEach((x) => { const c = scr(toCam(m(x, 0.16, 0.45))), r = 0.2 * F / depth(m(x, 0.16, 0.45)) * sl.sc; g.beginPath(); g.arc(c[0], c[1], r, 0, 7); g.fillStyle = tint('#55505F', lux); g.fill(); g.stroke(); });
          }
        },
      });
      box(m, [-hw - 0.06, 0.95, -0.46], [hw + 0.06, 1.04, 0.5], '#FBF6EA', { bias: -0.01 });
      box(m, [-hw + 0.05, 1.04, 0.36], [-hw + 0.13, 2.14, 0.44], '#8A5A3B', { bias: -0.2 });
      box(m, [hw - 0.13, 1.04, 0.36], [hw - 0.05, 2.14, 0.44], '#8A5A3B', { bias: -0.2 });
      // the goods on the counter
      const goods = Math.min(3, lv);
      for (let j = 0; j < goods; j++) sprite(sign, m((j - (goods - 1) / 2) * 0.55, 1.16, 0.34), 0.3, { bias: -0.05 });
      // the striped awning and its scalloped edge
      const st = Math.max(4, Math.round((w + 0.2) / 0.3)), sw = (w + 0.2) / st, x0 = -hw - 0.1;
      const ab = [m(x0, 2.42, -0.66), m(-x0, 2.42, -0.66), m(-x0, 2.1, 0.8), m(x0, 2.1, 0.8)];
      add(depth(m(0, 2.25, 0.1)) - 0.25, () => {
        const n = normal(ab), nn = facing(ab, n) ? n : [-n[0], -n[1], -n[2]];
        for (let j = 0; j < st; j++) {
          const a = x0 + j * sw, b = a + sw;
          poly([m(a, 2.42, -0.66), m(b, 2.42, -0.66), m(b, 2.1, 0.8), m(a, 2.1, 0.8)], lit(j % 2 ? look.b : look.a, nn), lw * 0.6);
        }
        poly(ab, 'rgba(0,0,0,0)');
      });
      add(depth(m(0, 2, 0.8)) - 0.3, () => {
        for (let j = 0; j < st; j++) {
          const a = x0 + j * sw, b = a + sw, pts = [m(a, 2.1, 0.8), m(b, 2.1, 0.8)];
          for (let u = 0; u <= 6; u++) { const x = b - (u / 6) * sw; pts.push(m(x, 1.94 - Math.sin(Math.PI * u / 6) * 0.1, 0.8)); }
          poly(pts, tint(j % 2 ? look.b : look.a, lux * 0.95), lw * 0.7);
        }
        if (lv >= 5) for (let j = 0; j <= st; j++) {
          const c = scr(toCam(m(x0 + j * sw, 1.86, 0.82))), r = 0.06 * F / depth(m(0, 1.86, 0.82));
          const on = Math.sin(t * 4 + j) > -0.3;
          g.beginPath(); g.arc(c[0], c[1], r * 1.8, 0, 7); g.fillStyle = on ? 'rgba(255,230,150,.35)' : 'rgba(0,0,0,0)'; g.fill();
          g.beginPath(); g.arc(c[0], c[1], r, 0, 7); g.fillStyle = on ? '#FFE27A' : '#C9B37A'; g.fill();
        }
        if (lv < 3) {
          const p = m(0, 0.58, 0.5), q = toCam(p);
          if (q[2] > NEAR) { const c = scr(q), r = 0.27 * F / q[2] * sl.sc; g.beginPath(); g.arc(c[0], c[1], r, 0, 7); g.fillStyle = '#FBF6EA'; g.fill(); g.lineWidth = lw; g.stroke(); glyph(sign, c[0], c[1] + r * 0.06, r * 1.25); }
        }
      });
      if (lv >= 3) {
        box(m, [-0.8, 2.34, -0.7], [0.8, 3.02, -0.58], '#FBF6EA', {
          bias: 0.05,
          deco: (k) => {
            if (k !== 'f') return;
            const p = m(0, 2.68, -0.57), q = toCam(p), c = scr(q), px = 0.5 * F / q[2] * sl.sc;
            glyph(sign, c[0] - px * 0.55, c[1], px);
            g.font = '900 ' + Math.round(px * 0.62) + 'px system-ui, sans-serif'; g.fillStyle = INK; g.textAlign = 'center'; g.fillText('×' + n, c[0] + px * 0.55, c[1] + px * 0.05);
          },
        });
      }
      return m;
    }
    function plot(sl) {
      const m = place(sl, 1, 1);
      under.push(() => {
        if (!trace([m(-1, 0, -0.6), m(1, 0, -0.6), m(1, 0, 0.6), m(-1, 0, 0.6)])) return;
        g.fillStyle = 'rgba(251,246,234,.45)'; g.fill(); g.setLineDash([5, 4]); g.strokeStyle = 'rgba(35,31,42,.45)'; g.lineWidth = lw; g.stroke(); g.setLineDash([]);
      });
      box(m, [-0.05, 0, 0.1], [0.05, 0.9, 0.2], '#8A5A3B');
      box(m, [-0.55, 0.55, 0.2], [0.55, 1.05, 0.26], '#FBF6EA', {
        deco: (k) => {
          if (k !== 'f') return;
          const q = toCam(m(0, 0.8, 0.27)), c = scr(q), px = 0.2 * F / q[2];
          g.font = '900 ' + Math.round(px) + 'px system-ui, sans-serif'; g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText(T('FOR SALE', 'TE KOOP'), c[0], c[1]);
        },
      });
      sprite(PRODUCTS[sl.pi].id, m(0, 1.45, 0.2), 0.45, { alpha: 0.55 });
    }
    function tree(tr) {
      box((x, y, z) => [tr.x + x, y, tr.z + z], [-0.12, 0, -0.12], [0.12, 1.1 * tr.s, 0.12], '#8A5A3B');
      add(depth([tr.x, 1.6, tr.z]) - 0.2, () => {
        const q = toCam([tr.x, 1.7 * tr.s, tr.z]);
        if (q[2] < NEAR) return;
        const c = scr(q), r = 0.75 * tr.s * F / q[2];
        [[-0.45, 0.25, 0.7], [0.45, 0.25, 0.7], [0, -0.25, 0.85]].forEach(([dx, dy, s], j) => {
          g.beginPath(); g.arc(c[0] + dx * r, c[1] + dy * r, r * s, 0, 7);
          g.fillStyle = tint(j === 2 ? '#7CC46A' : '#5FAE55', lux); g.fill(); g.strokeStyle = INK; g.lineWidth = lw; g.stroke();
        });
      });
    }
    function house(hs) {
      const m = (x, y, z) => [x, y, z];
      box(m, [hs.x0, 0, hs.z - 2], [hs.x1, hs.h, hs.z], hs.c, {
        deco: (k) => {
          if (k !== 'f') return;
          const rows = Math.floor((hs.h - 0.9) / 0.95), cols = Math.max(1, Math.floor((hs.x1 - hs.x0) / 0.9));
          const cw = (hs.x1 - hs.x0) / cols;
          for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
            const x = hs.x0 + c * cw + cw * 0.28, y = 0.9 + r * 0.95;
            poly([[x, y, hs.z + 0.01], [x + cw * 0.44, y, hs.z + 0.01], [x + cw * 0.44, y + 0.5, hs.z + 0.01], [x, y + 0.5, hs.z + 0.01]], lux > 0.95 ? '#CDEBF7' : '#FFE6A3', lw * 0.6);
          }
          const dx = (hs.x0 + hs.x1) / 2;
          poly([[dx - 0.25, 0, hs.z + 0.01], [dx + 0.25, 0, hs.z + 0.01], [dx + 0.25, 0.75, hs.z + 0.01], [dx - 0.25, 0.75, hs.z + 0.01]], tint('#8A5A3B', lux), lw * 0.6);
        },
      });
      if (hs.roof) add(depth([(hs.x0 + hs.x1) / 2, hs.h, hs.z - 1]) + 0.1, () => {
        const mx = (hs.x0 + hs.x1) / 2, top = hs.h + 0.9;
        poly([[hs.x0, hs.h, hs.z], [hs.x1, hs.h, hs.z], [mx, top, hs.z - 1]], tint('#D6453D', lux));
      });
    }
    function lamp(x, z, festive) {
      box((a, b, c) => [x + a, b, z + c], [-0.06, 0, -0.06], [0.06, 2.6, 0.06], '#55505F');
      add(depth([x, 2.75, z]) - 0.05, () => {
        const q = toCam([x, 2.75, z]);
        if (q[2] < NEAR) return;
        const c = scr(q), r = 0.16 * F / q[2];
        g.beginPath(); g.arc(c[0], c[1], r, 0, 7); g.fillStyle = lux < 0.95 ? '#FFE27A' : '#FBF6EA'; g.fill(); g.strokeStyle = INK; g.lineWidth = lw; g.stroke();
        if (festive) glyph('balloon', c[0] + r * 1.5, c[1] - r * 2.5, r * 3.2);
      });
    }
    function bunting() {
      const A = LA + 0.05, rr = R + 1.1, n = Math.max(10, Math.round(rr * A * 2 / 0.45));
      add(depth([0, 3, -rr]) + 0.5, () => {
        const pt = (u) => { const a = -A + 2 * A * u; return [rr * Math.sin(a), 3.05 - Math.sin(Math.PI * u) * 0.5, -rr * Math.cos(a)]; };
        g.strokeStyle = INK; g.lineWidth = lw * 0.8; g.beginPath();
        for (let j = 0; j <= 40; j++) { const q = toCam(pt(j / 40)); if (q[2] < NEAR) continue; const s = scr(q); if (j) g.lineTo(s[0], s[1]); else g.moveTo(s[0], s[1]); }
        g.stroke();
        const cols = ['#D6453D', '#F2C641', '#4C7FD9', '#3FA36B', '#F49AC1'];
        for (let j = 0; j < n; j++) {
          const a = pt((j + 0.15) / n), b = pt((j + 0.85) / n), c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.38, (a[2] + b[2]) / 2];
          poly([a, b, c], tint(cols[j % cols.length], lux), lw * 0.6);
        }
      });
    }
    function sparkle(p, j) {
      const a = 0.5 + 0.5 * Math.sin(t * 5 + j * 1.9);
      sprite('sparkle', [p[0], p[1] + a * 0.2, p[2]], 0.35, { alpha: a, bias: -1 });
    }

    /* ----- one frame ----- */
    function sky(w) {
      const hz = far(unit([cam.f[0], 0, cam.f[2]]));
      const y = hz ? hz[1] : H * 0.3;
      const gr = g.createLinearGradient(0, 0, 0, Math.max(10, y));
      gr.addColorStop(0, SKY[w][0]); gr.addColorStop(1, SKY[w][1]);
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      if (w === 'sun' || w === 'heat') {
        const s = far(unit([-0.55, 0.32, -1]));
        if (s) {
          const r = H * (w === 'heat' ? 0.1 : 0.075);
          g.save(); g.translate(s[0], s[1]); g.rotate(t * 0.2);
          g.strokeStyle = w === 'heat' ? '#FF6B2C' : '#F2C641'; g.lineWidth = lw * 1.6; g.lineCap = 'round';
          for (let j = 0; j < 12; j++) { g.rotate(Math.PI / 6); g.beginPath(); g.moveTo(r * 1.3, 0); g.lineTo(r * 1.75, 0); g.stroke(); }
          g.restore();
          g.beginPath(); g.arc(s[0], s[1], r, 0, 7); g.fillStyle = w === 'heat' ? '#FFB43A' : '#FFD84A'; g.fill(); g.strokeStyle = INK; g.lineWidth = lw; g.stroke();
        }
      }
      const nc = { sun: 3, heat: 1, cloud: 7, rain: 8 }[w];
      for (let j = 0; j < nc; j++) {
        const c = clouds[j], az = c.az + t * 0.006 * (1 + j % 3);
        const s = far(unit([Math.sin(az), c.el, -Math.cos(az)]));
        if (!s) continue;
        const r = H * 0.06 * c.s;
        g.fillStyle = w === 'rain' ? '#C4CDD6' : w === 'cloud' ? '#EEF1F4' : '#FFFFFF';
        g.strokeStyle = INK; g.lineWidth = lw * 0.8;
        g.beginPath(); g.arc(s[0] - r, s[1], r * 0.8, 0, 7); g.arc(s[0], s[1] - r * 0.45, r, 0, 7); g.arc(s[0] + r * 1.05, s[1], r * 0.75, 0, 7);
        g.rect(s[0] - r, s[1], r * 2.05, r * 0.75);
        g.fill();
      }
    }
    function ground(festive) {
      poly([[-120, 0, -120], [120, 0, -120], [120, 0, 40], [-120, 0, 40]], tint('#9CCB6B', lux), false);
      const disc = [];
      for (let j = 0; j < 56; j++) { const a = j / 56 * Math.PI * 2; disc.push([Math.sin(a) * RP, 0, Math.cos(a) * RP * 0.85 - 0.6]); }
      poly(disc, tint('#E9D8B8', lux), lw);
      g.strokeStyle = 'rgba(35,31,42,.1)'; g.lineWidth = 1;
      for (let rr = 1.1; rr < RP; rr += 1.1) {
        const ring = [];
        for (let j = 0; j < 48; j++) { const a = j / 48 * Math.PI * 2; ring.push([Math.sin(a) * rr, 0, Math.cos(a) * rr * 0.85 - 0.6]); }
        if (trace(ring)) g.stroke();
      }
      if (festive) for (let j = 0; j < 14; j++) { const a = j * 2.4, d = 0.6 + (j * 0.37 % 1) * (R - 1.5); const p = [Math.sin(a) * d, 0.01, Math.cos(a) * d * 0.7 - R * 0.35]; const q = toCam(p); if (q[2] < NEAR) continue; const s = scr(q); g.fillStyle = ['#D6453D', '#F2C641', '#4C7FD9', '#3FA36B'][j % 4]; g.fillRect(s[0], s[1], 3, 2); }
    }
    function rainFx(dt, heavy) {
      g.strokeStyle = 'rgba(230,240,255,.55)'; g.lineWidth = 1.2; g.beginPath();
      for (const d of drops) {
        d.y += d.v * dt * (heavy ? 1.2 : 1);
        if (d.y > 1) { d.y -= 1; d.x = (d.x + 0.37) % 1; }
        const x = d.x * W, y = d.y * H;
        g.moveTo(x, y); g.lineTo(x - 2, y + 10);
      }
      g.stroke();
    }
    function draw(dt) {
      const v = o.view(), a = anim && !anim.done ? anim.r : null;
      const w = a ? a.w : v.w || 'sun', ev = a ? a.ev : v.ev, evp = a ? a.evp : v.evp, sp = a ? a.sp : v.sp, ad = a ? a.ad > 0 : v.ad;
      lux = LUX[w] || 1;
      aim(yaw);
      g.lineJoin = 'round';
      sky(w);
      ground(ev === 'festival');
      items = []; under = [];
      houses.forEach(house);
      trees.forEach(tree);
      lamps.forEach(([x, z]) => lamp(x, z, ev === 'festival'));
      if (ev === 'festival') bunting();
      const open = slots.filter((sl) => (v.stands[sl.pi] || 0) > 0);
      slots.forEach((sl) => {
        const n = v.stands[sl.pi] || 0;
        if (!n) return plot(sl);
        const look = LOOK[sl.id] || LOOK.lem, m = stall(sl, n, look, PRODUCTS[sl.pi].id);
        const lv = Math.min(n, 5), hw = (1.7 + 0.22 * (lv - 1)) / 2;
        // who works here: the owner, and the staff shared out over the open stands
        const crew = 1 + Math.floor(v.staff / open.length) + (open.indexOf(sl) < v.staff % open.length ? 1 : 0);
        for (let j = 0; j < Math.min(crew, 4); j++) {
          const p = m((j - (Math.min(crew, 4) - 1) / 2) * Math.min(0.5, (hw * 2 - 0.4) / 3), 0, -0.26);
          figure({ x: p[0], z: p[2], sc: 1.4, ph: sl.pi * 2 + j, idle: true, shirt: look.a, skin: SKIN[(sl.pi * 2 + j) % SKIN.length], hair: HAIR[(sl.pi + j * 3) % HAIR.length], bias: 0.02 });
        }
        if (n >= 2 && n < 3) { const top = m(0, 2.95, 0); add(depth(top) - 1, () => { const q = toCam(top); if (q[2] < NEAR) return; const c = scr(q); pill('×' + n, c[0], c[1], clamp(0.3 * F / q[2], 9, 16), '#FBF6EA', INK); }); }
        const craze = ev === 'craze' && evp === sl.pi;
        if (craze) {
          for (let j = 0; j < 3; j++) { const a = t * 1.5 + j * 2.1; sprite('star', m(Math.cos(a) * 1.1, 3 + Math.sin(a * 2) * 0.15, Math.sin(a) * 0.6), 0.45, { bias: -1 }); }
        }
        if (v.clean && sp === 'inspect') { sparkle(m(-hw, 1.4, 0.5), sl.pi); sparkle(m(hw * 0.6, 2.3, 0.6), sl.pi + 3); }
        if (v.deal) sprite('box', m(hw + 0.4, 0.3, 0.3), 0.55, { shadow: true });
        if (!v.clean && sp === 'inspect') sprite('fly', m(Math.sin(t * 3 + sl.pi) * 0.6, 1.5 + Math.sin(t * 5) * 0.1, 0.6), 0.25, { bias: -1 });
      });
      // a rival opens next to your busiest snack
      const rs = a ? anim.rival : v.rival >= 0 ? rivalSlot(slots.find((x) => x.pi === v.rival)) : null;
      if (rs) { stall(rs, 1, LOOK.rival, 'candy'); const m = place(rs, rs.sc, 1); figure({ x: m(0, 0, -0.2)[0], z: m(0, 0, -0.2)[2], sc: 0.8, idle: true, shirt: '#55505F', skin: SKIN[1], hair: INK, ph: 1 }); }
      if (sp === 'inspect') figure({ x: 0.4, z: -R * 0.2, idle: true, sc: 1, shirt: '#55505F', skin: SKIN[0], hair: '#9A9A9A', tool: 'clipboard', ph: 0, mood: v.clean ? 'smile' : 'hmm' });
      if (sp === 'deal') sprite('truck', [-(RP - 0.4), 0.7, 1.4], 1.5, { shadow: true });
      if (ev === 'bus') sprite('bus', [RP - 0.2, 0.85, 1.5], 1.8, { shadow: true });
      if (ev === 'roadworks') { sprite('roadworks', [-(RP * 0.62), 0.4, 1.9], 0.8, { shadow: true }); sprite('roadworks', [RP * 0.62, 0.4, 1.9], 0.8, { shadow: true }); sprite('cone', [RP * 0.45, 0.4, 2.3], 0.6); }
      if (ev === 'festival') sprite('festival', [-(RP - 0.6), 1, 0.6], 1.8, { shadow: true });
      if (ad) {
        const p = [-R * 0.3 + Math.sin(t * 0.4) * R * 0.25, 3.9 + Math.sin(t * 1.3) * 0.15, -R * 0.45];
        sprite('balloon', p, 1.1, { bias: -5 });
        add(depth(p) - 5, () => { const q = toCam([p[0], p[1] - 0.85, p[2]]); if (q[2] < NEAR) return; const c = scr(q); pill(T('Snacks here!', 'Snacks hier!'), c[0], c[1], clamp(0.32 * F / q[2], 9, 15), '#D6453D', '#FBF6EA'); });
      }
      const rain = w === 'rain';
      people.forEach((p) => { if (p.st !== 'wait') figure(p, rain); });
      under.forEach((f) => f());
      items.sort((x, y) => y.z - x.z).forEach((it) => it.d());
      if (rain) rainFx(dt, true);
      if (w === 'heat') { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(255,140,60,.18)'); gr.addColorStop(1, 'rgba(255,200,80,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
      for (const f of floats) {
        f.t += dt;
        const q = toCam(f.p);
        if (q[2] < NEAR) continue;
        const c = scr(q), k = f.t / f.dur, rise = (f.coin ? 40 : 18) * Math.min(1, k * 1.5);
        c[1] = Math.max(c[1], rise + 18);
        g.globalAlpha = clamp((1 - k) * 3, 0, 1);
        if (f.coin) glyph('coin', c[0], c[1] - rise, clamp(0.35 * F / q[2], 10, 22));
        else pill(f.text, c[0], c[1] - rise, f.big ? clamp(W / 28, 14, 24) : clamp(0.32 * F / q[2], 10, 16), f.col, '#FBF6EA');
        g.globalAlpha = 1;
      }
      floats = floats.filter((f) => f.t < f.dur);
    }

    /* ----- sizing, turning and the loop ----- */
    function size() {
      const w = Math.round(el.clientWidth);
      if (!w) return;
      let hh = Math.round(clamp(w * (w < 520 ? 0.72 : 0.56), 220, 360));
      if (innerHeight < 600) hh = Math.round(clamp(Math.min(hh, innerHeight * 0.46), 160, 360));
      if (w === W && hh === H) return;
      W = w; H = hh;
      const dpr = Math.min(2, devicePixelRatio || 1);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.height = H + 'px';
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      lw = clamp(W / 360, 1, 1.8);
      fit();
    }
    // a new size is only noted here and taken in the next frame: changing the height inside the observer's own
    // callback would make it report again ("ResizeObserver loop completed with undelivered notifications")
    let resized = true;
    if (typeof ResizeObserver === 'function') { const ro = new ResizeObserver(() => { resized = true; }); ro.observe(el); ctx.cleanup(() => ro.disconnect()); }
    ctx.on(window, 'resize', () => { resized = true; });
    ctx.on(cv, 'pointerdown', (e) => { drag = { x: e.clientX, y0: yaw, moved: false }; });
    ctx.on(cv, 'pointermove', (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) > 6) { drag.moved = true; try { cv.setPointerCapture(e.pointerId); } catch (_) { /* gone already */ } }
      if (drag.moved) { yaw = clamp(drag.y0 - dx * 0.006, -0.85, 0.85); touched = t; }
    });
    ctx.on(cv, 'pointerup', (e) => {
      if (drag && !drag.moved && o.pick) {
        const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * W / r.width, y = (e.clientY - r.top) * H / r.height;
        let best = null, bd = 1e9;
        slots.forEach((sl) => { const q = toCam(place(sl, 1, 1)(0, 1, 0)); if (q[2] < NEAR) return; const s = scr(q), d = Math.hypot(s[0] - x, s[1] - y); if (d < bd) { bd = d; best = sl; } });
        if (best && bd < Math.max(50, W / (N + 1))) o.pick(best.pi);
      }
      drag = null;
    });
    ctx.on(cv, 'pointercancel', () => { drag = null; });
    ctx.on(cv, 'dblclick', () => { yaw = 0; touched = -99; });
    let lastDraw = -1;
    ctx.loop((dt) => {
      if (!el.isConnected) return;
      if (resized) { resized = false; size(); }
      if (!W) { resized = true; return; }
      t += dt;
      const still = reduced();
      if (!drag && t - touched > 5) yaw += ((still ? 0 : Math.sin(t * 0.22) * 0.12) - yaw) * Math.min(1, dt * (still ? 4 : 0.7));
      slots.forEach((sl) => { if (sl.grow < 1) sl.grow = Math.min(1, sl.grow + dt * 1.8); });
      wanderers(o.view().rep);
      stepPeople(dt);
      // with less motion the square still follows the state, a few times a second
      if (still && !drag && t - lastDraw < 0.25) return;
      lastDraw = t;
      draw(dt);
    });

    /** Call after every change of the state: new stands pop up, and the label for screen readers follows. */
    function sync() {
      const v = o.view();
      slots.forEach((sl) => {
        const n = v.stands[sl.pi] || 0;
        if (sl.n >= 0 && n > sl.n && !reduced()) { sl.grow = 0; float(sl, '+1', '#4C7FD9'); }
        sl.n = n;
      });
      const parts = slots.filter((sl) => sl.n > 0).map((sl) => sl.n + ' × ' + PRODUCTS[sl.pi].name).join(', ') || T('no stands yet', 'nog geen kramen');
      const weather = WEATHER[v.w || 'sun'].name;
      el.setAttribute('aria-label', T(`Your market square: ${parts}. Weather: ${weather}.`, `Je marktplein: ${parts}. Weer: ${weather}.`));
    }
    return { el, day, sync, get people() { return people.length; } };
  }

  /* Sandbox values (docs/game-contract.md). Every value only scales money and customers, so no combination can
     freeze the game: a day always ends, and going broke ends the season. */
  const pct = (v) => Math.round(v * 100) + '%';
  const TUNE = [
    { key: 'days', name: T('Days in the season', 'Dagen in het seizoen'), min: 8, max: 40, step: 1, def: 20, restart: true },
    { key: 'cash', name: T('Starting cash', 'Startgeld'), min: 50, max: 2000, step: 50, def: 150, restart: true, fmt: (v) => '€' + v },
    { key: 'demand', name: T('Customers', 'Klanten'), desc: T('How many people want a snack.', 'Hoeveel mensen trek hebben.'), min: 0.5, max: 2, step: 0.05, def: 1, fmt: pct },
    { key: 'cap', name: T('Stand size', 'Grootte van een kraam'), desc: T('How many customers one stand can serve.', 'Hoeveel klanten één kraam kan helpen.'), min: 0.5, max: 2, step: 0.05, def: 1, fmt: pct },
    { key: 'events', name: T('News', 'Nieuws'), desc: T('How often something happens in town.', 'Hoe vaak er iets gebeurt in de stad.'), min: 0, max: 0.8, step: 0.05, def: 0.3, restart: true, fmt: pct },
  ];

  App.register({
    id: 'snack-tycoon',
    name: T('Snack Tycoon', 'Snacktycoon'),
    cat: 'logic',
    by: 'IAMichan',
    added: '2026-12-10',
    desc: T('Grow a lemonade stand into a snack empire: read the forecast, set your prices and expand in time.', 'Bouw een limonadekraampje uit tot snackimperium: lees het weerbericht, kies je prijzen en breid op tijd uit.'),
    tags: 'tycoon business manager money shop strategy idle economy career upgrades zaak geld winkel kraam strategie ondernemer carriere lemonade stand limonade',
    icon: '<path d="M4 10h16l-1.5-5h-13z"/><path d="M5 10v9h14v-9"/><path d="M10 19v-5h4v5"/><path d="M8 10a2 2 0 0 1-4 0M12 10a2 2 0 0 1-4 0M16 10a2 2 0 0 1-4 0M20 10a2 2 0 0 1-4 0"/>',
    art: '<rect x="1" y="1" width="46" height="46" rx="11" fill="#7B5CC8" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/><path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/>'
      + '<ellipse cx="24" cy="41.5" rx="18" ry="2.6" fill="rgba(35,31,42,.24)"/>'
      + '<path d="M10.5 15v25M37.5 15v25" stroke="#231F2A" stroke-width="2" stroke-linecap="round"/>'
      + '<rect x="7" y="29" width="34" height="11" rx="1.6" fill="#E9A15B" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/><path d="M7 32.5h34" stroke="#231F2A" stroke-width="1.6"/><path d="M13 36h7M28 36h7" stroke="#B86F35" stroke-width="1.6" stroke-linecap="round"/>'
      + '<path d="M9 5.5h30l3.5 7.5H5.5z" fill="#FBF6EA"/><path d="M15 5.5h6l-.8 7.5h-7.6zM27 5.5h6l3.3 7.5h-7.6z" fill="#D6453D"/><path d="M9 5.5h30l3.5 7.5H5.5z" fill="none" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/>'
      + '<path d="M5.5 13a3.1 3.1 0 0 0 6.2 0 3.1 3.1 0 0 0 6.2 0 3.1 3.1 0 0 0 6.1 0 3.1 3.1 0 0 0 6.1 0 3.1 3.1 0 0 0 6.2 0 3.1 3.1 0 0 0 6.2 0z" fill="#D6453D" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/>'
      + '<path d="M21.5 19.5l3-5" stroke="#231F2A" stroke-width="1.8" stroke-linecap="round"/><path d="M13.5 19l1.6 10h7.8l1.6-10z" fill="#F2C641" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/><path d="M14.3 22.5h9.4" stroke="#FBF6EA" stroke-width="1.4"/><circle cx="17.5" cy="25.5" r="1.2" fill="#FBF6EA"/>'
      + '<circle cx="32" cy="23.5" r="5.2" fill="#F2C641" stroke="#231F2A" stroke-width="2"/><path d="M33.7 21.4a2.6 2.6 0 1 0 0 4.2M29.2 22.9h3.2M29.2 24.3h3.2" fill="none" stroke="#231F2A" stroke-width="1.3" stroke-linecap="round"/><path d="M29.3 20.6l1-.8" stroke="rgba(255,255,255,.7)" stroke-width="1.3" stroke-linecap="round"/>',
    score: { unit: 'points', better: 'max' },
    daily: true,
    tune: TUNE,
    css,
    bestLabel: (rec) => { const v = rec.get('best:cash', null); return v ? T('Best €', 'Record €') + App.fmtNum(v) : null; },
    controls: [
      { keys: ['Tab', 'Arrows'], pad: 'dpad', do: T('Move between buttons', 'Tussen knoppen bewegen') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Tap a button', 'Tik op een knop'), do: T('Press the button', 'Op de knop drukken') },
      { keys: 'O', pad: 'Y', touch: T('Tap the Open for day button', 'Tik op Open voor dag'), do: T('Open for the day', 'Open de zaak voor vandaag') },
    ],
    help: T(`<p>You start with one lemonade stand and a little cash. The season lasts <b>20 days</b>; the cash you have at the end is your score. Reach the goal to win.</p>
      <p>Every morning you see today's <b>weather and news</b>, plus the next two days. Lemonade and ice cream sell best in the sun, fries and pizza when it rains.</p>
      <ul><li><b>Buy stands</b>: more stands serve more customers, and every stand costs rent each day.</li>
      <li><b>Price</b>: cheap brings more customers and a better name; pricey earns more per sale but people stay away.</li>
      <li><b>Staff</b> make every stand serve 25% more people, for a daily wage. <b>Advertising</b> brings 40% more customers for one day.</li>
      <li>Too many people in the queue who leave without a snack cost you <b>reputation</b>, and reputation brings customers.</li></ul>
      <p>Some days ask for a choice. A <b>rival stand</b> takes customers from your busiest snack for three days, unless you price it cheap. The <b>health inspector</b> fines dirty stands, but a deep clean means fewer customers that day. A <b>supplier deal</b> costs money now and halves your ingredient costs for five days.</p>
      <h3>Career</h3>
      <p>Pick <b>Career</b> to play season after season; you can stop any time and carry on later. Every season earns stars: one per €2,000 (up to 10) and three more for reaching the goal. Spend them on <b>upgrades</b> that last: better recipes, bigger stands, a loyalty card, a cheaper supplier and a marketing office. <b>Smoothies</b> unlock in season 2 and <b>döner</b> in season 4.</p>
      <p>At the top you see your <b>market square</b> in 3D: drag it to turn it, and tap a stand to go to its card.</p>
      <p>Don't go below €0: then you are bankrupt. And remember: a stand bought on the last day never earns itself back.</p>`,
    `<p>Je begint met één limonadekraam en een beetje geld. Het seizoen duurt <b>20 dagen</b>; het geld dat je aan het eind hebt is je score. Haal het doel om te winnen.</p>
      <p>Elke ochtend zie je het <b>weer en het nieuws</b> van vandaag, en van de twee dagen erna. Limonade en ijs verkopen het best in de zon, friet en pizza als het regent.</p>
      <ul><li><b>Kramen kopen</b>: meer kramen helpen meer klanten, en elke kraam kost elke dag huur.</li>
      <li><b>Prijs</b>: goedkoop trekt meer klanten en een betere naam; duur verdient meer per verkoop maar mensen blijven weg.</li>
      <li><b>Personeel</b> laat elke kraam 25% meer mensen helpen, voor een dagloon. <b>Reclame</b> brengt één dag 40% meer klanten.</li>
      <li>Te veel mensen die zonder snack uit de rij weglopen kosten je <b>naam</b>, en een goede naam brengt klanten.</li></ul>
      <p>Op sommige dagen moet je kiezen. Een <b>concurrent</b> pikt drie dagen klanten van je drukste snack, tenzij je die goedkoop maakt. De <b>keuringsdienst</b> beboet vieze kramen, maar een grote schoonmaak kost die dag klanten. Een <b>aanbieding van de leverancier</b> kost nu geld en halveert vijf dagen je inkoop.</p>
      <h3>Carrière</h3>
      <p>Kies <b>Carrière</b> om seizoen na seizoen te spelen; je kunt altijd stoppen en later verder. Elk seizoen levert sterren op: één per €2.000 (hooguit 10) en drie extra als je het doel haalt. Koop er blijvende <b>verbeteringen</b> mee: betere recepten, grotere kramen, een klantenpas, een goedkopere leverancier en een marketingbureau. <b>Smoothies</b> komen erbij in seizoen 2 en <b>döner</b> in seizoen 4.</p>
      <p>Bovenaan zie je je <b>marktplein</b> in 3D: sleep om het te draaien, en tik op een kraam om naar de kaart ervan te gaan.</p>
      <p>Zak niet onder €0: dan ben je failliet. En onthoud: een kraam die je op de laatste dag koopt verdien je nooit terug.</p>`),
    tutorial: {
      options: { level: 'easy' },
      seed: 2026,
      steps: [
        { target: '.sty-fc', text: T('This is the forecast: the weather and news for today and the next two days.', 'Dit is het weerbericht: het weer en het nieuws voor vandaag en de twee dagen erna.') },
        { target: '.sty-shop', text: T('Your lemonade stand. Pick a price here: cheap brings more customers, pricey earns more per cup.', 'Je limonadekraam. Kies hier een prijs: goedkoop trekt meer klanten, duur verdient meer per beker.') },
        { target: '.sty-go', waitFor: 'open', text: T('Open up for the day and see how it goes.', 'Open je zaak voor vandaag en kijk hoe het gaat.') },
        { target: '.sty-report', text: T('Here is how your day went. Save up for a second stand or ice cream, and plan ahead for rain!', 'Zo ging je dag. Spaar voor een tweede kraam of voor ijs, en denk vooruit aan regen!') },
      ],
    },
    levels: {
      count: 30,
      worlds: [[T('Lemonade Street', 'Limonadestraat'), 1, 'fields'], [T('Boulevard', 'Boulevard'), 11, 'hall'], [T('Snack Empire', 'Snackimperium'), 21, 'arena']],
      get: (n) => { const L = level(n); return { options: { level: L.lv }, goal: L.goal, stars: (res) => levelStars(L, res.score || 0) }; },
      endless: (k, n) => {
        const L = level(n);
        return { options: { level: L.lv }, goal: L.goal, stars: (res) => levelStars(L, res.score || 0), starsText: T('Stars: 2★ from ' + eu(L.s[0]) + ' · 3★ from ' + eu(L.s[1]) + ' at the end', 'Sterren: 2★ vanaf ' + eu(L.s[0]) + ' · 3★ vanaf ' + eu(L.s[1]) + ' aan het eind') };
      },
    },
    achievements: [
      { id: 'four', name: T('Full menu', 'Volle kaart'), desc: T('Sell all four snacks in one season.', 'Verkoop alle vier de snacks in één seizoen.'), icon: 'star', test: (e) => e.data && e.data.lines >= 4 },
      { id: 'big', name: T('Big day', 'Topdag'), desc: T('Make €1,000 profit in a single day.', 'Maak op één dag €1.000 winst.'), icon: 'bolt', test: (e) => e.data && e.data.bestDay >= 1000 },
      { id: 'k10', name: T('Snack baron', 'Snackbaron'), desc: T('End a season with €10,000.', 'Eindig een seizoen met €10.000.'), icon: 'crown', test: (e) => e.score >= 10000 },
      { id: 'loved', name: T('Local favourite', 'Lievelingszaak'), desc: T('Reach the best possible reputation.', 'Haal de best mogelijke naam.'), icon: 'flame', test: (e) => e.data && e.data.rep >= 1.4 },
      { id: 'c3', name: T('Here to stay', 'Blijvertje'), desc: T('Finish three career seasons.', 'Speel drie carrièreseizoenen uit.'), icon: 'flag', test: (e) => e.data && e.data.career >= 3 },
      { id: 'cmax', name: T('Fully equipped', 'Helemaal uitgerust'), desc: T('Max out a career upgrade.', 'Haal een verbetering in je carrière naar het hoogste niveau.'), icon: 'star', test: (e) => e.data && e.data.maxed },
      { id: 'csix', name: T('Six on the menu', 'Zes op de kaart'), desc: T('Sell all six snacks in one career season.', 'Verkoop alle zes de snacks in één carrièreseizoen.'), icon: 'crown', test: (e) => e.data && e.data.career && e.data.lines >= 6 },
      { id: 'cstars', name: T('Star collector', 'Sterrenverzamelaar'), desc: T('Earn 50 stars in your career.', 'Verdien 50 sterren in je carrière.'), icon: 'trophy', test: (e) => e.data && e.data.earned >= 50 },
    ],
    changes: [
      { by: 'IAMichan', date: '2026-12-11', what: T('Career mode with upgrades and new snacks, 30 levels, and days with a rival, an inspector or a supplier deal.', 'Carrière met verbeteringen en nieuwe snacks, 30 levels, en dagen met een concurrent, de keuringsdienst of een aanbieding.') },
      { by: 'IAMichan', date: '2026-12-11', what: T('A drawn tile icon like the other games.', 'Een getekend icoon zoals de andere spellen.') },
      { by: 'IAMichan', date: '2026-12-11', what: T('Endless levels after the last level, each a little harder.', 'Eindeloze levels na het laatste level, telkens iets moeilijker.') },
      { by: 'IAMichan', date: '2026-12-12', what: T('Fits a phone on its side.', 'Past op een liggende telefoon.') },
      { by: 'IAMichan', date: '2026-12-18', what: T('Your stands on a market square in 3D: they grow from a cart to a kiosk, customers queue and buy, and the weather and the news show. Drag to turn it.', 'Je kramen op een marktplein in 3D: ze groeien van karretje tot kiosk, klanten staan in de rij en kopen, en je ziet het weer en het nieuws. Sleep om het te draaien.') },
      { by: 'IAMichan', date: '2026-12-18', what: T('A tidier screen: the day as a receipt, clearer stand cards and a bar at the bottom with your goal and the button to open.', 'Een strakker scherm: de dag als kassabon, duidelijkere kraamkaarten en onderaan een balk met je doel en de knop om te openen.') },
    ],

    mount(root, ctx) {
      const { h } = ctx;
      const lvN = ctx.mode === 'level' ? ctx.session.level : 0;
      const L = lvN ? level(lvN) : null;
      const canCareer = ctx.mode === 'solo' && !ctx.sandbox && !ctx.session.tutorial;
      const isCareer = canCareer && ctx.option('mode', 'season') === 'career';
      const lv = L ? L.lv : isCareer ? 'normal' : ctx.option('level', 'normal');
      const diff = DIFF[lv] || DIFF.normal;
      const k = { get demand() { return ctx.tune('demand'); }, get cap() { return ctx.tune('cap'); } };
      const rec = App.records('snack-tycoon');

      const euro = (v) => '€' + v.toLocaleString(App.locale, { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 });
      const money = (v) => (v < 0 ? '−€' : '€') + App.fmtNum(Math.abs(Math.round(v)));
      const stars = (r) => { const n = Math.max(1, Math.min(5, Math.round((r - 0.6) / 0.8 * 4) + 1)); return '★'.repeat(n) + '☆'.repeat(5 - n); };

      // the mode row: season or career (solo only), and the difficulty of a normal season
      const rowKids = [];
      if (canCareer) rowKids.push(ctx.optionSeg('mode', [['season', T('Season', 'Seizoen')], ['career', T('Career', 'Carrière')]], 'season'));
      if (!isCareer && !L && (!ctx.locked || 'level' in ctx.session.options)) rowKids.push(ctx.optionSeg('level', [['easy', T('Easy', 'Makkelijk')], ['normal', T('Normal', 'Normaal')], ['hard', T('Hard', 'Moeilijk')]], 'normal'));

      /* ---------- career: the office between seasons ---------- */
      let C = null;
      if (isCareer) {
        C = rec.get('career', null);
        if (!career.valid(C)) C = career.fresh();
        if (!C.cur || !C.cur.sched || !C.cur.s) { C.cur = null; return hub(); }
      }

      function hub() {
        const saveC = () => rec.set('career', C);
        const n = C.season, th = career.theme(n);
        const bar = ctx.bar([
          { key: 'season', label: T('Season', 'Seizoen'), value: String(n) },
          { key: 'stars', label: T('Stars', 'Sterren'), value: C.stars + ' ★' },
          { key: 'best', label: T('Best', 'Record'), value: C.best ? money(C.best) : '–' },
        ]);
        const box = h('div', { class: 'sty' });
        const live = h('p', { class: 'sty-sr', 'aria-live': 'polite' });
        root.append(bar, h('div', { class: 'g-row' }, rowKids), box, live);
        const paint = (focus) => {
          bar.set('stars', C.stars + ' ★');
          const np = career.products(n);
          const ups = UPGRADES.map((u) => {
            const t = tier(C.up, u.id), max = u.cost.length, price = u.cost[t];
            const b = ctx.btn(t >= max ? T('Fully upgraded', 'Hoogste niveau') : T(`Upgrade · ${price} ★`, `Verbeteren · ${price} ★`), () => {
              if (!career.buy(C, u.id)) return;
              saveC(); ctx.sfx.good(); ctx.vibrate(10);
              live.textContent = T(`${u.name}: level ${tier(C.up, u.id)} of ${max}.`, `${u.name}: niveau ${tier(C.up, u.id)} van ${max}.`);
              paint('up-' + u.id);
            }, t < max && C.stars >= price ? 'primary' : '');
            b.disabled = t >= max || C.stars < price;
            b.dataset.k = 'up-' + u.id;
            return h('div', { class: 'sty-card sty-upg' },
              h('div', { class: 'sty-head' }, h('div', { class: 'sty-em', 'aria-hidden': 'true' }, icon(u.icon)), h('div', { class: 'tx' }, h('b', null, u.name), h('span', null, u.desc))),
              h('div', { class: 'sty-pips', role: 'img', 'aria-label': T(`Level ${t} of ${max}`, `Niveau ${t} van ${max}`) },
                Array.from({ length: max }, (_, j) => h('i', { class: j < t ? 'on' : '' })), h('em', { 'aria-hidden': 'true' }, t + '/' + max)),
              b);
          });
          const prods = PRODUCTS.map((p, i) => i < np
            ? h('span', { class: 'sty-prod' }, icon(p.id), ' ' + p.name)
            : h('span', { class: 'sty-prod locked' }, icon('lock'), ' ', icon(p.id), ' ' + p.name + T(` · from season ${p.from}`, ` · vanaf seizoen ${p.from}`)));
          const start = h('button', { class: 'btn primary sty-go', onclick: () => {
            career.start(C, ctx.rng);
            saveC(); ctx.sfx.tap();
            ctx.restart();
          } }, T(`Start season ${n} →`, `Start seizoen ${n} →`));
          start.dataset.k = 'start';
          const fresh = ctx.btn(T('New career', 'Nieuwe carrière'), () => {
            if (!confirm(T('Start a new career? Your seasons, stars and upgrades are lost.', 'Een nieuwe carrière beginnen? Je seizoenen, sterren en verbeteringen gaan verloren.'))) return;
            C = career.fresh(); saveC(); ctx.restart();
          });
          box.replaceChildren(
            h('div', { class: 'sty-card sty-banner' },
              h('div', { class: 'sty-em', 'aria-hidden': 'true' }, icon(th.icon)),
              h('div', { class: 'sty-head' }, h('div', { class: 'tx' },
                h('b', null, T(`Career · season ${n}`, `Carrière · seizoen ${n}`)),
                h('span', null, th.name + ' · ' + T('goal ', 'doel ') + money(career.goal(n)) + ' · ' + T('start with ', 'start met ') + money(career.cash(n))))),
              h('span', { class: 'sty-count' }, C.stars + ' ★')),
            h('div', { class: 'sty-h' }, T('Upgrades', 'Verbeteringen')),
            h('p', { class: 'sty-note' }, T(`You have ${C.stars} ★ to spend. A season earns 1 ★ per €2,000 (up to 10), plus 3 ★ for the goal.`, `Je hebt ${C.stars} ★ te besteden. Een seizoen levert 1 ★ per €2.000 op (hooguit 10), plus 3 ★ voor het doel.`)),
            h('div', { class: 'sty-ups' }, ups),
            h('div', { class: 'sty-h' }, T('Snacks', 'Snacks')),
            h('div', { class: 'sty-prods' }, prods),
            start,
            h('div', { class: 'sty-row' }, n > 1 || C.earned ? fresh : null,
              ctx.btn(T('Play a single season', 'Speel een los seizoen'), () => { ctx.setSetting('mode', 'season'); ctx.restart(); })));
          const el = focus && box.querySelector('[data-k="' + focus + '"]');
          (el && !el.disabled ? el : start).focus({ preventScroll: true });
        };
        paint();
        ctx.keys((e) => { if ((e.key === 'o' || e.key === 'O') && !e.repeat) { e.preventDefault(); box.querySelector('[data-k="start"]').click(); } });
        root.sty = { hub: true, get career() { return C; } };
      }

      /* ---------- state ---------- */
      let G, DAYS, goal;
      if (C) {
        G = C.cur; DAYS = G.days; goal = career.goal(C.season);
      } else if (L) {
        DAYS = L.days; goal = L.win[0] === 'cash' ? L.win[1] : 0;
        const saved = ctx.load();
        G = saved && saved.v === 2 && saved.days === DAYS && saved.s && saved.s.day <= DAYS ? saved
          : newSeason(ctx.rng, { days: DAYS, cash: L.cash, events: L.events, np: L.np, odds: L.odds, only: L.only });
      } else {
        DAYS = ctx.tune('days');
        goal = Math.round(diff.goal * DAYS / 20 / 100) * 100;
        const saved = ctx.load();
        const ok = saved && (saved.v === 1 || saved.v === 2) && saved.days === DAYS && Array.isArray(saved.sched) && saved.sched.length === DAYS + 2 && saved.s && saved.s.day <= DAYS;
        G = ok ? saved : newSeason(ctx.rng, { days: DAYS, cash: ctx.tune('cash'), events: ctx.tune('events') });
      }
      const s = G.s;
      const eff = C ? effects(C.up) : NONE;
      const np = G.np || CLASSIC;
      const avail = PRODUCTS.map((p, i) => i).filter((i) => i < np && (!G.only || G.only.includes(i)));
      const bestKey = C ? 'career' : lv === 'normal' ? 'cash' : 'cash:' + lv;
      let over = false;

      // the square in 3D above the cards: it shows the state, and a tap on a stand brings you to its card
      const sq = square({
        ctx, avail, money,
        view: () => {
          const d = G.sched[Math.min(s.day, DAYS) - 1] || {};
          return { w: d.w, ev: d.ev, evp: d.evp, sp: over ? null : d.sp, stands: s.stands, staff: s.staff, ad: s.ad, clean: s.clean, deal: s.deal > 0 || s.takeDeal, rep: s.rep, rival: !over && d.sp === 'rival' ? rivalTarget(s) : -1 };
        },
        pick: (i) => {
          const card = main.querySelector('.sty-shop[data-pi="' + i + '"]');
          if (!card) return;
          card.scrollIntoView({ block: 'nearest', behavior: App.reducedMotion() ? 'auto' : 'smooth' });
          card.classList.remove('flash'); void card.offsetWidth; card.classList.add('flash');
          const b = card.querySelector('button:not([disabled])');
          if (b) b.focus({ preventScroll: true });
          ctx.sfx.tap();
        },
      });

      const bar = ctx.bar([
        { key: 'cash', label: T('Cash', 'Kas'), value: money(s.cash), hl: true },
        { key: 'day', label: T('Day', 'Dag'), value: s.day + '/' + DAYS },
        { key: 'rep', label: T('Reputation', 'Naam'), value: stars(s.rep) },
      ]);
      root.appendChild(bar);
      if (rowKids.length) root.appendChild(h('div', { class: 'g-row' }, rowKids));
      const main = h('div', { class: 'sty', dataset: { fitSelf: '' } });
      const live = h('p', { class: 'sty-sr', 'aria-live': 'polite' });
      root.append(main, live);

      const spText = (d) => {
        const sp = SPECIAL[d.sp];
        if (!sp) return null;
        if (d.sp !== 'rival') return [icon(sp.icon), ' ' + sp.name];
        const t = rivalTarget(s);
        return [icon(sp.icon), ' ' + sp.name, t >= 0 ? [': ', icon(PRODUCTS[t].id), ' −35%'] : null];
      };
      const dayCard = (i, now) => {
        const d = G.sched[i - 1];
        if (!d) return null;
        const ev = d.ev && EVENTS[d.ev];
        const evText = ev && (d.ev === 'craze' ? [icon(PRODUCTS[d.evp].id), ' ' + PRODUCTS[d.evp].name + ' ×2'] : ev.text);
        const sp = spText(d);
        return h('div', { class: 'sty-day' + (now ? ' now' : ''), dataset: { w: d.w } },
          h('span', { class: 'wi', 'aria-hidden': 'true' }, icon(d.w)),
          h('div', { class: 'tx' },
            h('small', null, now ? T('Today · day ', 'Vandaag · dag ') + i : T('Day ', 'Dag ') + i),
            h('div', { class: 'w' }, WEATHER[d.w].name),
            ev ? h('div', { class: 'ev' }, icon(ev.icon), ' ' + (now ? ev.name + ': ' : ''), evText) : (now && !sp ? h('div', { class: 'ev' }, T('A normal day in town', 'Een gewone dag in de stad')) : null),
            sp ? h('div', { class: 'ev' }, sp) : null));
      };

      /** How the day went, as a receipt: every snack with its customers, then the costs and the profit. */
      function report(r) {
        const rows = r.lines.map((l) => {
          const short = l.sold < l.demand;
          return h('div', { class: 'item' },
            h('span', { class: 'em', 'aria-hidden': 'true' }, icon(PRODUCTS[l.i].id)),
            h('span', { class: 'nm' }, PRODUCTS[l.i].name + (l.rival ? T(' (rival)', ' (concurrent)') : ''),
              h('small', null, l.sold + '/' + l.demand + T(' customers', ' klanten'))),
            h('span', { class: 'sty-meter' + (short ? ' short' : ''), 'aria-hidden': 'true' }, h('i', { style: { width: Math.round(l.sold / Math.max(1, l.demand) * 100) + '%' } })),
            h('span', { class: 'amt' }, money(l.rev)));
        });
        const costs = r.cogs + r.rent + r.wages + r.ad;
        const up = r.profit >= 0, profit = (up ? '+' : '') + money(r.profit);
        const notes = [
          r.sp === 'inspect' && r.clean ? h('span', { class: 'sty-chip sty-up' }, T('The inspector was impressed.', 'De keuringsdienst was onder de indruk.')) : null,
          r.served < 0.7 ? h('span', { class: 'sty-chip sty-down' }, T('Long queues: many people left without a snack.', 'Lange rijen: veel mensen gingen weg zonder snack.')) : null,
          r.dRep ? h('span', { class: 'sty-chip ' + (r.dRep > 0 ? 'sty-up' : 'sty-down') }, (r.dRep > 0 ? '▲ ' + T('Reputation up', 'Naam omhoog') : '▼ ' + T('Reputation down', 'Naam omlaag'))) : null,
        ].filter(Boolean);
        return h('div', { class: 'sty-card sty-report sty-pop' },
          h('div', { class: 'hd' },
            h('b', null, T('Day ', 'Dag ') + r.day + ' · ', icon(r.w), ' ' + WEATHER[r.w].name, r.ev ? [' · ', icon(EVENTS[r.ev].icon), ' ' + EVENTS[r.ev].name] : null),
            h('span', { class: 'sty-chip ' + (up ? 'sty-up' : 'sty-down'), 'aria-hidden': 'true' }, profit)),
          rows,
          h('div', { class: 'ln cost' }, h('span', null, T('Ingredients, rent, wages', 'Inkoop, huur, lonen') + (r.ad ? T(', ads', ', reclame') : '')), h('span', null, money(-costs))),
          r.fine ? h('div', { class: 'ln cost' }, h('span', null, icon('clipboard'), ' ' + T('Fine from the inspector', 'Boete van de keuringsdienst')), h('span', null, money(-r.fine))) : null,
          r.fee ? h('div', { class: 'ln cost' }, h('span', null, icon('box'), ' ' + T('Supplier deal', 'Aanbieding leverancier')), h('span', null, money(-r.fee))) : null,
          h('div', { class: 'ln tot' }, h('span', null, T('Profit', 'Winst')), h('span', { class: up ? 'sty-up' : 'sty-down' }, profit)),
          notes.length ? h('div', { class: 'sty-notes' }, notes) : null);
      }

      function shop(i) {
        const p = PRODUCTS[i];
        const n = s.stands[i] || 0;
        const d = G.sched[s.day - 1];
        const cost = standCost(p, n);
        const can = s.cash >= cost && !over;
        const buy = ctx.btn((n ? T('Stand +1 · ', 'Kraam +1 · ') : T('Open · ', 'Openen · ')) + money(cost), () => {
          if (s.cash < cost || over) return;
          s.cash -= cost; s.stands[i] = n + 1;
          ctx.sfx.good(); ctx.vibrate(10);
          live.textContent = T(`New stand: ${p.name}.`, `Nieuwe kraam: ${p.name}.`);
          save(); render(); focusKey('buy' + i);
        }, n ? '' : 'primary');
        buy.disabled = !can;
        buy.dataset.k = 'buy' + i;
        const last = G.last && G.last.lines.find((l) => l.i === i);
        const rivalHere = d && d.sp === 'rival' && rivalTarget(s) === i;
        const cap = capacity(n, s.staff, k.cap * eff.cap);
        const kids = [
          h('div', { class: 'sty-head' }, h('div', { class: 'sty-em', 'aria-hidden': 'true' }, icon(p.id)),
            h('div', { class: 'tx' }, h('b', null, p.name),
              h('span', null, n ? T(`${n} ${n === 1 ? 'stand' : 'stands'} · up to ${cap} a day`, `${n} ${n === 1 ? 'kraam' : 'kramen'} · tot ${cap} per dag`)
                : T('Not open yet', 'Nog niet open'))),
            n ? h('span', { class: 'sty-count', 'aria-hidden': 'true' }, '×' + n) : null),
        ];
        if (rivalHere) kids.push(h('div', { class: 'sty-alert' }, icon('shop'), ' ' + T('A rival opened next door. Cheap keeps most customers.', 'Er zit een concurrent naast je. Goedkoop houdt de meeste klanten.')));
        if (n) {
          if (last) {
            const short = last.sold < last.demand;
            kids.push(h('div', { class: 'sty-yd' },
              h('div', { class: 'sty-meter' + (short ? ' short' : ''), role: 'img', 'aria-label': T(`Yesterday ${last.sold} of ${last.demand} customers served`, `Gisteren ${last.sold} van ${last.demand} klanten geholpen`) },
                h('i', { style: { width: Math.round(last.sold / Math.max(1, last.demand) * 100) + '%' } })),
              h('div', { class: 'sty-last' }, h('span', null, T('Yesterday ', 'Gisteren ') + last.sold + '/' + last.demand + (short ? T(' (queue!)', ' (rij!)') : '')), h('span', null, money(last.rev)))));
          }
          const seg = ctx.seg(PRICE.map((pr, j) => [j, euro(Math.round(p.price * pr[0] * 100) / 100)]), s.price[i], (v) => { s.price[i] = v; save(); ctx.sfx.tap(); if (rivalHere) render(); });
          seg.setAttribute('aria-label', T(`Price for ${p.name}: cheap, fair or pricey`, `Prijs voor ${p.name}: goedkoop, normaal of duur`));
          kids.push(seg);
        } else {
          const fact = (label, v) => h('div', null, h('small', null, label), h('b', null, euro(v)));
          kids.push(h('div', { class: 'sty-facts' }, fact(T('Sells for', 'Verkoop'), p.price), fact(T('Costs', 'Inkoop'), p.cost), fact(T('Rent a day', 'Huur per dag'), p.rent)));
        }
        kids.push(buy);
        return h('div', { class: 'sty-shop' + (n ? '' : ' locked') + (d && d.ev === 'craze' && d.evp === i ? ' craze' : '') + (rivalHere ? ' rival' : ''), dataset: { pi: String(i) }, style: { '--c': LOOK[p.id].a, '--c2': LOOK[p.id].b } }, kids);
      }

      /** Today's choice: the inspector or a supplier deal. */
      function special() {
        const d = G.sched[s.day - 1];
        if (!d || over) return null;
        if (d.sp === 'inspect') {
          const fine = FINE * totalStands(s);
          return h('div', { class: 'sty-card sty-sp' },
            h('b', null, icon('clipboard'), ' ' + T('The health inspector comes today', 'De keuringsdienst komt vandaag')),
            h('span', null, T(`Without a deep clean you pay a ${money(fine)} fine and lose reputation. Cleaning costs 20% of your customers today.`, `Zonder grote schoonmaak betaal je ${money(fine)} boete en zakt je naam. Schoonmaken kost vandaag 20% van je klanten.`)),
            ctx.toggle(T('Deep clean before opening', 'Grote schoonmaak voor opening'), !!s.clean, (v) => { s.clean = v; save(); ctx.sfx.tap(); }));
        }
        if (d.sp === 'deal') {
          const fee = dealCost(s.day);
          return h('div', { class: 'sty-card sty-sp' },
            h('b', null, icon('box'), ' ' + T('A supplier makes you an offer', 'Een leverancier doet je een aanbod')),
            h('span', null, T(`Pay ${money(fee)} today and your ingredients cost half for ${DEAL_DAYS} days.`, `Betaal vandaag ${money(fee)} en je inkoop kost ${DEAL_DAYS} dagen de helft.`)),
            ctx.toggle(T('Accept the deal · ', 'Aanbod aannemen · ') + money(fee), !!s.takeDeal, (v) => {
              if (v && s.cash < fee + (s.ad ? adPrice(s.day, eff) : 0)) { ctx.toast(T('Not enough cash', 'Niet genoeg geld')); render(); return; }
              s.takeDeal = v; save(); ctx.sfx.tap(); paintCash();
            }));
        }
        if (s.deal > 0) return h('div', { class: 'sty-card sty-sp' }, h('span', null, icon('box'), ' ' + T(`Cheap ingredients: ${s.deal} more ${s.deal === 1 ? 'day' : 'days'}`, `Goedkope inkoop: nog ${s.deal} ${s.deal === 1 ? 'dag' : 'dagen'}`)));
        return null;
      }

      function team() {
        const sc = staffCost(s.staff);
        const hire = ctx.btn(s.staff >= STAFF_MAX ? T('Full team', 'Team is vol') : T('Hire · ', 'Aannemen · ') + money(sc), () => {
          if (s.staff >= STAFF_MAX || s.cash < sc || over) return;
          s.cash -= sc; s.staff++;
          ctx.sfx.good();
          live.textContent = T('Hired someone.', 'Iemand aangenomen.');
          save(); render(); focusKey('hire');
        });
        hire.disabled = s.staff >= STAFF_MAX || s.cash < sc || over;
        hire.dataset.k = 'hire';
        const ac = adPrice(s.day, eff);
        const boost = Math.round((eff.ad - 1) * 100);
        const ad = ctx.toggle(T('Advertise today · ', 'Reclame vandaag · ') + money(ac), s.ad, (v) => {
          if (v && s.cash < ac + (s.takeDeal ? dealCost(s.day) : 0)) { ctx.toast(T('Not enough cash', 'Niet genoeg geld')); render(); return; }
          s.ad = v; save(); ctx.sfx.tap(); paintCash();
        });
        const tool = (em, title, sub, extra, ctl) => h('div', { class: 'sty-card sty-tool' },
          h('div', { class: 'sty-head' }, h('div', { class: 'sty-em', 'aria-hidden': 'true' }, icon(em)), h('div', { class: 'tx' }, h('b', null, title), h('span', null, sub))), extra, ctl);
        return h('div', { class: 'sty-team' },
          tool('chef', T('Staff: ', 'Personeel: ') + s.staff + '/' + STAFF_MAX, T(`+25% per stand each · €${WAGE} a day each`, `+25% per kraam elk · €${WAGE} per dag elk`),
            h('span', { class: 'sty-pips', 'aria-hidden': 'true' }, Array.from({ length: STAFF_MAX }, (_, j) => h('i', { class: j < s.staff ? 'on' : '' }))), hire),
          tool('megaphone', T('Advertising', 'Reclame'), T(`+${boost}% customers for one day`, `+${boost}% klanten voor één dag`), null, ad));
      }

      /** Progress to the goal: cash, or for a level its own goal. */
      function progress() {
        if (L && L.win[0] !== 'cash') {
          const [kind, v] = L.win;
          const f = kind === 'stands' ? totalStands(s) / v : kind === 'rep' ? (s.rep - 0.6) / (v - 0.6) : (s.best || 0) / v;
          return { f: Math.max(0, Math.min(1, f)), text: L.goal };
        }
        return { f: Math.max(0, Math.min(1, s.cash / goal)), text: T('Goal: ', 'Doel: ') + money(goal) + T(' by the end of day ', ' aan het eind van dag ') + DAYS };
      }
      function goalBar() {
        const pr = progress();
        return h('div', { class: 'sty-gl' },
          h('div', { class: 'sty-last' }, h('span', null, pr.text), h('span', null, Math.round(pr.f * 100) + '%')),
          h('div', { class: 'sty-goal' + (pr.f >= 1 ? ' done' : ''), role: 'img', 'aria-label': Math.round(pr.f * 100) + '%' }, h('i', { style: { width: pr.f * 100 + '%' } })));
      }
      const banner = () => C ? h('div', { class: 'sty-card sty-banner' },
        h('div', { class: 'sty-em', 'aria-hidden': 'true' }, icon(career.theme(C.season).icon)),
        h('div', { class: 'sty-head' }, h('div', { class: 'tx' },
          h('b', null, T(`Career · season ${C.season}`, `Carrière · seizoen ${C.season}`)),
          h('span', null, career.theme(C.season).name + ' · ' + T('goal ', 'doel ') + money(goal))))) : null;

      const go = h('button', { class: 'btn primary sty-go', onclick: () => openDay() });
      const pending = () => (s.ad ? adPrice(s.day, eff) : 0) + (s.takeDeal ? dealCost(s.day) : 0);
      function paintCash() {
        bar.set('cash', money(s.cash - pending()));
        bar.set('day', Math.min(s.day, DAYS) + '/' + DAYS);
        bar.set('rep', stars(s.rep));
      }
      function render() {
        paintCash();
        go.textContent = (s.day === DAYS ? T('Open for the last day', 'Open voor de laatste dag') : T('Open for day ', 'Open voor dag ') + s.day) + ' →';
        go.disabled = over;
        main.replaceChildren(...[
          banner(),
          sq.el,
          h('div', { class: 'sty-fc' }, dayCard(s.day, true), s.day + 1 <= DAYS ? dayCard(s.day + 1) : null, s.day + 2 <= DAYS ? dayCard(s.day + 2) : null),
          G.last ? report(G.last) : null,
          special(),
          h('div', { class: 'sty-h' }, T('Your stands', 'Je kramen')),
          h('div', { class: 'sty-shops' }, avail.map(shop)),
          h('div', { class: 'sty-h' }, T('Team and ads', 'Team en reclame')),
          team(),
          h('div', { class: 'sty-dock' }, goalBar(), go),
          canCareer && !isCareer ? h('div', { class: 'sty-card sty-cta' },
            h('div', { class: 'sty-head' }, h('div', { class: 'sty-em', 'aria-hidden': 'true' }, icon('trophy')),
              h('div', { class: 'tx' }, h('b', null, T('Career', 'Carrière')),
                h('span', null, T('Play season after season, earn stars for upgrades and unlock new snacks.', 'Speel seizoen na seizoen, verdien sterren voor verbeteringen en ontdek nieuwe snacks.')))),
            ctx.btn(T('Go to your career', 'Naar je carrière'), () => { ctx.setSetting('mode', 'career'); ctx.restart(); })) : null].filter(Boolean));
        sq.sync();
      }
      const focusKey = (key) => { const el = main.querySelector('[data-k="' + key + '"]'); (el && !el.disabled ? el : go).focus({ preventScroll: true }); };
      function save() {
        if (over) return;
        if (C) rec.set('career', C); else ctx.save(G);
      }

      function openDay() {
        if (over || ctx.finished) return;
        if (s.ad && s.cash < adPrice(s.day, eff)) s.ad = false;
        if (s.takeDeal && s.cash < dealCost(s.day) + (s.ad ? adPrice(s.day, eff) : 0)) s.takeDeal = false;
        const r = playDay(s, G.sched, diff, k, eff);
        r.lines.forEach((l) => { s.sold[l.i] = (s.sold[l.i] || 0) + l.sold; });
        G.last = r;
        sq.day(r);
        ctx.tutorialStep('open');
        if (r.profit >= 0) ctx.tone(520 + Math.min(r.profit, 1500) / 5, 0.1, 'triangle', 0.06); else ctx.sfx.bad();
        live.textContent = T(`Day ${r.day}: profit ${money(r.profit)}. Cash ${money(s.cash)}.`, `Dag ${r.day}: winst ${money(r.profit)}. Kas ${money(s.cash)}.`);
        if (s.cash < 0) return end(true);
        if (s.day > DAYS) return end(false);
        save(); render();
        if (!App.reducedMotion()) main.scrollIntoView({ block: 'nearest' });
        go.focus({ preventScroll: true });
      }

      function end(broke) {
        over = true;
        render();
        const score = Math.max(0, Math.round(s.cash));
        const linesSold = s.sold.filter((x) => x > 0).length;
        const stands = totalStands(s);
        const data = { lines: linesSold, bestDay: s.best, rep: s.rep, stands };
        let win, title, text;
        const prev = ctx.best(bestKey) || 0;
        ctx.setBest(bestKey, score, 'max');
        if (C) {
          const out = career.end(C, score, broke);
          rec.set('career', C);
          Object.assign(data, { career: out.season, earned: C.earned, maxed: career.maxed(C) });
          win = out.win;
          title = broke ? T('Bankrupt', 'Failliet') : win ? T(`Season ${out.season} done!`, `Seizoen ${out.season} gehaald!`) : T(`Season ${out.season} over`, `Seizoen ${out.season} voorbij`);
          text = (broke ? T(`On day ${s.day - 1} your cash went below zero.`, `Op dag ${s.day - 1} zakte je kas onder nul.`)
            : T(`You ended season ${out.season} with ${money(score)} (goal ${money(out.goal)}).`, `Je sloot seizoen ${out.season} af met ${money(score)} (doel ${money(out.goal)}).`))
            + ' ' + T(`You earned ${out.stars} ★ for upgrades.`, `Je verdiende ${out.stars} ★ voor verbeteringen.`);
        } else if (L) {
          ctx.clearSave();
          win = levelWin(L, { cash: score, broke, stands, rep: s.rep, bestDay: s.best });
          title = broke ? T('Bankrupt', 'Failliet') : win ? T('Goal reached', 'Doel gehaald') : T('Not quite', 'Net niet');
          text = broke ? T(`On day ${s.day - 1} your cash went below zero.`, `Op dag ${s.day - 1} zakte je kas onder nul.`) : L.goal + ' · ' + T('you ended with ', 'je eindigde met ') + money(score);
        } else {
          ctx.clearSave();
          win = !broke && score >= goal;
          title = broke ? T('Bankrupt', 'Failliet') : win ? (score > prev && prev ? T('New record', 'Nieuw record') : T('Snack empire!', 'Snackimperium!')) : T('Season over', 'Seizoen voorbij');
          text = broke ? T(`On day ${s.day - 1} your cash went below zero.`, `Op dag ${s.day - 1} zakte je kas onder nul.`)
            : T(`You ended the season with ${money(score)} (goal ${money(goal)}).`, `Je sloot het seizoen af met ${money(score)} (doel ${money(goal)}).`);
        }
        ctx.timeout(() => ctx.finish({
          win, score, data, title, text,
          stats: [[T('Cash', 'Kas'), money(score)], [T('Stands', 'Kramen'), stands], [T('Best day', 'Beste dag'), money(s.best)], [T('Reputation', 'Naam'), stars(s.rep)]],
          shareGrid: [G.sched.slice(0, Math.min(DAYS, 20)).map((d) => WEATHER[d.w].emoji).join(''), PRODUCTS.map((p, i) => s.stands[i] ? p.emoji + '×' + s.stands[i] : '').join(' ').trim()],
        }), 700);
      }

      ctx.keys((e) => {
        if ((e.key === 'o' || e.key === 'O') && !e.repeat && !over) { e.preventDefault(); openDay(); }
      });
      render();
      // for tests: the running season
      root.sty = { get G() { return G; }, get career() { return C; }, level: L, openDay, render };
    },
  });
})(window.App);
