/* Welcome page: the first page for new visitors and search engines (#welcome in index.html).
   The content is plain HTML in index.html, in English (tools/seo.mjs fills in the games at build time);
   this file makes it interactive with the app's building blocks, switches it to Dutch and handles going to the app.
   - <html data-view="welcome|app"> decides what is visible; the inline script in index.html picks one on load.
   - #/welcome opens it again; "Play now" and every game go to the app. */
(function (App) {
  'use strict';
  const { h, icon, store } = App;
  const T = App.T;
  const S = App.shell;
  const el = document.getElementById('welcome');
  const html = document.documentElement;

  /* ---------- language: English in the HTML, Dutch from this table (same setting as the app) ---------- */
  const NL = {
    skip: 'Naar de inhoud', nav: 'Hoofdmenu', 'nav.games': 'Spellen', 'nav.play': 'Zo speel je',
    lang: 'English', 'lang.label': 'EN, English', source: 'Broncode op GitHub', theme: 'Thema', 'theme.toggle': 'Thema wisselen', play: 'Speel nu',
    'hero.pill': 'Open source. Voeg je eigen spel toe',
    'hero.title': '<span class="lp-n"><span data-count>28</span> gratis spellen.</span><br>Eén app.<br><span>Ook zonder internet.</span>',
    'hero.text': 'Puzzels, woordspellen, arcade, bord- en kaartspellen. Speel alleen, samen op één toestel, met iemand naast je zonder internet of online tegen vrienden. Direct in je browser, zonder downloaden.',
    'hero.play': 'Speel nu, gratis', 'hero.build': 'Bouw mee', 'hero.art': 'Uitgelichte spellen',
    'fact.account': 'Geen account nodig', 'fact.ads': 'Geen advertenties', 'fact.offline': 'Werkt offline',
    'mode.solo': 'Niveaus, records, levels met sterren en tientallen prestaties', daily: 'Dagelijkse uitdaging',
    'mode.daily': 'Elke dag dezelfde puzzels voor iedereen, met een reeks', 'mode.duel': 'Daag iemand uit met een link of QR-code, met exact dezelfde puzzel',
    party: 'Spelavond', 'mode.party': '2 tot 8 spelers op één toestel, met rondes en een podium', nearby: 'Dichtbij',
    'mode.nearby': 'Twee toestellen via een QR-code, ook zonder internet', 'mode.online': 'Vrienden toevoegen, live potjes en ranglijsten',
    groups: 'Groepen', 'mode.groups': 'Jullie eigen weekranglijst met familie, een klas of vrienden',
    make: 'Maken', 'mode.make': 'Je eigen puzzels, levels en spellen, gespeeld door anderen in de galerij',
    'for.party': 'Spelavond met één telefoon', 'for.party.href': 'nl/voor/spelavond/', 'for.class': 'Playdeck in de klas', 'for.class.href': 'nl/voor/klas/',
    'games.title': 'Alle spellen', 'games.more': '<span data-count>28</span> en er komen er meer bij', 'games.filter': 'Filter op categorie',
    'games.guide': 'Uitleg en tips bij elk spel', 'games.all': 'Bekijk alle spellen met uitleg', 'games.href': 'nl/spellen/', 'games.lang': 'nl',
    'add.title': 'Jouw spel hier?', 'add.text': 'Playdeck is open source. Voeg je eigen spel toe met één bestand.',
    'oss.tag': 'MIT-licentie · voor iedereen', 'oss.title': 'Van iedereen, voor iedereen. Bouw mee.',
    'oss.text': 'Alle code van Playdeck staat openbaar op GitHub. Je mag hem lezen, aanpassen, zelf hosten en verbeteren. Nieuwe spellen, levels, verbeteringen en bugfixes zijn welkom.',
    'oss.code': 'Bekijk de code', term: "Terminal met de commando's om een spel toe te voegen",
    'term.1': '# 1. Haal de code op en start lokaal', 'term.2': '# 2. Maak je eigen spel', 'term.3': '# 3. Controleer en klaar',
    'term.ok': 'ok · <span data-count>28</span> spellen',
    'steps.title': 'Een spel toevoegen in drie stappen',
    'steps.1': 'Maak het spel aan', 'steps.1t': 'Eén commando maakt <code>js/games/&lt;id&gt;.js</code> en zet het in de lijst.',
    'steps.2': 'Bouw het in <code>mount(root, ctx)</code>', 'steps.2t': 'Gewone JavaScript, zonder framework of build-stap. <code>ctx</code> geeft je knoppen, timers, canvas, geluid en seeded toeval.',
    'steps.3': 'Open een pull request', 'steps.3t': 'Na de merge staat je spel live, voor iedereen.',
    'free.title': 'Dit krijgt je spel automatisch', 'free.home': 'Plek op het startscherm', 'free.xp': 'XP, niveaus en records',
    'free.ach': 'Prestaties', 'free.duel': 'Duels via link of QR', 'free.lb': 'Ranglijsten', 'free.theme': 'Licht en donker',
    'join.title': 'Doe mee', 'join.game': 'Voeg een spel toe', 'join.gamet': 'Lees de handleiding en het spelcontract',
    'join.idea': 'Deel een idee', 'join.ideat': 'Geen programmeur? Stel een spel of level voor',
    'join.bug': 'Meld een bug', 'join.bugt': 'Iets klopt niet? Laat het weten',
    'join.host': 'Host het zelf', 'join.hostt': 'Een statische site, geen server nodig',
    'faq.title': 'Goed om te weten',
    'faq.1q': 'Wat kost Playdeck?', 'faq.1a': 'Niets. Playdeck is gratis, zonder advertenties en zonder aankopen in de app.',
    'faq.2q': 'Hoe installeer ik het als app?', 'faq.2a': 'Open Playdeck in je browser. Op iPhone en iPad kies je Delen en dan Zet op beginscherm. Op Android en in Chrome of Edge op de computer kies je Installeren in het menu.',
    'faq.3q': 'Werkt het echt zonder internet?', 'faq.3a': 'Ja. Na het eerste bezoek staan alle spellen op je toestel. Alleen Online en Vrienden hebben internet nodig. Dichtbij werkt via hetzelfde wifi-netwerk of de hotspot van een telefoon, ook zonder internet.',
    'faq.4q': 'Wat gebeurt er met mijn gegevens?', 'faq.4a': 'Zonder account staan je voortgang en profielen alleen op je eigen toestel. Log je in met een Infaris-account, dan wordt je voortgang ook in de cloud bewaard en tussen je apparaten gesynchroniseerd. Die cloudgegevens verwijder je zelf onder Instellingen. Er zijn geen trackers. Om de ervaring te verbeteren telt de app wel anoniem welke spellen gespeeld worden en waarop gezocht wordt: alleen totalen, nooit wie je bent, en niets als je browser vraagt om niet gevolgd te worden. Speel je Online zonder in te loggen, dan wordt een anoniem account aangemaakt, zonder e-mail of wachtwoord.',
    'faq.5q': 'Mag ik de code gebruiken voor mijn eigen project?', 'faq.5a': 'Ja. Playdeck valt onder de MIT-licentie: je mag de code gebruiken, aanpassen en verspreiden, zolang de licentietekst erbij blijft.',
    'final.aria': 'Begin met spelen', 'final.title': 'Klaar voor een potje?', 'final.text': '<span data-count>28</span> spellen, direct in je browser',
    foot: 'Open source onder de <a href="https://github.com/IAMichan/playdeck/blob/main/LICENSE" rel="noopener">MIT-licentie</a>',
    'foot.contrib': 'Bijdragen', 'foot.sec': 'Beveiliging', 'foot.app': 'Naar de app',
    'foot.games': 'Alle spellen', 'foot.other': 'All games in English', 'foot.otherHref': 'games/', 'foot.otherLang': 'en',
  };
  // title and description: the build writes the number of games into the English title (tools/seo.mjs)
  const count = (/\d+/.exec(document.title) || [])[0];
  NL.title = count ? `Playdeck: ${count} gratis spellen, online en offline` : 'Playdeck: gratis spellen, online en offline';
  NL.desc = `Speel ${count || 'tientallen'} gratis spellen in je browser: Moorddoku, Sudoku, Patience, Vier op een rij en meer. Werkt offline. Geen account, geen advertenties, open source.`;
  if (el && App.lang === 'nl') {
    // static, trusted strings from the table above
    el.querySelectorAll('[data-i18n]').forEach((n) => { const v = NL[n.dataset.i18n]; if (v != null) n.innerHTML = v; });
    el.querySelectorAll('[data-i18n-attr]').forEach((n) => n.dataset.i18nAttr.split(';').forEach((pair) => {
      const [attr, key] = pair.split(':');
      if (NL[key] != null) n.setAttribute(attr, NL[key]);
    }));
    document.title = NL.title;
    const desc = document.querySelector('meta[name="description"]');
    if (desc) desc.setAttribute('content', NL.desc);
  }
  html.dataset.i18nReady = ''; // shows the welcome page again (hidden by css/welcome.css until it's Dutch)
  const TITLE = document.title;
  let built = false;

  S.welcome = {
    _ready: true,
    active: () => html.dataset.view === 'welcome',
    show() {
      build();
      html.dataset.view = 'welcome';
      document.title = TITLE;
      window.scrollTo(0, 0);
      if (S.tabbar) S.tabbar.update();
    },
    /** To the app; from then on the home screen skips the welcome page. */
    hide() {
      if (!S.welcome.active()) return;
      html.dataset.view = 'app';
      store.set('welcome', true);
      window.scrollTo(0, 0);
      if (S.tabbar) S.tabbar.update();
    },
  };
  if (!el) return;

  /* ---------- built with the app's building blocks ---------- */
  const ALL = 'all'; // internal filter value, like in the app
  let filter = ALL;
  const grid = el.querySelector('#wc-games');
  const chips = el.querySelector('#wc-cats');

  // every game links to its static page (tools/pages.mjs) for search engines and new tabs; a plain click opens it in the app
  const pageHref = (id) => (App.lang === 'nl' ? 'nl/spellen/' : 'games/') + id + '/';
  // the same card as in the app (css/toy.css .card.gk) and as rendered on the server (tools/seo.mjs cardHtml)
  const card = (g) => h('a', { class: 'card gk', href: pageHref(g.id), dataset: { game: g.id, cat: g.cat } },
    h('div', { class: 'gk-main' }, h('div', { class: 'gk-top' }, S.gameIcon(g)), h('h3', null, g.name), h('p', null, g.desc)),
    h('div', { class: 'gk-foot' }, h('span', { class: 'lp-cat', style: { '--c': App.CATS[g.cat].color } }, App.catLabel(g.cat))));

  function renderChips() {
    const counts = { [ALL]: App.games.length };
    App.games.forEach((g) => { counts[g.cat] = (counts[g.cat] || 0) + 1; });
    const cats = [ALL, ...Object.keys(App.CATS).filter((c) => counts[c])];
    chips.replaceChildren(...cats.map((c) => h('button', {
      class: 'chip' + (filter === c ? ' active' : ''), type: 'button', 'aria-pressed': String(filter === c),
      onclick: () => { filter = c; renderChips(); renderGames(); },
    }, App.CATS[c] ? h('span', { class: 'sw', style: { background: App.CATS[c].color } }) : null, c === ALL ? T('All', 'Alles') : App.catLabel(c), h('span', { class: 'n' }, counts[c]))));
  }
  function renderGames() {
    grid.replaceChildren(...App.games.filter((g) => filter === ALL || g.cat === filter).map(card));
  }
  const paintTheme = () => el.querySelector('#wc-theme').replaceChildren(icon(S.theme.current() === 'dark' ? 'sun' : 'moon'));

  function build() {
    if (built) return;
    built = true;
    el.querySelectorAll('[data-art]').forEach((n) => n.replaceChildren(...S.art(n.dataset.art).childNodes));
    el.querySelectorAll('[data-count]').forEach((n) => { n.textContent = App.games.length; });
    // the hero tiles come from tools/seo.mjs in English: give them the names in the active language
    el.querySelectorAll('.lp-tile-link[data-game]').forEach((a) => {
      const g = App.byId[a.dataset.game];
      if (g) { a.title = g.name; a.setAttribute('aria-label', T(`Play ${g.name}`, `Speel ${g.name}`)); a.setAttribute('href', pageHref(g.id)); }
    });
    renderChips();
    renderGames();
    paintTheme();
  }

  /* ---------- interaction ---------- */
  el.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]');
    // "Share an idea" and "Report a bug": the form on Hosting (the GitHub link stays for when it is not configured)
    if (a && a.dataset.feedback && S.feedbackOn()) {
      e.preventDefault();
      S.openFeedback(a.dataset.feedback);
      return;
    }
    if (a && a.hasAttribute('data-play')) {
      e.preventDefault();
      S.welcome.hide();
      S.go('#/');
      return;
    }
    // a game card or tile: play it in the app; a new tab or window (Ctrl/Cmd/Shift, middle click) gets its static page
    if (a && a.dataset.game && App.byId[a.dataset.game] && !(e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button)) {
      e.preventDefault();
      S.welcome.hide();
      S.go('#/' + a.dataset.game);
      return;
    }
    // anchors within the page: scroll without the router (which listens to the hash)
    const href = a && a.getAttribute('href');
    if (href && /^#wc-/.test(href)) {
      e.preventDefault();
      const t = document.getElementById(href.slice(1));
      if (t) { t.scrollIntoView({ behavior: App.reducedMotion() ? 'auto' : 'smooth' }); if (href === '#wc-content') t.focus({ preventScroll: true }); }
    }
  });
  el.querySelector('#wc-theme').addEventListener('click', () => { S.theme.toggle(); paintTheme(); S.render(); });
  const langBtn = el.querySelector('#wc-lang');
  langBtn.textContent = App.lang === 'nl' ? 'EN' : 'NL';
  langBtn.addEventListener('click', () => {
    // come back to the welcome page after the reload (by then the app has stored data, so it would otherwise open the home screen)
    history.replaceState(null, '', '#/welcome');
    App.setLang(App.lang === 'nl' ? 'en' : 'nl');
  });

  App.ready.then(() => { if (S.welcome.active()) build(); });
})(window.App);
