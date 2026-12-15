/* Step-by-step game setup: ctx.wizard() and ctx.cards() (the API is documented in docs/game-contract.md).
   Only party games use it, so it is not part of the startup budget (tools/check.mjs): it loads while the browser is
   idle after the start, and at the latest when a game asks for it. Until then ctx.wizard() and ctx.cards() return a
   placeholder that becomes the real thing once this file is there (js/core/context.js). Styles in css/wizard.css. */
(function (App) {
  'use strict';
  const { h, append } = App;
  const T = App.T;
  /** The wizard functions for one game context. */
  App.wizardKit = function (ctx) {
    const sfx = ctx.sfx;
    return {
      /** Big choice cards with a line of explanation each, for a wizard step: options [[value, label, desc?], ...].
          A radio group: one card is chosen, arrow keys move the choice. */
      cards(options, value, onChange, label) {
        const el = h('div', { class: 'wiz-cards', role: 'radiogroup', 'aria-label': label || null });
        const btns = options.map(([v, name, desc], i) => h('button', { type: 'button', role: 'radio', class: 'wiz-card',
          onclick: () => pick(i),
          onkeydown: (e) => {
            const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
            if (!d) return;
            e.preventDefault();
            const k = (i + d + btns.length) % btns.length;
            pick(k); btns[k].focus();
          } },
        h('b', null, name), desc ? h('small', null, desc) : null, h('i', { 'aria-hidden': 'true' }, App.icon('check'))));
        const paint = () => btns.forEach((b, i) => {
          const on = options[i][0] === el.value;
          b.classList.toggle('on', on);
          b.setAttribute('aria-checked', String(on));
          b.tabIndex = on ? 0 : -1;
        });
        const pick = (i) => { const v = options[i][0]; if (v === el.value) return; el.value = v; paint(); sfx.tap(); onChange(v); };
        el.value = options.some((o) => o[0] === value) ? value : options[0][0];
        append(el, btns);
        paint();
        return el;
      },
      /** Step-by-step setup before a game: one question per screen, then an overview with the start button.
          steps: [{ label, title, hint?, body?: () => Node, summary: () => string | Node | lines, check?: () => string | null }].
          summary may give a list of lines (e.g. one per team): each a string, a Node or [main, detail], where detail
          (the players, say) shows smaller under main.
          A step without body (e.g. players that came from Play together) only shows in the overview, without Change.
          hint may be a function (read at every draw). check returns what is wrong (or null): Next, a later dot and
          Start stop at the first step with a problem and say why; the message goes away as soon as it is fixed.
          done: { label, icon?, onClick }. remember: key; once a game started with it, the next time opens on the
          overview, so a regular player starts in one tap. */
      wizard({ steps, done, remember }) {
        const edit = steps.filter((s) => s.body);
        const last = edit.length; // the overview
        const seenKey = remember ? 'wizard:' + remember : null;
        let at = seenKey && ctx.setting(seenKey, false) ? last : 0;
        let reached = at;
        const el = h('section', { class: 'wiz', 'aria-label': T('Set up the game', 'Spel instellen') });
        const track = h('ol', { class: 'wiz-track' });
        const panel = h('div', { class: 'wiz-panel' });
        const nav = h('div', { class: 'wiz-nav' });
        append(el, [track, panel, nav]);
        /** A step's overview value; a list becomes one line per item. */
        const sumOf = (s) => {
          const v = s.summary();
          if (!Array.isArray(v)) return v;
          return h('ul', { class: 'wiz-lines' }, v.map((x) => h('li', null, Array.isArray(x)
            ? [h('b', null, x[0]), x[1] ? h('small', null, x[1]) : null] : x)));
        };
        const problem = (s) => (s && s.check ? s.check() || null : null);
        let msg = null; // the problem line of the step on screen
        const recheck = () => { if (msg && msg.textContent) msg.textContent = problem(edit[at]) || ''; };
        // after any change in the step (a tap, a name typed) a shown problem is checked again
        panel.addEventListener('input', () => setTimeout(recheck));
        panel.addEventListener('click', () => setTimeout(recheck));
        /** Show step i (re-drawn when it changes); err: the problem to say there. */
        const land = (i, err) => {
          const dir = i < at ? 'back' : i > at ? 'fwd' : null;
          const moved = i !== at;
          at = i; reached = Math.max(reached, i);
          if (err) sfx.bad(); else sfx.tap();
          if (moved || !err) draw(dir);
          if (err && msg) msg.textContent = err;
          const t = panel.querySelector('.wiz-title');
          if (t && moved) t.focus({ preventScroll: true });
          const top = el.getBoundingClientRect().top;
          if (top < 0 || top > innerHeight * 0.6) el.scrollIntoView({ block: 'start', behavior: 'smooth' });
        };
        const go = (i) => {
          // forward: every step on the way must be fine; stop at the first one that is not
          for (let k = at; k < i && k < last; k++) { const p = problem(edit[k]); if (p) return land(k, p); }
          land(i);
        };
        const draw = (dir) => {
          const labels = edit.map((s) => s.label).concat(T('Start', 'Start'));
          track.replaceChildren(...labels.map((l, i) => {
            const state = i === at ? 'now' : i <= reached ? 'done' : '';
            const mark = state === 'done' && i < last ? App.icon('check') : h('span', null, String(i + 1));
            const can = i !== at && i <= reached;
            return h('li', { class: 'wiz-dot ' + state },
              h('button', { type: 'button', disabled: !can, 'aria-current': i === at ? 'step' : null, onclick: () => go(i) },
                h('i', { 'aria-hidden': 'true' }, mark), h('small', null, l),
                h('span', { class: 'wiz-sr' }, T(`, step ${i + 1} of ${labels.length}`, `, stap ${i + 1} van ${labels.length}`))));
          }));
          track.style.setProperty('--wiz-n', labels.length);
          track.style.setProperty('--wiz-p', at / last);
          let body;
          if (at < last) {
            const s = edit[at];
            const hint = typeof s.hint === 'function' ? s.hint() : s.hint;
            msg = h('p', { class: 'wiz-err', role: 'alert' });
            body = [h('p', { class: 'wiz-count' }, T(`Step ${at + 1} of ${last + 1}`, `Stap ${at + 1} van ${last + 1}`)),
              h('h3', { class: 'wiz-title', tabindex: '-1' }, s.title),
              hint ? h('p', { class: 'wiz-hint' }, hint) : null,
              h('div', { class: 'wiz-body' }, s.body()), msg];
            nav.replaceChildren(
              at > 0 ? h('button', { class: 'btn ghost', type: 'button', onclick: () => go(at - 1) }, App.icon('back'), T('Back', 'Terug')) : h('span'),
              h('button', { class: 'btn primary wiz-next', type: 'button', onclick: () => go(at + 1) },
                at === last - 1 ? T('Overview', 'Overzicht') : T('Next', 'Volgende'), App.icon('arrowR')));
          } else {
            msg = null;
            body = [h('p', { class: 'wiz-count' }, T('All set', 'Alles klaar')),
              h('h3', { class: 'wiz-title', tabindex: '-1' }, T('Ready to play?', 'Klaar om te spelen?')),
              h('dl', { class: 'wiz-sum' }, steps.map((s) => {
                const i = edit.indexOf(s), p = problem(s);
                return h('div', { class: 'wiz-row' + (p ? ' bad' : '') },
                  h('dt', null, s.label), h('dd', null, sumOf(s), p ? h('span', { class: 'wiz-err' }, p) : null),
                  i >= 0 ? h('button', { class: 'btn sm', type: 'button', 'aria-label': T(`Change ${s.label}`, `${s.label} wijzigen`), onclick: () => go(i) },
                    App.icon('pencil'), h('span', { 'aria-hidden': 'true' }, T('Change', 'Wijzig'))) : null);
              }))];
            nav.replaceChildren(h('button', { class: 'btn primary block lg wiz-go', type: 'button', onclick: () => {
              const bad = steps.find((s) => problem(s));
              if (bad) {
                // fix it first: to its step, or (players from the shell, no step) a message
                if (edit.includes(bad)) land(edit.indexOf(bad), problem(bad)); else { sfx.bad(); App.toast(problem(bad)); }
                return;
              }
              if (seenKey) ctx.setSetting(seenKey, true);
              done.onClick();
            } }, done.icon ? App.icon(done.icon) : null, done.label));
          }
          panel.className = 'wiz-panel' + (dir ? ' in-' + dir : '');
          panel.replaceChildren(...body.filter(Boolean));
        };
        draw();
        return el;
      }
    };
  };
})(window.App);
