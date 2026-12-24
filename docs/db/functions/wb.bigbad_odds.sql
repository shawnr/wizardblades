-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.bigbad_odds(b wb.bigbads, at timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
AS $function$
declare e jsonb := wb.cfg('econ'); v wb.bigbad_variants; size double precision := 0; power double precision := b.ward; r record; p double precision[]; share double precision;
begin
  select * into v from wb.bigbad_variants where key = b.variant;
  for r in select t.wizard_id, wb.active_at(w, at) as active
           from wb.towers t join wb.wizards w on w.id = t.wizard_id where b.drill_by is null or t.wizard_id = b.drill_by loop
    p := wb.bigbad_powers(r.wizard_id, v.kind); share := case when r.active then 1 else (e->>'absent_share')::float end;
    power := power + p[1] * share; size := size + p[2] * share;   -- as big as the towers it meets would be on an ordinary day
  end loop;
  size := greatest(size, (e->>'bb_base')::float) * (wb.cfg('bb_threat') #>> '{}')::float;
  return jsonb_build_object('size', size, 'power', power, 'ratio', power / size);
end $function$;
