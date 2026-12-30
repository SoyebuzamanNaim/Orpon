create table public.conversations (
  id uuid primary key default gen_random_uuid(), context_type text not null check(context_type in ('CLAIM','TASK','PARTNERSHIP','CAMPAIGN')),
  context_id uuid not null, created_at timestamptz not null default now(), unique(context_type,context_id)
);
create table public.messages (
  id uuid primary key default gen_random_uuid(), conversation_id uuid not null references public.conversations(id), sender_user_id uuid not null references public.profiles(user_id),
  body text not null check(char_length(btrim(body)) between 1 and 2000), created_at timestamptz not null default now()
);
create index messages_context_time on public.messages(conversation_id,created_at,id);
create table public.conversation_preferences (
  conversation_id uuid references public.conversations(id), user_id uuid references public.profiles(user_id), muted boolean not null default false, blocked boolean not null default false,
  read_at timestamptz, primary key(conversation_id,user_id)
);
create table public.conversation_reports (
  id uuid primary key default gen_random_uuid(), conversation_id uuid not null references public.conversations(id), reporter_id uuid not null references public.profiles(user_id),
  reason text not null, created_at timestamptz not null default now()
);
create table public.volunteer_availability (
  id uuid primary key default gen_random_uuid(), volunteer_id uuid not null references public.profiles(user_id),
  starts_at timestamptz not null, ends_at timestamptz not null check(ends_at>starts_at), area text not null, category text not null, unit text not null,
  quantity numeric(12,3) not null check(quantity>0)
);
create index volunteer_slots on public.volunteer_availability(volunteer_id,starts_at,ends_at);
alter table public.pickup_points add column proposed_by uuid references public.profiles(user_id);
create table public.recurrences (
  id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.profiles(user_id), organization_id uuid references public.organizations(id),
  kind text not null check(kind in ('DONATION','PARTNERSHIP')), partnership_id uuid references public.partnerships(id),
  frequency text not null check(frequency in ('DAILY','WEEKLY')), next_due timestamptz not null, template jsonb not null,
  state text not null check(state in ('PROPOSED','ACTIVE','PAUSED','ENDED')), proposed_by uuid not null references public.profiles(user_id),
  check((kind='PARTNERSHIP')=(partnership_id is not null))
);
create table public.custody_dispositions (
  id uuid primary key default gen_random_uuid(), claim_id uuid not null unique references public.claims(id), reviewer_id uuid not null references public.profiles(user_id),
  disposition text not null check(disposition in ('DISPOSE','RETURN_TO_DONOR','RETAIN_QUARANTINE')), reason text not null, created_at timestamptz not null default now()
);
do $$ declare t text; begin
  foreach t in array array['conversations','messages','conversation_preferences','conversation_reports','volunteer_availability','recurrences','custody_dispositions'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public,anon,authenticated',t);
  end loop;
end $$;
create function orpon_private.conversation_member(actor uuid,c public.conversations) returns boolean language plpgsql stable set search_path='' as $$
declare claim_row public.claims; listing_row public.listings; partner_row public.partnerships; task_row public.delivery_tasks; begin
 if not exists(select 1 from public.profiles where user_id=actor and state='ACTIVE') then return false; end if;
 if c.context_type in ('CLAIM','TASK') then
  if c.context_type='CLAIM' then select * into claim_row from public.claims where id=c.context_id;
  else select * into task_row from public.delivery_tasks where id=c.context_id; select * into claim_row from public.claims where id=task_row.claim_id; end if;
  if claim_row.id is null then return false; end if;
  select * into listing_row from public.listings where id=claim_row.listing_id;
  return orpon_private.claim_party(actor,claim_row,listing_row) or exists(select 1 from public.delivery_tasks where claim_id=claim_row.id and assignee=actor);
 elsif c.context_type='PARTNERSHIP' then
  select * into partner_row from public.partnerships where id=c.context_id;
  return partner_row.id is not null and orpon_private.partnership_party(actor,partner_row);
 elsif c.context_type='CAMPAIGN' then return orpon_private.campaign_member(actor,c.context_id);
 end if;
 return false;
end $$;
create function orpon_private.conversation_dto(c public.conversations,actor uuid) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('id',c.id,'contextType',c.context_type,'contextId',c.context_id,'unreadCount',
  (select count(*) from public.messages m where m.conversation_id=c.id and m.sender_user_id<>actor and m.created_at>coalesce((select read_at from public.conversation_preferences where conversation_id=c.id and user_id=actor),'-infinity'::timestamptz)))
$$;
create function orpon_private.notification_dto(n public.notifications) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('id',n.id,'eventType',n.event_type,'entityId',n.entity_id,'critical',n.critical,'readAt',orpon_private.stamp(n.read_at),'resolvedAt',orpon_private.stamp(n.resolved_at),'createdAt',orpon_private.stamp(n.created_at))
$$;
create function orpon_private.availability_dto(a public.volunteer_availability) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('id',a.id,'start',orpon_private.stamp(a.starts_at),'end',orpon_private.stamp(a.ends_at),'area',a.area,'category',a.category,'unit',a.unit,'quantity',a.quantity)
$$;
create function orpon_private.pickup_point_dto(p public.pickup_points) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('id',p.id,'name',p.name,'area',p.area,'latitude',p.latitude,'longitude',p.longitude,'foodAllowed',p.food_allowed,'approved',p.approved,'synthetic',true)
$$;
create function orpon_private.recurrence_dto(r public.recurrences) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('id',r.id,'kind',r.kind,'organizationId',r.organization_id,'partnershipId',r.partnership_id,'frequency',r.frequency,'nextDue',orpon_private.stamp(r.next_due),'template',r.template,'state',r.state)
$$;
create function orpon_private.recurrence_owner(actor uuid,r public.recurrences) returns boolean language sql stable set search_path='' as $$
 select (r.organization_id is null and r.owner_id=actor) or orpon_private.member(actor,r.organization_id)
$$;
create function orpon_private.recurrence_party(actor uuid,r public.recurrences) returns boolean language sql stable set search_path='' as $$
 select orpon_private.recurrence_owner(actor,r) or exists(select 1 from public.partnerships p where p.id=r.partnership_id and orpon_private.partnership_party(actor,p))
$$;
create function orpon_private.claim_fairness() returns trigger language plpgsql set search_path='' as $$ begin
 perform pg_advisory_xact_lock(hashtextextended('fairness:'||new.requester_user_id::text,0));
 if (select count(*) from public.claims where requester_user_id=new.requester_user_id and (state='REQUESTED' or (state='RESERVED' and reserved_until>now()) or state in ('PICKED_UP','DELIVERED')))>=20
  or (select count(*) from public.claims where requester_user_id=new.requester_user_id and state='CONFIRMED' and confirmed_at>now()-interval '1 day')>=50 then raise exception 'RATE_LIMITED'; end if;
 return new;
end $$;
create trigger claim_fairness before insert on public.claims for each row execute function orpon_private.claim_fairness();
create function orpon_private.check_volunteer_slot() returns trigger language plpgsql set search_path='' as $$
declare c public.claims; l public.listings; begin
 select * into c from public.claims where id=new.claim_id;
 if c.method<>'VOLUNTEER' or new.assignee is null then return new; end if;
 select * into l from public.listings where id=c.listing_id;
 perform pg_advisory_xact_lock(hashtextextended('volunteer:'||new.assignee::text,0));
 if not orpon_private.has_role(new.assignee,'VOLUNTEER') or new.schedule_start is null or new.schedule_end is null
  or not exists(select 1 from public.volunteer_availability where volunteer_id=new.assignee and starts_at<=new.schedule_start and ends_at>=new.schedule_end and area=l.area and category=l.category and unit=l.unit and quantity>=c.quantity)
  or exists(select 1 from public.delivery_tasks dt join public.claims cl on cl.id=dt.claim_id where dt.id<>new.id and dt.assignee=new.assignee and cl.state in ('RESERVED','PICKED_UP','DELIVERED') and (dt.schedule_start,dt.schedule_end) overlaps(new.schedule_start,new.schedule_end)) then raise exception 'INELIGIBLE'; end if;
 return new;
end $$;
create trigger volunteer_slot before insert or update of assignee,schedule_start,schedule_end on public.delivery_tasks for each row execute function orpon_private.check_volunteer_slot();
create function orpon_private.resolve_recall_alerts() returns trigger language plpgsql set search_path='' as $$ begin
 if new.state='RESOLVED' and old.state<>'RESOLVED' then update public.notifications set resolved_at=now() where entity_id=new.batch_id and critical and event_type in ('FOOD_QUARANTINED','FOOD_RECALLED'); end if;
 return new;
end $$;
create trigger resolve_recall_alerts after update on public.incidents for each row execute function orpon_private.resolve_recall_alerts();
create function public.orpon_coordination(p_command text,p_payload jsonb default '{}',p_idempotency_key text default null) returns jsonb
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
   if exists(select 1 from public.delivery_tasks dt join public.claims claim_row on claim_row.id=dt.claim_id where dt.assignee=actor and claim_row.state in ('RESERVED','PICKED_UP','DELIVERED') and (dt.schedule_start,dt.schedule_end) overlaps(a.starts_at,a.ends_at)) then raise exception 'CONFLICT'; end if;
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
revoke all on function public.orpon_coordination(text,jsonb,text) from public,anon,authenticated;
grant execute on function public.orpon_coordination(text,jsonb,text) to anon,authenticated;
create function orpon_private.coordination_events() returns trigger language plpgsql set search_path='' as $$
declare recipient uuid; orgs uuid[]; listing_row public.listings; begin
 if tg_table_name='partnerships' then
  orgs:=array[new.requester_org_id,new.recipient_org_id];
  for recipient in select user_id from public.organization_memberships where organization_id=any(orgs) and state='ACTIVE' loop
   perform orpon_private.notify(recipient,'partnership:'||new.id||':'||new.state,'PARTNERSHIP_'||new.state,new.id);
  end loop;
 elsif tg_table_name='campaign_participants' then
  for recipient in select user_id from public.organization_memberships where organization_id=new.organization_id and state='ACTIVE' loop
   perform orpon_private.notify(recipient,'campaign:'||new.campaign_id||':'||new.organization_id||':'||new.state,'CAMPAIGN_'||new.state,new.campaign_id);
  end loop;
 elsif tg_table_name='claims' then
  if old.state is not distinct from new.state then return new; end if;
  select * into listing_row from public.listings where id=new.listing_id;
  insert into public.audit_events(actor_id,event,entity_id) values(auth.uid(),'ALLOCATION_'||new.state,new.id);
  for recipient in select new.requester_user_id union select listing_row.donor_user_id union select assignee from public.delivery_tasks where claim_id=new.id and assignee is not null loop
   perform orpon_private.notify(recipient,'allocation:'||new.id||':'||new.state,'ALLOCATION_'||new.state,new.id,new.state in ('QUARANTINED','FAILED'));
  end loop;
 elsif tg_table_name='listings' then
  if new.status<>'PUBLISHED' or old.status='PUBLISHED' or orpon_private.listing_available(new)<=0 then return new; end if;
  for recipient in select distinct creator_user_id from public.needs where status='OPEN' and deadline>now()+interval '30 minutes' and category=new.category and unit=new.unit and area=new.area and creator_user_id<>new.donor_user_id loop
   perform orpon_private.notify(recipient,'match:'||new.id,'MATCH_CANDIDATE',new.id);
  end loop;
 end if;
 return new;
end $$;
create trigger partnership_notifications after insert or update of state on public.partnerships for each row execute function orpon_private.coordination_events();
create trigger campaign_notifications after insert or update of state on public.campaign_participants for each row execute function orpon_private.coordination_events();
create trigger allocation_notifications after update of state on public.claims for each row execute function orpon_private.coordination_events();
create trigger match_notifications after update of status on public.listings for each row execute function orpon_private.coordination_events();
