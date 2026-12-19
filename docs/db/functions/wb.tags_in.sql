-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.tags_in(t text)
 RETURNS uuid[]
 LANGUAGE sql
 STABLE
AS $function$
  select coalesce(array_agg(distinct z.id), '{}') from wb.wizards z
  where position('@' in t) > 0
    and t ~* ('@' || regexp_replace(z.name, '([.*+?^${}()|\[\]\\-])', '\\\1', 'g') || '($|[^[:alnum:]])')
$function$;
