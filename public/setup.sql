-- Budget-Panda family finance · schema v2
-- In your Supabase project, open SQL Editor, paste this file, and choose Run.
-- Run using the SQL Editor's database owner. Re-running this file preserves data.
begin;

-- Refuse to adopt unrelated application tables in a pre-existing project.
do $$
begin
  if to_regclass('hearth_private.schema_info') is null
    and (to_regclass('public.families') is not null
      or to_regclass('public.members') is not null
      or to_regclass('public.records') is not null
      or to_regclass('public.hearth_series') is not null or to_regclass('public.hearth_organizer_docs') is not null) then
    raise exception 'Existing tables use Hearth table names. Use a clean Supabase project.';
  end if;
end;
$$;

create schema if not exists hearth_private;
revoke all on schema hearth_private from public, anon, authenticated;
grant usage on schema hearth_private to authenticated;
create table if not exists hearth_private.schema_info (
  version integer primary key
);
-- Upgrade the v1 marker after removing its original v1-only constraint.
alter table hearth_private.schema_info drop constraint if exists schema_info_version_check;
insert into hearth_private.schema_info values (2) on conflict do nothing;
delete from hearth_private.schema_info where version = 1;

create table if not exists public.families (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 100),
  master_id uuid not null unique references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.members (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  user_id uuid unique references auth.users(id),
  name text not null check (length(trim(name)) between 1 and 100),
  email text check (
    email is null or (
      length(email) <= 254 and email = lower(trim(email))
      and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    )
  ),
  role text not null check (role in ('master','member')),
  created_at timestamptz not null default now(),
  unique (id, family_id),
  unique (family_id, email),
  check (role <> 'master' or user_id is not null)
);
alter table public.members add column if not exists removed boolean not null default false;
create unique index if not exists hearth_one_master
  on public.members(family_id) where role = 'master';
create index if not exists hearth_pending_invites
  on public.members(email) where user_id is null;

create table if not exists public.records (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  member_id uuid,
  date date not null check (date between date '1900-01-01' and date '9999-12-31'),
  kind text not null check (kind in ('income','plan','expense')),
  category text not null check (length(trim(category)) between 1 and 100 and length(category) <= 100),
  type text not null check (length(trim(type)) between 1 and 100 and length(type) <= 100),
  amount numeric not null check (amount between 0 and 999999999.99 and amount = round(amount, 2)),
  notes text not null default '' check (length(notes) <= 2000),
  created_at timestamptz not null default now(),
  foreign key (member_id, family_id) references public.members(id, family_id),
  check (member_id is not null or kind = 'plan')
);
alter table public.records add column if not exists is_shared boolean not null default false check (not is_shared or kind='expense');
create index if not exists hearth_month_records on public.records(family_id, date, id);
create index if not exists hearth_member_records on public.records(member_id, date);

-- Look up only the current account. A fixed search path and qualified names
-- prevent caller-controlled objects from influencing definer functions.
create or replace function hearth_private.family_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select m.family_id from public.members m where m.user_id = (select auth.uid());
$$;
create or replace function hearth_private.member_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select m.id from public.members m where m.user_id = (select auth.uid());
$$;
create or replace function hearth_private.master_family_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select f.id from public.families f where f.master_id = (select auth.uid());
$$;
revoke all on function hearth_private.family_id(), hearth_private.member_id(), hearth_private.master_family_id()
  from public, anon, authenticated;
grant execute on function hearth_private.family_id(), hearth_private.member_id(), hearth_private.master_family_id()
  to authenticated;

alter table public.families enable row level security;
alter table public.members enable row level security;
alter table public.records enable row level security;
revoke all on public.families, public.members, public.records from public, anon, authenticated;
grant usage on schema public to anon, authenticated;
grant select on public.families, public.members, public.records to authenticated;
grant insert (id,family_id,member_id,date,kind,category,type,amount,notes,is_shared),
      update (member_id,date,kind,category,type,amount,notes,is_shared), delete on public.records to authenticated;

drop policy if exists hearth_family_read on public.families;
create policy hearth_family_read on public.families for select to authenticated
  using (id = (select hearth_private.family_id()));
drop policy if exists hearth_member_read on public.members;
create policy hearth_member_read on public.members for select to authenticated
  using (user_id = (select auth.uid()) or family_id = (select hearth_private.master_family_id()));

drop policy if exists hearth_record_read on public.records;
create policy hearth_record_read on public.records for select to authenticated using (
  family_id = (select hearth_private.family_id()) and (
    family_id = (select hearth_private.master_family_id()) or
    member_id = (select hearth_private.member_id()) or
    ((member_id is null and kind = 'plan') or (kind='expense' and is_shared))
  )
);
drop policy if exists hearth_master_write on public.records;
create policy hearth_master_write on public.records for all to authenticated
  using (family_id = (select hearth_private.master_family_id()))
  with check (family_id = (select hearth_private.master_family_id()));
drop policy if exists hearth_member_expenses on public.records;
create policy hearth_member_expenses on public.records for all to authenticated
  using (family_id = (select hearth_private.family_id()) and
         member_id = (select hearth_private.member_id()) and kind = 'expense')
  with check (family_id = (select hearth_private.family_id()) and
              member_id = (select hearth_private.member_id()) and kind = 'expense');

-- Edit a single entry atomically without putting its old values in the request URL.
-- Invoker rights keep both operations under the existing family and owner policies.
create or replace function public.hearth_change_record(p_original jsonb, p_replacement jsonb)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare
  prior public.records%rowtype;
  revised public.records%rowtype;
  family uuid := hearth_private.family_id();
begin
  if family is null or jsonb_typeof(p_original) is distinct from 'object' then
    return false;
  end if;
  select * into prior from public.records r
    where r.family_id=family and r.id=(p_original->>'id')::uuid for update;
  if not found or (to_jsonb(prior) - array['created_at','family_id']) is distinct from
      (jsonb_build_object('is_shared',false) || p_original) then
    return false;
  end if;
  if p_replacement is null then
    delete from public.records where family_id=family and id=prior.id;
  else
    if jsonb_typeof(p_replacement) is distinct from 'object'
      or p_replacement->>'id' is distinct from prior.id::text
      or (p_replacement ? 'is_shared' and jsonb_typeof(p_replacement->'is_shared') <> 'boolean') then
      raise exception 'Invalid replacement entry.' using errcode='22023';
    end if;
    select * into revised from jsonb_populate_record(null::public.records,p_replacement);
    update public.records set date=revised.date, member_id=revised.member_id, kind=revised.kind,
      category=revised.category, type=revised.type, amount=revised.amount, notes=revised.notes,
      is_shared=coalesce(revised.is_shared,false)
      where family_id=family and id=prior.id;
  end if;
  return found;
end;
$$;
revoke all on function public.hearth_change_record(jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.hearth_change_record(jsonb,jsonb) to authenticated;

-- This read-only probe is intentionally available before login.
create or replace function public.hearth_status() returns integer
language sql stable set search_path = '' as $$ select 2; $$;

create or replace function public.hearth_create_family(p_name text, p_display_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  family uuid;
  account_email text;
begin
  if uid is null then raise exception 'Sign in first.'; end if;
  if hearth_private.family_id() is not null then raise exception 'You already belong to a family.'; end if;
  select lower(trim(email)) into account_email from auth.users where id = uid and email_confirmed_at is not null;
  if account_email is null then raise exception 'Verify your email before creating a family.'; end if;
  insert into public.families(name, master_id) values (trim(p_name), uid) returning id into family;
  insert into public.members(family_id, user_id, name, email, role)
    values (family, uid, trim(p_display_name), account_email, 'master');
  return family;
end;
$$;

create or replace function public.hearth_add_member(p_name text, p_email text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  family uuid := hearth_private.master_family_id();
  new_id uuid;
begin
  if family is null then raise exception 'Only the family master can add members.'; end if;
  insert into public.members(family_id, name, email, role)
    values (family, trim(p_name), nullif(lower(trim(p_email)),''), 'member')
    returning id into new_id;
  return new_id;
end;
$$;

create or replace function public.hearth_edit_member(p_id uuid, p_name text, p_email text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  family uuid := hearth_private.master_family_id();
  changed uuid;
begin
  if family is null then raise exception 'Only the family master can edit members.'; end if;
  update public.members m set name = trim(p_name),
    email = case when m.user_id is null then nullif(lower(trim(p_email)), '') else m.email end
    where m.id = p_id and m.family_id = family and not m.removed returning id into changed;
  if changed is null then raise exception 'Member not found in this family.'; end if;
  return changed;
end;
$$;

create or replace function public.hearth_join_family(p_display_name text, p_family_name text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  verified_email text;
  invites uuid[];
  family uuid;
begin
  if uid is null then raise exception 'Sign in first.'; end if;
  if hearth_private.family_id() is not null then raise exception 'You already belong to a family.'; end if;
  select lower(trim(email)) into verified_email from auth.users
    where id = uid and email_confirmed_at is not null;
  if verified_email is null then raise exception 'Verify your email before joining a family.'; end if;
  select array_agg(m.id) into invites from public.members m
    join public.families f on f.id = m.family_id
    where not m.removed and m.user_id is null and m.email = verified_email and m.role = 'member' and
      (nullif(trim(p_family_name),'') is null or lower(f.name) = lower(trim(p_family_name))
       or f.id::text = trim(p_family_name));
  if coalesce(cardinality(invites),0) = 0 then raise exception 'No pending family invitation matches this account.'; end if;
  if cardinality(invites) > 1 then raise exception 'More than one invitation matches. Enter the family name or its ID.'; end if;
  update public.members set user_id = uid, name = coalesce(nullif(trim(p_display_name),''),name)
    where id = invites[1] and user_id is null and email = verified_email returning family_id into family;
  if family is null then raise exception 'This invitation is no longer available.'; end if;
  return family;
end;
$$;

-- Invoker rights reuse the same grants and row policies as normal writes.
-- Each call is one transaction. Identical stable IDs may be replayed. A
-- different payload on a used ID aborts the entire batch.
create or replace function public.hearth_import(p_rows jsonb) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  family uuid := hearth_private.family_id();
  item jsonb;
  incoming public.records%rowtype;
  inserted integer := 0;
  skipped integer := 0;
  row_num integer := 0;
  changes integer;
begin
  if family is null then raise exception 'Create or join a family first.'; end if;
  if jsonb_typeof(p_rows) is distinct from 'array' then raise exception 'Expected an array of records.'; end if;
  if jsonb_array_length(p_rows) not between 1 and 2000 then raise exception 'Import between 1 and 2000 records at a time.'; end if;
  for item in select value from jsonb_array_elements(p_rows) loop
    row_num := row_num + 1;
    if item ? 'is_shared' and jsonb_typeof(item->'is_shared') is distinct from 'boolean' then
      raise exception 'Row % requires a boolean sharing setting.', row_num;
    end if;
    select * into incoming from jsonb_populate_record(null::public.records, item);
    incoming.family_id := coalesce(incoming.family_id, family);
    incoming.notes := coalesce(incoming.notes,'');
    incoming.is_shared := coalesce(incoming.is_shared,false);
    if incoming.family_id <> family or incoming.id is null then
      raise exception 'Row % requires this family and a stable record ID.', row_num;
    end if;
    insert into public.records(id, family_id, member_id, date, kind, category, type, amount, notes,is_shared)
      values (incoming.id, family, incoming.member_id, incoming.date, incoming.kind, incoming.category,
              incoming.type, incoming.amount, incoming.notes,incoming.is_shared)
      on conflict (id) do nothing;
    get diagnostics changes = row_count;
    if changes = 1 then
      inserted := inserted + 1;
    elsif exists (select from public.records r where r.id = incoming.id
      and (r.family_id,r.member_id,r.date,r.kind,r.category,r.type,r.amount,r.notes,r.is_shared) is not distinct from
          (family,incoming.member_id,incoming.date,incoming.kind,incoming.category,incoming.type,incoming.amount,incoming.notes,incoming.is_shared)) then
      skipped := skipped + 1;
    else
      raise exception 'Row % conflicts with an existing record ID. No records were imported.', row_num;
    end if;
  end loop;
  return jsonb_build_object('inserted',inserted,'skipped',skipped);
end;
$$;

revoke all on function public.hearth_status(), public.hearth_create_family(text,text),
  public.hearth_add_member(text,text), public.hearth_edit_member(uuid,text,text),
  public.hearth_join_family(text,text), public.hearth_import(jsonb) from public, anon, authenticated;
grant execute on function public.hearth_status() to anon, authenticated;
grant execute on function public.hearth_create_family(text,text), public.hearth_add_member(text,text),
  public.hearth_edit_member(uuid,text,text), public.hearth_join_family(text,text),
  public.hearth_import(jsonb) to authenticated;
-- Each schedule stores effective-month rules. Owner and kind remain stable
-- even when a future rule stops the schedule from its very first month.
create table if not exists public.hearth_series (
  id uuid primary key,
  family_id uuid not null references public.families(id) on delete cascade,
  member_id uuid,
  kind text not null,
  events jsonb not null check (jsonb_typeof(events) = 'array'),
  revision integer not null check (revision > 0),
  foreign key (member_id, family_id) references public.members(id, family_id),
  check (kind = 'plan' or member_id is not null)
);
alter table public.hearth_series add column if not exists is_shared boolean not null default false check (not is_shared or kind='expense');
-- Widen the original schema-v2 check in projects that already have schedules.
alter table public.hearth_series drop constraint if exists hearth_series_kind_check;
alter table public.hearth_series add constraint hearth_series_kind_check check (kind in ('plan','income','expense'));
create index if not exists hearth_series_family on public.hearth_series(family_id, id);
alter table public.hearth_series enable row level security;
revoke all on public.hearth_series from public, anon, authenticated;
grant select on public.hearth_series to authenticated;
drop policy if exists hearth_series_read on public.hearth_series;
create policy hearth_series_read on public.hearth_series for select to authenticated using (
  family_id = (select hearth_private.family_id()) and (
    family_id = (select hearth_private.master_family_id()) or
    member_id = (select hearth_private.member_id()) or ((member_id is null and kind = 'plan') or (kind='expense' and is_shared))
  )
);

create or replace function public.hearth_save_series(
  p_id uuid, p_events jsonb, p_expected integer,
  p_source uuid default null, p_original jsonb default null
) returns integer language plpgsql security definer set search_path = '' as $$
declare
  family uuid := hearth_private.family_id();
  me uuid := hearth_private.member_id();
  is_master boolean := hearth_private.master_family_id() is not null;
  prev public.hearth_series%rowtype;
  original public.records%rowtype;
  canonical jsonb;
  first_event jsonb;
  event jsonb;
  payload jsonb;
  owner uuid;
  entry_kind text;
  shared_scope boolean;
  amt numeric;
  due_day numeric;
  latest jsonb;
  changes integer;
  changed_scope text;
begin
  if family is null then raise exception 'Join a family before managing recurring entries.'; end if;
  if p_id is null or p_expected is null or p_expected < 0 then raise exception 'Provide a series ID and its nonnegative revision.'; end if;
  if (p_source is null) <> (p_original is null) or (p_source is not null and p_expected <> 0) then
    raise exception 'A conversion requires the original record and snapshot when creating a series.';
  end if;
  if jsonb_typeof(p_events) is distinct from 'array' then raise exception 'Expected an array of monthly rules.'; end if;
  if jsonb_array_length(p_events) not between 1 and 1200 or octet_length(p_events::text) > 2000000 then
    raise exception 'Provide 1 to 1200 monthly rules within 2 MB.';
  end if;
  select * into prev from public.hearth_series s where s.id = p_id and s.family_id = family
    and (is_master or (s.kind = 'expense' and s.member_id = me)) for update;
  if (p_expected = 0 and prev.id is not null)
     or (p_expected > 0 and (prev.id is null or prev.revision <> p_expected)) then
    raise exception 'This recurring entry has changed. Refresh and try again.';
  end if;

  for event in select value from jsonb_array_elements(p_events) loop
    if jsonb_typeof(event) is distinct from 'object'
      or not (event ?& array['from','scope','row']) or event - array['from','scope','row','until'] <> '{}'::jsonb
      or jsonb_typeof(event->'from') is distinct from 'string'
      or (event->>'from') !~ '^(19[0-9]{2}|[2-9][0-9]{3})-(0[1-9]|1[0-2])$'
      or jsonb_typeof(event->'scope') is distinct from 'string' or event->>'scope' not in ('future','once') then
      raise exception 'Invalid monthly rule.';
    end if;
    if event ? 'until' and (
      event->>'scope' <> 'future' or event->'row' = 'null'::jsonb
      or jsonb_typeof(event->'until') is distinct from 'string'
      or (event->>'until') !~ '^(19[0-9]{2}|[2-9][0-9]{3})-(0[1-9]|1[0-2])$'
      or event->>'until' < event->>'from'
    ) then raise exception 'An active future rule needs a valid inclusive end month on or after its start.'; end if;
    payload := event->'row';
    if payload = 'null'::jsonb then continue; end if;
    if jsonb_typeof(payload) <> 'object'
      or not (payload ?& array['kind','member_id','category','type','amount','notes','day'])
      or payload - array['kind','member_id','category','type','amount','notes','day','is_shared'] <> '{}'::jsonb
      or (payload ? 'is_shared' and jsonb_typeof(payload->'is_shared') <> 'boolean')
      or jsonb_typeof(payload->'kind') <> 'string' or payload->>'kind' not in ('plan','income','expense')
      or jsonb_typeof(payload->'member_id') not in ('string','null')
      or jsonb_typeof(payload->'category') <> 'string' or length(trim(payload->>'category')) = 0 or length(payload->>'category') > 100
      or jsonb_typeof(payload->'type') <> 'string' or length(trim(payload->>'type')) = 0 or length(payload->>'type') > 100
      or jsonb_typeof(payload->'notes') <> 'string' or length(payload->>'notes') > 2000
      or jsonb_typeof(payload->'amount') <> 'number' or jsonb_typeof(payload->'day') <> 'number' then
      raise exception 'Invalid recurring entry fields.';
    end if;
    amt := (payload->>'amount')::numeric;
    due_day := (payload->>'day')::numeric;
    if amt not between 0 and 999999999.99 or amt <> round(amt,2)
       or due_day not between 1 and 31 or due_day <> trunc(due_day) then
      raise exception 'Invalid recurring amount or day of month.';
    end if;
  end loop;
  if exists(select from jsonb_array_elements(p_events) e group by e->>'from',e->>'scope' having count(*) > 1) then
    raise exception 'Each month and scope can have only one rule.';
  end if;
  select jsonb_agg(e order by e->>'from',e->>'scope') into canonical from jsonb_array_elements(p_events) e;
  first_event := canonical->0;
  if first_event->>'scope' <> 'future' then raise exception 'Begin a schedule with a future rule.'; end if;
  if prev.id is null then
    if first_event->'row' = 'null'::jsonb then raise exception 'Begin a new schedule with an active rule.'; end if;
    owner := (first_event->'row'->>'member_id')::uuid;
    entry_kind := first_event->'row'->>'kind';
    shared_scope := coalesce((first_event->'row'->>'is_shared')::boolean,false);
  else
    owner := prev.member_id;
    entry_kind := prev.kind;
    shared_scope := prev.is_shared;
    if first_event->>'from' <> prev.events->0->>'from' then raise exception 'The start month cannot change.'; end if;
  end if;
  if (shared_scope and entry_kind <> 'expense') or exists (
    select 1 from jsonb_array_elements(canonical) e where e->'row' <> 'null'::jsonb
      and coalesce((e->'row'->>'is_shared')::boolean,false) <> shared_scope
  ) then raise exception 'Keep the same sharing setting throughout a schedule.'; end if;
  if not is_master and (owner is distinct from me or entry_kind <> 'expense') then
    raise exception 'Members can manage only their own recurring expenses.';
  end if;
  if (owner is null and entry_kind <> 'plan') or (owner is not null and not exists(
    select from public.members m where m.id = owner and m.family_id = family)) then
    raise exception 'Choose a member of this family, or Shared for a plan.';
  end if;
  if exists(select from jsonb_array_elements(canonical) e where e->'row' <> 'null'::jsonb and
    ((e->'row'->>'member_id')::uuid is distinct from owner or e->'row'->>'kind' is distinct from entry_kind)) then
    raise exception 'The member and kind must stay the same throughout a recurring entry.';
  end if;

  if prev.id is not null then
    if canonical = prev.events then return prev.revision; end if;
    -- A single-month edit changes one 'once' rule. A future edit replaces
    -- one suffix with a future rule, including a stop, preserving the prefix.
    with old_rules as (select e,e->>'from' as month,e->>'scope' as scope from jsonb_array_elements(prev.events) e),
         new_rules as (select e,e->>'from' as month,e->>'scope' as scope from jsonb_array_elements(canonical) e)
    select count(*),min(coalesce(o.scope,n.scope)) into changes,changed_scope
      from old_rules o full join new_rules n using (month,scope) where o.e is distinct from n.e;
    if changes <> 1 or changed_scope <> 'once' then
      latest := canonical->-1;
      if latest->>'scope' <> 'future' or
        (select coalesce(jsonb_agg(e order by e->>'from',e->>'scope'),'[]')
           from jsonb_array_elements(prev.events) e where e->>'from' < latest->>'from') <>
        (select coalesce(jsonb_agg(e order by e->>'from',e->>'scope'),'[]')
           from jsonb_array_elements(canonical) e where e->>'from' < latest->>'from') then
        raise exception 'Edit one month or replace the schedule from one month forward.';
      end if;
    end if;
    update public.hearth_series set events = canonical, revision = p_expected + 1 where id = p_id and family_id = family;
    return p_expected + 1;
  end if;

  if p_source is not null then
    select * into original from public.records r where r.id = p_source and r.family_id = family
      and (is_master or (r.kind = 'expense' and r.member_id = me)) for update;
    if original.id is null then raise exception 'Original record is unavailable. Refresh and try again.'; end if;
    if jsonb_typeof(p_original) is distinct from 'object' or not (p_original @> (to_jsonb(original) - array['created_at','family_id','id','is_shared']))
      or coalesce((p_original->>'is_shared')::boolean,false) <> original.is_shared
      or (p_original ? 'id' and p_original->>'id' is distinct from p_source::text)
      or (p_original ? 'family_id' and p_original->>'family_id' is distinct from family::text) then
      raise exception 'Original record has changed. Refresh before converting it.';
    end if;
    if original.is_shared <> shared_scope or original.kind <> entry_kind or original.member_id is distinct from owner or to_char(original.date,'YYYY-MM') <> first_event->>'from' then
      raise exception 'The conversion must keep the original member, kind and starting month.';
    end if;
    delete from public.records where id = p_source and family_id = family;
  end if;
  begin
    insert into public.hearth_series(id,family_id,member_id,kind,events,revision,is_shared) values (p_id,family,owner,entry_kind,canonical,1,shared_scope);
  exception when unique_violation then
    raise exception 'This recurring entry has changed. Refresh and try again.';
  end;
  return 1;
end;
$$;
revoke all on function public.hearth_save_series(uuid,jsonb,integer,uuid,jsonb) from public, anon, authenticated;
grant execute on function public.hearth_save_series(uuid,jsonb,integer,uuid,jsonb) to authenticated;

-- Family organizers are private to their family master. The document's
-- revision is checked as part of the write, so stale tabs cannot overwrite it.
create table if not exists public.hearth_organizer_docs (
  family_id uuid not null references public.families(id) on delete cascade,
  id text collate "C" not null check (id ~ '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$'),
  revision integer not null check (revision > 0),
  body jsonb not null check (jsonb_typeof(body) = 'object'),
  primary key (family_id, id)
);
alter table public.hearth_organizer_docs add column if not exists trip_code text;
update public.hearth_organizer_docs set trip_code=upper(right(gen_random_uuid()::text,12))
  where trip_code is null and body->>'kind'='trip';
create unique index if not exists hearth_trip_code_unique on public.hearth_organizer_docs(trip_code);
alter table public.hearth_organizer_docs enable row level security;
revoke all on public.hearth_organizer_docs from public, anon, authenticated;
grant select on public.hearth_organizer_docs to authenticated;
drop policy if exists hearth_organizer_read on public.hearth_organizer_docs;
create policy hearth_organizer_read on public.hearth_organizer_docs for select to authenticated
  using (family_id = (select hearth_private.master_family_id()));

create or replace function public.hearth_organizer_list(p_family_id uuid, p_after text default '')
returns table(id text, revision integer, body jsonb)
language plpgsql stable security invoker set search_path = '' as $$
begin
  if p_family_id is null or p_family_id is distinct from hearth_private.master_family_id() then
    raise exception 'Only the master of this family can open its organizer.' using errcode = '42501';
  end if;
  if p_after is null or (p_after <> '' and p_after !~ '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$') then
    raise exception 'Invalid organizer cursor.' using errcode = '22023';
  end if;
  return query select d.id, d.revision, case when d.trip_code is not null then d.body || jsonb_build_object('trip_code',d.trip_code) else d.body end from public.hearth_organizer_docs d
    where d.family_id = p_family_id and d.id > p_after order by d.id limit 16;
end;
$$;

-- Validate financial references before publishing a trip to members and guests.
create or replace function hearth_private.checked_trip(doc jsonb)
returns jsonb language plpgsql immutable set search_path='' as $$
declare
  field text;
  items jsonb;
  people jsonb;
  e jsonb;
  settled jsonb;
  cost numeric;
  fill_amount boolean := false;
  expenses jsonb;
begin
  foreach field in array array['participants','expenses','settlements'] loop
    items := coalesce(doc->field, '[]');
    if jsonb_typeof(items) <> 'array' then raise invalid_parameter_value; end if;
    if exists (select 1 from jsonb_array_elements(items) x
        where jsonb_typeof(x->'id') is distinct from 'string' or x->>'id' !~ '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$')
       or exists (select 1 from jsonb_array_elements(items) x group by x->>'id' having count(*)>1)
    then raise invalid_parameter_value; end if;
  end loop;
  select coalesce(jsonb_object_agg(p->>'id',true), '{}') into people
    from jsonb_array_elements(doc->'participants') p;
  for e in select value from jsonb_array_elements(doc->'expenses') loop
    if not coalesce(people ? (e->>'payer'),false) or jsonb_typeof(e->'category') is distinct from 'string'
      or length(trim(e->>'category')) not between 1 and 100 or jsonb_typeof(e->'shares') is distinct from 'object'
      or coalesce(e->>'date','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or (e->>'date')::date < date '1900-01-01'
      then raise invalid_parameter_value; end if;
    if exists(select 1 from jsonb_each(e->'shares') s where not (people ? s.key)
      or jsonb_typeof(s.value)<>'number' or s.value::text !~ '^[0-9]{1,11}$') then raise invalid_parameter_value; end if;
    select sum(s.value::text::numeric) into cost from jsonb_each(e->'shares') s;
    if cost is null or cost not between 1 and 99999999999 or
      (e ? 'amount' and (jsonb_typeof(e->'amount') <> 'number' or e->'amount' <> to_jsonb(cost)))
      then raise invalid_parameter_value; end if;
    if not (e ? 'amount') then fill_amount := true; end if;
  end loop;
  for settled in select value from jsonb_array_elements(doc->'settlements') loop
    if not coalesce(people ? (settled->>'from'),false) or not coalesce(people ? (settled->>'to'),false)
      or settled->>'from'=settled->>'to' or jsonb_typeof(settled->'amount') is distinct from 'number'
      or coalesce(settled->>'amount','') !~ '^[1-9][0-9]{0,10}$' or coalesce(settled->>'date','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
      or (settled->>'date')::date < date '1900-01-01' then raise invalid_parameter_value; end if;
  end loop;
  if fill_amount then
    select jsonb_agg(case when x ? 'amount' then x else x || jsonb_build_object('amount',
        (select sum(s.value::text::numeric) from jsonb_each(x->'shares') s)) end order by ord)
      into expenses from jsonb_array_elements(doc->'expenses') with ordinality a(x,ord);
    doc := jsonb_set(doc,'{expenses}',expenses);
  end if;
  return doc;
exception when data_exception then
  raise exception 'Check trip participants, amounts and payment details.' using errcode='22023';
end;
$$;
revoke all on function hearth_private.checked_trip(jsonb) from public,anon,authenticated;

create or replace function public.hearth_organizer_save(p_family_id uuid, p_id text, p_revision integer, p_json text)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  doc jsonb;
  saved integer;
begin
  if p_family_id is null or p_family_id is distinct from hearth_private.master_family_id() then
    raise exception 'Only the master of this family can open its organizer.' using errcode = '42501';
  end if;
  if p_id is null or p_id !~ '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$' or p_revision is null or p_revision not between 0 and 2147483646 then
    raise exception 'Choose a valid organizer document and revision.' using errcode = '22023';
  end if;
  if p_json is null or octet_length(p_json) > 262144 then raise exception 'Provide a document within 256 KiB.' using errcode = '22023'; end if;
  doc := p_json::jsonb;
  if jsonb_typeof(doc) <> 'object' then raise exception 'The organizer document must be a JSON object.' using errcode = '22023'; end if;
  doc := doc - 'trip_code';
  if doc->>'kind'='trip' then doc := hearth_private.checked_trip(doc); end if;
  if p_revision = 0 then
    insert into public.hearth_organizer_docs (family_id, id, revision, body, trip_code)
    values (p_family_id,p_id,1,doc,case when doc->>'kind'='trip' then upper(right(gen_random_uuid()::text,12)) end)
      on conflict (family_id,id) do nothing returning revision into saved;
  else
    update public.hearth_organizer_docs d set body = doc, revision = d.revision + 1,
      trip_code=case when doc->>'kind'='trip' then coalesce(d.trip_code,upper(right(gen_random_uuid()::text,12))) else d.trip_code end
      where d.family_id = p_family_id and d.id = p_id and d.revision = p_revision returning revision into saved;
  end if;
  if saved is null then
    raise exception 'This organizer changed in another session. Reload the latest version before saving.' using errcode = '40001';
  end if;
  return saved;
end;
$$;
revoke all on function public.hearth_organizer_list(uuid,text), public.hearth_organizer_save(uuid,text,integer,text)
  from public, anon, authenticated;
grant execute on function public.hearth_organizer_list(uuid,text), public.hearth_organizer_save(uuid,text,integer,text)
  to authenticated;

-- Project member ledger data on the server. No complete organizer documents
-- or other participants' information are returned through the member RPC.
create or replace function hearth_private.organizer_projection(doc jsonb, member uuid)
returns jsonb language plpgsql immutable set search_path = '' as $$
declare
  projected jsonb;
begin
  if doc->>'kind' = 'bill' and doc->'paid' = 'true'::jsonb and doc->>'member_id' = member::text
     and jsonb_typeof(doc->'name') = 'string' and jsonb_typeof(doc->'date') = 'string'
     and jsonb_typeof(doc->'amount') = 'number' then
    if (doc->>'amount')::numeric > 0 then
      return jsonb_build_object('kind','bill','paid',true,'member_id',member,'date',doc->'date','name',doc->'name','amount',doc->'amount');
    end if;
  end if;
  if doc->>'kind' is distinct from 'trip' or jsonb_typeof(doc->'name') is distinct from 'string'
     or jsonb_typeof(doc->'participants') is distinct from 'array' or jsonb_typeof(doc->'expenses') is distinct from 'array' then
    return null;
  end if;
  with own as (
    select p->>'id' as participant from jsonb_array_elements(doc->'participants') p
      where jsonb_typeof(p->'id') = 'string' and p->>'id' <> '' group by p->>'id'
      having count(*) = 1 and min(p->>'member_id') = member::text
  ), projected_expenses as (
    select n, e->'id' id,e->'date' as expense_date,e->'category' category, matches.shares
      from jsonb_array_elements(doc->'expenses') with ordinality x(e,n)
      cross join lateral (
        select jsonb_object_agg(s.key,s.value) as shares from jsonb_each(
          case when jsonb_typeof(e->'shares')='object' then e->'shares' else '{}'::jsonb end
        ) s join own on own.participant=s.key
        where case when jsonb_typeof(s.value)='number' then (s.value::text)::numeric between 1 and 9007199254740991
          and (s.value::text)::numeric = trunc((s.value::text)::numeric) else false end
      ) matches
      where matches.shares is not null and jsonb_typeof(e->'id')='string' and jsonb_typeof(e->'date')='string'
        and jsonb_typeof(e->'category')='string'
  ), used as (
    select distinct k from projected_expenses x cross join lateral jsonb_object_keys(x.shares) k
  )
  select jsonb_build_object('kind','trip','name',doc->'name',
    'participants',(select jsonb_agg(jsonb_build_object('id',k,'member_id',member) order by k) from used),
    'expenses',jsonb_agg(jsonb_build_object('id',id,'date',expense_date,'category',category,'shares',shares) order by n))
    || case when doc->>'group_type' in ('Trip','Flatmates','Meal','Event','Other')
      then jsonb_build_object('group_type',doc->'group_type') else '{}'::jsonb end
    into projected from projected_expenses having count(*) > 0;
  return projected;
end;
$$;
revoke all on function hearth_private.organizer_projection(jsonb,uuid) from public,anon,authenticated;

create or replace function public.hearth_organizer_mine(p_family_id uuid, p_after text default '')
returns table(id text, body jsonb)
language plpgsql stable security definer set search_path = '' as $$
declare
  member uuid := hearth_private.member_id();
begin
  if member is null or p_family_id is distinct from hearth_private.family_id() then
    raise exception 'Sign in to this family to open your ledger.' using errcode='42501';
  end if;
  if p_after is null or (p_after <> '' and p_after !~ '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$') then
    raise exception 'Invalid organizer cursor.' using errcode='22023';
  end if;
  return query select d.id, p.value from public.hearth_organizer_docs d
    cross join lateral (select hearth_private.organizer_projection(d.body,member) value offset 0) p
    where d.family_id=p_family_id and d.id>p_after and p.value is not null order by d.id limit 16;
end;
$$;
revoke all on function public.hearth_organizer_mine(uuid,text) from public,anon,authenticated;
grant execute on function public.hearth_organizer_mine(uuid,text) to authenticated;

-- Guest assignments are recorded on the master-owned trip document.
create index if not exists hearth_trip_guest_lookup on public.hearth_organizer_docs
using gin ((body->'participants') jsonb_path_ops) where body->>'kind'='trip';

-- One row per confirmed guest identity. Concurrent edits share one quota across groups.
create table if not exists hearth_private.guest_write_windows (
  user_id uuid primary key references auth.users(id) on delete cascade,
  started timestamptz not null,
  uses integer not null check (uses > 0)
);
revoke all on hearth_private.guest_write_windows from public,anon,authenticated;

-- Public capability probe for the connection test. Older build probes stay valid.
create or replace function public.hearth_guest_write_limit() returns integer
language sql immutable set search_path='' as $$ select 60; $$;
revoke all on function public.hearth_guest_write_limit() from public,anon,authenticated;
grant execute on function public.hearth_guest_write_limit() to anon,authenticated;

drop function if exists public.hearth_trip_guest(text,uuid,text,integer,jsonb);
create or replace function public.hearth_guest_by_code(p_action text, p_code text, p_revision integer default null, p_expense jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  email_key text;
  actor text := auth.uid()::text;
  rec record;
  t jsonb; person jsonb; pid text; info jsonb; items jsonb; inactive jsonb;
  old_item jsonb; clean jsonb; amount numeric; entry_date date;
begin
  select lower(trim(u.email)) into email_key from auth.users u
    where u.id=auth.uid() and u.email_confirmed_at is not null;
  if email_key is null then raise exception 'Sign in with your verified guest email.' using errcode='42501'; end if;
  if p_action is null or p_action not in ('guestTrip','guestExpense') then raise exception 'Unknown trip action.'; end if;
  for rec in select d.* from public.hearth_organizer_docs d where d.body->>'kind'='trip'
    and d.trip_code=p_code
    order by d.family_id,d.id loop
    t := rec.body;
    -- Keep former participants on past receipts without assigning new charges to them.
    select coalesce(jsonb_object_agg(p->>'id', true), '{}'::jsonb) into inactive
    from jsonb_array_elements(t->'participants') p
    where p->>'id' is not null and (p->'inactive' = 'true'::jsonb or exists (
      select 1 from public.members m where m.family_id=rec.family_id
        and m.id::text=p->>'member_id' and m.removed
    ));
    select case when count(*)=1 then (jsonb_agg(x)->0) end into person
      from jsonb_array_elements(t->'participants') x where lower(trim(case when nullif(x->>'member_id','') is null
        then x->>'guest_email' else x->>'trip_login_email' end))=email_key;
    if person is null then continue; end if;
    pid := person->>'id';
    if pid is null or inactive ? pid or pid !~ '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$' or
      (select count(*) from jsonb_array_elements(t->'participants') p where p->>'id'=pid) <> 1 then continue; end if;
    info := jsonb_build_object('trip_code',rec.trip_code,'family',rec.family_id,'id',rec.id,'revision',rec.revision,
      'name',t->'name','start_date',t->'start_date','end_date',t->'end_date','status',t->'status','person',pid,'guest_name',person->'name');
    items:=coalesce(t->'expenses','[]'::jsonb);
    if p_action='guestExpense' then
      if t->>'status' is distinct from 'open' then raise exception 'This trip is closed for entries.' using errcode='42501'; end if;
      if rec.revision is distinct from p_revision then raise exception 'This trip changed. Refresh it before saving.' using errcode='40001'; end if;
      if jsonb_typeof(p_expense) is distinct from 'object'
        or octet_length(p_expense::text)>262144
        or jsonb_typeof(p_expense->'id') is distinct from 'string'
        or jsonb_typeof(p_expense->'date') is distinct from 'string'
        or coalesce(p_expense->>'id','') !~ '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$'
        or p_expense->>'payer' is distinct from pid
        or jsonb_typeof(p_expense->'amount') is distinct from 'number'
        or coalesce(p_expense->>'amount','') !~ '^[0-9]{1,11}$'
        or jsonb_typeof(p_expense->'category') is distinct from 'string'
        or length(trim(p_expense->>'category')) not between 1 and 100
        or jsonb_typeof(p_expense->'note') is distinct from 'string' or length(p_expense->>'note')>350
        or coalesce(p_expense->>'date','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
        or jsonb_typeof(p_expense->'shares') is distinct from 'object'
        then raise exception 'Check the expense fields and payer.' using errcode='22023'; end if;
      amount:=(p_expense->>'amount')::numeric; entry_date:=(p_expense->>'date')::date;
      if entry_date<date '1900-01-01' or amount not between 1 and 99999999999
        or exists(select 1 from jsonb_each(p_expense->'shares') s where jsonb_typeof(s.value)<>'number'
          or s.value::text !~ '^[0-9]{1,11}$'
          or not exists(select 1 from jsonb_array_elements(t->'participants') p where p->>'id'=s.key))
        then raise exception 'Invalid date, amount or participant.' using errcode='22023'; end if;
      if (select sum(value::text::numeric) from jsonb_each(p_expense->'shares')) is distinct from amount
        then raise exception 'The shares must add up to the expense.' using errcode='22023'; end if;
      select e into old_item from jsonb_array_elements(items) e where e->>'id'=p_expense->>'id';
      if old_item is not null and (old_item->>'guest_author' is distinct from actor or old_item->>'payer' is distinct from pid)
        then raise exception 'This expense belongs to another person.' using errcode='42501'; end if;
      if exists (
        select 1 from jsonb_object_keys(p_expense->'shares') as s(key)
          where inactive ? s.key and not coalesce((old_item->'shares') ? s.key, false)
      ) then raise exception 'Select current participants for a new split.' using errcode='22023'; end if;
      clean:=jsonb_build_object('id',p_expense->'id','date',entry_date,'note',trim(p_expense->>'note'),
        'category',trim(p_expense->>'category'),'amount',amount,'payer',pid,'shares',p_expense->'shares','split_mode','exact','guest_author',actor);
      if old_item is null then items:=items || jsonb_build_array(clean);
      else select jsonb_agg(case when e->>'id'=clean->>'id' then clean else e end order by ord)
        into items from jsonb_array_elements(items) with ordinality a(e,ord); end if;
      t:=jsonb_set(t,'{expenses}',items) || jsonb_build_object('history',coalesce(t->'history','[]'::jsonb) ||
        jsonb_build_array(jsonb_build_object('at',now(),'action',(person->>'name') || case when old_item is null then ' added an expense' else ' edited an expense' end,'previous',old_item->'amount','current',amount)));
      if octet_length(t::text)>262144 then raise exception 'This trip has reached its storage limit.'; end if;
      insert into hearth_private.guest_write_windows as w(user_id,started,uses) values(auth.uid(),now(),1)
        on conflict(user_id) do update set
          started=case when w.started<=now()-interval '10 minutes' then now() else w.started end,
          uses=case when w.started<=now()-interval '10 minutes' then 1 else w.uses+1 end
        where w.started<=now()-interval '10 minutes' or w.uses<public.hearth_guest_write_limit();
      if not found then raise exception 'Too many guest expense changes. Try again in ten minutes.' using errcode='PT429'; end if;
      update public.hearth_organizer_docs set body=t,revision=revision+1 where family_id=rec.family_id and id=rec.id and revision=p_revision;
      if not found then raise exception 'This trip changed. Refresh it before saving.' using errcode='40001'; end if;
      info:=info || jsonb_build_object('revision',p_revision+1);
    end if;
    return info || jsonb_build_object('participants',(select jsonb_agg(jsonb_build_object('id',p->'id','name',p->'name') ||
        case when inactive ? (p->>'id') then jsonb_build_object('inactive',true) else '{}'::jsonb end order by ord)
        from jsonb_array_elements(t->'participants') with ordinality a(p,ord)),
      'total',(select coalesce(sum((e->>'amount')::numeric),0) from jsonb_array_elements(items) e),
      'share',(select coalesce(sum((e->'shares'->>pid)::numeric),0) from jsonb_array_elements(items) e),
      'balance',(select coalesce(sum((case when e->>'payer'=pid then (e->>'amount')::numeric else 0 end) - coalesce((e->'shares'->>pid)::numeric,0)),0) from jsonb_array_elements(items) e)
        + (select coalesce(sum(case when s->>'from'=pid then (s->>'amount')::numeric when s->>'to'=pid then -(s->>'amount')::numeric else 0 end),0) from jsonb_array_elements(coalesce(t->'settlements','[]'::jsonb)) s),
      'expenses',(select coalesce(jsonb_agg(jsonb_build_object('id',e->'id','date',e->'date','note',e->'note','category',e->'category',
        'amount',e->'amount','payer',pid,'shares',e->'shares','split_mode','exact') order by ord),'[]'::jsonb)
        from jsonb_array_elements(items) with ordinality a(e,ord) where e->>'guest_author'=actor and e->>'payer'=pid));
  end loop;
  raise exception 'This trip is unavailable to this account.' using errcode='42501';
end;
$$;
revoke all on function public.hearth_guest_by_code(text,text,integer,jsonb) from public,anon,authenticated;
grant execute on function public.hearth_guest_by_code(text,text,integer,jsonb) to authenticated;

-- Earlier clients keep their original probes during staged rollouts.
create or replace function public.hearth_client_status() returns integer
language sql stable security invoker set search_path = '' as $$
  select case when to_regprocedure('public.hearth_change_record(jsonb,jsonb)') is not null
    and to_regprocedure('public.hearth_guest_by_code(text,text,integer,jsonb)') is not null
    then 7 else 0 end;
$$;
revoke all on function public.hearth_client_status() from public, anon, authenticated;
grant execute on function public.hearth_client_status() to anon, authenticated;


-- Keep the v2 status probe for older clients. New installations also verify
-- that the organizer and guest migration completed in this transaction.
create or replace function public.hearth_release_status() returns integer
language sql stable set search_path='' as $$ select 5; $$;
revoke all on function public.hearth_release_status() from public, anon, authenticated;
grant execute on function public.hearth_release_status() to anon, authenticated;
-- Older clients compare their release marker exactly. Keep it valid during upgrades.
create or replace function public.hearth_security_status() returns integer
language sql stable set search_path='' as $$ select 6; $$;
revoke all on function public.hearth_security_status() from public, anon, authenticated;
grant execute on function public.hearth_security_status() to anon, authenticated;

-- This counter is private to the removal RPC and expires logically every 15 minutes.
create table if not exists hearth_private.removal_limits (
  user_id uuid primary key references auth.users(id) on delete cascade,
  started timestamptz not null, uses integer not null
);
revoke all on hearth_private.removal_limits from public,anon,authenticated;

-- Authenticated account removal. All credential and household changes commit together.
create or replace function public.hearth_remove_account(
  p_target uuid, p_expected_user uuid, p_successor uuid, p_close_family boolean
) returns void language plpgsql security definer set search_path='' as $$
declare
  caller uuid := auth.uid();
  me public.members%rowtype;
  target public.members%rowtype;
  successor public.members%rowtype;
  address text;
  trip record;
  revised jsonb;
begin
  if caller is null or not exists(select 1 from auth.users where id=caller) then
    raise exception 'Sign in again to continue.' using errcode='42501';
  end if;
  insert into hearth_private.removal_limits as lim(user_id,started,uses) values (caller,now(),1)
    on conflict(user_id) do update set
      started=case when lim.started<=now()-interval '15 minutes' then now() else lim.started end,
      uses=case when lim.started<=now()-interval '15 minutes' then 1 else lim.uses+1 end
      where lim.started<=now()-interval '15 minutes' or lim.uses<30;
  if not found then raise exception 'Too many account removals. Try again later.'; end if;
  select * into me from public.members where user_id=caller;
  if me.id is null then
    if p_target is not null or p_expected_user is distinct from caller or p_successor is not null or p_close_family is distinct from false then
      raise exception 'Account unavailable.' using errcode='42501';
    end if;
    -- Recheck after obtaining the account lock, in case onboarding just completed.
    perform 1 from auth.users where id=caller for update;
    if exists(select 1 from public.members where user_id=caller) then raise exception 'Account changed. Refresh and try again.' using errcode='40001'; end if;
    delete from auth.users where id=caller;
    return;
  end if;
  perform 1 from public.families where id=me.family_id for update;
  select * into me from public.members where user_id=caller for update;
  select * into target from public.members where id=coalesce(p_target,me.id) and family_id=me.family_id and not removed for update;
  if me.id is null or target.id is null or target.user_id is distinct from p_expected_user
    or (target.id<>me.id and (me.role<>'master' or target.role='master')) then
    raise exception 'Account unavailable.' using errcode='42501';
  end if;

  if target.role='master' then
    if p_successor is not null and p_close_family is false then
      select * into successor from public.members where family_id=me.family_id and id=p_successor
        and role='member' and not removed and user_id is not null for update;
      if successor.id is null then raise exception 'Choose a current member as the new family head.' using errcode='22023'; end if;
      update public.members set role='member' where id=target.id;
      update public.members set role='master' where id=successor.id;
      update public.families set master_id=successor.user_id where id=me.family_id;
    elsif p_close_family is true and p_successor is null then
      perform 1 from public.members where family_id=me.family_id for update;
      if exists(select 1 from public.members where family_id=me.family_id and id<>me.id and user_id is not null) then
        raise exception 'Choose a current member as the new family head.' using errcode='22023';
      end if;
      delete from public.hearth_series where family_id=me.family_id;
      delete from public.records where family_id=me.family_id;
      delete from public.families where id=me.family_id;
      delete from auth.users where id=caller;
      return;
    else raise exception 'Choose a successor or confirm closing the family.' using errcode='22023';
    end if;
  elsif p_successor is not null or p_close_family is distinct from false then
    raise exception 'Invalid account removal options.' using errcode='22023';
  end if;

  select lower(trim(email)) into address from auth.users where id=target.user_id;
  for trip in select id,body from public.hearth_organizer_docs where family_id=me.family_id and body->>'kind'='trip'
    and jsonb_typeof(body->'participants')='array' for update loop
    select jsonb_agg(case when p->>'member_id'=target.id::text then
      (p-'guest_email'-'trip_login_email') || jsonb_build_object('name','Removed member')
      when lower(trim(coalesce(nullif(p->>'trip_login_email',''),p->>'guest_email'))) in (address,target.email) then
      p-'guest_email'-'trip_login_email' else p end order by ord)
    into revised from jsonb_array_elements(trip.body->'participants') with ordinality a(p,ord);
    if revised is not null and revised <> trip.body->'participants' then
      update public.hearth_organizer_docs set body=jsonb_set(body,'{participants}',revised),revision=revision+1
        where family_id=me.family_id and id=trip.id;
    end if;
  end loop;
  update public.members set name='Removed member',email=null,user_id=null,removed=true where id=target.id;
  if target.user_id is not null then delete from auth.users where id=target.user_id; end if;
end;
$$;
revoke all on function public.hearth_remove_account(uuid,uuid,uuid,boolean) from public,anon,authenticated;
grant execute on function public.hearth_remove_account(uuid,uuid,uuid,boolean) to authenticated;

-- PLANNER BEGIN
create or replace function public.bp_move_budget(p_from jsonb,p_to jsonb,p_paise numeric)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare
  family uuid := hearth_private.master_family_id();
  a public.records%rowtype;
  b public.records%rowtype;
  src uuid := (p_from->>'id')::uuid;
  dst uuid := (p_to->>'id')::uuid;
  n numeric := p_paise/100;
  changed integer;
begin
  if family is null or family is distinct from hearth_private.family_id()
     or src is null or dst is null or src=dst
     or p_paise is null or p_paise not between 1 and 99999999999 or p_paise<>trunc(p_paise)
     then return false; end if;
  -- Identical lock order even when two tabs choose opposite directions.
  perform id from public.records where family_id=family and id in (src,dst) order by id for update;
  select * into a from public.records where family_id=family and id=src;
  select * into b from public.records where family_id=family and id=dst;
  if a.id is null or b.id is null or a.kind<>'plan' or b.kind<>'plan'
     or a.member_id is distinct from b.member_id
     or (a.member_id is not null and not exists (select 1 from public.members
           where id=a.member_id and family_id=family and not removed))
     or date_trunc('month',a.date::timestamp)<>date_trunc('month',b.date::timestamp)
     or lower(btrim(a.category))=lower(btrim(b.category))
     or a.amount<n or b.amount+n>999999999.99
     or (to_jsonb(a)-array['family_id','created_at']) is distinct from (jsonb_build_object('is_shared',false)||p_from)
     or (to_jsonb(b)-array['family_id','created_at']) is distinct from (jsonb_build_object('is_shared',false)||p_to)
     then return false; end if;
  update public.records set amount=amount+case when id=src then -n else n end
    where family_id=family and id in (src,dst) and kind='plan';
  get diagnostics changed = row_count;
  if changed<>2 then raise exception 'Refresh both budget entries.' using errcode='40001'; end if;
  return true;
end;
$$;
revoke all on function public.bp_move_budget(jsonb,jsonb,numeric) from public,anon,authenticated;
grant execute on function public.bp_move_budget(jsonb,jsonb,numeric) to authenticated;

-- Keep the existing owner-only organizer and its optimistic revision check.
-- Only the planner's reserved ID and optional planning fields are affected.
create or replace function hearth_private.bp_validate_planner() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  d jsonb := new.body;
  k text;
  span integer;
begin
  if new.id='bp-payday-v1' or d->>'kind'='payday-v1' then
    if new.id<>'bp-payday-v1' or d->>'kind' is distinct from 'payday-v1'
       or coalesce(d->>'start','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
       or coalesce(d->>'until','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
       or (d->>'start')::date < date '1900-01-01'
       or jsonb_typeof(d->'booked') is distinct from 'number'
       or (d->>'booked') !~ '^-?[0-9]{1,16}$'
       or abs((d->>'booked')::numeric)>9007199254740991
       or d-array['kind','start','until','balance','savings','debt','buffer','booked']<>'{}'::jsonb
       then raise invalid_parameter_value; end if;
    span:=(d->>'until')::date-(d->>'start')::date;
    if span not between 1 and 62 then raise invalid_parameter_value; end if;
    foreach k in array array['balance','savings','debt','buffer'] loop
      if jsonb_typeof(d->k) is distinct from 'number' or (d->>k) !~ '^[0-9]{1,11}$'
        then raise invalid_parameter_value; end if;
    end loop;
  elsif d->>'kind'='bp3' then
    if d ? 'monthlySaving' and (d->>'type' is distinct from 'Goal' or
      jsonb_typeof(d->'monthlySaving') is distinct from 'number' or (d->>'monthlySaving') !~ '^[0-9]{1,11}$')
      then raise invalid_parameter_value; end if;
    if d ?| array['payment','aprBps'] and (coalesce(d->>'type','') not in ('Credit card','Loan') or
      jsonb_typeof(d->'payment') is distinct from 'number' or (d->>'payment') !~ '^[1-9][0-9]{0,10}$' or
      jsonb_typeof(d->'aprBps') is distinct from 'number' or (d->>'aprBps') !~ '^[0-9]{1,5}$' or (d->>'aprBps')::numeric>10000)
      then raise invalid_parameter_value; end if;
  end if;
  return new;
exception when data_exception then
  raise exception 'Check the planner dates and amounts.' using errcode='22023';
end;
$$;
revoke all on function hearth_private.bp_validate_planner() from public,anon,authenticated;
drop trigger if exists bp_planner_check on public.hearth_organizer_docs;
create trigger bp_planner_check before insert or update of body on public.hearth_organizer_docs
  for each row execute function hearth_private.bp_validate_planner();
-- PLANNER END
notify pgrst, 'reload schema';
commit;
