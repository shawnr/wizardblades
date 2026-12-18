-- Siege chat (Shawn, Dec 17 2026): a place for the wizards to talk during the
--   Big Bad, open from an hour before it comes until an hour after the siege
--   ends, then deleted. It runs through the Notice Board's word filter.
--   (The plan said Supabase Realtime broadcast; a short-lived table polled every
--   few seconds is just as cheap for ~20 wizards, works in the test stack, and
--   is gone when the window closes.)

update wb.config set value = value || '{"chat_before_minutes": 60, "chat_after_minutes": 60, "chat_max": 280, "chat_keep": 100}'::jsonb where key = 'econ';

create table wb.siege_chat (
  id bigint generated always as identity primary key,
  bigbad_id bigint not null references wb.bigbads(id) on delete cascade,
  wizard_id uuid references wb.wizards(id) on delete set null,
  name text not null, text text not null,
  at timestamptz not null default now()
);
alter table wb.siege_chat enable row level security;
create index on wb.siege_chat (bigbad_id, id);

-- the Big Bad whose chat is open right now, if any
create function wb.chat_bigbad() returns wb.bigbads language sql stable as $$
  select b from wb.bigbads b, lateral (select wb.cfg('econ') as e) c
  where now() >= b.arrives_at - make_interval(mins => (e->>'chat_before_minutes')::int)
    and now() < b.arrives_at + make_interval(mins => (e->>'wave_minutes')::int * (e->>'siege_waves')::int + (e->>'chat_after_minutes')::int)
  order by b.arrives_at limit 1
$$;
create function wb.chat_view(since bigint) returns json language sql stable as $$
  select case when b.id is null then
    json_build_object('open', false, 'opens_at', (select n.arrives_at - make_interval(mins => (wb.cfg('econ')->>'chat_before_minutes')::int)
                                                    from wb.bigbads n where n.outcome is null order by n.arrives_at limit 1))
  else json_build_object('open', true, 'bigbad', b.id,
    'closes_at', b.arrives_at + make_interval(mins => (wb.cfg('econ')->>'wave_minutes')::int * (wb.cfg('econ')->>'siege_waves')::int + (wb.cfg('econ')->>'chat_after_minutes')::int),
    'messages', (select coalesce(json_agg(json_build_object('id', m.id, 'name', m.name, 'text', m.text, 'at', m.at) order by m.id), '[]')
                 from (select * from wb.siege_chat c where c.bigbad_id = b.id and c.id > coalesce(since, 0) order by c.id desc limit (wb.cfg('econ')->>'chat_keep')::int) m))
  end
  from wb.chat_bigbad() b
$$;

-- read the chat, and say something if there's something to say
create function public.wb_chat(spell text, say text default null, since bigint default 0) returns json
language plpgsql security definer set search_path = '' as $$
declare w wb.wizards := wb.who(spell); b wb.bigbads; t text := wb.clean(say, (wb.cfg('econ')->>'chat_max')::int);
begin
  if w.id is null then return wb.denied(); end if;
  if coalesce(t, '') <> '' then
    b := wb.chat_bigbad();
    if b.id is null then perform wb.fail('The siege chat opens an hour before the Big Bad.'); end if;
    if wb.is_blocked(t) then perform wb.fail('The Hourglass has declined to record this. Try different words.'); end if;
    if not wb.allow(w.id::text, 'chat', 20, interval '1 minute') then perform wb.fail('Catch your breath. The siege will wait a moment.'); end if;
    insert into wb.siege_chat (bigbad_id, wizard_id, name, text) values (b.id, w.id, w.name, t);
  end if;
  return wb.chat_view(since);
end $$;

-- once a window closes, its chat is gone
create function wb.chat_sweep() returns void language sql as $$
  delete from wb.siege_chat c using wb.bigbads b where b.id = c.bigbad_id
    and now() >= b.arrives_at + make_interval(mins => (wb.cfg('econ')->>'wave_minutes')::int * (wb.cfg('econ')->>'siege_waves')::int + (wb.cfg('econ')->>'chat_after_minutes')::int)
$$;

-- the tick sweeps out closed chats
CREATE OR REPLACE FUNCTION wb.invasion_tick()
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare v wb.invasions; b wb.bigbads; slots int; pending int; e jsonb := wb.cfg('econ'); i int; nwaves int := (wb.cfg('econ')->>'siege_waves')::int;
begin
  if not wb.towers_open() then return; end if;
  perform pg_advisory_xact_lock(4242);   -- one tick at a time
  -- a band whose towers have all gone (a wizard started over) wanders off
  delete from wb.invasions i where i.outcome is null and i.targets is not null
    and not exists (select 1 from wb.towers t where t.wizard_id = any(i.targets));
  for v in select * from wb.invasions where outcome is null and arrives_at <= now() order by arrives_at loop
    perform wb.resolve_invasion(v.id);
  end loop;
  for b in select * from wb.bigbads where outcome is null and arrives_at <= now() order by arrives_at loop
    -- a wave is over once its 3 minutes are up
    for i in b.done + 1 .. least(nwaves, wb.siege_wave(b) - 1) loop perform wb.resolve_wave(b.id, i); end loop;
    if wb.siege_wave(b) > nwaves then perform wb.resolve_bigbad(b.id); end if;
  end loop;
  -- one band for every five wizards who have been around
  slots := ceil((select count(*) from wb.active_towers(now())) / (e->>'wizards_per_band')::float)::int;
  select count(*) into pending from wb.invasions where outcome is null;
  while pending < slots loop
    exit when wb.schedule_attack() is null;
    pending := pending + 1;
  end loop;
  if not exists (select 1 from wb.bigbads where outcome is null) then perform wb.schedule_bigbad(); end if;
  perform wb.chat_sweep();
end $function$;

revoke all on function wb.chat_bigbad(), wb.chat_view(bigint), wb.chat_sweep() from public, anon, authenticated;
revoke all on function public.wb_chat(text, text, bigint) from public, anon, authenticated;
grant execute on function public.wb_chat(text, text, bigint) to anon;
