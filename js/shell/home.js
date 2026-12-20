/* Home screen (the Play tab): today (daily path and week tasks), continue playing, a suggestion from what you played, search and
   the games by category. Playing with others (the modes and the party games) is the Together tab (js/shell/nav.js). Everything comes from the registry and progress: not a single game name is hardcoded here. */
(function (App) {
  'use strict';
  const { h, icon } = App;
  const S = App.shell;
  const T = App.T;
  // every visit starts at 'All': a category kept from last time hid most of the home screen without saying so
  let filter = 'all';
  let query = '';
  let preloaded = false;

  /* The 'Best' line on a card comes from the game itself (bestLabel). A game that isn't loaded yet
     (js/core/loader.js) shows the line it had the last time it was loaded on this device. Kept per player and
     language, outside "playdeck:" so it isn't synced: records change only while the game itself runs. */
  const BEST = 'playdeck-cache:best';
  let bestCache = null, bestDirty = false;
  function bestLabel(g, profileId) {
    if (!bestCache) { try { bestCache = JSON.parse(localStorage.getItem(BEST)) || {}; } catch (e) { bestCache = {}; } }
    const k = (profileId || App.profile.active().id) + ':' + App.lang + ':' + g.id;
    if (!App.loaded(g)) return bestCache[k] || null;
    const best = g.bestLabel ? safe(() => g.bestLabel(App.records(g.id))) : null;
    if ((bestCache[k] || null) !== best) {
      if (best == null) delete bestCache[k]; else bestCache[k] = best;
      if (!bestDirty) { bestDirty = true; setTimeout(() => { bestDirty = false; try { localStorage.setItem(BEST, JSON.stringify(bestCache)); } catch (e) {} }, 500); }
    }
    return best;
  }

  function card(g, i, meta, favSet, profileId) {
    const fav = favSet ? favSet.has(g.id) : S.favs.has(g.id);
    const best = bestLabel(g, profileId);
    const m = meta[g.id];
    const favBtn = h('button', { class: 'fav' + (fav ? ' on' : ''), 'aria-label': fav ? T('Remove from favourites', 'Verwijder uit favorieten') : T('Add to favourites', 'Voeg toe aan favorieten'),
      onclick: (e) => { e.stopPropagation(); S.favs.toggle(g.id); S.render(); } }, icon(fav ? 'starFill' : 'star'));
    const lt = App.levels.has(g) ? App.levels.totals(g) : null;
    // The footer strip holds the record (levels, best or how often), or that the game is still unplayed,
    // with what players think on the right. Words a screen reader needs sit in .gk-sr; the eye gets an icon.
    const sr = (t) => h('span', { class: 'gk-sr' }, t);
    const stat = (ic, ...kids) => h('span', { class: 'gk-stat' }, ic, ...kids);
    const rec = lt && lt.passed ? [stat(icon('flag'), sr('Level '), h('b', null, lt.endless ? lt.passed : lt.passed + '/' + lt.count)),
        stat(icon('starFill', 'gk-star'), h('b', null, lt.stars), sr(T(' stars', ' sterren')))]
      : best ? [stat(icon('trophy'), sr(T('Best ', 'Beste ')), h('b', null, best))]
      : m && m.plays ? [stat(icon('play'), h('b', { 'aria-hidden': 'true' }, m.plays + '×'), sr(m.plays + ' ' + T(m.plays === 1 ? 'play' : 'plays', 'keer gespeeld')))]
      : [h('span', { class: 'gk-none' }, T('Not played', 'Niet gespeeld'))];
    const bar = lt && lt.passed && !lt.endless && lt.count
      ? h('i', { class: 'gk-bar' + (lt.passed >= lt.count ? ' full' : ''), style: { width: Math.min(100, Math.round(lt.passed / lt.count * 100)) + '%' } }) : null;
    // The card itself is no button: the favourite button may not sit inside another control.
    // The game name is the button; its ::after stretches over the whole card (css/app.css .card-link).
    return h('div', { class: 'card gk' },
      h('div', { class: 'gk-main' },
        h('div', { class: 'gk-top' }, S.gameIcon(g), badge(g, meta), favBtn),
        h('h3', null, h('button', { class: 'card-link', dataset: { warm: g.id }, onclick: () => S.go('#/' + g.id) }, g.name)),
        h('p', null, g.desc)),
      h('div', { class: 'gk-foot' }, bar, rec, S.gameVoteMini ? S.gameVoteMini(g) : null)); // what players think (js/shell/votes.js)
  }
  /** A game's badge. 'New' only shows until this player has played the game: after that it is no news to them
      (other badges, such as a pack's or a built game's, always show). */
  const badge = (g, meta) => {
    if (!g.badge) return null;
    const m = g.badge === T('New', 'Nieuw') ? (meta || S.meta.all())[g.id] : null;
    return m && m.plays ? null : h('span', { class: 'badge' }, g.badge);
  };
  /** Filter values ('all', 'favs', category keys) stay internal; this is the displayed text. */
  const chipLabel = (c) => (c === 'all' ? T('All', 'Alles') : c === 'favs' ? T('Favourites', 'Favorieten') : c === 'party' ? T('Party', 'Feest') : c === 'liked' ? T('Most liked', 'Meest geliefd') : App.catLabel(c));
  /** Games enough players voted on (js/shell/votes.js), the most liked first: the 'Most liked' chip. */
  const voted = (g) => (App.votes ? App.votes.totals(g.id) : null);
  const likedGames = (games) => games.filter(voted).sort((a, b) => voted(b).pct - voted(a).pct || voted(b).n - voted(a).n);
  /** Party games: for a group of three or more, on one device or on everyone's phone. Games made only for a group
      (surprise: false) first, newest first, so a crowd finds them straight away. From the metadata alone: no game
      file has to load. */
  const isParty = (g) => !!((g.players && g.players.max >= 3) || g.multiplayer);
  const partyGames = (games) => games.filter(isParty).sort((a, b) =>
    (a.surprise === false ? 0 : 1) - (b.surprise === false ? 0 : 1) || String(b.added || '').localeCompare(String(a.added || '')));
  const PARTY_COLOR = 'var(--accent)';
  const catTag = S.catTag;
  function safe(fn) { try { return fn(); } catch (e) { return null; } }

  /* Search. A game is found by its name, by its name in the other language (aka, from tools/meta.mjs), by the
     other names people know it by (its tags: "30 seconds" finds Explain It), and by its description and category.
     Case, accents, spaces and punctuation don't matter ("tictactoe", "4 op een rij", "30sec"), every word you type
     has to match somewhere, a small typo is forgiven ("sudok", "schaak" for "schaken"), and the best match comes
     first, so Enter opens what you meant. */
  const fold = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const words = (s) => (s ? s.split(' ') : []);
  function searchKey(g) {
    if (g._sqLang !== App.lang || !g._sq) {
      const name = fold(g.name), alt = fold((g.aka || '') + ' ' + (g.tags || '')), rest = fold(g.desc + ' ' + g.cat + ' ' + App.catLabel(g.cat));
      g._sqLang = App.lang;
      g._sq = { name, alt, rest, nameC: name.replace(/ /g, ''), altC: alt.replace(/ /g, ''),
        nameW: words(name), altW: words(alt), restW: words(rest), all: name + ' ' + alt + ' ' + rest };
    }
    return g._sq;
  }
  /** Edit distance of a and b, or max + 1 as soon as it is clear it is more than max (a swap of two letters is one edit). */
  function near(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let pp = null, p = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const c = [i];
      let low = i;
      for (let j = 1; j <= b.length; j++) {
        let v = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (pp && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, pp[j - 2] + 1);
        c[j] = v;
        if (v < low) low = v;
      }
      if (low > max) return max + 1;
      pp = p; p = c;
    }
    return p[b.length];
  }
  /** How well one typed word fits a list of words: whole word, start of a word, inside a word, or with a typo. */
  function wordFit(t, list, whole, start) {
    let best = 0;
    for (const w of list) {
      if (w === t) return whole;
      if (w.startsWith(t)) best = Math.max(best, start);
    }
    return best;
  }
  function typoFit(t, list) {
    if (t.length < 4 || /\d/.test(t)) return 0;
    const max = t.length >= 7 ? 2 : 1;
    for (const w of list) {
      if (w.length < 3) continue;
      if (near(t, w, max) <= max || (w.length > t.length && near(t, w.slice(0, t.length), max) <= max)) return 1;
    }
    return 0;
  }
  /** 0: not a match. Higher is better. */
  function score(g, q, tokens) {
    const k = searchKey(g), qc = q.replace(/ /g, '');
    if (k.name === q || k.nameC === qc) return 1000;
    if (k.name.startsWith(q) || k.nameC.startsWith(qc)) return 900;
    if ((' ' + k.name).includes(' ' + q)) return 800;
    if ((' ' + k.alt + ' ').includes(' ' + q + ' ')) return 700;
    if ((' ' + k.alt).includes(' ' + q) || (qc.length >= 3 && k.altC.includes(qc))) return 600;
    if (qc.length >= 3 && k.nameC.includes(qc)) return 550;
    let sum = 0;
    for (const t of tokens) {
      // one or two letters only count at the start of a word: "a" should not find every game
      let s = Math.max(wordFit(t, k.nameW, 70, 60), wordFit(t, k.altW, 45, 40), wordFit(t, k.restW, 25, 20));
      if (!s && t.length >= 3 && k.all.includes(t)) s = 12;
      if (!s) s = typoFit(t, k.nameW) ? 30 : typoFit(t, k.altW) ? 18 : typoFit(t, k.restW) ? 8 : 0;
      if (!s) return 0;
      sum += s;
    }
    return sum;
  }
  /** The games for what was typed, best first; with the same score, the order they came in. */
  function searchGames(list, raw) {
    const q = fold(raw);
    if (!q) return list;
    const tokens = words(q);
    const hits = [];
    list.forEach((g, i) => { const s = score(g, q, tokens); if (s) hits.push([s, i, g]); });
    return hits.sort((a, b) => b[0] - a[0] || a[1] - b[1]).map((x) => x[2]);
  }
  S.searchGames = searchGames;

  function matches(g, favSet) {
    if (filter === 'favs' && !favSet.has(g.id)) return false;
    if (filter === 'party' && !isParty(g)) return false;
    if (filter === 'liked' && !voted(g)) return false;
    if (App.CATS[filter] && g.cat !== filter) return false;
    return true;
  }

  /** 'You might like this too': the pick and how it learns are in js/shell/suggest.js. */
  function suggestCard(pick, meta) {
    const g = pick.game;
    // the game's own illustration only when its file is already in: the home screen loads no game files for it
    const art = h('div', { class: 'f-art', style: { '--f-c': `var(--c-${g.cat})` } }, (App.loaded(g) && typeof g.preview === 'function' && safe(g.preview)) || S.gameIcon(g));
    return h('button', { class: 'feature suggest', dataset: { warm: g.id }, onclick: () => { S.suggest.opened(g.id); S.go('#/' + g.id); } },
      h('div', { class: 'f-body' },
        h('small', { class: 'f-kicker' }, pick.because ? T('You might like this too', 'Misschien vind je deze ook leuk') : T('Try this one', 'Probeer deze eens')),
        h('div', { class: 'f-tags' },
          catTag(g.cat),
          badge(g, meta)),
        h('h3', null, g.name),
        h('p', null, g.desc),
        pick.because ? h('small', { class: 'f-why' }, T(`Because you played ${pick.because.name}`, `Omdat je ${pick.because.name} speelde`)) : null,
        h('div', { class: 'f-cta' }, h('span', { class: 'btn primary' }, T('Play now', 'Speel nu'), icon('arrowR')))),
      art);
  }

  /** A game as an illustrated tile with its name, for the shelves. */
  const tile = (g, sub, meta) => h('button', { class: 'tile', dataset: { warm: g.id }, onclick: () => S.go('#/' + g.id) },
    S.gameIcon(g), h('b', null, g.name), sub ? h('small', null, sub) : null,
    badge(g, meta));
  /** Heading of a home section, with an optional link or button on the right. */
  const head = (title, side) => h('div', { class: 'section-h' }, h('h2', null, title), side || null);
  const more = (label, onclick) => h('button', { class: 'linkish more', onclick }, label, icon('arrowR'));

  /** Today: the daily puzzles as a path (done, next, still to come), one button for the next one (or, with all
      three played, how the day went and when new puzzles come), and this week's tasks. */
  function todayCard() {
    const PR = App.progress;
    const daily = PR.dailyGames(), streak = PR.currentStreak();
    const results = daily.map((g) => PR.dailyResult(g.id));
    const nextI = results.findIndex((r) => !r);
    const next = nextI >= 0 ? daily[nextI] : null;
    const wins = results.filter((r) => r && r.win).length;
    const w = PR.weekState();
    const quest = w.quests.find((q) => !q.done);
    const step = (g, i) => {
      const r = results[i];
      // named by its visible text (WCAG 2.5.3, label in name): "Now", the name and the category or result
      const mark = r ? h('i', r.win ? { class: 'td-mark', role: 'img', 'aria-label': T('Solved:', 'Opgelost:') } : { class: 'td-mark', 'aria-hidden': 'true' }, icon(r.win ? 'check' : 'x'))
        : null;
      return h('li', { class: 'td-step' + (r ? ' done' + (r.win ? ' win' : ' lose') : '') + (i === nextI ? ' next' : '') },
        h('button', { onclick: () => S.go('#/daily/' + g.id) },
          i === nextI ? h('i', { class: 'td-now' }, T('Now', 'Nu')) : h('i', { class: 'td-num', 'aria-hidden': 'true' }, i + 1),
          h('span', { class: 'td-ic' }, S.gameIcon(g), mark),
          h('b', null, g.name),
          h('small', null, r ? (r.win ? PR.formatScore(g, r.score) : T('Not this time', 'Niet gelukt')) : App.catLabel(g.cat))));
    };
    let go;
    if (next) {
      go = h('button', { class: 'btn lg block td-go', dataset: { warm: next.id }, onclick: () => S.go('#/daily/' + next.id) }, icon('play'), T(`Play ${next.name} · ${nextI + 1} of ${daily.length}`, `Speel ${next.name} · ${nextI + 1} van ${daily.length}`));
    } else {
      const midnight = new Date(); midnight.setHours(24, 0, 0, 0);
      const left = Math.max(1, Math.round((midnight - Date.now()) / 60000));
      const perfect = wins === daily.length;
      go = h('button', { class: 'td-go td-done' + (perfect ? ' perfect' : ''), onclick: () => S.go('#/daily') },
        h('span', { class: 'td-score', 'aria-hidden': 'true' }, h('b', null, wins), h('small', null, '/' + daily.length)),
        h('span', { class: 'td-dtxt' },
          h('b', null, perfect ? T('Perfect day!', 'Perfecte dag!') : wins ? T(`${wins} of ${daily.length} solved`, `${wins} van ${daily.length} gehaald`) : T('Done for today', 'Klaar voor vandaag')),
          h('small', null, T(`New puzzles in ${Math.floor(left / 60)} h ${left % 60} min`, 'Nieuwe puzzels over ' + Math.floor(left / 60) + ' u ' + (left % 60) + ' min'))),
        h('span', { class: 'td-dcta' }, T('Results', 'Uitslag'), icon('arrowR')));
    }
    return h('section', { class: 'today' + (next ? '' : ' all-done'), 'aria-labelledby': 'today-h' },
      h('div', { class: 'td-head' },
        h('div', null, h('h2', { id: 'today-h' }, T('Today', 'Vandaag')), h('p', null, T('Challenge #', 'Uitdaging #') + App.dayNumber() + T(' · the same puzzles for everyone', ' · iedereen dezelfde puzzels'))),
        h('span', { class: 'td-streak' + (streak ? ' on' : ''), title: T('Daily streak', 'Dagelijkse reeks') }, S.art('flame'), h('b', null, streak), h('small', null, streak === 1 ? T('day', 'dag') : T('days', 'dagen')),
          shieldBadge())),
      h('ol', { class: 'td-path' }, daily.map(step)),
      go,
      h('button', { class: 'td-week ps-week' + (w.allDone ? ' done' : ''), onclick: () => S.go('#/daily') },
        S.art('star', 'td-wart'),
        h('span', { class: 'td-wtxt' },
          h('b', null, T('Week ', 'Week ') + w.number),
          h('small', null, quest ? quest.label : T('All three done. New tasks on Monday!', 'Alle drie voltooid. Maandag nieuwe taken!')),
          quest ? h('span', { class: 'td-wbar', 'aria-hidden': 'true' }, h('i', { style: { width: Math.round((quest.count / quest.n) * 100) + '%' } })) : null),
        quest ? h('span', { class: 'td-wcount' }, quest.count + '/' + quest.n) : null,
        h('span', { class: 'ps-dots', 'aria-hidden': 'true' }, w.quests.map((q) => h('i', { class: q.done ? 'win' : '' })))));
  }

  /** Streak shields (js/core/progress.js) next to the streak: each saves the streak on a missed day. */
  function shieldBadge() {
    const n = App.progress.shieldsLeft();
    if (!n) return null;
    const label = n === 1 ? T('1 streak shield', '1 reeksschild') : T(`${n} streak shields`, `${n} reeksschilden`);
    return h('span', { class: 'td-shield', title: label }, icon('shield'), h('b', null, n), h('span', { class: 'xp-sr' }, label));
  }

  /** Who is playing, with level and XP: opens the profile. */
  function meChip() {
    const p = App.profile.active(), PR = App.progress;
    const lv = PR.levelInfo(PR.stats().xp);
    const avatar = App.profile.avatar(p, 34);
    App.profile.framed(avatar); // a frame from the sticker book (js/core/profile.js)
    avatar.setAttribute('aria-hidden', 'true');
    // named by its visible text (WCAG 2.5.3, label in name), "Your profile" as its description
    return h('button', { class: 'me-chip', onclick: () => S.go('#/profile'), title: T('Your profile', 'Je profiel') },
      avatar,
      h('span', { class: 'me-txt' }, h('b', null, p.name), h('small', null, T('Level ', 'Niveau ') + lv.level + ' · ' + lv.title)),
      h('span', { class: 'progress', 'aria-hidden': 'true' }, h('i', { style: { width: Math.round(lv.pct * 100) + '%' } })));
  }

  /** One shelf per category (favourites first): sideways on phones, a wrapping grid on wide screens.
      Scales with the number of games without the home screen growing into one endless list. */
  function shelves(games, favs, pick, meta) {
    const rows = [];
    const fav = games.filter((g) => favs.includes(g.id));
    if (fav.length) rows.push(['favs', T('Favourites', 'Favorieten'), 'var(--hi)', fav]);
    const order = shelfOrder(games);
    Object.keys(App.CATS).forEach((c) => { const list = games.filter((g) => g.cat === c).sort((a, b) => order[a.id] - order[b.id]); if (list.length) rows.push([c, App.catLabel(c), App.CATS[c].color, list]); });
    return h('div', { class: 'shelves' }, rows.map(([key, label, color, list]) => {
      const row = h('div', { class: 'shelf-row' }, list.slice(0, SHELF_MAX).map((g) => tile(g, null, meta)));
      return h('section', { class: 'shelf', 'aria-label': label },
        h('div', { class: 'shelf-h' }, h('h3', null, h('i', { class: 'sw', style: { background: color } }), label),
          h('div', { class: 'shelf-side' }, scrollButtons(row), more(T(`All ${list.length}`, `Alle ${list.length}`), () => pick(key)))),
        row);
    }));
  }
  /** The order of the games on the category shelves. A shelf shows only its first SHELF_MAX games, so in the fixed
      registry order the same twelve always showed and the rest never came up. Now the order changes every day
      (seeded with the date and the player, so it is the same all day and differs per player). Weighted shuffle:
      key = r^(1/w), the highest keys first, where w grows with
      - how well the game fits what you play: your taste from js/shell/suggest.js (plays, favourites, thumbs up,
        and what players like you liked), from half as often for a game unlike yours to three times for the best fit;
        a thumbs down puts a game far back;
      - not played yet: twice as often, so the shelves show you something new and not only more of the same;
      - played in the last week (already under 'Continue playing'): steps back.
      Worked out once per day and session: a round played today does not reshuffle the shelves, so back from a
      game the tile you tapped still stands where it stood. Only once more when the taste comes in (suggest.js loads
      while idle, right after the start). */
  let shelfMemo = null;
  function shelfOrder(games, other) {
    const day = other || App.today(), who = App.profile.active().id, taste = !!(S.suggest && S.suggest.affinity);
    if (!other && shelfMemo && shelfMemo.day === day && shelfMemo.who === who && shelfMemo.n === games.length && shelfMemo.taste === taste) return shelfMemo.order;
    const meta = S.meta.all(), rng = App.makeRng(App.hash('shelves:' + day + ':' + who));
    const fit = taste ? safe(() => S.suggest.affinity(games, meta)) : null;
    const week = Date.now() - 7 * 864e5;
    const keyed = games.map((g) => {
      const m = meta[g.id], a = fit ? fit[g.id] || 0 : null;
      let w = !m || !m.plays ? 2 : (m.last || 0) > week ? 0.35 : 1;
      if (a != null) w *= a < 0 ? 0.1 : 0.5 + 2.5 * a;
      return [g.id, Math.pow(rng.next() || 1e-9, 1 / w)];
    }).sort((a, b) => b[1] - a[1]);
    const order = {};
    keyed.forEach(([id], i) => (order[id] = i));
    if (!other) shelfMemo = { day, who, n: games.length, taste, order };
    return order;
  }
  /** For the tests: the shelf order for a given day (YYYY-MM-DD), worked out afresh; without a day today's. */
  S.shelfOrder = (day) => shelfOrder(App.games, day);
  /** How many can play: players on one device, or phones for a game where everyone uses their own. */
  const partySub = (g) => {
    const p = g.players || g.multiplayer;
    if (!p) return null;
    const n = p.min === p.max ? String(p.min) : `${p.min}–${p.max}`;
    return g.players ? T(`${n} players`, `${n} spelers`) : T(`${n} phones`, `${n} telefoons`);
  };
  /** Party games as one shelf on Together, under 'On one device': a group looking for a game sees them there.
      'All N' opens Play with the Party filter on. */
  S.partyShelf = function () {
    const list = partyGames(App.games);
    if (!list.length) return null;
    const row = h('div', { class: 'shelf-row' }, list.slice(0, SHELF_MAX).map((g) => tile(g, partySub(g))));
    return h('section', { class: 'shelf party-shelf', 'aria-labelledby': 'party-h' },
      h('div', { class: 'section-h' }, h('h2', { id: 'party-h' }, T('Party games', 'Feestspellen')),
        h('div', { class: 'shelf-side' }, scrollButtons(row), more(T(`All ${list.length}`, `Alle ${list.length}`), () => S.showCategory('party')))),
      row);
  };
  /** How a group of n plays this game: 'device' (passed around one device), 'own' (everyone their own phone),
      'turns' (a solo game with a score, everyone in turn with the same puzzle: #/party/<id>, js/shell/party.js) or
      null (not for n players). From the metadata alone, like the party shelf. */
  const fitsCount = (g, n) => {
    const p = g.players, mp = g.multiplayer;
    if (p && p.max >= 2 && n >= p.min && n <= p.max && !(mp && mp.devicesOnly)) return 'device';
    if (mp && n >= mp.min && n <= mp.max) return 'own';
    if (!p && !mp && g.score && g.duel !== false && g.party !== false) return 'turns'; // as game night (party.js turnsOk)
    return null;
  };
  const HOW_ORDER = { device: 0, own: 1, turns: 2 };
  /** 'How many of you?': pick the number of players and see every game for exactly that group, without planning
      a whole game night. The choice is remembered for the next visit. */
  const COUNTS = [2, 3, 4, 5, 6, 7, 8];
  const COUNT_MAX = 12;
  S.countGames = (n) => App.games.map((g) => [g, fitsCount(g, n)]).filter(([, how]) => how)
    .sort((a, b) => HOW_ORDER[a[1]] - HOW_ORDER[b[1]]).map(([g, how]) => ({ game: g, how }));
  S.countShelf = function () {
    let n = App.store.get('together:count', 2);
    if (!COUNTS.includes(n)) n = 2;
    const label = (how) => (how === 'device' ? T('One device', 'Eén toestel') : how === 'own' ? T('Own phones', 'Eigen telefoons') : T('Take turns', 'Om de beurt'));
    // all games, only the ones you play at the same time, or only the ones you play in turn
    let kind = 'all';
    const kindOk = (how) => kind === 'all' || (kind === 'turns' ? how === 'turns' : how !== 'turns');
    const countTile = (g, how) => (how === 'turns'
      ? h('button', { class: 'tile', dataset: { warm: g.id }, onclick: () => S.go('#/party/' + g.id) }, S.gameIcon(g), h('b', null, g.name), h('small', null, label(how)))
      : tile(g, label(how)));
    const note = h('p', { class: 'tp-sub count-note', 'aria-live': 'polite' });
    const grid = h('div', { class: 'count-grid' });
    const foot = h('div', { class: 'count-foot' });
    let open = false; // every game, or the first rows only so the ways to play below stay in reach
    const draw = () => {
      const list = S.countGames(n).filter((r) => kindOk(r.how));
      note.textContent = list.length === 1 ? T(`1 game for ${n} players`, `1 spel voor ${n} spelers`) : T(`${list.length} games for ${n} players`, `${list.length} spellen voor ${n} spelers`);
      grid.replaceChildren(...(open ? list : list.slice(0, COUNT_MAX)).map(({ game, how }) => countTile(game, how)));
      foot.replaceChildren(...(list.length > COUNT_MAX ? [h('button', { class: 'btn sm', 'aria-expanded': String(open), onclick: () => { open = !open; draw(); } },
        open ? T('Show fewer', 'Toon minder') : T(`Show all ${list.length}`, `Toon alle ${list.length}`))] : []));
    };
    const seg = S.seg(COUNTS.map((c) => [c, String(c)]), n, (v) => { n = v; open = false; App.store.set('together:count', v); draw(); });
    seg.classList.add('count-seg');
    seg.setAttribute('aria-label', T('Number of players', 'Aantal spelers'));
    const kinds = S.seg([['all', T('All', 'Alles')], ['same', T('At the same time', 'Tegelijk')], ['turns', T('Take turns', 'Om de beurt')]], kind, (v) => { kind = v; open = false; draw(); });
    kinds.classList.add('count-kinds');
    kinds.setAttribute('aria-label', T('How you play', 'Hoe je speelt'));
    draw();
    return h('section', { class: 'tp-sec count-sec', 'aria-labelledby': 'count-h' },
      h('div', { class: 'section-h' }, h('div', null, h('h2', { id: 'count-h' }, T('How many players?', 'Met hoeveel spelers?')), note)),
      h('div', { class: 'count-bar' }, seg, kinds), grid, foot);
  };
  /** Play with one category picked (from another screen): the filter is set before Play draws. */
  S.showCategory = function (c) {
    filter = c;
    query = '';
    pendingScroll = true;
    S.go('#/');
  };
  let pendingScroll = false;
  /** What waits for you: your move in a game at your pace, a tournament in progress. On Play and on Together. */
  S.waitingAlerts = function () {
    const turns = S.turns ? S.turns.count() : 0;
    return [
      turns ? h('button', { class: 'turn-alert', onclick: () => S.go('#/turns') }, S.art('bell', 'mt-art', '#F2C641'),
        h('div', null, h('b', null, T('Your move', 'Jij bent aan zet')), h('small', null, turns === 1 ? T('In 1 game at your pace', 'In 1 potje Op je gemak') : T(`In ${turns} games at your pace`, 'In ' + turns + ' potjes Op je gemak'))), icon('arrowR', 'chev')) : null,
      S.tournamentAlert ? S.tournamentAlert() : null,
    ];
  };
  /** At most this many games per shelf; 'All N' opens the full list for the category. */
  const SHELF_MAX = 12;
  /** Back and forward buttons for a sideways row, shown only for a mouse (css: .shelf-nav); touch just flicks. */
  function scrollButtons(row) {
    const go = (dir) => row.scrollBy({ left: dir * Math.max(200, row.clientWidth * 0.8), behavior: App.reducedMotion() ? 'auto' : 'smooth' });
    const prev = h('button', { 'aria-label': T('Scroll back', 'Terug scrollen'), onclick: () => go(-1) }, icon('back'));
    const next = h('button', { 'aria-label': T('Scroll on', 'Verder scrollen'), onclick: () => go(1) }, icon('back'));
    // writes only on a change: a write between two shelves' reads forces a layout per shelf
    const set = (b, v) => { if (b.disabled !== v) b.disabled = v; };
    let raf = 0;
    const sync = () => { raf = 0; const l = row.scrollLeft, w = row.clientWidth, sw = row.scrollWidth; set(prev, l < 4); set(next, l + w > sw - 4); };
    const syncRaf = () => { if (!raf) raf = requestAnimationFrame(sync); };
    prev.disabled = true; // every row starts at the left
    row.addEventListener('scroll', syncRaf, { passive: true });
    // off screen a row is not laid out (css/toy.css content-visibility)
    row.addEventListener('contentvisibilityautostatechange', (e) => { if (!e.skipped) syncRaf(); });
    // fires once on observe(); the buttons change in the next frame, not inside the observer (a "ResizeObserver loop")
    if (window.ResizeObserver) new ResizeObserver(syncRaf).observe(row);
    else syncRaf();
    return h('span', { class: 'shelf-nav', onpointerenter: sync }, prev, next);
  }

  /** 'Surprise me': a random game you can play alone, games you rarely play more often, never the one you just played.
      The round earns a bonus (js/shell/view.js, js/core/progress.js). Math.random is fine here: it picks a game,
      not game content. */
  /** The game 'Surprise me' would open now: never a game that needs other players, never the game you are
      in or played last, and games you played less often have a better chance. */
  S.surprisePick = function () {
    const meta = S.meta.all();
    const last = Object.keys(meta).sort((a, b) => (meta[b].last || 0) - (meta[a].last || 0))[0];
    const cur = S.current && S.current() ? S.current().game.id : null;
    let pool = App.games.filter((g) => g.surprise !== false && g.id !== last && g.id !== cur);
    if (!pool.length) pool = App.games.filter((g) => g.surprise !== false);
    const w = pool.map((g) => 1 / (1 + ((meta[g.id] && meta[g.id].plays) || 0)));
    let r = Math.random() * w.reduce((a, b) => a + b, 0), i = 0;
    while (i < pool.length - 1 && (r -= w[i]) > 0) i++;
    return pool[i].id;
  };
  S.surprise = function (id) {
    id = id || S.surprisePick();
    S.pendingSurprise = id;
    S.go('#/' + id);
  };
  /** 'Surprise me' on the home screen: a little slot machine runs through game tiles, slows down and lands on the
      pick, then opens it. The game file loads meanwhile. A tap or Escape skips it; reduced motion skips it entirely. */
  let rolling = false;
  S.surpriseRoll = surpriseRoll; // also after a round (js/shell/results.js) and on the surprise banner (js/shell/view.js)
  function surpriseRoll() {
    const id = S.surprisePick();
    if (rolling) return;
    if (App.reducedMotion()) { S.surprise(id); return; }
    rolling = true;
    if (App.lazy) App.preloadGames([id]);
    const pool = App.games.filter((g) => g.surprise !== false && g.id !== id).sort(() => Math.random() - 0.5).slice(0, 11).concat(App.byId[id]);
    // only the landing is read out: the names flashing by stay hidden from screen readers
    const slot = h('span', { class: 'roll-slot', 'aria-hidden': 'true' });
    const name = h('b', { class: 'roll-name', 'aria-hidden': 'true' });
    const say = h('small', null, T('Surprise me', 'Verras me'));
    const card = h('div', { class: 'roll-card', role: 'status' }, say, slot, name);
    const ov = h('div', { class: 'roll-ov', onclick: () => done(0) }, card);
    let i = 0, timer = 0;
    const show = (g) => { slot.replaceChildren(S.gameIcon(g)); name.textContent = g.name; slot.style.setProperty('--c', `var(--c-${g.cat})`); };
    const done = (wait) => {
      clearTimeout(timer);
      removeEventListener('keydown', key);
      timer = setTimeout(() => { ov.remove(); rolling = false; S.surprise(id); }, wait);
    };
    const key = (e) => { if (e.key === 'Escape') done(0); };
    // the gaps grow like a wheel running out: fast at first, then a few slow clicks before the stop
    const tick = () => {
      show(pool[i]);
      App.sfx.tap();
      if (++i < pool.length) { timer = setTimeout(tick, 40 + i * i); return; }
      card.classList.add('landed');
      say.textContent = T('Here we go!', 'Daar gaan we!');
      name.removeAttribute('aria-hidden');
      App.sfx.good();
      App.vibrate([8, 30, 8]);
      done(650);
    };
    addEventListener('keydown', key);
    document.body.appendChild(ov);
    tick();
  }

  S.renderHome = function () {
    const games = App.games, meta = S.meta.all(), favs = S.favs.all(), favSet = new Set(favs);
    const profileId = App.profile.active().id;
    const counts = { all: games.length, favs: favs.length, party: 0, liked: 0 };
    for (const g of games) {
      counts[g.cat] = (counts[g.cat] || 0) + 1;
      if (isParty(g)) counts.party++;
      if (voted(g)) counts.liked++;
    }
    const cats = ['all', ...(favs.length ? ['favs'] : []), ...(counts.party ? ['party'] : []), ...(counts.liked >= 3 ? ['liked'] : []), ...Object.keys(App.CATS).filter((c) => counts[c])];
    if (!cats.includes(filter)) filter = 'all';

    // Browsing: shelves per category. Searching or a category picked: the card grid with favourites and records.
    // Shelves and cards are created lazily and cached for this render, so typing and switching categories stay instant.
    const gridEl = h('div', { class: 'grid' });
    gridEl.addEventListener('click', (e) => { // a game opened from a search (js/core/usage.js)
      const l = query.trim() && e.target.closest && e.target.closest('.card-link[data-warm]');
      if (l) App.usage.pick(l.dataset.warm);
    });
    const shelfHost = h('div', { class: 'shelves-host' });
    const cardCache = new Map();
    let shelfBuilt = false;
    let firstMatchId = null;
    // while searching: how many games match, read out by screen readers as you type
    const countEl = h('p', { class: 'search-count', 'aria-live': 'polite' });
    const extras = [];
    const extra = (node) => (node && extras.push(node), node);
    const showExtras = !query && filter === 'all';
    let extrasHidden = !showExtras;
    const chipBtns = new Map();
    const surpriseBtn = h('button', { class: 'btn sm surprise', onclick: surpriseRoll, title: T(`A random game, +${App.progress.SURPRISE_XP} XP bonus`, `Een willekeurig spel, +${App.progress.SURPRISE_XP} XP bonus`) }, S.art('dice', 'sb-art'), T('Surprise me', 'Verras me'));
    const sectionH = h('div', { class: 'section-h' + (filter === 'all' ? '' : ' filtered-h') });
    function syncSectionH() {
      sectionH.classList.toggle('filtered-h', filter !== 'all');
      const titleNode = filter === 'all'
        ? h('h2', null, T('All games', 'Alle spellen'))
        : h('div', { class: 'filtered-title' },
          h('button', { class: 'btn sm back-all', onclick: () => S.homeReset() }, icon('back'), T('All games', 'Alle spellen')),
          h('h2', null, chipLabel(filter)));
      sectionH.replaceChildren(titleNode, surpriseBtn);
    }
    syncSectionH();

    const setFilter = (c) => {
      const prev = filter;
      filter = c;
      // Opened directly into a category (S.showCategory): extras weren't built yet, so redraw once when returning to All
      if (c === 'all' && !showExtras && !query.trim()) {
        S.render();
        window.scrollTo({ top: 0 });
        return;
      }
      if (prev !== c) {
        const oldBtn = chipBtns.get(prev), newBtn = chipBtns.get(c);
        if (oldBtn) oldBtn.classList.remove('active');
        if (newBtn) newBtn.classList.add('active');
        syncSectionH();
      }
      const hide = !!query.trim() || filter !== 'all';
      if (hide !== extrasHidden) { extrasHidden = hide; extras.forEach((el) => (el.hidden = hide)); }
      fill();
      if (c === 'all') { window.scrollTo({ top: 0 }); return; }
      // the category title with its back button at the top, the games right under it
      sectionH.scrollIntoView({ block: 'start' });
      // the picked chip in view: on a phone it can sit far to the right in the row
      const on = chipBtns.get(c);
      if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' });
    };
    /** Back to the full home screen (no category, no search). True when there was something to undo. */
    S.homeReset = () => {
      if (filter === 'all' && !query) return false;
      query = '';
      input.value = '';
      searchEl.classList.remove('has-q');
      setFilter('all');
      return true;
    };

    /* The cards rise in one after another only when a category opens. While you type they stay put: a card that was
       already there stays in place, one that comes in just appears, so the grid doesn't flash on every letter. */
    let shownFilter = null, shownIds = '';
    const getCard = (g, i, rise) => {
      let el = cardCache.get(g.id);
      if (!el) { el = card(g, i, meta, favSet, profileId); cardCache.set(g.id, el); }
      el.classList.toggle('still', !rise);
      el.style.animationDelay = rise ? Math.min(i * 18, 300) + 'ms' : '';
      return el;
    };
    const fill = () => {
      const q = query.trim();
      const browsing = !q && filter === 'all';
      if (browsing && !shelfBuilt) {
        shelfBuilt = true;
        shelfHost.appendChild(shelves(games, favs, setFilter, meta));
      }
      shelfHost.hidden = !browsing;
      gridEl.hidden = browsing;
      countEl.hidden = !q;
      if (browsing) { countEl.textContent = ''; firstMatchId = null; shownFilter = null; shownIds = ''; return; }
      const src = filter === 'party' ? partyGames(games) : filter === 'liked' ? likedGames(games) : games;
      const list = searchGames(src.filter((g) => matches(g, favSet)), q);
      const n = list.length;
      firstMatchId = n ? list[0].id : null;
      countEl.textContent = !q ? '' : n === 1 ? T(`1 game for "${q}"`, `1 spel voor "${q}"`) : T(`${n} games for "${q}"`, `${n} spellen voor "${q}"`);
      const rise = filter !== shownFilter && !q;
      shownFilter = filter;
      const ids = n ? list.map((g) => g.id).join(' ') : '-' + !!q;
      if (ids === shownIds && !rise) return; // the same games in the same order: nothing to redraw
      shownIds = ids;
      if (n) {
        gridEl.replaceChildren(...list.map((g, i) => getCard(g, i, rise)));
      } else {
        // nothing found: a way on right there, not only advice
        const none = S.placeholder({ big: true, art: 'search', color: '#3A78C9', title: T('No games found', 'Geen spellen gevonden'), text: T('Try another word, or look in another category.', 'Probeer een ander woord, of kijk in een andere categorie.'),
          actions: [q ? h('button', { class: 'btn sm', onclick: () => setQuery('') }, icon('x'), T('Clear search', 'Zoekopdracht wissen')) : null,
            h('button', { class: 'btn sm primary', onclick: surpriseRoll }, S.art('dice', 'sb-art'), T('Surprise me', 'Verras me'))] });
        gridEl.replaceChildren(none);
      }
    };

    const chips = h('div', { class: 'chips' }, cats.map((c) => {
      const b = h('button', { class: 'chip' + (filter === c ? ' active' : ''), style: App.CATS[c] ? { '--c': App.CATS[c].color } : null, onclick: () => { App.vibrate(6); setFilter(c); } },
        App.CATS[c] ? h('span', { class: 'sw', style: { background: App.CATS[c].color } }) : c === 'party' ? h('span', { class: 'sw', style: { background: PARTY_COLOR } }) : c === 'liked' ? icon('thumbUp', 'chip-ic') : null, chipLabel(c), h('span', { class: 'n' }, counts[c] || 0));
      chipBtns.set(c, b);
      return b;
    }));

    const recent = games.filter((g) => meta[g.id] && meta[g.id].last).sort((a, b) => meta[b.id].last - meta[a.id].last).slice(0, 10);
    const suggestion = S.suggest ? S.suggest.pick(games, meta) : null;
    // the games you played last open instantly: load them while the browser has nothing else to do
    if (App.lazy && !preloaded) { preloaded = true; App.preloadGames(recent.slice(0, 6).map((g) => g.id)); }
    const hr = new Date().getHours();
    const greet = hr < 6 ? T('Good night', 'Goedenacht') : hr < 12 ? T('Good morning', 'Goedemorgen') : hr < 18 ? T('Good afternoon', 'Goedemiddag') : T('Good evening', 'Goedenavond');
    const input = h('input', { type: 'search', placeholder: T(`Search ${games.length} games…`, `Zoek in ${games.length} spellen…`), value: query, 'aria-label': T('Search for a game', 'Zoek een spel'), enterkeyhint: 'search',
      oninput: () => applyQuery(true),
      // Escape clears what you typed (and keeps you in the field); Enter launches the top match when searching
      onkeydown: (e) => {
        if (e.key === 'Enter' && query.trim() && firstMatchId) { e.preventDefault(); App.usage.pick(firstMatchId); S.go('#/' + firstMatchId); return; }
        if (e.key !== 'Escape') return;
        e.preventDefault();
        if (input.value) setQuery(''); else input.blur();
      } });
    // our own clear button: Safari on iPhone shows none, and the browser's own one ignores the toy style
    const clearBtn = h('button', { class: 'search-clear', type: 'button', 'aria-label': T('Clear search', 'Zoekopdracht wissen'), onclick: () => setQuery('') }, icon('x'));
    const searchEl = h('div', { class: 'search' + (query ? ' has-q' : '') }, icon('search'), input, clearBtn, h('kbd', null, '/'));
    function applyQuery(scroll) {
      query = input.value;
      searchEl.classList.toggle('has-q', !!query);
      const hide = !!query.trim() || filter !== 'all';
      const enteredSearch = !extrasHidden && hide;
      if (hide !== extrasHidden) { extrasHidden = hide; extras.forEach((el) => (el.hidden = hide)); }
      fill();
      App.usage.search(query, firstMatchId ? 1 : 0); // js/core/usage.js
      if (scroll && enteredSearch && matchMedia('(max-width: 720px)').matches) requestAnimationFrame(() => searchEl.scrollIntoView({ block: 'start' }));
    }
    function setQuery(v) { input.value = v; applyQuery(false); input.focus({ preventScroll: true }); }
    fill();
    // a category opened from another screen (S.showCategory): its title at the top once Play is drawn
    if (pendingScroll) { pendingScroll = false; requestAnimationFrame(() => { const top = document.querySelector('.home .filtered-h'); if (top) top.scrollIntoView({ block: 'start' }); }); }

    return h('main', { class: 'home' }, h('div', { class: 'wrap' },
      h('section', { class: 'hero' },
        App.link.up() ? null : h('div', { class: 'pill' }, h('span', { class: 'dot-live' }), T('Offline, everything still works', 'Offline, alles werkt gewoon')),
        h('div', { class: 'hero-row' },
          h('h1', null, greet + '.', h('br'), h('span', null, T('What shall we play?', 'Wat spelen we?'))),
          meChip())),
      showExtras ? extra(h('div', { class: 'home-top' },
        todayCard(),
        h('div', { class: 'home-side' },
          S.eventCard ? S.eventCard() : null, // weekly event (js/shell/event.js)
          S.stickerCard ? S.stickerCard() : null, // sticker book (js/shell/stickers.js, loaded while idle)
          S.lotwCard ? S.lotwCard() : null, // level of the week from the gallery (js/shell/votes.js)
          S.makerCard ? S.makerCard() : null, // your creations were played (js/shell/grow.js)
          S.waitingAlerts(),
          recent.length ? (() => { const row = h('div', { class: 'shelf-row' }, recent.map((g) => tile(g, bestLabel(g, profileId), meta))); return h('section', { class: 'recent-box' }, head(T('Continue playing', 'Verder spelen'), scrollButtons(row)), row); })() : null,
          suggestion ? suggestCard(suggestion, meta) : null))) : null, // you might like this too
      (() => { const my = showExtras && S.myGames && S.myGames.homeSection(); return my ? extra(my) : null; })(), // made with AI (js/shell/make.js)
      showExtras && S.packs ? extra(S.packs.homeSection()) : null,
      // a category picked: its name as the title, with the way back to every game right beside it
      sectionH,
      searchEl,
      chips,
      countEl,
      shelfHost,
      gridEl,
      h('footer', { class: 'foot home-foot' },
        h('div', { class: 'foot-brand' },
          S.brandMark(),
          h('div', null,
            h('b', null, 'Playdeck'),
            h('small', null, T('A whole box of games, right in your browser.', 'Een hele doos spellen, gewoon in je browser.')))),
        h('ul', { class: 'foot-facts', 'aria-label': T('About this app', 'Over deze app') },
          h('li', { style: { '--dot': 'var(--p-yellow)' } }, T(`${games.length} games`, `${games.length} spellen`)),
          h('li', { style: { '--dot': 'var(--p-blue)' } }, T('No account', 'Geen account')),
          h('li', { style: { '--dot': 'var(--p-pink)' } }, T('No ads', 'Geen advertenties')),
          h('li', { style: { '--dot': 'var(--p-green)' } }, T('Works offline', 'Werkt offline'))),
        h('nav', { class: 'foot-links', 'aria-label': T('More', 'Meer') },
          h('button', { class: 'btn sm', onclick: () => S.go('#/welcome') }, T('About Playdeck', 'Over Playdeck')),
          h('button', { class: 'btn sm', onclick: S.openSettings }, icon('settings'), T('Settings', 'Instellingen'))))));
  };
})(window.App);
