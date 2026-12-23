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
  perform wb.plan_casts(b, n);
  perform wb.count_casts(bid, n);
end $function$;
