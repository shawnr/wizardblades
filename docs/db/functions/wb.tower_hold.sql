-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.tower_hold(v wb.invasions, tid uuid)
 RETURNS double precision
 LANGUAGE plpgsql
 STABLE
AS $function$
begin
  v.id := -1; v.ward := 0; v.targets := array[tid];
  return (wb.attack_odds(v)->>'ratio')::float;
end $function$;
