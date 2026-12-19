-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.pastime(s text, slot integer, cand jsonb, fl jsonb, work integer, prev integer, seen text[])
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$
  select coalesce(
    (select c from jsonb_array_elements(cand) c where (c->>'idx')::int <> prev
      order by (c->>'key') = any(seen), ((c->>'idx')::int = work), wb.ahash(s || 'fun' || slot || (c->>'key')) limit 1),
    jsonb_build_object('idx', (fl->(wb.pick(s || 'roam' || slot, jsonb_array_length(fl)))->>'idx')::int,
                       'doing', 'wandering up and down the stairs', 'did', 'wandered up and down the stairs', 'key', 'roam'))
$function$;
