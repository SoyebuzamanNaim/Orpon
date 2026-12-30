-- Authorized maintenance only; never callable using a publishable key or user session.
create function public.orpon_seed_demo(p_accounts jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_key text; v_user uuid; v_email text; v_org uuid; v_type text; v_count integer := 0;
begin
  if auth.role() is distinct from 'service_role' then raise exception 'FORBIDDEN'; end if;
  if jsonb_typeof(p_accounts) is distinct from 'object' or
    p_accounts-array['businessA','businessB','ngo','donor','receiver','volunteer','admin']<>'{}'::jsonb or
    not p_accounts ?& array['businessA','businessB','ngo','donor','receiver','volunteer','admin'] then raise exception 'VALIDATION_ERROR'; end if;
  perform pg_advisory_xact_lock(5281701);
  for v_key,v_email in select * from jsonb_each_text(p_accounts) loop
    v_user := v_email::uuid;
    select email into v_email from auth.users where id=v_user;
    if v_email is null or v_email not like '%@demo.orpon.test' then raise exception 'INELIGIBLE'; end if;
    if not exists(select 1 from public.profiles where user_id=v_user and state='ACTIVE') then raise exception 'INELIGIBLE'; end if;
    if v_key in ('admin','volunteer') then
      insert into public.role_grants(user_id,role,state)
        values(v_user,case v_key when 'admin' then 'ADMIN' else 'VOLUNTEER' end,'APPROVED') on conflict do nothing;
    end if;
    if v_key='admin' then
      insert into public.reviewer_permissions(user_id,food_review,synthetic) values(v_user,true,true) on conflict do nothing;
    end if;
    if v_key in ('businessA','businessB','ngo') then
      v_org := case v_key when 'businessA' then '20000000-0000-4000-8000-000000000001'::uuid
        when 'businessB' then '20000000-0000-4000-8000-000000000002'::uuid else '20000000-0000-4000-8000-000000000003'::uuid end;
      v_type := case when v_key='ngo' then 'NGO' else 'BUSINESS' end;
      if exists(select 1 from public.organizations where id=v_org and created_by<>v_user) then raise exception 'CONFLICT'; end if;
      insert into public.organizations(id,created_by,name,type,description,area,capabilities,verification_state)
        values(v_org,v_user,'Synthetic '||v_key,v_type,'Fictional Orpon demo organization. No real operations.',
          'Demo North',array['PACKAGING'],'APPROVED') on conflict do nothing;
      insert into public.organization_memberships(organization_id,user_id,role,state) values(v_org,v_user,'OWNER','ACTIVE') on conflict do nothing;
    end if;
    insert into public.audit_events(actor_id,event,entity_id,reason)
      select null,'DEMO_SEED',v_user,'Authorized synthetic persona; not a regulatory qualification.'
      where not exists(select 1 from public.audit_events where event='DEMO_SEED' and entity_id=v_user);
    v_count := v_count+1;
  end loop;
  return jsonb_build_object('synthetic',true,'accounts',v_count);
end $$;
revoke all on function public.orpon_seed_demo(jsonb) from public,anon,authenticated;
grant execute on function public.orpon_seed_demo(jsonb) to service_role;
