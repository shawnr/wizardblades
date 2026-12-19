-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.fail(msg text)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
begin raise exception '%', msg using errcode = 'P0001'; end $function$;
