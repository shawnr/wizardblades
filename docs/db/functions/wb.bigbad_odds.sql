-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.bigbad_odds(b wb.bigbads, at timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
AS $function$
declare e jsonb := wb.cfg('econ'); v wb.bigbad_variants; size double precision := 0; power double precision := b.ward; r record;
begin
  select * into v from wb.bigbad_variants where key = b.variant;
  for r in select t.wizard_id, wb.active_at(w, at) as active, (select count(*) from wb.floors f where f.wizard_id = t.wizard_id) as nf
           from wb.towers t join wb.wizards w on w.id = t.wizard_id where b.drill_by is null or t.wizard_id = b.drill_by loop
    if r.active then
      size := size + (e->>'bb_base')::float + (e->>'bb_per_floor')::float * r.nf;
      power := power + wb.bigbad_power(r.wizard_id, v.kind);
    else power := power + wb.bigbad_power(r.wizard_id, v.kind) * (e->>'absent_share')::float; end if;
  end loop;
  size := greatest(size, (e->>'bb_base')::float) * (wb.cfg('bb_threat') #>> '{}')::float;
  return jsonb_build_object('size', size, 'power', power, 'ratio', power / size);
end $function$;
