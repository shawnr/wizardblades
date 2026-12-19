-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.siege_mark(wid uuid)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare b wb.bigbads := wb.live_bigbad(wid);
begin
  if b.id is null or wid is null then return; end if;
  insert into wb.siege_seen (bigbad_id, wizard_id, wave) values (b.id, wid, wb.siege_wave(b)) on conflict do nothing;
end $function$;
