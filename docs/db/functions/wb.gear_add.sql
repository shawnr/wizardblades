-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.gear_add(g jsonb, shares jsonb, amt double precision)
 RETURNS jsonb
 LANGUAGE plpgsql
 IMMUTABLE
AS $function$
declare k text; v double precision; out_ jsonb := coalesce(g, '{}');
begin
  if coalesce(amt, 0) = 0 then return out_; end if;
  if shares is null or shares = '{}'::jsonb then shares := '{"swordstaff": 1}'; end if;
  for k, v in select x.k, x.v::float from jsonb_each_text(shares) x(k, v) loop
    out_ := out_ || jsonb_build_object(k, greatest(0, coalesce((out_->>k)::float, 0) + amt * v));
  end loop;
  return out_;
end $function$;
