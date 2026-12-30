begin;
select plan(13);
insert into auth.users(id,email,raw_user_meta_data) select ('c0000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'matching-'||n||'@demo.orpon.test','{}'::jsonb from generate_series(1,4) n;
insert into public.role_grants(user_id,role,state) values ('c0000000-0000-4000-8000-000000000004','ADMIN','APPROVED');
insert into public.listings(id,donor_user_id,kind,title,description,category,unit,quantity,status,area,latitude,longitude,pickup_point_id,pickup_start,pickup_end,cutoff,condition) values
 ('c1000000-0000-4000-8000-000000000001','c0000000-0000-4000-8000-000000000001','ITEM','Synthetic ranked books','Fictional only','BOOKS','UNIT',10,'PUBLISHED','Demo North',23.81,90.41,'60000000-0000-4000-8000-000000000001',now()-interval '1 minute',now()+interval '2 hours',now()+interval '2 hours','GOOD'),
 ('c1000000-0000-4000-8000-000000000002','c0000000-0000-4000-8000-000000000001','ITEM','Synthetic expired books','Fictional only','BOOKS','UNIT',10,'PUBLISHED','Demo North',23.81,90.41,'60000000-0000-4000-8000-000000000001',now()-interval '3 hours',now()-interval '1 hour',now()-interval '1 hour','GOOD');
insert into public.needs(id,creator_user_id,kind,category,unit,quantity,urgency,deadline,area,latitude,longitude) values
 ('c2000000-0000-4000-8000-000000000001','c0000000-0000-4000-8000-000000000002','ITEM','BOOKS','UNIT',2,'NORMAL',now()+interval '1 day','Demo North',23.81,90.41),
 ('c2000000-0000-4000-8000-000000000099','c0000000-0000-4000-8000-000000000003','ITEM','BOOKS','UNIT',2,'URGENT',now()+interval '1 day','Demo North',23.81,90.41);
set local role authenticated;
select set_config('request.jwt.claims','{"role":"authenticated","sub":"c0000000-0000-4000-8000-000000000001"}',true);
select is(public.orpon_rescue('matches','{"listingId":"c1000000-0000-4000-8000-000000000001","limit":1}')->'data'->0->'need'->>'id','c2000000-0000-4000-8000-000000000099','Urgent need ranks first even with the largest UUID');
select is(public.orpon_rescue('matches','{"listingId":"c1000000-0000-4000-8000-000000000001","limit":1,"cursor":"c2000000-0000-4000-8000-000000000099"}')->'data'->0->'need'->>'id','c2000000-0000-4000-8000-000000000001','Ranked pagination does not skip a smaller UUID');
select throws_ok($$select public.orpon_completion('updateAllocationPolicy','{"maxActiveClaims":1,"maxDailyConfirmations":1,"urgencyFirst":true,"recentDays":7,"reason":"Unauthorized change"}')$$,'P0001','FORBIDDEN','Ordinary accounts cannot configure fairness');
select set_config('orpon_test.point',public.orpon_coordination('createPickupPoint','{"name":"Synthetic books desk","area":"Demo North","latitude":23.81,"longitude":90.41,"foodAllowed":false,"publicManaged":true,"openingHours":"Daily 09:00–17:00","contactAlias":"Demo desk","accessibility":"Step-free synthetic entrance","allowedCategories":["BOOKS"]}','point-full-details')->>'id',true);
select lives_ok($$select public.orpon_coordination('createPickupPoint','{"name":"Synthetic books desk","area":"Demo North","latitude":23.81,"longitude":90.41,"foodAllowed":false,"publicManaged":true,"openingHours":"Daily 09:00–17:00","contactAlias":"Demo desk","accessibility":"Step-free synthetic entrance","allowedCategories":["BOOKS"]}','point-full-details')$$,'Pickup point retry retains complete details');
select is(public.orpon_completion('myPickupPoints')->'data'->0->>'openingHours','Daily 09:00–17:00','Proposer can discover unapproved point and hours');
select set_config('request.jwt.claims','{"role":"authenticated","sub":"c0000000-0000-4000-8000-000000000004"}',true);
select is(public.orpon_completion('pickupPointQueue')->'data'->0->>'reviewState','PENDING','Administrator discovers unreviewed proposals');
select lives_ok($$select public.orpon_coordination('decidePickupPoint',jsonb_build_object('id',current_setting('orpon_test.point'),'approve',true,'reason','Synthetic reviewed point'))$$,'Administrator approves proposal');
select is(public.orpon_completion('updateAllocationPolicy','{"maxActiveClaims":1,"maxDailyConfirmations":1,"urgencyFirst":true,"recentDays":7,"reason":"Synthetic strict policy"}')->>'maxActiveClaims','1','Administrator configures limits');
reset role;
insert into public.claims(listing_id,requester_user_id,requested_quantity,method) values ('c1000000-0000-4000-8000-000000000002','c0000000-0000-4000-8000-000000000002',1,'SELF_PICKUP');
set local role authenticated;
select set_config('request.jwt.claims','{"role":"authenticated","sub":"c0000000-0000-4000-8000-000000000002"}',true);
select is(public.orpon_rescue('createClaim','{"listingId":"c1000000-0000-4000-8000-000000000001","quantity":1,"method":"SELF_PICKUP"}')->>'state','REQUESTED','Expired pending offer does not consume the active claim cap');
select throws_ok($$select public.orpon_rescue('taskAction','{"id":"c3000000-0000-4000-8000-000000000001","action":"MARK_DELIVERED"}')$$,'P0001','INELIGIBLE','Delivery cannot skip explicit safety confirmation');
select lives_ok($$select public.orpon_coordination('listNotifications')$$,'Inbox generates scoped expiry reminders');
select lives_ok($$select public.orpon_coordination('listNotifications')$$,'Repeated inbox read remains safe');
reset role;
select is((select count(*)::integer from public.notifications where recipient_id='c0000000-0000-4000-8000-000000000002' and event_type='RESERVATION_EXPIRED'),0,'A pending request is not falsely announced as an expired reservation');
select * from finish();
rollback;
