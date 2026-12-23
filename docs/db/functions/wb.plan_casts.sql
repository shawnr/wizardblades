-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.plan_casts(b wb.bigbads, n integer)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
begin
  insert into wb.siege_casts as c (bigbad_id, wave, wizard_id, slot, spell, live, cast_at)
    select b.id, n, t.wizard_id, 1,
      case when pk.key is not null and wb.spell_level(t.wizard_id, pk) > 0 then pk.key else 'spark' end,
      exists (select 1 from wb.siege_seen z where z.bigbad_id = b.id and z.wizard_id = t.wizard_id and z.wave = n),
      b.arrives_at + make_interval(secs => 60 * (wb.cfg('econ')->>'wave_minutes')::float * (n - 1))
    from wb.towers t join wb.wizards w on w.id = t.wizard_id left join wb.plans p on p.wizard_id = t.wizard_id
      left join wb.spell_kinds pk on pk.key = p.spells[n]
    where wb.active_at(w, b.arrives_at) and (b.drill_by is null or t.wizard_id = b.drill_by)
  on conflict (bigbad_id, wave, wizard_id, slot) do update set spell = excluded.spell, live = excluded.live,
    as_spell = case when c.spell = excluded.spell then c.as_spell end
    where b.opened >= n;
end $function$;
