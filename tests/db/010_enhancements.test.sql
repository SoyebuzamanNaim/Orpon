begin;
select plan(18);
insert into auth.users(id,email,raw_user_meta_data) select ('a0000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'p5-'||n||'@demo.orpon.test','{}'::jsonb from generate_series(1,3) n;
insert into public.organizations(id,created_by,name,type,description,area,verification_state) values
 ('a1000000-0000-4000-8000-000000000001','a0000000-0000-4000-8000-000000000001','Synthetic business','BUSINESS','Demo','Demo North','APPROVED'),
 ('a1000000-0000-4000-8000-000000000002','a0000000-0000-4000-8000-000000000002','Synthetic sponsor','SPONSOR','Demo','Demo North','APPROVED');
insert into public.organization_memberships(organization_id,user_id,role,state) select id,created_by,'OWNER','ACTIVE' from public.organizations where id::text like 'a1000000-%';
set local role authenticated;
select set_config('request.jwt.claims','{"role":"authenticated","sub":"a0000000-0000-4000-8000-000000000001"}',true);
select set_config('orpon_test.waste','{"id":"a1000000-0000-4000-8000-000000000001","date":"2026-01-01","category":"PRODUCE","unit":"KG","basis":"MEASURED","produced":10,"surplus":5,"rescued":2,"discarded":1}',true);
select lives_ok($$select public.orpon_enhancements('createWasteRecord',current_setting('orpon_test.waste')::jsonb,'waste-key-01')$$,'Business records waste');
select lives_ok($$select public.orpon_enhancements('createWasteRecord',current_setting('orpon_test.waste')::jsonb,'waste-key-01')$$,'Waste retry is idempotent');
select is((public.orpon_enhancements('wasteAnalytics','{"id":"a1000000-0000-4000-8000-000000000001","from":"2026-01-01","to":"2026-01-31"}')->'weeks'->0->>'unaccountedSurplus')::numeric,2::numeric,'Unaccounted surplus is explicit');
select throws_ok($$select public.orpon_enhancements('createWasteRecord',current_setting('orpon_test.waste')::jsonb||'{"rescued":8}'::jsonb)$$,'23514',null,'Invalid waste balance denied');
select lives_ok($$select public.orpon_enhancements('inviteMember','{"id":"a1000000-0000-4000-8000-000000000001","userId":"a0000000-0000-4000-8000-000000000003","role":"STAFF"}')$$,'Owner invites pending staff');
select throws_ok($$select public.orpon_enhancements('inviteMember','{"id":"a1000000-0000-4000-8000-000000000001","userId":"a0000000-0000-4000-8000-000000000003","role":"OWNER"}')$$,'P0001','FORBIDDEN','Invitation cannot grant owner');
select set_config('request.jwt.claims','{"role":"authenticated","sub":"a0000000-0000-4000-8000-000000000003"}',true);
select throws_ok($$select public.orpon_enhancements('wasteAnalytics','{"id":"a1000000-0000-4000-8000-000000000001","from":"2026-01-01","to":"2026-01-31"}')$$,'P0001','NOT_FOUND','Pending staff cannot read private records');
select is(public.orpon_enhancements('memberAction','{"id":"a1000000-0000-4000-8000-000000000001","memberId":"a0000000-0000-4000-8000-000000000003","action":"ACCEPT","reason":"Accept synthetic invitation"}')->>'state','ACTIVE','Invitee explicitly accepts');
select throws_ok($$select * from public.waste_records$$,'42501',null,'Private records deny direct reads');
select set_config('request.jwt.claims','{"role":"authenticated","sub":"a0000000-0000-4000-8000-000000000002"}',true);
select set_config('orpon_test.offer',public.orpon_enhancements('createSponsorOffer',jsonb_build_object('organizationId','a1000000-0000-4000-8000-000000000002','targetOrganizationId','a1000000-0000-4000-8000-000000000001','category','TRANSPORT','unit','TRIP','quantity',1,'availableFrom',to_char((now()-interval '1 minute') at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'availableUntil',to_char((now()+interval '1 hour') at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')))->>'id',true);
select throws_ok($$select public.orpon_enhancements('sponsorOfferAction',jsonb_build_object('id',current_setting('orpon_test.offer'),'action','ACCEPT','reason','Own acceptance'))$$,'P0001','FORBIDDEN','Sponsor cannot accept its own offer');
select set_config('request.jwt.claims','{"role":"authenticated","sub":"a0000000-0000-4000-8000-000000000001"}',true);
select is(public.orpon_enhancements('sponsorOfferAction',jsonb_build_object('id',current_setting('orpon_test.offer'),'action','ACCEPT','reason','Recipient accepts'))->>'state','ACCEPTED','Recipient accepts in-kind offer');
select set_config('request.jwt.claims','{"role":"authenticated","sub":"a0000000-0000-4000-8000-000000000002"}',true);
select is(public.orpon_enhancements('sponsorOfferAction',jsonb_build_object('id',current_setting('orpon_test.offer'),'action','REPORT_FULFILMENT','reason','Synthetic delivery reported'))->>'state','FULFILMENT_REPORTED','Sponsor reports fulfilment');
select throws_ok($$select public.orpon_enhancements('sponsorOfferAction',jsonb_build_object('id',current_setting('orpon_test.offer'),'action','CONFIRM_FULFILMENT','reason','Own confirmation'))$$,'P0001','FORBIDDEN','Sponsor cannot confirm own fulfilment');
select set_config('request.jwt.claims','{"role":"authenticated","sub":"a0000000-0000-4000-8000-000000000001"}',true);
select is(public.orpon_enhancements('sponsorOfferAction',jsonb_build_object('id',current_setting('orpon_test.offer'),'action','CONFIRM_FULFILMENT','reason','Independent confirmation'))->>'state','FULFILLED','Recipient independently confirms fulfilment');
reset role;
insert into public.listings(id,donor_user_id,kind,title,description,category,unit,quantity,status,area,latitude,longitude,pickup_point_id,pickup_start,pickup_end,cutoff,condition)
 values('a2000000-0000-4000-8000-000000000001','a0000000-0000-4000-8000-000000000001','ITEM','Synthetic books','Demo only','BOOKS','UNIT',1,'PUBLISHED','Demo North',23.81,90.41,'60000000-0000-4000-8000-000000000001',now()-interval '1 minute',now()+interval '2 hours',now()+interval '2 hours','GOOD');
insert into public.claims(id,listing_id,requester_user_id,requested_quantity,quantity,state,method,confirmed_at)
 values('a3000000-0000-4000-8000-000000000001','a2000000-0000-4000-8000-000000000001','a0000000-0000-4000-8000-000000000002',1,1,'CONFIRMED','SELF_PICKUP',now());
set local role authenticated;
select set_config('request.jwt.claims','{"role":"authenticated","sub":"a0000000-0000-4000-8000-000000000001"}',true);
select throws_ok($$select public.orpon_enhancements('allocationReceipt','{"id":"a3000000-0000-4000-8000-000000000001"}')$$,'P0001','CONFLICT','Receipt requires a persisted impact event');
reset role;
insert into public.impact_events(allocation_id,donor_user_id,recipient_user_id,kind,category,unit,quantity)
 values('a3000000-0000-4000-8000-000000000001','a0000000-0000-4000-8000-000000000001','a0000000-0000-4000-8000-000000000002','ITEM','BOOKS','UNIT',1);
set local role authenticated;
select is(public.orpon_enhancements('allocationReceipt','{"id":"a3000000-0000-4000-8000-000000000001"}')->>'unit','UNIT','Donor can view confirmed receipt with correct unit');
select set_config('request.jwt.claims','{"role":"authenticated","sub":"a0000000-0000-4000-8000-000000000002"}',true);
select lives_ok($$select public.orpon_enhancements('allocationReceipt','{"id":"a3000000-0000-4000-8000-000000000001"}')$$,'Recipient can view confirmed receipt');
select set_config('request.jwt.claims','{"role":"authenticated","sub":"a0000000-0000-4000-8000-000000000003"}',true);
select throws_ok($$select public.orpon_enhancements('allocationReceipt','{"id":"a3000000-0000-4000-8000-000000000001"}')$$,'P0001','NOT_FOUND','Unrelated user cannot view receipt');
reset role;
select * from finish();
rollback;
