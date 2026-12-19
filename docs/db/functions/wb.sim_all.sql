-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.sim_all()
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare wid uuid;
begin
  for wid in select distinct wizard_id from wb.apprentices loop perform wb.sim_tower(wid); end loop;
end $function$;
