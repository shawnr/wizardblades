-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.plan_worth(b wb.bigbads, n integer)
 RETURNS double precision
 LANGUAGE plpgsql
 STABLE
AS $function$
declare r record; c wb.siege_casts; sk wb.spell_kinds; spark wb.spell_kinds; calm wb.moods; total double precision := 0;
begin
  select * into spark from wb.spell_kinds where key = 'spark';
  calm.key := 'none'; calm.stat := 'none';
  for r in select t.wizard_id, p.spells[n] as spell from wb.towers t join wb.wizards w on w.id = t.wizard_id left join wb.plans p on p.wizard_id = t.wizard_id
           where wb.active_at(w, b.arrives_at) and (b.drill_by is null or t.wizard_id = b.drill_by) loop
    select * into sk from wb.spell_kinds where key = r.spell;
    if sk.key is null or wb.spell_level(r.wizard_id, sk) = 0 then sk := spark; end if;
    c.bigbad_id := b.id; c.wave := n; c.wizard_id := r.wizard_id; c.slot := 1; c.live := false; c.spell := sk.key;
    total := total + greatest((wb.cast_worth(c, sk, sk, calm, 0, false)->>'power')::float, (wb.cast_worth(c, spark, spark, calm, 0, false)->>'power')::float);
  end loop;
  return total;
end $function$;
