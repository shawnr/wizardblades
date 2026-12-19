-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.hits(who text, act text, win interval)
 RETURNS integer
 LANGUAGE sql
 STABLE
AS $function$
  select coalesce(sum(l.n), 0)::int from wb.limits l
  where l.action = act and l.who = hits.who and l.slot >= wb.limit_slot(win, now() - win)
$function$;
