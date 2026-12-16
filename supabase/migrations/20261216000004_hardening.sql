-- Hardening, found by the new test suite (tests/api):
-- 1. A wrong spell raised an error, which rolled back the record of that wrong
--    guess, so the "too many wrong spells" lock never engaged. Now a bad spell
--    returns {"error": ...} (the site treats that like an error) and the guess is kept.
-- 2. The caller's address came from the first X-Forwarded-For entry, which a
--    caller can fake. Now: cf-connecting-ip, else the last X-Forwarded-For entry.
-- 3. A look with missing parts slipped past the check (null is not false).
-- 4. Words followed by ! | $ @ slipped past the word screen ("word!!" -> "wordi").

create or replace function wb.client() returns text language plpgsql stable as $$
declare h json; xff text[];
begin
  begin h := current_setting('request.headers', true)::json; exception when others then h := null; end;
  if h->>'cf-connecting-ip' is not null then return h->>'cf-connecting-ip'; end if;
  xff := regexp_split_to_array(coalesce(h->>'x-forwarded-for', ''), '\s*,\s*');
  return coalesce(nullif(xff[array_length(xff, 1)], ''), 'local');
end $$;

create or replace function wb.look_ok(l jsonb) returns boolean language sql immutable as $$
  select coalesce((l->>'school') in ('fire','hedge','seeing','trickery','weather')
     and (l->>'hat') in ('cone','bent','wide','hood','crown')
     and (l->>'beard') in ('long','forked','short','none')
     and (l->>'robe') in ('bell','slim','cloak')
     and (l->>'staff') in ('orb','crook','crystal'), false)
$$;

-- the old check, on already-normalized text
alter function wb.is_blocked(text) rename to is_blocked_raw;
create function wb.is_blocked(t text) returns boolean language sql stable as $$
  -- once with l33t symbols read as letters, once with them read as spaces
  select wb.is_blocked_raw(t) or wb.is_blocked_raw(regexp_replace(coalesce(t, ''), '[!|$@]+', ' ', 'g'))
$$;
revoke all on function wb.is_blocked(text), wb.is_blocked_raw(text) from public, anon, authenticated;

-- who is calling: the wizard, or an empty record plus a reason in wb.denied
create or replace function wb.who(spell text) returns wb.wizards language plpgsql as $$
declare w wb.wizards; ip text := wb.client();
begin
  if (select count(*) from wb.actions a where a.action = 'badspell' and a.who = ip and a.at > now() - interval '1 hour') >= 20 then
    perform set_config('wb.denied', 'Too many wrong spells. The door will listen again in an hour.', true); return w;
  end if;
  if not wb.allow(ip, 'spell', 300, interval '1 hour') then
    perform set_config('wb.denied', 'The tower door is resting. Try again in a little while.', true); return w;
  end if;
  select * into w from wb.wizards where spell_hash = wb.sha(lower(regexp_replace(trim(coalesce(spell, '')), '\s+', ' ', 'g')));
  if w.id is null then
    insert into wb.actions (who, action) values (ip, 'badspell');
    perform set_config('wb.denied', 'That spell opens no door here.', true); return w;
  end if;
  update wb.wizards set last_seen = now() where id = w.id;
  return w;
end $$;

create function wb.denied() returns json language sql stable as $$
  select json_build_object('error', coalesce(current_setting('wb.denied', true), 'That spell opens no door here.'))
$$;
revoke all on function wb.who(text), wb.denied(), wb.client(), wb.look_ok(jsonb) from public, anon, authenticated;

create or replace function public.wb_me(spell text) returns json
language plpgsql security definer set search_path = '' as $$
declare w wb.wizards := wb.who(spell); t wb.towers; e wb.emails;
begin
  if w.id is null then return wb.denied(); end if;
  select * into t from wb.towers where wizard_id = w.id;
  select * into e from wb.emails where wizard_id = w.id;
  return json_build_object('id', w.id, 'name', w.name, 'look', w.look, 'no_pranks', w.no_pranks,
    'tower', case when t.wizard_id is null then null else json_build_object('x', t.x, 'y', t.y) end,
    'email', case when e.wizard_id is null then null else json_build_object('address', e.email, 'level', e.level, 'confirmed', e.confirmed) end);
end $$;

create or replace function public.wb_place(spell text, x int, y int) returns json
language plpgsql security definer set search_path = '' as $$
declare w wb.wizards := wb.who(spell); gap int := (wb.cfg('plot_gap') #>> '{}')::int; nm text;
begin
  if w.id is null then return wb.denied(); end if;
  if exists (select 1 from wb.towers where wizard_id = w.id) then perform wb.fail('Your tower is already rooted. Towers do not move (yet).'); end if;
  if ((wb_place.x - 800) / 620.0)^2 + ((wb_place.y - 470) / 340.0)^2 > 0.82 then perform wb.fail('That spot is in the sea. Lovely, but damp.'); end if;
  if wb_place.y < 260 and wb_place.x > 500 and wb_place.x < 1160 then perform wb.fail('The mountains are taken. By the mountains.'); end if;
  select w2.name into nm from wb.towers t join wb.wizards w2 on w2.id = t.wizard_id
    where sqrt(((t.x - wb_place.x)^2 + (t.y - wb_place.y)^2)::float) < gap limit 1;
  if nm is not null then perform wb.fail(format('Too close to %s''s garden. Everyone needs a little space.', nm)); end if;
  insert into wb.towers (wizard_id, x, y) values (w.id, wb_place.x, wb_place.y);
  insert into wb.chronicle (text, kind) values (format('%s raised scaffolding in the Reaches and hung a lantern on it. The neighbours were curious.', w.name), 'place');
  return json_build_object('x', wb_place.x, 'y', wb_place.y);
end $$;

create or replace function public.wb_world(spell text) returns json
language plpgsql security definer set search_path = '' as $$
declare w wb.wizards := wb.who(spell);
begin
  if w.id is null then return wb.denied(); end if;
  return json_build_object(
    'now', now(),
    'launch_at', wb.cfg('launch_at'),
    'towers', (select coalesce(json_agg(json_build_object('id', z.id, 'name', z.name, 'look', z.look, 'x', t.x, 'y', t.y, 'you', z.id = w.id)), '[]')
               from wb.towers t join wb.wizards z on z.id = t.wizard_id),
    'wizards', (select count(*) from wb.wizards),
    'posts', (select coalesce(json_agg(p order by p.pinned desc, p.at desc), '[]') from (
               select p.id, p.courier, p.heading, p.body, p.signature, p.deliver_at as at,
                      (p.pinned_until is not null and p.pinned_until > now()) as pinned,
                      exists (select 1 from wb.flags f where f.post_id = p.id and f.wizard_id = w.id) as flagged
               from wb.posts p where p.to_wizard is null and not p.hidden and p.deliver_at <= now()
               order by p.deliver_at desc limit 60) p),
    'letters', (select coalesce(json_agg(p order by p.at desc), '[]') from (
               select p.id, p.heading, p.body, p.signature, p.deliver_at as at
               from wb.posts p where p.to_wizard = w.id and not p.hidden and p.deliver_at <= now()
               order by p.deliver_at desc limit 30) p),
    'pending', (select count(*) from wb.posts p where p.wizard_id = w.id and p.deliver_at > now()),
    'chronicle', (select coalesce(json_agg(ch order by ch.at desc), '[]') from (
               select c.at, c.text from wb.chronicle c where c.at <= now() order by c.at desc limit 40) ch)
  );
end $$;

create or replace function public.wb_post(spell text, courier text, heading text, body text, signature text, to_id uuid default null) returns json
language plpgsql security definer set search_path = '' as $$
declare w wb.wizards := wb.who(spell); h text := wb.clean(heading, 80); b text := wb.clean(body, 1000); s text := wb.clean(signature, 40);
        deliver timestamptz := now(); pin timestamptz; rcpt uuid; pid bigint;
begin
  if w.id is null then return wb.denied(); end if;
  if courier not in ('raven','snail','goose','dragon') then perform wb.fail('That courier is not taking messages.'); end if;
  if h = '' and b = '' then perform wb.fail('The raven refuses to carry an empty scroll.'); end if;
  if wb.is_blocked(h || ' ' || b || ' ' || s) then perform wb.fail('The Hourglass has declined to record this. Try different words.'); end if;
  if not wb.allow(w.id::text, 'post', 6, interval '10 minutes') then perform wb.fail('Your couriers are tired. Give them ten minutes.'); end if;
  if not wb.allow('all', 'post', 120, interval '1 hour') then perform wb.fail('The Notice Board is full of birds right now. Try again soon.'); end if;
  if courier = 'snail' then deliver := now() + interval '1 day'; end if;
  if courier = 'goose' then
    if (select count(*) from wb.posts p where p.wizard_id = w.id and p.courier = 'goose' and p.created_at > now() - interval '1 day') >= 1 then
      perform wb.fail('The goose only flies for you once a day. It has standards.');
    end if;
    pin := now() + interval '1 hour';
  end if;
  if courier = 'dragon' then
    select id into rcpt from wb.wizards where id = to_id;
    if rcpt is null then perform wb.fail('The paper dragon could not find that tower.'); end if;
  end if;
  insert into wb.posts (wizard_id, courier, heading, body, signature, to_wizard, deliver_at, pinned_until)
    values (w.id, courier, h, b, coalesce(nullif(s, ''), 'a wizard'), rcpt, deliver, pin) returning id into pid;
  if rcpt is not null then
    insert into wb.outbox (to_email, subject, body, kind)
      select e.email, 'A paper dragon has landed on your tower',
             format(E'A sealed letter is waiting for you in the Reaches.\n\nhttps://wizardblades.com/play/\n\nTo change how much mail the owls bring: https://wizardblades.com/play/mail.html?t=%s', e.token), 'letter'
      from wb.emails e where e.wizard_id = rcpt and e.confirmed and e.level = 'letters'
        and not exists (select 1 from wb.outbox o where o.to_email = e.email and o.kind = 'letter' and o.created_at > now() - interval '1 day');
  end if;
  return json_build_object('id', pid, 'deliver_at', deliver);
end $$;

create or replace function public.wb_flag(spell text, post_id bigint) returns json
language plpgsql security definer set search_path = '' as $$
declare w wb.wizards := wb.who(spell); n int;
begin
  if w.id is null then return wb.denied(); end if;
  insert into wb.flags (post_id, wizard_id) values (post_id, w.id) on conflict do nothing;
  select count(*) into n from wb.flags f where f.post_id = wb_flag.post_id;
  update wb.posts p set flags = n, hidden = (n >= 3) or p.hidden where p.id = wb_flag.post_id;
  return json_build_object('flags', n);
end $$;

create or replace function public.wb_prefs(spell text, no_pranks boolean) returns json
language plpgsql security definer set search_path = '' as $$
declare w wb.wizards := wb.who(spell);
begin
  if w.id is null then return wb.denied(); end if;
  update wb.wizards set no_pranks = wb_prefs.no_pranks where id = w.id;
  return json_build_object('no_pranks', no_pranks);
end $$;

create or replace function public.wb_email_set(spell text, email text, level text) returns json
language plpgsql security definer set search_path = '' as $$
declare w wb.wizards := wb.who(spell); em text := lower(trim(coalesce(email, ''))); e wb.emails;
begin
  if w.id is null then return wb.denied(); end if;
  if level not in ('none','bigbad','gazette','letters') then perform wb.fail('Unknown mail level.'); end if;
  if em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(em) > 200 then perform wb.fail('That does not look like an email address.'); end if;
  if not wb.allow(w.id::text, 'email', 5, interval '1 hour') then perform wb.fail('The owls need a rest. Try again in an hour.'); end if;
  select * into e from wb.emails where wizard_id = w.id;
  if e.wizard_id is not null and e.email = em then
    update wb.emails set level = wb_email_set.level where wizard_id = w.id;
    return json_build_object('address', em, 'level', level, 'confirmed', e.confirmed);
  end if;
  insert into wb.emails (wizard_id, email, level, confirmed) values (w.id, em, level, false)
    on conflict (wizard_id) do update set email = excluded.email, level = excluded.level, confirmed = false,
      token = encode(extensions.gen_random_bytes(18), 'hex')
    returning * into e;
  insert into wb.outbox (to_email, subject, body, kind) values (em, 'Confirm your owl',
    format(E'Greetings, %s.\n\nAn owl was asked to bring you news from the Wizard Blades. If that was you, confirm here:\n\nhttps://wizardblades.com/play/mail.html?t=%s&confirm=1\n\nIf it was not you, ignore this and no owl will trouble you again.', w.name, e.token), 'confirm');
  return json_build_object('address', em, 'level', level, 'confirmed', false);
end $$;
