-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.recharge_s(wid uuid, sk wb.spell_kinds)
 RETURNS double precision
 LANGUAGE sql
 STABLE
AS $function$
  select wb.recharge_at(sk.recharge, wb.recharge_speed(wid))
$function$;
