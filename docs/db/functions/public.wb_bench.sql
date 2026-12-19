-- callable by: anon
CREATE OR REPLACE FUNCTION public.wb_bench(spell text, early text, act text DEFAULT 'look'::text, minutes integer DEFAULT 0)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); e jsonb := wb.cfg('econ'); b wb.bigbads; t wb.towers; m int := least(180, greatest(0, coalesce(minutes, 0)));
        nwaves int := (wb.cfg('econ')->>'siege_waves')::int; wm double precision := (wb.cfg('econ')->>'wave_minutes')::float;
begin
  if w.id is null then return wb.denied(); end if;
  -- ten wrong keys an hour, per wizard and per address; a wrong key is remembered, so it
  -- answers with {error} instead of raising (raising would forget the attempt)
  if (select count(*) from wb.actions a where a.action = 'badbench' and a.at > now() - interval '1 hour' and a.who in (w.id::text, wb.client())) >= 10 then
    return json_build_object('error', 'The bench is locked for an hour.');
  end if;
  if not wb.early_ok(early) then
    insert into wb.actions (who, action) values (w.id::text, 'badbench'), (wb.client(), 'badbench');
    return json_build_object('error', 'Only the founder may use the bench.');
  end if;
  if not wb.towers_open() and act <> 'look' then perform wb.fail('The towers have not risen yet.'); end if;
  select * into t from wb.towers where wizard_id = w.id;
  if t.wizard_id is null and act <> 'look' then perform wb.fail('Choose where your tower will stand first.'); end if;

  if act = 'attack' then
    insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y, drill)
      values ((select key from wb.foes order by random() limit 1), now(), now() + make_interval(mins => m), array[w.id], t.x, t.y, true);
  elsif act = 'attacks_now' then
    update wb.invasions set arrives_at = now(), warned_at = least(warned_at, now())
      where outcome is null and drill and w.id = any(targets) and arrives_at > now();
  elsif act = 'bigbad' then
    if exists (select 1 from wb.bigbads x where x.outcome is null and x.drill_by = w.id) then perform wb.fail('A drill Big Bad is already on its way. Call it off or finish it first.'); end if;
    insert into wb.bigbads (variant, arrives_at, drill, drill_by)
      values ((select key from wb.bigbad_variants order by random() limit 1), now() + make_interval(mins => m), true, w.id);
  elsif act in ('wave', 'finish') then
    select * into b from wb.bigbads x where x.outcome is null and x.drill_by = w.id order by x.arrives_at limit 1;
    if b.id is null then perform wb.fail('No drill Big Bad to hurry along. Start one first.'); end if;
    if act = 'wave' and b.arrives_at > now() then
      -- not here yet: it arrives now, wave 1 begins
      update wb.bigbads set arrives_at = now() where id = b.id;
    elsif act = 'wave' then
      -- the wave that's on ends now, and the next one starts
      update wb.bigbads set arrives_at = now() - make_interval(secs => 60 * wm * wb.siege_wave(b)) where id = b.id;
    else
      update wb.bigbads set arrives_at = least(arrives_at, now()) - make_interval(secs => 60 * wm * nwaves + 1) where id = b.id;
    end if;
  elsif act = 'calloff' then
    delete from wb.invasions where outcome is null and drill and w.id = any(targets);
    delete from wb.bigbads where outcome is null and drill_by = w.id;
  elsif act = 'restart' then
    perform wb.restart_tower(w.id);
  elsif act <> 'look' then
    perform wb.fail('The bench has no lever by that name.');
  end if;
  perform wb.invasion_tick();
  return wb.bench_view(w.id);
end $function$;
