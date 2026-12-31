-- Apply public coarse organizer-area filters before the cursor page is selected.
create function orpon_private.campaign_discovery(p_payload jsonb,p_workspace boolean) returns jsonb
language plpgsql stable set search_path='' as $$
declare actor uuid:=auth.uid(); org uuid; cursor_id uuid; lim integer; area_filter text; rows jsonb;
begin
 if p_workspace and actor is null then raise exception 'UNAUTHENTICATED'; end if;
 if actor is not null and not exists(select 1 from public.profiles where user_id=actor and state='ACTIVE') then raise exception 'FORBIDDEN'; end if;
 perform orpon_private.assert_fields(p_payload,array['limit','cursor','search','category','organizationId','area']);
 lim:=coalesce((p_payload->>'limit')::integer,20); cursor_id:=(p_payload->>'cursor')::uuid; org:=(p_payload->>'organizationId')::uuid;
 if lim not between 1 and 100 then raise exception 'VALIDATION_ERROR'; end if;
 if p_payload ? 'area' then area_filter:=orpon_private.require_text(p_payload->'area',2,120); end if;
 if p_workspace and org is not null and not orpon_private.member(actor,org) then raise exception 'NOT_FOUND'; end if;
 select coalesce(jsonb_agg(jsonb_build_object('cursor',x.id,'entity',orpon_private.campaign_dto(x)) order by x.id),'[]') into rows from
  (select c.* from public.campaigns c join public.organizations o on o.id=c.organizer_org_id
   where (cursor_id is null or c.id>cursor_id)
    and (area_filter is null or lower(o.area)=lower(area_filter))
    and (p_payload->>'search' is null or position(lower(p_payload->>'search') in lower(c.title||' '||c.objective))>0)
    and (p_payload->>'category' is null or exists(select 1 from public.campaign_targets t where t.campaign_id=c.id and t.category=p_payload->>'category'))
    and (case when p_workspace then
      (orpon_private.member(actor,c.organizer_org_id) or exists(select 1 from public.campaign_participants cp where cp.campaign_id=c.id and orpon_private.member(actor,cp.organization_id)))
      and (org is null or c.organizer_org_id=org or exists(select 1 from public.campaign_participants cp where cp.campaign_id=c.id and cp.organization_id=org))
     else c.status in ('ACTIVE','CLOSED','COMPLETED') and o.verification_state='APPROVED' and (org is null or c.organizer_org_id=org) end)
   order by c.id limit lim+1) x;
 return orpon_private.page(rows,lim);
end $$;
revoke all on function orpon_private.campaign_discovery(jsonb,boolean) from public,anon,authenticated;

alter function public.orpon_partnerships(text,jsonb,text) rename to partnerships_before_area_discovery;
alter function public.partnerships_before_area_discovery(text,jsonb,text) set schema orpon_private;
revoke all on function orpon_private.partnerships_before_area_discovery(text,jsonb,text) from public,anon,authenticated;
create function public.orpon_partnerships(p_command text,p_payload jsonb default '{}',p_idempotency_key text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if p_command='listCampaigns' then return orpon_private.campaign_discovery(p_payload,false); end if;
 return orpon_private.partnerships_before_area_discovery(p_command,p_payload,p_idempotency_key);
end $$;
revoke all on function public.orpon_partnerships(text,jsonb,text) from public,anon,authenticated;
grant execute on function public.orpon_partnerships(text,jsonb,text) to anon,authenticated;

alter function public.orpon_completion(text,jsonb,text) rename to completion_before_area_discovery;
alter function public.completion_before_area_discovery(text,jsonb,text) set schema orpon_private;
revoke all on function orpon_private.completion_before_area_discovery(text,jsonb,text) from public,anon,authenticated;
create function public.orpon_completion(p_command text,p_payload jsonb default '{}',p_idempotency_key text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if p_command='myCampaigns' then return orpon_private.campaign_discovery(p_payload,true); end if;
 return orpon_private.completion_before_area_discovery(p_command,p_payload,p_idempotency_key);
end $$;
revoke all on function public.orpon_completion(text,jsonb,text) from public,anon,authenticated;
grant execute on function public.orpon_completion(text,jsonb,text) to anon,authenticated;
