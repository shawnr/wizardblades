-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.prank_ready(wid uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$
  select not exists (select 1 from wb.sent_items s join wb.shop_items i on i.key = s.item
                     where s.from_id = wid and i.kind = 'prank' and wb.pacific_day(s.at) = wb.pacific_day(now()))
$function$;
