-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.single(x bigint)
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$
  select wb.pick(x::text || 'single', 100) < (wb.cfg('life')->>'single')::int
$function$;
