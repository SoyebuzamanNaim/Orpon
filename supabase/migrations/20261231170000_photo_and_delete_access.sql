-- Allow owners to manage photos on drafts and published non-food items,
-- allow owners and admins to delete eligible listings/photos safely,
-- and update drafts in place so attached photos do not trigger FK failures.

create or replace function orpon_private.can_manage_listing(p_actor uuid,l public.listings)
returns boolean language sql stable set search_path='' as $$
  select p_actor is not null and l.id is not null
    and (orpon_private.listing_owner(p_actor,l) or orpon_private.has_role(p_actor,'ADMIN'))
$$;

create or replace function orpon_private.listing_can_delete(l public.listings)
returns boolean language sql stable set search_path='' as $$
  select l.id is not null
    and not exists(select 1 from public.claims where listing_id=l.id)
    and not exists(select 1 from public.contributions where listing_id=l.id)
    and (l.batch_id is null or not exists(select 1 from public.incidents where batch_id=l.batch_id))
$$;

create or replace function orpon_private.listing_can_upload_photo(p_actor uuid,l public.listings)
returns boolean language sql stable set search_path='' as $$
  select orpon_private.listing_owner(p_actor,l)
    and (l.status='DRAFT' or (l.status='PUBLISHED' and l.kind='ITEM'))
$$;

create or replace function public.orpon_photo_storage_write(object_name text,deleting boolean default false)
returns boolean language sql stable security definer set search_path='' as $$
  select exists(
    select 1 from public.listing_photos p
    join public.listings l on l.id=p.listing_id
    where p.path=object_name
      and exists(select 1 from public.profiles where user_id=auth.uid() and state='ACTIVE')
      and (
        case when deleting
          then p.state='DELETING' and orpon_private.can_manage_listing(auth.uid(),l)
          else p.uploader_id=auth.uid() and p.state='PENDING' and orpon_private.listing_can_upload_photo(auth.uid(),l)
        end
      )
  )
$$;

create or replace function public.orpon_photos(p_command text,p_payload jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); l public.listings; p public.listing_photos; photo_id uuid;
begin
  if actor is not null and not exists(select 1 from public.profiles where user_id=actor and state='ACTIVE') then raise exception 'FORBIDDEN'; end if;
  if p_command<>'getPhoto' and actor is null then raise exception 'UNAUTHENTICATED'; end if;
  select * into l from public.listings where id=(p_payload->>'listingId')::uuid for update;
  if not found then raise exception 'NOT_FOUND'; end if;

  if p_command='getPhoto' then
    perform orpon_private.assert_fields(p_payload,array['listingId','photoId'],array['listingId','photoId']);
    select * into p from public.listing_photos where id=(p_payload->>'photoId')::uuid and listing_id=l.id and state='READY';
    if not found or not public.orpon_photo_storage_read(p.path) then raise exception 'NOT_FOUND'; end if;
    return jsonb_build_object('path',p.path,'deliveryUrl',p.delivery_url);
  end if;

  if p_command in ('removePhoto','discardPhoto') then
    if not orpon_private.can_manage_listing(actor,l) then raise exception 'NOT_FOUND'; end if;
    perform orpon_private.assert_fields(p_payload,array['listingId','photoId'],array['listingId','photoId']);
    select * into p from public.listing_photos where id=(p_payload->>'photoId')::uuid and listing_id=l.id for update;
    if not found then raise exception 'NOT_FOUND'; end if;
    if p_command='removePhoto' then
      if not (orpon_private.has_role(actor,'ADMIN') or p.state='DELETING' or orpon_private.listing_can_upload_photo(actor,l)) then raise exception 'CONFLICT'; end if;
      update public.listing_photos set state='DELETING' where id=p.id;
      insert into public.audit_events(actor_id,event,entity_id) values(actor,'PHOTO_REMOVAL_STARTED',l.id);
    else
      if p.state<>'DELETING' then raise exception 'CONFLICT'; end if;
      delete from public.listing_photos where id=p.id;
      insert into public.audit_events(actor_id,event,entity_id) values(actor,'PHOTO_REMOVED',l.id);
    end if;
    return jsonb_build_object('path',p.path,'deliveryUrl',p.delivery_url);
  end if;

  if not orpon_private.listing_owner(actor,l) then raise exception 'NOT_FOUND'; end if;
  if not orpon_private.listing_can_upload_photo(actor,l) then raise exception 'CONFLICT'; end if;

  if p_command='authorizeUpload' then
    perform orpon_private.assert_fields(p_payload,array['listingId'],array['listingId']);
    perform pg_advisory_xact_lock(hashtextextended('photo-rate:'||actor::text,0));
    if (select count(*) from public.audit_events where actor_id=actor and event='PHOTO_UPLOAD_ATTEMPT' and created_at>now()-interval '1 minute')>=10 then raise exception 'RATE_LIMITED'; end if;
    insert into public.audit_events(actor_id,event,entity_id) values(actor,'PHOTO_UPLOAD_ATTEMPT',l.id);
    return jsonb_build_object('allowed',true);
  elsif p_command='reservePhoto' then
    perform orpon_private.assert_fields(p_payload,array['listingId','photoId','digest','byteLength','width','height'],array['listingId','photoId','digest','byteLength','width','height']);
    photo_id:=(p_payload->>'photoId')::uuid;
    select * into p from public.listing_photos where id=photo_id;
    if found then
      if p.listing_id<>l.id or p.uploader_id<>actor or p.digest<>p_payload->>'digest' or p.byte_length<>(p_payload->>'byteLength')::integer or p.state='DELETING' then raise exception 'CONFLICT'; end if;
    else
      perform pg_advisory_xact_lock(hashtextextended('photos:'||actor::text,0));
      if (select count(*) from public.listing_photos where listing_id=l.id)>=3 or (select count(*) from public.audit_events where actor_id=actor and event='PHOTO_RESERVED' and created_at>now()-interval '1 day')>=20 then raise exception 'RATE_LIMITED'; end if;
      insert into public.listing_photos(id,listing_id,uploader_id,path,digest,byte_length,width,height)
        values(photo_id,l.id,actor,actor::text||'/'||l.id::text||'/'||photo_id::text||'.webp',p_payload->>'digest',(p_payload->>'byteLength')::integer,(p_payload->>'width')::integer,(p_payload->>'height')::integer)
        returning * into p;
      insert into public.audit_events(actor_id,event,entity_id) values(actor,'PHOTO_RESERVED',l.id);
    end if;
  elsif p_command='completePhoto' then
    perform orpon_private.assert_fields(p_payload,array['listingId','photoId'],array['listingId','photoId']);
    select * into p from public.listing_photos where id=(p_payload->>'photoId')::uuid and listing_id=l.id and uploader_id=actor;
    if not found then raise exception 'NOT_FOUND'; end if;
    if p.state='DELETING' or not exists(select 1 from storage.objects where bucket_id='orpon-resource-photos' and name=p.path and (metadata->>'size')::integer=p.byte_length and metadata->>'mimetype'='image/webp') then raise exception 'CONFLICT'; end if;
    update public.listing_photos set state='READY' where id=p.id returning * into p;
  else raise exception 'NOT_FOUND'; end if;
  return jsonb_build_object('path',p.path,'state',p.state);
end $$;

create or replace function orpon_private.listing_dto(l public.listings,p_actor uuid)
returns jsonb language plpgsql stable set search_path='' as $$
declare
  base jsonb:=orpon_private.listing_dto_before_photos(l,p_actor);
  actions text[];
  photos jsonb;
begin
  select coalesce(array_agg(v),'{}') into actions from jsonb_array_elements_text(base->'eligibleActions') v;
  if orpon_private.listing_can_upload_photo(p_actor,l) and not ('UPLOAD_PHOTO'=any(actions)) then
    actions:=actions||'UPLOAD_PHOTO'::text;
  end if;
  if orpon_private.can_manage_listing(p_actor,l) and l.status in ('DRAFT','PENDING_REVIEW','PUBLISHED') and not ('CANCEL'=any(actions)) then
    actions:=actions||'CANCEL'::text;
  end if;
  if orpon_private.can_manage_listing(p_actor,l) and orpon_private.listing_can_delete(l) and not ('DELETE'=any(actions)) then
    actions:=actions||'DELETE'::text;
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',p.id,'width',p.width,'height',p.height,'byteLength',p.byte_length,'contentType','image/webp','state',p.state,
    'canDelete',orpon_private.has_role(p_actor,'ADMIN') or (orpon_private.listing_owner(p_actor,l) and (l.status='DRAFT' or (l.status='PUBLISHED' and l.kind='ITEM') or p.state='DELETING'))
  ) order by p.id),'[]') into photos
  from public.listing_photos p
  where p.listing_id=l.id and (p.state='READY' or orpon_private.can_manage_listing(p_actor,l));
  return base||jsonb_build_object('eligibleActions',to_jsonb(actions),'photos',photos);
end $$;

alter function public.orpon_rescue(text,jsonb,text) rename to rescue_before_delete_access;
alter function public.rescue_before_delete_access(text,jsonb,text) set schema orpon_private;
revoke all on function orpon_private.rescue_before_delete_access(text,jsonb,text) from public,anon,authenticated;

create function public.orpon_rescue(p_command text,p_payload jsonb default '{}',p_idempotency_key text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  admin boolean;
  l public.listings;
  v_org uuid;
  cutoff_time timestamptz;
  reason text;
  old orpon_private.idempotency;
  replay boolean:=false;
  result jsonb;
begin
  if p_command not in ('deleteDonation','updateDonation') and not (p_command='donationAction' and p_payload->>'action'='CANCEL') then
    return orpon_private.rescue_before_delete_access(p_command,p_payload,p_idempotency_key);
  end if;

  if actor is null then raise exception 'UNAUTHENTICATED'; end if;
  if not exists(select 1 from public.profiles where user_id=actor and state='ACTIVE') then raise exception 'FORBIDDEN'; end if;
  if p_idempotency_key is not null and p_idempotency_key !~ '^[A-Za-z0-9_-]{8,128}$' then raise exception 'VALIDATION_ERROR'; end if;
  admin:=orpon_private.has_role(actor,'ADMIN');

  if p_command='donationAction' and p_payload->>'action'='CANCEL' then
    select * into l from public.listings where id=(p_payload->>'id')::uuid for update;
    if not found or not orpon_private.can_manage_listing(actor,l) then raise exception 'NOT_FOUND'; end if;
    if orpon_private.listing_owner(actor,l) then
      return orpon_private.rescue_before_delete_access(p_command,p_payload,p_idempotency_key);
    end if;
    -- Admin moderation cancel (non-owner).
    perform orpon_private.assert_fields(p_payload,array['id','action','reason'],array['id','action','reason']);
    reason:=orpon_private.require_text(p_payload->'reason',3,1000);
    if p_idempotency_key is not null then
      perform pg_advisory_xact_lock(hashtextextended(actor::text||':p2:'||p_command||':'||p_idempotency_key,0));
      select * into old from orpon_private.idempotency where actor_id=actor and command='p2:'||p_command and key=p_idempotency_key;
      if found then
        if old.payload<>p_payload then raise exception 'CONFLICT'; end if;
        replay:=true;
      end if;
    end if;
    if not replay then
      if l.status not in ('DRAFT','PENDING_REVIEW','PUBLISHED') then raise exception 'CONFLICT'; end if;
      update public.listings set status='CANCELLED',updated_at=now() where id=l.id returning * into l;
      update public.claims set state='CANCELLED' where listing_id=l.id and state in ('REQUESTED','RESERVED');
      insert into public.audit_events(actor_id,event,entity_id,reason) values(actor,'p2:donationAction',l.id,reason);
      result:=orpon_private.listing_dto(l,actor);
      if p_idempotency_key is not null then
        insert into orpon_private.idempotency(actor_id,command,key,payload,result) values(actor,'p2:'||p_command,p_idempotency_key,p_payload,result);
      end if;
      return result;
    end if;
    return orpon_private.listing_dto(l,actor);
  end if;

  if p_command='deleteDonation' then
    perform orpon_private.assert_fields(p_payload,array['id','reason'],array['id','reason']);
    reason:=orpon_private.require_text(p_payload->'reason',3,1000);
    if p_idempotency_key is not null then
      perform pg_advisory_xact_lock(hashtextextended(actor::text||':p2:'||p_command||':'||p_idempotency_key,0));
      select * into old from orpon_private.idempotency where actor_id=actor and command='p2:'||p_command and key=p_idempotency_key;
      if found then
        if old.payload<>p_payload then raise exception 'CONFLICT'; end if;
        return old.result;
      end if;
    end if;
    select * into l from public.listings where id=(p_payload->>'id')::uuid for update;
    if not found or not orpon_private.can_manage_listing(actor,l) then raise exception 'NOT_FOUND'; end if;
    if not orpon_private.listing_can_delete(l) then raise exception 'CONFLICT'; end if;
    delete from public.listing_photos where listing_id=l.id;
    delete from public.listings where id=l.id;
    insert into public.audit_events(actor_id,event,entity_id,reason) values(actor,'p2:deleteDonation',l.id,reason);
    result:=jsonb_build_object('deleted',true,'id',l.id);
    if p_idempotency_key is not null then
      insert into orpon_private.idempotency(actor_id,command,key,payload,result) values(actor,'p2:'||p_command,p_idempotency_key,p_payload,result);
    end if;
    return result;
  end if;

  -- In-place updateDonation preserves attached draft photos (listing_photos FK).
  select * into l from public.listings where id=(p_payload->>'id')::uuid for update;
  if not found or not orpon_private.listing_owner(actor,l) then raise exception 'NOT_FOUND'; end if;
  perform orpon_private.assert_fields(p_payload,array['id','kind','organizationId','title','description','category','unit','quantity','area','publicPin','pickupPointId','pickupWindow','food','condition'],array['id','kind','title','description','category','unit','quantity','area','publicPin','pickupPointId','pickupWindow']);
  if p_idempotency_key is not null then
    perform pg_advisory_xact_lock(hashtextextended(actor::text||':p2:'||p_command||':'||p_idempotency_key,0));
    select * into old from orpon_private.idempotency where actor_id=actor and command='p2:'||p_command and key=p_idempotency_key;
    if found then
      if old.payload<>p_payload then raise exception 'CONFLICT'; end if;
      replay:=true;
    end if;
  end if;
  if not replay then
    perform orpon_private.validate_resource(p_payload);
    perform orpon_private.validate_window(p_payload->'pickupWindow');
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
    if l.status<>'DRAFT' or exists(select 1 from public.claims where listing_id=l.id) then raise exception 'CONFLICT'; end if;
    update public.listings set
      organization_id=v_org,
      kind=p_payload->>'kind',
      title=orpon_private.require_text(p_payload->'title',3,160),
      description=orpon_private.require_text(p_payload->'description',3,3000),
      category=p_payload->>'category',
      unit=p_payload->>'unit',
      quantity=orpon_private.quantity(p_payload->'quantity',p_payload->>'unit'),
      area=p_payload->>'area',
      latitude=(p_payload->'publicPin'->>'latitude')::numeric,
      longitude=(p_payload->'publicPin'->>'longitude')::numeric,
      pickup_point_id=(p_payload->>'pickupPointId')::uuid,
      pickup_start=(p_payload->'pickupWindow'->>'start')::timestamptz,
      pickup_end=(p_payload->'pickupWindow'->>'end')::timestamptz,
      cutoff=cutoff_time,
      food=p_payload->'food',
      condition=p_payload->>'condition',
      batch_id=case when p_payload->>'kind'='FOOD' then coalesce(l.batch_id,gen_random_uuid()) else null end,
      food_review_by=null,
      updated_at=now()
    where id=l.id returning * into l;
    insert into public.audit_events(actor_id,event,entity_id,reason) values(actor,'p2:updateDonation',l.id,reason);
    result:=orpon_private.listing_dto(l,actor);
    if p_idempotency_key is not null then
      insert into orpon_private.idempotency(actor_id,command,key,payload,result) values(actor,'p2:'||p_command,p_idempotency_key,p_payload,result);
    end if;
    return result;
  end if;
  return orpon_private.listing_dto(l,actor);
end $$;

revoke all on function public.orpon_photo_storage_write(text,boolean), public.orpon_photos(text,jsonb), public.orpon_rescue(text,jsonb,text) from public,anon,authenticated;
grant execute on function public.orpon_photo_storage_write(text,boolean) to authenticated;
grant execute on function public.orpon_photos(text,jsonb), public.orpon_rescue(text,jsonb,text) to anon,authenticated;
revoke all on all functions in schema orpon_private from public,anon,authenticated;
