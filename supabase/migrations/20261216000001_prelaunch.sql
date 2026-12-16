-- Wizard Blades pre-launch: wizards, plots, the Notice Board, the chronicle, email.
-- Tables live in the "wb" schema, which the web API never exposes.
-- Players only reach the world through the public wb_* functions below,
-- each of which checks the caller's Spell of Return.

create extension if not exists pgcrypto with schema extensions;

create schema if not exists wb;
revoke all on schema wb from public;

-- ---------------------------------------------------------------- tables
create table wb.config (key text primary key, value jsonb not null);

create table wb.wizards (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  look jsonb not null,
  spell_hash text not null unique,
  no_pranks boolean not null default false,
  created_at timestamptz not null default now(),
  last_seen timestamptz not null default now()
);

create table wb.towers (
  wizard_id uuid primary key references wb.wizards(id) on delete cascade,
  x int not null,
  y int not null,
  placed_at timestamptz not null default now()
);

create table wb.posts (
  id bigint generated always as identity primary key,
  wizard_id uuid references wb.wizards(id) on delete set null,
  courier text not null,
  heading text not null default '',
  body text not null default '',
  signature text not null default '',
  to_wizard uuid references wb.wizards(id) on delete cascade,
  created_at timestamptz not null default now(),
  deliver_at timestamptz not null default now(),
  pinned_until timestamptz,
  flags int not null default 0,
  hidden boolean not null default false
);
create index on wb.posts (deliver_at desc);

create table wb.flags (
  post_id bigint references wb.posts(id) on delete cascade,
  wizard_id uuid references wb.wizards(id) on delete cascade,
  primary key (post_id, wizard_id)
);

create table wb.chronicle (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  text text not null,
  kind text not null default 'event'
);
create index on wb.chronicle (at desc);

create table wb.emails (
  wizard_id uuid primary key references wb.wizards(id) on delete cascade,
  email text not null,
  level text not null default 'bigbad' check (level in ('none','bigbad','gazette','letters')),
  confirmed boolean not null default false,
  token text not null default encode(extensions.gen_random_bytes(18), 'hex'),
  created_at timestamptz not null default now()
);

create table wb.rekeys (
  token text primary key default encode(extensions.gen_random_bytes(18), 'hex'),
  wizard_id uuid not null references wb.wizards(id) on delete cascade,
  expires_at timestamptz not null default now() + interval '1 day',
  used boolean not null default false
);

create table wb.outbox (
  id bigint generated always as identity primary key,
  to_email text not null,
  subject text not null,
  body text not null,
  kind text not null,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  error text
);

-- recent actions, for rate limits (who = wizard id or client address)
create table wb.actions (
  who text not null,
  action text not null,
  at timestamptz not null default now()
);
create index on wb.actions (action, who, at desc);

-- blocked words are stored as hashes of their normalized form,
-- so the public repo doesn't spell them out. Add more with wb.block_word().
create table wb.blocked (hash text primary key);

create table wb.spell_words (word text primary key);

alter table wb.config enable row level security;
alter table wb.wizards enable row level security;
alter table wb.towers enable row level security;
alter table wb.posts enable row level security;
alter table wb.flags enable row level security;
alter table wb.chronicle enable row level security;
alter table wb.emails enable row level security;
alter table wb.rekeys enable row level security;
alter table wb.outbox enable row level security;
alter table wb.actions enable row level security;
alter table wb.blocked enable row level security;
alter table wb.spell_words enable row level security;

-- ---------------------------------------------------------------- helpers
create function wb.sha(t text) returns text language sql immutable
as $$ select encode(extensions.digest(convert_to(t, 'UTF8'), 'sha256'), 'hex') $$;

create function wb.cfg(k text) returns jsonb language sql stable
as $$ select value from wb.config where key = k $$;

-- the caller's address, from the API gateway headers (best effort)
create function wb.client() returns text language plpgsql stable as $$
declare h json;
begin
  begin h := current_setting('request.headers', true)::json; exception when others then h := null; end;
  return coalesce(split_part(h->>'x-forwarded-for', ',', 1), 'local');
end $$;

-- true if fewer than n of this action happened for who in the window; records it
create function wb.allow(who text, act text, n int, win interval) returns boolean language plpgsql as $$
begin
  if (select count(*) from wb.actions a where a.action = act and a.who = allow.who and a.at > now() - win) >= n then
    return false;
  end if;
  insert into wb.actions (who, action) values (allow.who, act);
  delete from wb.actions where at < now() - interval '2 days';
  return true;
end $$;

-- normalize for the word screen: lowercase, undo l33t, letters only, collapse repeats
create function wb.norm(t text) returns text language sql immutable as $$
  select regexp_replace(
           regexp_replace(translate(lower(t), '0134578@$!|', 'oieastbasil'), '[^a-z]+', ' ', 'g'),
           '([a-z])\1+', '\1', 'g')
$$;

create function wb.block_word(w text) returns void language sql as $$
  insert into wb.blocked (hash) values (wb.sha(trim(wb.norm(w)))) on conflict do nothing
$$;

-- true if the text contains a blocked word, as a word or spelled out letter by letter
create function wb.is_blocked(t text) returns boolean language plpgsql stable as $$
declare n text := wb.norm(t); tok text; run text := ''; prev text := ''; 
begin
  foreach tok in array regexp_split_to_array(trim(n), '\s+') loop
    if tok = '' then continue; end if;
    if exists (select 1 from wb.blocked where hash = wb.sha(tok)) then return true; end if;
    -- s l u r  spelled with spaces
    if length(tok) = 1 then run := run || tok; else run := ''; end if;
    if length(run) >= 3 and exists (select 1 from wb.blocked where hash = wb.sha(regexp_replace(run, '([a-z])\1+', '\1', 'g'))) then return true; end if;
    -- two halves split apart
    if prev <> '' and exists (select 1 from wb.blocked where hash = wb.sha(prev || tok)) then return true; end if;
    prev := tok;
  end loop;
  return false;
end $$;

-- plain text only: strip control characters, trim, cap length
create function wb.clean(t text, maxlen int) returns text language sql immutable as $$
  select left(trim(regexp_replace(coalesce(t, ''), '[\x00-\x08\x0B-\x1F\x7F]', '', 'g')), maxlen)
$$;

create function wb.who(spell text) returns wb.wizards language plpgsql as $$
declare w wb.wizards;
begin
  if not wb.allow(wb.client(), 'spell', 300, interval '1 hour') then
    raise exception 'The tower door is resting. Try again in a little while.' using errcode = 'P0001';
  end if;
  select * into w from wb.wizards where spell_hash = wb.sha(lower(regexp_replace(trim(coalesce(spell, '')), '\s+', ' ', 'g')));
  if w.id is null then
    perform wb.allow(wb.client(), 'badspell', 1000000, interval '1 hour');
    if (select count(*) from wb.actions where action = 'badspell' and who = wb.client() and at > now() - interval '1 hour') > 20 then
      raise exception 'Too many wrong spells. The door will listen again in an hour.' using errcode = 'P0001';
    end if;
    raise exception 'That spell opens no door here.' using errcode = 'P0001';
  end if;
  update wb.wizards set last_seen = now() where id = w.id;
  return w;
end $$;

create function wb.new_spell() returns text language sql volatile as $$
  select string_agg(word, ' ') from (select word from wb.spell_words order by random() limit 4) s
$$;

create function wb.look_ok(l jsonb) returns boolean language sql immutable as $$
  select (l->>'school') in ('fire','hedge','seeing','trickery','weather')
     and (l->>'hat') in ('cone','bent','wide','hood','crown')
     and (l->>'beard') in ('long','forked','short','none')
     and (l->>'robe') in ('bell','slim','cloak')
     and (l->>'staff') in ('orb','crook','crystal')
$$;

create function wb.fail(msg text) returns void language plpgsql as $$
begin raise exception '%', msg using errcode = 'P0001'; end $$;

-- ---------------------------------------------------------------- public API
-- join: the card string proves you rebuilt the card; returns your new Spell of Return once
create function public.wb_join(card text, name text, look jsonb) returns json
language plpgsql security definer set search_path = '' as $$
declare nm text := wb.clean(name, 40); sp text; wid uuid;
begin
  if wb.sha('join:' || coalesce(card, '')) <> (wb.cfg('card_hash') #>> '{}') then perform wb.fail('The card does not match. The committee regrets.'); end if;
  if nm = '' then perform wb.fail('Every wizard needs a name.'); end if;
  if wb.is_blocked(nm) then perform wb.fail('The Hourglass will not record that name. Try another.'); end if;
  if not wb.look_ok(look) then perform wb.fail('That wizard cannot be made.'); end if;
  if not wb.allow('all', 'join', 60, interval '1 hour') then perform wb.fail('Too many new wizards at once. Try again soon.'); end if;
  loop
    sp := wb.new_spell();
    exit when not exists (select 1 from wb.wizards where spell_hash = wb.sha(sp));
  end loop;
  insert into wb.wizards (name, look, spell_hash)
    values (nm, jsonb_build_object('school', look->>'school', 'hat', look->>'hat', 'beard', look->>'beard', 'robe', look->>'robe', 'staff', look->>'staff'), wb.sha(sp))
    returning id into wid;
  insert into wb.chronicle (text, kind) values (format('In this year the wizard %s came into the Reaches, wearing a hat of the %s kind.', nm, look->>'hat'), 'join');
  return json_build_object('id', wid, 'spell', sp);
end $$;

-- who am I (also how a returning device logs back in)
create function public.wb_me(spell text) returns json
language plpgsql security definer set search_path = '' as $$
declare w wb.wizards := wb.who(spell); t wb.towers; e wb.emails;
begin
  select * into t from wb.towers where wizard_id = w.id;
  select * into e from wb.emails where wizard_id = w.id;
  return json_build_object('id', w.id, 'name', w.name, 'look', w.look, 'no_pranks', w.no_pranks,
    'tower', case when t.wizard_id is null then null else json_build_object('x', t.x, 'y', t.y) end,
    'email', case when e.wizard_id is null then null else json_build_object('address', e.email, 'level', e.level, 'confirmed', e.confirmed) end);
end $$;

-- claim a plot: once, inside the island, clear of everyone's personal space
create function public.wb_place(spell text, x int, y int) returns json
language plpgsql security definer set search_path = '' as $$
declare w wb.wizards := wb.who(spell); gap int := (wb.cfg('plot_gap') #>> '{}')::int; nm text;
begin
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

-- one read for polling: the map, the board, letters to you, the chronicle
create function public.wb_world(spell text) returns json
language plpgsql security definer set search_path = '' as $$
declare w wb.wizards := wb.who(spell);
begin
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

-- post on the Notice Board, by courier
create function public.wb_post(spell text, courier text, heading text, body text, signature text, to_id uuid default null) returns json
language plpgsql security definer set search_path = '' as $$
declare w wb.wizards := wb.who(spell); h text := wb.clean(heading, 80); b text := wb.clean(body, 1000); s text := wb.clean(signature, 40);
        deliver timestamptz := now(); pin timestamptz; rcpt uuid; pid bigint;
begin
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

create function public.wb_flag(spell text, post_id bigint) returns json
language plpgsql security definer set search_path = '' as $$
declare w wb.wizards := wb.who(spell); n int;
begin
  insert into wb.flags (post_id, wizard_id) values (post_id, w.id) on conflict do nothing;
  select count(*) into n from wb.flags f where f.post_id = wb_flag.post_id;
  update wb.posts p set flags = n, hidden = (n >= 3) or p.hidden where p.id = wb_flag.post_id;
  return json_build_object('flags', n);
end $$;

create function public.wb_prefs(spell text, no_pranks boolean) returns json
language plpgsql security definer set search_path = '' as $$
declare w wb.wizards := wb.who(spell);
begin
  update wb.wizards set no_pranks = wb_prefs.no_pranks where id = w.id;
  return json_build_object('no_pranks', no_pranks);
end $$;

-- email: double opt-in, four levels
create function public.wb_email_set(spell text, email text, level text) returns json
language plpgsql security definer set search_path = '' as $$
declare w wb.wizards := wb.who(spell); em text := lower(trim(coalesce(email, ''))); e wb.emails;
begin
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

-- the links in emails: confirm, change level, or stop (no spell needed)
create function public.wb_email_token(token text, confirm boolean default false, level text default null) returns json
language plpgsql security definer set search_path = '' as $$
declare e wb.emails;
begin
  if not wb.allow(wb.client(), 'mailtoken', 60, interval '1 hour') then perform wb.fail('Too many tries. Rest a while.'); end if;
  select * into e from wb.emails where wb.emails.token = wb_email_token.token;
  if e.wizard_id is null then perform wb.fail('That owl has flown. The link is old or wrong.'); end if;
  if level is not null and level not in ('none','bigbad','gazette','letters') then perform wb.fail('Unknown mail level.'); end if;
  update wb.emails set confirmed = confirmed or wb_email_token.confirm, level = coalesce(wb_email_token.level, wb.emails.level)
    where wizard_id = e.wizard_id returning * into e;
  return json_build_object('address', e.email, 'level', e.level, 'confirmed', e.confirmed);
end $$;

-- lost your spell? a confirmed email gets a one-time link that makes a new one
create function public.wb_lost_spell(email text) returns json
language plpgsql security definer set search_path = '' as $$
declare e wb.emails; tok text;
begin
  if not wb.allow(wb.client(), 'lost', 5, interval '1 hour') then perform wb.fail('The owls need a rest. Try again in an hour.'); end if;
  select * into e from wb.emails where wb.emails.email = lower(trim(coalesce(wb_lost_spell.email, ''))) and confirmed;
  if e.wizard_id is not null and not exists (select 1 from wb.outbox o where o.to_email = e.email and o.kind = 'lost' and o.created_at > now() - interval '1 hour') then
    insert into wb.rekeys (wizard_id) values (e.wizard_id) returning wb.rekeys.token into tok;
    insert into wb.outbox (to_email, subject, body, kind) values (e.email, 'A new Spell of Return',
      format(E'Someone asked for a new Spell of Return for your wizard. If it was you, follow this link within a day:\n\nhttps://wizardblades.com/play/?rekey=%s\n\nYour old spell stops working once you do. If it was not you, ignore this.', tok), 'lost');
  end if;
  -- same answer either way, so nobody can test which addresses are members
  return json_build_object('ok', true);
end $$;

create function public.wb_rekey(token text) returns json
language plpgsql security definer set search_path = '' as $$
declare r wb.rekeys; sp text;
begin
  if not wb.allow(wb.client(), 'rekey', 20, interval '1 hour') then perform wb.fail('Too many tries. Rest a while.'); end if;
  select * into r from wb.rekeys where wb.rekeys.token = wb_rekey.token and not used and expires_at > now();
  if r.wizard_id is null then perform wb.fail('That link has expired or was already used.'); end if;
  loop
    sp := wb.new_spell();
    exit when not exists (select 1 from wb.wizards where spell_hash = wb.sha(sp));
  end loop;
  update wb.wizards set spell_hash = wb.sha(sp) where id = r.wizard_id;
  update wb.rekeys set used = true where wb.rekeys.token = r.token;
  return json_build_object('spell', sp);
end $$;

-- lock everything down, then open only the public functions
revoke all on all tables in schema wb from public, anon, authenticated;
revoke all on all functions in schema wb from public, anon, authenticated;
revoke execute on function public.wb_join, public.wb_me, public.wb_place, public.wb_world, public.wb_post,
  public.wb_flag, public.wb_prefs, public.wb_email_set, public.wb_email_token, public.wb_lost_spell, public.wb_rekey from public;
grant execute on function public.wb_join, public.wb_me, public.wb_place, public.wb_world, public.wb_post,
  public.wb_flag, public.wb_prefs, public.wb_email_set, public.wb_email_token, public.wb_lost_spell, public.wb_rekey to anon;
