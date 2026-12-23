-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.cast_as(c wb.siege_casts, sk wb.spell_kinds)
 RETURNS wb.spell_kinds
 LANGUAGE plpgsql
AS $function$
declare ek wb.spell_kinds := sk;
begin
  if sk.effect = 'copy' then
    select y.* into ek from wb.siege_casts x join wb.spell_kinds y on y.key = coalesce(x.as_spell, x.spell)
      where x.bigbad_id = c.bigbad_id and x.wave < c.wave and y.effect not in ('copy', 'borrow') and y.gear is null
      order by x.wave desc, x.cast_at desc, x.slot desc limit 1;
  elsif sk.effect = 'borrow' then
    select y.* into ek from wb.siege_casts x join wb.spell_kinds y on y.key = x.spell
      where x.bigbad_id = c.bigbad_id and x.wave = c.wave and x.wizard_id <> c.wizard_id and y.effect not in ('copy', 'borrow') and y.gear is null order by y.ord desc limit 1;
  elsif sk.effect = 'random' then
    if c.as_spell is not null then select y.* into ek from wb.spell_kinds y where y.key = c.as_spell;
    else select y.* into ek from wb.spell_kinds y where y.key in ('firebolt', 'star_chart', 'fog', 'kettle_whistle', 'sudden_picnic', 'blade_storm') order by random() limit 1; end if;
  end if;
  if ek.key is null then select * into ek from wb.spell_kinds where key = 'spark'; end if;
  return ek;
end $function$;
