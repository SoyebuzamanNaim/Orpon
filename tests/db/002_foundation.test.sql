begin;
set local search_path = public, extensions;
select no_plan();

insert into auth.users(id,email,raw_user_meta_data) values
 ('10000000-0000-4000-8000-000000000001','donor@demo.orpon.test','{"displayName":"Synthetic Donor","roles":["ADMIN"],"food_review":true}'),
 ('10000000-0000-4000-8000-000000000002','other@demo.orpon.test','{"displayName":"Synthetic Other"}'),
 ('10000000-0000-4000-8000-000000000003','admin@demo.orpon.test','{"displayName":"Synthetic Admin"}');
insert into public.role_grants(user_id,role,state) values('10000000-0000-4000-8000-000000000003','ADMIN','APPROVED');

select ok((select bool_and(c.relrowsecurity) from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where n.nspname='public' and c.relname in ('profiles','role_grants','reviewer_permissions','organizations',
    'organization_memberships','verification_requests','food_donor_reviews','audit_events')), 'All foundation tables enable RLS');
select is((select count(*)::integer from public.profiles where user_id::text like '10000000-%'),3,'Signup trigger creates profiles');
select is((select count(*)::integer from public.role_grants where user_id='10000000-0000-4000-8000-000000000001'),1,'Metadata cannot grant extra roles');

set local role anon;
select set_config('request.jwt.claims','{"role":"anon"}',true);
select throws_ok($$select public.orpon_foundation('me')$$,'P0001','UNAUTHENTICATED','Anonymous session denied');
select throws_ok($$select * from public.profiles$$,'42501',null,'Anonymous direct profile read denied');
select is(public.orpon_foundation('listOrganizations')->'data','[]'::jsonb,'Public directory starts empty');
reset role;

set local role authenticated;
select set_config('request.jwt.claims','{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000001"}',true);
select is(public.orpon_foundation('me')->'roles','["INDIVIDUAL"]'::jsonb,'No metadata role escalation');
select throws_ok($$update public.role_grants set role='ADMIN'$$,'42501',null,'Direct role writes denied');
select throws_ok($$update public.profiles set state='ACTIVE'$$,'42501',null,'Direct state writes denied');
select throws_ok($$delete from public.audit_events$$,'42501',null,'Audit deletion denied');
select throws_ok($$select public.orpon_foundation('createVerification','{"target":{"type":"ROLE","requestedRole":"ADMIN"},"details":"Synthetic request"}')$$,
  'P0001','VALIDATION_ERROR','Privileged applications denied at DB boundary');
select throws_ok($$select public.orpon_foundation('createOrganization','{"name":"Fake","type":"NGO","description":"Demo","area":"Demo North","capabilities":[],"verificationState":"APPROVED"}')$$,
  'P0001','VALIDATION_ERROR','Direct RPC cannot inject verification state');
select lives_ok($$select public.orpon_foundation('createOrganization','{"name":"Synthetic Pantry","type":"BUSINESS","description":"Demo only","area":"Demo North","capabilities":["PACKAGING"]}')$$,'Owner creates pending organization');
select lives_ok($$select public.orpon_foundation('createVerification','{"target":{"type":"ROLE","requestedRole":"VOLUNTEER"},"details":"Synthetic application"}')$$,'Ordinary role application works');
reset role;
select set_config('orpon_test.org',(select id::text from public.organizations where name='Synthetic Pantry'),true);
select set_config('orpon_test.role_request',(select id::text from public.verification_requests where target->>'type'='ROLE'),true);

set local role authenticated;
select set_config('request.jwt.claims','{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000001"}',true);
select is(public.orpon_foundation('getOrganization',jsonb_build_object('id',current_setting('orpon_test.org')))->>'verificationState','PENDING','Owner can reload pending public-safe DTO');
select lives_ok($$select public.orpon_foundation('createVerification',jsonb_build_object('target',jsonb_build_object('type','ORGANIZATION','organizationId',current_setting('orpon_test.org')),'details','Synthetic supporting details'))$$,'Owner applies for organization verification');
select throws_ok($$select public.orpon_foundation('reviewQueue')$$,'P0001','FORBIDDEN','Ordinary member cannot read admin queue');
select throws_ok($$select public.orpon_foundation('listUsers')$$,'P0001','FORBIDDEN','Ordinary member cannot enumerate accounts');
select set_config('request.jwt.claims','{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000002"}',true);
select throws_ok($$select public.orpon_foundation('updateOrganization',jsonb_build_object('id',current_setting('orpon_test.org'),'name','Stolen organization'))$$,
  'P0001','NOT_FOUND','Unrelated user cannot update organization');
select throws_ok($$select public.orpon_foundation('getOrganization',jsonb_build_object('id',current_setting('orpon_test.org')))$$,
  'P0001','NOT_FOUND','Pending organization hidden from unrelated user');
select is(public.orpon_foundation('listVerifications')->'data','[]'::jsonb,'Own requests exclude another user evidence');
reset role;
select set_config('orpon_test.org_request',(select id::text from public.verification_requests where target->>'type'='ORGANIZATION'),true);

set local role authenticated;
select set_config('request.jwt.claims','{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000003"}',true);
select is(jsonb_array_length(public.orpon_foundation('reviewQueue')->'data'),2,'Admin sees real queue');
select is(public.orpon_foundation('decideVerification',jsonb_build_object('id',current_setting('orpon_test.org_request'),'action','APPROVE','reason','Synthetic review'),'test-org-approval')->>'state','APPROVED','Admin approves organization');
select is(public.orpon_foundation('decideVerification',jsonb_build_object('id',current_setting('orpon_test.org_request'),'action','APPROVE','reason','Synthetic review'),'test-org-approval')->>'state','APPROVED','Identical decision retry is idempotent');
select throws_ok($$select public.orpon_foundation('decideVerification',jsonb_build_object('id',current_setting('orpon_test.org_request'),'action','REJECT','reason','Different request'),'test-org-approval')$$,
  'P0001','CONFLICT','Idempotency key payload mismatch denied');
select lives_ok($$select public.orpon_foundation('decideVerification',jsonb_build_object('id',current_setting('orpon_test.role_request'),'action','APPROVE','reason','Synthetic role review'))$$,'Admin approves volunteer role');
select lives_ok($$select public.orpon_foundation('createVerification','{"target":{"type":"ROLE","requestedRole":"VOLUNTEER"},"details":"Synthetic admin application"}')$$,'Admin may apply for an ordinary role');
reset role;
select set_config('orpon_test.admin_request',(select id::text from public.verification_requests where requester_user_id='10000000-0000-4000-8000-000000000003'),true);
select is((select count(*)::integer from public.audit_events where event='decideVerification' and entity_id=current_setting('orpon_test.org_request')::uuid),1,'Idempotent retry does not duplicate audit event');

set local role authenticated;
select set_config('request.jwt.claims','{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000003"}',true);
select throws_ok($$select public.orpon_foundation('decideVerification',jsonb_build_object('id',current_setting('orpon_test.admin_request'),'action','APPROVE','reason','Self review attempt'))$$,
  'P0001','FORBIDDEN','Admin cannot approve own application');
select set_config('request.jwt.claims','{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000001"}',true);
select ok(public.orpon_foundation('me')->'roles' ? 'VOLUNTEER','Approved grant appears in session');
select ok(public.orpon_foundation('me')->'roles' ? 'FOOD_BUSINESS','Approved membership grants organization role');
select lives_ok($$select public.orpon_foundation('createVerification','{"target":{"type":"FOOD_DONOR","donorClass":"HOUSEHOLD_PREPARED"},"details":"Synthetic food application only"}')$$,'Synthetic restricted food-donor application recorded');
reset role;
select set_config('orpon_test.food_request',(select id::text from public.verification_requests where target->>'type'='FOOD_DONOR'),true);

set local role anon;
select set_config('request.jwt.claims','{"role":"anon"}',true);
select is(jsonb_array_length(public.orpon_foundation('listOrganizations')->'data'),1,'Only approved organization becomes public');
select ok(not (public.orpon_foundation('getOrganization',jsonb_build_object('id',current_setting('orpon_test.org'))) ?| array['memberships','created_by','evidenceIds','details']),'Public DTO has no private columns');
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000003"}',true);
select throws_ok($$select public.orpon_foundation('decideVerification',jsonb_build_object('id',current_setting('orpon_test.food_request'),'action','APPROVE','reason','Unqualified admin attempt'))$$,
  'P0001','FORBIDDEN','Admin status does not imply trained food reviewer');
select lives_ok($$select public.orpon_foundation('actOnUser','{"id":"10000000-0000-4000-8000-000000000001","action":"SUSPEND","reason":"Synthetic suspension"}')$$,'Admin suspends account');
select set_config('request.jwt.claims','{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000001"}',true);
select throws_ok($$select public.orpon_foundation('me')$$,'P0001','FORBIDDEN','Suspension enforced with existing auth identity');
select throws_ok($$select public.orpon_foundation('updateProfile','{"displayName":"Bypass"}')$$,'P0001','FORBIDDEN','Suspended account cannot mutate');
select set_config('request.jwt.claims','{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000003"}',true);
select lives_ok($$select public.orpon_foundation('actOnUser','{"id":"10000000-0000-4000-8000-000000000001","action":"REINSTATE","reason":"Synthetic reinstatement"}')$$,'Admin reinstates account');
reset role;
insert into public.reviewer_permissions(user_id,food_review) values('10000000-0000-4000-8000-000000000003',true);
set local role authenticated;
select set_config('request.jwt.claims','{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000003"}',true);
select lives_ok($$select public.orpon_foundation('decideVerification',jsonb_build_object('id',current_setting('orpon_test.food_request'),'action','APPROVE','reason','Synthetic qualified review'))$$,'Explicit qualified permission allows synthetic review');
reset role;
select ok((select synthetic from public.food_donor_reviews where verification_id=current_setting('orpon_test.food_request')::uuid),'Food approval remains explicitly synthetic');

select * from finish();
rollback;
