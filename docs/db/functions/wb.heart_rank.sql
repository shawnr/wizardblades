-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.heart_rank(k text)
 RETURNS integer
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select case k when 'h_together' then 5 when 'h_fade' then 5 when 'h_promise' then 5 when 'h_part' then 5 when 'h_court' then 4 when 'h_crush' then 3
                when 'h_best' then 2 when 'h_mentor_start' then 2 when 'h_mentor_done' then 2 when 'h_anniv' then 2 else 1 end
$function$;
