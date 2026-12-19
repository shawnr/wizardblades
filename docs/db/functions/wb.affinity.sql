-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.affinity(school text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select case school when 'fire' then 'forge' when 'hedge' then 'garden' when 'seeing' then 'observatory'
                     when 'trickery' then 'mirrors' when 'weather' then 'rooftop' end
$function$;
