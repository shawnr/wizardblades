-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.tower_news(k text)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
AS $function$ select k in ('place', 'tower', 'apprentice', 'heart') $function$;
