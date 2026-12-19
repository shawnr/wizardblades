-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.new_spell()
 RETURNS text
 LANGUAGE sql
AS $function$
  select string_agg(word, ' ') from (select word from wb.spell_words order by random() limit 4) s
$function$;
