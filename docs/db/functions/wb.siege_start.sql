-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.siege_start(bid bigint)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare b wb.bigbads; r record; o jsonb;
begin
  select * into b from wb.bigbads where id = bid for no key update;
  if b.base_size is not null then return; end if;
  -- only the towers taking part (a drill: only the founder's), so the tick doesn't stall on towers nobody is using
  for r in select t.wizard_id, t.settled_at from wb.towers t join wb.wizards w on w.id = t.wizard_id
           where wb.active_at(w, b.arrives_at) and (b.drill_by is null or t.wizard_id = b.drill_by) loop
    perform wb.settle(r.wizard_id, greatest(b.arrives_at, r.settled_at));
  end loop;
  o := wb.bigbad_odds(b, b.arrives_at);
  update wb.bigbads set base_size = (o->>'size')::float * coalesce(luck, 1), base_power = (o->>'power')::float where id = bid;
end $function$;
