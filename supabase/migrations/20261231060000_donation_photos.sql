insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values ('orpon-resource-photos','orpon-resource-photos',false,800000,array['image/webp']) on conflict(id) do nothing;
create table public.listing_photos (
 id uuid primary key, listing_id uuid not null references public.listings(id), uploader_id uuid not null references public.profiles(user_id), path text not null unique,
 digest text not null check(digest~'^[0-9a-f]{64}$'), byte_length integer not null check(byte_length between 1 and 800000),
 width integer not null check(width between 1 and 1200), height integer not null check(height between 1 and 1200),
 state text not null default 'PENDING' check(state in ('PENDING','READY','DELETING')), created_at timestamptz not null default now()
);
create index listing_photos_listing on public.listing_photos(listing_id,state,id);
alter table public.listing_photos enable row level security;
revoke all on public.listing_photos from public,anon,authenticated;
create function public.orpon_photo_storage_read(object_name text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.listing_photos p join public.listings l on l.id=p.listing_id where p.path=object_name
  and (auth.uid() is null or exists(select 1 from public.profiles where user_id=auth.uid() and state='ACTIVE'))
  and ((p.state='READY' and l.status='PUBLISHED') or orpon_private.listing_owner(auth.uid(),l)
   or (p.state='READY' and (orpon_private.has_role(auth.uid(),'ADMIN') or exists(select 1 from public.reviewer_permissions where user_id=auth.uid() and food_review)))))
$$;
create function public.orpon_photo_storage_write(object_name text,deleting boolean default false) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.listing_photos p join public.listings l on l.id=p.listing_id where p.path=object_name
  and exists(select 1 from public.profiles where user_id=auth.uid() and state='ACTIVE')
  and (case when deleting then p.state='DELETING' and orpon_private.listing_owner(auth.uid(),l) else p.uploader_id=auth.uid() and p.state='PENDING' and l.status='DRAFT' and orpon_private.listing_owner(auth.uid(),l) end))
$$;
revoke all on function public.orpon_photo_storage_read(text),public.orpon_photo_storage_write(text,boolean) from public,anon,authenticated;
grant execute on function public.orpon_photo_storage_read(text) to anon,authenticated;
grant execute on function public.orpon_photo_storage_write(text,boolean) to authenticated;
create policy orpon_photo_read on storage.objects for select to anon,authenticated using (bucket_id='orpon-resource-photos' and public.orpon_photo_storage_read(name));
create policy orpon_photo_insert on storage.objects for insert to authenticated with check (bucket_id='orpon-resource-photos' and public.orpon_photo_storage_write(name,false));
create policy orpon_photo_delete on storage.objects for delete to authenticated using (bucket_id='orpon-resource-photos' and public.orpon_photo_storage_write(name,true));

create function public.orpon_photos(p_command text,p_payload jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); l public.listings; p public.listing_photos; photo_id uuid; result jsonb;
begin
 if actor is not null and not exists(select 1 from public.profiles where user_id=actor and state='ACTIVE') then raise exception 'FORBIDDEN'; end if;
 if p_command<>'getPhoto' and actor is null then raise exception 'UNAUTHENTICATED'; end if;
 select * into l from public.listings where id=(p_payload->>'listingId')::uuid for update;
 if not found then raise exception 'NOT_FOUND'; end if;
 if p_command='getPhoto' then
  perform orpon_private.assert_fields(p_payload,array['listingId','photoId'],array['listingId','photoId']);
  select * into p from public.listing_photos where id=(p_payload->>'photoId')::uuid and listing_id=l.id and state='READY';
  if not found or not public.orpon_photo_storage_read(p.path) then raise exception 'NOT_FOUND'; end if;
  return jsonb_build_object('path',p.path);
 end if;
 if not orpon_private.listing_owner(actor,l) then raise exception 'NOT_FOUND'; end if;
 if p_command in ('removePhoto','discardPhoto') then
  perform orpon_private.assert_fields(p_payload,array['listingId','photoId'],array['listingId','photoId']);
  select * into p from public.listing_photos where id=(p_payload->>'photoId')::uuid and listing_id=l.id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  -- An authorized donor completes cleanup even if publication raced with removal.
  if p_command='removePhoto' then
   if l.status<>'DRAFT' and p.state<>'DELETING' then raise exception 'CONFLICT'; end if;
   update public.listing_photos set state='DELETING' where id=p.id;
  else
   if p.state<>'DELETING' then raise exception 'CONFLICT'; end if;
   delete from public.listing_photos where id=p.id;
  end if;
  return jsonb_build_object('path',p.path);
 end if;
 if l.status<>'DRAFT' then raise exception 'CONFLICT'; end if;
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
   insert into public.listing_photos(id,listing_id,uploader_id,path,digest,byte_length,width,height) values(photo_id,l.id,actor,actor::text||'/'||l.id::text||'/'||photo_id::text||'.webp',p_payload->>'digest',(p_payload->>'byteLength')::integer,(p_payload->>'width')::integer,(p_payload->>'height')::integer) returning * into p;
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
revoke all on function public.orpon_photos(text,jsonb) from public,anon,authenticated;
grant execute on function public.orpon_photos(text,jsonb) to anon,authenticated;
alter function orpon_private.listing_dto(public.listings,uuid) rename to listing_dto_before_photos;
create function orpon_private.listing_dto(l public.listings,p_actor uuid) returns jsonb language sql stable set search_path='' as $$
 select orpon_private.listing_dto_before_photos(l,p_actor)||jsonb_build_object('photos',(select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'width',p.width,'height',p.height,'byteLength',p.byte_length,'contentType','image/webp','state',p.state,'canDelete',orpon_private.listing_owner(p_actor,l) and (l.status='DRAFT' or p.state='DELETING')) order by p.id),'[]') from public.listing_photos p where p.listing_id=l.id and (p.state='READY' or orpon_private.listing_owner(p_actor,l))))
$$;
revoke all on all functions in schema orpon_private from public,anon,authenticated;
