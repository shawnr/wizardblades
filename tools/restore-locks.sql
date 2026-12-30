-- Run this right after restoring a backup (docs/backups.md), before the site points at that database.
-- A restore can leave functions meant only for the server open to anyone holding the site's public key.
-- Safe to run more than once, and on backups from before some of these functions existed.
-- tests/api/backup.spec.js fails when a server-only function is missing from the list.
begin;
do $$ declare f regprocedure; begin
  for f in select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname in
             ('wb_outbox_take', 'wb_outbox_done', 'wb_outbox_stats', 'wb_tome_claim', 'wb_tome_release', 'wb_tome_save') loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
-- everything in wb is private
revoke all on schema wb from public, anon, authenticated;
revoke all on all tables in schema wb from public, anon, authenticated;
revoke all on all functions in schema wb from public, anon, authenticated;
commit;
