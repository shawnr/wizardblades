-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.dread(wid uuid, at timestamp with time zone DEFAULT now())
 RETURNS double precision
 LANGUAGE plpgsql
 STABLE
AS $function$
declare d jsonb := wb.cfg('econ')#>'{mood,dread}'; nf int; need double precision; band double precision := 0; bb double precision := 0;
        i record; b record; x double precision; h double precision;
begin
  if not wb.tea_active(wid, at) then return 0; end if;   -- nobody frets in a tower whose wizard is away
  nf := (select count(*) from wb.floors f where f.wizard_id = wid);
  need := greatest(1, (d->>'pledge_per_floor')::float * nf);
  for i in select v.id, v.warned_at, v.arrives_at from wb.invasions v where v.targets @> array[wid] and v.warned_at <= at
             and at < coalesce(v.resolved_at, v.arrives_at + interval '1 hour') loop
    x := (d->>'band')::float * least(1, greatest(0, extract(epoch from at - i.warned_at) / greatest(1, extract(epoch from i.arrives_at - i.warned_at))));
    x := x * (1 - (d->>'pledge_cut')::float * least(1, coalesce((select p.mana from wb.pledges p where p.invasion_id = i.id and p.wizard_id = wid), 0) / need));
    band := greatest(band, x);
  end loop;
  for b in select g.id, g.arrives_at from wb.bigbads g where g.forecast_at <= at
             and at >= g.arrives_at - make_interval(hours => (wb.cfg('econ')#>>'{mood,bigbad_h}')::int)
             and at < coalesce(g.resolved_at, g.arrives_at + interval '1 hour') and (not g.drill or g.drill_by = wid) loop
    h := extract(epoch from b.arrives_at - at) / 3600;   -- hours to go
    x := case when h <= 0 then (d->>'bigbad')::float
              when h <= (d->>'bigbad_mid_h')::float then (d->>'bigbad')::float - ((d->>'bigbad')::float - (d->>'bigbad_mid')::float) * h / (d->>'bigbad_mid_h')::float
              else (d->>'bigbad_mid')::float * greatest(0, (wb.cfg('econ')#>>'{mood,bigbad_h}')::float - h)
                   / ((wb.cfg('econ')#>>'{mood,bigbad_h}')::float - (d->>'bigbad_mid_h')::float) end;
    x := x * (1 - (d->>'pledge_cut')::float * least(1, coalesce((select p.mana from wb.bigbad_pledges p where p.bigbad_id = b.id and p.wizard_id = wid), 0) / need));
    bb := greatest(bb, x);
  end loop;
  return greatest(band, bb) + case when band > 0 and bb > 0 then (d->>'both')::float else 0 end;
end $function$;
