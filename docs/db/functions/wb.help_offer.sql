-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.help_offer(wid uuid, o jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
AS $function$
declare e jsonb := wb.cfg('econ'); h jsonb := e->'help'; t wb.towers; w wb.wizards; kinds text[]; named int; r jsonb; need double precision;
begin
  select * into t from wb.towers where wizard_id = wid;
  if t.wizard_id is null then return null; end if;
  select * into w from wb.wizards where id = wid;
  select array_agg(kind order by idx) into kinds from wb.floors where wizard_id = wid;
  select count(*) into named from wb.apprentices where wizard_id = wid;
  r := wb.rates(t, coalesce(kinds, '{}'), wb.tower_stats(wid), w.look->>'school', named);
  need := greatest(1, (o->>'size')::float - (o->>'scared')::float);
  return jsonb_build_object(
    'mana', greatest((h->>'mana_min')::int, round((r->>'mana')::numeric * (h->>'minutes')::numeric))::int,
    'gear', greatest((h->>'gear_min')::int, ceil(t.blades * (h->>'gear')::float))::int,
    'ward', greatest((h->>'gap')::float * ((e->>'rout_at')::float * need - (o->>'power')::float), (h->>'floor')::float * need));
end $function$;
