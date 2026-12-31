-- callable by: anon
CREATE OR REPLACE FUNCTION public.wb_bench(spell text, early text, act text DEFAULT 'look'::text, minutes integer DEFAULT 0)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); e jsonb := wb.cfg('econ'); b wb.bigbads; t wb.towers; m int := least(180, greatest(0, coalesce(minutes, 0)));
        nwaves int := (wb.cfg('econ')->>'siege_waves')::int;
begin
  if w.id is null then return wb.denied(); end if;
  -- ten wrong keys an hour, per wizard and per address; a wrong key is remembered, so it
  -- answers with {error} instead of raising (raising would forget the attempt)
  if wb.hits(w.id::text, 'badbench', interval '1 hour') + wb.hits(wb.client(), 'badbench', interval '1 hour') >= 10 then
    return json_build_object('error', 'The bench is locked for an hour.');
  end if;
  if not wb.early_ok(early) then
    perform wb.hit(w.id::text, 'badbench', interval '1 hour'); perform wb.hit(wb.client(), 'badbench', interval '1 hour');
    return json_build_object('error', 'Only the founder may use the bench.');
  end if;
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
      update wb.bigbads set arrives_at = now() - make_interval(secs => wb.wave_start(wb.siege_wave(b) + 1)) where id = b.id;
    else
      update wb.bigbads set arrives_at = least(arrives_at, now()) - make_interval(secs => wb.wave_start(nwaves + 1) + 1) where id = b.id;
    end if;
  elsif act = 'calloff' then
    delete from wb.invasions where outcome is null and drill and w.id = any(targets);
    delete from wb.bigbads where outcome is null and drill_by = w.id;
  elsif act in ('works_on', 'works_off') then
    -- the public works show for everybody, or for nobody; turning them off keeps everything given so far
    insert into wb.config (key, value) values ('works_on', to_jsonb(act = 'works_on')) on conflict (key) do update set value = excluded.value;
    perform wb.works_tick();
  elsif act = 'works_finish' then
    -- fills the stage being built and opens it, so the vote closes now
    if not wb.works_on() then perform wb.fail('Open the public works first.'); end if;
    perform wb.works_tick();
    update wb.work_builds set got = need, filled_at = now(), opens_at = now() where opened_at is null;
    perform wb.works_tick();
  elsif act = 'restart' then
    perform wb.restart_tower(w.id);
  elsif act <> 'look' then
    perform wb.fail('The bench has no lever by that name.');
  end if;
  perform wb.invasion_tick();
  return wb.bench_view(w.id);
end $function$;
