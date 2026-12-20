-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.refresh_stats()
 RETURNS void
 LANGUAGE plpgsql
AS $function$
begin
  delete from wb.stat_cache c where not exists (select 1 from wb.towers t where t.wizard_id = c.wizard_id);
  insert into wb.stat_cache (wizard_id, st, at) select t.wizard_id, wb.tower_stats(t.wizard_id), now() from wb.towers t
    on conflict (wizard_id) do update set st = excluded.st, at = excluded.at;
end $function$;
