-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.count_casts(bid bigint, n integer, who uuid DEFAULT NULL::uuid, at_slot integer DEFAULT NULL::integer)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare c wb.siege_casts; sk wb.spell_kinds; ek wb.spell_kinds; mood wb.moods; online int; dbl boolean := wb.wave_doubled(bid, n); r jsonb;
begin
  select md.* into mood from wb.bigbads b join wb.moods md on md.key = b.moods[n] where b.id = bid;
  select count(*) into online from wb.siege_seen z where z.bigbad_id = bid and z.wave = n;
  for c in select * from wb.siege_casts x where x.bigbad_id = bid and x.wave = n and (who is null or x.wizard_id = who) and (at_slot is null or x.slot = at_slot) loop
    select * into sk from wb.spell_kinds where key = c.spell;
    ek := wb.cast_as(c, sk);
    r := wb.cast_worth(c, sk, ek, mood, online, dbl);
    update wb.siege_casts x set power = (r->>'power')::float, scare = (r->>'scare')::float, as_spell = case when ek.key <> sk.key then ek.key end
      where x.bigbad_id = bid and x.wave = n and x.wizard_id = c.wizard_id and x.slot = c.slot;
  end loop;
end $function$;
