-- Every tower has its own threat (Shawn, Dec 31). One island-wide number used to grow with the strongest tower, so a
-- newcomer met bands sized for a veteran, and after a week nobody could lose. Now each tower's bands follow that tower:
-- wb.towers.threat moves after every attack by how well the tower would have held ALONE, so live strikes, pledges and
-- friends' help never bring bigger bands. It rises slowly and falls faster. wb.config 'threat' is now only a dial for
-- the whole island (normally 1).
update wb.config set value = value || '{
  "threat_track": {"target": 1.35, "up": 0.3, "down": 0.6, "up_max": 1.2, "down_min": 0.6, "min": 0.3},
  "attack_luck": 0.3, "standoff_at": 1.05,
  "blades_used": {"rout": 0.01, "standoff": 0.04, "shenanigans": 0.1},
  "help": {"minutes": 10, "mana_min": 10, "gear": 0.02, "gear_min": 5, "gap": 0.34, "floor": 0.1}
}'::jsonb where key = 'econ';
update wb.config set value = value - 'help_sizes' where key = 'econ';

alter table wb.towers add column if not exists threat double precision not null default 0.6;   -- newcomers get an easy start
-- what an attack did to the size of this tower's next bands (1 = nothing)
alter table wb.raids add column if not exists threat_move double precision not null default 1;

-- small bands are chancier than a Big Bad
create or replace function wb.roll_attack_luck() returns double precision language sql volatile as $function$
  select 1 + coalesce((wb.cfg('econ')->>'attack_luck')::float, 0) * (2 * random() - 1)
$function$;
revoke all on function wb.roll_attack_luck() from public, anon, authenticated;
alter table wb.invasions alter column luck set default wb.roll_attack_luck();

-- how a tower would hold against its own part of a band with nobody watching: no Ward from friends, no strikes, no tea
create or replace function wb.tower_hold(v wb.invasions, tid uuid) returns double precision language plpgsql stable as $function$
begin
  v.id := -1; v.ward := 0; v.targets := array[tid];
  return (wb.attack_odds(v)->>'ratio')::float;
end $function$;
revoke all on function wb.tower_hold(wb.invasions, uuid) from public, anon, authenticated;

-- the change to a tower's threat after it held at ratio r
create or replace function wb.threat_step(r double precision) returns double precision language sql stable as $function$
  select case when q >= 1 then least((k->>'up_max')::float, q ^ (k->>'up')::float) else greatest((k->>'down_min')::float, q ^ (k->>'down')::float) end
  from (select wb.cfg('econ')->'threat_track' k) c, lateral (select greatest(0.01, r) / (k->>'target')::float q) x
$function$;
revoke all on function wb.threat_step(double precision) from public, anon, authenticated;

-- one send of help: sized to what the towers under attack need, priced to what the sender earns. So a newcomer's help
-- is worth as much as a veteran's, and three friends can turn a losing fight.
create or replace function wb.help_offer(wid uuid, o jsonb) returns jsonb language plpgsql stable as $function$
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
revoke all on function wb.help_offer(uuid, jsonb) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION wb.attack_odds(v wb.invasions)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
AS $function$
declare e jsonb := wb.cfg('econ'); part double precision; size double precision := 0; power double precision := 0; scare double precision := 0; tid uuid; nf int; hush double precision := 0; home double precision := 0;
        fo wb.foes; solo boolean;
begin
  select * into fo from wb.foes f where f.key = v.foe;
  solo := coalesce(fo.solo, false);
  foreach tid in array coalesce(v.targets, '{}') loop
    select count(*) into nf from wb.floors where wizard_id = tid;
    -- each tower brings a part sized to its floors and its own threat
    select x.threat into part from wb.towers x where x.wizard_id = tid;
    size := size + ((e->>'foe_base')::float + (e->>'foe_per_floor')::float * nf) * coalesce(part, 1);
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
    if oc = 'rout' and not (pl.wizard_id = any(v.targets)) then
      update wb.towers set odd = odd + 1 where wizard_id = pl.wizard_id;
    end if;
    if oc = 'rout' then update wb.towers set mana = mana + pl.mana * (e->>'pledge_refund')::float where wizard_id = pl.wizard_id; end if;
  end loop;
  -- the chronicle notes it only when someone came to help: that is the news
  select string_agg(z.name, ' and ' order by z.name) into helpers from wb.pledges p join wb.wizards z on z.id = p.wizard_id
    where p.invasion_id = iid and not (p.wizard_id = any(v.targets));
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

CREATE OR REPLACE FUNCTION wb.drill_settled()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
declare big boolean := tg_table_name = 'bigbads';
        who uuid;
begin
  if big then who := new.drill_by; else who := new.targets[1]; end if;
  update wb.chronicle set text = '(A drill) ' || wb.log_line(text), kind = 'tower', wizard_id = who
    where at = new.arrives_at and kind = case when big then 'bigbad' else 'help' end and text not like '(A drill)%';
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.wb_help(spell text, attack bigint, mana integer DEFAULT 0, blades integer DEFAULT 0)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); t wb.towers; v wb.invasions; o jsonb; h jsonb; m int := 0; bl int := 0;
begin
  if w.id is null then return wb.denied(); end if;
  if not wb.allow(w.id::text, 'act', 600, interval '10 minutes') then perform wb.fail('Your apprentices need a breather. Try again in a minute.'); end if;
  perform wb.invasion_tick();
  t := wb.settle(w.id);
  if t.wizard_id is null then perform wb.fail('Choose where your tower will stand first.'); end if;
  select * into v from wb.invasions where id = attack for update;
  if v.id is null or v.outcome is not null then perform wb.fail('That fight is already over.'); end if;
  if not wb.sees_attack(w.id, v) then perform wb.fail('Nobody can see that band yet.'); end if;
  if exists (select 1 from wb.pledges p where p.invasion_id = v.id and p.wizard_id = w.id) then perform wb.fail('You have already helped against this one. The rest is up to everybody else.'); end if;
  -- the caller only says which kind; the size and the price are worked out here
  o := wb.attack_odds(v); h := wb.help_offer(w.id, o);
  if coalesce(wb_help.mana, 0) > 0 then m := (h->>'mana')::int; elsif coalesce(wb_help.blades, 0) > 0 then bl := (h->>'gear')::int; end if;
  if m + bl < 1 then perform wb.fail('You have nothing to send.'); end if;
  if floor(t.mana) < m then perform wb.fail(format('That takes %s Mana, and you have %s.', m, floor(t.mana))); end if;
  if floor(t.blades) < bl then perform wb.fail(format('That takes %s gear, and you have %s.', bl, floor(t.blades))); end if;
  update wb.towers tw set mana = tw.mana - m, blades = tw.blades - bl where tw.wizard_id = w.id;
  insert into wb.pledges (invasion_id, wizard_id, mana, blades) values (v.id, w.id, m, bl);
  update wb.invasions i set ward = i.ward + (h->>'ward')::float where i.id = v.id;
  delete from wb.odds_cache c where c.kind = 'attack' and c.id = v.id;
  return wb.attacks_view(w.id);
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
      -- what one send of help costs this viewer (one each per band)
      'help', wb.help_offer(viewer, o),
      'helped', (select json_build_object('mana', p.mana, 'blades', p.blades) from wb.pledges p where p.invasion_id = v.id and p.wizard_id = viewer)) as x
    from wb.invasions v join wb.foes f on f.key = v.foe, lateral (select coalesce(wb.cached_odds('attack', v.id), wb.attack_odds(v)) as o offset 0) oo
    where v.outcome is null and v.targets is not null and wb.sees_attack(viewer, v)) s
$function$;

CREATE OR REPLACE FUNCTION wb.bench_view(wid uuid)
 RETURNS json
 LANGUAGE sql
 STABLE
AS $function$
  select json_build_object(
    'founder', true,
    'attacks', coalesce((select json_agg(json_build_object('id', i.id, 'foe', f.name, 'arrives_at', i.arrives_at, 'drill', i.drill) order by i.arrives_at)
                 from wb.invasions i join wb.foes f on f.key = i.foe where i.outcome is null and wid = any(i.targets)), '[]'),
    'bigbads', coalesce((select json_agg(json_build_object('id', b.id, 'name', v.name, 'arrives_at', b.arrives_at, 'drill', b.drill,
                   'wave', wb.siege_wave(b), 'waves', (wb.cfg('econ')->>'siege_waves')::int, 'herald_waves', (wb.cfg('econ')->>'herald_waves')::int) order by b.arrives_at)
                 from wb.bigbads b cross join lateral wb.bb_words(b) v where b.outcome is null and (b.drill_by is null or b.drill_by = wid)), '[]'),
    'threat', (select t.threat from wb.towers t where t.wizard_id = wid), 'bb_threat', wb.cfg('bb_threat'))
$function$;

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
    'helpers', (select json_agg(z.name order by z.name) from wb.pledges p join wb.wizards z on z.id = p.wizard_id
                where p.invasion_id = v.id and not (p.wizard_id = any(coalesce(v.targets, '{}')))),
    'hero', (select name from wb.wizards where id = v.hero),
    'story', case v.outcome when 'rout' then format(f.rout, coalesce((select name from wb.wizards where id = v.hero), 'Somebody'))
                            when 'standoff' then f.standoff else f.mess end)
  from wb.raids r join wb.invasions v on v.id = r.invasion_id join wb.foes f on f.key = v.foe
  where r.wizard_id = wid order by v.arrives_at desc limit 1
$function$;

CREATE OR REPLACE FUNCTION wb.rules()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$
  select jsonb_build_object(
    'moods', jsonb_build_object('calm', (e#>>'{teacups,calm}')::float, 'fine', (e#>>'{teacups,fine}')::float, 'jittery', (e#>>'{teacups,jittery}')::float),
    'tidy_mana', (e->>'tidy_mana')::int,
    'help', '[]'::jsonb,   -- for tabs opened before each band carried its own price (wb.help_offer)
    'waves', (e->>'siege_waves')::int, 'herald_waves', (e->>'herald_waves')::int, 'boss_bars', (e->>'siege_waves')::int - (e->>'herald_waves')::int,
    'siege_minutes', round(wb.wave_start((e->>'siege_waves')::int + 1)::numeric / 60)::int, 'boss_minutes', round(wb.wave_start((e->>'herald_waves')::int + 1)::numeric / 60)::int,
    'bonus_max', (e#>>'{bonus,max}')::int, 'bonus_odd', (e#>>'{bonus,odd_every}')::int,
    'feast_pct', round((e->>'bb_feast_pct')::numeric * 100), 'feast_hours', (e->>'bb_feast_hours')::int,
    'rally_pct', round((e->>'rally')::numeric * 100), 'rally_each_pct', round((e->>'rally_each')::numeric * 100),
    'gear', e->'gear',
    'clock', wb.cfg('clock'),
    'power', e->'power',
    -- numbers the page prints in its own words (CLAUDE.md rule 11)
    'stat_k', (e->>'stat_k')::float, 'rout_at', (e->>'rout_at')::float, 'standoff_at', (e->>'standoff_at')::float,
    'attack_warn_minutes', (e->>'attack_warn_minutes')::int, 'chat_after_minutes', (e->>'chat_after_minutes')::int,
    'floors_per_defense', (e->>'floors_per_defense')::int, 'plot_gap', (wb.cfg('plot_gap') #>> '{}')::int,
    'attack_live_minutes', round((e->>'attack_live_s')::numeric / 60)::int, 'band_max_towers', (e->>'band_max_towers')::int,
    'rally_cap', (e->>'rally_cap')::int,
    -- visit days until a floor reaches level 5 (wb.level_for)
    'level5_days', ceil(5 ^ (e->>'level_exp')::numeric - 0.5)::int)
  from (select wb.cfg('econ') e) c
$function$;

CREATE OR REPLACE FUNCTION wb.build_digests(at timestamp with time zone DEFAULT now())
 RETURNS integer
 LANGUAGE plpgsql
AS $function$
declare r record; n int := 0; subs text[]; bodies text[]; letters int; tsig text[]; ttxt text[]; ntags int; hs text[]; hb text[]; total int; body text := '';
        awake boolean := extract(hour from at at time zone 'America/Los_Angeles') between 7 and 22;
begin
  -- nothing goes to wizards who stopped the mail (or the letters), and nothing waits past 3 days
  delete from wb.mailbag b where b.created_at < at - interval '3 days'
    or not exists (select 1 from wb.emails e where e.wizard_id = b.wizard_id and e.confirmed and e.level <> 'none'
                   and (b.kind = 'alert' or e.level = 'letters'))
    -- a notice the moderators hid takes its tags with it
    or b.kind = 'tag' and exists (select 1 from wb.posts p where p.id = b.post_id and p.hidden)
    -- a one-hour warning that couldn't go out within the hour is no use tomorrow
    or b.urgent and b.created_at < at - interval '1 hour';
  for r in
    select e.wizard_id, e.email, e.token, s.sent from wb.emails e
      cross join lateral (select exists (select 1 from wb.outbox o where o.to_email = e.email and o.kind = 'digest'
                                          and wb.pacific_day(o.created_at) = wb.pacific_day(at)) as sent) s
    where exists (select 1 from wb.mailbag b where b.wizard_id = e.wizard_id and b.ready_at <= at and (awake or b.urgent)
                  -- once today's bundle has gone, only the one-hour Big Bad warning may fly, on its own
                  and (not s.sent or b.urgent))
    for update of e skip locked
  loop
    -- the one-hour warning leads, then the alerts in the order they came, then letters, then tags.
    -- A snail-post notice's tag waits until the snail arrives.
    with taken as (delete from wb.mailbag b where b.wizard_id = r.wizard_id and b.ready_at <= at and (not r.sent or b.urgent) returning b.*)
    select coalesce(array_agg(t.subject order by t.urgent desc, t.id) filter (where t.kind = 'alert'), '{}'),
           coalesce(array_agg(t.body order by t.urgent desc, t.id) filter (where t.kind = 'alert'), '{}'),
           count(*) filter (where t.kind = 'letter'),
           coalesce(array_agg(t.subject order by t.id) filter (where t.kind = 'tag'), '{}'),
           coalesce(array_agg(t.body order by t.id) filter (where t.kind = 'tag'), '{}'),
           coalesce(array_agg(t.subject order by t.id) filter (where t.kind = 'help'), '{}'),
           coalesce(array_agg(t.body order by t.id) filter (where t.kind = 'help'), '{}')
      into subs, bodies, letters, tsig, ttxt, hs, hb from taken t;
    if letters > 0 then
      subs := subs || case when letters = 1 then 'A paper dragon has landed on your tower'
                           else letters || ' paper dragons have landed on your tower' end;
      bodies := bodies || (case when letters = 1 then 'A sealed letter is' else letters || ' sealed letters are' end
                           || E' waiting for you at your tower.\n\nhttps://wizardblades.com/play/');
    end if;
    -- everybody's help while they were out makes one item
    if cardinality(hs) > 0 then
      subs := subs || case when cardinality(hs) = 1 then hs[1] || ' helped defend your tower' else 'Your neighbours helped defend your tower' end;
      bodies := bodies || (array_to_string(hb[1:5], E'\n\n') || case when cardinality(hb) > 5 then format(E'\n\n...and %s more.', cardinality(hb) - 5) else '' end || E'\n\nhttps://wizardblades.com/play/');
    end if;
    ntags := coalesce(cardinality(tsig), 0);
    if ntags = 1 then
      subs := subs || (tsig[1] || ' tagged you on the Notice Board');
      bodies := bodies || ('"' || ttxt[1] || E'"\n\nhttps://wizardblades.com/play/');
    elsif ntags > 1 then
      subs := subs || ('You were tagged ' || ntags || ' times on the Notice Board');
      select string_agg(format('%s: "%s"', tsig[i], ttxt[i]), E'\n\n' order by i)
             || case when ntags > 8 then format(E'\n\n...and %s more.', ntags - 8) else '' end
             || E'\n\nhttps://wizardblades.com/play/'
        into body from generate_series(1, least(ntags, 8)) i;
      bodies := bodies || body;
    end if;
    total := coalesce(array_length(subs, 1), 0);
    if total = 0 then continue; end if;
    if total = 1 then body := bodies[1];
    else
      select format(E'The crows bring %s messages today.\n\n', total)
             || string_agg('~~~ ' || subs[i] || E' ~~~\n\n' || bodies[i], E'\n\n\n' order by i)
        into body from generate_series(1, total) i;
    end if;
    insert into wb.outbox (to_email, subject, body, kind) values (r.email,
      subs[1] || case when total > 1 then format(' (and %s more)', total - 1) else '' end,
      body || case when r.sent then E'\n\nThe crows fly at most once a day, but a Big Bad an hour away is worth a second trip.'
                   else E'\n\nThe crows fly at most once a day. Anything else waits for the next bundle.' end
           || format(E'\nTo change which mail the crows bring, or stop them: https://wizardblades.com/play/mail.html?t=%s', r.token),
      case when r.sent then 'warning' else 'digest' end);
    n := n + 1;
  end loop;
  return n;
end $function$;

CREATE OR REPLACE FUNCTION wb.battle_health(total double precision, fled double precision, dealt double precision, thrown double precision, stood double precision, far double precision, outcome text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$
  select jsonb_build_object(
    'foe', round((case when outcome = 'rout' then 0 when outcome is not null then greatest(0.01, foe) else foe end)::numeric, 3),
    'tower', round((case when outcome = 'shenanigans' then 0 else greatest(0.01, tower) end)::numeric, 3),
    -- the share of the attacker's bar that left on its own feet
    'fled', round((least(1, fled / greatest(1, total)))::numeric, 3),
    'dealt', round(dealt::numeric, 1), 'thrown', round(thrown::numeric, 1), 'held', round(least(thrown, stood)::numeric, 1))
  from (select greatest(0, 1 - (dealt / (e->>'rout_at')::float + fled) / greatest(1, total)) as foe,
               1 - least(1, greatest(0, far)) * least(1, greatest(0, (e->>'rout_at')::float - stood / greatest(0.001, thrown)) / ((e->>'rout_at')::float - (e->>'standoff_at')::float)) as tower
        from (select wb.cfg('econ') e) c) h
$function$;


alter table wb.mailbag drop constraint if exists mailbag_kind_check;
alter table wb.mailbag add constraint mailbag_kind_check check (kind in ('alert', 'letter', 'tag', 'help'));

-- the island dial goes back to 1, and every tower starts with bands that suit it, a little on the easy side
update wb.config set value = '1.0' where key = 'threat';
update wb.towers t set threat = greatest(0.5, 0.6 * x.r / 1.5)
  from (select tw.wizard_id, wb.tower_hold(jsonb_populate_record(null::wb.invasions, '{"foe": "knights"}'), tw.wizard_id) r from wb.towers tw) x
  where x.wizard_id = t.wizard_id;
