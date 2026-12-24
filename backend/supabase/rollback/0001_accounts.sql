-- Undoes 0001_accounts.sql, after the later ones. Deletes all study kept in accounts. The sign-in accounts themselves stay in Supabase Auth.
begin;
do $$ declare f text; begin for f in select oid::regprocedure::text from pg_proc where pronamespace = 'public'::regnamespace and proname like 'dq\_%' loop execute 'drop function ' || f || ' cascade'; end loop; end $$;
drop schema if exists dq cascade;
commit;
