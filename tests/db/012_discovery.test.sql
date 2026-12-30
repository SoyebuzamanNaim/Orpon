begin;
select plan(15);
insert into auth.users(id,email,raw_user_meta_data) select ('b2000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'discovery-'||n||'@demo.orpon.test','{}'::jsonb from generate_series(1,3) n;
insert into public.role_grants(user_id,role,state) values ('b2000000-0000-4000-8000-000000000003','ADMIN','APPROVED');
insert into public.organizations(id,created_by,name,type,description,area,verification_state) values
 ('b3000000-0000-4000-8000-000000000001','b2000000-0000-4000-8000-000000000001','Synthetic discovery business','BUSINESS','Demo','Demo North','APPROVED'),
 ('b3000000-0000-4000-8000-000000000002','b2000000-0000-4000-8000-000000000002','Synthetic discovery NGO','NGO','Demo','Demo North','APPROVED');
insert into public.organization_memberships(organization_id,user_id,role,state) select id,created_by,'OWNER','ACTIVE' from public.organizations where id::text like 'b3000000-%';
insert into public.campaigns(id,organizer_org_id,created_by,title,objective,deadline,status) values
 ('b4000000-0000-4000-8000-000000000001','b3000000-0000-4000-8000-000000000001','b2000000-0000-4000-8000-000000000001','Synthetic campaign','Fictional shared resources',now()+interval '1 day','DRAFT');
insert into public.campaign_participants(campaign_id,organization_id,state) values
 ('b4000000-0000-4000-8000-000000000001','b3000000-0000-4000-8000-000000000001','JOINED'),
 ('b4000000-0000-4000-8000-000000000001','b3000000-0000-4000-8000-000000000002','INVITED');
insert into public.conversations(id,context_type,context_id) values ('b5000000-0000-4000-8000-000000000001','CAMPAIGN','b4000000-0000-4000-8000-000000000001');
insert into public.messages(conversation_id,sender_user_id,body) values ('b5000000-0000-4000-8000-000000000001','b2000000-0000-4000-8000-000000000001','Synthetic reported text');
insert into public.conversation_reports(id,conversation_id,reporter_id,reason) values ('b6000000-0000-4000-8000-000000000001','b5000000-0000-4000-8000-000000000001','b2000000-0000-4000-8000-000000000001','Review synthetic concern');
set local role authenticated;
select set_config('request.jwt.claims','{"role":"authenticated","sub":"b2000000-0000-4000-8000-000000000001"}',true);
select is(public.orpon_completion('getProfile')->>'userId','b2000000-0000-4000-8000-000000000001','Profile read is current actor only');
select is(public.orpon_completion('myCampaigns')->'data'->0->>'status','DRAFT','Owner can discover private campaign drafts');
select throws_ok($$select public.orpon_completion('conversationReports')$$,'P0001','FORBIDDEN','Reporters cannot open administrator report queue');
select throws_ok($$select public.orpon_completion('foodReviewQueue')$$,'P0001','FORBIDDEN','Unqualified account cannot open batch review queue');
select set_config('request.jwt.claims','{"role":"authenticated","sub":"b2000000-0000-4000-8000-000000000003"}',true);
select is(jsonb_array_length(public.orpon_completion('myCampaigns')->'data'),0,'Administrator has no unrelated private campaign discovery');
select throws_ok($$select public.orpon_completion('foodReviewQueue')$$,'P0001','FORBIDDEN','Administrator status does not confer qualified food review');
select is(public.orpon_completion('conversationReports')->'data'->0->>'state','OPEN','Administrator can review reported conversations');
select is(public.orpon_completion('reportedMessages','{"id":"b6000000-0000-4000-8000-000000000001"}')->'data'->0->>'body','Synthetic reported text','Messages are read only through a real report');
select throws_ok($$select public.orpon_completion('reportedMessages','{"id":"b6000000-0000-4000-8000-000000000099"}')$$,'P0001','NOT_FOUND','An arbitrary conversation ID is not a report');
select is(public.orpon_completion('decideConversationReport','{"id":"b6000000-0000-4000-8000-000000000001","action":"CLOSE","reason":"Synthetic review complete"}','completion-decision')->>'state','CLOSED','Moderation decision persists');
select lives_ok($$select public.orpon_completion('decideConversationReport','{"id":"b6000000-0000-4000-8000-000000000001","action":"CLOSE","reason":"Synthetic review complete"}','completion-decision')$$,'Moderation retry is safe');
reset role;
select is((select count(*)::integer from public.audit_events where event='REPORTED_MESSAGES_VIEWED' and entity_id='b6000000-0000-4000-8000-000000000001'),1,'Private moderation access is audited');
update public.campaigns set status='ACTIVE' where id='b4000000-0000-4000-8000-000000000001';
set local role anon;
select set_config('request.jwt.claims','{"role":"anon"}',true);
select is(jsonb_array_length(public.orpon_completion('campaignParticipants','{"id":"b4000000-0000-4000-8000-000000000001"}')->'data'),1,'Public roster hides unaccepted invitations');
select is((public.orpon_completion('organizationReliability','{"id":"b3000000-0000-4000-8000-000000000001"}')->>'confirmed')::integer,0,'New partner history is zero, not a fabricated score');
select throws_ok($$select public.orpon_completion('getProfile')$$,'P0001','UNAUTHENTICATED','Profile never becomes a public read');
reset role;
select * from finish();
rollback;
