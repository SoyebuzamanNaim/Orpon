create table orpon_private.allocation_policy (
 singleton boolean primary key default true check(singleton), max_active integer not null default 20 check(max_active between 1 and 100),
 max_daily integer not null default 50 check(max_daily between 1 and 1000), urgency_first boolean not null default true, recent_days integer not null default 7 check(recent_days between 1 and 30)
);
insert into orpon_private.allocation_policy(singleton) values(true);
create or replace function orpon_private.claim_fairness() returns trigger language plpgsql set search_path='' as $$
declare policy orpon_private.allocation_policy;
begin
 perform pg_advisory_xact_lock(hashtextextended('fairness:'||new.requester_user_id::text,0));
 select * into policy from orpon_private.allocation_policy where singleton;
 if (select count(*) from public.claims c join public.listings l on l.id=c.listing_id where c.requester_user_id=new.requester_user_id and
   ((c.state='REQUESTED' and l.status='PUBLISHED' and l.cutoff>now()) or (c.state='RESERVED' and c.reserved_until>now()) or c.state in ('PICKED_UP','DELIVERED')))>=policy.max_active
  or (select count(*) from public.claims where requester_user_id=new.requester_user_id and state='CONFIRMED' and confirmed_at>now()-interval '1 day')>=policy.max_daily then raise exception 'RATE_LIMITED'; end if;
 return new;
end $$;
alter table public.pickup_points add column opening_hours text not null default 'Arrange through the task coordinator';
alter table public.pickup_points add column contact_alias text not null default 'Community coordinator';
alter table public.pickup_points add column accessibility text not null default 'Not assessed; ask the coordinator';
alter table public.pickup_points add column allowed_categories text[] not null default array['PACKAGED_FOOD','PRODUCE','PREPARED_FOOD','CLOTHING','BOOKS','FURNITURE','HOUSEHOLD','WORKING_ELECTRONICS'];
alter table public.pickup_points add column review_state text not null default 'PENDING' check(review_state in ('PENDING','APPROVED','REJECTED'));
update public.pickup_points set review_state='APPROVED' where approved;
create or replace function orpon_private.pickup_point_dto(p public.pickup_points) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('id',p.id,'name',p.name,'area',p.area,'latitude',p.latitude,'longitude',p.longitude,'foodAllowed',p.food_allowed,'approved',p.approved,'synthetic',true,
 'openingHours',p.opening_hours,'contactAlias',p.contact_alias,'accessibility',p.accessibility,'allowedCategories',p.allowed_categories,'reviewState',p.review_state)
$$;
alter function orpon_private.donor_eligible(public.listings) rename to donor_eligible_rescue;
create function orpon_private.donor_eligible(l public.listings) returns boolean language sql stable set search_path='' as $$
 select orpon_private.donor_eligible_rescue(l) and exists(select 1 from public.pickup_points p where p.id=l.pickup_point_id and l.category=any(p.allowed_categories))
$$;

-- Rank the whole eligible set before applying the cursor; UUID order is only a tie-breaker.
create function orpon_private.match_candidates(listing_id uuid,need_id uuid) returns table(listing public.listings,need public.needs,cursor uuid,priority integer,recent bigint,unmet numeric,distance numeric)
language sql stable set search_path='' as $$
 select a,b,case when need_id is not null then a.id else b.id end,
  case when policy.urgency_first and b.urgency='URGENT' then 0 else 1 end,
  (select count(*) from public.claims c where c.requester_user_id=b.creator_user_id and c.state='CONFIRMED' and c.confirmed_at>now()-make_interval(days=>policy.recent_days)),
  -(b.quantity-(orpon_private.need_dto(b)->>'committedQuantity')::numeric)/b.quantity,
  orpon_private.distance_km(a.latitude,a.longitude,b.latitude,b.longitude)
 from public.listings a join public.needs b on a.kind=b.kind and a.category=b.category and a.unit=b.unit
 cross join orpon_private.allocation_policy policy
 left join public.receiving_capacity cap on cap.organization_id=b.organization_id and cap.category=a.category and cap.unit=a.unit
 where (listing_id is null or a.id=listing_id) and (need_id is null or b.id=need_id)
  and b.status='OPEN' and b.deadline>greatest(now(),a.pickup_start)+interval '30 minutes'
  and orpon_private.listing_available(a)>0 and a.cutoff>greatest(now(),a.pickup_start)+interval '30 minutes'
  and orpon_private.has_role(b.creator_user_id,'INDIVIDUAL') and not orpon_private.listing_owner(b.creator_user_id,a)
  and (b.organization_id is null or (orpon_private.member(b.creator_user_id,b.organization_id)
   and cap.window_start<=greatest(now(),a.pickup_start) and cap.window_end>=greatest(now(),a.pickup_start)+interval '30 minutes'
   and cap.quantity>coalesce((select sum(c.quantity) from public.claims c join public.listings l on l.id=c.listing_id where c.organization_id=b.organization_id and l.category=a.category and l.unit=a.unit and c.state<>'CONFIRMED' and orpon_private.claim_committed(c)),0)))
  and (orpon_private.need_dto(b)->>'committedQuantity')::numeric<b.quantity
$$;
alter function public.orpon_rescue(text,jsonb,text) rename to rescue_p2;
alter function public.rescue_p2(text,jsonb,text) set schema orpon_private;
revoke all on function orpon_private.rescue_p2(text,jsonb,text) from public,anon,authenticated;
create function public.orpon_rescue(p_command text,p_payload jsonb default '{}',p_idempotency_key text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); l public.listings; n public.needs; source_listing uuid; source_need uuid; cursor_id uuid; lim integer; rows jsonb;
begin
 if p_command<>'matches' then
  if p_command='taskAction' and p_payload->>'action'='MARK_DELIVERED' and p_payload->'safetyConfirmed' is distinct from 'true'::jsonb then raise exception 'INELIGIBLE'; end if;
  return orpon_private.rescue_p2(p_command,p_payload,p_idempotency_key);
 end if;
 if actor is null then raise exception 'UNAUTHENTICATED'; end if;
 if not exists(select 1 from public.profiles where user_id=actor and state='ACTIVE') then raise exception 'FORBIDDEN'; end if;
 perform orpon_private.assert_fields(p_payload,array['needId','listingId','limit','cursor']);
 if ((p_payload ? 'needId')::integer+(p_payload ? 'listingId')::integer)<>1 then raise exception 'VALIDATION_ERROR'; end if;
 lim:=coalesce((p_payload->>'limit')::integer,20); cursor_id:=(p_payload->>'cursor')::uuid;
 if lim not between 1 and 100 then raise exception 'VALIDATION_ERROR'; end if;
 source_listing:=(p_payload->>'listingId')::uuid; source_need:=(p_payload->>'needId')::uuid;
 if source_need is not null then
  select * into n from public.needs where id=source_need;
  if not found or not orpon_private.need_owner(actor,n) then raise exception 'NOT_FOUND'; end if;
 else
  select * into l from public.listings where id=source_listing;
  if not found or not orpon_private.listing_owner(actor,l) then raise exception 'NOT_FOUND'; end if;
 end if;
 if cursor_id is not null and not exists(select 1 from orpon_private.match_candidates(source_listing,source_need) where cursor=cursor_id) then raise exception 'CONFLICT'; end if;
 with ranked as materialized (
  select *,row_number() over(order by priority,recent,unmet,distance,cursor) as position from orpon_private.match_candidates(source_listing,source_need)
 ), selected as (
  select * from ranked where position>coalesce((select position from ranked where cursor=cursor_id),0) order by position limit lim+1
 )
 select coalesce(jsonb_agg(jsonb_build_object('cursor',cursor,'entity',jsonb_build_object('listing',orpon_private.listing_dto(listing,actor),'need',orpon_private.need_dto(need),
 'distanceKm',round(distance,2),'reasons',jsonb_build_array('Compatible resource and unit; remaining need and receiving capacity are available.','Priority: '||(need).urgency,'Recent confirmed handovers: '||recent::text||'. New recipients are not penalized.','Unmet share: '||round(-unmet*100)::text||'%.'),
 'timingAssumption','Coarse straight-line distance, not traffic ETA. Verify transport and allow at least 30 minutes before cutoff.')) order by position),'[]') into rows from selected;
 return orpon_private.page(rows,lim);
end $$;
revoke all on function public.orpon_rescue(text,jsonb,text) from public,anon,authenticated;
grant execute on function public.orpon_rescue(text,jsonb,text) to anon,authenticated;

alter function public.orpon_completion(text,jsonb,text) rename to completion_discovery;
alter function public.completion_discovery(text,jsonb,text) set schema orpon_private;
revoke all on function orpon_private.completion_discovery(text,jsonb,text) from public,anon,authenticated;
create function public.orpon_completion(p_command text,p_payload jsonb default '{}',p_idempotency_key text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); rows jsonb; policy orpon_private.allocation_policy; lim integer; cursor_id uuid; result jsonb; old orpon_private.idempotency;
begin
 if p_command not in ('allocationPolicy','updateAllocationPolicy','pickupPointQueue','myPickupPoints') then return orpon_private.completion_discovery(p_command,p_payload,p_idempotency_key); end if;
 if actor is not null and not exists(select 1 from public.profiles where user_id=actor and state='ACTIVE') then raise exception 'FORBIDDEN'; end if;
 if p_command<>'allocationPolicy' and actor is null then raise exception 'UNAUTHENTICATED'; end if;
 if p_command in ('updateAllocationPolicy','pickupPointQueue') and not orpon_private.has_role(actor,'ADMIN') then raise exception 'FORBIDDEN'; end if;
 if p_command in ('allocationPolicy','updateAllocationPolicy') then
  if p_command='updateAllocationPolicy' then
   perform orpon_private.assert_fields(p_payload,array['maxActiveClaims','maxDailyConfirmations','urgencyFirst','recentDays','reason'],array['maxActiveClaims','maxDailyConfirmations','urgencyFirst','recentDays','reason']);
   perform orpon_private.require_text(p_payload->'reason',3,1000);
   if jsonb_typeof(p_payload->'urgencyFirst') is distinct from 'boolean' then raise exception 'VALIDATION_ERROR'; end if;
   select * into policy from orpon_private.allocation_policy where singleton for update;
   if p_idempotency_key is not null then
    if p_idempotency_key !~ '^[A-Za-z0-9_-]{8,128}$' then raise exception 'VALIDATION_ERROR'; end if;
    select * into old from orpon_private.idempotency where actor_id=actor and command='allocationPolicy' and key=p_idempotency_key;
    if found then if old.payload<>p_payload then raise exception 'CONFLICT'; end if; return old.result; end if;
   end if;
   update orpon_private.allocation_policy set max_active=(p_payload->>'maxActiveClaims')::integer,max_daily=(p_payload->>'maxDailyConfirmations')::integer,urgency_first=(p_payload->>'urgencyFirst')::boolean,recent_days=(p_payload->>'recentDays')::integer where singleton;
   insert into public.audit_events(actor_id,event,entity_id,reason) values(actor,'ALLOCATION_POLICY_UPDATED',actor,p_payload->>'reason');
  else perform orpon_private.assert_fields(p_payload,array[]::text[]); end if;
  select * into policy from orpon_private.allocation_policy where singleton;
  result:=jsonb_build_object('maxActiveClaims',policy.max_active,'maxDailyConfirmations',policy.max_daily,'urgencyFirst',policy.urgency_first,'recentDays',policy.recent_days);
  if p_command='updateAllocationPolicy' and p_idempotency_key is not null then insert into orpon_private.idempotency(actor_id,command,key,payload,result) values(actor,'allocationPolicy',p_idempotency_key,p_payload,result); end if;
  return result;
 end if;
 perform orpon_private.assert_fields(p_payload,array['limit','cursor']); lim:=coalesce((p_payload->>'limit')::integer,20); cursor_id:=(p_payload->>'cursor')::uuid;
 if lim not between 1 and 100 then raise exception 'VALIDATION_ERROR'; end if;
 select coalesce(jsonb_agg(jsonb_build_object('cursor',x.id,'entity',orpon_private.pickup_point_dto(x)) order by x.id),'[]') into rows from
  (select * from public.pickup_points where (cursor_id is null or id>cursor_id) and (case when p_command='pickupPointQueue' then review_state='PENDING' else proposed_by=actor end) order by id limit lim+1) x;
 return orpon_private.page(rows,lim);
end $$;
revoke all on function public.orpon_completion(text,jsonb,text) from public,anon,authenticated;
grant execute on function public.orpon_completion(text,jsonb,text) to anon,authenticated;

create function orpon_private.pickup_review_state() returns trigger language plpgsql set search_path='' as $$
begin new.review_state:=case when new.approved then 'APPROVED' else 'REJECTED' end; return new; end $$;
create trigger pickup_review_state before update of approved on public.pickup_points for each row execute function orpon_private.pickup_review_state();
create function orpon_private.recurrence_template_check() returns trigger language plpgsql set search_path='' as $$
begin perform orpon_private.safe_template(new.template); return new; end $$;
create trigger recurrence_template_check before insert or update of template on public.recurrences for each row execute function orpon_private.recurrence_template_check();
alter function public.orpon_coordination(text,jsonb,text) rename to coordination_p4;
alter function public.coordination_p4(text,jsonb,text) set schema orpon_private;
revoke all on function orpon_private.coordination_p4(text,jsonb,text) from public,anon,authenticated;
create function public.orpon_coordination(p_command text,p_payload jsonb default '{}',p_idempotency_key text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); result jsonb; point public.pickup_points; categories text[]; old orpon_private.idempotency; item record;
 l public.listings; cl public.claims; lim integer; cursor_id uuid; rows jsonb; available numeric;
begin
 if p_command='claimAlternatives' then
  if actor is null then raise exception 'UNAUTHENTICATED'; end if;
  if not exists(select 1 from public.profiles where user_id=actor and state='ACTIVE') then raise exception 'FORBIDDEN'; end if;
  perform orpon_private.assert_fields(p_payload,array['id','limit','cursor'],array['id']);
  select * into cl from public.claims where id=(p_payload->>'id')::uuid;
  select * into l from public.listings where id=cl.listing_id;
  if cl.id is null or not orpon_private.listing_owner(actor,l) then raise exception 'NOT_FOUND'; end if;
  if cl.picked_up_at is not null or cl.state not in ('RESERVED','EXPIRED','CANCELLED') or l.status<>'PUBLISHED' or l.cutoff<=greatest(now(),l.pickup_start)+interval '30 minutes' or not orpon_private.donor_eligible(l) then raise exception 'INELIGIBLE'; end if;
  lim:=coalesce((p_payload->>'limit')::integer,20); cursor_id:=(p_payload->>'cursor')::uuid;
  if lim not between 1 and 100 then raise exception 'VALIDATION_ERROR'; end if;
  available:=orpon_private.listing_available(l)+case when cl.state='RESERVED' and cl.reserved_until>now() then cl.quantity else 0 end;
  with eligible as (
   select c.*,case when policy.urgency_first and n.urgency='URGENT' then 0 else 1 end as priority,
    (select count(*) from public.claims fulfilled where fulfilled.requester_user_id=c.requester_user_id and fulfilled.state='CONFIRMED' and fulfilled.confirmed_at>now()-make_interval(days=>policy.recent_days)) as recent
   from public.claims c cross join orpon_private.allocation_policy policy
   left join public.needs n on n.id=c.need_id
   left join public.receiving_capacity cap on cap.organization_id=c.organization_id and cap.category=l.category and cap.unit=l.unit
   where c.listing_id=l.id and c.id<>cl.id and c.state='REQUESTED' and c.requested_quantity<=available
    and orpon_private.has_role(c.requester_user_id,'INDIVIDUAL') and not orpon_private.listing_owner(c.requester_user_id,l)
    and (c.organization_id is null or (orpon_private.member(c.requester_user_id,c.organization_id)
     and cap.window_start<=greatest(now(),l.pickup_start) and cap.window_end>=greatest(now(),l.pickup_start)+interval '30 minutes'
     and cap.quantity>=c.requested_quantity+coalesce((select sum(x.quantity) from public.claims x join public.listings y on y.id=x.listing_id where x.id<>cl.id and x.organization_id=c.organization_id and y.category=l.category and y.unit=l.unit and x.state<>'CONFIRMED' and orpon_private.claim_committed(x)),0)))
    and (c.need_id is null or (orpon_private.need_owner(c.requester_user_id,n) and n.organization_id is not distinct from c.organization_id and n.status='OPEN' and n.deadline>now()+interval '30 minutes' and n.kind=l.kind and n.category=l.category and n.unit=l.unit
     and n.quantity>=c.requested_quantity+coalesce((select sum(x.quantity) from public.claims x where x.need_id=n.id and x.id<>cl.id and orpon_private.claim_committed(x)),0)))
    and (select count(*) from public.claims x where x.requester_user_id=c.requester_user_id and x.id<>cl.id and ((x.state='CONFIRMED' and x.confirmed_at>now()-interval '1 day') or (x.state='RESERVED' and x.reserved_until>now()) or x.state in ('PICKED_UP','DELIVERED')))<policy.max_daily
  ), ranked as materialized (
   select *,row_number() over(order by priority,recent,created_at,id) as position from eligible
  ), selected as (
   select * from ranked where position>coalesce((select position from ranked where id=cursor_id),case when cursor_id is null then 0 else 2147483647 end) order by position limit lim+1
  )
  select coalesce(jsonb_agg(jsonb_build_object('cursor',x.id,'entity',orpon_private.claim_dto(c)||jsonb_build_object('recommendation',jsonb_build_object('recentConfirmed',x.recent,'reasons',jsonb_build_array('Pending request fits releasable stock, current need and receiving capacity.','Recent confirmed handovers: '||x.recent::text||'.','Priority and recent fulfillment rank this candidate; approval rechecks every hard gate.')))) order by x.position),'[]') into rows
   from selected x join public.claims c on c.id=x.id;
  return orpon_private.page(rows,lim);
 elsif p_command='createPickupPoint' then
  if actor is null then raise exception 'UNAUTHENTICATED'; end if;
  if not exists(select 1 from public.profiles where user_id=actor and state='ACTIVE') then raise exception 'FORBIDDEN'; end if;
  if p_idempotency_key is not null then
   if p_idempotency_key !~ '^[A-Za-z0-9_-]{8,128}$' then raise exception 'VALIDATION_ERROR'; end if;
   perform pg_advisory_xact_lock(hashtextextended(actor::text||'pickupDetails:'||p_idempotency_key,0));
   select * into old from orpon_private.idempotency where actor_id=actor and command='pickupDetails' and key=p_idempotency_key;
   if found then
    if old.payload<>p_payload then raise exception 'CONFLICT'; end if;
    select * into point from public.pickup_points where id=(old.result->>'id')::uuid and proposed_by=actor;
    if not found then raise exception 'NOT_FOUND'; end if;
    return orpon_private.pickup_point_dto(point);
   end if;
  end if;
  result:=orpon_private.coordination_p4(p_command,p_payload-array['openingHours','contactAlias','accessibility','allowedCategories'],null);
  if p_payload ? 'allowedCategories' then
   if jsonb_typeof(p_payload->'allowedCategories')<>'array' or jsonb_array_length(p_payload->'allowedCategories') not between 1 and 8 then raise exception 'VALIDATION_ERROR'; end if;
   select array_agg(distinct value) into categories from jsonb_array_elements_text(p_payload->'allowedCategories');
   if not categories<@array['PACKAGED_FOOD','PRODUCE','PREPARED_FOOD','CLOTHING','BOOKS','FURNITURE','HOUSEHOLD','WORKING_ELECTRONICS']::text[] then raise exception 'VALIDATION_ERROR'; end if;
  end if;
  update public.pickup_points set opening_hours=case when p_payload ? 'openingHours' then orpon_private.require_text(p_payload->'openingHours',3,500) else opening_hours end,
   contact_alias=case when p_payload ? 'contactAlias' then orpon_private.require_text(p_payload->'contactAlias',2,100) else contact_alias end,
   accessibility=case when p_payload ? 'accessibility' then orpon_private.require_text(p_payload->'accessibility',3,500) else accessibility end,
   allowed_categories=coalesce(categories,allowed_categories) where id=(result->>'id')::uuid returning * into point;
  result:=orpon_private.pickup_point_dto(point);
  if p_idempotency_key is not null then insert into orpon_private.idempotency(actor_id,command,key,payload,result) values(actor,'pickupDetails',p_idempotency_key,p_payload,result); end if;
  return result;
 elsif p_command='listNotifications' and actor is not null and exists(select 1 from public.profiles where user_id=actor and state='ACTIVE') then
  -- Lazy, recipient-scoped reminders; time/stock enforcement never depends on this inbox read.
  for item in select c.id,c.reserved_until,t.schedule_start,t.schedule_end from public.claims c join public.listings l on l.id=c.listing_id left join public.delivery_tasks t on t.claim_id=c.id
   where c.state in ('RESERVED','EXPIRED') and c.picked_up_at is null and (orpon_private.claim_party(actor,c,l) or t.assignee=actor) loop
   if item.reserved_until<=now() then perform orpon_private.notify(actor,'expired:'||item.id,'RESERVATION_EXPIRED',item.id);
   elsif item.schedule_start<=now()+interval '30 minutes' and item.schedule_end>now() then perform orpon_private.notify(actor,'pickup-reminder:'||item.id||':'||item.schedule_start::text,'PICKUP_REMINDER',item.id); end if;
  end loop;
  for item in select id from public.listings l where donor_user_id=actor and status='PUBLISHED' and cutoff<=now() loop
   perform orpon_private.notify(actor,'listing-expired:'||item.id,'LISTING_EXPIRED',item.id);
  end loop;
  for item in select id,next_due from public.recurrences r where state='ACTIVE' and next_due<=now() and orpon_private.recurrence_party(actor,r) loop
   perform orpon_private.notify(actor,'recurrence-due:'||item.id||':'||item.next_due::text,'RECURRENCE_DUE',item.id);
  end loop;
 end if;
 return orpon_private.coordination_p4(p_command,p_payload,p_idempotency_key);
end $$;
revoke all on function public.orpon_coordination(text,jsonb,text) from public,anon,authenticated;
grant execute on function public.orpon_coordination(text,jsonb,text) to anon,authenticated;
revoke all on all functions in schema orpon_private from public,anon,authenticated;

create function orpon_private.listing_point_categories() returns trigger language plpgsql set search_path='' as $$
begin
 if not exists(select 1 from public.pickup_points where id=new.pickup_point_id and new.category=any(allowed_categories)) then raise exception 'INELIGIBLE'; end if;
 return new;
end $$;
create trigger listing_point_categories before insert or update of category,pickup_point_id on public.listings for each row execute function orpon_private.listing_point_categories();
create function orpon_private.reservation_daily_limit() returns trigger language plpgsql set search_path='' as $$
declare cap integer;
begin
 if new.state<>'RESERVED' or old.state='RESERVED' then return new; end if;
 perform pg_advisory_xact_lock(hashtextextended('fairness:'||new.requester_user_id::text,0));
 select max_daily into cap from orpon_private.allocation_policy where singleton;
 if (select count(*) from public.claims c where c.requester_user_id=new.requester_user_id and c.id<>new.id and
  ((c.state='CONFIRMED' and c.confirmed_at>now()-interval '1 day') or (c.state='RESERVED' and c.reserved_until>now()) or c.state in ('PICKED_UP','DELIVERED')))>=cap then raise exception 'RATE_LIMITED'; end if;
 return new;
end $$;
create trigger reservation_daily_limit before update of state on public.claims for each row execute function orpon_private.reservation_daily_limit();
create function orpon_private.pickup_schedule_and_role() returns trigger language plpgsql set search_path='' as $$
declare task public.delivery_tasks; listing public.listings;
begin
 if new.state=old.state or new.state not in ('PICKED_UP','DELIVERED') then return new; end if;
 select * into task from public.delivery_tasks where claim_id=new.id;
 if new.state='PICKED_UP' and task.schedule_start is not null and (now()<task.schedule_start or now()>task.schedule_end) then raise exception 'EXPIRED'; end if;
 if new.method='VOLUNTEER' then
  select * into listing from public.listings where id=new.listing_id;
  if not orpon_private.has_role(task.assignee,'VOLUNTEER') or (listing.kind='FOOD' and not exists(select 1 from public.reviewer_permissions where user_id=task.assignee and food_review)) then raise exception 'INELIGIBLE'; end if;
 end if;
 return new;
end $$;
create trigger pickup_schedule_and_role before update of state on public.claims for each row execute function orpon_private.pickup_schedule_and_role();
revoke all on all functions in schema orpon_private from public,anon,authenticated;
