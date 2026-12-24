-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.season_of(d date)
 RETURNS text
 LANGUAGE sql
 STABLE
AS $function$
  select (array['winter', 'spring', 'summer', 'autumn'])[1 + (extract(month from wb.cal_of(d))::int % 12) / 3]
$function$;
