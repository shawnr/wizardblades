-- The crow post, run by the database itself. GitHub's scheduler is best-effort and
-- skipped most of its 15-minute runs, so Supabase's own scheduler (pg_cron) pokes the
-- send-mail Edge Function every 15 minutes through pg_net. It calls both projects:
-- the function takes a lease on each letter, so a second poke only finds nothing to do,
-- and the poke also keeps a quiet project from pausing. The GitHub workflow stays as a backup.
-- Undo with: select cron.unschedule('crow-post');
do $$
begin
  if not exists (select 1 from pg_available_extensions where name = 'pg_cron')
     or not exists (select 1 from pg_available_extensions where name = 'pg_net') then
    raise notice 'pg_cron or pg_net is not available here (a local test database); skipping the crow post schedule';
    return;
  end if;
  create extension if not exists pg_cron with schema pg_catalog;
  create extension if not exists pg_net with schema extensions;
  perform cron.unschedule(jobid) from cron.job where jobname = 'crow-post';
  perform cron.schedule('crow-post', '*/15 * * * *', $job$
    select net.http_post(url := 'https://' || ref || '.supabase.co/functions/v1/send-mail', body := '{}'::jsonb, timeout_milliseconds := 30000)
    from unnest(array['tudldkwrrhnklzqufbwk', 'lqfvgakbditnnemczdnn']) ref
  $job$);
end $$;
