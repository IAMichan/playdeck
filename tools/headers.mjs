/* Security headers and security.txt, shared by tools/build.mjs (dist/_headers, dist/.well-known/security.txt)
   and tools/serve.mjs (so the tests run under the same Content-Security-Policy as the live site).
   The CSP itself lives in the <meta http-equiv> of index.html: that works on any host. The header adds
   frame-ancestors, which a meta tag cannot set. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { root } from './version.mjs';

/** The policy of the <meta http-equiv> in index.html; the static pages (tools/pages.mjs) carry the same tag. */
export function metaCsp() {
  const m = /<meta http-equiv="Content-Security-Policy" content="([^"]+)">/.exec(readFileSync(join(root, 'index.html'), 'utf8'));
  if (!m) throw new Error('index.html: Content-Security-Policy meta tag is missing');
  return m[1];
}

export function csp() {
  return metaCsp() + "; frame-ancestors 'self'";
}

/** The player of Build with AI (sandbox.html) runs games the AI wrote, as inline scripts in a sandboxed iframe without
    allow-same-origin. Its own policy allows those scripts but nothing from the network: no connect, no external files. */
export const SANDBOX = '/sandbox.html';
/** Hosting redirects /sandbox.html to /sandbox and serves the page there (the app loads /sandbox): both addresses get
    the sandbox's headers. */
export const SANDBOX_PATHS = [SANDBOX, '/sandbox'];
/** Also in a meta tag in sandbox.html (without frame-ancestors, which a meta tag can't set); tools/check.mjs compares. */
export function sandboxMetaCsp() {
  return "default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; connect-src 'none'; worker-src blob:; child-src blob:; base-uri 'none'; form-action 'none'";
}
export function sandboxCsp() {
  return sandboxMetaCsp() + "; frame-ancestors 'self'";
}

/** Community games (game packs, docs/game-packs.md). pack.html runs a pack's code in a sandboxed frame without
    allow-same-origin: inline scripts only, no eval, no network at all. pack-fetch.html runs no pack code; it only
    downloads a pack from an address the player typed in (https, or http on this computer for developers), so the
    app's own connect-src stays as it is. Both pages carry the same policy in a <meta> tag as well. */
export const PACK = '/pack.html';
export const PACK_FETCH = '/pack-fetch.html';
export function packCsp() {
  return "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'";
}
export function packFetchCsp() {
  return "default-src 'none'; script-src 'unsafe-inline'; connect-src https: http://localhost:* http://127.0.0.1:*; base-uri 'none'; form-action 'none'; frame-ancestors 'self'";
}
/** The screen of a replay of a game that ran in a sandboxed frame (clip-view.html, js/shell/replay.js): only its own
    script (by its nonce), so nothing of the recording runs, not even an event handler attribute; no network. */
export const CLIP_VIEW = '/clip-view.html';
export function clipViewMetaCsp() {
  return "default-src 'none'; script-src 'nonce-pdclipview'; style-src 'unsafe-inline'; img-src data: blob:; media-src blob:; font-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'";
}
export function clipViewCsp() {
  return clipViewMetaCsp() + "; frame-ancestors 'self'";
}
// Hosting also serves every .html page without its extension (/pack.html as /pack): both addresses get the policy.
const OWN_CSP = { [PACK]: packCsp, [PACK_FETCH]: packFetchCsp, '/pack': packCsp, '/pack-fetch': packFetchCsp, [CLIP_VIEW]: clipViewCsp, '/clip-view': clipViewCsp };
for (const p of SANDBOX_PATHS) OWN_CSP[p] = sandboxCsp;

/** The headers of a path: every page gets the site's policy, except the sandboxes, which get their own. */
export function securityHeaders(path) {
  return {
    'Content-Security-Policy': OWN_CSP[path] ? OWN_CSP[path]() : csp(),
    'Strict-Transport-Security': 'max-age=31536000',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'X-Permitted-Cross-Domain-Policies': 'none',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    // the frames for AI games, community games and replays only run inside the app: never in search results
    ...(OWN_CSP[path] ? { 'X-Robots-Tag': 'noindex, nofollow' } : {}),
  };
}

/** dist/_headers in the Cloudflare static-assets format. */
export function headersFile() {
  // the sandbox: the policy of /* is detached (!) and replaced by its own. It may be kept a while, so games made with
  // AI keep opening without a connection (a sandboxed frame is not served by the service worker).
  return '/*\n' + Object.entries(securityHeaders()).map(([k, v]) => `  ${k}: ${v}`).join('\n') + '\n'
    + Object.keys(OWN_CSP).map((p) => p + '\n  ! Content-Security-Policy\n  Content-Security-Policy: ' + OWN_CSP[p]() + '\n  Cache-Control: public, max-age=86400, stale-while-revalidate=2592000\n  X-Robots-Tag: noindex, nofollow\n').join('');
}

/** RFC 9116; Expires one year after the build, so every deploy renews it. */
export function securityTxt(now = new Date()) {
  const expires = new Date(now.getTime() + 365 * 864e5).toISOString().replace(/\.\d+Z$/, 'Z');
  return [
    'Contact: https://github.com/IAMichan/playdeck/security/advisories/new',
    `Expires: ${expires}`,
    'Preferred-Languages: en, nl',
    'Canonical: https://playdeck.infaris.app/.well-known/security.txt',
    'Policy: https://github.com/IAMichan/playdeck/blob/main/SECURITY.md',
    '',
  ].join('\n');
}
