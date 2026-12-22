-- Private, unverified Q Bank state only. Apply once in an isolated Supabase project.
begin;
create schema dq_private;
revoke all on schema dq_private from public, anon, authenticated;
grant usage on schema dq_private to authenticated;

create table dq_private.practice (
  owner uuid not null references auth.users(id) on delete cascade,
  course text not null check (course ~ '^hb[1-3]([.]sem[12])?/[a-z0-9-]{1,64}([.]sem[12])?(~[a-z0-9][a-z0-9_.:-]{0,199})?$'),
  revision integer not null check (revision > 0),
  write_id uuid not null,
  snapshot jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (owner,course),
  check (octet_length(snapshot::text) <= 1048576),
  check (coalesce(jsonb_typeof(snapshot)='object' and
    snapshot ?& array['attempt','history'] and snapshot - 'attempt' - 'history' = '{}'::jsonb and
    jsonb_typeof(snapshot->'history')='array' and jsonb_array_length(snapshot->'history')<=30 and
    (position('~' in course)=0 or snapshot->'history'='[]'::jsonb) and
    (snapshot->'attempt' = 'null'::jsonb or
      (snapshot #>> '{attempt,courseKey}' = split_part(course,'~',1) and
       coalesce(snapshot #>> '{attempt,slot}', snapshot #>> '{attempt,courseKey}') = course and
       jsonb_typeof(snapshot #> '{attempt,qids}')='array' and
       jsonb_array_length(snapshot #> '{attempt,qids}') between 1 and 10000)),false))
);
alter table dq_private.practice enable row level security;
create policy own_practice on dq_private.practice for all to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
revoke all on dq_private.practice from public, anon, authenticated;
grant select,insert,update on dq_private.practice to authenticated;

-- The expected account prevents a delayed write from following a session switch.
-- The only source of identity is the authenticated token.
create function public.dq_practice_v1(p_owner uuid, p_course text,
  p_base integer default null, p_write uuid default null, p_snapshot jsonb default null)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  actor uuid := auth.uid();
  row_state dq_private.practice%rowtype;
  outcome text := 'read';
begin
  if actor is null or p_owner is distinct from actor then
    raise exception 'Account changed' using errcode='42501';
  end if;
  if p_course is null or p_course !~ '^hb[1-3]([.]sem[12])?/[a-z0-9-]{1,64}([.]sem[12])?(~[a-z0-9][a-z0-9_.:-]{0,199})?$' then
    raise exception 'Invalid course' using errcode='22023';
  end if;
  if p_base is not null or p_write is not null or p_snapshot is not null then
    if p_base is null or p_base < 0 or p_write is null or p_snapshot is null then
      raise exception 'Incomplete write' using errcode='22023';
    end if;
    if p_base = 0 then
      insert into dq_private.practice (owner,course,revision,write_id,snapshot)
        values (actor,p_course,1,p_write,p_snapshot)
        on conflict (owner,course) do nothing returning * into row_state;
    else
      update dq_private.practice set revision=revision+1, write_id=p_write,
        snapshot=p_snapshot, updated_at=now()
        where owner=actor and course=p_course and revision=p_base and write_id<>p_write
        returning * into row_state;
    end if;
    if found then outcome := 'saved'; else outcome := 'conflict'; end if;
  end if;
  if outcome <> 'saved' then
    select * into row_state from dq_private.practice where owner=actor and course=p_course;
    if outcome='conflict' and row_state.write_id=p_write and row_state.revision=p_base+1
       and row_state.snapshot=p_snapshot then outcome := 'replayed';
    elsif outcome='conflict' and row_state.snapshot=p_snapshot then outcome := 'unchanged';
    end if;
  end if;
  return jsonb_build_object('status',outcome,'revision',coalesce(row_state.revision,0),
      'snapshot',row_state.snapshot,'updatedAt',row_state.updated_at);
end;
$$;
revoke all on function public.dq_practice_v1(uuid,text,integer,uuid,jsonb) from public,anon;
grant execute on function public.dq_practice_v1(uuid,text,integer,uuid,jsonb) to authenticated;
commit;
