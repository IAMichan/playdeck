/* The admin page (#/admin): what happens in Playdeck, for the team. Only for signed-in accounts in sk_admins; the server
   refuses everyone else (sk_admin_stats, server/README.md "Admin page"). Loaded on demand (js/shell/lazy.js) with
   css/admin.css, so it costs players nothing.
   Two sources: the anonymous usage counts the app sends (js/core/usage.js: games opened, finished, won, minutes played,
   searches, modes, hours, screens, devices) and what the server already keeps (online players, the daily challenge,
   Online, At your pace, thumbs, the gallery, Build with AI, the weekly growth table of sk_growth).
   An internal page: its texts are English and Dutch through a local helper, not T(), so they stay out of the
   translation template (tools/i18n.mjs). */
(function (App) {
  'use strict';
  const { h, icon } = App;
  const S = App.shell;
  const L = (en, nl) => (App.baseLang === 'nl' ? nl : en);
  const NS = 'http://www.w3.org/2000/svg';
  const RANGES = [[7, L('7 days', '7 dagen')], [30, L('30 days', '30 dagen')], [90, L('90 days', '90 dagen')], [365, L('A year', 'Een jaar')]];
  const cache = {}; // days → { at, data }
  let days = 30;

  /* ---------- helpers ---------- */
  const num = (n) => (n == null ? '–' : Number(n).toLocaleString(App.locale));
  const pct = (a, b) => (b ? Math.round((100 * a) / b) + '%' : '–');
  const sum = (a) => a.reduce((t, x) => t + (+x || 0), 0);
  const mapOf = (rows) => { const m = {}; (rows || []).forEach(([k, n]) => { m[k] = +n || 0; }); return m; };
  const gameName = (id) => (App.byId[id] ? App.byId[id].name : id === 'ai' ? L('Made with AI', 'Gemaakt met AI') : id);
  const catColor = (id) => { const g = App.byId[id]; return (g && App.CATS[g.cat] && App.CATS[g.cat].color) || 'var(--muted)'; };
  const hours = (mins) => (mins >= 120 ? num(Math.round(mins / 60)) + ' ' + L('h', 'u') : num(mins) + ' min');
  const shortDay = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString(App.locale, { day: 'numeric', month: 'short' });
  const MODES = { solo: L('Solo', 'Solo'), daily: L('Daily challenge', 'Dagelijkse uitdaging'), level: 'Levels', duel: 'Duel', zen: 'Zen', sandbox: 'Sandbox',
    local: L('Together on one device', 'Samen op één toestel'), nearby: L('Nearby', 'Dichtbij'), online: 'Online', async: L('At your pace', 'Op je gemak'),
    custom: L('Made by players', 'Gemaakt door spelers'), party: 'Party', race: 'Race' };
  const FORMS = { phone: L('Phone', 'Telefoon'), tablet: 'Tablet', desktop: L('Computer', 'Computer') };
  const PLATFORMS = { pwa: L('Installed app', 'Geïnstalleerde app'), browser: 'Browser' };

  function card(title, sub, body, cls) {
    return h('section', { class: 'adm-card' + (cls ? ' ' + cls : '') },
      h('header', null, h('h2', null, title), sub ? h('small', null, sub) : null), body);
  }
  function empty(text) { return h('p', { class: 'adm-empty' }, text || L('Nothing yet in this period.', 'Nog niets in deze periode.')); }

  /** Pages of a long list: draw(items of this page, index of its first item) gives the nodes of one page; below them
      ‹ 1–10 of 154 › (hidden when everything fits on one page). Returns the element, with .reset() back to page one. */
  function paged(items, size, draw) {
    let page = 0;
    const list = h('div', { class: 'adm-page-items' }), nav = h('nav', { class: 'adm-pager', 'aria-label': L('Pages', 'Pagina\'s') });
    const host = h('div', { class: 'adm-paged' }, list, nav);
    const render = () => {
      const pages = Math.max(1, Math.ceil(items.length / size));
      page = Math.max(0, Math.min(page, pages - 1));
      const from = page * size;
      list.replaceChildren(...[].concat(draw(items.slice(from, from + size), from)).filter(Boolean));
      nav.hidden = pages < 2;
      const go = (d) => () => { page += d; render(); };
      nav.replaceChildren(
        h('button', { class: 'icon-btn bordered', disabled: page === 0, 'aria-label': L('Previous page', 'Vorige pagina'), onclick: go(-1) }, '‹'),
        h('span', { 'aria-live': 'polite' }, `${num(from + 1)}–${num(Math.min(items.length, from + size))} ${L('of', 'van')} ${num(items.length)}`),
        h('button', { class: 'icon-btn bordered', disabled: page >= pages - 1, 'aria-label': L('Next page', 'Volgende pagina'), onclick: go(1) }, '›'));
    };
    host.reset = () => { page = 0; render(); };
    render();
    return host;
  }

  /** Horizontal bars: rows of { label, n, note?, color?, icon? }, longest first, numbered, in pages of opts.per (10).
      The bars keep one scale over all pages. */
  function bars(rows, opts) {
    opts = opts || {};
    rows = rows.filter((r) => r.n > 0);
    if (!rows.length) return empty(opts.empty);
    const max = Math.max(...rows.map((r) => r.n));
    return paged(rows, opts.per || 10, (page, from) => h('ol', { class: 'adm-bars', start: from + 1 }, page.map((r, i) => h('li', null,
      h('span', { class: 'adm-bl' }, h('em', null, from + i + 1), r.icon || null, h('span', { class: 'adm-bt', title: r.label }, r.label)),
      h('span', { class: 'adm-bw' }, h('i', { style: { width: Math.max(2, (100 * r.n) / max) + '%', background: r.color || 'var(--p-blue)' } })),
      h('b', null, opts.fmt ? opts.fmt(r.n) : num(r.n)),
      r.note != null ? h('small', null, r.note) : null))));
  }

  /** Columns per day for one series, with the value of each day on hover and in a hidden table for screen readers. */
  function columns(series, key, color, fmt) {
    const vals = series.map((d) => +d[key] || 0), max = Math.max(1, ...vals);
    const W = 600, H = 160, gap = series.length > 120 ? 0 : 1, bw = W / series.length;
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('class', 'adm-cols');
    svg.setAttribute('aria-hidden', 'true');
    [0.25, 0.5, 0.75].forEach((f) => {
      const l = document.createElementNS(NS, 'line');
      l.setAttribute('x1', 0); l.setAttribute('x2', W); l.setAttribute('y1', H - f * H); l.setAttribute('y2', H - f * H);
      l.setAttribute('class', 'adm-grid');
      svg.appendChild(l);
    });
    series.forEach((d, i) => {
      const v = vals[i], bh = v ? Math.max(2, (v / max) * (H - 4)) : 0;
      const r = document.createElementNS(NS, 'rect');
      r.setAttribute('x', i * bw + gap / 2); r.setAttribute('width', Math.max(0.5, bw - gap));
      r.setAttribute('y', H - bh); r.setAttribute('height', bh); r.setAttribute('rx', Math.min(3, bw / 4));
      r.setAttribute('fill', color);
      const t = document.createElementNS(NS, 'title');
      t.textContent = shortDay(d.day) + ': ' + (fmt ? fmt(v) : num(v));
      r.appendChild(t);
      svg.appendChild(r);
    });
    const ticks = series.length ? [series[0], series[Math.floor(series.length / 2)], series[series.length - 1]] : [];
    return h('div', { class: 'adm-chart' },
      h('div', { class: 'adm-max' }, fmt ? fmt(max) : num(max)), svg,
      h('div', { class: 'adm-ticks' }, ticks.map((d) => h('span', null, shortDay(d.day)))),
      h('table', { class: 'adm-sr' }, h('tbody', null, series.map((d) => h('tr', null, h('th', null, d.day), h('td', null, num(d[key])))))));
  }

  /** A sortable table in pages of size rows: cols [{ key, label, fmt?, num? }], rows of objects. Sorting goes back to
      page one. */
  function table(cols, rows, sortKey, size) {
    let key = sortKey, dir = -1;
    const sorted = rows.slice(); // sorted in place, so the pages follow
    const sort = () => sorted.sort((a, b) => {
      const x = a[key], y = b[key];
      return typeof x === 'string' || typeof y === 'string' ? dir * String(y || '').localeCompare(String(x || '')) : dir * ((+x || 0) - (+y || 0));
    });
    const head = h('thead');
    const drawHead = () => head.replaceChildren(h('tr', null, cols.map((c) => h('th', { class: c.num ? 'n' : '', 'aria-sort': c.key === key ? (dir < 0 ? 'descending' : 'ascending') : null },
      h('button', { onclick: () => { if (key === c.key) dir = -dir; else { key = c.key; dir = c.num ? -1 : 1; } sort(); drawHead(); pages.reset(); } }, c.label, c.key === key ? (dir < 0 ? ' ↓' : ' ↑') : '')))));
    sort();
    drawHead();
    const pages = paged(sorted, size || 15, (page) => h('div', { class: 'adm-scroll' }, h('table', null, head,
      h('tbody', null, page.map((r) => h('tr', null, cols.map((c) => h('td', { class: c.num ? 'n' : '' }, c.fmt ? c.fmt(r[c.key], r) : r[c.key] == null ? '–' : c.num ? num(r[c.key]) : r[c.key]))))))));
    return h('div', { class: 'adm-table' }, pages);
  }

  /* ---------- the page ---------- */
  function tiles(d, u, series) {
    const n = d.now || {};
    const t = (label, value, note, ic) => h('div', { class: 'adm-tile' }, h('span', { class: 'adm-tl' }, ic ? icon(ic) : null, label), h('b', null, value), note ? h('small', null, note) : null);
    const last = series[series.length - 1] || {};
    const devDays = sum(series.map((x) => x.devices));
    const opens = sum(series.map((x) => x.opens)), fins = sum(series.map((x) => x.finishes));
    return h('div', { class: 'adm-tiles' },
      t(L('Devices today', 'Toestellen vandaag'), num(last.devices || 0), L(`${num(Math.round(devDays / Math.max(1, series.length)))} a day on average`, `${num(Math.round(devDays / Math.max(1, series.length)))} per dag gemiddeld`), 'phone'),
      t(L('Games opened', 'Spellen geopend'), num(opens), L(`${num(last.opens || 0)} today`, `${num(last.opens || 0)} vandaag`), 'play'),
      t(L('Rounds finished', 'Potjes uitgespeeld'), num(fins), L(`${pct(sum(Object.values(mapOf(u.win))), fins)} won`, `${pct(sum(Object.values(mapOf(u.win))), fins)} gewonnen`), 'flag'),
      t(L('Time played', 'Speeltijd'), hours(sum(series.map((x) => x.mins))), L(`${num(Math.round(sum(series.map((x) => x.mins)) / Math.max(1, opens)))} min per game`, `${num(Math.round(sum(series.map((x) => x.mins)) / Math.max(1, opens)))} min per spel`), 'clock'),
      t(L('Searches', 'Zoekopdrachten'), num(sum(series.map((x) => x.searches))), L(`${num(sum(Object.values(mapOf(u.search0))))} found nothing`, `${num(sum(Object.values(mapOf(u.search0))))} vonden niets`), 'search'),
      t(L('Online players', 'Online spelers'), num(n.players), L(`${num(n.signed_in)} signed in · ${num(n.seen_7d)} this week`, `${num(n.signed_in)} ingelogd · ${num(n.seen_7d)} deze week`), 'users'),
      t(L('Active today', 'Actief vandaag'), num(n.seen_1d), L(`${num(n.seen_30d)} this month`, `${num(n.seen_30d)} deze maand`), 'flame'),
      t(L('Playing online now', 'Nu online bezig'), num(n.rooms_live), L(`${num(n.pace_active)} At your pace games running`, `${num(n.pace_active)} Op je gemak-partijen lopen`), 'wifi'),
      t(L('Gallery', 'Galerij'), num(n.creations), L(`${num(n.ai_games)} made with AI`, `${num(n.ai_games)} gemaakt met AI`), 'sparkle'),
      t(L('Build with AI today', 'Bouwen met AI vandaag'), num(n.ai_today), L(`messages by ${num(n.ai_users_today)} people`, `berichten van ${num(n.ai_users_today)} mensen`), 'bolt'),
      t(L('Groups', 'Groepen'), num(n.groups), L(`${num(n.friendships)} friendships`, `${num(n.friendships)} vriendschappen`), 'users'),
      t(L('Notifications on', 'Meldingen aan'), num(n.push_players), L(`${num(n.reminders)} with the evening reminder`, `${num(n.reminders)} met de avondherinnering`), 'bell'));
  }

  function trend(series) {
    const METRICS = [
      ['devices', L('Devices', 'Toestellen'), 'var(--p-blue)'], ['opens', L('Games opened', 'Spellen geopend'), 'var(--p-purple)'],
      ['finishes', L('Finished', 'Uitgespeeld'), 'var(--p-green)'], ['mins', L('Minutes', 'Minuten'), 'var(--p-teal)'],
      ['searches', L('Searches', 'Zoekopdrachten'), 'var(--p-orange)'], ['new_players', L('New online', 'Nieuw online'), 'var(--p-pink)'],
      ['daily', L('Daily challenge', 'Dagelijkse uitdaging'), 'var(--p-yellow)'], ['rooms', 'Online', 'var(--p-red)'],
      ['pace', L('At your pace', 'Op je gemak'), 'var(--p-navy)'], ['creations', L('Made', 'Gemaakt'), 'var(--p-wood-d)'], ['ai', 'AI', 'var(--c-logic)'],
    ];
    let metric = 'devices';
    const host = h('div');
    const draw = () => {
      const m = METRICS.find((x) => x[0] === metric);
      const total = sum(series.map((d) => d[metric]));
      host.replaceChildren(h('p', { class: 'adm-total' }, h('b', null, metric === 'mins' ? hours(total) : num(total)), ' ', L('in this period', 'in deze periode')),
        columns(series, metric, m[2], metric === 'mins' ? hours : null));
    };
    draw();
    return card(L('Per day', 'Per dag'), null, [S.seg(METRICS.map((m) => [m[0], m[1]]), metric, (v) => { metric = v; draw(); }), host], 'adm-wide');
  }

  function gamesTable(d, u) {
    const open = mapOf(u.open), fin = mapOf(u.finish), win = mapOf(u.win), mins = mapOf(u.mins), pick = mapOf(u.pick), srv = d.games || {};
    const ids = new Set([...App.games.map((g) => g.id), ...Object.keys(open), ...Object.keys(srv)]);
    const rows = [...ids].filter((id) => App.byId[id] || open[id] || (srv[id] && id !== 'ai')).map((id) => {
      const s = srv[id] || {}, up = +s.up || 0, down = +s.down || 0;
      return { id, name: gameName(id), cat: App.byId[id] ? App.catLabel(App.byId[id].cat) : '', open: open[id] || 0, finish: fin[id] || 0,
        winp: fin[id] ? Math.round((100 * (win[id] || 0)) / fin[id]) : null, mins: mins[id] || 0, per: open[id] ? Math.round((10 * (mins[id] || 0)) / open[id]) / 10 : null,
        pick: pick[id] || 0, daily: +s.daily || 0, rooms: +s.rooms || 0, pace: +s.pace || 0, votes: up + down, likep: up + down ? Math.round((100 * up) / (up + down)) : null,
        made: +s.made || 0, made_plays: +s.made_plays || 0 };
    });
    const nameCell = (v, r) => h('span', { class: 'adm-game' }, App.byId[r.id] ? S.gameIcon(App.byId[r.id]) : null, h('span', null, v));
    const unplayed = rows.filter((r) => App.byId[r.id] && !r.open);
    const active = rows.filter((r) => r.open || r.finish || r.mins || r.daily || r.rooms || r.pace || r.votes || r.made);
    return [
      card(L('Most played games', 'Meest gespeelde spellen'), L('Click a column to sort. Opened, finished, won and minutes come from the app; the rest from the server.', 'Klik op een kolom om te sorteren. Geopend, uitgespeeld, gewonnen en minuten komen uit de app; de rest van de server.'),
        table([
          { key: 'name', label: L('Game', 'Spel'), fmt: nameCell },
          { key: 'cat', label: L('Category', 'Categorie') },
          { key: 'open', label: L('Opened', 'Geopend'), num: true },
          { key: 'finish', label: L('Finished', 'Uitgespeeld'), num: true },
          { key: 'winp', label: L('Won', 'Gewonnen'), num: true, fmt: (v) => (v == null ? '–' : v + '%') },
          { key: 'mins', label: L('Minutes', 'Minuten'), num: true },
          { key: 'per', label: L('Min/game', 'Min/spel'), num: true, fmt: (v) => (v == null ? '–' : String(v).replace('.', App.baseLang === 'nl' ? ',' : '.')) },
          { key: 'pick', label: L('From search', 'Via zoeken'), num: true },
          { key: 'daily', label: L('Daily', 'Dagelijks'), num: true },
          { key: 'rooms', label: 'Online', num: true },
          { key: 'pace', label: L('At your pace', 'Op je gemak'), num: true },
          { key: 'likep', label: L('Thumbs up', 'Duim omhoog'), num: true, fmt: (v, r) => (v == null ? '–' : `${v}% (${num(r.votes)})`) },
          { key: 'made', label: L('Made', 'Gemaakt'), num: true },
        ], active, 'open', 15), 'adm-wide'),
      sum(Object.values(open)) && unplayed.length ? card(L('Not opened in this period', 'Niet geopend in deze periode'), L(`${unplayed.length} of ${App.games.length} games`, `${unplayed.length} van ${App.games.length} spellen`),
        paged(unplayed.sort((a, b) => a.name.localeCompare(b.name)), 24, (page) => h('div', { class: 'adm-chips' }, page.map((r) => h('a', { class: 'adm-chip', href: '#/' + r.id }, S.gameIcon(App.byId[r.id]), r.name)))), 'adm-wide') : null,
    ];
  }

  function categories(u) {
    const open = mapOf(u.open), per = {};
    Object.entries(open).forEach(([id, n]) => { const g = App.byId[id]; const c = g ? g.cat : 'other'; per[c] = (per[c] || 0) + n; });
    const total = sum(Object.values(per));
    return card(L('Categories', 'Categorieën'), L('Games opened per category', 'Spellen geopend per categorie'),
      bars(Object.entries(per).map(([c, n]) => ({ label: App.CATS[c] ? App.catLabel(c) : L('Other', 'Overig'), n, note: pct(n, total), color: App.CATS[c] ? App.CATS[c].color : 'var(--muted)' })).sort((a, b) => b.n - a.n)));
  }

  function topGames(u) {
    const mins = mapOf(u.mins);
    return card(L('Most time played', 'Meeste speeltijd'), null,
      bars(Object.entries(mins).map(([id, n]) => ({ label: gameName(id), n, color: catColor(id), icon: App.byId[id] ? S.gameIcon(App.byId[id]) : null })).sort((a, b) => b.n - a.n), { fmt: hours }));
  }

  function search(u) {
    const s = (u.search || []).map(([q, n]) => ({ label: q, n: +n }));
    const none = (u.search0 || []).map(([q, n]) => ({ label: q, n: +n, color: 'var(--bad)' }));
    const picks = mapOf(u.pick);
    return [
      card(L('What people search for', 'Waar mensen op zoeken'), L('Search terms once typing stops', 'Zoektermen zodra iemand stopt met typen'), bars(s, { per: 10, empty: L('No searches yet.', 'Nog geen zoekopdrachten.') })),
      card(L('Searched, found nothing', 'Gezocht, niets gevonden'), L('Ideas for new games or better names', 'Ideeën voor nieuwe spellen of betere namen'), bars(none, { per: 10, empty: L('Every search found something.', 'Elke zoekopdracht vond iets.') })),
      card(L('Opened from a search', 'Geopend via zoeken'), null,
        bars(Object.entries(picks).map(([id, n]) => ({ label: gameName(id), n, color: catColor(id), icon: App.byId[id] ? S.gameIcon(App.byId[id]) : null })).sort((a, b) => b.n - a.n))),
    ];
  }

  function when(u) {
    const hr = mapOf(u.hour), max = Math.max(1, ...Object.values(hr));
    const cells = Array.from({ length: 24 }, (_, i) => { const k = String(i).padStart(2, '0'), n = hr[k] || 0; return { k, n }; });
    return card(L('When people play', 'Wanneer mensen spelen'), L('Games opened per hour, in the player\'s own time', 'Spellen geopend per uur, in de eigen tijd van de speler'),
      h('div', { class: 'adm-hours' }, cells.map((c) => h('div', { class: 'adm-hour', title: `${c.k}:00 · ${num(c.n)}` },
        h('i', { style: { height: Math.max(c.n ? 3 : 0, (100 * c.n) / max) + '%' } }), h('span', null, +c.k % 3 ? '' : c.k)))));
  }

  function split(title, rows, labels, color) {
    const total = sum(rows.map((r) => +r[1]));
    return card(title, null, bars(rows.map(([k, n]) => ({ label: labels[k] || k, n: +n, note: pct(+n, total), color })).sort((a, b) => b.n - a.n), {}));
  }

  function screens(u) {
    const titles = Object.assign({ home: L('Play (home)', 'Spelen (home)') }, S.moreTitles || {});
    return card(L('Screens', 'Schermen'), L('Opened, apart from the games', 'Geopend, naast de spellen'),
      bars((u.screen || []).map(([k, n]) => ({ label: titles[k] || k, n: +n, color: 'var(--p-navy)' })), {}));
  }

  function gallery(d) {
    const list = d.creations || [], reported = d.reported || [];
    const link = (v, r) => h('a', { href: '#/c/' + r.code }, v);
    return [
      card(L('Gallery: most played', 'Galerij: meest gespeeld'), L('Creations by players, in this period', 'Creaties van spelers, in deze periode'),
        list.length ? table([
          { key: 'title', label: L('Title', 'Titel'), fmt: link },
          { key: 'game', label: L('Game', 'Spel'), fmt: (v) => gameName(v) },
          { key: 'author', label: L('By', 'Door') },
          { key: 'plays', label: L('Played', 'Gespeeld'), num: true },
          { key: 'finished', label: L('Finished', 'Uitgespeeld'), num: true },
          { key: 'likes', label: 'Likes', num: true },
          { key: 'stars', label: L('Stars', 'Sterren'), num: true, fmt: (v, r) => (v == null ? '–' : `${String(v).replace('.', App.baseLang === 'nl' ? ',' : '.')} (${num(r.ratings)})`) },
          { key: 'reports', label: L('Reports', 'Meldingen'), num: true },
        ], list, 'plays', 10) : empty(), 'adm-wide'),
      reported.length ? card(L('Reported, not reviewed', 'Gemeld, niet bekeken'), L('Set reviewed = true to keep one up, status = \'deleted\' to take it down (server/README.md)', 'Zet reviewed = true om er een te laten staan, status = \'deleted\' om hem weg te halen (server/README.md)'),
        h('ul', { class: 'adm-list' }, reported.map((r) => h('li', null, h('a', { href: '#/c/' + r.code }, r.title), h('small', null, `${gameName(r.game)} · ${num(r.reports)}× · ${(r.reasons || []).join(', ')}`)))), 'adm-warn') : null,
    ];
  }

  function growth(d) {
    const w = (d.growth && d.growth.weeks) || [];
    if (!w.length) return null;
    const rows = w.map((x) => Object.assign({}, x, { back: x.new_players ? Math.round((100 * x.came_back) / x.new_players) : null }));
    return card(L('Online, per week', 'Online, per week'), L('New = new online players · Back = of those, still came back 7+ days later', 'Nieuw = nieuwe online spelers · Terug = daarvan na 7+ dagen nog teruggekomen'),
      table([
        { key: 'week', label: L('Week of', 'Week van'), fmt: (v) => shortDay(String(v).slice(0, 10)) },
        { key: 'new_players', label: L('New', 'Nieuw'), num: true },
        { key: 'back', label: L('Back', 'Terug'), num: true, fmt: (v, r) => (v == null ? '–' : `${num(r.came_back)} (${v}%)`) },
        { key: 'daily_players', label: L('Daily', 'Dagelijks'), num: true },
        { key: 'new_groups', label: L('Groups', 'Groepen'), num: true },
        { key: 'group_joins', label: L('Joined', 'Lid geworden'), num: true },
        { key: 'online_rooms', label: 'Online', num: true },
        { key: 'pace_games', label: L('At your pace', 'Op je gemak'), num: true },
        { key: 'friendships', label: L('Friends', 'Vrienden'), num: true },
        { key: 'creations', label: L('Made', 'Gemaakt'), num: true },
        { key: 'creation_plays', label: L('Played', 'Gespeeld'), num: true },
        { key: 'creation_likes', label: 'Likes', num: true },
      ], rows, 'week', 12), 'adm-wide');
  }

  function render(body, d) {
    const u = d.usage || {}, series = d.series || [];
    const noUsage = !Object.keys(u).length;
    const [played, unplayed] = gamesTable(d, u);
    body.replaceChildren(...[
      h('p', { class: 'adm-at' }, L('Updated ', 'Bijgewerkt ') + new Date(d.at).toLocaleString(App.locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }),
        ' · ', L('days in UTC', 'dagen in UTC')),
      noUsage ? h('p', { class: 'adm-note' }, icon('help'), L('No usage counts yet: they come in once players use a version of the app with js/core/usage.js. The server numbers below are complete.', 'Nog geen gebruikstellingen: die komen binnen zodra spelers een versie van de app met js/core/usage.js gebruiken. De servercijfers hieronder zijn compleet.')) : null,
      tiles(d, u, series),
      h('div', { class: 'adm-grid' },
        trend(series),
        played,
        categories(u),
        topGames(u),
        split(L('How people play', 'Hoe mensen spelen'), u.mode || [], MODES, 'var(--p-purple)'),
        when(u),
        ...search(u),
        split(L('Device', 'Toestel'), u.form || [], FORMS, 'var(--p-teal)'),
        split(L('Installed or browser', 'Geïnstalleerd of browser'), u.platform || [], PLATFORMS, 'var(--p-green)'),
        split(L('Language', 'Taal'), u.lang || [], { en: 'English', nl: 'Nederlands', de: 'Deutsch' }, 'var(--p-orange)'),
        screens(u),
        ...gallery(d),
        growth(d),
        unplayed)].filter(Boolean));
  }

  function load(body, force) {
    const c = cache[days];
    if (c && !force && Date.now() - c.at < 5 * 60e3) { render(body, c.data); return; }
    body.replaceChildren(h('div', { class: 'empty loading-game', 'aria-busy': 'true' }, h('p', null, L('Loading…', 'Laden…'))));
    const want = days;
    App.online.rpc('sk_admin_stats', { p_days: days }, true).then((data) => {
      if (want !== days || !body.isConnected) return;
      cache[days] = { at: Date.now(), data };
      render(body, data);
    }, (e) => {
      if (!body.isConnected) return;
      const msg = (e && e.message) || '';
      const refused = (e && e.status === 403) || /not an admin|permission denied/i.test(msg);
      const missing = (e && e.status === 404) || /could not find the function|does not exist/i.test(msg);
      body.replaceChildren(S.placeholder({ big: true, art: 'search', color: '#3A78C9',
        title: refused ? L('No access', 'Geen toegang') : missing ? L('Not set up yet', 'Nog niet ingesteld') : L('Could not load', 'Kon niet laden'),
        text: refused ? L('This account is not an admin.', 'Dit account is geen admin.')
          : missing ? L('The server does not have the admin functions yet: run server/migrations/2026-12-admin.sql and expose sk_admin_stats.', 'De server heeft de adminfuncties nog niet: voer server/migrations/2026-12-admin.sql uit en zet sk_admin_stats open.')
            : (App.link.up() ? msg : L('You are offline.', 'Je bent offline.')),
        actions: refused ? null : [h('button', { class: 'btn sm primary', onclick: () => load(body, true) }, icon('restart'), L('Try again', 'Opnieuw'))] }));
    });
  }

  S.screens.admin = function (root) {
    const body = h('div', { class: 'adm' });
    const C = App.cloud;
    const refresh = h('button', { class: 'icon-btn bordered', 'aria-label': L('Refresh', 'Vernieuwen'), title: L('Refresh', 'Vernieuwen'), onclick: () => load(body, true) }, icon('restart'));
    S.page(root, 'Admin', L('What happens in Playdeck', 'Wat er gebeurt in Playdeck'), [
      h('div', { class: 'adm-bar' }, S.seg(RANGES, days, (v) => { days = v; load(body); })),
      body], { back: () => S.go('#/settings'), actions: refresh });
    root.querySelector('.page-wrap').classList.add('adm-page');
    if (!App.online || !App.online.configured()) {
      body.replaceChildren(S.placeholder({ big: true, art: 'search', color: '#3A78C9', title: L('No server', 'Geen server'), text: L('This copy of Playdeck has no server set up (js/config.js).', 'Deze versie van Playdeck heeft geen server ingesteld (js/config.js).') }));
      return;
    }
    if (!C.signedIn()) {
      body.replaceChildren(S.placeholder({ big: true, art: 'search', color: '#3A78C9', title: L('Sign in first', 'Log eerst in'), text: L('The admin page is only for admin accounts.', 'De adminpagina is alleen voor admin-accounts.'),
        actions: [h('button', { class: 'btn sm primary', onclick: () => C.signIn() }, L('Sign in', 'Inloggen'))] }));
      return;
    }
    load(body);
  };
})(window.App);
