-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.rblock(m0 integer, m1 integer, idx integer, what text, doing text)
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select jsonb_build_object('from', m0, 'to', m1, 'idx', idx, 'what', what, 'doing', doing)
$function$;
