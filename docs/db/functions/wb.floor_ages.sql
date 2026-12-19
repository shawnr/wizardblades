-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.floor_ages(wid uuid)
 RETURNS TABLE(idx integer, kind text, days integer, level integer)
 LANGUAGE sql
 STABLE
AS $function$
  select f.idx, f.kind, n.d, greatest(1, floor(power(greatest(n.d, 0) + 0.5, 1 / c.x)))::int
  from (select coalesce(array_agg(v.day), '{}') ds from wb.visits v where v.wizard_id = wid) vs,
       (select (wb.cfg('econ')->>'level_exp')::float x) c,
       wb.floors f cross join lateral (select (f.built_at at time zone 'America/Los_Angeles')::date bd) b
       cross join lateral (select count(*)::int d from unnest(vs.ds) dd where dd >= b.bd) n
  where f.wizard_id = wid
  order by f.idx
$function$;
