-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.add_mess(wid uuid, fidx integer, n integer, mk text, ts timestamp with time zone DEFAULT now())
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare fade double precision; cut double precision;
begin
  if n is null or n <= 0 or fidx is null or fidx <= 0 then return; end if;
  fade := wb.mess_fade(wb.tower_stats(wid));
  cut := least(0.8, wb.def_sum(wid, 'mess_cut'));
  update wb.floors f set mess = mk,
    mess_until = least(ts + make_interval(secs => 3 * fade), greatest(coalesce(f.mess_until, ts), ts) + make_interval(secs => n * fade * (1 - cut)))
  where f.wizard_id = wid and f.idx = fidx;
end $function$;
