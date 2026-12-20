-- Arsenal part 2 (Shawn, Dec 19 2026): each kind of gear leans toward one round of the fight, and each has its own study.
-- Small nudges only: gear perks add a little to the Ward, the scare, the tower's toughness and help's reach. Nothing
-- here makes a loss bigger, and the Arsenal total still counts in the Might round exactly as before.

update wb.config set value = jsonb_set(value, '{gear}', value->'gear' || '{
    "study_pct": 0.15,
    "perks": {
      "ward":  {"gear": ["wandsword", "tea"], "per_sqrt": 1.5},
      "scare": {"gear": ["carpet"], "per_sqrt": 0.004, "max": 0.1},
      "guard": {"gear": ["hat"], "per_sqrt": 1.5},
      "reach": {"gear": ["broom"], "per_sqrt": 5}
    }}'::jsonb)
where key = 'econ';
-- what each kind does in a fight, in words (no numbers: players work it out)
update wb.config set value = jsonb_set(value, '{gear,kinds}', (
  select jsonb_agg(k || jsonb_build_object('perk', case k->>'key'
      when 'swordstaff' then 'The backbone of every fight.'
      when 'wandsword' then 'Helps hold the Ward when a band turns up.'
      when 'broom' then 'Carries your help further across the map.'
      when 'carpet' then 'Carries a few attackers off somewhere else entirely.'
      when 'tea' then 'Helps hold the Ward: nobody sleeps through an attack after a cup of this.'
      when 'hat' then 'Makes the tower a little harder to knock about.' end,
    'study', 'gear_' || (k->>'key')) order by ord)
  from jsonb_array_elements(value#>'{gear,kinds}') with ordinality x(k, ord)))
where key = 'econ';

-- a study can need a floor before the scribes will touch it
alter table wb.upgrades add column if not exists needs text[] not null default '{}';
insert into wb.upgrades (key, ord, name, does, max, needs) values
  ('gear_swordstaff', 9,  'Sword-Staff Drills',   'Forges hammer out 15% more sword-staffs a level.',                           4, '{forge}'),
  ('gear_wandsword',  10, 'Pointy End Theory',    'Workshops tinker 15% more wand-swords a level.',                             4, '{workshop}'),
  ('gear_broom',      11, 'Broom Bristle Drills', 'Rooftops launch 15% more battle brooms a level.',                            4, '{rooftop}'),
  ('gear_carpet',     12, 'Carpet Beating',       'Laundries beat 15% more flying war carpets into shape a level.',             4, '{laundry}'),
  ('gear_tea',        13, 'Steeping Theory',      'Kitchens, Tea Rooms and Pantries stew 15% more dangerously bitter tea a level.', 4, '{kitchen,tearoom,pantry}'),
  ('gear_hat',        14, 'Hat Hardening',        'The Hat Room pads 15% more battle hats a level.',                            4, '{hatroom}')
on conflict (key) do nothing;

-- what a tower's gear adds to each round: the square root of each pile, so the first pieces count most
create or replace function wb.gear_perks(wid uuid) returns jsonb language sql stable as $$
  select coalesce(jsonb_object_agg(p.key, case when p.value ? 'max'
           then least((p.value->>'max')::float, (p.value->>'per_sqrt')::float * sqrt(n.n)) else (p.value->>'per_sqrt')::float * sqrt(n.n) end), '{}')
  from wb.towers t, wb.cfg('econ') e, jsonb_each(e#>'{gear,perks}') p,
       lateral (select coalesce(sum((wb.gear_fit(t.gear, t.blades)->>gk)::float), 0) as n from jsonb_array_elements_text(p.value->'gear') gk) n
  where t.wizard_id = wid
$$;
revoke all on function wb.gear_perks(uuid) from public, anon, authenticated;

-- wb.rates: a gear's study makes its floors make more of it
CREATE OR REPLACE FUNCTION wb.rates(t wb.towers, kinds text[], st jsonb, school text, named integer, upto timestamp with time zone DEFAULT now())
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
AS $function$
declare e jsonb := wb.cfg('econ'); k double precision := (e->>'stat_k')::float; tc jsonb := e->'teacups';
        here int := greatest(0, named - coalesce(t.tea_away, 0) + coalesce(t.tea_guests, 0));
        cap int := (e->>'floor_staff')::int; workers double precision := t.minions + here;
        aff text := wb.affinity(school); left_ double precision := workers;
        staff double precision[] := '{}'; s double precision; a double precision; i int;
        mood double precision; mess_pts int := 0; threat text := wb.mood_threat(t.wizard_id, upto);
        comfort double precision := wb.comfort(kinds); dread double precision := wb.dread(t.wizard_id, upto); relief double precision := wb.relief(t.wizard_id, upto); roof double precision := 1; tinker double precision := 1; lv jsonb := coalesce(t.levels, '{}'); pages double precision := 0;
        mana double precision := 0; lore double precision := 0; odd double precision := 0; blades double precision := 0;
        g jsonb := '{}'; gsum double precision; c double precision; gk text; cg double precision;
        sp double precision := coalesce((e#>>'{gear,study_pct}')::float, 0);
        mk jsonb := coalesce((select jsonb_object_agg(gf, gq->>'key') from jsonb_array_elements(e#>'{gear,kinds}') gq, jsonb_array_elements_text(gq->'from') gf), '{}');
        gall jsonb := coalesce(e#>'{gear,all}', '[]');
        brew double precision := 0; drink double precision; target double precision; recruit double precision := 0; idle double precision;
        wis double precision := 1 + k*(st->>'wisdom')::float; men double precision := 1 + k*(st->>'mending')::float;
        mig double precision := 1 + k*(st->>'might')::float; mis double precision := 1 + k*(st->>'mischief')::float;
        lvls int[] := coalesce(nullif(current_setting('wb.lvls', true), '')::int[],   -- wb.settle works these out once for all its steps
          wb.floor_levels(t.wizard_id));
        grow double precision := coalesce((e->>'level_bonus')::float, 0);
        mus timestamptz[] := (select array_agg(f.mess_until order by f.idx) from wb.floors f where f.wizard_id = t.wizard_id);
        fade double precision := 3600 * (e->>'mess_fade_h')::float / men; works double precision[] := '{}';
        fe double precision := case when t.feast_until > upto then 1 + (e->>'bb_feast_pct')::float else 1 end;
        fx jsonb := (select coalesce(jsonb_agg(si.effect), '[]') from wb.sent_items s join wb.shop_items si on si.key = s.item
                     where s.to_id = t.wizard_id and s.at <= upto and s.until > upto);
        x jsonb; px jsonb := '{}'; kx jsonb := '{}'; hx jsonb := '{}'; bx double precision := 1; kk text;
begin
  -- pranks and gifts in effect: a share more of some resource or floor, a trickle per hour, better brewing
  for x in select * from jsonb_array_elements(fx) loop
    for kk in select jsonb_object_keys(coalesce(x->'pct', '{}')) loop px := px || jsonb_build_object(kk, coalesce((px->>kk)::float, 0) + (x->'pct'->>kk)::float); end loop;
    for kk in select jsonb_object_keys(coalesce(x->'kind', '{}')) loop kx := kx || jsonb_build_object(kk, coalesce((kx->>kk)::float, 0) + (x->'kind'->>kk)::float); end loop;
    for kk in select jsonb_object_keys(coalesce(x->'per_hour', '{}')) loop hx := hx || jsonb_build_object(kk, coalesce((hx->>kk)::float, 0) + (x->'per_hour'->>kk)::float); end loop;
    bx := bx + coalesce((x->>'brew')::float, 0);
  end loop;
  -- a messy floor works less, and a Disaster not at all
  for i in 1..coalesce(array_length(kinds, 1), 0) loop
    works := works || (e->'mess_work'->>wb.mess_level(mus[i], upto, fade))::float;
    mess_pts := mess_pts + wb.mess_level(mus[i], upto, fade);
  end loop;
  -- Mood: mostly the Tea, partly cosy floors and a tidy tower, less any Dread of trouble on the way. Happy apprentices work faster.
  mood := 0.6 + 0.6 * wb.mood_level(t.tea, mess_pts, comfort, dread, relief);
  for i in 1..coalesce(array_length(kinds, 1), 0) loop
    s := least(cap, greatest(0, left_)); staff := staff || s; left_ := left_ - s;
  end loop;
  idle := greatest(0, left_);
  -- the rooftop lifts everything a little
  for i in 1..coalesce(array_length(kinds, 1), 0) loop
    if kinds[i] = 'rooftop' then roof := roof + (e->>'rooftop')::float * staff[i] * works[i] * (case when aff = 'rooftop' then (e->>'affinity')::float else 1 end); end if;
  end loop;
  for i in 1..coalesce(array_length(kinds, 1), 0) loop
    s := staff[i]; a := (case when kinds[i] = aff then (e->>'affinity')::float else 1 end) * (1 + grow * (coalesce(lvls[i], 1) - 1)) * works[i] * (1 + coalesce((kx->>kinds[i])::float, 0));   -- older floors work better, messy ones worse, pranked ones better
    mana := mana + s * (e->>'mana_per_minion')::float * a * mood * roof;
    if e->'lore' ? kinds[i] then lore := lore + s * (e->'lore'->>kinds[i])::float * a * mood * roof * wis; end if;
    if tc->'brew' ? kinds[i] then brew := brew + s * (tc->'brew'->>kinds[i])::float * a * men; end if;
    if e->'blades' ? kinds[i] then
      c := s * (e->'blades'->>kinds[i])::float * a * mood * roof * mig;
      -- the Arsenal: each floor makes its own gear; the Armory and Trophy Room a little of everything; each gear's study makes more of it
      if gall ? kinds[i] then
        for gk in select gq->>'key' from jsonb_array_elements(e#>'{gear,kinds}') gq loop
          cg := c / jsonb_array_length(e#>'{gear,kinds}') * (1 + sp * coalesce((lv->>('gear_' || gk))::int, 0));
          blades := blades + cg; g := g || jsonb_build_object(gk, coalesce((g->>gk)::float, 0) + cg);
        end loop;
      elsif mk ? kinds[i] then
        gk := mk->>kinds[i]; cg := c * (1 + sp * coalesce((lv->>('gear_' || gk))::int, 0));
        blades := blades + cg; g := g || jsonb_build_object(gk, coalesce((g->>gk)::float, 0) + cg);
      else blades := blades + c;
      end if;
    end if;
    if e->'odd' ? kinds[i] then odd := odd + s * (e->'odd'->>kinds[i])::float * a * mood * roof * mis; end if;
    if e->'extra_mana' ? kinds[i] then mana := mana + s * (e->'extra_mana'->>kinds[i])::float * a * mood * roof; end if;
    if e->'conjure' ? kinds[i] then recruit := recruit + s * (e->'conjure'->>kinds[i])::float * a * mood * wis; end if;
    if kinds[i] = 'workshop' then tinker := tinker + s * (e->>'workshop')::float * a; end if;
    if kinds[i] in ('library', 'scriptorium') then pages := pages + s * (e#>>'{research,scribe_rate}')::float * a * mood * wis; end if;
  end loop;
  -- a victory feast after a routed Big Bad
  mana := mana * fe; lore := lore * fe; odd := odd * fe; blades := blades * fe;
  mana := mana * (1 + coalesce((px->>'mana')::float, 0)) + coalesce((hx->>'mana')::float, 0) / 60;
  lore := lore * (1 + coalesce((px->>'lore')::float, 0)) + coalesce((hx->>'lore')::float, 0) / 60;
  odd := odd * (1 + coalesce((px->>'odd')::float, 0)) + coalesce((hx->>'odd')::float, 0) / 60;
  blades := blades * (1 + coalesce((px->>'blades')::float, 0)) + coalesce((hx->>'blades')::float, 0) / 60;
  brew := brew * bx;
  -- research upgrades
  mana := mana * (1 + 0.1 * coalesce((lv->>'cauldrons')::int, 0));
  lore := lore * (1 + 0.1 * coalesce((lv->>'quills')::int, 0));
  odd := odd * (1 + 0.15 * coalesce((lv->>'charms')::int, 0));
  tinker := tinker * (1 + 0.15 * coalesce((lv->>'scaffolds')::int, 0));
  if t.conjuring then recruit := recruit + (e->>'conjure_rate')::float * named * mood * wis; end if;
  -- Tea: whoever is on the kettle today, against everyone's thirst. Every floor makes everyone a little
  -- thirstier (more stairs, more chores, more gossip), so a growing tower needs more brewing floors.
  brew := brew * coalesce(t.duty_mult, 1);
  drink := (t.minions * (tc->>'drink_minion')::float + here * (tc->>'drink_named')::float)
           * (1 + (tc->>'thirst_per_floor')::float * coalesce(array_length(kinds, 1), 0))
           * greatest(0, 1 - (tc->>'teapot_cut')::float * coalesce((lv->>'teapot')::int, 0));
  target := case when drink <= 0 then 1 else least(1, brew / drink) end;
  -- towers built before thirst grew with height get a couple of days to catch up
  if upto < t.tea_grace_until then target := greatest(target, (tc->>'grace_floor')::float); end if;
  -- what share of the new gear is which kind
  gsum := (select coalesce(sum(x.gval::float), 0) from jsonb_each_text(g) x(gname, gval));
  if gsum > 0 then g := (select jsonb_object_agg(x.gname, x.gval::float / gsum) from jsonb_each_text(g) x(gname, gval)); end if;
  return jsonb_build_object('mana', mana, 'lore', lore, 'odd', odd, 'blades', blades, 'gear', g,
    'tea', sign(target - t.tea) * least(abs(target - t.tea), (tc->>'drift')::float / 60), 'tea_target', target, 'brew', brew, 'drink', drink, 'minions', recruit,
    'stones', case when t.building is not null and coalesce(array_length(kinds, 1), 0) >= (e->>'builders_after')::int
                   then idle * (e->>'builder_rate')::float * mood * tinker else 0 end, 'tinker', tinker, 'pages', case when t.research is not null then pages else 0 end, 'scribes', pages,
    'staff', to_jsonb(staff), 'idle', idle, 'mood', mood, 'mess_pts', mess_pts, 'threat', threat, 'comfort', comfort, 'dread', dread, 'relief', relief, 'works', to_jsonb(works), 'feast', fe > 1);
end $function$;;

-- wb.attack_odds: the Ward and toughness from gear
CREATE OR REPLACE FUNCTION wb.attack_odds(v wb.invasions)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
AS $function$
declare e jsonb := wb.cfg('econ'); size double precision := 0; power double precision := 0; scare double precision := 0; tid uuid; nf int; hush double precision := 0; home double precision := 0;
        solo boolean := coalesce((select f.solo from wb.foes f where f.key = v.foe), false);
begin
  foreach tid in array coalesce(v.targets, '{}') loop
    select count(*) into nf from wb.floors where wizard_id = tid;
    size := size + (e->>'foe_base')::float + (e->>'foe_per_floor')::float * nf;
    power := power + wb.tower_defense(tid);
    -- wand-swords and bitter tea hold up the Ward; battle hats make the tower harder to knock about
    power := power + coalesce((wb.gear_perks(tid)->>'ward')::float, 0) + coalesce((wb.gear_perks(tid)->>'guard')::float, 0);
    scare := scare + wb.tower_scare(tid);
    hush := greatest(hush, wb.def_sum(tid, 'ward_pct'));   -- a Hush Field makes the Ward count for more
    home := home + wb.def_sum(tid, 'home_ward');            -- Lookout Owls put up a Ward of their own
  end loop;
  power := power + (v.ward + home) * (1 + hush);
  size := greatest(size, 1) * (wb.cfg('threat') #>> '{}')::float;
  scare := least((e->>'scare_max')::float, scare);
  -- one big beast: a little weaker than a band, and harder to spook
  if solo then
    size := size * coalesce((e->>'solo_size')::float, 0.85);
    scare := scare * coalesce((e->>'solo_scare')::float, 0.5);
  end if;
  return jsonb_build_object('size', size, 'scared', size * scare, 'power', power, 'ratio', power / greatest(1, size * (1 - scare)), 'solo', solo);
end $function$;;

-- wb.tower_scare: flying war carpets
CREATE OR REPLACE FUNCTION wb.tower_scare(wid uuid)
 RETURNS double precision
 LANGUAGE plpgsql
 STABLE
AS $function$
declare e jsonb := wb.cfg('econ'); st jsonb := wb.tower_stats(wid); t wb.towers; w wb.wizards; kinds text[]; named int; r jsonb; mirrors double precision := 0; i int;
begin
  select * into t from wb.towers where wizard_id = wid;
  select * into w from wb.wizards where id = wid;
  select array_agg(kind order by idx) into kinds from wb.floors where wizard_id = wid;
  kinds := coalesce(kinds, '{}');
  select count(*) into named from wb.apprentices where wizard_id = wid;
  r := wb.rates(t, kinds, st, w.look->>'school', named);
  for i in 1..coalesce(array_length(kinds, 1), 0) loop
    if kinds[i] = 'mirrors' then mirrors := mirrors + (r->'staff'->>(i - 1))::float; end if;
  end loop;
  return (e->>'scare_per_mischief')::float * (st->>'mischief')::float + (e->>'scare_per_mirror')::float * mirrors + wb.def_sum(wid, 'scare')
    + coalesce((wb.gear_perks(wid)->>'scare')::float, 0);   -- flying war carpets carry a few of them off
end $function$;;

-- wb.reach: battle brooms
CREATE OR REPLACE FUNCTION wb.reach(wid uuid)
 RETURNS double precision
 LANGUAGE sql
 STABLE
AS $function$
  select (wb.cfg('econ')->>'reach_base')::float + (wb.cfg('econ')->>'reach_per_mending')::float * (wb.tower_stats(wid)->>'mending')::float
    + coalesce((wb.gear_perks(wid)->>'reach')::float, 0)   -- battle brooms carry help further
$function$;;

-- wb.resolve_invasion: the result card hears what the gear did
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
                    'carried', round(least(b_scared, b_size * gs)::numeric)),
      'defenses', (select coalesce(jsonb_agg(jsonb_build_object('name', dk.name, 'round', dk.round, 'tower', z.name) order by dk.ord), '[]')
                   from wb.defenses df join wb.defense_kinds dk on dk.key = df.key join wb.wizards z on z.id = df.wizard_id
                   where df.wizard_id = any(coalesce(v.targets, '{}'))))
  where id = iid returning * into v;
  return v;
end $function$;;

-- wb.tower_view: gear studies once a floor makes that gear; what the gear adds
CREATE OR REPLACE FUNCTION wb.tower_view(wid uuid, viewer uuid)
 RETURNS json
 LANGUAGE plpgsql
 STABLE
AS $function$
declare e jsonb := wb.cfg('econ'); t wb.towers; w wb.wizards; kinds text[]; named int; st jsonb; r jsonb; nf int; tc jsonb := e->'teacups'; tgt double precision; fl jsonb; today date := wb.game_day(now());
        mnow int := wb.game_minute(now());
begin
  select * into t from wb.towers where wizard_id = wid;
  select * into w from wb.wizards where id = wid;
  select array_agg(kind order by idx) into kinds from wb.floors where wizard_id = wid;
  kinds := coalesce(kinds, '{}'); nf := coalesce(array_length(kinds, 1), 0);
  select coalesce(jsonb_agg(jsonb_build_object('idx', f.idx, 'kind', f.kind) order by f.idx), '[]') into fl from wb.floors f where f.wizard_id = wid;
  select count(*) into named from wb.apprentices where wizard_id = wid;
  t.tea_away := (select count(*) from wb.apprentices a where a.wizard_id = wid and a.away_since is not null);
  t.tea_guests := (select count(*) from wb.apprentices a where a.away_to = wid and a.away_since is not null);
  st := wb.tower_stats(wid);
  r := wb.rates(t, kinds, st, w.look->>'school', named);
  tgt := (r->>'tea_target')::float;
  if not wb.tea_active(wid, now()) then tgt := greatest(tgt, (tc->>'away_floor')::float); end if;
  return (jsonb_build_object(
    'id', wid, 'name', w.name, 'title', w.title, 'look', w.look, 'you', wid = viewer, 'stats', st,
    'affinity', wb.affinity(w.look->>'school'),
    'at', t.settled_at,
    'mana', t.mana, 'lore', t.lore, 'odd', t.odd, 'blades', t.blades, 'gear', wb.gear_fit(t.gear, t.blades), 'tea', t.tea, 'minions', t.minions,
    'beds', wb.beds(nf, wid), 'nooks_per_floor', (e->>'beds_per_floor')::int, 'nooks_floor', (e->>'nooks_floor')::int, 'click_minions', (e->>'click_minions')::float, 'rates', r,
    'floors', (select json_agg(json_build_object('idx', f.idx, 'kind', f.kind, 'staff', (r->'staff'->>(f.idx))::float,
                 'level', fa.level, 'days', fa.days,
                 'mess', case when f.mess_until > now() then f.mess end, 'mess_until', case when f.mess_until > now() then f.mess_until end,
                 'mess_level', wb.mess_level(f.mess_until, now(), wb.mess_fade(st)),
                 'mess_text', case when wb.mess_level(f.mess_until, now(), wb.mess_fade(st)) > 0
                   then wb.mess_text(f.kind, wb.mess_level(f.mess_until, now(), wb.mess_fade(st)), wid::text || f.idx || f.mess) end,
                 'works', (r->'works'->>(f.idx))::float) order by f.idx) from wb.floors f join wb.floor_ages(wid) fa on fa.idx = f.idx where f.wizard_id = wid),
    'research', t.research, 'levels', t.levels, 'archivist', t.archivist, 'archivist_lore', (e#>>'{research,archivist_lore}')::int,
    'can_research', exists (select 1 from wb.floors f where f.wizard_id = wid and f.kind in ('library', 'scriptorium')),
    'upgrades', (select json_agg(json_build_object('key', u.key, 'name', u.name, 'does', u.does, 'max', u.max,
        'level', coalesce((t.levels->>u.key)::int, 0), 'cost', wb.research_cost(coalesce((t.levels->>u.key)::int, 0))) order by u.ord) from wb.upgrades u
        -- a gear study shows once the tower has a floor that makes that gear (or has studied it already)
        where u.needs = '{}' or u.needs && kinds or coalesce((t.levels->>u.key)::int, 0) > 0),
    'gear_perks', wb.gear_perks(wid), 'last_raid', wb.last_raid(wid),
    'apprentices', (select coalesce(json_agg(json_build_object('id', a.id, 'name', a.name, 'quirk', a.quirk, 'away', a.away_since is not null,
        -- their own floor, and where today's routine has them right now (wb.routine)
        'work', case when nf > 0 then (fl->((a.n % nf)::int)->>'idx')::int end, 'at', (rt.b->>'idx')::int, 'what', rt.b->>'what', 'doing', rt.b->>'doing',
        'until', wb.routine_at(today, (rt.b->>'to')::int), 'until_m', (rt.b->>'to')::int) order by a.id), '[]')
      from (select x.*, row_number() over (order by x.id) - 1 as n from wb.apprentices x where x.wizard_id = wid) a
      left join lateral (select case when a.away_since is null and nf > 0 then wb.routine_now(wb.routine(a.id, today, fl, (fl->((a.n % nf)::int)->>'idx')::int,
          exists (select 1 from wb.life_marks m where m.apprentice_id = a.id and m.day = today and m.kind = 'sick'), mnow)) end as b) rt on true),
    'building', t.building, 'floor_cost', wb.floor_cost(nf), 'kind_growth', (e->>'same_kind_growth')::float,
    'conjuring', t.conjuring, 'conjure_at', (e->>'conjure_at')::int,
    'builders', nf >= (e->>'builders_after')::int, 'builders_after', (e->>'builders_after')::int,
    'foreman', t.foreman, 'foreman_lore', (e->>'foreman_lore')::int,
    'heart', t.foreman or 'hall' = any(kinds), 'heart_lore', (e->>'heart_lore')::int,
    'next_floor', wb.next_floor(kinds, w.look->>'school'),
    'unlocks', e->'unlock',
    'queue', to_json(t.queue), 'queue_slots', wb.queue_slots(t.clipboard), 'clipboard', t.clipboard,
    'clipboard_lore', case when t.clipboard < jsonb_array_length(e->'clipboard_lore') then (e->'clipboard_lore'->>t.clipboard)::int end,
    'free_until', w.created_at + interval '48 hours',
    'look_at', w.look_changed_at, 'school_at', w.school_changed_at
  ) || jsonb_build_object(
    'x', t.x, 'y', t.y,
    'teacup', jsonb_build_object('mood', wb.tea_mood(wb.mood_level(t.tea, (r->>'mess_pts')::int, (r->>'comfort')::float, (r->>'dread')::float, (r->>'relief')::float)),
      'level', wb.mood_level(t.tea, (r->>'mess_pts')::int, (r->>'comfort')::float, (r->>'dread')::float, (r->>'relief')::float),
      'mess_pts', r->'mess_pts', 'threat', r->'threat',
      'tidy', wb.mood_tidy((r->>'mess_pts')::int), 'weights', wb.cfg('econ')->'mood',
      'comfort', r->'comfort', 'dread', r->'dread', 'relief', r->'relief',
      -- the part of the Mood that isn't Tea, so the page can count the Tea up between fetches
      'rest', wb.mood_level(0, (r->>'mess_pts')::int, (r->>'comfort')::float, (r->>'dread')::float, (r->>'relief')::float, false),
      'comfort_floors', e#>'{mood,comfort_floors}', 'target', tgt, 'brew', r->'brew', 'drink', r->'drink', 'drift', (tc->>'drift')::float,
      'kettle', case when (r->>'dread')::float > 0 then (tc->>'kettle_dread')::float else (tc->>'kettle')::float end, 'kettle_at', t.kettle_at + make_interval(secs => (tc->>'kettle_secs')::int),
      'pot', (tc->>'pot')::float, 'pot_mana', (tc->>'pot_mana')::int, 'party', (tc->>'party')::float,
      'tearoom', 'tearoom' = any(kinds), 'party_ready', t.party_day is distinct from wb.pacific_day(now()),
      'duty', (select a.name from wb.apprentices a where a.id = t.duty_id and t.duty_day = wb.pacific_day(now())),
      'away', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'name', a.name, 'at', coalesce(o.name || '''s tower', 'the Crossroads Teahouse')) order by a.id), '[]')
               from wb.apprentices a left join wb.wizards o on o.id = a.away_to where a.wizard_id = wid and a.away_since is not null),
      'guests', (select coalesce(jsonb_agg(jsonb_build_object('name', a.name, 'from', o.name) order by a.id), '[]')
                 from wb.apprentices a join wb.wizards o on o.id = a.wizard_id where a.away_to = wid and a.away_since is not null)),
    'spells', wb.spellbook_view(wid), 'plan', coalesce((select to_jsonb(p.spells) from wb.plans p where p.wizard_id = wid), '[]'::jsonb), 'plan_slots', (wb.cfg('econ')->>'plan_slots')::int,
    'defenses', wb.defenses_view(wid), 'defense_slots', wb.defense_slots(nf), 'defense_lore', wb.defense_cost(wid),
    'attacks', wb.attacks_view(viewer), 'bigbad', wb.bigbad_view(viewer), 'last_bigbad', wb.last_bigbad(wid), 'reach', round(wb.reach(viewer)::numeric),
    'feast_until', case when t.feast_until > now() then t.feast_until end,
    'decor', (select coalesce(jsonb_agg(d.key order by d.at), '[]') from wb.decor d where d.wizard_id = wid),
    'pranks', (select coalesce(jsonb_agg(jsonb_build_object('item', s.item, 'kind', i.kind, 'name', i.name, 'does', i.does, 'art', i.effect->>'art',
                 'from', z.name, 'until', s.until) order by s.at), '[]')
               from wb.sent_items s join wb.shop_items i on i.key = s.item join wb.wizards z on z.id = s.from_id where s.to_id = wid and s.until > now()),
    'no_pranks', w.no_pranks, 'shop', wb.shop_view(wid, viewer), 'mess_fade_h', round((wb.mess_fade(st) / 3600)::numeric, 1),
    'log', (select coalesce(json_agg(json_build_object('at', l.at, 'text', l.text) order by l.at desc), '[]') from (
      select c.at, c.text from wb.chronicle c where c.wizard_id = wid and wb.tower_news(c.kind) and c.at <= now() order by c.at desc limit 20) l)
  ) || jsonb_build_object('rules', wb.rules(), 'visitors', wb.visitors_now(wid, today, mnow)))::json;
end $function$;;

-- wb_act: a gear study needs the floor that makes that gear
CREATE OR REPLACE FUNCTION public.wb_act(spell text, act text, n integer DEFAULT 1, kind text DEFAULT NULL::text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); e jsonb := wb.cfg('econ'); t wb.towers; b wb.bigbads; u wb.upgrades; lvl int; st jsonb; nf int; named int; most double precision; k double precision; boost double precision;
begin
  if w.id is null then return wb.denied(); end if;
  if not exists (select 1 from wb.towers where wizard_id = w.id) then perform wb.fail('Choose where your tower will stand first.'); end if;
  if not wb.allow(w.id::text, 'act', 600, interval '10 minutes') then perform wb.fail('Your apprentices need a breather. Try again in a minute.'); end if;
  perform wb.invasion_tick();
  t := wb.settle(w.id);
  st := wb.tower_stats(w.id); k := (e->>'stat_k')::float;
  select count(*) into nf from wb.floors where wizard_id = w.id;
  select count(*) into named from wb.apprentices where wizard_id = w.id;
  if act in ('conjure', 'stone', 'page') then
    -- clicks arrive in batches; no more than a few a second since the last batch
    most := least(120, greatest(1, ceil(extract(epoch from (now() - t.click_at)) * (e->>'clicks_per_sec')::float)::int));
    n := least(greatest(coalesce(n, 1), 1), most)::int;
    boost := 1 + 0.25 * coalesce((t.levels->>'knack')::int, 0);   -- The Knack: every click counts for more
    if act = 'page' then
      if t.research is null then perform wb.fail('Nothing is being researched. Pick something to study first.'); end if;
      update wb.towers set research = jsonb_set(research, '{done}', to_jsonb(least((research->>'need')::float,
          (research->>'done')::float + n * boost * (1 + k * (st->>'wisdom')::float)))), click_at = now()
        where wizard_id = w.id;
    elsif act = 'conjure' then
      if t.minions >= wb.beds(nf, w.id) then perform wb.fail('Every nook is full of minions. Build another floor first.'); end if;
      update wb.towers set minions = least(wb.beds(nf, w.id), minions + n * boost * (e->>'click_minions')::float * (1 + k * (st->>'wisdom')::float)), click_at = now() where wizard_id = w.id;
    else
      if t.building is null then perform wb.fail('Nothing is being built. Start a floor first.'); end if;
      update wb.towers set building = jsonb_set(building, '{done}', to_jsonb(least((building->>'need')::float,
          (building->>'done')::float + n * boost * (e->>'click_stones')::float * (1 + k * (st->>'might')::float)))), click_at = now()
        where wizard_id = w.id;
    end if;
    perform wb.settle(w.id);   -- finishes a floor or a study if that was the last stone or page
  elsif act = 'build' then
    if not wb.floor_kind_ok(kind) then perform wb.fail('The builders do not know how to make one of those.'); end if;
    if nf < wb.floor_unlock(kind) then perform wb.fail(format('The builders need %s floors under them before they can make a %s.', wb.floor_unlock(kind), wb.floor_name(kind))); end if;
    if t.building is not null then perform wb.fail('One floor at a time. The builders insist.'); end if;
    if t.mana < wb.kind_cost((select array_agg(f.kind order by f.idx) from wb.floors f where f.wizard_id = w.id), kind) then
      perform wb.fail(format('Not enough Mana for another %s yet.', wb.floor_name(kind))); end if;
    update wb.towers set mana = mana - wb.kind_cost((select array_agg(f.kind order by f.idx) from wb.floors f where f.wizard_id = w.id), wb_act.kind),
      building = jsonb_build_object('kind', kind, 'need', wb.floor_work(nf), 'done', 0, 'by', 'you') where wizard_id = w.id;
  elsif act = 'foreman' then
    if t.foreman then perform wb.fail('You already have a Foreman. One is plenty.'); end if;
    if t.lore < (e->>'foreman_lore')::float then perform wb.fail(format('A Foreman wants %s Lore before they will sign on.', e->>'foreman_lore')); end if;
    update wb.towers set lore = lore - (e->>'foreman_lore')::float, foreman = true where wizard_id = w.id;
    insert into wb.chronicle (text, kind) values (format('In this year %s hired a Foreman, who arrived with a clipboard and opinions.', w.name), 'tower');
  elsif act = 'queue' then
    if not t.foreman then perform wb.fail('Only a Foreman keeps a building queue. Hire one first.'); end if;
    if not wb.floor_kind_ok(kind) then perform wb.fail('The builders do not know how to make one of those.'); end if;
    if nf + coalesce(array_length(t.queue, 1), 0) + (case when t.building is null then 0 else 1 end) < wb.floor_unlock(kind) then
      perform wb.fail(format('The builders need %s floors under them before they can make a %s.', wb.floor_unlock(kind), wb.floor_name(kind))); end if;
    if coalesce(array_length(t.queue, 1), 0) >= wb.queue_slots(t.clipboard) then perform wb.fail('The Foreman''s clipboard is full. Wait for a floor to start, or get a bigger clipboard.'); end if;
    update wb.towers set queue = queue || kind where wizard_id = w.id;
    perform wb.settle(w.id);   -- starts it now if the builders are free and there is Mana
  elsif act = 'unqueue' then
    if n is null or n < 1 or n > coalesce(array_length(t.queue, 1), 0) then perform wb.fail('That is not on the Foreman''s list.'); end if;
    update wb.towers set queue = queue[:n-1] || queue[n+1:] where wizard_id = w.id;
  elsif act = 'clipboard' then
    if not t.foreman then perform wb.fail('A clipboard is no use without a Foreman to hold it.'); end if;
    if t.clipboard >= jsonb_array_length(e->'clipboard_lore') then perform wb.fail('The Foreman''s clipboard is already as big as a door.'); end if;
    if t.lore < (e->'clipboard_lore'->>t.clipboard)::float then perform wb.fail(format('A bigger clipboard costs %s Lore.', e->'clipboard_lore'->>t.clipboard)); end if;
    update wb.towers set lore = lore - (e->'clipboard_lore'->>t.clipboard)::float, clipboard = clipboard + 1 where wizard_id = w.id;
    insert into wb.chronicle (text, kind) values (format('In this year the Foreman of %s was given a bigger clipboard, and wept openly.', w.name), 'tower');
  elsif act = 'research' then
    select * into u from wb.upgrades where key = kind;
    if u.key is null then perform wb.fail('The scribes have never heard of that.'); end if;
    if u.needs <> '{}' and not exists (select 1 from wb.floors f where f.wizard_id = w.id and f.kind = any(u.needs)) and coalesce((t.levels->>u.key)::int, 0) = 0
      then perform wb.fail(format('The scribes need a %s to study %s.', wb.floor_name(u.needs[1]), u.name)); end if;
    if not exists (select 1 from wb.floors f where f.wizard_id = w.id and f.kind in ('library', 'scriptorium')) then perform wb.fail('Research needs a Library or a Scriptorium.'); end if;
    if t.research is not null then perform wb.fail('The scribes are already studying something. One book at a time.'); end if;
    lvl := coalesce((t.levels->>u.key)::int, 0);
    if lvl >= u.max then perform wb.fail(format('%s is already as good as it gets.', u.name)); end if;
    if t.lore < wb.research_cost(lvl) then perform wb.fail(format('That study costs %s Lore.', wb.research_cost(lvl))); end if;
    update wb.towers set lore = lore - wb.research_cost(lvl),
      research = jsonb_build_object('key', u.key, 'need', wb.research_pages(lvl), 'done', 0, 'by', 'you') where wizard_id = w.id;
  elsif act = 'archivist' then
    if t.archivist then perform wb.fail('You already have an Archivist. They would only argue.'); end if;
    if t.lore < (e#>>'{research,archivist_lore}')::float then perform wb.fail(format('An Archivist wants %s Lore before they will sign on.', e#>>'{research,archivist_lore}')); end if;
    update wb.towers set lore = lore - (e#>>'{research,archivist_lore}')::float, archivist = true where wizard_id = w.id;
    insert into wb.chronicle (text, kind) values (format('In this year %s hired an Archivist, who alphabetized the apprentices.', w.name), 'tower');
  elsif act = 'pledge' then
    -- pour Mana into the shared Ward against the coming Big Bad (Wisdom makes each drop count for more)
    select * into b from wb.bigbads where outcome is null order by arrives_at limit 1;
    if b.id is null then perform wb.fail('The horizon is quiet. There is nothing to pledge against yet.'); end if;
    if b.arrives_at <= now() then perform wb.fail('The siege has begun and the Ward is set. Cast a spell instead.'); end if;
    n := least(coalesce(n, 0), floor(t.mana)::int);
    if n < 1 then perform wb.fail('Not enough Mana to pledge.'); end if;
    update wb.towers set mana = mana - n where wizard_id = w.id;
    insert into wb.bigbad_pledges (bigbad_id, wizard_id, mana) values (b.id, w.id, n)
      on conflict (bigbad_id, wizard_id) do update set mana = wb.bigbad_pledges.mana + excluded.mana;
    update wb.bigbads set ward = ward + n * (e->>'ward_per_mana')::float * (1 + k * (st->>'wisdom')::float) where id = b.id;
  else
    perform wb.fail('The apprentices do not understand that order.');
  end if;
  return wb.tower_view(w.id, w.id);
end $function$;;

-- wb_codex: which floor each study needs
CREATE OR REPLACE FUNCTION public.wb_codex()
 RETURNS json
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select json_build_object(
    'unlock', e->'unlock',
    'schools', (select json_object_agg(s, wb.affinity(s)) from unnest(array['fire','hedge','seeing','trickery','weather']) s),
    'start_mana', (e->>'start_mana')::int,
    'floor_cost', (e->>'floor_cost')::int,
    'conjure_at', (e->>'conjure_at')::int,
    'named_at', (e->'named_at'->>0)::int,
    'floors_per_defense', (e->>'floors_per_defense')::int,
    'builders_after', (e->>'builders_after')::int,
    'queue_slots', (e->>'queue_slots')::int,
    'foreman_lore', (e->>'foreman_lore')::int,
    'cap_hours', (e->>'cap_hours')::int,
    'affinity_pct', round(((e->>'affinity')::numeric - 1) * 100),
    'rules', wb.rules(),
    'studies', (select json_agg(json_build_object('name', u.name, 'does', u.does, 'max', u.max, 'needs', u.needs) order by u.ord) from wb.upgrades u),
    'defenses', (select json_agg(json_build_object('name', d.name, 'stat', d.round, 'does', d.does, 'kinds', d.kinds,
                   'min_level', d.min_level, 'distinct_kinds', d.distinct_kinds) order by d.ord) from wb.defense_kinds d),
    'spells', (select json_agg(json_build_object('name', s.name, 'stat', s.stat, 'does', s.does, 'kinds', s.kinds,
                 'min_level', s.min_level, 'distinct_kinds', s.distinct_kinds) order by s.ord) from wb.spell_kinds s),
    'bigbads', (select json_agg(json_build_object('name', b.name, 'floors', b.floors, 'stat', b.stat, 'hint', b.hint) order by b.key) from wb.bigbad_kinds b),
    'foes', (select json_agg(json_build_object('key', f.key, 'name', f.name, 'solo', f.solo) order by f.key) from wb.foes f),
    'shop', (select json_agg(json_build_object('kind', i.kind, 'name', i.name, 'price', i.price, 'does', i.does, 'needs', i.effect->>'needs') order by i.kind, i.ord) from wb.shop_items i))
  from (select wb.cfg('econ') e) c
$function$;;
