-- Replays (Shawn, Dec 17): an attack is acted out at the tower for 10 to 20 seconds,
-- then a results card says what it did to the tower and the world. The last attack
-- and the last Big Bad now carry what the replay needs: the band's size, how many
-- were scared off, how strong the towers were, who helped, and the story of it.

create or replace function wb.last_raid(wid uuid) returns json language sql stable as $$
  select json_build_object('id', v.id, 'foe', f.key, 'name', f.name, 'outcome', v.outcome, 'at', v.arrives_at,
    'mana', r.mana, 'blades', r.blades, 'odd', r.odd, 'lore', r.lore, 'mess_floor', r.mess_floor, 'active', r.active,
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

create or replace function wb.last_bigbad(wid uuid) returns json language sql stable as $$
  select json_build_object('id', b.id, 'name', v.name, 'kind', v.kind, 'outcome', b.outcome, 'at', b.arrives_at, 'active', r.active,
    'mana', r.mana, 'odd', r.odd, 'mess_floors', r.mess_floors, 'hero', (select name from wb.wizards where id = b.hero),
    'size', round(coalesce(b.size, 0)::numeric), 'power', round(coalesce(b.power, 0)::numeric),
    'story', case b.outcome when 'rout' then format(v.rout, coalesce((select name from wb.wizards where id = b.hero), 'Nobody in particular'))
                            when 'standoff' then v.standoff else v.mess end)
  from wb.bigbad_raids r join wb.bigbads b on b.id = r.bigbad_id join wb.bigbad_variants v on v.key = b.variant
  where r.wizard_id = wid order by b.arrives_at desc limit 1
$$;
