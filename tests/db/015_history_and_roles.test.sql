begin;
select plan(10);
insert into auth.users(id,email,raw_user_meta_data) select ('c7000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'all-roles-'||n||'@demo.orpon.test','{}'::jsonb from generate_series(1,10) n;
select set_config('request.jwt.claims','{"role":"service_role"}',true);
select set_config('orpon_test.all_roles',jsonb_object_agg(k,('c7000000-0000-4000-8000-'||lpad(n::text,12,'0'))::text)::text,true)
from unnest(array['businessA','businessB','ngo','donor','receiver','volunteer','admin','sponsor','community','handler']) with ordinality a(k,n);
select is((public.orpon_seed_demo(current_setting('orpon_test.all_roles')::jsonb)->>'accounts')::integer,10,'All applicable synthetic personas seed');
select lives_ok($$select public.orpon_seed_demo(current_setting('orpon_test.all_roles')::jsonb)$$,'Expanded seed remains idempotent');
select is((select count(*)::integer from public.organizations where created_by::text like 'c7000000-%'),5,'Expanded seed has distinct business, NGO, sponsor and community organizations');
select ok((select food_review and synthetic from public.reviewer_permissions where user_id='c7000000-0000-4000-8000-000000000010'),'Only the explicitly seeded synthetic handler receives training permission');
insert into public.listings(id,donor_user_id,kind,title,description,category,unit,quantity,status,area,latitude,longitude,pickup_point_id,pickup_start,pickup_end,cutoff,condition)
 values('c8000000-0000-4000-8000-000000000001','c7000000-0000-4000-8000-000000000004','ITEM','Synthetic history books','Fictional only','BOOKS','UNIT',1,'PUBLISHED','Demo North',23.81,90.41,'60000000-0000-4000-8000-000000000001',now()-interval '1 minute',now()+interval '2 hours',now()+interval '2 hours','GOOD');
insert into public.claims(id,listing_id,requester_user_id,requested_quantity,method) values
 ('c9000000-0000-4000-8000-000000000001','c8000000-0000-4000-8000-000000000001','c7000000-0000-4000-8000-000000000005',1,'SELF_PICKUP');
insert into public.audit_events(actor_id,event,entity_id,reason) values ('c7000000-0000-4000-8000-000000000005','SYNTHETIC_HISTORY','c9000000-0000-4000-8000-000000000001','Synthetic authorized history');
set local role authenticated;
select set_config('request.jwt.claims','{"role":"authenticated","sub":"c7000000-0000-4000-8000-000000000005"}',true);
select is(public.orpon_completion('entityHistory','{"entityType":"CLAIM","entityId":"c9000000-0000-4000-8000-000000000001"}')->'data'->0->>'event','SYNTHETIC_HISTORY','Requester reads claim history without a task');
select ok(not (public.orpon_completion('entityHistory','{"entityType":"CLAIM","entityId":"c9000000-0000-4000-8000-000000000001"}')->'data'->0 ? 'actorUserId'),'Participant history omits identity references');
select throws_ok($$select public.orpon_completion('auditEvents')$$,'P0001','FORBIDDEN','Participant cannot open global audit');
select set_config('request.jwt.claims','{"role":"authenticated","sub":"c7000000-0000-4000-8000-000000000006"}',true);
select throws_ok($$select public.orpon_completion('entityHistory','{"entityType":"CLAIM","entityId":"c9000000-0000-4000-8000-000000000001"}')$$,'P0001','NOT_FOUND','A null task assignee never grants history to an unrelated actor');
select set_config('request.jwt.claims','{"role":"authenticated","sub":"c7000000-0000-4000-8000-000000000007"}',true);
select is(public.orpon_completion('auditEvents','{"entityId":"c9000000-0000-4000-8000-000000000001"}')->'data'->0->>'actorUserId','c7000000-0000-4000-8000-000000000005','Administrator sees the recorded audit actor');
select throws_ok($$select public.orpon_seed_demo(current_setting('orpon_test.all_roles')::jsonb)$$,'42501',null,'Even an administrator cannot run maintenance seeding');
reset role;
select * from finish();
rollback;
