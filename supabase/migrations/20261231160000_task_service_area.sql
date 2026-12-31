-- Expose the existing coarse listing area used by volunteer availability matching.
create or replace function orpon_private.task_dto(t public.delivery_tasks,c public.claims,p_actor uuid) returns jsonb
language plpgsql stable set search_path='' as $$
declare l public.listings; p public.pickup_points; a text[]:='{}'; eligible boolean; begin
 select * into l from public.listings where id=c.listing_id;
 select * into p from public.pickup_points where id=l.pickup_point_id;
 eligible:=l.cutoff>now() and orpon_private.donor_eligible(l);
 if c.state='RESERVED' and c.reserved_until>now() and eligible and l.status='PUBLISHED' then
  if orpon_private.listing_owner(p_actor,l) then
   a:=a||'SCHEDULE'::text;
   if now()>=l.pickup_start and t.assignee is not null and t.assignee<>p_actor then a:=a||'ISSUE_PICKUP_TOKEN'::text; end if;
  end if;
  if now()>=l.pickup_start and t.assignee=p_actor then a:=a||'REDEEM_PICKUP_TOKEN'::text; end if;
  if c.method='VOLUNTEER' and t.assignee is null and t.schedule_start is not null and orpon_private.has_role(p_actor,'VOLUNTEER') and not orpon_private.claim_party(p_actor,c,l) then a:=a||'ACCEPT'::text; end if;
 end if;
 if c.state in ('RESERVED','PICKED_UP','DELIVERED') and (t.assignee=p_actor or c.requester_user_id=p_actor or orpon_private.listing_owner(p_actor,l)) then a:=a||'FAIL'::text; end if;
 if c.state='PICKED_UP' and t.assignee=p_actor and c.method='VOLUNTEER' and l.status not in ('QUARANTINED','RECALLED') and l.cutoff>now() then a:=a||'MARK_DELIVERED'::text; end if;
 if c.state in ('PICKED_UP','DELIVERED') and eligible and (l.status='PUBLISHED' or (l.status='CANCELLED' and c.picked_up_at is not null)) then
  if p_actor=c.requester_user_id then a:=a||'REDEEM_RECEIPT_TOKEN'::text; end if;
  if p_actor<>c.requester_user_id and ((c.method='SELF_PICKUP' and orpon_private.listing_owner(p_actor,l)) or (c.method='VOLUNTEER' and t.assignee=p_actor and c.state='DELIVERED')) then a:=a||'ISSUE_RECEIPT_TOKEN'::text; end if;
 end if;
 return jsonb_build_object('id',t.id,'allocationId',c.id,'method',c.method,'stage',case when c.state='RESERVED' and c.reserved_until<=now() then 'EXPIRED' when c.state='RESERVED' and t.assignee is not null then 'ASSIGNED' else c.state end,
  'assignee',t.assignee,'schedule',case when t.schedule_start is null then null else jsonb_build_object('start',orpon_private.stamp(t.schedule_start),'end',orpon_private.stamp(t.schedule_end)) end,
  'serviceArea',l.area,'pickupPoint',jsonb_build_object('id',p.id,'name',p.name,'area',p.area,'latitude',p.latitude,'longitude',p.longitude),'eligibleActions',a);
end $$;
