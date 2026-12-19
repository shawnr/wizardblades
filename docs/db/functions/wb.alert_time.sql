-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.alert_time(at timestamp with time zone)
 RETURNS text
 LANGUAGE sql
 STABLE
AS $function$
  select to_char(l, 'FMDay "the" FMDDth "of" FMMonth "at" FMHH12:MI ') || case when extract(hour from l) < 12 then 'AM' else 'PM' end || ', Pacific'
  from (select at at time zone 'America/Los_Angeles' as l) x
$function$;
