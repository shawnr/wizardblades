-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.apprentice_life()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
declare s text := coalesce(new.name, '') || new.id::text; w uuid := new.wizard_id;
begin
  new.likes := coalesce(new.likes, array(select b.text from wb.life_bits b where b.kind = 'like'
    order by (select count(*) from wb.apprentices o, unnest(o.likes) l where o.wizard_id = w and l = b.text), wb.ahash((s || b.text)) limit 2));
  new.fear := coalesce(new.fear, wb.fresh_bit('fear', s, array(select fear from wb.apprentices where wizard_id = w)));
  new.goal := coalesce(new.goal, wb.fresh_bit('goal', s, array(select goal from wb.apprentices where wizard_id = w)));
  new.strength := coalesce(new.strength, wb.fresh_bit('strength', s, array(select strength from wb.apprentices where wizard_id = w)));
  new.weakness := coalesce(new.weakness, wb.fresh_bit('weakness', s, array(select weakness from wb.apprentices where wizard_id = w)));
  new.home := coalesce(new.home, wb.fresh_bit('from', s, array(select home from wb.apprentices where wizard_id = w)));
  new.before := coalesce(new.before, wb.fresh_bit('before', s, array(select before from wb.apprentices where wizard_id = w)));
  new.why := coalesce(new.why, wb.fresh_bit('why', s, array(select why from wb.apprentices where wizard_id = w)));
  return new;
end $function$;
