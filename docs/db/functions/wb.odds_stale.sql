-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.odds_stale()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  delete from wb.odds_cache where kind = tg_argv[0] and id = new.id;
  return new;
end $function$;
