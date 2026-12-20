-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.sim_all()
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare wid uuid; aid bigint;
begin
  for wid in select distinct wizard_id from wb.apprentices loop
    begin
      perform wb.sim_tower(wid);
      for aid in select id from wb.apprentices where wizard_id = wid order by id loop perform wb.write_diary(aid); end loop;
    exception when others then
      raise warning 'sim_all: tower % skipped: %', wid, sqlerrm;
    end;
  end loop;
end $function$;
