-- Skin tone and hair colour, picked in the wizard maker (pixel art) as one row of swatches.
-- Both are optional whole numbers 0-4; a look without them still works (the art picks a default
-- from the rest of the look). Joining and the Wardrobe keep only these seven parts.
create or replace function wb.look_ok(l jsonb) returns boolean language sql immutable as $$
  select coalesce((l->>'school') in ('fire','hedge','seeing','trickery','weather')
     and (l->>'hat') in ('cone','bent','wide','hood','crown')
     and (l->>'beard') in ('long','forked','short','none')
     and (l->>'robe') in ('bell','slim','cloak')
     and (l->>'staff') in ('orb','crook','crystal')
     and (l->'skin' is null or (jsonb_typeof(l->'skin') = 'number' and (l->>'skin') in ('0','1','2','3','4')))
     and (l->'hair' is null or (jsonb_typeof(l->'hair') = 'number' and (l->>'hair') in ('0','1','2','3','4'))), false)
$$;
create or replace function wb.look_clean(l jsonb) returns jsonb language sql immutable as $$
  select jsonb_strip_nulls(jsonb_build_object('school', l->>'school', 'hat', l->>'hat', 'beard', l->>'beard', 'robe', l->>'robe', 'staff', l->>'staff',
    'skin', (l->>'skin')::int, 'hair', (l->>'hair')::int))
$$;
revoke all on function wb.look_clean(jsonb) from public, anon, authenticated;

create or replace function public.wb_join(card text, name text, look jsonb, hold text default null, early text default null) returns json
language plpgsql security definer set search_path = '' as $$
declare nm text := wb.clean(name, 40); sp text; wid uuid; ttl text;
begin
  if wb.sha('join:' || coalesce(card, '')) <> (wb.cfg('card_hash') #>> '{}') then perform wb.fail('The card does not match. The committee regrets.'); end if;
  if early is not null and not wb.doors_open() and not wb.allow(wb.client(), 'early', 60, interval '1 hour') then
    perform wb.fail('Too many guesses. The gate will listen again in an hour.');
  end if;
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
    values (nm, ttl, wb.look_clean(look), wb.sha(sp))
    returning id into wid;
  update wb.titles set used_by = wid, used_at = now(), hold = null, held_until = null where title = ttl;
  insert into wb.chronicle (text, kind) values (format('In this year the wizard %s %s came into the world, wearing a hat of the %s kind.', nm, ttl, look->>'hat'), 'join');
  return json_build_object('id', wid, 'spell', sp, 'title', ttl);
end $$;

create or replace function public.wb_restyle(spell text, look jsonb) returns json
language plpgsql security definer set search_path = '' as $$
declare w wb.wizards := wb.who(spell); e jsonb := wb.cfg('econ'); t wb.towers; free boolean; school_moves boolean; parts_move boolean; heart boolean;
begin
  if w.id is null then return wb.denied(); end if;
  if not wb.look_ok(look) then perform wb.fail('The tailor does not make that.'); end if;
  look := wb.look_clean(look);
  free := now() < w.created_at + interval '48 hours';
  school_moves := look->>'school' <> w.look->>'school';
  parts_move := (look - 'school') <> (w.look - 'school');
  if not school_moves and not parts_move then return json_build_object('look', w.look); end if;
  if parts_move and not free and w.look_changed_at is not null and w.look_changed_at > now() - interval '1 day' then
    perform wb.fail('The tailor sees each wizard once a day. Come back tomorrow.');
  end if;
  if school_moves and not free then
    select * into t from wb.towers where wizard_id = w.id;
    heart := t.foreman or exists (select 1 from wb.floors f where f.wizard_id = w.id and f.kind = 'hall');
    if not coalesce(heart, false) then perform wb.fail('A Change of Heart unlocks once your tower runs a lane on its own: hire a Foreman or build a Conjuring Hall.'); end if;
    if w.school_changed_at is not null and w.school_changed_at > now() - interval '30 days' then perform wb.fail('A heart can only change once a month.'); end if;
    perform wb.settle(w.id);
    if (select lore from wb.towers where wizard_id = w.id) < (e->>'heart_lore')::float then perform wb.fail(format('A Change of Heart costs %s Lore.', e->>'heart_lore')); end if;
    update wb.towers set lore = lore - (e->>'heart_lore')::float where wizard_id = w.id;
  end if;
  if school_moves then
    perform wb.settle(w.id);
    insert into wb.chronicle (text, kind) values (format('In this year the wizard %s forsook %s for %s, and the apprentices pretended not to notice.',
      w.name, initcap(case w.look->>'school' when 'hedge' then 'nature' else w.look->>'school' end),
      initcap(case look->>'school' when 'hedge' then 'nature' else look->>'school' end)), 'heart');
  end if;
  update wb.wizards set look = wb_restyle.look,
    look_changed_at = case when parts_move and not free then now() else look_changed_at end,
    school_changed_at = case when school_moves and not free then now() else school_changed_at end
  where id = w.id;
  return json_build_object('look', look);
end $$;
