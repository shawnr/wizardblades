-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.siege_turn(b wb.bigbads)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare nwaves int := (wb.cfg('econ')->>'siege_waves')::int; wv int := wb.siege_wave(b); i int;
begin
  for i in b.done + 1 .. least(nwaves, wv - 1) loop perform wb.resolve_wave(b.id, i); end loop;
  if wv <= nwaves then perform wb.open_wave(b.id, wv); else perform wb.resolve_bigbad(b.id); end if;
exception when others then raise warning 'Big Bad % not settled: %', b.id, sqlerrm;
end $function$;
