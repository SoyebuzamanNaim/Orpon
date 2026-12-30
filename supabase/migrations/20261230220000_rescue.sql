create extension if not exists pgcrypto with schema extensions;
create table public.pickup_points (
  id uuid primary key default gen_random_uuid(), name text not null, area text not null,
  latitude numeric not null check(latitude between -90 and 90), longitude numeric not null check(longitude between -180 and 180),
  approved boolean not null default false, food_allowed boolean not null default false,
  synthetic boolean not null default true check(synthetic)
);
insert into public.pickup_points(id,name,area,latitude,longitude,approved,food_allowed) values
  ('60000000-0000-4000-8000-000000000001','Synthetic supervised community point','Demo North',23.81,90.41,true,true);
create table public.listings (
  id uuid primary key default gen_random_uuid(), donor_user_id uuid not null references public.profiles(user_id),
  organization_id uuid references public.organizations(id), kind text not null check(kind in ('FOOD','ITEM')),
  title text not null check(char_length(title) between 3 and 160), description text not null check(char_length(description) between 3 and 3000),
  category text not null check(category in ('PACKAGED_FOOD','PRODUCE','PREPARED_FOOD','CLOTHING','BOOKS','FURNITURE','HOUSEHOLD','WORKING_ELECTRONICS')),
  unit text not null check(unit in ('KG','L','UNIT','PACK','PORTION')), quantity numeric(12,3) not null check(quantity>0 and quantity<=1000000),
  status text not null default 'DRAFT' check(status in ('DRAFT','PENDING_REVIEW','PUBLISHED','CANCELLED','REJECTED','QUARANTINED','RECALLED')),
  area text not null, latitude numeric not null, longitude numeric not null,
  pickup_point_id uuid not null references public.pickup_points(id), pickup_start timestamptz not null, pickup_end timestamptz not null,
  cutoff timestamptz not null, food jsonb, condition text check(condition in ('NEW','GOOD','FAIR')),
  batch_id uuid unique, food_review_by uuid references public.profiles(user_id), synthetic boolean not null default true check(synthetic),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check(pickup_end>pickup_start and cutoff<=pickup_end), check(latitude between -90 and 90 and longitude between -180 and 180),
  check(latitude=round(latitude,2) and longitude=round(longitude,2)),
  check(unit in ('KG','L') or quantity=trunc(quantity)),
  check((kind='FOOD' and food is not null and batch_id is not null and condition is null and category in ('PACKAGED_FOOD','PRODUCE','PREPARED_FOOD'))
    or (kind='ITEM' and food is null and batch_id is null and condition is not null and category not in ('PACKAGED_FOOD','PRODUCE','PREPARED_FOOD')))
);
create index listings_explore on public.listings(status,category,cutoff,id);
create index listings_donor on public.listings(donor_user_id,id);
create table public.needs (
  id uuid primary key default gen_random_uuid(), creator_user_id uuid not null references public.profiles(user_id), organization_id uuid references public.organizations(id),
  kind text not null check(kind in ('FOOD','ITEM')), category text not null, unit text not null, quantity numeric(12,3) not null check(quantity>0 and quantity<=1000000),
  urgency text not null check(urgency in ('NORMAL','URGENT')), deadline timestamptz not null,
  area text not null, latitude numeric not null, longitude numeric not null,
  assisted boolean not null default false, authority_confirmed boolean not null default false,
  status text not null default 'OPEN' check(status in ('OPEN','CLOSED','CANCELLED')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check(not assisted or (organization_id is not null and authority_confirmed))
);
create index needs_discovery on public.needs(status,category,deadline,id);
create table public.receiving_capacity (
  organization_id uuid references public.organizations(id), category text not null, unit text not null,
  quantity numeric(12,3) not null check(quantity>0 and quantity<=1000000),
  window_start timestamptz not null, window_end timestamptz not null check(window_end>window_start),
  primary key(organization_id,category,unit)
);
create table public.claims (
  id uuid primary key default gen_random_uuid(), listing_id uuid not null references public.listings(id),
  requester_user_id uuid not null references public.profiles(user_id), organization_id uuid references public.organizations(id), need_id uuid references public.needs(id),
  requested_quantity numeric(12,3) not null check(requested_quantity>0), quantity numeric(12,3) not null default 0 check(quantity>=0 and quantity<=requested_quantity),
  state text not null default 'REQUESTED' check(state in ('REQUESTED','RESERVED','PICKED_UP','DELIVERED','CONFIRMED','REJECTED','CANCELLED','EXPIRED','QUARANTINED','FAILED')),
  method text not null check(method in ('SELF_PICKUP','VOLUNTEER')), reserved_until timestamptz,
  picked_up_at timestamptz, confirmed_at timestamptz, created_at timestamptz not null default now()
);
create unique index claims_one_open on public.claims(listing_id,requester_user_id) where state in ('REQUESTED','RESERVED','PICKED_UP','DELIVERED','FAILED');
create index claims_inventory on public.claims(listing_id,state,reserved_until);
create index claims_need on public.claims(need_id,state);
create table public.delivery_tasks (
  id uuid primary key default gen_random_uuid(), claim_id uuid not null unique references public.claims(id),
  assignee uuid references public.profiles(user_id), schedule_start timestamptz, schedule_end timestamptz,
  pickup_confirmed_by uuid references public.profiles(user_id), receipt_confirmed_by uuid references public.profiles(user_id),
  token_attempts integer not null default 0, token_window timestamptz not null default now(),
  check(schedule_end>schedule_start), check(pickup_confirmed_by is null or receipt_confirmed_by is null or pickup_confirmed_by<>receipt_confirmed_by)
);
create index tasks_assignee on public.delivery_tasks(assignee,schedule_start,schedule_end);
create table orpon_private.handover_tokens (
  task_id uuid references public.delivery_tasks(id), stage text check(stage in ('PICKUP','RECEIPT')), hash text not null,
  issuer uuid not null references public.profiles(user_id), redeemer uuid not null references public.profiles(user_id),
  expires_at timestamptz not null, used_at timestamptz, primary key(task_id,stage), check(issuer<>redeemer)
);
create table public.incidents (
  id uuid primary key default gen_random_uuid(), batch_id uuid not null references public.listings(batch_id), reporter_id uuid not null references public.profiles(user_id),
  state text not null check(state in ('QUARANTINED','RECALLED','RESOLVED')), reason text not null, disposition text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create unique index incident_active on public.incidents(batch_id) where state<>'RESOLVED';
create table public.reports (
  id uuid primary key default gen_random_uuid(), reporter_id uuid not null references public.profiles(user_id),
  target_type text not null check(target_type in ('LISTING','CLAIM','TASK')), target_id uuid not null,
  category text not null check(category in ('SAFETY','ABUSE','NO_SHOW','OTHER')), reason text not null,
  state text not null default 'OPEN' check(state in ('OPEN','MODERATED','CLOSED')), decision_reason text,
  created_at timestamptz not null default now()
);
create table public.notifications (
  id uuid primary key default gen_random_uuid(), recipient_id uuid not null references public.profiles(user_id),
  event_key text not null, event_type text not null, entity_id uuid not null,
  critical boolean not null default false, read_at timestamptz, resolved_at timestamptz,
  created_at timestamptz not null default now(), unique(recipient_id,event_key)
);
create index notifications_recipient on public.notifications(recipient_id,id);
create table public.impact_events (
  id uuid primary key default gen_random_uuid(), allocation_id uuid not null unique references public.claims(id),
  donor_user_id uuid not null references public.profiles(user_id), recipient_user_id uuid not null references public.profiles(user_id),
  organization_id uuid references public.organizations(id), kind text not null, category text not null, unit text not null, quantity numeric(12,3) not null,
  synthetic boolean not null default true check(synthetic), created_at timestamptz not null default now()
);
do $$ declare t text; begin
  foreach t in array array['pickup_points','listings','needs','receiving_capacity','claims','delivery_tasks','incidents','reports','notifications','impact_events'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public,anon,authenticated',t);
  end loop;
end $$;
alter table orpon_private.handover_tokens enable row level security;

create function orpon_private.assert_fields(p jsonb, allowed text[], required text[] default '{}') returns void
language plpgsql immutable set search_path='' as $$ begin
  if jsonb_typeof(p) is distinct from 'object' or p-allowed<>'{}'::jsonb or not p ?& required then raise exception 'VALIDATION_ERROR'; end if;
end $$;
create function orpon_private.quantity(p jsonb, unit text) returns numeric
language plpgsql immutable set search_path='' as $$ declare q numeric; begin
  if jsonb_typeof(p) is distinct from 'number' then raise exception 'VALIDATION_ERROR'; end if;
  q := (p#>>'{}')::numeric;
  if unit not in ('KG','L','UNIT','PACK','PORTION') or q<=0 or q>1000000 or q<>round(q,3) or (unit not in ('KG','L') and q<>trunc(q)) then raise exception 'VALIDATION_ERROR'; end if;
  return q;
end $$;
create function orpon_private.member(p_actor uuid,p_org uuid) returns boolean
language sql stable set search_path='' as $$
  select exists(select 1 from public.organization_memberships m join public.organizations o on o.id=m.organization_id
    join public.profiles p on p.user_id=m.user_id where m.user_id=p_actor and m.organization_id=p_org and m.state='ACTIVE' and o.verification_state='APPROVED' and p.state='ACTIVE'
    and not exists(select 1 from public.role_grants r where r.user_id=p_actor and r.role=case o.type when 'BUSINESS' then 'FOOD_BUSINESS' else o.type end and r.state='SUSPENDED'))
$$;
create function orpon_private.listing_owner(p_actor uuid,l public.listings) returns boolean
language sql stable set search_path='' as $$ select (l.organization_id is null and l.donor_user_id=p_actor) or orpon_private.member(p_actor,l.organization_id) $$;
create function orpon_private.need_owner(p_actor uuid,n public.needs) returns boolean
language sql stable set search_path='' as $$ select (n.organization_id is null and n.creator_user_id=p_actor) or orpon_private.member(p_actor,n.organization_id) $$;
create function orpon_private.donor_eligible(l public.listings) returns boolean
language sql stable set search_path='' as $$
  select orpon_private.has_role(l.donor_user_id,'INDIVIDUAL')
    and exists(select 1 from public.pickup_points where id=l.pickup_point_id and approved and (l.kind='ITEM' or food_allowed))
    and (l.organization_id is null or orpon_private.member(l.donor_user_id,l.organization_id))
    and (l.kind='ITEM' or (l.food_review_by is not null and exists(select 1 from public.food_donor_reviews r
      where r.user_id=l.donor_user_id and r.organization_id is not distinct from l.organization_id and r.donor_class=l.food->>'source' and r.state='APPROVED')))
$$;
create function orpon_private.claim_committed(c public.claims) returns boolean
language sql stable set search_path='' as $$ select (c.state='RESERVED' and c.reserved_until>now()) or c.state in ('PICKED_UP','DELIVERED','CONFIRMED','QUARANTINED') or (c.state='FAILED' and c.picked_up_at is not null) $$;
create function orpon_private.listing_available(l public.listings) returns numeric
language sql stable set search_path='' as $$
  select case when l.status='PUBLISHED' and l.cutoff>now() and orpon_private.donor_eligible(l) then
    greatest(0,l.quantity-coalesce((select sum(c.quantity) from public.claims c where c.listing_id=l.id and orpon_private.claim_committed(c)),0)) else 0 end
$$;
create function orpon_private.listing_dto(l public.listings,p_actor uuid) returns jsonb
language plpgsql stable set search_path='' as $$ declare a numeric; r numeric; c numeric; d numeric; q numeric; w numeric; actions text[]:='{}'; reasons text[]:='{}'; begin
  a := orpon_private.listing_available(l);
  select coalesce(sum(quantity) filter(where state='RESERVED' and reserved_until>now()),0),
    coalesce(sum(quantity) filter(where state in ('PICKED_UP','DELIVERED') or (state='FAILED' and picked_up_at is not null)),0),
    coalesce(sum(quantity) filter(where state='CONFIRMED'),0),coalesce(sum(quantity) filter(where state='QUARANTINED'),0)
    into r,c,d,q from public.claims where listing_id=l.id;
  if l.status in ('QUARANTINED','RECALLED') then q:=l.quantity-c-d; r:=0; end if;
  w:=greatest(0,l.quantity-a-r-c-d-q);
  if orpon_private.listing_owner(p_actor,l) then
    if l.status='DRAFT' then actions:=array['EDIT','SUBMIT']; end if;
    if l.status='DRAFT' and l.kind='ITEM' then actions:=actions||'PUBLISH'::text; end if;
    if l.status in ('DRAFT','PENDING_REVIEW','PUBLISHED') then actions:=actions||'CANCEL'::text; end if;
  end if;
  if a>0 and not orpon_private.listing_owner(p_actor,l) and p_actor is not null then actions:=actions||'CLAIM'::text; end if;
  if l.cutoff<=now() then reasons:=reasons||'Expired by server time.'::text; end if;
  if l.status in ('QUARANTINED','RECALLED') then reasons:=reasons||'Safety hold; no claims or pickup.'::text; end if;
  if not orpon_private.donor_eligible(l) then reasons:=reasons||'Donor authorization or food review is unavailable.'::text; end if;
  return jsonb_build_object('id',l.id,'kind',l.kind,'title',l.title,'description',l.description,'category',l.category,'unit',l.unit,
    'offeredQuantity',l.quantity,'availableQuantity',a,'reservedQuantity',r,'inCustodyQuantity',c,'deliveredQuantity',d,'quarantinedQuantity',q,'withdrawnQuantity',w,
    'status',case when l.cutoff<=now() and l.status='PUBLISHED' then 'EXPIRED' else l.status end,'area',l.area,
    'publicPin',jsonb_build_object('latitude',l.latitude,'longitude',l.longitude),'pickupWindow',jsonb_build_object('start',orpon_private.stamp(l.pickup_start),'end',orpon_private.stamp(l.pickup_end)),
    'cutoff',orpon_private.stamp(l.cutoff),'batchId',l.batch_id,'food',l.food,'condition',l.condition,'synthetic',true,'eligibleActions',actions,'reasons',reasons);
end $$;
create function orpon_private.need_dto(n public.needs) returns jsonb
language sql stable set search_path='' as $$
  select jsonb_build_object('id',n.id,'kind',n.kind,'category',n.category,'unit',n.unit,'targetQuantity',n.quantity,
    'fulfilledQuantity',coalesce((select sum(quantity) from public.claims where need_id=n.id and state='CONFIRMED'),0),
    'committedQuantity',coalesce((select sum(quantity) from public.claims c where need_id=n.id and orpon_private.claim_committed(c)),0),
    'urgency',n.urgency,'deadline',orpon_private.stamp(n.deadline),'area',n.area,'publicPin',jsonb_build_object('latitude',n.latitude,'longitude',n.longitude),
    'status',case when coalesce((select sum(quantity) from public.claims where need_id=n.id and state='CONFIRMED'),0)>=n.quantity then 'FULFILLED'
      when n.status='OPEN' and n.deadline<=now() then 'EXPIRED' else n.status end,'synthetic',true)
$$;
create function orpon_private.claim_dto(c public.claims) returns jsonb
language sql stable set search_path='' as $$
  select jsonb_build_object('id',c.id,'listingId',c.listing_id,'requesterUserId',c.requester_user_id,'organizationId',c.organization_id,'needId',c.need_id,
    'requestedQuantity',c.requested_quantity,'allocatedQuantity',c.quantity,'state',case when c.state='RESERVED' and c.reserved_until<=now() then 'EXPIRED' else c.state end,
    'reservationExpiry',orpon_private.stamp(c.reserved_until),'taskId',(select id from public.delivery_tasks where claim_id=c.id))
$$;
create function orpon_private.claim_party(p_actor uuid,c public.claims,l public.listings) returns boolean
language sql stable set search_path='' as $$ select c.requester_user_id=p_actor or orpon_private.member(p_actor,c.organization_id) or orpon_private.listing_owner(p_actor,l) $$;
create function orpon_private.task_dto(t public.delivery_tasks,c public.claims,p_actor uuid) returns jsonb
language plpgsql stable set search_path='' as $$ declare l public.listings; p public.pickup_points; a text[]:='{}'; begin
  select * into l from public.listings where id=c.listing_id; select * into p from public.pickup_points where id=l.pickup_point_id;
  if c.state='RESERVED' and c.reserved_until>now() and l.cutoff>now() and l.status='PUBLISHED' then
    if orpon_private.listing_owner(p_actor,l) then a:=array['SCHEDULE','ISSUE_PICKUP_TOKEN']; end if;
    if t.assignee=p_actor then a:=a||'REDEEM_PICKUP_TOKEN'::text; end if;
    if c.method='VOLUNTEER' and t.assignee is null and orpon_private.has_role(p_actor,'VOLUNTEER') and not orpon_private.claim_party(p_actor,c,l) then a:=a||'ACCEPT'::text; end if;
  end if;
  if c.state='PICKED_UP' and t.assignee=p_actor then a:=a||array['MARK_DELIVERED','ISSUE_RECEIPT_TOKEN','FAIL']; end if;
  if c.state='DELIVERED' and c.requester_user_id=p_actor then a:=a||'REDEEM_RECEIPT_TOKEN'::text; end if;
  return jsonb_build_object('id',t.id,'allocationId',c.id,'method',c.method,'stage',case when c.state='RESERVED' and c.reserved_until<=now() then 'EXPIRED' when c.state='RESERVED' and t.assignee is not null then 'ASSIGNED' else c.state end,
    'assignee',t.assignee,'schedule',case when t.schedule_start is null then null else jsonb_build_object('start',orpon_private.stamp(t.schedule_start),'end',orpon_private.stamp(t.schedule_end)) end,
    'pickupPoint',jsonb_build_object('id',p.id,'name',p.name,'area',p.area,'latitude',p.latitude,'longitude',p.longitude),'eligibleActions',a);
end $$;
create function orpon_private.report_dto(r public.reports) returns jsonb language sql stable set search_path='' as $$
  select jsonb_build_object('id',r.id,'targetType',r.target_type,'targetId',r.target_id,'category',r.category,'reason',r.reason,'state',r.state,'decisionReason',r.decision_reason)
$$;
create function orpon_private.incident_dto(i public.incidents) returns jsonb language sql stable set search_path='' as $$
  select jsonb_build_object('id',i.id,'batchId',i.batch_id,'state',i.state,'reason',i.reason,'disposition',i.disposition)
$$;
create function orpon_private.capacity_dto(c public.receiving_capacity) returns jsonb language sql stable set search_path='' as $$
  select jsonb_build_object('organizationId',c.organization_id,'category',c.category,'unit',c.unit,'quantity',c.quantity,
    'window',jsonb_build_object('start',orpon_private.stamp(c.window_start),'end',orpon_private.stamp(c.window_end)))
$$;
create function orpon_private.distance_km(a numeric,b numeric,c numeric,d numeric) returns numeric language sql immutable set search_path='' as $$
  select (6371*2*asin(sqrt(least(1,power(sin(radians((c-a)::double precision)/2),2)+cos(radians(a::double precision))*cos(radians(c::double precision))*power(sin(radians((d-b)::double precision)/2),2)))))::numeric
$$;
create function orpon_private.notify(p_actor uuid,p_key text,p_type text,p_id uuid,p_critical boolean default false) returns void language sql set search_path='' as $$
  insert into public.notifications(recipient_id,event_key,event_type,entity_id,critical) values(p_actor,p_key,p_type,p_id,p_critical) on conflict do nothing
$$;
create function orpon_private.validate_resource(p jsonb) returns void language plpgsql immutable set search_path='' as $$
declare lat numeric; lon numeric; k text:=p->>'kind'; cat text:=p->>'category'; begin
  if k is null or k not in ('FOOD','ITEM') or cat is null or cat not in ('PACKAGED_FOOD','PRODUCE','PREPARED_FOOD','CLOTHING','BOOKS','FURNITURE','HOUSEHOLD','WORKING_ELECTRONICS')
    or ((k='FOOD')<>(cat in ('PACKAGED_FOOD','PRODUCE','PREPARED_FOOD'))) then raise exception 'VALIDATION_ERROR'; end if;
  perform orpon_private.quantity(p->'quantity',p->>'unit');
  perform orpon_private.require_text(p->'area',2,120);
  perform orpon_private.assert_fields(p->'publicPin',array['latitude','longitude'],array['latitude','longitude']);
  if jsonb_typeof(p->'publicPin'->'latitude') is distinct from 'number' or jsonb_typeof(p->'publicPin'->'longitude') is distinct from 'number' then raise exception 'VALIDATION_ERROR'; end if;
  lat:=(p->'publicPin'->>'latitude')::numeric; lon:=(p->'publicPin'->>'longitude')::numeric;
  if lat not between -90 and 90 or lon not between -180 and 180 or lat<>round(lat,2) or lon<>round(lon,2) then raise exception 'VALIDATION_ERROR'; end if;
end $$;
create function orpon_private.timestamp(p jsonb) returns timestamptz language plpgsql immutable set search_path='' as $$ declare v text; begin
  v:=orpon_private.require_text(p,20,40);
  if v !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}([.][0-9]{1,9})?Z$' then raise exception 'VALIDATION_ERROR'; end if;
  return v::timestamptz;
end $$;
create function orpon_private.validate_window(p jsonb) returns void language plpgsql stable set search_path='' as $$ begin
  perform orpon_private.assert_fields(p,array['start','end'],array['start','end']);
  if orpon_private.timestamp(p->'start') >= orpon_private.timestamp(p->'end') or orpon_private.timestamp(p->'end')<=now() then raise exception 'EXPIRED'; end if;
end $$;
create function orpon_private.validate_food(p jsonb) returns timestamptz language plpgsql stable set search_path='' as $$
declare f jsonb:=p->'food'; until_time timestamptz; begin
  perform orpon_private.assert_fields(f,array['source','ingredients','allergens','preparedAt','bestBefore','storage','storageHistory','historyKnown','sealed','contaminationFree','temperatureCelsius'],array['source','ingredients','allergens','preparedAt','bestBefore','storage','storageHistory','historyKnown','sealed','contaminationFree','temperatureCelsius']);
  perform orpon_private.require_text(f->'ingredients',1,2000); perform orpon_private.require_text(f->'allergens',1,1000); perform orpon_private.require_text(f->'storageHistory',3,2000);
  perform orpon_private.timestamp(f->'preparedAt'); perform orpon_private.timestamp(f->'bestBefore');
  if f->>'storage' is null or f->'historyKnown'<>'true'::jsonb or f->'sealed'<>'true'::jsonb or f->'contaminationFree'<>'true'::jsonb or f->>'storage' not in ('AMBIENT','CHILLED','HOT')
    or jsonb_typeof(f->'temperatureCelsius') is distinct from 'number' or (f->>'temperatureCelsius')::numeric not between -30 and 100
    or (f->>'preparedAt')::timestamptz>now() or (f->>'bestBefore')::timestamptz<=(f->>'preparedAt')::timestamptz then raise exception 'INELIGIBLE'; end if;
  if f->>'source' not in ('BUSINESS_SURPLUS','HOUSEHOLD_PACKAGED','HOUSEHOLD_PRODUCE','HOUSEHOLD_PREPARED')
    or (f->>'source'='HOUSEHOLD_PACKAGED' and p->>'category'<>'PACKAGED_FOOD')
    or (f->>'source'='HOUSEHOLD_PRODUCE' and p->>'category'<>'PRODUCE')
    or (f->>'source'='HOUSEHOLD_PREPARED' and p->>'category'<>'PREPARED_FOOD') then raise exception 'INELIGIBLE'; end if;
  -- Synthetic demo limits only; these are not an approved operational food SOP.
  until_time:=least((p->'pickupWindow'->>'end')::timestamptz,(f->>'bestBefore')::timestamptz,
    (f->>'preparedAt')::timestamptz+case when p->>'category'='PREPARED_FOOD' then interval '2 hours' else interval '24 hours' end);
  if p->>'category'='PREPARED_FOOD' and (f->>'storage'='AMBIENT' or (f->>'storage'='CHILLED' and (f->>'temperatureCelsius')::numeric>5)
    or (f->>'storage'='HOT' and (f->>'temperatureCelsius')::numeric<60)) then raise exception 'INELIGIBLE'; end if;
  if until_time<=greatest(now(),(p->'pickupWindow'->>'start')::timestamptz)+interval '30 minutes' then raise exception 'EXPIRED'; end if;
  return until_time;
end $$;
create function orpon_private.check_recipient(c public.claims,l public.listings,p_quantity numeric) returns void language plpgsql set search_path='' as $$
declare n public.needs; cap public.receiving_capacity; committed numeric; begin
  if not orpon_private.has_role(c.requester_user_id,'INDIVIDUAL')
    or orpon_private.listing_owner(c.requester_user_id,l) or (c.organization_id is not null and not orpon_private.member(c.requester_user_id,c.organization_id)) then raise exception 'INELIGIBLE'; end if;
  if c.need_id is not null then
    select * into n from public.needs where id=c.need_id for update;
    if not found or not orpon_private.need_owner(c.requester_user_id,n) or n.status<>'OPEN' or n.deadline<=now()
      or n.kind<>l.kind or n.category<>l.category or n.unit<>l.unit or n.organization_id is distinct from c.organization_id then raise exception 'INELIGIBLE'; end if;
    select coalesce(sum(x.quantity),0) into committed from public.claims x where need_id=n.id and id<>c.id and orpon_private.claim_committed(x);
    if p_quantity+committed>n.quantity then raise exception 'CONFLICT'; end if;
  end if;
  if c.organization_id is not null then
    select * into cap from public.receiving_capacity where organization_id=c.organization_id and category=l.category and unit=l.unit for update;
    if not found or cap.window_end<least(l.cutoff,now()+interval '30 minutes') or cap.window_start>greatest(l.pickup_start,now()) then raise exception 'INELIGIBLE'; end if;
    select coalesce(sum(x.quantity),0) into committed from public.claims x join public.listings y on y.id=x.listing_id
      where x.organization_id=c.organization_id and x.id<>c.id and y.category=l.category and y.unit=l.unit
      and (orpon_private.claim_committed(x) and x.state<>'CONFIRMED');
    if committed+p_quantity>cap.quantity then raise exception 'CONFLICT'; end if;
  end if;
end $$;
create function public.orpon_rescue(p_command text,p_payload jsonb default '{}',p_idempotency_key text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid(); admin boolean; reviewer boolean; l public.listings; n public.needs; c public.claims; t public.delivery_tasks;
  cap public.receiving_capacity; i public.incidents; r public.reports; old orpon_private.idempotency; token_row orpon_private.handover_tokens;
  result jsonb; rows jsonb; v_id uuid; v_org uuid; v_action text; reason text; cutoff_time timestamptz; q numeric; used numeric;
  lim integer:=coalesce((p_payload->>'limit')::integer,20); cursor_id uuid:=(p_payload->>'cursor')::uuid;
  replay boolean:=false; mutation boolean; pin text; random_value bigint; redeemer uuid; expires timestamptz; recipient uuid;
begin
  if jsonb_typeof(p_payload) is distinct from 'object' or lim not between 1 and 100 then raise exception 'VALIDATION_ERROR'; end if;
  if actor is not null then
    perform 1 from public.profiles where user_id=actor and state='ACTIVE' for share;
    if not found then raise exception 'FORBIDDEN'; end if;
  end if;
  admin:=orpon_private.has_role(actor,'ADMIN');
  reviewer:=exists(select 1 from public.reviewer_permissions where user_id=actor and food_review);
  if p_command not in ('listDonations','getDonation','listNeeds','getNeed') and actor is null then raise exception 'UNAUTHENTICATED'; end if;
  mutation:=p_command in ('createDonation','updateDonation','donationAction','reviewFood','createNeed','updateNeed','needAction','updateCapacity','createClaim','claimAction','taskAction','createReport','decideReport','createIncident','recallBatch');
  if p_idempotency_key is not null then
    if not mutation or p_idempotency_key !~ '^[A-Za-z0-9_-]{8,128}$' then raise exception 'VALIDATION_ERROR'; end if;
    perform pg_advisory_xact_lock(hashtextextended(actor::text||'rescue:'||p_command||p_idempotency_key,0));
    select * into old from orpon_private.idempotency where actor_id=actor and command='rescue:'||p_command and key=p_idempotency_key;
    if found then
      if old.payload<>p_payload then raise exception 'CONFLICT'; end if;
      replay:=true;
    end if;
  end if;
  if p_command in ('listDonations','myDonations','listNeeds','myNeeds') then
    perform orpon_private.assert_fields(p_payload,array['limit','cursor','kind','category','area','search','minLatitude','maxLatitude','minLongitude','maxLongitude']);
    if p_command in ('listDonations','myDonations') then
      select coalesce(jsonb_agg(jsonb_build_object('cursor',x.id,'entity',orpon_private.listing_dto(x,actor)) order by x.id),'[]') into rows
      from (select * from public.listings y where (cursor_id is null or y.id>cursor_id)
        and (case when p_command='myDonations' then orpon_private.listing_owner(actor,y) else y.status='PUBLISHED' and orpon_private.listing_available(y)>0 end)
        and (p_payload->>'kind' is null or y.kind=p_payload->>'kind') and (p_payload->>'category' is null or y.category=p_payload->>'category')
        and (p_payload->>'area' is null or lower(y.area)=lower(p_payload->>'area')) and (p_payload->>'search' is null or position(lower(p_payload->>'search') in lower(y.title))>0)
        and (p_payload->>'minLatitude' is null or y.latitude>=(p_payload->>'minLatitude')::numeric) and (p_payload->>'maxLatitude' is null or y.latitude<=(p_payload->>'maxLatitude')::numeric)
        and (p_payload->>'minLongitude' is null or y.longitude>=(p_payload->>'minLongitude')::numeric) and (p_payload->>'maxLongitude' is null or y.longitude<=(p_payload->>'maxLongitude')::numeric)
        order by y.id limit lim+1) x;
    else
      select coalesce(jsonb_agg(jsonb_build_object('cursor',x.id,'entity',orpon_private.need_dto(x)) order by x.id),'[]') into rows
      from (select * from public.needs y where (cursor_id is null or y.id>cursor_id)
        and (case when p_command='myNeeds' then orpon_private.need_owner(actor,y) else y.status='OPEN' and y.deadline>now() end)
        and (p_payload->>'kind' is null or y.kind=p_payload->>'kind') and (p_payload->>'category' is null or y.category=p_payload->>'category')
        and (p_payload->>'area' is null or lower(y.area)=lower(p_payload->>'area'))
        and (p_payload->>'minLatitude' is null or y.latitude>=(p_payload->>'minLatitude')::numeric) and (p_payload->>'maxLatitude' is null or y.latitude<=(p_payload->>'maxLatitude')::numeric)
        and (p_payload->>'minLongitude' is null or y.longitude>=(p_payload->>'minLongitude')::numeric) and (p_payload->>'maxLongitude' is null or y.longitude<=(p_payload->>'maxLongitude')::numeric)
        order by y.id limit lim+1) x;
    end if;
    return orpon_private.page(rows,lim);
  end if;
  if p_command in ('getDonation','updateDonation','donationAction','reviewFood') then
    select * into l from public.listings where id=(p_payload->>'id')::uuid for update;
    if not found then raise exception 'NOT_FOUND'; end if;
    if p_command='getDonation' then
      perform orpon_private.assert_fields(p_payload,array['id'],array['id']);
      if l.status<>'PUBLISHED' and not (orpon_private.listing_owner(actor,l) or admin or reviewer) then raise exception 'NOT_FOUND'; end if;
      return orpon_private.listing_dto(l,actor);
    end if;
    if p_command='reviewFood' then
      if not reviewer or orpon_private.listing_owner(actor,l) then raise exception 'FORBIDDEN'; end if;
    elsif not orpon_private.listing_owner(actor,l) then raise exception 'NOT_FOUND'; end if;
  end if;
  if p_command in ('createDonation','updateDonation') then
    perform orpon_private.assert_fields(p_payload,array['id','kind','organizationId','title','description','category','unit','quantity','area','publicPin','pickupPointId','pickupWindow','food','condition'],array['kind','title','description','category','unit','quantity','area','publicPin','pickupPointId','pickupWindow']);
    if replay then
      select * into l from public.listings where id=(old.result->>'id')::uuid;
      if not orpon_private.listing_owner(actor,l) then raise exception 'NOT_FOUND'; end if;
    else
      perform orpon_private.validate_resource(p_payload); perform orpon_private.validate_window(p_payload->'pickupWindow');
      v_org:=(p_payload->>'organizationId')::uuid;
      if v_org is not null and not orpon_private.member(actor,v_org) then raise exception 'FORBIDDEN'; end if;
      if not exists(select 1 from public.pickup_points where id=(p_payload->>'pickupPointId')::uuid and approved and (p_payload->>'kind'<>'FOOD' or food_allowed)) then raise exception 'INELIGIBLE'; end if;
      cutoff_time:=(p_payload->'pickupWindow'->>'end')::timestamptz;
      if p_payload->>'kind'='FOOD' then
        cutoff_time:=orpon_private.validate_food(p_payload);
        if not exists(select 1 from public.food_donor_reviews where user_id=actor and organization_id is not distinct from v_org and donor_class=p_payload->'food'->>'source' and state='APPROVED') then raise exception 'FORBIDDEN'; end if;
        if (p_payload->'food'->>'source'='BUSINESS_SURPLUS')<>(v_org is not null) then raise exception 'INELIGIBLE'; end if;
        if v_org is not null and not exists(select 1 from public.organizations where id=v_org and type='BUSINESS') then raise exception 'INELIGIBLE'; end if;
      elsif p_payload ? 'food' or p_payload->>'condition' is null or p_payload->>'condition' not in ('NEW','GOOD','FAIR') then raise exception 'VALIDATION_ERROR'; end if;
      if p_command='updateDonation' then
        if l.status<>'DRAFT' or exists(select 1 from public.claims where listing_id=l.id) then raise exception 'CONFLICT'; end if;
        v_id:=l.id;
        delete from public.listings where id=l.id;
      else v_id:=gen_random_uuid(); end if;
      insert into public.listings(id,donor_user_id,organization_id,kind,title,description,category,unit,quantity,area,latitude,longitude,pickup_point_id,pickup_start,pickup_end,cutoff,food,condition,batch_id)
        values(v_id,actor,v_org,p_payload->>'kind',orpon_private.require_text(p_payload->'title',3,160),orpon_private.require_text(p_payload->'description',3,3000),p_payload->>'category',p_payload->>'unit',orpon_private.quantity(p_payload->'quantity',p_payload->>'unit'),
          p_payload->>'area',(p_payload->'publicPin'->>'latitude')::numeric,(p_payload->'publicPin'->>'longitude')::numeric,(p_payload->>'pickupPointId')::uuid,
          (p_payload->'pickupWindow'->>'start')::timestamptz,(p_payload->'pickupWindow'->>'end')::timestamptz,cutoff_time,p_payload->'food',p_payload->>'condition',case when p_payload->>'kind'='FOOD' then gen_random_uuid() end) returning * into l;
    end if;
    result:=orpon_private.listing_dto(l,actor); v_id:=l.id;
  elsif p_command in ('donationAction','reviewFood') then
    if p_command='donationAction' then
      perform orpon_private.assert_fields(p_payload,array['id','action','reason'],array['id','action','reason']);
      v_action:=p_payload->>'action';
    else
      perform orpon_private.assert_fields(p_payload,array['id','decision','reason'],array['id','decision','reason']);
      v_action:=p_payload->>'decision';
    end if;
    reason:=orpon_private.require_text(p_payload->'reason',3,1000);
    if not replay then
      if p_command='reviewFood' then
        if l.kind<>'FOOD' or l.status<>'PENDING_REVIEW' then raise exception 'CONFLICT'; end if;
        if v_action not in ('APPROVE','REJECT') then raise exception 'VALIDATION_ERROR'; end if;
        if v_action='APPROVE' then
          perform orpon_private.validate_food(jsonb_build_object('food',l.food,'category',l.category,'pickupWindow',jsonb_build_object('start',orpon_private.stamp(l.pickup_start),'end',orpon_private.stamp(l.pickup_end))));
          update public.listings set food_review_by=actor,status='PUBLISHED',updated_at=now() where id=l.id returning * into l;
          if not orpon_private.donor_eligible(l) then raise exception 'INELIGIBLE'; end if;
        else update public.listings set status='REJECTED',updated_at=now() where id=l.id returning * into l; end if;
      elsif v_action in ('SUBMIT','PUBLISH') then
        if l.status<>'DRAFT' or l.cutoff<=now() then raise exception 'CONFLICT'; end if;
        if l.kind='FOOD' and v_action='PUBLISH' then raise exception 'FORBIDDEN'; end if;
        update public.listings set status=case when kind='FOOD' then 'PENDING_REVIEW' else 'PUBLISHED' end,updated_at=now() where id=l.id returning * into l;
      elsif v_action='CANCEL' then
        if l.status not in ('DRAFT','PENDING_REVIEW','PUBLISHED') then raise exception 'CONFLICT'; end if;
        update public.listings set status='CANCELLED',updated_at=now() where id=l.id returning * into l;
        update public.claims set state='CANCELLED' where listing_id=l.id and state in ('REQUESTED','RESERVED');
      elsif v_action='REJECT' then raise exception 'FORBIDDEN';
      else raise exception 'VALIDATION_ERROR'; end if;
    end if;
    result:=orpon_private.listing_dto(l,actor); v_id:=l.id;
  elsif p_command in ('createNeed','updateNeed','getNeed','needAction') then
    if p_command<>'createNeed' then
      select * into n from public.needs where id=(p_payload->>'id')::uuid for update;
      if not found or (n.status<>'OPEN' and not orpon_private.need_owner(actor,n)) then raise exception 'NOT_FOUND'; end if;
      if p_command='getNeed' then perform orpon_private.assert_fields(p_payload,array['id'],array['id']); return orpon_private.need_dto(n); end if;
      if not orpon_private.need_owner(actor,n) then raise exception 'NOT_FOUND'; end if;
    end if;
    if p_command='needAction' then
      perform orpon_private.assert_fields(p_payload,array['id','action','reason'],array['id','action','reason']);
      reason:=orpon_private.require_text(p_payload->'reason',3,1000);
      if p_payload->>'action' not in ('CLOSE','CANCEL') then raise exception 'VALIDATION_ERROR'; end if;
      if not replay then
        if exists(select 1 from public.claims x where need_id=n.id and orpon_private.claim_committed(x) and state<>'CONFIRMED') then raise exception 'CONFLICT'; end if;
        update public.needs set status=case p_payload->>'action' when 'CLOSE' then 'CLOSED' else 'CANCELLED' end,updated_at=now() where id=n.id returning * into n; end if;
    else
      perform orpon_private.assert_fields(p_payload,array['id','organizationId','kind','category','unit','quantity','urgency','deadline','area','publicPin','assisted','authorityConfirmed'],array['kind','category','unit','quantity','urgency','deadline','area','publicPin']);
      if replay then select * into n from public.needs where id=(old.result->>'id')::uuid;
      else
        perform orpon_private.validate_resource(p_payload);
        v_org:=(p_payload->>'organizationId')::uuid;
        if v_org is not null and not orpon_private.member(actor,v_org) then raise exception 'FORBIDDEN'; end if;
        if orpon_private.timestamp(p_payload->'deadline')<=now() then raise exception 'EXPIRED'; end if;
        if p_payload->>'urgency' not in ('NORMAL','URGENT') then raise exception 'VALIDATION_ERROR'; end if;
        if coalesce((p_payload->>'assisted')::boolean,false) and (v_org is null or p_payload->'authorityConfirmed' is distinct from 'true'::jsonb or not exists(select 1 from public.organizations where id=v_org and type in ('NGO','COMMUNITY'))) then raise exception 'FORBIDDEN'; end if;
        if p_command='updateNeed' then
          if exists(select 1 from public.claims where need_id=n.id) then raise exception 'CONFLICT'; end if;
          v_id:=n.id; delete from public.needs where id=n.id;
        else v_id:=gen_random_uuid(); end if;
        insert into public.needs(id,creator_user_id,organization_id,kind,category,unit,quantity,urgency,deadline,area,latitude,longitude,assisted,authority_confirmed)
          values(v_id,actor,v_org,p_payload->>'kind',p_payload->>'category',p_payload->>'unit',orpon_private.quantity(p_payload->'quantity',p_payload->>'unit'),p_payload->>'urgency',(p_payload->>'deadline')::timestamptz,
            p_payload->>'area',(p_payload->'publicPin'->>'latitude')::numeric,(p_payload->'publicPin'->>'longitude')::numeric,coalesce((p_payload->>'assisted')::boolean,false),coalesce((p_payload->>'authorityConfirmed')::boolean,false)) returning * into n;
      end if;
    end if;
    if not orpon_private.need_owner(actor,n) then raise exception 'NOT_FOUND'; end if;
    result:=orpon_private.need_dto(n); v_id:=n.id;
  elsif p_command in ('getCapacity','updateCapacity') then
    v_org:=(p_payload->>'id')::uuid;
    if not orpon_private.member(actor,v_org) then raise exception 'NOT_FOUND'; end if;
    if p_command='getCapacity' then
      perform orpon_private.assert_fields(p_payload,array['id'],array['id']);
      return (select coalesce(jsonb_agg(orpon_private.capacity_dto(x) order by category,unit),'[]') from public.receiving_capacity x where organization_id=v_org);
    end if;
    perform orpon_private.assert_fields(p_payload,array['id','category','unit','quantity','window'],array['id','category','unit','quantity','window']);
    perform orpon_private.validate_window(p_payload->'window');
    q:=orpon_private.quantity(p_payload->'quantity',p_payload->>'unit');
    perform pg_advisory_xact_lock(hashtextextended('capacity:'||v_org::text||(p_payload->>'category')||(p_payload->>'unit'),0));
    perform 1 from public.receiving_capacity where organization_id=v_org and category=p_payload->>'category' and unit=p_payload->>'unit' for update;
    select coalesce(sum(x.quantity),0) into used from public.claims x join public.listings y on y.id=x.listing_id where x.organization_id=v_org and y.category=p_payload->>'category' and y.unit=p_payload->>'unit' and orpon_private.claim_committed(x) and x.state<>'CONFIRMED';
    if q<used then raise exception 'CONFLICT'; end if;
    insert into public.receiving_capacity(organization_id,category,unit,quantity,window_start,window_end)
      values(v_org,p_payload->>'category',p_payload->>'unit',q,(p_payload->'window'->>'start')::timestamptz,(p_payload->'window'->>'end')::timestamptz)
      on conflict(organization_id,category,unit) do update set quantity=excluded.quantity,window_start=excluded.window_start,window_end=excluded.window_end returning * into cap;
    result:=orpon_private.capacity_dto(cap); v_id:=v_org;
  elsif p_command in ('createClaim','getClaim','claimAction','getTask','taskAction','handoverToken','redeemHandover') then
    if p_command='createClaim' then
      perform orpon_private.assert_fields(p_payload,array['listingId','quantity','organizationId','needId','method'],array['listingId','quantity','method']);
      v_id:=(p_payload->>'listingId')::uuid;
    elsif p_command in ('getClaim','claimAction') then
      select listing_id into v_id from public.claims where id=(p_payload->>'id')::uuid;
    else
      select x.listing_id into v_id from public.delivery_tasks y join public.claims x on x.id=y.claim_id where y.id=(p_payload->>'id')::uuid;
    end if;
    select * into l from public.listings where id=v_id for update;
    if not found then raise exception 'NOT_FOUND'; end if;
    -- All inventory transitions take the listing lock first, then allocation, need and capacity.
    update public.claims set state='EXPIRED' where listing_id=l.id and state='RESERVED' and reserved_until<=now();
    if p_command='createClaim' then
      if replay then
        select * into c from public.claims where id=(old.result->>'id')::uuid;
        if c.requester_user_id<>actor then raise exception 'NOT_FOUND'; end if;
      else
        if orpon_private.listing_available(l)<=0 then raise exception 'EXPIRED'; end if;
        if p_payload->>'method' not in ('SELF_PICKUP','VOLUNTEER') then raise exception 'VALIDATION_ERROR'; end if;
        q:=orpon_private.quantity(p_payload->'quantity',l.unit);
        if q>orpon_private.listing_available(l) then raise exception 'CONFLICT'; end if;
        c.id:=gen_random_uuid(); c.listing_id:=l.id; c.requester_user_id:=actor; c.organization_id:=(p_payload->>'organizationId')::uuid;
        c.need_id:=(p_payload->>'needId')::uuid;
        perform orpon_private.check_recipient(c,l,q);
        insert into public.claims(id,listing_id,requester_user_id,organization_id,need_id,requested_quantity,method)
          values(c.id,l.id,actor,c.organization_id,c.need_id,q,p_payload->>'method') returning * into c;
        perform orpon_private.notify(l.donor_user_id,'claim:'||c.id,'CLAIM_REQUESTED',c.id);
      end if;
      result:=orpon_private.claim_dto(c); v_id:=c.id;
    else
      if p_command in ('getClaim','claimAction') then
        select * into c from public.claims where id=(p_payload->>'id')::uuid for update;
        if not orpon_private.claim_party(actor,c,l) then raise exception 'NOT_FOUND'; end if;
        select * into t from public.delivery_tasks where claim_id=c.id for update;
      else
        select * into t from public.delivery_tasks where id=(p_payload->>'id')::uuid for update;
        select * into c from public.claims where id=t.claim_id for update;
        if not orpon_private.claim_party(actor,c,l) and t.assignee is distinct from actor
          and not (p_command in ('getTask','taskAction') and c.method='VOLUNTEER' and c.state='RESERVED' and t.assignee is null and orpon_private.has_role(actor,'VOLUNTEER')) then raise exception 'NOT_FOUND'; end if;
      end if;
      if p_command in ('getClaim','getTask') then
        perform orpon_private.assert_fields(p_payload,array['id'],array['id']);
        if p_command='getClaim' then return orpon_private.claim_dto(c); else return orpon_private.task_dto(t,c,actor); end if;
      elsif p_command='claimAction' then
        perform orpon_private.assert_fields(p_payload,array['id','action','quantity','reason'],array['id','action','reason']);
        reason:=orpon_private.require_text(p_payload->'reason',3,1000); v_action:=p_payload->>'action';
        if v_action in ('APPROVE','REJECT') and not orpon_private.listing_owner(actor,l) then raise exception 'FORBIDDEN'; end if;
        if v_action in ('WITHDRAW','CANCEL') and not (orpon_private.listing_owner(actor,l) or c.requester_user_id=actor) then raise exception 'FORBIDDEN'; end if;
        if not replay then
          if v_action='APPROVE' then
            if c.state<>'REQUESTED' then raise exception 'CONFLICT'; end if;
            q:=orpon_private.quantity(coalesce(p_payload->'quantity',to_jsonb(c.requested_quantity)),l.unit);
            if q>c.requested_quantity or q>orpon_private.listing_available(l) then raise exception 'CONFLICT'; end if;
            if l.cutoff<=greatest(now(),l.pickup_start)+interval '30 minutes' then raise exception 'EXPIRED'; end if;
            perform orpon_private.check_recipient(c,l,q);
            expires:=least(l.cutoff-interval '15 minutes',greatest(now(),l.pickup_start)+interval '30 minutes');
            update public.claims set quantity=q,state='RESERVED',reserved_until=expires where id=c.id returning * into c;
            insert into public.delivery_tasks(claim_id,assignee) values(c.id,case when c.method='SELF_PICKUP' then c.requester_user_id end) returning * into t;
            perform orpon_private.notify(c.requester_user_id,'approved:'||c.id,'CLAIM_APPROVED',c.id);
          elsif v_action in ('REJECT','WITHDRAW','CANCEL') then
            if c.state not in ('REQUESTED','RESERVED') then raise exception 'CONFLICT'; end if;
            update public.claims set state=case v_action when 'REJECT' then 'REJECTED' else 'CANCELLED' end where id=c.id returning * into c;
            perform orpon_private.notify(c.requester_user_id,'cancel:'||c.id,'CLAIM_CANCELLED',c.id);
          else raise exception 'VALIDATION_ERROR'; end if;
        end if;
        result:=orpon_private.claim_dto(c); v_id:=c.id;
      elsif p_command='taskAction' then
        perform orpon_private.assert_fields(p_payload,array['id','action','schedule','reason','safetyConfirmed'],array['id','action']);
        v_action:=p_payload->>'action';
        if not replay then
          if v_action='SCHEDULE' then
            if not orpon_private.listing_owner(actor,l) or c.state<>'RESERVED' then raise exception 'FORBIDDEN'; end if;
            perform orpon_private.validate_window(p_payload->'schedule');
            if (p_payload->'schedule'->>'start')::timestamptz<greatest(now(),l.pickup_start) or (p_payload->'schedule'->>'end')::timestamptz>least(c.reserved_until,l.cutoff-interval '15 minutes') then raise exception 'EXPIRED'; end if;
            update public.delivery_tasks set schedule_start=(p_payload->'schedule'->>'start')::timestamptz,schedule_end=(p_payload->'schedule'->>'end')::timestamptz where id=t.id returning * into t;
          elsif v_action='ACCEPT' then
            if not orpon_private.has_role(actor,'VOLUNTEER') or orpon_private.claim_party(actor,c,l) then raise exception 'FORBIDDEN'; end if;
            if c.state<>'RESERVED' or c.method<>'VOLUNTEER' or t.assignee is not null or t.schedule_start is null or c.reserved_until<=now() then raise exception 'CONFLICT'; end if;
            if l.kind='FOOD' and not reviewer then raise exception 'INELIGIBLE'; end if;
            perform pg_advisory_xact_lock(hashtextextended('volunteer:'||actor::text,0));
            if exists(select 1 from public.delivery_tasks y join public.claims x on x.id=y.claim_id where y.assignee=actor and x.state in ('RESERVED','PICKED_UP','DELIVERED') and (y.schedule_start,y.schedule_end) overlaps(t.schedule_start,t.schedule_end)) then raise exception 'CONFLICT'; end if;
            update public.delivery_tasks set assignee=actor where id=t.id returning * into t;
          elsif v_action='MARK_DELIVERED' then
            if t.assignee is distinct from actor or c.state<>'PICKED_UP' then raise exception 'FORBIDDEN'; end if;
            if l.status in ('QUARANTINED','RECALLED') or l.cutoff<=now() then raise exception 'EXPIRED'; end if;
            if c.method='SELF_PICKUP' then raise exception 'INELIGIBLE'; end if;
            update public.claims set state='DELIVERED' where id=c.id returning * into c;
          elsif v_action in ('FAIL','REJECT') then
            reason:=orpon_private.require_text(p_payload->'reason',3,1000);
            if not (t.assignee=actor or c.requester_user_id=actor or orpon_private.listing_owner(actor,l)) then raise exception 'FORBIDDEN'; end if;
            if c.state not in ('RESERVED','PICKED_UP','DELIVERED') then raise exception 'CONFLICT'; end if;
            update public.claims set state=case when picked_up_at is null then 'CANCELLED' else 'FAILED' end where id=c.id returning * into c;
            perform orpon_private.notify(l.donor_user_id,'failed:'||c.id,'DELIVERY_FAILED',c.id,true);
          elsif v_action in ('CONFIRM_PICKUP','CONFIRM_RECEIPT') then
            -- Confirmation requires the separate actor-bound one-use PIN endpoint.
            raise exception 'INELIGIBLE';
          else raise exception 'VALIDATION_ERROR'; end if;
        end if;
        result:=orpon_private.task_dto(t,c,actor); v_id:=t.id;
      elsif p_command in ('handoverToken','redeemHandover') then
        if p_command='handoverToken' then perform orpon_private.assert_fields(p_payload,array['id','stage'],array['id','stage']);
        else perform orpon_private.assert_fields(p_payload,array['id','stage','token','safetyConfirmed'],array['id','stage','token','safetyConfirmed']); end if;
        v_action:=p_payload->>'stage';
        if v_action not in ('PICKUP','RECEIPT') or not (l.status='PUBLISHED' or (l.status='CANCELLED' and v_action='RECEIPT' and c.picked_up_at is not null)) or l.cutoff<=now() or not orpon_private.donor_eligible(l) then raise exception 'INELIGIBLE'; end if;
        if v_action='PICKUP' then
          if c.state<>'RESERVED' or c.reserved_until<=now() or now()<l.pickup_start or t.assignee is null then raise exception 'EXPIRED'; end if;
          redeemer:=t.assignee;
        else
          if c.state not in ('PICKED_UP','DELIVERED') then raise exception 'CONFLICT'; end if;
          redeemer:=c.requester_user_id;
        end if;
        if p_command='handoverToken' then
          if (v_action='PICKUP' and not orpon_private.listing_owner(actor,l)) or (v_action='RECEIPT' and not (t.assignee=actor or (c.method='SELF_PICKUP' and orpon_private.listing_owner(actor,l)))) or actor=redeemer then raise exception 'FORBIDDEN'; end if;
          if v_action='RECEIPT' and c.method='VOLUNTEER' and c.state<>'DELIVERED' then raise exception 'CONFLICT'; end if;
          loop
            random_value:=('x'||encode(extensions.gen_random_bytes(4),'hex'))::bit(32)::bigint;
            exit when random_value<4200000000;
          end loop;
          pin:=lpad((random_value%100000000)::text,8,'0'); expires:=least(now()+interval '5 minutes',l.cutoff,case when v_action='PICKUP' then c.reserved_until else l.cutoff end);
          insert into orpon_private.handover_tokens(task_id,stage,hash,issuer,redeemer,expires_at)
            values(t.id,v_action,encode(extensions.digest(pin,'sha256'),'hex'),actor,redeemer,expires)
            on conflict(task_id,stage) do update set hash=excluded.hash,issuer=excluded.issuer,redeemer=excluded.redeemer,expires_at=excluded.expires_at,used_at=null;
          insert into public.audit_events(actor_id,event,entity_id) values(actor,'HANDOVER_TOKEN_ISSUED',t.id);
          return jsonb_build_object('token',pin,'expiresAt',orpon_private.stamp(expires),'stage',v_action);
        end if;
        if actor<>redeemer or p_payload->'safetyConfirmed' is distinct from 'true'::jsonb then raise exception 'FORBIDDEN'; end if;
        if t.token_window<now()-interval '1 minute' then t.token_attempts:=0; t.token_window:=now(); end if;
        if t.token_attempts>=5 then return jsonb_build_object('_error','RATE_LIMITED'); end if;
        select * into token_row from orpon_private.handover_tokens where task_id=t.id and stage=v_action for update;
        if not found or token_row.redeemer<>actor or token_row.used_at is not null or token_row.expires_at<=now() or token_row.hash<>encode(extensions.digest(coalesce(p_payload->>'token',''),'sha256'),'hex') then
          update public.delivery_tasks set token_attempts=t.token_attempts+1,token_window=t.token_window where id=t.id;
          return jsonb_build_object('_error','CONFLICT');
        end if;
        perform orpon_private.check_recipient(c,l,c.quantity);
        if v_action='PICKUP' then
          update public.claims set state='PICKED_UP',picked_up_at=now() where id=c.id returning * into c;
          update public.delivery_tasks set pickup_confirmed_by=token_row.issuer where id=t.id returning * into t;
        else
          if t.pickup_confirmed_by=actor then raise exception 'FORBIDDEN'; end if;
          update public.claims set state='CONFIRMED',confirmed_at=now() where id=c.id returning * into c;
          update public.delivery_tasks set receipt_confirmed_by=actor where id=t.id returning * into t;
          insert into public.impact_events(allocation_id,donor_user_id,recipient_user_id,organization_id,kind,category,unit,quantity)
            values(c.id,l.donor_user_id,c.requester_user_id,c.organization_id,l.kind,l.category,l.unit,c.quantity) on conflict do nothing;
          perform orpon_private.notify(l.donor_user_id,'confirmed:'||c.id,'HANDOVER_CONFIRMED',c.id);
        end if;
        update orpon_private.handover_tokens set used_at=now() where task_id=t.id and stage=v_action;
        insert into public.audit_events(actor_id,event,entity_id) values(actor,'HANDOVER_'||v_action,t.id);
        return orpon_private.task_dto(t,c,actor);
      end if;
    end if;
  elsif p_command in ('listClaims','listTasks') then
    perform orpon_private.assert_fields(p_payload,array['limit','cursor','available']);
    if p_command='listClaims' then
      select coalesce(jsonb_agg(jsonb_build_object('cursor',x.id,'entity',orpon_private.claim_dto(x)) order by x.id),'[]') into rows
      from (select y.* from public.claims y join public.listings z on z.id=y.listing_id where (cursor_id is null or y.id>cursor_id) and orpon_private.claim_party(actor,y,z) order by y.id limit lim+1) x;
    else
      if p_payload->>'available'='true' and not orpon_private.has_role(actor,'VOLUNTEER') then raise exception 'FORBIDDEN'; end if;
      select coalesce(jsonb_agg(jsonb_build_object('cursor',x.id,'entity',orpon_private.task_dto(x,cx,actor)) order by x.id),'[]') into rows
      from (select y.* from public.delivery_tasks y join public.claims z on z.id=y.claim_id join public.listings a on a.id=z.listing_id
        where (cursor_id is null or y.id>cursor_id) and (case when p_payload->>'available'='true' then z.method='VOLUNTEER' and y.assignee is null and z.state='RESERVED' and z.reserved_until>now()
          and a.status='PUBLISHED' and a.cutoff>now() and (a.kind='ITEM' or reviewer) and not orpon_private.claim_party(actor,z,a)
          else orpon_private.claim_party(actor,z,a) or y.assignee=actor end) order by y.id limit lim+1) x join public.claims cx on cx.id=x.claim_id;
    end if;
    return orpon_private.page(rows,lim);
  elsif p_command in ('createReport','listReports','decideReport') then
    if p_command='listReports' then
      if not admin then raise exception 'FORBIDDEN'; end if;
      perform orpon_private.assert_fields(p_payload,array['limit','cursor']);
      select coalesce(jsonb_agg(jsonb_build_object('cursor',x.id,'entity',orpon_private.report_dto(x)) order by x.id),'[]') into rows
        from (select * from public.reports where cursor_id is null or id>cursor_id order by id limit lim+1) x;
      return orpon_private.page(rows,lim);
    elsif p_command='decideReport' then
      if not admin then raise exception 'FORBIDDEN'; end if;
      perform orpon_private.assert_fields(p_payload,array['id','action','reason'],array['id','action','reason']);
      reason:=orpon_private.require_text(p_payload->'reason',3,1000);
      select * into r from public.reports where id=(p_payload->>'id')::uuid for update;
      if not found then raise exception 'NOT_FOUND'; end if;
      if p_payload->>'action' not in ('MODERATE','CLOSE','SUSPEND') then raise exception 'VALIDATION_ERROR'; end if;
      if not replay then
        if p_payload->>'action'='SUSPEND' then
          if r.target_type<>'LISTING' then raise exception 'INELIGIBLE'; end if;
          select * into l from public.listings where id=r.target_id for update;
          update public.listings set status='QUARANTINED',updated_at=now() where id=l.id;
          update public.claims set state='QUARANTINED' where listing_id=l.id and state in ('REQUESTED','RESERVED','PICKED_UP','DELIVERED','FAILED');
        end if;
        update public.reports set state=case p_payload->>'action' when 'CLOSE' then 'CLOSED' else 'MODERATED' end,decision_reason=reason where id=r.id returning * into r;
      end if;
    else
      perform orpon_private.assert_fields(p_payload,array['targetType','targetId','category','reason'],array['targetType','targetId','category','reason']);
      if replay then select * into r from public.reports where id=(old.result->>'id')::uuid and reporter_id=actor;
      else
        reason:=orpon_private.require_text(p_payload->'reason',3,1000);
        if p_payload->>'targetType'='LISTING' then
          select * into l from public.listings where id=(p_payload->>'targetId')::uuid;
          if not found or (l.status<>'PUBLISHED' and not orpon_private.listing_owner(actor,l)) then raise exception 'NOT_FOUND'; end if;
        elsif p_payload->>'targetType' in ('CLAIM','TASK') then
          if p_payload->>'targetType'='CLAIM' then select * into c from public.claims where id=(p_payload->>'targetId')::uuid;
          else select x.* into c from public.claims x join public.delivery_tasks y on y.claim_id=x.id where y.id=(p_payload->>'targetId')::uuid; end if;
          if not found then raise exception 'NOT_FOUND'; end if;
          select * into l from public.listings where id=c.listing_id;
          if not orpon_private.claim_party(actor,c,l) and not exists(select 1 from public.delivery_tasks where claim_id=c.id and assignee=actor) then raise exception 'NOT_FOUND'; end if;
        else raise exception 'VALIDATION_ERROR'; end if;
        insert into public.reports(reporter_id,target_type,target_id,category,reason)
          values(actor,p_payload->>'targetType',(p_payload->>'targetId')::uuid,p_payload->>'category',reason) returning * into r;
      end if;
    end if;
    result:=orpon_private.report_dto(r); v_id:=r.id;
  elsif p_command in ('createIncident','recallBatch','listIncidents') then
    if p_command='listIncidents' then
      if not (admin or reviewer) then raise exception 'FORBIDDEN'; end if;
      perform orpon_private.assert_fields(p_payload,array['limit','cursor']);
      select coalesce(jsonb_agg(jsonb_build_object('cursor',x.id,'entity',orpon_private.incident_dto(x)) order by x.id),'[]') into rows
        from (select * from public.incidents where cursor_id is null or id>cursor_id order by id limit lim+1) x;
      return orpon_private.page(rows,lim);
    end if;
    if p_command='recallBatch' then
      if not (admin or reviewer) then raise exception 'FORBIDDEN'; end if;
      perform orpon_private.assert_fields(p_payload,array['id','action','reason','disposition'],array['id','action','reason']);
      v_action:=p_payload->>'action';
      if v_action not in ('QUARANTINE','RECALL','RESOLVE') then raise exception 'VALIDATION_ERROR'; end if;
    else
      perform orpon_private.assert_fields(p_payload,array['id','reason'],array['id','reason']); v_action:='QUARANTINE';
    end if;
    reason:=orpon_private.require_text(p_payload->'reason',3,1000);
    select * into l from public.listings where batch_id=(p_payload->>'id')::uuid for update;
    if not found then raise exception 'NOT_FOUND'; end if;
    if p_command='createIncident' and not (l.status='PUBLISHED' or orpon_private.listing_owner(actor,l)
      or exists(select 1 from public.claims x left join public.delivery_tasks y on y.claim_id=x.id where x.listing_id=l.id and (x.requester_user_id=actor or y.assignee=actor))) then raise exception 'NOT_FOUND'; end if;
    select * into i from public.incidents where batch_id=l.batch_id and state<>'RESOLVED' for update;
    if not replay then
      if v_action='RESOLVE' then
        if i.id is null or p_payload->>'disposition' is null or p_payload->>'disposition' not in ('DISPOSE','RETURN_TO_DONOR','RETAIN_QUARANTINE') then raise exception 'VALIDATION_ERROR'; end if;
        update public.incidents set state='RESOLVED',reason=reason,disposition=p_payload->>'disposition',updated_at=now() where id=i.id returning * into i;
        -- Resolution records disposition; it never reopens quarantined inventory.
      else
        if i.id is null then
          insert into public.incidents(batch_id,reporter_id,state,reason) values(l.batch_id,actor,case v_action when 'RECALL' then 'RECALLED' else 'QUARANTINED' end,reason) returning * into i;
        else
          update public.incidents set state=case when state='RECALLED' or v_action='RECALL' then 'RECALLED' else 'QUARANTINED' end,reason=reason,updated_at=now() where id=i.id returning * into i;
        end if;
        update public.listings set status=i.state,updated_at=now() where id=l.id;
        update public.claims set state='QUARANTINED' where listing_id=l.id and state in ('REQUESTED','RESERVED','PICKED_UP','DELIVERED','FAILED');
        for recipient in select l.donor_user_id union select x.requester_user_id from public.claims x where x.listing_id=l.id
          union select y.assignee from public.delivery_tasks y join public.claims x on x.id=y.claim_id where x.listing_id=l.id and y.assignee is not null loop
          perform orpon_private.notify(recipient,'incident:'||i.id||':'||i.state,'FOOD_'||i.state,l.batch_id,true);
        end loop;
      end if;
    else select * into i from public.incidents where id=(old.result->>'id')::uuid; end if;
    result:=orpon_private.incident_dto(i); v_id:=i.id;
  elsif p_command='matches' then
    perform orpon_private.assert_fields(p_payload,array['needId','listingId','limit','cursor']);
    if ((p_payload ? 'needId')::integer+(p_payload ? 'listingId')::integer)<>1 then raise exception 'VALIDATION_ERROR'; end if;
    if p_payload ? 'needId' then
      select * into n from public.needs where id=(p_payload->>'needId')::uuid;
      if not found or not orpon_private.need_owner(actor,n) then raise exception 'NOT_FOUND'; end if;
    else
      select * into l from public.listings where id=(p_payload->>'listingId')::uuid;
      if not found or not orpon_private.listing_owner(actor,l) then raise exception 'NOT_FOUND'; end if;
    end if;
    select coalesce(jsonb_agg(jsonb_build_object('cursor',x.cursor,'entity',x.entity) order by x.priority,x.distance,x.cursor),'[]') into rows from (
      select case when p_payload ? 'needId' then a.id else b.id end as cursor, case b.urgency when 'URGENT' then 0 else 1 end as priority,
        orpon_private.distance_km(a.latitude,a.longitude,b.latitude,b.longitude) as distance,
        jsonb_build_object('listing',orpon_private.listing_dto(a,actor),'need',orpon_private.need_dto(b),
          'distanceKm',round(orpon_private.distance_km(a.latitude,a.longitude,b.latitude,b.longitude),2),
          'reasons',jsonb_build_array('Compatible resource and unit.','Current unexpired eligible stock.','Priority: '||b.urgency),
          'timingAssumption','Coarse straight-line distance, not traffic ETA. Verify pickup and allow at least 30 minutes before cutoff.') as entity
      from public.listings a join public.needs b on a.kind=b.kind and a.category=b.category and a.unit=b.unit
      where (case when p_payload ? 'needId' then b.id=n.id else a.id=l.id end) and a.donor_user_id<>b.creator_user_id
        and b.status='OPEN' and b.deadline>now()+interval '30 minutes' and orpon_private.listing_available(a)>0
        and a.cutoff>greatest(now(),a.pickup_start)+interval '30 minutes'
        and (b.organization_id is null or exists(select 1 from public.receiving_capacity cap where cap.organization_id=b.organization_id and cap.category=a.category and cap.unit=a.unit
          and cap.window_start<=greatest(now(),a.pickup_start) and cap.window_end>=least(a.cutoff,now()+interval '30 minutes') and cap.quantity>0))
        and (b.organization_id is null or orpon_private.member(b.creator_user_id,b.organization_id))
        and not orpon_private.listing_owner(b.creator_user_id,a)
        and exists(select 1 from public.profiles where user_id=b.creator_user_id and state='ACTIVE')
        and (orpon_private.need_dto(b)->>'committedQuantity')::numeric<b.quantity
        and (cursor_id is null or (case when p_payload ? 'needId' then a.id else b.id end)>cursor_id)
      order by (case when p_payload ? 'needId' then a.id else b.id end) limit lim+1
    ) x;
    return orpon_private.page(rows,lim);
  else raise exception 'NOT_FOUND'; end if;
  if result is null then raise exception 'NOT_FOUND'; end if;
  if mutation and not replay then
    insert into public.audit_events(actor_id,event,entity_id,reason) values(actor,'rescue:'||p_command,v_id,reason);
    if p_idempotency_key is not null then
      insert into orpon_private.idempotency(actor_id,command,key,payload,result) values(actor,'rescue:'||p_command,p_idempotency_key,p_payload,result);
    end if;
  end if;
  return result;
end $$;
revoke all on function public.orpon_rescue(text,jsonb,text) from public,anon,authenticated;
grant execute on function public.orpon_rescue(text,jsonb,text) to anon,authenticated;
