-- callable by: anon
CREATE OR REPLACE FUNCTION public.wb_gate(early text DEFAULT NULL::text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare ok boolean := false;
begin
  -- guessing keys is slow: a key is only checked 60 times an hour per address
  if coalesce(early, '') <> '' and wb.allow(wb.client(), 'early', 60, interval '1 hour') then ok := wb.early_ok(early); end if;
  return json_build_object('now', now(), 'opens_at', wb.cfg('doors_open_at'),
    'open', now() >= coalesce((wb.cfg('doors_open_at') #>> '{}')::timestamptz, '-infinity'::timestamptz), 'early', ok);
end $function$;
