-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.gear_perks(wid uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$
  select coalesce(jsonb_object_agg(p.key, case when p.value ? 'max'
           then least((p.value->>'max')::float, (p.value->>'per_sqrt')::float * sqrt(n.n)) else (p.value->>'per_sqrt')::float * sqrt(n.n) end), '{}')
  from wb.towers t, wb.cfg('econ') e, jsonb_each(e#>'{gear,perks}') p,
       lateral (select coalesce(sum((wb.gear_fit(t.gear, t.blades)->>gk)::float), 0) as n from jsonb_array_elements_text(p.value->'gear') gk) n
  where t.wizard_id = wid
$function$;
