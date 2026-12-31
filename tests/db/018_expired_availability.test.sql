begin;
select plan(3);
insert into auth.users(id,email,raw_user_meta_data) select ('d4000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'expired-slot-'||n||'@demo.orpon.test','{}'::jsonb from generate_series(1,3) n;
insert into public.role_grants(user_id,role,state) values ('d4000000-0000-4000-8000-000000000003','VOLUNTEER','APPROVED');
insert into public.listings(id,donor_user_id,kind,title,description,category,unit,quantity,status,area,latitude,longitude,pickup_point_id,pickup_start,pickup_end,cutoff,condition)
 values('d5000000-0000-4000-8000-000000000001','d4000000-0000-4000-8000-000000000001','ITEM','Synthetic expired reservation','Fictional only','BOOKS','UNIT',2,'PUBLISHED','Demo North',23.81,90.41,'60000000-0000-4000-8000-000000000001',now()-interval '2 hours',now()+interval '2 hours',now()+interval '2 hours','GOOD');
insert into public.claims(id,listing_id,requester_user_id,requested_quantity,quantity,state,method,reserved_until)
 values('d6000000-0000-4000-8000-000000000001','d5000000-0000-4000-8000-000000000001','d4000000-0000-4000-8000-000000000002',1,1,'RESERVED','VOLUNTEER',now()-interval '10 minutes');
insert into public.volunteer_availability(id,volunteer_id,starts_at,ends_at,area,category,unit,quantity)
 values('d7000000-0000-4000-8000-000000000001','d4000000-0000-4000-8000-000000000003',now()-interval '2 hours',now()+interval '1 hour','Demo North','BOOKS','UNIT',2);
insert into public.delivery_tasks(claim_id,assignee,schedule_start,schedule_end)
 values('d6000000-0000-4000-8000-000000000001','d4000000-0000-4000-8000-000000000003',now()-interval '30 minutes',now()-interval '15 minutes');
set local role authenticated;
select set_config('request.jwt.claims','{"role":"authenticated","sub":"d4000000-0000-4000-8000-000000000003"}',true);
select lives_ok($$select public.orpon_coordination('deleteAvailability','{"id":"d7000000-0000-4000-8000-000000000001"}')$$,'Uncollected expiry does not permanently lock availability deletion');
reset role;
select is((select state from public.claims where id='d6000000-0000-4000-8000-000000000001'),'RESERVED','Fix does not depend on running an expiry cleanup');
select is((select count(*)::integer from public.volunteer_availability where id='d7000000-0000-4000-8000-000000000001'),0,'Obsolete availability slot is removed');
select * from finish();
rollback;
