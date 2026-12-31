-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.drill_settled()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
declare big boolean := tg_table_name = 'bigbads';
        who uuid;
begin
  if big then who := new.drill_by; else who := new.targets[1]; end if;
  update wb.chronicle set text = '(A drill) ' || wb.log_line(text), kind = 'tower', wizard_id = who
    where at = new.arrives_at and kind = case when big then 'bigbad' else 'help' end and text not like '(A drill)%';
  return new;
end $function$;
