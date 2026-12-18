-- Playdeck online: schema for Guard Hosting (managed PostgreSQL + Data API).
-- Principle: every player has an Infaris Auth identity (an anonymous account, or the account they sign in
-- with for the cloud). With that token the Data API runs as role "authenticated" and auth.uid() is the user.
-- All sk_* functions are SECURITY INVOKER: they run with the caller's rights and RLS decides what the caller may do.
-- A player (profile) belongs to one user (owner_id). A player's secret now only serves to move it to another
-- user (sk_claim), for example after signing in or on a new device; it is stored hashed.
-- Only leaderboards and counts can also be read by anon (without a token).
-- Each statement stands alone (separated by a line with ";;") for `hosting db change`; everything can be re-run.

create extension if not exists pgcrypto;;

create table if not exists sk_players (
  id uuid primary key default gen_random_uuid(),
  secret_hash text not null,
  name text not null check (char_length(name) between 1 and 20),
  avatar text not null default '🙂' check (char_length(avatar) <= 8),
  friend_code text not null unique,
  xp integer not null default 0 check (xp >= 0),
  level integer not null default 1 check (level between 1 and 999),
  created_at timestamptz not null default now(),
  last_seen timestamptz not null default now()
);;

create table if not exists sk_friends (
  player_id uuid not null references sk_players(id) on delete cascade,
  friend_id uuid not null references sk_players(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (player_id, friend_id),
  check (player_id <> friend_id)
);;

create table if not exists sk_daily (
  player_id uuid not null references sk_players(id) on delete cascade,
  game text not null check (game ~ '^[a-z0-9-]{1,40}$'),
  day date not null,
  win boolean not null,
  score integer,
  hints integer not null default 0,
  created_at timestamptz not null default now(),
  primary key (player_id, game, day)
);;
create index if not exists sk_daily_board on sk_daily (game, day, win, score);;

create table if not exists sk_rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  game text not null check (game ~ '^[a-z0-9-]{1,40}$'),
  options jsonb not null default '{}'::jsonb,
  seed bigint not null,
  host_id uuid not null references sk_players(id) on delete cascade,
  guest_id uuid references sk_players(id) on delete cascade,
  public boolean not null default false,
  status text not null default 'open' check (status in ('open', 'playing', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);;
create unique index if not exists sk_rooms_code_open on sk_rooms (code) where status <> 'closed';;
create index if not exists sk_rooms_quick on sk_rooms (game, public, status, created_at);;

create table if not exists sk_messages (
  id bigserial primary key,
  room_id uuid not null references sk_rooms(id) on delete cascade,
  sender uuid not null references sk_players(id) on delete cascade,
  body jsonb not null check (pg_column_size(body) < 4096),
  created_at timestamptz not null default now()
);;
create index if not exists sk_messages_room on sk_messages (room_id, id);;

-- party rooms (Escape room): one host and up to 7 guests in one room. Members are in sk_party_members; a message
-- can be meant for one member (to_id) or for everyone in the room (to_id null).
alter table sk_rooms add column if not exists party boolean not null default false;;
alter table sk_messages add column if not exists to_id uuid references sk_players(id) on delete cascade;;
create table if not exists sk_party_members (
  room_id uuid not null references sk_rooms(id) on delete cascade,
  player_id uuid not null references sk_players(id) on delete cascade,
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  primary key (room_id, player_id)
);;
create index if not exists sk_party_members_player on sk_party_members (player_id);;
alter table sk_party_members enable row level security;;

alter table sk_players enable row level security;;
alter table sk_friends enable row level security;;
alter table sk_daily enable row level security;;
alter table sk_rooms enable row level security;;
alter table sk_messages enable row level security;;


-- ---------- owner per player (Infaris Auth) ----------
alter table sk_players add column if not exists owner_id uuid;;
alter table sk_players alter column secret_hash drop not null;;
create index if not exists sk_players_owner on sk_players (owner_id);;

-- ---------- leaderboards: only signed-in players ----------
-- Without signing in you play with an anonymous Infaris account: you can play online and read leaderboards,
-- but you are not on them. "registered" follows the token of whoever last wrote the player (sk_me runs on
-- every call, so it is current); a trigger sets it, the client cannot. Signed in means: the token is not
-- marked anonymous, and it carries an email address or the user keeps progress in the cloud (sk_cloud, only
-- for signed-in users). So it holds whether or not the token carries is_anonymous.
-- Without JWT claims (the owner running a migration or backfill) the statement decides.
alter table sk_players add column if not exists registered boolean not null default false;;
create or replace function sk_players_registered() returns trigger
language plpgsql security invoker set search_path = public as $$
declare c jsonb := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
begin
  if c is null then return new; end if;
  new.registered := not coalesce((c ->> 'is_anonymous')::boolean, false)
    and (coalesce(c ->> 'email', '') <> '' or exists (select 1 from sk_cloud where user_id = new.owner_id and new.owner_id = (select auth.uid())));
  return new;
end $$;;
drop trigger if exists sk_players_registered on sk_players;;
create trigger sk_players_registered before insert or update on sk_players for each row execute function sk_players_registered();;

-- the old SECURITY DEFINER functions with (id, secret) are dropped
drop function if exists sk_register(text, text);;
drop function if exists sk_update_profile(uuid, text, text, text, integer, integer);;
drop function if exists sk_submit_daily(uuid, text, text, date, boolean, integer, integer);;
drop function if exists sk_add_friend(uuid, text, text);;
drop function if exists sk_friends(uuid, text, date);;
drop function if exists sk_quickmatch(uuid, text, text, jsonb);;
drop function if exists sk_room_create(uuid, text, text, jsonb, boolean);;
drop function if exists sk_room_join(uuid, text, text);;
drop function if exists sk_room_send(uuid, text, uuid, jsonb);;
drop function if exists sk_room_poll(uuid, text, uuid, bigint);;
drop function if exists sk_room_leave(uuid, text, uuid);;
drop function if exists sk_auth(uuid, text);;

-- ---------- privileges and RLS ----------
-- players: public fields readable by everyone (leaderboards, friends); never the secret
drop policy if exists sk_players_read on sk_players;;
create policy sk_players_read on sk_players for select to anon, authenticated using (true);;
drop policy if exists sk_players_insert on sk_players;;
create policy sk_players_insert on sk_players for insert to authenticated with check (owner_id = (select auth.uid()));;
-- update: your own player, or a player whose secret you know (sk_claim puts it in sk.claim)
drop policy if exists sk_players_update on sk_players;;
create policy sk_players_update on sk_players for update to authenticated
  using (owner_id = (select auth.uid()) or secret_hash = encode(digest(coalesce(nullif(current_setting('sk.claim', true), ''), gen_random_uuid()::text), 'sha256'), 'hex'))
  with check (owner_id = (select auth.uid()));;
revoke all on sk_players from anon, authenticated;;
grant select (id, name, avatar, friend_code, xp, level, created_at, last_seen, registered) on sk_players to anon;;
grant select (id, name, avatar, friend_code, xp, level, created_at, last_seen, owner_id, registered) on sk_players to authenticated;;
grant insert (id, secret_hash, name, avatar, friend_code, owner_id) on sk_players to authenticated;;
grant update (name, avatar, xp, level, last_seen, owner_id) on sk_players to authenticated;;

-- friends: you see the friendships of your own players; adding goes both ways
drop policy if exists sk_friends_read on sk_friends;;
create policy sk_friends_read on sk_friends for select to authenticated
  using (exists (select 1 from sk_players p where p.id = player_id and p.owner_id = (select auth.uid())));;
drop policy if exists sk_friends_insert on sk_friends;;
create policy sk_friends_insert on sk_friends for insert to authenticated
  with check (exists (select 1 from sk_players p where p.id in (player_id, friend_id) and p.owner_id = (select auth.uid())));;
revoke all on sk_friends from anon, authenticated;;
grant select, insert on sk_friends to authenticated;;

-- daily challenge: results are public, only your own player can submit
drop policy if exists sk_daily_read on sk_daily;;
create policy sk_daily_read on sk_daily for select to anon, authenticated using (true);;
drop policy if exists sk_daily_insert on sk_daily;;
create policy sk_daily_insert on sk_daily for insert to authenticated
  with check (exists (select 1 from sk_players p where p.id = player_id and p.owner_id = (select auth.uid())));;
revoke all on sk_daily from anon, authenticated;;
grant select on sk_daily to anon, authenticated;;
grant insert on sk_daily to authenticated;;

-- rooms: your own rooms, plus open rooms (joining with a code or quick match) and running party rooms
-- (party members are not checked here: sk_party_members refers to sk_rooms, and RLS may not go round in a circle)
drop policy if exists sk_rooms_read on sk_rooms;;
create policy sk_rooms_read on sk_rooms for select to authenticated using (
  status = 'open' or (party and status <> 'closed')
  or exists (select 1 from sk_players p where p.id in (host_id, guest_id) and p.owner_id = (select auth.uid())));;
drop policy if exists sk_rooms_insert on sk_rooms;;
create policy sk_rooms_insert on sk_rooms for insert to authenticated
  with check (exists (select 1 from sk_players p where p.id = host_id and p.owner_id = (select auth.uid())));;
-- update: your own room, an open room without a guest (joining), or an abandoned room (closing)
drop policy if exists sk_rooms_update on sk_rooms;;
create policy sk_rooms_update on sk_rooms for update to authenticated
  using (
    exists (select 1 from sk_players p where p.id in (host_id, guest_id) and p.owner_id = (select auth.uid()))
    or (status = 'open' and guest_id is null)
    or updated_at < now() - interval '2 hours')
  with check (
    status = 'closed'
    or exists (select 1 from sk_players p where p.id in (host_id, guest_id) and p.owner_id = (select auth.uid())));;
revoke all on sk_rooms from anon, authenticated;;
grant select, insert, update on sk_rooms to authenticated;;

-- party members: you see your own memberships, the host sees everyone in their room
drop policy if exists sk_party_members_read on sk_party_members;;
create policy sk_party_members_read on sk_party_members for select to authenticated using (
  exists (select 1 from sk_players p where p.id = player_id and p.owner_id = (select auth.uid()))
  or exists (select 1 from sk_rooms r join sk_players p on p.id = r.host_id where r.id = room_id and p.owner_id = (select auth.uid())));;
-- joining: only with your own player, only an open party room
drop policy if exists sk_party_members_insert on sk_party_members;;
create policy sk_party_members_insert on sk_party_members for insert to authenticated with check (
  exists (select 1 from sk_players p where p.id = player_id and p.owner_id = (select auth.uid()))
  and exists (select 1 from sk_rooms r where r.id = room_id and r.party and r.status = 'open'));;
drop policy if exists sk_party_members_update on sk_party_members;;
create policy sk_party_members_update on sk_party_members for update to authenticated
  using (exists (select 1 from sk_players p where p.id = player_id and p.owner_id = (select auth.uid())))
  with check (exists (select 1 from sk_players p where p.id = player_id and p.owner_id = (select auth.uid())));;
revoke all on sk_party_members from anon, authenticated;;
grant select, insert, update on sk_party_members to authenticated;;

-- messages: only within a room one of your players is in; in a party room only messages for everyone or for you
drop policy if exists sk_messages_read on sk_messages;;
create policy sk_messages_read on sk_messages for select to authenticated using (
  exists (select 1 from sk_rooms r join sk_players p on p.id in (r.host_id, r.guest_id)
    where r.id = room_id and p.owner_id = (select auth.uid()))
  or (exists (select 1 from sk_party_members m join sk_players p on p.id = m.player_id
      where m.room_id = sk_messages.room_id and m.left_at is null and p.owner_id = (select auth.uid()))
    and (to_id is null or exists (select 1 from sk_players p where p.id = to_id and p.owner_id = (select auth.uid())))));;
drop policy if exists sk_messages_insert on sk_messages;;
create policy sk_messages_insert on sk_messages for insert to authenticated with check (
  exists (select 1 from sk_players p where p.id = sender and p.owner_id = (select auth.uid()))
  and (exists (select 1 from sk_rooms r where r.id = room_id and sender in (r.host_id, r.guest_id))
    or exists (select 1 from sk_party_members m where m.room_id = sk_messages.room_id and m.player_id = sender and m.left_at is null)));;
revoke all on sk_messages from anon, authenticated;;
grant select, insert on sk_messages to authenticated;;
grant usage on sequence sk_messages_id_seq to authenticated;;

-- ---------- functions ----------
-- your own player, or an error; keeps last_seen up to date. Also exposed in the API (harmless): the platform revokes
-- privileges on functions that are not in it, and the other functions call it.
create or replace function sk_me(p_id uuid) returns uuid
language plpgsql security invoker set search_path = public as $$
begin
  if (select auth.uid()) is null then raise exception 'unauthorized' using errcode = '28000'; end if;
  update sk_players set last_seen = now() where id = p_id and owner_id = (select auth.uid());
  if not found then raise exception 'not owner' using errcode = '28000'; end if;
  return p_id;
end $$;;

create or replace function sk_register(p_name text, p_avatar text) returns json
language plpgsql security invoker set search_path = public as $$
declare v_secret text := encode(gen_random_bytes(24), 'hex'); v_code text; v_id uuid := gen_random_uuid();
begin
  if (select auth.uid()) is null then raise exception 'unauthorized' using errcode = '28000'; end if;
  loop
    v_code := upper(substr(translate(encode(gen_random_bytes(6), 'base64'), '+/=0O1Il', 'XYZABCDE'), 1, 6));
    exit when not exists (select 1 from sk_players where friend_code = v_code);
  end loop;
  insert into sk_players (id, secret_hash, name, avatar, friend_code, owner_id)
  values (v_id, encode(digest(v_secret, 'sha256'), 'hex'), left(coalesce(nullif(trim(p_name), ''), 'Speler'), 20), left(coalesce(p_avatar, '🙂'), 8), v_code, (select auth.uid()));
  return json_build_object('id', v_id, 'secret', v_secret, 'friend_code', v_code);
end $$;;

-- take over a player with its secret (new device, signed in, or a player from before accounts)
create or replace function sk_claim(p_id uuid, p_secret text) returns json
language plpgsql security invoker set search_path = public as $$
declare v_code text;
begin
  if (select auth.uid()) is null then raise exception 'unauthorized' using errcode = '28000'; end if;
  perform set_config('sk.claim', coalesce(p_secret, ''), true);
  update sk_players set owner_id = (select auth.uid()), last_seen = now() where id = p_id returning friend_code into v_code;
  perform set_config('sk.claim', '', true);
  if v_code is null then raise exception 'unauthorized' using errcode = '28000'; end if;
  return json_build_object('friend_code', v_code);
end $$;;

create or replace function sk_update_profile(p_id uuid, p_name text, p_avatar text, p_xp integer, p_level integer) returns json
language plpgsql security invoker set search_path = public as $$
declare v_code text;
begin
  perform sk_me(p_id);
  -- the first update of a week remembers the XP it started with, for "XP this week" in groups (sk_group_board)
  insert into sk_xp_week (player_id, week, xp_start)
  select id, date_trunc('week', current_date)::date, xp from sk_players where id = p_id
  on conflict do nothing;
  update sk_players set
    name = left(coalesce(nullif(trim(p_name), ''), name), 20),
    avatar = left(coalesce(p_avatar, avatar), 8),
    xp = greatest(xp, least(coalesce(p_xp, xp), 10000000)),
    level = greatest(level, least(coalesce(p_level, level), 999))
  where id = p_id returning friend_code into v_code;
  return json_build_object('friend_code', v_code);
end $$;;

create or replace function sk_submit_daily(p_id uuid, p_game text, p_day date, p_win boolean, p_score integer, p_hints integer) returns json
language plpgsql security invoker set search_path = public as $$
begin
  perform sk_me(p_id);
  -- leaderboards are for signed-in players only (an anonymous account sees them, but is not on them);
  -- sk_me just updated the player, so the trigger has set registered from this caller's token
  if not (select registered from sk_players where id = p_id) then
    raise exception 'sign in required' using errcode = '28000';
  end if;
  if p_day < current_date - 1 or p_day > current_date + 1 then raise exception 'invalid day'; end if;
  insert into sk_daily (player_id, game, day, win, score, hints)
  values (p_id, p_game, p_day, p_win, p_score, greatest(coalesce(p_hints, 0), 0))
  on conflict do nothing;
  return json_build_object('ok', true);
end $$;;

-- leaderboard of a daily challenge; p_better = 'min' or 'max'
create or replace function sk_daily_board(p_game text, p_day date, p_better text, p_limit integer default 50)
returns table (rank bigint, name text, avatar text, score integer, hints integer, friend_code text)
language sql security invoker set search_path = public stable as $$
  select row_number() over (order by case when p_better = 'min' then d.score end asc, case when p_better = 'max' then d.score end desc, d.hints, d.created_at),
         pl.name, pl.avatar, d.score, d.hints, pl.friend_code
  from sk_daily d join sk_players pl on pl.id = d.player_id
  where d.game = p_game and d.day = p_day and d.win and pl.registered
  order by 1 limit least(coalesce(p_limit, 50), 200)
$$;;

create or replace function sk_daily_count(p_game text, p_day date) returns json
language sql security invoker set search_path = public stable as $$
  select json_build_object('players', count(*), 'wins', count(*) filter (where win)) from sk_daily where game = p_game and day = p_day
$$;;

create or replace function sk_add_friend(p_id uuid, p_code text) returns json
language plpgsql security invoker set search_path = public as $$
declare f record;
begin
  perform sk_me(p_id);
  select id, name, avatar into f from sk_players where friend_code = upper(trim(p_code));
  if not found then raise exception 'unknown code'; end if;
  if f.id = p_id then raise exception 'own code'; end if;
  insert into sk_friends (player_id, friend_id) values (p_id, f.id) on conflict do nothing;
  insert into sk_friends (player_id, friend_id) values (f.id, p_id) on conflict do nothing;
  return json_build_object('name', f.name, 'avatar', f.avatar);
end $$;;

create or replace function sk_friends(p_id uuid, p_day date)
returns table (name text, avatar text, friend_code text, xp integer, level integer, last_seen timestamptz, today json)
language plpgsql security invoker set search_path = public as $$
begin
  perform sk_me(p_id);
  return query
  select f.name, f.avatar, f.friend_code, f.xp, f.level, f.last_seen,
         (select coalesce(json_object_agg(d.game, json_build_object('win', d.win, 'score', d.score, 'hints', d.hints)), '{}'::json) from sk_daily d where d.player_id = f.id and d.day = p_day)
  from sk_friends fr join sk_players f on f.id = fr.friend_id
  where fr.player_id = p_id
  union all
  select p.name, p.avatar, p.friend_code, p.xp, p.level, p.last_seen,
         (select coalesce(json_object_agg(d.game, json_build_object('win', d.win, 'score', d.score, 'hints', d.hints)), '{}'::json) from sk_daily d where d.player_id = p.id and d.day = p_day)
  from sk_players p where p.id = p_id;
end $$;;

create or replace function sk_top_players(p_limit integer default 50)
returns table (rank bigint, name text, avatar text, level integer, xp integer)
language sql security invoker set search_path = public stable as $$
  select row_number() over (order by xp desc, created_at), name, avatar, level, xp
  from sk_players where last_seen > now() - interval '30 days' and registered
  order by xp desc, created_at limit least(coalesce(p_limit, 50), 200)
$$;;

-- rooms: private (with a code) or public (quick match)
create or replace function sk_room_create(p_id uuid, p_game text, p_options jsonb, p_public boolean) returns json
language plpgsql security invoker set search_path = public as $$
declare v_code text; r sk_rooms;
begin
  perform sk_me(p_id);
  update sk_rooms set status = 'closed' where host_id = p_id and status <> 'closed';
  update sk_rooms set status = 'closed' where status <> 'closed' and updated_at < now() - interval '2 hours';
  loop
    v_code := lpad((floor(random() * 10000))::int::text, 4, '0');
    exit when not exists (select 1 from sk_rooms where code = v_code and status <> 'closed');
  end loop;
  insert into sk_rooms (code, game, options, seed, host_id, public)
  values (v_code, p_game, coalesce(p_options, '{}'::jsonb), floor(random() * 4294967295)::bigint, p_id, coalesce(p_public, false))
  returning * into r;
  return json_build_object('room', r.id, 'code', r.code, 'seed', r.seed, 'options', r.options, 'host', true);
end $$;;

create or replace function sk_room_join(p_id uuid, p_code text) returns json
language plpgsql security invoker set search_path = public as $$
declare r sk_rooms; me record; h record;
begin
  perform sk_me(p_id);
  select * into r from sk_rooms where code = trim(p_code) and status = 'open' and guest_id is null and host_id <> p_id and not party for update;
  if not found then raise exception 'room not found'; end if;
  update sk_rooms set guest_id = p_id, status = 'playing', updated_at = now() where id = r.id;
  select name, avatar into me from sk_players where id = p_id;
  select name, avatar into h from sk_players where id = r.host_id;
  insert into sk_messages (room_id, sender, body) values (r.id, p_id, json_build_object('t', 'hello', 'name', me.name, 'avatar', me.avatar)::jsonb);
  return json_build_object('room', r.id, 'code', r.code, 'game', r.game, 'seed', r.seed, 'options', r.options, 'host', false, 'opponent', h.name, 'opponentAvatar', h.avatar);
end $$;;

-- quick match: take a waiting public room for this game, or create one
create or replace function sk_quickmatch(p_id uuid, p_game text, p_options jsonb) returns json
language plpgsql security invoker set search_path = public as $$
declare r sk_rooms;
begin
  perform sk_me(p_id);
  select * into r from sk_rooms
  where game = p_game and public and status = 'open' and guest_id is null and host_id <> p_id and updated_at > now() - interval '2 minutes'
  order by created_at limit 1 for update skip locked;
  if found then return sk_room_join(p_id, r.code); end if;
  return sk_room_create(p_id, p_game, p_options, true);
end $$;;

create or replace function sk_room_send(p_id uuid, p_room uuid, p_body jsonb) returns bigint
language plpgsql security invoker set search_path = public as $$
declare v bigint;
begin
  perform sk_me(p_id);
  if not exists (select 1 from sk_rooms where id = p_room and status <> 'closed' and (host_id = p_id or guest_id = p_id)) then raise exception 'not in room'; end if;
  insert into sk_messages (room_id, sender, body) values (p_room, p_id, p_body) returning id into v;
  update sk_rooms set updated_at = now() where id = p_room;
  return v;
end $$;;

-- the opponent's messages after p_after; also keeps a waiting room alive
create or replace function sk_room_poll(p_id uuid, p_room uuid, p_after bigint)
returns table (id bigint, body jsonb, status text)
language plpgsql security invoker set search_path = public as $$
declare r sk_rooms;
begin
  perform sk_me(p_id);
  select * into r from sk_rooms where sk_rooms.id = p_room and (host_id = p_id or guest_id = p_id);
  if not found then raise exception 'not in room'; end if;
  update sk_rooms set updated_at = now() where sk_rooms.id = p_room and r.status = 'open';
  return query select m.id, m.body, r.status from sk_messages m where m.room_id = p_room and m.id > coalesce(p_after, 0) and m.sender <> p_id order by m.id limit 100;
  if not found then return query select 0::bigint, null::jsonb, r.status; end if;
end $$;;

create or replace function sk_room_leave(p_id uuid, p_room uuid) returns void
language plpgsql security invoker set search_path = public as $$
begin
  perform sk_me(p_id);
  update sk_rooms set status = 'closed' where id = p_room and (host_id = p_id or guest_id = p_id);
end $$;;

-- ---------- party rooms: 2 to 8 players (Escape room) ----------
-- The host's device runs the game; the server only passes messages on. The host keeps the room alive by polling.
create or replace function sk_party_create(p_id uuid, p_game text, p_options jsonb) returns json
language plpgsql security invoker set search_path = public as $$
declare v_code text; r sk_rooms;
begin
  perform sk_me(p_id);
  update sk_rooms set status = 'closed' where host_id = p_id and status <> 'closed';
  update sk_rooms set status = 'closed' where status <> 'closed' and updated_at < now() - interval '2 hours';
  loop
    v_code := lpad((floor(random() * 10000))::int::text, 4, '0');
    exit when not exists (select 1 from sk_rooms where code = v_code and status <> 'closed');
  end loop;
  insert into sk_rooms (code, game, options, seed, host_id, public, party)
  values (v_code, p_game, coalesce(p_options, '{}'::jsonb), floor(random() * 4294967295)::bigint, p_id, false, true)
  returning * into r;
  insert into sk_party_members (room_id, player_id) values (r.id, p_id);
  return json_build_object('room', r.id, 'code', r.code, 'seed', r.seed, 'options', r.options, 'host', true, 'me', p_id, 'after', 0);
end $$;;

create or replace function sk_party_join(p_id uuid, p_code text) returns json
language plpgsql security invoker set search_path = public as $$
declare r sk_rooms; h record; v_after bigint;
begin
  perform sk_me(p_id);
  select * into r from sk_rooms where code = trim(p_code) and party and status = 'open' and host_id <> p_id;
  if not found then raise exception 'room not found'; end if;
  insert into sk_party_members (room_id, player_id) values (r.id, p_id)
  on conflict (room_id, player_id) do update set left_at = null, joined_at = now();
  select name, avatar into h from sk_players where id = r.host_id;
  -- only what is sent from now on
  select coalesce(max(m.id), 0) into v_after from sk_messages m where m.room_id = r.id;
  return json_build_object('room', r.id, 'code', r.code, 'game', r.game, 'seed', r.seed, 'options', r.options, 'host', false, 'me', p_id,
    'hostId', r.host_id, 'hostName', h.name, 'hostAvatar', h.avatar, 'after', v_after);
end $$;;

create or replace function sk_party_send(p_id uuid, p_room uuid, p_body jsonb, p_to uuid) returns bigint
language plpgsql security invoker set search_path = public as $$
declare v bigint;
begin
  perform sk_me(p_id);
  if not exists (select 1 from sk_rooms where sk_rooms.id = p_room and party and status <> 'closed')
    or not exists (select 1 from sk_party_members m where m.room_id = p_room and m.player_id = p_id and m.left_at is null)
  then raise exception 'not in room'; end if;
  insert into sk_messages (room_id, sender, body, to_id) values (p_room, p_id, p_body, p_to) returning sk_messages.id into v;
  update sk_rooms set updated_at = now() where sk_rooms.id = p_room and host_id = p_id;
  return v;
end $$;;

-- messages after p_after from the others, for everyone or for you; the host's poll keeps the room alive
create or replace function sk_party_poll(p_id uuid, p_room uuid, p_after bigint)
returns table (id bigint, sender uuid, body jsonb, status text)
language plpgsql security invoker set search_path = public as $$
declare r sk_rooms;
begin
  perform sk_me(p_id);
  select * into r from sk_rooms where sk_rooms.id = p_room and party;
  if not found or not exists (select 1 from sk_party_members m where m.room_id = p_room and m.player_id = p_id and m.left_at is null)
  then raise exception 'not in room'; end if;
  if r.host_id = p_id then update sk_rooms set updated_at = now() where sk_rooms.id = p_room; end if;
  return query select m.id, m.sender, m.body, r.status from sk_messages m
    where m.room_id = p_room and m.id > coalesce(p_after, 0) and m.sender <> p_id and (m.to_id is null or m.to_id = p_id)
    order by m.id limit 100;
  if not found then return query select 0::bigint, null::uuid, null::jsonb, r.status; end if;
end $$;;

-- leave; when the host leaves, the room closes
create or replace function sk_party_leave(p_id uuid, p_room uuid) returns void
language plpgsql security invoker set search_path = public as $$
begin
  perform sk_me(p_id);
  update sk_party_members set left_at = now() where room_id = p_room and player_id = p_id;
  update sk_rooms set status = 'closed' where id = p_room and host_id = p_id;
end $$;;

revoke all on function sk_party_create(uuid, text, jsonb) from public, anon;;
grant execute on function sk_party_create(uuid, text, jsonb) to authenticated;;
revoke all on function sk_party_join(uuid, text) from public, anon;;
grant execute on function sk_party_join(uuid, text) to authenticated;;
revoke all on function sk_party_send(uuid, uuid, jsonb, uuid) from public, anon;;
grant execute on function sk_party_send(uuid, uuid, jsonb, uuid) to authenticated;;
revoke all on function sk_party_poll(uuid, uuid, bigint) from public, anon;;
grant execute on function sk_party_poll(uuid, uuid, bigint) to authenticated;;
revoke all on function sk_party_leave(uuid, uuid) from public, anon;;
grant execute on function sk_party_leave(uuid, uuid) to authenticated;;

-- the host ends another member's place (a removed player, a refused spectator), so the server stops passing them the
-- room's messages. Only the host of the room, never for the host itself, and only left_at. The host may not update other
-- members' rows under RLS (sk_party_members_update is for your own row only), so this runs as definer, with the checks inside.
create or replace function sk_party_remove(p_id uuid, p_room uuid, p_player uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform sk_me(p_id);
  if not exists (select 1 from sk_rooms r where r.id = p_room and r.party and r.host_id = p_id) then raise exception 'not host'; end if;
  if p_player is null or p_player = p_id then return; end if;
  update sk_party_members set left_at = now() where room_id = p_room and player_id = p_player and left_at is null;
end $$;;
revoke all on function sk_party_remove(uuid, uuid, uuid) from public, anon;;
grant execute on function sk_party_remove(uuid, uuid, uuid) to authenticated;;

-- ---------- At your pace: turn-based games without having to be online at the same time ----------
-- A game only stores the list of moves; the game rules run in the app (moves are replayed
-- from the seed). The server guards whose turn it is and the order of the moves.
-- Like the rest SECURITY INVOKER with RLS; only sk_async_inbox also works with id and secret without a token
-- (the service worker uses it in the background to check whether it is your turn).
create table if not exists sk_async (
  id uuid primary key default gen_random_uuid(),
  code text,
  game text not null check (game ~ '^[a-z0-9-]{1,40}$'),
  options jsonb not null default '{}'::jsonb,
  seed bigint not null,
  p0 uuid not null references sk_players(id) on delete cascade,
  p1 uuid references sk_players(id) on delete cascade,
  turn smallint not null default 0 check (turn in (0, 1)),
  n integer not null default 0,
  moves jsonb not null default '[]'::jsonb check (pg_column_size(moves) < 65536),
  status text not null default 'open' check (status in ('open', 'active', 'done')),
  winner smallint check (winner in (-1, 0, 1)),
  resigned smallint check (resigned in (0, 1)),
  seen0 integer not null default 0,
  seen1 integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);;
create unique index if not exists sk_async_code on sk_async (code) where status = 'open';;
create index if not exists sk_async_p0 on sk_async (p0, status, updated_at);;
create index if not exists sk_async_p1 on sk_async (p1, status, updated_at);;
alter table sk_async enable row level security;;


-- the old SECURITY DEFINER functions with (id, secret) are dropped
drop function if exists sk_async_row(sk_async, uuid);;
drop function if exists sk_async_create(uuid, text, text, jsonb, text);;
drop function if exists sk_async_join(uuid, text, text);;
drop function if exists sk_async_list(uuid, text);;
drop function if exists sk_async_get(uuid, text, uuid, integer);;
drop function if exists sk_async_move(uuid, text, uuid, integer, jsonb, integer, integer);;
drop function if exists sk_async_resign(uuid, text, uuid);;

-- your own games (and open invitations, to join with a code)
drop policy if exists sk_async_read on sk_async;;
create policy sk_async_read on sk_async for select to authenticated using (
  status = 'open' or exists (select 1 from sk_players p where p.id in (p0, p1) and p.owner_id = (select auth.uid())));;
-- No view or RLS policy with the player secret: the platform doesn't allow views that run with the owner's
-- privileges (security_invoker gets turned on), and then such a policy can't read sk_players. sk_async_inbox
-- therefore checks the secret itself (see there).
drop policy if exists sk_async_read_secret on sk_async;;
drop view if exists sk_secret_ok;;
drop policy if exists sk_async_insert on sk_async;;
create policy sk_async_insert on sk_async for insert to authenticated
  with check (exists (select 1 from sk_players p where p.id = p0 and p.owner_id = (select auth.uid())));;
-- update: your own game, or an open invitation without a second player (joining)
drop policy if exists sk_async_update on sk_async;;
create policy sk_async_update on sk_async for update to authenticated
  using (exists (select 1 from sk_players p where p.id in (p0, p1) and p.owner_id = (select auth.uid())) or (status = 'open' and p1 is null))
  with check (exists (select 1 from sk_players p where p.id in (p0, p1) and p.owner_id = (select auth.uid())));;
drop policy if exists sk_async_delete on sk_async;;
create policy sk_async_delete on sk_async for delete to authenticated
  using (exists (select 1 from sk_players p where p.id in (p0, p1) and p.owner_id = (select auth.uid())));;
revoke all on sk_async from anon, authenticated;;
grant select on sk_async to authenticated;;
grant insert, update, delete on sk_async to authenticated;;

-- view of a game for player p (without moves). Exposed in the API (harmless: only what you may already see),
-- because the platform revokes privileges on functions that are not in it.
create or replace function sk_async_row(p_game uuid, p uuid) returns json
language sql security invoker set search_path = public stable as $$
  select json_build_object(
    'id', a.id, 'code', a.code, 'game', a.game, 'options', a.options, 'seed', a.seed,
    'seat', case when a.p0 = p then 0 else 1 end, 'turn', a.turn, 'n', a.n, 'status', a.status,
    'winner', a.winner, 'resigned', a.resigned, 'updated_at', a.updated_at,
    'my_turn', a.status = 'active' and ((a.turn = 0 and a.p0 = p) or (a.turn = 1 and a.p1 = p)),
    'unseen', greatest(0, a.n - case when a.p0 = p then a.seen0 else a.seen1 end),
    'players', json_build_array(
      (select json_build_object('name', name, 'avatar', avatar, 'friend_code', friend_code) from sk_players where id = a.p0),
      (select json_build_object('name', name, 'avatar', avatar, 'friend_code', friend_code) from sk_players where id = a.p1)))
  from sk_async a where a.id = p_game
$$;;

-- new game: against a friend (p_friend = friend code) or with an invitation code (p_friend empty)
create or replace function sk_async_create(p_id uuid, p_game text, p_options jsonb, p_friend text) returns json
language plpgsql security invoker set search_path = public as $$
declare v_friend uuid; v_id uuid; v_code text;
begin
  perform sk_me(p_id);
  if (select count(*) from sk_async where (p0 = p_id or p1 = p_id) and status <> 'done') >= 50 then raise exception 'too many games'; end if;
  if coalesce(trim(p_friend), '') <> '' then
    select id into v_friend from sk_players where friend_code = upper(trim(p_friend));
    if not found then raise exception 'unknown code'; end if;
    if v_friend = p_id then raise exception 'own code'; end if;
    insert into sk_async (game, options, seed, p0, p1, status)
    values (p_game, coalesce(p_options, '{}'::jsonb), floor(random() * 4294967295)::bigint, p_id, v_friend, 'active') returning id into v_id;
  else
    loop
      v_code := upper(substr(translate(encode(gen_random_bytes(6), 'base64'), '+/=0O1Il', 'XYZABCDE'), 1, 6));
      exit when not exists (select 1 from sk_async where code = v_code and status = 'open');
    end loop;
    insert into sk_async (code, game, options, seed, p0, status)
    values (v_code, p_game, coalesce(p_options, '{}'::jsonb), floor(random() * 4294967295)::bigint, p_id, 'open') returning id into v_id;
  end if;
  return sk_async_row(v_id, p_id);
end $$;;

create or replace function sk_async_join(p_id uuid, p_code text) returns json
language plpgsql security invoker set search_path = public as $$
declare a sk_async;
begin
  perform sk_me(p_id);
  select * into a from sk_async where code = upper(trim(p_code)) and status = 'open' for update;
  if not found then
    -- already joined: return the existing game
    select * into a from sk_async where code = upper(trim(p_code)) and (p0 = p_id or p1 = p_id) order by created_at desc limit 1;
    if found then return sk_async_row(a.id, p_id); end if;
    raise exception 'game not found';
  end if;
  if a.p0 = p_id then return sk_async_row(a.id, p_id); end if;
  update sk_async set p1 = p_id, status = 'active', updated_at = now() where id = a.id;
  insert into sk_friends (player_id, friend_id) values (a.p0, p_id) on conflict do nothing;
  insert into sk_friends (player_id, friend_id) values (p_id, a.p0) on conflict do nothing;
  return sk_async_row(a.id, p_id);
end $$;;

-- my games: ongoing and the most recent finished ones
create or replace function sk_async_list(p_id uuid) returns json
language plpgsql security invoker set search_path = public as $$
begin
  perform sk_me(p_id);
  return coalesce((select json_agg(sk_async_row(a.id, p_id) order by a.updated_at desc) from sk_async a
    where (a.p0 = p_id or a.p1 = p_id) and (a.status <> 'done' or a.id in (
      select d.id from sk_async d where (d.p0 = p_id or d.p1 = p_id) and d.status = 'done' order by d.updated_at desc limit 20))), '[]'::json);
end $$;;

-- one game with moves (from move p_after); marks them as seen
create or replace function sk_async_get(p_id uuid, p_game uuid, p_after integer) returns json
language plpgsql security invoker set search_path = public as $$
declare a sk_async; v json;
begin
  perform sk_me(p_id);
  select * into a from sk_async where id = p_game and (p0 = p_id or p1 = p_id);
  if not found then raise exception 'game not found'; end if;
  if a.p0 = p_id then update sk_async set seen0 = a.n where id = a.id; else update sk_async set seen1 = a.n where id = a.id; end if;
  v := sk_async_row(a.id, p_id);
  return (v::jsonb || jsonb_build_object('moves',
    (select coalesce(jsonb_agg(e order by i), '[]'::jsonb) from jsonb_array_elements(a.moves) with ordinality t(e, i) where i > greatest(coalesce(p_after, 0), 0))))::json;
end $$;;

-- a move: only by the player whose turn it is, and only as move number p_n (prevents double sending)
-- p_next = whose turn it is next; p_winner = null (still running), -1 (draw), 0 or 1
create or replace function sk_async_move(p_id uuid, p_game uuid, p_n integer, p_move jsonb, p_next integer, p_winner integer) returns json
language plpgsql security invoker set search_path = public as $$
declare a sk_async; seat int;
begin
  perform sk_me(p_id);
  select * into a from sk_async where id = p_game and (p0 = p_id or p1 = p_id) for update;
  if not found then raise exception 'game not found'; end if;
  if a.status <> 'active' then raise exception 'game not active'; end if;
  seat := case when a.p0 = p_id then 0 else 1 end;
  if a.turn <> seat then raise exception 'not your turn'; end if;
  if p_n <> a.n then raise exception 'out of sync'; end if;
  if pg_column_size(p_move) > 2048 then raise exception 'move too large'; end if;
  if p_next not in (0, 1) or (p_winner is not null and p_winner not in (-1, 0, 1)) then raise exception 'invalid'; end if;
  update sk_async set moves = moves || jsonb_build_array(p_move), n = n + 1, turn = p_next,
    status = case when p_winner is null then 'active' else 'done' end, winner = p_winner, updated_at = now(),
    seen0 = case when seat = 0 then n + 1 else seen0 end, seen1 = case when seat = 1 then n + 1 else seen1 end
  where id = a.id;
  return sk_async_row(a.id, p_id);
end $$;;

-- resign (or withdraw an open invitation)
create or replace function sk_async_resign(p_id uuid, p_game uuid) returns json
language plpgsql security invoker set search_path = public as $$
declare a sk_async; seat int;
begin
  perform sk_me(p_id);
  select * into a from sk_async where id = p_game and (p0 = p_id or p1 = p_id) for update;
  if not found then raise exception 'game not found'; end if;
  if a.status = 'open' then delete from sk_async where id = a.id; return json_build_object('deleted', true); end if;
  if a.status = 'done' then return sk_async_row(a.id, p_id); end if;
  seat := case when a.p0 = p_id then 0 else 1 end;
  update sk_async set status = 'done', winner = 1 - seat, resigned = seat, updated_at = now() where id = a.id;
  return sk_async_row(a.id, p_id);
end $$;;

-- light: how many games are waiting for me (for notifications, also from the service worker, which has no token).
-- With id and secret, without a token: hence SECURITY DEFINER, with the secret check inside the function itself.
-- Only returns counts, game ids and the opponent's name.
create or replace function sk_async_inbox(p_id uuid, p_secret text) returns json
language plpgsql security definer set search_path = public as $$
declare v json;
begin
  if p_id is null or coalesce(p_secret, '') = ''
    or not exists (select 1 from sk_players where id = p_id and secret_hash = encode(digest(p_secret, 'sha256'), 'hex')) then
    raise exception 'unauthorized' using errcode = '28000';
  end if;
  select json_build_object('my_turn', count(*) filter (where status = 'active' and ((turn = 0 and p0 = p_id) or (turn = 1 and p1 = p_id))),
    'latest', max(updated_at) filter (where status = 'active' and ((turn = 0 and p0 = p_id) or (turn = 1 and p1 = p_id))),
    'games', coalesce(json_agg(json_build_object('id', id, 'game', game, 'updated_at', updated_at,
      'from', (select name from sk_players where id = case when p0 = p_id then p1 else p0 end)))
      filter (where status = 'active' and ((turn = 0 and p0 = p_id) or (turn = 1 and p1 = p_id))), '[]'::json))
  into v from sk_async where (p0 = p_id or p1 = p_id) and status <> 'done';
  return v;
end $$;;

revoke all on function sk_async_row(uuid, uuid) from public, anon;;
grant execute on function sk_async_row(uuid, uuid) to authenticated;;
revoke all on function sk_async_create(uuid, text, jsonb, text) from public, anon;;
grant execute on function sk_async_create(uuid, text, jsonb, text) to authenticated;;
revoke all on function sk_async_join(uuid, text) from public, anon;;
grant execute on function sk_async_join(uuid, text) to authenticated;;
revoke all on function sk_async_list(uuid) from public, anon;;
grant execute on function sk_async_list(uuid) to authenticated;;
revoke all on function sk_async_get(uuid, uuid, integer) from public, anon;;
grant execute on function sk_async_get(uuid, uuid, integer) to authenticated;;
revoke all on function sk_async_move(uuid, uuid, integer, jsonb, integer, integer) from public, anon;;
grant execute on function sk_async_move(uuid, uuid, integer, jsonb, integer, integer) to authenticated;;
revoke all on function sk_async_resign(uuid, uuid) from public, anon;;
grant execute on function sk_async_resign(uuid, uuid) to authenticated;;
revoke all on function sk_async_inbox(uuid, text) from public;;
grant execute on function sk_async_inbox(uuid, text) to anon, authenticated;;

-- who may call what: reading also without a token, the rest only with an Infaris Auth token
revoke all on function sk_me(uuid) from public, anon;;
grant execute on function sk_me(uuid) to authenticated;;
revoke all on function sk_register(text, text) from public, anon;;
grant execute on function sk_register(text, text) to authenticated;;
revoke all on function sk_claim(uuid, text) from public, anon;;
grant execute on function sk_claim(uuid, text) to authenticated;;
revoke all on function sk_update_profile(uuid, text, text, integer, integer) from public, anon;;
grant execute on function sk_update_profile(uuid, text, text, integer, integer) to authenticated;;
revoke all on function sk_submit_daily(uuid, text, date, boolean, integer, integer) from public, anon;;
grant execute on function sk_submit_daily(uuid, text, date, boolean, integer, integer) to authenticated;;
revoke all on function sk_add_friend(uuid, text) from public, anon;;
grant execute on function sk_add_friend(uuid, text) to authenticated;;
revoke all on function sk_friends(uuid, date) from public, anon;;
grant execute on function sk_friends(uuid, date) to authenticated;;
revoke all on function sk_room_create(uuid, text, jsonb, boolean) from public, anon;;
grant execute on function sk_room_create(uuid, text, jsonb, boolean) to authenticated;;
revoke all on function sk_room_join(uuid, text) from public, anon;;
grant execute on function sk_room_join(uuid, text) to authenticated;;
revoke all on function sk_quickmatch(uuid, text, jsonb) from public, anon;;
grant execute on function sk_quickmatch(uuid, text, jsonb) to authenticated;;
revoke all on function sk_room_send(uuid, uuid, jsonb) from public, anon;;
grant execute on function sk_room_send(uuid, uuid, jsonb) to authenticated;;
revoke all on function sk_room_poll(uuid, uuid, bigint) from public, anon;;
grant execute on function sk_room_poll(uuid, uuid, bigint) to authenticated;;
revoke all on function sk_room_leave(uuid, uuid) from public, anon;;
grant execute on function sk_room_leave(uuid, uuid) to authenticated;;
grant execute on function sk_daily_board(text, date, text, integer) to anon, authenticated;;
grant execute on function sk_daily_count(text, date) to anon, authenticated;;
grant execute on function sk_top_players(integer) to anon, authenticated;;

-- ---------- cloud: keeping progress with an Infaris account ----------
-- Optional. Anyone who signs in (Infaris Auth, project "playdeck") gets an access token; the Data API then runs as
-- role "authenticated" and auth.uid() is the user. Like the sk_* functions above, the sk_cloud_* functions are
-- SECURITY INVOKER: they run with the caller's rights and RLS lets every user see only their own rows.
-- anon has no privileges on them. Per user a key-value list (the app's localStorage); value null =
-- deleted. rev comes from a single sequence, so a device can fetch "everything after rev X".

create sequence if not exists sk_cloud_rev;;

create table if not exists sk_cloud (
  user_id uuid not null default auth.uid(),
  key text not null check (char_length(key) between 1 and 200),
  value jsonb check (value is null or pg_column_size(value) < 65536),
  rev bigint not null default nextval('sk_cloud_rev'),
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);;
create index if not exists sk_cloud_rev_idx on sk_cloud (user_id, rev);;
alter table sk_cloud enable row level security;;

drop policy if exists sk_cloud_own on sk_cloud;;
create policy sk_cloud_own on sk_cloud for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));;
grant select, insert, update, delete on sk_cloud to authenticated;;
grant usage on sequence sk_cloud_rev to authenticated;;

-- leaderboards (see sk_players.registered): players of users who keep progress in the cloud are signed in.
-- Run as the owner (no JWT claims), so the trigger leaves this value alone. Safe to run again.
update sk_players set registered = true where not registered and owner_id in (select user_id from sk_cloud);;

-- (no internal helper function: the platform revokes privileges on functions that are not in the API)
drop function if exists sk_cloud_user();;

-- how much is in the cloud (for the choice on the first link)
create or replace function sk_cloud_info() returns json
language sql security invoker set search_path = public stable as $$
  select json_build_object('keys', count(*) filter (where value is not null), 'rev', coalesce(max(rev), 0), 'updated_at', max(updated_at))
  from sk_cloud where user_id = (select auth.uid())
$$;;

-- changes after p_after, oldest first, 500 at a time
create or replace function sk_cloud_pull(p_after bigint)
returns table (key text, value jsonb, rev bigint)
language sql security invoker set search_path = public stable as $$
  select c.key, c.value, c.rev from sk_cloud c
  where c.user_id = (select auth.uid()) and c.rev > coalesce(p_after, 0)
  order by c.rev limit 500
$$;;

-- p_items = [{ "k": key, "v": value or null }]; returns the highest rev
create or replace function sk_cloud_push(p_items jsonb) returns bigint
language plpgsql security invoker set search_path = public as $$
declare v_user uuid := auth.uid(); v_rev bigint := 0;
begin
  if v_user is null then raise exception 'unauthorized' using errcode = '28000'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 500 then raise exception 'invalid items'; end if;
  insert into sk_cloud as c (user_id, key, value)
  select v_user, i->>'k', nullif(i->'v', 'null'::jsonb) from jsonb_array_elements(p_items) i where coalesce(i->>'k', '') <> ''
  on conflict (user_id, key) do update set value = excluded.value, rev = nextval('sk_cloud_rev'), updated_at = now();
  if (select count(*) from sk_cloud where user_id = v_user) > 20000 then raise exception 'too many keys'; end if;
  select coalesce(max(rev), 0) into v_rev from sk_cloud where user_id = v_user;
  return v_rev;
end $$;;

-- everything of this user gone (put this device in the cloud, or delete cloud data)
create or replace function sk_cloud_reset() returns void
language sql security invoker set search_path = public as $$
  delete from sk_cloud where user_id = (select auth.uid())
$$;;

revoke all on function sk_cloud_info() from public, anon;;
revoke all on function sk_cloud_pull(bigint) from public, anon;;
revoke all on function sk_cloud_push(jsonb) from public, anon;;
revoke all on function sk_cloud_reset() from public, anon;;
grant execute on function sk_cloud_info() to authenticated;;
grant execute on function sk_cloud_pull(bigint) to authenticated;;
grant execute on function sk_cloud_push(jsonb) to authenticated;;
grant execute on function sk_cloud_reset() to authenticated;;

-- ---------- Push notifications (Web Push), also when the app is closed, also on iPhone ----------
-- The app registers a push subscription (sk_push_subscribe). When it becomes someone's turn, a trigger on
-- sk_async puts a message in sk_push_queue. The edge function server/functions/turn-push fetches the queue
-- every minute (sk_push_take, with its own token of which only the hash is stored here) and sends the notifications.
create table if not exists sk_push_subs (
  endpoint text not null check (endpoint ~ '^https://' and char_length(endpoint) <= 1024),
  player_id uuid not null references sk_players(id) on delete cascade,
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100),
  created_at timestamptz not null default now(),
  primary key (endpoint, player_id)
);;
create index if not exists sk_push_subs_player on sk_push_subs (player_id);;

create table if not exists sk_push_queue (
  id bigserial primary key,
  player_id uuid not null references sk_players(id) on delete cascade,
  game_id uuid not null,
  game text not null,
  kind text not null check (kind in ('challenge', 'join', 'turn', 'resign', 'end')),
  from_name text,
  result smallint, -- for 'end': 1 won, 0 draw, -1 lost (for the recipient)
  created_at timestamptz not null default now()
);;

create table if not exists sk_push_config (k text primary key, v text not null);;

alter table sk_push_subs enable row level security;;
alter table sk_push_queue enable row level security;;
alter table sk_push_config enable row level security;;

-- subscribe and unsubscribe: as the signed-in owner of the player (sk_me), RLS only shows your own devices
drop function if exists sk_push_subscribe(uuid, text, text, text, text);;
drop function if exists sk_push_unsubscribe(uuid, text, text);;
drop function if exists sk_push_check(text);;
drop policy if exists sk_push_subs_own on sk_push_subs;;
create policy sk_push_subs_own on sk_push_subs for all to authenticated
  using (exists (select 1 from sk_players p where p.id = player_id and p.owner_id = (select auth.uid())))
  with check (exists (select 1 from sk_players p where p.id = player_id and p.owner_id = (select auth.uid())));;
revoke all on sk_push_subs from anon, authenticated;;
grant select, insert, update, delete on sk_push_subs to authenticated;;
revoke all on sk_push_queue, sk_push_config from anon, authenticated;;

create or replace function sk_push_subscribe(p_id uuid, p_endpoint text, p_p256dh text, p_auth text) returns json
language plpgsql security invoker set search_path = public as $$
declare v_id uuid := sk_me(p_id);
begin
  insert into sk_push_subs (endpoint, player_id, p256dh, auth) values (p_endpoint, v_id, p_p256dh, p_auth)
  on conflict (endpoint, player_id) do update set p256dh = excluded.p256dh, auth = excluded.auth, created_at = now();
  -- at most 10 devices per player: the oldest drop off
  delete from sk_push_subs where player_id = v_id and endpoint not in
    (select endpoint from sk_push_subs where player_id = v_id order by created_at desc limit 10);
  return json_build_object('ok', true);
end $$;;
revoke all on function sk_push_subscribe(uuid, text, text, text) from public, anon;;
grant execute on function sk_push_subscribe(uuid, text, text, text) to authenticated;;

create or replace function sk_push_unsubscribe(p_id uuid, p_endpoint text) returns json
language plpgsql security invoker set search_path = public as $$
declare v_id uuid := sk_me(p_id);
begin
  delete from sk_push_subs where player_id = v_id and endpoint = p_endpoint;
  return json_build_object('ok', true);
end $$;;
revoke all on function sk_push_unsubscribe(uuid, text) from public, anon;;
grant execute on function sk_push_unsubscribe(uuid, text) to authenticated;;

-- Only for the edge function (no user, but the token): SECURITY DEFINER, because they read everyone's queue and
-- subscriptions. The token is checked inside the function itself (no internal helper function: the platform
-- revokes privileges on functions that are not in the API).
-- fetch and empty the queue: one row per message per device
create or replace function sk_push_take(p_token text, p_limit integer default 200) returns json
language plpgsql security definer set search_path = public as $$
declare v json; ids bigint[];
begin
  if p_token is null or not exists (select 1 from sk_push_config c where c.k = 'token_sha256' and c.v = encode(digest(p_token, 'sha256'), 'hex')) then
    raise exception 'unauthorized' using errcode = '28000';
  end if;
  delete from sk_push_queue where created_at < now() - interval '1 day';
  select array_agg(id) into ids from (select id from sk_push_queue order by id limit least(coalesce(p_limit, 200), 500) for update skip locked) q;
  if ids is null then return '[]'::json; end if;
  select coalesce(json_agg(json_build_object('id', q.id, 'game_id', q.game_id, 'game', q.game, 'kind', q.kind, 'from', q.from_name, 'result', q.result, 'streak', q.streak,
    'endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth) order by q.id), '[]'::json)
    into v from sk_push_queue q join sk_push_subs s on s.player_id = q.player_id where q.id = any(ids);
  delete from sk_push_queue where id = any(ids);
  return v;
end $$;;

-- forget a device that no longer exists (404/410 from the push service)
create or replace function sk_push_forget(p_token text, p_endpoint text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_token is null or not exists (select 1 from sk_push_config c where c.k = 'token_sha256' and c.v = encode(digest(p_token, 'sha256'), 'hex')) then
    raise exception 'unauthorized' using errcode = '28000';
  end if;
  delete from sk_push_subs where endpoint = p_endpoint;
end $$;;

-- trigger: who needs to hear about a change in a game?
create or replace function sk_push_enqueue() returns trigger
language plpgsql security definer set search_path = public as $$
declare who uuid; other uuid; k text; res smallint; mover smallint;
begin
  if tg_op = 'INSERT' then
    if new.status = 'active' and new.p1 is not null then
      insert into sk_push_queue (player_id, game_id, game, kind, from_name) select new.p1, new.id, new.game, 'challenge', name from sk_players where id = new.p0;
    end if;
    return new;
  end if;
  if old.status = 'open' and new.status = 'active' then
    who := case when new.turn = 0 then new.p0 else new.p1 end;
    insert into sk_push_queue (player_id, game_id, game, kind, from_name) select who, new.id, new.game, 'join', name from sk_players where id = new.p1;
  elsif old.status = 'active' and new.status = 'done' then
    if new.resigned is not null then
      mover := new.resigned; k := 'resign';
    else
      mover := old.turn; k := 'end';
    end if;
    who := case when mover = 0 then new.p1 else new.p0 end;
    other := case when mover = 0 then new.p0 else new.p1 end;
    res := case when new.winner = -1 then 0 when new.winner = 1 - mover then 1 else -1 end;
    insert into sk_push_queue (player_id, game_id, game, kind, from_name, result) select who, new.id, new.game, k, name, res from sk_players where id = other;
  elsif new.status = 'active' and new.n > old.n and new.turn <> old.turn then
    who := case when new.turn = 0 then new.p0 else new.p1 end;
    other := case when new.turn = 0 then new.p1 else new.p0 end;
    insert into sk_push_queue (player_id, game_id, game, kind, from_name) select who, new.id, new.game, 'turn', name from sk_players where id = other;
  end if;
  return new;
end $$;;
revoke all on function sk_push_enqueue() from public;;

drop trigger if exists sk_async_push on sk_async;;
create trigger sk_async_push after insert or update on sk_async for each row execute function sk_push_enqueue();;

-- ---------- Streak reminder: a push notification in the evening when your streak is at risk ----------
-- Optional per player (Settings). The app sends its streak, the day of its last daily challenge, the hour of the reminder
-- and its offset from UTC (sk_reminder_set) after every daily challenge and when the app opens. The edge function
-- turn-push calls sk_push_remind every minute: whoever played yesterday but not yet today, after the chosen local hour,
-- gets at most one reminder per day in sk_push_queue (kind 'streak'), on the devices that registered for push.
alter table sk_push_queue alter column game_id drop not null;;
alter table sk_push_queue add column if not exists streak integer;;
alter table sk_push_queue drop constraint if exists sk_push_queue_kind_check;;
alter table sk_push_queue add constraint sk_push_queue_kind_check check (kind in ('challenge', 'join', 'turn', 'resign', 'end', 'streak'));;

create table if not exists sk_reminders (
  player_id uuid primary key references sk_players(id) on delete cascade,
  hour smallint not null default 19 check (hour between 0 and 23),
  tz_min smallint not null default 0 check (tz_min between -840 and 840),
  streak integer not null default 0 check (streak between 0 and 100000),
  last_daily date,
  sent_on date,
  updated_at timestamptz not null default now()
);;
alter table sk_reminders enable row level security;;
drop policy if exists sk_reminders_own on sk_reminders;;
create policy sk_reminders_own on sk_reminders for all to authenticated
  using (exists (select 1 from sk_players p where p.id = player_id and p.owner_id = (select auth.uid())))
  with check (exists (select 1 from sk_players p where p.id = player_id and p.owner_id = (select auth.uid())));;
revoke all on sk_reminders from anon, authenticated;;
grant select, insert, update, delete on sk_reminders to authenticated;;

-- turn the reminder on (with the latest streak) or off
create or replace function sk_reminder_set(p_id uuid, p_on boolean, p_hour integer, p_tz integer, p_streak integer, p_last date) returns json
language plpgsql security invoker set search_path = public as $$
declare v_id uuid := sk_me(p_id);
begin
  if not coalesce(p_on, false) then
    delete from sk_reminders where player_id = v_id;
    return json_build_object('on', false);
  end if;
  insert into sk_reminders (player_id, hour, tz_min, streak, last_daily, updated_at)
  values (v_id, least(greatest(coalesce(p_hour, 19), 0), 23), least(greatest(coalesce(p_tz, 0), -840), 840), least(greatest(coalesce(p_streak, 0), 0), 100000), p_last, now())
  on conflict (player_id) do update set hour = excluded.hour, tz_min = excluded.tz_min, streak = excluded.streak, last_daily = excluded.last_daily, updated_at = now();
  return json_build_object('on', true);
end $$;;
revoke all on function sk_reminder_set(uuid, boolean, integer, integer, integer, date) from public, anon;;
grant execute on function sk_reminder_set(uuid, boolean, integer, integer, integer, date) to authenticated;;

-- Only for the edge function (with its token, like sk_push_take): queue today's reminders. Returns how many.
create or replace function sk_push_remind(p_token text) returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if p_token is null or not exists (select 1 from sk_push_config c where c.k = 'token_sha256' and c.v = encode(digest(p_token, 'sha256'), 'hex')) then
    raise exception 'unauthorized' using errcode = '28000';
  end if;
  with due as (
    select r.player_id, r.streak, (timezone('UTC', now()) + make_interval(mins => r.tz_min)) as lt
    from sk_reminders r
    where r.streak > 0 and r.last_daily is not null
  ), pick as (
    update sk_reminders r set sent_on = d.lt::date
    from due d
    where r.player_id = d.player_id
      and extract(hour from d.lt) >= r.hour
      and (r.sent_on is null or r.sent_on < d.lt::date)
      and r.last_daily = d.lt::date - 1
      and not exists (select 1 from sk_daily x where x.player_id = r.player_id and x.day = d.lt::date)
      and exists (select 1 from sk_push_subs s where s.player_id = r.player_id)
    returning r.player_id, d.streak
  )
  insert into sk_push_queue (player_id, game, kind, streak) select player_id, 'daily', 'streak', streak from pick;
  get diagnostics n = row_count;
  return n;
end $$;;

-- ---------- Make: puzzles, levels and maps that players make themselves, with a public gallery ----------
-- A creation is the data of one puzzle or map for one game (data jsonb, built and checked by that game's editor,
-- see js/core/creator.js). Publishing needs a signed-in player (sk_players.registered); playing, liking and
-- reporting can be done by everyone with an online player. The server stores and counts; the game rules (and
-- the solver that proves there is exactly one solution) run in the app, like everywhere else in Playdeck.
-- Moderation: a creation goes live at once. Reports from 3 different signed-in players hide it from the gallery
-- until someone of the team looks at it (set reviewed = true to keep it up, or status = 'deleted').
-- Same rules as the rest: SECURITY INVOKER, RLS decides. Safe to run more than once.

create table if not exists sk_creations (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[a-z0-9]{6,12}$'),
  game text not null check (game ~ '^[a-z0-9-]{1,40}$'),
  player_id uuid not null references sk_players(id) on delete cascade,
  owner_id uuid not null,
  title text not null check (char_length(title) between 2 and 40),
  data jsonb not null check (pg_column_size(data) < 32768),
  check_kind text not null check (check_kind in ('unique', 'beaten', 'valid')),
  proof jsonb check (proof is null or pg_column_size(proof) < 2048),
  status text not null default 'public' check (status in ('public', 'deleted')),
  reviewed boolean not null default false,
  created_at timestamptz not null default now()
);;
create index if not exists sk_creations_new on sk_creations (created_at desc) where status = 'public';;
create index if not exists sk_creations_game on sk_creations (game, created_at desc) where status = 'public';;
create index if not exists sk_creations_player on sk_creations (player_id, created_at desc);;
alter table sk_creations enable row level security;;

-- one row per player per creation: started (played), finished (win), best score
create table if not exists sk_creation_plays (
  creation_id uuid not null references sk_creations(id) on delete cascade,
  player_id uuid not null references sk_players(id) on delete cascade,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  score integer,
  primary key (creation_id, player_id)
);;
create index if not exists sk_creation_plays_recent on sk_creation_plays (started_at);;
alter table sk_creation_plays enable row level security;;

create table if not exists sk_creation_likes (
  creation_id uuid not null references sk_creations(id) on delete cascade,
  player_id uuid not null references sk_players(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (creation_id, player_id)
);;
create index if not exists sk_creation_likes_recent on sk_creation_likes (created_at);;
alter table sk_creation_likes enable row level security;;

create table if not exists sk_creation_reports (
  creation_id uuid not null references sk_creations(id) on delete cascade,
  player_id uuid not null references sk_players(id) on delete cascade,
  reason text not null check (reason in ('offensive', 'broken', 'spam', 'other')),
  counts boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (creation_id, player_id)
);;
alter table sk_creation_reports enable row level security;;
-- only reports of signed-in players count towards hiding (anonymous accounts are too easy to make); a trigger sets it, the client cannot
create or replace function sk_creation_reports_counts() returns trigger
language plpgsql security invoker set search_path = public as $$
begin
  new.counts := coalesce((select registered from sk_players where id = new.player_id), false);
  return new;
end $$;;
drop trigger if exists sk_creation_reports_counts on sk_creation_reports;;
create trigger sk_creation_reports_counts before insert on sk_creation_reports for each row execute function sk_creation_reports_counts();;

-- creations: public ones readable by everyone; only a signed-in player of your own can publish; you can rename or delete your own
drop policy if exists sk_creations_read on sk_creations;;
create policy sk_creations_read on sk_creations for select to anon, authenticated using (status = 'public' or owner_id = (select auth.uid()));;
drop policy if exists sk_creations_insert on sk_creations;;
create policy sk_creations_insert on sk_creations for insert to authenticated with check (
  owner_id = (select auth.uid()) and status = 'public' and not reviewed
  and exists (select 1 from sk_players p where p.id = player_id and p.owner_id = (select auth.uid()) and p.registered));;
drop policy if exists sk_creations_update on sk_creations;;
create policy sk_creations_update on sk_creations for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));;
revoke all on sk_creations from anon, authenticated;;
grant select (id, code, game, player_id, title, data, check_kind, proof, status, reviewed, created_at) on sk_creations to anon;;
grant select (id, code, game, player_id, owner_id, title, data, check_kind, proof, status, reviewed, created_at) on sk_creations to authenticated;;
grant insert (code, game, player_id, owner_id, title, data, check_kind, proof) on sk_creations to authenticated;;
grant update (title, status) on sk_creations to authenticated;;

-- plays and likes: counts are public, only your own player writes them
drop policy if exists sk_creation_plays_read on sk_creation_plays;;
create policy sk_creation_plays_read on sk_creation_plays for select to anon, authenticated using (true);;
drop policy if exists sk_creation_plays_write on sk_creation_plays;;
create policy sk_creation_plays_write on sk_creation_plays for insert to authenticated
  with check (exists (select 1 from sk_players p where p.id = player_id and p.owner_id = (select auth.uid())));;
drop policy if exists sk_creation_plays_update on sk_creation_plays;;
create policy sk_creation_plays_update on sk_creation_plays for update to authenticated
  using (exists (select 1 from sk_players p where p.id = player_id and p.owner_id = (select auth.uid())))
  with check (exists (select 1 from sk_players p where p.id = player_id and p.owner_id = (select auth.uid())));;
revoke all on sk_creation_plays from anon, authenticated;;
grant select on sk_creation_plays to anon, authenticated;;
grant insert (creation_id, player_id) on sk_creation_plays to authenticated;;
grant update (finished_at, score) on sk_creation_plays to authenticated;;

drop policy if exists sk_creation_likes_read on sk_creation_likes;;
create policy sk_creation_likes_read on sk_creation_likes for select to anon, authenticated using (true);;
drop policy if exists sk_creation_likes_insert on sk_creation_likes;;
create policy sk_creation_likes_insert on sk_creation_likes for insert to authenticated
  with check (exists (select 1 from sk_players p where p.id = player_id and p.owner_id = (select auth.uid())));;
drop policy if exists sk_creation_likes_delete on sk_creation_likes;;
create policy sk_creation_likes_delete on sk_creation_likes for delete to authenticated
  using (exists (select 1 from sk_players p where p.id = player_id and p.owner_id = (select auth.uid())));;
revoke all on sk_creation_likes from anon, authenticated;;
grant select on sk_creation_likes to anon, authenticated;;
grant insert (creation_id, player_id), delete on sk_creation_likes to authenticated;;

-- reports: everyone may count them (to hide a creation), nobody can read who reported it
drop policy if exists sk_creation_reports_read on sk_creation_reports;;
create policy sk_creation_reports_read on sk_creation_reports for select to anon, authenticated using (true);;
drop policy if exists sk_creation_reports_insert on sk_creation_reports;;
create policy sk_creation_reports_insert on sk_creation_reports for insert to authenticated
  with check (exists (select 1 from sk_players p where p.id = player_id and p.owner_id = (select auth.uid())));;
revoke all on sk_creation_reports from anon, authenticated;;
grant select (creation_id, counts) on sk_creation_reports to anon, authenticated;;
grant insert (creation_id, player_id, reason) on sk_creation_reports to authenticated;;

-- ratings: 1 to 5 stars per player per creation, only after playing it (a row in sk_creation_plays), changeable and
-- removable, with up to 3 quick tags from a fixed list (no free text: nothing to moderate). Likes stay as they were.
create table if not exists sk_creation_ratings (
  creation_id uuid not null references sk_creations(id) on delete cascade,
  player_id uuid not null references sk_players(id) on delete cascade,
  stars smallint not null check (stars between 1 and 5),
  tags text[] not null default '{}' check (cardinality(tags) <= 3 and tags <@ array['fun', 'clever', 'hard', 'easy', 'creative', 'relaxing']::text[]),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (creation_id, player_id)
);;
create index if not exists sk_creation_ratings_player on sk_creation_ratings (player_id, updated_at);;
alter table sk_creation_ratings enable row level security;;
drop policy if exists sk_creation_ratings_read on sk_creation_ratings;;
create policy sk_creation_ratings_read on sk_creation_ratings for select to anon, authenticated using (true);;
drop policy if exists sk_creation_ratings_insert on sk_creation_ratings;;
create policy sk_creation_ratings_insert on sk_creation_ratings for insert to authenticated with check (
  exists (select 1 from sk_players p where p.id = player_id and p.owner_id = (select auth.uid()))
  and exists (select 1 from sk_creation_plays pl where pl.creation_id = sk_creation_ratings.creation_id and pl.player_id = sk_creation_ratings.player_id));;
drop policy if exists sk_creation_ratings_update on sk_creation_ratings;;
create policy sk_creation_ratings_update on sk_creation_ratings for update to authenticated
  using (exists (select 1 from sk_players p where p.id = player_id and p.owner_id = (select auth.uid())))
  with check (exists (select 1 from sk_players p where p.id = player_id and p.owner_id = (select auth.uid())));;
drop policy if exists sk_creation_ratings_delete on sk_creation_ratings;;
create policy sk_creation_ratings_delete on sk_creation_ratings for delete to authenticated
  using (exists (select 1 from sk_players p where p.id = player_id and p.owner_id = (select auth.uid())));;
revoke all on sk_creation_ratings from anon, authenticated;;
grant select (creation_id, stars, tags, updated_at) on sk_creation_ratings to anon;;
grant select on sk_creation_ratings to authenticated;;
grant insert (creation_id, player_id, stars, tags), update (stars, tags, updated_at), delete on sk_creation_ratings to authenticated;;

-- Visible in the gallery: public, and not reported by 3 or more different signed-in players (unless the team reviewed it).
-- Written out in each function below instead of a helper: the platform revokes rights on functions outside the API.

-- publish; returns { id, code }. At most 20 per day per user.
create or replace function sk_creation_publish(p_id uuid, p_game text, p_title text, p_data jsonb, p_check text, p_proof jsonb) returns json
language plpgsql security invoker set search_path = public as $$
declare v_code text; v_id uuid; i integer := 0;
begin
  perform sk_me(p_id);
  if not (select registered from sk_players where id = p_id) then
    raise exception 'sign in required' using errcode = '28000';
  end if;
  if (select count(*) from sk_creations where owner_id = (select auth.uid()) and created_at > now() - interval '1 day') >= 20 then
    raise exception 'too many creations today';
  end if;
  if jsonb_typeof(p_data) <> 'object' then raise exception 'invalid data'; end if;
  loop
    v_code := substr(translate(encode(gen_random_bytes(8), 'base64'), '+/=ILOilo01', ''), 1, 7);
    v_code := lower(v_code);
    exit when length(v_code) = 7 and not exists (select 1 from sk_creations where code = v_code);
    i := i + 1;
    if i > 20 then raise exception 'no code'; end if;
  end loop;
  insert into sk_creations (code, game, player_id, owner_id, title, data, check_kind, proof)
  values (v_code, p_game, p_id, (select auth.uid()), btrim(p_title), p_data, p_check, p_proof)
  returning id into v_id;
  return json_build_object('id', v_id, 'code', v_code);
end $$;;

-- your own creation: rename or delete
create or replace function sk_creation_update(p_id uuid, p_code text, p_title text, p_delete boolean) returns json
language plpgsql security invoker set search_path = public as $$
begin
  perform sk_me(p_id);
  update sk_creations set
    title = coalesce(nullif(btrim(p_title), ''), title),
    status = case when p_delete then 'deleted' else status end
  where code = p_code and owner_id = (select auth.uid()) and status = 'public';
  if not found then raise exception 'not found'; end if;
  return json_build_object('ok', true);
end $$;;

-- the gallery. p_sort: 'trending' (plays and likes of the last 7 days), 'rated' (best rated: a weighted average that
-- counts 5 extra votes of 3.5 stars, so one vote of 5 does not top the list; unrated last), 'likes', 'played'
-- (finished by the most players), 'new'. p_game null = every game. p_with_data false leaves out the data (and thumbnail).
-- Since the ratings (server/migrations/2026-12-ratings.sql) it also returns rating (average, 1 decimal) and ratings
-- (how many): a new return type, so the old function is dropped first.
drop function if exists sk_gallery(text, text, integer, integer, boolean);;
create or replace function sk_gallery(p_sort text, p_game text, p_limit integer default 24, p_offset integer default 0, p_with_data boolean default true)
returns table (code text, game text, title text, data jsonb, created_at timestamptz, author text, avatar text, author_code text,
  plays bigint, finishes bigint, likes bigint, trend bigint, rating numeric, ratings bigint)
language sql security invoker set search_path = public stable as $$
  select c.code, c.game, c.title, case when p_with_data then c.data end, c.created_at, pl.name, pl.avatar, pl.friend_code,
    s.plays, s.finishes, s.likes, s.trend, case when s.ratings > 0 then round(s.stars::numeric / s.ratings, 1) end, s.ratings
  from sk_creations c
  join sk_players pl on pl.id = c.player_id
  cross join lateral (
    select
      (select count(*) from sk_creation_plays p where p.creation_id = c.id) as plays,
      (select count(*) from sk_creation_plays p where p.creation_id = c.id and p.finished_at is not null) as finishes,
      (select count(*) from sk_creation_likes l where l.creation_id = c.id) as likes,
      (select count(*) from sk_creation_plays p where p.creation_id = c.id and p.started_at > now() - interval '7 days')
        + 3 * (select count(*) from sk_creation_likes l where l.creation_id = c.id and l.created_at > now() - interval '7 days') as trend,
      (select count(*) from sk_creation_ratings r where r.creation_id = c.id) as ratings,
      (select coalesce(sum(r.stars), 0) from sk_creation_ratings r where r.creation_id = c.id) as stars
  ) s
  where c.status = 'public' and (p_game is null or c.game = p_game)
    and (c.reviewed or (select count(*) from sk_creation_reports r where r.creation_id = c.id and r.counts) < 3)
  order by
    case when p_sort = 'trending' then s.trend end desc nulls last,
    case when p_sort = 'rated' and s.ratings > 0 then (5 * 3.5 + s.stars) / (5 + s.ratings) end desc nulls last,
    case when p_sort = 'rated' then s.ratings end desc nulls last,
    case when p_sort = 'likes' then s.likes end desc nulls last,
    case when p_sort = 'played' then s.finishes end desc nulls last,
    c.created_at desc
  limit least(greatest(coalesce(p_limit, 24), 1), 60) offset greatest(coalesce(p_offset, 0), 0)
$$;;

-- one creation by its code (also hidden ones: a link someone shared keeps working), with counts, its rating
-- (average, how many, and how often each quick tag was given) and the top 10 of signed-in players.
-- p_better = 'min' or 'max' (from the game's score), null = no board.
create or replace function sk_creation_get(p_code text, p_better text default null) returns json
language sql security invoker set search_path = public stable as $$
  select json_build_object(
    'code', c.code, 'game', c.game, 'title', c.title, 'data', c.data, 'check', c.check_kind, 'proof', c.proof,
    'created_at', c.created_at, 'author', pl.name, 'avatar', pl.avatar, 'author_code', pl.friend_code,
    'plays', (select count(*) from sk_creation_plays p where p.creation_id = c.id),
    'finishes', (select count(*) from sk_creation_plays p where p.creation_id = c.id and p.finished_at is not null),
    'likes', (select count(*) from sk_creation_likes l where l.creation_id = c.id),
    'rating', (select round(avg(r.stars), 1) from sk_creation_ratings r where r.creation_id = c.id),
    'ratings', (select count(*) from sk_creation_ratings r where r.creation_id = c.id),
    'tags', (select coalesce(json_object_agg(t.tag, t.n), '{}'::json) from (
      select tag, count(*) as n from sk_creation_ratings r cross join unnest(r.tags) as tag where r.creation_id = c.id group by tag) t),
    'hidden', not c.reviewed and (select count(*) from sk_creation_reports r where r.creation_id = c.id and r.counts) >= 3,
    'board', case when p_better in ('min', 'max') then coalesce((
      select json_agg(b) from (
        select bp.name, bp.avatar, bp.friend_code, p.score
        from sk_creation_plays p join sk_players bp on bp.id = p.player_id
        where p.creation_id = c.id and p.finished_at is not null and p.score is not null and bp.registered
        order by case when p_better = 'min' then p.score end asc, case when p_better = 'max' then p.score end desc, p.finished_at
        limit 10) b), '[]'::json) end)
  from sk_creations c join sk_players pl on pl.id = c.player_id
  where c.code = p_code and c.status = 'public'
$$;;

-- what you did with a creation: played, finished, best score, liked, your stars and tags, made it yourself
-- (whether you reported it stays on the device)
create or replace function sk_creation_me(p_id uuid, p_code text) returns json
language plpgsql security invoker set search_path = public as $$
declare v uuid; v_owner uuid; p sk_creation_plays; r sk_creation_ratings;
begin
  perform sk_me(p_id);
  select id, owner_id into v, v_owner from sk_creations where code = p_code and status = 'public';
  if v is null then raise exception 'not found'; end if;
  select * into p from sk_creation_plays where creation_id = v and player_id = p_id;
  select * into r from sk_creation_ratings where creation_id = v and player_id = p_id;
  return json_build_object(
    'played', p.creation_id is not null, 'finished', p.finished_at is not null, 'score', p.score,
    'liked', exists (select 1 from sk_creation_likes where creation_id = v and player_id = p_id),
    'stars', r.stars, 'tags', coalesce(r.tags, '{}'::text[]),
    'mine', v_owner = (select auth.uid()));
end $$;;

-- start playing (counts once per player)
create or replace function sk_creation_play(p_id uuid, p_code text) returns json
language plpgsql security invoker set search_path = public as $$
declare v uuid;
begin
  perform sk_me(p_id);
  select id into v from sk_creations where code = p_code and status = 'public';
  if v is null then raise exception 'not found'; end if;
  insert into sk_creation_plays (creation_id, player_id) values (v, p_id) on conflict do nothing;
  return json_build_object('ok', true);
end $$;;

-- finished it; keeps your best score (p_better 'min' or 'max', null for games without a score)
create or replace function sk_creation_finish(p_id uuid, p_code text, p_score integer, p_better text) returns json
language plpgsql security invoker set search_path = public as $$
declare v uuid;
begin
  perform sk_me(p_id);
  select id into v from sk_creations where code = p_code and status = 'public';
  if v is null then raise exception 'not found'; end if;
  insert into sk_creation_plays (creation_id, player_id) values (v, p_id) on conflict do nothing;
  update sk_creation_plays set
    finished_at = coalesce(finished_at, now()),
    score = case
      when p_score is null then score
      when score is null then p_score
      when p_better = 'min' then least(score, p_score)
      when p_better = 'max' then greatest(score, p_score)
      else score end
  where creation_id = v and player_id = p_id;
  return json_build_object('ok', true);
end $$;;

create or replace function sk_creation_like(p_id uuid, p_code text, p_on boolean) returns json
language plpgsql security invoker set search_path = public as $$
declare v uuid;
begin
  perform sk_me(p_id);
  select id into v from sk_creations where code = p_code and status = 'public';
  if v is null then raise exception 'not found'; end if;
  if p_on then insert into sk_creation_likes (creation_id, player_id) values (v, p_id) on conflict do nothing;
  else delete from sk_creation_likes where creation_id = v and player_id = p_id; end if;
  return json_build_object('likes', (select count(*) from sk_creation_likes where creation_id = v));
end $$;;

create or replace function sk_creation_report(p_id uuid, p_code text, p_reason text) returns json
language plpgsql security invoker set search_path = public as $$
declare v uuid;
begin
  perform sk_me(p_id);
  select id into v from sk_creations where code = p_code and status = 'public';
  if v is null then raise exception 'not found'; end if;
  insert into sk_creation_reports (creation_id, player_id, reason) values (v, p_id, p_reason) on conflict do nothing;
  return json_build_object('ok', true);
end $$;;

-- rate a creation you played: 1 to 5 stars and up to 3 quick tags (unknown tags are left out); p_stars null removes
-- your rating. At most 60 ratings an hour per player. Returns the new { rating, ratings, tags }.
create or replace function sk_creation_rate(p_id uuid, p_code text, p_stars integer, p_tags text[]) returns json
language plpgsql security invoker set search_path = public as $$
declare v uuid; v_tags text[];
begin
  perform sk_me(p_id);
  select id into v from sk_creations where code = p_code and status = 'public';
  if v is null then raise exception 'not found'; end if;
  if p_stars is null then
    delete from sk_creation_ratings where creation_id = v and player_id = p_id;
  else
    if p_stars not between 1 and 5 then raise exception 'invalid rating'; end if;
    if not exists (select 1 from sk_creation_plays where creation_id = v and player_id = p_id) then raise exception 'play first'; end if;
    if (select count(*) from sk_creation_ratings where player_id = p_id and updated_at > now() - interval '1 hour') >= 60 then
      raise exception 'too many ratings';
    end if;
    select coalesce((array_agg(t order by t))[1:3], '{}'::text[]) into v_tags
    from (select distinct t from unnest(coalesce(p_tags, '{}'::text[])) as t
          where t = any (array['fun', 'clever', 'hard', 'easy', 'creative', 'relaxing'])) x;
    insert into sk_creation_ratings (creation_id, player_id, stars, tags) values (v, p_id, p_stars, v_tags)
    on conflict (creation_id, player_id) do update set stars = excluded.stars, tags = excluded.tags, updated_at = now();
  end if;
  return json_build_object(
    'rating', (select round(avg(r.stars), 1) from sk_creation_ratings r where r.creation_id = v),
    'ratings', (select count(*) from sk_creation_ratings r where r.creation_id = v),
    'tags', (select coalesce(json_object_agg(t.tag, t.n), '{}'::json) from (
      select tag, count(*) as n from sk_creation_ratings r cross join unnest(r.tags) as tag where r.creation_id = v group by tag) t));
end $$;;

-- your own creations (all your players of this user), newest first, with counts and rating
create or replace function sk_creations_mine(p_id uuid) returns json
language plpgsql security invoker set search_path = public as $$
begin
  perform sk_me(p_id);
  return coalesce((select json_agg(x order by x.created_at desc) from (
    select c.code, c.game, c.title, c.created_at,
      (select count(*) from sk_creation_plays p where p.creation_id = c.id) as plays,
      (select count(*) from sk_creation_plays p where p.creation_id = c.id and p.finished_at is not null) as finishes,
      (select count(*) from sk_creation_likes l where l.creation_id = c.id) as likes,
      (select round(avg(r.stars), 1) from sk_creation_ratings r where r.creation_id = c.id) as rating,
      (select count(*) from sk_creation_ratings r where r.creation_id = c.id) as ratings,
      not c.reviewed and (select count(*) from sk_creation_reports r where r.creation_id = c.id and r.counts) >= 3 as hidden
    from sk_creations c where c.owner_id = (select auth.uid()) and c.status = 'public' limit 200) x), '[]'::json);
end $$;;

revoke all on function sk_creation_publish(uuid, text, text, jsonb, text, jsonb) from public, anon;;
grant execute on function sk_creation_publish(uuid, text, text, jsonb, text, jsonb) to authenticated;;
revoke all on function sk_creation_update(uuid, text, text, boolean) from public, anon;;
grant execute on function sk_creation_update(uuid, text, text, boolean) to authenticated;;
grant execute on function sk_gallery(text, text, integer, integer, boolean) to anon, authenticated;;
grant execute on function sk_creation_get(text, text) to anon, authenticated;;
revoke all on function sk_creation_me(uuid, text) from public, anon;;
grant execute on function sk_creation_me(uuid, text) to authenticated;;
revoke all on function sk_creation_play(uuid, text) from public, anon;;
grant execute on function sk_creation_play(uuid, text) to authenticated;;
revoke all on function sk_creation_finish(uuid, text, integer, text) from public, anon;;
grant execute on function sk_creation_finish(uuid, text, integer, text) to authenticated;;
revoke all on function sk_creation_like(uuid, text, boolean) from public, anon;;
grant execute on function sk_creation_like(uuid, text, boolean) to authenticated;;
revoke all on function sk_creation_report(uuid, text, text) from public, anon;;
grant execute on function sk_creation_report(uuid, text, text) to authenticated;;
revoke all on function sk_creations_mine(uuid) from public, anon;;
grant execute on function sk_creations_mine(uuid) to authenticated;;
revoke all on function sk_creation_rate(uuid, text, integer, text[]) from public, anon;;
grant execute on function sk_creation_rate(uuid, text, integer, text[]) to authenticated;;

-- Realtime and moves from the background (server/migrations/2026-12-realtime-background-moves.sql)
-- ---------- Realtime ----------
-- The app (js/core/realtime.js) listens to inserts and updates of sk_messages, sk_rooms, sk_async and sk_cloud, only as a
-- signal: on a change it fetches the news through the usual sk_* functions right away, instead of waiting for the next
-- poll. Every change still passes the RLS of its table, so a player only hears about their own rooms, games and cloud rows.
-- Realtime channels are private: joining one needs a SELECT policy on realtime.messages. Playdeck's channels start with
-- 'pd:'. Only reading: there is no INSERT policy, so a client can't broadcast on these channels.
-- Skipped (without error) while Realtime is still off for the database: then there is no realtime schema yet.
do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'realtime') then
    drop policy if exists pd_realtime_read on realtime.messages;
    create policy pd_realtime_read on realtime.messages for select to authenticated
      using ((select realtime.topic()) like 'pd:%');
  end if;
end $$;;

-- ---------- At your pace: a move from the service worker ----------
-- A move made without a connection waits in the app's outbox. Where the browser supports Background Sync the service
-- worker sends it as soon as there is a connection again, also with the app closed. The service worker has no token
-- (like sk_async_inbox), so this works with the player's id and secret, checked inside the function: hence SECURITY
-- DEFINER. The secret already lets its holder take over the player (sk_claim), so this gives it no new power.
-- Idempotent: a move the server already has (sent before, the answer got lost) counts as sent.
create or replace function sk_async_move_secret(p_id uuid, p_secret text, p_game uuid, p_n integer, p_move jsonb, p_next integer, p_winner integer)
returns json
language plpgsql security definer set search_path = public as $$
declare a sk_async; seat int;
begin
  if p_id is null or coalesce(p_secret, '') = ''
    or not exists (select 1 from sk_players where id = p_id and secret_hash = encode(digest(p_secret, 'sha256'), 'hex')) then
    raise exception 'unauthorized' using errcode = '28000';
  end if;
  select * into a from sk_async where id = p_game and (p0 = p_id or p1 = p_id) for update;
  if not found then raise exception 'game not found'; end if;
  if p_n < a.n and a.moves -> p_n = p_move then return json_build_object('n', a.n, 'sent', true); end if;
  if a.status <> 'active' then raise exception 'game not active'; end if;
  seat := case when a.p0 = p_id then 0 else 1 end;
  if a.turn <> seat then raise exception 'not your turn'; end if;
  if p_n <> a.n then raise exception 'out of sync'; end if;
  if pg_column_size(p_move) > 2048 then raise exception 'move too large'; end if;
  if p_next not in (0, 1) or (p_winner is not null and p_winner not in (-1, 0, 1)) then raise exception 'invalid'; end if;
  update sk_async set moves = moves || jsonb_build_array(p_move), n = n + 1, turn = p_next,
    status = case when p_winner is null then 'active' else 'done' end, winner = p_winner, updated_at = now(),
    seen0 = case when seat = 0 then n + 1 else seen0 end, seen1 = case when seat = 1 then n + 1 else seen1 end
  where id = a.id;
  return json_build_object('n', a.n + 1, 'sent', true);
end $$;;
revoke all on function sk_async_move_secret(uuid, text, uuid, integer, jsonb, integer, integer) from public;;
grant execute on function sk_async_move_secret(uuid, text, uuid, integer, jsonb, integer, integer) to anon, authenticated;;

-- ---------- Build with AI: daily credits (server/functions/game-builder) ----------
-- Every message to the AI game builder costs one credit. The edge function spends it with the player's own token
-- (sk_ai_take), so this both proves the token and keeps the limit in one place. Signed-in players get more credits
-- than anonymous device accounts, and a total per day for everyone caps the cost. Change the limits in sk_ai_config:
--   update sk_ai_config set v = 80 where k = 'signed_in';
-- The tables are not readable for players; the functions are SECURITY DEFINER because a player must not be able to
-- reset their own counter. They only ever touch the row of auth.uid().
create table if not exists sk_ai_config (k text primary key, v integer not null check (v >= 0));;
insert into sk_ai_config (k, v) values ('signed_in', 40), ('anonymous', 8), ('total', 3000) on conflict (k) do nothing;;
create table if not exists sk_ai_usage (
  user_id uuid not null,
  day date not null default (now() at time zone 'utc')::date,
  n integer not null default 0,
  last_at timestamptz not null default now(),
  primary key (user_id, day)
);;
create index if not exists sk_ai_usage_day on sk_ai_usage (day);;
alter table sk_ai_config enable row level security;;
alter table sk_ai_usage enable row level security;;
revoke all on sk_ai_config, sk_ai_usage from anon, authenticated;;

-- the limit of the caller: signed in (not anonymous and with an email) or an anonymous device account
create or replace function sk_ai_limit() returns integer
language plpgsql security definer set search_path = public stable as $$
declare c jsonb := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
begin
  if not coalesce((c ->> 'is_anonymous')::boolean, false) and coalesce(c ->> 'email', '') <> '' then
    return coalesce((select v from sk_ai_config where k = 'signed_in'), 40);
  end if;
  return coalesce((select v from sk_ai_config where k = 'anonymous'), 8);
end $$;;

-- credits left today for the caller: { used, limit, left, signed_in }
create or replace function sk_ai_quota() returns json
language plpgsql security definer set search_path = public stable as $$
declare v_used integer; v_limit integer;
begin
  if (select auth.uid()) is null then raise exception 'unauthorized' using errcode = '28000'; end if;
  v_limit := sk_ai_limit();
  select n into v_used from sk_ai_usage where user_id = (select auth.uid()) and day = (now() at time zone 'utc')::date;
  v_used := coalesce(v_used, 0);
  return json_build_object('used', v_used, 'limit', v_limit, 'left', greatest(v_limit - v_used, 0),
    'signed_in', v_limit = coalesce((select v from sk_ai_config where k = 'signed_in'), 40));
end $$;;

-- spend one credit; raises 'ai limit reached' (the player's limit) or 'ai busy' (the total for today)
create or replace function sk_ai_take() returns json
language plpgsql security definer set search_path = public as $$
declare v_user uuid := (select auth.uid()); v_limit integer; v_n integer; v_day date := (now() at time zone 'utc')::date;
begin
  if v_user is null then raise exception 'unauthorized' using errcode = '28000'; end if;
  v_limit := sk_ai_limit();
  if (select coalesce(sum(n), 0) from sk_ai_usage where day = v_day) >= coalesce((select v from sk_ai_config where k = 'total'), 3000) then
    raise exception 'ai busy';
  end if;
  insert into sk_ai_usage as u (user_id, day, n) values (v_user, v_day, 1)
  on conflict (user_id, day) do update set n = u.n + 1, last_at = now() where u.n < v_limit
  returning n into v_n;
  if v_n is null then raise exception 'ai limit reached'; end if;
  delete from sk_ai_usage where day < v_day - 30 and random() < 0.01; -- now and then: forget old days
  return json_build_object('used', v_n, 'limit', v_limit, 'left', greatest(v_limit - v_n, 0));
end $$;;
revoke all on function sk_ai_limit() from public, anon, authenticated;;
revoke all on function sk_ai_quota() from public, anon;;
grant execute on function sk_ai_quota() to authenticated;;
revoke all on function sk_ai_take() from public, anon;;
grant execute on function sk_ai_take() to authenticated;;

-- ---------- groups: your own leaderboards with family or friends, on every device ----------
-- A group has a name, an icon (the name of one of the app's drawn icons, see S.GROUP_ICONS) and an invite code. Players join with the code (or a link with it), on any device;
-- the group's leaderboards (XP this week, all-time XP, today's daily challenges) show only its members.
-- Who is in which group is readable (ids only); a group's name and code only to its members, or to whoever just
-- typed its code: sk_group_join and sk_group_create put that code in sk.group for the policy, like sk.claim.
-- Unlike the public leaderboards, groups also work without signing in: you choose who sees you.
create table if not exists sk_groups (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null check (char_length(name) between 1 and 30),
  icon text not null default 'groups' check (icon ~ '^[a-z]{1,12}$'),
  owner_id uuid not null references sk_players(id) on delete cascade,
  created_at timestamptz not null default now()
);;
create table if not exists sk_group_members (
  group_id uuid not null references sk_groups(id) on delete cascade,
  player_id uuid not null references sk_players(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, player_id)
);;
create index if not exists sk_group_members_player on sk_group_members (player_id);;
-- XP at the start of each week (Monday), written by sk_update_profile: "XP this week" = xp - xp_start
create table if not exists sk_xp_week (
  player_id uuid not null references sk_players(id) on delete cascade,
  week date not null,
  xp_start integer not null,
  primary key (player_id, week)
);;
alter table sk_groups enable row level security;;
alter table sk_group_members enable row level security;;
alter table sk_xp_week enable row level security;;

drop policy if exists sk_group_members_read on sk_group_members;;
create policy sk_group_members_read on sk_group_members for select to authenticated using (true);;
drop policy if exists sk_group_members_insert on sk_group_members;;
create policy sk_group_members_insert on sk_group_members for insert to authenticated with check (
  exists (select 1 from sk_players p where p.id = player_id and p.owner_id = (select auth.uid()))
  and exists (select 1 from sk_groups g where g.id = group_id));;
drop policy if exists sk_group_members_delete on sk_group_members;;
create policy sk_group_members_delete on sk_group_members for delete to authenticated
  using (exists (select 1 from sk_players p where p.id = player_id and p.owner_id = (select auth.uid())));;

drop policy if exists sk_groups_read on sk_groups;;
create policy sk_groups_read on sk_groups for select to authenticated using (
  exists (select 1 from sk_group_members m join sk_players p on p.id = m.player_id where m.group_id = sk_groups.id and p.owner_id = (select auth.uid()))
  or code = nullif(current_setting('sk.group', true), ''));;
drop policy if exists sk_groups_insert on sk_groups;;
create policy sk_groups_insert on sk_groups for insert to authenticated
  with check (exists (select 1 from sk_players p where p.id = sk_groups.owner_id and p.owner_id = (select auth.uid())));;
-- delete: only by its last member (sk_group_leave)
drop policy if exists sk_groups_delete on sk_groups;;
create policy sk_groups_delete on sk_groups for delete to authenticated using (
  exists (select 1 from sk_group_members m join sk_players p on p.id = m.player_id where m.group_id = sk_groups.id and p.owner_id = (select auth.uid()))
  and (select count(*) from sk_group_members m where m.group_id = sk_groups.id) <= 1);;

drop policy if exists sk_xp_week_read on sk_xp_week;;
create policy sk_xp_week_read on sk_xp_week for select to authenticated using (true);;
drop policy if exists sk_xp_week_insert on sk_xp_week;;
create policy sk_xp_week_insert on sk_xp_week for insert to authenticated
  with check (exists (select 1 from sk_players p where p.id = player_id and p.owner_id = (select auth.uid())));;

revoke all on sk_groups from anon, authenticated;;
revoke all on sk_group_members from anon, authenticated;;
revoke all on sk_xp_week from anon, authenticated;;
grant select, insert, delete on sk_groups to authenticated;;
grant select, insert, delete on sk_group_members to authenticated;;
grant select, insert on sk_xp_week to authenticated;;

-- new group with you as its first member; at most 20 groups per player
create or replace function sk_group_create(p_id uuid, p_name text, p_icon text) returns json
language plpgsql security invoker set search_path = public as $$
declare v_code text; v_id uuid; v_name text := left(coalesce(nullif(trim(p_name), ''), 'Groep'), 30); v_icon text := case when lower(trim(coalesce(p_icon, ''))) ~ '^[a-z]{1,12}$' then lower(trim(p_icon)) else 'groups' end;
begin
  perform sk_me(p_id);
  if (select count(*) from sk_group_members where player_id = p_id) >= 20 then raise exception 'too many groups'; end if;
  loop
    v_code := upper(substr(translate(encode(gen_random_bytes(6), 'base64'), '+/=0O1Il', 'XYZABCDE'), 1, 6));
    perform set_config('sk.group', v_code, true);
    begin
      insert into sk_groups (code, name, icon, owner_id) values (v_code, v_name, v_icon, p_id) returning id into v_id;
      exit;
    exception when unique_violation then null; -- code taken (by a group we cannot see): try another
    end;
  end loop;
  insert into sk_group_members (group_id, player_id) values (v_id, p_id);
  perform set_config('sk.group', '', true);
  return json_build_object('id', v_id, 'code', v_code, 'name', v_name, 'icon', v_icon, 'owner', true, 'members', 1);
end $$;;

-- join with an invite code; at most 50 members per group
create or replace function sk_group_join(p_id uuid, p_code text) returns json
language plpgsql security invoker set search_path = public as $$
declare g sk_groups; v_code text := upper(trim(coalesce(p_code, '')));
begin
  perform sk_me(p_id);
  perform set_config('sk.group', v_code, true);
  select * into g from sk_groups where code = v_code;
  if not found then perform set_config('sk.group', '', true); raise exception 'unknown group'; end if;
  if not exists (select 1 from sk_group_members where group_id = g.id and player_id = p_id) then
    if (select count(*) from sk_group_members where group_id = g.id) >= 50 then raise exception 'group full'; end if;
    if (select count(*) from sk_group_members where player_id = p_id) >= 20 then raise exception 'too many groups'; end if;
    insert into sk_group_members (group_id, player_id) values (g.id, p_id);
  end if;
  perform set_config('sk.group', '', true);
  return json_build_object('id', g.id, 'code', g.code, 'name', g.name, 'icon', g.icon, 'owner', g.owner_id = p_id,
    'members', (select count(*) from sk_group_members where group_id = g.id));
end $$;;

-- leave a group; the last member to leave removes it
create or replace function sk_group_leave(p_id uuid, p_group uuid) returns void
language plpgsql security invoker set search_path = public as $$
begin
  perform sk_me(p_id);
  if not exists (select 1 from sk_group_members where group_id = p_group and player_id = p_id) then raise exception 'not a member'; end if;
  if (select count(*) from sk_group_members where group_id = p_group) <= 1 then
    delete from sk_groups where id = p_group;
  else
    delete from sk_group_members where group_id = p_group and player_id = p_id;
  end if;
end $$;;

-- your groups, oldest membership first
create or replace function sk_groups(p_id uuid) returns json
language plpgsql security invoker set search_path = public as $$
declare v json;
begin
  perform sk_me(p_id);
  select coalesce(json_agg(json_build_object('id', g.id, 'code', g.code, 'name', g.name, 'icon', g.icon, 'owner', g.owner_id = p_id,
           'members', (select count(*) from sk_group_members m2 where m2.group_id = g.id)) order by m.joined_at), '[]'::json)
    into v
  from sk_group_members m join sk_groups g on g.id = m.group_id
  where m.player_id = p_id;
  return v;
end $$;;

-- one group with its members: XP this week, all-time XP, level and today's daily challenges (p_day)
create or replace function sk_group_board(p_id uuid, p_group uuid, p_day date) returns json
language plpgsql security invoker set search_path = public as $$
declare v json; v_week date := date_trunc('week', current_date)::date;
begin
  perform sk_me(p_id);
  if not exists (select 1 from sk_group_members where group_id = p_group and player_id = p_id) then raise exception 'not a member'; end if;
  select json_build_object('id', g.id, 'code', g.code, 'name', g.name, 'icon', g.icon, 'owner', g.owner_id = p_id,
    'members', (select coalesce(json_agg(json_build_object(
        'name', pl.name, 'avatar', pl.avatar, 'friend_code', pl.friend_code, 'xp', pl.xp, 'level', pl.level, 'last_seen', pl.last_seen,
        'me', pl.id = p_id, 'owner', pl.id = g.owner_id,
        'week_xp', greatest(pl.xp - coalesce((select w.xp_start from sk_xp_week w where w.player_id = pl.id and w.week = v_week), pl.xp), 0),
        'today', (select coalesce(json_object_agg(d.game, json_build_object('win', d.win, 'score', d.score, 'hints', d.hints)), '{}'::json)
                  from sk_daily d where d.player_id = pl.id and d.day = p_day)) order by m.joined_at), '[]'::json)
      from sk_group_members m join sk_players pl on pl.id = m.player_id where m.group_id = g.id))
    into v
  from sk_groups g where g.id = p_group;
  return v;
end $$;;

revoke all on function sk_group_create(uuid, text, text) from public, anon;;
grant execute on function sk_group_create(uuid, text, text) to authenticated;;
revoke all on function sk_group_join(uuid, text) from public, anon;;
grant execute on function sk_group_join(uuid, text) to authenticated;;
revoke all on function sk_group_leave(uuid, uuid) from public, anon;;
grant execute on function sk_group_leave(uuid, uuid) to authenticated;;
revoke all on function sk_groups(uuid) from public, anon;;
grant execute on function sk_groups(uuid) to authenticated;;
revoke all on function sk_group_board(uuid, uuid, date) from public, anon;;
grant execute on function sk_group_board(uuid, uuid, date) to authenticated;;

-- ---------- what players think of a game: thumbs up or down ----------
-- One vote per player per game (+1 or -1), changeable and removable. The app keeps your own vote on the device and
-- sends it when it can; everyone can read the totals (sk_game_votes). Game ids are only checked for their form: the
-- list of games lives in the app, which ignores ids it does not know.
create table if not exists sk_game_votes (
  game text not null check (game ~ '^[a-z0-9-]{1,40}$'),
  player_id uuid not null references sk_players(id) on delete cascade,
  vote smallint not null check (vote in (-1, 1)),
  updated_at timestamptz not null default now(),
  primary key (game, player_id)
);;
create index if not exists sk_game_votes_player on sk_game_votes (player_id, updated_at);;
alter table sk_game_votes enable row level security;;
drop policy if exists sk_game_votes_read on sk_game_votes;;
create policy sk_game_votes_read on sk_game_votes for select to anon, authenticated using (true);;
drop policy if exists sk_game_votes_insert on sk_game_votes;;
create policy sk_game_votes_insert on sk_game_votes for insert to authenticated
  with check (exists (select 1 from sk_players p where p.id = player_id and p.owner_id = (select auth.uid())));;
drop policy if exists sk_game_votes_update on sk_game_votes;;
create policy sk_game_votes_update on sk_game_votes for update to authenticated
  using (exists (select 1 from sk_players p where p.id = player_id and p.owner_id = (select auth.uid())))
  with check (exists (select 1 from sk_players p where p.id = player_id and p.owner_id = (select auth.uid())));;
drop policy if exists sk_game_votes_delete on sk_game_votes;;
create policy sk_game_votes_delete on sk_game_votes for delete to authenticated
  using (exists (select 1 from sk_players p where p.id = player_id and p.owner_id = (select auth.uid())));;
revoke all on sk_game_votes from anon, authenticated;;
grant select (game, vote) on sk_game_votes to anon;;
grant select on sk_game_votes to authenticated;;
grant insert (game, player_id, vote), update (vote, updated_at), delete on sk_game_votes to authenticated;;

-- your vote on a game: 1 (thumbs up), -1 (thumbs down), 0 or null removes it. At most 60 votes an hour and 400 games
-- per player. Returns the game's new totals { game, up, down }.
create or replace function sk_game_vote(p_id uuid, p_game text, p_vote integer) returns json
language plpgsql security invoker set search_path = public as $$
begin
  perform sk_me(p_id);
  if p_game is null or p_game !~ '^[a-z0-9-]{1,40}$' then raise exception 'invalid game'; end if;
  if coalesce(p_vote, 0) = 0 then
    delete from sk_game_votes where game = p_game and player_id = p_id;
  else
    if p_vote not in (-1, 1) then raise exception 'invalid vote'; end if;
    if (select count(*) from sk_game_votes where player_id = p_id and updated_at > now() - interval '1 hour') >= 60 then
      raise exception 'too many votes';
    end if;
    if not exists (select 1 from sk_game_votes where game = p_game and player_id = p_id)
      and (select count(*) from sk_game_votes where player_id = p_id) >= 400 then
      raise exception 'too many votes';
    end if;
    insert into sk_game_votes (game, player_id, vote) values (p_game, p_id, p_vote)
    on conflict (game, player_id) do update set vote = excluded.vote, updated_at = now();
  end if;
  return json_build_object('game', p_game,
    'up', (select count(*) from sk_game_votes where game = p_game and vote = 1),
    'down', (select count(*) from sk_game_votes where game = p_game and vote = -1));
end $$;;

-- the totals of every game with votes: { "<game>": [up, down], ... }; also without a token
create or replace function sk_game_votes() returns json
language sql security invoker set search_path = public stable as $$
  select coalesce(json_object_agg(game, json_build_array(up, down)), '{}'::json) from (
    select game, count(*) filter (where vote = 1) as up, count(*) filter (where vote = -1) as down
    from sk_game_votes group by game) v
$$;;

revoke all on function sk_game_vote(uuid, text, integer) from public, anon;;
grant execute on function sk_game_vote(uuid, text, integer) to authenticated;;
grant execute on function sk_game_votes() to anon, authenticated;;

-- ---------- games that go together: players who liked one also liked the other ----------
-- For the home screen's 'You might like this too' (js/shell/suggest.js). For every two games the number of players who
-- gave both a thumbs up, as a cosine: both / sqrt(likes of a × likes of b), in [0, 1]. Only pairs that at least 3
-- players liked together (no single player can be read from it) and per game the 10 strongest. Returns
-- { "<game>": { "<other game>": score, ... }, ... }; also without a token. Security definer, because anon may not read
-- player_id; only these counts leave the function.
create or replace function sk_game_related() returns json
language sql security definer set search_path = public stable as $$
  with likes as (select game, player_id from sk_game_votes where vote = 1),
  n as (select game, count(*) as c from likes group by game),
  pairs as (
    select a.game as ga, b.game as gb, count(*) as co
    from likes a join likes b on b.player_id = a.player_id and b.game <> a.game
    group by a.game, b.game having count(*) >= 3),
  scored as (
    select p.ga, p.gb, p.co / sqrt(na.c * nb.c) as s,
      row_number() over (partition by p.ga order by p.co / sqrt(na.c * nb.c) desc, p.gb) as r
    from pairs p join n na on na.game = p.ga join n nb on nb.game = p.gb)
  select coalesce(json_object_agg(ga, m), '{}'::json) from (
    select ga, json_object_agg(gb, round(s::numeric, 3)) as m from scored where r <= 10 group by ga) x
$$;;
revoke all on function sk_game_related() from public;;
grant execute on function sk_game_related() to anon, authenticated;;

-- ---------- level of the week ----------
-- One gallery creation per ISO week (Monday 00:00 to Sunday, Europe/Amsterdam), picked by sk_level_week_pick from
-- the data as it was when the week started, so the same week always gives the same pick. A candidate:
--   public, published before the week, not reported by a signed-in player (unless the team reviewed it), published
--   or played in the 28 days before the week, at least 5 players and 3 ratings, and never picked before;
--   never the author of the previous pick, and preferably another game than the previous pick.
-- The best weighted rating wins (5 extra votes of 3.5 stars, as in the gallery's "Best rated"); ties go to more
-- ratings, more players, then the oldest. The first call of sk_level_week in a week stores the pick in
-- sk_level_weeks (also as anon, without a token); the insert policy only allows the current week with exactly the
-- pick of that function, so nobody can choose it by hand. A week without a candidate stores null (no level that week).
create table if not exists sk_level_weeks (
  week date primary key check (extract(isodow from week) = 1),
  creation_id uuid references sk_creations(id) on delete set null,
  picked_at timestamptz not null default now()
);;
alter table sk_level_weeks enable row level security;;

-- the pick for the week that starts on p_week (a Monday). Read only; also exposed (harmless), since the insert
-- policy below calls it and the platform revokes rights on functions outside the API
create or replace function sk_level_week_pick(p_week date) returns uuid
language sql security invoker set search_path = public stable as $$
  with t as (select (p_week::timestamp at time zone 'Europe/Amsterdam') as t0),
  prev as (
    select c.player_id, c.game from sk_level_weeks w join sk_creations c on c.id = w.creation_id
    where w.week < p_week order by w.week desc limit 1),
  cand as (
    select c.id, c.code, c.game, c.created_at,
      (select count(*) from sk_creation_plays p where p.creation_id = c.id and p.started_at < t.t0) as plays,
      (select count(*) from sk_creation_ratings r where r.creation_id = c.id and r.updated_at < t.t0) as n,
      (select coalesce(sum(r.stars), 0) from sk_creation_ratings r where r.creation_id = c.id and r.updated_at < t.t0) as s
    from sk_creations c cross join t
    where c.status = 'public' and c.created_at < t.t0
      and (c.reviewed or not exists (select 1 from sk_creation_reports r where r.creation_id = c.id and r.counts))
      and (c.created_at >= t.t0 - interval '28 days'
        or exists (select 1 from sk_creation_plays p where p.creation_id = c.id and p.started_at >= t.t0 - interval '28 days' and p.started_at < t.t0))
      and not exists (select 1 from sk_level_weeks w where w.creation_id = c.id and w.week <> p_week)
      and c.player_id is distinct from (select player_id from prev))
  select id from cand
  where plays >= 5 and n >= 3
  order by coalesce(game = (select game from prev), false), (5 * 3.5 + s) / (5 + n) desc, n desc, plays desc, created_at, code
  limit 1
$$;;
grant execute on function sk_level_week_pick(date) to anon, authenticated;;

drop policy if exists sk_level_weeks_read on sk_level_weeks;;
create policy sk_level_weeks_read on sk_level_weeks for select to anon, authenticated using (true);;
drop policy if exists sk_level_weeks_insert on sk_level_weeks;;
create policy sk_level_weeks_insert on sk_level_weeks for insert to anon, authenticated with check (
  week = (date_trunc('week', now() at time zone 'Europe/Amsterdam'))::date
  and creation_id is not distinct from sk_level_week_pick(week));;
revoke all on sk_level_weeks from anon, authenticated;;
grant select on sk_level_weeks to anon, authenticated;;
grant insert (week, creation_id) on sk_level_weeks to anon, authenticated;;

-- this week's level and the previous weeks (at most p_limit, up to 26), without a token:
-- { week, current: { week, code, game, title, data, author, avatar, plays, finishes, rating, ratings } | null,
--   archive: [{ week, code, game, title, author, avatar, rating, ratings }] }
-- A pick that was removed or hidden after reports since then shows as no level.
create or replace function sk_level_week(p_limit integer default 8) returns json
language plpgsql security invoker set search_path = public as $$
declare w date := (date_trunc('week', now() at time zone 'Europe/Amsterdam'))::date;
begin
  if not exists (select 1 from sk_level_weeks where week = w) then
    insert into sk_level_weeks (week, creation_id) values (w, sk_level_week_pick(w)) on conflict (week) do nothing;
  end if;
  return json_build_object('week', w,
    'current', (select json_build_object('week', lw.week, 'code', c.code, 'game', c.game, 'title', c.title, 'data', c.data,
        'author', pl.name, 'avatar', pl.avatar,
        'plays', (select count(*) from sk_creation_plays p where p.creation_id = c.id),
        'finishes', (select count(*) from sk_creation_plays p where p.creation_id = c.id and p.finished_at is not null),
        'rating', (select round(avg(r.stars), 1) from sk_creation_ratings r where r.creation_id = c.id),
        'ratings', (select count(*) from sk_creation_ratings r where r.creation_id = c.id))
      from sk_level_weeks lw join sk_creations c on c.id = lw.creation_id join sk_players pl on pl.id = c.player_id
      where lw.week = w and c.status = 'public'
        and (c.reviewed or (select count(*) from sk_creation_reports r where r.creation_id = c.id and r.counts) < 3)),
    'archive', (select coalesce(json_agg(x order by x.week desc), '[]'::json) from (
      select lw.week, c.code, c.game, c.title, pl.name as author, pl.avatar,
        (select round(avg(r.stars), 1) from sk_creation_ratings r where r.creation_id = c.id) as rating,
        (select count(*) from sk_creation_ratings r where r.creation_id = c.id) as ratings
      from sk_level_weeks lw join sk_creations c on c.id = lw.creation_id join sk_players pl on pl.id = c.player_id
      where lw.week < w and c.status = 'public'
        and (c.reviewed or (select count(*) from sk_creation_reports r where r.creation_id = c.id and r.counts) < 3)
      order by lw.week desc limit least(greatest(coalesce(p_limit, 8), 0), 26)) x));
end $$;;
grant execute on function sk_level_week(integer) to anon, authenticated;;
-- ---------- AI games in the gallery ----------
-- An AI game is a creation (sk_creations) with game 'ai' and check 'tested': plays, likes, reports, hiding after
-- reports and the gallery work as for puzzles and maps. Its HTML lives in sk_creation_html. Before a game goes up:
--   1. the app runs it in the sandbox: it starts, shows something, responds to taps and keys, and has no errors,
--   2. the maker played this version to the end (window.playdeck.gameOver) on their device,
--   3. the game-builder function had an AI read the code and texts (suitable for everyone, no personal data, no
--      links out, nothing hidden). Only when that passes does the function hand out a ticket: an HMAC over the
--      SHA-256 of the exact HTML, the user and an expiry time, with a secret only it and this database know.
-- sk_ai_publish checks the ticket, so a game can't reach the gallery without the content check, and the HTML can't be
-- changed after it. 1 and 2 run in the app (the server can't run a browser); their result goes along as the proof and
-- must say both passed. Players can't write these rows themselves: the insert policy keeps 'ai' out and only
-- sk_ai_publish (SECURITY DEFINER, it needs the secret) inserts them. At most 5 AI games a day per user.
alter table sk_creations drop constraint if exists sk_creations_check_kind_check;;
alter table sk_creations add constraint sk_creations_check_kind_check check (check_kind in ('unique', 'beaten', 'valid', 'tested'));;
drop policy if exists sk_creations_insert on sk_creations;;
create policy sk_creations_insert on sk_creations for insert to authenticated with check (
  owner_id = (select auth.uid()) and status = 'public' and not reviewed and game <> 'ai' and check_kind <> 'tested'
  and exists (select 1 from sk_players p where p.id = player_id and p.owner_id = (select auth.uid()) and p.registered));;

create table if not exists sk_creation_html (
  creation_id uuid primary key references sk_creations(id) on delete cascade,
  html text not null check (char_length(html) between 50 and 409600),
  sha text not null check (sha ~ '^[0-9a-f]{64}$')
);;
create index if not exists sk_creation_html_sha on sk_creation_html (sha);;
alter table sk_creation_html enable row level security;;
revoke all on sk_creation_html from anon, authenticated;;

-- the shared secret for the tickets: set it once, the same value as PUBLISH_SECRET of the game-builder function
--   insert into sk_ai_keys (k, v) values ('publish', '<64 random hex characters>') on conflict (k) do update set v = excluded.v;
create table if not exists sk_ai_keys (k text primary key, v text not null check (char_length(v) >= 32));;
alter table sk_ai_keys enable row level security;;
revoke all on sk_ai_keys from anon, authenticated;;

-- publish an AI game; returns { id, code }. p_test: what the app's tests found, e.g.
-- { "v": 3, "works": true, "played": true, "seen": true, "changed": true, "errors": 0 }
-- p_art: the game's icon or null, { "type": "svg" | "emoji", "data": "..." } (server/functions/game-builder/icon.js).
-- The reviewer judged it too, and the ticket covers it: the HMAC is then over "<sha html>.<sha 'type:data'>.<user>.<expiry>".
-- It goes into data.art; the app shows an SVG only as an image, never as markup. A photo never comes here.
create or replace function sk_ai_publish(p_id uuid, p_title text, p_html text, p_test jsonb, p_ticket text, p_art jsonb) returns json
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := (select auth.uid()); v_secret text; v_exp bigint; v_sha text; v_art text; v_art_sha text; v_code text; v_id uuid; i integer := 0;
begin
  perform sk_me(p_id);
  if not (select registered from sk_players where id = p_id) then
    raise exception 'sign in required' using errcode = '28000';
  end if;
  if (select count(*) from sk_creations where owner_id = v_uid and game = 'ai' and created_at > now() - interval '1 day') >= 5 then
    raise exception 'too many creations today';
  end if;
  if p_html is null or char_length(p_html) not between 50 and 409600 then raise exception 'invalid data'; end if;
  if p_title is null or char_length(btrim(p_title)) not between 2 and 40 then raise exception 'invalid title'; end if;
  if p_test is null or jsonb_typeof(p_test) <> 'object' or pg_column_size(p_test) >= 2048
    or (p_test ->> 'works') is distinct from 'true' or (p_test ->> 'played') is distinct from 'true' then
    raise exception 'not tested';
  end if;
  if p_art is not null and jsonb_typeof(p_art) <> 'null' then
    if jsonb_typeof(p_art) <> 'object' or coalesce(p_art ->> 'type', '') not in ('svg', 'emoji') or jsonb_typeof(p_art -> 'data') is distinct from 'string' then
      raise exception 'invalid icon';
    end if;
    v_art := p_art ->> 'data';
    if (p_art ->> 'type') = 'svg' and (char_length(v_art) > 16384 or v_art !~ '^<svg xmlns="http://www.w3.org/2000/svg"[^>]*>.*</svg>$'
      or v_art ~* '(script|href|[[:space:]]on[a-z]+[[:space:]]*=|foreignobject|<image|<style|javascript:)') then
      raise exception 'invalid icon';
    end if;
    if (p_art ->> 'type') = 'emoji' and (char_length(v_art) not between 1 and 16 or v_art ~ '[<>"''&\\]') then
      raise exception 'invalid icon';
    end if;
    v_art_sha := encode(digest(convert_to((p_art ->> 'type') || ':' || v_art, 'UTF8'), 'sha256'), 'hex');
  end if;
  select v into v_secret from sk_ai_keys where k = 'publish';
  if v_secret is null then raise exception 'not configured'; end if;
  if p_ticket is null or p_ticket !~ '^[0-9]{10}\.[0-9a-f]{64}$' then raise exception 'not reviewed'; end if;
  v_exp := split_part(p_ticket, '.', 1)::bigint;
  if v_exp < extract(epoch from now()) then raise exception 'review expired'; end if;
  v_sha := encode(digest(convert_to(p_html, 'UTF8'), 'sha256'), 'hex');
  if encode(hmac(convert_to(v_sha || coalesce('.' || v_art_sha, '') || '.' || v_uid::text || '.' || v_exp::text, 'UTF8'), convert_to(v_secret, 'UTF8'), 'sha256'), 'hex')
    <> split_part(p_ticket, '.', 2) then
    raise exception 'not reviewed';
  end if;
  -- the same game twice: point to the one that is already up
  select c.code into v_code from sk_creation_html h join sk_creations c on c.id = h.creation_id
    where h.sha = v_sha and c.owner_id = v_uid and c.status = 'public' limit 1;
  if v_code is not null then raise exception 'already published %', v_code; end if;
  -- someone else's game from the gallery, unchanged (a remix must be changed first)
  if exists (select 1 from sk_creation_html h join sk_creations c on c.id = h.creation_id where h.sha = v_sha and c.status = 'public') then
    raise exception 'copy of a gallery game';
  end if;
  loop
    v_code := lower(substr(translate(encode(gen_random_bytes(8), 'base64'), '+/=ILOilo01', ''), 1, 7));
    exit when length(v_code) = 7 and not exists (select 1 from sk_creations where code = v_code);
    i := i + 1;
    if i > 20 then raise exception 'no code'; end if;
  end loop;
  insert into sk_creations (code, game, player_id, owner_id, title, data, check_kind, proof)
  values (v_code, 'ai', p_id, v_uid, btrim(p_title), jsonb_strip_nulls(jsonb_build_object('v', 1, 'kb', round(char_length(p_html) / 1024.0),
    'art', case when v_art_sha is null then null else jsonb_build_object('type', p_art ->> 'type', 'data', v_art) end)), 'tested', p_test)
  returning id into v_id;
  insert into sk_creation_html (creation_id, html, sha) values (v_id, p_html, v_sha);
  return json_build_object('id', v_id, 'code', v_code);
end $$;;

-- without an icon (apps from before the icon): the same, with p_art null. Two functions instead of a default, so the
-- Data API never has to choose between them.
create or replace function sk_ai_publish(p_id uuid, p_title text, p_html text, p_test jsonb, p_ticket text) returns json
language sql security invoker set search_path = public as $$
  select sk_ai_publish(p_id, p_title, p_html, p_test, p_ticket, null::jsonb)
$$;;

-- the HTML of a public AI game, by its code (also a hidden one: a link someone shared keeps working, as with sk_creation_get)
create or replace function sk_ai_game(p_code text) returns json
language sql security definer set search_path = public stable as $$
  select json_build_object('code', c.code, 'html', h.html)
  from sk_creations c join sk_creation_html h on h.creation_id = c.id
  where c.code = p_code and c.status = 'public' and c.game = 'ai'
$$;;

-- rename: the title of an AI game was part of the content check, so it stays as it was checked
create or replace function sk_creation_update(p_id uuid, p_code text, p_title text, p_delete boolean) returns json
language plpgsql security invoker set search_path = public as $$
begin
  perform sk_me(p_id);
  update sk_creations set
    title = case when game = 'ai' then title else coalesce(nullif(btrim(p_title), ''), title) end,
    status = case when p_delete then 'deleted' else status end
  where code = p_code and owner_id = (select auth.uid()) and status = 'public';
  if not found then raise exception 'not found'; end if;
  return json_build_object('ok', true);
end $$;;

revoke all on function sk_ai_publish(uuid, text, text, jsonb, text) from public, anon;;
grant execute on function sk_ai_publish(uuid, text, text, jsonb, text) to authenticated;;
revoke all on function sk_ai_publish(uuid, text, text, jsonb, text, jsonb) from public, anon;;
grant execute on function sk_ai_publish(uuid, text, text, jsonb, text, jsonb) to authenticated;;
revoke all on function sk_ai_game(text) from public;;
grant execute on function sk_ai_game(text) to anon, authenticated;;

-- Growth (server/migrations/2026-12-growth.sql): notifications from groups and for makers, and anonymous weekly counts
-- ---------- notifications from groups and for makers ----------
-- New kinds in sk_push_queue: 'passed' (someone in your group passed you in XP this week), 'week' (Monday: last week's
-- winner of your group), 'gdaily' (evening: others in your group did today's daily challenge, you not yet), 'plays' and
-- 'likes' (your creation in the gallery reached 1, 5, 10, 25, … players or likes). title is the group name or the
-- creation's title, ref the creation's code, num the XP or the count. Only devices that already allowed notifications
-- get them (sk_push_subs), and every topic can be turned off in the app (sk_push_off, sk_push_pref).
alter table sk_push_queue add column if not exists title text;;
alter table sk_push_queue add column if not exists ref text;;
alter table sk_push_queue add column if not exists num integer;;
alter table sk_push_queue drop constraint if exists sk_push_queue_kind_check;;
alter table sk_push_queue add constraint sk_push_queue_kind_check check (kind in ('challenge', 'join', 'turn', 'resign', 'end', 'streak', 'passed', 'week', 'gdaily', 'plays', 'likes'));;

-- sk_push_take hands the new columns to turn-push (same signature; only the json gets three more fields)
create or replace function sk_push_take(p_token text, p_limit integer default 200) returns json
language plpgsql security definer set search_path = public as $$
declare v json; ids bigint[];
begin
  if p_token is null or not exists (select 1 from sk_push_config c where c.k = 'token_sha256' and c.v = encode(digest(p_token, 'sha256'), 'hex')) then
    raise exception 'unauthorized' using errcode = '28000';
  end if;
  delete from sk_push_queue where created_at < now() - interval '1 day';
  select array_agg(id) into ids from (select id from sk_push_queue order by id limit least(coalesce(p_limit, 200), 500) for update skip locked) q;
  if ids is null then return '[]'::json; end if;
  select coalesce(json_agg(json_build_object('id', q.id, 'game_id', q.game_id, 'game', q.game, 'kind', q.kind, 'from', q.from_name, 'result', q.result, 'streak', q.streak,
    'title', q.title, 'ref', q.ref, 'num', q.num,
    'endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth) order by q.id), '[]'::json)
    into v from sk_push_queue q join sk_push_subs s on s.player_id = q.player_id where q.id = any(ids);
  delete from sk_push_queue where id = any(ids);
  return v;
end $$;;

-- what a player turned off: 'groups' (all groups), 'group:<id>' (one group) or 'made' (news about your creations).
-- A row means off; no row means on.
create table if not exists sk_push_off (
  player_id uuid not null references sk_players(id) on delete cascade,
  topic text not null check (topic ~ '^(groups|made|group:[0-9a-f-]{36})$'),
  created_at timestamptz not null default now(),
  primary key (player_id, topic)
);;
alter table sk_push_off enable row level security;;
drop policy if exists sk_push_off_own on sk_push_off;;
create policy sk_push_off_own on sk_push_off for all to authenticated
  using (exists (select 1 from sk_players p where p.id = player_id and p.owner_id = (select auth.uid())))
  with check (exists (select 1 from sk_players p where p.id = player_id and p.owner_id = (select auth.uid())));;
revoke all on sk_push_off from anon, authenticated;;
grant select, insert, delete on sk_push_off to authenticated;;

-- what was already sent once (one 'passed' per player per day, one weekly result per group and week, one message per
-- milestone of a creation). Only the SECURITY DEFINER functions below read and write it.
create table if not exists sk_push_once (
  player_id uuid not null references sk_players(id) on delete cascade,
  key text not null check (char_length(key) <= 120),
  created_at timestamptz not null default now(),
  primary key (player_id, key)
);;
create index if not exists sk_push_once_old on sk_push_once (created_at);;
alter table sk_push_once enable row level security;;
revoke all on sk_push_once from anon, authenticated;;

-- your settings: the topics you turned off
create or replace function sk_push_prefs(p_id uuid) returns json
language plpgsql security invoker set search_path = public as $$
begin
  perform sk_me(p_id);
  return json_build_object('off', coalesce((select json_agg(topic order by topic) from sk_push_off where player_id = p_id), '[]'::json));
end $$;;
revoke all on function sk_push_prefs(uuid) from public, anon;;
grant execute on function sk_push_prefs(uuid) to authenticated;;

-- turn one topic on or off
create or replace function sk_push_pref(p_id uuid, p_topic text, p_on boolean) returns json
language plpgsql security invoker set search_path = public as $$
begin
  perform sk_me(p_id);
  if p_topic is null or p_topic !~ '^(groups|made|group:[0-9a-f-]{36})$' then raise exception 'invalid topic'; end if;
  if coalesce(p_on, true) then
    delete from sk_push_off where player_id = p_id and topic = p_topic;
  else
    if (select count(*) from sk_push_off where player_id = p_id) >= 40 then raise exception 'too many topics'; end if;
    insert into sk_push_off (player_id, topic) values (p_id, p_topic) on conflict do nothing;
  end if;
  return sk_push_prefs(p_id);
end $$;;
revoke all on function sk_push_pref(uuid, text, boolean) from public, anon;;
grant execute on function sk_push_pref(uuid, text, boolean) to authenticated;;

-- 'passed': when your XP goes up (sk_update_profile), everyone in your groups whom you just passed in "XP this week"
-- hears it, at most once a day per person. Players of the same user (family profiles on one device) don't count.
create or replace function sk_push_passed() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_week date := date_trunc('week', current_date)::date; v_start integer; v_old integer; v_new integer;
begin
  if new.xp <= old.xp then return new; end if;
  select w.xp_start into v_start from sk_xp_week w where w.player_id = new.id and w.week = v_week;
  if v_start is null then return new; end if;
  v_old := greatest(old.xp - v_start, 0);
  v_new := greatest(new.xp - v_start, 0);
  with rivals as (
    select g.id as group_id, g.name as group_name, m.player_id, greatest(o.xp - w.xp_start, 0) as wk
    from sk_group_members me
    join sk_groups g on g.id = me.group_id
    join sk_group_members m on m.group_id = me.group_id and m.player_id <> new.id
    join sk_players o on o.id = m.player_id and o.owner_id is distinct from new.owner_id
    join sk_xp_week w on w.player_id = m.player_id and w.week = v_week
    where me.player_id = new.id
  ), due as (
    select distinct on (r.player_id) r.player_id, r.group_id, r.group_name
    from rivals r
    where r.wk > 0 and r.wk >= v_old and r.wk < v_new
      and exists (select 1 from sk_push_subs s where s.player_id = r.player_id)
      and not exists (select 1 from sk_push_off f where f.player_id = r.player_id and f.topic in ('groups', 'group:' || r.group_id))
      and not exists (select 1 from sk_push_once x where x.player_id = r.player_id and x.key = 'passed:' || current_date)
    order by r.player_id, r.wk desc
  ), marked as (
    insert into sk_push_once (player_id, key) select d.player_id, 'passed:' || current_date from due d
    on conflict do nothing returning player_id
  )
  insert into sk_push_queue (player_id, game_id, game, kind, from_name, title, num)
  select d.player_id, d.group_id, 'group', 'passed', new.name, d.group_name, v_new
  from due d join marked k on k.player_id = d.player_id;
  return new;
end $$;;
revoke all on function sk_push_passed() from public;;
drop trigger if exists sk_players_passed on sk_players;;
create trigger sk_players_passed after update of xp on sk_players for each row when (new.xp > old.xp) execute function sk_push_passed();;

-- 'plays' and 'likes': the maker hears when a creation reaches a milestone (the maker's own plays and likes don't count)
create or replace function sk_push_made() returns trigger
language plpgsql security definer set search_path = public as $$
declare c record; n integer; k text := case when tg_table_name = 'sk_creation_likes' then 'likes' else 'plays' end;
begin
  select x.id, x.code, x.title, x.game, x.player_id into c from sk_creations x where x.id = new.creation_id and x.status = 'public';
  if not found or c.player_id = new.player_id then return new; end if;
  if k = 'likes' then select count(*) into n from sk_creation_likes l where l.creation_id = c.id and l.player_id <> c.player_id;
  else select count(*) into n from sk_creation_plays p where p.creation_id = c.id and p.player_id <> c.player_id; end if;
  if n not in (1, 5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000) then return new; end if;
  if not exists (select 1 from sk_push_subs s where s.player_id = c.player_id)
    or exists (select 1 from sk_push_off f where f.player_id = c.player_id and f.topic = 'made') then return new; end if;
  insert into sk_push_once (player_id, key) values (c.player_id, k || ':' || c.id || ':' || n) on conflict do nothing;
  if not found then return new; end if;
  insert into sk_push_queue (player_id, game, kind, title, ref, num) values (c.player_id, c.game, k, c.title, c.code, n);
  return new;
end $$;;
revoke all on function sk_push_made() from public;;
drop trigger if exists sk_creation_plays_push on sk_creation_plays;;
create trigger sk_creation_plays_push after insert on sk_creation_plays for each row execute function sk_push_made();;
drop trigger if exists sk_creation_likes_push on sk_creation_likes;;
create trigger sk_creation_likes_push after insert on sk_creation_likes for each row execute function sk_push_made();;

-- Only for the edge function (with its token, like sk_push_remind), every minute after sk_push_remind:
-- * 'week': on Monday from 07:00 UTC, last week's winner of every group where at least two members earned XP, to
--   every member (result 1 for the winner). XP last week = XP at the start of this week (or now, for whoever hasn't
--   played yet this week) minus XP at the start of last week.
-- * 'gdaily': players with the evening reminder on (sk_reminders), after their hour, who haven't done a daily challenge
--   today and got no reminder yet: when at least two others in one of their groups did, they hear it (instead of
--   nothing; the streak reminder of sk_push_remind goes first and marks the day as sent).
-- Returns how many messages it queued.
create or replace function sk_push_groups(p_token text) returns integer
language plpgsql security definer set search_path = public as $$
declare n integer := 0; m integer; v_week date := date_trunc('week', timezone('UTC', now()))::date;
begin
  if p_token is null or not exists (select 1 from sk_push_config c where c.k = 'token_sha256' and c.v = encode(digest(p_token, 'sha256'), 'hex')) then
    raise exception 'unauthorized' using errcode = '28000';
  end if;
  delete from sk_push_once where created_at < now() - interval '60 days';

  if extract(isodow from timezone('UTC', now())) = 1 and extract(hour from timezone('UTC', now())) >= 7 then
    with last as (
      select m.group_id, g.name as group_name, m.player_id, p.name,
        greatest(coalesce(wn.xp_start, p.xp) - wl.xp_start, 0) as wk
      from sk_group_members m
      join sk_groups g on g.id = m.group_id
      join sk_players p on p.id = m.player_id
      join sk_xp_week wl on wl.player_id = m.player_id and wl.week = v_week - 7
      left join sk_xp_week wn on wn.player_id = m.player_id and wn.week = v_week
    ), win as (
      select distinct on (l.group_id) l.group_id, l.group_name, l.player_id as winner, l.name, l.wk
      from last l
      where l.wk > 0 and (select count(*) from last x where x.group_id = l.group_id and x.wk > 0) >= 2
      order by l.group_id, l.wk desc, l.name
    ), due as (
      select w.*, m.player_id
      from win w join sk_group_members m on m.group_id = w.group_id
      where exists (select 1 from sk_push_subs s where s.player_id = m.player_id)
        and not exists (select 1 from sk_push_off f where f.player_id = m.player_id and f.topic in ('groups', 'group:' || w.group_id))
        and not exists (select 1 from sk_push_once x where x.player_id = m.player_id and x.key = 'week:' || w.group_id || ':' || v_week)
    ), marked as (
      insert into sk_push_once (player_id, key) select d.player_id, 'week:' || d.group_id || ':' || v_week from due d
      on conflict do nothing returning player_id, key
    )
    insert into sk_push_queue (player_id, game_id, game, kind, from_name, title, num, result)
    select d.player_id, d.group_id, 'group', 'week', d.name, d.group_name, d.wk, case when d.player_id = d.winner then 1 else 0 end
    from due d join marked k on k.player_id = d.player_id and k.key = 'week:' || d.group_id || ':' || v_week;
    get diagnostics m = row_count;
    n := n + m;
  end if;

  with due as (
    select r.player_id, (timezone('UTC', now()) + make_interval(mins => r.tz_min))::date as today
    from sk_reminders r
    where extract(hour from timezone('UTC', now()) + make_interval(mins => r.tz_min)) >= r.hour
      and (r.sent_on is null or r.sent_on < (timezone('UTC', now()) + make_interval(mins => r.tz_min))::date)
      and exists (select 1 from sk_push_subs s where s.player_id = r.player_id)
      and not exists (select 1 from sk_push_off f where f.player_id = r.player_id and f.topic = 'groups')
  ), busy as (
    select distinct on (d.player_id) d.player_id, d.today, g.id as group_id, g.name as group_name,
      (select count(distinct o.player_id) from sk_group_members o join sk_daily x on x.player_id = o.player_id and x.day = d.today
        where o.group_id = g.id and o.player_id <> d.player_id) as done
    from due d
    join sk_group_members m on m.player_id = d.player_id
    join sk_groups g on g.id = m.group_id
    where not exists (select 1 from sk_daily x where x.player_id = d.player_id and x.day = d.today)
      and not exists (select 1 from sk_push_off f where f.player_id = d.player_id and f.topic = 'group:' || g.id)
    order by d.player_id, 5 desc
  ), pick as (
    update sk_reminders r set sent_on = b.today
    from busy b
    where r.player_id = b.player_id and b.done >= 2
    returning r.player_id, b.group_id, b.group_name, b.done
  )
  insert into sk_push_queue (player_id, game_id, game, kind, title, num)
  select player_id, group_id, 'group', 'gdaily', group_name, done from pick;
  get diagnostics m = row_count;
  return n + m;
end $$;;
revoke all on function sk_push_groups(text) from public, authenticated;;
grant execute on function sk_push_groups(text) to anon;;

-- ---------- anonymous weekly counts, for the team ----------
-- Totals only: no ids, names or devices leave the database. Players only exist on the server once they did something
-- online (a group, a friend, Online, a leaderboard, the gallery), so a player who only plays offline is not counted;
-- the numbers show the social part of Playdeck. "came_back" counts players of that week whose last online visit was at
-- least 7 days after their first: the latest weeks are not complete yet. Run as the owner:
--   infaris-guard hosting db sql <databaseId> --query "select sk_growth(12)"   (or: npm run growth)
create or replace function sk_growth(p_weeks integer default 12) returns json
language sql security invoker set search_path = public stable as $$
  with w as (
    select d::date as week
    from generate_series(date_trunc('week', current_date)::date - 7 * (least(greatest(coalesce(p_weeks, 12), 1), 104) - 1),
      date_trunc('week', current_date)::date, interval '7 days') d
  )
  select json_build_object(
    'at', now(),
    'now', json_build_object(
      'players', (select count(*) from sk_players),
      'signed_in', (select count(*) from sk_players where registered),
      'seen_7d', (select count(*) from sk_players where last_seen > now() - interval '7 days'),
      'seen_30d', (select count(*) from sk_players where last_seen > now() - interval '30 days'),
      'groups', (select count(*) from sk_groups),
      'groups_3plus', (select count(*) from (select group_id from sk_group_members group by group_id having count(*) >= 3) x),
      'groups_active', (select count(*) from (select m.group_id from sk_group_members m join sk_players p on p.id = m.player_id
        where p.last_seen > now() - interval '7 days' group by m.group_id having count(*) >= 2) x),
      'push_players', (select count(distinct player_id) from sk_push_subs),
      'reminders', (select count(*) from sk_reminders),
      'creations', (select count(*) from sk_creations where status = 'public')
    ),
    'weeks', (select json_agg(json_build_object(
      'week', w.week,
      'new_players', (select count(*) from sk_players p where p.created_at >= w.week and p.created_at < w.week + 7),
      'came_back', (select count(*) from sk_players p where p.created_at >= w.week and p.created_at < w.week + 7 and p.last_seen >= p.created_at + interval '7 days'),
      'daily_players', (select count(distinct d.player_id) from sk_daily d where d.day >= w.week and d.day < w.week + 7),
      'daily_results', (select count(*) from sk_daily d where d.day >= w.week and d.day < w.week + 7),
      'new_groups', (select count(*) from sk_groups g where g.created_at >= w.week and g.created_at < w.week + 7),
      'group_joins', (select count(*) from sk_group_members m join sk_groups g on g.id = m.group_id
        where m.player_id <> g.owner_id and m.joined_at >= w.week and m.joined_at < w.week + 7),
      'online_rooms', (select count(*) from sk_rooms r where r.created_at >= w.week and r.created_at < w.week + 7),
      'pace_games', (select count(*) from sk_async a where a.created_at >= w.week and a.created_at < w.week + 7),
      'friendships', (select count(*) from sk_friends f where f.created_at >= w.week and f.created_at < w.week + 7) / 2,
      'creations', (select count(*) from sk_creations c where c.created_at >= w.week and c.created_at < w.week + 7),
      'creation_plays', (select count(*) from sk_creation_plays p where p.started_at >= w.week and p.started_at < w.week + 7),
      'creation_likes', (select count(*) from sk_creation_likes l where l.created_at >= w.week and l.created_at < w.week + 7)
    ) order by w.week desc) from w)
  )
$$;;
revoke all on function sk_growth(integer) from public, anon, authenticated;;

-- ========== the admin page: anonymous usage counts, admins and sk_admin_stats (migrations/2026-12-admin.sql) ==========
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
