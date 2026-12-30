begin;
select plan(16);
insert into auth.users(id,email,raw_user_meta_data)
select ('80000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'partner-'||n||'@demo.orpon.test','{}'::jsonb from generate_series(1,3) n;
insert into public.organizations(id,created_by,name,type,description,area,verification_state) values
 ('81000000-0000-4000-8000-000000000001','80000000-0000-4000-8000-000000000001','Synthetic Business','BUSINESS','Demo','Demo North','APPROVED'),
 ('81000000-0000-4000-8000-000000000002','80000000-0000-4000-8000-000000000002','Synthetic NGO','NGO','Demo','Demo North','APPROVED');
insert into public.organization_memberships(organization_id,user_id,role,state) select id,created_by,'OWNER','ACTIVE' from public.organizations where id::text like '81000000-%';
set local role authenticated;
select set_config('request.jwt.claims','{"role":"authenticated","sub":"80000000-0000-4000-8000-000000000001"}',true);
select set_config('orpon_test.partner_payload','{"requesterOrgId":"81000000-0000-4000-8000-000000000001","recipientOrgId":"81000000-0000-4000-8000-000000000002","purpose":"Synthetic book rescue","responsibilities":"Business donates; NGO receives"}',true);
select set_config('orpon_test.partner',(public.orpon_partnerships('createPartnership',current_setting('orpon_test.partner_payload')::jsonb,'partner-create-1')->>'id'),true);
select is(public.orpon_partnerships('createPartnership',current_setting('orpon_test.partner_payload')::jsonb,'partner-create-1')->>'id',current_setting('orpon_test.partner'),'Partnership retry is idempotent');
select throws_ok($$select public.orpon_partnerships('createPartnership',current_setting('orpon_test.partner_payload')::jsonb)$$,'23505',null,'Duplicate active relation denied');
select throws_ok($$select public.orpon_partnerships('partnershipAction',jsonb_build_object('id',current_setting('orpon_test.partner'),'action','ACCEPT','reason','Own request'))$$,'P0001','FORBIDDEN','Requester cannot accept own request');
select set_config('request.jwt.claims','{"role":"authenticated","sub":"80000000-0000-4000-8000-000000000003"}',true);
select throws_ok($$select public.orpon_partnerships('getPartnership',jsonb_build_object('id',current_setting('orpon_test.partner')))$$,'P0001','NOT_FOUND','Unrelated actor cannot read agreement');
select set_config('request.jwt.claims','{"role":"authenticated","sub":"80000000-0000-4000-8000-000000000002"}',true);
select lives_ok($$select public.orpon_partnerships('partnershipAction',jsonb_build_object('id',current_setting('orpon_test.partner'),'action','ACCEPT','reason','Separate NGO consent'))$$,'Recipient separately accepts');
select is((public.orpon_partnerships('impact')->>'activePartnerships')::integer,1,'Accepted partnership counted');
select lives_ok($$select public.orpon_partnerships('partnershipAction',jsonb_build_object('id',current_setting('orpon_test.partner'),'action','PAUSE','reason','Synthetic pause'))$$,'Participant can pause');
select lives_ok($$select public.orpon_partnerships('partnershipAction',jsonb_build_object('id',current_setting('orpon_test.partner'),'action','RESUME','reason','First resume consent'))$$,'First resume records consent');
select is(public.orpon_partnerships('getPartnership',jsonb_build_object('id',current_setting('orpon_test.partner')))->>'state','PAUSED','One party cannot resume alone');
select set_config('request.jwt.claims','{"role":"authenticated","sub":"80000000-0000-4000-8000-000000000001"}',true);
select is(public.orpon_partnerships('partnershipAction',jsonb_build_object('id',current_setting('orpon_test.partner'),'action','RESUME','reason','Second resume consent'))->>'state','ACCEPTED','Both organizations resume');
select set_config('request.jwt.claims','{"role":"authenticated","sub":"80000000-0000-4000-8000-000000000002"}',true);
select set_config('orpon_test.campaign',(public.orpon_partnerships('createCampaign',jsonb_build_object('organizerOrgId','81000000-0000-4000-8000-000000000002','title','Synthetic books campaign','objective','Synthetic shared outcome','deadline',to_char((now()+interval '1 day') at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'targets',jsonb_build_array(jsonb_build_object('category','BOOKS','unit','UNIT','quantity',2))))->>'id'),true);
select lives_ok($$select public.orpon_partnerships('campaignAction',jsonb_build_object('id',current_setting('orpon_test.campaign'),'action','PUBLISH','reason','Synthetic publication'))$$,'Campaign publishes');
select set_config('orpon_test.target',public.orpon_partnerships('getCampaign',jsonb_build_object('id',current_setting('orpon_test.campaign')))->'targets'->0->>'id',true);
select set_config('request.jwt.claims','{"role":"authenticated","sub":"80000000-0000-4000-8000-000000000001"}',true);
select lives_ok($$select public.orpon_partnerships('createContribution',jsonb_build_object('id',current_setting('orpon_test.campaign'),'targetId',current_setting('orpon_test.target'),'quantity',2,'unit','UNIT'))$$,'Individual pledge records');
select is((public.orpon_partnerships('getCampaign',jsonb_build_object('id',current_setting('orpon_test.campaign')))->'targets'->0->>'confirmed')::numeric,0::numeric,'Pledge does not increment confirmed');
select is((public.orpon_partnerships('impact')->>'confirmedEvents')::integer,0,'Pledge creates no impact event');
select throws_ok($$select public.orpon_partnerships('myImpact','{"organizationId":"81000000-0000-4000-8000-000000000002"}')$$,'P0001','NOT_FOUND','Private organization impact access denied');
select throws_ok($$select * from public.contributions$$,'42501',null,'Direct contribution writes/reads unavailable');
select * from finish();
rollback;
