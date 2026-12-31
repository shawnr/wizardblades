-- Cast at a friend's gate. Anyone who can see a band after somebody else can throw a few spells at it, each once,
-- from the moment it is spotted until it lands. It counts like a strike at the gate, it is thanked like any other
-- help, and the friend hears about it.
update wb.config set value = value || '{"throws": 3}' where key = 'econ';

-- the spells this wizard could throw at somebody else's band: their three hardest to find, and which have gone
create or replace function wb.throw_offer(viewer uuid, v wb.invasions) returns jsonb language sql stable as $function$
  select case when not (viewer = any(v.targets)) and exists (select 1 from wb.towers t where t.wizard_id = viewer) then
    (select coalesce(jsonb_agg(jsonb_build_object('key', k.key, 'name', k.name, 'thrown', exists (select 1 from wb.strikes x where x.invasion_id = v.id and x.wizard_id = viewer and x.spell = k.key)) order by k.min_level desc, k.ord desc), '[]')
     from (select s.* from wb.spell_kinds s where s.gear is null and wb.strike_ok(s.effect) and wb.spell_level(viewer, s) > 0
           order by s.min_level desc, s.ord desc limit (wb.cfg('econ')->>'throws')::int) k) end
$function$;
-- everyone who helped the towers under a band and isn't under it themselves
create or replace function wb.band_helpers(v wb.invasions) returns setof uuid language sql stable as $function$
  select h.id from (select p.wizard_id as id from wb.pledges p where p.invasion_id = v.id union select x.wizard_id from wb.strikes x where x.invasion_id = v.id) h
  where not (h.id = any(coalesce(v.targets, '{}')))
$function$;
revoke all on function wb.throw_offer(uuid, wb.invasions), wb.band_helpers(wb.invasions) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.wb_strike(spell text, key text, band bigint)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); v wb.invasions; sk wb.spell_kinds; last timestamptz; r jsonb; live_s double precision := (wb.cfg('econ')->>'attack_live_s')::float; home boolean;
begin
  if w.id is null then return wb.denied(); end if;
  if not wb.allow(w.id::text, 'act', 600, interval '10 minutes') then perform wb.fail('Your apprentices need a breather. Try again in a minute.'); end if;
  perform wb.invasion_tick();
  select * into v from wb.invasions inv where inv.id = band and inv.outcome is null and inv.targets is not null and wb.sees_attack(w.id, inv);
  home := w.id = any(v.targets);
  if v.id is null then perform wb.fail('That band has gone. The tower will tell you how it went.'); end if;
  if not home and not exists (select 1 from wb.towers t where t.wizard_id = w.id) then perform wb.fail('Choose where your tower will stand first.'); end if;
  if home and now() < v.arrives_at - make_interval(secs => live_s) then perform wb.fail('The band isn''t at the gate yet. It will be soon.'); end if;
  if now() >= v.arrives_at then perform wb.fail('Too late: the fight is being settled.'); end if;
  select * into sk from wb.spell_kinds k where k.key = wb_strike.key;
  if sk.key is null then perform wb.fail('Nobody here knows that spell.'); end if;
  if wb.spell_level(w.id, sk) = 0 then
    perform wb.fail(case when sk.gear is not null then format('Your Arsenal needs some %s for %s.', (select g->>'many' from jsonb_array_elements(wb.cfg('econ')#>'{gear,kinds}') g where g->>'key' = sk.gear), sk.name)
                         else format('Your floors have not found %s yet.', sk.name) end);
  end if;
  if not wb.strike_ok(sk.effect) then perform wb.fail(format('%s won''t help in a fight at the gate. Save it for the Big Bad.', sk.name)); end if;
  perform pg_advisory_xact_lock(hashtext('strike:' || w.id::text));   -- before the recharge check
  -- at a friend's gate: a few spells, each of them once
  if not home then
    if sk.gear is not null then perform wb.fail('That only reaches your own gate. Throw a spell instead.'); end if;
    if exists (select 1 from wb.strikes x where x.invasion_id = v.id and x.wizard_id = w.id and x.spell = sk.key) then perform wb.fail(format('They have already seen your %s.', sk.name)); end if;
    if (select count(*) from wb.strikes x where x.invasion_id = v.id and x.wizard_id = w.id) >= (wb.cfg('econ')->>'throws')::int then
      perform wb.fail('You have thrown all you can at this one. The rest is up to everybody else.'); end if;
  end if;
  select max(x.cast_at) into last from wb.strikes x where x.invasion_id = v.id and x.wizard_id = w.id and x.spell = sk.key;
  if last is not null and last + make_interval(secs => wb.recharge_s(w.id, sk)) > now() then
    perform wb.fail(format('%s is still coming back: %s more seconds.', sk.name, ceil(extract(epoch from last + make_interval(secs => wb.recharge_s(w.id, sk)) - now()))::int));
  end if;
  r := wb.strike_of(w.id, sk, v);
  insert into wb.strikes (invasion_id, wizard_id, n, spell, as_spell, power, scare)
    values (v.id, w.id, coalesce((select max(x.n) from wb.strikes x where x.invasion_id = v.id and x.wizard_id = w.id), 0) + 1, sk.key, r->>'as', (r->>'power')::float, (r->>'scare')::float);
  delete from wb.odds_cache c where c.kind = 'attack' and c.id = v.id;   -- the odds on the card move with every strike
  return wb.tower_view(w.id, w.id);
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
      'health', case when viewer = any(v.targets) and now() >= v.arrives_at - make_interval(secs => (wb.cfg('econ')->>'attack_live_s')::float) and now() < v.arrives_at
                  then wb.attack_health(v, o) end,
      -- the spells they could throw at a band after somebody else
      'throw', wb.throw_offer(viewer, v),
      -- what one send of help costs this viewer (one each per band)
      'help', wb.help_offer(viewer, o),
      'helped', (select json_build_object('mana', p.mana, 'blades', p.blades) from wb.pledges p where p.invasion_id = v.id and p.wizard_id = viewer)) as x
    from wb.invasions v join wb.foes f on f.key = v.foe, lateral (select coalesce(wb.cached_odds('attack', v.id), wb.attack_odds(v)) as o offset 0) oo
    where v.outcome is null and v.targets is not null and wb.sees_attack(viewer, v)) s
$function$;

CREATE OR REPLACE FUNCTION wb.resolve_invasion(iid bigint)
 RETURNS wb.invasions
 LANGUAGE plpgsql
AS $function$
declare e jsonb := wb.cfg('econ'); v wb.invasions; f wb.foes; odds jsonb; oc text; t wb.towers; w wb.wizards; tid uuid;
        k double precision := (e->>'stat_k')::float; best double precision := -1; hero_id uuid; hero_name text; helpers text;
        d_mana double precision; d_blades double precision; d_odd double precision; d_lore double precision; messes int[]; hours double precision; nf int; pl record;
        b_luck double precision; b_size double precision; b_scared double precision; b_power double precision; b_ratio double precision; moves jsonb := '{}'; wis double precision := 0; gw double precision := 0; gs double precision := 0; gg double precision := 0;
begin
  select * into v from wb.invasions where id = iid for update;
  if v.outcome is not null then return v; end if;
  select * into f from wb.foes where key = v.foe;
  foreach tid in array coalesce(v.targets, '{}') loop
    perform wb.settle(tid, greatest(v.arrives_at, (select settled_at from wb.towers where wizard_id = tid)));
    -- the size of this tower's next bands, from how it would have held alone. A drill changes nothing.
    if not v.drill then moves := moves || jsonb_build_object(tid::text, wb.threat_step(wb.tower_hold(v, tid))); end if;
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
      threat = greatest((e#>>'{threat_track,min}')::float, threat * coalesce((moves->>tid::text)::float, 1)),
      tea = case when oc = 'shenanigans' then greatest(0, tea - (e->>'tea_spilled')::float * (1 - least(0.8, wb.def_sum(tid, 'tea_save')))) else tea end
    where wizard_id = tid;
    if wb.tower_defense(tid) > best then best := wb.tower_defense(tid); hero_id := tid; hero_name := w.name; end if;
    insert into wb.raids (invasion_id, wizard_id, defense, active, mana, blades, odd, lore, mess_floor, mess_floors, mess_hours, threat_move)
    values (iid, tid, wb.tower_defense(tid), true, d_mana, d_blades, d_odd, d_lore, messes[1], messes, hours, coalesce((moves->>tid::text)::float, 1));
  end loop;
  -- helpers: a thank-you on a Rout, half their Mana back
  for pl in select * from wb.pledges where invasion_id = iid loop
    if oc = 'rout' then update wb.towers set mana = mana + pl.mana * (e->>'pledge_refund')::float where wizard_id = pl.wizard_id; end if;
  end loop;
  if oc = 'rout' then update wb.towers set odd = odd + 1 where wizard_id in (select wb.band_helpers(v)); end if;
  -- the chronicle notes it only when someone came to help: that is the news
  select string_agg(z.name, ' and ' order by z.name) into helpers from wb.wizards z where z.id in (select wb.band_helpers(v));
  if helpers is not null then
    insert into wb.chronicle (at, text, kind) values (v.arrives_at,
      format('%s came against the tower of %s, and %s sent help from afar%s', f.name, coalesce(hero_name, 'a wizard'), helpers,
        case oc when 'rout' then ', and the band was put to flight.' when 'standoff' then '. Nobody won, but nobody minded.' else '. It was not enough, and there was a terrible mess.' end), 'help');
    -- a wizard who isn't around reads about it in the next bundle of mail
    if not v.drill then
      insert into wb.mailbag (wizard_id, kind, subject, body)
        select z.id, 'help', helpers, format('%s came for your tower while you were out, and %s sent help. %s', f.name, helpers,
          case oc when 'rout' then 'They ran for it.' when 'standoff' then 'It ended in a Standoff.' else 'It ended in Shenanigans anyway, but they tried.' end)
        from wb.wizards z where z.id = any(v.targets) and z.last_seen < now() - interval '6 hours';
    end if;
  end if;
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

CREATE OR REPLACE FUNCTION wb.last_raid(wid uuid)
 RETURNS json
 LANGUAGE sql
 STABLE
AS $function$
  select json_build_object('id', v.id, 'foe', f.key, 'name', f.name, 'solo', f.solo, 'outcome', v.outcome, 'at', v.arrives_at,
    'mana', r.mana, 'blades', r.blades, 'odd', r.odd, 'lore', r.lore, 'mess_floor', r.mess_floor, 'active', r.active,
    'mess_floors', coalesce(r.mess_floors, case when r.mess_floor is not null then array[r.mess_floor] end),
    'mess_hours', round(r.mess_hours::numeric, 1), 'rounds', v.rounds, 'next', case when r.threat_move > 1.02 then 1 when r.threat_move < 0.98 then -1 else 0 end,
    'size', round(coalesce(v.size, 0)::numeric), 'scared', round(coalesce(v.scared, 0)::numeric), 'power', round(coalesce(v.power, 0)::numeric),
    'health', wb.battle_health(coalesce(v.size, 0), coalesce(v.scared, 0), coalesce(v.power, 0), coalesce(v.size - v.scared, 0), coalesce(v.power, 0), 1, v.outcome),
    'with', (select json_agg(z.name order by z.name) from unnest(v.targets) u join wb.wizards z on z.id = u where u <> wid),
    'helpers', (select json_agg(z.name order by z.name) from wb.wizards z where z.id in (select wb.band_helpers(v))),
    'hero', (select name from wb.wizards where id = v.hero),
    'story', case v.outcome when 'rout' then format(f.rout, coalesce((select name from wb.wizards where id = v.hero), 'Somebody'))
                            when 'standoff' then f.standoff else f.mess end)
  from wb.raids r join wb.invasions v on v.id = r.invasion_id join wb.foes f on f.key = v.foe
  where r.wizard_id = wid order by v.arrives_at desc limit 1
$function$;

CREATE OR REPLACE FUNCTION wb.welcome(w wb.wizards)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$
  select jsonb_build_object('days', floor(extract(epoch from w.back_at - w.away_from) / 86400)::int,
    -- a floor finished while they were gone is only set down when the tower is next looked at, so allow it a moment
    'floors', (select coalesce(jsonb_agg(f.kind order by f.idx), '[]') from wb.floors f where f.wizard_id = w.id and f.idx > 0 and f.built_at > w.away_from and f.built_at <= w.back_at + interval '10 seconds'),
    'bands', (select coalesce(jsonb_object_agg(q.outcome, q.n), '{}') from (select v.outcome, count(*) as n from wb.raids r join wb.invasions v on v.id = r.invasion_id
        where r.wizard_id = w.id and v.arrives_at > w.away_from and v.arrives_at <= w.back_at and v.outcome is not null group by 1) q),
    'bigbads', (select coalesce(jsonb_agg(jsonb_build_object('name', (wb.bb_words(b)).name, 'outcome', b.outcome, 'hero', (select z.name from wb.wizards z where z.id = b.hero)) order by b.arrives_at), '[]')
        from wb.bigbads b where b.outcome is not null and not b.drill and b.arrives_at > w.away_from and b.arrives_at <= w.back_at),
    -- who looked after the place: helped at the gate, sent Tea, or sent a gift
    'helped', (select coalesce(jsonb_agg(jsonb_build_object('name', q.name, 'how', q.how) order by q.name), '[]') from (
        select z.name, jsonb_agg(distinct h.how) as how from (
          select wb.band_helpers(v) as id, 'gate' as how from wb.invasions v
            where w.id = any(v.targets) and v.arrives_at > w.away_from and v.arrives_at <= w.back_at
          union all select t.from_id, 'tea' from wb.tea_pots t where t.to_id = w.id and t.at > w.away_from and t.at <= w.back_at
          union all select s.from_id, 'gift' from wb.sent_items s join wb.shop_items i on i.key = s.item where s.to_id = w.id and i.kind = 'gift' and s.at > w.away_from and s.at <= w.back_at) h
        join wb.wizards z on z.id = h.id where z.id <> w.id group by z.name) q),
    'newcomers', (select count(*) from wb.wizards z join wb.towers t on t.wizard_id = z.id where t.placed_at > w.away_from and t.placed_at <= w.back_at and z.id <> w.id))
  where w.away_from is not null and w.back_at > now() - make_interval(hours => (wb.cfg('econ')#>>'{welcome,hours}')::int)
$function$;
