/* Sticker book on screen: #/stickers (a grid per category, the rewards and what unlocks them), the note on the end
   screen and the toast after a round without one. The model (tiers, unlocks, the hook in App.progress.record) is
   js/core/collection.js. Also the card on the home screen and the profile (S.stickerCard), which appears once this is in.
   Loaded after js/core/collection.js while idle after the start (App.loadStickers in js/core/loader.js) and at the
   latest when #/stickers opens (js/shell/screens.js). */
(function (App) {
  'use strict';
  const { h, icon } = App;
  const S = App.shell;
  const T = App.T;
  const C = App.collection;
  if (!C) return;
  // css/stickers.css normally comes with App.loadStickers (js/core/loader.js), before this file runs
  if (!document.querySelector('link[data-stickers]')) document.head.appendChild(h('link', { rel: 'stylesheet', href: 'css/stickers.css', 'data-stickers': '' }));

  /** A tier as pips (one to three) and its name: the tier never rests on colour alone. */
  const badge = (t) => h('span', { class: 'stk-tier t' + t },
    h('span', { class: 'stk-pips', 'aria-hidden': 'true' }, [1, 2, 3].map((i) => h('i', { class: i <= t ? 'on' : '' }))), C.TIERS[t].name);

  /** What earns the next tier of game g. */
  function hint(g, t, s) {
    if (!t) return T('Play a round', 'Speel een potje');
    const lv = C.hasLevels(g);
    if (t === 1) return lv ? T('Win a round or clear a level', 'Win een potje of haal een level') : T('Win a round', 'Win een potje');
    const p = C.goldProgress(g, s);
    return lv ? T(`Clear ${p.need} levels (${p.have}/${p.need})`, `Haal ${p.need} levels (${p.have}/${p.need})`) : T(`Win ${p.need} rounds (${p.have}/${p.need})`, `Win ${p.need} potjes (${p.have}/${p.need})`);
  }

  /** What each tier of game g takes, with whether it is earned: the steps on a sticker's card. */
  function steps(g, t, s) {
    const lv = C.hasLevels(g), p = C.goldProgress(g, s);
    return [
      { t: 1, text: T('Play a round', 'Speel een potje') },
      { t: 2, text: lv ? T('Win a round or clear a level', 'Win een potje of haal een level') : T('Win a round', 'Win een potje') },
      { t: 3, text: lv ? T(`Clear ${p.need} levels`, `Haal ${p.need} levels`) : T(`Win ${p.need} rounds`, `Win ${p.need} potjes`), p },
    ].map((x) => Object.assign(x, { done: t >= x.t }));
  }
  /** A slight tilt per game, always the same: stickers stuck on by hand. */
  const tilt = (id) => { let n = 0; for (const c of id) n = (n * 31 + c.charCodeAt(0)) | 0; return ((Math.abs(n) % 7) - 3) * 1.2; };

  /** One sticker on a page: the game's art stuck on (a printed spot while not earned), its name and tier.
      Opens its card with what earns the next tier and a button to play. */
  const sticker = (x, s) => h('li', { class: 'stk' + (x.tier ? ' t' + x.tier : ' off'), style: { '--tilt': tilt(x.game.id) + 'deg' }, dataset: { game: x.game.id } },
    h('button', { class: 'stk-btn', dataset: { warm: x.game.id }, onclick: () => card(x, s) },
      h('span', { class: 'stk-art' }, S.gameIcon(x.game), x.tier ? h('i', { class: 'stk-seal', 'aria-hidden': 'true' }, icon('starFill')) : h('i', { class: 'stk-lock', 'aria-hidden': 'true' }, icon('lock'))),
      h('b', { class: 'stk-name' }, x.game.name),
      x.tier ? badge(x.tier) : h('span', { class: 'stk-tier t0' }, T('Not yet', 'Nog niet')),
      x.tier < 3 ? h('span', { class: 'stk-sr' }, ' · ' + (x.tier ? T('Next: ', 'Volgende: ') : '') + hint(x.game, x.tier, s)) : null));

  /** The card of a sticker: big, its three tiers ticked off (with progress towards gold), and Play. */
  function card(x, s) {
    const g = x.game;
    App.sfx.soft();
    App.modal((close) => h('div', { class: 'bk-card', lang: App.lang },
      h('div', { class: 'bk-card-paper' },
        h('span', { class: 'stk bk-card-stk' + (x.tier ? ' t' + x.tier : ' off'), style: { '--tilt': tilt(g.id) + 'deg' } }, h('span', { class: 'stk-art' }, S.gameIcon(g))),
        h('h2', null, g.name),
        h('p', { class: 'bk-card-cat' }, S.catTag(g.cat), x.tier ? badge(x.tier) : h('span', { class: 'stk-tier t0' }, icon('lock'), T('Not collected yet', 'Nog niet verzameld')))),
      h('ol', { class: 'bk-steps' }, steps(g, x.tier, s).map((st) => h('li', { class: (st.done ? 'done ' : '') + 't' + st.t },
        h('span', { class: 'bk-step-ic', 'aria-hidden': 'true' }, st.done ? icon('check') : String(st.t)),
        h('span', { class: 'bk-step-txt' }, h('b', null, C.TIERS[st.t].name), h('span', null, st.text),
          st.p && !st.done ? h('span', { class: 'bk-step-bar' }, h('span', { class: 'progress', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(st.p.need), 'aria-valuenow': String(Math.min(st.p.have, st.p.need)), 'aria-label': C.TIERS[3].name },
            h('i', { style: { width: Math.min(100, (st.p.have / st.p.need) * 100) + '%' } })), h('small', null, st.p.have + ' / ' + st.p.need)) : null),
        h('span', { class: 'stk-sr' }, st.done ? T(' (done)', ' (gehaald)') : '')))),
      h('div', { class: 'actions' }, h('button', { class: 'btn primary block', onclick: () => { close(); S.stickersAt = g.id; S.go('#/' + g.id); } }, icon('play'), x.tier ? T('Play', 'Spelen') : T('Play for this sticker', 'Speel voor deze sticker')))));
  }

  const PER_PAGE = 9;
  /** The pages of a category, 9 stickers each, with its washi-tape heading, count and full set. */
  function catPages(cat, list, s) {
    const n = list.filter((x) => x.tier).length, set = Math.min(...list.map((x) => x.tier)), parts = Math.ceil(list.length / PER_PAGE);
    return Array.from({ length: parts }, (_, i) => h('section', { class: 'bk-page stk-cat' + (i ? ' more' : ''), dataset: { cat }, style: { '--c': App.CATS[cat].color }, 'aria-label': App.catLabel(cat) + (parts > 1 ? ' ' + (i + 1) + '/' + parts : '') },
      h('header', { class: 'bk-ph' },
        h('h2', { class: 'bk-tape' }, App.catLabel(cat), parts > 1 && i ? h('small', null, ' ' + T('(continued)', '(vervolg)')) : null),
        h('span', { class: 'bk-ph-n' }, n + ' / ' + list.length),
        set && !i ? h('span', { class: 'stk-set' }, icon('check'), T('Full set: ', 'Complete set: ') + C.TIERS[set].name) : null),
      h('ul', { class: 'stk-grid' }, list.slice(i * PER_PAGE, (i + 1) * PER_PAGE).map((x) => sticker(x, s)))));
  }

  /** The rewards: frames and colours, each with the count that unlocks it. Picking one applies it at once. */
  function rewards(st) {
    const box = h('section', { class: 'bk-page stk-rewards', 'aria-labelledby': 'stk-rw-h' });
    const draw = (focusKey) => {
      const p = App.profile.active();
      const opt = (kind, u) => {
        const id = u ? u.id : null, open = !u || st.count >= u.at, on = C.chosen(kind) === id, key = kind + '-' + (id || 'none');
        const preview = kind === 'frame' ? h('span', { class: 'stk-prev' }, C.frame(App.profile.avatar(p, 34), id))
          : h('span', { class: 'stk-swatch', 'aria-hidden': 'true', style: { background: 'var(--acc-' + (id || 'sun') + ')' } }, icon('star'));
        return h('button', { class: 'stk-opt' + (on ? ' on' : '') + (open ? '' : ' locked'), 'aria-pressed': String(on), 'aria-disabled': open ? null : 'true', dataset: { key },
          onclick: () => {
            if (!open) return App.toast(T(`Collect ${u.at} stickers to unlock this.`, `Verzamel ${u.at} stickers om dit vrij te spelen.`));
            C.choose(kind, id);
            draw(key);
          } },
          preview,
          h('b', null, u ? u.name : kind === 'frame' ? T('No frame', 'Geen kader') : T('Sunshine colour', 'Zonnegeel')),
          h('small', null, on ? [icon('check'), T('In use', 'In gebruik')] : open ? (u ? T(`Unlocked at ${u.at}`, `Vrij bij ${u.at}`) : T('Default', 'Standaard')) : [icon('lock'), T(`At ${u.at} stickers`, `Bij ${u.at} stickers`)]));
      };
      const group = (kind, title) => h('div', { class: 'stk-group' }, h('h3', { id: 'stk-g-' + kind }, title),
        h('div', { class: 'stk-opts', role: 'group', 'aria-labelledby': 'stk-g-' + kind }, [null].concat(C.UNLOCKS.filter((u) => u.kind === kind)).map((u) => opt(kind, u))));
      box.replaceChildren(
        h('header', { class: 'bk-ph' }, h('h2', { class: 'bk-tape', id: 'stk-rw-h' }, T('Rewards', 'Beloningen')), h('span', { class: 'bk-ph-n' }, st.count + ' / ' + st.total)),
        h('p', { class: 'bk-note' }, T('More stickers unlock frames for your avatar and colours for the app. They change how things look, nothing else.', 'Meer stickers spelen kaders voor je avatar en kleuren voor de app vrij. Ze veranderen alleen hoe het eruitziet.')),
        group('frame', T('Avatar frame', 'Avatarkader')),
        group('theme', T('App colour', 'Appkleur')));
      const f = focusKey && box.querySelector('[data-key="' + focusKey + '"]');
      if (f) f.focus();
    };
    draw();
    return box;
  }

  /* ---------- #/stickers: a book ----------
     A cover (the app colour, your name and avatar, the count and the next reward), a page or more per category with
     the stickers stuck on paper, and the rewards at the back. The pages sit side by side in a scroller that snaps:
     swipe, the arrows below, the arrow keys or the index tabs above turn them. Two pages at a time on a wide screen.
     S.stickersAt (a game id) opens the book on its page, S.stickersFresh also sticks that sticker on with a bounce. */
  S.screens.stickers = function (root) {
    const s = App.progress.stats(), st = C.state(s), p = App.profile.active();
    const per = [3, 2, 1].map((t) => [t, st.games.filter((x) => x.tier === t).length]);
    const cats = Object.keys(App.CATS).map((c) => [c, st.games.filter((x) => x.game.cat === c).sort((a, b) => a.game.name.localeCompare(b.game.name, App.locale))]).filter(([, l]) => l.length);
    const back = S.stickersBack || '#/';
    const reduce = () => App.reducedMotion && App.reducedMotion();

    const pages = h('div', { class: 'bk-pages', tabindex: '0', role: 'region', 'aria-roledescription': T('book', 'boek'), 'aria-label': T('Sticker book: swipe or use the arrow keys to turn the pages', 'Stickerboek: veeg of gebruik de pijltjestoetsen om te bladeren') });
    const turn = (dir) => pages.scrollBy({ left: dir * pages.clientWidth, behavior: reduce() ? 'auto' : 'smooth' });
    const goTo = (el, smooth) => el && pages.scrollTo({ left: el.offsetLeft, behavior: smooth && !reduce() ? 'smooth' : 'auto' });

    const cover = h('section', { class: 'bk-page bk-cover', 'aria-label': T('Cover', 'Omslag') },
      h('div', { class: 'bk-cover-in stk-head' },
        h('span', { class: 'bk-cover-av' }, C.frame(App.profile.avatar(p, 64))),
        h('h2', { class: 'bk-title' }, T('Sticker book', 'Stickerboek'), h('small', null, T('of ', 'van ') + ((p && p.name) || T('you', 'jou')))),
        h('div', { class: 'ach-sum-n bk-count' }, h('b', null, st.count), h('span', null, ' / ' + st.total), h('small', null, T(' stickers', ' stickers'))),
        h('div', { class: 'progress', 'aria-hidden': 'true' }, h('i', { style: { width: (st.total ? (st.count / st.total) * 100 : 0) + '%' } })),
        h('ul', { class: 'stk-legend', 'aria-label': T('Your stickers per tier', 'Je stickers per niveau') }, per.map(([t, n]) => h('li', null, badge(t), h('b', null, n)))),
        h('p', { class: 'stk-next' }, st.next ? T(`Next reward at ${st.next.at} stickers: ${st.next.name}`, `Volgende beloning bij ${st.next.at} stickers: ${st.next.name}`) : T('You unlocked every reward.', 'Je hebt alle beloningen vrijgespeeld.')),
        h('p', { class: 'bk-rules' }, T(`Every game has a sticker. Bronze: play a round. Silver: win a round or clear a level. Gold: win ${C.GOLD_WINS} rounds, or clear ${C.GOLD_LEVELS} levels in a game with levels. Tap a sticker to see what it takes.`,
          `Elk spel heeft een sticker. Brons: speel een potje. Zilver: win een potje of haal een level. Goud: win ${C.GOLD_WINS} potjes, of haal ${C.GOLD_LEVELS} levels in een spel met levels. Tik op een sticker om te zien wat ervoor nodig is.`)),
        h('button', { class: 'btn bk-open', onclick: () => turn(1) }, T('Open the book', 'Open het boek'), icon('arrowR'))));
    const catEls = cats.map(([c, list]) => [c, catPages(c, list, s)]);
    const rw = rewards(st);
    const all = [cover].concat(...catEls.map(([, l]) => l), rw);
    all.forEach((el, i) => el.appendChild(h('footer', { class: 'bk-folio', 'aria-hidden': 'true' }, i ? String(i) : '')));
    pages.append(...all);

    // the index: a tab per category (its colour and count) that opens its first page, and the rewards
    const tab = (label, el, extra, color) => h('button', { class: 'bk-tab', style: color ? { '--c': color } : null, onclick: () => goTo(el, true) }, color ? h('i', { class: 'stk-sw', style: { background: color } }) : null, h('span', null, label), extra ? h('small', null, extra) : null);
    const tabs = h('nav', { class: 'bk-tabs', 'aria-label': T('Contents', 'Inhoud') },
      tab(T('Cover', 'Omslag'), cover),
      catEls.map(([c, l]) => { const list = cats.find((x) => x[0] === c)[1]; return tab(App.catLabel(c), l[0], list.filter((x) => x.tier).length + '/' + list.length, App.CATS[c].color); }),
      tab(T('Rewards', 'Beloningen'), rw));
    const tabFor = (el) => { const i = el === rw ? catEls.length + 1 : el === cover ? 0 : catEls.findIndex(([, l]) => l.includes(el)) + 1; return tabs.children[i]; };

    const prev = h('button', { class: 'icon-btn bordered bk-prev', 'aria-label': T('Previous page', 'Vorige bladzijde'), onclick: () => turn(-1) }, icon('back'));
    const next = h('button', { class: 'icon-btn bordered bk-next', 'aria-label': T('Next page', 'Volgende bladzijde'), onclick: () => turn(1) }, icon('back'));
    const where = h('span', { class: 'bk-where', 'aria-live': 'polite' });
    // what is open: the page counter, the arrows and the index tab follow the scroller
    let shown = -1;
    const sync = () => {
      const w = all[1].offsetLeft - all[0].offsetLeft || pages.clientWidth || 1, i = Math.round(pages.scrollLeft / w), vis = Math.max(1, Math.round(pages.clientWidth / w));
      if (i === shown) return;
      shown = i;
      const last = Math.min(all.length - 1, i + vis - 1);
      const of = T(' of ', ' van ') + (all.length - 1);
      where.textContent = i === 0 ? T('Cover', 'Omslag') + (last > 0 ? T(' · page 1', ' · bladzijde 1') + of : '') : T('Page ', 'Bladzijde ') + (last > i ? i + '–' + last : i) + of;
      prev.disabled = i <= 0;
      next.disabled = i + vis >= all.length;
      const t = tabFor(all[Math.min(last, Math.max(i, vis > 1 && i === 0 ? 1 : i))]);
      [...tabs.children].forEach((b) => b.removeAttribute('aria-current'));
      if (t) { t.setAttribute('aria-current', 'true'); if (tabs.scrollWidth > tabs.clientWidth) tabs.scrollTo({ left: t.offsetLeft - tabs.clientWidth / 2 + t.offsetWidth / 2, behavior: 'auto' }); }
      S.stickersPage = i;
    };
    let raf = 0;
    // one page or a spread: a turned phone or a resized window recounts
    // in the next frame, not inside the observer (WebKit reports a "ResizeObserver loop")
    if (self.ResizeObserver) new ResizeObserver(() => requestAnimationFrame(() => { shown = -1; sync(); })).observe(pages);
    pages.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; sync(); }); }, { passive: true });
    pages.addEventListener('keydown', (e) => {
      if (e.target !== pages) return;
      const d = { ArrowRight: 1, ArrowLeft: -1, PageDown: 1, PageUp: -1 }[e.key];
      if (d) { e.preventDefault(); turn(d); } else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); goTo(e.key === 'Home' ? cover : rw, true); }
    });

    S.page(root, T('Sticker book', 'Stickerboek'), T(`${st.count} / ${st.total} stickers`, `${st.count} / ${st.total} stickers`), [
      h('div', { class: 'bk', lang: App.lang },
        tabs,
        h('div', { class: 'bk-book' }, pages),
        h('div', { class: 'bk-ctrl' }, prev, where, next)),
    ], { back: () => { S.stickersBack = null; S.stickersPage = null; S.go(back); } });
    const wrap = root.querySelector('.page-wrap');
    if (wrap) wrap.classList.add('bk-wrap');

    // open where you were, or on the page of a sticker just earned (and stick it on)
    const at = S.stickersAt && pages.querySelector('.stk[data-game="' + S.stickersAt + '"]');
    const fresh = S.stickersFresh;
    S.stickersAt = S.stickersFresh = null;
    const startPage = at ? at.closest('.bk-page') : all[S.stickersPage || 0];
    goTo(startPage, false);
    sync();
    if (at && fresh && !reduce()) requestAnimationFrame(() => at.classList.add('fresh'));
  };

  /* ---------- after a round ---------- */
  const open = (x) => {
    document.querySelectorAll('.modal-bg').forEach((m) => m.remove());
    S.stickersBack = App.nav.hash();
    // the book opens on the page of the new sticker and sticks it on
    const g = x && x.got && x.got[0];
    S.stickersAt = g ? g.game.id : null;
    S.stickersFresh = !!g;
    S.go('#/stickers');
  };
  const lines = (x) => x.got.map((g) => (g.was ? T('Sticker upgraded: ', 'Sticker verbeterd: ') : T('New sticker: ', 'Nieuwe sticker: ')) + g.game.name + ' · ' + C.TIERS[g.tier].name)
    .concat(x.unlocks.map((u) => T('Unlocked: ', 'Vrijgespeeld: ') + u.name));
  /** A reward unlocked: a fanfare and confetti (none with reduced motion, see App.confetti) once the XP has counted up. */
  function celebrate() {
    setTimeout(() => { App.sfx.levelUp(); App.confetti(); App.vibrate([12, 30, 12, 30, 24]); }, 1100);
  }
  /** Note on the end screen: the new or better sticker, rewards it unlocked (with a button to use them) and the count. */
  S.stickerNote = function (prog) {
    const x = prog && prog.stickers;
    if (!x) return null;
    if (x.unlocks.length) celebrate();
    const use = x.unlocks.length ? h('button', { class: 'btn sm', onclick: (e) => {
      x.unlocks.forEach((u) => C.choose(u.kind, u.id));
      e.currentTarget.replaceChildren(icon('check'), T('In use', 'In gebruik'));
      e.currentTarget.disabled = true;
    } }, x.unlocks.length > 1 ? T('Use them', 'Gebruik ze') : T('Use it', 'Gebruik het')) : null;
    return h('div', { class: 'week-note stk-note' + (x.unlocks.length ? ' unlock' : '') },
      x.got.length ? h('span', { class: 'stk-note-art t' + x.got[0].tier }, S.gameIcon(x.got[0].game)) : S.art('stickers'),
      h('div', null,
        lines(x).map((l) => h('b', null, l)),
        h('small', null, T(`${x.count} of ${x.total} stickers`, `${x.count} van ${x.total} stickers`) + (x.next ? T(` · next reward at ${x.next.at}`, ` · volgende beloning bij ${x.next.at}`) : '')),
        h('span', { class: 'stk-note-act' }, use, h('button', { class: 'btn sm', onclick: () => open(x) }, T('Sticker book', 'Stickerboek')))));
  };
  /** The same as a toast, for rounds without an end screen of their own (online, nearby, game night). */
  S.stickerToast = function (prog) {
    const x = prog && prog.stickers;
    if (!x) return;
    if (x.unlocks.length) celebrate();
    setTimeout(() => App.toast(lines(x).join(' · '), 4000, { label: T('Sticker book', 'Stickerboek'), run: () => open(x) }), 2400);
  };

  /* ---------- home screen and profile ---------- */
  /** Stickers so far and the next reward. Opens #/stickers. */
  S.stickerCard = function () {
    const st = C.state(), nx = st.next;
    return h('button', { class: 'stk-card', style: { '--m': 'var(--hi)' }, onclick: () => { S.stickersBack = App.nav.hash() || '#/'; S.stickersPage = null; S.go('#/stickers'); } },
      S.art('stickers', 'ev-art'),
      h('span', { class: 'ev-txt' }, h('b', null, T('Sticker book', 'Stickerboek')),
        h('small', null, T(`${st.count} / ${st.total} stickers`, `${st.count} / ${st.total} stickers`) + (nx ? T(` · next reward at ${nx.at}`, ` · volgende beloning bij ${nx.at}`) : T(' · every reward unlocked', ' · alle beloningen vrijgespeeld')))),
      icon('arrowR', 'chev'));
  };
  // the card appears as soon as this file is in: draw the home screen again, unless someone is typing or in a dialog
  const typing = document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
  if (document.querySelector('main.home .home-side') && !typing && !document.querySelector('.modal-bg') && S.render) S.render();

  // rounds finished before js/core/collection.js was in: their stickers and collecting achievements, as a toast
  const missed = C.missed;
  C.missed = null;
  if (missed) {
    if (missed.stickers) S.stickerToast(missed);
    if (missed.newAch.length) setTimeout(() => App.toast(T('Achievement: ', 'Prestatie: ') + missed.newAch.map((a) => a.name).join(', '), 4000), 1200);
  }

})(window.App);
