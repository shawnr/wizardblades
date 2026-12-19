-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.heart_free(x bigint)
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$
  select not exists (select 1 from wb.bonds b where x in (b.a, b.b) and b.kind in ('crush', 'courting', 'sweetheart', 'steady'))
$function$;
