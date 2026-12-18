/* Growing together: the moments that turn one round into people who keep playing with each other.
   - S.groupPrompt(o): after a game night, a tournament, a duel or a Nearby game, "make a group with these players",
     with a big QR code so everyone at the table joins on their own phone right away (S.groupInvite).
   - S.askName(): before you make or join a group with the default name "Player", pick the name the group sees.
   - S.pushRow(topic, title, text): news from groups (someone passed you, the winner of the week, the others did
     today's daily challenge) or about your creations, on or off per topic (server: sk_push_prefs, sk_push_pref; sent
     by server/functions/turn-push).
   - S.makerCard(): on the home screen, how often your creations in the gallery were played and liked since you last
     looked, so making something has an audience you can see.
   Nothing here is needed to play. Without a server it all stays hidden; an older server without sk_push_prefs hides
   the notification switches. Loaded while idle after the start (js/core/loader.js) with css/grow.css; code elsewhere
   checks that S.groupPrompt, S.groupInvite, S.askName, S.pushRow and S.makerCard are there. */
(function (App) {
  'use strict';
  const { h, icon } = App;
  const T = App.T;
  const S = App.shell;
  const P = App.profile;
  const DAY = 864e5;
  const configured = () => !!(App.online && App.online.configured());
  const offline = () => App.toast(T("You're offline. Try again once you're connected.", 'Je bent offline. Probeer het opnieuw zodra je verbinding hebt.'));
  const failed = () => App.toast(T('That did not work. Try again in a moment.', 'Dat lukte niet. Probeer het zo nog eens.'));
  /** The server does not have this function (an older server). */
  const missing = (e) => !!e && (e.status === 404 || /could not find the function|does not exist/i.test(e.message || ''));

  /* ---------- a name before others see you ---------- */
  const DEFAULT_NAMES = ['Player', 'Speler'];
  /** Resolves true once the active player has a name of their own (asks for one if not), false when cancelled. */
  S.askName = function () {
    const p = P.active();
    if (!DEFAULT_NAMES.includes(p.name)) return Promise.resolve(true);
    return new Promise((resolve) => {
      let done = false, avatar = p.avatar;
      const name = h('input', { class: 'input', id: 'gw-name', maxlength: 20, autocomplete: 'nickname', enterkeyhint: 'done', placeholder: T('e.g. Sam', 'bijv. Sam') });
      const err = h('p', { class: 'gr-err', role: 'alert' });
      const avs = h('div', { class: 'gw-avs', role: 'radiogroup', 'aria-label': T('Avatar', 'Avatar') }, P.AVATARS.slice(0, 12).map((a) =>
        h('button', { type: 'button', class: 'gw-av' + (a === avatar ? ' on' : ''), role: 'radio', 'aria-checked': String(a === avatar), 'aria-label': a, onclick: (ev) => {
          avatar = a;
          avs.querySelectorAll('.gw-av').forEach((b) => { const on = b === ev.currentTarget; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
        } }, a)));
      App.modal((close) => {
        const save = (ev) => {
          ev.preventDefault();
          const n = name.value.trim();
          if (!n || DEFAULT_NAMES.includes(n)) { err.textContent = T('Type the name the others know you by.', 'Typ de naam waaronder de anderen je kennen.'); name.focus(); return; }
          P.update(p.id, { name: n.slice(0, 20), avatar });
          done = true;
          close();
          resolve(true);
        };
        return [
          h('h2', null, T('What do the others call you?', 'Hoe noemen de anderen je?')),
          h('p', { class: 'sub' }, T('Your name and avatar are all the group sees of you.', 'Je naam en avatar zijn het enige wat de groep van je ziet.')),
          h('form', { class: 'pf-form', novalidate: true, onsubmit: save },
            h('label', { class: 'login-label', for: 'gw-name' }, T('Name', 'Naam')), name, avs, err,
            h('div', { class: 'actions' }, h('button', { type: 'submit', class: 'btn primary' }, T('Continue', 'Verder')))),
        ];
      }, { onClose: () => { if (!done) resolve(false); } });
      setTimeout(() => name.focus(), 80);
    });
  };

  /* ---------- the invite: a QR code for the people at the table, or a link for the others ---------- */
  const inviteText = (g) => T(`Join our group "${g.name}" on Playdeck! Code: `, `Doe mee met onze groep "${g.name}" in Playdeck! Code: `) + g.code;
  /** opts.fresh: just made ("Group created!"); opts.open: open the group's page first and show the invite on top of
      it (going to another page closes every dialog, js/shell/view.js S.unmount). */
  S.groupInvite = function (g, opts) {
    opts = opts || {};
    const page = '#/group/' + g.id;
    if (opts.open && App.nav.hash() !== page) {
      // main.js routes on the same event first, so the group's page is there when this runs
      window.addEventListener('hashchange', () => S.groupInvite(g, Object.assign({}, opts, { open: false })), { once: true });
      S.openGroup(g.id);
      return;
    }
    const url = App.online.groups.link(g.code);
    // the code stays on screen while everyone scans it; let go when the dialog closes or another page opens
    let awake = App.qr.keepAwake ? App.qr.keepAwake() : null;
    const release = () => { window.removeEventListener('hashchange', release); if (awake) { awake(); awake = null; } };
    window.addEventListener('hashchange', release);
    const onPage = App.nav.hash() === page;
    App.modal((close) => [
      S.groupArt(g, 'ico-art'),
      h('h2', null, opts.fresh ? T('Group created!', 'Groep gemaakt!') : T(`Invite to "${g.name}"`, `Uitnodigen voor "${g.name}"`)),
      h('p', { class: 'sub' }, T('Everyone scans this code with the camera of their own phone and is in. Not here? Send them the link.', 'Iedereen scant deze code met de camera van zijn eigen telefoon en doet mee. Niet hier? Stuur de link.')),
      h('div', { class: 'qr-box big', html: App.qr.svg(url, 4) || '' }),
      h('div', { class: 'gw-code' }, h('small', null, T('Or type the code', 'Of typ de code')), h('b', { class: 'fc' }, g.code)),
      h('div', { class: 'actions' },
        onPage ? h('button', { class: 'btn', onclick: close }, T('Done', 'Klaar'))
          : h('button', { class: 'btn', onclick: () => { close(); S.openGroup(g.id); } }, T('Open the group', 'Open de groep')),
        h('button', { class: 'btn primary', onclick: () => App.share({ text: inviteText(g), url }) }, icon('share'), T('Share the link', 'Deel de link'))),
    ], { onClose: release });
  };

  /* ---------- "make a group with these players", right after playing together ----------
     o = { source: 'party' | 'tournament' | 'duel' | 'nearby', names: [...], group: 'name for the new group' }
     "Not now" hides it for that kind of moment for two weeks; making a group hides it for a day. */
  const quietKey = (source) => 'grow:quiet:' + source;
  S.groupPrompt = function (o) {
    o = o || {};
    if (!configured() || !App.online.groups) return null;
    if (Date.now() < App.store.get(quietKey(o.source), 0)) return null;
    const names = (o.names || []).filter(Boolean);
    const two = o.source === 'duel' || o.source === 'nearby';
    const other = names[0] || T('them', 'hen');
    const mine = App.online.groups.cached();
    const box = h('div', { class: 'gw-card', role: 'group', 'aria-label': T('Make a group', 'Maak een groep') });
    const quiet = (days) => App.store.set(quietKey(o.source), Date.now() + days * DAY);
    const makeBtn = h('button', { class: 'btn primary sm', onclick: async () => {
      if (!App.online.enabled()) return offline();
      if (!(await S.askName())) return;
      makeBtn.disabled = true;
      try {
        const g = await App.online.groups.create(groupName(o, other), two ? 'friends' : 'trophy');
        quiet(1);
        box.remove();
        S.groupInvite(g, { fresh: true });
      } catch (_e) { makeBtn.disabled = false; failed(); }
    } }, icon('plus'), T('Make a group', 'Maak een groep'));
    box.append(
      S.art('groups', 'gw-art'),
      h('div', { class: 'gw-main' },
        h('b', null, two ? T(`Keep playing with ${other}?`, `Blijven spelen met ${other}?`) : T('Keep playing together?', 'Samen blijven spelen?')),
        h('p', null, two
          ? T(`Make a group with ${other}: you each play on your own phone and see every week who earns the most XP.`, `Maak een groep met ${other}: jullie spelen ieder op je eigen telefoon en zien elke week wie de meeste XP verdient.`)
          : T('Make a group: everyone scans the code with their own phone, and the competition goes on after tonight with your own weekly leaderboard.', 'Maak een groep: iedereen scant de code met zijn eigen telefoon, en de strijd gaat na vanavond door met jullie eigen weekranglijst.')),
        h('div', { class: 'gw-acts' },
          makeBtn,
          mine.length ? h('button', { class: 'btn sm', onclick: () => S.groupInvite(mine[0]) }, T(`Invite to "${mine[0].name}"`, `Uitnodigen voor "${mine[0].name}"`)) : null,
          h('button', { class: 'linkish', onclick: () => { quiet(14); box.remove(); } }, T('Not now', 'Nu niet')))));
    return box;
  };
  function groupName(o, other) {
    if (o.group) return String(o.group).slice(0, 30);
    if (o.source === 'duel' || o.source === 'nearby') return (P.active().name + ' & ' + other).slice(0, 30);
    const d = new Date().toLocaleDateString(App.locale || undefined, { day: 'numeric', month: 'short' });
    return (T('Game night ', 'Spelavond ') + d).slice(0, 30);
  }

  /* ---------- notification switches: group news and news about your creations ----------
     topic: 'groups', 'group:<id>' or 'made'. On = the topic is not turned off on the server and this device may show
     notifications. Turning it on asks for permission first and registers the device for push (js/shell/turns.js). */
  const offList = () => P.get('push:off', null);
  let prefsAsk = null, noPrefs = false;
  function loadPrefs() {
    if (noPrefs || !App.online.enabled() || !P.get('online', null)) return Promise.resolve(offList());
    if (!prefsAsk) prefsAsk = App.online.call('sk_push_prefs', {}).then((r) => { P.set('push:off', (r && r.off) || []); return offList(); })
      .catch((e) => { if (missing(e)) noPrefs = true; return offList(); }).finally(() => { setTimeout(() => { prefsAsk = null; }, 30000); });
    return prefsAsk;
  }
  const granted = () => !!(S.turns && S.turns.state() === 'granted');
  S.pushRow = function (topic, title, text) {
    if (!configured() || !S.turns || !S.turns.can() || noPrefs) return null;
    const isOn = () => granted() && !(offList() || []).includes(topic) && !(topic.startsWith('group:') && (offList() || []).includes('groups'));
    const input = h('input', { type: 'checkbox', checked: isOn(), 'aria-label': title, onchange: async () => {
      const on = input.checked;
      input.disabled = true;
      try {
        if (!App.online.enabled()) throw new Error('offline');
        if (on) {
          const perm = await S.turns.ask(); // asks once; registers this device for push when allowed
          if (perm !== 'granted') throw new Error(perm === 'denied' ? 'denied' : 'unsupported');
          if (topic.startsWith('group:') && (offList() || []).includes('groups')) await App.online.call('sk_push_pref', { p_topic: 'groups', p_on: true });
        }
        const r = await App.online.call('sk_push_pref', { p_topic: topic, p_on: on });
        P.set('push:off', (r && r.off) || []);
        if (on) App.toast(T('Notifications are on', 'Meldingen staan aan'));
      } catch (e) {
        input.checked = !on;
        App.toast(e.message === 'denied' ? T('Notifications are off for Playdeck. Turn them on in your browser settings.', 'Meldingen staan uit voor Playdeck. Zet ze aan in de instellingen van je browser.')
          : e.message === 'unsupported' ? (S.turns.iosBrowser() ? T('On iPhone: add Playdeck to your Home Screen first.', 'Op iPhone: zet Playdeck eerst op je beginscherm.') : T('This browser does not support notifications.', 'Deze browser ondersteunt geen meldingen.'))
            : e.message === 'offline' ? T("You're offline.", 'Je bent offline.') : T('No connection to the server.', 'Geen verbinding met de server.'));
      }
      input.disabled = false;
    } });
    const row = h('div', { class: 'settings-row gw-push' },
      h('div', null, h('b', null, title), h('small', null, text)),
      h('label', { class: 'toggle' }, input, h('i')));
    loadPrefs().then(() => { if (noPrefs) row.remove(); else input.checked = isOn(); });
    return row;
  };
  S.groupPushRow = (id) => S.pushRow('group:' + id, T('Notifications from this group', 'Meldingen van deze groep'),
    T("When someone passes you, the winner of the week, and when the others did today's challenge", 'Als iemand je inhaalt, de winnaar van de week, en als de anderen de uitdaging van vandaag al deden'));
  S.makerPushRow = () => S.pushRow('made', T('News about my creations', 'Nieuws over mijn creaties'),
    T('A notification when your puzzles, levels and games get their first players and likes', 'Een melding als je puzzels, levels en spellen hun eerste spelers en hartjes krijgen'));

  /* ---------- news for makers on the home screen ----------
     How often your published creations were played and liked since you last opened Make. Fetched at most every
     6 hours, only for signed-in players (only they can publish); opening Make counts as having seen it. */
  const C = () => App.creator && App.creator.online;
  const FRESH = 6 * 3600e3;
  function totals(rows) {
    return (rows || []).reduce((t, r) => ({ n: t.n + 1, plays: t.plays + (+r.plays || 0), likes: t.likes + (+r.likes || 0) }), { n: 0, plays: 0, likes: 0 });
  }
  function seenNow() { const last = P.get('made:last', null); if (last) P.set('made:seen', { plays: last.plays, likes: last.likes }); }
  async function refreshMade(force) {
    const c = C();
    // no online player yet = nothing published yet; asking would register one just to look
    if (!c || !c.enabled() || !c.canPublish() || !P.get('online', null)) return false;
    const last = P.get('made:last', null);
    if (!force && last && Date.now() - last.at < FRESH) return false;
    try {
      const t = totals(await c.mine());
      P.set('made:last', Object.assign(t, { at: Date.now() }));
      if (!P.get('made:seen', null)) P.set('made:seen', { plays: t.plays, likes: t.likes }); // the first look is no news
      return !last || last.plays !== t.plays || last.likes !== t.likes;
    } catch (_e) { return false; }
  }
  S.makerCard = function () {
    const last = P.get('made:last', null), seen = P.get('made:seen', null);
    if (!last || !seen || !last.n) return null;
    const plays = Math.max(0, last.plays - seen.plays), likes = Math.max(0, last.likes - seen.likes);
    if (!plays && !likes) return null;
    const parts = [plays ? T(plays === 1 ? '1 new player' : plays + ' new players', plays === 1 ? '1 nieuwe speler' : plays + ' nieuwe spelers') : null,
      likes ? T(likes === 1 ? '1 new like' : likes + ' new likes', likes === 1 ? '1 nieuw hartje' : likes + ' nieuwe hartjes') : null].filter(Boolean);
    return h('button', { class: 'gw-maker', onclick: () => { seenNow(); S.go('#/make'); } },
      S.art('star', 'gw-art'),
      h('span', { class: 'gw-maker-txt' },
        h('small', { class: 'gw-kick' }, T('Your creations', 'Jouw creaties')),
        h('b', null, parts.join(T(' and ', ' en '))),
        h('small', null, T('since you last looked. Make another one?', 'sinds je laatst keek. Nog eentje maken?'))),
      icon('arrowR', 'chev'));
  };
  // opening Make shows the numbers, so that counts as seen
  const onRoute = () => { if (/^#\/make\/?$/.test(App.nav.hash())) { seenNow(); refreshMade(true).then(seenNow); } };
  window.addEventListener('hashchange', onRoute);

  // styles, and the home screen once the numbers are in (not while someone types or a dialog is open)
  if (!document.querySelector('link[data-grow]')) document.head.appendChild(h('link', { rel: 'stylesheet', href: 'css/grow.css', 'data-grow': '' }));
  function redraw() {
    const typing = document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
    if (!typing && !document.querySelector('.modal-bg') && /^#?\/?$/.test(App.nav.hash()) && S.render) S.render();
  }
  const update = () => refreshMade(false).then((changed) => { if (changed && S.makerCard()) redraw(); });
  (App.ready ? App.ready : Promise.resolve()).then(() => setTimeout(() => { onRoute(); update(); }, 2500));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) update(); });
})(window.App);
