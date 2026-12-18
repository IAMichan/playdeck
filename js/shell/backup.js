/* Backup and transfer: the row in Settings and the message after an import. Everything else (js/core/backup.js and the
   screens in js/shell/backup-ui.js) loads the first time the row is opened, so it costs nothing at startup; the
   service worker caches both, so it works offline. */
(function (App) {
  'use strict';
  const { h } = App;
  const S = App.shell;
  const T = App.T;
  const DONE = 'playdeck-backup:done'; // sessionStorage: an import or undo finished and the app restarted

  const load = (src) => new Promise((resolve) => {
    if (document.querySelector('script[data-src="' + src + '"]')) return resolve(true);
    const s = h('script', { src, 'data-src': src });
    s.async = false; // the core before the screens
    s.onload = () => resolve(true);
    s.onerror = () => { s.remove(); resolve(false); };
    document.head.appendChild(s);
  });
  let loading = null;
  /** Loads the backup code once; resolves to true when it is there. */
  S.loadBackup = () => loading || (loading = Promise.all([load('js/core/backup.js'), load('js/shell/backup-ui.js')]).then((ok) => {
    if (ok.every(Boolean) && App.backup && S.backupUI) return true;
    loading = null;
    App.toast(T("This part of the app isn't on this device yet. Connect to the internet once.", 'Dit deel van de app staat nog niet op dit toestel. Maak één keer verbinding met internet.'), 4000);
    return false;
  }));
  S.openBackup = () => S.loadBackup().then((ok) => ok && S.backupUI.open());

  /** Row for the Settings page (closeSettings: optional, for a caller that shows it in a dialog). */
  S.backupRow = (closeSettings) => h('div', { class: 'settings-row' },
    h('div', null, h('b', null, T('Backup and transfer', 'Back-up en overzetten')), h('small', null, T('Save your progress to a file or move it to another device, no account needed', 'Bewaar je voortgang in een bestand of zet hem over naar een ander toestel, zonder account'))),
    h('button', { class: 'btn sm bk-open', onclick: () => { if (closeSettings) closeSettings(); S.openBackup(); } }, T('Open', 'Openen')));

  /** After an import or undo the app starts again, so every screen reads the new progress. */
  S.backupRestart = function (what) {
    try { sessionStorage.setItem(DONE, what); } catch {}
    // App.nav.replace, not a hashchange: that would render the home screen (and start loading its games)
    // just before the reload cuts those loads off
    App.nav.replace('#/');
    location.reload();
  };
  let done = null;
  try { done = sessionStorage.getItem(DONE); sessionStorage.removeItem(DONE); } catch {}
  if (done) {
    const msg = done === 'undo' ? T('The last import was undone', 'De laatste import is teruggedraaid')
      : done === 'replace' ? T('Backup restored', 'Back-up teruggezet') : T('Backup merged', 'Back-up samengevoegd');
    const undo = { label: T('Undo', 'Ongedaan maken'), run: () => S.loadBackup().then((ok) => ok && App.backup.undo()).then((ok) => ok && S.backupRestart('undo')) };
    setTimeout(() => App.toast(msg, 8000, done === 'undo' ? null : undo), 600);
  }
})(window.App);
