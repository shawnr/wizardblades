-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.chem(x bigint, y bigint)
 RETURNS integer
 LANGUAGE sql
 STABLE
AS $function$
  select wb.pick(least(x, y) || ':' || greatest(x, y) || 'spark', 3)
       + case when wb.pick(x::text || 'owl', 3) = wb.pick(y::text || 'owl', 3) then 1 else 0 end
       + case when exists (select 1 from wb.apprentices p, wb.apprentices q where p.id = x and q.id = y and p.likes && q.likes) then 1 else 0 end
$function$;
