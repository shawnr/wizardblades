-- The spellbook and spell plans (Shawn, Dec 17 2026, "How battles are decided" draft 3).
--   Everyone starts with Spark and Shimmer. The other thirty are found through
--   floors: kinds you have, at a level, or many kinds at once, up to eight kinds
--   at level 35. A spell grows with the floors that found it (2% a level).
--   A wizard lines up a plan of five spells for the Big Bad, one per wave; the
--   plan fires on its own even if they can't be there (the siege comes next).
--   Mending spells never change who wins.

update wb.config set value = value || '{"plan_slots": 5}'::jsonb where key = 'econ';

create table wb.spell_kinds (
  key text primary key, ord int not null, name text not null,
  stat text not null check (stat in ('might', 'wisdom', 'mischief', 'mending', 'luck', 'any')),
  does text not null,
  kinds text[] not null default '{}', min_level int not null default 1, distinct_kinds int not null default 0,
  effect text not null, amount double precision not null
);
alter table wb.spell_kinds enable row level security;
insert into wb.spell_kinds (key, ord, name, stat, does, kinds, min_level, distinct_kinds, effect, amount) values
  ('spark', 1, 'Spark', 'might', 'A small hit.', '{}', 1, 0, 'hit', 6),
  ('shimmer', 2, 'Shimmer', 'wisdom', 'A small Ward for the whole side.', '{}', 1, 0, 'ward', 5),
  ('firebolt', 3, 'Firebolt', 'might', 'A big hit.', '{forge,forge}', 1, 0, 'hit', 15),
  ('decoy_goose', 4, 'Decoy Goose', 'mischief', 'A few of the foe follow the goose home.', '{mirrors}', 1, 0, 'scare', 0.04),
  ('kettle_whistle', 5, 'Kettle Whistle', 'mending', 'Tea back for every tower in your reach.', '{kitchen}', 1, 0, 'tea', 0.1),
  ('blade_storm', 6, 'Blade Storm', 'might', 'Hits harder the more Blades you hold.', '{forge,armory}', 1, 0, 'blade_hit', 3),
  ('star_chart', 7, 'Star Chart', 'wisdom', 'A Ward, and shows the next two waves'' moods.', '{observatory,library}', 1, 0, 'ward', 8),
  ('bucket_brigade', 8, 'Bucket Brigade', 'mending', 'Fewer messes for towers in your reach.', '{bathhouse,garden}', 1, 0, 'mess', 1),
  ('ink_ward', 9, 'Ink Ward', 'wisdom', 'A Ward that lasts two waves.', '{scriptorium,scriptorium}', 1, 0, 'ward2', 7),
  ('stampede', 10, 'Stampede', 'mischief', 'A big scare, but only on a sneaky wave.', '{menagerie,music}', 1, 0, 'scare_sneaky', 0.12),
  ('wild_brew', 11, 'Wild Brew', 'luck', 'Something random, usually good.', '{alchemy}', 1, 4, 'random', 1),
  ('duet', 12, 'Duet', 'any', 'Doubles if another wizard casts the same spell that wave.', '{music,belfry}', 1, 0, 'duet', 1),
  ('sudden_picnic', 13, 'Sudden Picnic', 'mischief', 'The foe sits down to eat and forgets why it came.', '{kitchen,garden}', 5, 0, 'scare', 0.07),
  ('polishing_frenzy', 14, 'Polishing Frenzy', 'might', 'Every Blade in the tower counts double this wave.', '{armory}', 8, 0, 'blade_hit', 5),
  ('library_card', 15, 'Library Card', 'wisdom', 'Copies the last spell anyone cast.', '{library}', 10, 0, 'copy', 1),
  ('fog', 16, 'Fog of Mild Confusion', 'mischief', 'The foe isn''t sure which tower it came for.', '{rooftop,mirrors}', 10, 0, 'scare', 0.1),
  ('bathtime', 17, 'Bathtime', 'mending', 'Every tower in your reach starts its cleanup at once.', '{bathhouse}', 12, 0, 'mess', 2),
  ('thundering_gong', 18, 'Thundering Gong', 'might', 'Hits every wave a little, all at once.', '{belfry,forge,workshop}', 12, 0, 'hit_all', 6),
  ('unhelpful_map', 19, 'Unhelpful Map', 'mischief', 'Hands the foe directions. They are wrong.', '{scriptorium,observatory}', 15, 0, 'scare', 0.12),
  ('second_breakfast', 20, 'Second Breakfast', 'mending', 'Tea to full for every wizard online.', '{kitchen,dormitory,garden}', 15, 0, 'tea', 1),
  ('borrowed_thunder', 21, 'Borrowed Thunder', 'wisdom', 'Uses another online wizard''s best spell.', '{observatory,belfry,library}', 18, 0, 'borrow', 1),
  ('teapot_golem', 22, 'Teapot Golem', 'might', 'A large teapot walks out and stands in the way.', '{kitchen,workshop,alchemy}', 20, 0, 'hit', 40),
  ('long_nap', 23, 'The Long Nap', 'mischief', 'Half the foe falls asleep for a wave.', '{dormitory,music,menagerie}', 20, 0, 'scare', 0.5),
  ('moonlit_garden', 24, 'Moonlit Garden', 'mending', 'Every mess in the world tidies itself.', '{garden,observatory,bathhouse}', 22, 0, 'mess_all', 1),
  ('parade', 25, 'Parade', 'mischief', 'The foe joins the parade and marches off.', '{}', 20, 4, 'scare', 0.2),
  ('rewrite_ending', 26, 'Rewrite the Ending', 'wisdom', 'Turns a Standoff into a Rout, once a siege.', '{scriptorium,library,hall}', 25, 0, 'rewrite', 1),
  ('thousand_doors', 27, 'Hall of a Thousand Doors', 'mischief', 'The foe spends a whole wave picking a door.', '{}', 20, 5, 'scare', 0.6),
  ('great_kettle', 28, 'Great Big Kettle', 'mending', 'Everyone gets Tea, Mana and a biscuit.', '{kitchen,bathhouse,dormitory,garden,belfry}', 20, 0, 'feast', 1),
  ('polite_request', 29, 'The Polite Request', 'might', 'The foe is asked, very nicely, to leave. Half do.', '{}', 20, 6, 'scare', 0.5),
  ('tower_waltz', 30, 'Tower Waltz', 'any', 'Every tower in your reach casts its first spell again.', '{}', 25, 6, 'waltz', 1),
  ('comet', 31, 'Comet Delivery', 'might', 'A small, well-aimed comet. Nobody is hurt; the foe is very startled.', '{}', 30, 6, 'hit', 120),
  ('founders_song', 32, 'The Founders'' Song', 'any', 'Every online wizard''s spells count double for one wave.', '{}', 35, 8, 'double', 1);

-- the level a tower has found something at: the weakest floor it needs (0 = not yet)
create function wb.need_level(wid uuid, kinds text[], min_level int, distinct_kinds int) returns int language plpgsql stable as $$
declare lv int := 1000000; k text; m int; got int;
begin
  for k, m in select x, count(*)::int from unnest(kinds) x group by x loop
    select l into got from (select wb.floor_level(wid, f.built_at) as l from wb.floors f where f.wizard_id = wid and f.kind = k order by 1 desc offset m - 1 limit 1) s;
    if got is null or got < min_level then return 0; end if;
    lv := least(lv, got);
  end loop;
  if distinct_kinds > 0 then
    select l into got from (select max(wb.floor_level(wid, f.built_at)) as l from wb.floors f where f.wizard_id = wid and f.kind <> 'hearth' group by f.kind order by 1 desc offset distinct_kinds - 1 limit 1) s;
    if got is null or got < min_level then return 0; end if;
    lv := least(lv, got);
  end if;
  return case when lv = 1000000 then 1 else lv end;
end $$;
create function wb.spell_level(wid uuid, sk wb.spell_kinds) returns int language sql stable as $$
  select wb.need_level(wid, sk.kinds, sk.min_level, sk.distinct_kinds)
$$;

create function wb.spellbook_view(wid uuid) returns json language sql stable as $$
  select coalesce(json_agg(json_build_object('key', sk.key, 'name', sk.name, 'stat', sk.stat, 'does', sk.does,
    'kinds', sk.kinds, 'min_level', sk.min_level, 'distinct', sk.distinct_kinds, 'level', wb.spell_level(wid, sk)) order by sk.ord), '[]')
  from wb.spell_kinds sk
$$;

-- a wizard's plan for the next Big Bad: one spell per wave
create table wb.plans (
  wizard_id uuid primary key references wb.wizards(id) on delete cascade,
  spells text[] not null default '{}',
  updated_at timestamptz not null default now()
);
alter table wb.plans enable row level security;

create function public.wb_plan(spell text, spells text[]) returns json
language plpgsql security definer set search_path = '' as $$
declare w wb.wizards := wb.who(spell); s text; slots int := (wb.cfg('econ')->>'plan_slots')::int; sk wb.spell_kinds;
begin
  if w.id is null then return wb.denied(); end if;
  if not wb.towers_open() then perform wb.fail('The towers have not risen yet.'); end if;
  if not wb.allow(w.id::text, 'act', 600, interval '10 minutes') then perform wb.fail('Your apprentices need a breather. Try again in a minute.'); end if;
  if not exists (select 1 from wb.towers t where t.wizard_id = w.id) then perform wb.fail('Choose where your tower will stand first.'); end if;
  spells := coalesce(spells, '{}');
  if coalesce(array_length(spells, 1), 0) > slots then perform wb.fail(format('A plan has %s spells, one for each wave.', slots)); end if;
  foreach s in array spells loop
    select * into sk from wb.spell_kinds k where k.key = s;
    if sk.key is null then perform wb.fail('Nobody here knows that spell.'); end if;
    if wb.spell_level(w.id, sk) = 0 then perform wb.fail(format('Your floors have not found %s yet.', sk.name)); end if;
  end loop;
  insert into wb.plans (wizard_id, spells, updated_at) values (w.id, spells, now())
    on conflict (wizard_id) do update set spells = excluded.spells, updated_at = now();
  return wb.tower_view(w.id, w.id);
end $$;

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
                 'level', wb.floor_level(wid, f.built_at), 'days', wb.floor_days(wid, f.built_at),
                 'mess', case when f.mess_until > now() then f.mess end, 'mess_until', case when f.mess_until > now() then f.mess_until end) order by f.idx) from wb.floors f where f.wizard_id = wid),
    'research', t.research, 'levels', t.levels, 'archivist', t.archivist, 'archivist_lore', (e#>>'{research,archivist_lore}')::int,
    'can_research', exists (select 1 from wb.floors f where f.wizard_id = wid and f.kind in ('library', 'scriptorium')),
    'upgrades', (select json_agg(json_build_object('key', u.key, 'name', u.name, 'does', u.does, 'max', u.max,
        'level', coalesce((t.levels->>u.key)::int, 0), 'cost', wb.research_cost(coalesce((t.levels->>u.key)::int, 0))) order by u.ord) from wb.upgrades u), 'last_raid', wb.last_raid(wid),
    'apprentices', (select coalesce(json_agg(json_build_object('id', a.id, 'name', a.name, 'quirk', a.quirk) order by a.id), '[]') from wb.apprentices a where a.wizard_id = wid),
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
    'spells', wb.spellbook_view(wid), 'plan', coalesce((select to_jsonb(p.spells) from wb.plans p where p.wizard_id = wid), '[]'::jsonb), 'plan_slots', (wb.cfg('econ')->>'plan_slots')::int,
    'defenses', wb.defenses_view(wid), 'defense_slots', wb.defense_slots(nf), 'defense_lore', wb.defense_cost(wid),
    'attacks', wb.attacks_view(viewer), 'bigbad', wb.bigbad_view(viewer), 'last_bigbad', wb.last_bigbad(wid), 'reach', round(wb.reach(viewer)::numeric),
    'log', (select coalesce(json_agg(json_build_object('at', l.at, 'text', l.text) order by l.at desc), '[]') from (
      select c.at, c.text from wb.chronicle c where c.wizard_id = wid and wb.tower_news(c.kind) and c.at <= now() order by c.at desc limit 20) l)
  ))::json;
end $function$;

revoke all on function wb.need_level(uuid, text[], int, int), wb.spell_level(uuid, wb.spell_kinds), wb.spellbook_view(uuid) from public, anon, authenticated;
revoke all on function public.wb_plan(text, text[]) from public, anon, authenticated;
grant execute on function public.wb_plan(text, text[]) to anon;
