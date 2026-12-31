begin;
select plan(2);
insert into auth.users(id,email,raw_user_meta_data) select ('e5000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'quality-reliability-'||n||'@demo.orpon.test','{}' from generate_series(1,3) n;
insert into public.organizations(id,created_by,name,type,description,area,verification_state)
 values('e6000000-0000-4000-8000-000000000001','e5000000-0000-4000-8000-000000000001','Synthetic history group','NGO','Fictional organization','Demo North','APPROVED');
insert into public.organization_memberships(organization_id,user_id,role,state) values('e6000000-0000-4000-8000-000000000001','e5000000-0000-4000-8000-000000000001','OWNER','ACTIVE');
insert into public.listings(id,donor_user_id,organization_id,kind,title,description,category,unit,quantity,status,area,latitude,longitude,pickup_point_id,pickup_start,pickup_end,cutoff,condition)
 values('e7000000-0000-4000-8000-000000000001','e5000000-0000-4000-8000-000000000001','e6000000-0000-4000-8000-000000000001','ITEM','Synthetic history books','Fictional resource','BOOKS','UNIT',3,'PUBLISHED','Demo North',23.81,90.41,'60000000-0000-4000-8000-000000000001',now()-interval '1 hour',now()+interval '2 hours',now()+interval '2 hours','GOOD');
insert into public.claims(id,listing_id,requester_user_id,requested_quantity,quantity,state,method,reserved_until) values
 ('e8000000-0000-4000-8000-000000000001','e7000000-0000-4000-8000-000000000001','e5000000-0000-4000-8000-000000000002',1,1,'RESERVED','SELF_PICKUP',now()-interval '1 minute'),
 ('e8000000-0000-4000-8000-000000000002','e7000000-0000-4000-8000-000000000001','e5000000-0000-4000-8000-000000000002',1,0,'CANCELLED','SELF_PICKUP',null),
 ('e8000000-0000-4000-8000-000000000003','e7000000-0000-4000-8000-000000000001','e5000000-0000-4000-8000-000000000003',1,1,'RESERVED','SELF_PICKUP',now()+interval '30 minutes');
set local role anon;
select set_config('request.jwt.claims','{"role":"anon"}',true);
select is((public.orpon_completion('organizationReliability','{"id":"e6000000-0000-4000-8000-000000000001"}')->>'cancelledBeforePickup')::integer,2,'Public reliability includes elapsed reservations but excludes current reservations');
reset role;
select is((select state from public.claims where id='e8000000-0000-4000-8000-000000000001'),'RESERVED','Correct history does not depend on mutating or cleaning expired claims');
select * from finish();
rollback;
