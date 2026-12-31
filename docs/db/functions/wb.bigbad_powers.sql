-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.bigbad_powers(wid uuid, kind text)
 RETURNS double precision[]
 LANGUAGE plpgsql
 STABLE
AS $function$
declare e jsonb := wb.cfg('econ'); bk wb.bigbad_kinds; t wb.towers; w wb.wizards; kinds text[]; named int; st jsonb; r jsonb; nf int; i int; match double precision := 0;
        others double precision; per_def double precision; guard double precision; plain_match double precision;
begin
  select * into bk from wb.bigbad_kinds where key = kind;
  select * into t from wb.towers where wizard_id = wid;
  if t.wizard_id is null then return array[0, 0]; end if;
  select * into w from wb.wizards where id = wid;
  select array_agg(f.kind order by idx) into kinds from wb.floors f where wizard_id = wid;
  kinds := coalesce(kinds, '{}'); nf := coalesce(array_length(kinds, 1), 0);
  select count(*) into named from wb.apprentices where wizard_id = wid;
  st := wb.tower_stats(wid);
  r := wb.rates(t, kinds, st, w.look->>'school', named);
  for i in 1..nf loop
    if kinds[i] = any(bk.floors) then match := match + (r->'staff'->>(i - 1))::float; end if;
  end loop;
  others := (st->>'might')::float + (st->>'wisdom')::float + (st->>'mending')::float + (st->>'mischief')::float - (st->>bk.stat)::float;
  -- the tower's Blades, sharpened by Might, Whetstones and the Bramble Hedge, just as against attacks
  guard := (e->>'bb_guard_base')::float + (e->>'bb_guard_per_floor')::float * nf
    + (e->>'bb_blade')::float * sqrt(greatest(0, t.blades)) * (1 + (e->>'stat_k')::float * (st->>'might')::float)
      * (1 + 0.1 * coalesce((t.levels->>'whetstones')::int, 0)) * (1 + wb.def_sum(wid, 'blade_pct'));
  per_def := 1 + (e->>'bb_per_defense')::float * wb.def_sum(wid, 'count');   -- every defense helps a little against the Big Bad
  -- plain: what the same tower would bring against an ordinary kind, with an average share of its floors a match and no one stat feared.
  -- The Big Bad is sized by this, so building for the forecast is a real advantage.
  select sum(x::float) * (select avg(array_length(floors, 1)) from wb.bigbad_kinds) / (select count(distinct fs.kind) from wb.floor_stats fs)
    into plain_match from jsonb_array_elements_text(r->'staff') x;
  return array[
    (guard + (e->>'bb_floor')::float * coalesce(plain_match, 0)) * (1 + wb.match_bonus(match)) * (1 + (e->>'bb_stat')::float * (st->>bk.stat)::float + (e->>'bb_stat_other')::float * others) * per_def,
    (guard + (e->>'bb_floor')::float * coalesce(plain_match, 0)) * (1 + wb.match_bonus(coalesce(plain_match, 0)))
      * (1 + ((e->>'bb_stat')::float + 3 * (e->>'bb_stat_other')::float) / 4 * (others + (st->>bk.stat)::float)) * per_def,
    wb.match_bonus(match)];   -- and what its matching floors are adding, for the forecast
end $function$;
