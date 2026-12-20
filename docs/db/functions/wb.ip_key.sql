-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.ip_key(ip text)
 RETURNS text
 LANGUAGE plpgsql
 IMMUTABLE
AS $function$
begin
  if position(':' in ip) > 0 then
    begin return host(network(set_masklen(ip::inet, 64))) || '/64'; exception when others then return ip; end;
  end if;
  return ip;
end $function$;
