begin;
select plan(12);
insert into auth.users(id,email,raw_user_meta_data) select ('fa100000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'campaign-discovery-'||n||'@demo.orpon.test','{}' from generate_series(1,2) n;
insert into public.organizations(id,created_by,name,type,description,area,verification_state) values
 ('fa200000-0000-4000-8000-000000000001','fa100000-0000-4000-8000-000000000001','Synthetic North group','NGO','Fictional group','QA North','APPROVED'),
 ('fa200000-0000-4000-8000-000000000002','fa100000-0000-4000-8000-000000000002','Synthetic South group','NGO','Fictional group','QA South','APPROVED');
insert into public.organization_memberships(organization_id,user_id,role,state) values
 ('fa200000-0000-4000-8000-000000000001','fa100000-0000-4000-8000-000000000001','OWNER','ACTIVE'),
 ('fa200000-0000-4000-8000-000000000002','fa100000-0000-4000-8000-000000000002','OWNER','ACTIVE');
insert into public.campaigns(id,organizer_org_id,created_by,title,objective,deadline,status) values
 ('fa300000-0000-4000-8000-000000000001','fa200000-0000-4000-8000-000000000001','fa100000-0000-4000-8000-000000000001','Synthetic North books','Fictional resources',now()+interval '1 day','ACTIVE'),
 ('fa300000-0000-4000-8000-000000000002','fa200000-0000-4000-8000-000000000002','fa100000-0000-4000-8000-000000000002','Synthetic South books','Fictional resources',now()+interval '1 day','ACTIVE'),
 ('fa300000-0000-4000-8000-000000000003','fa200000-0000-4000-8000-000000000002','fa100000-0000-4000-8000-000000000002','Synthetic South draft','Fictional resources',now()+interval '1 day','DRAFT'),
 ('fa300000-0000-4000-8000-000000000004','fa200000-0000-4000-8000-000000000002','fa100000-0000-4000-8000-000000000002','Synthetic South clothes','Fictional resources',now()+interval '1 day','CLOSED');
insert into public.campaign_targets(campaign_id,category,unit,quantity) select id,case when id='fa300000-0000-4000-8000-000000000004' then 'CLOTHING' else 'BOOKS' end,'UNIT',4 from public.campaigns where id::text like 'fa300000-%';
set local role anon;
select set_config('request.jwt.claims','{"role":"anon"}',true);
select is(public.orpon_partnerships('listCampaigns','{"area":"qa south","limit":1}')->'data'->0->>'id','fa300000-0000-4000-8000-000000000002','Area filter is case-insensitive and runs before page selection');
select is(public.orpon_partnerships('listCampaigns','{"area":"QA South","limit":1}')->'meta'->>'nextCursor','fa300000-0000-4000-8000-000000000002','Filtered cursor refers to the last returned result');
select is(public.orpon_partnerships('listCampaigns','{"area":"QA South","limit":1,"cursor":"fa300000-0000-4000-8000-000000000002"}')->'data'->0->>'id','fa300000-0000-4000-8000-000000000004','Next filtered page excludes the private draft');
select is(jsonb_array_length(public.orpon_partnerships('listCampaigns','{"area":"QA South","category":"BOOKS"}')->'data'),1,'Category and area combine before pagination');
select is(jsonb_array_length(public.orpon_partnerships('listCampaigns','{"area":"QA South","search":"North"}')->'data'),0,'Search combines with the organizer area');
select throws_ok($$select public.orpon_completion('myCampaigns','{"area":"QA South"}')$$,'P0001','UNAUTHENTICATED','Area query does not expose private workspace to guests');
select throws_ok($$select public.orpon_partnerships('listCampaigns','{"area":null}')$$,'P0001','VALIDATION_ERROR','Direct RPC rejects null area');
set local role authenticated;
select set_config('request.jwt.claims','{"role":"authenticated","sub":"fa100000-0000-4000-8000-000000000001"}',true);
select is(jsonb_array_length(public.orpon_completion('myCampaigns','{"area":"QA South"}')->'data'),0,'Unrelated member cannot discover private South campaigns');
select throws_ok($$select public.orpon_completion('myCampaigns','{"area":"QA South","organizationId":"fa200000-0000-4000-8000-000000000002"}')$$,'P0001','NOT_FOUND','Explicit organization filter still requires membership');
select set_config('request.jwt.claims','{"role":"authenticated","sub":"fa100000-0000-4000-8000-000000000002"}',true);
select is(jsonb_array_length(public.orpon_completion('myCampaigns','{"area":"QA South"}')->'data'),3,'Owner discovers their own draft along with published campaigns');
reset role;
insert into public.campaign_participants(campaign_id,organization_id,state) values('fa300000-0000-4000-8000-000000000003','fa200000-0000-4000-8000-000000000001','INVITED');
set local role authenticated;
select set_config('request.jwt.claims','{"role":"authenticated","sub":"fa100000-0000-4000-8000-000000000001"}',true);
select is(public.orpon_completion('myCampaigns','{"area":"QA South"}')->'data'->0->>'id','fa300000-0000-4000-8000-000000000003','Authorized invited member can discover the matching private draft');
reset role;
update public.organizations set verification_state='SUSPENDED' where id='fa200000-0000-4000-8000-000000000002';
set local role anon;
select set_config('request.jwt.claims','{"role":"anon"}',true);
select is(jsonb_array_length(public.orpon_partnerships('listCampaigns','{"area":"QA South"}')->'data'),0,'Unapproved organizing partner remains excluded from public discovery');
reset role;
select * from finish();
rollback;
