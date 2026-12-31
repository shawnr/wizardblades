-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.call_in(t wb.towers)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare e jsonb := wb.cfg('econ'); v wb.invasions; gate timestamptz := now() + make_interval(secs => (wb.cfg('econ')->>'attack_live_s')::float);
begin
  -- one at a time: a double tap must not bring two
  perform 1 from wb.towers x where x.wizard_id = t.wizard_id for update;
  if not wb.can_call((select mine from wb.towers mine where mine.wizard_id = t.wizard_id)) then
    perform wb.fail('You have called one in today, or there is one at the gate already. That is plenty.'); end if;
  update wb.towers set called_day = wb.pacific_day(now()) where wizard_id = t.wizard_id;
  select i.* into v from wb.invasions i join wb.wizards me on me.id = t.wizard_id
    where i.outcome is null and not i.drill and t.wizard_id = any(i.targets) and wb.sees_attack(t.wizard_id, i)
      and not exists (select 1 from wb.wizards o where o.id = any(i.targets) and o.id <> t.wizard_id
                      and o.last_seen > now() - make_interval(mins => (e#>>'{call_in,away_minutes}')::int))
    order by i.arrives_at limit 1 for update of i;
  if v.id is not null then update wb.invasions set arrives_at = gate, warned_at = least(warned_at, now()) where id = v.id;
  else insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y)
    values ((select f.key from wb.foes f order by random() limit 1), now(), gate, array[t.wizard_id], t.x, t.y);
  end if;
end $function$;
