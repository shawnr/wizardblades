-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.tower_hearth()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  insert into wb.floors (wizard_id, idx, kind) values (new.wizard_id, 0, 'hearth');
  perform wb.settle(new.wizard_id);
  return null;
end $function$;
