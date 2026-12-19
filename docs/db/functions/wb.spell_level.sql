-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.spell_level(wid uuid, sk wb.spell_kinds)
 RETURNS integer
 LANGUAGE sql
 STABLE
AS $function$
  select wb.need_level(wid, sk.kinds, sk.min_level, sk.distinct_kinds)
$function$;
