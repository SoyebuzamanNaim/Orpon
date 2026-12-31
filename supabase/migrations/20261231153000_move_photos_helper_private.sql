-- Move the internal photo helper out of public to match orpon_private hygiene.
alter function public.orpon_photos_before_delivery_url(text,jsonb) set schema orpon_private;
revoke all on function orpon_private.orpon_photos_before_delivery_url(text,jsonb) from public,anon,authenticated;

create or replace function public.orpon_photos(p_command text,p_payload jsonb default '{}') returns jsonb
 language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 result:=orpon_private.orpon_photos_before_delivery_url(p_command,p_payload);
 if p_command='getPhoto' then
  return result||jsonb_build_object('deliveryUrl',(select delivery_url from public.listing_photos
   where id=(p_payload->>'photoId')::uuid and listing_id=(p_payload->>'listingId')::uuid and state='READY'));
 end if;
 return result;
end $$;
revoke all on function public.orpon_photos(text,jsonb) from public,anon,authenticated;
grant execute on function public.orpon_photos(text,jsonb) to anon,authenticated;
