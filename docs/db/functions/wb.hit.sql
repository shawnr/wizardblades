-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.hit(who text, act text, win interval)
 RETURNS void
 LANGUAGE sql
AS $function$
  insert into wb.limits (who, action, slot, n) values (hit.who, act, wb.limit_slot(win), 1)
  on conflict (action, who, slot) do update set n = wb.limits.n + 1
$function$;
