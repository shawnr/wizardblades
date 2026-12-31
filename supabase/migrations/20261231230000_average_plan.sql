-- A plan as good as being there. The Big Bad used to be sized by the very spells people had lined up, so a
-- careful plan mostly made it bigger. Now it is sized by an average plan: what each tower's usual spell does.
-- And floors that suit it are a percentage on everything the tower brings, so building for the forecast counts
-- for a tall tower as much as for a small one.
-- per: for each matching floor with a full staff. max: all of them together.
update wb.config set value = value || '{"bb_match": {"per": 0.08, "max": 0.6}}' where key = 'econ';
create or replace function wb.match_bonus(staff double precision) returns double precision language sql stable as $function$
  select least((e#>>'{bb_match,max}')::float, (e#>>'{bb_match,per}')::float * staff / (e->>'floor_staff')::float) from (select wb.cfg('econ') e) c
$function$;
revoke all on function wb.match_bonus(double precision) from public, anon, authenticated;

-- what the towers' plans would do in wave n if everybody had lined up a middling one: for each wizard who is
-- around, the average of the spells they know that hit, with no mood in their favour
create or replace function wb.plan_worth(b wb.bigbads, n integer) returns double precision language plpgsql stable as $function$
declare r record; c wb.siege_casts; sk wb.spell_kinds; calm wb.moods; total double precision := 0; mine double precision; k int; p double precision;
begin
  calm.key := 'none'; calm.stat := 'none';
  for r in select t.wizard_id from wb.towers t join wb.wizards w on w.id = t.wizard_id
           where wb.active_at(w, b.arrives_at) and (b.drill_by is null or t.wizard_id = b.drill_by) loop
    mine := 0; k := 0;
    for sk in select x.* from wb.spell_kinds x where x.gear is null and wb.spell_level(r.wizard_id, x) > 0 loop
      c.bigbad_id := b.id; c.wave := n; c.wizard_id := r.wizard_id; c.slot := 1; c.live := false; c.spell := sk.key;
      p := (wb.cast_worth(c, sk, sk, calm, 0, false)->>'power')::float;
      if p > 0 then mine := mine + p; k := k + 1; end if;
    end loop;
    total := total + mine / greatest(1, k);
  end loop;
  return total;
end $function$;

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

CREATE OR REPLACE FUNCTION wb.bigbad_powers(wid uuid, kind text)
 RETURNS double precision[]
 LANGUAGE plpgsql
 STABLE
AS $function$
declare e jsonb := wb.cfg('econ'); bk wb.bigbad_kinds; t wb.towers; w wb.wizards; kinds text[]; named int; st jsonb; r jsonb; nf int; i int; match double precision := 0;
        others double precision; per_def double precision; guard double precision; plain_match double precision;
begin
  select * into bk from wb.bigbad_kinds where key = kind;
  select * into t from wb.towers where wizard_id = wid;
  if t.wizard_id is null then return array[0, 0]; end if;
  select * into w from wb.wizards where id = wid;
  select array_agg(f.kind order by idx) into kinds from wb.floors f where wizard_id = wid;
  kinds := coalesce(kinds, '{}'); nf := coalesce(array_length(kinds, 1), 0);
  select count(*) into named from wb.apprentices where wizard_id = wid;
  st := wb.tower_stats(wid);
  r := wb.rates(t, kinds, st, w.look->>'school', named);
  for i in 1..nf loop
    if kinds[i] = any(bk.floors) then match := match + (r->'staff'->>(i - 1))::float; end if;
  end loop;
  others := (st->>'might')::float + (st->>'wisdom')::float + (st->>'mending')::float + (st->>'mischief')::float - (st->>bk.stat)::float;
  -- the tower's Blades, sharpened by Might, Whetstones and the Bramble Hedge, just as against attacks
  guard := (e->>'bb_guard_base')::float + (e->>'bb_guard_per_floor')::float * nf
    + (e->>'bb_blade')::float * sqrt(greatest(0, t.blades)) * (1 + (e->>'stat_k')::float * (st->>'might')::float)
      * (1 + 0.1 * coalesce((t.levels->>'whetstones')::int, 0)) * (1 + wb.def_sum(wid, 'blade_pct'));
  per_def := 1 + (e->>'bb_per_defense')::float * wb.def_sum(wid, 'count');   -- every defense helps a little against the Big Bad
  -- plain: what the same tower would bring against an ordinary kind, with an average share of its floors a match and no one stat feared.
  -- The Big Bad is sized by this, so building for the forecast is a real advantage.
  select sum(x::float) * (select avg(array_length(floors, 1)) from wb.bigbad_kinds) / (select count(distinct fs.kind) from wb.floor_stats fs)
    into plain_match from jsonb_array_elements_text(r->'staff') x;
  return array[
    (guard + (e->>'bb_floor')::float * coalesce(plain_match, 0)) * (1 + wb.match_bonus(match)) * (1 + (e->>'bb_stat')::float * (st->>bk.stat)::float + (e->>'bb_stat_other')::float * others) * per_def,
    (guard + (e->>'bb_floor')::float * coalesce(plain_match, 0)) * (1 + wb.match_bonus(coalesce(plain_match, 0)))
      * (1 + ((e->>'bb_stat')::float + 3 * (e->>'bb_stat_other')::float) / 4 * (others + (st->>bk.stat)::float)) * per_def,
    wb.match_bonus(match)];   -- and what its matching floors are adding, for the forecast
end $function$;

CREATE OR REPLACE FUNCTION wb.bigbad_view(viewer uuid)
 RETURNS json
 LANGUAGE sql
 STABLE
AS $function$
  select (jsonb_build_object('id', b.id, 'variant', b.variant, 'kind', v.kind, 'name', v.name, 'giant', v.giant, 'traits', b.traits, 'band', v.band, 'hint', k.hint, 'arrives_at', b.arrives_at,
    'ward', b.ward, 'size', round((o->>'size')::numeric), 'power', round((o->>'power')::numeric), 'ratio', o->'ratio',
    'yours', round(wb.bigbad_power(viewer, v.kind)::numeric),
    'match', round(((wb.bigbad_powers(viewer, v.kind))[3] * 100)::numeric), 'match_each', round((wb.cfg('econ')#>>'{bb_match,per}')::numeric * 100),
    'pledged', coalesce((select p.mana from wb.bigbad_pledges p where p.bigbad_id = b.id and p.wizard_id = viewer), 0),
    -- this wizard's share of the Ward, until the siege begins, and who has pledged so far
    'share', case when wv < 1 and exists (select 1 from wb.towers t where t.wizard_id = viewer) then (wb.pledge_share(b, viewer)->>'mana')::float end,
    'pledgers', (select coalesce(jsonb_agg(z.name order by z.name), '[]') from wb.bigbad_pledges p join wb.wizards z on z.id = p.wizard_id where p.bigbad_id = b.id and p.ward > 0),
    -- the wizards with a hand in it so far, and how many each of its bars needs
    'hands', (select jsonb_build_object('in', coalesce(jsonb_agg(z.name order by z.name), '[]'), 'you', coalesce(bool_or(z.id = viewer), false), 'need', to_jsonb(wb.hands_need(b)))
      from wb.hands_in(b, greatest(1, wv)) h(id) join wb.wizards z on z.id = h.id),
    'fears', case when wis >= (wb.cfg('econ')->>'fears_wisdom')::float then k.stat end,
    'omen', case when wis < (wb.cfg('econ')->>'omen_wisdom')::float then null
                 when coalesce(b.luck, 1) > 1.03 then 'bigger' when coalesce(b.luck, 1) < 0.97 then 'smaller' else 'as foretold' end)
  || jsonb_build_object(
    'wave', wv, 'waves_total', (wb.cfg('econ')->>'siege_waves')::int,
    'wave_ends', b.arrives_at + make_interval(secs => wb.wave_start(greatest(1, wv) + 1)),
    'ends_at', b.arrives_at + make_interval(secs => wb.wave_start((wb.cfg('econ')->>'siege_waves')::int + 1)),
    -- the wise see every mood in the forecast; everyone sees one wave ahead, and a Star Chart two
    'moods', (select jsonb_agg(case when wis >= (wb.cfg('econ')->>'fears_wisdom')::float or g <= greatest(1, wv) + 1
        or (g <= wv + 2 and exists (select 1 from wb.siege_casts x where x.bigbad_id = b.id and x.wizard_id = viewer and coalesce(x.as_spell, x.spell) = 'star_chart'))
        then jsonb_build_object('key', md.key, 'stat', md.stat, 'says', md.says) end order by g)
      from generate_series(1, (wb.cfg('econ')->>'siege_waves')::int) g left join wb.moods md on md.key = b.moods[g]),
    'herald_waves', (wb.cfg('econ')->>'herald_waves')::int,
    'boss_at', b.arrives_at + make_interval(secs => wb.wave_start((wb.cfg('econ')->>'herald_waves')::int + 1)),
    'heralds', (select jsonb_agg(jsonb_build_object('key', f.key, 'name', f.name, 'solo', f.solo, 'says', k.herald_says[h.i]) order by h.i)
      from unnest(k.heralds) with ordinality h(key, i) join wb.foes f on f.key = h.key),
    'arrival', format(k.arrival, v.name),
    'waves', b.waves,
    'health', case when spd is not null then wb.siege_health(b, o) end,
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
