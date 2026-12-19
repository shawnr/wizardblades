-- callable by: service_role
CREATE OR REPLACE FUNCTION public.wb_outbox_stats()
 RETURNS json
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select json_build_object(
    'waiting', count(*) filter (where sent_at is null and attempts < 5),
    'failed', count(*) filter (where sent_at is null and attempts >= 5),
    'sent_24h', count(*) filter (where sent_at > now() - interval '1 day'))
  from wb.outbox
$function$;
