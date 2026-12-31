create or replace function orpon_private.recurrence_dto(r public.recurrences) returns jsonb language plpgsql stable set search_path='' as $$
declare actor uuid:=auth.uid(); actions text[]:='{}'; partner public.partnerships;
begin
 if orpon_private.recurrence_party(actor,r) then
  if r.state<>'ENDED' then actions:=array['END']; end if;
  if r.state='ACTIVE' then actions:=actions||'PAUSE'::text; end if;
  if r.partnership_id is not null then select * into partner from public.partnerships where id=r.partnership_id; end if;
  if r.state='PAUSED' and (r.partnership_id is null or partner.state='ACCEPTED') then actions:=actions||'RESUME'::text;
  elsif r.state='PROPOSED' and partner.state='ACCEPTED' and r.proposed_by<>actor
   and ((orpon_private.member(r.proposed_by,partner.requester_org_id) and orpon_private.member(actor,partner.recipient_org_id)) or (orpon_private.member(r.proposed_by,partner.recipient_org_id) and orpon_private.member(actor,partner.requester_org_id))) then actions:=actions||'RESUME'::text; end if;
  if r.state='ACTIVE' and r.next_due<=now() and orpon_private.recurrence_owner(actor,r) and (r.partnership_id is null or partner.state='ACCEPTED') then actions:=actions||'CREATE_DRAFT'::text; end if;
 end if;
 return jsonb_build_object('id',r.id,'kind',r.kind,'organizationId',r.organization_id,'partnershipId',r.partnership_id,'frequency',r.frequency,'nextDue',orpon_private.stamp(r.next_due),'template',r.template,'state',r.state,'eligibleActions',actions,
  'overduePeriods',case when r.state='ACTIVE' then greatest(0,floor(extract(epoch from(now()-r.next_due))/case r.frequency when 'DAILY' then 86400 else 604800 end))::integer else 0 end,
  'history',(select coalesce(jsonb_agg(jsonb_build_object('event',x.event,'reason',x.reason,'at',orpon_private.stamp(x.created_at)) order by x.created_at desc,x.id desc),'[]') from
   (select * from public.audit_events where entity_id=r.id and event in ('p4:createRecurrence','p4:recurrenceAction') order by created_at desc,id desc limit 20) x));
end $$;
alter function public.orpon_coordination(text,jsonb,text) rename to coordination_reminders;
alter function public.coordination_reminders(text,jsonb,text) set schema orpon_private;
revoke all on function orpon_private.coordination_reminders(text,jsonb,text) from public,anon,authenticated;
create function public.orpon_coordination(p_command text,p_payload jsonb default '{}',p_idempotency_key text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); recurrence public.recurrences;
begin
 if p_command<>'getRecurrence' then return orpon_private.coordination_reminders(p_command,p_payload,p_idempotency_key); end if;
 if actor is null then raise exception 'UNAUTHENTICATED'; end if;
 if not exists(select 1 from public.profiles where user_id=actor and state='ACTIVE') then raise exception 'FORBIDDEN'; end if;
 perform orpon_private.assert_fields(p_payload,array['id'],array['id']);
 select * into recurrence from public.recurrences where id=(p_payload->>'id')::uuid;
 if not found or not orpon_private.recurrence_party(actor,recurrence) then raise exception 'NOT_FOUND'; end if;
 return orpon_private.recurrence_dto(recurrence);
end $$;
revoke all on function public.orpon_coordination(text,jsonb,text) from public,anon,authenticated;
grant execute on function public.orpon_coordination(text,jsonb,text) to anon,authenticated;
revoke all on all functions in schema orpon_private from public,anon,authenticated;
