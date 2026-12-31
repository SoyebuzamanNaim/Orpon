-- Only owner-provisioned public sample images use external delivery.
alter table public.listing_photos add column delivery_url text
 check (delivery_url is null or (delivery_url !~ '[[:space:]]' and delivery_url ~ '^https://res[.]cloudinary[.]com/[a-z0-9_-]+/image/upload/v[0-9]+/orpon/sample-content/[a-z0-9_-]+[.]webp$'));

alter function public.orpon_photos(text,jsonb) rename to orpon_photos_before_delivery_url;
revoke all on function public.orpon_photos_before_delivery_url(text,jsonb) from public,anon,authenticated;

create function public.orpon_photos(p_command text,p_payload jsonb default '{}') returns jsonb
 language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 -- The existing function validates the caller and photo visibility first.
 result:=public.orpon_photos_before_delivery_url(p_command,p_payload);
 if p_command='getPhoto' then
  return result||jsonb_build_object('deliveryUrl',(select delivery_url from public.listing_photos
   where id=(p_payload->>'photoId')::uuid and listing_id=(p_payload->>'listingId')::uuid and state='READY'));
 end if;
 return result;
end $$;
revoke all on function public.orpon_photos(text,jsonb) from public,anon,authenticated;
grant execute on function public.orpon_photos(text,jsonb) to anon,authenticated;
