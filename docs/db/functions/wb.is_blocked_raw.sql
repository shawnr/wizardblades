-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.is_blocked_raw(t text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE
AS $function$
declare n text := wb.norm(t); tok text; run text := ''; prev text := ''; 
begin
  foreach tok in array regexp_split_to_array(trim(n), '\s+') loop
    if tok = '' then continue; end if;
    if exists (select 1 from wb.blocked where hash = wb.sha(tok)) then return true; end if;
    -- s l u r  spelled with spaces
    if length(tok) = 1 then run := run || tok; else run := ''; end if;
    if length(run) >= 3 and exists (select 1 from wb.blocked where hash = wb.sha(regexp_replace(run, '([a-z])\1+', '\1', 'g'))) then return true; end if;
    -- two halves split apart
    if prev <> '' and exists (select 1 from wb.blocked where hash = wb.sha(prev || tok)) then return true; end if;
    prev := tok;
  end loop;
  return false;
end $function$;
