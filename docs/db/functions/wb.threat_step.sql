-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.threat_step(r double precision)
 RETURNS double precision
 LANGUAGE sql
 STABLE
AS $function$
  select case when q >= 1 then least((k->>'up_max')::float, q ^ (k->>'up')::float) else greatest((k->>'down_min')::float, q ^ (k->>'down')::float) end
  from (select wb.cfg('econ')->'threat_track' k) c, lateral (select greatest(0.01, r) / (k->>'target')::float q) x
$function$;
