create table public.partnerships (
  id uuid primary key default gen_random_uuid(), requester_org_id uuid not null references public.organizations(id), recipient_org_id uuid not null references public.organizations(id),
  requested_by uuid not null references public.profiles(user_id), purpose text not null, responsibilities text not null,
  state text not null default 'REQUESTED' check(state in ('REQUESTED','ACCEPTED','DECLINED','WITHDRAWN','PAUSED','ENDED')),
  resume_requested_by uuid references public.organizations(id), resume_requested_actor uuid references public.profiles(user_id),
  created_at timestamptz not null default now(), check(requester_org_id<>recipient_org_id)
);
create unique index partnership_active_pair on public.partnerships(least(requester_org_id,recipient_org_id),greatest(requester_org_id,recipient_org_id)) where state in ('REQUESTED','ACCEPTED','PAUSED');
create table public.partnership_events (
  id uuid primary key default gen_random_uuid(), partnership_id uuid not null references public.partnerships(id), actor_id uuid not null references public.profiles(user_id),
  action text not null, reason text not null, created_at timestamptz not null default now()
);
create table public.campaigns (
  id uuid primary key default gen_random_uuid(), organizer_org_id uuid not null references public.organizations(id), created_by uuid not null references public.profiles(user_id),
  title text not null check(char_length(title) between 3 and 160), objective text not null check(char_length(objective) between 3 and 3000), deadline timestamptz not null,
  status text not null default 'DRAFT' check(status in ('DRAFT','ACTIVE','CLOSED','COMPLETED','CANCELLED')), created_at timestamptz not null default now()
);
create table public.campaign_targets (
  id uuid primary key default gen_random_uuid(), campaign_id uuid not null references public.campaigns(id), category text not null, unit text not null,
  quantity numeric(12,3) not null check(quantity>0), unique(campaign_id,category,unit)
);
create table public.campaign_participants (
  campaign_id uuid references public.campaigns(id), organization_id uuid references public.organizations(id),
  state text not null check(state in ('INVITED','JOINED')), primary key(campaign_id,organization_id)
);
create table public.contributions (
  id uuid primary key default gen_random_uuid(), target_id uuid not null references public.campaign_targets(id), contributor_id uuid not null references public.profiles(user_id),
  organization_id uuid references public.organizations(id), listing_id uuid references public.listings(id), quantity numeric(12,3) not null check(quantity>0), unit text not null,
  allocation_id uuid unique references public.claims(id), state text not null default 'PLEDGED' check(state in ('PLEDGED','LINKED','WITHDRAWN')),
  created_at timestamptz not null default now(), check((state='LINKED')=(allocation_id is not null))
);
create index contributions_target on public.contributions(target_id,id);
do $$ declare t text; begin
  foreach t in array array['partnerships','partnership_events','campaigns','campaign_targets','campaign_participants','contributions'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public,anon,authenticated',t);
  end loop;
end $$;
create function orpon_private.partnership_dto(p public.partnerships) returns jsonb language sql stable set search_path='' as $$
  select jsonb_build_object('id',p.id,'requesterOrgId',p.requester_org_id,'recipientOrgId',p.recipient_org_id,'purpose',p.purpose,'responsibilities',p.responsibilities,
    'state',p.state,'resumeRequestedBy',p.resume_requested_by,'history',(select coalesce(jsonb_agg(jsonb_build_object('action',action,'reason',reason,'at',orpon_private.stamp(created_at)) order by created_at,id),'[]') from public.partnership_events where partnership_id=p.id))
$$;
create function orpon_private.partnership_party(actor uuid,p public.partnerships) returns boolean language sql stable set search_path='' as $$
  select orpon_private.member(actor,p.requester_org_id) or orpon_private.member(actor,p.recipient_org_id)
$$;
create function orpon_private.campaign_member(actor uuid,p_campaign uuid) returns boolean language sql stable set search_path='' as $$
  select exists(select 1 from public.campaign_participants where campaign_id=p_campaign and state='JOINED' and orpon_private.member(actor,organization_id))
$$;
create function orpon_private.contribution_dto(c public.contributions) returns jsonb language sql stable set search_path='' as $$
  select jsonb_build_object('id',c.id,'targetId',c.target_id,'pledged',c.quantity,'unit',c.unit,'state',c.state,'allocationId',c.allocation_id,
    'reserved',coalesce((select quantity from public.claims x where x.id=c.allocation_id and orpon_private.claim_committed(x) and x.state<>'CONFIRMED'),0),
    'confirmed',coalesce((select quantity from public.impact_events where allocation_id=c.allocation_id),0))
$$;
create function orpon_private.target_dto(t public.campaign_targets) returns jsonb language sql stable set search_path='' as $$
  select jsonb_build_object('id',t.id,'category',t.category,'unit',t.unit,'quantity',t.quantity,
    'pledged',coalesce((select sum(quantity) from public.contributions where target_id=t.id and state<>'WITHDRAWN'),0),
    'reserved',coalesce((select sum((orpon_private.contribution_dto(x)->>'reserved')::numeric) from public.contributions x where target_id=t.id),0),
    'confirmed',coalesce((select sum((orpon_private.contribution_dto(x)->>'confirmed')::numeric) from public.contributions x where target_id=t.id),0))
$$;
create function orpon_private.campaign_dto(c public.campaigns) returns jsonb language sql stable set search_path='' as $$
  select jsonb_build_object('id',c.id,'title',c.title,'objective',c.objective,'organizerOrgId',c.organizer_org_id,'deadline',orpon_private.stamp(c.deadline),
    'status',case when c.status='ACTIVE' and c.deadline<=now() then 'EXPIRED' else c.status end,
    'targets',(select coalesce(jsonb_agg(orpon_private.target_dto(t) order by t.id),'[]') from public.campaign_targets t where t.campaign_id=c.id),
    'participantCount',(select count(*) from public.campaign_participants p join public.organizations o on o.id=p.organization_id where p.campaign_id=c.id and p.state='JOINED' and o.verification_state='APPROVED'),'synthetic',true)
$$;
create function orpon_private.impact_dto(actor uuid,p_org uuid,p_from timestamptz,p_to timestamptz,p_public boolean) returns jsonb language sql stable set search_path='' as $$
  with scoped as (select e.* from public.impact_events e join public.claims c on c.id=e.allocation_id join public.listings l on l.id=c.listing_id
    where (p_from is null or e.created_at>=p_from) and (p_to is null or e.created_at<p_to)
      and (p_public or (p_org is not null and (l.organization_id=p_org or c.organization_id=p_org)) or (p_org is null and (e.donor_user_id=actor or e.recipient_user_id=actor))))
  select jsonb_build_object('units',(select coalesce(jsonb_agg(to_jsonb(u) order by kind,category,unit),'[]') from (select kind,category,unit,sum(quantity) as quantity from scoped group by kind,category,unit) u),
    'confirmedEvents',(select count(*) from scoped),
    'activePartnerships',(select count(*) from public.partnerships p join public.organizations a on a.id=p.requester_org_id join public.organizations b on b.id=p.recipient_org_id where p.state='ACCEPTED' and a.verification_state='APPROVED' and b.verification_state='APPROVED'
      and (p_public or (p_org is not null and p_org in (p.requester_org_id,p.recipient_org_id)) or (p_org is null and orpon_private.partnership_party(actor,p)))),
    'completedCampaigns',(select count(*) from public.campaigns c where status='COMPLETED' and (p_public or c.organizer_org_id=p_org or (p_org is null and orpon_private.campaign_member(actor,c.id)))),
    'fulfilledNeeds',(select count(*) from public.needs n where (orpon_private.need_dto(n)->>'fulfilledQuantity')::numeric>=n.quantity and (p_public or n.organization_id=p_org or (p_org is null and n.creator_user_id=actor))),
    'failedFulfilments',(select count(*) from public.claims c join public.listings l on l.id=c.listing_id where c.state in ('FAILED','EXPIRED') and (p_public or l.organization_id=p_org or c.organization_id=p_org or (p_org is null and (l.donor_user_id=actor or c.requester_user_id=actor)))),
    'synthetic',true,'definitions',jsonb_build_array('Synthetic confirmed handovers only; pledges are not deliveries.','Quantities retain declared units; no conversion to food weight.','Period filters apply to confirmed delivery events; partnership/campaign/need counts show current state.'))
$$;
create function public.orpon_partnerships(p_command text,p_payload jsonb default '{}',p_idempotency_key text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); p public.partnerships; c public.campaigns; t public.campaign_targets; x public.contributions; l public.listings; a public.claims;
  old orpon_private.idempotency; result jsonb; rows jsonb; target jsonb; v_id uuid; org uuid; action text; reason text; q numeric; committed numeric; replay boolean:=false;
  lim integer:=coalesce((p_payload->>'limit')::integer,20); cursor_id uuid:=(p_payload->>'cursor')::uuid; from_time timestamptz; to_time timestamptz;
begin
  if jsonb_typeof(p_payload) is distinct from 'object' or lim not between 1 and 100 then raise exception 'VALIDATION_ERROR'; end if;
  if actor is not null and not exists(select 1 from public.profiles where user_id=actor and state='ACTIVE') then raise exception 'FORBIDDEN'; end if;
  if p_command not in ('listCampaigns','getCampaign','impact') and actor is null then raise exception 'UNAUTHENTICATED'; end if;
  if p_idempotency_key is not null then
    if p_command not in ('createPartnership','partnershipAction','createCampaign','updateCampaign','campaignAction','createContribution','contributionAction') or p_idempotency_key !~ '^[A-Za-z0-9_-]{8,128}$' then raise exception 'VALIDATION_ERROR'; end if;
    perform pg_advisory_xact_lock(hashtextextended(actor::text||'p3:'||p_command||p_idempotency_key,0));
    select * into old from orpon_private.idempotency where actor_id=actor and command='p3:'||p_command and key=p_idempotency_key;
    if found then if old.payload<>p_payload then raise exception 'CONFLICT'; end if; replay:=true; end if;
  end if;
  if p_command='listPartnerships' then
    perform orpon_private.assert_fields(p_payload,array['limit','cursor']);
    select coalesce(jsonb_agg(jsonb_build_object('cursor',x.id,'entity',orpon_private.partnership_dto(x)) order by x.id),'[]') into rows from
      (select * from public.partnerships y where (cursor_id is null or id>cursor_id) and orpon_private.partnership_party(actor,y) order by id limit lim+1) x;
    return orpon_private.page(rows,lim);
  elsif p_command in ('createPartnership','getPartnership','partnershipAction') then
    if p_command='createPartnership' then
      perform orpon_private.assert_fields(p_payload,array['requesterOrgId','recipientOrgId','purpose','responsibilities'],array['requesterOrgId','recipientOrgId','purpose','responsibilities']);
      if not orpon_private.member(actor,(p_payload->>'requesterOrgId')::uuid) then raise exception 'FORBIDDEN'; end if;
      if not exists(select 1 from public.organizations where id=(p_payload->>'recipientOrgId')::uuid and verification_state='APPROVED') then raise exception 'NOT_FOUND'; end if;
      if replay then select * into p from public.partnerships where id=(old.result->>'id')::uuid;
      else
        insert into public.partnerships(requester_org_id,recipient_org_id,requested_by,purpose,responsibilities)
          values((p_payload->>'requesterOrgId')::uuid,(p_payload->>'recipientOrgId')::uuid,actor,orpon_private.require_text(p_payload->'purpose',3,1000),orpon_private.require_text(p_payload->'responsibilities',3,1000)) returning * into p;
        insert into public.partnership_events(partnership_id,actor_id,action,reason) values(p.id,actor,'REQUESTED',p.purpose);
      end if;
    else
      select * into p from public.partnerships where id=(p_payload->>'id')::uuid for update;
      if not found or not orpon_private.partnership_party(actor,p) then raise exception 'NOT_FOUND'; end if;
      if p_command='getPartnership' then perform orpon_private.assert_fields(p_payload,array['id'],array['id']); return orpon_private.partnership_dto(p); end if;
      perform orpon_private.assert_fields(p_payload,array['id','action','reason'],array['id','action','reason']);
      action:=p_payload->>'action'; reason:=orpon_private.require_text(p_payload->'reason',3,1000);
      if action in ('ACCEPT','RESUME') and (select count(*) from public.organizations where id in (p.requester_org_id,p.recipient_org_id) and verification_state='APPROVED')<>2 then raise exception 'INELIGIBLE'; end if;
      if action in ('ACCEPT','DECLINE') and (not orpon_private.member(actor,p.recipient_org_id) or actor=p.requested_by) then raise exception 'FORBIDDEN'; end if;
      if action='WITHDRAW' and not orpon_private.member(actor,p.requester_org_id) then raise exception 'FORBIDDEN'; end if;
      if not replay then
        if action in ('ACCEPT','DECLINE','WITHDRAW') then
          if p.state<>'REQUESTED' then raise exception 'CONFLICT'; end if;
          update public.partnerships set state=case action when 'ACCEPT' then 'ACCEPTED' when 'DECLINE' then 'DECLINED' else 'WITHDRAWN' end where id=p.id returning * into p;
        elsif action='PAUSE' then
          if p.state<>'ACCEPTED' then raise exception 'CONFLICT'; end if;
          update public.partnerships set state='PAUSED',resume_requested_by=null,resume_requested_actor=null where id=p.id returning * into p;
        elsif action='RESUME' then
          if p.state<>'PAUSED' then raise exception 'CONFLICT'; end if;
          org:=case when orpon_private.member(actor,p.requester_org_id) then p.requester_org_id else p.recipient_org_id end;
          if p.resume_requested_by is null then update public.partnerships set resume_requested_by=org,resume_requested_actor=actor where id=p.id returning * into p;
          elsif p.resume_requested_by=org or p.resume_requested_actor=actor then raise exception 'CONFLICT';
          else update public.partnerships set state='ACCEPTED',resume_requested_by=null,resume_requested_actor=null where id=p.id returning * into p; end if;
        elsif action='END' then
          if p.state not in ('ACCEPTED','PAUSED') then raise exception 'CONFLICT'; end if;
          update public.partnerships set state='ENDED',resume_requested_by=null,resume_requested_actor=null where id=p.id returning * into p;
        else raise exception 'VALIDATION_ERROR'; end if;
        insert into public.partnership_events(partnership_id,actor_id,action,reason) values(p.id,actor,action,reason);
      end if;
    end if;
    result:=orpon_private.partnership_dto(p); v_id:=p.id;
  elsif p_command='listCampaigns' then
    perform orpon_private.assert_fields(p_payload,array['limit','cursor']);
    select coalesce(jsonb_agg(jsonb_build_object('cursor',x.id,'entity',orpon_private.campaign_dto(x)) order by x.id),'[]') into rows from
      (select y.* from public.campaigns y join public.organizations o on o.id=y.organizer_org_id where (cursor_id is null or y.id>cursor_id)
        and y.status in ('ACTIVE','CLOSED','COMPLETED') and o.verification_state='APPROVED' order by y.id limit lim+1) x;
    return orpon_private.page(rows,lim);
  elsif p_command in ('createCampaign','updateCampaign','getCampaign','campaignAction','createContribution','listContributions') then
    if p_command<>'createCampaign' then
      select * into c from public.campaigns where id=(p_payload->>'id')::uuid for update;
      if not found or (c.status='DRAFT' and not orpon_private.member(actor,c.organizer_org_id)) then raise exception 'NOT_FOUND'; end if;
      if p_command='getCampaign' then
        perform orpon_private.assert_fields(p_payload,array['id'],array['id']);
        if not exists(select 1 from public.organizations where id=c.organizer_org_id and verification_state='APPROVED') then raise exception 'NOT_FOUND'; end if;
        return orpon_private.campaign_dto(c);
      end if;
    end if;
    if p_command in ('createCampaign','updateCampaign') then
      perform orpon_private.assert_fields(p_payload,array['id','organizerOrgId','title','objective','deadline','targets'],array['organizerOrgId','title','objective','deadline','targets']);
      org:=(p_payload->>'organizerOrgId')::uuid;
      if not orpon_private.member(actor,org) or (p_command='updateCampaign' and (c.organizer_org_id<>org or c.status<>'DRAFT')) then raise exception 'FORBIDDEN'; end if;
      if replay then select * into c from public.campaigns where id=(old.result->>'id')::uuid;
      else
        if orpon_private.timestamp(p_payload->'deadline')<=now() then raise exception 'EXPIRED'; end if;
        if jsonb_typeof(p_payload->'targets') is distinct from 'array' or jsonb_array_length(p_payload->'targets') not between 1 and 10 then raise exception 'VALIDATION_ERROR'; end if;
        if p_command='createCampaign' then
          insert into public.campaigns(organizer_org_id,created_by,title,objective,deadline) values(org,actor,orpon_private.require_text(p_payload->'title',3,160),orpon_private.require_text(p_payload->'objective',3,3000),orpon_private.timestamp(p_payload->'deadline')) returning * into c;
          insert into public.campaign_participants(campaign_id,organization_id,state) values(c.id,org,'JOINED');
        else
          if exists(select 1 from public.contributions x join public.campaign_targets t on t.id=x.target_id where t.campaign_id=c.id) then raise exception 'CONFLICT'; end if;
          update public.campaigns set title=orpon_private.require_text(p_payload->'title',3,160),objective=orpon_private.require_text(p_payload->'objective',3,3000),deadline=orpon_private.timestamp(p_payload->'deadline') where id=c.id returning * into c;
          delete from public.campaign_targets where campaign_id=c.id;
        end if;
        for target in select * from jsonb_array_elements(p_payload->'targets') loop
          perform orpon_private.assert_fields(target,array['category','unit','quantity'],array['category','unit','quantity']);
          if target->>'category' not in ('PACKAGED_FOOD','PRODUCE','PREPARED_FOOD','CLOTHING','BOOKS','FURNITURE','HOUSEHOLD','WORKING_ELECTRONICS') then raise exception 'VALIDATION_ERROR'; end if;
          insert into public.campaign_targets(campaign_id,category,unit,quantity) values(c.id,target->>'category',target->>'unit',orpon_private.quantity(target->'quantity',target->>'unit'));
        end loop;
      end if;
      result:=orpon_private.campaign_dto(c); v_id:=c.id;
    elsif p_command='campaignAction' then
      perform orpon_private.assert_fields(p_payload,array['id','action','organizationId','reason'],array['id','action','reason']);
      reason:=orpon_private.require_text(p_payload->'reason',3,1000); action:=p_payload->>'action'; org:=(p_payload->>'organizationId')::uuid;
      if action='JOIN' then
        if org is null or not orpon_private.member(actor,org) then raise exception 'FORBIDDEN'; end if;
      elsif not orpon_private.member(actor,c.organizer_org_id) then raise exception 'FORBIDDEN'; end if;
      if not replay then
        if action='PUBLISH' then
          if c.status<>'DRAFT' or c.deadline<=now() then raise exception 'CONFLICT'; end if;
          update public.campaigns set status='ACTIVE' where id=c.id returning * into c;
        elsif action='INVITE' then
          if c.status<>'ACTIVE' or c.deadline<=now() or org is null or org=c.organizer_org_id or not exists(select 1 from public.partnerships where state='ACCEPTED' and org in (requester_org_id,recipient_org_id) and c.organizer_org_id in (requester_org_id,recipient_org_id)) then raise exception 'INELIGIBLE'; end if;
          insert into public.campaign_participants(campaign_id,organization_id,state) values(c.id,org,'INVITED') on conflict do nothing;
        elsif action='JOIN' then
          if c.status<>'ACTIVE' or c.deadline<=now() or not exists(select 1 from public.campaign_participants where campaign_id=c.id and organization_id=org and state='INVITED') then raise exception 'INELIGIBLE'; end if;
          update public.campaign_participants set state='JOINED' where campaign_id=c.id and organization_id=org;
        elsif action='CLOSE' then
          if c.status<>'ACTIVE' then raise exception 'CONFLICT'; end if;
          update public.campaigns set status=case when not exists(select 1 from public.campaign_targets t where campaign_id=c.id and (orpon_private.target_dto(t)->>'confirmed')::numeric<t.quantity) then 'COMPLETED' else 'CLOSED' end where id=c.id returning * into c;
        elsif action='CANCEL' then
          if c.status not in ('DRAFT','ACTIVE') then raise exception 'CONFLICT'; end if;
          update public.campaigns set status='CANCELLED' where id=c.id returning * into c;
        else raise exception 'VALIDATION_ERROR'; end if;
      end if;
      result:=orpon_private.campaign_dto(c); v_id:=c.id;
    elsif p_command='createContribution' then
      perform orpon_private.assert_fields(p_payload,array['id','targetId','organizationId','listingId','quantity','unit'],array['id','targetId','quantity','unit']);
      org:=(p_payload->>'organizationId')::uuid;
      if org is not null and (not orpon_private.member(actor,org) or not exists(select 1 from public.campaign_participants where campaign_id=c.id and organization_id=org and state='JOINED')) then raise exception 'FORBIDDEN'; end if;
      if replay then select * into x from public.contributions where id=(old.result->>'id')::uuid and contributor_id=actor;
      else
        if c.status<>'ACTIVE' or c.deadline<=now() then raise exception 'EXPIRED'; end if;
        select * into t from public.campaign_targets where id=(p_payload->>'targetId')::uuid and campaign_id=c.id;
        if not found or t.unit<>p_payload->>'unit' then raise exception 'INELIGIBLE'; end if;
        q:=orpon_private.quantity(p_payload->'quantity',t.unit);
        if p_payload ? 'listingId' then
          select * into l from public.listings where id=(p_payload->>'listingId')::uuid;
          if not found or not orpon_private.listing_owner(actor,l) or l.category<>t.category or l.unit<>t.unit or l.organization_id is distinct from org then raise exception 'INELIGIBLE'; end if;
        end if;
        insert into public.contributions(target_id,contributor_id,organization_id,listing_id,quantity,unit) values(t.id,actor,org,(p_payload->>'listingId')::uuid,q,t.unit) returning * into x;
      end if;
      result:=orpon_private.contribution_dto(x); v_id:=x.id;
    else
      perform orpon_private.assert_fields(p_payload,array['id','limit','cursor'],array['id']);
      if not orpon_private.campaign_member(actor,c.id) and not exists(select 1 from public.contributions x join public.campaign_targets y on y.id=x.target_id where y.campaign_id=c.id and x.contributor_id=actor) then raise exception 'NOT_FOUND'; end if;
      select coalesce(jsonb_agg(jsonb_build_object('cursor',x.id,'entity',orpon_private.contribution_dto(x)) order by x.id),'[]') into rows
        from (select y.* from public.contributions y join public.campaign_targets z on z.id=y.target_id where z.campaign_id=c.id and (cursor_id is null or y.id>cursor_id)
          and (orpon_private.member(actor,c.organizer_org_id) or y.contributor_id=actor or orpon_private.member(actor,y.organization_id)) order by y.id limit lim+1) x;
      return orpon_private.page(rows,lim);
    end if;
  elsif p_command='contributionAction' then
    perform orpon_private.assert_fields(p_payload,array['id','action','allocationId','reason'],array['id','action','reason']);
    action:=p_payload->>'action'; reason:=orpon_private.require_text(p_payload->'reason',3,1000);
    -- Campaign/target locks serialize target capacity; allocation linkage is unique globally.
    select y.* into c from public.campaigns y join public.campaign_targets z on z.campaign_id=y.id join public.contributions w on w.target_id=z.id where w.id=(p_payload->>'id')::uuid for update of y;
    select y.* into t from public.campaign_targets y join public.contributions z on z.target_id=y.id where z.id=(p_payload->>'id')::uuid for update of y;
    select * into x from public.contributions where id=(p_payload->>'id')::uuid for update;
    if not found or (x.contributor_id<>actor and not orpon_private.member(actor,x.organization_id)) then raise exception 'NOT_FOUND'; end if;
    if not replay then
      if action='WITHDRAW' then
        if x.state<>'PLEDGED' then raise exception 'CONFLICT'; end if;
        update public.contributions set state='WITHDRAWN' where id=x.id returning * into x;
      elsif action='LINK_ALLOCATION' then
        if x.state<>'PLEDGED' or c.status<>'ACTIVE' or c.deadline<=now() or p_payload->>'allocationId' is null then raise exception 'CONFLICT'; end if;
        select * into a from public.claims where id=(p_payload->>'allocationId')::uuid for update;
        if not found or not orpon_private.claim_committed(a) or a.state in ('FAILED','QUARANTINED') or a.quantity<=0 then raise exception 'INELIGIBLE'; end if;
        select * into l from public.listings where id=a.listing_id;
        if not orpon_private.listing_owner(actor,l) or l.organization_id is distinct from x.organization_id or l.category<>t.category or l.unit<>t.unit
          or (x.listing_id is not null and x.listing_id<>l.id) or a.quantity>x.quantity
          or not exists(select 1 from public.campaign_participants where campaign_id=c.id and organization_id=a.organization_id and state='JOINED') then raise exception 'INELIGIBLE'; end if;
        select coalesce(sum(ac.quantity),0) into committed from public.contributions y join public.claims ac on ac.id=y.allocation_id where y.target_id=t.id and orpon_private.claim_committed(ac);
        if committed+a.quantity>t.quantity then raise exception 'CONFLICT'; end if;
        update public.contributions set allocation_id=a.id,listing_id=l.id,state='LINKED' where id=x.id returning * into x;
      else raise exception 'VALIDATION_ERROR'; end if;
    end if;
    result:=orpon_private.contribution_dto(x); v_id:=x.id;
  elsif p_command in ('impact','myImpact') then
    if p_command='impact' then perform orpon_private.assert_fields(p_payload,array['from','to']);
    else perform orpon_private.assert_fields(p_payload,array['from','to','organizationId']); end if;
    org:=(p_payload->>'organizationId')::uuid;
    if org is not null and not orpon_private.member(actor,org) then raise exception 'NOT_FOUND'; end if;
    if p_payload ? 'from' then from_time:=orpon_private.timestamp(p_payload->'from'); end if;
    if p_payload ? 'to' then to_time:=orpon_private.timestamp(p_payload->'to'); end if;
    if from_time is not null and to_time is not null and from_time>=to_time then raise exception 'VALIDATION_ERROR'; end if;
    return orpon_private.impact_dto(actor,org,from_time,to_time,p_command='impact');
  elsif p_command='dashboard' then
    perform orpon_private.assert_fields(p_payload,'{}');
    return jsonb_build_object('donations',(select count(*) from public.listings li where orpon_private.listing_owner(actor,li)),
      'needs',(select count(*) from public.needs ne where orpon_private.need_owner(actor,ne)),
      'pendingClaims',(select count(*) from public.claims ac join public.listings li on li.id=ac.listing_id where ac.state='REQUESTED' and orpon_private.claim_party(actor,ac,li)),
      'assignedTasks',(select count(*) from public.delivery_tasks dt join public.claims ac on ac.id=dt.claim_id where dt.assignee=actor and ac.state in ('RESERVED','PICKED_UP','DELIVERED')),
      'pendingVerifications',case when orpon_private.has_role(actor,'ADMIN') then (select count(*) from public.verification_requests where state='PENDING') else 0 end,'synthetic',true);
  else raise exception 'NOT_FOUND'; end if;
  if result is null then raise exception 'NOT_FOUND'; end if;
  if not replay then
    insert into public.audit_events(actor_id,event,entity_id,reason) values(actor,'p3:'||p_command,v_id,reason);
    if p_idempotency_key is not null then insert into orpon_private.idempotency(actor_id,command,key,payload,result) values(actor,'p3:'||p_command,p_idempotency_key,p_payload,result); end if;
  end if;
  return result;
end $$;
revoke all on function public.orpon_partnerships(text,jsonb,text) from public,anon,authenticated;
grant execute on function public.orpon_partnerships(text,jsonb,text) to anon,authenticated;
