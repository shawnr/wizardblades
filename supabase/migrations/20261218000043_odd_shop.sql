-- Batch 3b of the Dec 18 code review follow-up: the Odd Things shop.
-- Pranks, decorations and gifts, priced in Odd Things. Mischief takes 3% off per point, up to half.
-- One prank a day per wizard; the No Pranks gnome (Settings) keeps a tower out of it; every prank has an upside.

update wb.config set value = value || '{"shop_off_per_mischief": 0.03, "shop_off_max": 0.5}'::jsonb where key = 'econ';

create table wb.shop_items (
  key text primary key,
  kind text not null check (kind in ('prank', 'decoration', 'gift')),
  name text not null, price int not null check (price > 0), does text not null,
  log text,                          -- the line in the target's tower log; %s is the sender (and then the apprentice or the crate)
  effect jsonb not null default '{}',
  ord int not null
);
create table wb.decor (
  wizard_id uuid not null references wb.wizards(id) on delete cascade,
  key text not null,
  at timestamptz not null default now(),
  primary key (wizard_id, key)
);
-- every prank or gift sent; pranks and timed gifts are in effect from at until until
create table wb.sent_items (
  id bigint generated always as identity primary key,
  item text not null references wb.shop_items(key),
  from_id uuid not null references wb.wizards(id) on delete cascade,
  to_id uuid not null references wb.wizards(id) on delete cascade,
  at timestamptz not null default now(),
  until timestamptz not null default now()
);
create index sent_items_to_idx on wb.sent_items (to_id, until);
create index sent_items_from_idx on wb.sent_items (from_id, at);
-- pets given to apprentices: frogs, cats and very good sticks
create table wb.pets (
  id bigint generated always as identity primary key,
  apprentice_id bigint not null references wb.apprentices(id) on delete cascade,
  kind text not null, name text not null,
  from_id uuid references wb.wizards(id) on delete set null,
  at timestamptz not null default now()
);
create index pets_apprentice_idx on wb.pets (apprentice_id);
create table wb.fake_forecasts (id serial primary key, text text not null);
alter table wb.shop_items enable row level security; alter table wb.decor enable row level security;
alter table wb.sent_items enable row level security; alter table wb.pets enable row level security; alter table wb.fake_forecasts enable row level security;
revoke all on wb.shop_items, wb.decor, wb.sent_items, wb.pets, wb.fake_forecasts from public, anon, authenticated;

insert into wb.shop_items (key, kind, name, price, does, log, effect, ord) values
  ('goose', 'prank', 'Goose Visit', 15, 'A goose roams their tower for a day, honking at everything. It lays an Odd Thing every hour.', '%s sent a goose to visit. It honked at everyone and laid an egg in the hat stand.', '{"hours": 24, "per_hour": {"odd": 1}, "art": "goose"}'::jsonb, 1),
  ('duckify', 'prank', 'Duckify', 20, 'A giant rubber duck sits on their roof for a day. Odd Things turn up a quarter faster while it does.', '%s duckified the roof. Everybody quacked at breakfast.', '{"hours": 24, "pct": {"odd": 0.25}, "art": "duck"}'::jsonb, 2),
  ('repaint', 'prank', 'Repaint', 10, 'Their tower turns bubblegum pink for a day. The apprentices find it inspiring: +10% Lore.', '%s painted the tower bubblegum pink overnight.', '{"hours": 24, "pct": {"lore": 0.1}, "art": "pink"}'::jsonb, 3),
  ('raincloud', 'prank', 'Small Raincloud', 15, 'A little cloud rains on their tower and nowhere else for a day. Gardens there grow 20% better.', '%s sent a small raincloud. It follows the wizard about.', '{"hours": 24, "kind": {"garden": 0.2}, "art": "cloud"}'::jsonb, 4),
  ('forecast', 'prank', 'Fake Forecast', 25, 'A ridiculous Big Bad forecast lands in their tower log, signed "a concerned citizen". Their seers study it anyway: +30 Lore.', null, '{"hours": 0, "give": {"lore": 30}, "forecast": true}'::jsonb, 5),
  ('confetti', 'prank', 'Confetti Bomb', 10, 'Confetti rains over their tower all day. Everyone cheers up: their Tea jumps a tenth.', '%s set off a confetti bomb. It will be in the soup for weeks.', '{"hours": 24, "tea_up": 0.1, "art": "confetti"}'::jsonb, 6),
  ('bubbles', 'prank', 'Bubble Chimney', 15, 'Their chimney blows soap bubbles for a day. The kettles like it: Tea brews 15% better.', '%s enchanted the chimney. It blows bubbles now, which is better than smoke.', '{"hours": 24, "brew": 0.15, "art": "bubbles"}'::jsonb, 7),
  ('hat', 'prank', 'Enormous Hat', 10, 'A hat three floors tall lands on their roof for a day. It is very distinguished: +10% Odd Things.', '%s dropped an enormous hat on the roof. It suits the tower.', '{"hours": 24, "pct": {"odd": 0.1}, "art": "hat"}'::jsonb, 8),
  ('stairs', 'prank', 'Musical Stairs', 15, 'Every stair in their tower plays a note for a day. The apprentices dance between floors: +10% Mana.', '%s made the stairs musical. Nobody can sneak anywhere.', '{"hours": 24, "pct": {"mana": 0.1}, "art": "notes"}'::jsonb, 9),
  ('snow', 'prank', 'Private Snowfall', 20, 'Snow falls on their tower and only their tower, for a day. Kitchens brew 20% more (everyone wants cocoa).', '%s arranged a private snowfall. The apprentices built a snow-wizard.', '{"hours": 24, "kind": {"kitchen": 0.2}, "art": "snow"}'::jsonb, 10),
  ('frogs', 'prank', 'Frog Chorus', 15, 'A choir of frogs sings on their doorstep all day and all night. The Menagerie loves it: +25%.', '%s hired a frog chorus. They only know one song.', '{"hours": 24, "kind": {"menagerie": 0.25}, "art": "frogs"}'::jsonb, 11),
  ('glitter', 'prank', 'Glitter Storm', 20, 'Everything in their tower sparkles for a day, including the soup. +10% Mana.', '%s whipped up a glitter storm. It has got into everything.', '{"hours": 24, "pct": {"mana": 0.1}, "art": "glitter"}'::jsonb, 12),
  ('portrait', 'prank', 'Moustache on the Portrait', 10, 'Their portrait in the Hall grows a magnificent moustache for a day. The Mirrors turn up 25% more Odd Things.', '%s drew a moustache on the portrait. It is honestly an improvement.', '{"hours": 24, "kind": {"mirrors": 0.25}, "art": "moustache"}'::jsonb, 13),
  ('owls', 'prank', 'Gossiping Owls', 15, 'A flock of owls sits on their roof and gossips for a day. The Observatory overhears plenty: +25%.', '%s sent some gossiping owls. They know everything about everyone.', '{"hours": 24, "kind": {"observatory": 0.25}, "art": "owls"}'::jsonb, 14),
  ('bunting', 'decoration', 'Bunting', 15, 'Little flags strung across the front door.', null, '{}'::jsonb, 15),
  ('teapot_flag', 'decoration', 'Teapot Flag', 15, 'A flag with a teapot on it, flying from the roof.', null, '{}'::jsonb, 16),
  ('banner', 'decoration', 'Banner', 20, 'A long banner in your school''s colours down one side of the tower.', null, '{}'::jsonb, 17),
  ('lanterns', 'decoration', 'Lanterns', 20, 'Paper lanterns glowing up the tower.', null, '{}'::jsonb, 18),
  ('window_boxes', 'decoration', 'Window Boxes', 20, 'Flowers under every window.', null, '{}'::jsonb, 19),
  ('ivy', 'decoration', 'Ivy', 25, 'Ivy climbing the walls, as if the tower has always been here.', null, '{}'::jsonb, 20),
  ('chimes', 'decoration', 'Wind Chimes', 25, 'They tinkle when the wind blows, and sometimes when it doesn''t.', null, '{}'::jsonb, 21),
  ('fairy_lights', 'decoration', 'Fairy Lights', 30, 'Twinkling lights all the way up. Real fairies not included.', null, '{}'::jsonb, 22),
  ('topiary', 'decoration', 'Topiary Dragon', 35, 'A hedge clipped into the shape of a dragon, by the door.', null, '{}'::jsonb, 23),
  ('vane_rooster', 'decoration', 'Rooster Weathervane', 40, 'Tells you which way the wind blows, and crows about it.', null, '{}'::jsonb, 24),
  ('vane_dragon', 'decoration', 'Dragon Weathervane', 40, 'Tells you which way the wind blows, menacingly.', null, '{}'::jsonb, 25),
  ('vane_fish', 'decoration', 'Fish Weathervane', 40, 'Tells you which way the wind blows, damply.', null, '{}'::jsonb, 26),
  ('stained_glass', 'decoration', 'Stained Glass', 50, 'The ground floor windows glow in every colour.', null, '{}'::jsonb, 27),
  ('gargoyle', 'decoration', 'Gargoyle', 60, 'Sits on a ledge and judges passers-by.', null, '{}'::jsonb, 28),
  ('clock', 'decoration', 'Tower Clock', 70, 'A big clock face near the top. It is always slightly wrong.', null, '{}'::jsonb, 29),
  ('balloon', 'decoration', 'Tethered Balloon', 90, 'A striped hot-air balloon tied to the tower, bobbing about.', null, '{}'::jsonb, 30),
  ('fountain', 'decoration', 'Fountain', 100, 'A fountain by the door that sometimes spouts tea.', null, '{}'::jsonb, 31),
  ('moat', 'decoration', 'Moat with One Duck', 120, 'A moat around your tower''s base. The duck is the only guard.', null, '{}'::jsonb, 32),
  ('statue', 'decoration', 'Statue of Yourself', 150, 'A statue of you at the door, slightly taller than you really are.', null, '{}'::jsonb, 33),
  ('stick', 'gift', 'A Very Good Stick', 5, 'One of their apprentices finds it and treasures it forever.', '%s sent a very good stick. %s has claimed it.', '{"pet": {"kind": "stick", "names": ["Stick", "The Good Stick", "Sir Stickworth", "Twiggy"]}}'::jsonb, 34),
  ('scones', 'gift', 'Basket of Scones', 10, 'Their Tea fills right up, and the apprentices write about the scones.', '%s sent a basket of scones. There was jam.', '{"tea": 1, "diary": "Somebody sent scones. I had three. Nobody saw."}'::jsonb, 35),
  ('fern', 'gift', 'Potted Fern', 10, 'A fern for their windowsill, which stays on their tower for good.', '%s sent a potted fern. It looks very pleased with itself.', '{"decor": "fern"}'::jsonb, 36),
  ('seeds', 'gift', 'Packet of Seeds', 15, 'Their Gardens grow 25% better for a day.', '%s sent a packet of seeds. The garden is suspiciously lush.', '{"hours": 24, "kind": {"garden": 0.25}}'::jsonb, 37),
  ('whetstone', 'gift', 'Whetstone', 20, '10 Blades for their tower.', '%s sent a whetstone. Everything is sharper now.', '{"give": {"blades": 10}}'::jsonb, 38),
  ('riddles', 'gift', 'Book of Riddles', 20, '25 Lore for their tower.', '%s sent a book of riddles. Nobody has slept.', '{"give": {"lore": 25}}'::jsonb, 39),
  ('frog', 'gift', 'Pet Frog', 25, 'One of their apprentices adopts it, and it shows up in that apprentice''s life story.', '%s sent a pet frog. %s adopted it straight away.', '{"pet": {"kind": "frog", "names": ["Sir Hops", "Puddle", "Lady Croak", "Gustav", "Mossy", "Biscuit"]}}'::jsonb, 40),
  ('moonlight', 'gift', 'Barrel of Moonlight', 25, '100 Mana for their tower.', '%s sent a barrel of moonlight. It glows in the cellar.', '{"give": {"mana": 100}}'::jsonb, 41),
  ('crate', 'gift', 'Mystery Crate', 30, 'A random handful of Mana, Lore or Blades.', '%s sent a mystery crate. It contained %s.', '{"crate": true}'::jsonb, 42),
  ('cat', 'gift', 'Tower Cat', 35, 'A cat moves in with one of their apprentices, and shows up in that apprentice''s life story.', '%s sent a cat. It chose %s, as cats do.', '{"pet": {"kind": "cat", "names": ["Mittens the Unwise", "Pudding", "Old Tom", "Duchess", "Socks", "Professor Whiskers"]}}'::jsonb, 43);

insert into wb.fake_forecasts (text) values
  ('A concerned citizen forecasts a Plague of Mild Inconvenience for Thursday. Shoelaces will come undone without warning.'),
  ('A concerned citizen forecasts a Great Spoon Shortage next week. Stir your tea with a fork until further notice.'),
  ('A concerned citizen forecasts that the moon will be slightly closer than usual tomorrow. Duck.'),
  ('A concerned citizen forecasts an invasion of polite badgers. They will ask permission first.'),
  ('A concerned citizen forecasts a flood of lukewarm custard, ankle-deep, around teatime.'),
  ('A concerned citizen forecasts that all hats will be a size too small on Friday.'),
  ('A concerned citizen forecasts a swarm of opinionated moths. They will critique your curtains.'),
  ('A concerned citizen forecasts a sudden outbreak of yodelling. There is no cure.'),
  ('A concerned citizen forecasts a rain of frogs, but only small, cheerful ones.'),
  ('A concerned citizen forecasts that the stairs will go the other way on Tuesday.');


-- what an item costs this wizard: Mischief haggles
create function wb.shop_price(base int, st jsonb) returns int language sql stable as $$
  select ceil(base * (1 - least((e->>'shop_off_max')::float, (e->>'shop_off_per_mischief')::float * coalesce((st->>'mischief')::float, 0))))::int
  from (select wb.cfg('econ') e) x
$$;

create function wb.prank_ready(wid uuid) returns boolean language sql stable as $$
  select not exists (select 1 from wb.sent_items s join wb.shop_items i on i.key = s.item
                     where s.from_id = wid and i.kind = 'prank' and wb.pacific_day(s.at) = wb.pacific_day(now()))
$$;

-- the shop as one wizard sees it, standing at some tower (their own, or one they are visiting)
create function wb.shop_view(wid uuid, viewer uuid) returns jsonb language sql stable as $$
  select case when v.wizard_id is null then null else jsonb_build_object(
    'odd', v.odd,
    'off', round(100 * (1 - wb.shop_price(1000, st) / 1000.0)),
    'prank_ready', wb.prank_ready(viewer),
    'items', (select jsonb_agg(jsonb_build_object('key', i.key, 'kind', i.kind, 'name', i.name, 'price', wb.shop_price(i.price, st), 'does', i.does,
                'owned', exists (select 1 from wb.decor d where d.wizard_id = viewer and d.key = i.key),
                'active', exists (select 1 from wb.sent_items s where s.to_id = wid and s.item = i.key and s.until > now())) order by i.ord)
              from wb.shop_items i)) end
  from (select t.*, wb.tower_stats(viewer) st from wb.towers t where t.wizard_id = viewer) v
  right join (select 1) one on true
$$;

create function public.wb_shop(spell text, item text, tower uuid default null) returns json
language plpgsql security definer set search_path = '' as $$
declare w wb.wizards := wb.who(spell); mine wb.towers; there wb.towers; i wb.shop_items; price int; ef jsonb; who bigint; whon text;
        pname text; extra text := ''; r double precision; tgt uuid;
begin
  if w.id is null then return wb.denied(); end if;
  if not wb.towers_open() then perform wb.fail('The towers have not risen yet.'); end if;
  mine := wb.settle(w.id);
  if mine.wizard_id is null then perform wb.fail('Choose where your tower will stand first.'); end if;
  if not wb.allow(w.id::text, 'shop', 60, '1 hour') then perform wb.fail('The shopkeeper needs a little sit-down. Try again later.'); end if;
  select * into i from wb.shop_items s where s.key = wb_shop.item;
  if i.key is null then perform wb.fail('The shop has never heard of that.'); end if;
  price := wb.shop_price(i.price, wb.tower_stats(w.id));
  ef := i.effect;
  if i.kind = 'decoration' then
    if exists (select 1 from wb.decor d where d.wizard_id = w.id and d.key = i.key) then perform wb.fail('Your tower already has one.'); end if;
    if mine.odd < price then perform wb.fail(format('That costs %s Odd Things.', price)); end if;
    insert into wb.decor (wizard_id, key) values (w.id, i.key);
    update wb.towers set odd = odd - price where wizard_id = w.id;
    return wb.tower_view(w.id, w.id);
  end if;
  -- pranks and gifts go to another wizard
  if tower is null or tower = w.id then perform wb.fail('Pranks and gifts are for other wizards.'); end if;
  select * into there from wb.towers t where t.wizard_id = tower;
  if there.wizard_id is null then perform wb.fail('There is no tower there.'); end if;
  if i.kind = 'prank' then
    if (select z.no_pranks from wb.wizards z where z.id = tower) then perform wb.fail('A No Pranks gnome stands guard here. Send a gift instead.'); end if;
    if not wb.prank_ready(w.id) then perform wb.fail('One prank a day. Your next one is ready tomorrow.'); end if;
    if exists (select 1 from wb.sent_items s where s.to_id = tower and s.item = i.key and s.until > now()) then
      perform wb.fail('They already have one of those. Try something else.');
    end if;
  end if;
  if mine.odd < price then perform wb.fail(format('That costs %s Odd Things.', price)); end if;
  there := wb.settle(tower);   -- what they made before it arrived, at the old rates
  update wb.towers set odd = odd - price where wizard_id = w.id;
  insert into wb.sent_items (item, from_id, to_id, until) values (i.key, w.id, tower, now() + make_interval(hours => coalesce((ef->>'hours')::int, 0)));
  -- what it does right away
  if ef ? 'give' then
    update wb.towers set mana = mana + coalesce((ef#>>'{give,mana}')::float, 0), lore = lore + coalesce((ef#>>'{give,lore}')::float, 0),
      blades = blades + coalesce((ef#>>'{give,blades}')::float, 0) where wizard_id = tower;
  end if;
  if ef ? 'tea' then update wb.towers set tea = greatest(tea, (ef->>'tea')::float) where wizard_id = tower; end if;
  if ef ? 'tea_up' then update wb.towers set tea = least(1, tea + (ef->>'tea_up')::float) where wizard_id = tower; end if;
  if ef ? 'decor' then insert into wb.decor (wizard_id, key) values (tower, ef->>'decor') on conflict do nothing; end if;
  if ef ? 'crate' then
    r := random();
    if r < 0.34 then extra := (60 + floor(random() * 61))::int || ' Mana'; update wb.towers set mana = mana + split_part(extra, ' ', 1)::int where wizard_id = tower;
    elsif r < 0.67 then extra := (20 + floor(random() * 21))::int || ' Lore'; update wb.towers set lore = lore + split_part(extra, ' ', 1)::int where wizard_id = tower;
    else extra := (8 + floor(random() * 8))::int || ' Blades'; update wb.towers set blades = blades + split_part(extra, ' ', 1)::int where wizard_id = tower; end if;
  end if;
  -- an apprentice of theirs takes it to heart
  if ef ? 'pet' or ef ? 'diary' then
    select a.id, a.name into who, whon from wb.apprentices a where a.wizard_id = tower and a.away_since is null order by random() limit 1;
    if who is not null and ef ? 'pet' then
      pname := ef->'pet'->'names'->>(floor(random() * jsonb_array_length(ef->'pet'->'names')))::int;
      insert into wb.pets (apprentice_id, kind, name, from_id) values (who, ef#>>'{pet,kind}', pname, w.id);
      insert into wb.tea_notes (apprentice_id, day, text) values (who, wb.pacific_day(now()),
        format('A present came from %s today: %s. I have called it %s.', w.name,
          case ef#>>'{pet,kind}' when 'frog' then 'a frog' when 'cat' then 'a cat, or rather I came with the cat' else 'a very good stick' end, pname));
      extra := whon;
    elsif who is not null then
      insert into wb.tea_notes (apprentice_id, day, text) values (who, wb.pacific_day(now()), ef->>'diary');
    end if;
    if extra = '' then extra := 'somebody'; end if;
  end if;
  -- their tower log hears of it
  if ef ? 'forecast' then
    insert into wb.chronicle (text, kind, wizard_id) values ((select f.text from wb.fake_forecasts f order by random() limit 1), 'tower', tower);
  end if;
  if i.log is not null then
    insert into wb.chronicle (text, kind, wizard_id) values ('In this year ' || format(i.log, w.name, extra), 'tower', tower);
  end if;
  return wb.tower_view(tower, w.id);
end $$;
revoke all on function public.wb_shop(text, text, uuid) from public, anon, authenticated;
grant execute on function public.wb_shop(text, text, uuid) to anon;

revoke all on function wb.shop_price(int, jsonb), wb.prank_ready(uuid), wb.shop_view(uuid, uuid) from public, anon, authenticated;

-- pranks and timed gifts in the rates
create or replace function wb.rates(t wb.towers, kinds text[], st jsonb, school text, named integer, upto timestamptz default now())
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
  end loop;
  for i in 1..coalesce(array_length(kinds, 1), 0) loop
    s := least(cap, greatest(0, left_)); staff := staff || s; left_ := left_ - s;
  end loop;
  idle := greatest(0, left_);
  -- the rooftop lifts everything a little
  for i in 1..coalesce(array_length(kinds, 1), 0) loop
    if kinds[i] = 'rooftop' then roof := roof + (e->>'rooftop')::float * staff[i] * works[i] * (case when aff = 'rooftop' then (e->>'affinity')::float else 1 end); end if;
  end loop;
  -- the Music Room lifts everyone's mood
  for i in 1..coalesce(array_length(kinds, 1), 0) loop
    if kinds[i] = 'music' then mood := mood + (e->>'music')::float * staff[i] * works[i]; end if;
  end loop;
  for i in 1..coalesce(array_length(kinds, 1), 0) loop
    s := staff[i]; a := (case when kinds[i] = aff then (e->>'affinity')::float else 1 end) * (1 + grow * (coalesce(lvls[i], 1) - 1)) * works[i] * (1 + coalesce((kx->>kinds[i])::float, 0));   -- older floors work better, messy ones worse, pranked ones better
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
    'staff', to_jsonb(staff), 'idle', idle, 'mood', mood, 'works', to_jsonb(works), 'feast', fe > 1);
end $function$;
revoke all on function wb.rates(wb.towers, text[], jsonb, text, integer, timestamptz) from public, anon, authenticated;

-- the tower view: decorations, pranks in effect, the gnome, and the shop
create or replace function wb.tower_view(wid uuid, viewer uuid)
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
                 'mess', case when f.mess_until > now() then f.mess end, 'mess_until', case when f.mess_until > now() then f.mess_until end,
                 'mess_level', wb.mess_level(f.mess_until, now(), wb.mess_fade(st)),
                 'mess_text', case when wb.mess_level(f.mess_until, now(), wb.mess_fade(st)) > 0
                   then wb.mess_text(f.kind, wb.mess_level(f.mess_until, now(), wb.mess_fade(st)), wid::text || f.idx || f.mess) end,
                 'works', (r->'works'->>(f.idx))::float) order by f.idx) from wb.floors f where f.wizard_id = wid),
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
    'feast_until', case when t.feast_until > now() then t.feast_until end,
    'decor', (select coalesce(jsonb_agg(d.key order by d.at), '[]') from wb.decor d where d.wizard_id = wid),
    'pranks', (select coalesce(jsonb_agg(jsonb_build_object('item', s.item, 'kind', i.kind, 'name', i.name, 'does', i.does, 'art', i.effect->>'art',
                 'from', z.name, 'until', s.until) order by s.at), '[]')
               from wb.sent_items s join wb.shop_items i on i.key = s.item join wb.wizards z on z.id = s.from_id where s.to_id = wid and s.until > now()),
    'no_pranks', w.no_pranks, 'shop', wb.shop_view(wid, viewer), 'mess_fade_h', round((wb.mess_fade(st) / 3600)::numeric, 1),
    'log', (select coalesce(json_agg(json_build_object('at', l.at, 'text', l.text) order by l.at desc), '[]') from (
      select c.at, c.text from wb.chronicle c where c.wizard_id = wid and wb.tower_news(c.kind) and c.at <= now() order by c.at desc limit 20) l)
  ))::json;
end $function$;
-- the apprentice card lists their pets
create or replace function public.wb_apprentice(spell text, id bigint)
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
    'diary', (select coalesce(json_agg(json_build_object('day', d.day, 'text', d.text || coalesce(' ' || (select string_agg(n.text, ' ' order by n.id) from wb.tea_notes n where n.apprentice_id = a.id and n.day = d.day), '')) order by d.day desc), '[]') from (select * from wb.diary x where x.apprentice_id = a.id order by x.day desc limit 14) d),
    'pets', (select coalesce(json_agg(json_build_object('kind', p.kind, 'name', p.name, 'from', z.name, 'at', p.at) order by p.at), '[]')
             from wb.pets p left join wb.wizards z on z.id = p.from_id where p.apprentice_id = a.id),
    'away', case when a.away_since is not null then json_build_object('since', a.away_since, 'at', coalesce((select o.name || '''s tower' from wb.wizards o where o.id = a.away_to), 'the Crossroads Teahouse')) end);
end $function$;