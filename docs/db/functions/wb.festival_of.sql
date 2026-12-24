-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.festival_of(d date)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$
  select f || jsonb_build_object('nth', n) from (select f, c - make_date(extract(year from c)::int, (f->>'month')::int, (f->>'day')::int) + 1 as n
    from (select wb.cal_of(d) c) x, jsonb_array_elements(coalesce(wb.cfg('clock')->'festivals', '[]')) f where c is not null) y
  where n between 1 and (f->>'days')::int limit 1
$function$;
