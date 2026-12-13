/* Cloud Jumper. See docs/game-contract.md for the contract and all ctx functions. */
(function (App) {
  'use strict';
  const T = App.T; // T('English', 'Nederlands'): every visible text in both languages
  App.register({
    id: 'cloud-jumper',
    name: T('Cloud Jumper', 'Wolkenspringer'),
    cat: 'arcade',
    by: 'IAMichan', // your GitHub username (or a list): shown in the credits and the changelog
    added: '2026-12-13', // the day the game was added
    // changes: [{ by: 'github-name', date: 'YYYY-MM-DD', what: T('What changed', 'Wat er veranderde') }], // later changes, oldest first
    desc: T('Short one-sentence description.', 'Korte omschrijving van één zin.'),
    icon: '<rect x="4" y="4" width="16" height="16" rx="3"/>',
    // illustrated tile (viewBox 0 0 48 48): replace the placeholder with one large object in the house style
    art: '<rect x="1" y="1" width="46" height="46" rx="11" fill="#D6453D" stroke="#231F2A" stroke-width="2"/>' +
      '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/><ellipse cx="24" cy="41" rx="14" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
      '<rect data-placeholder="" x="12" y="10" width="24" height="28" rx="5" fill="#FBF6EA" stroke="#231F2A" stroke-width="2"/>',
    help: T('<p>Explain in a few sentences how the game works.</p>', '<p>Leg hier in een paar zinnen uit hoe het spel werkt.</p>'),
    // A guided first round, offered on the first open (js/core/tutorial.js). Each step: text, an optional target
    // (CSS selector inside root) to put a spotlight on, and an optional waitFor: an event your game reports with
    // ctx.tutorialStep(name), or a function (root) → true once the player did it. options/seed fix the practice round.
    // tutorial: {
    //   options: { level: 'easy' },
    //   seed: 1,
    //   steps: [
    //     { target: '.cloud-jumper-btn', text: T('Tap this button to play.', 'Tik op deze knop om te spelen.'), waitFor: 'tap' },
    //     { text: T('Keep tapping until you reach the target. Good luck!', 'Blijf tikken tot je het doel haalt. Succes!') },
    //   ],
    // },
    score: { unit: 'points', better: 'max' }, // omit if there is no score
    daily: true,                                // part of the daily challenge (requires score + ctx.rng)
    // values players may change, each within a range you tested; read them with ctx.tune(key). Without feel they only
    // change in the Sandbox (#/cloud-jumper/sandbox), where nothing counts. See "Tune" in docs/game-contract.md.
    tune: [
      { key: 'extra', name: T('Extra taps', 'Extra tikken'), min: 0, max: 20, step: 1, def: 0, restart: true },
    ],
    css: `.cloud-jumper-btn { font-size: 32px; padding: 24px 32px; }`,

    mount(root, ctx) {
      const { h } = ctx;
      const level = ctx.option('level', 'normal');
      let taps = 0;
      const target = 5 + ctx.rand(5) + ctx.tune('extra'); // always use ctx.rng: that makes daily and duels work
      const info = h('p', { class: 'g-msg' }, T('Tap ' + target + ' times.', 'Tik ' + target + ' keer.'));
      const btn = h('button', { class: 'btn cloud-jumper-btn', onclick: () => {
        taps++;
        ctx.sfx.tap();
        ctx.tutorialStep('tap'); // tells a running tutorial the player did this step (a no-op otherwise)
        if (taps === target) ctx.finish({ win: true, score: target, options: ctx.options });
      } }, T('Tap', 'Tik'));
      root.append(ctx.optionSeg('level', [['easy', T('Easy', 'Makkelijk')], ['normal', T('Normal', 'Normaal')], ['hard', T('Hard', 'Moeilijk')]], 'normal'), info, btn);
    },
  });
})(window.App);
