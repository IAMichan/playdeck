# Self-hosting

Playdeck is a static site. You can run your own copy on any static host in a few minutes; the online features
(Online rooms, friends, leaderboards, At your pace, the gallery, cloud sync, push notifications) are optional and need
a backend of your own.

## 1. Static only (no server)

Everything except the online features works: all games, daily challenge, duels via link and QR code, levels, game
night, Nearby multiplayer over WebRTC, profiles and offline play.

```bash
git clone https://github.com/IAMichan/playdeck.git && cd playdeck
node tools/build.mjs        # Node 22+; writes dist/, no npm install needed
```

Or download `playdeck-vX.Y.Z.zip` from a [GitHub release](https://github.com/IAMichan/playdeck/releases): it is the
same `dist/` folder.

Then:

1. **Turn the online part off** (or point it at your own backend, see below). In `js/config.js` set `online.url` to
   `''` (and `cloud.auth` to `''`). The bundled key only works from playdeck.infaris.app anyway. With an empty
   `feedback.form`, "Share an idea" and "Report a bug" open the GitHub issue forms instead. Set `packs: false` to
   turn community games off: players then can't install games that aren't part of your copy
   ([game-packs.md](game-packs.md#turning-packs-off)).
2. **Build** with `node tools/build.mjs` and **publish `dist/`** at the root of a domain (the service worker scope and
   the paths assume `/`).
3. **Serve over HTTPS.** Service workers, the camera (QR scanning) and Web Push only work in a secure context.
4. **Apply the headers.** `dist/_headers` holds the security headers in the format of Cloudflare static assets and
   Netlify. On another server (nginx, Apache, Caddy) set the same headers yourself; `tools/headers.mjs` lists them.
   The Content-Security-Policy is also in a `<meta>` tag in `index.html`, so the app is protected even without them.
   `sandbox.html`, `pack.html`, `pack-fetch.html` and `clip-view.html` get their own, stricter policies (in `_headers` and in their own
   `<meta>` tags). The app opens them without `.html` (`/sandbox`, `/pack`, `/clip-view`, as `tools/serve.mjs` and
   Cloudflare serve them); the replay screen falls back to `clip-view.html` by itself.
5. **Match the host behaviour** that `tools/serve.mjs` mimics: a folder serves its `index.html`, `/index.html`
   redirects to `/`, an unknown path gets `404.html`, and `sw.js` must not be cached for long (send
   `Cache-Control: no-cache` for it).

`node tools/serve.mjs [port]` is a good reference implementation of all of this, but it only speaks plain HTTP, so use
it on `localhost` only. Other devices (on a home network too) need it behind an HTTPS reverse proxy with a certificate
they trust: `js/boot.js` sends every plain-http address other than `localhost` to https, and the service worker and the
camera need a secure context anyway.

### Your own domain

The repository is set up for https://playdeck.infaris.app. For another domain, also change:

- `SITE_URL` in `tools/pages.mjs`, the one site URL of everything generated (`robots.txt`, `sitemap.xml`, the static
  game pages, structured data; `tools/seo.mjs` uses it too);
- the canonical and Open Graph URLs in `index.html`, and the canonical in `over/index.html`;
- `Canonical` and `Policy` in the `security.txt` that `tools/headers.mjs` generates;
- for the online part: `ALLOWED_ORIGINS` in `server/infaris.toml`, `SITE` in `server/functions/feedback/mail.js` and
  the VAPID subject of turn-push (see [server/README.md](../server/README.md));
- the `connect-src` list of the Content-Security-Policy in `index.html`, if you add your own backend.

## 2. With your own backend

The online part needs:

- PostgreSQL (Playdeck runs on 17) with a PostgREST-style Data API that exposes functions as `POST /rpc/<name>` and
  runs requests as the roles `anon` (no token) and `authenticated` (a user's JWT);
- an auth provider that issues JWTs whose `sub` ends up in `auth.uid()`, with anonymous accounts enabled (every device
  gets one on its first online action) and, for cloud sync, sign-in by email code;
- optionally a Supabase-compatible Realtime server (Phoenix protocol) for instant updates, a scheduler and a Deno-style
  edge runtime for push notifications, and app mail for the ideas-and-bugs form.

Infaris Hosting (where playdeck.infaris.app runs) provides all of these. A self-hosted Supabase stack has the same
shape (PostgREST, GoTrue-style auth with anonymous sign-in, Realtime, Deno edge functions), but has not been tested.

Step by step, including the database schema, the functions to expose per role, migrations, the edge functions and
their secrets: **[server/README.md](../server/README.md)**.

Then point the app at it in [`js/config.js`](../js/config.js):

| Field | Value |
|---|---|
| `online.url` | your Data API base URL, ending in `/rest/v1` or equivalent |
| `online.key` | your **publishable** (anon) key; never a service or secret key |
| `online.vapid` | the public VAPID key for push notifications |
| `online.realtime` | your Realtime WebSocket URL, or `false` for polling only |
| `cloud.auth` | your auth base URL, or `''` for no account and cloud features |
| `feedback.form` | the URL of your feedback function, or `''` to use GitHub issues |

and add every one of those hosts to `connect-src` in the Content-Security-Policy in `index.html` (`https://…` and, for
Realtime, `wss://…`). Without that the browser blocks the requests.

## Updating

Pull the latest `main` (or a newer release), rebuild and publish `dist/` again. Installed apps update themselves via the
service worker. If you run a backend, check [CHANGELOG.md](../CHANGELOG.md) and `server/migrations/` for schema changes
to apply.

## Licence

Playdeck is MIT licensed. Keep `LICENSE` and `THIRD_PARTY_NOTICES.md` with your copy (the build already copies both
into `dist/`). Please use your own name and logo for a public fork, so players don't confuse it with Playdeck.
