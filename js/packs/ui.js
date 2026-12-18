/* Community games (game packs, docs/game-packs.md): installing, the consent dialog and the player. Loaded the first
   time #/packs or #/pack/<id> opens (js/shell/packs.js), so it costs nothing at startup.

   - A pack's code only ever runs in pack.html, inside <iframe sandbox="allow-scripts"> without allow-same-origin:
     an opaque origin without access to Playdeck's storage, profiles, account or cookies, and (by that page's own
     Content-Security-Policy) without any network. The app's own policy is unchanged.
   - The frame and the app talk only through postMessage. A message counts only when it comes from this pack's own
     frame (event.source), with an opaque origin, passes checkMessage() (js/packs/rules.js) field by field and fits
     the rate limit. Too many bad messages stop the pack. Toasts always carry the game's name.
   - Downloading from an address goes through pack-fetch.html, another sandboxed frame with its own connect-src, so
     the app's connect-src stays limited to Playdeck's servers.
   - A finished round gives a little XP (capped per day) and, once, the achievement 'Explorer'. Nothing else: no
     records, leaderboards, daily challenge, duels, weekly tasks or other achievements. */
(function (App) {
  'use strict';
  const { h, icon } = App;
  const S = App.shell;
  const T = App.T;
  const P = self.PlaydeckPacks;
  const L = P.LIMITS;
  const K = S.packs;
  const { idb, load, reload, find, nameOf, descOf, packIcon, badge, loadStarters, offers } = K;
  const XP_ROUND = 5, XP_WIN = 3, XP_DAY = 30, XP_MIN_MS = 2000;
  const DOCS = 'https://github.com/IAMichan/playdeck/blob/main/docs/game-packs.md';
  const checkOpts = () => ({ cats: Object.keys(App.CATS), coreIds: App.games.map((g) => g.id) });
  const kb = (n) => Math.max(1, Math.round(n / 1024)) + ' kB';
  const sizeOf = (pack) => pack.code.length + JSON.stringify(pack.manifest).length;

  /* ---------- consent ---------- */
  function consent(pack, source, existing) {
    const m = pack.manifest;
    return new Promise((resolve) => {
      let answer = false;
      const stat = (label, value) => h('div', { class: 'pack-stat' }, h('dt', null, label), h('dd', null, value));
      const starter = source.kind === 'starter';
      const srcText = starter ? T('Playdeck starter collection', 'Startcollectie van Playdeck') : source.kind === 'url' ? source.url : T('File: ', 'Bestand: ') + source.name;
      // the homepage as a short host/path; the full address stays in the link and its title
      let home = null;
      if (m.homepage) {
        let shown = m.homepage;
        try { const u = new URL(m.homepage); shown = (u.host + u.pathname).replace(/\/$/, ''); } catch { /* shown as given */ }
        home = h('a', { href: m.homepage, target: '_blank', rel: 'noopener noreferrer', title: m.homepage }, shown);
      }
      const link = (ic, label, value) => h('div', { class: 'pack-link' }, icon(ic), h('span', null, h('small', null, label), h('span', { class: 'pack-link-v' }, value)));
      const safe = (ic, text, cls) => h('li', { class: cls || null }, h('span', { class: 'pack-safe-ic' }, icon(ic)), h('span', null, text));
      App.modal((close) => h('div', { class: 'pack-consent pack-install' },
        h('div', { class: 'pack-hero' }, packIcon(m, 'xl'),
          h('h2', null, nameOf(m)),
          h('p', { class: 'pack-by' }, T('by ', 'door ') + m.author),
          h('div', { class: 'pack-chips' }, badge(), h('span', { class: 'badge pack-cat', style: { '--c': App.CATS[m.cat] ? App.CATS[m.cat].color : 'var(--accent)' } }, App.catLabel(m.cat))),
          h('p', { class: 'pack-desc' }, descOf(m))),
        existing ? h('p', { class: 'pack-warn' }, T(`Replaces version ${existing.manifest.version}. Its saved data stays.`, `Vervangt versie ${existing.manifest.version}. De opgeslagen gegevens blijven.`)) : null,
        h('dl', { class: 'pack-stats' },
          stat(T('Version', 'Versie'), m.version),
          stat(T('License', 'Licentie'), m.license),
          stat(T('Size', 'Grootte'), kb(sizeOf(pack)))),
        h('div', { class: 'pack-links' },
          link(source.kind === 'file' ? 'copy' : 'download', T('Source', 'Bron'), srcText),
          home ? link('globe', T('Homepage', 'Website'), home) : null),
        h('ul', { class: 'pack-safety' },
          safe('lock', T('Runs isolated: it cannot see your progress, profiles, account or other games.', 'Draait afgeschermd: het ziet je voortgang, profielen, account en andere spellen niet.')),
          safe('wifi', T('It gets no internet access.', 'Het krijgt geen toegang tot internet.')),
          safe('star', T('Gives a little XP, but no records, leaderboards, daily challenge or duels.', 'Geeft een beetje XP, maar geen records, ranglijsten, dagelijkse uitdaging of duels.')),
          starter
            ? safe('check', T('Made by the Playdeck team to get the community games started.', 'Gemaakt door het Playdeck-team om de communityspellen op gang te helpen.'), 'ok')
            : safe('help', T('Not made or checked by Playdeck. Only install games from people you trust.', 'Niet gemaakt of gecontroleerd door Playdeck. Installeer alleen spellen van mensen die je vertrouwt.'), 'bad')),
        h('div', { class: 'row pack-actions' },
          h('button', { class: 'btn', onclick: close }, T('Cancel', 'Annuleren')),
          h('button', { class: 'btn primary', onclick: () => { answer = true; close(); } }, existing ? T('Update', 'Bijwerken') : T('Install', 'Installeren')))),
      { onClose: () => resolve(answer) });
    });
  }

  function showErrors(title, errors) {
    App.modal((close) => h('div', { class: 'pack-consent' },
      h('h2', null, title),
      h('ul', { class: 'pack-errors' }, errors.slice(0, 6).map((e) => h('li', null, e))),
      h('div', { class: 'row pack-actions' }, h('button', { class: 'btn primary', onclick: close }, T('OK', 'OK')))));
  }

  async function install(pack, source) {
    await load();
    const existing = find(pack.manifest.id);
    if (!(await consent(pack, source, existing))) return false;
    const now = Date.now();
    const rec = { manifest: pack.manifest, code: pack.code, source, installed: existing ? existing.installed : now, updated: now, plays: existing ? existing.plays : 0 };
    try { await idb.set('packs', pack.manifest.id, rec); }
    catch { App.toast(T("Couldn't save the game on this device.", 'Het spel kon niet op dit toestel bewaard worden.'), 3000); return false; }
    await reload();
    App.toast(existing ? T('Updated', 'Bijgewerkt') : T('Installed', 'Geïnstalleerd'));
    S.go('#/pack/' + pack.manifest.id);
    return true;
  }

  async function installFile(file) {
    if (!file) return;
    if (file.size > L.packBytes) return showErrors(T("This file can't be installed", 'Dit bestand kan niet geïnstalleerd worden'), [T(`It is larger than ${L.packBytes / 1024} kB.`, `Het is groter dan ${L.packBytes / 1024} kB.`)]);
    let text;
    try { text = await file.text(); } catch { return App.toast(T("Couldn't read the file.", 'Het bestand kon niet gelezen worden.')); }
    const r = P.parsePack(text, checkOpts());
    if (!r.pack) return showErrors(T("This file can't be installed", 'Dit bestand kan niet geïnstalleerd worden'), r.errors);
    return install(r.pack, { kind: 'file', name: String(file.name || 'pack.json').slice(0, 80) });
  }

  /* ---------- downloading a pack: pack-fetch.html, a sandboxed frame with its own connect-src ---------- */
  let fetchN = 0;
  function download(url) {
    return new Promise((resolve, reject) => {
      const n = ++fetchN;
      const frame = h('iframe', { src: 'pack-fetch', sandbox: 'allow-scripts', referrerpolicy: 'no-referrer', hidden: true, title: 'download', tabindex: '-1', 'aria-hidden': 'true' });
      const done = (fn, v) => { clearTimeout(timer); window.removeEventListener('message', onMsg); frame.remove(); fn(v); };
      const timer = setTimeout(() => done(reject, new Error('timeout')), 20000);
      const str = (v, max) => typeof v === 'string' && v.length <= max;
      const onMsg = (e) => {
        if (e.source !== frame.contentWindow || e.origin !== 'null') return;
        const d = e.data;
        if (!d || d.pdf !== 1) return;
        if (d.t === 'boot') return frame.contentWindow.postMessage({ pdf: 'get', n, url }, '*');
        if (d.t !== 'got' || d.n !== n) return;
        if (!d.ok) return done(reject, new Error(str(d.error, 40) ? d.error : 'network'));
        if (d.kind === 'file' && str(d.text, L.packBytes)) return done(resolve, P.parsePack(d.text, checkOpts()));
        if (d.kind === 'folder' && str(d.manifest, 16 * 1024) && str(d.code, L.packBytes)) {
          let manifest;
          try { manifest = JSON.parse(d.manifest); } catch { return done(resolve, { errors: [T('manifest.json is not valid JSON', 'manifest.json is geen geldige JSON')], pack: null }); }
          return done(resolve, P.checkPack({ playdeck: 'pack', v: 1, manifest, code: d.code }, checkOpts()));
        }
        done(reject, new Error('too-big'));
      };
      window.addEventListener('message', onMsg);
      document.body.appendChild(frame);
    });
  }
  async function installUrl(text) {
    const url = P.checkUrl(text);
    if (!url) return showErrors(T("This address can't be used", 'Dit adres kan niet gebruikt worden'), [T('Use an https address of a pack file (.json) or a pack folder (ending in /).', 'Gebruik een https-adres van een packbestand (.json) of een packmap (eindigt op /).')]);
    App.toast(T('Downloading…', 'Downloaden…'));
    let r;
    try { r = await download(url); }
    catch (e) {
      const why = e.message === 'too-big' ? T(`The pack is larger than ${L.packBytes / 1024} kB.`, `Het pack is groter dan ${L.packBytes / 1024} kB.`)
        : /^http \d+$/.test(e.message) ? T('The server answered ', 'De server antwoordde ') + e.message.slice(5) + '.'
          : T('No answer. Check the address and your connection; the server must allow downloads from other sites (CORS).', 'Geen antwoord. Controleer het adres en je verbinding; de server moet downloads vanaf andere sites toestaan (CORS).');
      return showErrors(T("Couldn't download this game", 'Dit spel kon niet gedownload worden'), [why]);
    }
    if (!r.pack) return showErrors(T("This game can't be installed", 'Dit spel kan niet geïnstalleerd worden'), r.errors);
    return install(r.pack, { kind: 'url', url });
  }

  /** A game from the starter collection (packs/index.json): served with the site, checked like any other pack. */
  async function installStarter(s) {
    const url = 'packs/' + s.file;
    let text;
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error('http ' + res.status);
      text = await res.text();
    } catch {
      return showErrors(T("Couldn't download this game", 'Dit spel kon niet gedownload worden'), [T('Check your connection and try again.', 'Controleer je verbinding en probeer het opnieuw.')]);
    }
    const r = text.length > L.packBytes ? { pack: null, errors: [T(`The pack is larger than ${L.packBytes / 1024} kB.`, `Het pack is groter dan ${L.packBytes / 1024} kB.`)] } : P.parsePack(text, checkOpts());
    if (!r.pack) return showErrors(T("This game can't be installed", 'Dit spel kan niet geïnstalleerd worden'), r.errors);
    return install(r.pack, { kind: 'starter', url });
  }
  /** A newer version of an installed starter game, or null. */
  const newerStarter = (rec) => (rec.source && rec.source.kind === 'starter' && K.starters().find((s) => s.manifest.id === rec.manifest.id && s.manifest.version !== rec.manifest.version)) || null;

  function remove(rec) {
    const m = rec.manifest;
    App.modal((close) => h('div', { class: 'pack-consent' },
      h('h2', null, T(`Remove ${nameOf(m)}?`, `${nameOf(m)} verwijderen?`)),
      h('p', null, T('Its saved data on this device is removed too.', 'De opgeslagen gegevens op dit toestel worden ook verwijderd.')),
      h('div', { class: 'row pack-actions' },
        h('button', { class: 'btn', onclick: close }, T('Cancel', 'Annuleren')),
        h('button', { class: 'btn primary', onclick: async () => {
          close();
          await Promise.all([idb.del('packs', m.id), idb.del('data', m.id)]).catch(() => {});
          await reload();
          App.toast(T('Removed', 'Verwijderd'));
          if (App.nav.hash() === '#/packs') packsScreen(document.getElementById('app'));
        } }, T('Remove', 'Verwijderen')))));
  }

  /* ---------- #/packs ---------- */
  function packsScreen(root) {
    Promise.all([load(), loadStarters()]).then(() => {
      if (App.nav.hash() !== '#/packs') return;
      const fileIn = h('input', { type: 'file', accept: '.json,application/json', class: 'pack-file', 'aria-label': T('Pack file', 'Packbestand'), onchange: (e) => { installFile(e.target.files[0]); e.target.value = ''; } });
      const drop = h('div', { class: 'pack-drop' },
        icon('download'),
        h('p', null, T('Drop a pack file (.json) here', 'Sleep een packbestand (.json) hierheen')),
        h('button', { class: 'btn', onclick: () => fileIn.click() }, T('Choose a file', 'Kies een bestand')), fileIn);
      drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
      drop.addEventListener('dragleave', () => drop.classList.remove('over'));
      drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); installFile(e.dataTransfer && e.dataTransfer.files[0]); });
      const urlIn = h('input', { type: 'url', class: 'pack-url', placeholder: 'https://…/my-game.pack.json', 'aria-label': T('Address of a game pack', 'Adres van een spelpack'), autocomplete: 'off', spellcheck: 'false' });
      const form = h('form', { class: 'pack-form', onsubmit: (e) => { e.preventDefault(); if (urlIn.value.trim()) installUrl(urlIn.value.trim()); } },
        urlIn, h('button', { class: 'btn primary', type: 'submit' }, T('Get', 'Ophalen')));
      const rows = K.list().map((r) => {
        const m = r.manifest;
        return h('div', { class: 'pack-row' },
          packIcon(m),
          h('div', { class: 'pack-info' }, h('b', null, nameOf(m), ' ', badge()),
            h('small', null, 'v' + m.version + ' · ' + T('by ', 'door ') + m.author + ' · ' + m.license)),
          h('div', { class: 'pack-btns' },
            h('button', { class: 'btn sm primary', onclick: () => S.go('#/pack/' + m.id) }, icon('play'), T('Play', 'Spelen')),
            r.source && r.source.kind === 'url' ? h('button', { class: 'btn sm', onclick: () => installUrl(r.source.url) }, T('Update', 'Bijwerken')) : null,
            newerStarter(r) ? h('button', { class: 'btn sm', onclick: () => installStarter(newerStarter(r)) }, T('Update', 'Bijwerken')) : null,
            h('button', { class: 'btn sm', 'aria-label': T(`Remove ${nameOf(m)}`, `${nameOf(m)} verwijderen`), onclick: () => remove(r) }, icon('x'), T('Remove', 'Verwijderen'))));
      });
      const more = offers().map((s) => {
        const m = s.manifest;
        return h('div', { class: 'pack-offer' },
          packIcon(m),
          h('div', { class: 'pack-info' }, h('b', null, nameOf(m)), h('small', null, descOf(m)),
            h('small', null, App.catLabel(m.cat) + ' · ' + T('by ', 'door ') + m.author)),
          h('div', { class: 'pack-btns' },
            h('button', { class: 'btn sm primary', 'aria-label': T(`Install ${nameOf(m)}`, `${nameOf(m)} installeren`), onclick: () => installStarter(s) }, icon('download'), T('Install', 'Installeren'))));
      });
      S.page(root, T('Community games', 'Communityspellen'), T('Games by other players', 'Spellen van andere spelers'), [
        h('div', { class: 'pack-note' }, icon('lock'),
          h('p', null, T('Community games are not made or checked by Playdeck. They run isolated: they cannot see your progress, profiles, account or other games, and cannot use the internet.',
            'Communityspellen zijn niet gemaakt of gecontroleerd door Playdeck. Ze draaien afgeschermd: ze zien je voortgang, profielen, account en andere spellen niet en kunnen niet op internet.'))),
        h('h2', { class: 'pg-h' }, T('Installed', 'Geïnstalleerd')),
        rows.length ? h('div', { class: 'pack-list' }, rows) : S.placeholder({ art: 'dice', text: T('No community games yet.', 'Nog geen communityspellen.') }),
        more.length ? h('h2', { class: 'pg-h' }, T('To get you started', 'Om mee te beginnen')) : null,
        more.length ? h('div', { class: 'pack-list pack-offers' }, more) : null,
        h('h2', { class: 'pg-h' }, T('Add a game', 'Spel toevoegen')),
        drop,
        h('p', { class: 'pg-note' }, T('Or get it from an address:', 'Of haal het op van een adres:')),
        form,
        h('h2', { class: 'pg-h' }, T('Make your own game', 'Maak je eigen spel')),
        h('div', { class: 'pack-drop' },
          icon('sparkle'),
          h('p', null, T('Build from a template or wrap existing HTML/JS code with the Playdeck harness right in the app.', 'Bouw vanuit een sjabloon of verpak bestaande HTML/JS-code met het Playdeck-harnas direct in de app.')),
          h('button', { class: 'btn primary', onclick: () => S.go('#/studio') }, icon('play'), T('Open Game Studio', 'Open Spelstudio'))),
        h('p', { class: 'pg-note' }, T('Building in code? Read ', 'Bouwen in code? Lees '), h('a', { href: DOCS, target: '_blank', rel: 'noopener noreferrer' }, T('how game packs work', 'hoe spelpacks werken')), '.'),
      ], { back: () => S.go('#/') });
      const pending = S.packs.takePending();
      if (pending) { urlIn.value = pending; installUrl(pending); }
    });
  }

  /* ---------- #/pack/<id>: playing ---------- */
  let dropped = 0;
  let session = null; // the running pack: { hash, destroy }

  /** The app's colours for the pack (CSS variables in the frame and ctx.theme). */
  function theme() {
    const cs = getComputedStyle(document.documentElement);
    const names = { bg: '--bg', surface: '--surface', ink: '--ink', muted: '--muted', line: '--line', edge: '--edge', accent: '--accent', 'accent-ink': '--accent-ink', hi: '--hi', 'hi-ink': '--hi-ink', ok: '--ok', bad: '--bad',
      red: '--p-red', orange: '--p-orange', yellow: '--p-yellow', green: '--p-green', teal: '--p-teal', blue: '--p-blue', purple: '--p-purple', pink: '--p-pink' };
    const colors = {};
    Object.keys(names).forEach((k) => { const v = cs.getPropertyValue(names[k]).trim(); if (v && v.length <= 40) colors[k] = v; });
    return { dark: S.theme && S.theme.current() === 'dark', colors };
  }

  /** XP for a finished round: a little, at most XP_DAY a day, and none for a round that ended at once. */
  function award(rec, m, playedMs) {
    const day = App.today(), cap = App.profile.get('packs:xp', null);
    const used = cap && cap.day === day ? cap.xp : 0;
    const xp = playedMs >= XP_MIN_MS ? Math.max(0, Math.min(XP_ROUND + (m.win ? XP_WIN : 0), XP_DAY - used)) : 0;
    if (xp) App.profile.set('packs:xp', { day, xp: used + xp });
    const s = App.progress.stats();
    s.xp += xp;
    s.packXp = (s.packXp || 0) + xp; // left out of the family and online leaderboards (progress.js, online.js)
    s.packPlays = (s.packPlays || 0) + 1;
    App.profile.set('stats', s);
    // the only achievement a community game can give
    const got = App.progress.unlocked();
    let ach = null;
    if (!got.community) {
      got.community = Date.now();
      App.profile.set('ach', got);
      ach = App.progress.allAchievements().find((a) => a.id === 'community') || null;
    }
    rec.plays = (rec.plays || 0) + 1;
    idb.set('packs', rec.manifest.id, rec).catch(() => {});
    return { xp, capped: playedMs >= XP_MIN_MS && !xp, ach };
  }

  function endScreen(rec, m, res, again, clipId) {
    if (m.win) App.sfx.win();
    App.modal((close) => h('div', { class: 'pack-end' },
      h('h2', null, m.win === true ? T('You won!', 'Gewonnen!') : m.win === false ? T('Game over', 'Afgelopen') : T('Finished', 'Klaar')),
      m.score != null ? h('p', { class: 'pack-score' }, T('Score ', 'Score '), h('b', null, String(m.score))) : null,
      h('p', { class: 'pack-xp' }, res.xp ? '+' + res.xp + ' XP' : res.capped ? T("Today's XP for community games is used up.", 'De XP van vandaag voor communityspellen is op.') : T('No XP for this round.', 'Geen XP voor deze ronde.')),
      res.ach ? h('p', { class: 'pack-ach' }, icon('trophy'), T('Achievement: ', 'Prestatie: ') + res.ach.name) : null,
      h('p', { class: 'pg-note' }, T("Community games don't count for records, leaderboards, the daily challenge or duels.", 'Communityspellen tellen niet mee voor records, ranglijsten, de dagelijkse uitdaging of duels.')),
      // with the camera or microphone on, the round was recorded (js/core/clip.js)
      clipId && S.screens.replay ? h('button', { class: 'btn block pack-replay', onclick: () => { close(); S.go('#/replay/clip/' + clipId); } }, icon('play'), T('Watch replay', 'Kijk de herhaling')) : null,
      h('div', { class: 'row pack-actions' },
        h('button', { class: 'btn', onclick: () => { close(); S.go('#/'); } }, T('Back to menu', 'Terug naar menu')),
        h('button', { class: 'btn primary', onclick: () => { close(); again(); } }, icon('restart'), T('Play again', 'Nog een keer')))));
  }

  /** One run of a pack in a fresh frame. clip: its replay (S.frameClip), a round from 'ready' to 'finish'. */
  async function play(stage, rec, onEnd, clip) {
    const m = rec.manifest, id = m.id;
    let store = {};
    try { store = (await idb.get('data', id)) || {}; } catch { /* plays without saved values */ }
    let frame = null, booted = false, ready = false, finished = false, t0 = 0, loads = 0;
    let tokens = L.burst, last = performance.now(), strikes = 0, lastToast = 0, saveTimer = null, warnedFull = false;
    const save = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => idb.set('data', id, store).catch(() => {}), 150); };
    const stop = (why) => {
      destroy();
      stage.replaceChildren(S.placeholder({ big: true, alert: true, cls: 'pack-stopped', art: 'x', text: why,
        actions: h('button', { class: 'btn', onclick: () => S.go('#/') }, T('Back to menu', 'Terug naar menu')) }));
    };
    const drop = () => {
      dropped++;
      if (++strikes > L.strikes) stop(T('This game was stopped: it sent too many invalid messages.', 'Dit spel is gestopt: het stuurde te veel ongeldige berichten.'));
    };
    const handle = (msg) => {
      switch (msg.t) {
        case 'boot':
          if (booted) return drop();
          booted = true;
          clearTimeout(bootTimer);
          frame.contentWindow.postMessage({ pdp: 'init', id, code: rec.code, seed: App.randomSeed(), lang: App.lang, theme: theme(), store: Object.assign({}, store) }, '*');
          return;
        case 'ready':
          if (!booted || ready) return drop();
          ready = true; t0 = performance.now();
          if (clip) clip.begin((msg, transfer) => { if (frame) frame.contentWindow.postMessage(Object.assign({ pdp: 'rec' }, msg), '*', transfer); });
          try { frame.focus(); } catch { /* ignore */ }
          return;
        case 'finish':
          if (!ready || finished) return drop();
          finished = true;
          return onEnd(msg, award(rec, msg, performance.now() - t0), clip ? clip.finish({ win: msg.win, score: msg.score }) : null);
        case 'sound': if (ready && App.sfx[msg.name]) App.sfx[msg.name](); return;
        case 'vibrate': if (ready) App.vibrate(msg.ms); return;
        case 'toast': {
          const now = performance.now();
          if (!ready || now - lastToast < 1500) return drop();
          lastToast = now;
          // always with the game's name, so a pack can't pose as a message from Playdeck
          App.toast(nameOf(m) + ': ' + msg.text, 2200);
          return;
        }
        case 'store': {
          const next = Object.assign({}, store);
          if (msg.value === null) delete next[msg.key]; else next[msg.key] = msg.value;
          const keys = Object.keys(next);
          if (keys.length > L.storeKeys || keys.reduce((n, k) => n + k.length + next[k].length, 0) > L.storeTotalChars) {
            if (!warnedFull) { warnedFull = true; App.toast(nameOf(m) + ': ' + T('storage is full', 'opslag is vol'), 2200); }
            return drop();
          }
          store = next;
          save();
          return;
        }
        case 'error': console.warn('[Playdeck] community game ' + id + ': ' + msg.msg); return;
        default: drop();
      }
    };
    const onMsg = (e) => {
      if (!frame || e.source !== frame.contentWindow) return; // not this pack's frame: not for us
      if (e.origin !== 'null') return drop(); // the frame must have an opaque origin
      const now = performance.now();
      tokens = Math.min(L.burst, tokens + ((now - last) / 1000) * L.perSecond);
      last = now;
      if (tokens < 1) return drop();
      tokens--;
      const msg = P.checkMessage(e.data);
      if (!msg) return drop();
      handle(msg);
    };
    const bootTimer = setTimeout(() => {
      if (booted || !frame) return;
      stop(App.link.up() ? T("The player for community games didn't start. Reload and try again.", 'De speler voor communityspellen startte niet. Laad opnieuw en probeer het nog eens.')
        : T('Connect to the internet once to play community games on this device.', 'Maak één keer verbinding met internet om communityspellen op dit toestel te spelen.'));
    }, 9000);
    function destroy() {
      clearTimeout(bootTimer);
      if (saveTimer) { clearTimeout(saveTimer); idb.set('data', id, store).catch(() => {}); saveTimer = null; }
      window.removeEventListener('message', onMsg);
      if (frame) frame.remove();
      frame = null;
    }
    frame = h('iframe', { class: 'pack-frame', src: 'pack', sandbox: 'allow-scripts', referrerpolicy: 'no-referrer', title: nameOf(m) });
    // a second load means the pack navigated its frame away from pack.html: stop it
    frame.addEventListener('load', () => { if (++loads > 1) stop(T('This game tried to leave its sandbox and was stopped.', 'Dit spel probeerde uit zijn afgeschermde omgeving te komen en is gestopt.')); });
    window.addEventListener('message', onMsg);
    stage.replaceChildren(frame);
    return { destroy };
  }

  function packScreen(root, id) {
    const hash = App.nav.hash();
    load().then(() => {
      if (App.nav.hash() !== hash) return;
      const rec = find(id);
      if (!rec) { App.toast(T('This community game is not installed.', 'Dit communityspel is niet geïnstalleerd.')); return S.go('#/packs'); }
      const m = rec.manifest;
      document.title = nameOf(m) + ' · Playdeck';
      const stage = h('div', { class: 'pack-stage' });
      const clip = S.frameClip({ id: 'pack:' + id, name: nameOf(m), href: '#/pack/' + id });
      let run = null;
      const start = async () => {
        if (run) run.destroy();
        run = await play(stage, rec, (msg, res, clipId) => endScreen(rec, msg, res, start, clipId), clip);
        if (App.nav.hash() !== hash) run.destroy();
      };
      const info = () => App.modal((close) => h('div', { class: 'pack-consent' },
        h('div', { class: 'pack-consent-head' }, packIcon(m, 'lg'), h('div', null, h('h2', null, nameOf(m)), h('p', null, descOf(m)))),
        h('p', null, 'v' + m.version + ' · ' + T('by ', 'door ') + m.author + ' · ' + m.license),
        m.homepage ? h('p', null, h('a', { href: m.homepage, target: '_blank', rel: 'noopener noreferrer' }, m.homepage)) : null,
        h('p', { class: 'pg-note' }, T('A community game: not made or checked by Playdeck. It runs isolated from your progress and gets no internet access.', 'Een communityspel: niet gemaakt of gecontroleerd door Playdeck. Het draait afgeschermd van je voortgang en krijgt geen internet.')),
        h('div', { class: 'row pack-actions' }, h('button', { class: 'btn primary', onclick: close }, T('OK', 'OK')))));
      root.replaceChildren(
        h('header', { class: 'topbar game-top' }, h('div', { class: 'wrap' },
          h('button', { class: 'icon-btn bordered', 'aria-label': T('Back', 'Terug'), onclick: () => S.go('#/') }, icon('back')),
          h('div', { class: 'game-title' }, h('b', null, nameOf(m)), h('small', null, T('Community game · by ', 'Communityspel · door ') + m.author)),
          h('div', { class: 'spacer' }),
          h('button', { class: 'icon-btn', title: T('About this game', 'Over dit spel'), 'aria-label': T('About this game', 'Over dit spel'), onclick: info }, icon('help')),
          h('button', { class: 'icon-btn', title: T('Restart', 'Opnieuw'), 'aria-label': T('Restart', 'Opnieuw'), onclick: () => { App.sfx.soft(); start(); } }, icon('restart')))),
        h('main', { class: 'game-main pack-main' }, stage));
      window.scrollTo(0, 0);
      session = { hash, destroy: () => { if (run) run.destroy(); clip.close(); } };
      start();
    });
  }

  // leaving the game: the frame goes, and with it everything the pack was running
  window.addEventListener('hashchange', () => { if (session && App.nav.hash() !== session.hash) { session.destroy(); session = null; } });

  S.packsUi = { packs: packsScreen, pack: packScreen, dropped: () => dropped, installUrl, installStarter };
})(window.App);
