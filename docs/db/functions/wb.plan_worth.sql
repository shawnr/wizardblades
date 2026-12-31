-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.plan_worth(b wb.bigbads, n integer)
 RETURNS double precision
 LANGUAGE plpgsql
 STABLE
AS $function$
declare r record; c wb.siege_casts; sk wb.spell_kinds; calm wb.moods; total double precision := 0; mine double precision; k int; p double precision;
begin
  calm.key := 'none'; calm.stat := 'none';
  for r in select t.wizard_id from wb.towers t join wb.wizards w on w.id = t.wizard_id
           where wb.active_at(w, b.arrives_at) and (b.drill_by is null or t.wizard_id = b.drill_by) loop
    mine := 0; k := 0;
    for sk in select x.* from wb.spell_kinds x where x.gear is null and wb.spell_level(r.wizard_id, x) > 0 loop
      c.bigbad_id := b.id; c.wave := n; c.wizard_id := r.wizard_id; c.slot := 1; c.live := false; c.spell := sk.key;
      p := (wb.cast_worth(c, sk, sk, calm, 0, false)->>'power')::float;
      if p > 0 then mine := mine + p; k := k + 1; end if;
    end loop;
    total := total + mine / greatest(1, k);
  end loop;
  return total;
end $function$;
