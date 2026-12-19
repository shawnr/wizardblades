-- The Codex (/codex/): the players' guide. It is a public page, so it asks this one function for
-- the few numbers it prints (when each floor kind unlocks, each school's favourite floor, how many
-- minions before apprentices conjure on their own...). Nothing here is secret: it is the same
-- rulebook every tower answer already carries, without anything about any wizard or tower.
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
    'rules', wb.rules())
  from (select wb.cfg('econ') e) c
$$;
revoke all on function public.wb_codex() from public;
grant execute on function public.wb_codex() to anon;
