-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.mess_hours(wid uuid)
 RETURNS double precision
 LANGUAGE sql
 STABLE
AS $function$
  select wb.mess_fade(wb.tower_stats(wid)) * (1 - least(0.8, wb.def_sum(wid, 'mess_cut'))) / 3600
$function$;
