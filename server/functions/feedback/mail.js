/* The mail the team gets for an idea or a bug, in the Playdeck look: paper background, a card with a dark
   outline and a hard shadow underneath, the yellow tile logo and rounded headings (see css/toy.css).
   Mail clients only understand tables with inline styles, so no classes and no box-shadow: the hard
   shadow is a thicker bottom border. Everything a visitor typed goes through esc(). */

export const SITE = 'https://playdeck.infaris.app';
export const P = {
  bg: '#F4ECDD', surface: '#FFFCF5', surface2: '#F7F0E2', ink: '#231F2A', ink2: '#4A4352', muted: '#6B6257',
  line: '#E3D7C1', yellow: '#F2C641', red: '#D6453D', paper: '#FBF6EA',
};
export const FONT = "'Nunito','Varela Round','SF Pro Rounded',ui-rounded,'Inter',-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
export const TEXT = "'Inter',-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const KIND = {
  idea: { label: 'Idee', title: 'Nieuw idee voor Playdeck', bg: P.yellow, fg: P.ink },
  bug: { label: 'Bug', title: 'Nieuwe bugmelding in Playdeck', bg: P.red, fg: P.paper },
};

/** The time of the message as Dutch text, in Dutch time. */
export function when(date) {
  return date.toLocaleString('nl-NL', { timeZone: 'Europe/Amsterdam', dateStyle: 'long', timeStyle: 'short' });
}

/**
 * Build the mail. fb: { kind: 'idea'|'bug', message, email, page, language, browser, screen }, at: Date.
 * Returns { subject, html, text }.
 */
export function render(fb, at = new Date()) {
  const k = KIND[fb.kind] || KIND.idea;
  const first = fb.message.split('\n')[0].trim();
  const subject = `${k.label}: ${first.length > 60 ? first.slice(0, 57).trimEnd() + '…' : first}`;
  const details = fb.kind === 'bug'
    ? [['Pagina', fb.page], ['Taal', fb.language], ['Scherm', fb.screen], ['Browser', fb.browser]].filter(([, v]) => v)
    : [];
  const from = fb.email ? `Van ${fb.email}. Beantwoord deze mail om direct te reageren.` : 'Zonder e-mailadres: een reactie sturen kan niet.';
  const intro = `Verstuurd via het formulier in de app op ${when(at)}.`;

  const label = (t) => `<p style="margin:0 0 8px;font-family:${FONT};font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:${P.muted};">${esc(t)}</p>`;
  const detailRows = details.map(([n, v], i) => `
              <tr>
                <td style="padding:10px 14px;${i ? `border-top:1px solid ${P.line};` : ''}font-family:${TEXT};font-size:13px;font-weight:600;color:${P.muted};width:84px;vertical-align:top;">${esc(n)}</td>
                <td style="padding:10px 14px;${i ? `border-top:1px solid ${P.line};` : ''}font-family:${TEXT};font-size:13px;color:${P.ink};word-break:break-word;">${esc(v)}</td>
              </tr>`).join('');

  const html = `<!doctype html>
<html lang="nl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light">
<title>${esc(subject)}</title>
</head>
<body style="margin:0;padding:0;background:${P.bg};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(first.slice(0, 120))}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${P.bg};">
  <tr>
    <td align="center" style="padding:32px 16px 40px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
        <tr>
          <td style="padding:0 4px 18px;">
            <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
              <td style="vertical-align:middle;"><a href="${SITE}" style="text-decoration:none;"><img src="${SITE}/icons/icon-192.png" width="40" height="40" alt="" style="display:block;border:0;border-radius:11px;"></a></td>
              <td style="vertical-align:middle;padding-left:12px;font-family:${FONT};font-size:22px;font-weight:800;color:${P.ink};letter-spacing:-.01em;"><a href="${SITE}" style="color:${P.ink};text-decoration:none;">Playdeck</a></td>
            </tr></table>
          </td>
        </tr>
        <tr>
          <td style="background:${P.surface};border:2px solid ${P.ink};border-bottom-width:5px;border-radius:18px;padding:28px 28px 26px;">
            <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
              <td style="background:${k.bg};border:2px solid ${P.ink};border-radius:9px;padding:3px 10px;font-family:${FONT};font-size:13px;font-weight:800;color:${k.fg};">${k.label}</td>
            </tr></table>
            <h1 style="margin:16px 0 8px;font-family:${FONT};font-size:24px;line-height:1.25;font-weight:800;color:${P.ink};">${k.title}</h1>
            <p style="margin:0 0 22px;font-family:${TEXT};font-size:14px;line-height:1.6;color:${P.ink2};">${esc(intro)}</p>
            ${label('Bericht')}
            <div style="background:${P.surface2};border:2px solid ${P.line};border-radius:13px;padding:14px 16px;font-family:${TEXT};font-size:15px;line-height:1.6;color:${P.ink};white-space:pre-wrap;word-break:break-word;">${esc(fb.message)}</div>
            ${details.length ? `
            <div style="height:20px;line-height:20px;">&nbsp;</div>
            ${label('Details')}
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${P.surface2};border:2px solid ${P.line};border-radius:13px;border-collapse:separate;">${detailRows}
            </table>` : ''}
            <p style="margin:22px 0 0;font-family:${TEXT};font-size:14px;line-height:1.6;color:${P.ink2};">${esc(from)}</p>
            ${fb.email ? `
            <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:18px;"><tr>
              <td style="background:${P.yellow};border:2px solid ${P.ink};border-bottom-width:4px;border-radius:13px;">
                <a href="mailto:${esc(encodeURIComponent(fb.email).replace(/%40/g, '@'))}?subject=${esc(encodeURIComponent('Re: ' + subject))}" style="display:inline-block;padding:11px 22px;font-family:${FONT};font-size:15px;font-weight:800;color:${P.ink};text-decoration:none;">Beantwoorden</a>
              </td>
            </tr></table>` : ''}
          </td>
        </tr>
        <tr>
          <td align="center" style="padding:22px 12px 0;font-family:${TEXT};font-size:12px;line-height:1.6;color:${P.muted};">
            Verstuurd door <a href="${SITE}" style="color:${P.muted};font-weight:600;">Playdeck</a> · ideeën en bugs uit de app
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>`;

  const text = [
    k.title,
    '',
    intro,
    '',
    'Bericht:',
    fb.message,
    '',
    ...(details.length ? ['Details:', ...details.map(([n, v]) => `${n}: ${v}`), ''] : []),
    from,
    '',
    `Playdeck · ${SITE}`,
  ].join('\n');

  return { subject, html, text };
}
