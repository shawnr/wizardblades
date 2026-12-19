-- callable by: service_role
CREATE OR REPLACE FUNCTION public.wb_outbox_take(n integer DEFAULT 20)
 RETURNS SETOF wb.outbox
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare room int;
begin
  perform wb.build_digests();
  select 95 - count(*) into room from wb.outbox o where o.sent_at > now() - interval '1 day';
  return query
    update wb.outbox o set claimed_at = now(), attempts = o.attempts + 1
    where o.id in (
      select q.id from wb.outbox q
      where q.sent_at is null and q.attempts < 5
        and (q.claimed_at is null or q.claimed_at < now() - interval '10 minutes')
      order by (q.kind = 'lost') desc, q.id   -- a wizard locked out of their tower goes first
      limit greatest(0, least(n, room))
      for update skip locked)
    returning o.*;
end $function$;
