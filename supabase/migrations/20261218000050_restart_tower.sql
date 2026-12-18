-- Start a tower over from the ground: the wizard keeps their name, look, school, stats,
-- title, email, Spell of Return and place on the Map; the tower goes back to a lone Hearth
-- with a new wizard's Mana. Used by the founder's bench ("restart") and, once, below for
-- the founder's own tower.
create or replace function wb.restart_tower(wid uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare t wb.towers; nm text;
begin
  select * into t from wb.towers where wizard_id = wid for update;
  if t.wizard_id is null then return; end if;
  select name into nm from wb.wizards where id = wid;

  -- what belongs to the old tower: floors, apprentices (and their lives, diaries, bonds,
  -- pets, tea notes), defenses and tower days all cascade from the tower row
  delete from wb.towers where wizard_id = wid;

  -- what the wizard did from the old tower
  delete from wb.pledges where wizard_id = wid;
  delete from wb.raids where wizard_id = wid;
  delete from wb.bigbad_pledges where wizard_id = wid;
  delete from wb.bigbad_raids where wizard_id = wid;
  delete from wb.siege_casts where wizard_id = wid;
  delete from wb.siege_seen where wizard_id = wid;
  delete from wb.plans where wizard_id = wid;
  delete from wb.visits where wizard_id = wid;
  delete from wb.decor where wizard_id = wid;
  delete from wb.tea_chaos_seen where wizard_id = wid;
  delete from wb.sent_items where to_id = wid;
  delete from wb.tea_pots where to_id = wid;
  delete from wb.invasions where drill and outcome is null and wid = any(targets);
  delete from wb.bigbads where drill_by = wid and outcome is null;
  -- the tower log starts fresh (the world chronicle keeps its history)
  delete from wb.chronicle where wizard_id = wid and kind in ('tower', 'apprentice', 'heart');
  -- other wizards' apprentices staying here for the Tea go home
  update wb.apprentices set away_since = null, away_to = null where away_to = wid;

  -- the same spot, a new Hearth (the tower_born and tower_hearth triggers do the rest)
  insert into wb.towers (wizard_id, x, y, placed_at) values (wid, t.x, t.y, t.placed_at);
  insert into wb.chronicle (text, kind, wizard_id)
    values (format('%s took the tower down to its Hearth, stone by stone, and began again.', nm), 'tower', wid);
end $$;
revoke all on function wb.restart_tower(uuid) from public, anon, authenticated;

-- the founder's bench gets a "restart" lever
create or replace function public.wb_bench(spell text, early text, act text default 'look', minutes int default 0) returns json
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
end $$;
revoke all on function public.wb_bench(text, text, text, int) from public, anon, authenticated;
grant execute on function public.wb_bench(text, text, text, int) to anon;

-- Shawn asked (Dec 18 2026) to feel the early game again: the founder's tower starts over,
-- once, when this migration runs. Nothing happens where no wizard has that name.
select wb.restart_tower(id) from wb.wizards where lower(name) = 'shawnrah';
