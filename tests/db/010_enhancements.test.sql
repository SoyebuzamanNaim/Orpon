begin;
select plan(9);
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
reset role;
select * from finish();
rollback;
