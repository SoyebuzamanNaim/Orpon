-- Keep existing seven-person namespaces valid while completing applicable demo roles.
alter function public.orpon_seed_demo(jsonb) rename to seed_foundation;
alter function public.seed_foundation(jsonb) set schema orpon_private;
revoke all on function orpon_private.seed_foundation(jsonb) from public,anon,authenticated,service_role;
create function public.orpon_seed_demo(p_accounts jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb; k text; u uuid; org uuid; kind text; count_extra integer:=0;
begin
 if auth.role() is distinct from 'service_role' then raise exception 'FORBIDDEN'; end if;
 result:=orpon_private.seed_foundation(p_accounts-array['sponsor','community','handler']);
 for k in select unnest(array['sponsor','community','handler']) loop
  if not p_accounts ? k then continue; end if;
  u:=(p_accounts->>k)::uuid;
  if not exists(select 1 from auth.users au join public.profiles p on p.user_id=au.id where au.id=u and au.email like '%@demo.orpon.test' and p.state='ACTIVE') then raise exception 'INELIGIBLE'; end if;
  if k='handler' then
   insert into public.role_grants(user_id,role,state) values(u,'VOLUNTEER','APPROVED') on conflict do nothing;
   insert into public.reviewer_permissions(user_id,food_review,synthetic) values(u,true,true) on conflict do nothing;
  else
   kind:=upper(k);
   select id into org from public.organizations where created_by=u and name='Synthetic '||k order by created_at,id limit 1;
   if org is null then
    insert into public.organizations(created_by,name,type,description,area,capabilities,verification_state) values(u,'Synthetic '||k,kind,'Fictional Orpon demo organization. No real operations.','Demo North',array['PACKAGING'],'APPROVED') returning id into org;
   end if;
   insert into public.organization_memberships(organization_id,user_id,role,state) values(org,u,'OWNER','ACTIVE') on conflict do nothing;
  end if;
  insert into public.audit_events(actor_id,event,entity_id,reason) select null,'DEMO_SEED',u,'Authorized synthetic persona; no real qualification or dispatch.' where not exists(select 1 from public.audit_events where event='DEMO_SEED' and entity_id=u);
  count_extra:=count_extra+1;
 end loop;
 return jsonb_build_object('synthetic',true,'accounts',7+count_extra);
end $$;
revoke all on function public.orpon_seed_demo(jsonb) from public,anon,authenticated;
grant execute on function public.orpon_seed_demo(jsonb) to service_role;

alter function public.orpon_partnerships(text,jsonb,text) rename to partnerships_p3;
alter function public.partnerships_p3(text,jsonb,text) set schema orpon_private;
revoke all on function orpon_private.partnerships_p3(text,jsonb,text) from public,anon,authenticated;
create function public.orpon_partnerships(p_command text,p_payload jsonb default '{}',p_idempotency_key text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); rows jsonb; lim integer; cursor_id uuid;
begin
 if p_command<>'listCampaigns' then return orpon_private.partnerships_p3(p_command,p_payload,p_idempotency_key); end if;
 if actor is not null and not exists(select 1 from public.profiles where user_id=actor and state='ACTIVE') then raise exception 'FORBIDDEN'; end if;
 perform orpon_private.assert_fields(p_payload,array['limit','cursor','search','category','organizationId']);
 lim:=coalesce((p_payload->>'limit')::integer,20); cursor_id:=(p_payload->>'cursor')::uuid;
 if lim not between 1 and 100 then raise exception 'VALIDATION_ERROR'; end if;
 select coalesce(jsonb_agg(jsonb_build_object('cursor',x.id,'entity',orpon_private.campaign_dto(x)) order by x.id),'[]') into rows from
  (select c.* from public.campaigns c join public.organizations o on o.id=c.organizer_org_id where c.status in ('ACTIVE','CLOSED','COMPLETED') and o.verification_state='APPROVED' and (cursor_id is null or c.id>cursor_id)
   and (p_payload->>'search' is null or position(lower(p_payload->>'search') in lower(c.title||' '||c.objective))>0)
   and (p_payload->>'organizationId' is null or c.organizer_org_id=(p_payload->>'organizationId')::uuid)
   and (p_payload->>'category' is null or exists(select 1 from public.campaign_targets t where t.campaign_id=c.id and t.category=p_payload->>'category')) order by c.id limit lim+1) x;
 return orpon_private.page(rows,lim);
end $$;
revoke all on function public.orpon_partnerships(text,jsonb,text) from public,anon,authenticated;
grant execute on function public.orpon_partnerships(text,jsonb,text) to anon,authenticated;

alter function public.orpon_completion(text,jsonb,text) rename to completion_coordination;
alter function public.completion_coordination(text,jsonb,text) set schema orpon_private;
revoke all on function orpon_private.completion_coordination(text,jsonb,text) from public,anon,authenticated;
create function public.orpon_completion(p_command text,p_payload jsonb default '{}',p_idempotency_key text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); rows jsonb; lim integer; cursor_id uuid; entity uuid; entity_ids uuid[]; cursor_time timestamptz; task public.delivery_tasks; claim public.claims; listing public.listings;
begin
 if p_command not in ('myCampaigns','entityHistory','auditEvents') then return orpon_private.completion_coordination(p_command,p_payload,p_idempotency_key); end if;
 if actor is null then raise exception 'UNAUTHENTICATED'; end if;
 if not exists(select 1 from public.profiles where user_id=actor and state='ACTIVE') then raise exception 'FORBIDDEN'; end if;
 lim:=coalesce((p_payload->>'limit')::integer,20); cursor_id:=(p_payload->>'cursor')::uuid;
 if lim not between 1 and 100 then raise exception 'VALIDATION_ERROR'; end if;
 if p_command='myCampaigns' then
  perform orpon_private.assert_fields(p_payload,array['limit','cursor','search','category','organizationId']);
  entity:=(p_payload->>'organizationId')::uuid;
  if entity is not null and not orpon_private.member(actor,entity) then raise exception 'NOT_FOUND'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('cursor',x.id,'entity',orpon_private.campaign_dto(x)) order by x.id),'[]') into rows from
   (select c.* from public.campaigns c where (cursor_id is null or c.id>cursor_id)
    and (orpon_private.member(actor,c.organizer_org_id) or exists(select 1 from public.campaign_participants cp where cp.campaign_id=c.id and orpon_private.member(actor,cp.organization_id)))
    and (entity is null or c.organizer_org_id=entity or exists(select 1 from public.campaign_participants cp where cp.campaign_id=c.id and cp.organization_id=entity))
    and (p_payload->>'search' is null or position(lower(p_payload->>'search') in lower(c.title||' '||c.objective))>0)
    and (p_payload->>'category' is null or exists(select 1 from public.campaign_targets t where t.campaign_id=c.id and t.category=p_payload->>'category')) order by c.id limit lim+1) x;
  return orpon_private.page(rows,lim);
 elsif p_command='auditEvents' then
  perform orpon_private.assert_fields(p_payload,array['limit','cursor','entityId']);
  if not orpon_private.has_role(actor,'ADMIN') then raise exception 'FORBIDDEN'; end if;
  entity:=(p_payload->>'entityId')::uuid;
  if entity is not null then entity_ids:=array[entity]; end if;
 else
  perform orpon_private.assert_fields(p_payload,array['limit','cursor','entityType','entityId'],array['entityType','entityId']);
  entity:=(p_payload->>'entityId')::uuid;
  if p_payload->>'entityType'='DONATION' then
   select * into listing from public.listings where id=entity;
   if not found or not orpon_private.listing_owner(actor,listing) then raise exception 'NOT_FOUND'; end if;
   entity_ids:=array[entity];
  elsif p_payload->>'entityType' in ('CLAIM','TASK') then
   if p_payload->>'entityType'='TASK' then
    select * into task from public.delivery_tasks where id=entity;
    select * into claim from public.claims where id=task.claim_id;
   else select * into claim from public.claims where id=entity; select * into task from public.delivery_tasks where claim_id=claim.id; end if;
   select * into listing from public.listings where id=claim.listing_id;
   if claim.id is null or (orpon_private.claim_party(actor,claim,listing) or task.assignee=actor) is not true then raise exception 'NOT_FOUND'; end if;
   entity_ids:=array_remove(array[claim.id,task.id],null);
  else raise exception 'VALIDATION_ERROR'; end if;
 end if;
 if cursor_id is not null then
  select a.created_at into cursor_time from public.audit_events a where a.id=cursor_id and (entity_ids is null or a.entity_id=any(entity_ids));
  if not found then raise exception 'CONFLICT'; end if;
 end if;
 select coalesce(jsonb_agg(jsonb_build_object('cursor',x.id,'entity',jsonb_build_object('id',x.id,'event',x.event,'reason',x.reason,'createdAt',orpon_private.stamp(x.created_at))||case when p_command='auditEvents' then jsonb_build_object('actorUserId',x.actor_id) else '{}'::jsonb end) order by x.created_at desc,x.id desc),'[]') into rows from
  (select a.* from public.audit_events a where (entity_ids is null or a.entity_id=any(entity_ids)) and (cursor_id is null or (a.created_at,a.id)<(cursor_time,cursor_id)) order by a.created_at desc,a.id desc limit lim+1) x;
 return orpon_private.page(rows,lim);
end $$;
revoke all on function public.orpon_completion(text,jsonb,text) from public,anon,authenticated;
grant execute on function public.orpon_completion(text,jsonb,text) to anon,authenticated;
revoke all on all functions in schema orpon_private from public,anon,authenticated,service_role;
