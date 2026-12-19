-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.clock_tick()
 RETURNS void
 LANGUAGE plpgsql
AS $function$
begin
  update wb.config set value = to_jsonb(now()) where key = 'clock_at';
  perform wb.invasion_tick(true);
  perform wb.refresh_odds();
end $function$;
