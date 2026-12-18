-- The solstice gate: no new wizards before the doors open (the December solstice,
-- 2026-12-21 20:50 UTC), except on a device holding the founder's key.
-- Wizards who already have a Spell of Return come and go as always.
--
-- The founder's key is never stored in the repo. Set it in the SQL editor:
--   insert into wb.config (key, value) values ('early_hash', to_jsonb(wb.sha('early:' || 'your phrase here')))
--     on conflict (key) do update set value = excluded.value;
insert into wb.config (key, value) values ('doors_open_at', '"2026-12-21T20:50:00Z"')
  on conflict (key) do update set value = excluded.value;

create function wb.early_ok(early text) returns boolean language sql stable as $$
  select coalesce(early, '') <> '' and wb.cfg('early_hash') is not null
     and wb.sha('early:' || early) = (wb.cfg('early_hash') #>> '{}')
$$;
create function wb.doors_open(early text default null) returns boolean language sql stable as $$
  select now() >= coalesce((wb.cfg('doors_open_at') #>> '{}')::timestamptz, '-infinity'::timestamptz)
      or wb.early_ok(early)
$$;
revoke all on function wb.doors_open(text), wb.early_ok(text) from public, anon, authenticated;

-- what the front page needs: when the doors open, and whether this device's key is good
create function public.wb_gate(early text default null) returns json
language plpgsql security definer set search_path = '' as $$
declare ok boolean := false;
begin
  -- guessing keys is slow: a key is only checked 60 times an hour per address
  if coalesce(early, '') <> '' and wb.allow(wb.client(), 'early', 60, interval '1 hour') then ok := wb.early_ok(early); end if;
  return json_build_object('now', now(), 'opens_at', wb.cfg('doors_open_at'),
    'open', now() >= coalesce((wb.cfg('doors_open_at') #>> '{}')::timestamptz, '-infinity'::timestamptz), 'early', ok);
end $$;
revoke all on function public.wb_gate(text) from public, anon, authenticated;
grant execute on function public.wb_gate(text) to anon;

drop function public.wb_join(text, text, jsonb, text);
create function public.wb_join(card text, name text, look jsonb, hold text default null, early text default null) returns json
language plpgsql security definer set search_path = '' as $$
declare nm text := wb.clean(name, 40); sp text; wid uuid; ttl text;
begin
  if wb.sha('join:' || coalesce(card, '')) <> (wb.cfg('card_hash') #>> '{}') then perform wb.fail('The card does not match. The committee regrets.'); end if;
  if not wb.doors_open(early) then perform wb.fail('The gate opens at the solstice. Until then the committee receives no new wizards.'); end if;
  if nm = '' then perform wb.fail('Every wizard needs a name.'); end if;
  if wb.is_blocked(nm) then perform wb.fail('The Hourglass will not record that name. Try another.'); end if;
  if not wb.look_ok(look) then perform wb.fail('That wizard cannot be made.'); end if;
  if not wb.allow('all', 'join', 60, interval '1 hour') then perform wb.fail('Too many new wizards at once. Try again soon.'); end if;
  loop
    sp := wb.new_spell();
    exit when not exists (select 1 from wb.wizards where spell_hash = wb.sha(sp));
  end loop;
  -- the title the maker rolled and is holding, or any free one
  select t.title into ttl from wb.titles t where t.hold = wb_join.hold and t.held_until > now() and t.used_at is null for update;
  if ttl is null then
    select t.title into ttl from wb.titles t where t.used_at is null and (t.held_until is null or t.held_until < now()) order by random() limit 1 for update skip locked;
  end if;
  if ttl is null then perform wb.fail('The Hourglass has run out of titles. Tell the committee.'); end if;
  insert into wb.wizards (name, title, look, spell_hash)
    values (nm, ttl, jsonb_build_object('school', look->>'school', 'hat', look->>'hat', 'beard', look->>'beard', 'robe', look->>'robe', 'staff', look->>'staff'), wb.sha(sp))
    returning id into wid;
  update wb.titles set used_by = wid, used_at = now(), hold = null, held_until = null where title = ttl;
  insert into wb.chronicle (text, kind) values (format('In this year the wizard %s %s came into the world, wearing a hat of the %s kind.', nm, ttl, look->>'hat'), 'join');
  return json_build_object('id', wid, 'spell', sp, 'title', ttl);
end $$;
revoke all on function public.wb_join(text, text, jsonb, text, text) from public, anon, authenticated;
grant execute on function public.wb_join(text, text, jsonb, text, text) to anon;
