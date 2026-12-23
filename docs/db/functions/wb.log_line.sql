-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.log_line(t text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select case when t ~ '^In this year (a|the) ' then upper(substr(t, 14, 1)) || substr(t, 15)
              when t like 'In this year %' then substr(t, 14)   -- a name: keep it as its owner spells it
              else t end $function$;
