-- Arsenal part 2: pour the bitter tea (Shawn, Dec 19 2026). When a band is coming for your tower you can pour a few pots
-- of dangerously bitter tea out for it. One sip and some of them reconsider: a little more of the band goes home.
-- Once per band per tower; it costs pots from the Arsenal, and an apprentice always tastes it and regrets it.

update wb.config set value = jsonb_set(value, '{gear,pour}', '{
    "pots": 5, "scare": 0.05,
    "diary": [
      "Tasted the battle tea by accident. I could hear colours for about an hour.",
      "Someone poured the bitter tea out for the band. I licked the spoon to see. I will not be doing that again.",
      "The battle tea went out in big jugs today. My eyebrows are still trying to leave my face.",
      "Had one tiny sip of the bitter tea. Cleaned the whole floor twice before lunch and could not stop.",
      "We poured the dangerously bitter tea for the invaders. The smell alone made me apologise to a chair.",
      "Dared myself to drink the battle tea. Lost. My teeth feel very clean and very worried."
    ]}'::jsonb)
where key = 'econ';

create table if not exists wb.pours (
  invasion_id bigint not null references wb.invasions(id) on delete cascade,
  wizard_id uuid not null references wb.towers(wizard_id) on delete cascade,
  pots int not null,
  at timestamptz not null default now(),
  primary key (invasion_id, wizard_id)
);
alter table wb.pours enable row level security;
revoke all on wb.pours from public, anon, authenticated;

-- pour it out: a band you can see, coming for you, once, with enough pots on the racks
create or replace function public.wb_pour(spell text, attack bigint) returns json
language plpgsql security definer set search_path = '' as $$
declare w wb.wizards := wb.who(spell); e jsonb := wb.cfg('econ'); p jsonb := wb.cfg('econ')#>'{gear,pour}'; t wb.towers; v wb.invasions;
        g jsonb; pots int; who bigint; lines jsonb;
begin
  if w.id is null then return wb.denied(); end if;
  if not wb.allow(w.id::text, 'act', 600, interval '10 minutes') then perform wb.fail('Your apprentices need a breather. Try again in a minute.'); end if;
  perform wb.invasion_tick();
  t := wb.settle(w.id);
  if t.wizard_id is null then perform wb.fail('Choose where your tower will stand first.'); end if;
  select * into v from wb.invasions where id = attack for update;
  if v.id is null or v.outcome is not null then perform wb.fail('That fight is already over.'); end if;
  if not wb.sees_attack(w.id, v) then perform wb.fail('Nobody can see that band yet.'); end if;
  if not (w.id = any(v.targets)) then perform wb.fail('That band is not coming for you. Keep the tea for your own doorstep.'); end if;
  if exists (select 1 from wb.pours x where x.invasion_id = v.id and x.wizard_id = w.id) then perform wb.fail('The tea is already poured. Any more and the cups would start a band of their own.'); end if;
  pots := (p->>'pots')::int;
  g := wb.gear_fit(t.gear, t.blades);
  if coalesce((g->>'tea')::float, 0) < pots then perform wb.fail(format('You need %s pots of dangerously bitter tea on the racks. A Kitchen, Tea Room or Pantry stews it.', pots)); end if;
  g := g || jsonb_build_object('tea', (g->>'tea')::float - pots);
  update wb.towers set blades = greatest(0, blades - pots), gear = g where wizard_id = w.id;
  insert into wb.pours (invasion_id, wizard_id, pots) values (v.id, w.id, pots);
  delete from wb.odds_cache where kind = 'attack' and id = v.id;   -- the odds change now, not at the next refresh
  -- somebody always tastes it
  select a.id into who from wb.apprentices a where a.wizard_id = w.id and a.away_since is null order by random() limit 1;
  lines := p->'diary';
  if who is not null and jsonb_array_length(lines) > 0 then
    insert into wb.tea_notes (apprentice_id, day, text) values (who, wb.game_day(now()), lines->>(floor(random() * jsonb_array_length(lines)))::int);
  end if;
  return wb.attacks_view(w.id);
end $$;
grant execute on function public.wb_pour(text, bigint) to anon;

-- wb.attack_odds: the bitter tea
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
    -- a tower that poured the bitter tea out for this band
    if exists (select 1 from wb.pours x where x.invasion_id = v.id and x.wizard_id = tid) then scare := scare + (e#>>'{gear,pour,scare}')::float; end if;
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

-- wb.attacks_view: has the viewer poured the tea for this band
CREATE OR REPLACE FUNCTION wb.attacks_view(viewer uuid)
 RETURNS json
 LANGUAGE sql
 STABLE
AS $function$
  select coalesce(json_agg(x order by x->>'arrives_at'), '[]') from (
    select json_build_object('id', v.id, 'foe', v.foe, 'name', f.name, 'solo', f.solo, 'arrives_at', v.arrives_at, 'x', v.x, 'y', v.y,
      'targets', (select json_agg(json_build_object('id', z.id, 'name', z.name, 'x', t.x, 'y', t.y)) from unnest(v.targets) u join wb.wizards z on z.id = u join wb.towers t on t.wizard_id = u),
      'you', viewer = any(v.targets),
      'size', round((o->>'size')::numeric), 'scared', round((o->>'scared')::numeric), 'power', round((o->>'power')::numeric), 'ratio', o->'ratio',
      'ward', v.ward,
      'poured', exists (select 1 from wb.pours x where x.invasion_id = v.id and x.wizard_id = viewer),
      'helped', (select json_build_object('mana', p.mana, 'blades', p.blades) from wb.pledges p where p.invasion_id = v.id and p.wizard_id = viewer)) as x
    from wb.invasions v join wb.foes f on f.key = v.foe, lateral (select coalesce(wb.cached_odds('attack', v.id), wb.attack_odds(v)) as o) oo
    where v.outcome is null and v.targets is not null and wb.sees_attack(viewer, v)) s
$function$;;

-- wb.resolve_invasion: the result card hears about the tea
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
      'defenses', (select coalesce(jsonb_agg(jsonb_build_object('name', dk.name, 'round', dk.round, 'tower', z.name) order by dk.ord), '[]')
                   from wb.defenses df join wb.defense_kinds dk on dk.key = df.key join wb.wizards z on z.id = df.wizard_id
                   where df.wizard_id = any(coalesce(v.targets, '{}'))))
  where id = iid returning * into v;
  return v;
end $function$;;
