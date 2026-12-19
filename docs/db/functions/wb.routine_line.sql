-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.routine_line(r jsonb, s text)
 RETURNS text
 LANGUAGE sql
 STABLE
AS $function$
  with did as (select b->>'did' t, row_number() over (order by (b->>'from')::int) n
                 from jsonb_array_elements(r->'blocks') b where b->>'what' = 'free'),
       top as (select t, n, least(case when (r->>'off')::boolean then 3 else 2 end, (select count(*) from did)) c from did)
  select case when (r->>'off')::boolean
    then (array['My day off! I ', 'A whole day off. I ', 'No work today. I '])[1 + wb.pick(s || 'offl', 3)]
    else (array['After work I ', 'In the evening I ', 'Once work was done I '])[1 + wb.pick(s || 'eve', 3)] end
    || string_agg(t, case when n = c and c > 2 then ', and then ' else ', then ' end order by n) || '.'
  from top where n <= c
  having count(*) > 0
$function$;
