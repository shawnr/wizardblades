-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.routine_now(r jsonb, at timestamp with time zone DEFAULT now())
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$
  select b from jsonb_array_elements(r->'blocks') b
   where (b->>'to')::int > (extract(hour from at at time zone 'America/Los_Angeles') * 60 + extract(minute from at at time zone 'America/Los_Angeles'))::int
   order by (b->>'from')::int limit 1
$function$;
