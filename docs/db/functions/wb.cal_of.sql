-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.cal_of(d date)
 RETURNS date
 LANGUAGE sql
 STABLE
AS $function$
  select wb.game_date(wb.game_day_n(d))
$function$;
