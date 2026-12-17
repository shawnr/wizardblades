-- Threats, take two (Shawn, Dec 17): two kinds of trouble.
-- ATTACKS: small bands go after one to three towers close together on the map.
--   Each band slot sends a new band 45 minutes to 2 hours after the last one;
--   there is one slot for every 5 wizards seen in the last three days. Only those
--   wizards' towers are picked. Anyone can send Mana or Blades to help from
--   anywhere; tidying up a mess afterwards only reaches as far as your Mending.
-- THE BIG BAD: once a week, at a random time between 5 AM and midnight Pacific,
--   forecast in the chronicle as soon as it is set. It comes against every tower.
--   There are six kinds (floods, storms, curses, things in the sky, hordes and
--   wild magic), each with many variants, and each kind is held off best by
--   certain floors and one stat. Everyone who was around gets Mana and Odd
--   Things however it goes; losing only ever makes a funny mess.
-- STATS GROW: every floor quietly adds to one stat (or two), at its own rate.
--   Might is now attack and toughness; Mischief scares some attackers away.

-- ---------------------------------------------------------------- stats that grow with the tower
create table wb.floor_stats (kind text not null, stat text not null, amount double precision not null, primary key (kind, stat));
alter table wb.floor_stats enable row level security;
insert into wb.floor_stats (kind, stat, amount) values
  ('forge', 'might', 0.6), ('armory', 'might', 1.0), ('workshop', 'might', 0.3), ('rooftop', 'might', 0.2),
  ('library', 'wisdom', 0.5), ('scriptorium', 'wisdom', 0.4), ('observatory', 'wisdom', 0.7), ('hall', 'wisdom', 0.3),
  ('belfry', 'wisdom', 0.3), ('rooftop', 'wisdom', 0.2), ('alchemy', 'wisdom', 0.2),
  ('garden', 'mending', 0.6), ('bathhouse', 'mending', 0.7), ('kitchen', 'mending', 0.3), ('dormitory', 'mending', 0.4),
  ('mirrors', 'mischief', 0.8), ('menagerie', 'mischief', 0.6), ('music', 'mischief', 0.4), ('alchemy', 'mischief', 0.3);

-- the look's stats plus what the tower's floors add
create function wb.tower_stats(wid uuid) returns jsonb language sql stable as $$
  with base as (select wb.stats(w.look) as s from wb.wizards w where w.id = wid),
       add as (select fs.stat, sum(fs.amount) as amt from wb.floors f join wb.floor_stats fs on fs.kind = f.kind where f.wizard_id = wid group by fs.stat)
  select jsonb_build_object(
    'might',    round(((b.s->>'might')::numeric    + coalesce((select amt from add where stat = 'might'), 0)::numeric), 1),
    'wisdom',   round(((b.s->>'wisdom')::numeric   + coalesce((select amt from add where stat = 'wisdom'), 0)::numeric), 1),
    'mending',  round(((b.s->>'mending')::numeric  + coalesce((select amt from add where stat = 'mending'), 0)::numeric), 1),
    'mischief', round(((b.s->>'mischief')::numeric + coalesce((select amt from add where stat = 'mischief'), 0)::numeric), 1))
  from base b
$$;

-- ---------------------------------------------------------------- tuning
update wb.config set value = value || '{
  "attack_min_minutes": 45, "attack_max_minutes": 120, "attack_warn_minutes": 30, "attack_warn_per_wisdom": 5,
  "wizards_per_band": 5, "band_reach": 220, "band_max_towers": 3,
  "help_blade_ward": 0.5, "scare_per_mischief": 0.02, "scare_per_mirror": 0.01, "scare_max": 0.5,
  "reach_base": 200, "reach_per_mending": 40, "tidy_mana": 20,
  "bb_base": 20, "bb_per_floor": 8, "bb_guard_base": 10, "bb_guard_per_floor": 3, "bb_floor": 1.0, "bb_stat": 0.1,
  "bb_mana_base": 40, "bb_mana_per_floor": 10, "bb_odd": {"rout": 3, "standoff": 2, "shenanigans": 1}, "bb_messes": 2
}'::jsonb where key = 'econ';
insert into wb.config (key, value) values ('bb_threat', '1.0') on conflict (key) do nothing;

-- ---------------------------------------------------------------- attacks reuse the waves table
alter table wb.invasions add column targets uuid[], add column x int, add column y int, add column scared double precision;
alter table wb.pledges add column blades double precision not null default 0;
-- the old world-wide wave (if it has not come yet) gives way to the Big Bad
delete from wb.invasions where outcome is null;

-- who counts as around: seen in the last three days, with a tower
create function wb.active_towers(at timestamptz) returns table (wizard_id uuid, x int, y int) language sql stable as $$
  select t.wizard_id, t.x, t.y from wb.towers t join wb.wizards w on w.id = t.wizard_id where wb.active_at(w, at)
$$;

-- send a band at a tower that has none coming, and maybe at its close neighbours
create function wb.schedule_attack() returns wb.invasions language plpgsql as $$
declare e jsonb := wb.cfg('econ'); v wb.invasions; c record; tg uuid[]; arrive timestamptz; busy uuid[]; extra int;
begin
  select coalesce(array_agg(u), '{}') into busy from wb.invasions i, unnest(i.targets) u where i.outcome is null;
  select * into c from wb.active_towers(now()) a where not (a.wizard_id = any(busy)) order by random() limit 1;
  if c.wizard_id is null then return null; end if;
  extra := floor(random() * (e->>'band_max_towers')::int)::int;
  select array[c.wizard_id] || coalesce(array_agg(n.wizard_id), '{}') into tg from (
    select a.wizard_id from wb.active_towers(now()) a
    where a.wizard_id <> c.wizard_id and not (a.wizard_id = any(busy))
      and sqrt(power(a.x - c.x, 2) + power(a.y - c.y, 2)) <= (e->>'band_reach')::float
    order by power(a.x - c.x, 2) + power(a.y - c.y, 2) limit extra) n;
  arrive := now() + make_interval(mins => (e->>'attack_min_minutes')::int + floor(random() * ((e->>'attack_max_minutes')::int - (e->>'attack_min_minutes')::int + 1))::int);
  insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y)
  values ((select key from wb.foes order by random() limit 1), arrive - make_interval(mins => (e->>'attack_warn_minutes')::int), arrive, tg, c.x, c.y)
  returning * into v;
  return v;
end $$;

-- how hard one tower fights: floors and toughness from Might, Blades that hit harder with Might
create or replace function wb.tower_defense(wid uuid) returns double precision language plpgsql stable as $$
declare e jsonb := wb.cfg('econ'); t wb.towers; w wb.wizards; kinds text[]; named int; st jsonb; r jsonb; k double precision := (e->>'stat_k')::float;
        nf int; armory double precision := 0; i int; aff text; mig double precision;
begin
  select * into t from wb.towers where wizard_id = wid;
  if t.wizard_id is null then return 0; end if;
  select * into w from wb.wizards where id = wid;
  select array_agg(kind order by idx) into kinds from wb.floors where wizard_id = wid;
  kinds := coalesce(kinds, '{}'); nf := coalesce(array_length(kinds, 1), 0);
  select count(*) into named from wb.apprentices where wizard_id = wid;
  st := wb.tower_stats(wid); aff := wb.affinity(w.look->>'school'); mig := 1 + k * (st->>'might')::float;
  r := wb.rates(t, kinds, st, w.look->>'school', named);
  for i in 1..nf loop
    if kinds[i] = 'armory' then armory := armory + (r->'staff'->>(i - 1))::float * (case when aff = 'armory' then (e->>'affinity')::float else 1 end); end if;
  end loop;
  return ((e->>'guard_base')::float + (e->>'guard_per_floor')::float * nf) * mig
    + (e->>'blade_guard')::float * sqrt(greatest(0, t.blades)) * mig * (1 + (e->>'armory_guard')::float * armory)
      * (1 + 0.1 * coalesce((t.levels->>'whetstones')::int, 0));
end $$;

-- how many of a band run off: Mischief and Hall of Mirrors staff confuse them
create function wb.tower_scare(wid uuid) returns double precision language plpgsql stable as $$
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
  return (e->>'scare_per_mischief')::float * (st->>'mischief')::float + (e->>'scare_per_mirror')::float * mirrors;
end $$;

-- how far a wizard's help reaches across the map (Mending)
create function wb.reach(wid uuid) returns double precision language sql stable as $$
  select (wb.cfg('econ')->>'reach_base')::float + (wb.cfg('econ')->>'reach_per_mending')::float * (wb.tower_stats(wid)->>'mending')::float
$$;

-- the odds of one band against the towers it is after
create function wb.attack_odds(v wb.invasions) returns jsonb language plpgsql stable as $$
declare e jsonb := wb.cfg('econ'); size double precision := 0; power double precision := v.ward; scare double precision := 0; tid uuid; nf int;
begin
  foreach tid in array coalesce(v.targets, '{}') loop
    select count(*) into nf from wb.floors where wizard_id = tid;
    size := size + (e->>'foe_base')::float + (e->>'foe_per_floor')::float * nf;
    power := power + wb.tower_defense(tid);
    scare := scare + wb.tower_scare(tid);
  end loop;
  size := greatest(size, 1) * (wb.cfg('threat') #>> '{}')::float;
  scare := least((e->>'scare_max')::float, scare);
  return jsonb_build_object('size', size, 'scared', size * scare, 'power', power, 'ratio', power / greatest(1, size * (1 - scare)));
end $$;

-- a band arrives: Rout, Standoff or Shenanigans for the towers it was after
create or replace function wb.resolve_invasion(iid bigint) returns wb.invasions language plpgsql as $$
declare e jsonb := wb.cfg('econ'); v wb.invasions; f wb.foes; odds jsonb; oc text; t wb.towers; w wb.wizards; tid uuid;
        k double precision := (e->>'stat_k')::float; best double precision := -1; hero_id uuid; hero_name text; helpers text;
        d_mana double precision; d_blades double precision; d_odd double precision; d_lore double precision; mess_idx int; nf int; pl record;
begin
  select * into v from wb.invasions where id = iid for update;
  if v.outcome is not null then return v; end if;
  select * into f from wb.foes where key = v.foe;
  foreach tid in array coalesce(v.targets, '{}') loop
    perform wb.settle(tid, greatest(v.arrives_at, (select settled_at from wb.towers where wizard_id = tid)));
  end loop;
  odds := wb.attack_odds(v);
  oc := case when (odds->>'ratio')::float >= (e->>'rout_at')::float then 'rout'
             when (odds->>'ratio')::float >= (e->>'standoff_at')::float then 'standoff' else 'shenanigans' end;
  foreach tid in array coalesce(v.targets, '{}') loop
    select * into t from wb.towers where wizard_id = tid;
    if t.wizard_id is null then continue; end if;
    select * into w from wb.wizards where id = tid;
    select count(*) into nf from wb.floors where wizard_id = tid;
    d_mana := 0; d_odd := 0; d_lore := 0; mess_idx := null;
    d_blades := -t.blades * (e->'blades_used'->>oc)::float;
    if oc = 'rout' then d_odd := (e->>'rout_odd')::float; d_lore := (e->>'rout_lore_per_floor')::float * nf;
    elsif oc = 'standoff' then d_lore := (e->>'standoff_lore_per_floor')::float * nf;
    else
      d_mana := -t.mana * (e->>'mana_stolen')::float;
      select idx into mess_idx from wb.floors where wizard_id = tid and idx > 0 order by random() limit 1;
      if mess_idx is not null then
        update wb.floors set mess = f.mark,
          mess_until = v.arrives_at + make_interval(secs => 3600 * (e->>'mess_hours')::float / (1 + k * (wb.tower_stats(tid)->>'mending')::float))
        where wizard_id = tid and idx = mess_idx;
      end if;
    end if;
    update wb.towers set mana = mana + d_mana, blades = greatest(0, blades + d_blades), odd = odd + d_odd, lore = lore + d_lore,
      tea = case when oc = 'shenanigans' then greatest(0, tea - (e->>'tea_spilled')::float) else tea end
    where wizard_id = tid;
    if wb.tower_defense(tid) > best then best := wb.tower_defense(tid); hero_id := tid; hero_name := w.name; end if;
    insert into wb.raids (invasion_id, wizard_id, defense, active, mana, blades, odd, lore, mess_floor)
    values (iid, tid, wb.tower_defense(tid), true, d_mana, d_blades, d_odd, d_lore, mess_idx);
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
  update wb.invasions set size = (odds->>'size')::float, power = (odds->>'power')::float, scared = (odds->>'scared')::float,
    outcome = oc, hero = hero_id, resolved_at = now() where id = iid returning * into v;
  return v;
end $$;


-- ---------------------------------------------------------------- the Big Bad
create table wb.bigbad_kinds (
  key text primary key, name text not null, floors text[] not null, stat text not null,
  hint text not null   -- said in the forecast: which floors will help, never the numbers
);
alter table wb.bigbad_kinds enable row level security;
insert into wb.bigbad_kinds (key, name, floors, stat, hint) values
  ('deluge',  'a deluge',          '{garden,bathhouse,kitchen}',     'mending',  'Towers with Gardens and Bathhouses will drink it up, and those who are good at mending will mop up the rest.'),
  ('tempest', 'a tempest',         '{rooftop,workshop,forge}',       'might',    'Towers with Rooftops and Workshops will batten down the hatches, and the mighty will hold the shutters.'),
  ('curse',   'a curse',           '{mirrors,music,alchemy}',        'mischief', 'A curse is easily confused by a Hall of Mirrors or a Music Room, and the mischievous can talk it into leaving.'),
  ('sky',     'a portent',         '{observatory,belfry,library}',   'wisdom',   'Observatories and Bell Towers will see it coming, and the wise will know what to do.'),
  ('horde',   'a horde',           '{forge,armory,workshop}',        'might',    'Forges and Armories will be busy, and the mighty will be wanted at the gate.'),
  ('wild',    'a surge of wild magic', '{hall,alchemy,scriptorium}', 'wisdom',   'Conjuring Halls and Alchemy Labs know wild magic best, and wisdom keeps it on a lead.');

create table wb.bigbad_variants (
  key text primary key, kind text not null references wb.bigbad_kinds(key), name text not null,
  rout text not null, standoff text not null, mess text not null, mark text not null   -- %s in rout: the wizard who did most
);
alter table wb.bigbad_variants enable row level security;
insert into wb.bigbad_variants (key, kind, name, rout, standoff, mess, mark) values
  ('soup_rain', 'deluge', 'the Great Rain of Soup',
   'In this year it rained soup for a whole day, and the towers caught every drop in pots and pans. %s ladled most bravely, and there was enough for everyone.',
   'In this year it rained soup for a whole day. The towers caught most of it, and the rest is still in the gutters.',
   'In this year it rained soup upon every tower for a whole day, and every floor was made very savoury indeed.', 'puddle'),
  ('tide', 'deluge', 'the Tide That Came Inland',
   'In this year a tide wandered inland looking for the sea, and %s gave it such clear directions that it left with a thank-you.',
   'In this year a tide wandered inland and sat at the foot of the towers all afternoon. Then it went home.',
   'In this year a tide came inland and went up every staircase, and left seaweed in the beds.', 'puddle'),
  ('custard', 'deluge', 'the Custard Flood',
   'In this year a flood of custard rolled across the land, and %s had it set into a pudding before it reached the door. Pudding was served.',
   'In this year a flood of custard rolled across the land and stopped, uncertain, at the doorsteps.',
   'In this year a flood of custard came upon the towers, and no shoe in the land was ever quite the same.', 'puddle'),
  ('drizzle', 'deluge', 'the Drizzle That Would Not Stop',
   'In this year a drizzle settled over the towers meaning to stay forever, and %s talked it into becoming a pleasant mist instead.',
   'In this year a drizzle fell for nine days. Everybody said it was good for the gardens and nobody believed it.',
   'In this year a drizzle fell for nine days, and everything was damp, and the books curled up at the corners in protest.', 'puddle'),
  ('fountain', 'deluge', 'the Fountain With Ideas',
   'In this year a fountain sprang up in the middle of the map with big ideas, and %s helped it become a lovely garden pond.',
   'In this year a fountain sprang up with big ideas and sprayed water about. It has calmed down and taken up painting.',
   'In this year a fountain with ideas sprayed water into every window, and called it art.', 'puddle'),

  ('teacups', 'tempest', 'a Hail of Teacups',
   'In this year it hailed teacups, and %s caught so many that every apprentice in the land now has a matching set.',
   'In this year it hailed teacups. A great many were caught and a great many were not.',
   'In this year it hailed teacups upon every tower, and the floors were covered in saucers for a week.', 'scrolls'),
  ('tidy_tornado', 'tempest', 'the Tornado Who Tidies',
   'In this year a tornado came through wanting to tidy everything, and %s gave it a broom and a list. It did a lovely job.',
   'In this year a tornado tidied the outside of every tower and then lost interest.',
   'In this year a tornado tidied every tower, and put everything in the wrong place. The spoons are in the chimney.', 'scrolls'),
  ('gale', 'tempest', 'the Gale of Opinions',
   'In this year a gale blew in with strong opinions about hats, and %s held on to every hat in the land.',
   'In this year a gale blew in with strong opinions about hats. Some hats were lost, and some were improved.',
   'In this year a gale with strong opinions blew every hat off every head, and rearranged the furniture to its taste.', 'cones'),
  ('shy_thunder', 'tempest', 'a Thunderstorm With Stage Fright',
   'In this year a thunderstorm came to perform, and %s cheered it on so kindly that it rumbled beautifully and went home happy.',
   'In this year a thunderstorm came to perform and could only manage a small cough of thunder.',
   'In this year a thunderstorm with stage fright hid in the towers, and rumbled nervously in every cupboard.', 'notes'),
  ('rearranging_wind', 'tempest', 'the Wind That Rearranged Everything',
   'In this year a wind came to rearrange the land, and %s persuaded it to rearrange only the clouds, which were improved.',
   'In this year a wind rearranged the outbuildings. Nobody can find the woodshed.',
   'In this year a wind rearranged every tower, room by room, and left traffic cones where the doors used to be.', 'cones'),

  ('hiccups', 'curse', 'the Curse of Hiccups',
   'In this year a curse of hiccups fell upon the land, and %s cured it with a glass of water drunk upside down.',
   'In this year a curse of hiccups fell upon the land, and lasted exactly as long as hiccups usually do.',
   'In this year a curse of hiccups fell upon every tower, and every spell came out with a hic in it.', 'notes'),
  ('backwards_tuesday', 'curse', 'the Curse of Backwards Tuesday',
   'In this year Tuesday was cursed to run backwards, and %s simply ran it forwards again. Wednesday was very grateful.',
   'In this year Tuesday ran backwards, and everyone had lunch before breakfast. It was fine, really.',
   'In this year Tuesday ran backwards, and every tower was un-tidied, un-swept and un-painted by the end of it.', 'graffiti'),
  ('rhymes', 'curse', 'the Curse of Everything Rhyming',
   'In this year a curse made everything rhyme, and %s rhymed it right back out of town.',
   'In this year a curse made everything rhyme. It was tiresome, but some of the poems were good.',
   'In this year a curse made everything rhyme, and the apprentices wrote it all down on every wall in sight.', 'scrolls'),
  ('odd_socks', 'curse', 'the Curse of the Odd Socks',
   'In this year a curse came for the socks of the land, and %s found every pair.',
   'In this year a curse came for the socks. Some were saved.',
   'In this year a curse took one of every pair of socks in every tower, and scattered the rest about the floors.', 'scrolls'),
  ('giggles', 'curse', 'the Curse of Uncontrollable Giggling',
   'In this year a curse of giggling fell upon the land, and %s kept such a straight face that the curse gave up.',
   'In this year a curse of giggling fell upon the land. Nothing got done, but everyone had a lovely time.',
   'In this year a curse of giggling fell upon every tower, and nobody could finish a single sentence or a single job.', 'notes'),

  ('eclipse', 'sky', 'the Eclipse That Forgot to Leave',
   'In this year the sun was eclipsed and the moon forgot to move along, and %s politely reminded it.',
   'In this year an eclipse lasted all afternoon. The apprentices went to bed early, and then got up again.',
   'In this year an eclipse forgot to leave, and in the dark everyone bumped into everything.', 'scrolls'),
  ('jelly_meteor', 'sky', 'a Meteor Made of Jelly',
   'In this year a meteor of jelly fell from the sky, and %s caught it in a very large bowl. It was strawberry.',
   'In this year a meteor of jelly fell in a field, and wobbled there for a day.',
   'In this year a meteor of jelly fell among the towers and wobbled into every room.', 'puddle'),
  ('moon_nap', 'sky', 'the Night the Moon Fell Asleep',
   'In this year the moon fell asleep in the sky, and %s sang it such a good lullaby that it woke up refreshed.',
   'In this year the moon fell asleep for a night, and snored softly. The tides were confused.',
   'In this year the moon fell asleep and rolled about in the sky, and every tower was rattled from top to bottom.', 'scrolls'),
  ('lost_comet', 'sky', 'a Comet Asking for Directions',
   'In this year a lost comet came down asking for directions, and %s drew it a map. It sends postcards.',
   'In this year a lost comet circled the towers for a day asking the way, and then guessed.',
   'In this year a lost comet came down asking for directions and knocked over everything while it waited.', 'scrolls'),
  ('star_shuffle', 'sky', 'the Stars Rearranging Themselves',
   'In this year the stars rearranged themselves into rude shapes, and %s talked them back into proper constellations.',
   'In this year the stars rearranged themselves. The new constellations are called the Spoon and Gerald.',
   'In this year the stars rearranged themselves, and so did every star chart, and somebody drew moustaches on the new ones.', 'graffiti'),

  ('auditor_general', 'horde', 'the Auditor General',
   'In this year the Auditor General came with a thousand clerks, and %s had a receipt for everything. The clerks went home early.',
   'In this year the Auditor General came, and found the towers to be "broadly acceptable". Nobody knows what that means.',
   'In this year the Auditor General came upon every tower and stamped everything, including several apprentices, who were fine.', 'stamp'),
  ('grand_army', 'horde', 'the Grand Army of Mild Inconvenience',
   'In this year the Grand Army of Mild Inconvenience marched upon the land, and %s simply walked around it.',
   'In this year the Grand Army of Mild Inconvenience stood in every road for a day, and then went to lunch.',
   'In this year the Grand Army of Mild Inconvenience occupied every doorway in the land and left traffic cones behind.', 'cones'),
  ('knitting_circle', 'horde', 'the Knitting Circle of Doom',
   'In this year the Knitting Circle of Doom came to knit cosies for everything, and %s found them a very large teapot to keep them busy.',
   'In this year the Knitting Circle of Doom came and knitted cosies for the outbuildings. They are quite nice.',
   'In this year the Knitting Circle of Doom came upon the towers and knitted cosies over every door, window and wizard.', 'graffiti'),
  ('lost_parade', 'horde', 'the Parade That Took a Wrong Turn',
   'In this year a parade took a wrong turn and came marching at the towers, and %s turned it around with a single wave.',
   'In this year a parade took a wrong turn and marched around the towers all day. The music was quite good.',
   'In this year a parade took a wrong turn and marched straight through every tower, band and all.', 'notes'),
  ('great_honking', 'horde', 'the Great Honking',
   'In this year a thousand geese came honking across the land, and %s honked back so magnificently that they all flew on south.',
   'In this year a thousand geese came and honked at the towers all afternoon. Nobody was brave enough to go out.',
   'In this year a thousand geese came upon the towers, and several have moved in, and they have opinions.', 'goose'),

  ('runaway_colours', 'wild', 'the Day the Colours Escaped',
   'In this year the colours escaped from everything, and %s rounded them all up again before supper.',
   'In this year the colours escaped from everything for a day. Most came back. The blue is still out there.',
   'In this year the colours escaped from everything and came back in all the wrong places, and the walls are now plaid.', 'graffiti'),
  ('gravity_holiday', 'wild', 'Gravity Taking a Day Off',
   'In this year gravity took a day off, and %s tied everything down with string before it could float away.',
   'In this year gravity took a day off. Several chairs are still on the ceiling.',
   'In this year gravity took a day off, and when it came back everything landed somewhere new.', 'scrolls'),
  ('damp_portal', 'wild', 'a Portal to Somewhere Damp',
   'In this year a portal opened to somewhere damp, and %s closed it with a firm word and a towel.',
   'In this year a portal opened to somewhere damp and let in a draught. It closed itself after a while.',
   'In this year a portal opened to somewhere damp, and somewhere damp came through it into every tower.', 'puddle'),
  ('talking_echoes', 'wild', 'the Echoes That Talk Back',
   'In this year the echoes began to talk back, and %s out-talked every one of them.',
   'In this year the echoes began to talk back. Mostly they agreed, which was nice.',
   'In this year the echoes talked back in every tower, and argued, and sang, and would not stop.', 'notes'),
  ('opinion_mushrooms', 'wild', 'the Mushrooms of Sudden Opinion',
   'In this year mushrooms with sudden opinions sprang up everywhere, and %s listened politely until they ran out of opinions.',
   'In this year mushrooms with sudden opinions sprang up in the fields. Some of the opinions were quite good.',
   'In this year mushrooms with sudden opinions sprang up in every tower and would not stop giving notes.', 'weeds');

create table wb.bigbads (
  id bigint generated always as identity primary key,
  variant text not null references wb.bigbad_variants(key),
  forecast_at timestamptz not null default now(),
  arrives_at timestamptz not null,
  ward double precision not null default 0,
  size double precision, power double precision,
  outcome text check (outcome in ('rout', 'standoff', 'shenanigans')),
  hero uuid references wb.wizards(id) on delete set null,
  resolved_at timestamptz
);
alter table wb.bigbads enable row level security;
create table wb.bigbad_pledges (
  bigbad_id bigint not null references wb.bigbads(id) on delete cascade,
  wizard_id uuid not null references wb.wizards(id) on delete cascade,
  mana double precision not null default 0,
  primary key (bigbad_id, wizard_id)
);
alter table wb.bigbad_pledges enable row level security;
create table wb.bigbad_raids (
  bigbad_id bigint not null references wb.bigbads(id) on delete cascade,
  wizard_id uuid not null references wb.wizards(id) on delete cascade,
  power double precision not null, active boolean not null,
  mana double precision not null default 0, odd double precision not null default 0, mess_floors int[],
  primary key (bigbad_id, wizard_id)
);
alter table wb.bigbad_raids enable row level security;

-- one tower against a Big Bad of this kind: its floors, its matching floors and stat
create function wb.bigbad_power(wid uuid, kind text) returns double precision language plpgsql stable as $$
declare e jsonb := wb.cfg('econ'); bk wb.bigbad_kinds; t wb.towers; w wb.wizards; kinds text[]; named int; st jsonb; r jsonb; nf int; i int; match double precision := 0;
begin
  select * into bk from wb.bigbad_kinds where key = kind;
  select * into t from wb.towers where wizard_id = wid;
  if t.wizard_id is null then return 0; end if;
  select * into w from wb.wizards where id = wid;
  select array_agg(f.kind order by idx) into kinds from wb.floors f where wizard_id = wid;
  kinds := coalesce(kinds, '{}'); nf := coalesce(array_length(kinds, 1), 0);
  select count(*) into named from wb.apprentices where wizard_id = wid;
  st := wb.tower_stats(wid);
  r := wb.rates(t, kinds, st, w.look->>'school', named);
  for i in 1..nf loop
    if kinds[i] = any(bk.floors) then match := match + (r->'staff'->>(i - 1))::float; end if;
  end loop;
  return ((e->>'bb_guard_base')::float + (e->>'bb_guard_per_floor')::float * nf + (e->>'bb_floor')::float * match)
         * (1 + (e->>'bb_stat')::float * (st->>bk.stat)::float);
end $$;

create function wb.bigbad_odds(b wb.bigbads, at timestamptz) returns jsonb language plpgsql stable as $$
declare e jsonb := wb.cfg('econ'); v wb.bigbad_variants; size double precision := 0; power double precision := b.ward; r record;
begin
  select * into v from wb.bigbad_variants where key = b.variant;
  for r in select t.wizard_id, wb.active_at(w, at) as active, (select count(*) from wb.floors f where f.wizard_id = t.wizard_id) as nf
           from wb.towers t join wb.wizards w on w.id = t.wizard_id loop
    if r.active then
      size := size + (e->>'bb_base')::float + (e->>'bb_per_floor')::float * r.nf;
      power := power + wb.bigbad_power(r.wizard_id, v.kind);
    else power := power + wb.bigbad_power(r.wizard_id, v.kind) * (e->>'absent_share')::float; end if;
  end loop;
  size := greatest(size, (e->>'bb_base')::float) * (wb.cfg('bb_threat') #>> '{}')::float;
  return jsonb_build_object('size', size, 'power', power, 'ratio', power / size);
end $$;

-- put next week's Big Bad on the calendar and announce it: a random day of the
-- week after the last one, between 5 AM and midnight Pacific
create function wb.schedule_bigbad() returns wb.bigbads language plpgsql as $$
declare b wb.bigbads; last_at timestamptz; wk timestamp; arrive timestamptz; v wb.bigbad_variants; k wb.bigbad_kinds; local timestamp; hr text;
begin
  select arrives_at into last_at from wb.bigbads order by arrives_at desc limit 1;
  -- the Monday that starts the Big Bad's week, Pacific time
  wk := date_trunc('week', (coalesce(last_at + interval '7 days', now() + interval '1 day')) at time zone 'America/Los_Angeles');
  loop
    arrive := (wk + make_interval(days => floor(random() * 7)::int, mins => 300 + floor(random() * 1140)::int)) at time zone 'America/Los_Angeles';
    exit when arrive > now() + interval '12 hours';
    wk := wk + interval '7 days';
  end loop;
  select * into v from wb.bigbad_variants x
    where x.key not in (select variant from wb.bigbads order by arrives_at desc limit 12) order by random() limit 1;
  if v.key is null then select * into v from wb.bigbad_variants order by random() limit 1; end if;
  select * into k from wb.bigbad_kinds where key = v.kind;
  insert into wb.bigbads (variant, arrives_at) values (v.key, arrive) returning * into b;
  local := arrive at time zone 'America/Los_Angeles';
  hr := to_char(local, 'FMHH12') || case when to_char(local, 'MI') = '00' then ' o''clock' else ':' || to_char(local, 'MI') end
        || case when extract(hour from local) < 12 then ' in the morning' when extract(hour from local) < 18 then ' in the afternoon' else ' in the evening' end;
  insert into wb.chronicle (text, kind) values (format('Be it known that %s shall come upon the land on %s at %s, Pacific reckoning. %s',
    v.name, to_char(local, 'FMDay the FMDDth of FMMonth'), hr, k.hint), 'bigbad');
  return b;
end $$;

-- the Big Bad arrives
create function wb.resolve_bigbad(bid bigint) returns wb.bigbads language plpgsql as $$
declare e jsonb := wb.cfg('econ'); b wb.bigbads; v wb.bigbad_variants; odds jsonb; oc text; r record; t wb.towers; w wb.wizards;
        k double precision := (e->>'stat_k')::float; best double precision := -1; hero_id uuid; hero_name text; nf int;
        d_mana double precision; d_odd double precision; messes int[]; p double precision;
begin
  select * into b from wb.bigbads where id = bid for update;
  if b.outcome is not null then return b; end if;
  select * into v from wb.bigbad_variants where key = b.variant;
  for r in select wizard_id, settled_at from wb.towers loop
    perform wb.settle(r.wizard_id, greatest(b.arrives_at, r.settled_at));
  end loop;
  odds := wb.bigbad_odds(b, b.arrives_at);
  oc := case when (odds->>'ratio')::float >= (e->>'rout_at')::float then 'rout'
             when (odds->>'ratio')::float >= (e->>'standoff_at')::float then 'standoff' else 'shenanigans' end;
  for r in select tw.wizard_id from wb.towers tw loop
    select * into t from wb.towers where wizard_id = r.wizard_id;
    select * into w from wb.wizards where id = r.wizard_id;
    select count(*) into nf from wb.floors where wizard_id = t.wizard_id;
    p := wb.bigbad_power(t.wizard_id, v.kind);
    if not wb.active_at(w, b.arrives_at) then
      insert into wb.bigbad_raids (bigbad_id, wizard_id, power, active) values (bid, t.wizard_id, p, false);
      continue;
    end if;
    -- everyone who was around gets something, however it went
    d_mana := (e->>'bb_mana_base')::float + (e->>'bb_mana_per_floor')::float * nf
      + case when oc = 'rout' then coalesce((select mana from wb.bigbad_pledges x where x.bigbad_id = bid and x.wizard_id = t.wizard_id), 0) * (e->>'pledge_refund')::float else 0 end;
    d_odd := (e->'bb_odd'->>oc)::float;
    messes := null;
    if oc = 'shenanigans' then
      select array_agg(idx) into messes from (select idx from wb.floors where wizard_id = t.wizard_id and idx > 0 order by random() limit (e->>'bb_messes')::int) m;
      update wb.floors set mess = v.mark,
        mess_until = b.arrives_at + make_interval(secs => 3600 * (e->>'mess_hours')::float / (1 + k * (wb.tower_stats(t.wizard_id)->>'mending')::float))
      where wizard_id = t.wizard_id and idx = any(coalesce(messes, '{}'));
    end if;
    update wb.towers set mana = mana + d_mana, odd = odd + d_odd,
      tea = case when oc = 'shenanigans' then greatest(0, tea - (e->>'tea_spilled')::float) else tea end
    where wizard_id = t.wizard_id;
    p := p + coalesce((select mana from wb.bigbad_pledges x where x.bigbad_id = bid and x.wizard_id = t.wizard_id), 0) * (e->>'ward_per_mana')::float;
    if p > best then best := p; hero_id := t.wizard_id; hero_name := w.name; end if;
    insert into wb.bigbad_raids (bigbad_id, wizard_id, power, active, mana, odd, mess_floors) values (bid, t.wizard_id, p, true, d_mana, d_odd, messes);
  end loop;
  update wb.config set value = to_jsonb(least(10, greatest(0.3, (value #>> '{}')::float * (e->'threat_after'->>oc)::float))) where key = 'bb_threat';
  insert into wb.chronicle (at, text, kind) values (b.arrives_at,
    case oc when 'rout' then format(v.rout, coalesce(hero_name, 'Nobody in particular')) when 'standoff' then v.standoff else v.mess end, 'bigbad');
  update wb.bigbads set size = (odds->>'size')::float, power = (odds->>'power')::float, outcome = oc, hero = hero_id, resolved_at = now()
  where id = bid returning * into b;
  return b;
end $$;

-- ---------------------------------------------------------------- the tick: settle what has arrived, keep the calendar full
create or replace function wb.invasion_tick() returns void language plpgsql as $$
declare v wb.invasions; b wb.bigbads; slots int; pending int; e jsonb := wb.cfg('econ');
begin
  if not wb.towers_open() then return; end if;
  perform pg_advisory_xact_lock(4242);   -- one tick at a time
  -- a band whose towers have all gone (a wizard started over) wanders off
  delete from wb.invasions i where i.outcome is null and i.targets is not null
    and not exists (select 1 from wb.towers t where t.wizard_id = any(i.targets));
  for v in select * from wb.invasions where outcome is null and arrives_at <= now() order by arrives_at loop
    perform wb.resolve_invasion(v.id);
  end loop;
  for b in select * from wb.bigbads where outcome is null and arrives_at <= now() order by arrives_at loop
    perform wb.resolve_bigbad(b.id);
  end loop;
  -- one band for every five wizards who have been around
  slots := ceil((select count(*) from wb.active_towers(now())) / (e->>'wizards_per_band')::float)::int;
  select count(*) into pending from wb.invasions where outcome is null;
  while pending < slots loop
    exit when wb.schedule_attack() is null;
    pending := pending + 1;
  end loop;
  if not exists (select 1 from wb.bigbads where outcome is null) then perform wb.schedule_bigbad(); end if;
end $$;

-- can this wizard see this band yet: everyone half an hour out; its targets sooner
-- with Wisdom; towers with an Observatory or a Bell Tower as soon as it sets out
create function wb.sees_attack(wid uuid, v wb.invasions) returns boolean language sql stable as $$
  select now() >= v.warned_at
      or wb.spotter(wid)
      or (wid = any(v.targets) and now() >= v.warned_at - make_interval(mins => round((wb.cfg('econ')->>'attack_warn_per_wisdom')::float * (wb.tower_stats(wid)->>'wisdom')::float)::int))
      or now() >= v.warned_at - make_interval(hours => coalesce((select (t.levels->>'spyglass')::int from wb.towers t where t.wizard_id = wid), 0))
$$;

-- the bands in sight, for one viewer
create function wb.attacks_view(viewer uuid) returns json language sql stable as $$
  select coalesce(json_agg(x order by x->>'arrives_at'), '[]') from (
    select json_build_object('id', v.id, 'foe', v.foe, 'name', f.name, 'arrives_at', v.arrives_at, 'x', v.x, 'y', v.y,
      'targets', (select json_agg(json_build_object('id', z.id, 'name', z.name, 'x', t.x, 'y', t.y)) from unnest(v.targets) u join wb.wizards z on z.id = u join wb.towers t on t.wizard_id = u),
      'you', viewer = any(v.targets),
      'size', round((o->>'size')::numeric), 'scared', round((o->>'scared')::numeric), 'power', round((o->>'power')::numeric), 'ratio', o->'ratio',
      'ward', v.ward,
      'helped', (select json_build_object('mana', p.mana, 'blades', p.blades) from wb.pledges p where p.invasion_id = v.id and p.wizard_id = viewer)) as x
    from wb.invasions v join wb.foes f on f.key = v.foe, lateral (select wb.attack_odds(v) as o) oo
    where v.outcome is null and v.targets is not null and wb.sees_attack(viewer, v)) s
$$;

-- the Big Bad on the calendar, for one viewer
create function wb.bigbad_view(viewer uuid) returns json language sql stable as $$
  select json_build_object('id', b.id, 'variant', b.variant, 'kind', v.kind, 'name', v.name, 'hint', k.hint, 'arrives_at', b.arrives_at,
    'ward', b.ward, 'size', round((o->>'size')::numeric), 'power', round((o->>'power')::numeric), 'ratio', o->'ratio',
    'yours', round(wb.bigbad_power(viewer, v.kind)::numeric),
    'pledged', coalesce((select p.mana from wb.bigbad_pledges p where p.bigbad_id = b.id and p.wizard_id = viewer), 0))
  from wb.bigbads b join wb.bigbad_variants v on v.key = b.variant join wb.bigbad_kinds k on k.key = v.kind,
       lateral (select wb.bigbad_odds(b, now()) as o) oo
  where b.outcome is null order by b.arrives_at limit 1
$$;

-- what the last Big Bad did to this tower
create function wb.last_bigbad(wid uuid) returns json language sql stable as $$
  select json_build_object('name', v.name, 'kind', v.kind, 'outcome', b.outcome, 'at', b.arrives_at, 'active', r.active,
    'mana', r.mana, 'odd', r.odd, 'mess_floors', r.mess_floors, 'hero', (select name from wb.wizards where id = b.hero))
  from wb.bigbad_raids r join wb.bigbads b on b.id = r.bigbad_id join wb.bigbad_variants v on v.key = b.variant
  where r.wizard_id = wid order by b.arrives_at desc limit 1
$$;

-- ---------------------------------------------------------------- helping
-- send Mana or Blades to a band's targets, from anywhere on the map
create function public.wb_help(spell text, attack bigint, mana int default 0, blades int default 0) returns json
language plpgsql security definer set search_path = '' as $$
declare w wb.wizards := wb.who(spell); e jsonb := wb.cfg('econ'); t wb.towers; v wb.invasions; st jsonb; k double precision; m int; bl int;
begin
  if w.id is null then return wb.denied(); end if;
  if not wb.towers_open() then perform wb.fail('The towers have not risen yet.'); end if;
  if not wb.allow(w.id::text, 'act', 600, interval '10 minutes') then perform wb.fail('Your apprentices need a breather. Try again in a minute.'); end if;
  perform wb.invasion_tick();
  t := wb.settle(w.id);
  if t.wizard_id is null then perform wb.fail('Choose where your tower will stand first.'); end if;
  select * into v from wb.invasions where id = attack for update;
  if v.id is null or v.outcome is not null then perform wb.fail('That fight is already over.'); end if;
  if not wb.sees_attack(w.id, v) then perform wb.fail('Nobody can see that band yet.'); end if;
  m := least(greatest(coalesce(wb_help.mana, 0), 0), floor(t.mana)::int); bl := least(greatest(coalesce(wb_help.blades, 0), 0), floor(t.blades)::int);
  if m + bl < 1 then perform wb.fail('You have nothing to send.'); end if;
  st := wb.tower_stats(w.id); k := (e->>'stat_k')::float;
  update wb.towers tw set mana = tw.mana - m, blades = tw.blades - bl where tw.wizard_id = w.id;
  insert into wb.pledges (invasion_id, wizard_id, mana, blades) values (v.id, w.id, m, bl)
    on conflict (invasion_id, wizard_id) do update set mana = wb.pledges.mana + excluded.mana, blades = wb.pledges.blades + excluded.blades;
  update wb.invasions i set ward = i.ward + m * (e->>'ward_per_mana')::float * (1 + k * (st->>'wisdom')::float)
                                      + bl * (e->>'help_blade_ward')::float * (1 + k * (st->>'might')::float)
  where i.id = v.id;
  return wb.attacks_view(w.id);
end $$;

-- tidy a mess, in your own tower or one within your reach (Mending)
create function public.wb_tidy(spell text, tower uuid, idx int) returns json
language plpgsql security definer set search_path = '' as $$
declare w wb.wizards := wb.who(spell); e jsonb := wb.cfg('econ'); mine wb.towers; there wb.towers; fl wb.floors; d double precision;
begin
  if w.id is null then return wb.denied(); end if;
  if not wb.towers_open() then perform wb.fail('The towers have not risen yet.'); end if;
  mine := wb.settle(w.id);
  if mine.wizard_id is null then perform wb.fail('Choose where your tower will stand first.'); end if;
  select * into there from wb.towers where wizard_id = tower;
  select * into fl from wb.floors f where f.wizard_id = tower and f.idx = wb_tidy.idx;
  if fl.wizard_id is null or fl.mess is null or fl.mess_until <= now() then perform wb.fail('That floor is as tidy as it gets.'); end if;
  d := sqrt(power(there.x - mine.x, 2) + power(there.y - mine.y, 2));
  if d > wb.reach(w.id) then perform wb.fail('That tower is out of your reach. Mending reaches farther.'); end if;
  if mine.mana < (e->>'tidy_mana')::float then perform wb.fail(format('Tidying up takes %s Mana.', e->>'tidy_mana')); end if;
  update wb.towers set mana = mana - (e->>'tidy_mana')::float where wizard_id = w.id;
  update wb.floors set mess = null, mess_until = null where wizard_id = tower and floors.idx = wb_tidy.idx;
  if tower <> w.id then
    insert into wb.chronicle (text, kind) values (format('In this year %s came over to help %s tidy up, and brought a mop.', w.name, (select name from wb.wizards where id = tower)), 'help');
  end if;
  return wb.tower_view(tower, w.id);
end $$;

revoke all on function wb.tower_stats(uuid), wb.active_towers(timestamptz), wb.schedule_attack(), wb.tower_scare(uuid), wb.reach(uuid),
  wb.attack_odds(wb.invasions), wb.bigbad_power(uuid, text), wb.bigbad_odds(wb.bigbads, timestamptz), wb.schedule_bigbad(),
  wb.resolve_bigbad(bigint), wb.sees_attack(uuid, wb.invasions), wb.attacks_view(uuid), wb.bigbad_view(uuid), wb.last_bigbad(uuid)
  from public, anon, authenticated;
revoke all on function public.wb_help(text, bigint, int, int), public.wb_tidy(text, uuid, int) from public, anon, authenticated;
grant execute on function public.wb_help(text, bigint, int, int), public.wb_tidy(text, uuid, int) to anon;

-- the old world-wide waves are gone
drop function wb.invasion_view(uuid, uuid);
drop function wb.schedule_invasion(timestamptz);
drop function wb.invasion_odds(timestamptz, double precision);
drop function wb.sees_wave(uuid, wb.invasions);

-- ---------------------------------------------------------------- stats that grow, attacks and the Big Bad reach the views
CREATE OR REPLACE FUNCTION wb.settle(wid uuid, upto timestamp with time zone DEFAULT now())
 RETURNS wb.towers
 LANGUAGE plpgsql
AS $function$
declare e jsonb := wb.cfg('econ'); t wb.towers; w wb.wizards; st jsonb; kinds text[]; named int;
        mins double precision; steps int; dt double precision; r jsonb; i int; cap int; nf int;
        new_kinds text[] := '{}'; nm text; q text; need int;
begin
  select * into t from wb.towers where wizard_id = wid for update;
  if t.wizard_id is null then return t; end if;
  select * into w from wb.wizards where id = wid;
  st := wb.tower_stats(wid);
  select array_agg(kind order by idx) into kinds from wb.floors where wizard_id = wid;
  kinds := coalesce(kinds, '{}');
  select count(*) into named from wb.apprentices where wizard_id = wid;
  mins := least(extract(epoch from (upto - t.settled_at)) / 60.0, (e->>'cap_hours')::float * 60);
  if mins > 0 then
    steps := greatest(1, least(240, ceil(mins)::int)); dt := mins / steps;
    for i in 1..steps loop
      r := wb.rates(t, kinds, st, w.look->>'school', named);
      t.mana := t.mana + dt * (r->>'mana')::float;
      t.lore := t.lore + dt * (r->>'lore')::float;
      t.odd := t.odd + dt * (r->>'odd')::float;
      t.blades := t.blades + dt * (r->>'blades')::float;
      t.tea := least(1, greatest(0, t.tea + dt * (r->>'tea')::float));
      cap := wb.beds(array_length(kinds, 1));
      t.minions := least(greatest(cap, t.minions), t.minions + dt * (r->>'minions')::float);
      if not t.conjuring and t.minions >= (e->>'conjure_at')::float then
        t.conjuring := true;
        insert into wb.chronicle (at, text, kind) values (t.settled_at + make_interval(secs => i * dt * 60),
          format('In this year the apprentices of %s learned to conjure minions, and the tower grew noisy.', w.name), 'tower');
      end if;
      if t.building is not null then
        t.building := jsonb_set(t.building, '{done}', to_jsonb(least((t.building->>'need')::float, (t.building->>'done')::float + dt * (r->>'stones')::float)));
        if (t.building->>'done')::float >= (t.building->>'need')::float then
          kinds := kinds || (t.building->>'kind'); new_kinds := new_kinds || (t.building->>'kind');
          insert into wb.chronicle (at, text, kind) values (t.settled_at + make_interval(secs => i * dt * 60),
            format('In this year a %s was raised upon the tower of %s.', wb.floor_name(t.building->>'kind'), w.name), 'tower');
          t.building := null;
        end if;
      end if;
      -- scribes turn the pages of the current research; the Archivist starts the next one
      if t.research is not null then
        t.research := jsonb_set(t.research, '{done}', to_jsonb(least((t.research->>'need')::float, (t.research->>'done')::float + dt * (r->>'pages')::float)));
      end if;
      t := wb.finish_research(t, w, t.settled_at + make_interval(secs => i * dt * 60));
      if t.archivist and t.research is null then t := wb.archivist_picks(t); end if;
      -- the Foreman builds what is queued first, and picks only when the queue is empty
      if t.foreman and t.building is null and t.mana >= wb.floor_cost(array_length(kinds, 1)) then
        nf := array_length(kinds, 1);
        t.mana := t.mana - wb.floor_cost(nf);
        if coalesce(array_length(t.queue, 1), 0) > 0 then
          t.building := jsonb_build_object('kind', t.queue[1], 'need', wb.floor_work(nf), 'done', 0, 'by', 'queue');
          t.queue := t.queue[2:];
        else
          t.building := jsonb_build_object('kind', wb.next_floor(kinds, w.look->>'school'), 'need', wb.floor_work(nf), 'done', 0, 'by', 'foreman');
        end if;
      end if;
    end loop;
  end if;
  -- a floor whose last stone was laid by hand
  if t.building is not null and (t.building->>'done')::float >= (t.building->>'need')::float then
    kinds := kinds || (t.building->>'kind'); new_kinds := new_kinds || (t.building->>'kind');
    insert into wb.chronicle (text, kind) values (format('In this year a %s was raised upon the tower of %s.', wb.floor_name(t.building->>'kind'), w.name), 'tower');
    t.building := null;
  end if;
  -- research finished by hand
  t := wb.finish_research(t, w, now());
  -- the Foreman starts a floor right away when you queue one (no time has passed)
  if t.foreman and t.building is null and coalesce(array_length(t.queue, 1), 0) > 0
     and t.mana >= wb.floor_cost(array_length(kinds, 1)) then
    nf := array_length(kinds, 1);
    t.mana := t.mana - wb.floor_cost(nf);
    t.building := jsonb_build_object('kind', t.queue[1], 'need', wb.floor_work(nf), 'done', 0, 'by', 'queue');
    t.queue := t.queue[2:];
  end if;
  -- floors finished while settling
  nf := (select coalesce(max(idx), -1) from wb.floors where wizard_id = wid);
  for i in 1..coalesce(array_length(new_kinds, 1), 0) loop
    insert into wb.floors (wizard_id, idx, kind) values (wid, nf + i, new_kinds[i]);
  end loop;
  -- named apprentices arrive at minion-count milestones (up to 12 in all)
  need := 1 + (select count(*) from jsonb_array_elements_text(e->'named_at') m where m::float <= t.minions);
  while named < least(need, 12) loop
    select n.name into nm from wb.apprentice_names n
      where n.name not in (select a.name from wb.apprentices a where a.wizard_id = wid) order by random() limit 1;
    select quirk into q from wb.quirks order by random() limit 1;
    insert into wb.apprentices (wizard_id, name, quirk) values (wid, coalesce(nm, 'Apprentice ' || (named + 1)), q);
    insert into wb.chronicle (text, kind) values (format('In this year the apprentice %s came to the tower of %s, and %s.', coalesce(nm, 'Nobody'), w.name, q), 'apprentice');
    named := named + 1;
  end loop;
  t.settled_at := upto;
  update wb.towers set mana = t.mana, lore = t.lore, odd = t.odd, blades = t.blades, minions = t.minions, tea = t.tea,
    settled_at = t.settled_at, building = t.building, conjuring = t.conjuring, queue = t.queue, research = t.research, levels = t.levels where wizard_id = wid;
  return t;
end $function$

;

CREATE OR REPLACE FUNCTION wb.tower_view(wid uuid, viewer uuid)
 RETURNS json
 LANGUAGE plpgsql
 STABLE
AS $function$
declare e jsonb := wb.cfg('econ'); t wb.towers; w wb.wizards; kinds text[]; named int; st jsonb; r jsonb; nf int;
begin
  select * into t from wb.towers where wizard_id = wid;
  select * into w from wb.wizards where id = wid;
  select array_agg(kind order by idx) into kinds from wb.floors where wizard_id = wid;
  kinds := coalesce(kinds, '{}'); nf := coalesce(array_length(kinds, 1), 0);
  select count(*) into named from wb.apprentices where wizard_id = wid;
  st := wb.tower_stats(wid);
  r := wb.rates(t, kinds, st, w.look->>'school', named);
  return (jsonb_build_object(
    'id', wid, 'name', w.name, 'title', w.title, 'look', w.look, 'you', wid = viewer, 'stats', st,
    'affinity', wb.affinity(w.look->>'school'),
    'at', t.settled_at,
    'mana', t.mana, 'lore', t.lore, 'odd', t.odd, 'blades', t.blades, 'tea', t.tea, 'minions', t.minions,
    'beds', wb.beds(nf), 'nooks_per_floor', (e->>'beds_per_floor')::int, 'click_minions', (e->>'click_minions')::float, 'rates', r,
    'floors', (select json_agg(json_build_object('idx', f.idx, 'kind', f.kind, 'staff', (r->'staff'->>(f.idx))::float,
                 'mess', case when f.mess_until > now() then f.mess end, 'mess_until', case when f.mess_until > now() then f.mess_until end) order by f.idx) from wb.floors f where f.wizard_id = wid),
    'research', t.research, 'levels', t.levels, 'archivist', t.archivist, 'archivist_lore', (e#>>'{research,archivist_lore}')::int,
    'can_research', exists (select 1 from wb.floors f where f.wizard_id = wid and f.kind in ('library', 'scriptorium')),
    'upgrades', (select json_agg(json_build_object('key', u.key, 'name', u.name, 'does', u.does, 'max', u.max,
        'level', coalesce((t.levels->>u.key)::int, 0), 'cost', wb.research_cost(coalesce((t.levels->>u.key)::int, 0))) order by u.ord) from wb.upgrades u), 'last_raid', wb.last_raid(wid),
    'apprentices', (select coalesce(json_agg(json_build_object('name', a.name, 'quirk', a.quirk) order by a.id), '[]') from wb.apprentices a where a.wizard_id = wid),
    'building', t.building, 'floor_cost', wb.floor_cost(nf),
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
    'attacks', wb.attacks_view(viewer), 'bigbad', wb.bigbad_view(viewer), 'last_bigbad', wb.last_bigbad(wid), 'reach', round(wb.reach(viewer)::numeric)
  ))::json;
end $function$

;

CREATE OR REPLACE FUNCTION public.wb_act(spell text, act text, n integer DEFAULT 1, kind text DEFAULT NULL::text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); e jsonb := wb.cfg('econ'); t wb.towers; b wb.bigbads; u wb.upgrades; lvl int; st jsonb; nf int; named int; most double precision; k double precision; boost double precision;
begin
  if w.id is null then return wb.denied(); end if;
  if not wb.towers_open() then perform wb.fail('The towers have not risen yet.'); end if;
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
      if t.minions >= wb.beds(nf) then perform wb.fail('Every nook is full of minions. Build another floor first.'); end if;
      update wb.towers set minions = least(wb.beds(nf), minions + n * boost * (e->>'click_minions')::float * (1 + k * (st->>'wisdom')::float)), click_at = now() where wizard_id = w.id;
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
    if t.mana < wb.floor_cost(nf) then perform wb.fail('Not enough Mana for another floor yet.'); end if;
    update wb.towers set mana = mana - wb.floor_cost(nf),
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
end $function$

;

CREATE OR REPLACE FUNCTION public.wb_world(spell text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell);
begin
  if w.id is null then return wb.denied(); end if;
  perform wb.invasion_tick();
  return json_build_object(
    'now', now(),
    'launch_at', wb.cfg('launch_at'),
    'towers_open', wb.towers_open(),
    'towers', (select coalesce(json_agg(json_build_object('id', z.id, 'name', z.name, 'title', z.title, 'look', z.look, 'x', t.x, 'y', t.y, 'you', z.id = w.id,
                 'floors', (select count(*) from wb.floors f where f.wizard_id = t.wizard_id))), '[]')
               from wb.towers t join wb.wizards z on z.id = t.wizard_id),
    'wizards', (select count(*) from wb.wizards),
    'attacks', wb.attacks_view(w.id), 'bigbad', wb.bigbad_view(w.id), 'reach', case when exists (select 1 from wb.towers t where t.wizard_id = w.id) then round(wb.reach(w.id)::numeric) end,
    'posts', (select coalesce(json_agg(p order by p.pinned desc, p.at desc), '[]') from (
               select p.id, p.courier, p.heading, p.body, p.signature, p.deliver_at as at,
                      (p.pinned_until is not null and p.pinned_until > now()) as pinned,
                      exists (select 1 from wb.flags f where f.post_id = p.id and f.wizard_id = w.id) as flagged
               from wb.posts p where p.to_wizard is null and not p.hidden and p.deliver_at <= now()
               order by p.deliver_at desc limit 60) p),
    'letters', (select coalesce(json_agg(p order by p.at desc), '[]') from (
               select p.id, p.heading, p.body, p.signature, p.deliver_at as at
               from wb.posts p where p.to_wizard = w.id and not p.hidden and p.deliver_at <= now()
               order by p.deliver_at desc limit 30) p),
    'pending', (select count(*) from wb.posts p where p.wizard_id = w.id and p.deliver_at > now()),
    'chronicle', (select coalesce(json_agg(ch order by ch.at desc), '[]') from (
               select c.at, c.text from wb.chronicle c where c.at <= now() order by c.at desc limit 40) ch)
  );
end $function$

;

