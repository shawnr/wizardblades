-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.cart_factor(r wb.carts)
 RETURNS integer
 LANGUAGE sql
 STABLE
AS $function$
  select case when r.parked > 0 then 1 when r.extras < (wb.cfg('works')->>'extras')::int then (2 ^ (r.extras + 1))::int end $function$;
