-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.siege_wave(b wb.bigbads, at timestamp with time zone DEFAULT now())
 RETURNS integer
 LANGUAGE sql
 STABLE
AS $function$
  select case when b.id is null or at < b.arrives_at then 0 else
    (select 1 + count(*)::int from generate_series(2, (wb.cfg('econ')->>'siege_waves')::int + 1) n where at >= b.arrives_at + make_interval(secs => wb.wave_start(n))) end
$function$;
