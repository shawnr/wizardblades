-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.tea_active(wid uuid, at timestamp with time zone)
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$
  select exists (select 1 from wb.visits v where v.wizard_id = wid
                   and v.day between wb.pacific_day(at) - (wb.cfg('econ')#>>'{teacups,away_days}')::int and wb.pacific_day(at))
$function$;
