-- Used by `spedwood.sh restore` before loading a backup: empties every data table of the application (public),
-- of the accounts (auth) and of the file catalogue (storage). Migration history tables stay untouched.
do $$
declare r record;
begin
  for r in select schemaname, tablename from pg_tables
           where schemaname in ('public', 'auth', 'storage')
             and (schemaname, tablename) not in (('auth', 'schema_migrations'), ('storage', 'migrations'))
  loop
    execute format('truncate table %I.%I cascade', r.schemaname, r.tablename);
  end loop;
end $$;
