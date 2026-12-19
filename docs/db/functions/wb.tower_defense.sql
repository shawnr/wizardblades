-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.tower_defense(wid uuid)
 RETURNS double precision
 LANGUAGE plpgsql
 STABLE
AS $function$
declare e jsonb := wb.cfg('econ'); t wb.towers; w wb.wizards; kinds text[]; named int; st jsonb; r jsonb; k double precision := (e->>'stat_k')::float;
        nf int; armory double precision := 0; i int; aff text; mig double precision;
begin
  select * into t from wb.towers where wizard_id = wid;
  if t.wizard_id is null then return 0; end if;
  select * into w from wb.wizards where id = wid;
  select array_agg(kind order by idx) into kinds from wb.floors where wizard_id = wid;
  kinds := coalesce(kinds, '{}'); nf := coalesce(array_length(kinds, 1), 0);
  select count(*) into named from wb.apprentices where wizard_id = wid;
  st := wb.tower_stats(wid); aff := wb.affinity(w.look->>'school'); mig := 1 + k * (st->>'might')::float;
  r := wb.rates(t, kinds, st, w.look->>'school', named);
  for i in 1..nf loop
    if kinds[i] = 'armory' then armory := armory + (r->'staff'->>(i - 1))::float * (case when aff = 'armory' then (e->>'affinity')::float else 1 end); end if;
  end loop;
  -- tower defenses: a bucket, a hedge, some gargoyles...
  return (((e->>'guard_base')::float + (e->>'guard_per_floor')::float * nf + wb.def_sum(wid, 'guard_flat')) * mig
    + (e->>'blade_guard')::float * sqrt(greatest(0, t.blades)) * mig * (1 + (e->>'armory_guard')::float * armory)
      * (1 + 0.1 * coalesce((t.levels->>'whetstones')::int, 0)) * (1 + wb.def_sum(wid, 'blade_pct')))
    * (1 + wb.def_sum(wid, 'guard_pct'));
end $function$;
