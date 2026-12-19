-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.block_word(w text)
 RETURNS void
 LANGUAGE sql
AS $function$
  insert into wb.blocked (hash) values (wb.sha(trim(wb.norm(w)))) on conflict do nothing
$function$;
