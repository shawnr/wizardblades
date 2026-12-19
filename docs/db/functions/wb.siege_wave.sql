-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.siege_wave(b wb.bigbads, at timestamp with time zone DEFAULT now())
 RETURNS integer
 LANGUAGE sql
 STABLE
AS $function$
  select case when b.id is null or at < b.arrives_at then 0
    else least((wb.cfg('econ')->>'siege_waves')::int + 1,
               floor(extract(epoch from at - b.arrives_at) / (60 * (wb.cfg('econ')->>'wave_minutes')::float))::int + 1) end
$function$;
