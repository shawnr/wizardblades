-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.mess_fade(st jsonb)
 RETURNS double precision
 LANGUAGE sql
 STABLE
AS $function$
  select 3600 * (e->>'mess_fade_h')::float / (1 + (e->>'stat_k')::float * coalesce((st->>'mending')::float, 0)) from (select wb.cfg('econ') e) x
$function$;
