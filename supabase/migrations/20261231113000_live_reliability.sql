-- Public history must reflect elapsed reservations even when no cleanup has run.
alter function public.orpon_completion(text,jsonb,text) rename to completion_before_live_reliability;
alter function public.completion_before_live_reliability(text,jsonb,text) set schema orpon_private;
revoke all on function orpon_private.completion_before_live_reliability(text,jsonb,text) from public,anon,authenticated;
create function public.orpon_completion(p_command text,p_payload jsonb default '{}',p_idempotency_key text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb; cancelled bigint;
begin
 -- Preserve the shared validation, current account checks and organization visibility.
 result:=orpon_private.completion_before_live_reliability(p_command,p_payload,p_idempotency_key);
 if p_command='organizationReliability' then
  select count(*) into cancelled from public.claims c join public.listings l on l.id=c.listing_id
   where (p_payload->>'id')::uuid in (c.organization_id,l.organization_id) and c.picked_up_at is null
    and (c.state in ('CANCELLED','EXPIRED') or (c.state='RESERVED' and c.reserved_until<=now()));
  result:=result||jsonb_build_object('cancelledBeforePickup',cancelled);
 end if;
 return result;
end $$;
revoke all on function public.orpon_completion(text,jsonb,text) from public,anon,authenticated;
grant execute on function public.orpon_completion(text,jsonb,text) to anon,authenticated;
