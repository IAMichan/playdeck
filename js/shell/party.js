/* Game night: 2 to 8 players play a series of rounds on one device.
   - Games with players (board games etc.) are played together (session.mode 'local').
   - Puzzles and arcade games with a score are played by all players in turn with the same seed.
   Points after every round (3/2/1), a podium at the end. S.pickPlayers also lives here.
   Tournaments (#/tournament) and replays (#/replay) are loaded on demand from js/shell/tournament.js and
   js/shell/replay.js (with css/<name>.css), so they cost nothing at startup; their routes and the home screen
   reminder of a tournament in progress live here. */
(function (App) {
  'use strict';
  const { h, icon } = App;
  const S = App.shell;
  const PR = App.progress;
  const T = App.T;
  const POINTS = [3, 2, 1];
  const GUEST_AV = ['🐻', '🐰', '🦝', '🐮', '🐷', '🐵', '🐔', '🦦'];

  /* ---------- saved groups of players (on this device) ----------
     "Family", "Friday club": the players you often play with, so you pick them with one tap instead of adding the
     same guests every time. Stored as { id, name, icon, players: [{ profile?, name, avatar, color }], used } under
     'player-groups' (synced like 'party:last'). A profile member follows that profile (its name and avatar today);
     one whose profile was deleted comes back as a guest with the saved name. */
  const GROUPS_KEY = 'player-groups';
  const MAX_GROUPS = 24;
  const groups = {
    list: () => (App.store.get(GROUPS_KEY, null) || []).filter((g) => g && g.id && Array.isArray(g.players)),
    put(list) { App.store.set(GROUPS_KEY, list.slice(0, MAX_GROUPS)); },
    /** A group's members as picker entries (profiles as they are now, guests with a fresh id). */
    members(g) {
      const profiles = App.profile.list();
      return g.players.map((m, i) => {
        const p = m.profile && profiles.find((x) => x.id === m.profile);
        return p ? { id: p.id, name: p.name, avatar: p.avatar, color: p.color, profile: p.id }
          : { id: 'g' + Date.now().toString(36) + i, name: m.name, avatar: m.avatar || GUEST_AV[i % GUEST_AV.length], color: m.color || App.profile.COLORS[(i + 3) % 8], guest: true };
      });
    },
    /** What is saved of a chosen player. */
    pack: (players) => players.map((p) => (p.profile ? { profile: p.profile, name: p.name, avatar: p.avatar, color: p.color } : { name: p.name, avatar: p.avatar, color: p.color })),
    /** The same people, in any order: a profile by its id, a guest by name. */
    same(g, players) {
      const key = (p) => (p.profile ? 'p:' + p.profile : 'g:' + String(p.name || '').trim().toLowerCase());
      const a = g.players.map(key).sort(), b = players.map(key).sort();
      return a.length === b.length && a.every((k, i) => k === b[i]);
    },
    /** An icon (S.PLAYER_GROUP_ICONS in js/shell/uiart.js) that no group uses yet, so new groups look different. */
    freeIcon() {
      const taken = new Set(groups.list().map((g) => g.icon));
      const free = (S.PLAYER_GROUP_ICONS || []).find(([k]) => !taken.has(k));
      return free ? free[0] : 'friends';
    },
    save(name, players, icon) {
      const g = { id: 'grp' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36), name: String(name).trim().slice(0, 30), icon: icon || groups.freeIcon(), players: groups.pack(players), used: Date.now() };
      groups.put([g, ...groups.list()]);
      return g;
    },
    update(id, patch) {
      const list = groups.list();
      const g = list.find((x) => x.id === id);
      if (!g) return null;
      if (patch.players) patch = Object.assign({}, patch, { players: groups.pack(patch.players) });
      Object.assign(g, patch);
      groups.put(list);
      return g;
    },
    remove(id) { groups.put(groups.list().filter((g) => g.id !== id)); },
    /** The group used last (picked, saved or changed): a new player picker starts with it. */
    last: () => groups.list().reduce((a, g) => (!a || (g.used || 0) > (a.used || 0) ? g : a), null),
  };

  /* ---------- choosing players ---------- */
  /** opts.last: start with the group used last instead of initial (default true; false when a game passes the
      players of the round before, as 'pick again'). opts.plain: only the players, without the groups (editing a
      group on the profile, js/shell/screens.js). */
  function playerPicker(min, max, initial, opts) {
    const chosen = (initial || []).slice();
    const box = h('div', { class: 'pp' });
    let using = null; // the id of the group picked last, to offer saving changes to it
    const plain = !!(opts && opts.plain);
    const lastGroup = !plain && !(opts && opts.last === false) && groups.last();
    if (lastGroup) {
      chosen.splice(0, chosen.length, ...groups.members(lastGroup).slice(0, max));
      using = lastGroup.id;
    }
    let naming = false; // the 'Save as group' field is open
    let editing = false; // renaming and deleting groups
    const setChosen = (list) => { chosen.splice(0, chosen.length, ...list); };
    function useGroup(g) {
      let list = groups.members(g);
      if (list.length > max) {
        App.toast(T(`${g.name} has ${list.length} players; this game takes up to ${max}`, `${g.name} heeft ${list.length} spelers; dit spel kan met maximaal ${max}`));
        list = list.slice(0, max);
      }
      setChosen(list);
      using = g.id;
      naming = false;
      groups.update(g.id, { used: Date.now() });
      draw();
    }
    function groupsRow() {
      const list = groups.list().sort((a, b) => (b.used || 0) - (a.used || 0));
      if (plain || !list.length) return null;
      if (editing) {
        return h('div', { class: 'pp-groups editing' },
          h('div', { class: 'pp-gh' }, h('b', null, T('Groups', 'Groepen')),
            h('button', { class: 'btn sm', type: 'button', onclick: () => { editing = false; draw(); } }, icon('check'), T('Done', 'Klaar'))),
          list.map((g) => {
            const input = h('input', { class: 'input', maxlength: 30, value: g.name, 'aria-label': T('Name of the group', 'Naam van de groep') });
            input.addEventListener('change', () => { const n = input.value.trim(); if (n) groups.update(g.id, { name: n }); else input.value = g.name; });
            return h('div', { class: 'pp-gedit' }, input,
              h('small', null, g.players.length + T(' players', ' spelers')),
              h('button', { class: 'icon-btn', type: 'button', title: T('Delete group', 'Verwijder groep'), 'aria-label': T('Delete ', 'Verwijder ') + g.name, onclick: () => {
                if (!confirm(T(`Delete the group ${g.name}? The players themselves stay.`, `De groep ${g.name} verwijderen? De spelers zelf blijven.`))) return;
                groups.remove(g.id);
                if (using === g.id) using = null;
                if (!groups.list().length) editing = false;
                draw();
              } }, icon('x')));
          }));
      }
      return h('div', { class: 'pp-groups' },
        h('div', { class: 'pp-gh' }, h('b', null, T('Groups', 'Groepen')),
          h('button', { class: 'btn sm ghost', type: 'button', onclick: () => { editing = true; naming = false; draw(); } }, icon('pencil'), T('Edit', 'Bewerk'))),
        h('div', { class: 'pp-list' }, list.map((g) => {
          const on = groups.same(g, chosen);
          return h('button', { class: 'pf-chip pp-group' + (on ? ' active' : ''), type: 'button', 'aria-pressed': String(on), onclick: () => useGroup(g) },
            S.playerGroupArt(g, 'pp-gic'), g.name, h('small', null, String(g.players.length)));
        })));
    }
    function saveRow() {
      if (plain || editing || chosen.length < 2) return null;
      const list = groups.list();
      if (list.some((g) => groups.same(g, chosen))) return null; // these players are a group already
      const was = using && list.find((g) => g.id === using);
      if (naming) {
        const input = h('input', { class: 'input', maxlength: 30, placeholder: T('Name, e.g. Family', 'Naam, bijv. Familie'), 'aria-label': T('Name of the group', 'Naam van de groep') });
        const save = () => {
          const n = input.value.trim();
          if (!n) return input.focus();
          const g = groups.save(n, chosen);
          using = g.id;
          naming = false;
          App.toast(T(`Group ${g.name} saved`, `Groep ${g.name} bewaard`));
          draw();
        };
        input.addEventListener('keydown', (e) => { if (e.key === 'Enter') save(); else if (e.key === 'Escape') { naming = false; draw(); } });
        setTimeout(() => input.isConnected && input.focus(), 0);
        return h('div', { class: 'g-row pp-gsave' }, input,
          h('button', { class: 'btn primary', type: 'button', onclick: save }, T('Save', 'Bewaar')),
          h('button', { class: 'btn ghost', type: 'button', onclick: () => { naming = false; draw(); } }, T('Cancel', 'Annuleer')));
      }
      return h('div', { class: 'pp-gacts' },
        was ? h('button', { class: 'btn sm', type: 'button', onclick: () => { groups.update(was.id, { players: chosen, used: Date.now() }); App.toast(T(`${was.name} updated`, `${was.name} bijgewerkt`)); draw(); } }, icon('check'), T('Save changes to ', 'Wijzigingen bewaren in ') + was.name) : null,
        h('button', { class: 'btn sm ghost', type: 'button', onclick: () => { naming = true; draw(); } }, icon('users'), was ? T('Save as new group', 'Bewaar als nieuwe groep') : T('Save as group', 'Bewaar als groep')));
    }
    const draw = () => {
      const profiles = App.profile.list();
      const isOn = (p) => chosen.some((c) => c.id === p.id);
      const guests = chosen.filter((c) => c.guest);
      // replaceChildren would write null as text: leave out the parts that aren't there
      box.replaceChildren(...[
        groupsRow(),
        h('div', { class: 'pp-list' },
          profiles.map((p) => h('button', { class: 'pf-chip' + (isOn(p) ? ' active' : ''), onclick: () => {
            if (isOn(p)) chosen.splice(chosen.findIndex((c) => c.id === p.id), 1);
            else if (chosen.length < max) chosen.push({ id: p.id, name: p.name, avatar: p.avatar, color: p.color, profile: p.id });
            else App.toast(T(`Up to ${max} players`, 'Maximaal ' + max + ' spelers'));
            draw();
          } }, App.profile.avatar(p, 26), p.name)),
          guests.map((g) => h('button', { class: 'pf-chip active', title: T('Remove', 'Verwijder'), onclick: () => { chosen.splice(chosen.indexOf(g), 1); draw(); } }, App.profile.avatar(g, 26), g.name, icon('x', 'pp-x')))),
        chosen.length < max ? addGuest() : null,
        h('p', { class: 'pg-note' }, T(`${chosen.length} of ${max} players`, chosen.length + ' van ' + max + ' spelers') + (chosen.length < min ? T(` · pick at least ${min}`, ' · kies er minstens ' + min) : '')),
        saveRow()].filter(Boolean));
    };
    function addGuest() {
      const input = h('input', { class: 'input', placeholder: T("Guest's name", 'Naam van een gast'), maxlength: 16 });
      const add = () => {
        const n = input.value.trim();
        if (!n) return input.focus();
        const i = chosen.length;
        chosen.push({ id: 'g' + Date.now().toString(36) + i, name: n, avatar: GUEST_AV[i % GUEST_AV.length], color: App.profile.COLORS[(i + 3) % 8], guest: true });
        draw();
        setTimeout(() => { const el = box.querySelector('.pp-guest input'); el && el.focus(); }, 0);
      };
      input.addEventListener('keydown', (e) => e.key === 'Enter' && add());
      return h('div', { class: 'g-row pp-add pp-guest' }, input, h('button', { class: 'btn', onclick: add }, icon('plus'), T('Guest', 'Gast')));
    }
    draw();
    return { el: box, chosen };
  }

  /** Player selection for a game together on one device. cb(players) with { name, avatar, color, local }.
      initial: optional players ({ name, avatar, color, profile? }) to start from instead of just the active profile. */
  S.pickPlayers = function (game, cb, initial) {
    const pl = game.players || { min: 2, max: 2 };
    const me = App.profile.active();
    const start = Array.isArray(initial) && initial.length
      ? initial.slice(0, pl.max).map((p, i) => (p.profile
        ? { id: p.profile, name: p.name, avatar: p.avatar, color: p.color, profile: p.profile }
        : { id: 'g' + Date.now().toString(36) + i, name: p.name, avatar: p.avatar, color: p.color, guest: true }))
      : [{ id: me.id, name: me.name, avatar: me.avatar, color: me.color, profile: me.id }];
    const pick = playerPicker(pl.min, pl.max, start, { last: !(Array.isArray(initial) && initial.length) });
    App.modal((close) => [
      S.art('friends', 'ico-art'),
      h('h2', null, T("Who's playing?", 'Wie spelen er mee?')),
      h('p', { class: 'sub' }, game.name + ' · ' + (pl.min === pl.max ? T(`${pl.min} players`, pl.min + ' spelers') : T(`${pl.min} to ${pl.max} players`, pl.min + ' tot ' + pl.max + ' spelers')) + T('. Pick players on this device or add guests.', '. Kies spelers op dit toestel of voeg gasten toe.')),
      pick.el,
      h('div', { class: 'actions' },
        h('button', { class: 'btn', onclick: close }, T('Cancel', 'Annuleer')),
        h('button', { class: 'btn primary', onclick: () => {
          if (pick.chosen.length < pl.min) return App.toast(T(`Pick at least ${pl.min} players`, 'Kies minstens ' + pl.min + ' spelers'));
          close();
          cb(pick.chosen.map((p) => ({ name: p.name, avatar: p.avatar, color: p.color, local: true, profile: p.profile })));
        } }, 'Start')),
    ]);
  };

  /* ---------- which games fit a game night? ---------- */
  const togetherOk = (g, n) => g.players && g.players.max >= 2 && !(g.multiplayer && g.multiplayer.devicesOnly) && n >= g.players.min && n <= g.players.max;
  const turnsOk = (g) => g.score && g.duel !== false && g.party !== false;
  function partyGames(n) {
    return App.games.filter((g) => togetherOk(g, n) || turnsOk(g));
  }
  S.party = { playerPicker, groups, togetherOk, turnsOk, partyGames };

  /* ---------- loaded on demand: tournaments and replays ---------- */
  const lazy = {};
  S.lazy = function (name) {
    if (lazy[name]) return lazy[name];
    if (!document.querySelector('link[data-lazy="' + name + '"]')) document.head.appendChild(h('link', { rel: 'stylesheet', href: 'css/' + name + '.css', 'data-lazy': name }));
    lazy[name] = new Promise((resolve) => {
      const s = document.createElement('script');
      s.src = 'js/shell/' + name + '.js';
      s.onload = () => resolve(!!S[name]);
      s.onerror = () => { s.remove(); resolve(false); };
      document.head.appendChild(s);
    }).then((ok) => ok || (lazy[name] = null));
    return lazy[name];
  };
  const lazyScreen = (name) => function (root, param) {
    if (S[name]) return S[name].screen(root, param);
    const at = App.nav.hash();
    root.replaceChildren(S.topbar(null), h('main', { class: 'game-main' }, h('div', { class: 'empty loading-game', 'aria-busy': 'true' }, h('p', null, T('Loading…', 'Laden…')))));
    S.lazy(name).then((ok) => {
      if (App.nav.hash() !== at) return;
      if (ok) return S[name].screen(root, param);
      App.toast(T("This screen couldn't be loaded.", 'Dit scherm kon niet geladen worden.'));
      S.go('#/');
    });
  };
  S.screens.tournament = lazyScreen('tournament');
  S.screens.replay = lazyScreen('replay');
  S.screens.relay = lazyScreen('relay'); // board games passed on via AirDrop or Quick Share (an option in Settings)
  /** A tournament in progress on this device, as a reminder on the home screen (or null). */
  S.tournamentAlert = function () {
    const t = App.store.get('tournament', null);
    if (!t || t.done || !t.players) return null;
    return h('button', { class: 'turn-alert', onclick: () => S.go('#/tournament') }, S.art('trophy', 'mt-art'),
      h('div', null, h('b', null, t.name || T('Tournament', 'Toernooi')), h('small', null, T('Tournament in progress · continue', 'Toernooi bezig · ga verder'))), icon('arrowR', 'chev'));
  };

  /* ---------- the game night screen ---------- */
  let party = null; // { players, rounds: [gameId], round, points: [], log: [] }

  S.screens.party = function (root, param) {
    const g = param ? App.byId[param] : null;
    if (g) return quick(root, g);
    if (party && party.round < party.rounds.length) return between(root);
    setup(root);
  };

  /* ---------- #/party/<game>: one game in turns, straight from Together ----------
     A solo game with a score (a puzzle, an arcade game) played by 2 to 8 players on one device: everyone in turn,
     with exactly the same puzzle, and the best score wins. The game night machinery with a single round. */
  function quick(root, g) {
    if (!turnsOk(g)) return S.go('#/' + g.id);
    const last = App.store.get('party:last', null);
    const want = App.store.get('together:count', 0);
    const me = App.profile.active();
    let start = last && last.players && last.players.length >= 2 ? last.players : [{ id: me.id, name: me.name, avatar: me.avatar, color: me.color, profile: me.id }];
    if (want >= 2) start = start.slice(0, want);
    const pick = playerPicker(2, 8, start);
    S.page(root, g.name, T('Take turns', 'Om de beurt'), [
      h('div', { class: 'party-hero' }, S.gameIcon(g),
        h('div', null, h('b', null, T('Everyone plays the same game', 'Iedereen speelt hetzelfde spel')),
          h('small', null, T('Pass the device on after your turn. Everyone gets exactly the same puzzle, so it is fair: the best score wins.', 'Geef het toestel door na je beurt. Iedereen krijgt precies dezelfde puzzel, dus het is eerlijk: de beste score wint.')))),
      h('section', { class: 'pg-sec' }, h('h2', { class: 'pg-h' }, T('Players', 'Spelers')), pick.el),
      h('button', { class: 'btn primary block lg', onclick: () => {
        const players = pick.chosen.slice();
        if (players.length < 2) return App.toast(T('Pick at least 2 players', 'Kies minstens 2 spelers'));
        App.store.set('party:last', Object.assign({}, last || {}, { players }));
        party = { players, rounds: [g.id], round: 0, points: players.map(() => 0), log: [], quick: g.id };
        playTurns(root, g);
      } }, icon('play'), T('Start', 'Start')),
    ], { back: () => S.go('#/together') });
  }

  /** The end of a quick game: who won, every score, and the same game once more with the same players. */
  function quickDone(root, g, title, detail) {
    const players = party.players;
    party = null;
    App.sfx.win();
    S.page(root, g.name, T('Take turns', 'Om de beurt'), [
      h('div', { class: 'party-last' }, h('b', null, title || g.name + T(' is over', ' is klaar')), detail || null),
      h('div', { class: 'actions' },
        h('button', { class: 'btn', onclick: () => S.go('#/together') }, T('Back', 'Terug')),
        h('button', { class: 'btn primary', onclick: () => {
          party = { players, rounds: [g.id], round: 0, points: players.map(() => 0), log: [], quick: g.id };
          playTurns(root, g);
        } }, icon('play'), T('Play again', 'Nog een keer'))),
    ], { back: () => S.go('#/together') });
  }

  function setup(root) {
    const last = App.store.get('party:last', null);
    const pick = playerPicker(2, 8, last ? last.players : [App.profile.active()].map((p) => ({ id: p.id, name: p.name, avatar: p.avatar, color: p.color, profile: p.id })));
    let count = (last && last.count) || 4;
    let selected = new Set(last ? last.games : []);
    const gamesBox = h('div', { class: 'party-games' });
    const drawGames = () => {
      const n = Math.max(2, pick.chosen.length);
      const list = partyGames(n);
      gamesBox.replaceChildren(...list.map((g) => h('button', { class: 'party-g' + (selected.has(g.id) ? ' on' : ''), onclick: (e) => {
        selected.has(g.id) ? selected.delete(g.id) : selected.add(g.id);
        e.currentTarget.classList.toggle('on');
      } }, S.gameIcon(g, 'sm'), h('div', null, h('b', null, g.name), h('small', null, togetherOk(g, n) ? T('Together', 'Samen') : T('Take turns', 'Om de beurt'))), h('span', { class: 'party-tick' }, icon('check')))));
    };
    pick.el.addEventListener('click', () => setTimeout(drawGames, 0));
    drawGames();

    S.page(root, T('Game night', 'Spelavond'), T('2 to 8 players on one device', '2 tot 8 spelers op één toestel'), [
      h('div', { class: 'party-hero' },
        S.art('trophy', 'ph-art'),
        h('div', null, h('b', null, T("Who'll be tonight's champion?", 'Wie wordt vanavond de kampioen?')),
          h('small', null, T('Play a few rounds. Board games are played together; puzzles and arcade games take turns with exactly the same puzzle. Each round the winner gets 3 points, second place 2, third 1.', 'Speel een paar rondes. Bordspellen speel je samen, puzzels en arcade om de beurt met exact dezelfde puzzel. De winnaar van elke ronde krijgt 3 punten, de tweede 2, de derde 1.')))),
      h('section', { class: 'pg-sec' }, h('h2', { class: 'pg-h' }, T('Players', 'Spelers')), pick.el),
      h('section', { class: 'pg-sec' }, h('h2', { class: 'pg-h' }, T('Number of rounds', 'Aantal rondes')),
        S.seg([[3, '3'], [4, '4'], [5, '5'], [7, '7']], count, (v) => (count = v))),
      h('section', { class: 'pg-sec' },
        h('div', { class: 'pg-h-row' }, h('h2', { class: 'pg-h' }, T('Games', 'Spellen')), h('button', { class: 'btn sm', onclick: () => { selected = new Set(); drawGames(); } }, T('Clear selection', 'Wis keuze'))),
        h('p', { class: 'pg-note' }, T('Pick your favourites, or leave it empty for a surprise.', 'Kies je favorieten, of laat het leeg voor een verrassing.')), gamesBox),
      h('button', { class: 'btn primary block lg', onclick: () => {
        const players = pick.chosen.slice();
        if (players.length < 2) return App.toast(T('Pick at least 2 players', 'Kies minstens 2 spelers'));
        const n = players.length;
        let pool = partyGames(n).filter((g) => !selected.size || selected.has(g.id)).map((g) => g.id);
        if (!pool.length) return App.toast(T(`No suitable games for ${n} players`, 'Geen geschikte spellen voor ' + n + ' spelers'));
        const rounds = [];
        let bag = [];
        while (rounds.length < count) {
          if (!bag.length) bag = App.shuffle(pool.slice());
          const id = bag.pop();
          if (rounds[rounds.length - 1] === id && pool.length > 1) { bag.unshift(id); continue; }
          rounds.push(id);
        }
        App.store.set('party:last', { players, count, games: [...selected] });
        party = { players, rounds, round: 0, points: players.map(() => 0), log: [] };
        between(root);
      } }, icon('play'), T('Start game night', 'Start de spelavond')),
    ]);
  }

  /* ---------- scoreboard between rounds ---------- */
  function standings() {
    return party.players.map((p, i) => ({ p, i, pts: party.points[i] })).sort((a, b) => b.pts - a.pts);
  }
  function board(highlight) {
    const st = standings();
    return h('div', { class: 'party-board' }, st.map((r, k) => h('div', { class: 'pb-row' + (highlight && highlight[r.i] ? ' up' : '') },
      h('span', { class: 'lb-rank' }, k > 0 && st[k - 1].pts === r.pts ? '' : k + 1),
      App.profile.avatar(r.p, 30), h('b', null, r.p.name),
      highlight && highlight[r.i] ? h('span', { class: 'pb-plus' }, '+' + highlight[r.i]) : null,
      h('span', { class: 'lb-sc' }, r.pts + T(' pts', ' pt')))));
  }

  function between(root, highlight, roundText) {
    if (party.round >= party.rounds.length) return podium(root);
    const g = App.byId[party.rounds[party.round]];
    if (!g) { party.round++; return between(root, highlight, roundText); }
    const n = party.players.length;
    const together = togetherOk(g, n);
    S.page(root, T('Game night', 'Spelavond'), T(`Round ${party.round + 1} of ${party.rounds.length}`, 'Ronde ' + (party.round + 1) + ' van ' + party.rounds.length), [
      roundText ? h('div', { class: 'party-last' }, roundText) : null,
      board(highlight),
      h('div', { class: 'party-next' },
        h('small', null, T('Next round', 'Volgende ronde')),
        h('div', { class: 'pn-game' }, S.gameIcon(g), h('div', null, h('b', null, g.name), h('small', null, together ? T('Play together', 'Samen spelen') : T('Take turns, everyone gets the same puzzle', 'Om de beurt, iedereen dezelfde puzzel')))),
        h('div', { class: 'pn-dots' }, party.rounds.map((id, i) => h('i', { class: i < party.round ? 'done' : i === party.round ? 'now' : '' })))),
      h('button', { class: 'btn primary block lg', onclick: () => (together ? playTogether(root, g) : playTurns(root, g)) }, icon('play'), T('Play ', 'Speel ') + g.name),
      h('div', { class: 'actions' },
        h('button', { class: 'btn', onclick: () => { party.round++; between(root); } }, T('Skip round', 'Ronde overslaan')),
        h('button', { class: 'btn', onclick: () => { if (confirm(T('Stop game night? The scores will be lost.', 'Spelavond stoppen? De stand gaat verloren.'))) { party = null; S.go('#/'); } } }, T('Stop', 'Stoppen'))),
    ], { back: () => S.go('#/') });
  }

  /* ---------- playing together ---------- */
  function playTogether(root, g) {
    const players = party.players.map((p) => ({ name: p.name, avatar: p.avatar, color: p.color, local: true }));
    S.mount(g, root, {
      mode: 'local', players, party: true,
      onFinish(o) {
        let order = null;
        if (Array.isArray(o.ranking)) order = o.ranking;
        else if (Array.isArray(o.points)) order = party.players.map((_, i) => i).sort((a, b) => o.points[b] - o.points[a]);
        const plus = party.players.map(() => 0);
        let text;
        if (order) {
          order.slice(0, 3).forEach((pi, k) => { if (pi >= 0) plus[pi] += POINTS[k]; });
          text = party.players[order[0]].name + T(' wins ', ' wint ') + g.name;
        } else if (o.winner != null && o.winner >= 0) {
          plus[o.winner] = POINTS[0];
          text = party.players[o.winner].name + T(' wins ', ' wint ') + g.name;
        } else {
          plus.fill(1);
          text = g.name + T(' ends in a draw: 1 point each', ' eindigt gelijk: iedereen 1 punt');
        }
        roundDone(root, g, plus, text);
      },
    });
  }

  /* ---------- taking turns (same seed) ---------- */
  function playTurns(root, g) {
    const seed = App.randomSeed();
    const results = [];
    let options = null;
    const next = (i) => {
      if (i >= party.players.length) return scoreTurns(root, g, results);
      const p = party.players[i];
      S.unmount();
      S.page(root, party.quick ? g.name : T('Game night', 'Spelavond'), party.quick ? T('Take turns', 'Om de beurt') : g.name, [
        h('div', { class: 'party-handoff' },
          App.profile.avatar(p, 88),
          h('h1', null, T('Pass the device to ', 'Geef het toestel aan ') + p.name),
          h('p', { class: 'sub' }, i === 0 ? T('Everyone plays the same puzzle. No peeking!', 'Iedereen speelt dezelfde puzzel. Niet meekijken!') : T(`Player ${i + 1} of ${party.players.length}`, (i + 1) + 'e van ' + party.players.length + ' spelers')),
          h('button', { class: 'btn primary lg', onclick: () => {
            S.mount(g, root, {
              mode: 'party', seed, options, player: p,
              onFinish(o, ctx) {
                if (!options) options = o.options || null;
                results[i] = { win: o.win !== false, score: o.score };
                App.toast(p.name + ': ' + (o.win === false ? T('not completed', 'niet gehaald') : PR.formatScore(g, o.score)));
                setTimeout(() => next(i + 1), 700);
              },
            });
          } }, T(`I'm ${p.name}, start`, 'Ik ben ' + p.name + ', start'))),
      ], { back: () => (party.quick ? (party = null, S.go('#/together')) : between(root)) });
    };
    next(0);
  }

  function scoreTurns(root, g, results) {
    const min = g.score.better === 'min';
    const order = party.players.map((_, i) => i).sort((a, b) => {
      const ra = results[a] || {}, rb = results[b] || {};
      if (ra.win !== rb.win) return ra.win ? -1 : 1;
      if (ra.score == null || rb.score == null) return 0;
      return min ? ra.score - rb.score : rb.score - ra.score;
    });
    const plus = party.players.map(() => 0);
    let k = 0;
    order.forEach((pi, pos) => {
      const prev = order[pos - 1];
      const tie = pos > 0 && results[prev].win === results[pi].win && results[prev].score === results[pi].score;
      if (!tie) k = pos;
      if (results[pi].win && k < 3) plus[pi] = POINTS[k];
    });
    const best = order[0];
    const text = h('div', { class: 'party-res' }, order.map((pi) => h('div', null,
      App.profile.who(party.players[pi], 22),
      h('b', null, results[pi].win ? PR.formatScore(g, results[pi].score) : T('not completed', 'niet gehaald')))));
    roundDone(root, g, plus, results[best].win ? party.players[best].name + T(' wins ', ' wint ') + g.name : null, text);
  }

  function roundDone(root, g, plus, title, detail) {
    S.unmount();
    if (party.quick) return quickDone(root, g, title, detail);
    plus.forEach((v, i) => (party.points[i] += v));
    party.log.push({ game: g.id, plus });
    party.round++;
    App.sfx.win();
    between(root, plus, h('div', null, title ? h('b', null, title) : h('b', null, g.name + T(' is over', ' is klaar')), detail || null));
  }

  /* ---------- podium ---------- */
  function podium(root) {
    const st = standings();
    const champ = st[0];
    const shared = st.filter((r) => r.pts === champ.pts);
    // progress: every profile player gets the game night credited to them
    const active = App.profile.active().id;
    party.players.forEach((p, i) => {
      if (!p.profile) return;
      App.profile.setActive(p.profile);
      const prog = PR.record({ game: 'party', mode: 'party-end', win: party.points[i] === champ.pts, players: party.players.length });
      if (p.profile === active) S.weekToast(prog);
    });
    App.profile.setActive(active);
    App.confetti(); App.sfx.win(); App.vibrate([10, 40, 10]);
    const order = [st[1], st[0], st[2]].filter(Boolean);
    const done = party;
    party = null;
    S.page(root, T('Game night', 'Spelavond'), T('Final standings', 'Eindstand'), [
      h('div', { class: 'podium' }, order.map((r) => h('div', { class: 'pd pd-' + (st.indexOf(r) + 1) },
        App.profile.avatar(r.p, st.indexOf(r) === 0 ? 72 : 52), h('b', null, r.p.name), h('small', null, r.pts + T(' pts', ' pt')),
        h('div', { class: 'pd-block' }, st.indexOf(r) + 1)))),
      h('h1', { class: 'party-champ' }, shared.length > 1 ? T('Shared victory: ', 'Gedeelde winst: ') + shared.map((r) => r.p.name).join(T(' and ', ' en ')) : champ.p.name + T(' is the champion!', ' is de kampioen!')),
      st.length > 3 ? h('div', { class: 'party-board' }, st.slice(3).map((r, k) => h('div', { class: 'pb-row' }, h('span', { class: 'lb-rank' }, k + 4), App.profile.avatar(r.p, 26), h('b', null, r.p.name), h('span', { class: 'lb-sc' }, r.pts + T(' pts', ' pt'))))) : null,
      h('div', { class: 'party-recap' }, done.log.map((l) => {
        const g = App.byId[l.game];
        const w = l.plus.indexOf(Math.max(...l.plus));
        return h('div', null, h('span', null, g ? g.name : l.game), h('b', null, Math.max(...l.plus) ? App.profile.who(done.players[w]) : T('nobody', 'niemand')));
      })),
      h('div', { class: 'actions' },
        h('button', { class: 'btn', onclick: () => S.go('#/') }, 'Menu'),
        h('button', { class: 'btn primary', onclick: () => S.screens.party(root) }, T('New game night', 'Nieuwe spelavond'))),
      S.groupPrompt ? S.groupPrompt({ source: 'party', names: st.map((r) => r.p.name) }) : null, // keep playing as a group (js/shell/grow.js)
      h('button', { class: 'btn block', onclick: () => App.share({ text: T('🏆 Game night in Playdeck\n', '🏆 Spelavond in Playdeck\n') + st.map((r, k) => (k + 1) + '. ' + r.p.avatar + ' ' + r.p.name + ' · ' + r.pts + T(' pts', ' pt')).join('\n'), url: location.origin + location.pathname }) }, icon('share'), T('Share the results', 'Deel de uitslag')),
    ]);
  }
})(window.App);
