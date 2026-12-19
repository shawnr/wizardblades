-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.tower_born()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  new.mana := (wb.cfg('econ')->>'start_mana')::float;
  return new;
end $function$;
