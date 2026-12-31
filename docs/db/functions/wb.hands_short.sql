-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.hands_short(b wb.bigbads, n integer)
 RETURNS integer
 LANGUAGE sql
 STABLE
AS $function$
  select case when need > 0 then greatest(0, need - (select count(*) from wb.hands_in(b, n))::int) else 0 end
  from (select coalesce(b.hands[n - (wb.cfg('econ')->>'herald_waves')::int], 0) as need) x
$function$;
