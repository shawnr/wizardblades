-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.fight_step(wid uuid)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare v wb.invasions; live_s double precision := (wb.cfg('econ')->>'attack_live_s')::float;
begin
  for v in select * from wb.invasions i where i.outcome is null and wid = any(i.targets)
             and now() >= i.arrives_at - make_interval(secs => live_s) and now() < i.arrives_at loop
    continue when (wb.attack_health(v, coalesce(wb.cached_odds('attack', v.id), wb.attack_odds(v)))->>'foe')::float > 0;
    -- look again with the band held still: a neighbour may have got here first, or the odds may be old
    select * into v from wb.invasions i where i.id = v.id and i.outcome is null for update;
    continue when v.id is null or (wb.attack_health(v, wb.attack_odds(v))->>'foe')::float > 0;
    update wb.invasions set arrives_at = now() where id = v.id;
    perform wb.resolve_invasion(v.id);
  end loop;
end $function$;
