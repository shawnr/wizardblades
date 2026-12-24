-- callable by: anon
CREATE OR REPLACE FUNCTION public.wb_tower(spell text, id uuid DEFAULT NULL::uuid)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); wid uuid;
begin
  if w.id is null then return wb.denied(); end if;
  perform wb.invasion_tick();
  perform wb.fight_step(w.id);   -- a beaten band runs at once
  perform wb.siege_step(w.id, true);   -- waves turn on the second, and a Big Bad with no bars left goes down
  perform wb.siege_mark(w.id);   -- looking in during the siege counts as being there
  wid := coalesce(wb_tower.id, w.id);
  if not exists (select 1 from wb.towers where wizard_id = wid) then perform wb.fail('There is no tower there yet. Only a very determined weed.'); end if;
  perform wb.settle(wid);
  return wb.tower_view(wid, w.id);
end $function$;
