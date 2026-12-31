-- Disambiguate the listing table alias from the backup listing record.
create or replace function public.orpon_coordination(p_command text,p_payload jsonb default '{}',p_idempotency_key text default null) returns jsonb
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
  for item in select c.id,c.reserved_until,t.schedule_start,t.schedule_end from public.claims c join public.listings listing_row on listing_row.id=c.listing_id left join public.delivery_tasks t on t.claim_id=c.id
   where c.state in ('RESERVED','EXPIRED') and c.picked_up_at is null and (orpon_private.claim_party(actor,c,listing_row) or t.assignee=actor) loop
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
