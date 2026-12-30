-- P0 foundation only; domain tables, RLS policies, and synthetic identities arrive in P1.
create schema if not exists orpon_private;
revoke all on schema orpon_private from public, anon, authenticated;
revoke create on schema public from public, anon, authenticated;

-- Every subsequent API table/RPC requires explicit grants and RLS review.
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke execute on functions from public, anon, authenticated;
