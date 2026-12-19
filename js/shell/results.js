/* Results: handles ctx.finish() of every game in one place.
   Records, daily result, duel comparison, rivals, XP, achievements and the end screen. */
(function (App) {
  'use strict';
  const { h, icon } = App;
  const S = App.shell;
  const PR = App.progress;
  const T = App.T;

  const optKey = (o) => Object.keys((o = App.withoutLang(o))).sort().map((k) => k + '=' + o[k]).join('&') || 'std';
  const optLabel = (o) => Object.values(App.withoutLang(o)).map((v) => ({ easy: T('Easy', 'Makkelijk'), normal: T('Normal', 'Normaal'), medium: T('Normal', 'Normaal'), hard: T('Hard', 'Moeilijk'), expert: 'Expert' }[v] || v)).join(' · ');

  /** Share text for the daily challenge, in the style of an emoji result. */
  function dailyText(game, res) {
    const num = App.dayNumber();
    const sq = res.win ? '🟩' : '🟥';
    const grid = res.grid && res.grid.length ? '\n' + res.grid.join('\n') : '';
    return `Playdeck ${game.name} #${num} ${sq} ${PR.formatScore(game, res.score)}${res.hints ? ' · ' + res.hints + ' hint' + (res.hints > 1 ? 's' : '') : ''}${grid}`;
  }

  /** The result as a share image (js/core/sharecard.js). */
  S.shareResultCard = function (game, res, o) {
    o = o || {};
    const kicker = o.mode === 'daily' ? T('Daily challenge #', 'Dagelijkse uitdaging #') + App.dayNumber() : o.mode === 'duel' ? 'Duel' : optLabel(o.options || {}) || App.catLabel(game.cat);
    const big = game.score && res.score != null && res.win ? PR.formatScore(game, res.score) : res.win ? T('Won', 'Gewonnen') : T('Not completed', 'Niet gehaald');
    const sub = [res.win && game.score ? T('Solved', 'Opgelost') : null, res.hints ? res.hints + ' hint' + (res.hints > 1 ? 's' : '') : null, o.record ? T('New record', 'Nieuw record') : null].filter(Boolean).join(' · ');
    const lines = (o.stats || []).filter((x) => x && typeof x[1] !== 'object').map((x) => [String(x[0]), String(x[1])]);
    return App.shareCard.share({ game, kicker, title: game.name, big, sub, grid: res.grid, lines, text: o.mode === 'daily' ? dailyText(game, res) : '' });
  };

  /** Short toast for screens without an end screen of their own (game night, races). */
  S.weekToast = function (prog) {
    const w = prog && prog.week;
    if (w && w.done.length) setTimeout(() => App.toast(T('Weekly task done: ', 'Weektaak voltooid: ') + w.done.map((q) => q.label).join(', ') + ' · +' + w.xp + ' XP'), 1200);
    if (prog && prog.stickers) App.loadStickers().then(() => S.stickerToast && S.stickerToast(prog)); // js/shell/stickers.js
    if (prog && prog.rewards && prog.rewards.length) setTimeout(() => App.toast(T('Level ', 'Niveau ') + prog.after.level + '! ' + T('Unlocked: ', 'Vrijgespeeld: ') + prog.rewards.map((r) => r.name).join(', ')), 2400);
  };

  /** New stickers and rewards from this round (js/core/collection.js): the note from js/shell/stickers.js, or a toast
      once that file is in when it was not loaded yet. A round finished before js/core/collection.js was in has no
      .stickers: they are announced when it loads (App.collection.catchUp). */
  S.stickerLine = function (prog) {
    if (S.stickerNote) return S.stickerNote(prog);
    if (prog && prog.stickers) App.loadStickers().then(() => S.stickerToast && S.stickerToast(prog));
    return null;
  };

  /** Note about weekly tasks completed in this round. */
  S.weekNote = function (prog) {
    const w = prog && prog.week;
    if (!w || !w.done.length) return null;
    return h('div', { class: 'week-note' }, S.art('calendar'),
      h('div', null,
        w.done.map((q) => h('b', null, T('Weekly task done: ', 'Weektaak voltooid: ') + q.label)),
        h('small', null, w.all ? T(`All three done! +${w.xp} XP bonus`, `Alle drie voltooid! +${w.xp} XP bonus`) : '+' + w.xp + T(' XP bonus', ' XP bonus'))));
  };

  S.challenge = function (game, seed, options, res, ghost) {
    const p = App.profile.active();
    const code = App.duel.encode({ game: game.id, seed, options, score: res.score, win: res.win, name: p.name, avatar: p.avatar, ghost: res.win ? ghost : null });
    const lv = optLabel(options);
    const text = res.win
      ? T(`${p.avatar} ${p.name} challenges you to ${game.name}${lv ? ' (' + lv + ')' : ''}: ${PR.formatScore(game, res.score)}. Can you beat that?`, `${p.avatar} ${p.name} daagt je uit voor ${game.name}${lv ? ' (' + lv + ')' : ''}: ${PR.formatScore(game, res.score)}. Kun jij dat verslaan?`)
      : T(`${p.avatar} ${p.name} challenges you to ${game.name}${lv ? ' (' + lv + ')' : ''}. Can you do it?`, `${p.avatar} ${p.name} daagt je uit voor ${game.name}${lv ? ' (' + lv + ')' : ''}. Lukt het jou wel?`);
    S.shareSheet({ title: T('Challenge someone', 'Daag iemand uit'), sub: T('Your opponent plays exactly the same puzzle. Afterwards you both see who won.', 'Je tegenstander speelt exact dezelfde puzzel. Na afloop zien jullie allebei wie er wint.'), text, url: App.duel.link(code), code });
  };

  /** Share dialog with link, QR code and copy button. */
  S.shareSheet = function (o) {
    App.modal((close) => {
      const qr = App.qr && App.qr.svg ? App.qr.svg(o.url, 4) : null;
      return [
        S.art('swords', 'ico-art'),
        h('h2', null, o.title),
        h('p', { class: 'sub' }, o.sub),
        qr ? h('div', { class: 'qr-box', html: qr }) : null,
        h('div', { class: 'code-box' }, h('code', null, o.url)),
        h('div', { class: 'actions' },
          h('button', { class: 'btn', onclick: () => App.share({ text: o.text, url: o.url }).then((r) => r === 'copied' || r === 'shared' ? close() : 0) }, icon('copy'), T('Copy', 'Kopieer')),
          h('button', { class: 'btn primary', onclick: () => App.share({ text: o.text, url: o.url, title: o.title }) }, icon('share'), T('Share', 'Deel'))),
      ];
    });
  };

  S.finish = function (game, ctx, o, hooks) {
    const session = ctx.session, mode = ctx.mode;
    if (session.onFinish) return session.onFinish(o, ctx); // game night and race handle their own finish
    if (mode === 'level') return S.levelFinish(game, ctx, o, hooks);
    if (session.sandbox) return sandboxFinish(game, ctx, o);
    const zen = !!session.zen; // Zen (js/shell/assist.js): XP and history, but no records, duels or leaderboards
    const scored = !!(game.score && o.score != null), hasScore = scored && !zen;
    // win omitted in a game with a score (like Verdubbel without 2048) = completed, not lost
    const res = { win: o.win === undefined && scored ? true : !!o.win, score: o.score, hints: o.hints || 0 };
    if (Array.isArray(o.shareGrid) && o.shareGrid.length) res.grid = o.shareGrid.map(String).slice(0, 12);

    // record per option combination (only when won, for games with a score)
    let record = false, prevBest = null;
    if (hasScore && o.win !== false) {
      const rec = App.records(game.id), k = 'rec:' + optKey(o.options);
      prevBest = rec.get(k, null);
      record = prevBest == null || (game.score.better === 'min' ? o.score < prevBest : o.score > prevBest);
      if (record) rec.set(k, o.score);
      if (prevBest == null) record = false; // the first time does not count as a "new record"
    }

    // daily: only the first attempt counts
    let dailyFirst = false;
    if (mode === 'daily' && !PR.dailyResult(game.id)) {
      PR.setDailyResult(game.id, Object.assign({ at: Date.now() }, res));
      dailyFirst = true;
      if (App.online) App.online.submitDaily(game, res).then(() => friendsLine(game, res)).catch(() => {});
    }

    // duel
    let duelResult = null, rival = null;
    if (mode === 'duel' && session.duel) {
      duelResult = PR.compare(game, res, session.duel);
      rival = PR.recordRival(session.duel.name, duelResult, game.id);
    }

    const prog = PR.record({ game: game.id, mode: zen ? 'zen' : mode === 'daily' && !dailyFirst ? 'solo' : mode, win: res.win, score: zen ? null : res.score, hints: res.hints, options: o.options, record, duelResult, players: o.players, data: o.data, surprise: !!session.surprise });
    const surprised = !!session.surprise;
    session.surprise = false; // the bonus counts once; 'Play again' is a normal round
    hooks.played(res.win);

    const won = duelResult != null ? duelResult > 0 : res.win;
    const lost = duelResult != null ? duelResult < 0 : o.win === false;
    if (zen) { if (App.store.get('zenSound', false)) App.sfx.good(); } else if (won) { App.sfx.win(); App.confetti(); App.vibrate([10, 40, 10]); } else if (lost) { App.sfx.lose(); App.vibrate(30); } else App.sfx.good();

    const stats = (o.stats || []).slice();
    if (hasScore && prevBest != null && !stats.some((s) => s[0] === 'Record' || s[0] === T('Best', 'Record'))) stats.push([T('Best', 'Record'), PR.formatScore(game, record ? o.score : prevBest), record]);

    /** Big two-line call to action with the illustrated swords. */
    const challengeBtn = (title, sub, onclick) => h('button', { class: 'btn accent block challenge-btn', onclick },
      S.art('swords'), h('span', { class: 'cb-text' }, h('b', null, title), h('small', null, sub)), icon('arrowR', 'cb-arrow'));
    const me = App.profile.active();
    App.modal((close) => {
      const title = duelResult != null ? (duelResult > 0 ? T('Duel won', 'Duel gewonnen') : duelResult < 0 ? T('Duel lost', 'Duel verloren') : T('Draw', 'Gelijkspel')) : o.title || (res.win ? T('You won!', 'Gewonnen!') : o.win === false ? T('Too bad', 'Helaas') : T('Done', 'Klaar'));
      const actions = [h('button', { class: 'btn', onclick: () => { close(); hooks.home(); } }, 'Menu')];
      if (mode === 'daily') actions.push(h('button', { class: 'btn primary', onclick: () => { close(); S.go('#/daily'); } }, T('Challenges', 'Uitdagingen')));
      // solo restarts with a new seed: a new round, not the same one again
      else actions.push(h('button', { class: 'btn primary', onclick: () => { close(); if (mode === 'duel') S.go('#/' + game.id); else (o.onAgain || ctx.restart)(); } }, mode === 'duel' ? T('Play solo', 'Speel solo') : o.again || (mode === 'solo' && !o.onAgain ? T('New round', 'Nieuw potje') : T('Play again', 'Nog een keer'))));
      const extra = o.finishExtra ? [].concat(o.finishExtra(close) || []) : [];
      // free play in a game with levels: this round was not a level, so show the way to the levels
      if (mode === 'solo' && !zen && App.levels.has(game)) {
        const lt = App.levels.totals(game), top = App.levels.unlocked(game), allDone = !lt.endless && lt.passed >= lt.count;
        extra.push(h('button', { class: 'btn block lv-from-free', onclick: () => { close(); S.go('#/' + game.id + (allDone ? '/levels' : '/level/' + top)); } },
          S.art('flag', 'sb-art'), h('span', null, allDone ? T('All levels', 'Alle levels') : T(`To level ${top}`, 'Naar level ' + top)), h('small', null, T('This round was free play', 'Dit was een vrij potje'))));
      }
      if (App.duel.canDuel(game) && hasScore && (mode === 'solo' || mode === 'daily'))
        extra.push(challengeBtn(T('Challenge someone', 'Daag iemand uit'), T('Same ' + (game.cat === 'arcade' ? 'game' : 'puzzle') + ', who does better?', (game.cat === 'arcade' ? 'Hetzelfde spel' : 'Dezelfde puzzel') + ', wie doet het beter?'), () => S.challenge(game, ctx.seed, o.options, res, o.ghost)));
      // on to another game in one tap, with the surprise bonus
      if ((mode === 'solo' || mode === 'daily') && S.surprise)
        extra.push(h('button', { class: 'btn block surprise', onclick: () => { close(); (S.surpriseRoll || S.surprise)(); } },
          S.art('dice', 'sb-art'), h('span', null, T('Surprise me', 'Verras me')), h('small', null, `+${PR.SURPRISE_XP} XP`)));
      if (mode === 'daily') {
        const r = PR.dailyResult(game.id);
        extra.push(h('button', { class: 'btn block', onclick: () => App.share({ text: dailyText(game, r), url: location.origin + location.pathname + '#/daily' }) }, icon('share'), T('Share your result', 'Deel je uitslag')));
      }
      if (mode === 'daily' || mode === 'duel' || (mode === 'solo' && !zen && (res.win || hasScore)))
        extra.push(h('button', { class: 'btn block', onclick: () => S.shareResultCard(game, mode === 'daily' ? Object.assign({}, res, PR.dailyResult(game.id) || {}) : res, { mode, options: o.options, stats, record }) }, icon('image'), T('Share as image', 'Deel als plaatje')));
      if ((o.replay || o.replayClip) && S.screens.replay) extra.push(h('button', { class: 'btn block', onclick: () => { close(); S.go('#/replay/' + (o.replayClip ? 'clip/' + o.replayClip : 'local/' + o.replay)); } }, icon('play'), T('Watch replay', 'Kijk de herhaling')));
      // a duel or a game next to each other: keep playing as a group (js/shell/grow.js)
      const pal = mode === 'duel' && session.duel ? session.duel.name : mode === 'nearby' ? session.opponent : null;
      const gp = pal && S.groupPrompt ? S.groupPrompt({ source: mode, names: [pal] }) : null;
      if (gp) extra.push(gp);
      if (mode === 'duel' && session.duel)
        extra.push(challengeBtn(T('Rematch', 'Revanche'), T(`Challenge ${session.duel.name} back`, 'Daag ' + session.duel.name + ' terug uit'), () => { close(); S.go('#/' + game.id); App.toast(T(`Play a round and challenge ${session.duel.name} back`, 'Speel een potje en daag ' + session.duel.name + ' terug uit')); }));

      return [
        S.art(won ? 'trophy' : lost ? 'x' : 'check', 'ico-art'),
        h('h2', null, title),
        o.text ? h('p', { class: 'sub', html: o.text }) : null,
        duelResult != null ? h('div', { class: 'vs' },
          h('div', { class: 'vs-side' + (duelResult > 0 ? ' win' : '') }, App.profile.avatar(me, 40), h('b', null, me.name), h('span', null, res.win ? PR.formatScore(game, res.score) : T('not completed', 'niet gehaald'))),
          h('div', { class: 'vs-mid' }, 'vs'),
          h('div', { class: 'vs-side' + (duelResult < 0 ? ' win' : '') }, App.profile.avatar(session.duel.avatar, 40), h('b', null, session.duel.name), h('span', null, session.duel.win ? PR.formatScore(game, session.duel.score) : T('not completed', 'niet gehaald')))) : null,
        rival ? h('p', { class: 'sub', style: { textAlign: 'center', marginTop: '8px' } }, T(`Head to head: you ${rival.w} – ${rival.l} ${session.duel.name}`, `Onderlinge stand: jij ${rival.w} – ${rival.l} ${session.duel.name}`) + (rival.d ? T(` (${rival.d} ${rival.d === 1 ? 'draw' : 'draws'})`, ` (${rival.d} gelijk)`) : '')) : null,
        mode === 'daily' && !dailyFirst ? h('p', { class: 'sub' }, T('You already played this challenge today; only your first attempt counts.', 'Je had deze uitdaging vandaag al gespeeld; alleen je eerste poging telt.')) : null,
        stats.length ? h('div', { class: 'stats' }, stats.map((s) => h('div', { class: s[2] ? 'new' : '' }, h('span', null, s[0] + (s[2] ? T(' · new', ' · nieuw') : '')), h('b', null, s[1])))) : null,
        surprised ? h('p', { class: 'sub surprise-note' }, T(`Includes a surprise bonus of +${PR.SURPRISE_XP} XP`, `Inclusief een verrassingsbonus van +${PR.SURPRISE_XP} XP`)) : null,
        xpBar(prog),
        prog.newAch.length ? h('div', { class: 'ach-new' }, prog.newAch.map((a) => h('div', { class: 'ach-chip' }, S.medal(a.icon || 'medal'), h('div', null, h('b', null, a.name), h('small', null, a.desc))))) : null,
        S.weekNote(prog),
        S.eventNote ? S.eventNote(prog) : null,
        S.stickerLine(prog), // sticker book
        S.gameVote ? S.gameVote(game, { compact: true }) : null, // thumbs up or down (js/shell/votes.js)
        zen ? h('p', { class: 'sub zen-note' }, T('Zen round: XP counts, your records stay as they were.', 'Zen-potje: XP telt, je records blijven zoals ze waren.')) : null,
        mode === 'daily' && dailyFirst ? (friendsEl = h('button', { type: 'button', class: 'streak-note friends-note', hidden: true, onclick: () => { App.store.set('dailyScope', 'friends'); close(); S.go('#/daily'); } })) : null,
        mode === 'daily' && dailyFirst ? groupNotes(close) : null,
        mode === 'daily' && prog.streakUp ? h('div', { class: 'streak-note' }, S.art('flame'), T(`Streak: ${prog.streak} ${prog.streak === 1 ? 'day' : 'days'}`, `Reeks: ${prog.streak} ${prog.streak === 1 ? 'dag' : 'dagen'}`)) : null,
        h('div', { class: 'actions' }, actions),
        extra.length ? h('div', { class: 'actions col' }, extra) : null,
      ];
    });
  };

  /** The end of a Sandbox round: what happened, but no records, XP, achievements or weekly tasks. */
  function sandboxFinish(game, ctx, o) {
    const hasScore = game.score && o.score != null;
    const win = o.win === undefined && hasScore ? true : !!o.win;
    if (win) App.sfx.win(); else App.sfx.good();
    const stats = (o.stats || []).filter((x) => x && typeof x[1] !== 'object');
    App.modal((close) => [
      S.art(win ? 'trophy' : 'check', 'ico-art'),
      h('h2', null, o.title || (win ? T('You won!', 'Gewonnen!') : o.win === false ? T('Too bad', 'Helaas') : T('Done', 'Klaar'))),
      o.text ? h('p', { class: 'sub', html: o.text }) : null,
      stats.length ? h('div', { class: 'stats' }, stats.map((x) => h('div', null, h('span', null, x[0]), h('b', null, x[1])))) : null,
      h('p', { class: 'sub sandbox-note' }, T("Sandbox: this round doesn't count for records, XP or achievements.", 'Zandbak: dit potje telt niet voor records, XP of prestaties.')),
      h('div', { class: 'actions' },
        h('button', { class: 'btn', onclick: () => { close(); S.go('#/' + game.id); } }, T('Normal game', 'Normaal spel')),
        h('button', { class: 'btn primary', onclick: () => { close(); (o.onAgain || ctx.restart)(); } }, o.again || T('Play again', 'Nog een keer'))),
    ]);
  }

  /** After a daily result: where you stand among your friends and in each of your groups today, filled in once the
      server has it. A tap opens that leaderboard on the daily screen. */
  let friendsEl = null, groupsEl = null, closeResult = null;
  const ordinal = (n) => (App.lang === 'nl' ? n + 'e' : n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th'));
  function groupNotes(close) {
    closeResult = close;
    groupsEl = h('div', { class: 'group-notes', hidden: true });
    return groupsEl;
  }
  function groupLines(game) {
    const el = groupsEl;
    App.online.groups.cached().slice(0, 3).forEach((grp) => {
      App.online.groups.daily(grp.id, game).then((f) => {
        const me = f.done.find((r) => r.me);
        if (!me || f.total <= 1 || !el || !el.isConnected) return;
        const where = grp.name;
        el.append(h('button', { type: 'button', class: 'streak-note friends-note', onclick: () => { App.store.set('dailyScope', 'g:' + grp.id); if (closeResult) closeResult(); S.go('#/daily'); } },
          S.groupArt(grp), h('span', null, me.rank === 1 ? T(`Best in ${where} so far today`, `Beste van ${where} tot nu toe vandaag`) : T(`${ordinal(me.rank)} of ${f.total} in ${where} today`, `${ordinal(me.rank)} van ${f.total} in ${where} vandaag`))));
        el.hidden = false;
      }).catch(() => {});
    });
  }
  function friendsLine(game, res) {
    if (!res.win) return;
    groupLines(game);
    App.online.friendsDaily(game).then((f) => {
      const me = f && f.done.find((r) => r.me);
      if (!me || f.total <= 1 || !friendsEl || !friendsEl.isConnected) return;
      const n = f.total, ord = ordinal(me.rank);
      friendsEl.replaceChildren(S.art('friends'), h('span', null, me.rank === 1 ? T(`Best of ${n} friends so far today`, `Beste van ${n} vrienden tot nu toe vandaag`) : T(`${ord} of ${n} friends so far today`, `${ord} van ${n} vrienden tot nu toe vandaag`)));
      friendsEl.hidden = false;
    }).catch(() => {});
  }

  /** A small picture of a level reward (js/core/progress.js): the avatar, a frame on your avatar, a colour swatch,
      a shield or a crown. */
  S.rewardArt = function (r, size) {
    const z = size || 34;
    if (r.kind === 'avatar') return App.profile.avatar({ avatar: r.id, color: App.profile.active().color }, z);
    if (r.kind === 'frame') { const a = App.profile.avatar(App.profile.active(), z - 8); a.classList.add('fr-' + r.id); return h('span', { class: 'rw-fr' }, a); }
    return h('span', { class: 'rw-ic rw-' + r.kind, style: { width: z + 'px', height: z + 'px', background: r.kind === 'theme' ? 'var(--acc-' + r.id + ')' : null }, 'aria-hidden': 'true' },
      icon(r.kind === 'shield' ? 'shield' : r.kind === 'title' ? 'crown' : 'star'));
  };
  /** Under the XP bar: what the new level unlocked (with a button to use it), or else what the next one gives;
      the first win of the day and a streak shield that was used up. */
  function levelNote(prog) {
    const out = [];
    if (prog.firstWin) out.push(h('p', { class: 'xp-extra' }, icon('sun'), T(`First win of the day: +${prog.firstWin} XP included`, `Eerste winst van de dag: +${prog.firstWin} XP inbegrepen`)));
    if (prog.shieldUsed) out.push(h('p', { class: 'xp-extra shield' }, icon('shield'), prog.shieldUsed === 1 ? T('A streak shield saved your streak!', 'Een reeksschild heeft je reeks gered!') : T(`${prog.shieldUsed} streak shields saved your streak!`, `${prog.shieldUsed} reeksschilden hebben je reeks gered!`)));
    const rw = prog.rewards || [];
    if (rw.length) {
      const usable = rw.filter((r) => r.kind === 'avatar' || r.kind === 'frame' || r.kind === 'theme');
      out.push(h('div', { class: 'lv-reward' },
        h('b', { class: 'lv-reward-h' }, T('Unlocked', 'Vrijgespeeld')),
        rw.map((r) => h('div', { class: 'lv-reward-row' }, S.rewardArt(r, 34), h('span', null, h('b', null, r.name), h('small', null, r.desc)))),
        h('span', { class: 'lv-reward-act' },
          usable.length ? h('button', { class: 'btn sm', onclick: (e) => {
            usable.forEach((r) => App.progress.useReward(r.kind, r.id));
            e.currentTarget.replaceChildren(icon('check'), T('In use', 'In gebruik'));
            e.currentTarget.disabled = true;
          } }, usable.length > 1 ? T('Use them', 'Gebruik ze') : T('Use it', 'Gebruik het')) : null,
          h('button', { class: 'btn sm', onclick: () => { document.querySelectorAll('.modal-bg').forEach((m) => m.remove()); S.go('#/profile/levels'); } }, T('All rewards', 'Alle beloningen')))));
    } else if (prog.next && prog.after) {
      const togo = App.progress.xpForLevel(prog.next.level) - prog.after.xp;
      out.push(h('p', { class: 'xp-next' }, S.rewardArt(prog.next.rewards[0], 22),
        h('span', null, T(`${App.fmtNum(togo)} XP to level ${prog.next.level}: `, `Nog ${App.fmtNum(togo)} XP tot niveau ${prog.next.level}: `), h('b', null, prog.next.rewards.map((r) => r.name).join(' + ')))));
    }
    return out;
  }

  /** End screen XP: counts up; a new level gets 'Level up!', confetti and a fanfare in place (no layout shift). */
  S.xpBar = xpBar;
  function xpBar(prog) {
    const fill = h('i', { style: { width: Math.round(prog.before.pct * 100) + '%' } });
    const lvlUp = prog.after.level > prog.before.level;
    const calm = App.reducedMotion();
    const levelText = (lv) => T('Level ', 'Niveau ') + lv.level + ' · ' + lv.title;
    const gain = h('b', { 'aria-hidden': 'true' }, '+' + (calm ? prog.xp : 0) + ' XP');
    const label = h('span', { 'aria-hidden': 'true' }, levelText(calm ? prog.after : prog.before));
    const el = h('div', { class: 'xp' + (lvlUp && calm ? ' lvl-up' : '') },
      h('div', { class: 'xp-top' }, gain, label,
        h('span', { class: 'xp-sr' }, '+' + prog.xp + ' XP · ' + (lvlUp ? T('Level up! ', 'Nieuw niveau! ') : '') + levelText(prog.after))),
      h('div', { class: 'xp-bar' }, fill),
      levelNote(prog));
    if (!calm && prog.xp > 0) {
      const t0 = performance.now() + 120, dur = Math.min(900, 300 + prog.xp * 6);
      const tick = (now) => {
        if (!el.isConnected && now > t0 + 200) return; // closed
        const k = Math.min(1, Math.max(0, (now - t0) / dur));
        gain.textContent = '+' + Math.round(prog.xp * (1 - Math.pow(1 - k, 3))) + ' XP';
        if (k < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
    setTimeout(() => (fill.style.width = (lvlUp ? 100 : Math.round(prog.after.pct * 100)) + '%'), 120);
    if (lvlUp) setTimeout(() => {
      fill.style.transition = 'none'; fill.style.width = '0%'; void fill.offsetWidth; fill.style.transition = ''; fill.style.width = Math.round(prog.after.pct * 100) + '%';
      if (calm || !el.isConnected) return;
      label.textContent = T('Level up! ', 'Nieuw niveau! ') + levelText(prog.after);
      el.classList.add('lvl-up');
      App.sfx.levelUp();
      App.confetti();
      App.vibrate([12, 30, 12, 30, 24]);
    }, 900);
    return el;
  }
})(window.App);
