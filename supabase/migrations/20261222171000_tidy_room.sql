-- Tidy a whole room in one go (Shawn, Dec 22): the button in a messy room says what the whole room
-- costs (tidy_mana a level), and the minions mop it all at once. `levels` defaults to 1, so a call
-- without it still takes the mess down a single level.
drop function public.wb_tidy(text, uuid, integer);
CREATE OR REPLACE FUNCTION public.wb_tidy(spell text, tower uuid, idx integer, levels integer DEFAULT 1)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); e jsonb := wb.cfg('econ'); mine wb.towers; there wb.towers; fl wb.floors; d double precision; fade double precision;
  lv int; n int; cost double precision;
begin
  if w.id is null then return wb.denied(); end if;
  mine := wb.settle(w.id);
  if mine.wizard_id is null then perform wb.fail('Choose where your tower will stand first.'); end if;
  select * into there from wb.towers where wizard_id = tower;
  select * into fl from wb.floors f where f.wizard_id = tower and f.idx = wb_tidy.idx for update;
  fade := wb.mess_fade(wb.tower_stats(tower));
  lv := case when fl.wizard_id is null then 0 else wb.mess_level(fl.mess_until, now(), fade) end;
  if lv = 0 then perform wb.fail('That floor is as tidy as it gets.'); end if;
  d := sqrt(power(there.x - mine.x, 2) + power(there.y - mine.y, 2));
  if d > wb.reach(w.id) then perform wb.fail('That tower is out of your reach. Mending reaches farther.'); end if;
  -- never more levels than the mess has, and at least one
  n := least(lv, greatest(1, coalesce(levels, 1)));
  cost := (e->>'tidy_mana')::float * n;
  if mine.mana < cost then perform wb.fail(format('Tidying up takes %s Mana.', cost)); end if;
  update wb.towers set mana = mana - cost where wizard_id = w.id;
  -- each level mopped takes the mess down one level
  update wb.floors set mess = case when mess_until - make_interval(secs => fade * n) > now() then mess end,
    mess_until = case when mess_until - make_interval(secs => fade * n) > now() then mess_until - make_interval(secs => fade * n) end
  where wizard_id = tower and floors.idx = wb_tidy.idx;
  if tower <> w.id then
    insert into wb.chronicle (text, kind)
    select x.t, 'help' from (select format('In this year %s came over to help %s tidy up, and brought a mop.', w.name, (select name from wb.wizards where id = tower)) t) x
    where not exists (select 1 from wb.chronicle c where c.kind = 'help' and c.at > now() - interval '1 hour' and c.text = x.t);
  end if;
  return wb.tower_view(tower, w.id);
end $function$;
revoke all on function public.wb_tidy(text, uuid, integer, integer) from public, anon, authenticated;
grant execute on function public.wb_tidy(text, uuid, integer, integer) to anon;
