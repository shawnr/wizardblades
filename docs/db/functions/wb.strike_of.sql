-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.strike_of(wid uuid, sk wb.spell_kinds, v wb.invasions)
 RETURNS jsonb
 LANGUAGE plpgsql
AS $function$
declare e jsonb := wb.cfg('econ'); st jsonb := wb.tower_stats(wid); t wb.towers; ek wb.spell_kinds := sk; m double precision; amt double precision;
        sp double precision := (e->>'strike_power')::float; p double precision := 0; s double precision := 0; g double precision;
begin
  select * into t from wb.towers where wizard_id = wid;
  if sk.effect = 'random' then
    select y.* into ek from wb.spell_kinds y where y.key in ('firebolt', 'star_chart', 'fog', 'sudden_picnic', 'blade_storm') order by random() limit 1;
  end if;
  m := (1 + (e->>'level_bonus')::float * (greatest(1, wb.spell_level(wid, sk)) - 1))
     * case when ek.stat in ('might', 'wisdom', 'mischief', 'mending') then 1 + (e->>'stat_k')::float * coalesce((st->>ek.stat)::float, 0) else 1 end;
  amt := ek.amount;
  g := sqrt(greatest(0, coalesce((t.gear->>ek.gear)::float, 0)));
  if ek.effect in ('hit', 'ward', 'ward2', 'hit_all') then p := amt * m * sp;
  elsif ek.effect = 'blade_hit' then p := amt * sqrt(greatest(0, t.blades)) * m * sp;
  elsif ek.effect = 'gear_hit' then p := amt * g * m * sp;
  elsif ek.effect in ('scare', 'scare_sneaky') then s := amt * m * sp;
  elsif ek.effect = 'gear_scare' then s := amt * g * m * sp;
  elsif ek.effect = 'duet' then
    -- doubles when a neighbour under the same band has sung it too
    p := (e->>'duet_hit')::float * m * sp * case when exists (select 1 from wb.strikes x where x.invasion_id = v.id and x.wizard_id <> wid and x.spell = 'duet') then 2 else 1 end;
  end if;
  return jsonb_build_object('power', p, 'scare', s, 'as', case when ek.key <> sk.key then ek.key end);
end $function$;
