-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.siege_health(b wb.bigbads, o jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
AS $function$
declare e jsonb := wb.cfg('econ'); nwaves int := (e->>'siege_waves')::int; hw int := (e->>'herald_waves')::int; whole double precision := wb.wave_start(nwaves + 1);
        secs double precision := extract(epoch from now() - b.arrives_at); g double precision; r record; x jsonb; i int;
        bar double precision; sc double precision; size double precision; steady double precision; did double precision; extra double precision; behind double precision;
        fled double precision := 0; total double precision := 0; dealt double precision := 0; thrown double precision := 0; stood double precision := 0;
        foe double precision := 1; tower double precision := 1; crowd int := 0;
begin
  if secs < 0 then return null; end if;
  for x in select * from jsonb_array_elements(b.waves) loop
    size := (x->>'size')::float; did := (x->>'power')::float; bar := coalesce((x->>'bar')::float, size + (x->>'scared')::float);
    fled := fled + bar - size; total := total + bar; dealt := dealt + did; thrown := thrown + size; stood := stood + least(size, did);
    if did < size then
      tower := tower - case when (x->>'wave')::int > hw then 0.5 else 0.1 * (1 - did / greatest(1, size)) end;
      foe := (size - did) / greatest(1, bar);
    end if;
  end loop;
  if b.outcome is null then
    for i in b.done + 1 .. least(nwaves, wb.siege_wave(b)) loop
      g := least(1, (secs - wb.wave_start(i)) / wb.wave_len(i));
      select coalesce(sum(c.power) filter (where c.slot = 1), 0) as planned, coalesce(sum(c.power) filter (where c.slot >= 2), 0) as taps, coalesce(sum(c.scare), 0) as scare,
          count(*) filter (where c.slot = 1) as crowd into r from wb.siege_casts c where c.bigbad_id = b.id and c.wave = i;
      sc := least((e->>'siege_scare_max')::float, r.scare / greatest(1, r.crowd / coalesce((e->>'scare_crowd')::float, 1e9)));
      -- a bar not set yet (nobody has turned this wave over): the towers' own share will do for a moment
      bar := coalesce(b.bars[i], greatest(1, (e->'bar_k'->>(i - 1))::float * coalesce(b.base_size, (o->>'size')::float) * wb.wave_len(i) / whole));
      size := bar * (1 - sc);
      steady := coalesce(b.base_power, (o->>'power')::float) * wb.wave_len(i) / whole + r.planned + wb.siege_echo(b.id, i) + case when i = b.done + 1 then b.carry else 0 end;
      did := g * steady + r.taps;
      fled := fled + bar - size; total := total + bar; dealt := dealt + did; thrown := thrown + g * size; stood := stood + least(g * size, did);
      foe := greatest(case when wb.hands_short(b, i) > 0 then (e#>>'{hands,sliver}')::float * size / bar else 0 end, (size - did) / bar); crowd := 0;
      if foe <= 0 and i < nwaves then
        extra := wb.bonus_rounds(did - size, bar);
        crowd := least((e#>>'{bonus,max}')::int, floor(extra)::int + 1); foe := case when extra >= (e#>>'{bonus,max}')::int then 0 else 1 - (extra - floor(extra)) end;
      end if;
      behind := greatest(0, g * size - did) / size;
      tower := tower - case when i > hw then 0.5 else 0.1 end * behind;
    end loop;
  end if;
  if b.outcome = 'rout' then foe := 0; elsif b.outcome is not null then foe := greatest(0.01, foe); end if;
  return jsonb_build_object('foe', round(foe::numeric, 3), 'tower', round((case when b.outcome = 'shenanigans' then 0 else greatest(0.01, tower) end)::numeric, 3),
    'fled', round(least(1, fled / greatest(1, total))::numeric, 3),
    'dealt', round(dealt::numeric, 1), 'thrown', round(thrown::numeric, 1), 'held', round(least(thrown, stood)::numeric, 1), 'bonus', crowd);
end $function$;
