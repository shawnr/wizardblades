-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.gear_fit(g jsonb, total double precision)
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select case
    when coalesce(total, 0) <= 0 then '{}'::jsonb
    when coalesce((select sum(v::float) from jsonb_each_text(coalesce(g, '{}')) x(k, v)), 0) <= 0 then jsonb_build_object('swordstaff', total)
    else (select jsonb_object_agg(x.k, x.v::float * total / s.n)
            from jsonb_each_text(g) x(k, v), (select sum(v::float) n from jsonb_each_text(g) y(k, v)) s
           where x.v::float > 0)
  end
$function$;
