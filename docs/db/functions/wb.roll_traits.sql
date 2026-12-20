-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.roll_traits(pools jsonb)
 RETURNS jsonb
 LANGUAGE sql
AS $function$
  select coalesce(jsonb_object_agg(k, p -> floor(random() * jsonb_array_length(p))::int), '{}')
  from jsonb_each(coalesce(pools, '{}')) as x(k, p) where jsonb_typeof(p) = 'array' and jsonb_array_length(p) > 0
$function$;
