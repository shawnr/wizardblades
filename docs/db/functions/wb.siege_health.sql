-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.siege_health(b wb.bigbads, o jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
AS $function$
declare e jsonb := wb.cfg('econ'); nwaves int := (e->>'siege_waves')::int; gone double precision; g double precision; r record; sc double precision; steady double precision;
        total double precision := coalesce(b.base_size, (o->>'size')::float * coalesce(b.luck, 1)); pw double precision := coalesce(b.base_power, (o->>'power')::float);
        fled double precision; dealt double precision; thrown double precision; stood double precision;
begin
  gone := extract(epoch from now() - b.arrives_at) / (60 * (e->>'wave_minutes')::float);   -- in waves
  if gone < 0 then return null; end if;
  select coalesce(sum((x->>'scared')::float), 0), coalesce(sum((x->>'power')::float), 0), coalesce(sum((x->>'size')::float), 0) into fled, dealt, thrown from jsonb_array_elements(b.waves) x;
  stood := dealt;
  for i in b.done + 1 .. least(nwaves, floor(gone)::int + 1) loop
    g := least(1, gone - (i - 1));
    select coalesce(sum(x.power) filter (where x.slot = 1), 0) as planned, coalesce(sum(x.power) filter (where x.slot >= 2), 0) as taps, coalesce(sum(x.scare), 0) as scare,
        count(*) filter (where x.slot = 1) as crowd into r from wb.siege_casts x where x.bigbad_id = b.id and x.wave = i;
    sc := least((e->>'siege_scare_max')::float, r.scare / greatest(1, r.crowd / coalesce((e->>'scare_crowd')::float, 1e9)));
    steady := pw / nwaves + r.planned + case when i = b.done + 1 then b.carry else 0 end;
    fled := fled + total / nwaves * sc;
    dealt := dealt + g * steady + r.taps;
    thrown := thrown + g * total / nwaves * (1 - sc);
    stood := stood + g * (steady + r.taps);
  end loop;
  return wb.battle_health(total, fled, dealt, thrown, stood, gone / nwaves);
end $function$;
