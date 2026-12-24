-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.chat_sweep()
 RETURNS void
 LANGUAGE sql
AS $function$
  delete from wb.siege_chat c using wb.bigbads b where b.id = c.bigbad_id
    and now() >= b.arrives_at + make_interval(secs => wb.wave_start((wb.cfg('econ')->>'siege_waves')::int + 1) + 60 * (wb.cfg('econ')->>'chat_after_minutes')::int)
$function$;
