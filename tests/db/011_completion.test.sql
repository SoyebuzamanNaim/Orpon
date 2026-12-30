begin;
select plan(10);
insert into auth.users(id,email,raw_user_meta_data) select ('b0000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'completion-'||n||'@demo.orpon.test','{}'::jsonb from generate_series(1,3) n;
insert into public.organizations(id,created_by,name,type,description,area,verification_state) values
 ('b1000000-0000-4000-8000-000000000001','b0000000-0000-4000-8000-000000000001','Synthetic completion business','BUSINESS','Demo','Demo North','APPROVED');
insert into public.organization_memberships(organization_id,user_id,role,state) values
 ('b1000000-0000-4000-8000-000000000001','b0000000-0000-4000-8000-000000000001','OWNER','ACTIVE');
set local role authenticated;
select set_config('request.jwt.claims','{"role":"authenticated","sub":"b0000000-0000-4000-8000-000000000001"}',true);
select set_config('orpon_test.template',public.orpon_enhancements('createListingTemplate','{"name":"Synthetic reusable books","template":{"kind":"ITEM","title":"Synthetic books","description":"Fictional unused books only","category":"BOOKS","unit":"UNIT","condition":"GOOD"}}')->>'id',true);
select is(public.orpon_enhancements('getListingTemplate',jsonb_build_object('id',current_setting('orpon_test.template')))->>'name','Synthetic reusable books','Owner reads a saved template');
select lives_ok($$select public.orpon_enhancements('inviteMember','{"id":"b1000000-0000-4000-8000-000000000001","userId":"b0000000-0000-4000-8000-000000000002","role":"STAFF"}')$$,'Owner invites synthetic account');
select set_config('request.jwt.claims','{"role":"authenticated","sub":"b0000000-0000-4000-8000-000000000002"}',true);
select is(public.orpon_foundation('me')->'memberships'->0->>'state','PENDING','Invitee can discover pending invitation');
select throws_ok($$select public.orpon_enhancements('listMembers','{"id":"b1000000-0000-4000-8000-000000000001"}')$$,'P0001','NOT_FOUND','Pending invitation grants no private team read');
select throws_ok($$select public.orpon_enhancements('getListingTemplate',jsonb_build_object('id',current_setting('orpon_test.template')))$$,'P0001','NOT_FOUND','Private personal template is hidden from other users');
select throws_ok($$select orpon_private.enhancements_p5('listListingTemplates','{}')$$,'42501',null,'Wrapped legacy RPC is not callable directly');
select is(public.orpon_enhancements('memberAction','{"id":"b1000000-0000-4000-8000-000000000001","memberId":"b0000000-0000-4000-8000-000000000002","action":"ACCEPT","reason":"Consented synthetic invitation"}')->>'state','ACTIVE','Invitee explicitly consents');
select is(public.orpon_foundation('me')->'memberships'->0->>'state','ACTIVE','Session reflects accepted membership');
select set_config('request.jwt.claims','{"role":"authenticated","sub":"b0000000-0000-4000-8000-000000000001"}',true);
select is(public.orpon_enhancements('memberAction','{"id":"b1000000-0000-4000-8000-000000000001","memberId":"b0000000-0000-4000-8000-000000000002","action":"REVOKE","reason":"Synthetic access revoked"}')->>'state','REVOKED','Owner revokes access');
select set_config('request.jwt.claims','{"role":"authenticated","sub":"b0000000-0000-4000-8000-000000000002"}',true);
select is(jsonb_array_length(public.orpon_foundation('me')->'memberships'),0,'Revoked memberships leave the session');
reset role;
select * from finish();
rollback;
