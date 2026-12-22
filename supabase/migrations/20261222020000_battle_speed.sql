-- Live battles timed out on tall towers. Postgres folded "how fast do this wizard's spells come back"
-- into the query around it and worked it out again for every spell, twice, and each time the Mood
-- worked out the tower's stats again for every floor. A 40-floor tower took seconds to answer, past the
-- database's time limit, so strikes were thrown away. "offset 0" keeps each of these to one go.
CREATE OR REPLACE FUNCTION wb.strike_hud(viewer uuid, v wb.invasions)
 RETURNS json
 LANGUAGE sql
 STABLE
AS $function$
  select json_build_object('speed', round(spd::numeric, 2),
    'recharge', (select jsonb_object_agg(k.key, round(wb.recharge_at(k.recharge, spd)::numeric, 1)) from wb.spell_kinds k),
    'ready', (select coalesce(jsonb_object_agg(q.spell, q.ready_at), '{}') from (select x.spell, max(x.cast_at) + make_interval(secs => wb.recharge_at(k.recharge, spd)) as ready_at
                from wb.strikes x join wb.spell_kinds k on k.key = x.spell where x.invasion_id = v.id and x.wizard_id = viewer group by x.spell, k.key) q where q.ready_at > now()),
    'spells', (select coalesce(jsonb_agg(k.key order by k.ord), '[]') from wb.spell_kinds k where k.gear is null and wb.strike_ok(k.effect)),
    'moves', (select coalesce(jsonb_agg(jsonb_build_object('key', k.key, 'name', k.name, 'stat', k.stat, 'does', k.does, 'gear', k.gear,
        'n', floor(coalesce((t.gear->>k.gear)::float, 0))) order by k.ord), '[]')
      from wb.spell_kinds k join wb.towers t on t.wizard_id = viewer where k.gear is not null and coalesce((t.gear->>k.gear)::float, 0) >= 1),
    'last', (select x.spell from wb.strikes x where x.invasion_id = v.id and x.wizard_id = viewer order by x.n desc limit 1),
    'others', (select coalesce(json_agg(distinct z.name), '[]') from wb.strikes x join wb.wizards z on z.id = x.wizard_id where x.invasion_id = v.id and x.wizard_id <> viewer))
  from (select wb.recharge_speed(viewer) spd offset 0) s   -- offset 0: work it out once, not once per spell
$function$;

CREATE OR REPLACE FUNCTION wb.bigbad_view(viewer uuid)
 RETURNS json
 LANGUAGE sql
 STABLE
AS $function$
  select (jsonb_build_object('id', b.id, 'variant', b.variant, 'kind', v.kind, 'name', v.name, 'giant', v.giant, 'traits', b.traits, 'band', v.band, 'hint', k.hint, 'arrives_at', b.arrives_at,
    'ward', b.ward, 'size', round((o->>'size')::numeric), 'power', round((o->>'power')::numeric), 'ratio', o->'ratio',
    'yours', round(wb.bigbad_power(viewer, v.kind)::numeric),
    'pledged', coalesce((select p.mana from wb.bigbad_pledges p where p.bigbad_id = b.id and p.wizard_id = viewer), 0),
    'fears', case when wis >= (wb.cfg('econ')->>'fears_wisdom')::float then k.stat end,
    'omen', case when wis < (wb.cfg('econ')->>'omen_wisdom')::float then null
                 when coalesce(b.luck, 1) > 1.03 then 'bigger' when coalesce(b.luck, 1) < 0.97 then 'smaller' else 'as foretold' end)
  || jsonb_build_object(
    'wave', wv, 'waves_total', (wb.cfg('econ')->>'siege_waves')::int,
    'wave_ends', b.arrives_at + make_interval(secs => 60 * (wb.cfg('econ')->>'wave_minutes')::float * greatest(1, wv)),
    'ends_at', b.arrives_at + make_interval(secs => 60 * (wb.cfg('econ')->>'wave_minutes')::float * (wb.cfg('econ')->>'siege_waves')::int),
    -- the wise see every mood in the forecast; everyone sees one wave ahead, and a Star Chart two
    'moods', (select jsonb_agg(case when wis >= (wb.cfg('econ')->>'fears_wisdom')::float or g <= greatest(1, wv) + 1
        or (g <= wv + 2 and exists (select 1 from wb.siege_casts x where x.bigbad_id = b.id and x.wizard_id = viewer and coalesce(x.as_spell, x.spell) = 'star_chart'))
        then jsonb_build_object('key', md.key, 'stat', md.stat, 'says', md.says) end order by g)
      from generate_series(1, (wb.cfg('econ')->>'siege_waves')::int) g left join wb.moods md on md.key = b.moods[g]),
    'waves', b.waves,
    'online', (select coalesce(jsonb_agg(w.name order by w.name), '[]') from wb.siege_seen z join wb.wizards w on w.id = z.wizard_id where z.bigbad_id = b.id and z.wave = wv),
    'cast', (select x.spell from wb.siege_casts x where x.bigbad_id = b.id and x.wave = wv and x.wizard_id = viewer and x.slot >= 2 order by x.slot desc limit 1),
    'casts', (select count(*) from wb.siege_casts x where x.bigbad_id = b.id and x.wizard_id = viewer and x.slot >= 2),
    -- while a wave is on: how fast this wizard's spells come back, each spell's wait, and when the ones just cast are ready
    'speed', round(spd::numeric, 2),
    -- the gear moves this tower's Arsenal can make right now
    'moves', case when spd is not null then (select coalesce(jsonb_agg(jsonb_build_object('key', k.key, 'name', k.name, 'stat', k.stat, 'does', k.does, 'gear', k.gear,
        'n', floor(coalesce((t.gear->>k.gear)::float, 0))) order by k.ord), '[]')
      from wb.spell_kinds k join wb.towers t on t.wizard_id = viewer where k.gear is not null and coalesce((t.gear->>k.gear)::float, 0) >= 1) end,
    'recharge', case when spd is not null then (select jsonb_object_agg(k.key, round(wb.recharge_at(k.recharge, spd)::numeric, 1)) from wb.spell_kinds k) end,
    'ready', case when spd is not null then
      (select coalesce(jsonb_object_agg(q.spell, q.ready_at), '{}') from (select x.spell, max(x.cast_at) + make_interval(secs => wb.recharge_at(k.recharge, spd)) as ready_at
         from wb.siege_casts x join wb.spell_kinds k on k.key = x.spell where x.bigbad_id = b.id and x.wizard_id = viewer and x.slot >= 2 group by x.spell, k.key) q
       where q.ready_at > now()) end,
    'plan_now', (select p.spells[wv] from wb.plans p where p.wizard_id = viewer)))::json
  from wb.bigbads b cross join lateral wb.bb_words(b) v join wb.bigbad_kinds k on k.key = v.kind,
       lateral (select coalesce(case when b.base_size is not null then jsonb_build_object('size', b.base_size, 'power', b.base_power, 'ratio', b.base_power / greatest(1, b.base_size)) end,
                                coalesce(wb.cached_odds('bigbad', b.id), wb.bigbad_odds(b, now()))) as o offset 0) oo,
       lateral (select coalesce((wb.tower_stats(viewer)->>'wisdom')::float, 0) as wis offset 0) ww,
       lateral (select wb.siege_wave(b) as wv offset 0) vv,
       lateral (select case when wv between 1 and (wb.cfg('econ')->>'siege_waves')::int then wb.recharge_speed(viewer) end as spd offset 0) ss   -- offset 0: work each out once, not once per spell
  where b.outcome is null and (b.drill_by is null or b.drill_by = viewer) order by b.arrives_at limit 1
$function$;

CREATE OR REPLACE FUNCTION wb.mood_now(wid uuid)
 RETURNS double precision
 LANGUAGE sql
 STABLE
AS $function$
  select greatest(0, wb.mood_level(coalesce((select t.tea from wb.towers t where t.wizard_id = wid), 0.7),
    (select coalesce(sum(wb.mess_level(f.mess_until, now(), m.fade)), 0)::int
       from wb.floors f, (select wb.mess_fade(wb.tower_stats(wid)) as fade offset 0) m   -- offset 0: once, not once per floor
       where f.wizard_id = wid),
    wb.comfort((select array_agg(f.kind order by f.idx) from wb.floors f where f.wizard_id = wid)),
    wb.dread(wid, now()), wb.relief(wid, now()))
  -- someone going through a hard time weighs on everyone a little
  - least((wb.cfg('econ')#>>'{mood,hard_max}')::float,
          (wb.cfg('econ')#>>'{mood,hard}')::float * (select count(*) from wb.apprentices a where a.wizard_id = wid and wb.hard_now(a.id, wb.game_day(now())))))
$function$;
