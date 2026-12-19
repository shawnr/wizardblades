-- One big beast instead of a band. Some attackers come alone: a dragon, a griffin, a wyvern, a
-- very large eagle. A lone beast is a little weaker than the band it replaces (solo_size), but
-- tricks rattle one big creature half as well as a nervous crowd (solo_scare). So towers that
-- lean on Might do a bit better against them, and towers that lean on Mischief a bit worse.
-- Two Big Bads come as one enormous creature too; that only changes the words and the picture.

alter table wb.foes add column solo boolean not null default false;
update wb.foes set solo = true, name = 'A Dragon With a Poem' where key = 'dragon';
insert into wb.foes (key, name, rout, standoff, mess, mark, solo) values
  ('griffin', 'A Griffin With an Overdue Book',
   'In this year a griffin came looking for the library book it borrowed sixteen years ago, and %s found it under a sofa cushion. The griffin paid the fine in gold and flew home delighted.',
   'In this year a griffin searched the towers all afternoon for an overdue library book. It did not find it, but it did find several umbrellas.',
   'In this year a griffin came looking for an overdue library book and took every shelf apart to find it. The book was in its other bag.',
   'scrolls', true),
  ('wyvern', 'A Wyvern With the Hiccups',
   'In this year a wyvern with the hiccups came to the towers, and %s cured it with one very loud BOO. It flew off much relieved.',
   'In this year a wyvern with the hiccups sat by the towers all afternoon, hiccupping little fireballs. Several pies were cooked to perfection.',
   'In this year a wyvern with the hiccups came upon the towers and hiccupped smoke rings through every window. Everything smells faintly of toast.',
   'graffiti', true),
  ('eagle', 'A Very Large Eagle',
   'In this year a very large eagle came looking for somewhere to nest, and %s found it a lovely mountain far away. It sends a feather every spring.',
   'In this year a very large eagle sat on the tallest roof all day, looking stern. Nobody dared hang out the washing.',
   'In this year a very large eagle came upon the towers and built a nest out of the furniture. The good chairs are on the roof now.',
   'weeds', true);

alter table wb.bigbad_variants add column giant text;   -- the one enormous creature it comes as, if it does
insert into wb.bigbad_variants (key, kind, name, rout, standoff, mess, mark, giant) values
  ('enormous_newt', 'horde', 'the Enormous Newt',
   'In this year the Enormous Newt rose out of the lake, looking for a warm rock to sit on, and %s found it the warmest rock in the land. It is asleep there still, smiling.',
   'In this year the Enormous Newt rose out of the lake and wandered the land all day looking for a warm rock. It sat on the outbuildings instead. They are a bit flatter now.',
   'In this year the Enormous Newt rose out of the lake and climbed every tower to bask on the roof, and left damp footprints in every room.',
   'puddle', 'newt'),
  ('mountain_moth', 'sky', 'the Moth the Size of a Mountain',
   'In this year a moth the size of a mountain came down to the lights of the towers, and %s led it away with a lantern on a very long pole to a lighthouse it liked much better.',
   'In this year a moth the size of a mountain bumped gently against every lit window all night. Nobody slept, but it was rather beautiful.',
   'In this year a moth the size of a mountain batted against every tower all night, and the dust from its wings is in absolutely everything.',
   'scrolls', 'moth');

update wb.config set value = value || '{"solo_size": 0.85, "solo_scare": 0.5}'::jsonb where key = 'econ';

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
end $function$;

-- the replays and the drawer say whether it was one beast or a band
create or replace function wb.last_raid(wid uuid) returns json language sql stable as $$
  select json_build_object('id', v.id, 'foe', f.key, 'name', f.name, 'solo', f.solo, 'outcome', v.outcome, 'at', v.arrives_at,
    'mana', r.mana, 'blades', r.blades, 'odd', r.odd, 'lore', r.lore, 'mess_floor', r.mess_floor, 'active', r.active,
    'mess_floors', coalesce(r.mess_floors, case when r.mess_floor is not null then array[r.mess_floor] end),
    'mess_hours', round(r.mess_hours::numeric, 1), 'rounds', v.rounds,
    'size', round(coalesce(v.size, 0)::numeric), 'scared', round(coalesce(v.scared, 0)::numeric), 'power', round(coalesce(v.power, 0)::numeric),
    'with', (select json_agg(z.name order by z.name) from unnest(v.targets) u join wb.wizards z on z.id = u where u <> wid),
    'helpers', (select json_agg(z.name order by z.name) from wb.pledges p join wb.wizards z on z.id = p.wizard_id
                where p.invasion_id = v.id and not (p.wizard_id = any(coalesce(v.targets, '{}')))),
    'hero', (select name from wb.wizards where id = v.hero),
    'story', case v.outcome when 'rout' then format(f.rout, coalesce((select name from wb.wizards where id = v.hero), 'Somebody'))
                            when 'standoff' then f.standoff else f.mess end)
  from wb.raids r join wb.invasions v on v.id = r.invasion_id join wb.foes f on f.key = v.foe
  where r.wizard_id = wid order by v.arrives_at desc limit 1
$$;

create or replace function wb.attacks_view(viewer uuid) returns json language sql stable as $$
  select coalesce(json_agg(x order by x->>'arrives_at'), '[]') from (
    select json_build_object('id', v.id, 'foe', v.foe, 'name', f.name, 'solo', f.solo, 'arrives_at', v.arrives_at, 'x', v.x, 'y', v.y,
      'targets', (select json_agg(json_build_object('id', z.id, 'name', z.name, 'x', t.x, 'y', t.y)) from unnest(v.targets) u join wb.wizards z on z.id = u join wb.towers t on t.wizard_id = u),
      'you', viewer = any(v.targets),
      'size', round((o->>'size')::numeric), 'scared', round((o->>'scared')::numeric), 'power', round((o->>'power')::numeric), 'ratio', o->'ratio',
      'ward', v.ward,
      'helped', (select json_build_object('mana', p.mana, 'blades', p.blades) from wb.pledges p where p.invasion_id = v.id and p.wizard_id = viewer)) as x
    from wb.invasions v join wb.foes f on f.key = v.foe, lateral (select coalesce(wb.cached_odds('attack', v.id), wb.attack_odds(v)) as o) oo
    where v.outcome is null and v.targets is not null and wb.sees_attack(viewer, v)) s
$$;

create or replace function wb.last_bigbad(wid uuid) returns json language sql stable as $$
  select json_build_object('id', b.id, 'name', v.name, 'kind', v.kind, 'giant', v.giant, 'outcome', b.outcome, 'at', b.arrives_at, 'active', r.active,
    'mana', r.mana, 'odd', r.odd, 'lore', r.lore, 'mess_floors', r.mess_floors, 'mess_levels', r.mess_levels,
    'feast', b.outcome = 'rout' and r.active, 'feast_pct', round(100 * (wb.cfg('econ')->>'bb_feast_pct')::numeric), 'mess_hours', round(r.mess_hours::numeric, 1), 'rounds', b.rounds,
    'hero', (select name from wb.wizards where id = b.hero),
    'size', round(coalesce(b.size, 0)::numeric), 'power', round(coalesce(b.power, 0)::numeric),
    'story', case b.outcome when 'rout' then format(v.rout, coalesce((select name from wb.wizards where id = b.hero), 'Nobody in particular'))
                            when 'standoff' then v.standoff else v.mess end)
  from wb.bigbad_raids r join wb.bigbads b on b.id = r.bigbad_id join wb.bigbad_variants v on v.key = b.variant
  where r.wizard_id = wid order by b.arrives_at desc limit 1
$$;
