-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.fresh_bit(kind text, seed text, taken text[])
 RETURNS text
 LANGUAGE sql
 STABLE
AS $function$
  select b.text from wb.life_bits b where b.kind = fresh_bit.kind
  order by (select count(*) from unnest(taken) t where t = b.text), wb.ahash((seed || b.text)) limit 1
$function$;
