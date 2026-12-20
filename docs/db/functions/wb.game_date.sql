-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.game_date(n integer)
 RETURNS date
 LANGUAGE sql
 STABLE
AS $function$
  select case when n >= 1 then make_date(coalesce((wb.cfg('clock')->>'year')::int, 1), 1, 1) + (n - 1) end
$function$;
