-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.crew(wid uuid, d date)
 RETURNS TABLE(aid bigint, kind text)
 LANGUAGE sql
 STABLE
AS $function$
  with f as (select kind, row_number() over (order by idx) - 1 as n, count(*) over () as c from wb.floors where wizard_id = wid),
       a as (select id, joined_at, row_number() over (order by id) - 1 as r from wb.apprentices where wizard_id = wid and away_since is null)
  select a.id, f.kind from a join f on f.n = a.r % f.c where (a.joined_at at time zone 'America/Los_Angeles')::date <= d
$function$;
