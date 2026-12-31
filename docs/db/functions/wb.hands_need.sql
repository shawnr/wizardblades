-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.hands_need(b wb.bigbads)
 RETURNS integer[]
 LANGUAGE sql
 STABLE
AS $function$
  select case when cardinality(b.hands) > 0 then b.hands else
    (select array_agg(least((h->'max'->>(i - 1))::int, round((h->'share'->>(i - 1))::numeric * n.n)::int) order by i)
     from (select wb.cfg('econ')->'hands' as h) c, generate_series(1, jsonb_array_length(h->'share')) i,
       (select count(*) as n from wb.towers t join wb.wizards w on w.id = t.wizard_id
        where wb.active_at(w, least(now(), b.arrives_at)) and (b.drill_by is null or t.wizard_id = b.drill_by)) n) end
$function$;
