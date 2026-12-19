-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.beds(n_floors integer)
 RETURNS integer
 LANGUAGE sql
 STABLE
AS $function$
  select (wb.cfg('econ')->>'yard')::int + (wb.cfg('econ')->>'beds_per_floor')::int * n_floors
$function$;

-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.beds(n_floors integer, wid uuid)
 RETURNS integer
 LANGUAGE sql
 STABLE
AS $function$
  select wb.beds(n_floors) + (wb.cfg('econ')->>'nooks_floor')::int * (select count(*) from wb.floors f where f.wizard_id = wid and f.kind = 'nooks')::int
$function$;
