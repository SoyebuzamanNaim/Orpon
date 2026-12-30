-- A schema-scoped revoke cannot remove PostgreSQL's global PUBLIC execute default.
-- Future postgres-owned functions require explicit grants in every schema.
alter default privileges for role postgres
  revoke execute on functions from public, anon, authenticated;
