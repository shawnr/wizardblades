-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.bb_fill(s text, t jsonb)
 RETURNS text
 LANGUAGE plpgsql
 IMMUTABLE
AS $function$
declare k text; val text;
begin
  for k, val in select key, value from jsonb_each_text(coalesce(t, '{}')) loop
    s := replace(replace(s, '{' || k || '}', val), '{~' || k || '}', lower(val));
  end loop;
  return regexp_replace(s, ' ?\{~?[a-z_]+\}', '', 'g');
end $function$;
