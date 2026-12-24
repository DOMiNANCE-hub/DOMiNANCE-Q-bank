-- DOMiNANCE Arena. The server holds the questions, the clock, the answers and the scores. A phone may only ask, answer and look.
-- No scheduled job is needed: every request first brings the match up to date (dq.tick), whoever sends it. Run after 0001. docs/arena.md
begin;
create table dq.bank ( -- the questions of official matches, loaded by backend/bank.py. Never readable from outside
  id text primary key, level text not null check (level in ('hb1','hb2')), course text not null, topic text not null, course_title text not null, topic_title text not null,
  kind text not null check (kind in ('recall','concept','clinical','calc')), hard smallint check (hard between 1 and 3), stem text not null, opts jsonb not null, ans text not null, why text not null default '',
  fixed boolean not null default false, open boolean not null default true, ranked boolean not null default false, held boolean not null default false);
comment on column dq.bank.open is 'The question is in the public app files, so its answer can be looked up. Such questions are never used in ranked matches';
comment on column dq.bank.ranked is 'An academic approved it for ranked matches';
create index bank_pick on dq.bank (level, course, topic) where not held;

create table dq.sets (id uuid primary key default gen_random_uuid(), owner uuid not null references dq.people(id) on delete cascade, title text not null check (char_length(title) between 1 and 60), state text not null default 'private' check (state in ('private','sent','approved','rejected')), note text not null default '', at timestamptz not null default now());
create table dq.set_items (set_id uuid not null references dq.sets(id) on delete cascade, n smallint not null, stem text not null check (char_length(stem) between 3 and 1000), opts jsonb not null, ans text not null, why text not null default '' check (char_length(why) <= 1500), kind text not null check (kind in ('recall','concept','clinical','calc')), primary key (set_id, n));

create table dq.fixtures (id uuid primary key default gen_random_uuid(), title text not null check (char_length(title) between 1 and 60), level text not null, conf jsonb not null, starts timestamptz not null, weekly boolean not null default false, maker uuid references dq.people(id) on delete set null, match uuid, state text not null default 'on' check (state in ('on','done','off')));
create table dq.matches (
  id uuid primary key default gen_random_uuid(), mode text not null check (mode in ('quick','friend','room','async','event')), ranked boolean not null default false, level text not null, host uuid references dq.people(id) on delete set null,
  conf jsonb not null, code text, phase text not null default 'lobby' check (phase in ('lobby','count','ask','show','paused','async','done','void')), idx smallint not null default 0, n smallint not null default 0,
  starts timestamptz, ends timestamptz, hold boolean not null default false, locked boolean not null default false, grace timestamptz, rev bigint not null default 1, made timestamptz not null default now(), ended timestamptz, why text, fixture uuid references dq.fixtures(id) on delete set null, custom boolean not null default false, verified boolean not null default false);
create unique index matches_code on dq.matches (code) where phase = 'lobby' and code is not null;
create table dq.items (match uuid not null references dq.matches(id) on delete cascade, n smallint not null, ref text, ck text, topic text, stem text not null, opts jsonb not null, ans text not null, why text not null, kind text not null, secs smallint not null, primary key (match, n));
create table dq.players (match uuid not null references dq.matches(id) on delete cascade, who uuid not null references dq.people(id) on delete cascade, state text not null default 'in' check (state in ('invited','in','left','removed','declined')),
  score integer not null default 0, good smallint not null default 0, done smallint not null default 0, behind integer not null default 0, seen timestamptz not null default now(), at timestamptz not null default now(),
  p_idx smallint not null default 0, p_ends timestamptz, p_done boolean not null default false, place smallint, won boolean, before integer, delta integer, xp smallint not null default 0, primary key (match, who));
create index players_who on dq.players (who, at desc);
create table dq.answers (match uuid not null, n smallint not null, who uuid not null, k text, at timestamptz not null default now(), good boolean not null, pts integer not null, primary key (match, n, who), foreign key (match, who) references dq.players(match, who) on delete cascade);
create table dq.says (match uuid not null references dq.matches(id) on delete cascade, who uuid not null, r smallint not null check (r between 1 and 6), at timestamptz not null default clock_timestamp());
create index says_match on dq.says (match, at desc);
create table dq.queue (who uuid primary key references dq.people(id) on delete cascade, level text not null, course text, topic text, ranked boolean not null, rating integer not null, since timestamptz not null default now(), beat timestamptz not null default now(), match uuid);
create table dq.ratings (who uuid not null references dq.people(id) on delete cascade, level text not null, rating integer not null, played integer not null default 0, won integer not null default 0, run integer not null default 0, primary key (who, level));
create index ratings_top on dq.ratings (level, rating desc);
create table dq.seasons (id integer generated always as identity primary key, starts timestamptz not null, ends timestamptz not null, rolled timestamptz);
create table dq.standings (season integer not null references dq.seasons(id) on delete cascade, who uuid not null references dq.people(id) on delete cascade, level text not null, division smallint check (division between 1 and 6), played integer not null default 0, won integer not null default 0, final integer, medal smallint, moved smallint, primary key (season, who, level));
create table dq.flags (id bigint generated always as identity primary key, match uuid, a uuid, b uuid, why text not null, at timestamptz not null default now());
do $$ declare t text; begin for t in select tablename from pg_tables where schemaname = 'dq' loop execute format('alter table dq.%I enable row level security', t); end loop; end $$;
revoke all on all tables in schema dq from public, anon, authenticated;

create function dq.ms(t timestamptz) returns bigint language sql immutable set search_path = '' as $$ select floor(extract(epoch from t) * 1000)::bigint $$;
create function dq.named(u uuid) returns boolean language sql stable set search_path = '' as $$ select exists (select 1 from dq.people where id = u and username is not null) $$;
create function dq.ranked_open(p_level text) returns boolean language sql stable set search_path = '' as $$ select count(*) >= dq.cfg('ranked_pool', 'min') from dq.bank where level = p_level and ranked and not open and not held $$;

-- ---------- choosing the questions: copied into the match, so that nothing changes under the players ----------
create function dq.deal(p uuid) returns integer language plpgsql set search_path = '' as $$
declare m dq.matches; r record; i integer := 0; o jsonb; a text; want integer; secs integer;
begin
  select * into m from dq.matches where id = p; want := (m.conf ->> 'n')::integer; delete from dq.items where match = p;
  for r in select * from (
      select b.id as ref, b.level, b.course, b.topic, b.stem, b.opts, b.ans, b.why, b.kind, b.fixed from dq.bank b where not m.custom and b.level = m.level and not b.held and (m.conf ->> 'course' is null or b.course = m.conf ->> 'course')
        and (coalesce(jsonb_array_length(m.conf -> 'topics'), 0) = 0 or m.conf -> 'topics' ? b.topic) and (m.conf ->> 'hard' is null or b.hard = (m.conf ->> 'hard')::integer) and (not m.ranked or (b.ranked and not b.open))
      union all select null, m.level, null, null, s.stem, s.opts, s.ans, s.why, s.kind, true from dq.set_items s where m.custom and s.set_id = (m.conf ->> 'set')::uuid) x order by random() limit want loop
    i := i + 1; select jsonb_agg(jsonb_build_object('k', chr(64 + n::integer), 't', t) order by n), max(case when k = r.ans then chr(64 + n::integer) end) into o, a
      from (select x ->> 't' as t, x ->> 'k' as k, row_number() over (order by case when r.fixed then ord::double precision else random() end) as n from jsonb_array_elements(r.opts) with ordinality e(x, ord)) z;
    secs := coalesce((m.conf ->> 'secs')::integer, dq.cfg('secs', r.kind)::integer);
    insert into dq.items values (p, i, r.ref, r.course, r.topic, r.stem, o, a, r.why, r.kind, secs);
  end loop;
  update dq.matches set n = i where id = p; return i;
end $$;

-- ---------- seasons ----------
create function dq.season() returns integer language plpgsql set search_path = '' as $$
declare s dq.seasons; nxt integer; r record; days interval := make_interval(days => dq.cfg('season', 'days')::integer);
begin
  select * into s from dq.seasons order by id desc limit 1; if s.id is not null and s.ends > now() then return s.id; end if;
  perform pg_advisory_xact_lock(779); select * into s from dq.seasons order by id desc limit 1 for update; if s.id is not null and s.ends > now() then return s.id; end if;
  if s.id is null then insert into dq.seasons (starts, ends) values (date_trunc('day', now()), date_trunc('day', now()) + days) returning id into nxt; return nxt; end if;
  -- once for each season: the best move up, the weakest move down, one step. Small divisions, short seasons and ties at the line do not move
  update dq.standings t set final = r2.rating from dq.ratings r2 where t.season = s.id and r2.who = t.who and r2.level = t.level;
  with e as (select t.who, t.level, t.division, t.final, count(*) over w as size, rank() over (partition by t.level, t.division order by t.final desc) as top, rank() over (partition by t.level, t.division order by t.final) as low,
      count(*) over (partition by t.level, t.division, t.final) as same, floor(count(*) over w * dq.cfg('season', 'move')) as cut from dq.standings t where t.season = s.id and t.division is not null and t.played >= dq.cfg('season', 'min_games') window w as (partition by t.level, t.division))
  update dq.standings t set moved = case when e.size < dq.cfg('season', 'min_pool') then 0 when e.top + e.same - 1 <= e.cut and t.division > 1 then -1 when e.low + e.same - 1 <= e.cut and t.division < 6 then 1 else 0 end, medal = case when e.top <= 3 and e.size >= dq.cfg('season', 'min_pool') then e.top end
    from e where t.season = s.id and t.who = e.who and t.level = e.level;
  insert into dq.seasons (starts, ends) values (s.ends + days * floor(extract(epoch from now() - s.ends) / extract(epoch from days)), s.ends + days * (floor(extract(epoch from now() - s.ends) / extract(epoch from days)) + 1)) returning id into nxt;
  insert into dq.standings (season, who, level, division) select nxt, who, level, division + coalesce(moved, 0) from dq.standings where season = s.id and division is not null;
  insert into dq.grants (owner, badge, src) select who, 'arena-summit', s.id::text from dq.standings where season = nxt and division = 1 on conflict do nothing;
  update dq.seasons set rolled = now() where id = s.id; return nxt;
end $$;
create function dq.first_division(r integer) returns integer language sql immutable set search_path = '' as $$ select case when r >= 1080 then 2 when r >= 1040 then 3 when r >= 1000 then 4 when r >= 960 then 5 else 6 end $$;

-- ---------- the end of a match, once ----------
create function dq.settle(p uuid, p_walk boolean) returns void language plpgsql set search_path = '' as $$
declare m dq.matches; r record; a dq.players; b dq.players; ra dq.ratings; rb dq.ratings; ea numeric; sa numeric; d integer; k numeric := dq.cfg('rating', 'k'); half integer; day integer := floor(extract(epoch from now()) / 86400); have integer; give integer; s integer; high integer; many integer; closed integer;
begin
  select * into m from dq.matches where id = p for update; if m.phase in ('done','void') then return; end if; closed := case when m.mode = 'async' then m.n else m.idx end;
  update dq.matches set phase = 'done', ended = now(), ends = null, rev = rev + 1 where id = p;
  -- whoever left or stayed away from a duel that ended for that reason stands last, whatever the score
  update dq.players x set place = z.place from (select who, rank() over (order by case when p_walk and (state <> 'in' or seen < now() - make_interval(secs => dq.cfg('live', 'away')::integer)) then 1 else 0 end, score desc) as place from dq.players where match = p and state in ('in','left')) z where x.match = p and x.who = z.who;
  select count(*), max(score) into many, high from dq.players where match = p and state in ('in','left');
  update dq.players set won = place = 1 and many > 1 and (select count(*) from dq.players where match = p and place = 1) < many and (p_walk or score > 0) where match = p and place is not null;
  half := ceil(m.n / 2.0);
  if m.custom or many < 2 or m.n < dq.cfg('xp', 'min_questions') then return; end if;
  update dq.matches set verified = true where id = p;
  -- academic XP: small, capped by the Accra day (which is UTC), only for those who really took part
  if closed >= dq.cfg('xp', 'min_questions') then for r in select x.* from dq.players x where match = p and state = 'in' and (select count(*) from dq.answers w where w.match = p and w.who = x.who and w.k is not null) >= half order by who loop
    perform pg_advisory_xact_lock(hashtextextended(r.who::text, 9)); select coalesce(sum((e ->> 'n')::integer), 0) into have from dq.events where owner = r.who and e ->> 'k' = 'v' and floor(extract(epoch from at) / 86400) = day;
    give := greatest(0, least(dq.cfg('xp', 'match')::integer, dq.cfg('xp', 'day')::integer - have));
    insert into dq.events (owner, id, at, e) values (r.who, 'v:' || p || ':', date_trunc('second', now()), jsonb_build_object('k', 'v', 'ses', p, 'md', case when m.ranked then 'ranked' else 'casual' end, 'out', case when r.won then 1 else 0 end, 'fl', 128, 'n', give)) on conflict do nothing;
    if found then update dq.players set xp = give where match = p and who = r.who; update dq.people set xp = xp + give where id = r.who; end if;
  end loop; end if;
  if not m.ranked or many <> 2 then return; end if;
  s := dq.season(); select * into a from dq.players where match = p order by who limit 1; select * into b from dq.players where match = p order by who desc limit 1;
  select count(*) into have from dq.matches q where q.ranked and q.verified and q.ended > now() - interval '1 day' and q.id <> p and exists (select 1 from dq.players where match = q.id and who = a.who) and exists (select 1 from dq.players where match = q.id and who = b.who);
  if have >= dq.cfg('rating', 'pair_day') then insert into dq.flags (match, a, b, why) values (p, a.who, b.who, 'more than the daily number of rated matches between two students'); return; end if;
  insert into dq.ratings (who, level, rating) select x, m.level, dq.cfg('rating', 'start') from unnest(array[a.who, b.who]) x on conflict do nothing;
  select * into ra from dq.ratings where who = a.who and level = m.level for update; select * into rb from dq.ratings where who = b.who and level = m.level for update;
  sa := case when a.won then 1 when b.won then 0 else .5 end; ea := 1 / (1 + power(10::numeric, (rb.rating - ra.rating) / dq.cfg('rating', 'scale'))); d := round(k * (sa - ea));
  for r in select * from (values (a.who, ra.rating, rb.rating, d, a.won, ra.run, a.good, a.behind), (b.who, rb.rating, ra.rating, -d, b.won, rb.run, b.good, b.behind)) x(who, mine, other, dl, won, run, good, behind) loop
    update dq.ratings set rating = greatest(100, rating + r.dl), played = played + 1, won = ratings.won + r.won::integer, run = case when r.won then ratings.run + 1 else 0 end where who = r.who and level = m.level;
    update dq.players set before = r.mine, delta = r.dl where match = p and who = r.who;
    insert into dq.standings (season, who, level, played, won) values (s, r.who, m.level, 1, r.won::integer) on conflict (season, who, level) do update set played = standings.played + 1, won = standings.won + excluded.won;
    update dq.standings t set division = dq.first_division(q.rating) from dq.ratings q where t.season = s and t.who = r.who and t.level = m.level and t.division is null and q.who = r.who and q.level = m.level and q.played >= dq.cfg('rating', 'placements');
    if r.good = m.n then insert into dq.grants (owner, badge, src) values (r.who, 'arena-flawless', p) on conflict do nothing; end if;
    if r.won then
      if r.behind >= dq.cfg('honours', 'comeback') and not p_walk then insert into dq.grants (owner, badge, src) values (r.who, 'arena-comeback', p) on conflict do nothing; end if;
      if r.other - r.mine >= dq.cfg('honours', 'giant') and not p_walk then insert into dq.grants (owner, badge, src) values (r.who, 'arena-giant', p) on conflict do nothing; end if;
      if r.run + 1 >= 5 then insert into dq.grants (owner, badge, src) values (r.who, 'arena-unstoppable', p) on conflict do nothing; end if;
      if r.run + 1 >= 10 then insert into dq.grants (owner, badge, src) values (r.who, 'arena-untouchable', p) on conflict do nothing; end if;
    end if;
  end loop;
end $$;
create function dq.void(p uuid, p_why text) returns void language sql set search_path = '' as $$ update dq.matches set phase = 'void', ended = now(), ends = null, why = p_why, rev = rev + 1 where id = p and phase not in ('done','void') $$;
create function dq.begin_match(p uuid) returns boolean language plpgsql set search_path = '' as $$
begin
  if dq.deal(p) < 1 then perform dq.void(p, 'No questions fit these choices'); return false; end if;
  update dq.matches set phase = 'count', idx = 0, starts = now(), ends = now() + make_interval(secs => dq.cfg('live', 'count')::integer), code = null, rev = rev + 1 where id = p;
  delete from dq.players where match = p and state = 'invited' and exists (select 1 from dq.matches where id = p and mode <> 'room'); return true;
end $$;

-- ---------- time ----------
-- Brings a match up to now, holding its row so that two requests cannot both move it.
create function dq.tick(p uuid) returns dq.matches language plpgsql set search_path = '' as $$
declare m dq.matches; away interval := make_interval(secs => dq.cfg('live', 'away')::integer); show interval := make_interval(secs => dq.cfg('live', 'show')::integer); last timestamptz; here integer; total integer; said integer; base timestamptz; f dq.fixtures; r record;
begin
  select * into m from dq.matches where id = p for update; if not found or m.phase in ('done','void') then return m; end if;
  if m.phase = 'lobby' then
    if m.fixture is not null then select * into f from dq.fixtures where id = m.fixture; if now() >= f.starts then if (select count(*) from dq.players where match = p and state = 'in' and seen > now() - interval '60 seconds') >= 2 then perform dq.begin_match(p); elsif now() > f.starts + interval '15 minutes' then perform dq.void(p, 'Not enough players came'); end if; end if;
    elsif m.ends < now() then perform dq.void(p, 'The invitation ran out'); end if;
    select * into m from dq.matches where id = p; return m;
  end if;
  if m.phase = 'async' then
    for r in select x.who, x.p_idx, x.p_ends from dq.players x where match = p and p_idx > 0 and not p_done and p_ends < now() for update loop
      while r.p_ends < now() and r.p_idx <= m.n loop r.p_idx := r.p_idx + 1; r.p_ends := r.p_ends + make_interval(secs => coalesce((select secs from dq.items where match = p and n = r.p_idx), 0)); end loop;
      update dq.players set p_idx = least(r.p_idx, m.n), p_ends = r.p_ends, p_done = r.p_idx > m.n where match = p and who = r.who; update dq.matches set rev = rev + 1 where id = p;
    end loop;
    if (select bool_and(p_done) from dq.players where match = p and state = 'in') and (select count(*) from dq.players where match = p and state = 'in') >= 2 then perform dq.settle(p, false); elsif m.ends < now() then perform dq.void(p, 'Not everyone played within 24 hours'); end if;
    select * into m from dq.matches where id = p; return m;
  end if;
  select max(seen), count(*) filter (where state = 'in' and seen > now() - away), count(*) filter (where state in ('in','left')) into last, here, total from dq.players where match = p;
  if last < now() - make_interval(secs => dq.cfg('live', 'void')::integer) then perform dq.void(p, 'The connection to the server was lost. Nobody’s rating changed'); select * into m from dq.matches where id = p; return m; end if;
  if here = 0 then update dq.matches set grace = now() + away where id = p; end if; -- nobody was heard for a while: our fault until shown otherwise
  if here = 1 and total = 2 and m.mode in ('quick','friend') and coalesce(m.grace, '-infinity') < now() and (m.phase <> 'count' or m.starts < now() - away) then perform dq.settle(p, true); select * into m from dq.matches where id = p; return m; end if;
  loop
    if m.phase = 'count' and now() >= m.ends then base := m.ends; m.phase := 'ask'; m.idx := 1; m.ends := base + make_interval(secs => (select secs from dq.items where match = p and n = 1));
    elsif m.phase = 'ask' then
      select count(*) into said from dq.answers w join dq.players x on x.match = w.match and x.who = w.who where w.match = p and w.n = m.idx and x.state = 'in' and x.seen > now() - away;
      if now() < m.ends and (here = 0 or said < here) then exit; end if; base := least(now(), m.ends);
      update dq.players x set behind = greatest(behind, (select max(score) from dq.players where match = p and state in ('in','left')) - score) where match = p; m.phase := 'show'; m.ends := base + show;
    elsif m.phase = 'show' and now() >= m.ends then
      if m.idx >= m.n then update dq.matches set idx = m.idx where id = p; perform dq.settle(p, false); select * into m from dq.matches where id = p; return m; end if;
      if m.hold then m.phase := 'paused'; m.ends := null; else base := m.ends; m.phase := 'ask'; m.idx := m.idx + 1; m.ends := base + make_interval(secs => (select secs from dq.items where match = p and n = m.idx)); end if;
    else exit; end if;
    update dq.matches set phase = m.phase, idx = m.idx, ends = m.ends, rev = rev + 1 where id = p;
  end loop;
  select * into m from dq.matches where id = p; return m;
end $$;

-- ---------- what one player may see now ----------
create function dq.view(p uuid, u uuid) returns jsonb language plpgsql stable set search_path = '' as $$
declare m dq.matches; me dq.players; q dq.items; o jsonb; i integer; n_in integer; big boolean; over boolean;
begin
  select * into m from dq.matches where id = p; select * into me from dq.players where match = p and who = u; over := m.phase in ('done','void'); i := case when m.mode = 'async' then me.p_idx else m.idx end;
  select count(*) into n_in from dq.players where match = p and state in ('in','left'); big := n_in > 2;
  o := jsonb_build_object('id', m.id, 'mode', m.mode, 'ranked', m.ranked, 'level', m.level, 'phase', m.phase, 'rev', m.rev, 'idx', i, 'n', case when m.n > 0 then m.n else (m.conf ->> 'n')::integer end, 'now', dq.ms(clock_timestamp()), 'ends', dq.ms(m.ends), 'hold', m.hold, 'locked', m.locked, 'host', m.host, 'me', u, 'state', me.state, 'custom', m.custom, 'why', m.why, 'made', dq.ms(m.made), 'verified', m.verified,
    'conf', m.conf - 'set', 'count', n_in, 'title', coalesce((select title from dq.fixtures where id = m.fixture), m.conf ->> 'title'), 'code', case when m.phase = 'lobby' and m.mode = 'room' then m.code end, 'starts', (select dq.ms(starts) from dq.fixtures where id = m.fixture),
    'secs', (select v from dq.settings where k = 'secs'), 'points', (select v from dq.settings where k = 'points'));
  if m.mode = 'async' and not over then
    o := o || jsonb_build_object('mine', jsonb_build_object('idx', me.p_idx, 'done', me.p_done), 'ends', dq.ms(me.p_ends), 'until', dq.ms(m.ends), 'phase', case when me.p_idx = 0 then 'ready' when me.p_done then 'waiting' else 'ask' end);
  end if;
  -- people: everyone in a lobby or small match; in a larger one the first ten, me and the places around me, every five questions and at the end
  o := o || jsonb_build_object('players', coalesce((select jsonb_agg(dq.card(x.who) - 'badge' || jsonb_strip_nulls(jsonb_build_object('state', x.state, 'here', x.seen > now() - interval '15 seconds',
      'score', case when m.mode = 'async' and not over then null when big and not over and x.who <> u and not (m.phase in ('show','paused') and m.idx % 5 = 0) then null when m.phase = 'ask' then x.score - coalesce((select pts from dq.answers where match = p and n = m.idx and who = x.who), 0) else x.score end,
      'place', case when over then x.place end, 'good', case when over then x.good end, 'won', case when over then x.won end, 'played', case when m.mode = 'async' then x.p_done end)) order by case when over then x.place end nulls last, x.at)
      from (select z.*, rank() over (order by z.score desc) as r from dq.players z where z.match = p and z.state in ('in','left','invited')) x where not big or m.phase = 'lobby' or x.r <= 10 or x.who = u), '[]'));
  if big and m.phase in ('show','paused') then o := o || jsonb_build_object('rank', (select 1 + count(*) from dq.players where match = p and state in ('in','left') and score > me.score)); end if;
  if (m.phase in ('ask','show','paused') or (m.mode = 'async' and not over and me.p_idx > 0 and not me.p_done)) and me.state = 'in' then
    select * into q from dq.items where match = p and n = i;
    o := o || jsonb_build_object('q', jsonb_build_object('n', i, 'stem', q.stem, 'opts', q.opts, 'kind', q.kind, 'secs', q.secs), 'said', (select count(*) from dq.answers where match = p and n = i and m.mode <> 'async'), 'mine_k', (select jsonb_build_object('k', k) from dq.answers where match = p and n = i and who = u));
    if m.phase in ('show','paused') then o := o || jsonb_build_object('key', q.ans, 'expl', q.why, 'got', (select jsonb_build_object('pts', pts, 'good', good) from dq.answers where match = p and n = i and who = u)); end if;
  end if;
  if m.phase in ('lobby','show','paused','done') then o := o || jsonb_build_object('says', coalesce((select jsonb_agg(jsonb_build_object('who', who, 'r', r, 'at', dq.ms(at)) order by at) from (select * from dq.says where match = p order by at desc limit 8) s where at > now() - interval '20 seconds'), '[]')); end if;
  if over then o := o || jsonb_build_object('result', jsonb_build_object('score', me.score, 'good', me.good, 'place', me.place, 'won', me.won, 'before', me.before, 'delta', me.delta, 'xp', me.xp, 'placing', (select played < dq.cfg('rating', 'placements') from dq.ratings where who = u and level = m.level), 'honours', coalesce((select jsonb_agg(badge) from dq.grants where owner = u and src = p::text), '[]'),
    'best', m.phase = 'done' and me.score > 0 and me.score >= coalesce((select max(y.score) from dq.players y join dq.matches z on z.id = y.match where y.who = u and z.phase = 'done' and z.n = m.n and z.id <> p), 0)),
    'again', (select id from dq.matches where conf ->> 'after' = p::text and phase = 'lobby' order by made desc limit 1)); end if;
  return o;
end $$;

-- A match as one line in a list.
create function dq.line(p uuid, u uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', m.id, 'mode', m.mode, 'ranked', m.ranked, 'phase', m.phase, 'n', (m.conf ->> 'n')::integer, 'at', dq.ms(coalesce(m.ended, m.made)), 'ends', dq.ms(m.ends), 'from', dq.card(m.host) - 'badge', 'state', x.state, 'won', x.won, 'place', x.place, 'score', x.score, 'delta', x.delta, 'played', x.p_done, 'custom', m.custom, 'title', m.conf ->> 'title',
    'against', (select coalesce(nullif(q.name, ''), q.username) from dq.players y join dq.people q on q.id = y.who where y.match = m.id and y.who <> u and y.state in ('in','left','invited') order by y.at limit 1), 'count', (select count(*) from dq.players y where y.match = m.id and y.state in ('in','left')))
  from dq.matches m join dq.players x on x.match = m.id and x.who = u where m.id = p $$;

-- ---------- the landing page ----------
create function public.dq_arena(p_level text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := dq.me(); s integer; r dq.ratings; x record; act uuid; f dq.fixtures;
begin
  if p_level not in ('hb1','hb2') then return '{"err":"Choose your class first"}'; end if; s := dq.season();
  for x in select m.id from dq.matches m join dq.players y on y.match = m.id and y.who = u where m.phase not in ('done','void') and (m.ends < now() or m.phase = 'async') limit 20 loop perform dq.tick(x.id); end loop;
  for f in select * from dq.fixtures where state = 'on' and starts < now() - interval '2 hours' for update skip locked loop update dq.fixtures set state = 'done' where id = f.id; if f.weekly then insert into dq.fixtures (title, level, conf, starts, weekly, maker) values (f.title, f.level, f.conf, f.starts + interval '7 days' * ceil(extract(epoch from now() - f.starts) / 604800), true, f.maker); end if; end loop;
  select m.id into act from dq.matches m join dq.players y on y.match = m.id and y.who = u and y.state = 'in' where m.phase in ('count','ask','show','paused') or (m.phase = 'lobby' and m.mode in ('room','friend') and m.ends > now()) order by m.made desc limit 1;
  select * into r from dq.ratings where who = u and level = p_level;
  return jsonb_build_object('named', dq.named(u), 'me', dq.card(u), 'active', act, 'rating', case when r.who is not null then jsonb_build_object('rating', case when r.played >= dq.cfg('rating', 'placements') then r.rating end, 'played', r.played, 'won', r.won, 'run', r.run, 'left', greatest(0, dq.cfg('rating', 'placements') - r.played)) end,
    'division', (select division from dq.standings where season = s and who = u and level = p_level), 'season', (select jsonb_build_object('id', id, 'ends', dq.ms(ends)) from dq.seasons where id = s), 'last', (select jsonb_build_object('moved', moved, 'medal', medal, 'division', division) from dq.standings where who = u and level = p_level and season = s - 1),
    'ranked', dq.ranked_open(p_level), 'nox', (select jsonb_build_object('m', count(*), 'w', count(*) filter (where e ->> 'out' = '1')) from dq.events where owner = u and e ->> 'k' = 'v'),
    'pool', coalesce((select jsonb_agg(c) from (select jsonb_build_object('course', course, 'title', max(course_title), 'n', count(*), 'hard', bool_or(hard is not null), 'topics', (select jsonb_agg(jsonb_build_object('id', topic, 'title', tt, 'n', n) order by tt) from (select topic, max(topic_title) as tt, count(*) as n from dq.bank b2 where b2.level = p_level and b2.course = b.course and not held group by topic) z)) as c from dq.bank b where level = p_level and not held group by course order by course) q), '[]'),
    'board', dq.board(p_level, u, 5), 'invites', coalesce((select jsonb_agg(dq.line(m.id, u) order by m.made desc) from dq.matches m join dq.players y on y.match = m.id and y.who = u where (y.state = 'invited' and m.phase in ('lobby','async')) or (m.mode = 'async' and m.phase = 'async' and y.state = 'in')), '[]'),
    'events', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'title', title, 'starts', dq.ms(starts), 'n', (conf ->> 'n')::integer, 'weekly', weekly) order by starts) from (select * from dq.fixtures where state = 'on' and level = p_level and starts > now() - interval '15 minutes' order by starts limit 5) e), '[]'),
    'recent', coalesce((select jsonb_agg(dq.line(id, u) order by ended desc) from (select m.id, m.ended from dq.matches m join dq.players y on y.match = m.id and y.who = u where m.phase = 'done' and y.place is not null order by m.ended desc limit 10) z), '[]'),
    'honours', coalesce((select jsonb_agg(jsonb_build_object('id', badge, 'at', dq.ms(at))) from dq.grants where owner = u and badge like 'arena-%'), '[]'), 'role', (select role from dq.people where id = u), 'now', dq.ms(now()));
end $$;
-- Elite 10: the ten highest ratings of one class, after placements.
create function dq.board(p_level text, u uuid, p_n integer) returns jsonb language sql stable set search_path = '' as $$
  with r as (select who, rating, rank() over (order by rating desc) as place from dq.ratings where level = p_level and played >= dq.cfg('rating', 'placements'))
  select jsonb_build_object('top', coalesce((select jsonb_agg(dq.card(who) - 'photo' || jsonb_build_object('rating', rating, 'place', place, 'elite', place <= 10, 'division', (select division from dq.standings s where s.who = t.who and s.level = p_level order by season desc limit 1)) order by place) from (select * from r where not dq.blocked(who, u) order by place limit p_n) t), '[]'), 'mine', (select place from r where who = u), 'size', (select count(*) from r)) $$;
create function public.dq_board(p_level text, p_division integer default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := dq.me(); s integer := dq.season();
begin
  if p_division is null then return dq.board(p_level, u, 50); end if;
  return jsonb_build_object('top', coalesce((select jsonb_agg(dq.card(who) - 'photo' || jsonb_build_object('rating', rating, 'played', played, 'place', place) order by place) from (select t.who, r.rating, t.played, rank() over (order by r.rating desc) as place from dq.standings t join dq.ratings r on r.who = t.who and r.level = t.level where t.season = s and t.level = p_level and t.division = p_division order by r.rating desc limit 50) z where not dq.blocked(who, u)), '[]'));
end $$;

-- ---------- Quick Match ----------
create function public.dq_quick(p_op text, p_level text default null, p_course text default null, p_topic text default null, p_ranked boolean default false) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := dq.me(); me dq.queue; o dq.queue; id uuid; waited integer;
begin
  if p_op = 'leave' then delete from dq.queue where who = u and match is null; return '{"ok":true}'; end if;
  if not dq.named(u) then return '{"err":"Choose your username first","need":"name"}'; end if;
  perform pg_advisory_xact_lock(778);
  if p_op = 'join' then
    if p_level not in ('hb1','hb2') then return '{"err":"Choose your class first"}'; end if; if dq.busy(u, 'quick', 30, 600) then return '{"err":"Too many searches. Wait a moment"}'; end if;
    if p_ranked and not dq.ranked_open(p_level) then return '{"err":"Ranked play opens when enough approved questions are ready"}'; end if;
    if (select count(*) from dq.bank where level = p_level and not held and (p_course is null or course = p_course) and (p_topic is null or topic = p_topic) and (not p_ranked or (ranked and not open))) < 10 then return '{"err":"There are too few questions for this choice. Pick a wider one"}'; end if;
    insert into dq.queue (who, level, course, topic, ranked, rating) values (u, p_level, p_course, p_topic, p_ranked, coalesce((select rating from dq.ratings where who = u and level = p_level), dq.cfg('rating', 'start'))) on conflict (who) do update set level = excluded.level, course = excluded.course, topic = excluded.topic, ranked = excluded.ranked, rating = excluded.rating, since = now(), beat = now(), match = null;
  end if;
  update dq.queue set beat = now() where who = u returning * into me; if not found then return '{"gone":true}'; end if;
  if me.match is not null then delete from dq.queue where who = u; return jsonb_build_object('match', me.match); end if;
  waited := extract(epoch from now() - me.since);
  select * into o from dq.queue q where q.who <> u and q.match is null and q.beat > now() - interval '6 seconds' and q.level = me.level and q.ranked = me.ranked and q.course is not distinct from me.course and q.topic is not distinct from me.topic and not dq.blocked(u, q.who)
    and abs(q.rating - me.rating) <= 100 + 15 * greatest(waited, extract(epoch from now() - q.since))
    and (greatest(waited, extract(epoch from now() - q.since)) > 10 or not exists (select 1 from dq.players a join dq.players b on b.match = a.match and b.who = q.who where a.who = u and a.at > now() - interval '3 hours')) order by abs(q.rating - me.rating), q.since limit 1;
  if o.who is null then return jsonb_build_object('waited', waited, 'offer', waited >= dq.cfg('live', 'quick_wait'), 'searching', (select count(*) from dq.queue where level = me.level and beat > now() - interval '6 seconds')); end if;
  insert into dq.matches (mode, ranked, level, conf) values ('quick', me.ranked, me.level, jsonb_build_object('course', me.course, 'topics', case when me.topic is null then '[]'::jsonb else jsonb_build_array(me.topic) end, 'n', 10, 'penalty', me.ranked)) returning matches.id into id;
  insert into dq.players (match, who, seen) values (id, u, now()), (id, o.who, now()); if not dq.begin_match(id) then return '{"err":"There are too few questions for this choice. Pick a wider one"}'; end if;
  update dq.matches set ends = ends + interval '2 seconds' where matches.id = id; -- the other phone hears of it at its next question to us
  update dq.queue set match = id where who = o.who; delete from dq.queue where who = u; return jsonb_build_object('match', id);
end $$;

-- ---------- everything inside a match ----------
create function dq.conf(u uuid, p jsonb) returns jsonb language plpgsql stable set search_path = '' as $$
declare n integer := coalesce((p ->> 'n')::integer, 10); t jsonb := coalesce(p -> 'topics', '[]'); c jsonb; have integer;
begin
  if n < 5 or n > 50 then return '{"err":"Choose 5 to 50 questions"}'; end if; if jsonb_typeof(t) <> 'array' or jsonb_array_length(t) > 40 then return '{"err":"Choose fewer topics"}'; end if;
  c := jsonb_build_object('n', n, 'course', p ->> 'course', 'topics', t, 'penalty', coalesce((p ->> 'penalty')::boolean, false), 'title', left(coalesce(p ->> 'title', ''), 60)); if p ->> 'secs' is not null then if (p ->> 'secs')::integer not between 10 and 180 then return '{"err":"Choose 10 to 180 seconds"}'; end if; c := c || jsonb_build_object('secs', (p ->> 'secs')::integer); end if; if p ->> 'hard' in ('1','2','3') then c := c || jsonb_build_object('hard', (p ->> 'hard')::integer); end if;
  if p ->> 'set' is not null then select count(*) into have from dq.sets s join dq.set_items i on i.set_id = s.id where s.id = (p ->> 'set')::uuid and s.owner = u; if have = 0 then return '{"err":"That question set could not be found"}'; end if; c := c || jsonb_build_object('set', p ->> 'set', 'n', least(n, have));
  else select count(*) into have from dq.bank where level = p ->> 'level' and not held and (p ->> 'course' is null or course = p ->> 'course') and (jsonb_array_length(t) = 0 or t ? topic) and (p ->> 'hard' is null or hard = (p ->> 'hard')::integer); if have < n then return jsonb_build_object('err', case when have < 5 then 'There are too few questions for this choice. Pick a wider one' else 'There are only ' || have || ' questions for this choice' end); end if; end if;
  return c;
end $$;

create function public.dq_match(p_op text, p_id uuid default null, p jsonb default '{}') returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := dq.me(); m dq.matches; me dq.players; q dq.items; c jsonb; w uuid; id uuid; code text; pts integer; ok boolean; left_ numeric; mode text; f dq.fixtures; i integer;
begin
  -- the cheap answer to "anything new?": nothing is locked or written
  if p_op = 'state' and p ? 'rev' then select * into m from dq.matches where matches.id = p_id; select * into me from dq.players where match = p_id and who = u;
    if me.who is not null and me.state = 'in' and m.rev = (p ->> 'rev')::bigint and (m.ends is null or m.ends > now()) and me.seen > now() - interval '4 seconds' and m.phase not in ('done','void','lobby') then return jsonb_build_object('rev', m.rev, 'now', dq.ms(clock_timestamp()), 'said', (select count(*) from dq.answers where match = p_id and n = m.idx and m.phase = 'ask')); end if; end if;
  if p_op in ('new','join','enter') and not dq.named(u) then return '{"err":"Choose your username first","need":"name"}'; end if;

  if p_op = 'new' then -- { mode: room | friend | async, level, n, course, topics, hard, secs, penalty, set, who: [friends], after }
    mode := p ->> 'mode'; if mode not in ('room','friend','async') or p ->> 'level' not in ('hb1','hb2') then return '{"err":"Choose your class first"}'; end if; if dq.busy(u, 'new', 30, 3600) then return '{"err":"You have opened many matches. Wait a while"}'; end if;
    c := dq.conf(u, p); if c ? 'err' then return c; end if; if mode <> 'room' and coalesce(jsonb_array_length(p -> 'who'), 0) <> 1 then return '{"err":"Choose a friend to challenge"}'; end if;
    for w in select x::uuid from jsonb_array_elements_text(coalesce(p -> 'who', '[]')) x loop if not dq.friends(u, w) and p ->> 'after' is null then return '{"err":"You can challenge friends only"}'; end if; end loop;
    if mode = 'async' and exists (select 1 from dq.matches z join dq.players a on a.match = z.id and a.who = u join dq.players b on b.match = z.id and b.who = (p -> 'who' ->> 0)::uuid where z.mode = 'async' and z.phase = 'async' and z.ends > now()) then return '{"err":"You already have an open challenge with them"}'; end if;
    if mode <> 'async' then update dq.matches z set phase = 'void', why = 'The host opened another match', ended = now(), rev = rev + 1 where z.host = u and z.phase = 'lobby' and z.fixture is null; end if;
    if mode = 'room' then for i in 1..20 loop code := lpad(floor(random() * 1000000)::integer::text, 6, '0'); exit when not exists (select 1 from dq.matches z where z.code = dq_match.code and z.phase = 'lobby'); end loop; end if;
    insert into dq.matches (mode, level, host, conf, code, ends, custom) values (mode, p ->> 'level', u, c || case when p ->> 'after' is null then '{}'::jsonb else jsonb_build_object('after', p ->> 'after') end, code, now() + case mode when 'room' then interval '45 minutes' when 'async' then interval '24 hours' else interval '5 minutes' end, c ? 'set') returning matches.id into id;
    insert into dq.players (match, who) values (id, u); insert into dq.players (match, who, state) select id, x::uuid, 'invited' from jsonb_array_elements_text(coalesce(p -> 'who', '[]')) x where x::uuid <> u and not dq.blocked(u, x::uuid) on conflict do nothing;
    if mode = 'async' then if dq.deal(id) < 1 then perform dq.void(id, 'No questions fit these choices'); end if; update dq.matches set phase = 'async', starts = now() where matches.id = id; end if;
    return dq.view(id, u);
  end if;
  if p_op = 'join' then
    if dq.busy(u, 'code', 12, 300) then return '{"err":"Too many codes. Wait five minutes"}'; end if;
    select * into m from dq.matches z where z.code = regexp_replace(coalesce(p ->> 'code', ''), '\D', '', 'g') and z.phase = 'lobby' and z.ends > now(); if not found or dq.blocked(u, m.host) then return '{"err":"No open room has this code"}'; end if;
    select * into me from dq.players where match = m.id and who = u; if me.state = 'removed' then return '{"err":"No open room has this code"}'; end if; if m.locked and me.state is distinct from 'in' then return '{"err":"The host has locked this room"}'; end if;
    if (select count(*) from dq.players where match = m.id and state = 'in') >= 100 then return '{"err":"This room is full"}'; end if;
    insert into dq.players (match, who) values (m.id, u) on conflict (match, who) do update set state = 'in', seen = now(); update dq.matches z set rev = rev + 1 where z.id = m.id; delete from dq.tries where who = u and what = 'code'; return dq.view(m.id, u);
  end if;
  if p_op = 'enter' then -- an official event: its lobby opens fifteen minutes before the start
    select * into f from dq.fixtures z where z.id = p_id and z.state = 'on' for update; if not found or f.starts > now() + interval '15 minutes' then return '{"err":"This event is not open yet"}'; end if;
    if f.match is null then c := dq.conf(f.maker, f.conf || jsonb_build_object('level', f.level)); if c ? 'err' then return '{"err":"This event cannot start. Tell the organiser"}'; end if; insert into dq.matches (mode, level, host, conf, fixture) values ('event', f.level, f.maker, c || jsonb_build_object('title', f.title), f.id) returning * into m; update dq.fixtures z set match = m.id where z.id = f.id; else select * into m from dq.matches z where z.id = f.match; end if;
    if m.phase <> 'lobby' and not exists (select 1 from dq.players where match = m.id and who = u) then return '{"err":"This event has already started"}'; end if;
    insert into dq.players (match, who) values (m.id, u) on conflict (match, who) do update set seen = now(), state = case when players.state = 'removed' then 'removed' else 'in' end; update dq.matches z set rev = rev + 1 where z.id = m.id; perform dq.tick(m.id); return dq.view(m.id, u);
  end if;

  select * into me from dq.players where match = p_id and who = u; if me.who is null or me.state = 'removed' then return '{"err":"This match could not be found"}'; end if;
  m := dq.tick(p_id); if me.state = 'in' then update dq.players set seen = now() where match = p_id and who = u; end if;
  case p_op
  when 'state' then if me.state = 'left' and m.phase in ('count','ask','show','paused') and m.mode in ('room','event') then update dq.players set state = 'in', seen = now() where match = p_id and who = u; end if;
  when 'answer' then
    if m.mode = 'async' then
      select * into me from dq.players where match = p_id and who = u for update; if m.phase <> 'async' or me.p_done or me.p_idx <> (p ->> 'n')::integer then return dq.view(p_id, u) || '{"late":true}'; end if; left_ := extract(epoch from me.p_ends - now());
    else
      if me.state <> 'in' or m.phase <> 'ask' or m.idx is distinct from (p ->> 'n')::smallint or now() > m.ends then return dq.view(p_id, u) || '{"late":true}'; end if; left_ := extract(epoch from m.ends - now()); end if;
    select * into q from dq.items where match = p_id and n = (p ->> 'n')::integer; if p ->> 'k' is not null and not q.opts @> jsonb_build_array(jsonb_build_object('k', p ->> 'k')) then return '{"err":"That is not one of the choices"}'; end if;
    ok := coalesce(p ->> 'k' = q.ans, false); pts := case when p ->> 'k' is null then 0 when ok then dq.cfg('points', 'right') + greatest(0, least(dq.cfg('points', 'speed'), floor(dq.cfg('points', 'speed') * left_ / q.secs))) when m.ranked or (m.conf ->> 'penalty')::boolean then dq.cfg('points', 'penalty') else 0 end;
    insert into dq.answers (match, n, who, k, good, pts) values (p_id, q.n, u, p ->> 'k', ok, pts) on conflict do nothing; -- the first answer stands
    if found then update dq.players set score = score + pts, good = good + ok::integer, done = done + 1 where match = p_id and who = u;
      if m.mode = 'async' then update dq.players set p_done = p_idx >= m.n, p_idx = least(p_idx + 1, m.n), p_ends = now() + make_interval(secs => coalesce((select secs from dq.items where match = p_id and n = q.n + 1), 0)) where match = p_id and who = u; update dq.matches z set rev = rev + 1 where z.id = p_id; end if;
      perform dq.tick(p_id); end if;
  when 'begin' then if m.phase = 'async' and me.p_idx = 0 then update dq.players set state = 'in', p_idx = 1, p_ends = now() + make_interval(secs => dq.cfg('live', 'count')::integer + (select secs from dq.items where match = p_id and n = 1)) where match = p_id and who = u; update dq.matches z set rev = rev + 1 where z.id = p_id; end if;
  when 'accept' then if me.state <> 'invited' or m.phase not in ('lobby','async') then return '{"err":"This invitation is no longer open"}'; end if; update dq.players set state = 'in', seen = now() where match = p_id and who = u; update dq.matches z set rev = rev + 1 where z.id = p_id; if m.mode = 'friend' and (select seen > now() - interval '20 seconds' from dq.players where match = p_id and who = m.host) then perform dq.begin_match(p_id); end if;
  when 'decline' then if me.state = 'invited' then update dq.players set state = 'declined' where match = p_id and who = u; if m.mode in ('friend','async') then perform dq.void(p_id, 'The challenge was declined'); end if; end if; return '{"ok":true}';
  when 'leave' then update dq.players set state = 'left', seen = now() - interval '1 minute' where match = p_id and who = u and state = 'in'; if m.phase = 'lobby' then delete from dq.players where match = p_id and who = u; if m.host = u and m.fixture is null then perform dq.void(p_id, 'The host closed the room'); end if; elsif m.phase = 'async' then perform dq.void(p_id, 'The challenge was withdrawn'); else update dq.matches z set rev = rev + 1, grace = null where z.id = p_id; perform dq.tick(p_id); end if; return '{"ok":true}';
  when 'react' then if m.phase in ('lobby','show','paused','done') and (p ->> 'r')::integer between 1 and 6 and not exists (select 1 from dq.says where match = p_id and who = u and at > clock_timestamp() - interval '2 seconds') then insert into dq.says (match, who, r) values (p_id, u, (p ->> 'r')::integer); update dq.matches z set rev = rev + 1 where z.id = p_id; end if;
  when 'review' then if m.phase <> 'done' then return '{"err":"Answers open when the match is over"}'; end if;
    return jsonb_build_object('items', (select jsonb_agg(jsonb_build_object('n', t.n, 'ref', t.ref, 'ck', t.ck, 'topic', t.topic, 'stem', t.stem, 'opts', t.opts, 'key', t.ans, 'expl', t.why, 'k', a.k, 'said', a.who is not null, 'good', coalesce(a.good, false), 'pts', coalesce(a.pts, 0)) order by t.n) from dq.items t left join dq.answers a on a.match = t.match and a.n = t.n and a.who = u where t.match = p_id and t.n <= case when m.mode = 'async' then m.n else m.idx end), 'level', m.level, 'custom', m.custom);
  when 'rematch' then if m.phase <> 'done' then return '{"err":"The match is not over"}'; end if;
    select z.id into id from dq.matches z where z.conf ->> 'after' = p_id::text and z.phase = 'lobby' and z.ends > now() order by made desc limit 1;
    if id is not null then if exists (select 1 from dq.players where match = id and who = u and state = 'invited') then return public.dq_match('accept', id); end if; return dq.view(id, u); end if;
    if m.custom and m.host is distinct from u then return '{"err":"Only the host can start this one again"}'; end if;
    return public.dq_match('new', null, m.conf || jsonb_build_object('mode', case when m.mode in ('room','event') then 'room' else 'friend' end, 'level', m.level, 'after', p_id, 'penalty', coalesce((m.conf ->> 'penalty')::boolean, false) and not m.ranked, 'who', (select jsonb_agg(who) from dq.players where match = p_id and who <> u and state in ('in','left') and not dq.blocked(who, u))));
  else -- the host's own buttons
    if m.host is distinct from u or m.mode not in ('room','event') then return '{"err":"Only the host can do that"}'; end if;
    case p_op
    when 'start' then if m.phase = 'lobby' then if (select count(*) from dq.players where match = p_id and state = 'in' and seen > now() - interval '30 seconds') < 2 then return '{"err":"Wait for at least one more player"}'; end if; perform dq.begin_match(p_id); end if;
    when 'lock' then update dq.matches z set locked = not locked, rev = rev + 1 where z.id = p_id;
    when 'remove' then update dq.players set state = 'removed' where match = p_id and who = (p ->> 'who')::uuid and who <> u; update dq.matches z set rev = rev + 1 where z.id = p_id;
    when 'pause' then update dq.matches z set hold = true, rev = rev + 1 where z.id = p_id;
    when 'resume' then update dq.matches z set hold = false, rev = rev + 1, phase = case when phase = 'paused' then 'show' else phase end, ends = case when phase = 'paused' then now() + interval '1 second' else ends end where z.id = p_id;
    when 'export' then if m.phase <> 'done' then return '{"err":"The match is not over"}'; end if; return jsonb_build_object('rows', (select jsonb_agg(jsonb_build_object('place', x.place, 'name', coalesce(nullif(n.name, ''), n.username), 'username', n.username, 'score', x.score, 'right', x.good, 'questions', m.n) order by x.place) from dq.players x join dq.people n on n.id = x.who where x.match = p_id and x.place is not null));
    else return '{"err":"Unknown request"}'; end case;
  end case;
  return dq.view(p_id, u);
end $$;

-- ---------- the student's own questions ----------
create function public.dq_sets(p_op text default 'list', p_id uuid default null, p jsonb default '{}') returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := dq.me(); s dq.sets; x jsonb; i integer := 0; keys jsonb; errs jsonb := '[]'; e text; seen text[] := '{}'; k text;
begin
  if p_op = 'list' then return jsonb_build_object('sets', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'title', title, 'state', state, 'note', note, 'at', dq.ms(at), 'n', (select count(*) from dq.set_items where set_id = id)) order by at desc) from dq.sets where owner = u), '[]')); end if;
  if p_op = 'save' then
    insert into dq.people (id) values (u) on conflict do nothing; if jsonb_typeof(p -> 'items') is distinct from 'array' or jsonb_array_length(p -> 'items') not between 1 and 200 then return '{"err":"A set holds 1 to 200 questions"}'; end if; if char_length(btrim(coalesce(p ->> 'title', ''))) not between 1 and 60 then return '{"err":"Give the set a name"}'; end if;
    for x in select * from jsonb_array_elements(p -> 'items') loop i := i + 1; e := null; -- the phone checks these too; this is the check that counts
      if char_length(btrim(coalesce(x ->> 'stem', ''))) not between 3 and 1000 then e := 'The question is missing or too long'; elsif jsonb_typeof(x -> 'opts') is distinct from 'array' or jsonb_array_length(x -> 'opts') not between 2 and 6 then e := 'Give 2 to 6 choices';
      elsif exists (select 1 from jsonb_array_elements(x -> 'opts') o where char_length(btrim(coalesce(o ->> 't', ''))) not between 1 and 400) then e := 'A choice is empty or too long'; elsif (select count(distinct lower(btrim(o ->> 't'))) from jsonb_array_elements(x -> 'opts') o) < jsonb_array_length(x -> 'opts') then e := 'Two choices are the same';
      elsif (select count(*) from jsonb_array_elements(x -> 'opts') o where o ->> 'k' = x ->> 'ans') <> 1 then e := 'Mark one correct choice'; elsif coalesce(x ->> 'kind', '') not in ('recall','concept','clinical','calc') then e := 'Unknown question type'; elsif char_length(coalesce(x ->> 'why', '')) > 1500 then e := 'The explanation is too long'; elsif lower(btrim(x ->> 'stem')) = any (seen) then e := 'This question is already in the set'; end if;
      seen := seen || lower(btrim(x ->> 'stem')); if e is not null then errs := errs || jsonb_build_object('n', i, 'err', e); end if; end loop;
    if jsonb_array_length(errs) > 0 then return jsonb_build_object('err', 'Some questions need changes', 'rows', errs); end if;
    if p_id is null then if (select count(*) from dq.sets where owner = u) >= 50 then return '{"err":"You can keep 50 sets. Delete one first"}'; end if; insert into dq.sets (owner, title) values (u, btrim(p ->> 'title')) returning * into s;
    else update dq.sets set title = btrim(p ->> 'title'), state = 'private', note = '', at = now() where id = p_id and owner = u returning * into s; if not found then return '{"err":"That question set could not be found"}'; end if; delete from dq.set_items where set_id = s.id; end if;
    insert into dq.set_items select s.id, ord, btrim(v ->> 'stem'), (select jsonb_agg(jsonb_build_object('k', o ->> 'k', 't', btrim(o ->> 't')) order by o2) from jsonb_array_elements(v -> 'opts') with ordinality z(o, o2)), v ->> 'ans', btrim(coalesce(v ->> 'why', '')), v ->> 'kind' from jsonb_array_elements(p -> 'items') with ordinality y(v, ord); return jsonb_build_object('ok', true, 'id', s.id);
  end if;
  if p_op in ('queue','approve','reject') then -- academic reviewers. Approving thanks the student; it does not put anything in the DOMiNANCE bank
    if (select role from dq.people where id = u) not in ('reviewer','admin') then return '{"err":"Only reviewers can do that"}'; end if;
    if p_op = 'queue' then return jsonb_build_object('sets', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'title', title, 'items', (select jsonb_agg(to_jsonb(i2) - 'set_id' order by n) from dq.set_items i2 where set_id = id))) from dq.sets where state = 'sent'), '[]')); end if;
    update dq.sets set state = case p_op when 'approve' then 'approved' else 'rejected' end, note = left(coalesce(p ->> 'note', ''), 300) where id = p_id and state = 'sent' and owner <> u returning * into s; if not found then return '{"err":"That set is not waiting for review"}'; end if; if p_op = 'approve' then insert into dq.grants (owner, badge, src) values (s.owner, 'arena-contributor', s.id::text) on conflict do nothing; end if; return '{"ok":true}';
  end if;
  select * into s from dq.sets where id = p_id and owner = u; if not found then return '{"err":"That question set could not be found"}'; end if;
  if p_op = 'open' then return jsonb_build_object('id', s.id, 'title', s.title, 'state', s.state, 'note', s.note, 'items', (select jsonb_agg(jsonb_build_object('stem', stem, 'opts', opts, 'ans', ans, 'why', why, 'kind', kind) order by n) from dq.set_items where set_id = s.id));
  elsif p_op = 'delete' then delete from dq.sets where id = s.id; return '{"ok":true}';
  elsif p_op = 'send' then if (p ->> 'consent')::boolean is distinct from true then return '{"err":"Agree to the review first"}'; end if; if s.state = 'approved' then return '{"err":"This set is already approved"}'; end if; update dq.sets set state = 'sent', note = '' where id = s.id; return '{"ok":true}'; end if;
  return '{"err":"Unknown request"}';
end $$;

-- ---------- official events, made by organisers ----------
create function public.dq_event(p_op text, p_id uuid default null, p jsonb default '{}') returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := dq.me(); c jsonb; id uuid;
begin
  if coalesce((select role from dq.people where people.id = u), '') not in ('organiser','admin') then return '{"err":"Only organisers can do that"}'; end if;
  if p_op = 'off' then update dq.fixtures z set state = 'off' where z.id = p_id; return '{"ok":true}'; end if;
  if char_length(btrim(coalesce(p ->> 'title', ''))) not between 1 and 60 or p ->> 'level' not in ('hb1','hb2') then return '{"err":"Give the event a name and a class"}'; end if; if to_timestamp((p ->> 'starts')::bigint / 1000.0) < now() + interval '1 minute' then return '{"err":"Choose a time that is still to come"}'; end if;
  c := dq.conf(u, p); if c ? 'err' then return c; end if; insert into dq.fixtures (title, level, conf, starts, weekly, maker) values (btrim(p ->> 'title'), p ->> 'level', c, to_timestamp((p ->> 'starts')::bigint / 1000.0), coalesce((p ->> 'weekly')::boolean, false), u) returning fixtures.id into id; return jsonb_build_object('ok', true, 'id', id);
end $$;
-- The bell: small, asked for at most every minute.
create function public.dq_bell() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := dq.me(); begin return jsonb_build_object('asked', coalesce((select jsonb_agg(dq.card(asker) - 'photo') from dq.links where u in (a, b) and s = 'asked' and asker <> u and not dq.blocked(a, b)), '[]'),
  'invites', coalesce((select jsonb_agg(dq.line(m.id, u)) from dq.matches m join dq.players y on y.match = m.id and y.who = u and y.state = 'invited' where m.phase in ('lobby','async') and m.ends > now()), '[]'),
  'ready', coalesce((select jsonb_agg(dq.line(id, u)) from (select m.id from dq.matches m join dq.players y on y.match = m.id and y.who = u where m.mode = 'async' and m.phase = 'done' and m.ended > now() - interval '2 days' order by m.ended desc limit 3) z), '[]'),
  'events', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'title', title, 'starts', dq.ms(starts))) from dq.fixtures where state = 'on' and level = (select level from dq.people where people.id = u) and starts between now() - interval '10 minutes' and now() + interval '1 day'), '[]')); end $$;

revoke all on all functions in schema dq from public, anon, authenticated;
do $$ declare f text; begin for f in select oid::regprocedure::text from pg_proc where pronamespace = 'public'::regnamespace and proname like 'dq\_%' loop execute 'revoke all on function ' || f || ' from public, anon'; execute 'grant execute on function ' || f || ' to authenticated'; end loop; end $$;
commit;
