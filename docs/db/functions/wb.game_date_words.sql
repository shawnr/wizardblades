-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.game_date_words(at timestamp with time zone)
 RETURNS text
 LANGUAGE sql
 STABLE
AS $function$
  select to_char(d, 'FMDDth "of" FMMonth') || ', Year ' || extract(year from d)::int
  from (select wb.game_date(wb.game_day_n(wb.game_day(at))) d) x where d is not null
$function$;
