begin;
select plan(10);
insert into auth.users(id,email,raw_user_meta_data)
select ('94000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'coordination-safety-'||n||'@demo.orpon.test','{}'::jsonb from generate_series(1,3) n;
insert into public.organizations(id,created_by,name,type,description,area,verification_state) values
 ('95000000-0000-4000-8000-000000000001','94000000-0000-4000-8000-000000000001','Synthetic recurring business','BUSINESS','Demo','Demo North','APPROVED'),
 ('95000000-0000-4000-8000-000000000002','94000000-0000-4000-8000-000000000002','Synthetic recurring NGO','NGO','Demo','Demo North','APPROVED');
insert into public.organization_memberships(organization_id,user_id,role,state) select id,created_by,'OWNER','ACTIVE' from public.organizations where id::text like '95000000-%';
insert into public.partnerships(id,requester_org_id,recipient_org_id,requested_by,purpose,responsibilities,state) values
 ('96000000-0000-4000-8000-000000000001','95000000-0000-4000-8000-000000000001','95000000-0000-4000-8000-000000000002','94000000-0000-4000-8000-000000000001','Synthetic schedule','Separate organizations consent','ACCEPTED');
select orpon_private.notify('94000000-0000-4000-8000-000000000001','dedup-test','MATCH_CANDIDATE','96000000-0000-4000-8000-000000000001');
select orpon_private.notify('94000000-0000-4000-8000-000000000001','dedup-test','MATCH_CANDIDATE','96000000-0000-4000-8000-000000000001');
select is((select count(*)::integer from public.notifications where event_key='dedup-test'),1,'Event-recipient notification deduplicated');
set local role authenticated;
select set_config('request.jwt.claims','{"role":"authenticated","sub":"94000000-0000-4000-8000-000000000001"}',true);
select set_config('orpon_test.recurrence',public.orpon_coordination('createRecurrence',jsonb_build_object('kind','PARTNERSHIP','organizationId','95000000-0000-4000-8000-000000000001','partnershipId','96000000-0000-4000-8000-000000000001','frequency','WEEKLY','nextDue',to_char(now() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'template',jsonb_build_object('kind','ITEM','title','Synthetic books','description','Synthetic fresh draft','category','BOOKS','unit','UNIT','condition','GOOD')))->>'id',true);
select throws_ok($$select public.orpon_coordination('recurrenceAction',jsonb_build_object('id',current_setting('orpon_test.recurrence'),'action','RESUME','reason','Own proposal'))$$,'P0001','FORBIDDEN','Proposer cannot activate partnership recurrence alone');
select set_config('request.jwt.claims','{"role":"authenticated","sub":"94000000-0000-4000-8000-000000000002"}',true);
select is(public.orpon_coordination('recurrenceAction',jsonb_build_object('id',current_setting('orpon_test.recurrence'),'action','RESUME','reason','Independent partner consent'))->'recurrence'->>'state','ACTIVE','Other organization activates recurrence');
select is(public.orpon_coordination('recurrenceAction',jsonb_build_object('id',current_setting('orpon_test.recurrence'),'action','PAUSE','reason','Partner pauses'))->'recurrence'->>'state','PAUSED','Either partner may pause');
select is(public.orpon_coordination('recurrenceAction',jsonb_build_object('id',current_setting('orpon_test.recurrence'),'action','RESUME','reason','Request renewed consent'))->'recurrence'->>'state','PROPOSED','Resume requires renewed consent');
select set_config('request.jwt.claims','{"role":"authenticated","sub":"94000000-0000-4000-8000-000000000003"}',true);
select throws_ok($$select public.orpon_coordination('recurrenceAction',jsonb_build_object('id',current_setting('orpon_test.recurrence'),'action','RESUME','reason','Unrelated actor'))$$,'P0001','NOT_FOUND','Unrelated recurrence action denied');
reset role;
insert into public.listings(id,donor_user_id,kind,title,description,category,unit,quantity,status,area,latitude,longitude,pickup_point_id,pickup_start,pickup_end,cutoff,condition)
select ('97000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'94000000-0000-4000-8000-000000000001','ITEM','Synthetic fairness books','Demo','BOOKS','UNIT',2,'PUBLISHED','Demo North',23.81,90.41,'60000000-0000-4000-8000-000000000001',now()-interval '1 minute',now()+interval '2 hours',now()+interval '2 hours','GOOD' from generate_series(1,21) n;
insert into public.claims(listing_id,requester_user_id,requested_quantity,method)
select id,'94000000-0000-4000-8000-000000000003',1,'SELF_PICKUP' from public.listings where id::text like '97000000-%' order by id limit 20;
select throws_ok($$insert into public.claims(listing_id,requester_user_id,requested_quantity,method) values('97000000-0000-4000-8000-000000000021','94000000-0000-4000-8000-000000000003',1,'SELF_PICKUP')$$,'P0001','RATE_LIMITED','Twenty active claims cap enforced at database boundary');
update public.claims set state='PICKED_UP',quantity=1,picked_up_at=now() where listing_id='97000000-0000-4000-8000-000000000001';
select set_config('orpon_test.custody',(select id::text from public.claims where listing_id='97000000-0000-4000-8000-000000000001'),true);
set local role authenticated;
select set_config('request.jwt.claims','{"role":"authenticated","sub":"94000000-0000-4000-8000-000000000001"}',true);
select throws_ok($$select public.orpon_coordination('claimAlternatives',jsonb_build_object('id',current_setting('orpon_test.custody')))$$,'P0001','INELIGIBLE','Picked-up stock has no backup candidates');
select throws_ok($$select public.orpon_coordination('reassignClaim',jsonb_build_object('id',current_setting('orpon_test.custody'),'action','REASSIGN','candidateClaimId',current_setting('orpon_test.custody'),'reason','Unsafe attempt'))$$,'P0001','INELIGIBLE','Picked-up stock cannot be reassigned into inventory');
reset role;
select is((select state from public.claims where id=current_setting('orpon_test.custody')::uuid),'PICKED_UP','Failed reassignment preserves custody');
select * from finish();
rollback;
