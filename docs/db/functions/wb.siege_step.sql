-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.siege_step(wid uuid, may_end boolean)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare b wb.bigbads; nwaves int := (wb.cfg('econ')->>'siege_waves')::int; wv int;
begin
  select * into b from wb.bigbads x where x.outcome is null and x.arrives_at <= now() and (x.drill_by is null or x.drill_by = wid) order by x.arrives_at limit 1;
  if b.id is null then return; end if;
  wv := wb.siege_wave(b);
  if wv > nwaves and not may_end then return; end if;
  if wv > nwaves or b.opened < wv or b.done < wv - 1 then
    if not pg_try_advisory_xact_lock(4242) then return; end if;   -- somebody else is turning it
    perform wb.siege_turn(b);
  elsif may_end and wv = nwaves and (wb.siege_health(b, null)->>'foe')::float <= 0 and pg_try_advisory_xact_lock(4242) then
    begin perform wb.resolve_bigbad(b.id); exception when others then raise warning 'Big Bad % not settled: %', b.id, sqlerrm; end;
  end if;
end $function$;
