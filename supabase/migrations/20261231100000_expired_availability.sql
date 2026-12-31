-- Expired uncollected reservations must not permanently lock availability slots.
create or replace function orpon_private.coordination_p4(p_command text,p_payload jsonb default '{}',p_idempotency_key text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); c public.conversations; m public.messages; n public.notifications; a public.volunteer_availability; p public.pickup_points; r public.recurrences;
 l public.listings; cl public.claims; candidate public.claims; partner public.partnerships; old orpon_private.idempotency;
 rows jsonb; result jsonb; donation jsonb; template jsonb; v_id uuid; org uuid; action text; reason text; replay boolean:=false;
 lim integer:=coalesce((p_payload->>'limit')::integer,20); cursor_id uuid:=(p_payload->>'cursor')::uuid; cursor_time timestamptz; latest timestamptz; starts timestamptz; ends timestamptz; period_seconds integer;
begin
 if jsonb_typeof(p_payload) is distinct from 'object' or lim not between 1 and 100 then raise exception 'VALIDATION_ERROR'; end if;
 if p_command<>'listPickupPoints' then
  if actor is null then raise exception 'UNAUTHENTICATED'; end if;
  perform 1 from public.profiles where user_id=actor and state='ACTIVE' for share;
  if not found then raise exception 'FORBIDDEN'; end if;
 end if;
 if p_idempotency_key is not null then
  if p_command like 'list%' or p_command='claimAlternatives' or p_idempotency_key !~ '^[A-Za-z0-9_-]{8,128}$' then raise exception 'VALIDATION_ERROR'; end if;
  perform pg_advisory_xact_lock(hashtextextended(actor::text||'p4:'||p_command||p_idempotency_key,0));
  select * into old from orpon_private.idempotency where actor_id=actor and command='p4:'||p_command and key=p_idempotency_key;
  if found then if old.payload<>p_payload then raise exception 'CONFLICT'; end if; replay:=true; end if;
 end if;
 if p_command='listNotifications' then
  perform orpon_private.assert_fields(p_payload,array['limit','cursor','unread']);
  select coalesce(jsonb_agg(jsonb_build_object('cursor',x.id,'entity',orpon_private.notification_dto(x)) order by x.id),'[]') into rows from
   (select * from public.notifications where recipient_id=actor and (cursor_id is null or id>cursor_id) and (p_payload->>'unread' is distinct from 'true' or read_at is null) order by id limit lim+1) x;
  return orpon_private.page(rows,lim);
 elsif p_command='readNotification' then
  perform orpon_private.assert_fields(p_payload,array['id'],array['id']);
  update public.notifications set read_at=coalesce(read_at,now()) where id=(p_payload->>'id')::uuid and recipient_id=actor returning * into n;
  if not found then raise exception 'NOT_FOUND'; end if;
  result:=orpon_private.notification_dto(n); v_id:=n.id;
 elsif p_command='listConversations' then
  perform orpon_private.assert_fields(p_payload,array['limit','cursor']);
  select coalesce(jsonb_agg(jsonb_build_object('cursor',x.id,'entity',orpon_private.conversation_dto(x,actor)) order by x.id),'[]') into rows from
   (select * from public.conversations y where (cursor_id is null or id>cursor_id) and orpon_private.conversation_member(actor,y) order by id limit lim+1) x;
  return orpon_private.page(rows,lim);
 elsif p_command='createConversation' then
  perform orpon_private.assert_fields(p_payload,array['contextType','contextId'],array['contextType','contextId']);
  c.context_type:=p_payload->>'contextType'; c.context_id:=(p_payload->>'contextId')::uuid;
  if not orpon_private.conversation_member(actor,c) then raise exception 'NOT_FOUND'; end if;
  insert into public.conversations(context_type,context_id) values(c.context_type,c.context_id) on conflict(context_type,context_id) do update set context_type=excluded.context_type returning * into c;
  result:=orpon_private.conversation_dto(c,actor); v_id:=c.id;
 elsif p_command in ('listMessages','createMessage','reportConversation','conversationAction') then
  select * into c from public.conversations where id=(p_payload->>'id')::uuid;
  if not found or not orpon_private.conversation_member(actor,c) then raise exception 'NOT_FOUND'; end if;
  if p_command='listMessages' then
   perform orpon_private.assert_fields(p_payload,array['id','limit','cursor'],array['id']);
   if cursor_id is not null then select created_at into cursor_time from public.messages where id=cursor_id and conversation_id=c.id; if not found then raise exception 'VALIDATION_ERROR'; end if; end if;
   select coalesce(jsonb_agg(jsonb_build_object('cursor',x.id,'entity',jsonb_build_object('id',x.id,'senderUserId',x.sender_user_id,'body',x.body,'createdAt',orpon_private.stamp(x.created_at))) order by x.created_at desc,x.id desc),'[]'),max(x.created_at) into rows,latest
    from (select * from public.messages where conversation_id=c.id and (cursor_id is null or (created_at,id)<(cursor_time,cursor_id)) order by created_at desc,id desc limit lim+1) x;
   if latest is not null then insert into public.conversation_preferences(conversation_id,user_id,read_at) values(c.id,actor,latest)
    on conflict(conversation_id,user_id) do update set read_at=greatest(public.conversation_preferences.read_at,excluded.read_at); end if;
   return orpon_private.page(rows,lim);
  elsif p_command='createMessage' then
   perform orpon_private.assert_fields(p_payload,array['id','body'],array['id','body']);
   if exists(select 1 from public.conversation_preferences cp join public.conversations cv on cv.id=cp.conversation_id where cp.conversation_id=c.id and cp.blocked and orpon_private.conversation_member(cp.user_id,cv)) then raise exception 'FORBIDDEN'; end if;
   if replay then select * into m from public.messages where id=(old.result->>'id')::uuid and sender_user_id=actor;
   else
    perform pg_advisory_xact_lock(hashtextextended('messages:'||actor::text,0));
    if (select count(*) from public.messages where sender_user_id=actor and created_at>now()-interval '1 minute')>=10 then raise exception 'RATE_LIMITED'; end if;
    insert into public.messages(conversation_id,sender_user_id,body) values(c.id,actor,orpon_private.require_text(p_payload->'body',1,2000)) returning * into m;
   end if;
   result:=jsonb_build_object('id',m.id,'senderUserId',m.sender_user_id,'body',m.body,'createdAt',orpon_private.stamp(m.created_at)); v_id:=m.id;
  elsif p_command='reportConversation' then
   perform orpon_private.assert_fields(p_payload,array['id','reason'],array['id','reason']); reason:=orpon_private.require_text(p_payload->'reason',3,1000);
   if replay then v_id:=(old.result->>'id')::uuid;
   else insert into public.conversation_reports(conversation_id,reporter_id,reason) values(c.id,actor,reason) returning id into v_id; end if;
   result:=jsonb_build_object('id',v_id);
  else
   perform orpon_private.assert_fields(p_payload,array['id','action'],array['id','action']); action:=p_payload->>'action';
   if action not in ('MUTE','BLOCK','UNMUTE','UNBLOCK') then raise exception 'VALIDATION_ERROR'; end if;
   insert into public.conversation_preferences(conversation_id,user_id) values(c.id,actor) on conflict do nothing;
   if not replay then update public.conversation_preferences set muted=case when action='MUTE' then true when action='UNMUTE' then false else muted end,
     blocked=case when action='BLOCK' then true when action='UNBLOCK' then false else blocked end where conversation_id=c.id and user_id=actor; end if;
   result:=orpon_private.conversation_dto(c,actor); v_id:=c.id;
  end if;
 elsif p_command in ('listAvailability','createAvailability','updateAvailability','deleteAvailability') then
  if not orpon_private.has_role(actor,'VOLUNTEER') then raise exception 'FORBIDDEN'; end if;
  perform pg_advisory_xact_lock(hashtextextended('volunteer:'||actor::text,0));
  if p_command='listAvailability' then
   perform orpon_private.assert_fields(p_payload,array['limit','cursor']);
   select coalesce(jsonb_agg(jsonb_build_object('cursor',x.id,'entity',orpon_private.availability_dto(x)) order by x.id),'[]') into rows from
    (select * from public.volunteer_availability where volunteer_id=actor and (cursor_id is null or id>cursor_id) order by id limit lim+1) x;
   return orpon_private.page(rows,lim);
  end if;
  if p_command in ('updateAvailability','deleteAvailability') then
   select * into a from public.volunteer_availability where id=(p_payload->>'id')::uuid and volunteer_id=actor for update;
   if not found then
    if replay and p_command='deleteAvailability' then return old.result; end if;
    raise exception 'NOT_FOUND';
   end if;
   if exists(select 1 from public.delivery_tasks dt join public.claims claim_row on claim_row.id=dt.claim_id where dt.assignee=actor and ((claim_row.state='RESERVED' and claim_row.reserved_until>now()) or claim_row.state in ('PICKED_UP','DELIVERED')) and (dt.schedule_start,dt.schedule_end) overlaps(a.starts_at,a.ends_at)) then raise exception 'CONFLICT'; end if;
  end if;
  if p_command='deleteAvailability' then
   perform orpon_private.assert_fields(p_payload,array['id'],array['id']); v_id:=a.id; delete from public.volunteer_availability where id=a.id; result:=jsonb_build_object('deleted',true);
  else
   perform orpon_private.assert_fields(p_payload,array['id','start','end','area','category','unit','quantity'],array['start','end','area','category','unit','quantity']);
   starts:=orpon_private.timestamp(p_payload->'start'); ends:=orpon_private.timestamp(p_payload->'end');
   if starts>=ends or ends<=now() then raise exception 'EXPIRED'; end if;
   if p_payload->>'category' not in ('PACKAGED_FOOD','PRODUCE','PREPARED_FOOD','CLOTHING','BOOKS','FURNITURE','HOUSEHOLD','WORKING_ELECTRONICS') then raise exception 'VALIDATION_ERROR'; end if;
   if not replay and exists(select 1 from public.volunteer_availability va where va.volunteer_id=actor and va.id is distinct from a.id and (va.starts_at,va.ends_at) overlaps(starts,ends)) then raise exception 'CONFLICT'; end if;
   if replay then select * into a from public.volunteer_availability where id=(old.result->>'id')::uuid and volunteer_id=actor;
   else
    if p_command='updateAvailability' then v_id:=a.id; delete from public.volunteer_availability where id=a.id; else v_id:=gen_random_uuid(); end if;
    insert into public.volunteer_availability(id,volunteer_id,starts_at,ends_at,area,category,unit,quantity)
     values(v_id,actor,starts,ends,orpon_private.require_text(p_payload->'area',2,120),p_payload->>'category',p_payload->>'unit',orpon_private.quantity(p_payload->'quantity',p_payload->>'unit')) returning * into a;
   end if;
   result:=orpon_private.availability_dto(a); v_id:=a.id;
  end if;
 elsif p_command in ('listPickupPoints','createPickupPoint','decidePickupPoint') then
  if p_command='listPickupPoints' then
   perform orpon_private.assert_fields(p_payload,array['limit','cursor']);
   select coalesce(jsonb_agg(jsonb_build_object('cursor',x.id,'entity',orpon_private.pickup_point_dto(x)) order by x.id),'[]') into rows from
    (select * from public.pickup_points where approved and (cursor_id is null or id>cursor_id) order by id limit lim+1) x;
   return orpon_private.page(rows,lim);
  elsif p_command='createPickupPoint' then
   perform orpon_private.assert_fields(p_payload,array['name','area','latitude','longitude','foodAllowed','publicManaged'],array['name','area','latitude','longitude','foodAllowed','publicManaged']);
   if p_payload->'publicManaged' is distinct from 'true'::jsonb or jsonb_typeof(p_payload->'foodAllowed') is distinct from 'boolean' or jsonb_typeof(p_payload->'latitude') is distinct from 'number' or jsonb_typeof(p_payload->'longitude') is distinct from 'number' then raise exception 'VALIDATION_ERROR'; end if;
   if replay then select * into p from public.pickup_points where id=(old.result->>'id')::uuid and proposed_by=actor;
   else insert into public.pickup_points(name,area,latitude,longitude,food_allowed,proposed_by) values(orpon_private.require_text(p_payload->'name',3,160),orpon_private.require_text(p_payload->'area',2,120),(p_payload->>'latitude')::numeric,(p_payload->>'longitude')::numeric,(p_payload->>'foodAllowed')::boolean,actor) returning * into p; end if;
  else
   if not orpon_private.has_role(actor,'ADMIN') then raise exception 'FORBIDDEN'; end if;
   perform orpon_private.assert_fields(p_payload,array['id','approve','reason'],array['id','approve','reason']);
   reason:=orpon_private.require_text(p_payload->'reason',3,1000);
   select * into p from public.pickup_points where id=(p_payload->>'id')::uuid for update;
   if not found then raise exception 'NOT_FOUND'; end if;
   if jsonb_typeof(p_payload->'approve') is distinct from 'boolean' then raise exception 'VALIDATION_ERROR'; end if;
   if p.food_allowed and not exists(select 1 from public.reviewer_permissions where user_id=actor and food_review) then raise exception 'FORBIDDEN'; end if;
   if not replay then update public.pickup_points set approved=(p_payload->>'approve')::boolean where id=p.id returning * into p; end if;
  end if;
  result:=orpon_private.pickup_point_dto(p); v_id:=p.id;
 elsif p_command in ('listRecurrences','createRecurrence','recurrenceAction') then
  if p_command='listRecurrences' then
   perform orpon_private.assert_fields(p_payload,array['limit','cursor']);
   select coalesce(jsonb_agg(jsonb_build_object('cursor',x.id,'entity',orpon_private.recurrence_dto(x)) order by x.id),'[]') into rows from
    (select * from public.recurrences y where (cursor_id is null or id>cursor_id) and orpon_private.recurrence_party(actor,y) order by id limit lim+1) x;
   return orpon_private.page(rows,lim);
  elsif p_command='createRecurrence' then
   perform orpon_private.assert_fields(p_payload,array['kind','organizationId','partnershipId','frequency','nextDue','template'],array['kind','frequency','nextDue','template']);
   org:=(p_payload->>'organizationId')::uuid;
   if org is not null and not orpon_private.member(actor,org) then raise exception 'FORBIDDEN'; end if;
   if p_payload->>'kind' not in ('DONATION','PARTNERSHIP') or p_payload->>'frequency' not in ('DAILY','WEEKLY') then raise exception 'VALIDATION_ERROR'; end if;
   if p_payload->>'kind'='PARTNERSHIP' then
    select * into partner from public.partnerships where id=(p_payload->>'partnershipId')::uuid;
    if not found or partner.state<>'ACCEPTED' or not orpon_private.partnership_party(actor,partner) or org is null or org not in (partner.requester_org_id,partner.recipient_org_id) then raise exception 'INELIGIBLE'; end if;
   elsif p_payload ? 'partnershipId' then raise exception 'VALIDATION_ERROR'; end if;
   template:=p_payload->'template';
   perform orpon_private.assert_fields(template,array['kind','title','description','category','unit','condition'],array['kind','title','description','category','unit']);
   perform orpon_private.require_text(template->'title',3,160); perform orpon_private.require_text(template->'description',3,3000);
   if template->>'kind' not in ('FOOD','ITEM') or template->>'category' not in ('PACKAGED_FOOD','PRODUCE','PREPARED_FOOD','CLOTHING','BOOKS','FURNITURE','HOUSEHOLD','WORKING_ELECTRONICS') then raise exception 'VALIDATION_ERROR'; end if;
   perform orpon_private.quantity('1',template->>'unit');
   if replay then select * into r from public.recurrences rr where rr.id=(old.result->>'id')::uuid and orpon_private.recurrence_party(actor,rr);
   else insert into public.recurrences(owner_id,organization_id,kind,partnership_id,frequency,next_due,template,state,proposed_by)
    values(actor,org,p_payload->>'kind',(p_payload->>'partnershipId')::uuid,p_payload->>'frequency',orpon_private.timestamp(p_payload->'nextDue'),template,case when p_payload->>'kind'='PARTNERSHIP' then 'PROPOSED' else 'ACTIVE' end,actor) returning * into r; end if;
   result:=orpon_private.recurrence_dto(r); v_id:=r.id;
  else
   perform orpon_private.assert_fields(p_payload,array['id','action','reason','donation'],array['id','action','reason']);
   action:=p_payload->>'action'; reason:=orpon_private.require_text(p_payload->'reason',3,1000);
   select * into r from public.recurrences where id=(p_payload->>'id')::uuid for update;
   if not found or not orpon_private.recurrence_party(actor,r) then raise exception 'NOT_FOUND'; end if;
   if not replay then
    if action='PAUSE' then
     if r.state<>'ACTIVE' then raise exception 'CONFLICT'; end if;
     update public.recurrences set state='PAUSED' where id=r.id returning * into r;
    elsif action='END' then
     if r.state='ENDED' then raise exception 'CONFLICT'; end if;
     update public.recurrences set state='ENDED' where id=r.id returning * into r;
    elsif action='RESUME' then
     if r.kind='DONATION' then
      if r.state<>'PAUSED' then raise exception 'CONFLICT'; end if;
      update public.recurrences set state='ACTIVE' where id=r.id returning * into r;
     else
      select * into partner from public.partnerships where id=r.partnership_id;
      if partner.state<>'ACCEPTED' then raise exception 'INELIGIBLE'; end if;
      if r.state='PAUSED' then update public.recurrences set state='PROPOSED',proposed_by=actor where id=r.id returning * into r;
      elsif r.state='PROPOSED' and r.proposed_by<>actor
       and ((orpon_private.member(r.proposed_by,partner.requester_org_id) and orpon_private.member(actor,partner.recipient_org_id))
        or (orpon_private.member(r.proposed_by,partner.recipient_org_id) and orpon_private.member(actor,partner.requester_org_id))) then
       update public.recurrences set state='ACTIVE' where id=r.id returning * into r;
      else raise exception 'FORBIDDEN'; end if;
     end if;
    elsif action='CREATE_DRAFT' then
     if not orpon_private.recurrence_owner(actor,r) or r.state<>'ACTIVE' or r.next_due>now() then raise exception 'INELIGIBLE'; end if;
     if r.partnership_id is not null and not exists(select 1 from public.partnerships where id=r.partnership_id and state='ACCEPTED') then raise exception 'INELIGIBLE'; end if;
     if (p_payload->'donation'->>'organizationId')::uuid is distinct from r.organization_id then raise exception 'FORBIDDEN'; end if;
     donation:=public.orpon_rescue('createDonation',p_payload->'donation');
     period_seconds:=case r.frequency when 'DAILY' then 86400 else 604800 end;
     update public.recurrences set next_due=next_due+make_interval(secs=>((floor(extract(epoch from(now()-next_due))/period_seconds)+1)*period_seconds)::double precision) where id=r.id returning * into r;
    else raise exception 'VALIDATION_ERROR'; end if;
   elsif old.result->'donation' is not null and old.result->'donation'<>'null'::jsonb then
    donation:=public.orpon_rescue('getDonation',jsonb_build_object('id',old.result->'donation'->>'id'));
   end if;
   result:=jsonb_build_object('recurrence',orpon_private.recurrence_dto(r),'donation',donation); v_id:=r.id;
  end if;
 elsif p_command in ('claimAlternatives','reassignClaim') then
  select li.* into l from public.listings li join public.claims ac on ac.listing_id=li.id where ac.id=(p_payload->>'id')::uuid for update of li;
  if not found then raise exception 'NOT_FOUND'; end if;
  select * into cl from public.claims where id=(p_payload->>'id')::uuid for update;
  if p_command='claimAlternatives' then
   perform orpon_private.assert_fields(p_payload,array['id','limit','cursor'],array['id']);
   if not orpon_private.listing_owner(actor,l) then raise exception 'NOT_FOUND'; end if;
   if cl.picked_up_at is not null or l.status<>'PUBLISHED' or l.cutoff<=now()+interval '30 minutes' then raise exception 'INELIGIBLE'; end if;
   select coalesce(jsonb_agg(jsonb_build_object('cursor',x.id,'entity',orpon_private.claim_dto(x)) order by x.id),'[]') into rows from
    (select * from public.claims ac where ac.listing_id=l.id and ac.state='REQUESTED' and ac.id<>cl.id and (cursor_id is null or ac.id>cursor_id)
      and exists(select 1 from public.profiles where user_id=ac.requester_user_id and state='ACTIVE') order by ac.id limit lim+1) x;
   return orpon_private.page(rows,lim);
  end if;
  action:=p_payload->>'action'; reason:=orpon_private.require_text(p_payload->'reason',3,1000);
  if action='DISPOSITION' then
   perform orpon_private.assert_fields(p_payload,array['id','action','disposition','reason'],array['id','action','disposition','reason']);
   if not orpon_private.has_role(actor,'ADMIN') or (l.kind='FOOD' and not exists(select 1 from public.reviewer_permissions where user_id=actor and food_review)) then raise exception 'FORBIDDEN'; end if;
   if cl.picked_up_at is null or cl.state not in ('FAILED','QUARANTINED') or p_payload->>'disposition' not in ('DISPOSE','RETURN_TO_DONOR','RETAIN_QUARANTINE') then raise exception 'INELIGIBLE'; end if;
   if not replay then
    insert into public.custody_dispositions(claim_id,reviewer_id,disposition,reason) values(cl.id,actor,p_payload->>'disposition',reason);
    update public.claims set state='QUARANTINED' where id=cl.id returning * into cl;
   end if;
   result:=orpon_private.claim_dto(cl);
  elsif action='REASSIGN' then
   perform orpon_private.assert_fields(p_payload,array['id','action','candidateClaimId','reason'],array['id','action','candidateClaimId','reason']);
   if not orpon_private.listing_owner(actor,l) then raise exception 'NOT_FOUND'; end if;
   if replay then select * into candidate from public.claims where id=(old.result->>'id')::uuid; result:=orpon_private.claim_dto(candidate);
   else
    if cl.picked_up_at is not null or cl.state not in ('RESERVED','EXPIRED','CANCELLED') then raise exception 'INELIGIBLE'; end if;
    select * into candidate from public.claims where id=(p_payload->>'candidateClaimId')::uuid and listing_id=l.id and state='REQUESTED' for update;
    if not found or candidate.id=cl.id then raise exception 'NOT_FOUND'; end if;
    if cl.state='RESERVED' then
     if cl.reserved_until>now() then perform public.orpon_rescue('claimAction',jsonb_build_object('id',cl.id,'action','CANCEL','reason',reason));
     else update public.claims set state='EXPIRED' where id=cl.id; end if;
    end if;
    result:=public.orpon_rescue('claimAction',jsonb_build_object('id',candidate.id,'action','APPROVE','reason',reason));
   end if;
  else raise exception 'VALIDATION_ERROR'; end if;
  v_id:=cl.id;
 else raise exception 'NOT_FOUND'; end if;
 if result is null then raise exception 'NOT_FOUND'; end if;
 if not replay then
  insert into public.audit_events(actor_id,event,entity_id,reason) values(actor,'p4:'||p_command,v_id,reason);
  if p_idempotency_key is not null then insert into orpon_private.idempotency(actor_id,command,key,payload,result) values(actor,'p4:'||p_command,p_idempotency_key,p_payload,result); end if;
 end if;
 return result;
end $$;
revoke all on function orpon_private.coordination_p4(text,jsonb,text) from public,anon,authenticated;
