-- Tea, for real (design: "Tea design proposal" Claude Doc, approved by Shawn Dec 17).
-- Tea used to drain a flat 1% a minute while the Hearth alone brewed 2%, so it sat at
-- 100% in every tower. Now it is supply and demand, counted in cups an hour:
--   * every worker drinks (a minion 1 cup, a named apprentice 3), Bathhouses calm the
--     thirst a little, and the Bottomless Teapot research cuts it further;
--   * staffed floors brew (Hearth, Kitchen, Garden, Bell Tower, and the new Tea Room);
--     the apprentice on kettle duty today brews better or worse;
--   * the Tea bar drifts (10 points an hour) toward brewed / drunk, so a tower needs
--     about one tea floor for every five or six floors to stay Calm.
-- Tea still lifts work speed (0.6x empty to 1.2x full) and now has four moods:
-- Calm, Fine, Jittery, Frazzled. Moods change apprentice lives (more friends when
-- Calm, more squabbles and crazes when Jittery), Frazzled towers have small funny
-- accidents, and an apprentice left Frazzled for 12 hours goes to stay with a
-- neighbour who has good Tea until the kettle is on again. Nobody leaves for good.
-- Wizards away for 3+ days: Tea never drops below 40% and nobody leaves.
-- New: wb_tea(spell, act, tower): put the kettle on, send a neighbour a pot, throw a tea party.

-- ---------------------------------------------------------------- tuning
update wb.config set value = (value - 'tea' - 'tea_decay')
  || jsonb_build_object(
    'teacups', '{
      "drink_minion": 1, "drink_named": 3,
      "brew": {"hearth": 0.5, "kitchen": 5, "garden": 6, "belfry": 1, "tearoom": 8},
      "bath_calm": 0.1, "bath_calm_max": 0.3, "teapot_cut": 0.15,
      "drift": 0.1,
      "calm": 0.75, "fine": 0.45, "jittery": 0.2,
      "kettle": 0.05, "kettle_secs": 30,
      "away_floor": 0.4, "away_days": 3,
      "chaos": 6, "chaos_hours": 24,
      "leave_hours": 12, "host_min": 0.7, "home_at": 0.6, "home_hours": 6,
      "souvenir_odd": 2, "souvenir_lore": 25,
      "pot": 0.15, "pot_mana": 10, "party": 0.1,
      "duty_good": 1.2, "duty_bad": 0.9
    }'::jsonb,
    'unlock', (value->'unlock') || '{"tearoom": 6}'::jsonb)
where key = 'econ';

update wb.upgrades set does = 'The tower drinks 15% less Tea a level.' where key = 'teapot';

-- ---------------------------------------------------------------- the Tea Room
create or replace function wb.floor_kind_ok(k text) returns boolean language sql immutable as $$
  select k in ('kitchen','library','garden','observatory','forge','mirrors','rooftop','hall',
               'workshop','bathhouse','armory','scriptorium','belfry','alchemy','dormitory','menagerie','music','tearoom')
$$;
create or replace function wb.floor_name(k text) returns text language sql immutable as $$
  select case k when 'hearth' then 'Hearth' when 'kitchen' then 'Kitchen' when 'library' then 'Library' when 'garden' then 'Garden'
    when 'observatory' then 'Observatory' when 'forge' then 'Forge' when 'mirrors' then 'Hall of Mirrors'
    when 'rooftop' then 'Rooftop' when 'hall' then 'Conjuring Hall' when 'workshop' then 'Tinker''s Workshop'
    when 'bathhouse' then 'Bathhouse' when 'armory' then 'Armory' when 'scriptorium' then 'Scriptorium'
    when 'belfry' then 'Bell Tower' when 'alchemy' then 'Alchemy Lab' when 'dormitory' then 'Dormitory'
    when 'menagerie' then 'Menagerie' when 'music' then 'Music Room' when 'tearoom' then 'Tea Room' else k end
$$;
create or replace function wb.next_floor(kinds text[], school text) returns text language sql stable as $$
  select coalesce(
    (select k from unnest(array[wb.affinity(school),'kitchen','library','hall','garden','observatory','workshop','forge',
                                'bathhouse','armory','mirrors','scriptorium','belfry','rooftop','alchemy','tearoom','dormitory','menagerie','music'])
       with ordinality as u(k, o)
     where not (k = any(kinds)) and coalesce(array_length(kinds, 1), 0) >= wb.floor_unlock(k) order by o limit 1), 'kitchen')
$$;
insert into wb.floor_stats (kind, stat, amount) values ('tearoom', 'mending', 0.5) on conflict do nothing;
insert into wb.life_lines (kind, n, text) values
  ('work_tearoom', 1, 'laid out the cups in the Tea Room'),
  ('work_tearoom', 2, 'polished the good teapot in the Tea Room'),
  ('work_tearoom', 3, 'cut the crusts off a mountain of tiny sandwiches'),
  ('work_tearoom', 4, 'warmed the pots in the Tea Room, one at a time, properly')
on conflict do nothing;

-- ---------------------------------------------------------------- what we keep
alter table wb.towers
  add column kettle_at timestamptz,          -- the last pot the wizard put on
  add column tea_low_since timestamptz,      -- Frazzled since (null when not)
  add column tea_ok_since timestamptz,       -- good enough to come home to since (null when not)
  add column chaos_hour bigint,              -- the last hour a Frazzled tower rolled for an accident
  add column duty_day date,                  -- whose turn on the kettle, and how good they are at it
  add column duty_id bigint,
  add column duty_mult double precision not null default 1,
  add column party_day date,                 -- the last day the Tea Room threw a party
  add column tea_away int not null default 0,    -- counted fresh whenever the tower is settled or shown
  add column tea_guests int not null default 0;
alter table wb.apprentices
  add column away_since timestamptz,         -- gone for tea since
  add column away_to uuid;                   -- whose tower; null while away means the Crossroads Teahouse

-- lines for apprentices' diaries that the Tea writes (kettle duty, accidents, holidays, parties)
create table wb.tea_notes (
  id bigint generated always as identity primary key,
  apprentice_id bigint not null references wb.apprentices(id) on delete cascade,
  day date not null, text text not null
);
create index on wb.tea_notes (apprentice_id, day);
alter table wb.tea_notes enable row level security;

-- pots sent between towers, one an hour from each wizard to each neighbour
create table wb.tea_pots (
  id bigint generated always as identity primary key,
  from_id uuid not null references wb.wizards(id) on delete cascade,
  to_id uuid not null references wb.wizards(id) on delete cascade,
  at timestamptz not null default now()
);
create index on wb.tea_pots (from_id, to_id, at);
alter table wb.tea_pots enable row level security;

-- small accidents in a Frazzled tower: "In this year the Tea ran low in the tower of X, and <text>."
create table wb.tea_chaos (
  key text primary key, floor text, mark text not null, text text not null, diary text not null
);
alter table wb.tea_chaos enable row level security;
create table wb.tea_chaos_seen (wizard_id uuid not null references wb.wizards(id) on delete cascade, key text not null, at timestamptz not null default now());
create index on wb.tea_chaos_seen (wizard_id, at);
alter table wb.tea_chaos_seen enable row level security;

insert into wb.tea_chaos (key, floor, mark, text, diary) values
  ('colour_books',  'library',     'scrolls',  'someone filed every book in the Library by colour',                     'Somebody filed the Library by colour. It looks lovely. Nobody can find anything.'),
  ('forge_tea',     'forge',       'teacups',  'three apprentices tried to brew tea in the Forge, and now the Blades smell of bergamot', 'We tried brewing in the Forge. The tea was ready in one second and tasted of anvil.'),
  ('stair_polish',  null,          'puddle',   'a minion got wound up and polished the same stair for six hours',       'One of the minions polished the same stair all afternoon. You can see your face in it. You can see your future in it.'),
  ('not_tea',       'kitchen',     'notes',    'somebody labelled every jar in the Kitchen NOT TEA, and some of them were tea', 'Every jar in the Kitchen says NOT TEA now. I checked. Some of them are tea. Trust nobody.'),
  ('kettle_lost',   null,          'teacups',  'the apprentices searched the whole tower for the kettle, which was on the stove', 'Spent the morning looking for the kettle. It was on the stove. It is always on the stove.'),
  ('stars_wrong',   'observatory', 'scrolls',  'the star charts were redrawn in a hurry, and two constellations are now the same duck', 'Redrew the star charts in a rush. There are two Ducks now. I am not changing it.'),
  ('mirror_talk',   'mirrors',     'notes',    'an apprentice argued with their reflection in the Hall of Mirrors and lost', 'Had words with my reflection. It had better words.'),
  ('roof_kites',    'rooftop',     'notes',    'every kite on the Rooftop was flown at once, and they are now one big knot', 'We flew every kite at once. They are now one kite. A sort of kite-cloud.'),
  ('chalk_circle',  'hall',        'scrolls',  'the conjuring circle was drawn as a square, and the minions came out slightly boxy', 'I drew the circle a bit square. The new minions are a bit square. They seem fine about it.'),
  ('gears_back',    'workshop',    'scrolls',  'every gear in the Workshop was put back on backwards, so the clock now runs to lunch', 'Put the gears back backwards. The clock only goes as far as lunch now and then gives up.'),
  ('bath_soup',     'bathhouse',   'puddle',   'somebody mistook the Bathhouse for a very large teacup',                 'Somebody tried to brew tea in the big bath. It was very weak and very warm.'),
  ('armour_on',     'armory',      'cones',    'two apprentices put on every helmet in the Armory at once and got stuck', 'Wore six helmets at once to see if I could. I could not take them off for an hour.'),
  ('ink_spill',     'scriptorium', 'scrolls',  'the Scriptorium copied out the shopping list four hundred times',       'Copied out the shopping list by mistake. Four hundred times. We have a lot of shopping lists now.'),
  ('bell_wrong',    'belfry',      'notes',    'the tea bell was rung so often that everyone stopped coming',            'Rang the tea bell to say there was no tea. Then again to say sorry. Then everyone stopped coming.'),
  ('flask_mix',     'alchemy',     'puddle',   'the Alchemy Lab brewed something that is technically tea and also technically a small fog', 'Brewed tea in the Alchemy Lab. It is a fog now. It is a nice fog. It smells of biscuits.'),
  ('pillow_fort',   'dormitory',   'scrolls',  'every pillow in the Dormitory went into one enormous fort, and nobody would come out', 'Built a pillow fort. It has a moat now. The moat is also pillows.'),
  ('beast_tea',     'menagerie',   'teacups',  'the creatures in the Menagerie were served the last of the tea and asked for more', 'Gave the last of the tea to the creatures. They want more. They are looking at me.'),
  ('drum_jitter',   'music',       'notes',    'the Music Room played one very fast song, then another very fast song',  'Played the same song nine times, faster each time. The last one took four seconds.'),
  ('garden_sprint', 'garden',      'weeds',    'the Garden was watered three times before breakfast and is now mostly pond', 'I watered the Garden. So did everyone else. The Garden is a pond now. The frogs are pleased.'),
  ('hearth_logs',   null,          'scrolls',  'the woodpile was stacked into a perfect, unusable pyramid',             'Stacked the logs into a pyramid. A perfect one. We cannot take any out or it falls on us.'),
  ('sock_drawer',   null,          'scrolls',  'every sock in the tower was sorted by mood',                            'Sorted the socks by mood. Most of them are anxious.'),
  ('stairs_count',  null,          'notes',    'the apprentices counted every stair in the tower and got a different number each time', 'Counted the stairs twice. Got 114 and then 9. Nobody is allowed on the stairs until we know.'),
  ('lists',         null,          'scrolls',  'somebody made a list of lists, and then a list of those',               'Made a list of the things to worry about. Then a list of the lists. Felt much better. Then much worse.'),
  ('spoon_line',    'kitchen',     'teacups',  'every spoon in the Kitchen was lined up by height and then everyone was scared to use them', 'All the spoons are in a line by height now. I needed one for stirring. I did not dare.'),
  ('door_signs',    null,          'notes',    'every door in the tower got a sign saying PLEASE KNOCK, including the front one, from outside', 'Somebody put PLEASE KNOCK on every door. I knocked on my own door this morning. I let myself in.'),
  ('broom_parade',  null,          'puddle',   'the brooms were all sweeping at once and swept the same dust round and round', 'All the brooms going at once. The dust went round the tower twice and came back to us.'),
  ('hat_swap',      null,          'scrolls',  'everyone swapped hats by accident and now nobody knows who they are',   'Wore the wrong hat all day. Was somebody else until supper. They did a better job of it.'),
  ('rehearse_calm', null,          'notes',    'the apprentices practised being calm so hard that two of them fainted',  'We practised being calm. I was calmer than anyone. I had to lie down.'),
  ('jam_jars',      'kitchen',     'puddle',   'the Kitchen made jam instead of tea, then tried to drink it',             'Made jam instead of tea by mistake. Tried to drink it anyway. It did not go well.'),
  ('chair_tower',   null,          'cones',    'the chairs were stacked into a smaller second tower in the corner',      'We built a little tower out of chairs. It has a little Hearth. It is cosier than ours.'),
  ('letter_home',   null,          'scrolls',  'every apprentice wrote home at once, and the crows went on strike',      'Wrote a letter home. So did everyone. The crows have unionised.'),
  ('nap_schedule',  null,          'notes',    'somebody drew up a schedule of naps, with naps scheduled to make it',     'There is a nap rota now. I am down for three naps and a nap about naps.'),
  ('candle_count',  'scriptorium', 'scrolls',  'every candle in the Scriptorium was lit at once, to be safe',            'Lit all the candles to be safe. It was very bright and very hot and not at all safe.'),
  ('bucket_chain',  null,          'puddle',   'a bucket chain formed to fetch water for tea, but nobody had a kettle',  'Passed a bucket up the stairs for an hour. We had nowhere to put the water. We poured it back down.'),
  ('menagerie_out', 'menagerie',   'goose',    'a goose from the Menagerie took charge of the stairs',                    'There is a goose on the stairs. It is in charge now. We go round.'),
  ('music_quiet',   'music',       'notes',    'the Music Room tried a very quiet song, and everyone shouted to hear it', 'Played the quietest song. Everyone shouted SORRY? the whole way through.'),
  ('rooftop_hats',  'rooftop',     'scrolls',  'the wind on the Rooftop took six hats, and the apprentices went after them', 'Lost my hat on the Rooftop. Went after it. Lost my other hat.'),
  ('tidy_frenzy',   null,          'cones',    'the apprentices tidied so fast that they tidied away the tidying things', 'Tidied everything. Then the mops. Then each other. Then sat down.'),
  ('tea_ghost',     null,          'teacups',  'somebody swore they saw a pot of tea float past, and the whole tower followed it', 'Saw a teapot float past the window. Followed it. It was a cloud. A teapot-shaped cloud.'),
  ('waiting_line',  'kitchen',     'cones',    'a queue formed outside the Kitchen for tea that was not coming',          'Stood in the queue for tea for an hour. There was no tea. It was a good queue though.')
on conflict do nothing;

-- ---------------------------------------------------------------- the moods
create function wb.tea_mood(x double precision) returns text language sql stable as $$
  select case when x >= (wb.cfg('econ')#>>'{teacups,calm}')::float then 'calm'
              when x >= (wb.cfg('econ')#>>'{teacups,fine}')::float then 'fine'
              when x >= (wb.cfg('econ')#>>'{teacups,jittery}')::float then 'jittery'
              else 'frazzled' end
$$;
-- was the wizard around at this moment (visited within the last few Pacific days)
create function wb.tea_active(wid uuid, at timestamptz) returns boolean language sql stable as $$
  select exists (select 1 from wb.visits v where v.wizard_id = wid
                   and v.day between wb.pacific_day(at) - (wb.cfg('econ')#>>'{teacups,away_days}')::int and wb.pacific_day(at))
$$;
-- apprentice-life odds for a tower in its current mood
create function wb.life_odds(wid uuid) returns jsonb language sql stable as $$
  select case wb.tea_mood(coalesce((select t.tea from wb.towers t where t.wizard_id = wid), 0.7))
    when 'calm' then r || jsonb_build_object('friend', (r->>'friend')::int * 3 / 2, 'love', (r->>'love')::int * 3 / 2)
    when 'jittery' then r || jsonb_build_object('feud', (r->>'feud')::int * 2, 'fad', (r->>'fad')::int * 3 / 2, 'fad_floor', (r->>'fad_floor')::int * 3 / 2)
    when 'frazzled' then r || jsonb_build_object('feud', (r->>'feud')::int * 2, 'fad', (r->>'fad')::int * 3 / 2, 'fad_floor', (r->>'fad_floor')::int * 3 / 2, 'friend', (r->>'friend')::int / 2)
    else r end
  from (select wb.cfg('life') as r) x
$$;
revoke all on function wb.tea_mood(double precision), wb.tea_active(uuid, timestamptz), wb.life_odds(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------- brewing and drinking
-- rates: as before, but Tea is now cups brewed and drunk an hour, and the level it heads for.
-- 'tea' stays the per-minute drift so pages can count it up between polls.
-- t.tea_away / t.tea_guests are counted by whoever calls (settle, tower_view).
CREATE OR REPLACE FUNCTION wb.rates(t wb.towers, kinds text[], st jsonb, school text, named integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
AS $function$
declare e jsonb := wb.cfg('econ'); k double precision := (e->>'stat_k')::float; tc jsonb := e->'teacups';
        here int := greatest(0, named - coalesce(t.tea_away, 0) + coalesce(t.tea_guests, 0));
        cap int := (e->>'floor_staff')::int; workers double precision := t.minions + here;
        aff text := wb.affinity(school); left_ double precision := workers;
        staff double precision[] := '{}'; s double precision; a double precision; i int;
        mood double precision := 0.6 + 0.6*t.tea; roof double precision := 1; tinker double precision := 1; lv jsonb := coalesce(t.levels, '{}'); pages double precision := 0;
        mana double precision := 0; lore double precision := 0; odd double precision := 0; blades double precision := 0;
        brew double precision := 0; drink double precision; calm double precision := 0; target double precision; recruit double precision := 0; idle double precision;
        wis double precision := 1 + k*(st->>'wisdom')::float; men double precision := 1 + k*(st->>'mending')::float;
        mig double precision := 1 + k*(st->>'might')::float; mis double precision := 1 + k*(st->>'mischief')::float;
        lvls int[] := (select array_agg(wb.floor_level(f.wizard_id, f.built_at) order by f.idx) from wb.floors f where f.wizard_id = t.wizard_id);
        grow double precision := coalesce((e->>'level_bonus')::float, 0);
begin
  for i in 1..coalesce(array_length(kinds, 1), 0) loop
    s := least(cap, greatest(0, left_)); staff := staff || s; left_ := left_ - s;
  end loop;
  idle := greatest(0, left_);
  -- the rooftop lifts everything a little
  for i in 1..coalesce(array_length(kinds, 1), 0) loop
    if kinds[i] = 'rooftop' then roof := roof + (e->>'rooftop')::float * staff[i] * (case when aff = 'rooftop' then (e->>'affinity')::float else 1 end); end if;
  end loop;
  -- the Music Room lifts everyone's mood
  for i in 1..coalesce(array_length(kinds, 1), 0) loop
    if kinds[i] = 'music' then mood := mood + (e->>'music')::float * staff[i]; end if;
  end loop;
  for i in 1..coalesce(array_length(kinds, 1), 0) loop
    s := staff[i]; a := (case when kinds[i] = aff then (e->>'affinity')::float else 1 end) * (1 + grow * (coalesce(lvls[i], 1) - 1));   -- older floors work better
    mana := mana + s * (e->>'mana_per_minion')::float * a * mood * roof;
    if e->'lore' ? kinds[i] then lore := lore + s * (e->'lore'->>kinds[i])::float * a * mood * roof * wis; end if;
    if tc->'brew' ? kinds[i] then brew := brew + s * (tc->'brew'->>kinds[i])::float * a * men; end if;
    if kinds[i] = 'bathhouse' then calm := calm + (tc->>'bath_calm')::float; end if;
    if e->'blades' ? kinds[i] then blades := blades + s * (e->'blades'->>kinds[i])::float * a * mood * roof * mig; end if;
    if e->'odd' ? kinds[i] then odd := odd + s * (e->'odd'->>kinds[i])::float * a * mood * roof * mis; end if;
    if e->'extra_mana' ? kinds[i] then mana := mana + s * (e->'extra_mana'->>kinds[i])::float * a * mood * roof; end if;
    if e->'conjure' ? kinds[i] then recruit := recruit + s * (e->'conjure'->>kinds[i])::float * a * mood * wis; end if;
    if kinds[i] = 'workshop' then tinker := tinker + s * (e->>'workshop')::float * a; end if;
    if kinds[i] in ('library', 'scriptorium') then pages := pages + s * (e#>>'{research,scribe_rate}')::float * a * mood * wis; end if;
  end loop;
  -- research upgrades
  mana := mana * (1 + 0.1 * coalesce((lv->>'cauldrons')::int, 0));
  lore := lore * (1 + 0.1 * coalesce((lv->>'quills')::int, 0));
  odd := odd * (1 + 0.15 * coalesce((lv->>'charms')::int, 0));
  tinker := tinker * (1 + 0.15 * coalesce((lv->>'scaffolds')::int, 0));
  if t.conjuring then recruit := recruit + (e->>'conjure_rate')::float * named * mood * wis; end if;
  -- Tea: whoever is on the kettle today, against everyone's thirst
  brew := brew * coalesce(t.duty_mult, 1);
  drink := (t.minions * (tc->>'drink_minion')::float + here * (tc->>'drink_named')::float)
           * (1 - least((tc->>'bath_calm_max')::float, calm))
           * greatest(0, 1 - (tc->>'teapot_cut')::float * coalesce((lv->>'teapot')::int, 0));
  target := case when drink <= 0 then 1 else least(1, brew / drink) end;
  return jsonb_build_object('mana', mana, 'lore', lore, 'odd', odd, 'blades', blades,
    'tea', sign(target - t.tea) * least(abs(target - t.tea), (tc->>'drift')::float / 60), 'tea_target', target, 'brew', brew, 'drink', drink, 'minions', recruit,
    'stones', case when t.building is not null and coalesce(array_length(kinds, 1), 0) >= (e->>'builders_after')::int
                   then idle * (e->>'builder_rate')::float * mood * tinker else 0 end, 'tinker', tinker, 'pages', case when t.research is not null then pages else 0 end, 'scribes', pages,
    'staff', to_jsonb(staff), 'idle', idle, 'mood', mood);
end $function$;

-- whose turn on the kettle today; good tea-makers brew more, clumsy ones less
create function wb.tea_duty(t wb.towers, d date) returns wb.towers language plpgsql as $$
declare a wb.apprentices; tc jsonb := wb.cfg('econ')->'teacups'; line text;
begin
  if t.duty_day is not distinct from d then return t; end if;
  t.duty_day := d; t.duty_mult := 1; t.duty_id := null;
  select * into a from wb.apprentices x where x.wizard_id = t.wizard_id and x.away_since is null
    order by abs(hashtext(t.wizard_id::text || d::text || 'kettle' || x.id)) limit 1;
  if a.id is null then return t; end if;
  t.duty_id := a.id;
  if a.strength = 'makes excellent tea' then
    t.duty_mult := (tc->>'duty_good')::float;
    line := 'My turn on the kettle. I make excellent tea, and today everyone said so out loud.';
  elsif a.weakness = 'clumsy with teacups' then
    t.duty_mult := (tc->>'duty_bad')::float;
    line := 'My turn on the kettle. Two cups broke. Possibly three. Nobody is counting, except everyone.';
  elsif a.goal = 'being trusted with the good teapot' then
    line := 'My turn on the kettle. I was very nearly trusted with the good teapot. Very nearly.';
  elsif a.fear = 'cold tea' then
    line := 'My turn on the kettle. I boiled it twice to be safe. Nobody drinks cold tea on my watch.';
  else
    line := (array['My turn on the kettle. I made it too strong on purpose. Nobody complained to my face.',
                   'My turn on the kettle. I warmed the pot first, like you are meant to. Nobody noticed. I noticed.',
                   'My turn on the kettle. Somebody asked for it milky. Somebody else asked for it to be soup. I said no.',
                   'My turn on the kettle. I hummed the whole time. The kettle hummed back.',
                   'My turn on the kettle. Ran out of cups and served the last few in bowls. Everyone felt very fancy.'])
            [1 + wb.pick(a.id || d::text || 'kl', 5)];
  end if;
  insert into wb.tea_notes (apprentice_id, day, text) values (a.id, d, line);
  return t;
end $$;

-- a small accident in a Frazzled tower: a floor gets messy, the tower log says so, someone writes it down
create function wb.tea_chaos_event(wid uuid, ts timestamptz) returns void language plpgsql as $$
declare x wb.tea_chaos; f wb.floors; wname text; who bigint; tc jsonb := wb.cfg('econ')->'teacups';
begin
  select * into x from wb.tea_chaos c
    where (c.floor is null or exists (select 1 from wb.floors fl where fl.wizard_id = wid and fl.kind = c.floor))
    order by exists (select 1 from wb.tea_chaos_seen s where s.wizard_id = wid and s.key = c.key and s.at > ts - interval '14 days'),
             abs(hashtext(wid::text || ts::text || c.key)) limit 1;
  if x.key is null then return; end if;
  insert into wb.tea_chaos_seen (wizard_id, key, at) values (wid, x.key, ts);
  -- the mess lands on that floor, or any floor but the ground
  select * into f from wb.floors fl where fl.wizard_id = wid and fl.idx > 0 and (x.floor is null or fl.kind = x.floor)
    order by abs(hashtext(ts::text || fl.idx)) limit 1;
  if f.wizard_id is not null then
    update wb.floors set mess = x.mark, mess_until = greatest(coalesce(mess_until, ts), ts + make_interval(hours => (tc->>'chaos_hours')::int))
      where wizard_id = wid and idx = f.idx;
  end if;
  select name into wname from wb.wizards where id = wid;
  insert into wb.chronicle (at, text, kind, wizard_id) values (ts, format('In this year the Tea ran low in the tower of %s, and %s.', wname, x.text), 'tower', wid);
  select a.id into who from wb.apprentices a where a.wizard_id = wid and a.away_since is null order by abs(hashtext(ts::text || a.id)) limit 1;
  if who is not null then
    insert into wb.tea_notes (apprentice_id, day, text) values (who, wb.pacific_day(ts), 'No Tea again. ' || x.diary);
  end if;
end $$;

-- apprentices go off for a cup somewhere better, and come home once the kettle is on again
create function wb.tea_moves(t wb.towers, w wb.wizards, ts timestamptz) returns wb.towers language plpgsql as $$
declare tc jsonb := wb.cfg('econ')->'teacups'; a wb.apprentices; host wb.towers; hname text; gift text; n int; d date := wb.pacific_day(ts);
begin
  -- home again
  if t.tea_away > 0 and t.tea_ok_since is not null and t.tea_ok_since <= ts - make_interval(hours => (tc->>'home_hours')::int) then
    for a in select * from wb.apprentices x where x.wizard_id = t.wizard_id and x.away_since is not null order by x.id loop
      hname := coalesce((select o.name || '''s tower' from wb.wizards o where o.id = a.away_to), 'the Crossroads Teahouse');
      if wb.pick(a.id || ':' || a.away_since::text || 'gift', 2) = 0 then
        t.odd := t.odd + (tc->>'souvenir_odd')::float; gift := 'a jar of something odd';
      else
        t.lore := t.lore + (tc->>'souvenir_lore')::float; gift := 'a recipe worth knowing';
      end if;
      update wb.apprentices set away_since = null, away_to = null where id = a.id;
      insert into wb.chronicle (at, text, kind, wizard_id) values (ts,
        format('In this year %s came home to the tower of %s from %s, now that the kettle was on again, and brought %s.', a.name, w.name, hname, gift), 'apprentice', t.wizard_id);
      insert into wb.tea_notes (apprentice_id, day, text) values (a.id, d, format('Came home from %s. The Tea is back! I brought %s. Nobody asked where I had been, which was kind.', hname, gift));
    end loop;
    t.tea_away := 0;
  end if;
  -- off for a cup somewhere better: only while the wizard is about, one at a time, never more than a quarter
  select count(*) into n from wb.apprentices x where x.wizard_id = t.wizard_id;
  if wb.tea_active(t.wizard_id, ts) and t.tea_low_since is not null
     and t.tea_low_since <= ts - make_interval(hours => (tc->>'leave_hours')::int)
     and t.tea_away < (n >= 2)::int * greatest(1, n / 4) then
    select * into a from wb.apprentices x where x.wizard_id = t.wizard_id and x.away_since is null and x.id is distinct from t.duty_id
      order by abs(hashtext(x.id || ts::text)) limit 1;
    if a.id is not null then
      select * into host from wb.towers o where o.wizard_id <> t.wizard_id and o.tea >= (tc->>'host_min')::float
        order by (o.x - t.x) ^ 2 + (o.y - t.y) ^ 2 limit 1;
      update wb.apprentices set away_since = ts, away_to = host.wizard_id where id = a.id;
      hname := coalesce((select o.name || '''s tower' from wb.wizards o where o.id = host.wizard_id), 'the Crossroads Teahouse');
      insert into wb.chronicle (at, text, kind, wizard_id) values (ts,
        format('In this year %s packed a small bag and left the tower of %s to stay at %s, where the Tea is better. They will come home when the kettle is on again.', a.name, w.name, hname), 'apprentice', t.wizard_id);
      if host.wizard_id is not null then
        insert into wb.chronicle (at, text, kind, wizard_id) values (ts,
          format('In this year %s came from the tower of %s to stay a while, for the Tea, and helped out.', a.name, w.name), 'apprentice', host.wizard_id);
      end if;
      insert into wb.tea_notes (apprentice_id, day, text) values (a.id, d,
        format('Packed a small bag and went to %s for a cup of tea. A proper one. I left a note. I will come back when the kettle is on.', hname));
      t.tea_away := t.tea_away + 1; t.tea_low_since := ts;
    end if;
  end if;
  return t;
end $$;
revoke all on function wb.tea_duty(wb.towers, date), wb.tea_chaos_event(uuid, timestamptz), wb.tea_moves(wb.towers, wb.wizards, timestamptz) from public, anon, authenticated;

-- ---------------------------------------------------------------- settling: Tea drifts, accidents, kettle duty, holidays
CREATE OR REPLACE FUNCTION wb.settle(wid uuid, upto timestamp with time zone DEFAULT now())
 RETURNS wb.towers
 LANGUAGE plpgsql
AS $function$
declare e jsonb := wb.cfg('econ'); t wb.towers; w wb.wizards; st jsonb; kinds text[]; named int;
        mins double precision; steps int; dt double precision; r jsonb; i int; cap int; nf int;
        new_kinds text[] := '{}'; nm text; q text; need int;
        tc jsonb := e->'teacups'; step_at timestamptz; h bigint; tgt double precision; awake boolean;
begin
  select * into t from wb.towers where wizard_id = wid for update;
  if t.wizard_id is null then return t; end if;
  perform set_config('wb.wizard', wid::text, true);
  select * into w from wb.wizards where id = wid;
  st := wb.tower_stats(wid);
  select array_agg(kind order by idx) into kinds from wb.floors where wizard_id = wid;
  kinds := coalesce(kinds, '{}');
  select count(*) into named from wb.apprentices where wizard_id = wid;
  -- who is off for tea, who is staying here for it, and whose turn on the kettle today
  t.tea_away := (select count(*) from wb.apprentices a where a.wizard_id = wid and a.away_since is not null);
  t.tea_guests := (select count(*) from wb.apprentices a where a.away_to = wid and a.away_since is not null);
  t := wb.tea_duty(t, wb.pacific_day(upto));
  mins := least(extract(epoch from (upto - t.settled_at)) / 60.0, (e->>'cap_hours')::float * 60);
  if mins > 0 then
    steps := greatest(1, least(240, ceil(mins)::int)); dt := mins / steps;
    for i in 1..steps loop
      r := wb.rates(t, kinds, st, w.look->>'school', named);
      t.mana := t.mana + dt * (r->>'mana')::float;
      t.lore := t.lore + dt * (r->>'lore')::float;
      t.odd := t.odd + dt * (r->>'odd')::float;
      t.blades := t.blades + dt * (r->>'blades')::float;
      -- Tea drifts toward what the tower brews against what it drinks; never under 40% while the wizard is away
      step_at := t.settled_at + make_interval(secs => i * dt * 60);
      awake := wb.tea_active(wid, step_at);
      tgt := (r->>'tea_target')::float;
      if not awake then tgt := greatest(tgt, (tc->>'away_floor')::float); end if;
      t.tea := least(1, greatest(0, case when t.tea < tgt then least(tgt, t.tea + dt * (tc->>'drift')::float / 60)
                                         else greatest(tgt, t.tea - dt * (tc->>'drift')::float / 60) end));
      t.tea_low_since := case when t.tea < (tc->>'jittery')::float then coalesce(t.tea_low_since, step_at) end;
      t.tea_ok_since := case when t.tea >= (tc->>'home_at')::float then coalesce(t.tea_ok_since, step_at) end;
      -- a Frazzled tower has an accident now and then, about once in six hours
      h := floor(extract(epoch from step_at) / 3600);
      if awake and t.tea < (tc->>'jittery')::float and h is distinct from t.chaos_hour then
        t.chaos_hour := h;
        if wb.pick(wid::text || ':' || h || ':chaos', (tc->>'chaos')::int) = 0 then perform wb.tea_chaos_event(wid, step_at); end if;
      end if;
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
          if array_length(kinds, 1) % 10 = 0 then
            insert into wb.chronicle (text, kind) values (format('In this year the tower of %s rose to %s floors, and could be seen from three valleys away.', w.name, array_length(kinds, 1)), 'milestone');
          end if;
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
      if t.foreman and t.building is null
         and t.mana >= wb.kind_cost(kinds, coalesce(t.queue[1], wb.next_floor(kinds, w.look->>'school'))) then
        nf := array_length(kinds, 1);
        t.mana := t.mana - wb.kind_cost(kinds, coalesce(t.queue[1], wb.next_floor(kinds, w.look->>'school')));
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
          if array_length(kinds, 1) % 10 = 0 then
            insert into wb.chronicle (text, kind) values (format('In this year the tower of %s rose to %s floors, and could be seen from three valleys away.', w.name, array_length(kinds, 1)), 'milestone');
          end if;
    t.building := null;
  end if;
  -- research finished by hand
  t := wb.finish_research(t, w, now());
  -- the Foreman starts a floor right away when you queue one (no time has passed)
  if t.foreman and t.building is null and coalesce(array_length(t.queue, 1), 0) > 0
     and t.mana >= wb.kind_cost(kinds, t.queue[1]) then
    nf := array_length(kinds, 1);
    t.mana := t.mana - wb.kind_cost(kinds, t.queue[1]);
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
  -- apprentices off for tea, and home again
  t := wb.tea_moves(t, w, upto);
  t.settled_at := upto;
  update wb.towers set mana = t.mana, lore = t.lore, odd = t.odd, blades = t.blades, minions = t.minions, tea = t.tea,
    settled_at = t.settled_at, building = t.building, conjuring = t.conjuring, queue = t.queue, research = t.research, levels = t.levels,
    tea_low_since = t.tea_low_since, tea_ok_since = t.tea_ok_since, chaos_hour = t.chaos_hour,
    duty_day = t.duty_day, duty_id = t.duty_id, duty_mult = t.duty_mult, tea_away = t.tea_away, tea_guests = t.tea_guests where wizard_id = wid;
  return t;
end $function$;

-- ---------------------------------------------------------------- what a tower shows: its Tea, its mood, who is away
CREATE OR REPLACE FUNCTION wb.tower_view(wid uuid, viewer uuid)
 RETURNS json
 LANGUAGE plpgsql
 STABLE
AS $function$
declare e jsonb := wb.cfg('econ'); t wb.towers; w wb.wizards; kinds text[]; named int; st jsonb; r jsonb; nf int; tc jsonb := e->'teacups'; tgt double precision;
begin
  select * into t from wb.towers where wizard_id = wid;
  select * into w from wb.wizards where id = wid;
  select array_agg(kind order by idx) into kinds from wb.floors where wizard_id = wid;
  kinds := coalesce(kinds, '{}'); nf := coalesce(array_length(kinds, 1), 0);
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
    'mana', t.mana, 'lore', t.lore, 'odd', t.odd, 'blades', t.blades, 'tea', t.tea, 'minions', t.minions,
    'beds', wb.beds(nf), 'nooks_per_floor', (e->>'beds_per_floor')::int, 'click_minions', (e->>'click_minions')::float, 'rates', r,
    'floors', (select json_agg(json_build_object('idx', f.idx, 'kind', f.kind, 'staff', (r->'staff'->>(f.idx))::float,
                 'level', wb.floor_level(wid, f.built_at), 'days', wb.floor_days(wid, f.built_at),
                 'mess', case when f.mess_until > now() then f.mess end, 'mess_until', case when f.mess_until > now() then f.mess_until end) order by f.idx) from wb.floors f where f.wizard_id = wid),
    'research', t.research, 'levels', t.levels, 'archivist', t.archivist, 'archivist_lore', (e#>>'{research,archivist_lore}')::int,
    'can_research', exists (select 1 from wb.floors f where f.wizard_id = wid and f.kind in ('library', 'scriptorium')),
    'upgrades', (select json_agg(json_build_object('key', u.key, 'name', u.name, 'does', u.does, 'max', u.max,
        'level', coalesce((t.levels->>u.key)::int, 0), 'cost', wb.research_cost(coalesce((t.levels->>u.key)::int, 0))) order by u.ord) from wb.upgrades u), 'last_raid', wb.last_raid(wid),
    'apprentices', (select coalesce(json_agg(json_build_object('id', a.id, 'name', a.name, 'quirk', a.quirk, 'away', a.away_since is not null) order by a.id), '[]') from wb.apprentices a where a.wizard_id = wid),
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
    'teacup', jsonb_build_object('mood', wb.tea_mood(t.tea), 'target', tgt, 'brew', r->'brew', 'drink', r->'drink', 'drift', (tc->>'drift')::float,
      'kettle', (tc->>'kettle')::float, 'kettle_at', t.kettle_at + make_interval(secs => (tc->>'kettle_secs')::int),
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
    'log', (select coalesce(json_agg(json_build_object('at', l.at, 'text', l.text) order by l.at desc), '[]') from (
      select c.at, c.text from wb.chronicle c where c.wizard_id = wid and wb.tower_news(c.kind) and c.at <= now() order by c.at desc limit 20) l)
  ))::json;
end $function$;

-- ---------------------------------------------------------------- apprentice lives feel the Tea
CREATE OR REPLACE FUNCTION wb.sim_tower(wid uuid)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare today date := (now() at time zone 'America/Los_Angeles')::date; d date; r jsonb := wb.life_odds(wid); kinds text[];
        bath boolean; s text; hap text; who bigint; mate bigint; k text; fl text; n int;
        tx int; ty int; vis record; crew int; ff text; fn int; wname text; ev wb.life_events;
begin
  if not exists (select 1 from wb.apprentices where wizard_id = wid) then return; end if;
  perform pg_advisory_xact_lock(hashtext('sim:' || wid::text));
  d := greatest(today - 13, (select min((joined_at at time zone 'America/Los_Angeles')::date) from wb.apprentices where wizard_id = wid),
                coalesce((select max(day) + 1 from wb.tower_days where wizard_id = wid), '-infinity'::date));
  select array_agg(kind) into kinds from wb.floors where wizard_id = wid;
  kinds := coalesce(kinds, '{}'); bath := 'bathhouse' = any(kinds) or wb.tea_mood((select tw.tea from wb.towers tw where tw.wizard_id = wid)) = 'calm';
  select t.x, t.y into tx, ty from wb.towers t where t.wizard_id = wid;
  select w.name into wname from wb.wizards w where w.id = wid;
  while d <= today loop
    s := wid::text || ':' || d::text;
    if to_regclass('pg_temp.sim_crew') is null then create temp table sim_crew (aid bigint primary key, kind text) on commit drop; end if;
    delete from sim_crew;
    insert into sim_crew select * from wb.crew(wid, d);
    select count(*) into crew from sim_crew;

    -- something happens to the whole tower
    hap := null;
    if wb.pick(s || 'hap', 100) < (r->>'happening')::int then
      select e.key into hap from wb.life_events e where e.grp = 'happening' and (e.floor is null or e.floor = any(kinds))
        and not exists (select 1 from wb.tower_days t where t.wizard_id = wid and t.happening = e.key and t.day > d - 45)
        order by abs(hashtext(s || e.key)) limit 1;
    end if;

    -- yesterday's colds, crazes and squabbles carry on
    insert into wb.life_marks (apprentice_id, day, kind, key, step, len, other)
      select m.apprentice_id, d, m.kind, m.key, m.step + 1, m.len, m.other from wb.life_marks m join sim_crew c on c.aid = m.apprentice_id
      where m.day = d - 1 and m.step < m.len
      on conflict do nothing;

    -- catching it from floor-mates, friends and sweethearts who were sick yesterday
    insert into wb.life_marks (apprentice_id, day, kind, key, step, len, other)
      select distinct on (c.aid) c.aid, d, 'sick', m.key, 1,
             greatest(1, (e.extra#>>'{days,0}')::int + wb.pick(c.aid || s || 'len', (e.extra#>>'{days,1}')::int - (e.extra#>>'{days,0}')::int + 1) - case when bath then 1 else 0 end),
             m.apprentice_id
      from sim_crew c join sim_crew c2 on c2.aid <> c.aid
        join wb.life_marks m on m.apprentice_id = c2.aid and m.day = d - 1 and m.kind = 'sick'
        join wb.life_events e on e.key = m.key
      where (c2.kind = c.kind or wb.bonded(c.aid, c2.aid))
        and not exists (select 1 from wb.life_marks x where x.apprentice_id = c.aid and x.day = d and x.kind = 'sick')
        and not exists (select 1 from wb.life_marks x where x.apprentice_id = c.aid and x.kind = 'sick' and x.key = m.key and x.day > d - 12)
        and wb.pick(c.aid || s || m.key || 'catch', 100) < (e.extra->>'catch')::int * (r->>'catch')::int / 100
      order by c.aid, abs(hashtext(s || c2.aid))
      on conflict do nothing;

    -- now and then someone comes down with something out of nowhere
    if wb.pick(s || 'germ', 100) < (r->>'sick')::int then
      select c.aid into who from sim_crew c where not exists (select 1 from wb.life_marks x where x.apprentice_id = c.aid and x.day = d and x.kind = 'sick')
        order by abs(hashtext(s || 'germ' || c.aid)) limit 1;
      select e.key, greatest(1, (e.extra#>>'{days,0}')::int + wb.pick(s || 'glen', (e.extra#>>'{days,1}')::int - (e.extra#>>'{days,0}')::int + 1) - case when bath then 1 else 0 end)
        into k, n from wb.life_events e where e.grp = 'ailment'
        and not exists (select 1 from wb.life_marks x where x.apprentice_id = who and x.kind = 'sick' and x.key = e.key and x.day > d - 12)
        order by abs(hashtext(s || 'which' || e.key)) limit 1;
      if who is not null and k is not null then
        insert into wb.life_marks (apprentice_id, day, kind, key, step, len) values (who, d, 'sick', k, 1, n) on conflict do nothing;
      end if;
    end if;

    -- now and then a cold or a craze hops over from another tower: one that helped or was
    -- helped lately, else the nearest
    if wb.pick(s || 'visit', 100) < (r->>'visit')::int then
      select m.apprentice_id, m.kind, m.key, m.len into vis from wb.life_marks m join wb.apprentices x on x.id = m.apprentice_id
        join wb.towers ot on ot.wizard_id = x.wizard_id
        where m.day = d - 1 and m.kind in ('sick', 'fad') and x.wizard_id <> wid and (m.kind = 'sick' or m.step < m.len)
        order by exists (select 1 from wb.pledges p join wb.invasions v on v.id = p.invasion_id where v.arrives_at > now() - interval '3 days'
                         and ((p.wizard_id = x.wizard_id and wid = any(v.targets)) or (p.wizard_id = wid and x.wizard_id = any(v.targets)))) desc,
                 (ot.x - tx) ^ 2 + (ot.y - ty) ^ 2, abs(hashtext(s || m.apprentice_id))
        limit 1;
      if vis.apprentice_id is not null then
        select c.aid into who from sim_crew c
          where not exists (select 1 from wb.life_marks x where x.apprentice_id = c.aid and x.day = d and x.kind = vis.kind)
            and not exists (select 1 from wb.life_marks x where x.apprentice_id = c.aid and x.kind = vis.kind and x.key = vis.key and (vis.kind = 'fad' or x.day > d - 12))
          order by abs(hashtext(s || 'vw' || c.aid)) limit 1;
        if who is not null then
          insert into wb.life_marks (apprentice_id, day, kind, key, step, len, other)
            values (who, d, vis.kind, vis.key, 1, case when vis.kind = 'fad' then 3 + wb.pick(s || 'vlen', 5) else vis.len end, vis.apprentice_id)
            on conflict do nothing;
        end if;
      end if;
    end if;

    -- crazes spread from yesterday's fans to their friends (likely) and floor-mates (less so); nobody takes one up twice
    insert into wb.life_marks (apprentice_id, day, kind, key, step, len, other)
      select distinct on (c.aid) c.aid, d, 'fad', m.key, 1, 3 + wb.pick(c.aid || s || 'flen', 5), m.apprentice_id
      from sim_crew c join sim_crew c2 on c2.aid <> c.aid
        join wb.life_marks m on m.apprentice_id = c2.aid and m.day = d - 1 and m.kind = 'fad' and m.step < m.len
      where not exists (select 1 from wb.life_marks x where x.apprentice_id = c.aid and x.day = d and x.kind = 'fad')
        and not exists (select 1 from wb.life_marks x where x.apprentice_id = c.aid and x.kind = 'fad' and x.key = m.key)
        and ((wb.bonded(c.aid, c2.aid) and wb.pick(c.aid || s || m.key || 'f', 100) < (r->>'fad_friend')::int)
          or (c2.kind = c.kind and wb.pick(c.aid || s || m.key || 'w', 100) < (r->>'fad_floor')::int))
      order by c.aid, abs(hashtext(s || c2.aid))
      on conflict do nothing;

    -- a new craze, now and then, if there aren't two going already
    if wb.pick(s || 'fad', 100) < (r->>'fad')::int
       and (select count(distinct m.key) from wb.life_marks m join sim_crew c on c.aid = m.apprentice_id where m.day = d and m.kind = 'fad') < 2 then
      select e.key, e.floor into k, fl from wb.life_events e where e.grp = 'fad' and (e.floor is null or e.floor = any(kinds))
        and not exists (select 1 from wb.life_marks m join wb.apprentices a on a.id = m.apprentice_id where a.wizard_id = wid and m.kind = 'fad' and m.key = e.key and m.day > d - 20)
        order by abs(hashtext(s || 'fk' || e.key)) limit 1;
      select c.aid into who from sim_crew c where (fl is null or c.kind = fl)
        and not exists (select 1 from wb.life_marks x where x.apprentice_id = c.aid and x.day = d and x.kind = 'fad')
        and not exists (select 1 from wb.life_marks x where x.apprentice_id = c.aid and x.kind = 'fad' and x.key = k)
        order by abs(hashtext(s || 'fw' || c.aid)) limit 1;
      if k is not null and who is not null then
        insert into wb.life_marks (apprentice_id, day, kind, key, step, len) values (who, d, 'fad', k, 1, 3 + wb.pick(s || 'flen', 5)) on conflict do nothing;
      end if;
    end if;

    -- two apprentices fall out, usually floor-mates; never the same pair twice in 20 days
    if wb.pick(s || 'feud', 100) < (r->>'feud')::int then
      who := null; mate := null;
      select c.aid, c.kind into who, fl from sim_crew c where not exists (select 1 from wb.life_marks x where x.apprentice_id = c.aid and x.day = d and x.kind = 'feud')
        order by abs(hashtext(s || 'f1' || c.aid)) limit 1;
      select c.aid into mate from sim_crew c where c.aid <> who
        and not exists (select 1 from wb.life_marks x where x.apprentice_id = c.aid and x.day = d and x.kind = 'feud')
        and not exists (select 1 from wb.bonds b where b.kind = 'sweetheart' and b.a = least(who, c.aid) and b.b = greatest(who, c.aid))
        and not exists (select 1 from wb.life_marks x where x.apprentice_id = c.aid and x.kind = 'feud' and x.other = who and x.day > d - 20)
        order by (c.kind <> fl), abs(hashtext(s || 'f2' || c.aid)) limit 1;
      select e.key into k from wb.life_events e where e.grp = 'feud' and (e.floor is null or e.floor = fl)
        order by exists (select 1 from wb.life_marks m join sim_crew c on c.aid = m.apprentice_id where m.kind = 'feud' and m.key = e.key and m.day > d - 20),
                 (e.floor is null) = (wb.pick(s || 'fcf', 2) = 0), abs(hashtext(s || 'fc' || e.key)) limit 1;
      if who is not null and mate is not null then
        n := 2 + wb.pick(s || 'fl', 3);
        insert into wb.life_marks (apprentice_id, day, kind, key, step, len, other) values (who, d, 'feud', k, 1, n, mate), (mate, d, 'feud', k, 1, n, who)
          on conflict do nothing;
      end if;
    end if;
    -- a few squabbles never quite end, and become rivalries (only a few in a tower at once)
    for who, mate in select m.apprentice_id, m.other from wb.life_marks m join sim_crew c on c.aid = m.apprentice_id
                     where m.day = d and m.kind = 'feud' and m.step = m.len and m.len > 1 and m.apprentice_id < m.other
                       and wb.pick(s || m.apprentice_id || 'rival', 100) < (r->>'rival')::int loop
      if (select count(*) from wb.bonds b join sim_crew c on c.aid = b.a where b.kind = 'rival') < greatest(1, crew / 8) then
        insert into wb.bonds (a, b, kind, since) values (who, mate, 'rival', d) on conflict do nothing;
      end if;
    end loop;
    -- rivals have another round every week or so, both telling it; after three weeks they may call a truce
    for who, mate, n in select b.a, b.b, d - b.since from wb.bonds b join sim_crew c on c.aid = b.a join sim_crew c2 on c2.aid = b.b
                     where b.kind = 'rival' and b.since < d
                       and not exists (select 1 from wb.life_marks x where x.apprentice_id = b.a and x.kind = 'rival' and x.day > d - 4)
                       and wb.pick(b.a || ':' || b.b || s || 'rep', 100) < (r->>'rival_ep')::int loop
      if n >= 21 and wb.pick(who || ':' || mate || s || 'truce', 100) < (r->>'truce')::int * 4 then
        k := 'r_truce';
        update wb.bonds set kind = 'friend', since = d where a = who and b = mate;
      else
        select e.key into k from wb.life_events e where e.grp = 'rivalry' and e.key <> 'r_truce'
          order by (select max(x.day) from wb.life_marks x where x.apprentice_id = who and x.other = mate and x.kind = 'rival' and x.key = e.key) nulls first,
                   abs(hashtext(s || who || e.key)) limit 1;
      end if;
      if wb.pick(s || who || 'first', 2) = 0 then select mate, who into who, mate; end if;
      insert into wb.life_marks (apprentice_id, day, kind, key, step, len, other, role) values (who, d, 'rival', k, 1, 1, mate, 'a'), (mate, d, 'rival', k, 1, 1, who, 'b')
        on conflict do nothing;
    end loop;
    -- a squabble that ends today sometimes ends in friendship
    insert into wb.bonds (a, b, kind, since)
      select m.apprentice_id, m.other, 'friend', d from wb.life_marks m join sim_crew c on c.aid = m.apprentice_id
      where m.day = d and m.kind = 'feud' and m.step = m.len and m.len > 1 and m.apprentice_id < m.other
        and wb.pick(s || m.apprentice_id || 'mates', 100) < (r->>'feud_friends')::int
      on conflict do nothing;

    -- new friends, usually floor-mates (both of them write about it)
    insert into wb.bonds (a, b, kind, since)
      select distinct on (least(c.aid, p.aid), greatest(c.aid, p.aid)) least(c.aid, p.aid), greatest(c.aid, p.aid), 'friend', d
      from sim_crew c cross join lateral (
        select c2.aid from sim_crew c2 where c2.aid <> c.aid and not wb.bonded(c.aid, c2.aid)
        order by (c2.kind <> c.kind), abs(hashtext(s || c.aid || 'nf' || c2.aid)) limit 1) p
      where wb.pick(c.aid || s || 'friend', 100) < (r->>'friend')::int
        and (select count(*) from wb.bonds b where c.aid in (b.a, b.b)) < 6
      on conflict do nothing;
    -- and now and then two friends fall in love; one sweetheart each
    for who, mate in select b.a, b.b from wb.bonds b join sim_crew c on c.aid = b.a join sim_crew c2 on c2.aid = b.b
                     where b.kind = 'friend' and b.since < d and wb.pick(b.a || ':' || b.b || s || 'love', 1000) < (r->>'love')::int loop
      if not exists (select 1 from wb.bonds z where z.kind = 'sweetheart' and (who in (z.a, z.b) or mate in (z.a, z.b))) then
        update wb.bonds set kind = 'sweetheart', since = d where a = who and b = mate;
      end if;
    end loop;

    -- a craze a quarter of the tower is caught up in leads somewhere: the whole tower writes about it and
    -- the world Chronicle hears of it (once per craze per tower in 20 days)
    ff := null; fn := null;
    select m.key into ff from wb.life_marks m join sim_crew c on c.aid = m.apprentice_id
      where m.day = d and m.kind = 'fad'
        and not exists (select 1 from wb.tower_days t where t.wizard_id = wid and t.fallout = m.key and t.day > d - 20)
      group by m.key having count(*) >= greatest(3, ceil(crew * (r->>'fallout')::int / 100.0))
      order by count(*) desc, m.key limit 1;
    if ff is not null then
      select * into ev from wb.life_events where key = ff;
      select g.i into fn from generate_series(0, jsonb_array_length(ev.extra->'fallout') - 1) g(i)
        order by exists (select 1 from wb.tower_days t where t.wizard_id = wid and t.fallout = ff and t.fallout_n = g.i), abs(hashtext(s || 'fo' || g.i)) limit 1;
      insert into wb.chronicle (at, text, kind, wizard_id)
        values (least(now(), (d + time '12:00') at time zone 'America/Los_Angeles'), wb.fill(ev.extra->'fallout'->fn->>'c', jsonb_build_object('wizard', wname)), 'craze', wid);
    end if;

    insert into wb.tower_days (wizard_id, day, happening, fallout, fallout_n) values (wid, d, hap, ff, fn) on conflict do nothing;
    d := d + 1;
  end loop;
end $function$;

-- who works where: apprentices off for tea are not at work here
create or replace function wb.crew(wid uuid, d date) returns table (aid bigint, kind text) language sql stable as $$
  with f as (select kind, row_number() over (order by idx) - 1 as n, count(*) over () as c from wb.floors where wizard_id = wid),
       a as (select id, joined_at, row_number() over (order by id) - 1 as r from wb.apprentices where wizard_id = wid and away_since is null)
  select a.id, f.kind from a join f on f.n = a.r % f.c where (a.joined_at at time zone 'America/Los_Angeles')::date <= d
$$;

-- ---------------------------------------------------------------- an apprentice's page: away for tea, and Tea in the diary
CREATE OR REPLACE FUNCTION public.wb_apprentice(spell text, id bigint)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); a wb.apprentices; f wb.floors; today date := (now() at time zone 'America/Los_Angeles')::date;
begin
  if w.id is null then return wb.denied(); end if;
  select * into a from wb.apprentices x where x.id = wb_apprentice.id;
  if a.id is null then perform wb.fail('Nobody by that name works here.'); end if;
  perform wb.write_diary(a.id);
  select * into a from wb.apprentices x where x.id = wb_apprentice.id;
  f := wb.apprentice_floor(a.id);
  return json_build_object('id', a.id, 'name', a.name, 'quirk', a.quirk, 'tower', a.wizard_id, 'joined_at', a.joined_at,
    'likes', a.likes, 'fear', a.fear, 'goal', a.goal, 'strength', a.strength, 'weakness', a.weakness,
    'home', a.home, 'before', a.before, 'why', a.why, 'story', a.story,
    'floor', json_build_object('idx', f.idx, 'kind', f.kind),
    'now', (select coalesce(json_agg(case m.kind when 'sick' then 'has ' || (e.extra->>'name')
                                                 when 'fad' then 'into ' || (e.extra->>'name')
                                                 else 'not speaking to ' || o.name end order by m.kind), '[]')
            from wb.life_marks m join wb.life_events e on e.key = m.key left join wb.apprentices o on o.id = m.other
            where m.apprentice_id = a.id and m.day = today and m.kind <> 'rival' and (m.step < m.len or m.kind = 'sick')),
    'people', (select coalesce(json_agg(json_build_object('id', o.id, 'name', o.name, 'kind', b.kind, 'since', b.since) order by b.kind desc, o.name), '[]')
               from wb.bonds b join wb.apprentices o on o.id = case when b.a = a.id then b.b else b.a end where a.id in (b.a, b.b)),
    'diary', (select coalesce(json_agg(json_build_object('day', d.day, 'text', d.text || coalesce(' ' || (select string_agg(n.text, ' ' order by n.id) from wb.tea_notes n where n.apprentice_id = a.id and n.day = d.day), '')) order by d.day desc), '[]') from wb.diary d where d.apprentice_id = a.id),
    'away', case when a.away_since is not null then json_build_object('since', a.away_since, 'at', coalesce((select o.name || '''s tower' from wb.wizards o where o.id = a.away_to), 'the Crossroads Teahouse')) end);
end $function$;

-- ---------------------------------------------------------------- the kettle, a pot for a neighbour, a tea party
create function public.wb_tea(spell text, act text, tower uuid default null) returns json
language plpgsql security definer set search_path = '' as $$
declare w wb.wizards := wb.who(spell); tc jsonb := wb.cfg('econ')->'teacups'; t wb.towers; there wb.towers;
        o record; n int := 0; today date := wb.pacific_day(now());
begin
  if w.id is null then return wb.denied(); end if;
  if not wb.towers_open() then perform wb.fail('The towers have not risen yet.'); end if;
  if not wb.allow(w.id::text, 'act', 600, interval '10 minutes') then perform wb.fail('Your apprentices need a breather. Try again in a minute.'); end if;
  t := wb.settle(w.id);
  if t.wizard_id is null then perform wb.fail('Choose where your tower will stand first.'); end if;
  if act = 'kettle' then
    -- the wizard puts the kettle on: a pot every half a minute, a little Tea right away
    if t.kettle_at > now() - make_interval(secs => (tc->>'kettle_secs')::int) then perform wb.fail('The kettle is still boiling. Give it a moment.'); end if;
    if t.tea >= 0.999 then perform wb.fail('Everyone already has a full cup.'); end if;
    update wb.towers set tea = least(1, tea + (tc->>'kettle')::float), kettle_at = now() where wizard_id = w.id;
  elsif act = 'pot' then
    -- send a pot of Tea to a neighbour within your reach
    if tower is null or tower = w.id then perform wb.fail('Send a pot to a neighbour. Your own kettle is on the Hearth.'); end if;
    there := wb.settle(tower);
    if there.wizard_id is null then perform wb.fail('There is no tower there.'); end if;
    if sqrt(power(there.x - t.x, 2) + power(there.y - t.y, 2)) > wb.reach(w.id) then perform wb.fail('That tower is out of your reach. Mending reaches farther.'); end if;
    if t.mana < (tc->>'pot_mana')::float then perform wb.fail(format('A pot of Tea takes %s Mana to send.', tc->>'pot_mana')); end if;
    if exists (select 1 from wb.tea_pots p where p.from_id = w.id and p.to_id = tower and p.at > now() - interval '1 hour') then
      perform wb.fail('You sent them a pot within the hour. Let them drink it first.'); end if;
    update wb.towers set mana = mana - (tc->>'pot_mana')::float where wizard_id = w.id;
    update wb.towers set tea = least(1, tea + (tc->>'pot')::float) where wizard_id = tower;
    insert into wb.tea_pots (from_id, to_id) values (w.id, tower);
    insert into wb.chronicle (text, kind, wizard_id) values
      (format('In this year %s sent a pot of Tea over to the tower of %s, still warm.', w.name, (select name from wb.wizards where id = tower)), 'tower', tower);
    return wb.tower_view(tower, w.id);
  elsif act = 'party' then
    -- the Tea Room throws a party once a day: every tower in reach gets a top-up
    if not exists (select 1 from wb.floors f where f.wizard_id = w.id and f.kind = 'tearoom') then perform wb.fail('A tea party needs a Tea Room.'); end if;
    if t.party_day is not distinct from today then perform wb.fail('One tea party a day. The sandwiches need time.'); end if;
    update wb.towers set party_day = today where wizard_id = w.id;
    for o in select tw.wizard_id, wz.name from wb.towers tw join wb.wizards wz on wz.id = tw.wizard_id
             where sqrt(power(tw.x - t.x, 2) + power(tw.y - t.y, 2)) <= wb.reach(w.id) loop
      update wb.towers set tea = least(1, tea + (tc->>'party')::float) where wizard_id = o.wizard_id;
      insert into wb.tea_notes (apprentice_id, day, text)
        select a.id, today, case when o.wizard_id = w.id
          then 'We threw a tea party in the Tea Room. Tiny sandwiches, and nobody fought over the last one. Almost nobody.'
          else format('Went to a tea party at %s''s Tea Room. Tiny sandwiches! I put two in my pocket for later.', w.name) end
        from wb.apprentices a where a.wizard_id = o.wizard_id and a.away_since is null;
      if o.wizard_id <> w.id then
        n := n + 1;
        insert into wb.chronicle (text, kind, wizard_id) values
          (format('In this year %s threw a tea party, and the apprentices of %s came home full of tiny sandwiches.', w.name, o.name), 'tower', o.wizard_id);
      end if;
    end loop;
    insert into wb.chronicle (text, kind, wizard_id) values (format('In this year %s threw a tea party in the Tea Room, %s', w.name,
      case n when 0 then 'and nobody else came, but the cakes were lovely.' when 1 then 'and a neighbouring tower came along.' else format('and %s neighbouring towers came along.', n) end), 'tower', w.id);
  else
    perform wb.fail('The apprentices do not understand that order.');
  end if;
  return wb.tower_view(w.id, w.id);
end $$;
revoke all on function public.wb_tea(text, text, uuid) from public, anon, authenticated;
grant execute on function public.wb_tea(text, text, uuid) to anon;

-- ---------------------------------------------------------------- a Big Bad about Tea
insert into wb.bigbad_kinds (key, name, floors, stat, hint) values
  ('blight', 'a tea blight', '{garden,tearoom,kitchen}', 'mending',
   'Towers with Gardens and Tea Rooms will keep the kettles going, and those who are good at mending will share what is left.')
on conflict do nothing;
insert into wb.bigbad_variants (key, kind, name, rout, standoff, mess, mark) values
  ('leaf_blight', 'blight', 'the Great Leaf Blight',
   'In this year a blight fell upon every tea leaf in the land, but the Gardens held out and %s brewed for everyone, and not one cup went unfilled.',
   'In this year a blight fell upon every tea leaf in the land. The towers made do with hot water and pretending, and mostly got away with it.',
   'In this year a blight fell upon every tea leaf in the land, and the towers drank hot water and stared at the walls, and teacups were left on every floor.', 'teacups')
on conflict do nothing;
