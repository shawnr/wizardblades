-- What the library does for everyone: for every two rooms open, one more place on every Archivist's reading list.
update wb.config set value = value || '{"rooms_per_place":2}' where key = 'works';

create function wb.library_places() returns int language sql stable as $$
  select case when wb.works_on() then (select count(*) from wb.work_builds b join wb.work_stages s on s.key = b.stage
    where s.work = 'library' and b.opened_at is not null)::int / (wb.cfg('works')->>'rooms_per_place')::int else 0 end $$;
revoke all on function wb.library_places() from public, anon, authenticated;

CREATE OR REPLACE FUNCTION wb.study_slots(reading_list integer)
 RETURNS integer
 LANGUAGE sql
 STABLE
AS $function$
  select (wb.cfg('econ')#>>'{research,list_slots}')::int + (wb.cfg('econ')#>>'{research,list_extra}')::int * reading_list
    + wb.library_places()   -- the island's library lends everyone a hand
$function$;

CREATE OR REPLACE FUNCTION wb.works_map()
 RETURNS json
 LANGUAGE sql
 STABLE
AS $function$
  select coalesce(json_agg(json_build_object('work', h->>'work', 'places', case when h->>'work' = 'library' then wb.library_places() end, 'per_place', (wb.cfg('works')->>'rooms_per_place')::int, 'x', (h->>'x')::int, 'y', (h->>'y')::int,
      'built', (select coalesce(json_agg(s.key order by s.sort), '[]') from wb.work_builds b join wb.work_stages s on s.key = b.stage where s.work = h->>'work' and b.opened_at is not null),
      'next', (select json_build_object('key', s.key, 'name', s.name, 'part', case when b.filled_at is not null then 1 else floor(10.0*b.got/b.need)/10 end, 'opens_at', b.opens_at)
        from wb.work_builds b join wb.work_stages s on s.key = b.stage where s.work = h->>'work' and b.opened_at is null),
      'stages', (select json_agg(json_build_object('key', s.key, 'name', s.name, 'says', s.says) order by s.sort) from wb.work_stages s where s.work = h->>'work'))), '[]')
  from jsonb_array_elements(coalesce(wb.cfg('held_spots'), '[]')) h
  where wb.works_on() and exists (select 1 from wb.work_builds b join wb.work_stages s on s.key = b.stage where s.work = h->>'work')
$function$;

CREATE OR REPLACE FUNCTION public.wb_codex()
 RETURNS json
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select json_build_object(
    -- the public works, only while they are open: the Codex keeps quiet about them until then
    'works', case when wb.works_on() then (select json_build_object('mana', (k->'cart'->>'mana')::int, 'lore', (k->'cart'->>'lore')::int, 'odd', (k->'cart'->>'odd')::int,
      'daily', (k->>'daily')::int, 'yard', (k->>'yard')::int, 'extras', (k->>'extras')::int, 'givers', (k->>'givers')::int, 'build_hours', (k->>'build_hours')::int,
      'vote_days', (k->>'vote_days')::int, 'rooms_per_place', (k->>'rooms_per_place')::int) from (select wb.cfg('works') k) x) end,
    'unlock', e->'unlock',
    'schools', (select json_object_agg(s, wb.affinity(s)) from unnest(array['fire','hedge','seeing','trickery','weather']) s),
    'start_mana', (e->>'start_mana')::int,
    'floor_cost', (e->>'floor_cost')::int,
    'conjure_at', (e->>'conjure_at')::int,
    'named_at', (e->'named_at'->>0)::int,
    'floors_per_defense', (e->>'floors_per_defense')::int,
    'builders_after', (e->>'builders_after')::int, 'crew', jsonb_build_object('share', round((e#>>'{crew,share}')::numeric * 100), 'minutes', (e#>>'{crew,minutes}')::int),
    'queue_slots', (e->>'queue_slots')::int,
    'foreman_lore', (e->>'foreman_lore')::int,
    'clipboard_lore', (e->'clipboard_lore'->>0)::int, 'clipboard_more', (e->>'clipboard_slots')::int,
    'queue_max', wb.queue_slots(jsonb_array_length(e->'clipboard_lore')), 'list_max', wb.study_slots(jsonb_array_length(e#>'{research,list_lore}')),
    'archivist_lore', (e#>>'{research,archivist_lore}')::int, 'list_slots', (e#>>'{research,list_slots}')::int,
    'list_lore', (e#>'{research,list_lore}'->>0)::int, 'list_more', (e#>>'{research,list_extra}')::int,
    'cap_hours', (e->>'cap_hours')::int,
    'per_address', (e->>'wizards_per_email')::int,
    'affinity_pct', round(((e->>'affinity')::numeric - 1) * 100),
    'rules', wb.rules(),
    'studies', (select json_agg(json_build_object('name', u.name, 'does', u.does, 'max', u.max, 'needs', u.needs) order by u.ord) from wb.upgrades u),
    'defenses', (select json_agg(json_build_object('name', d.name, 'stat', d.round, 'does', d.does, 'kinds', d.kinds,
                   'min_level', d.min_level, 'distinct_kinds', d.distinct_kinds) order by d.ord) from wb.defense_kinds d),
    'spells', (select json_agg(json_build_object('name', s.name, 'stat', s.stat, 'does', s.does, 'kinds', s.kinds,
                 'min_level', s.min_level, 'distinct_kinds', s.distinct_kinds) order by s.ord) from wb.spell_kinds s where s.gear is null),
    'bigbads', (select json_agg(json_build_object('name', b.name, 'floors', b.floors, 'stat', b.stat, 'hint', b.hint) order by b.key) from wb.bigbad_kinds b),
    'foes', (select json_agg(json_build_object('key', f.key, 'name', f.name, 'solo', f.solo, 'plural', f.plural, 'hint', f.hint) order by f.key) from wb.foes f),
    'shop', (select json_agg(json_build_object('kind', i.kind, 'name', i.name, 'price', i.price, 'does', i.does, 'needs', i.effect->>'needs') order by i.kind, i.ord) from wb.shop_items i))
  from (select wb.cfg('econ') e) c
$function$;
