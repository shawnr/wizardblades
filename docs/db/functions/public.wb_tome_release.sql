-- callable by: service_role
CREATE OR REPLACE FUNCTION public.wb_tome_release(tower uuid, year integer, month integer)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  delete from wb.tome_claims x where x.wizard_id = tower and x.year = wb_tome_release.year and x.month = wb_tome_release.month
$function$;
