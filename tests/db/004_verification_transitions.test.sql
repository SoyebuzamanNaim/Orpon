begin;
set local search_path = public, extensions;
select no_plan();
insert into auth.users(id,email,raw_user_meta_data) values
 ('40000000-0000-4000-8000-000000000001','review-owner@demo.orpon.test','{"displayName":"Synthetic Review Owner"}'),
 ('40000000-0000-4000-8000-000000000002','review-admin@demo.orpon.test','{"displayName":"Synthetic Review Admin"}');
insert into public.role_grants(user_id,role,state) values('40000000-0000-4000-8000-000000000002','ADMIN','APPROVED');
insert into public.organizations(id,created_by,name,type,description,area) values
 ('abcdef00-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','Synthetic Revised Org','NGO','Demo only','Demo North');
insert into public.organization_memberships(organization_id,user_id,role,state) values
 ('abcdef00-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','OWNER','ACTIVE');
set local role authenticated;
select set_config('request.jwt.claims','{"role":"authenticated","sub":"40000000-0000-4000-8000-000000000001"}',true);
select lives_ok($$select public.orpon_foundation('createVerification','{"target":{"type":"ORGANIZATION","organizationId":"ABCDEF00-0000-4000-8000-000000000001"},"details":"Synthetic first review"}')$$,'Organization IDs are accepted and normalized');
select throws_ok($$select public.orpon_foundation('createVerification','{"target":{"type":"ORGANIZATION","organizationId":"abcdef00-0000-4000-8000-000000000001"},"details":"Duplicate synthetic review"}')$$,
  '23505',null,'UUID case cannot bypass one-pending-request rule');
reset role;
select set_config('orpon_test.old_review',(select id::text from public.verification_requests where details='Synthetic first review'),true);
set local role authenticated;
select set_config('request.jwt.claims','{"role":"authenticated","sub":"40000000-0000-4000-8000-000000000002"}',true);
select lives_ok($$select public.orpon_foundation('decideVerification',jsonb_build_object('id',current_setting('orpon_test.old_review'),'action','APPROVE','reason','Synthetic approval'))$$,'Current review can approve organization');
select set_config('request.jwt.claims','{"role":"authenticated","sub":"40000000-0000-4000-8000-000000000001"}',true);
select lives_ok($$select public.orpon_foundation('updateOrganization','{"id":"abcdef00-0000-4000-8000-000000000001","name":"Synthetic Revised Name"}')$$,'Profile change invalidates old public approval');
select set_config('request.jwt.claims','{"role":"authenticated","sub":"40000000-0000-4000-8000-000000000002"}',true);
select throws_ok($$select public.orpon_foundation('decideVerification',jsonb_build_object('id',current_setting('orpon_test.old_review'),'action','APPROVE','reason','Stale approval attempt'))$$,
  'P0001','CONFLICT','Old review cannot approve a changed profile');
select set_config('request.jwt.claims','{"role":"authenticated","sub":"40000000-0000-4000-8000-000000000001"}',true);
select lives_ok($$select public.orpon_foundation('createVerification','{"target":{"type":"ORGANIZATION","organizationId":"abcdef00-0000-4000-8000-000000000001"},"details":"Synthetic updated review"}')$$,'Owner can submit a fresh review after changes');
reset role;
select set_config('orpon_test.new_review',(select id::text from public.verification_requests where details='Synthetic updated review'),true);
set local role authenticated;
select set_config('request.jwt.claims','{"role":"authenticated","sub":"40000000-0000-4000-8000-000000000002"}',true);
select lives_ok($$select public.orpon_foundation('decideVerification',jsonb_build_object('id',current_setting('orpon_test.new_review'),'action','REJECT','reason','Synthetic rejection'))$$,'Current application can be rejected with reason');
select throws_ok($$select public.orpon_foundation('decideVerification',jsonb_build_object('id',current_setting('orpon_test.old_review'),'action','APPROVE','reason','Superseded approval attempt'))$$,
  'P0001','CONFLICT','Superseded review cannot overwrite a newer rejection');
reset role;
select is((select verification_state from public.organizations where id='abcdef00-0000-4000-8000-000000000001'),'REJECTED','Newer rejection is preserved');
select * from finish();
rollback;
