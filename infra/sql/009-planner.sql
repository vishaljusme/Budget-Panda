-- Budget-Panda 3.3.0 preview. Apply once on an existing API 7 database.
begin;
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
