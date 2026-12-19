-- Rate limits keep a counter instead of a row per request (Shawn, Dec 19 review).
-- wb.actions got a row on every call (about 4,800 an hour at 20 players, each tower poll
-- included) and was pruned only now and then. wb.limits keeps one row per caller, action
-- and slot: a window is split into six slots, and a call adds one to its slot. A limit
-- counts the slots that touch the window, so it can run up to a sixth of a window strict,
-- never loose. The battle clock clears slots older than two days every minute (the
-- longest limit is a day), and a stopped clock leaves at most a few rows per caller.

create table wb.limits (
  who text not null,
  action text not null,
  slot timestamptz not null,
  n int not null default 0,
  primary key (action, who, slot)
);
alter table wb.limits enable row level security;
create index on wb.limits (slot);
revoke all on wb.limits from public, anon, authenticated;

-- the slot a moment falls in, for a window: six slots to a window, at least a second each
create function wb.limit_slot(win interval, at timestamptz default now()) returns timestamptz language sql immutable as $$
  select to_timestamp(floor(extract(epoch from at) / greatest(1, floor(extract(epoch from win) / 6)))
                      * greatest(1, floor(extract(epoch from win) / 6)))
$$;
revoke all on function wb.limit_slot(interval, timestamptz) from public, anon, authenticated;

-- how many times who did act in the last win (counting the whole of the oldest slot)
create function wb.hits(who text, act text, win interval) returns int language sql stable as $$
  select coalesce(sum(l.n), 0)::int from wb.limits l
  where l.action = act and l.who = hits.who and l.slot >= wb.limit_slot(win, now() - win)
$$;
revoke all on function wb.hits(text, text, interval) from public, anon, authenticated;

-- count one more
create function wb.hit(who text, act text, win interval) returns void language sql as $$
  insert into wb.limits (who, action, slot, n) values (hit.who, act, wb.limit_slot(win), 1)
  on conflict (action, who, slot) do update set n = wb.limits.n + 1
$$;
revoke all on function wb.hit(text, text, interval) from public, anon, authenticated;

create or replace function wb.allow(who text, act text, n integer, win interval)
 returns boolean
 language plpgsql
as $function$
begin
  if wb.hits(allow.who, act, win) >= n then return false; end if;
  perform wb.hit(allow.who, act, win);
  return true;
end $function$;

CREATE OR REPLACE FUNCTION wb.who(spell text)
 RETURNS wb.wizards
 LANGUAGE plpgsql
AS $function$
declare w wb.wizards; ip text := wb.client();
begin
  if wb.hits(ip, 'badspell', interval '1 hour') >= 20 then
    perform set_config('wb.denied', 'Too many wrong spells. The door will listen again in an hour.', true); return w;
  end if;
  if not wb.allow(ip, 'spell', 3000, interval '1 hour') then
    perform set_config('wb.denied', 'The tower door is resting. Try again in a little while.', true); return w;
  end if;
  select * into w from wb.wizards where spell_hash = wb.sha(lower(regexp_replace(trim(coalesce(spell, '')), '\s+', ' ', 'g')));
  if w.id is null then
    perform wb.hit(ip, 'badspell', interval '1 hour');
    perform set_config('wb.denied', 'That spell opens no door here.', true); return w;
  end if;
  update wb.wizards set last_seen = now() where id = w.id;
  insert into wb.visits (wizard_id, day) values (w.id, wb.pacific_day(now())) on conflict do nothing;   -- floors grow with the days you show up
  perform set_config('wb.wizard', w.id::text, true);   -- the chronicle notes whose doing it was
  return w;
end $function$;;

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
end $function$;;

CREATE OR REPLACE FUNCTION wb.clock_tick()
 RETURNS void
 LANGUAGE plpgsql
AS $function$
begin
  update wb.config set value = to_jsonb(now()) where key = 'clock_at';
  perform wb.invasion_tick(true);
  perform wb.refresh_odds();
  delete from wb.limits where slot < now() - interval '2 days';   -- the longest limit is a day
end $function$;;

drop table wb.actions;
