-- NOTE: change to your own passwords for production environments
\set pgpass `echo "$POSTGRES_PASSWORD"`

ALTER USER authenticator WITH PASSWORD :'pgpass';
ALTER USER pgbouncer WITH PASSWORD :'pgpass';
ALTER USER supabase_auth_admin WITH PASSWORD :'pgpass';
-- Some PostgreSQL images create the optional Functions role in a later phase.
-- Never abort database initialization when that unused role is absent.
SELECT format('ALTER USER %I WITH PASSWORD %L', rolname, :'pgpass')
FROM pg_roles WHERE rolname = 'supabase_functions_admin' \gexec
ALTER USER supabase_storage_admin WITH PASSWORD :'pgpass';
