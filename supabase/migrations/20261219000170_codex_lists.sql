-- The Codex, in more detail: every study, defense, spell, Big Bad kind, attacker and shop item,
-- read from the same tables the game runs on, so the guide's lists never go out of date.
-- Defenses and spells come with the floors that find them, as the Spellbook already shows.
create or replace function public.wb_codex() returns json
language sql stable security definer set search_path to '' as $$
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
    'studies', (select json_agg(json_build_object('name', u.name, 'does', u.does, 'max', u.max) order by u.ord) from wb.upgrades u),
    'defenses', (select json_agg(json_build_object('name', d.name, 'stat', d.round, 'does', d.does, 'kinds', d.kinds,
                   'min_level', d.min_level, 'distinct_kinds', d.distinct_kinds) order by d.ord) from wb.defense_kinds d),
    'spells', (select json_agg(json_build_object('name', s.name, 'stat', s.stat, 'does', s.does, 'kinds', s.kinds,
                 'min_level', s.min_level, 'distinct_kinds', s.distinct_kinds) order by s.ord) from wb.spell_kinds s),
    'bigbads', (select json_agg(json_build_object('name', b.name, 'floors', b.floors, 'stat', b.stat, 'hint', b.hint) order by b.key) from wb.bigbad_kinds b),
    'foes', (select json_agg(json_build_object('key', f.key, 'name', f.name, 'solo', f.solo) order by f.key) from wb.foes f),
    'shop', (select json_agg(json_build_object('kind', i.kind, 'name', i.name, 'price', i.price, 'does', i.does, 'needs', i.effect->>'needs') order by i.kind, i.ord) from wb.shop_items i))
  from (select wb.cfg('econ') e) c
$$;
