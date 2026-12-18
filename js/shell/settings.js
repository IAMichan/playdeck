/* Settings: language, theme, sound, vibration, account and cloud, and clearing progress. */
(function (App) {
  'use strict';
  const { h, icon, store, T } = App;
  const S = App.shell;
  const C = App.cloud;

  const row = (title, sub, ctrl) => h('div', { class: 'settings-row' }, h('div', null, h('b', null, title), sub instanceof Node ? sub : h('small', null, sub)), ctrl);
  const toggle = (k, d) => { const i = h('input', { type: 'checkbox', checked: store.get(k, d), onchange: () => store.set(k, i.checked) }); return h('label', { class: 'toggle' }, i, h('i')); };
  /** Camera or microphone in replays: switching it on asks the browser's permission straight away, and stays off when
      that is refused. */
  const mediaToggle = (k, kind) => {
    const i = h('input', { type: 'checkbox', checked: store.get(k, false), onchange: () => {
      // off: the camera or microphone that stayed ready between rounds stops (js/core/clip.js)
      if (!i.checked) { store.set(k, false); if (App.clips && App.clips.trim) App.clips.trim(kind); mediaHint.update(); return; }
      i.disabled = true;
      App.loadScript('js/core/clip.js').then(() => (App.clips ? App.clips.ask(kind) : false)).then((ok) => { i.checked = ok; store.set(k, ok); i.disabled = false; mediaHint.update(); });
    } });
    return h('label', { class: 'toggle' }, i, h('i'));
  };
  /** Under the camera and microphone: where a browser that asks again every visit (iPhone and iPad) allows them for good
      (js/core/clip.js tip). Only while one of them is on. It stays: the browser says 'granted' for the rest of the visit
      once allowed, so it can't tell here whether it will ask again next time. */
  const mediaHint = {
    el: null,
    make() { mediaHint.el = h('p', { class: 'settings-hint', hidden: true }); mediaHint.update(); return mediaHint.el; },
    update() {
      const el = mediaHint.el;
      if (!el) return;
      if (!store.get('clip:cam', false) && !store.get('clip:mic', false)) { el.hidden = true; return; }
      App.loadScript('js/core/clip.js').then(() => {
        const text = App.clips && App.clips.tip();
        if (text) { el.textContent = text; el.hidden = false; }
      }).catch(() => {});
    },
  };
  const seg = (opts, current, pick) => h('div', { class: 'seg' }, opts.map(([v, l]) =>
    h('button', { class: current === v ? 'active' : '', onclick: (e) => {
      e.target.parentNode.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b === e.target));
      pick(v);
    } }, l)));
  const cloudOn = () => C && C.available();
  const time = (t) => new Date(t).toLocaleString(App.locale, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

  /** Is the signed-in account an admin (sk_admins, server/README.md "Admin page")? Asked once per session. */
  S.isAdmin = function () {
    const u = C && C.signedIn() && C.user();
    if (!u || !App.online || !App.online.configured()) return Promise.resolve(false);
    const k = 'playdeck-admin:' + u.id, known = sessionStorage.getItem(k);
    if (known) return Promise.resolve(known === '1');
    return App.online.rpc('sk_is_admin', {}, true).then((v) => { sessionStorage.setItem(k, v === true ? '1' : '0'); return v === true; }, () => false);
  };

  /** Card with account and cloud sync; keeps itself up to date while it is in the page. */
  S.cloudCard = function () {
    const box = h('div', { class: 'cloud-card' });
    const draw = () => {
      if (!box.isConnected && box.dataset.drawn) { off(); return; }
      box.dataset.drawn = '1';
      const u = C.user(), st = C.status();
      if (!u) {
        box.replaceChildren(
          h('div', { class: 'cc-ic' }, icon('cloud')),
          h('div', { class: 'cc-main' },
            h('b', null, T('Save your progress in the cloud', 'Bewaar je voortgang in de cloud')),
            h('small', null, T('Optional. Sign in or create an Infaris account to see the same players, records and achievements on all your devices.', 'Optioneel. Log in of maak een Infaris-account aan, dan zie je dezelfde spelers, records en prestaties op al je apparaten.'))),
          h('button', { class: 'btn sm accent', disabled: !App.link.up(), onclick: () => C.signIn() }, T('Sign in', 'Inloggen')));
        return;
      }
      const online = App.link.up();
      // the automatic sync runs every minute: keep the line steady then and only let the cloud pulse
      const mode = !online ? 'offline' : st.busy && (!st.last || st.error) ? 'busy' : st.error ? 'error' : 'ok';
      const auto = T('Automatic sync on', 'Automatisch synchroniseren aan');
      const line = mode === 'busy' ? T('Syncing…', 'Bezig met synchroniseren…')
        : mode === 'offline' ? T('Offline: changes will sync once you are back online', 'Offline: wijzigingen gaan mee zodra je weer online bent')
          : mode === 'error' ? T('Syncing failed, we will try again shortly', 'Synchroniseren lukte niet, we proberen het zo opnieuw')
            : auto + ' · ' + (st.last ? T('last synced ', 'laatst op ') + time(st.last) : T('not synced yet', 'nog niet gesynchroniseerd'));
      const badge = mode === 'ok' ? icon('check') : mode === 'error' ? icon('x') : null;
      box.replaceChildren(
        h('div', { class: 'cc-ic on ' + mode + (st.busy ? ' busy' : ''), role: 'img', 'aria-label': mode === 'ok' ? auto : line, title: mode === 'ok' ? auto : line }, icon('cloud'), badge ? h('span', { class: 'cc-badge' }, badge) : null),
        h('div', { class: 'cc-main' }, h('b', null, u.email || T('Signed in', 'Ingelogd')), h('small', { class: 'cc-line ' + mode }, line)),
        h('div', { class: 'cc-actions' },
          admin ? h('button', { class: 'btn sm', onclick: () => S.go('#/admin') }, icon('chart'), 'Admin') : null,
          h('button', { class: 'btn sm', disabled: st.busy || !App.link.up(), onclick: () => C.sync().catch(() => App.toast(T('Syncing failed', 'Synchroniseren lukte niet'))) }, T('Sync now', 'Nu synchroniseren')),
          h('button', { class: 'btn sm danger', onclick: () => { C.signOut(); App.toast(T('Signed out. Your progress stays on this device.', 'Uitgelogd. Je voortgang blijft op dit toestel.')); } }, T('Sign out', 'Uitloggen'))));
    };
    // the admin page's button, for accounts in sk_admins (js/shell/admin.js)
    let admin = false;
    if (S.isAdmin) S.isAdmin().then((yes) => { if (yes) { admin = true; requestAnimationFrame(() => { if (box.isConnected) draw(); }); } });
    const off = C.on(draw);
    draw();
    return box;
  };

  /** First link while both the cloud and this device have progress. */
  if (C) C.ask = (info) => new Promise((resolve) => {
    let done = false;
    const pick = (v, close) => { done = true; close(); resolve(v); };
    App.modal((close) => [
      h('h2', null, T('Your account already has progress', 'Er staat al voortgang in je account')),
      h('p', { class: 'sub' }, T('This device has its own progress too. Choose which one to keep; the other will be replaced.', 'Dit toestel heeft ook eigen voortgang. Kies welke je wilt houden; de andere wordt vervangen.')
        + (info && info.updated_at ? T(' The cloud was last updated on ', ' De cloud is bijgewerkt op ') + time(info.updated_at) + '.' : '')),
      h('div', { class: 'actions stack' },
        h('button', { class: 'btn lg primary', onclick: () => pick('download', close) }, icon('cloud'), T('Use the progress from the cloud', 'Voortgang uit de cloud gebruiken')),
        h('button', { class: 'btn lg', onclick: () => pick('upload', close) }, icon('phone'), T('Use the progress from this device', 'Voortgang van dit toestel gebruiken')),
        h('button', { class: 'btn danger', onclick: () => pick(null, close) }, icon('logout'), T('Cancel and sign out', 'Annuleren en uitloggen'))),
    ], { dismiss: false, onClose: () => { if (!done) resolve(null); } });
  });

  /* ---------- ideas and bugs: the feedback function on Hosting (App.config.feedback.form, server/functions/feedback) ---------- */
  const FEEDBACK_ISSUES = 'https://github.com/IAMichan/playdeck/issues/new?template=';
  S.feedbackOn = () => !!(App.config.feedback && App.config.feedback.form);
  /** Open the form for an idea or a bug; without a form address, the GitHub issue form instead. */
  S.openFeedback = function (kind) {
    kind = kind === 'bug' ? 'bug' : 'idea';
    if (!S.feedbackOn()) { window.open(FEEDBACK_ISSUES + kind + '.yml', '_blank', 'noopener'); return; }
    App.modal((close) => {
      let sending = false;
      const typeSeg = seg([['idea', T('Idea', 'Idee')], ['bug', T('Bug', 'Bug')]], kind, (v) => { kind = v; paint(); });
      typeSeg.setAttribute('role', 'group');
      typeSeg.setAttribute('aria-label', T('Type', 'Soort'));
      typeSeg.querySelectorAll('button').forEach((b) => { b.type = 'button'; });
      const msg = h('textarea', { class: 'input fb-text', id: 'fb-message', name: 'message', rows: 5, maxlength: 4000, required: true, 'aria-describedby': 'fb-error' });
      const mail = h('input', { class: 'input', id: 'fb-email', type: 'email', name: 'email', autocomplete: 'email', inputmode: 'email', autocapitalize: 'none', spellcheck: 'false', maxlength: 200, placeholder: T('you@example.com', 'jij@voorbeeld.nl') });
      // honeypot: people leave it empty, spam bots fill it in (Hosting ignores the message then)
      const trap = h('input', { type: 'text', name: '_gotcha', tabindex: '-1', autocomplete: 'off', 'aria-hidden': 'true', class: 'fb-trap' });
      const err = h('p', { class: 'fb-error', id: 'fb-error', role: 'alert' });
      const send = h('button', { class: 'btn primary', type: 'submit' }, T('Send', 'Versturen'));
      const msgLabel = h('label', { class: 'login-label', for: 'fb-message' });
      const hint = h('small', { class: 'fb-hint' });
      const paint = () => {
        msgLabel.textContent = kind === 'bug' ? T('What went wrong?', 'Wat ging er mis?') : T('Your idea', 'Jouw idee');
        msg.placeholder = kind === 'bug'
          ? T('What did you do, what happened and what did you expect?', 'Wat deed je, wat gebeurde er en wat verwachtte je?')
          : T('A new game, a level or an improvement', 'Een nieuw spel, een level of een verbetering');
        hint.textContent = kind === 'bug'
          ? T('We also send the page you are on, the language and your browser, so we can reproduce it.', 'We sturen ook mee op welke pagina je bent, de taal en je browser, zodat we het kunnen nadoen.')
          : '';
      };
      const fail = (text) => { err.textContent = text; sending = false; send.disabled = false; };
      const submit = (e) => {
        e.preventDefault();
        if (sending) return;
        const message = msg.value.trim();
        if (!message) { fail(T('Write a few words first.', 'Schrijf eerst een paar woorden.')); msg.focus(); return; }
        const email = mail.value.trim();
        if (email && !mail.checkValidity()) { fail(T('That email address does not look right.', 'Dat e-mailadres klopt niet.')); mail.focus(); return; }
        if (!App.link.up()) { fail(T('You are offline. Try again once you are back online.', 'Je bent offline. Probeer het opnieuw zodra je weer online bent.')); return; }
        sending = true; send.disabled = true; err.textContent = '';
        const body = { type: kind === 'bug' ? 'Bug' : 'Idea', message, email, _gotcha: trap.value };
        if (kind === 'bug') {
          body.page = App.nav.hash() || '#/';
          body.language = App.lang;
          body.browser = navigator.userAgent;
          body.screen = `${window.innerWidth}x${window.innerHeight} @${window.devicePixelRatio || 1}x`;
        }
        // form-encoded with only an Accept header: a "simple" request without a CORS preflight; Hosting answers in JSON
        App.fetch(App.config.feedback.form, { method: 'POST', headers: { accept: 'application/json' }, body: new URLSearchParams(body) }).then((r) => {
          if (r.ok) {
            close();
            App.toast(kind === 'bug' ? T('Thanks! Your report has been sent.', 'Bedankt! Je melding is verstuurd.') : T('Thanks! Your idea has been sent.', 'Bedankt! Je idee is verstuurd.'), 3000);
            return;
          }
          fail(r.status === 429
            ? T('You just sent a few messages. Try again in a few minutes.', 'Je hebt net al een paar berichten gestuurd. Probeer het over een paar minuten opnieuw.')
            : T('Sending failed. Please try again later.', 'Versturen lukte niet. Probeer het later opnieuw.'));
        }).catch(() => fail(T('Sending failed. Check your connection and try again.', 'Versturen lukte niet. Controleer je verbinding en probeer het opnieuw.')));
      };
      paint();
      setTimeout(() => { if (document.activeElement !== mail) msg.focus({ preventScroll: true }); }, 60);
      return [
        h('h2', null, T('Ideas and bugs', 'Ideeën en bugs')),
        h('p', { class: 'sub' }, T('Suggest a game or improvement, or tell us what is not working. We read every message.', 'Stel een spel of verbetering voor, of laat weten wat niet werkt. We lezen elk bericht.')),
        h('form', { class: 'login-form fb-form', novalidate: true, onsubmit: submit },
          typeSeg,
          msgLabel, msg, hint,
          h('label', { class: 'login-label', for: 'fb-email' }, T('Email address (optional)', 'E-mailadres (optioneel)')),
          mail,
          h('small', { class: 'fb-hint' }, T('Only if you would like a reply.', 'Alleen als je een reactie wilt.')),
          trap, err,
          h('div', { class: 'actions' },
            h('button', { class: 'btn', type: 'button', onclick: close }, T('Cancel', 'Annuleren')),
            send)),
      ];
    }, { wide: true });
  };

  /** Row that shows whether the whole app is on this device, so you can check before a flight. */
  function offlineRow() {
    if (!App.offline || !App.offline.supported()) return null;
    const sub = h('small', { class: 'off-line' }, T('Checking…', 'Controleren…'));
    const btn = h('button', { class: 'btn sm', disabled: true, onclick: () => run('repair') }, T('Download', 'Downloaden'));
    const ios = /iP(hone|ad|od)/.test(navigator.userAgent) && !(navigator.standalone || matchMedia('(display-mode: standalone)').matches);
    async function run(kind) {
      btn.disabled = true;
      if (kind === 'repair') sub.textContent = T('Downloading…', 'Downloaden…');
      const r = await App.offline.ask(kind).catch(() => null);
      if (!sub.isConnected) return;
      const games = App.games.length;
      if (!r) { sub.textContent = T('Reload the page once to make Playdeck available offline.', 'Herlaad de pagina één keer om Playdeck offline beschikbaar te maken.'); btn.disabled = false; return; }
      const ok = !r.missing.length;
      sub.textContent = ok
        ? T(`Ready: the app and all ${games} games are on this device. Nearby and game night work without internet too.`, `Klaar: de app en alle ${games} spellen staan op dit toestel. Dichtbij en spelavond werken ook zonder internet.`)
          + (ios ? T(' Tip: add Playdeck to your Home Screen, otherwise Safari may clear these files after a while.', ' Tip: zet Playdeck op je beginscherm, anders kan Safari deze bestanden na een tijdje wissen.') : '')
        : (App.link.up()
          ? T(`${r.missing.length} of ${r.total} files are not on this device yet. Tap Download.`, `${r.missing.length} van de ${r.total} bestanden staan nog niet op dit toestel. Tik op Downloaden.`)
          : T(`${r.missing.length} of ${r.total} files are not on this device yet. Download them once you are online.`, `${r.missing.length} van de ${r.total} bestanden staan nog niet op dit toestel. Download ze zodra je online bent.`));
      sub.classList.toggle('ok', ok);
      btn.hidden = ok;
      btn.disabled = !App.link.up();
    }
    run('status');
    return row(T('Offline', 'Offline'), sub, btn);
  }

  /** App version and a button to check for (and load) an update. */
  const updateRow = function () {
    const U = S.update;
    const label = h('small', { class: 'version' });
    const btn = h('button', { class: 'btn sm' });
    const paint = (state) => {
      const v = U.version();
      const ver = v ? T('Version ', 'Versie ') + v.replace(/^pd-/, '') : T('Version unknown', 'Versie onbekend');
      label.textContent = state === 'new' ? ver + T(' · new version ready', ' · nieuwe versie klaar')
        : state === 'current' ? ver + T(' · up to date', ' · bijgewerkt')
          : state === 'busy' ? ver + T(' · checking…', ' · controleren…') : ver;
      btn.disabled = state === 'busy';
      btn.textContent = state === 'new' ? T('Update', 'Bijwerken') : T('Check', 'Controleren');
      btn.classList.toggle('accent', state === 'new');
    };
    let state = U.pending() ? 'new' : 'idle';
    btn.onclick = () => {
      if (state === 'new') { U.apply(); return; }
      if (!App.link.up()) { App.toast(T('You are offline', 'Je bent offline')); return; }
      paint(state = 'busy');
      U.check().then((r) => {
        paint(state = r);
        if (r === 'current') App.toast(T('You have the latest version', 'Je hebt de nieuwste versie'));
      }).catch(() => { paint(state = 'idle'); App.toast(T('Checking failed, please try again', 'Controleren lukte niet, probeer het opnieuw')); });
    };
    paint(state);
    // the version arrives just after startup; fill it in when it is there
    if (!U.version()) setTimeout(() => { if (state === 'idle') paint(state); }, 800);
    const el = h('div', { class: 'settings-row' }, h('div', null, h('b', null, T('App update', 'App-update')), label), btn);
    // a new version found in the background (js/shell/main.js) shows here too, without pressing Check
    const found = () => { if (!el.isConnected) { window.removeEventListener('pd-update', found); return; } paint(state = 'new'); };
    window.addEventListener('pd-update', found);
    return el;
  };

  /** Streak reminder: push notification in the evening while the streak is at risk (js/core/online.js reminder). */
  S.reminderRow = function () {
    const R = App.online.reminder;
    const cur = R.get();
    const hours = [17, 18, 19, 20, 21];
    const pickHour = h('select', { class: 'remind-hour', 'aria-label': T('Time of the reminder', 'Tijdstip van de herinnering'), hidden: !cur,
      onchange: () => R.set(true, +pickHour.value).catch(() => App.toast(T('Saving failed, please try again', 'Opslaan lukte niet, probeer het opnieuw'))) },
      hours.map((x) => h('option', { value: x, selected: (cur ? cur.hour : 19) === x }, String(x).padStart(2, '0') + ':00')));
    const input = h('input', { type: 'checkbox', checked: !!cur, onchange: async () => {
      const on = input.checked;
      input.disabled = true;
      try {
        await R.set(on, +pickHour.value);
        pickHour.hidden = !on;
        if (on) App.toast(T('We will remind you when your streak is at risk', 'We herinneren je als je reeks in gevaar is'));
      } catch (e) {
        input.checked = !on;
        App.toast(e.message === 'denied' ? T('Notifications are off for Playdeck. Turn them on in your browser settings.', 'Meldingen staan uit voor Playdeck. Zet ze aan in de instellingen van je browser.')
          : e.message === 'unsupported' ? (S.turns && S.turns.iosBrowser() ? T('On iPhone: add Playdeck to your Home Screen first.', 'Op iPhone: zet Playdeck eerst op je beginscherm.') : T('This browser does not support notifications.', 'Deze browser ondersteunt geen meldingen.'))
            : T('No connection to the server.', 'Geen verbinding met de server.'));
      }
      input.disabled = false;
    } });
    return row(T('Streak reminder', 'Reeksherinnering'), T('A notification in the evening if you have not played the daily challenge yet, or your group already has', "'s Avonds een melding als je de dagelijkse uitdaging nog niet gespeeld hebt, of je groep al wel"),
      h('div', { class: 'remind-ctrl' }, pickHour, h('label', { class: 'toggle' }, input, h('i'))));
  };

  /* ---------- the settings page (#/settings) ----------
     A page rather than a dialog: it has grown into many groups, and a page scrolls, links and comes back
     with the browser's back button. Back returns to where Settings was opened from; the changelog, credits and
     welcome pages it opens come back here. */
  let from = '#/';
  const SUB = /^#\/?(settings|changelog|credits|welcome)(\/|$)/;
  window.addEventListener('hashchange', (e) => {
    const old = new URL(e.oldURL).hash;
    if (/^#\/?settings/.test(App.nav.hash()) && !SUB.test(old)) from = old || '#/';
  });
  S.openSettings = () => S.go('#/settings');

  S.screens = S.screens || {};
  /* #/changelog and #/credits live in js/shell/credits.js, which loads while idle after the start (js/core/loader.js)
     and at the latest when one of them opens; until then the makers in a game's settings stay out (S.gameCredits). */
  ['changelog', 'credits'].forEach((k) => {
    if (S.screens[k]) return;
    const stub = S.screens[k] = function (root, param) {
      const at = App.nav.hash();
      root.replaceChildren(S.topbar(null), h('main', { class: 'game-main' }, h('div', { class: 'empty loading-game', 'aria-busy': 'true' }, h('p', null, T('Loading…', 'Laden…')))));
      App.loadScript('js/shell/credits.js').then((ok) => {
        if (App.nav.hash() !== at) return;
        if (ok && S.screens[k] !== stub) return S.screens[k](root, param);
        App.toast(T("This screen couldn't be loaded.", 'Dit scherm kon niet geladen worden.'));
        S.go('#/');
      });
    };
  });

  S.screens.settings = function (root) {
    const again = () => S.go('#/settings');
    // English and Dutch, plus the translated languages (locales/, docs/translating.md) with how much is translated;
    // more than two become a drop-down (three buttons no longer fit next to the label on a phone)
    const langs = (App.i18n ? App.i18n.shown : Object.keys(App.LANGS).map((code) => ({ code, name: App.LANGS[code], builtin: true })))
      .map((l) => [l.code, l.builtin ? l.name : l.name + ' · ' + l.coverage + '%']);
    const langSeg = langs.length <= 2 ? seg(langs, App.lang, (v) => App.setLang(v))
      : h('select', { class: 'btn sm', 'aria-label': T('Language', 'Taal'), onchange: (e) => App.setLang(e.target.value) }, langs.map(([v, l]) => h('option', { value: v, selected: v === App.lang }, l)));
    const themeSeg = seg([['auto', 'Auto'], ['light', T('Light', 'Licht')], ['dark', T('Dark', 'Donker')]], store.get('theme', 'auto'), (v) => S.theme.set(v));
    const synced = () => cloudOn() && C.signedIn();
    const view = (label, hash) => h('button', { class: 'btn sm', onclick: () => S.go(hash) }, label);
    /** A titled group of rows; empty rows (null) drop out, and a group without rows too. */
    const group = (title, rows, key) => {
      rows = rows.flat().filter(Boolean);
      return rows.length ? h('section', { class: 'pg-sec set-sec', dataset: { group: key } }, h('h2', { class: 'pg-h' }, title), h('div', { class: 'set-list' }, rows)) : null;
    };
    const clearBtn = h('button', { class: 'btn sm danger', onclick: () => {
      if (!confirm(synced() ? T('Are you sure you want to clear all progress, on all your devices?', 'Weet je zeker dat je alle voortgang wilt wissen, op al je apparaten?') : T('Are you sure you want to clear all progress?', 'Weet je zeker dat je alle voortgang wilt wissen?'))) return;
      const t = store.get('theme', 'auto'), disp = store.get('display', null);
      store.clearAll(); store.set('theme', t); store.set('lang', App.lang);
      if (disp) store.set('display', disp); // accessibility and display belong to the device, not to the progress
      if (synced()) C.sync().catch(() => {});
      App.toast(T('Progress cleared', 'Voortgang gewist'));
      again();
    } }, T('Clear', 'Wissen'));
    const deleteBtn = h('button', { class: 'btn sm danger', onclick: () => {
      if (!confirm(T('Delete all progress from your Infaris account? Your other devices will then stop syncing.', 'Alle voortgang uit je Infaris-account verwijderen? Je andere apparaten synchroniseren dan niet meer.'))) return;
      C.deleteCloudData().then(() => { App.toast(T('Cloud data deleted', 'Cloudgegevens verwijderd')); again(); }).catch(() => App.toast(T('Deleting failed, please try again', 'Verwijderen lukte niet, probeer het opnieuw')));
    } }, T('Delete', 'Verwijderen'));

    S.page(root, T('Settings', 'Instellingen'), synced() ? T('Stored on this device and in your Infaris account', 'Opgeslagen op dit apparaat en in je Infaris-account') : T('Everything is stored on this device only', 'Alles wordt alleen op dit apparaat opgeslagen'), [
      cloudOn() ? h('section', { class: 'pg-sec set-sec', dataset: { group: 'account' } }, h('h2', { class: 'pg-h' }, T('Account', 'Account')), S.cloudCard()) : null,
      group(T('General', 'Algemeen'), [
        row(T('Language', 'Taal'), T('Language of the app and the games', 'Taal van de app en de spellen'), langSeg),
        row(T('Theme', 'Thema'), T('Follows your system by default', 'Volgt standaard je systeem'), themeSeg),
        row(T('Sound', 'Geluid'), T('Short, subtle effects', 'Korte, subtiele effecten'), toggle('sound', true)),
        row(T('Vibration', 'Trillen'), T('Haptic feedback on mobile', 'Haptische feedback op mobiel'), toggle('haptics', true)),
        row(T('Computer pace', 'Tempo van de computer'), T('Thinking time in board and card games', 'Bedenktijd in bord- en kaartspellen'), seg(App.turnbased.pace.choices, App.turnbased.pace.key(), App.turnbased.pace.set)),
        row(T('Take turns via AirDrop', 'Om de beurt via AirDrop'), T('Board games without any network: send every move as a link with AirDrop or Quick Share', 'Bordspellen zonder enig netwerk: stuur elke zet als link met AirDrop of Quick Share'), toggle('relay', false)),
        App.online.enabled() || App.online.reminder.get() ? S.reminderRow() : null,
      ], 'general'),
      group(T('Replays', 'Herhalingen'), [
        row(T('Camera in replays', 'Camera in herhalingen'), T('Films you while you play; stays on this device', 'Filmt jou terwijl je speelt; blijft op dit toestel'), mediaToggle('clip:cam', 'cam')),
        row(T('Microphone in replays', 'Microfoon in herhalingen'), T('Records your voice with the game sounds; stays on this device', 'Neemt je stem op met de spelgeluiden; blijft op dit toestel'), mediaToggle('clip:mic', 'mic')),
        mediaHint.make(),
        row(T('Game sounds in replays', 'Spelgeluiden in herhalingen'), T('Each game can differ: its own settings, under the gear', 'Per spel anders te kiezen: bij de instellingen van het spel, onder het tandwiel'), toggle('clip:sound', true)),
        row(T('Show the REC badge', 'Toon het REC-knopje'), T('While the camera or microphone records; it records without it too. Per game under the gear', 'Terwijl de camera of microfoon opneemt; zonder neemt hij ook op. Per spel onder het tandwiel'), toggle('clip:badgeShow', true)),
      ], 'replays'),
      S.displayRows ? group(T('Accessibility and display', 'Toegankelijkheid en weergave'), S.displayRows(), 'display') : null,
      group(T('App', 'App'), [
        offlineRow(),
        S.update && S.update.available() ? updateRow() : null,
      ], 'app'),
      group(T('Your data', 'Je gegevens'), [
        S.backupRow ? S.backupRow(() => {}) : null,
        row(T('Clear progress', 'Voortgang wissen'), synced() ? T('Scores, statistics and saved games, in the cloud too', 'Scores, statistieken en opgeslagen spellen, ook in de cloud') : T('Scores, statistics and saved games', 'Scores, statistieken en opgeslagen spellen'), clearBtn),
        synced() ? row(T('Delete cloud data', 'Cloudgegevens verwijderen'), T('Removes everything from your account and signs you out; this device keeps its progress', 'Haalt alles uit je account en logt uit; dit toestel houdt zijn voortgang'), deleteBtn) : null,
      ], 'data'),
      group(T('About', 'Over'), [
        row(T('Ideas and bugs', 'Ideeën en bugs'), T('Share an idea or report a problem', 'Deel een idee of meld een probleem'), h('button', { class: 'btn sm', onclick: () => S.openFeedback('idea') }, T('Send', 'Stuur'))),
        row(T('What\'s new', 'Wat is nieuw'), T('What changed in the app and the games, when and by whom', 'Wat er in de app en de spellen veranderde, wanneer en door wie'), view(T('View', 'Bekijk'), '#/changelog')),
        row('Credits', T('The makers of the games and the code we build on', 'De makers van de spellen en de code waarop we bouwen'), view(T('View', 'Bekijk'), '#/credits')),
        row(T('About Playdeck', 'Over Playdeck'), T('Open source: play along or build along', 'Open source: speel mee of bouw mee'), view(T('View', 'Bekijk'), '#/welcome')),
      ], 'about'),
    ], { back: () => S.go(from) });
  };
})(window.App);
