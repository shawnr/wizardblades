-- The founder's bench (Shawn, Dec 18 2026): a debug menu for testing attacks and the
-- Big Bad without waiting for the calendar. Only a wizard whose device holds the
-- founder's key (wb.config early_hash, see 20261217000014_solstice_gate.sql) can use it.
--
-- Everything it starts is a "drill":
--   * a drill attack only ever targets the founder's own tower
--   * a drill Big Bad is a separate siege; the real weekly forecast stays where it was
--   * drills don't move the adaptive threat ('threat', 'bb_threat'), so a night of
--     testing can't make the first real Big Bad huge
--   * drills are marked "(A drill)" in the chronicle
-- A drill Big Bad still hits every tower on the map, like the real thing.

alter table wb.invasions add column drill boolean not null default false;
alter table wb.bigbads add column drill boolean not null default false;

-- once a drill is settled: undo its nudge to the threat and label its chronicle lines.
-- resolve_invasion and resolve_bigbad move the threat and write the chronicle just
-- before they set the outcome, so this runs right after both.
create function wb.drill_settled() returns trigger language plpgsql as $$
declare e jsonb := wb.cfg('econ'); f double precision := coalesce((e->'threat_after'->>new.outcome)::float, 1);
        k text := case when tg_table_name = 'bigbads' then 'bb_threat' else 'threat' end;
begin
  if f > 0 then
    update wb.config set value = to_jsonb(least(10, greatest(0.3, (value #>> '{}')::float / f))) where key = k;
  end if;
  update wb.chronicle set text = '(A drill) ' || text
    where at = new.arrives_at and kind = case when tg_table_name = 'bigbads' then 'bigbad' else 'help' end and text not like '(A drill)%';
  return new;
end $$;
create trigger drill_settled after update of outcome on wb.invasions
  for each row when (old.outcome is null and new.outcome is not null and new.drill) execute function wb.drill_settled();
create trigger drill_settled after update of outcome on wb.bigbads
  for each row when (old.outcome is null and new.outcome is not null and new.drill) execute function wb.drill_settled();

-- what the bench shows: the bands coming for you and the Big Bad as it stands
create function wb.bench_view(wid uuid) returns json language sql stable as $$
  select json_build_object(
    'founder', true,
    'attacks', coalesce((select json_agg(json_build_object('id', i.id, 'foe', f.name, 'arrives_at', i.arrives_at, 'drill', i.drill) order by i.arrives_at)
                 from wb.invasions i join wb.foes f on f.key = i.foe where i.outcome is null and wid = any(i.targets)), '[]'),
    'bigbads', coalesce((select json_agg(json_build_object('id', b.id, 'name', v.name, 'arrives_at', b.arrives_at, 'drill', b.drill,
                   'wave', wb.siege_wave(b), 'waves', (wb.cfg('econ')->>'siege_waves')::int) order by b.arrives_at)
                 from wb.bigbads b join wb.bigbad_variants v on v.key = b.variant where b.outcome is null), '[]'),
    'threat', wb.cfg('threat'), 'bb_threat', wb.cfg('bb_threat'), 'wave_minutes', (wb.cfg('econ')->>'wave_minutes')::float)
$$;

-- act: look | attack | attacks_now (drill bands only) | bigbad | wave | finish | calloff
-- minutes: how far off a new attack or Big Bad lands (0 = right now)
create function public.wb_bench(spell text, early text, act text default 'look', minutes int default 0) returns json
language plpgsql security definer set search_path = '' as $$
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
    if exists (select 1 from wb.bigbads x where x.outcome is null and x.drill) then perform wb.fail('A drill Big Bad is already on its way. Call it off or finish it first.'); end if;
    insert into wb.bigbads (variant, arrives_at, drill)
      values ((select key from wb.bigbad_variants order by random() limit 1), now() + make_interval(mins => m), true);
  elsif act in ('wave', 'finish') then
    select * into b from wb.bigbads x where x.outcome is null and x.drill order by x.arrives_at limit 1;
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
    delete from wb.bigbads where outcome is null and drill;
  elsif act <> 'look' then
    perform wb.fail('The bench has no lever by that name.');
  end if;
  perform wb.invasion_tick();
  return wb.bench_view(w.id);
end $$;

revoke all on function wb.drill_settled(), wb.bench_view(uuid) from public, anon, authenticated;
revoke all on function public.wb_bench(text, text, text, int) from public, anon, authenticated;
grant execute on function public.wb_bench(text, text, text, int) to anon;
