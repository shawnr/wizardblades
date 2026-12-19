-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.allow(who text, act text, n integer, win interval)
 RETURNS boolean
 LANGUAGE plpgsql
AS $function$
begin
  if wb.hits(allow.who, act, win) >= n then return false; end if;
  perform wb.hit(allow.who, act, win);
  return true;
end $function$;
