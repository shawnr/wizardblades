-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.active_at(w wb.wizards, at timestamp with time zone)
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$
  select w.last_seen > at - interval '3 days'
    and exists (select 1 from wb.visits v where v.wizard_id = w.id
                and v.day between wb.pacific_day(at - interval '3 days') and wb.pacific_day(at + interval '1 day'))
$function$;
