-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.bonus_rounds(extra double precision, bar double precision)
 RETURNS double precision
 LANGUAGE plpgsql
 STABLE
AS $function$
declare e jsonb := wb.cfg('econ')->'bonus'; crowd double precision := bar; i int;
begin
  for i in 1 .. (e->>'max')::int loop
    crowd := crowd * (e->>'grow')::float;
    if extra < crowd then return i - 1 + greatest(0, extra) / crowd; end if;
    extra := extra - crowd;
  end loop;
  return (e->>'max')::int;
end $function$;
