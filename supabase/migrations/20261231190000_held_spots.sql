-- Two patches at the foot of the mountains are kept clear for the island's public works, so no new
-- tower lands in front of them. Towers already standing there stay where they are.
insert into wb.config (key, value) values ('held_spots', '[{"x":640,"y":290,"r":90},{"x":1020,"y":290,"r":90}]')
  on conflict (key) do update set value = excluded.value;

CREATE OR REPLACE FUNCTION public.wb_place(spell text, x integer, y integer)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); gap int := (wb.cfg('plot_gap') #>> '{}')::int; nm text;
begin
  if w.id is null then return wb.denied(); end if;
  if exists (select 1 from wb.towers where wizard_id = w.id) then perform wb.fail('Your tower is already rooted. Towers do not move (yet).'); end if;
  if ((wb_place.x - 800) / 620.0)^2 + ((wb_place.y - 470) / 340.0)^2 > 0.82 then perform wb.fail('That spot is in the sea. Lovely, but damp.'); end if;
  if wb_place.y < 260 and wb_place.x > 500 and wb_place.x < 1160 then perform wb.fail('The mountains are taken. By the mountains.'); end if;
  if exists (select 1 from jsonb_array_elements(coalesce(wb.cfg('held_spots'), '[]')) h
             where sqrt((((h->>'x')::float - wb_place.x)^2 + ((h->>'y')::float - wb_place.y)^2)) < (h->>'r')::float) then
    perform wb.fail('That patch is being kept for everyone. Nobody has said what for yet.'); end if;
  select w2.name into nm from wb.towers t join wb.wizards w2 on w2.id = t.wizard_id
    where sqrt(((t.x - wb_place.x)^2 + (t.y - wb_place.y)^2)::float) < gap limit 1;
  if nm is not null then perform wb.fail(format('Too close to %s''s garden. Everyone needs a little space.', nm)); end if;
  insert into wb.towers (wizard_id, x, y) values (w.id, wb_place.x, wb_place.y);
  insert into wb.chronicle (text, kind) values (format('%s raised scaffolding on the map and hung a lantern on it. The neighbours were curious.', w.name), 'place');
  return json_build_object('x', wb_place.x, 'y', wb_place.y);
end $function$;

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
