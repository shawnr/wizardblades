-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.bigbad_traits()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  if tg_op = 'INSERT' and new.traits <> '{}' then return new; end if;
  new.traits := wb.roll_traits((select v.traits from wb.bigbad_variants v where v.key = new.variant));
  return new;
end $function$;
