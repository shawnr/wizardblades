-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.client()
 RETURNS text
 LANGUAGE plpgsql
 STABLE
AS $function$
declare h json; xff text[];
begin
  begin h := current_setting('request.headers', true)::json; exception when others then h := null; end;
  if h->>'cf-connecting-ip' is not null then return wb.ip_key(h->>'cf-connecting-ip'); end if;
  xff := regexp_split_to_array(coalesce(h->>'x-forwarded-for', ''), '\s*,\s*');
  -- an IPv6 caller can pick any address in their /64, so count the /64
  return wb.ip_key(coalesce(nullif(xff[array_length(xff, 1)], ''), 'local'));
end $function$;
