-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.say_one(arr jsonb, seed text, ctx jsonb)
 RETURNS text
 LANGUAGE sql
 STABLE
AS $function$
  select wb.fill(t, ctx) from jsonb_array_elements_text(coalesce(arr, '[]')) with ordinality x(t, i)
  where (t not like '%{friend}%' or ctx->>'friend' is not null) and (t not like '%{sweetheart}%' or ctx->>'sweetheart' is not null)
    and (t not like '%{other}%' or ctx->>'other' is not null)
  order by wb.ahash((seed || i)) limit 1
$function$;
