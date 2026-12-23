-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.wave_doubled(bid bigint, n integer)
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$
  select exists (select 1 from wb.siege_casts x join wb.spell_kinds y on y.key = x.spell where x.bigbad_id = bid and x.wave = n and y.effect = 'double')
    or (exists (select 1 from wb.siege_casts x join wb.spell_kinds y on y.key = x.spell where x.bigbad_id = bid and x.wave = n and y.effect = 'copy')
        and (select y.effect from wb.siege_casts x join wb.spell_kinds y on y.key = coalesce(x.as_spell, x.spell)
             where x.bigbad_id = bid and x.wave < n and y.effect not in ('copy', 'borrow') and y.gear is null
             order by x.wave desc, x.cast_at desc, x.slot desc limit 1) = 'double')
$function$;
