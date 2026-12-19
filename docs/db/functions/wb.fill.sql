-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.fill(t text, ctx jsonb, cap boolean DEFAULT true)
 RETURNS text
 LANGUAGE plpgsql
 IMMUTABLE
AS $function$
declare k text; v text;
begin
  if t is null then return null; end if;
  for k, v in select * from jsonb_each_text(ctx) loop t := replace(t, '{' || k || '}', coalesce(v, '')); end loop;
  return case when cap then upper(left(t, 1)) || substr(t, 2) else t end;
end $function$;
