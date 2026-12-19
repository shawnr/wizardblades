-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.limit_slot(win interval, at timestamp with time zone DEFAULT now())
 RETURNS timestamp with time zone
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select to_timestamp(floor(extract(epoch from at) / greatest(1, floor(extract(epoch from win) / 6)))
                      * greatest(1, floor(extract(epoch from win) / 6)))
$function$;
