-- Preserve prior migrations; cover all P1 domain writes and recheck access on retries.
create or replace function orpon_private.roles(p_user uuid) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(role order by role), '[]') from (
    select r.role from public.role_grants r where r.user_id=p_user and r.state='APPROVED'
      and (r.role in ('INDIVIDUAL','VOLUNTEER','ADMIN') or exists (
        select 1 from public.organization_memberships m join public.organizations o on o.id=m.organization_id
        where m.user_id=p_user and m.state='ACTIVE' and o.verification_state='APPROVED'
          and (case o.type when 'BUSINESS' then 'FOOD_BUSINESS' else o.type end)=r.role))
    union
    select case o.type when 'BUSINESS' then 'FOOD_BUSINESS' else o.type end
      from public.organization_memberships m join public.organizations o on o.id=m.organization_id
      where m.user_id=p_user and m.state='ACTIVE' and o.verification_state='APPROVED'
        and not exists(select 1 from public.role_grants blocked where blocked.user_id=p_user
          and blocked.role=(case o.type when 'BUSINESS' then 'FOOD_BUSINESS' else o.type end) and blocked.state='SUSPENDED')
  ) r
$$;

create or replace function public.orpon_foundation(p_command text, p_payload jsonb default '{}', p_idempotency_key text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid(); v_profile public.profiles; v_org public.organizations;
  v_request public.verification_requests; v_target jsonb; v_result jsonb; v_rows jsonb;
  v_id uuid; v_org_id uuid; v_role text; v_action text; v_state text; v_reason text;
  v_limit integer := 20; v_cursor uuid; v_admin boolean := false; v_food_review boolean := false;
  v_old orpon_private.idempotency; v_allowed text[];
begin
  if jsonb_typeof(p_payload) is distinct from 'object' then raise exception 'VALIDATION_ERROR'; end if;
  if p_command like 'list%' or p_command='reviewQueue' then
    v_limit := coalesce((p_payload->>'limit')::integer,20);
    v_cursor := (p_payload->>'cursor')::uuid;
    if v_limit<1 or v_limit>100 then raise exception 'VALIDATION_ERROR'; end if;
  end if;
  -- These are the only anonymous operations, with an explicit public projection.
  if p_command='listOrganizations' then
    select coalesce(jsonb_agg(jsonb_build_object('cursor',o.id,'entity',orpon_private.organization_dto(o)) order by o.id),'[]')
      into v_rows from (select * from public.organizations where verification_state='APPROVED'
        and (v_cursor is null or id>v_cursor)
        and (p_payload->>'type' is null or type=p_payload->>'type')
        and (p_payload->>'area' is null or lower(area)=lower(p_payload->>'area'))
        and (p_payload->>'search' is null or position(lower(p_payload->>'search') in lower(name))>0)
        and (p_payload->>'capability' is null or p_payload->>'capability'=any(capabilities))
        order by id limit v_limit+1) o;
    return orpon_private.page(v_rows,v_limit);
  elsif p_command='getOrganization' then
    select * into v_org from public.organizations where id=(p_payload->>'id')::uuid
      and (verification_state='APPROVED' or (exists(select 1 from public.profiles where user_id=v_actor and state='ACTIVE')
        and (orpon_private.is_owner(v_actor,id) or orpon_private.has_role(v_actor,'ADMIN'))));
    if not found then raise exception 'NOT_FOUND'; end if;
    return orpon_private.organization_dto(v_org);
  end if;
  if v_actor is null then raise exception 'UNAUTHENTICATED'; end if;
  select * into v_profile from public.profiles where user_id=v_actor for share;
  if not found or v_profile.state<>'ACTIVE' then raise exception 'FORBIDDEN'; end if;
  v_admin := orpon_private.has_role(v_actor,'ADMIN');
  select coalesce(bool_or(food_review),false) into v_food_review from public.reviewer_permissions where user_id=v_actor;
  if p_command in ('reviewQueue','decideVerification') and not (v_admin or v_food_review) then raise exception 'FORBIDDEN'; end if;
  if p_command in ('listUsers','actOnUser') and not v_admin then raise exception 'FORBIDDEN'; end if;
  if p_idempotency_key is not null then
    if p_command not in ('updateProfile','createOrganization','updateOrganization','createVerification','decideVerification','actOnUser') or p_idempotency_key !~ '^[A-Za-z0-9_-]{8,128}$' then
      raise exception 'VALIDATION_ERROR';
    end if;
    perform pg_advisory_xact_lock(hashtextextended(v_actor::text||p_command||p_idempotency_key,0));
    select * into v_old from orpon_private.idempotency where actor_id=v_actor and command=p_command and key=p_idempotency_key;
    if found then
      if v_old.payload<>p_payload then raise exception 'CONFLICT'; end if;
      if p_command='decideVerification' and (((v_old.result->'target'->>'type')='FOOD_DONOR' and not v_food_review)
        or ((v_old.result->'target'->>'type')<>'FOOD_DONOR' and not v_admin)) then raise exception 'FORBIDDEN'; end if;
      if p_command in ('createOrganization','updateOrganization') then
        v_org_id := case when p_command='createOrganization' then (v_old.result->>'id')::uuid else (p_payload->>'id')::uuid end;
        if not orpon_private.is_owner(v_actor,v_org_id) then raise exception 'NOT_FOUND'; end if;
        if exists(select 1 from public.organizations where id=v_org_id and verification_state='SUSPENDED') then raise exception 'FORBIDDEN'; end if;
      end if;
      return v_old.result;
    end if;
  end if;
  case p_command
  when 'me' then
    v_allowed := array['PROFILE_UPDATE','ORGANIZATION_CREATE','VERIFICATION_APPLY'];
    if exists(select 1 from public.organization_memberships where user_id=v_actor and role='OWNER' and state='ACTIVE') then
      v_allowed := v_allowed||'ORGANIZATION_UPDATE'::text;
    end if;
    if v_admin then v_allowed := v_allowed||array['VERIFICATION_REVIEW','USER_MODERATE']; end if;
    if v_food_review then
      v_allowed := v_allowed||'FOOD_REVIEW'::text;
      if not v_admin then v_allowed := v_allowed||'VERIFICATION_REVIEW'::text; end if;
    end if;
    return jsonb_build_object('userId',v_actor,'displayName',v_profile.display_name,
      'roles',orpon_private.roles(v_actor),'capabilities',v_allowed,
      'memberships',(select coalesce(jsonb_agg(jsonb_build_object('organizationId',m.organization_id,'role',m.role,'state',m.state) order by m.organization_id),'[]')
        from public.organization_memberships m where m.user_id=v_actor and m.state='ACTIVE'));
  when 'updateProfile' then
    if p_payload='{}'::jsonb or p_payload - array['displayName','area'] <> '{}'::jsonb then raise exception 'VALIDATION_ERROR'; end if;
    update public.profiles set
      display_name=case when p_payload ? 'displayName' then orpon_private.require_text(p_payload->'displayName',1,100) else display_name end,
      area=case when p_payload ? 'area' then orpon_private.require_text(p_payload->'area',2,120) else area end,
      updated_at=now() where user_id=v_actor returning * into v_profile;
    v_result := orpon_private.user_dto(v_profile)-'roles' || jsonb_build_object('area',v_profile.area,'locale',v_profile.locale);
    v_id := v_actor;
  when 'createOrganization' then
    if p_payload-array['name','type','description','area','capabilities']<>'{}'::jsonb then raise exception 'VALIDATION_ERROR'; end if;
    insert into public.organizations(created_by,name,type,description,area,capabilities)
      values(v_actor,orpon_private.require_text(p_payload->'name',2,160),p_payload->>'type',
        orpon_private.require_text(p_payload->'description',0,2000),orpon_private.require_text(p_payload->'area',2,120),
        orpon_private.capabilities(p_payload->'capabilities')) returning * into v_org;
    insert into public.organization_memberships(organization_id,user_id,role,state) values(v_org.id,v_actor,'OWNER','ACTIVE');
    v_result := orpon_private.organization_dto(v_org,true); v_id := v_org.id;
  when 'updateOrganization' then
    v_id := (p_payload->>'id')::uuid;
    if not orpon_private.is_owner(v_actor,v_id) then raise exception 'NOT_FOUND'; end if;
    if p_payload-'id'='{}'::jsonb or p_payload-array['id','name','description','area','capabilities']<>'{}'::jsonb then raise exception 'VALIDATION_ERROR'; end if;
    select * into v_org from public.organizations where id=v_id for update;
    if v_org.verification_state='SUSPENDED' then raise exception 'FORBIDDEN'; end if;
    update public.organizations set
      name=case when p_payload ? 'name' then orpon_private.require_text(p_payload->'name',2,160) else name end,
      description=case when p_payload ? 'description' then orpon_private.require_text(p_payload->'description',0,2000) else description end,
      area=case when p_payload ? 'area' then orpon_private.require_text(p_payload->'area',2,120) else area end,
      capabilities=case when p_payload ? 'capabilities' then orpon_private.capabilities(p_payload->'capabilities') else capabilities end,
      verification_state=case when verification_state='APPROVED' then 'PENDING' else verification_state end,
      updated_at=now() where id=v_id returning * into v_org;
    -- A verified public profile change needs another review, including an explicit consent trail.
    update public.verification_requests set state='SUSPENDED',reason='Organization profile changed; reapply for review.',updated_at=now()
      where target->>'type'='ORGANIZATION' and target->>'organizationId'=v_id::text and state='APPROVED';
    v_result := orpon_private.organization_dto(v_org,true);
  when 'createVerification' then
    if p_payload-array['target','details','evidenceIds']<>'{}'::jsonb then raise exception 'VALIDATION_ERROR'; end if;
    v_target := p_payload->'target';
    if jsonb_typeof(v_target) is distinct from 'object' then raise exception 'VALIDATION_ERROR'; end if;
    -- P1 accepts synthetic supporting text; arbitrary evidence IDs cannot claim a private upload exists.
    if coalesce(p_payload->'evidenceIds','[]')<>'[]'::jsonb then raise exception 'INELIGIBLE'; end if;
    v_org_id := (v_target->>'organizationId')::uuid;
    if v_target->>'type'='ORGANIZATION' then
      if v_target-array['type','organizationId']<>'{}'::jsonb or v_org_id is null then raise exception 'VALIDATION_ERROR'; end if;
      if not orpon_private.is_owner(v_actor,v_org_id) then raise exception 'NOT_FOUND'; end if;
      select * into v_org from public.organizations where id=v_org_id for update;
      if v_org.verification_state='APPROVED' then raise exception 'CONFLICT'; end if;
    elsif v_target->>'type'='ROLE' then
      v_role := v_target->>'requestedRole';
      if v_target-array['type','requestedRole']<>'{}'::jsonb or v_role is null
        or v_role not in ('INDIVIDUAL','FOOD_BUSINESS','NGO','COMMUNITY','VOLUNTEER','SPONSOR') then raise exception 'VALIDATION_ERROR'; end if;
      if orpon_private.roles(v_actor) ? v_role then raise exception 'CONFLICT'; end if;
    elsif v_target->>'type'='FOOD_DONOR' then
      if v_target-array['type','organizationId','donorClass']<>'{}'::jsonb
        or v_target->>'donorClass' is null
        or v_target->>'donorClass' not in ('HOUSEHOLD_PACKAGED','HOUSEHOLD_PRODUCE','HOUSEHOLD_PREPARED','BUSINESS_SURPLUS') then raise exception 'VALIDATION_ERROR'; end if;
      if v_target->>'donorClass'='BUSINESS_SURPLUS' then
        if v_org_id is null or not orpon_private.is_owner(v_actor,v_org_id) then raise exception 'NOT_FOUND'; end if;
        if not exists(select 1 from public.organizations where id=v_org_id and type='BUSINESS' and verification_state='APPROVED') then raise exception 'INELIGIBLE'; end if;
      elsif v_org_id is not null then raise exception 'VALIDATION_ERROR'; end if;
    else raise exception 'VALIDATION_ERROR'; end if;
    insert into public.verification_requests(requester_user_id,target,details)
      values(v_actor,v_target,orpon_private.require_text(p_payload->'details',3,2000)) returning * into v_request;
    v_id := v_request.id; v_result := orpon_private.verification_dto(v_request);
  when 'listVerifications', 'reviewQueue' then
    select coalesce(jsonb_agg(jsonb_build_object('cursor',r.id,'entity',orpon_private.verification_dto(r)) order by r.id),'[]')
      into v_rows from (select * from public.verification_requests where (v_cursor is null or id>v_cursor)
        and (p_payload->>'state' is null or state=p_payload->>'state')
        and ((p_command='listVerifications' and requester_user_id=v_actor)
          or (p_command='reviewQueue' and (v_admin or target->>'type'='FOOD_DONOR')))
        order by id limit v_limit+1) r;
    return orpon_private.page(v_rows,v_limit);
  when 'decideVerification' then
    v_id := (p_payload->>'id')::uuid; v_action := p_payload->>'action';
    v_reason := orpon_private.require_text(p_payload->'reason',3,1000);
    select * into v_request from public.verification_requests where id=v_id for update;
    if not found then raise exception 'NOT_FOUND'; end if;
    if v_request.requester_user_id=v_actor then raise exception 'FORBIDDEN'; end if;
    if (v_request.target->>'type'='FOOD_DONOR' and not v_food_review)
      or (v_request.target->>'type'<>'FOOD_DONOR' and not v_admin) then raise exception 'FORBIDDEN'; end if;
    if not exists(select 1 from public.profiles where user_id=v_request.requester_user_id and state='ACTIVE') then raise exception 'INELIGIBLE'; end if;
    if v_action='APPROVE' and v_request.state in ('PENDING','SUSPENDED') then v_state := 'APPROVED';
    elsif v_action='REJECT' and v_request.state='PENDING' then v_state := 'REJECTED';
    elsif v_action='SUSPEND' and v_request.state='APPROVED' then v_state := 'SUSPENDED';
    else raise exception 'CONFLICT'; end if;
    v_target := v_request.target; v_org_id := (v_target->>'organizationId')::uuid;
    if v_org_id is not null and not orpon_private.is_owner(v_request.requester_user_id,v_org_id) then raise exception 'INELIGIBLE'; end if;
    if v_target->>'type'='ROLE' and v_state in ('APPROVED','SUSPENDED') then
      v_role := v_target->>'requestedRole';
      if v_state='APPROVED' and v_role in ('FOOD_BUSINESS','NGO','COMMUNITY','SPONSOR') and not exists (
        select 1 from public.organizations o join public.organization_memberships m on m.organization_id=o.id
        where m.user_id=v_request.requester_user_id and m.state='ACTIVE' and o.verification_state='APPROVED'
          and (case o.type when 'BUSINESS' then 'FOOD_BUSINESS' else o.type end)=v_role) then raise exception 'INELIGIBLE'; end if;
      insert into public.role_grants(user_id,role,state,reviewed_by) values(v_request.requester_user_id,v_role,v_state,v_actor)
        on conflict(user_id,role) do update set state=excluded.state,reviewed_by=v_actor,updated_at=now();
    elsif v_target->>'type'='ORGANIZATION' then
      update public.organizations set verification_state=v_state,updated_at=now() where id=v_org_id;
    elsif v_target->>'type'='FOOD_DONOR' and v_state in ('APPROVED','SUSPENDED') then
      if v_org_id is not null and not exists(select 1 from public.organizations where id=v_org_id and verification_state='APPROVED' and type='BUSINESS') then raise exception 'INELIGIBLE'; end if;
      insert into public.food_donor_reviews(verification_id,user_id,organization_id,donor_class,state,reviewed_by,policy_version,synthetic)
        values(v_id,v_request.requester_user_id,v_org_id,v_target->>'donorClass',v_state,v_actor,'SYNTHETIC-P1',true)
        on conflict(verification_id) do update set state=excluded.state,reviewed_by=v_actor,updated_at=now();
    end if;
    update public.verification_requests set state=v_state,reason=v_reason,reviewed_by=v_actor,reviewed_at=now(),updated_at=now()
      where id=v_id returning * into v_request;
    v_result := orpon_private.verification_dto(v_request);
  when 'listUsers' then
    select coalesce(jsonb_agg(jsonb_build_object('cursor',p.user_id,'entity',orpon_private.user_dto(p)) order by p.user_id),'[]')
      into v_rows from (select * from public.profiles where (v_cursor is null or user_id>v_cursor)
        and (p_payload->>'state' is null or state=p_payload->>'state')
        and (p_payload->>'role' is null or orpon_private.roles(user_id) ? (p_payload->>'role'))
        order by user_id limit v_limit+1) p;
    return orpon_private.page(v_rows,v_limit);
  when 'actOnUser' then
    v_id := (p_payload->>'id')::uuid; v_action := p_payload->>'action';
    v_reason := orpon_private.require_text(p_payload->'reason',3,1000);
    if v_id=v_actor then raise exception 'FORBIDDEN'; end if;
    v_state := case v_action when 'SUSPEND' then 'SUSPENDED' when 'REINSTATE' then 'ACTIVE' else null end;
    if v_state is null then raise exception 'VALIDATION_ERROR'; end if;
    select * into v_profile from public.profiles where user_id=v_id for update;
    if not found then raise exception 'NOT_FOUND'; end if;
    if v_profile.state=v_state then raise exception 'CONFLICT'; end if;
    update public.profiles set state=v_state,updated_at=now() where user_id=v_id returning * into v_profile;
    v_result := orpon_private.user_dto(v_profile);
  else raise exception 'NOT_FOUND';
  end case;
  insert into public.audit_events(actor_id,event,entity_id,reason) values(v_actor,p_command,v_id,v_reason);
  if p_idempotency_key is not null then
    insert into orpon_private.idempotency(actor_id,command,key,payload,result) values(v_actor,p_command,p_idempotency_key,p_payload,v_result);
  end if;
  return v_result;
end $$;
