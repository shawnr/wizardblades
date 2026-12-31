-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.can_call(t wb.towers)
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$
  select t.called_day is distinct from wb.pacific_day(now())
    and not exists (select 1 from wb.invasions v where v.outcome is null and t.wizard_id = any(v.targets)
                    and v.arrives_at <= now() + make_interval(secs => (wb.cfg('econ')->>'attack_live_s')::float))
    and not exists (select 1 from wb.bigbads b where b.outcome is null and b.arrives_at <= now() and (b.drill_by is null or b.drill_by = t.wizard_id))
$function$;
