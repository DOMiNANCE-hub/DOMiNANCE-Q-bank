-- DOMiNANCE accounts: profile, private sync, friends, badges, deletion. For Supabase (Postgres 15 or later), after its own auth schema exists.
-- Every table is in schema dq, which is never exposed to the API and has row security on with no policy. The only way in is the
-- functions below in public. Each finds the student from the signed token, never from an argument. Run once, in order. docs: backend/README.md
begin;
create schema dq;
revoke all on schema dq from public, anon, authenticated;

create sequence dq.clock; -- one count for everything a student's devices still have to hear about
create table dq.settings (k text primary key, v jsonb not null, note text not null);
insert into dq.settings values
  ('xp', '{"match":2,"day":10,"min_questions":5}', 'Academic XP for one verified official-bank match, the most in one Accra day, and the shortest match that counts'),
  ('rating', '{"start":1000,"k":32,"scale":400,"placements":5,"pair_day":3}', 'Elo for ranked duels. pair_day: rated matches between the same two students in a day'),
  ('season', '{"days":28,"move":0.2,"min_games":5,"min_pool":10}', 'League seasons'),
  ('live', '{"count":3,"show":6,"away":15,"void":60,"quick_wait":20}', 'Seconds: countdown, answer shown, time to reconnect, server silence that voids a match, Quick Match fallback'),
  ('secs', '{"recall":15,"concept":25,"clinical":40,"calc":60}', 'Seconds for each kind of question'),
  ('points', '{"right":100,"speed":20,"penalty":-25}', 'Match points'),
  ('honours', '{"comeback":100,"giant":200}', 'Points behind for Comeback, rating gap for Giant Slayer'),
  ('ranked_pool', '{"min":20}', 'Ranked play opens for a level only when this many approved, server-only questions exist');

create table dq.people (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '' check (char_length(name) <= 24),
  username text check (username ~ '^[A-Za-z0-9_]{3,20}$'),
  photo text check (photo is null or (photo ~ '^data:image/(jpeg|webp);base64,[A-Za-z0-9+/=]+$' and octet_length(photo) <= 60000)),
  level text check (level in ('hb1','hb2')),
  hide jsonb not null default '{}', extra jsonb not null default '{}',
  role text not null default 'student' check (role in ('student','organiser','reviewer','admin')),
  xp integer not null default 0, days integer not null default 0,
  made timestamptz not null default now(), seen timestamptz not null default now());
create unique index people_username on dq.people (lower(username));

-- What happened: one row for each event of the study record (pg-core.js). Never changed. gone marks one the student undid.
create table dq.events (
  owner uuid not null references auth.users(id) on delete cascade, id text not null check (char_length(id) between 3 and 300),
  at timestamptz not null, e jsonb not null, gone boolean not null default false, seq bigint not null default nextval('dq.clock'),
  primary key (owner, id), check (octet_length(e::text) <= 1200));
create index events_seq on dq.events (owner, seq);
-- Everything else a student owns, one row for each storage key. A deleted row stays as a marker, so that an old device cannot bring it back.
create table dq.docs (
  owner uuid not null references auth.users(id) on delete cascade, k text not null check (k ~ '^(dq|dom)[.-][A-Za-z0-9_.:~/@-]{1,180}$'),
  v jsonb, rev integer not null default 1, gone boolean not null default false, at timestamptz not null default now(), seq bigint not null default nextval('dq.clock'),
  primary key (owner, k), check (v is null or octet_length(v::text) <= 1500000));
create index docs_seq on dq.docs (owner, seq);

create table dq.links (a uuid not null references dq.people(id) on delete cascade, b uuid not null references dq.people(id) on delete cascade,
  asker uuid not null, s text not null check (s in ('asked','on')), at timestamptz not null default now(), primary key (a, b), check (a < b));
create index links_b on dq.links (b);
create table dq.blocks (by uuid not null references dq.people(id) on delete cascade, who uuid not null references dq.people(id) on delete cascade, at timestamptz not null default now(), primary key (by, who));
create table dq.reports (id bigint generated always as identity primary key, by uuid references dq.people(id) on delete set null, about uuid references dq.people(id) on delete cascade, why text not null default '' check (char_length(why) <= 200), at timestamptz not null default now(), open boolean not null default true);
-- Badges and distinctions. Only the server writes here.
create table dq.grants (owner uuid not null references dq.people(id) on delete cascade, badge text not null, at timestamptz not null default now(), until timestamptz, revoked boolean not null default false, src text, primary key (owner, badge));
create table dq.tries (who uuid not null, what text not null, at timestamptz not null default clock_timestamp());
create index tries_at on dq.tries (who, what, at);

do $$ declare t text; begin for t in select tablename from pg_tables where schemaname = 'dq' loop execute format('alter table dq.%I enable row level security', t); end loop; end $$;
revoke all on all tables in schema dq from public, anon, authenticated;

-- ---------- who is asking ----------
-- The token must belong to a session that still exists, so signing out everywhere takes effect at once and not when the token ends.
create function dq.me() returns uuid language plpgsql stable security definer set search_path = '' as $$
declare u uuid := auth.uid(); s uuid := nullif(auth.jwt() ->> 'session_id', '')::uuid;
begin
  if u is null then raise exception 'Sign in first' using errcode = '28000'; end if;
  if s is null or not exists (select 1 from auth.sessions x where x.id = s and x.user_id = u) then raise exception 'Signed out' using errcode = '28000'; end if;
  return u;
end $$;
create function dq.cfg(p text, f text) returns numeric language sql stable set search_path = '' as $$ select (v ->> f)::numeric from dq.settings where k = p $$;
-- Counts a kind of request and says whether there were too many of them.
create function dq.busy(p_who uuid, p_what text, p_max integer, p_secs integer) returns boolean language plpgsql set search_path = '' as $$
begin
  delete from dq.tries where who = p_who and what = p_what and at < clock_timestamp() - make_interval(secs => p_secs);
  if (select count(*) from dq.tries where who = p_who and what = p_what) >= p_max then return true; end if;
  insert into dq.tries (who, what) values (p_who, p_what); return false;
end $$;
create function dq.blocked(x uuid, y uuid) returns boolean language sql stable set search_path = '' as $$ select exists (select 1 from dq.blocks where (by = x and who = y) or (by = y and who = x)) $$;
create function dq.friends(x uuid, y uuid) returns boolean language sql stable set search_path = '' as $$ select exists (select 1 from dq.links where a = least(x, y) and b = greatest(x, y) and s = 'on') and not dq.blocked(x, y) $$;

create function dq.day_of(at timestamptz, e jsonb) returns integer language sql immutable set search_path = '' as $$ select floor((extract(epoch from at) - coalesce((e ->> 'tz')::integer, 0) * 60) / 86400)::integer $$;
-- ---------- XP, worked out here from the events and never taken from the phone ----------
-- The same rules as apply() in pg-core.js and the table in data/rewards.json. backend/test/xp.test.mjs compares the two on random records.
create function dq.count_xp(p uuid) returns integer language plpgsql stable set search_path = '' as $$
declare r record; total integer := 0; item text; day integer; n integer; run integer; ds integer[]; l integer; paid boolean;
begin
  -- questions one at a time, each in the order it was answered
  for r in select coalesce(nullif(e ->> 'cq', ''), e ->> 'q') as item, dq.day_of(at, e) as d, coalesce((e ->> 'out')::integer, 0) as ok, coalesce((e ->> 'fl')::integer, 0) & 2 as plain
    from dq.events where owner = p and not gone and e ->> 'k' = 'a' order by 1, at, id collate "C" loop
    if item is distinct from r.item then item := r.item; day := null; run := 0; ds := '{}'; l := 0; paid := false; end if;
    if day is distinct from r.d then day := r.d; n := 0; end if; n := n + 1;
    if r.plain = 2 then continue; end if;
    if r.ok = 1 then
      total := total + case n when 1 then 3 when 2 then 1 else 0 end; run := run + 1; if not r.d = any (ds) then ds := (ds || r.d)[greatest(1, cardinality(ds) - 1):]; end if;
      l := case when l = 3 or (run >= 3 and cardinality(ds) >= 3) then 3 else 2 end; if l = 3 and not paid then paid := true; total := total + 5; end if;
    else total := total + case n when 1 then 1 else 0 end; run := 0; ds := '{}'; l := case when l = 3 then 2 else 1 end; end if;
  end loop;
  return total + (with ev as (select id, e, at, dq.day_of(at, e) as d, e ->> 'k' as k, e ->> 'q' as q, e ->> 'ck' as ck, e ->> 'md' as md, coalesce((e ->> 'fl')::integer, 0) as fl from dq.events where owner = p and not gone and e ->> 'k' <> 'a')
    select (select count(distinct (d, q)) / 20 * 15 from ev where k = 'c')
      + (select count(*) * 3 from (select distinct on (q) fl from ev where k = 'c' and fl & 16 = 16 order by q, at, id collate "C") x where fl & 32 = 32)
      + (select coalesce(sum(case when md = 'sum' then 5 else 10 end), 0) from (select distinct md, ck, q, d from ev where k = 'b') x)
      + (select count(distinct (ck, q, d)) * 3 from ev where k = 's') + (select count(distinct (q, d)) * 10 from ev where k = 'g')
      + (select count(distinct q) * 20 from ev where k = 'm' and (e #>> '{x,3}')::numeric >= case when md = 'px' then 10 else 20 end and (e #>> '{x,2}')::numeric >= (e #>> '{x,3}')::numeric * .5)
      + (select count(distinct d) * 10 from ev where k = 'o') + (select count(distinct (q, d)) * 20 from ev where k = 'i')
      + (select coalesce(sum(coalesce((e ->> 'n')::integer, 0)), 0) from ev where k = 'v' and fl & 128 = 128));
end $$;

create function dq.study_level(xp integer) returns integer language plpgsql immutable set search_path = '' as $$ declare l integer := 1; begin while l < 50 and xp >= 100 + 25 * (l - 1) loop xp := xp - (100 + 25 * (l - 1)); l := l + 1; end loop; return l; end $$;

-- What others may see. Nothing is here unless it is named here, and the student's own switches are applied last.
create function dq.card(p uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_strip_nulls(jsonb_build_object('id', id, 'name', coalesce(nullif(name, ''), username), 'username', username, 'photo', photo,
    'level', case when hide ? 'level' then null else dq.study_level(xp) end,
    'badge', case when hide ? 'badge' then null else (select badge from dq.grants g where g.owner = p.id and not revoked and (until is null or until > now()) and badge not like 'arena-%' order by at limit 1) end)) from dq.people p where p.id = $1 $$;

-- ---------- the student's own account ----------
create function public.dq_me() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := dq.me(); p dq.people;
begin
  insert into dq.people (id) values (u) on conflict (id) do update set seen = now() returning * into p;
  return jsonb_build_object('id', u, 'name', p.name, 'username', p.username, 'photo', p.photo, 'level', p.level, 'hide', p.hide, 'role', p.role, 'xp', p.xp, 'made', p.made,
    'fresh', not exists (select 1 from dq.events where owner = u) and not exists (select 1 from dq.docs where owner = u),
    'grants', coalesce((select jsonb_agg(jsonb_build_object('badge', badge, 'at', floor(extract(epoch from at) * 1000), 'until', floor(extract(epoch from until) * 1000), 'revoked', revoked, 'year', extract(year from at), 'sig', 'server')) from dq.grants where owner = u), '[]'));
end $$;

create function public.dq_profile(p jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := dq.me(); n text := btrim(regexp_replace(coalesce(p ->> 'name', ''), '[[:cntrl:]]', '', 'g')); w text := btrim(coalesce(p ->> 'username', ''));
begin
  insert into dq.people (id) values (u) on conflict do nothing;
  if p ? 'name' then if char_length(n) > 24 then return '{"err":"Use 24 characters or fewer for your name"}'; end if; update dq.people set name = n where id = u; end if;
  if p ? 'username' then
    if w !~ '^[A-Za-z0-9_]{3,20}$' then return '{"err":"Use 3 to 20 letters, numbers and underscores"}'; end if;
    if lower(w) ~ '^(admin|administrator|dominance.*|official|support|moderator|agent_?(nox|nova|dmc)|graceled.*|knust|sample_.*)$' then return '{"err":"That username is reserved. Try another"}'; end if;
    if dq.busy(u, 'username', 20, 3600) then return '{"err":"Too many tries. Wait a while"}'; end if;
    begin update dq.people set username = w where id = u; exception when unique_violation then return '{"err":"That username is taken"}'; end;
  end if;
  if p ? 'photo' then begin update dq.people set photo = nullif(p ->> 'photo', '') where id = u; exception when check_violation then return '{"err":"That picture could not be used"}'; end; end if;
  if p ? 'level' and p ->> 'level' in ('hb1','hb2') then update dq.people set level = p ->> 'level' where id = u; end if;
  if p ? 'hide' and jsonb_typeof(p -> 'hide') = 'object' and octet_length((p -> 'hide')::text) < 400 then update dq.people set hide = p -> 'hide' where id = u; end if;
  return public.dq_me();
end $$;

/* One call for everything a device has to say and hear.
   p_events [{ id, ...event }]  added once each; an id that is already there is acknowledged and changes nothing.
   p_drop   [id]                undone on this device. It stays undone on every other.
   p_docs   [{ k, v, base }]    saved only when base is the revision the device last saw; otherwise the newer copy comes back in clash.
                                v left out means deleted. A deletion wins over an older copy, whoever sends it.
   Returns everything of this student after p_since. While more is true, call again with top as p_since and the first p_since as p_docs_since. */
create function public.dq_sync(p_since bigint default 0, p_events jsonb default '[]', p_drop jsonb default '[]', p_docs jsonb default '[]', p_owner uuid default null, p_docs_since bigint default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := dq.me(); d jsonb; row dq.docs; clash jsonb := '[]'; saved jsonb := '[]'; ev jsonb; dc jsonb; top bigint; n integer; more boolean; refused integer := 0;
begin
  if p_owner is distinct from u then raise exception 'Account changed' using errcode = '42501'; end if; -- a delayed request must not follow a change of account
  if jsonb_array_length(p_events) > 1000 or jsonb_array_length(p_docs) > 200 or jsonb_array_length(p_drop) > 1000 then raise exception 'Too much at once' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended(u::text, 9)); insert into dq.people (id) values (u) on conflict do nothing;
  -- A phone may not send Arena results or the VALID mark, nor study from the future or before the pilot.
  insert into dq.events (owner, id, at, e) select u, x ->> 'id', to_timestamp((x ->> 't')::bigint / 1000), jsonb_set(x - 'id' - 't', '{fl}', to_jsonb(coalesce((x ->> 'fl')::integer, 0) & 127))
    from jsonb_array_elements(p_events) x where x ->> 'k' in ('a','c','k','b','s','g','r','m','o','i') and x ->> 'id' = (x ->> 'k') || ':' || coalesce(x ->> 'ses', '') || ':' || case when x ->> 'k' in ('c','r') then coalesce(x ->> 'n', '0') else coalesce(x ->> 'q', '') end
    and (x ->> 't')::bigint between 1735689600000 and extract(epoch from now()) * 1000 + 600000 on conflict (owner, id) do nothing;
  get diagnostics n = row_count;
  with moved as (update dq.events set gone = true, seq = default where owner = u and not gone and id in (select jsonb_array_elements_text(p_drop)) and e ->> 'k' <> 'v' returning 1) select n + count(*) into n from moved;
  for d in select * from jsonb_array_elements(p_docs) loop
    if d ->> 'k' !~ '^(dq|dom)[.-][A-Za-z0-9_.:~/@-]{1,180}$' then refused := refused + 1; continue; end if;
    select * into row from dq.docs where owner = u and k = d ->> 'k';
    if not found then insert into dq.docs (owner, k, v, gone) values (u, d ->> 'k', d -> 'v', not d ? 'v') returning * into row;
    elsif row.gone = not d ? 'v' and row.v is not distinct from d -> 'v' then null; -- the same thing again, for example after a lost answer
    elsif row.rev = coalesce((d ->> 'base')::integer, 0) then update dq.docs set v = d -> 'v', gone = not d ? 'v', rev = rev + 1, at = now(), seq = default where owner = u and k = d ->> 'k' returning * into row;
    else clash := clash || jsonb_build_object('k', row.k, 'v', row.v, 'rev', row.rev, 'gone', row.gone, 'at', floor(extract(epoch from row.at) * 1000)); continue; end if;
    saved := saved || jsonb_build_object('k', row.k, 'rev', row.rev);
  end loop;
  if n > 0 then update dq.people set xp = dq.count_xp(u), days = (select count(distinct at::date) from dq.events where owner = u and not gone) where id = u; end if;
  select max(seq), count(*) = 3000, jsonb_agg(jsonb_build_object('id', id, 't', floor(extract(epoch from at) * 1000), 'gone', gone) || e order by seq) into top, more, ev from (select * from dq.events where owner = u and seq > p_since order by seq limit 3000) s;
  if more then dc := '[]'; -- the rest comes in the next call, saved things last
  else select jsonb_agg(jsonb_build_object('k', k, 'v', v, 'rev', rev, 'gone', gone) order by seq), greatest(top, max(seq)) into dc, top from dq.docs where owner = u and seq > coalesce(p_docs_since, p_since); end if;
  return jsonb_build_object('owner', u, 'clash', clash, 'saved', saved, 'refused', refused, 'events', coalesce(ev, '[]'), 'docs', coalesce(dc, '[]'), 'top', greatest(coalesce(top, 0), p_since), 'more', more, 'xp', (select xp from dq.people where id = u));
end $$;

-- Deleting needs a sign-in from the last ten minutes. Everything private goes with the user row. Finished matches stay for the
-- other players, without the name. Reports about this person go too.
create function public.dq_delete_me(p_confirm text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := dq.me(); last bigint;
begin
  select max((x ->> 'timestamp')::bigint) into last from jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]')) x where x ->> 'method' <> 'token_refresh';
  if last is null or last < extract(epoch from now()) - 600 then return '{"err":"Sign in again first","again":true}'; end if;
  if p_confirm is distinct from 'DELETE' then return '{"err":"Type DELETE to confirm"}'; end if;
  delete from auth.users where id = u; return '{"ok":true}';
end $$;
create function public.dq_export() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := dq.me(); begin if dq.busy(u, 'export', 5, 3600) then return '{"err":"Try again in an hour"}'; end if;
  return jsonb_build_object('profile', (select to_jsonb(p) - 'role' from dq.people p where id = u), 'events', (select jsonb_agg(e || jsonb_build_object('at', at)) from dq.events where owner = u and not gone), 'saved', (select jsonb_object_agg(k, v) from dq.docs where owner = u and not gone)); end $$;

-- ---------- friends ----------
create function dq.people_near(u uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('me', u,
    'people', coalesce((select jsonb_object_agg(x, dq.card(x)) from (select case when a = u then b else a end as x from dq.links where u in (a, b) union select who from dq.blocks where by = u) s where x is not null), '{}'),
    'links', coalesce((select jsonb_object_agg(a || '|' || b, jsonb_build_object('by', asker, 's', s, 'at', floor(extract(epoch from at) * 1000))) from dq.links where u in (a, b) and not dq.blocked(a, b)), '{}'),
    'blocks', coalesce((select jsonb_object_agg(by || '|' || who, floor(extract(epoch from at) * 1000)) from dq.blocks where by = u), '{}')) $$;
create function public.dq_friends(p_op text default 'list', p_who uuid default null, p_text text default '') returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := dq.me(); l dq.links; q text := lower(btrim(ltrim(btrim(coalesce(p_text, '')), '@'))); r text;
begin
  if p_op = 'list' then return dq.people_near(u); end if;
  if p_op = 'search' then -- by username or display name only. Email and class are never searched
    if char_length(q) < 2 then return '{"found":[]}'; end if; if dq.busy(u, 'search', 60, 300) then return '{"err":"Too many searches. Wait a moment"}'; end if;
    return jsonb_build_object('found', coalesce((select jsonb_agg(dq.card(id)) from (select id from dq.people where id <> u and username is not null and (strpos(lower(username), q) > 0 or strpos(lower(name), q) > 0) and not dq.blocked(u, id) order by lower(username) = q desc, username limit 20) s), '[]')); end if;
  if p_op = 'unblock' then delete from dq.blocks where by = u and who = p_who; return jsonb_build_object('ok', 'none', 'state', dq.people_near(u)); end if;
  if p_who = u or not exists (select 1 from dq.people where id = p_who and username is not null) or (dq.blocked(u, p_who) and p_op <> 'block') then return '{"err":"This person could not be found"}'; end if; -- a block is never announced
  select * into l from dq.links where a = least(u, p_who) and b = greatest(u, p_who) for update;
  case p_op
  when 'ask' then
    if (select username from dq.people where id = u) is null then return '{"err":"Choose your username first","need":"name"}'; end if;
    if l.s = 'on' then return '{"err":"You are already friends"}'; elsif l.asker = u then return '{"err":"You already asked"}'; elsif l.a is not null then update dq.links set s = 'on', at = now() where a = l.a and b = l.b; r := 'friend';
    else if dq.busy(u, 'ask', 30, 86400) then return '{"err":"That is enough requests for today"}'; end if; insert into dq.links values (least(u, p_who), greatest(u, p_who), u, 'asked') on conflict do nothing; r := 'sent'; end if;
  when 'accept' then if l.s is distinct from 'asked' or l.asker = u then return '{"err":"This request is no longer there"}'; end if; update dq.links set s = 'on', at = now() where a = l.a and b = l.b; r := 'friend';
  when 'decline' then if l.s is distinct from 'asked' or l.asker = u then return '{"err":"This request is no longer there"}'; end if; delete from dq.links where a = l.a and b = l.b; r := 'none';
  when 'cancel' then if l.s is distinct from 'asked' or l.asker <> u then return '{"err":"This request is no longer there"}'; end if; delete from dq.links where a = l.a and b = l.b; r := 'none';
  when 'remove' then if l.s is distinct from 'on' then return '{"err":"You are not friends"}'; end if; delete from dq.links where a = l.a and b = l.b; r := 'none';
  when 'block' then insert into dq.blocks (by, who) values (u, p_who) on conflict do nothing; delete from dq.links where a = least(u, p_who) and b = greatest(u, p_who); r := 'blocked';
  when 'report' then if exists (select 1 from dq.reports where by = u and about = p_who and open) then return '{"err":"You already reported them"}'; end if; insert into dq.reports (by, about, why) values (u, p_who, left(p_text, 200)); r := 'reported';
  else return '{"err":"Unknown request"}'; end case;
  return jsonb_build_object('ok', r, 'state', dq.people_near(u));
end $$;

revoke all on all functions in schema dq from public, anon, authenticated;
do $$ declare f text; begin for f in select oid::regprocedure::text from pg_proc where pronamespace = 'public'::regnamespace and proname like 'dq\_%' loop execute 'revoke all on function ' || f || ' from public, anon'; execute 'grant execute on function ' || f || ' to authenticated'; end loop; end $$;
commit;
