-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.pledge_share(b wb.bigbads, wid uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
AS $function$
declare e jsonb := wb.cfg('econ'); cap double precision; given double precision; rate double precision;
begin
  cap := (e->>'pledge_share')::float * (wb.bigbad_powers(wid, (select kind from wb.bigbad_variants where key = b.variant)))[2];
  given := coalesce((select p.ward from wb.bigbad_pledges p where p.bigbad_id = b.id and p.wizard_id = wid), 0);
  rate := (e->>'ward_per_mana')::float * (1 + (e->>'stat_k')::float * (wb.tower_stats(wid)->>'wisdom')::float);
  return jsonb_build_object('cap', cap, 'given', given, 'rate', rate,
    'mana', case when cap - given <= 0.05 * cap then 0 else ceil((cap - given) / rate) end);
end $function$;
