-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.open_wave(bid bigint, n integer)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare b wb.bigbads;
begin
  select * into b from wb.bigbads where id = bid for no key update;
  if b.opened >= n or b.done >= n then return; end if;
  update wb.bigbads set opened = n where id = bid;
  perform wb.siege_start(bid);
  perform wb.set_bars(bid, n);
  perform wb.plan_casts(b, n);
  perform wb.count_casts(bid, n);
  -- the Big Bad itself: the lookouts say so in the siege chat
  if n = (wb.cfg('econ')->>'herald_waves')::int + 1 and not b.drill then
    insert into wb.siege_chat (bigbad_id, name, text) select bid, 'The lookouts', format(k.arrival, v.name) from wb.bb_words(b) v join wb.bigbad_kinds k on k.key = v.kind;
  end if;
end $function$;
