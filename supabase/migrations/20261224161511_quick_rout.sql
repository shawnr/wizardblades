-- A band at the gate that is already beaten doesn't stand about until the clock runs out: the next
-- time a wizard it is after looks in, the fight is settled there and then, as a Rout.
-- (Done as the tower is looked at, not as a strike lands, so a slow settling can never lose a strike.)
create or replace function wb.fight_step(wid uuid) returns void language plpgsql as $$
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
end $$;
revoke all on function wb.fight_step(uuid) from public;

create or replace function public.wb_tower(spell text, id uuid default null::uuid) returns json
  language plpgsql security definer set search_path to '' as $$
declare w wb.wizards := wb.who(spell); wid uuid;
begin
  if w.id is null then return wb.denied(); end if;
  perform wb.invasion_tick();
  perform wb.fight_step(w.id);   -- a beaten band runs at once
  perform wb.siege_mark(w.id);   -- looking in during the siege counts as being there
  wid := coalesce(wb_tower.id, w.id);
  if not exists (select 1 from wb.towers where wizard_id = wid) then perform wb.fail('There is no tower there yet. Only a very determined weed.'); end if;
  perform wb.settle(wid);
  return wb.tower_view(wid, w.id);
end $$;
