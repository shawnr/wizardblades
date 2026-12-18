-- Apprentices who arrived before backgrounds existed get one now: where they grew
-- up, what they did before, and why they came. Picked one at a time so tower-mates
-- differ where they can. Their likes, fear, dream, strength and weakness stay.
do $$
declare a wb.apprentices; s text;
begin
  for a in select * from wb.apprentices where home is null order by id loop
    s := coalesce(a.name, '') || a.id::text;
    update wb.apprentices set
      home = wb.fresh_bit('from', s, array(select x.home from wb.apprentices x where x.wizard_id = a.wizard_id)),
      before = wb.fresh_bit('before', s, array(select x.before from wb.apprentices x where x.wizard_id = a.wizard_id)),
      why = wb.fresh_bit('why', s, array(select x.why from wb.apprentices x where x.wizard_id = a.wizard_id))
    where id = a.id;
  end loop;
end $$;
