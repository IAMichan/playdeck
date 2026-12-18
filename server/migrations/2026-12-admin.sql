-- Playdeck: the admin page (December 2026). Anonymous usage counts (what is played, how long, what people search for)
-- and one function that gives the team everything at a glance on #/admin.
-- Run once on the database (as the owner), first as a dry run, after 2026-12-growth.sql (sk_admin_stats includes sk_growth):
--   infaris-guard hosting db change mdb6dfc753e178025e03172 --summary "Admin page and usage counts" --file server/migrations/2026-12-admin.sql --dry-run
--   (then the same with --ack-risks --yes instead of --dry-run; add --org <workspaceId> if the database is in another workspace)
-- Then expose sk_usage_add (anon, authenticated), sk_is_admin and sk_admin_stats (authenticated) in the Data API, and
-- make an account admin by its email address (never commit an address to this repository):
--   infaris-guard hosting db sql mdb6dfc753e178025e03172 --write --yes --query "insert into sk_admins (email) values ('<email>') on conflict do nothing"
-- The same statements are in server/schema.sql, so re-running that file later is fine. Safe to run more than once.

-- ---------- anonymous usage counts ----------
-- One row per day (UTC), kind and key with a count: no player, user, device or IP address, so nothing in it leads back
-- to a person. The app counts on the device and sends the totals now and then (js/core/usage.js). Kinds:
--   open, finish, win, mins (minutes played), pick (opened from a search): key = game id
--   mode (solo, daily, duel, level, …), screen (a route such as gallery or settings), hour (00-23, when a game opens)
--   device (key 'all': one per device per day), lang, platform (pwa or browser), form (phone, tablet or desktop)
--   search, search0 (a search without results): key = the search term, lower case, 2 to 30 letters, digits and spaces
-- Anyone can add counts (sk_usage_add, also without a token), so they are a guide, not a ledger: at most 80 items per
-- call, 600 per item and 20000 keys per day.
create table if not exists sk_usage (
  day date not null,
  kind text not null check (kind ~ '^[a-z0-9]{1,12}$'),
  key text not null check (char_length(key) between 1 and 40),
  n bigint not null default 0 check (n >= 0),
  primary key (day, kind, key)
);;
alter table sk_usage enable row level security;;
revoke all on sk_usage from anon, authenticated;;

create or replace function sk_usage_add(p_day date, p_items jsonb) returns integer
language plpgsql security definer set search_path = public as $$
declare v_today date := (now() at time zone 'utc')::date; v_day date; v_n integer := 0; it jsonb; v_kind text; v_key text; v_cnt integer;
begin
  v_day := case when p_day between v_today - 7 and v_today then p_day else v_today end;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 80 then
    raise exception 'invalid items';
  end if;
  if (select count(*) from sk_usage where day = v_day) >= 20000 then return 0; end if;
  for it in select value from jsonb_array_elements(p_items) loop
    if jsonb_typeof(it) <> 'array' or jsonb_array_length(it) <> 3 or jsonb_typeof(it -> 2) <> 'number' then continue; end if;
    v_kind := it ->> 0;
    v_key := lower(btrim(regexp_replace(coalesce(it ->> 1, ''), '\s+', ' ', 'g')));
    v_cnt := least(greatest(floor((it ->> 2)::numeric), 0), 600)::integer;
    if v_cnt = 0 or v_kind is null or v_key = '' then continue; end if;
    if v_kind in ('search', 'search0') then
      -- a word or two, never something that looks like an address, a phone number or a code
      if v_key !~ '^[[:alnum:] ''&.-]{2,30}$' or v_key ~ '[0-9]{5,}' then continue; end if;
    elsif v_kind in ('open', 'finish', 'win', 'mins', 'pick', 'mode', 'screen', 'hour', 'device', 'lang', 'platform', 'form') then
      if v_key !~ '^[a-z0-9-]{1,40}$' then continue; end if;
    else
      continue;
    end if;
    insert into sk_usage (day, kind, key, n) values (v_day, v_kind, v_key, v_cnt)
      on conflict (day, kind, key) do update set n = sk_usage.n + excluded.n;
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;;
revoke all on function sk_usage_add(date, jsonb) from public;;
grant execute on function sk_usage_add(date, jsonb) to anon, authenticated;;

-- ---------- admins ----------
-- Accounts that may open #/admin, by email address (lower case). Only the owner adds them, with SQL (see the header);
-- the address is never in the repository. A signed-in token with that email is an admin; an anonymous one never.
create table if not exists sk_admins (
  email text primary key check (email = lower(email) and email ~ '^[^@[:space:]]+@[^@[:space:]]+$'),
  created_at timestamptz not null default now()
);;
alter table sk_admins enable row level security;;
revoke all on sk_admins from anon, authenticated;;

create or replace function sk_is_admin() returns boolean
language plpgsql stable security definer set search_path = public as $$
declare c jsonb := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
begin
  if c is null or coalesce((c ->> 'is_anonymous')::boolean, false) or coalesce(c ->> 'email', '') = '' then return false; end if;
  return exists (select 1 from sk_admins a where a.email = lower(c ->> 'email'));
end $$;;
revoke all on function sk_is_admin() from public, anon;;
grant execute on function sk_is_admin() to authenticated;;

-- ---------- everything for the admin page ----------
-- Totals only, plus the gallery's creations with their author's player name (already public in the gallery). For the
-- last p_days days (1 to 365): the usage counts per kind (the top 150 keys), per day, per game what the server knows
-- (daily challenge, Online, At your pace, thumbs, creations), the gallery, Build with AI and the weekly table of
-- sk_growth. Refused for anyone who is not an admin.
create or replace function sk_admin_stats(p_days integer default 30) returns json
language plpgsql stable security definer set search_path = public as $$
declare v_days integer := least(greatest(coalesce(p_days, 30), 1), 365); v_today date := (now() at time zone 'utc')::date; v_from date;
begin
  if not sk_is_admin() then raise exception 'not an admin' using errcode = '42501'; end if;
  v_from := v_today - (v_days - 1);
  return json_build_object(
    'at', now(),
    'days', v_days,
    'from', v_from,
    'now', json_build_object(
      'players', (select count(*) from sk_players),
      'signed_in', (select count(*) from sk_players where registered),
      'seen_1d', (select count(*) from sk_players where last_seen > now() - interval '1 day'),
      'seen_7d', (select count(*) from sk_players where last_seen > now() - interval '7 days'),
      'seen_30d', (select count(*) from sk_players where last_seen > now() - interval '30 days'),
      'groups', (select count(*) from sk_groups),
      'friendships', (select count(*) from sk_friends) / 2,
      'push_players', (select count(distinct player_id) from sk_push_subs),
      'reminders', (select count(*) from sk_reminders),
      'rooms_live', (select count(*) from sk_rooms where status <> 'closed' and updated_at > now() - interval '2 hours'),
      'pace_active', (select count(*) from sk_async where status = 'active'),
      'creations', (select count(*) from sk_creations where status = 'public'),
      'ai_games', (select count(*) from sk_creations where status = 'public' and game = 'ai'),
      'ai_today', (select coalesce(sum(n), 0) from sk_ai_usage where day = v_today),
      'ai_users_today', (select count(*) from sk_ai_usage where day = v_today and n > 0)
    ),
    'usage', (select coalesce(json_object_agg(kind, items), '{}'::json) from (
      select kind, json_agg(json_build_array(key, n) order by n desc, key) as items from (
        select kind, key, sum(n) as n, row_number() over (partition by kind order by sum(n) desc, key) as rn
        from sk_usage where day >= v_from group by kind, key
      ) x where rn <= 150 group by kind
    ) y),
    'series', (select coalesce(json_agg(json_build_object(
      'day', d.day,
      'devices', (select coalesce(sum(n), 0) from sk_usage u where u.day = d.day and u.kind = 'device'),
      'opens', (select coalesce(sum(n), 0) from sk_usage u where u.day = d.day and u.kind = 'open'),
      'finishes', (select coalesce(sum(n), 0) from sk_usage u where u.day = d.day and u.kind = 'finish'),
      'mins', (select coalesce(sum(n), 0) from sk_usage u where u.day = d.day and u.kind = 'mins'),
      'searches', (select coalesce(sum(n), 0) from sk_usage u where u.day = d.day and u.kind = 'search'),
      'new_players', (select count(*) from sk_players p where p.created_at >= d.day and p.created_at < d.day + 1),
      'daily', (select count(*) from sk_daily x where x.day = d.day),
      'rooms', (select count(*) from sk_rooms r where r.created_at >= d.day and r.created_at < d.day + 1),
      'pace', (select count(*) from sk_async a where a.created_at >= d.day and a.created_at < d.day + 1),
      'creations', (select count(*) from sk_creations c where c.created_at >= d.day and c.created_at < d.day + 1),
      'ai', (select coalesce(sum(n), 0) from sk_ai_usage a where a.day = d.day)
    ) order by d.day), '[]'::json) from (select g::date as day from generate_series(v_from, v_today, interval '1 day') g) d),
    'games', (select coalesce(json_object_agg(game, json_build_object('daily', daily, 'daily_wins', daily_wins, 'rooms', rooms,
        'pace', pace, 'up', up, 'down', down, 'made', made, 'made_plays', made_plays)), '{}'::json) from (
      select game, sum(daily) as daily, sum(daily_wins) as daily_wins, sum(rooms) as rooms, sum(pace) as pace, sum(up) as up,
        sum(down) as down, sum(made) as made, sum(made_plays) as made_plays from (
        select game, count(*) as daily, count(*) filter (where win) as daily_wins, 0 as rooms, 0 as pace, 0 as up, 0 as down, 0 as made, 0 as made_plays
          from sk_daily where day >= v_from group by game
        union all select game, 0, 0, count(*), 0, 0, 0, 0, 0 from sk_rooms where created_at >= v_from group by game
        union all select game, 0, 0, 0, count(*), 0, 0, 0, 0 from sk_async where created_at >= v_from group by game
        union all select game, 0, 0, 0, 0, count(*) filter (where vote = 1), count(*) filter (where vote = -1), 0, 0 from sk_game_votes group by game
        union all select game, 0, 0, 0, 0, 0, 0, count(*), 0 from sk_creations where created_at >= v_from group by game
        union all select c.game, 0, 0, 0, 0, 0, 0, 0, count(*) from sk_creation_plays p join sk_creations c on c.id = p.creation_id
          where p.started_at >= v_from group by c.game
      ) g group by game
    ) s),
    'creations', (select coalesce(json_agg(row_to_json(t) order by t.plays desc, t.likes desc), '[]'::json) from (
      select c.code, c.game, c.title, c.status, c.created_at, p.name as author,
        (select count(*) from sk_creation_plays x where x.creation_id = c.id and x.started_at >= v_from) as plays,
        (select count(*) from sk_creation_plays x where x.creation_id = c.id and x.finished_at >= v_from) as finished,
        (select count(*) from sk_creation_likes x where x.creation_id = c.id) as likes,
        (select round(avg(stars)::numeric, 2) from sk_creation_ratings x where x.creation_id = c.id) as stars,
        (select count(*) from sk_creation_ratings x where x.creation_id = c.id) as ratings,
        (select count(*) from sk_creation_reports x where x.creation_id = c.id) as reports
      from sk_creations c left join sk_players p on p.id = c.player_id
      where c.status = 'public'
      order by (select count(*) from sk_creation_plays x where x.creation_id = c.id and x.started_at >= v_from) desc, c.created_at desc
      limit 25
    ) t),
    'reported', (select coalesce(json_agg(row_to_json(t) order by t.reports desc), '[]'::json) from (
      select c.code, c.game, c.title, c.reviewed, count(r.*) as reports, max(r.created_at) as last,
        json_agg(distinct r.reason) as reasons
      from sk_creations c join sk_creation_reports r on r.creation_id = c.id
      where c.status = 'public' and not c.reviewed
      group by c.id
      limit 25
    ) t),
    'growth', sk_growth(12)
  );
end $$;;
revoke all on function sk_admin_stats(integer) from public, anon;;
grant execute on function sk_admin_stats(integer) to authenticated;;
