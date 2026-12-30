begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(11);

select has_schema('orpon_private', 'Private application schema exists');
select ok(not has_schema_privilege('anon', 'orpon_private', 'USAGE'), 'Anonymous cannot use private schema');
select ok(not has_schema_privilege('authenticated', 'orpon_private', 'USAGE'), 'Authenticated cannot use private schema');
select ok(not has_schema_privilege('anon', 'public', 'CREATE'), 'Anonymous cannot create public objects');
select ok(not has_schema_privilege('authenticated', 'public', 'CREATE'), 'Authenticated cannot create public objects');

-- Exercise default grants on newly created objects rather than just reading migration text.
create table public.orpon_privilege_probe (id integer);
create function public.orpon_privilege_probe_fn() returns integer language sql as 'select 1';
select ok(not has_table_privilege('anon', 'public.orpon_privilege_probe', 'SELECT'), 'New tables are private to anonymous users');
select ok(not has_table_privilege('authenticated', 'public.orpon_privilege_probe', 'INSERT'), 'New table writes require explicit grants');
select ok(not has_function_privilege('authenticated', 'public.orpon_privilege_probe_fn()', 'EXECUTE'), 'New functions require explicit execute grants');
select ok(not has_function_privilege('anon', 'public.orpon_privilege_probe_fn()', 'EXECUTE'), 'New functions are private to anonymous users');

grant execute on function public.orpon_privilege_probe_fn() to authenticated;
select ok(has_function_privilege('authenticated', 'public.orpon_privilege_probe_fn()', 'EXECUTE'), 'Explicit authenticated execute grants work');
select ok(not has_function_privilege('anon', 'public.orpon_privilege_probe_fn()', 'EXECUTE'), 'Authenticated execute grants do not grant anonymous access');

select * from finish();
rollback;
