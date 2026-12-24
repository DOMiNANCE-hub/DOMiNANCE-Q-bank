-- DOMiNANCE reminders for a closed app: addresses, what each student's phone says is coming up, and what was sent. Run after 0003.
-- The sender (backend/push) signs in as service_role and reaches only dq_sender. docs/notifications.md
begin;
create table dq.push (id uuid primary key default gen_random_uuid(), who uuid not null references dq.people(id) on delete cascade, endpoint text not null unique check (char_length(endpoint) <= 600), p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]{80,100}$'), auth text not null check (auth ~ '^[A-Za-z0-9_-]{16,40}$'), at timestamptz not null default now(), bad integer not null default 0);
create index push_who on dq.push (who, at desc);
create table dq.look (who uuid primary key references dq.people(id) on delete cascade, look jsonb not null check (octet_length(look::text) <= 4000), at timestamptz not null default now());
-- One row for each reminder, whichever device showed it: the two-a-day limit is this table's key.
create table dq.told (who uuid not null references dq.people(id) on delete cascade, day integer not null, slot smallint not null check (slot in (0, 1)), kind text not null, at timestamptz not null default now(), done text not null default '', primary key (who, day, slot));
create table dq.rang (match uuid not null references dq.matches(id) on delete cascade, who uuid not null references dq.people(id) on delete cascade, at timestamptz not null default now(), primary key (match, who)); -- live invitations already announced
alter table dq.push enable row level security; alter table dq.look enable row level security; alter table dq.told enable row level security; alter table dq.rang enable row level security;
revoke all on dq.push, dq.look, dq.told, dq.rang from public, anon, authenticated;

create function public.dq_push(p_op text, p jsonb default '{}') returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := dq.me(); e text := coalesce(p #>> '{sub,endpoint}', p ->> 'endpoint'); n integer; begin
  if p_op in ('on','look') then if jsonb_typeof(p -> 'look') is distinct from 'object' or octet_length((p -> 'look')::text) > 4000 then return '{"err":"Nothing to save"}'; end if;
    if dq.busy(u, 'look', 400, 86400) then return '{"err":"Too often"}'; end if; insert into dq.look values (u, p -> 'look', now()) on conflict (who) do update set look = excluded.look, at = now(); end if;
  if p_op = 'look' then return '{"ok":true}'; end if;
  if p_op = 'on' then
    -- Only the push services of the browsers themselves: the sender must never be led to another address.
    if e !~ '^https://(fcm\.googleapis\.com|[a-z0-9.-]+\.push\.services\.mozilla\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)/[!-~]+$' or e is null then return '{"err":"Unknown push service"}'; end if;
    insert into dq.push (who, endpoint, p256dh, auth) values (u, e, coalesce(p #>> '{sub,keys,p256dh}', ''), coalesce(p #>> '{sub,keys,auth}', '')) on conflict (endpoint) do update set who = u, p256dh = excluded.p256dh, auth = excluded.auth, at = now(), bad = 0; -- a phone belongs to the account that is signed in on it now
    delete from dq.push where who = u and id not in (select id from dq.push where who = u order by at desc limit 6); return '{"ok":true}'; end if;
  if p_op = 'off' then delete from dq.push where endpoint = e and who = u; return '{"ok":true}'; end if;
  if p_op = 'slot' then -- an open app asks before it shows one itself
    if coalesce(p ->> 'slot', '') !~ '^[01]$' or coalesce(p ->> 'day', '') !~ '^\d{5}$' or abs((p ->> 'day')::integer - floor(extract(epoch from now()) / 86400)) > 1 then return '{"err":"Unknown reminder"}'; end if;
    insert into dq.told (who, day, slot, kind, done) values (u, (p ->> 'day')::integer, (p ->> 'slot')::smallint, left(coalesce(p ->> 'kind', ''), 10), 'app') on conflict do nothing; get diagnostics n = row_count; return jsonb_build_object('ok', n = 1); end if;
  return '{"err":"Unknown request"}';
exception when check_violation then return '{"err":"This address is not complete"}'; end $$;

create function public.dq_sender(p_op text, p jsonb default '{}') returns jsonb language plpgsql security definer set search_path = '' as $$
declare t timestamptz := coalesce(to_timestamp((p ->> 'now')::bigint / 1000.0), now()); n integer; b jsonb; begin
  if p_op = 'people' then -- everyone with reminders on, a phone and something from the last six weeks, a page at a time
    return coalesce((select jsonb_agg(jsonb_build_object('who', z.who, 'look', z.look, 'studied', (select dq.ms(max(at)) from dq.events e where e.owner = z.who and not gone and at > t - interval '2 days'), 'sent', coalesce((select jsonb_agg(jsonb_build_object('day', day, 'slot', slot)) from dq.told d where d.who = z.who and d.day >= floor(extract(epoch from t) / 86400) - 1), '[]'),
      'subs', (select jsonb_agg(jsonb_build_object('id', id, 'endpoint', endpoint, 'p256dh', p256dh, 'auth', auth) order by at desc) from dq.push s where s.who = z.who)) order by z.who)
      from (select l.* from dq.look l where l.at > t - interval '42 days' and (l.look #>> '{p,on}') = '1' and exists (select 1 from dq.push s where s.who = l.who) and l.who > coalesce((p ->> 'after')::uuid, '00000000-0000-0000-0000-000000000000') order by l.who limit 200) z), '[]'); end if;
  if p_op = 'claim' then insert into dq.told (who, day, slot, kind) select (p ->> 'who')::uuid, (p ->> 'day')::integer, (p ->> 'slot')::smallint, p ->> 'kind' where (select count(*) from dq.told where who = (p ->> 'who')::uuid and day = (p ->> 'day')::integer) < 2 on conflict do nothing; get diagnostics n = row_count; return jsonb_build_object('ok', n = 1); end if;
  if p_op = 'done' then update dq.told set done = left(p ->> 'how', 20) where who = (p ->> 'who')::uuid and day = (p ->> 'day')::integer and slot = (p ->> 'slot')::smallint; return '{"ok":true}'; end if;
  if p_op = 'unclaim' then delete from dq.told where who = (p ->> 'who')::uuid and day = (p ->> 'day')::integer and slot = (p ->> 'slot')::smallint and done = ''; return '{"ok":true}'; end if;
  if p_op = 'gone' then delete from dq.push where id = (p ->> 'id')::uuid; return '{"ok":true}'; end if;
  if p_op = 'bad' then update dq.push set bad = bad + 1 where id = (p ->> 'id')::uuid; delete from dq.push where id = (p ->> 'id')::uuid and bad >= 8; return '{"ok":true}'; end if;
  if p_op = 'calls' then -- live invitations still open, for those who asked to hear of them. Each is handed out once
    with l as (select y.match, y.who, m.ends, dq.nm(m.host) as host, k.look from dq.players y join dq.matches m on m.id = y.match join dq.look k on k.who = y.who where y.state = 'invited' and m.phase = 'lobby' and m.ends > t and (k.look #>> '{p,live}') = '1' and exists (select 1 from dq.push s where s.who = y.who)),
      f as (insert into dq.rang (match, who) select match, who from l on conflict do nothing returning match, who)
      select jsonb_agg(jsonb_build_object('match', l.match, 'who', l.who, 'host', l.host, 'ends', dq.ms(l.ends), 'look', l.look, 'subs', (select jsonb_agg(jsonb_build_object('id', id, 'endpoint', endpoint, 'p256dh', p256dh, 'auth', auth) order by at desc) from dq.push s where s.who = l.who))) into b from l join f using (match, who); return coalesce(b, '[]'); end if;
  if p_op = 'tidy' then delete from dq.told where at < now() - interval '60 days'; delete from dq.rang where at < now() - interval '2 days'; return '{"ok":true}'; end if;
  return '{"err":"Unknown request"}'; end $$;
revoke all on function public.dq_push(text, jsonb), public.dq_sender(text, jsonb) from public, anon, authenticated;
grant execute on function public.dq_push(text, jsonb) to authenticated; grant execute on function public.dq_sender(text, jsonb) to service_role;
commit;
