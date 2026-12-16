-- For existing Budget-Panda 2.0.1 Supabase projects. Safe to repeat.
begin;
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


notify pgrst, 'reload schema';
commit;
