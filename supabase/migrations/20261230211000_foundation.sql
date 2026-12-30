create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 100),
  area text check (char_length(btrim(area)) between 2 and 120),
  locale text not null default 'en' check (locale = 'en'),
  state text not null default 'ACTIVE' check (state in ('ACTIVE', 'SUSPENDED')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.role_grants (
  user_id uuid references public.profiles(user_id) on delete cascade,
  role text check (role in ('INDIVIDUAL','FOOD_BUSINESS','NGO','COMMUNITY','VOLUNTEER','SPONSOR','ADMIN')),
  state text not null check (state in ('APPROVED','SUSPENDED')),
  reviewed_by uuid references public.profiles(user_id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  primary key (user_id, role)
);
create table public.reviewer_permissions (
  user_id uuid primary key references public.profiles(user_id) on delete cascade,
  food_review boolean not null default false,
  synthetic boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references public.profiles(user_id),
  name text not null check (char_length(btrim(name)) between 2 and 160),
  type text not null check (type in ('BUSINESS','NGO','COMMUNITY','SPONSOR')),
  description text not null check (char_length(description) <= 2000),
  area text not null check (char_length(btrim(area)) between 2 and 120),
  capabilities text[] not null default '{}',
  verification_state text not null default 'PENDING' check (verification_state in ('PENDING','APPROVED','REJECTED','SUSPENDED')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.organization_memberships (
  organization_id uuid references public.organizations(id) on delete cascade,
  user_id uuid references public.profiles(user_id) on delete cascade,
  role text not null check (role in ('OWNER','STAFF')),
  state text not null check (state in ('PENDING','ACTIVE','REVOKED')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);
create index organization_memberships_user on public.organization_memberships(user_id, state);
create index organizations_directory on public.organizations(verification_state, type, id);
create table public.verification_requests (
  id uuid primary key default gen_random_uuid(),
  requester_user_id uuid not null references public.profiles(user_id),
  target jsonb not null check (jsonb_typeof(target) = 'object'),
  details text not null check (char_length(btrim(details)) between 3 and 2000),
  evidence_ids uuid[] not null default '{}' check (cardinality(evidence_ids) = 0),
  state text not null default 'PENDING' check (state in ('PENDING','APPROVED','REJECTED','SUSPENDED')),
  reason text check (char_length(btrim(reason)) between 3 and 1000),
  reviewed_by uuid references public.profiles(user_id), reviewed_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create unique index verification_one_pending on public.verification_requests(requester_user_id, target) where state = 'PENDING';
create index verification_queue on public.verification_requests(state, id);
create table public.food_donor_reviews (
  verification_id uuid primary key references public.verification_requests(id),
  user_id uuid not null references public.profiles(user_id), organization_id uuid references public.organizations(id),
  donor_class text not null check (donor_class in ('HOUSEHOLD_PACKAGED','HOUSEHOLD_PRODUCE','HOUSEHOLD_PREPARED','BUSINESS_SURPLUS')),
  state text not null check (state in ('APPROVED','SUSPENDED')),
  reviewed_by uuid not null references public.profiles(user_id), policy_version text not null,
  synthetic boolean not null check (synthetic),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.audit_events (
  id uuid primary key default gen_random_uuid(), actor_id uuid references public.profiles(user_id),
  event text not null, entity_id uuid not null, reason text,
  created_at timestamptz not null default now()
);
create index audit_entity on public.audit_events(entity_id, created_at);
create table orpon_private.idempotency (
  actor_id uuid not null references public.profiles(user_id), command text not null, key text not null,
  payload jsonb not null, result jsonb not null, created_at timestamptz not null default now(),
  primary key (actor_id, command, key)
);

-- User-scoped requests use the checked RPC below. No direct table path may bypass it.
alter table public.profiles enable row level security;
alter table public.role_grants enable row level security;
alter table public.reviewer_permissions enable row level security;
alter table public.organizations enable row level security;
alter table public.organization_memberships enable row level security;
alter table public.verification_requests enable row level security;
alter table public.food_donor_reviews enable row level security;
alter table public.audit_events enable row level security;
alter table orpon_private.idempotency enable row level security;
revoke all on public.profiles, public.role_grants, public.reviewer_permissions,
  public.organizations, public.organization_memberships, public.verification_requests,
  public.food_donor_reviews, public.audit_events from public, anon, authenticated;

create function orpon_private.stamp(p_time timestamptz) returns text
language sql immutable strict set search_path = '' as $$
  select to_char(p_time at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')
$$;
create function orpon_private.require_text(p_value jsonb, p_min integer, p_max integer) returns text
language plpgsql immutable set search_path = '' as $$
declare v text;
begin
  if jsonb_typeof(p_value) is distinct from 'string' then raise exception 'VALIDATION_ERROR'; end if;
  v := btrim(p_value #>> '{}');
  if char_length(v) < p_min or char_length(v) > p_max then raise exception 'VALIDATION_ERROR'; end if;
  return v;
end $$;
create function orpon_private.capabilities(p_value jsonb) returns text[]
language plpgsql immutable set search_path = '' as $$
declare v text[];
begin
  if jsonb_typeof(p_value) is distinct from 'array' then raise exception 'VALIDATION_ERROR'; end if;
  if jsonb_array_length(p_value) > 20 then raise exception 'VALIDATION_ERROR'; end if;
  select coalesce(array_agg(orpon_private.require_text(x, 1, 80)), '{}') into v from jsonb_array_elements(p_value) x;
  return v;
end $$;
create function orpon_private.has_role(p_user uuid, p_role text) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from public.role_grants r join public.profiles p on p.user_id=r.user_id
    where r.user_id=p_user and r.role=p_role and r.state='APPROVED' and p.state='ACTIVE')
$$;
create function orpon_private.is_owner(p_user uuid, p_org uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from public.organization_memberships m where m.user_id=p_user
    and m.organization_id=p_org and m.role='OWNER' and m.state='ACTIVE')
$$;
create function orpon_private.roles(p_user uuid) returns jsonb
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
  ) r
$$;
create function orpon_private.organization_dto(p_org public.organizations, p_private boolean default false) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id',p_org.id,'name',p_org.name,'type',p_org.type,
    'description',p_org.description,'area',p_org.area,'capabilities',p_org.capabilities,
    'verificationState',p_org.verification_state) || case when not p_private then '{}'::jsonb else
    jsonb_build_object('createdAt',orpon_private.stamp(p_org.created_at),'updatedAt',orpon_private.stamp(p_org.updated_at),
      'memberships',(select coalesce(jsonb_agg(jsonb_build_object('organizationId',m.organization_id,
        'userId',m.user_id,'role',m.role,'state',m.state) order by m.user_id),'[]')
        from public.organization_memberships m where m.organization_id=p_org.id)) end
$$;
create function orpon_private.verification_dto(p_request public.verification_requests) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id',p_request.id,'requesterUserId',p_request.requester_user_id,
    'target',p_request.target,'details',p_request.details,'evidenceIds',p_request.evidence_ids,
    'state',p_request.state,'reason',p_request.reason,'reviewedBy',p_request.reviewed_by,
    'reviewedAt',orpon_private.stamp(p_request.reviewed_at),
    'createdAt',orpon_private.stamp(p_request.created_at),'updatedAt',orpon_private.stamp(p_request.updated_at))
$$;
create function orpon_private.user_dto(p_profile public.profiles) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('userId',p_profile.user_id,'displayName',p_profile.display_name,
    'state',p_profile.state,'roles',orpon_private.roles(p_profile.user_id),
    'createdAt',orpon_private.stamp(p_profile.created_at),'updatedAt',orpon_private.stamp(p_profile.updated_at))
$$;
create function orpon_private.page(p_rows jsonb, p_limit integer) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('data',coalesce((select jsonb_agg(x->'entity' order by n)
    from jsonb_array_elements(p_rows) with ordinality a(x,n) where n<=p_limit),'[]'),
    'meta',jsonb_build_object('nextCursor',case when jsonb_array_length(p_rows)>p_limit
      then p_rows->(p_limit-1)->>'cursor' else null end))
$$;
create function orpon_private.on_signup() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_name text;
begin
  v_name := left(coalesce(nullif(btrim(new.raw_user_meta_data->>'displayName'),''),'Member'),100);
  insert into public.profiles(user_id,display_name) values(new.id,v_name);
  insert into public.role_grants(user_id,role,state) values(new.id,'INDIVIDUAL','APPROVED');
  insert into public.audit_events(actor_id,event,entity_id) values(new.id,'ACCOUNT_CREATED',new.id);
  return new;
end $$;
create trigger orpon_auth_signup after insert on auth.users for each row execute function orpon_private.on_signup();

-- No user metadata, service-role key, caller-supplied actor or dynamic SQL is used here.
create function public.orpon_foundation(p_command text, p_payload jsonb default '{}', p_idempotency_key text default null)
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
    if p_command not in ('decideVerification','actOnUser') or p_idempotency_key !~ '^[A-Za-z0-9_-]{8,128}$' then
      raise exception 'VALIDATION_ERROR';
    end if;
    perform pg_advisory_xact_lock(hashtextextended(v_actor::text||p_command||p_idempotency_key,0));
    select * into v_old from orpon_private.idempotency where actor_id=v_actor and command=p_command and key=p_idempotency_key;
    if found then
      if v_old.payload<>p_payload then raise exception 'CONFLICT'; end if;
      if p_command='decideVerification' and (((v_old.result->'target'->>'type')='FOOD_DONOR' and not v_food_review)
        or ((v_old.result->'target'->>'type')<>'FOOD_DONOR' and not v_admin)) then raise exception 'FORBIDDEN'; end if;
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
revoke all on function public.orpon_foundation(text,jsonb,text) from public;
grant execute on function public.orpon_foundation(text,jsonb,text) to anon, authenticated;
