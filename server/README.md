# Playdeck server

Everything Playdeck needs for its online features: the database schema with its security rules, one-off migrations,
and two small edge functions. The app works fully without any of it (see
[docs/self-hosting.md](../docs/self-hosting.md)); with it, players get Online rooms, friends, leaderboards,
At your pace, the Make gallery, cloud sync, push notifications and the ideas-and-bugs form.

The production instance runs on Infaris Hosting (managed PostgreSQL 17 with a Data API, Infaris Auth, Realtime and
edge functions). The commands below use its CLI, `infaris-guard`; on another stack use the equivalent.

Contents: [Files](#files) · [Design](#design) · [Requirements](#requirements) · [Fresh install](#fresh-install) ·
[Functions to expose](#functions-to-expose) · [Migrations](#migrations) · [Edge functions](#edge-functions) ·
[Realtime](#realtime) · [Make and gallery](#make-and-gallery) · [Account and cloud](#account-and-cloud) ·
[Admin page](#admin-page) · [Operations](#operations)

## Files

| Path | What |
|---|---|
| [`schema.sql`](schema.sql) | The complete schema: tables, indexes, RLS policies, grants, `sk_*` functions and triggers. Idempotent: every statement can be re-run. Statements are separated by a line ending in `;;` |
| [`migrations/`](migrations/) | One-off changes for databases created before a feature existed. Named `YYYY-MM-<topic>.sql`; see [Migrations](#migrations) |
| [`functions/turn-push/`](functions/turn-push/) | Private edge function (Deno, no dependencies), run every minute: sends turn notifications and streak reminders as Web Push. `webpush.js` implements VAPID (RFC 8292) and message encryption (RFC 8291) with WebCrypto only |
| [`functions/feedback/`](functions/feedback/) | Public edge function: receives "Share an idea" and "Report a bug" from the app and mails them to the team. `mail.js` renders the email |
| [`functions/game-builder/`](functions/game-builder/) | Public edge function for Build with AI: streams a conversation with an AI model (free ones such as Gemini, OpenRouter, Cloudflare Workers AI and Groq, or Claude) that writes and changes a game, switches to the next model when one is out of credits, applies the edits on the server, sends a game whose scripts do not parse back to the model to fix, and spends one daily credit per message. `models.js` lists the models, `prompt.js` holds the instructions |
| [`infaris.toml`](infaris.toml) | Infaris Hosting deployment of both functions: paths, access, memory, public environment variables and the every-minute schedule of `turn-push` |

The functions are tested without a server in `tests/webpush.spec.mjs`, `tests/feedback.spec.mjs` and
`tests/builder-server.spec.mjs`.

## Design

- **Identity.** Every player has an auth identity: the account they sign in with, or otherwise an anonymous account of
  the device, created on the first online action. With that token the Data API runs as role `authenticated` and
  `auth.uid()` is the user. A player (profile, table `sk_players`) belongs to one user (`owner_id`); one user can have
  several players (family profiles on one device).
- **Groups.** Players join a group with its invite code, each on their own device, also without signing in. Who is in
  which group is readable (ids only); a group's name and code only to its members, or to whoever just typed the code
  (`sk_group_join` puts it in the setting `sk.group` for the RLS policy, like `sk_claim` does with `sk.claim`).
- **Authorization lives in the database.** Almost all `sk_*` functions are `SECURITY INVOKER`: they run with the
  caller's rights, and RLS policies on the tables decide what the caller may do. Only leaderboards, counts, the
  gallery, the level of the week and the votes per game can also be read without a token (role `anon`).
- **A few `SECURITY DEFINER` functions** check a secret themselves instead of a token: `sk_async_inbox` and
  `sk_async_move_secret` (player id + secret, used by the service worker, which has no token) and `sk_push_take`,
  `sk_push_forget`, `sk_push_remind` (the `turn-push` function's own token). The trigger function `sk_push_enqueue`
  is also `SECURITY DEFINER`. All of them set `search_path = public`.
- **Secrets are stored hashed.** A player's secret (only used to move a player to another user with `sk_claim`, for
  example after signing in or on a new device) and the push token are stored as SHA-256 hashes.
- **The server stores, the app plays.** Game rules, solvers and the board game engine run in the app; the server
  guards turn order, sizes, rate limits and ownership.
- `js/config.js` only contains public values (the Data API URL and its publishable key, the auth and Realtime
  addresses, the public VAPID key, the feedback form URL). Never put a secret key in the app.

## Requirements

- PostgreSQL (production runs 17) with the `pgcrypto` extension available.
- A PostgREST-style Data API that exposes functions as `POST /rpc/<name>` and switches to the roles `anon` and
  `authenticated` based on the request's JWT, passing the JWT claims as `request.jwt.claims`.
- An auth provider whose JWTs end up in `auth.uid()` (the `sub` claim), with anonymous accounts enabled and, for
  cloud sync, sign-in by emailed code. A claim `is_anonymous` and an `email` claim are used to tell signed-in players
  apart (`sk_players.registered`).
- Optional: Realtime (Supabase-compatible, Phoenix protocol). Without a `realtime` schema the Realtime statements in
  `schema.sql` are skipped.
- Optional: an edge runtime with secrets and a scheduler for `turn-push`, and app mail for `feedback`.

## Fresh install

1. **Create the database and auth project.** Enable anonymous sign-in. Allow new accounts (`signupPolicy` open on
   Infaris Auth) if players may sign in for cloud sync.
2. **Apply the schema**, as the database owner, dry run first:

   ```bash
   infaris-guard hosting db change <databaseId> --summary "Playdeck schema" --file server/schema.sql --dry-run
   infaris-guard hosting db change <databaseId> --summary "Playdeck schema" --file server/schema.sql --ack-risks --yes
   ```

   `--summary` is required and names the change in the migration history. Without `--yes` nothing is applied.
   The dry run lists risks (`drop policy if exists` before each policy is re-created, policies `to authenticated`);
   when they are the expected ones, `--ack-risks` lets the real run through. Add `--org <workspaceId>` when the
   database is not in your active workspace (`infaris-guard org` lists them): otherwise the command says
   "Database not found".

   With plain `psql`: `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f server/schema.sql` (the extra `;` of each `;;` is an
   empty statement to psql). A fresh install does **not** need anything from `migrations/`.
3. **Expose the functions** listed below in the Data API, each for the roles shown. The CLI has no command for this;
   use the Guard app or its MCP tool `hosting_expose_data_api` (per function, `dryRun` first, then confirm with the
   database name).
4. **Turn on Realtime** (optional), see [Realtime](#realtime).
5. **Deploy the edge functions** (optional), see [Edge functions](#edge-functions).
6. **Configure the app**: put the Data API URL and its publishable key, the auth URL, the Realtime URL and the public
   VAPID key in `js/config.js`, and add those hosts to `connect-src` in the Content-Security-Policy in `index.html`.

## Functions to expose

Expose these in the Data API. Do not expose the internal helpers `sk_me` and `sk_async_row` (other functions call
them) or the trigger functions (`sk_players_registered`, `sk_push_enqueue`, `sk_creation_reports_counts`, …).

| Feature | Functions | Roles |
|---|---|---|
| Players and friends | `sk_register`, `sk_claim`, `sk_update_profile`, `sk_add_friend`, `sk_friends` | authenticated |
| Groups | `sk_group_create`, `sk_group_join`, `sk_group_leave`, `sk_groups`, `sk_group_board` | authenticated |
| Daily challenge | `sk_submit_daily` | authenticated |
| Leaderboards and counts | `sk_daily_board`, `sk_daily_count`, `sk_top_players` | anon, authenticated |
| Online rooms (2 players) | `sk_room_create`, `sk_room_join`, `sk_quickmatch`, `sk_room_send`, `sk_room_poll`, `sk_room_leave` | authenticated |
| Party rooms (2 to 8 players, spectators, big screen) | `sk_party_create`, `sk_party_join`, `sk_party_send`, `sk_party_poll`, `sk_party_leave`, `sk_party_remove` | authenticated |
| At your pace | `sk_async_create`, `sk_async_join`, `sk_async_list`, `sk_async_get`, `sk_async_move`, `sk_async_resign` | authenticated |
| At your pace without a token | `sk_async_inbox`, `sk_async_move_secret` (player id + secret) | anon, authenticated |
| Cloud sync | `sk_cloud_info`, `sk_cloud_pull`, `sk_cloud_push`, `sk_cloud_reset` | authenticated |
| Push and streak reminder | `sk_push_subscribe`, `sk_push_unsubscribe`, `sk_reminder_set` | authenticated |
| Notification settings (group news, news about your creations) | `sk_push_prefs`, `sk_push_pref` | authenticated |
| Push, for `turn-push` only | `sk_push_take`, `sk_push_forget`, `sk_push_remind`, `sk_push_groups` (checked against the push token inside the function) | anon |
| Make and gallery | `sk_creation_publish`, `sk_creation_update`, `sk_creation_me`, `sk_creation_play`, `sk_creation_finish`, `sk_creation_like`, `sk_creation_rate`, `sk_creation_report`, `sk_creations_mine` | authenticated |
| Gallery for everyone | `sk_gallery`, `sk_creation_get`, `sk_ai_game`, `sk_level_week`, `sk_level_week_pick` (a read-only helper the level of the week's insert policy calls, exposed like `sk_me`) | anon, authenticated |
| AI games in the gallery (with a ticket from `game-builder`) | `sk_ai_publish` (both: five arguments, and six with the icon `p_art`) | authenticated |
| Thumbs up or down per game | `sk_game_vote` | authenticated |
| Votes per game for everyone | `sk_game_votes` | anon, authenticated |
| Games that go together (players who liked one also liked the other) | `sk_game_related` | anon, authenticated |
| Anonymous usage counts (what is played and searched, see [Admin page](#admin-page)) | `sk_usage_add` | anon, authenticated |
| Admin page (`#/admin`, refused for everyone who is not in `sk_admins`) | `sk_is_admin`, `sk_admin_stats` | authenticated |
| Build with AI credits, for `game-builder` with the player's token | `sk_ai_quota`, `sk_ai_take` | authenticated |

The grants in `schema.sql` already match this table; exposing is the Data API's own allow-list on top of them.

Do **not** expose `sk_growth` (the anonymous growth numbers behind `npm run growth`): only the owner may run it, through
`infaris-guard hosting db sql`.

## Migrations

`schema.sql` is always the complete, current state. A migration is a copy of the statements one change added, for
databases that already existed before that change. Each file says in its header when and how to run it. Run them once,
in date order, as the owner, dry run first:

```bash
infaris-guard hosting db change <databaseId> --summary "<what it adds>" --file server/migrations/<file>.sql --dry-run
infaris-guard hosting db change <databaseId> --summary "<what it adds>" --file server/migrations/<file>.sql --ack-risks --yes
```

Add `--org <workspaceId>` when the database is not in your active workspace (see [Fresh install](#fresh-install)).
Some headers contain the production database id; substitute your own. A migration that adds functions also needs
them exposed in the Data API ([Functions to expose](#functions-to-expose)).

| File | What | In `schema.sql`? | Needed on a fresh install? |
|---|---|---|---|
| `2026-12-english-game-ids.sql` | Converts the old Dutch game ids in `sk_daily`, `sk_rooms` and `sk_async`, and adds `sk_game_id_trigger` to convert ids from installations that have not updated yet | No | No (only for databases that stored the old ids) |
| `2026-12-creations.sql` | Make and the gallery: `sk_creations`, plays, likes, reports and their functions | Yes | No |
| `2026-12-leaderboards-signed-in.sql` | `sk_players.registered`: only signed-in players appear on leaderboards | Yes | No |
| `2026-12-groups.sql` | Groups with their own leaderboards: `sk_groups`, `sk_group_members`, `sk_xp_week` (XP at the start of each week, written by `sk_update_profile`) and the `sk_group_*` functions | Yes | No |
| `2026-12-realtime-background-moves.sql` | Realtime read policy `pd_realtime_read` and `sk_async_move_secret` for moves sent by the service worker | Yes | No |
| `2026-12-ai-builder.sql` | Build with AI: daily credits in `sk_ai_usage`, limits in `sk_ai_config`, `sk_ai_quota` and `sk_ai_take` | Yes | No |
| `2026-12-ai-gallery.sql` | Games made with Build with AI in the gallery: check kind `tested`, `sk_creation_html`, `sk_ai_keys`, `sk_ai_publish` (needs a ticket from the content check), `sk_ai_game`; AI game titles stay as checked | Yes | No |
| `2026-12-ai-gallery-icon.sql` | The icon of an AI game goes into the gallery with it: `sk_ai_publish` with a sixth argument `p_art` (an SVG drawn by the AI or an emoji, never a photo), covered by the ticket and kept in `data.art`; the version with five arguments stays for older apps. Run after `2026-12-ai-gallery.sql`, together with a new deploy of `game-builder` | Yes | No |
| `2026-12-party-spectators.sql` | Spectators and the big screen: `sk_party_remove`, the host ends a removed player's or refused spectator's place in a party room | Yes | No |
| `2026-12-ratings.sql` | Stars and quick tags for gallery creations (`sk_creation_ratings`, `sk_creation_rate`, a "Best rated" sort and rating columns in `sk_gallery`, which is dropped and created again), the level of the week (`sk_level_weeks`, `sk_level_week`, `sk_level_week_pick`) and thumbs up or down per game (`sk_game_votes`, `sk_game_vote`, `sk_game_votes()`). Run after `2026-12-creations.sql` | Yes | No |
| `2026-12-suggestions.sql` | Games that go together for 'You might like this too' on the home screen: `sk_game_related()`, per game the 10 games most often liked by the same players (pairs liked together by at least 3 players). Run after `2026-12-ratings.sql` | Yes | No |
| `2026-12-admin.sql` | The admin page: anonymous usage counts in `sk_usage` (`sk_usage_add`), admins by email in `sk_admins` (`sk_is_admin`) and `sk_admin_stats`, everything for `#/admin`. Run after `2026-12-growth.sql`, expose the three functions and add an admin (see [Admin page](#admin-page)) | Yes | No |
| `2026-12-growth.sql` | Growing together: notifications when someone in your group passes you, the winner of the week (Monday morning) and a nudge when others in your group did today's daily challenge (`sk_push_groups`, `sk_players_passed`); for makers when a creation reaches 1, 5, 10, 25… players or likes (`sk_push_made`); on or off per topic (`sk_push_off`, `sk_push_prefs`, `sk_push_pref`); `sk_push_once` against sending twice; `sk_push_queue` gets `title`, `ref` and `num`, and `sk_push_take` returns them; `sk_growth` for `npm run growth`. Run after `2026-12-groups.sql` and `2026-12-creations.sql`, expose the new functions and deploy `turn-push` again | Yes | No |

A new migration: add the statements to `schema.sql` (idempotent: `if not exists`, `create or replace`,
`drop … if exists`), put a copy in `migrations/YYYY-MM-<topic>.sql` with a header that says what it does and when to
run it, and mention it in the Unreleased section of [CHANGELOG.md](../CHANGELOG.md).

## Edge functions

Deploy them with the configuration in `infaris.toml`:

```bash
infaris-guard hosting dev push --file server/infaris.toml
```

Variables are public and live in `infaris.toml`; secrets live only on Hosting and are set from stdin so they never
appear in the shell history or the repository:

```bash
infaris-guard hosting functions secrets set <function> <NAME> --value-stdin
```

| Function | Access | Variables (`infaris.toml`) | Secrets (names only) |
|---|---|---|---|
| `turn-push` | private, called by the schedule every minute | `DATA_URL`, `DATA_KEY` (the Data API URL and its publishable key, as in `js/config.js`) | `PUSH_TOKEN`, `VAPID_PRIVATE_JWK` |
| `feedback` | public, called by the app | `INFARIS_API_URL`, `ALLOWED_ORIGINS` (comma-separated origins allowed to post) | `INFARIS_MAIL_KEY`, `FEEDBACK_TO` (comma-separated recipients) |
| `game-builder` | public, called by the app with the player's token | `DATA_URL`, `DATA_KEY`, `ALLOWED_ORIGINS`, `MODELS` (optional JSON list), `CLOUDFLARE_ACCOUNT_ID`, `MODEL` (Claude, default `claude-opus-5-5`), `EFFORT` (default `high`), `FALLBACKS` (`default` or `off`) | `PUBLISH_SECRET` (for the gallery, see below), at least one of `GEMINI_API_KEY`, `OPENROUTER_API_KEY`, `CLOUDFLARE_API_TOKEN`, `GROQ_API_KEY`, `ANTHROPIC_API_KEY` |

### turn-push setup

A trigger on `sk_async` queues messages in `sk_push_queue` when it becomes someone's turn; `sk_push_remind` queues one
streak reminder per day for players who played yesterday but not yet today, after the hour they chose. Every minute
`turn-push` calls `sk_push_remind`, then `sk_push_groups` (group news: the winner of the week on Monday from 07:00 UTC,
and a nudge in the evening when others in your group already did today's daily challenge), then empties the queue with
`sk_push_take` and sends one encrypted notification per device. Triggers queue the rest themselves: someone in your
group passed you this week (at most once a day), and your creation reached a number of players or likes. Players turn
each kind off with `sk_push_pref` (topics `groups`, `group:<id>` and `made`). Devices the push service no longer knows (404/410) are removed with `sk_push_forget`.

1. **VAPID keys.** Generate a P-256 key pair once:

   ```bash
   node -e "(async()=>{const s=crypto.subtle,k=await s.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign']);const j=await s.exportKey('jwk',k.privateKey);console.log('VAPID_PRIVATE_JWK='+JSON.stringify({d:j.d,x:j.x,y:j.y}));console.log('online.vapid='+Buffer.from(await s.exportKey('raw',k.publicKey)).toString('base64url'))})()"
   ```

   Store the JSON as the secret `VAPID_PRIVATE_JWK` and put the public key in `js/config.js` (`online.vapid`).
   Changing the key pair invalidates every existing push subscription. The VAPID subject defaults to
   `https://playdeck.infaris.app` (`server/functions/turn-push/webpush.js`); change it for your own domain.
2. **Push token.** Generate a random token, store it as the secret `PUSH_TOKEN`, and store only its SHA-256 hash in the
   database:

   ```sql
   insert into sk_push_config (k, v) values ('token_sha256', encode(digest('<the token>', 'sha256'), 'hex'))
   on conflict (k) do update set v = excluded.v;
   ```

3. Deploy, and check the function's logs for `turn-push {"sent":…}` lines.

Push works in every modern browser, and on iPhone and iPad when Playdeck is added to the Home Screen (iOS 16.4 or
newer).

### feedback setup

The app posts the form (form-encoded, so there is no CORS preflight) to the address in `js/config.js`
(`feedback.form`). The function rejects other origins, ignores honeypot and link spam, allows 5 messages per visitor
per 10 minutes, and sends the mail through Hosting's app mail. With an empty `feedback.form` the app links to the
GitHub issue forms instead, and this function is not needed.

### game-builder setup

Build with AI (`#/build` in the app, `js/builder/`) sends the player's chat and the current game to this function. The
function asks one AI model at a time, streamed. Claude (Anthropic Messages API) calls one of two tools, `write_game`
(a complete HTML file) or `edit_game` (find and replace edits); the free models (OpenAI-compatible chat API) put a
fenced HTML file or FIND/REPLACE blocks in their reply. Either way the change is applied here and checked before it
counts, and a rejected change goes back to the model to fix, up to four steps per message. The check covers what the
sandbox would block, the game kit's tag, and JavaScript that doesn't compile (with the line of the mistake), so a
game that could never run goes back to the model instead of to the player. The app gets server-sent events: which
model answers, progress, the text, and every new version of the game.

Games are built on the game kit ([`kit.js`](functions/game-builder/kit.js)): screen scaling, a game loop, the same
input from keys, touch buttons and gamepads, synthesised sound, start, pause and game over screens, the score and best
score, effects and drawing helpers, in Playdeck's style. The model writes `<script src="kit.js"></script>` and only the
game itself (the prompt in [`prompt.js`](functions/game-builder/prompt.js) documents the API, with an example that the
tests check). The function puts the kit into the file it sends the app, on one line so the game's line numbers stay the
same, and folds it back into the tag before a game goes to a model: a version is one complete HTML file that runs
anywhere, and the next change brings the newest kit along. When a new version breaks within 15 seconds of starting,
the app sends the error back to the AI once by itself (that costs a credit, like any message).

Models ([`models.js`](functions/game-builder/models.js)), in this order unless the player picks one under AI model in
the menu: Gemini Flash, OpenRouter (`openrouter/free`, a free model chosen per request), Cloudflare Workers AI, Groq,
and Claude. Only models whose key is set take part. When a model answers with a rate limit, an empty quota, an outage
or no answer within 75 seconds, before anything was applied, the next one takes over in the same request and the
failed one is skipped for a while (an hour after a daily limit). Free tiers have daily limits per key that all players
share, so more keys means more games per day; set `MODELS` to change the list or the model names (they change over
time: when the logs keep naming a model as failing, check its name in the provider's model list). The game itself runs in `sandbox.html`, a
sandboxed frame without network access (see `tools/headers.mjs`), and stays on the player's device.

1. Run `migrations/2026-12-ai-builder.sql` (dry run first) and expose `sk_ai_quota` and `sk_ai_take`.
   Each message costs one credit: 40 a day for signed-in players, 8 for anonymous players, 3000 for everyone
   together. Change them in `sk_ai_config`, for example:

   ```sql
   update sk_ai_config set v = 80 where k = 'signed_in';   -- keys: signed_in, anonymous, total
   ```

2. Create keys for this function only and store each as a secret with
   `infaris-guard hosting functions secrets set game-builder <NAME> --value-stdin` (one is enough; more means more
   credits per day). Never put a key in this repository or in a chat.

   | Secret | Where | Cost |
   | --- | --- | --- |
   | `GEMINI_API_KEY` | [Google AI Studio](https://aistudio.google.com/apikey) | free tier with a daily limit |
   | `OPENROUTER_API_KEY` | [OpenRouter](https://openrouter.ai/keys) | free models with a daily limit |
   | `CLOUDFLARE_API_TOKEN` | Cloudflare dashboard, a token with Workers AI read and edit; also set the variable `CLOUDFLARE_ACCOUNT_ID` in `infaris.toml` | free daily allowance |
   | `GROQ_API_KEY` | [GroqCloud](https://console.groq.com/keys) | free tier with rate limits |
   | `ANTHROPIC_API_KEY` | [Claude Console](https://platform.claude.com/), with a spend limit | paid, used last |

   Free tiers may use what is sent to improve the provider's models; check each provider's terms before going live.
3. Deploy, then put the function's address in `js/config.js` (`builder.url`) and in `connect-src` of the
   Content-Security-Policy in `index.html`. With an empty `builder.url` the app shows that Build with AI is not
   available, and this function is not needed.

4. Publishing AI games in the gallery (optional). Before a game made with AI goes into the gallery the app runs
   three tests: a test run in the sandbox (it starts, shows something, responds to taps and keys, no errors), the
   maker played that version until `playdeck.gameOver`, and a content check here: the app sends
   `{ review: true, html, title, lang }`, which costs one credit, and a model reads the game against the rules in
   [`review.js`](functions/game-builder/review.js) (suitable from about 6 years old, no personal data, no network or
   links, nothing deceptive). When it passes, the function returns a ticket, an HMAC over the file's SHA-256, the
   user id and an expiry 15 minutes ahead; `sk_ai_publish` checks it with the same secret, so only a file that
   passed, for that user, gets in. Both need the same random value; let the database make it and copy it to the
   function through a pipe, so it never appears in a chat, the shell history, a migration file or this repository:

   ```bash
   DB=<databaseId>
   infaris-guard hosting db sql $DB --write --yes \
     --query "insert into sk_ai_keys (k, v) values ('publish', encode(gen_random_bytes(32), 'hex')) on conflict (k) do nothing"
   infaris-guard hosting db sql $DB --json --query "select v from sk_ai_keys where k = 'publish'" \
     | python3 -c "import json,sys; sys.stdout.write(json.load(sys.stdin)['rows'][0][0])" \
     | infaris-guard hosting functions secrets set game-builder PUBLISH_SECRET --value-stdin
   ```

   An icon for a game: `{ icon: true, title, html?, hint?, lang }` costs one credit and returns `{ svg }`, a small tile
   drawn by a model in the style of the built-in game tiles and rebuilt from an allowlist of shapes in
   [`icon.js`](functions/game-builder/icon.js); the app shows it only as an image.
   With the game's icon (`art`: an SVG drawn by the AI, see [`icon.js`](functions/game-builder/icon.js), or an emoji)
   the model checks the icon too and the ticket covers it as well, so `sk_ai_publish` takes it only unchanged. A photo
   as icon stays on the player's device.

   Run `migrations/2026-12-ai-gallery.sql` and `migrations/2026-12-ai-gallery-icon.sql` first and expose both
   `sk_ai_publish` functions and `sk_ai_game`. Without the secret the
   app says that publishing is not set up. Rotating it only invalidates tickets of the last 15 minutes.

The function needs streaming responses of a few minutes (a large game takes one to three minutes to write); it sends
a comment line every 15 seconds so proxies keep the connection open. What players type, and a photo they add, goes to
the AI provider that answers; the app says so on the start screen.

## Realtime

The app (`js/core/realtime.js`) opens one WebSocket and listens to changes in `sk_messages`, `sk_rooms`, `sk_async` and
`sk_cloud`, only as a signal: on a change it fetches the news through the usual functions right away. Polling stays as
the safety net, just much slower while Realtime is live (rooms every 3 s, an open game every 30 s, the inbox and the
cloud every 5 min), so a blocked WebSocket only makes things slower. Subscriptions filter on the player's own rows.

Channels are private (topics `pd:…`); joining needs the SELECT policy `pd_realtime_read` on `realtime.messages`, which
`schema.sql` creates when the `realtime` schema exists. Every change still passes the RLS of its table. On Infaris
Hosting:

```bash
infaris-guard hosting db realtime set <databaseId> --enabled true --auth-project <authProjectId> \
  --tables '[{"schema":"public","table":"sk_messages"},{"schema":"public","table":"sk_rooms"},{"schema":"public","table":"sk_async"},{"schema":"public","table":"sk_cloud"}]'
infaris-guard hosting db change <databaseId> --summary "Realtime policy" --file server/schema.sql --ack-risks --yes   # re-run once Realtime exists
infaris-guard hosting db realtime <databaseId> --json                   # websocketUrl → js/config.js online.realtime
infaris-guard hosting db realtime lint <databaseId>                     # check the setup
```

## Make and gallery

Tables `sk_creations`, `sk_creation_plays`, `sk_creation_likes`, `sk_creation_ratings`, `sk_creation_reports` and
`sk_level_weeks`. Publishing needs a signed-in player (at most 20 a day). A creation goes live at once; reports from
3 different signed-in players hide it from the gallery. To keep a reported creation up after a look, set
`reviewed = true`; to take it down, set `status = 'deleted'`.

- **Ratings.** A player who started a creation (a row in `sk_creation_plays`; the insert policy checks it) can give it
  1 to 5 stars and up to 3 quick tags from a fixed list (`fun`, `clever`, `hard`, `easy`, `creative`, `relaxing`: no
  free text, so nothing to moderate), change them and remove them (`sk_creation_rate`, at most 60 an hour per
  player). Likes stay next to the ratings as they were. "Best rated" (`sk_gallery` with `p_sort = 'rated'`) sorts on
  a weighted average that counts 5 extra votes of 3.5 stars, so a single 5-star vote does not top the list; creations
  without ratings come last.
- **Level of the week.** One creation per ISO week (Monday to Sunday, Europe/Amsterdam), picked by
  `sk_level_week_pick` from the data as it was when the week started: public, not reported by a signed-in player
  (unless reviewed), published or played in the 28 days before, at least 5 players and 3 ratings, never picked
  before, never by the author of the previous pick and preferably for another game. The best weighted rating wins.
  The first `sk_level_week` call of the week (also without a token) stores the pick in `sk_level_weeks`; its insert
  policy allows only the current week with exactly that pick, so nobody can choose it by hand. To replace a pick
  after a look, update or delete its row as the owner (a pick that is deleted or hidden later shows as no level).
  The app gives bonus XP the first time a player finishes it in its week, and an achievement after 5.
- **Votes per game.** Thumbs up or down for each of the app's games (`sk_game_votes`, one row per player per game,
  changeable and removable through `sk_game_vote`, at most 60 an hour and 400 games per player). Anyone can read the
  totals (`sk_game_votes()`); the app shows them as percentages on the game cards and, once you voted, in each thumb
  button. Game ids are only checked for their form: the app ignores ids it does not know.
- **Games that go together.** `sk_game_related()` (also without a token) counts, for every two games, the players
  who gave both a thumbs up, as a cosine (both / sqrt(likes of one × likes of the other)), only pairs at least 3 players
  liked together and per game the 10 strongest. The home screen's 'You might like this too' (`js/shell/suggest.js`)
  mixes it with your own taste and the totals.

Games made with Build with AI are creations with `game = 'ai'` and `check_kind = 'tested'`; their HTML is in
`sk_creation_html` (no direct access, read through `sk_ai_game`), `proof` holds what the app's tests found. Players
can't insert these rows themselves: only `sk_ai_publish` does, with a ticket from the content check (see
[game-builder setup](#game-builder-setup)). At most 5 a day per player; the same file from another player is
refused (a remix must be changed first). Reports work the same as for other creations.

## Account and cloud

- Signing in is never required. Players sign in in the app with a code by email (or the auth provider's hosted page,
  for example for a passkey or a second step); the app uses PKCE without an SDK (`js/core/cloud.js`).
- Infaris Auth sends the mail with the code. Its subject and body come from [`auth/code-mail.js`](auth/code-mail.js),
  in the same look as the ideas-and-bugs mail. After a change, run `node server/auth/code-mail.js` and set the printed
  `mailTemplates` on the auth project (`hosting_update_auth_project`, or Hosting > Auth > Templates).
- `sk_cloud` holds one row per user and key; RLS lets every user see only their own rows and `anon` has no access.
  The `sk_cloud_*` functions are `SECURITY INVOKER` and need a signed-in token (role `authenticated`).
- What syncs: everything under `playdeck:` except language, theme, sound, vibration, active player and the home screen
  filter (those stay per device). Per key the latest change wins.
- The first sign-in on a device that has its own progress while the account has progress too asks the player which one
  to keep. Signing out leaves the progress on the device. Players can delete their cloud data themselves in Settings
  (`sk_cloud_reset`).
- The daily challenge among friends uses `sk_friends`; no extra function is needed.

## Admin page

`#/admin` in the app shows the team what happens in Playdeck: devices per day, the most played games (opened,
finished, won, minutes), categories and modes, what people search for (and find nothing for), when they play, phone
or desktop, installed or in the browser, language, the screens they open, and from the server per game the daily
challenge, Online, At your pace, thumbs and creations, the gallery with its reports, Build with AI and the weekly
growth table (`sk_growth`).

- **Usage counts are anonymous.** The app counts on the device (`js/core/usage.js`) and sends totals per day, kind and
  key to `sk_usage_add` without a token (role `anon`): no player, user, device id or IP address is stored. A search
  term only counts when it is 2 to 30 letters, digits and spaces without a long number. Devices that send Do Not Track
  or Global Privacy Control count nothing, and nothing is sent from `localhost`.
- **Admins** are email addresses in `sk_admins`; `sk_is_admin` checks the signed-in token's `email` claim (never an
  anonymous account). Add one as the owner, without putting the address in this repository:

  ```bash
  infaris-guard hosting db sql <databaseId> --write --yes --query "insert into sk_admins (email) values ('<email>') on conflict do nothing"
  ```

  Remove one with `delete from sk_admins where email = '<email>'`. The admin signs in in the app; Settings then shows
  a link to the admin page.

## Operations

- **Logs.** Function logs and database errors are in the Infaris Hosting dashboard.
- **Housekeeping.** `sk_push_take` deletes queued push messages older than a day; rooms without activity for two hours
  are closed when new rooms are created. Nothing else is cleaned up automatically.
- **Security problems** in the schema or the functions: report them privately, see [SECURITY.md](../SECURITY.md).
