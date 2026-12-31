-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.set_bars(bid bigint, n integer)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare e jsonb := wb.cfg('econ'); b wb.bigbads; hw int := (e->>'herald_waves')::int; whole double precision := wb.wave_start((e->>'siege_waves')::int + 1);
        i int; bar double precision; live double precision := 0; ease double precision; plan double precision;
begin
  select * into b from wb.bigbads where id = bid for no key update;
  if cardinality(b.bars) >= n then return; end if;
  ease := coalesce(b.luck, 1) * (wb.cfg('bb_threat') #>> '{}')::float;
  if n > hw then
    n := (e->>'siege_waves')::int;   -- it picks its whole size the moment it lands
    -- worked out as if no mood had suited them, so tapping the right spells is never held against anyone
    select coalesce(sum(x.power / case when y.stat = md.stat or (md.stat = 'luck' and y.stat in ('luck', 'any')) then (e->>'mood_bonus')::float else 1 end), 0) into live
      from wb.siege_casts x join wb.spell_kinds y on y.key = coalesce(x.as_spell, x.spell) join wb.moods md on md.key = b.moods[x.wave]
      where x.bigbad_id = bid and x.wave <= hw and x.slot >= 2;
  end if;
  plan := wb.plan_worth(b, n);   -- the same for every wave
  for i in cardinality(b.bars) + 1 .. n loop
    bar := (e->'bar_k'->>(i - 1))::float * (b.base_size * wb.wave_len(i) / whole + plan * ease);
    if i > hw then bar := bar + (e->>'live_share')::float * live * ease * wb.wave_len(i) / wb.wave_start(hw + 1); end if;
    if i = hw + 1 then bar := bar + coalesce((select sum(greatest(0, (x->>'size')::float - (x->>'power')::float)) from jsonb_array_elements(b.waves) x where (x->>'wave')::int <= hw), 0); end if;
    b.bars := b.bars || greatest(1, bar);
  end loop;
  update wb.bigbads set bars = b.bars, hands = case when n > hw then wb.hands_need(b) else hands end where id = bid;
end $function$;
