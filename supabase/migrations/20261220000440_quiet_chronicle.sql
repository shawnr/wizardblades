-- Keep the world Chronicle readable (from the Dec 20 whole-game review):
-- 1. A helper mopping a neighbour's floors writes one Chronicle line per helper and tower an hour,
--    not one per mop, so a big tidy after Shenanigans can't flood the 40 lines wb_world sends.
-- 2. wb_world always carries the newest Big Bad forecast, even when a rush of joins and new
--    towers (launch day) has pushed it past the 40 newest lines.

create or replace function public.wb_tidy(spell text, tower uuid, idx integer)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); e jsonb := wb.cfg('econ'); mine wb.towers; there wb.towers; fl wb.floors; d double precision; fade double precision;
begin
  if w.id is null then return wb.denied(); end if;
  mine := wb.settle(w.id);
  if mine.wizard_id is null then perform wb.fail('Choose where your tower will stand first.'); end if;
  select * into there from wb.towers where wizard_id = tower;
  select * into fl from wb.floors f where f.wizard_id = tower and f.idx = wb_tidy.idx for update;
  fade := wb.mess_fade(wb.tower_stats(tower));
  if fl.wizard_id is null or wb.mess_level(fl.mess_until, now(), fade) = 0 then perform wb.fail('That floor is as tidy as it gets.'); end if;
  d := sqrt(power(there.x - mine.x, 2) + power(there.y - mine.y, 2));
  if d > wb.reach(w.id) then perform wb.fail('That tower is out of your reach. Mending reaches farther.'); end if;
  if mine.mana < (e->>'tidy_mana')::float then perform wb.fail(format('Tidying up takes %s Mana.', e->>'tidy_mana')); end if;
  update wb.towers set mana = mana - (e->>'tidy_mana')::float where wizard_id = w.id;
  -- one mop takes the mess down one level
  update wb.floors set mess = case when mess_until - make_interval(secs => fade) > now() then mess end,
    mess_until = case when mess_until - make_interval(secs => fade) > now() then mess_until - make_interval(secs => fade) end
  where wizard_id = tower and floors.idx = wb_tidy.idx;
  if tower <> w.id then
    insert into wb.chronicle (text, kind)
    select x.t, 'help' from (select format('In this year %s came over to help %s tidy up, and brought a mop.', w.name, (select name from wb.wizards where id = tower)) t) x
    where not exists (select 1 from wb.chronicle c where c.kind = 'help' and c.at > now() - interval '1 hour' and c.text = x.t);
  end if;
  return wb.tower_view(tower, w.id);
end $function$;

create or replace function public.wb_world(spell text)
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
               (select c.at, c.text from wb.chronicle c where c.at <= now() and not wb.tower_news(c.kind) order by c.at desc limit 40)
               union
               (select c.at, c.text from wb.chronicle c where c.at <= now() and c.kind = 'bigbad' order by c.at desc limit 1)) ch)
  );
end $function$;

