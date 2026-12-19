-- A wizard who shows up just after Pacific midnight, for a Big Bad or attack that arrived
-- just before it, was counted as away: their only visit was on the next Pacific day, past
-- the window's end. The window now runs to the day after the arrival, so a siege that
-- crosses midnight (or resolves a little late) still counts everyone who came.
CREATE OR REPLACE FUNCTION wb.active_at(w wb.wizards, at timestamp with time zone)
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$
  select w.last_seen > at - interval '3 days'
    and exists (select 1 from wb.visits v where v.wizard_id = w.id
                and v.day between wb.pacific_day(at - interval '3 days') and wb.pacific_day(at + interval '1 day'))
$function$;
