-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.cast_worth(c wb.siege_casts, sk wb.spell_kinds, ek wb.spell_kinds, mood wb.moods, online integer, dbl boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
AS $function$
declare e jsonb := wb.cfg('econ'); sp double precision := (e->>'spell_power')::float; nwaves int := (e->>'siege_waves')::int;
        st jsonb := wb.tower_stats(c.wizard_id); m double precision; g double precision; p double precision := 0; s double precision := 0;
begin
  m := (1 + (e->>'level_bonus')::float * (greatest(1, wb.spell_level(c.wizard_id, sk)) - 1))
     * case when ek.stat in ('might', 'wisdom', 'mischief', 'mending') then 1 + (e->>'stat_k')::float * coalesce((st->>ek.stat)::float, 0) else 1 end
     * case when ek.stat = mood.stat or (mood.stat = 'luck' and ek.stat in ('luck', 'any')) then (e->>'mood_bonus')::float else 1 end
     * case when c.live then 1 + (e->>'rally')::float + (e->>'rally_each')::float * least(greatest(0, online - 1), coalesce((e->>'rally_cap')::int, online)) else 1 end
     * case when dbl and c.live then 2 else 1 end
     -- a tap while you're there is quick and small; the plan's spell is the big one
     * case when c.slot >= 2 then (e->>'tap_power')::float else 1 end;
  -- gear moves: the more of that gear the caster's tower holds, the harder it lands
  if ek.effect in ('gear_hit', 'gear_scare') then g := sqrt(greatest(0, coalesce((select (t.gear->>ek.gear)::float from wb.towers t where t.wizard_id = c.wizard_id), 0))); end if;
  case ek.effect
    when 'hit', 'ward', 'ward2' then p := ek.amount * m * sp;
    when 'blade_hit' then p := ek.amount * sqrt(greatest(0, (select blades from wb.towers where wizard_id = c.wizard_id))) * m * sp;
    when 'hit_all' then p := ek.amount * m * sp * (nwaves - c.wave + 1);
    when 'scare' then s := ek.amount * m;
    when 'gear_hit' then p := ek.amount * g * m * sp;
    when 'gear_scare' then s := ek.amount * g * m;
    when 'scare_sneaky' then s := case when mood.key = 'sneak' then ek.amount * m else 0 end;
    when 'duet' then p := (e->>'duet_hit')::float * m * sp
      * case when (select count(distinct x.wizard_id) from wb.siege_casts x where x.bigbad_id = c.bigbad_id and x.wave = c.wave and x.spell = 'duet') > 1 then 2 else 1 end;
    else null;   -- tea, mess, mess_all, feast: Mending, after the siege; double, waltz, rewrite: in wb.resolve_wave
  end case;
  return jsonb_build_object('power', p, 'scare', s);
end $function$;
