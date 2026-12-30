create table public.waste_records (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id), created_by uuid not null references public.profiles(user_id),
 local_date date not null, category text not null check(category in ('PACKAGED_FOOD','PRODUCE','PREPARED_FOOD')), unit text not null check(unit in ('KG','L','UNIT','PACK','PORTION')),
 basis text not null check(basis in ('MEASURED','DECLARED')), produced numeric(12,3) not null, surplus numeric(12,3) not null, rescued numeric(12,3) not null, discarded numeric(12,3) not null,
 created_at timestamptz not null default now(), check(produced between 0 and 1000000 and surplus between 0 and produced and rescued>=0 and discarded>=0 and rescued+discarded<=surplus),
 check(unit in ('KG','L') or (trunc(produced)=produced and trunc(surplus)=surplus and trunc(rescued)=rescued and trunc(discarded)=discarded)),
 unique(organization_id,local_date,category,unit,basis)
);
create table public.sponsor_offers (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id), created_by uuid not null references public.profiles(user_id),
 target_organization_id uuid not null references public.organizations(id), campaign_id uuid references public.campaigns(id),
 category text not null check(category in ('TRANSPORT','PACKAGING','STORAGE','VENUE','EQUIPMENT')), unit text not null check(unit in ('TRIP','BOX','KG','L','HOUR','UNIT')),
 quantity numeric(12,3) not null check(quantity>0 and quantity<=1000000), available_from timestamptz not null, available_until timestamptz not null check(available_until>available_from),
 state text not null default 'OFFERED' check(state in ('OFFERED','ACCEPTED','FULFILMENT_REPORTED','FULFILLED','CANCELLED')),
 reported_by uuid references public.profiles(user_id), confirmed_by uuid references public.profiles(user_id), confirmed_at timestamptz,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), check(organization_id<>target_organization_id), check(reported_by is null or confirmed_by is null or reported_by<>confirmed_by),
 check(unit in ('KG','L','HOUR') or trunc(quantity)=quantity)
);
create index sponsor_offers_parties on public.sponsor_offers(organization_id,target_organization_id,id);
create table public.listing_templates (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.profiles(user_id), organization_id uuid references public.organizations(id),
 name text not null check(char_length(btrim(name)) between 3 and 100), template jsonb not null, created_at timestamptz not null default now()
);
create index listing_templates_owner on public.listing_templates(owner_id,organization_id,id);
do $$ declare t text; begin
 foreach t in array array['waste_records','sponsor_offers','listing_templates'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated',t);
 end loop;
end $$;
create function orpon_private.team_owner(actor uuid,org uuid) returns boolean language sql stable set search_path='' as $$
 select orpon_private.member(actor,org) and exists(select 1 from public.organization_memberships where organization_id=org and user_id=actor and role='OWNER' and state='ACTIVE')
$$;
create function orpon_private.local_date(v jsonb) returns date language plpgsql immutable set search_path='' as $$
declare d date; begin
 if jsonb_typeof(v) is distinct from 'string' or (v#>>'{}') !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'VALIDATION_ERROR'; end if;
 begin d:=(v#>>'{}')::date; exception when others then raise exception 'VALIDATION_ERROR'; end;
 return d;
end $$;
create function orpon_private.amount(v jsonb,u text) returns numeric language plpgsql immutable set search_path='' as $$
declare q numeric; begin
 if jsonb_typeof(v) is distinct from 'number' or u is null or u not in ('KG','L','UNIT','PACK','PORTION','TRIP','BOX','HOUR') then raise exception 'VALIDATION_ERROR'; end if;
 q:=(v#>>'{}')::numeric;
 if q<0 or q>1000000 or q<>round(q,3) or (u not in ('KG','L','HOUR') and q<>trunc(q)) then raise exception 'VALIDATION_ERROR'; end if;
 return q;
end $$;
create function orpon_private.safe_template(t jsonb) returns void language plpgsql immutable set search_path='' as $$
begin
 perform orpon_private.assert_fields(t,array['kind','title','description','category','unit','condition'],array['kind','title','description','category','unit']);
 perform orpon_private.require_text(t->'title',3,160); perform orpon_private.require_text(t->'description',3,3000);
 if t->>'kind' not in ('FOOD','ITEM') or t->>'category' not in ('PACKAGED_FOOD','PRODUCE','PREPARED_FOOD','CLOTHING','BOOKS','FURNITURE','HOUSEHOLD','WORKING_ELECTRONICS')
  or ((t->>'kind'='FOOD') is distinct from (t->>'category' in ('PACKAGED_FOOD','PRODUCE','PREPARED_FOOD')))
  or (t->>'kind'='FOOD' and t ? 'condition') or (t->>'kind'='ITEM' and coalesce(t->>'condition','') not in ('NEW','GOOD','FAIR')) then raise exception 'VALIDATION_ERROR'; end if;
 perform orpon_private.quantity('1',t->>'unit');
end $$;
create function orpon_private.waste_dto(w public.waste_records) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('id',w.id,'organizationId',w.organization_id,'date',w.local_date::text,'category',w.category,'unit',w.unit,'basis',w.basis,'produced',w.produced,'surplus',w.surplus,'rescued',w.rescued,'discarded',w.discarded,'synthetic',true)
$$;
create function orpon_private.sponsor_dto(s public.sponsor_offers) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('id',s.id,'organizationId',s.organization_id,'targetOrganizationId',s.target_organization_id,'campaignId',s.campaign_id,'category',s.category,'unit',s.unit,'quantity',s.quantity,'availableFrom',orpon_private.stamp(s.available_from),'availableUntil',orpon_private.stamp(s.available_until),'state',s.state,'synthetic',true)
$$;
create function orpon_private.template_dto(t public.listing_templates) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('id',t.id,'name',t.name,'organizationId',t.organization_id,'template',t.template)
$$;
create function public.orpon_enhancements(p_command text,p_payload jsonb default '{}',p_idempotency_key text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); w public.waste_records; s public.sponsor_offers; t public.listing_templates; m public.organization_memberships; c public.claims; l public.listings;
 old orpon_private.idempotency; org uuid; campaign uuid; member_id uuid; entity uuid; action text; reason text; field text; result jsonb; rows jsonb;
 replay boolean:=false; lim integer:=coalesce((p_payload->>'limit')::integer,20); cursor_id uuid:=(p_payload->>'cursor')::uuid; d_from date; d_to date; f timestamptz; e timestamptz;
begin
 if actor is null then raise exception 'UNAUTHENTICATED'; end if;
 perform 1 from public.profiles where user_id=actor and state='ACTIVE' for share;
 if not found then raise exception 'FORBIDDEN'; end if;
 if jsonb_typeof(p_payload) is distinct from 'object' or lim not between 1 and 100 then raise exception 'VALIDATION_ERROR'; end if;
 if p_idempotency_key is not null then
  if p_command not in ('createWasteRecord','createSponsorOffer','sponsorOfferAction','createListingTemplate','createTemplateDraft','inviteMember','memberAction') or p_idempotency_key !~ '^[A-Za-z0-9_-]{8,128}$' then raise exception 'VALIDATION_ERROR'; end if;
  perform pg_advisory_xact_lock(hashtextextended(actor::text||'p5:'||p_command||p_idempotency_key,0));
  select * into old from orpon_private.idempotency where actor_id=actor and command='p5:'||p_command and key=p_idempotency_key;
  if found then if old.payload<>p_payload then raise exception 'CONFLICT'; end if; replay:=true; end if;
 end if;
 if p_command in ('listWasteRecords','createWasteRecord','wasteAnalytics') then
  org:=(p_payload->>'id')::uuid;
  if not orpon_private.member(actor,org) or not exists(select 1 from public.organizations where id=org and type='BUSINESS') then raise exception 'NOT_FOUND'; end if;
  if p_command='createWasteRecord' then
   perform orpon_private.assert_fields(p_payload,array['id','date','category','unit','basis','produced','surplus','rescued','discarded'],array['id','date','category','unit','basis','produced','surplus','rescued','discarded']);
   if orpon_private.local_date(p_payload->'date')>(now() at time zone 'Asia/Dhaka')::date then raise exception 'INELIGIBLE'; end if;
   if replay then select * into w from public.waste_records where id=(old.result->>'id')::uuid and organization_id=org;
   else insert into public.waste_records(organization_id,created_by,local_date,category,unit,basis,produced,surplus,rescued,discarded)
    values(org,actor,orpon_private.local_date(p_payload->'date'),p_payload->>'category',p_payload->>'unit',p_payload->>'basis',orpon_private.amount(p_payload->'produced',p_payload->>'unit'),orpon_private.amount(p_payload->'surplus',p_payload->>'unit'),orpon_private.amount(p_payload->'rescued',p_payload->>'unit'),orpon_private.amount(p_payload->'discarded',p_payload->>'unit')) returning * into w; end if;
   result:=orpon_private.waste_dto(w); entity:=w.id;
  else
   perform orpon_private.assert_fields(p_payload,array['id','from','to','limit','cursor'],array['id','from','to']);
   d_from:=orpon_private.local_date(p_payload->'from'); d_to:=orpon_private.local_date(p_payload->'to');
   if d_from>d_to or d_to-d_from>366 then raise exception 'VALIDATION_ERROR'; end if;
   if p_command='listWasteRecords' then
    select coalesce(jsonb_agg(jsonb_build_object('cursor',x.id,'entity',orpon_private.waste_dto(x)) order by x.id),'[]') into rows from
     (select * from public.waste_records where organization_id=org and local_date between d_from and d_to and (cursor_id is null or id>cursor_id) order by id limit lim+1) x;
    return orpon_private.page(rows,lim);
   end if;
   select coalesce(jsonb_agg(to_jsonb(x) order by week,category,unit,basis),'[]') into rows from
    (select date_trunc('week',local_date::timestamp)::date::text as week,category,unit,basis,sum(produced) as produced,sum(surplus) as surplus,sum(rescued) as rescued,sum(discarded) as discarded,sum(surplus-rescued-discarded) as "unaccountedSurplus"
     from public.waste_records where organization_id=org and local_date between d_from and d_to group by date_trunc('week',local_date::timestamp),category,unit,basis) x;
   return jsonb_build_object('from',d_from::text,'to',d_to::text,'weeks',rows,'synthetic',true,'definitions',jsonb_build_array('Local dates use Asia/Dhaka; endpoints are inclusive. Weeks begin Monday.','Measured and declared records retain category and unit; no unit conversion.','Rescued waste-record values are business records, not verified delivery impact. No forecast.','Unaccounted surplus = surplus - rescued - discarded.'));
  end if;
 elsif p_command='impactReport' then
  perform orpon_private.assert_fields(p_payload,array['organizationId','campaignId','from','to'],array['organizationId','from','to']);
  org:=(p_payload->>'organizationId')::uuid; campaign:=(p_payload->>'campaignId')::uuid;
  if not orpon_private.member(actor,org) then raise exception 'NOT_FOUND'; end if;
  if campaign is not null and not exists(select 1 from public.campaign_participants where campaign_id=campaign and organization_id=org and state='JOINED') then raise exception 'NOT_FOUND'; end if;
  f:=orpon_private.timestamp(p_payload->'from'); e:=orpon_private.timestamp(p_payload->'to');
  if e<=f or e-f>interval '366 days' then raise exception 'VALIDATION_ERROR'; end if;
  select coalesce(jsonb_agg(to_jsonb(x) order by kind,category,unit),'[]') into rows from
   (select ie.kind,ie.category,ie.unit,sum(ie.quantity) as quantity,count(*) as "confirmedEvents" from public.impact_events ie join public.claims cl on cl.id=ie.allocation_id join public.listings li on li.id=cl.listing_id
    where ie.created_at>=f and ie.created_at<e and org in (li.organization_id,cl.organization_id)
     and (campaign is null or exists(select 1 from public.contributions co join public.campaign_targets ct on ct.id=co.target_id where co.allocation_id=ie.allocation_id and co.state='LINKED' and ct.campaign_id=campaign))
    group by ie.kind,ie.category,ie.unit) x;
  return jsonb_build_object('organizationId',org,'campaignId',campaign,'from',orpon_private.stamp(f),'to',orpon_private.stamp(e),'units',rows,'synthetic',true,'definitions',jsonb_build_array('Synthetic confirmed handovers only; pledges, waste records and sponsor offers are excluded.','Period is UTC start-inclusive/end-exclusive; quantities retain declared category and unit without conversion.','Each allocation has one impact event and at most one campaign contribution.'));
 elsif p_command='allocationReceipt' then
  perform orpon_private.assert_fields(p_payload,array['id'],array['id']);
  select * into c from public.claims where id=(p_payload->>'id')::uuid;
  select * into l from public.listings where id=c.listing_id;
  if c.id is null or not orpon_private.claim_party(actor,c,l) then raise exception 'NOT_FOUND'; end if;
  if c.state<>'CONFIRMED' or not exists(select 1 from public.impact_events where allocation_id=c.id) then raise exception 'CONFLICT'; end if;
  return jsonb_build_object('allocationId',c.id,'listingId',l.id,'batchId',l.batch_id,'donorUserId',l.donor_user_id,'recipientUserId',c.requester_user_id,'quantity',c.quantity,'unit',l.unit,'confirmedAt',orpon_private.stamp(c.confirmed_at),'synthetic',true,'notice','Synthetic confirmation record; no tax, financial or food safety certification.');
 elsif p_command in ('listSponsorOffers','createSponsorOffer','sponsorOfferAction') then
  if p_command='listSponsorOffers' then
   perform orpon_private.assert_fields(p_payload,array['limit','cursor']);
   select coalesce(jsonb_agg(jsonb_build_object('cursor',x.id,'entity',orpon_private.sponsor_dto(x)) order by x.id),'[]') into rows from
    (select * from public.sponsor_offers so where (orpon_private.member(actor,so.organization_id) or orpon_private.member(actor,so.target_organization_id)) and (cursor_id is null or so.id>cursor_id) order by so.id limit lim+1) x;
   return orpon_private.page(rows,lim);
  elsif p_command='createSponsorOffer' then
   perform orpon_private.assert_fields(p_payload,array['organizationId','targetOrganizationId','campaignId','category','unit','quantity','availableFrom','availableUntil'],array['organizationId','targetOrganizationId','category','unit','quantity','availableFrom','availableUntil']);
   org:=(p_payload->>'organizationId')::uuid; campaign:=(p_payload->>'campaignId')::uuid;
   if not orpon_private.member(actor,org) or not exists(select 1 from public.organizations where id=org and type='SPONSOR') then raise exception 'FORBIDDEN'; end if;
   if not exists(select 1 from public.organizations where id=(p_payload->>'targetOrganizationId')::uuid and verification_state='APPROVED') then raise exception 'NOT_FOUND'; end if;
   if campaign is not null and not exists(select 1 from public.campaigns ca join public.campaign_participants cp on cp.campaign_id=ca.id where ca.id=campaign and cp.organization_id=(p_payload->>'targetOrganizationId')::uuid and cp.state='JOINED' and ca.status='ACTIVE' and ca.deadline>now()) then raise exception 'INELIGIBLE'; end if;
   if orpon_private.timestamp(p_payload->'availableUntil')<=now() then raise exception 'EXPIRED'; end if;
   if replay then select * into s from public.sponsor_offers where id=(old.result->>'id')::uuid;
   else insert into public.sponsor_offers(organization_id,created_by,target_organization_id,campaign_id,category,unit,quantity,available_from,available_until)
    values(org,actor,(p_payload->>'targetOrganizationId')::uuid,campaign,p_payload->>'category',p_payload->>'unit',orpon_private.amount(p_payload->'quantity',p_payload->>'unit'),orpon_private.timestamp(p_payload->'availableFrom'),orpon_private.timestamp(p_payload->'availableUntil')) returning * into s; end if;
  else
   perform orpon_private.assert_fields(p_payload,array['id','action','reason'],array['id','action','reason']);
   action:=p_payload->>'action'; reason:=orpon_private.require_text(p_payload->'reason',3,1000);
   select * into s from public.sponsor_offers where id=(p_payload->>'id')::uuid for update;
   if not found or not (orpon_private.member(actor,s.organization_id) or orpon_private.member(actor,s.target_organization_id)) then raise exception 'NOT_FOUND'; end if;
   if not replay then
    if action='ACCEPT' then
     if not orpon_private.member(actor,s.target_organization_id) or actor=s.created_by then raise exception 'FORBIDDEN'; end if;
     if s.state<>'OFFERED' or s.available_until<=now() then raise exception 'CONFLICT'; end if;
     update public.sponsor_offers set state='ACCEPTED' where id=s.id returning * into s;
    elsif action='REPORT_FULFILMENT' then
     if not orpon_private.member(actor,s.organization_id) then raise exception 'FORBIDDEN'; end if;
     if s.state<>'ACCEPTED' or now()<s.available_from or now()>s.available_until then raise exception 'CONFLICT'; end if;
     update public.sponsor_offers set state='FULFILMENT_REPORTED',reported_by=actor where id=s.id returning * into s;
    elsif action='CONFIRM_FULFILMENT' then
     if not orpon_private.member(actor,s.target_organization_id) or actor=s.reported_by then raise exception 'FORBIDDEN'; end if;
     if s.state<>'FULFILMENT_REPORTED' then raise exception 'CONFLICT'; end if;
     update public.sponsor_offers set state='FULFILLED',confirmed_by=actor,confirmed_at=now() where id=s.id returning * into s;
    elsif action='CANCEL' then
     if s.state not in ('OFFERED','ACCEPTED') then raise exception 'CONFLICT'; end if;
     update public.sponsor_offers set state='CANCELLED' where id=s.id returning * into s;
    else raise exception 'VALIDATION_ERROR'; end if;
    update public.sponsor_offers set updated_at=now() where id=s.id;
   end if;
  end if;
  result:=orpon_private.sponsor_dto(s); entity:=s.id;
 elsif p_command in ('listListingTemplates','createListingTemplate','createTemplateDraft') then
  if p_command='listListingTemplates' then
   perform orpon_private.assert_fields(p_payload,array['limit','cursor']);
   select coalesce(jsonb_agg(jsonb_build_object('cursor',x.id,'entity',orpon_private.template_dto(x)) order by x.id),'[]') into rows from
    (select * from public.listing_templates lt where ((lt.organization_id is null and lt.owner_id=actor) or orpon_private.member(actor,lt.organization_id)) and (cursor_id is null or lt.id>cursor_id) order by lt.id limit lim+1) x;
   return orpon_private.page(rows,lim);
  elsif p_command='createListingTemplate' then
   perform orpon_private.assert_fields(p_payload,array['name','organizationId','template'],array['name','template']);
   org:=(p_payload->>'organizationId')::uuid;
   if org is not null and not orpon_private.member(actor,org) then raise exception 'FORBIDDEN'; end if;
   perform orpon_private.safe_template(p_payload->'template');
   if replay then select * into t from public.listing_templates where id=(old.result->>'id')::uuid;
   else insert into public.listing_templates(owner_id,organization_id,name,template) values(actor,org,orpon_private.require_text(p_payload->'name',3,100),p_payload->'template') returning * into t; end if;
   result:=orpon_private.template_dto(t); entity:=t.id;
  else
   select * into t from public.listing_templates where id=(p_payload->>'id')::uuid;
   if not found or not ((t.organization_id is null and t.owner_id=actor) or orpon_private.member(actor,t.organization_id)) then raise exception 'NOT_FOUND'; end if;
   if (p_payload->>'organizationId')::uuid is distinct from t.organization_id then raise exception 'FORBIDDEN'; end if;
   for field in select jsonb_object_keys(t.template) loop if p_payload->field is distinct from t.template->field then raise exception 'VALIDATION_ERROR'; end if; end loop;
   if replay then result:=public.orpon_rescue('getDonation',jsonb_build_object('id',old.result->>'id'));
   else result:=public.orpon_rescue('createDonation',p_payload-'id'); end if;
   entity:=(result->>'id')::uuid;
  end if;
 elsif p_command in ('listMembers','inviteMember','memberAction') then
  org:=(p_payload->>'id')::uuid;
  perform pg_advisory_xact_lock(hashtextextended('team:'||org::text,0));
  if p_command='listMembers' then
   perform orpon_private.assert_fields(p_payload,array['id','limit','cursor'],array['id']);
   if not orpon_private.member(actor,org) then raise exception 'NOT_FOUND'; end if;
   select coalesce(jsonb_agg(jsonb_build_object('cursor',x.user_id,'entity',jsonb_build_object('organizationId',x.organization_id,'userId',x.user_id,'role',x.role,'state',x.state)) order by x.user_id),'[]') into rows from
    (select * from public.organization_memberships om where om.organization_id=org and (cursor_id is null or om.user_id>cursor_id) order by om.user_id limit lim+1) x;
   return orpon_private.page(rows,lim);
  elsif p_command='inviteMember' then
   perform orpon_private.assert_fields(p_payload,array['id','userId','role'],array['id','userId','role']);
   if not orpon_private.team_owner(actor,org) or p_payload->>'role'<>'STAFF' then raise exception 'FORBIDDEN'; end if;
   member_id:=(p_payload->>'userId')::uuid;
   if not exists(select 1 from public.profiles pr join auth.users au on au.id=pr.user_id where pr.user_id=member_id and pr.state='ACTIVE' and au.email like '%@demo.orpon.test') then raise exception 'NOT_FOUND'; end if;
   if replay then select * into m from public.organization_memberships where organization_id=org and user_id=member_id;
   else
    select * into m from public.organization_memberships where organization_id=org and user_id=member_id;
    if found and m.state<>'REVOKED' then raise exception 'CONFLICT'; end if;
    insert into public.organization_memberships(organization_id,user_id,role,state) values(org,member_id,'STAFF','PENDING')
     on conflict(organization_id,user_id) do update set state='PENDING',role='STAFF',updated_at=now() returning * into m;
    perform orpon_private.notify(member_id,'team-invite:'||org::text||':'||gen_random_uuid()::text,'TEAM_INVITED',org);
   end if;
  else
   perform orpon_private.assert_fields(p_payload,array['id','memberId','action','reason'],array['id','memberId','action','reason']);
   member_id:=(p_payload->>'memberId')::uuid; action:=p_payload->>'action'; reason:=orpon_private.require_text(p_payload->'reason',3,1000);
   select * into m from public.organization_memberships where organization_id=org and user_id=member_id for update;
   if not found or not (orpon_private.team_owner(actor,org) or (actor=member_id and exists(select 1 from public.organizations where id=org and verification_state='APPROVED'))) then raise exception 'NOT_FOUND'; end if;
   if m.role='OWNER' then raise exception 'FORBIDDEN'; end if;
   if not replay then
    if action='ACCEPT' then
     if actor<>member_id then raise exception 'FORBIDDEN'; end if;
     if m.state<>'PENDING' then raise exception 'CONFLICT'; end if;
     update public.organization_memberships set state='ACTIVE',updated_at=now() where organization_id=org and user_id=member_id returning * into m;
    elsif action='REVOKE' then
     if m.state='REVOKED' then raise exception 'CONFLICT'; end if;
     update public.organization_memberships set state='REVOKED',updated_at=now() where organization_id=org and user_id=member_id returning * into m;
    else raise exception 'VALIDATION_ERROR'; end if;
   end if;
  end if;
  result:=jsonb_build_object('organizationId',m.organization_id,'userId',m.user_id,'role',m.role,'state',m.state); entity:=org;
 elsif p_command='authorizeAi' then
  perform orpon_private.assert_fields(p_payload,array[]::text[]);
  perform pg_advisory_xact_lock(hashtextextended('ai:'||actor::text,0));
  if (select count(*) from public.audit_events where actor_id=actor and event='AI_REQUEST' and created_at>now()-interval '1 minute')>=5 then raise exception 'RATE_LIMITED'; end if;
  insert into public.audit_events(actor_id,event,entity_id) values(actor,'AI_REQUEST',actor); return jsonb_build_object('allowed',true);
 else raise exception 'NOT_FOUND'; end if;
 if result is null then raise exception 'NOT_FOUND'; end if;
 if not replay then
  insert into public.audit_events(actor_id,event,entity_id,reason) values(actor,'p5:'||p_command,entity,reason);
  if p_idempotency_key is not null then insert into orpon_private.idempotency(actor_id,command,key,payload,result) values(actor,'p5:'||p_command,p_idempotency_key,p_payload,result); end if;
 end if;
 return result;
end $$;
revoke all on function public.orpon_enhancements(text,jsonb,text) from public,anon,authenticated;
grant execute on function public.orpon_enhancements(text,jsonb,text) to authenticated;
revoke all on all functions in schema orpon_private from public,anon,authenticated;
