-- Add scoped template reads without rewriting the already applied P5 RPC.
alter function public.orpon_enhancements(text,jsonb,text) rename to enhancements_p5;
alter function public.enhancements_p5(text,jsonb,text) set schema orpon_private;
revoke all on function orpon_private.enhancements_p5(text,jsonb,text) from public,anon,authenticated;
create function public.orpon_enhancements(p_command text,p_payload jsonb default '{}',p_idempotency_key text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); t public.listing_templates;
begin
 if p_command='getListingTemplate' then
  if actor is null then raise exception 'UNAUTHENTICATED'; end if;
  if not exists(select 1 from public.profiles where user_id=actor and state='ACTIVE') then raise exception 'FORBIDDEN'; end if;
  perform orpon_private.assert_fields(p_payload,array['id'],array['id']);
  select * into t from public.listing_templates where id=(p_payload->>'id')::uuid;
  if not found or not ((t.organization_id is null and t.owner_id=actor) or orpon_private.member(actor,t.organization_id)) then raise exception 'NOT_FOUND'; end if;
  return orpon_private.template_dto(t);
 end if;
 return orpon_private.enhancements_p5(p_command,p_payload,p_idempotency_key);
end $$;
revoke all on function public.orpon_enhancements(text,jsonb,text) from public,anon,authenticated;
grant execute on function public.orpon_enhancements(text,jsonb,text) to authenticated;

-- Pending invitations must be discoverable by their invitee without granting access.
alter function public.orpon_foundation(text,jsonb,text) rename to foundation_p1;
alter function public.foundation_p1(text,jsonb,text) set schema orpon_private;
revoke all on function orpon_private.foundation_p1(text,jsonb,text) from public,anon,authenticated;
create function public.orpon_foundation(p_command text,p_payload jsonb default '{}',p_idempotency_key text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 result:=orpon_private.foundation_p1(p_command,p_payload,p_idempotency_key);
 if p_command='me' then
  result:=jsonb_set(result,'{memberships}',(select coalesce(jsonb_agg(jsonb_build_object('organizationId',m.organization_id,'role',m.role,'state',m.state) order by m.organization_id),'[]')
   from public.organization_memberships m where m.user_id=auth.uid() and m.state in ('ACTIVE','PENDING')));
 end if;
 return result;
end $$;
revoke all on function public.orpon_foundation(text,jsonb,text) from public,anon,authenticated;
grant execute on function public.orpon_foundation(text,jsonb,text) to anon,authenticated;
