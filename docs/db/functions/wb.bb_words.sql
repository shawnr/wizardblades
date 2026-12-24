-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.bb_words(b wb.bigbads)
 RETURNS wb.bigbad_variants
 LANGUAGE sql
 STABLE
AS $function$
  select v.key, v.kind, wb.bb_fill(v.name, b.traits), wb.bb_fill(v.rout, b.traits), wb.bb_fill(v.standoff, b.traits),
         wb.bb_fill(v.mess, b.traits), v.mark, v.giant, v.traits, v.band, v.seasons
  from wb.bigbad_variants v where v.key = b.variant
$function$;
