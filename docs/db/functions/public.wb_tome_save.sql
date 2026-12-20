-- callable by: service_role
CREATE OR REPLACE FUNCTION public.wb_tome_save(tower uuid, year integer, month integer, title text, prose text, model text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
#variable_conflict use_column
begin
  insert into wb.tome_chapters (wizard_id, year, month, title, prose, model)
  values (tower, wb_tome_save.year, wb_tome_save.month, left(title, 200), left(prose, 40000), model)
  on conflict (wizard_id, year, month) do nothing;
  delete from wb.tome_claims x where x.wizard_id = tower and x.year = wb_tome_save.year and x.month = wb_tome_save.month;
  return (select json_build_object('title', c.title, 'prose', c.prose) from wb.tome_chapters c
          where c.wizard_id = tower and c.year = wb_tome_save.year and c.month = wb_tome_save.month);
end $function$;
