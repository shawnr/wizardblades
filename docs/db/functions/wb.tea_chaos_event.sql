-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.tea_chaos_event(wid uuid, ts timestamp with time zone)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare x wb.tea_chaos; f wb.floors; wname text; who bigint; tc jsonb := wb.cfg('econ')->'teacups';
begin
  select * into x from wb.tea_chaos c
    where (c.floor is null or exists (select 1 from wb.floors fl where fl.wizard_id = wid and fl.kind = c.floor))
    order by exists (select 1 from wb.tea_chaos_seen s where s.wizard_id = wid and s.key = c.key and s.at > ts - interval '14 days'),
             abs(hashtext(wid::text || ts::text || c.key)) limit 1;
  if x.key is null then return; end if;
  insert into wb.tea_chaos_seen (wizard_id, key, at) values (wid, x.key, ts);
  -- the mess lands on that floor, or any floor but the ground
  select * into f from wb.floors fl where fl.wizard_id = wid and fl.idx > 0 and (x.floor is null or fl.kind = x.floor)
    order by abs(hashtext(ts::text || fl.idx)) limit 1;
  if f.wizard_id is not null then
    perform wb.add_mess(wid, f.idx, 1, x.mark, ts);
  end if;
  select name into wname from wb.wizards where id = wid;
  insert into wb.chronicle (at, text, kind, wizard_id) values (ts, format('In this year the Tea ran low in the tower of %s, and %s.', wname, x.text), 'tower', wid);
  select a.id into who from wb.apprentices a where a.wizard_id = wid and a.away_since is null order by abs(hashtext(ts::text || a.id)) limit 1;
  if who is not null then
    insert into wb.tea_notes (apprentice_id, day, text) values (who, wb.pacific_day(ts), 'No Tea again. ' || x.diary);
  end if;
end $function$;
