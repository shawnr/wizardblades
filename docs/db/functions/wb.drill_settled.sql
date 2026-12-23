-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.drill_settled()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
declare e jsonb := wb.cfg('econ'); f double precision := coalesce((e->'threat_after'->>new.outcome)::float, 1);
        big boolean := tg_table_name = 'bigbads';
        k text := case when tg_table_name = 'bigbads' then 'bb_threat' else 'threat' end;
        who uuid;
begin
  if big then who := new.drill_by; else who := new.targets[1]; end if;
  if f > 0 then
    update wb.config set value = to_jsonb(least(10, greatest(0.3, (value #>> '{}')::float / f))) where key = k;
  end if;
  update wb.chronicle set text = '(A drill) ' || wb.log_line(text), kind = 'tower', wizard_id = who
    where at = new.arrives_at and kind = case when big then 'bigbad' else 'help' end and text not like '(A drill)%';
  return new;
end $function$;
