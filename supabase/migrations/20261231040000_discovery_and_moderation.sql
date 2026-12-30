alter table public.conversation_reports add column state text not null default 'OPEN' check(state in ('OPEN','MODERATED','CLOSED'));
alter table public.conversation_reports add column decision_reason text;
alter table public.conversation_reports add column reviewed_by uuid references public.profiles(user_id);
alter table public.conversation_reports add column reviewed_at timestamptz;
create index conversation_reports_queue on public.conversation_reports(state,id);

create function orpon_private.conversation_report_dto(r public.conversation_reports) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('id',r.id,'conversationId',r.conversation_id,'reason',r.reason,'state',r.state,'createdAt',orpon_private.stamp(r.created_at),'decisionReason',r.decision_reason)
$$;
create function public.orpon_completion(p_command text,p_payload jsonb default '{}',p_idempotency_key text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); lim integer:=coalesce((p_payload->>'limit')::integer,20); cursor_id uuid:=(p_payload->>'cursor')::uuid;
 org uuid; campaign uuid; rows jsonb; result jsonb; profile public.profiles; report public.conversation_reports; old orpon_private.idempotency; replay boolean:=false;
begin
 if jsonb_typeof(p_payload) is distinct from 'object' or lim not between 1 and 100 then raise exception 'VALIDATION_ERROR'; end if;
 if actor is not null then
  perform 1 from public.profiles where user_id=actor and state='ACTIVE' for share;
  if not found then raise exception 'FORBIDDEN'; end if;
 elsif p_command not in ('organizationReliability','campaignParticipants') then raise exception 'UNAUTHENTICATED'; end if;
 if p_command='getProfile' then
  perform orpon_private.assert_fields(p_payload,array[]::text[]);
  select * into profile from public.profiles where user_id=actor;
  return jsonb_build_object('userId',profile.user_id,'displayName',profile.display_name,'area',profile.area,'locale',profile.locale,'state',profile.state,'createdAt',orpon_private.stamp(profile.created_at),'updatedAt',orpon_private.stamp(profile.updated_at));
 elsif p_command='foodReviewQueue' then
  perform orpon_private.assert_fields(p_payload,array['limit','cursor']);
  if not exists(select 1 from public.reviewer_permissions where user_id=actor and food_review) then raise exception 'FORBIDDEN'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('cursor',x.id,'entity',orpon_private.listing_dto(x,actor)) order by x.id),'[]') into rows from
   (select * from public.listings where kind='FOOD' and status='PENDING_REVIEW' and cutoff>now() and (cursor_id is null or id>cursor_id) order by id limit lim+1) x;
  return orpon_private.page(rows,lim);
 elsif p_command='organizationReliability' then
  perform orpon_private.assert_fields(p_payload,array['id'],array['id']); org:=(p_payload->>'id')::uuid;
  if not exists(select 1 from public.organizations where id=org and verification_state='APPROVED') then raise exception 'NOT_FOUND'; end if;
  select jsonb_build_object('organizationId',org,'confirmed',count(*) filter(where c.state='CONFIRMED'),'failed',count(*) filter(where c.state='FAILED'),
   'cancelledBeforePickup',count(*) filter(where c.state in ('CANCELLED','EXPIRED') and c.picked_up_at is null),
   'scheduledPickups',count(*) filter(where c.picked_up_at is not null and t.schedule_end is not null),'onTimePickups',count(*) filter(where c.picked_up_at<=t.schedule_end),
   'synthetic',true,'definitions',jsonb_build_array('Synthetic allocation history for this organization as donor or recipient; each allocation is counted once.','On-time means pickup at or before its recorded schedule end; unscheduled pickups are excluded.','No history means a new or untested partner, not an unreliable partner. This is not a safety guarantee.')) into result
   from public.claims c join public.listings l on l.id=c.listing_id left join public.delivery_tasks t on t.claim_id=c.id where org in (c.organization_id,l.organization_id);
  return result;
 elsif p_command='myCampaigns' then
  perform orpon_private.assert_fields(p_payload,array['limit','cursor']);
  select coalesce(jsonb_agg(jsonb_build_object('cursor',x.id,'entity',orpon_private.campaign_dto(x)) order by x.id),'[]') into rows from
   (select ca.* from public.campaigns ca where (cursor_id is null or ca.id>cursor_id) and
    (orpon_private.member(actor,ca.organizer_org_id) or exists(select 1 from public.campaign_participants cp where cp.campaign_id=ca.id and orpon_private.member(actor,cp.organization_id))) order by ca.id limit lim+1) x;
  return orpon_private.page(rows,lim);
 elsif p_command='campaignParticipants' then
  perform orpon_private.assert_fields(p_payload,array['id','limit','cursor'],array['id']); campaign:=(p_payload->>'id')::uuid;
  -- Reuse campaign visibility before exposing its public organization roster.
  perform public.orpon_partnerships('getCampaign',jsonb_build_object('id',campaign));
  select coalesce(jsonb_agg(jsonb_build_object('cursor',x.organization_id,'entity',jsonb_build_object('organizationId',x.organization_id,'name',x.name,'state',x.state)) order by x.organization_id),'[]') into rows from
   (select cp.organization_id,cp.state,o.name from public.campaign_participants cp join public.organizations o on o.id=cp.organization_id
    where cp.campaign_id=campaign and o.verification_state='APPROVED' and (cp.state='JOINED' or orpon_private.campaign_member(actor,campaign))
    and (cursor_id is null or cp.organization_id>cursor_id) order by cp.organization_id limit lim+1) x;
  return orpon_private.page(rows,lim);
 elsif p_command in ('conversationReports','reportedMessages','decideConversationReport') then
  if not orpon_private.has_role(actor,'ADMIN') then raise exception 'FORBIDDEN'; end if;
  if p_command='conversationReports' then
   perform orpon_private.assert_fields(p_payload,array['limit','cursor']);
   select coalesce(jsonb_agg(jsonb_build_object('cursor',x.id,'entity',orpon_private.conversation_report_dto(x)) order by x.id),'[]') into rows from
    (select * from public.conversation_reports where (cursor_id is null or id>cursor_id) order by id limit lim+1) x;
   return orpon_private.page(rows,lim);
  end if;
  select * into report from public.conversation_reports where id=(p_payload->>'id')::uuid for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if p_command='reportedMessages' then
   perform orpon_private.assert_fields(p_payload,array['id','limit','cursor'],array['id']);
   select coalesce(jsonb_agg(jsonb_build_object('cursor',x.id,'entity',jsonb_build_object('id',x.id,'senderUserId',x.sender_user_id,'body',x.body,'createdAt',orpon_private.stamp(x.created_at))) order by x.id),'[]') into rows from
    (select * from public.messages where conversation_id=report.conversation_id and (cursor_id is null or id>cursor_id) order by id limit lim+1) x;
   insert into public.audit_events(actor_id,event,entity_id) values(actor,'REPORTED_MESSAGES_VIEWED',report.id);
   return orpon_private.page(rows,lim);
  end if;
  perform orpon_private.assert_fields(p_payload,array['id','action','reason'],array['id','action','reason']);
  if p_payload->>'action' not in ('MODERATE','CLOSE') then raise exception 'VALIDATION_ERROR'; end if;
  perform orpon_private.require_text(p_payload->'reason',3,1000);
  if p_idempotency_key is not null then
   if p_idempotency_key !~ '^[A-Za-z0-9_-]{8,128}$' then raise exception 'VALIDATION_ERROR'; end if;
   perform pg_advisory_xact_lock(hashtextextended(actor::text||'completion:'||p_command||p_idempotency_key,0));
   select * into old from orpon_private.idempotency where actor_id=actor and command='completion:'||p_command and key=p_idempotency_key;
   if found then if old.payload<>p_payload then raise exception 'CONFLICT'; end if; replay:=true; end if;
  end if;
  if not replay then
   if report.state='CLOSED' then raise exception 'CONFLICT'; end if;
   update public.conversation_reports set state=case p_payload->>'action' when 'CLOSE' then 'CLOSED' else 'MODERATED' end,decision_reason=p_payload->>'reason',reviewed_by=actor,reviewed_at=now() where id=report.id returning * into report;
   insert into public.audit_events(actor_id,event,entity_id,reason) values(actor,'CONVERSATION_REPORT_REVIEWED',report.id,p_payload->>'reason');
   result:=orpon_private.conversation_report_dto(report);
   if p_idempotency_key is not null then insert into orpon_private.idempotency(actor_id,command,key,payload,result) values(actor,'completion:'||p_command,p_idempotency_key,p_payload,result); end if;
  end if;
  return orpon_private.conversation_report_dto(report);
 end if;
 raise exception 'NOT_FOUND';
end $$;
revoke all on function public.orpon_completion(text,jsonb,text) from public,anon,authenticated;
grant execute on function public.orpon_completion(text,jsonb,text) to anon,authenticated;
revoke all on all functions in schema orpon_private from public,anon,authenticated;

-- Replacement editors receive these fields only when the caller owns the record.
alter function orpon_private.listing_dto(public.listings,uuid) rename to listing_dto_rescue;
create function orpon_private.listing_dto(l public.listings,p_actor uuid) returns jsonb language plpgsql stable set search_path='' as $$
declare result jsonb:=orpon_private.listing_dto_rescue(l,p_actor);
begin
 if orpon_private.listing_owner(p_actor,l) then result:=result||jsonb_build_object('editDetails',jsonb_build_object('organizationId',l.organization_id,'pickupPointId',l.pickup_point_id)); end if;
 return result;
end $$;
alter function orpon_private.need_dto(public.needs) rename to need_dto_rescue;
create function orpon_private.need_dto(n public.needs) returns jsonb language plpgsql stable set search_path='' as $$
declare result jsonb:=orpon_private.need_dto_rescue(n);
begin
 if orpon_private.need_owner(auth.uid(),n) then result:=result||jsonb_build_object('editDetails',jsonb_build_object('organizationId',n.organization_id,'assisted',n.assisted,'authorityConfirmed',n.authority_confirmed)); end if;
 return result;
end $$;
revoke all on all functions in schema orpon_private from public,anon,authenticated;
