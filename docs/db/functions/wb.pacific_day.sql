-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.pacific_day(at timestamp with time zone)
 RETURNS date
 LANGUAGE sql
 STABLE
AS $function$ select (at at time zone 'America/Los_Angeles')::date $function$;
