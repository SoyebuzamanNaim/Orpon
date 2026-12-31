-- Authorization predicates must return false, never SQL NULL, for absent actors.
create or replace function orpon_private.listing_owner(p_actor uuid,l public.listings) returns boolean language sql stable set search_path='' as $$
 select p_actor is not null and l.id is not null and coalesce((l.organization_id is null and l.donor_user_id=p_actor) or orpon_private.member(p_actor,l.organization_id),false)
$$;
create or replace function orpon_private.need_owner(p_actor uuid,n public.needs) returns boolean language sql stable set search_path='' as $$
 select p_actor is not null and n.id is not null and coalesce((n.organization_id is null and n.creator_user_id=p_actor) or orpon_private.member(p_actor,n.organization_id),false)
$$;
create or replace function orpon_private.claim_party(p_actor uuid,c public.claims,l public.listings) returns boolean language sql stable set search_path='' as $$
 select p_actor is not null and c.id is not null and coalesce(c.requester_user_id=p_actor or orpon_private.member(p_actor,c.organization_id) or orpon_private.listing_owner(p_actor,l),false)
$$;
create or replace function orpon_private.recurrence_owner(actor uuid,r public.recurrences) returns boolean language sql stable set search_path='' as $$
 select actor is not null and r.id is not null and coalesce((r.organization_id is null and r.owner_id=actor) or orpon_private.member(actor,r.organization_id),false)
$$;
alter function public.orpon_rescue(text,jsonb,text) rename to rescue_matching;
alter function public.rescue_matching(text,jsonb,text) set schema orpon_private;
revoke all on function orpon_private.rescue_matching(text,jsonb,text) from public,anon,authenticated;
create function public.orpon_rescue(p_command text,p_payload jsonb default '{}',p_idempotency_key text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); task public.delivery_tasks; claim public.claims; listing public.listings;
begin
 if p_command='taskAction' and p_payload->>'action' in ('FAIL','REJECT') then
  if actor is null then raise exception 'UNAUTHENTICATED'; end if;
  if not exists(select 1 from public.profiles where user_id=actor and state='ACTIVE') then raise exception 'FORBIDDEN'; end if;
  select * into task from public.delivery_tasks where id=(p_payload->>'id')::uuid;
  if not found then raise exception 'NOT_FOUND'; end if;
  select * into claim from public.claims where id=task.claim_id;
  select * into listing from public.listings where id=claim.listing_id;
  if (task.assignee=actor or claim.requester_user_id=actor or orpon_private.listing_owner(actor,listing)) is not true then raise exception 'FORBIDDEN'; end if;
 end if;
 return orpon_private.rescue_matching(p_command,p_payload,p_idempotency_key);
end $$;
revoke all on function public.orpon_rescue(text,jsonb,text) from public,anon,authenticated;
grant execute on function public.orpon_rescue(text,jsonb,text) to anon,authenticated;
revoke all on all functions in schema orpon_private from public,anon,authenticated;
