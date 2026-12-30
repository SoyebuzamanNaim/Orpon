begin;
select plan(7);
insert into auth.users(id,email,raw_user_meta_data)
select ('50000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,
  'seed-'||n||'@demo.orpon.test','{}'::jsonb from generate_series(1,14) n;
select set_config('request.jwt.claims','{"role":"service_role"}',true);
select set_config('orpon_test.seed_a',jsonb_object_agg(k,('50000000-0000-4000-8000-'||lpad(n::text,12,'0'))::text)::text,true)
from unnest(array['businessA','businessB','ngo','donor','receiver','volunteer','admin']) with ordinality a(k,n);
select set_config('orpon_test.seed_b',jsonb_object_agg(k,('50000000-0000-4000-8000-'||lpad((n+7)::text,12,'0'))::text)::text,true)
from unnest(array['businessA','businessB','ngo','donor','receiver','volunteer','admin']) with ordinality a(k,n);
select lives_ok($$select public.orpon_seed_demo(current_setting('orpon_test.seed_a')::jsonb)$$,'First namespace seeds');
select lives_ok($$select public.orpon_seed_demo(current_setting('orpon_test.seed_b')::jsonb)$$,'Second namespace seeds without collision');
select is((select count(*)::integer from public.organizations where created_by::text like '50000000-%'),6,'Namespaces have distinct organizations');
select lives_ok($$select public.orpon_seed_demo(current_setting('orpon_test.seed_a')::jsonb)$$,'Repeat seed is idempotent');
select is((select count(*)::integer from public.organizations where created_by::text like '50000000-%'),6,'Repeat creates no organization duplicates');
select is((select count(*)::integer from public.organization_memberships where user_id::text like '50000000-%' and role='OWNER'),6,'Ownership remains isolated');
select set_config('request.jwt.claims','{"role":"authenticated","sub":"50000000-0000-4000-8000-000000000001"}',true);
select throws_ok($$select public.orpon_seed_demo(current_setting('orpon_test.seed_b')::jsonb)$$,'P0001','FORBIDDEN','Ordinary actor cannot run maintenance');
select * from finish();
rollback;
