-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.schedule_attack()
 RETURNS wb.invasions
 LANGUAGE plpgsql
AS $function$
declare e jsonb := wb.cfg('econ'); v wb.invasions; c record; tg uuid[]; arrive timestamptz; busy uuid[]; extra int;
begin
  select coalesce(array_agg(u), '{}') into busy from wb.invasions i, unnest(i.targets) u where i.outcome is null;
  select * into c from wb.active_towers(now()) a where not (a.wizard_id = any(busy)) order by random() limit 1;
  if c.wizard_id is null then return null; end if;
  extra := floor(random() * (e->>'band_max_towers')::int)::int;
  select array[c.wizard_id] || coalesce(array_agg(n.wizard_id), '{}') into tg from (
    select a.wizard_id from wb.active_towers(now()) a
    where a.wizard_id <> c.wizard_id and not (a.wizard_id = any(busy))
      and sqrt(power(a.x - c.x, 2) + power(a.y - c.y, 2)) <= (e->>'band_reach')::float
    order by power(a.x - c.x, 2) + power(a.y - c.y, 2) limit extra) n;
  arrive := now() + make_interval(mins => (e->>'attack_min_minutes')::int + floor(random() * ((e->>'attack_max_minutes')::int - (e->>'attack_min_minutes')::int + 1))::int);
  insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y)
  values ((select key from wb.foes order by random() limit 1), arrive - make_interval(mins => (e->>'attack_warn_minutes')::int), arrive, tg, c.x, c.y)
  returning * into v;
  return v;
end $function$;
