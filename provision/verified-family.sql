-- Optional administrator-only provisioning for the original family profiles.
-- Install public/setup.sql first. This function can be dropped after use.
begin;
drop function if exists public.hearth_provision_profiles(text,text,text);
create or replace function public.hearth_provision_profiles(p_master_email text, p_first_email text, p_second_email text, p_family_name text, p_first_name text, p_second_name text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  emails text[] := array[lower(trim(p_master_email)),lower(trim(p_first_email)),lower(trim(p_second_email))];
  names text[] := array[trim(p_family_name),trim(p_first_name),trim(p_second_name)];
  master_account uuid;
  family uuid;
  profile public.members%rowtype;
  candidates uuid[];
  member_account uuid;
  n integer;
begin
  if exists(select from unnest(names) as t(label) where label is null or length(label) not between 1 and 80)
     or (select count(distinct lower(label)) from unnest(names) as t(label)) <> 3 then
    raise exception 'Provide three distinct valid profile names.';
  end if;
  if exists(select from unnest(emails) e where e is null or length(e)>254 or e !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')
    or (select count(distinct e) from unnest(emails) e) <> 3 then
    raise exception 'Provide three distinct valid email addresses.';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('hearth-provision:' || emails[1],0));
  select id into master_account from auth.users where lower(email)=emails[1] and email_confirmed_at is not null;
  if master_account is null then raise exception 'The master must sign up and confirm this email first.'; end if;
  select id into family from public.families where master_id=master_account and name=names[1] for update;
  if family is null then
    if exists(select from public.members where user_id=master_account) or exists(select from public.families where master_id=master_account) then
      raise exception 'This master belongs to a different household.';
    end if;
    insert into public.families(name,master_id) values(names[1],master_account) returning id into family;
    insert into public.members(family_id,user_id,name,email,role) values(family,master_account,names[1],emails[1],'master');
  elsif not exists(select from public.members where family_id=family and user_id=master_account and role='master' and name=names[1]) then
    raise exception 'Existing master details differ. Review the family first.';
  end if;
  for n in 2..3 loop
    select id into member_account from auth.users where lower(email)=emails[n];
    if exists(select from public.members where user_id=member_account and family_id<>family) then
      raise exception 'Requested member already belongs to another family.';
    end if;
    select array_agg(id) into candidates from public.members
      where family_id=family and (lower(name)=lower(names[n]) or email=emails[n] or user_id=member_account);
    if coalesce(cardinality(candidates),0)=0 then
      insert into public.members(family_id,name,email,role) values(family,names[n],emails[n],'member');
    elsif cardinality(candidates)=1 then
      select * into strict profile from public.members where id=candidates[1] for update;
      if profile.role<>'member' or lower(profile.name)<>lower(names[n]) or (profile.email is not null and profile.email<>emails[n])
        or (profile.user_id is not null and profile.user_id is distinct from member_account) then
        raise exception 'Existing member details differ. Review the family first.';
      end if;
      if profile.email is null then update public.members set email=emails[n] where id=profile.id; end if;
    else
      raise exception 'Overlapping member profiles must be reviewed first.';
    end if;
  end loop;
  return jsonb_build_object('family_id',family,'profiles',3);
end;
$$;
revoke all on function public.hearth_provision_profiles(text,text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.hearth_provision_profiles(text,text,text,text,text,text) to service_role;
notify pgrst, 'reload schema';
commit;
