-- Live attacks. A band at the gate: in the last minutes before it lands (econ.attack_live_s),
-- the wizards whose towers it is after can strike at it with the spells and gear moves they know,
-- on the same recharge as in a siege. Each strike adds to the tower side's power, or scares a few
-- off, before the fight is settled at arrives_at as always. Nobody has to be there: a band with
-- no wizard at the gate is settled exactly as before. Strikes are small (econ.strike_power).

create table wb.strikes (
  invasion_id bigint not null references wb.invasions(id) on delete cascade,
  wizard_id uuid not null references wb.wizards(id) on delete cascade,
  n integer not null,
  spell text not null references wb.spell_kinds(key),
  as_spell text,
  power double precision not null default 0,
  scare double precision not null default 0,
  cast_at timestamptz not null default now(),
  primary key (invasion_id, wizard_id, n)
);
alter table wb.strikes enable row level security;
revoke all on wb.strikes from public, anon, authenticated;

update wb.config set value = value || '{"attack_live_s": 120, "strike_power": 0.25}'::jsonb where key = 'econ';

-- the spells that do something in a fight at the gate; the rest (Mending, the siege-wide ones) are for the Big Bad
create function wb.strike_ok(effect text) returns boolean language sql immutable as $$
  select effect in ('hit', 'ward', 'ward2', 'hit_all', 'blade_hit', 'gear_hit', 'scare', 'scare_sneaky', 'gear_scare', 'random', 'duet')
$$;

-- what one strike does: its power and its scare, by the caster's level, stats and gear
create function wb.strike_of(wid uuid, sk wb.spell_kinds, v wb.invasions) returns jsonb language plpgsql volatile as $$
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
end $$;

-- what the fight screen needs: how fast spells come back, each one's wait, when the ones just cast
-- are ready, the spells and gear moves that work here
create function wb.strike_hud(viewer uuid, v wb.invasions) returns json language sql stable as $$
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
  from (select wb.recharge_speed(viewer) spd) s
$$;
revoke all on function wb.strike_ok(text), wb.strike_of(uuid, wb.spell_kinds, wb.invasions), wb.strike_hud(uuid, wb.invasions) from public, anon, authenticated;

-- strike at a band at your gate
create function public.wb_strike(spell text, key text, band bigint) returns json language plpgsql security definer set search_path = '' as $$
declare w wb.wizards := wb.who(spell); v wb.invasions; sk wb.spell_kinds; last timestamptz; r jsonb; live_s double precision := (wb.cfg('econ')->>'attack_live_s')::float;
begin
  if w.id is null then return wb.denied(); end if;
  if not wb.allow(w.id::text, 'act', 600, interval '10 minutes') then perform wb.fail('Your apprentices need a breather. Try again in a minute.'); end if;
  perform wb.invasion_tick();
  select * into v from wb.invasions x where x.id = band and x.outcome is null and w.id = any(x.targets);
  if v.id is null then perform wb.fail('That band has gone. The tower will tell you how it went.'); end if;
  if now() < v.arrives_at - make_interval(secs => live_s) then perform wb.fail('The band isn''t at the gate yet. It will be soon.'); end if;
  if now() >= v.arrives_at then perform wb.fail('Too late: the fight is being settled.'); end if;
  select * into sk from wb.spell_kinds k where k.key = wb_strike.key;
  if sk.key is null then perform wb.fail('Nobody here knows that spell.'); end if;
  if wb.spell_level(w.id, sk) = 0 then
    perform wb.fail(case when sk.gear is not null then format('Your Arsenal needs some %s for %s.', (select g->>'many' from jsonb_array_elements(wb.cfg('econ')#>'{gear,kinds}') g where g->>'key' = sk.gear), sk.name)
                         else format('Your floors have not found %s yet.', sk.name) end);
  end if;
  if not wb.strike_ok(sk.effect) then perform wb.fail(format('%s won''t help in a fight at the gate. Save it for the Big Bad.', sk.name)); end if;
  select max(x.cast_at) into last from wb.strikes x where x.invasion_id = v.id and x.wizard_id = w.id and x.spell = sk.key;
  if last is not null and last + make_interval(secs => wb.recharge_s(w.id, sk)) > now() then
    perform wb.fail(format('%s is still coming back: %s more seconds.', sk.name, ceil(extract(epoch from last + make_interval(secs => wb.recharge_s(w.id, sk)) - now()))::int));
  end if;
  perform pg_advisory_xact_lock(hashtext('strike:' || w.id::text));
  r := wb.strike_of(w.id, sk, v);
  insert into wb.strikes (invasion_id, wizard_id, n, spell, as_spell, power, scare)
    values (v.id, w.id, coalesce((select max(x.n) from wb.strikes x where x.invasion_id = v.id and x.wizard_id = w.id), 0) + 1, sk.key, r->>'as', (r->>'power')::float, (r->>'scare')::float);
  delete from wb.odds_cache c where c.kind = 'attack' and c.id = v.id;   -- the odds on the card move with every strike
  return wb.tower_view(w.id, w.id);
end $$;
revoke all on function public.wb_strike(text, text, bigint) from public, anon, authenticated;
grant execute on function public.wb_strike(text, text, bigint) to anon;

CREATE OR REPLACE FUNCTION wb.attack_odds(v wb.invasions)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
AS $function$
declare e jsonb := wb.cfg('econ'); size double precision := 0; power double precision := 0; scare double precision := 0; tid uuid; nf int; hush double precision := 0; home double precision := 0;
        fo wb.foes; solo boolean;
begin
  select * into fo from wb.foes f where f.key = v.foe;
  solo := coalesce(fo.solo, false);
  foreach tid in array coalesce(v.targets, '{}') loop
    select count(*) into nf from wb.floors where wizard_id = tid;
    size := size + (e->>'foe_base')::float + (e->>'foe_per_floor')::float * nf;
    power := power + wb.tower_defense(tid);
    -- wand-swords and bitter tea hold up the Ward; battle hats make the tower harder to knock about
    power := power + coalesce((wb.gear_perks(tid)->>'ward')::float, 0) + coalesce((wb.gear_perks(tid)->>'guard')::float, 0);
    scare := scare + wb.tower_scare(tid);
    -- a tower that poured the bitter tea out for this band
    if exists (select 1 from wb.pours x where x.invasion_id = v.id and x.wizard_id = tid) then scare := scare + (e#>>'{gear,pour,scare}')::float; end if;
    hush := greatest(hush, wb.def_sum(tid, 'ward_pct'));   -- a Hush Field makes the Ward count for more
    home := home + wb.def_sum(tid, 'home_ward');            -- Lookout Owls put up a Ward of their own
  end loop;
  power := power + (v.ward + home) * (1 + hush);
  -- what the wizards at the gate threw at it in the last minutes (wb_strike)
  power := power + coalesce((select sum(x.power) from wb.strikes x where x.invasion_id = v.id), 0);
  scare := scare + coalesce((select sum(x.scare) from wb.strikes x where x.invasion_id = v.id), 0);
  size := greatest(size, 1) * (wb.cfg('threat') #>> '{}')::float * coalesce(fo.size_k, 1);
  -- some bands scare more easily than others; the cap still holds
  scare := least((e->>'scare_max')::float, scare * coalesce(fo.nerve, 1));
  -- one big beast: a little weaker than a band, and harder to spook
  if solo then
    size := size * coalesce((e->>'solo_size')::float, 0.85);
    scare := scare * coalesce((e->>'solo_scare')::float, 0.5);
  end if;
  return jsonb_build_object('size', size, 'scared', size * scare, 'power', power, 'ratio', power / greatest(1, size * (1 - scare)), 'solo', solo);
end $function$;

CREATE OR REPLACE FUNCTION wb.attacks_view(viewer uuid)
 RETURNS json
 LANGUAGE sql
 STABLE
AS $function$
  select coalesce(json_agg(x order by x->>'arrives_at'), '[]') from (
    select json_build_object('id', v.id, 'foe', v.foe, 'name', f.name, 'solo', f.solo, 'plural', f.plural, 'hint', f.hint, 'arrives_at', v.arrives_at, 'x', v.x, 'y', v.y,
      'targets', (select json_agg(json_build_object('id', z.id, 'name', z.name, 'x', t.x, 'y', t.y)) from unnest(v.targets) u join wb.wizards z on z.id = u join wb.towers t on t.wizard_id = u),
      'you', viewer = any(v.targets),
      'poured', exists (select 1 from wb.pours x where x.invasion_id = v.id and x.wizard_id = viewer),
      'size', round((o->>'size')::numeric), 'scared', round((o->>'scared')::numeric), 'power', round((o->>'power')::numeric), 'ratio', o->'ratio',
      'ward', v.ward,
      -- the fight at the gate: the last minutes before it lands, when its towers can strike at it
      'fight_at', v.arrives_at - make_interval(secs => (wb.cfg('econ')->>'attack_live_s')::float),
      'struck', case when viewer = any(v.targets) then (select json_build_object('power', round(coalesce(sum(x.power), 0)::numeric, 1), 'scare', round(coalesce(sum(x.scare), 0)::numeric, 3), 'n', count(*))
                  from wb.strikes x where x.invasion_id = v.id and x.wizard_id = viewer) end,
      'hud', case when viewer = any(v.targets) and now() >= v.arrives_at - make_interval(secs => (wb.cfg('econ')->>'attack_live_s')::float) and now() < v.arrives_at
                  then wb.strike_hud(viewer, v) end,
      'helped', (select json_build_object('mana', p.mana, 'blades', p.blades) from wb.pledges p where p.invasion_id = v.id and p.wizard_id = viewer)) as x
    from wb.invasions v join wb.foes f on f.key = v.foe, lateral (select coalesce(wb.cached_odds('attack', v.id), wb.attack_odds(v)) as o) oo
    where v.outcome is null and v.targets is not null and wb.sees_attack(viewer, v)) s
$function$;

CREATE OR REPLACE FUNCTION wb.resolve_invasion(iid bigint)
 RETURNS wb.invasions
 LANGUAGE plpgsql
AS $function$
declare e jsonb := wb.cfg('econ'); v wb.invasions; f wb.foes; odds jsonb; oc text; t wb.towers; w wb.wizards; tid uuid;
        k double precision := (e->>'stat_k')::float; best double precision := -1; hero_id uuid; hero_name text; helpers text;
        d_mana double precision; d_blades double precision; d_odd double precision; d_lore double precision; messes int[]; hours double precision; nf int; pl record;
        b_luck double precision; b_size double precision; b_scared double precision; b_power double precision; b_ratio double precision; wis double precision := 0; gw double precision := 0; gs double precision := 0; gg double precision := 0;
begin
  select * into v from wb.invasions where id = iid for update;
  if v.outcome is not null then return v; end if;
  select * into f from wb.foes where key = v.foe;
  foreach tid in array coalesce(v.targets, '{}') loop
    perform wb.settle(tid, greatest(v.arrives_at, (select settled_at from wb.towers where wizard_id = tid)));
    wis := greatest(wis, coalesce((wb.tower_stats(tid)->>'wisdom')::float, 0));
    -- what the gear did, for the result card
    gw := gw + coalesce((wb.gear_perks(tid)->>'ward')::float, 0); gg := gg + coalesce((wb.gear_perks(tid)->>'guard')::float, 0);
    gs := gs + coalesce((wb.gear_perks(tid)->>'scare')::float, 0);
  end loop;
  odds := wb.attack_odds(v);
  b_luck := coalesce(v.luck, 1);
  b_size := (odds->>'size')::float * b_luck;
  b_scared := (odds->>'scared')::float * b_luck;
  b_power := (odds->>'power')::float;
  b_ratio := b_power / greatest(1, b_size - b_scared);
  oc := case when b_ratio >= (e->>'rout_at')::float then 'rout'
             when b_ratio >= (e->>'standoff_at')::float then 'standoff' else 'shenanigans' end;
  foreach tid in array coalesce(v.targets, '{}') loop
    select * into t from wb.towers where wizard_id = tid;
    if t.wizard_id is null then continue; end if;
    select * into w from wb.wizards where id = tid;
    select count(*) into nf from wb.floors where wizard_id = tid;
    d_mana := 0; d_odd := 0; d_lore := 0; messes := null; hours := null;
    d_blades := -t.blades * (e->'blades_used'->>oc)::float;
    if oc = 'rout' then d_odd := (e->>'rout_odd')::float + wb.veteran(nf); d_lore := (e->>'rout_lore_per_floor')::float * nf;
    elsif oc = 'standoff' then d_lore := (e->>'standoff_lore_per_floor')::float * nf;
    else
      d_mana := -t.mana * (e->>'mana_stolen')::float;
    end if;
    -- a Standoff leaves one floor Untidy; Shenanigans mess up two floors (more in big towers)
    if (e->'attack_messes'->>oc)::int > 0 then
      select array_agg(idx) into messes from (
        select idx from wb.floors where wizard_id = tid and idx > 0 order by random()
        limit least((e->>'mess_max')::int, (e->'attack_messes'->>oc)::int + case when oc = 'shenanigans' then wb.veteran(nf) else 0 end)) m;
      perform wb.add_mess(tid, m, 1, f.mark, v.arrives_at) from unnest(coalesce(messes, '{}')) m;
      hours := case when messes is not null then wb.mess_hours(tid) end;   -- how long each level lasts
    end if;
    update wb.towers set mana = mana + d_mana, blades = greatest(0, blades + d_blades), odd = odd + d_odd, lore = lore + d_lore,
      tea = case when oc = 'shenanigans' then greatest(0, tea - (e->>'tea_spilled')::float * (1 - least(0.8, wb.def_sum(tid, 'tea_save')))) else tea end
    where wizard_id = tid;
    if wb.tower_defense(tid) > best then best := wb.tower_defense(tid); hero_id := tid; hero_name := w.name; end if;
    insert into wb.raids (invasion_id, wizard_id, defense, active, mana, blades, odd, lore, mess_floor, mess_floors, mess_hours)
    values (iid, tid, wb.tower_defense(tid), true, d_mana, d_blades, d_odd, d_lore, messes[1], messes, hours);
  end loop;
  -- helpers: a thank-you on a Rout, half their Mana back
  for pl in select * from wb.pledges where invasion_id = iid loop
    if oc = 'rout' then update wb.towers set odd = odd + 1, mana = mana + pl.mana * (e->>'pledge_refund')::float where wizard_id = pl.wizard_id; end if;
  end loop;
  -- the chronicle notes it only when someone came to help: that is the news
  select string_agg(z.name, ' and ' order by z.name) into helpers from wb.pledges p join wb.wizards z on z.id = p.wizard_id
    where p.invasion_id = iid and not (p.wizard_id = any(v.targets));
  if helpers is not null then
    insert into wb.chronicle (at, text, kind) values (v.arrives_at,
      format('In this year %s came against the tower of %s, and %s sent help from afar%s', f.name, coalesce(hero_name, 'a wizard'), helpers,
        case oc when 'rout' then ', and the band was put to flight.' when 'standoff' then '. Nobody won, but nobody minded.' else '. It was not enough, and there was a terrible mess.' end), 'help');
  end if;
  update wb.config set value = to_jsonb(least(10, greatest(0.3, (value #>> '{}')::float * (e->'threat_after'->>oc)::float))) where key = 'threat';
  update wb.invasions set size = b_size, power = b_power, scared = b_scared, outcome = oc, hero = hero_id, resolved_at = now(),
    rounds = jsonb_build_object(
      'wisdom',   jsonb_build_object('warned', round(((e->>'attack_warn_minutes')::float + (e->>'attack_warn_per_wisdom')::float * wis)::numeric), 'ward', round(v.ward::numeric, 1)),
      'mischief', jsonb_build_object('scared', round(b_scared::numeric), 'size', round(b_size::numeric)),
      'might',    jsonb_build_object('defense', round((b_power - v.ward)::numeric), 'odds', round(b_ratio::numeric, 2)),
      'luck',     round(b_luck::numeric, 3),
      'gear',     jsonb_build_object('ward', round(gw::numeric), 'guard', round(gg::numeric),
                    'carried', round(least(b_scared, b_size * gs)::numeric),
                    'poured', exists (select 1 from wb.pours x where x.invasion_id = iid)),
      -- the fight at the gate: who struck, how often, and what it did
      'strikes',  (select case when count(*) > 0 then jsonb_build_object('n', count(*), 'power', round(sum(x.power)::numeric),
                     'scared', round(least(b_scared, b_size * sum(x.scare))::numeric), 'who', jsonb_agg(distinct z.name)) end
                   from wb.strikes x join wb.wizards z on z.id = x.wizard_id where x.invasion_id = iid),
      'defenses', (select coalesce(jsonb_agg(jsonb_build_object('name', dk.name, 'round', dk.round, 'tower', z.name) order by dk.ord), '[]')
                   from wb.defenses df join wb.defense_kinds dk on dk.key = df.key join wb.wizards z on z.id = df.wizard_id
                   where df.wizard_id = any(coalesce(v.targets, '{}'))))
  where id = iid returning * into v;
  return v;
end $function$;

