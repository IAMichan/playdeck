/* The mail with the sign-in code, in the same Playdeck look as the ideas-and-bugs mail (functions/feedback/mail.js):
   paper background, a card with a dark outline and a hard shadow underneath, a label, a rounded heading and the code
   on a yellow tile.

   Infaris Auth sends this mail, not our functions. It fills in `{{ .Code }}` and `{{ .Minutes }}` and puts the body
   in its own frame (white card with the logo and colour of the auth project). Only the subject and body below are
   ours: apply them with `node server/auth/code-mail.js`, which prints the settings for the auth project
   (hosting_update_auth_project, or Hosting > Auth > Templates). The app asks for the code in nl or en (App.baseLang).

   Mail clients only understand tables with inline styles: no classes (Infaris Auth would add its own look to them)
   and no box-shadow, so the hard shadow is a thicker bottom border. */

import { FONT, P, SITE, TEXT } from '../functions/feedback/mail.js';

const COPY = {
  nl: {
    subject: '{{ .Code }} is je inlogcode voor Playdeck',
    label: 'Inlogcode',
    title: 'Je inlogcode voor Playdeck',
    intro: 'Vul deze code in de app in om in te loggen. Hij is {{ .Minutes }} minuten geldig en werkt maar één keer.',
    note: 'Heb je niet geprobeerd in te loggen? Dan kun je deze mail negeren. Deel de code met niemand.',
    footer: 'Verstuurd door <a href="' + SITE + '" style="color:' + P.muted + ';font-weight:600;text-decoration:underline;">Playdeck</a> · inloggen in de app',
  },
  en: {
    subject: '{{ .Code }} is your sign-in code for Playdeck',
    label: 'Sign-in code',
    title: 'Your sign-in code for Playdeck',
    intro: 'Enter this code in the app to sign in. It is valid for {{ .Minutes }} minutes and works only once.',
    note: 'Did not try to sign in? You can ignore this email. Never share this code with anyone.',
    footer: 'Sent by <a href="' + SITE + '" style="color:' + P.muted + ';font-weight:600;text-decoration:underline;">Playdeck</a> · signing in to the app',
  },
};

/** The body for one language: HTML with the variables of Infaris Auth. */
export function codeMailBody(lang) {
  const c = COPY[lang];
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${P.bg};border-radius:16px;">
  <tr>
    <td style="padding:20px 16px 18px;font-size:14px;line-height:1.5;color:${P.ink2};vertical-align:top;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr>
          <td style="background:${P.surface};border:2px solid ${P.ink};border-bottom-width:5px;border-radius:18px;padding:24px 22px 22px;font-size:14px;line-height:1.5;color:${P.ink2};vertical-align:top;">
            <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
              <td style="background:${P.yellow};border:2px solid ${P.ink};border-radius:9px;padding:3px 10px;font-family:${FONT};font-size:13px;line-height:1.4;font-weight:800;color:${P.ink};vertical-align:middle;">${c.label}</td>
            </tr></table>
            <h1 style="margin:16px 0 8px;font-family:${FONT};font-size:24px;line-height:1.25;font-weight:800;color:${P.ink};">${c.title}</h1>
            <p style="margin:0 0 20px;font-family:${TEXT};font-size:14px;line-height:1.6;color:${P.ink2};">${c.intro}</p>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
              <td align="center" style="background:${P.yellow};border:2px solid ${P.ink};border-bottom-width:4px;border-radius:13px;padding:16px 12px;font-family:${FONT};font-size:34px;line-height:1;font-weight:800;letter-spacing:.12em;color:${P.ink};vertical-align:middle;">{{ .Code }}</td>
            </tr></table>
            <p style="margin:20px 0 0;font-family:${TEXT};font-size:13px;line-height:1.6;color:${P.muted};">${c.note}</p>
          </td>
        </tr>
        <tr>
          <td align="center" style="padding:16px 12px 0;font-family:${TEXT};font-size:12px;line-height:1.6;color:${P.muted};vertical-align:top;">${c.footer}</td>
        </tr>
      </table>
    </td>
  </tr>
</table>`;
}

/** The templates per language, as `mailTemplates.code` of the auth project settings. */
export function codeMailTemplates() {
  return Object.fromEntries(Object.keys(COPY).map((lang) => [lang, { subject: COPY[lang].subject, body: codeMailBody(lang) }]));
}

// `node server/auth/code-mail.js`: the settings patch for the auth project.
if (typeof process !== 'undefined' && process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').slice(-3).join('/'))) {
  console.log(JSON.stringify({ mailTemplates: { code: codeMailTemplates() } }, null, 2));
}
