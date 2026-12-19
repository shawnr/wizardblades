-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.bonded(x bigint, y bigint)
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$
  select exists (select 1 from wb.bonds b where b.a = least(x, y) and b.b = greatest(x, y))
$function$;
