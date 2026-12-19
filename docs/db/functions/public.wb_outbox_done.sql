-- callable by: service_role
CREATE OR REPLACE FUNCTION public.wb_outbox_done(id bigint, err text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if err is null then
    update wb.outbox o set sent_at = now(), error = null where o.id = wb_outbox_done.id;
  else
    update wb.outbox o set error = left(err, 500), claimed_at = null where o.id = wb_outbox_done.id;
  end if;
end $function$;
