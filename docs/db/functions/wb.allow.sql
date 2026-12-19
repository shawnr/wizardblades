-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.allow(who text, act text, n integer, win interval)
 RETURNS boolean
 LANGUAGE plpgsql
AS $function$
begin
  if (select count(*) from wb.actions a where a.action = act and a.who = allow.who and a.at > now() - win) >= n then
    return false;
  end if;
  insert into wb.actions (who, action) values (allow.who, act);
  if random() < 0.02 then delete from wb.actions where at < now() - interval '2 days'; end if;   -- now and then is enough
  return true;
end $function$;
