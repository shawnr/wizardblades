-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.visitors_now(wid uuid, d date, m integer)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'name', a.name, 'quirk', a.quirk, 'from', w.name, 'at', v.idx, 'what', 'visit',
           'doing', 'visiting from ' || w.name || '''s tower', 'until', wb.routine_at(d, v.m1), 'reason', v.reason) order by a.id), '[]')
  from wb.app_visits v join wb.apprentices a on a.id = v.apprentice_id join wb.wizards w on w.id = a.wizard_id
  where v.host = wid and v.day = d and v.m0 <= m and v.m1 > m and a.away_since is null
$function$;
