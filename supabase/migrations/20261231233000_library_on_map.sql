-- The Island Library on the Map: which held patch is whose, and what stands on it so far.
update wb.config set value = jsonb_set(jsonb_set(value, '{0,work}', '"library"'), '{1,work}', '"museum"') where key = 'held_spots';
update wb.work_stages set says = 'Fantasy, mostly. The rug is nicer than yours.' where key = 'library_reading';

-- every work that has at least been started: where it stands, which stages are open, and the stage going up
-- with how far along it is (in tenths, so the Map redraws a few times a stage and not at every cart)
create function wb.works_map() returns json language sql stable as $$
  select coalesce(json_agg(json_build_object('work', h->>'work', 'x', (h->>'x')::int, 'y', (h->>'y')::int,
      'built', (select coalesce(json_agg(s.key order by s.sort), '[]') from wb.work_builds b join wb.work_stages s on s.key = b.stage where s.work = h->>'work' and b.opened_at is not null),
      'next', (select json_build_object('key', s.key, 'name', s.name, 'part', case when b.filled_at is not null then 1 else floor(10.0*b.got/b.need)/10 end, 'opens_at', b.opens_at)
        from wb.work_builds b join wb.work_stages s on s.key = b.stage where s.work = h->>'work' and b.opened_at is null),
      'stages', (select json_agg(json_build_object('key', s.key, 'name', s.name, 'says', s.says) order by s.sort) from wb.work_stages s where s.work = h->>'work'))), '[]')
  from jsonb_array_elements(coalesce(wb.cfg('held_spots'), '[]')) h
  where wb.works_on() and exists (select 1 from wb.work_builds b join wb.work_stages s on s.key = b.stage where s.work = h->>'work')
$$;
revoke all on function wb.works_map() from public, anon, authenticated;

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
    'clock', wb.cfg('clock'),
    'plot_gap', (wb.cfg('plot_gap') #>> '{}')::int,   -- how far apart towers stand; the map checks taps against it
    'works', wb.works_on(),   -- are the public works open? The Board is the Council while they are
    'public', wb.works_map(),   -- the public works standing (or going up) on the Map
    'held', coalesce(wb.cfg('held_spots'), '[]'),   -- patches of the island nobody may build on; the map checks taps against them
    'towers', (select coalesce(json_agg(json_build_object('id', z.id, 'name', z.name, 'title', z.title, 'look', z.look, 'x', t.x, 'y', t.y, 'you', z.id = w.id, 'tier', wb.power_tier(wb.tower_stats(t.wizard_id)),
                 'floors', (select count(*) from wb.floors f where f.wizard_id = t.wizard_id),
                 -- the floor kinds, bottom up, so the map's mini tower can echo the real one
                 'kinds', (select coalesce(json_agg(f.kind order by f.idx), '[]') from wb.floors f where f.wizard_id = t.wizard_id))), '[]')
               from wb.towers t join wb.wizards z on z.id = t.wizard_id),
    'wizards', (select count(*) from wb.wizards),
    'attacks', wb.attacks_view(w.id), 'bigbad', wb.bigbad_view(w.id), 'reach', case when exists (select 1 from wb.towers t where t.wizard_id = w.id) then round(wb.reach(w.id)::numeric) end,
    'posts', (select coalesce(json_agg(p order by p.pinned desc, p.at desc), '[]') from (
               select p.id, p.courier, p.heading, p.body, p.signature, p.deliver_at as at,
                      (p.pinned_until is not null and p.pinned_until > now()) as pinned,
                      exists (select 1 from wb.flags f where f.post_id = p.id and f.wizard_id = w.id) as flagged,
                      exists (select 1 from wb.post_tags g where g.post_id = p.id and g.wizard_id = w.id) as tagged
               from wb.posts p where p.to_wizard is null and not p.hidden and p.deliver_at <= now()
               order by p.deliver_at desc limit 60) p),
    'letters', (select coalesce(json_agg(p order by p.at desc), '[]') from (
               select p.id, p.heading, p.body, p.signature, p.deliver_at as at
               from wb.posts p where p.to_wizard = w.id and not p.hidden and p.deliver_at <= now()
               order by p.deliver_at desc limit 30) p),
    'pending', (select count(*) from wb.posts p where p.wizard_id = w.id and p.deliver_at > now()),
    'chronicle', (select coalesce(json_agg(ch order by ch.at desc), '[]') from (
               (select c.at, c.text, c.when_at from wb.chronicle c where c.at <= now() and not wb.tower_news(c.kind) order by c.at desc limit 40)
               union
               (select c.at, c.text, c.when_at from wb.chronicle c where c.at <= now() and c.kind = 'bigbad' order by c.at desc limit 1)) ch)
  );
end $function$;

