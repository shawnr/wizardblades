-- The crow post office: lets the send-mail Edge Function take queued emails
-- and mark them sent. Only the service role (used inside the function) may call these.

alter table wb.outbox add column attempts int not null default 0;
alter table wb.outbox add column claimed_at timestamptz;

-- Take up to n unsent emails. Each one is leased for 10 minutes, so two runs
-- at once never grab the same row. Stays under Resend's free 100/day cap.
create function public.wb_outbox_take(n int default 20) returns setof wb.outbox
language plpgsql security definer set search_path = '' as $$
declare room int;
begin
  select 95 - count(*) into room from wb.outbox o where o.sent_at > now() - interval '1 day';
  return query
    update wb.outbox o set claimed_at = now(), attempts = o.attempts + 1
    where o.id in (
      select q.id from wb.outbox q
      where q.sent_at is null and q.attempts < 5
        and (q.claimed_at is null or q.claimed_at < now() - interval '10 minutes')
      order by q.id
      limit greatest(0, least(n, room))
      for update skip locked)
    returning o.*;
end $$;

-- Mark one email done: err null means sent, otherwise record the error and
-- release the lease so a later run retries it (up to 5 tries).
create function public.wb_outbox_done(id bigint, err text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if err is null then
    update wb.outbox o set sent_at = now(), error = null where o.id = wb_outbox_done.id;
  else
    update wb.outbox o set error = left(err, 500), claimed_at = null where o.id = wb_outbox_done.id;
  end if;
end $$;

-- how full the queue is, for the cron log
create function public.wb_outbox_stats() returns json
language sql security definer set search_path = '' as $$
  select json_build_object(
    'waiting', count(*) filter (where sent_at is null and attempts < 5),
    'failed', count(*) filter (where sent_at is null and attempts >= 5),
    'sent_24h', count(*) filter (where sent_at > now() - interval '1 day'))
  from wb.outbox
$$;

revoke all on function public.wb_outbox_take(int), public.wb_outbox_done(bigint, text), public.wb_outbox_stats()
  from public, anon, authenticated;
grant execute on function public.wb_outbox_take(int), public.wb_outbox_done(bigint, text), public.wb_outbox_stats()
  to service_role;
