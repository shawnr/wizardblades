-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.siege_echo(bid bigint, n integer)
 RETURNS double precision
 LANGUAGE sql
 STABLE
AS $function$
  select coalesce(sum(x.power), 0) from wb.siege_casts x join wb.spell_kinds y on y.key = coalesce(x.as_spell, x.spell)
    where x.bigbad_id = bid and x.wave < n and y.effect = 'hit_all'
$function$;
