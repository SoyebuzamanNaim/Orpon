# Supabase

This directory holds the local configuration for your Supabase project, along with the migrations, functions, and seed data you add over time. Commit it to version control, but leave out local CLI state such as `.temp/` and any file with secrets, like `functions/.env`.

Run `supabase --help` to see what the CLI can do, or read the [local development guide](https://supabase.com/docs/guides/local-development).

P0 migrations revoke automatic application access. The forward migration
`20261230204500_function_default_privileges.sql` removes the global execute
default for future `postgres`-owned functions: a schema-scoped revoke cannot
remove a global grant, as described in [PostgreSQL's default privilege rules](https://www.postgresql.org/docs/17/sql-alterdefaultprivileges.html).
Each application RPC needs an explicit reviewed execute grant. Existing
migrations remain unchanged; existing provider functions are unaffected.

`npm run test:db` checks new-table/function access and explicit RPC grants
against the disposable local stack. It requires Docker and a running stack;
unit tests alone do not verify database permissions.

[Supabase](https://supabase.com) is an open source Postgres development platform.
