-- One wizard per email (Shawn, Dec 20). Making a wizard now takes an email address. The address
-- gets a confirm crow right away and the wizard plays at once. Each address may hold
-- econ.wizards_per_email wizards (1); the founder can let one address make more from the bench
-- (config email_caps). Addresses are compared by wb.email_key, which folds case, +tags and Gmail
-- dots together. Start over frees the address. The founder's key skips the cap, for testing.

update wb.config set value = value || '{"wizards_per_email": 1}'::jsonb where key = 'econ';
insert into wb.config (key, value) values ('email_caps', '{}'::jsonb) on conflict (key) do nothing;

-- the one form of an address that counts for the cap: lower case, no +tag, and no dots for Gmail
create function wb.email_key(email text) returns text language sql immutable as $$
  select case when d in ('gmail.com', 'googlemail.com') then replace(l, '.', '') || '@gmail.com' else l || '@' || d end
  from (select split_part(split_part(e, '@', 1), '+', 1) l, split_part(e, '@', 2) d
        from (select lower(trim(coalesce(email, ''))) e) x) y
$$;
create index emails_key_idx on wb.emails (wb.email_key(email));

-- how many wizards this address may hold
create function wb.email_cap(email text) returns integer language sql stable as $$
  select coalesce((wb.cfg('email_caps') ->> wb.email_key(email))::int, (wb.cfg('econ') ->> 'wizards_per_email')::int, 1)
$$;
-- how many wizards already hold this address (leaving one wizard out, for a change of address)
create function wb.email_used(email text, but uuid default null) returns integer language sql stable as $$
  select count(*)::int from wb.emails e where wb.email_key(e.email) = wb.email_key(email_used.email) and e.wizard_id is distinct from but
$$;
create function wb.email_ok(email text) returns boolean language sql immutable as $$
  select email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(email) <= 200
$$;
revoke all on function wb.email_key(text), wb.email_cap(text), wb.email_used(text, uuid), wb.email_ok(text) from public, anon, authenticated;

drop function public.wb_join(text, text, jsonb, text, text);
CREATE OR REPLACE FUNCTION public.wb_join(card text, name text, look jsonb, hold text DEFAULT NULL::text, early text DEFAULT NULL::text, email text DEFAULT NULL::text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare nm text := wb.clean(name, 40); em text := lower(trim(coalesce(wb_join.email, ''))); sp text; wid uuid; ttl text; tok text; founder boolean := wb.early_ok(early); n int;
begin
  if wb.sha('join:' || coalesce(card, '')) <> (wb.cfg('card_hash') #>> '{}') then perform wb.fail('The card does not match. The committee regrets.'); end if;
  if early is not null and not wb.doors_open() and not wb.allow(wb.client(), 'early', 60, interval '1 hour') then
    perform wb.fail('Too many guesses. The gate will listen again in an hour.');
  end if;
  if not wb.doors_open(early) then perform wb.fail('The gate opens at the solstice. Until then the committee receives no new wizards.'); end if;
  if nm = '' then perform wb.fail('Every wizard needs a name.'); end if;
  if wb.is_blocked(nm) then perform wb.fail('The Hourglass will not record that name. Try another.'); end if;
  if not wb.look_ok(look) then perform wb.fail('That wizard cannot be made.'); end if;
  if em = '' then perform wb.fail('Every wizard needs an email, so a crow can find you.'); end if;
  if not wb.email_ok(em) then perform wb.fail('That does not look like an email address.'); end if;
  n := wb.email_used(em);
  if not founder and n >= wb.email_cap(em) then
    perform wb.fail('That address already has a wizard. Lost its Spell of Return? A crow can bring you a new one from the front door.');
  end if;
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
  insert into wb.emails (wizard_id, email, level, confirmed) values (wid, em, 'bigbad', false) returning token into tok;
  if wb.allow('to:' || em, 'confirm', 3, interval '1 day') then
    insert into wb.outbox (to_email, subject, body, kind) values (em, 'Confirm your crow',
      format(E'Greetings, %s.\n\nYour wizard has come through the gate. Confirm this address, so a crow can bring you a new Spell of Return if you ever lose yours:\n\nhttps://wizardblades.com/play/mail.html?t=%s&confirm=1\n\nIf you did not make a wizard, ignore this and no crow will trouble you again.', nm, tok), 'confirm');
  end if;
  insert into wb.chronicle (text, kind) values (format('In this year the wizard %s %s came into the world, wearing a hat of the %s kind.', nm, ttl, look->>'hat'), 'join');
  perform wb.tell_founder(format('A new wizard: %s %s', nm, ttl),
    format(E'%s %s just came through the gate. They are in the Chronicle now.\n\nTheir address: %s%s\n\nIf you do not know who this is, the Founder''s bench can tell you more.', nm, ttl, em,
      case when n > 0 then format(' (wizard number %s on this address)', n + 1) else '' end));
  return json_build_object('id', wid, 'spell', sp, 'title', ttl);
end $function$;
revoke all on function public.wb_join(text, text, jsonb, text, text, text) from public, anon, authenticated;
grant execute on function public.wb_join(text, text, jsonb, text, text, text) to anon;

CREATE OR REPLACE FUNCTION public.wb_email_set(spell text, email text, level text, alerts text[] DEFAULT NULL::text[])
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); em text := lower(trim(coalesce(email, ''))); e wb.emails;
begin
  if w.id is null then return wb.denied(); end if;
  if level not in ('none','bigbad','letters') then perform wb.fail('Unknown mail level.'); end if;
  if alerts is not null and not (alerts <@ array['forecast', 'hour', 'result']) then perform wb.fail('Unknown alert.'); end if;
  if not wb.email_ok(em) then perform wb.fail('That does not look like an email address.'); end if;
  if not wb.allow(w.id::text, 'email', 5, interval '1 hour') then perform wb.fail('The crows need a rest. Try again in an hour.'); end if;
  select * into e from wb.emails where wizard_id = w.id;
  if e.wizard_id is not null and e.email = em then
    update wb.emails set level = wb_email_set.level, alerts = coalesce(wb_email_set.alerts, wb.emails.alerts) where wizard_id = w.id returning * into e;
    return json_build_object('address', em, 'level', level, 'confirmed', e.confirmed, 'alerts', e.alerts);
  end if;
  if wb.email_used(em, w.id) >= wb.email_cap(em) then perform wb.fail('That address already belongs to another wizard.'); end if;
  insert into wb.emails (wizard_id, email, level, confirmed, alerts) values (w.id, em, level, false, coalesce(alerts, '{forecast,hour,result}'))
    on conflict (wizard_id) do update set email = excluded.email, level = excluded.level, confirmed = false, alerts = coalesce(wb_email_set.alerts, wb.emails.alerts),
      token = encode(extensions.gen_random_bytes(18), 'hex')
    returning * into e;
  if not wb.allow('to:' || em, 'confirm', 3, interval '1 day') then perform wb.fail('That address has had enough crows for today.'); end if;
  insert into wb.outbox (to_email, subject, body, kind) values (em, 'Confirm your crow',
    format(E'Greetings, %s.\n\nA crow was asked to bring you news from the Wizard Blades. If that was you, confirm here:\n\nhttps://wizardblades.com/play/mail.html?t=%s&confirm=1\n\nIf it was not you, ignore this and no crow will trouble you again.', w.name, e.token), 'confirm');
  return json_build_object('address', em, 'level', level, 'confirmed', false, 'alerts', e.alerts);
end $function$;

-- the bench: let one address hold one more wizard than it does now
CREATE OR REPLACE FUNCTION public.wb_founder(spell text, early text, act text DEFAULT 'look'::text, post bigint DEFAULT NULL::bigint, words text DEFAULT NULL::text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); em text; t text; who wb.wizards; n int; tok text; link text; said text;
begin
  if w.id is null then return wb.denied(); end if;
  if wb.hits(w.id::text, 'badbench', interval '1 hour') + wb.hits(wb.client(), 'badbench', interval '1 hour') >= 10 then
    return json_build_object('error', 'The bench is locked for an hour.');
  end if;
  if not wb.early_ok(early) then
    perform wb.hit(w.id::text, 'badbench', interval '1 hour'); perform wb.hit(wb.client(), 'badbench', interval '1 hour');
    return json_build_object('error', 'Only the founder may use the bench.');
  end if;

  if act = 'mail_me' then
    select e.email into em from wb.emails e where e.wizard_id = w.id and e.confirmed;
    if em is null then perform wb.fail('Give your wizard an email in Settings and confirm it first.'); end if;
    insert into wb.config (key, value) values ('founder_email', to_jsonb(em))
      on conflict (key) do update set value = excluded.value;
  elsif act = 'keep' then
    delete from wb.flags f where f.post_id = post;
    update wb.posts p set flags = 0, hidden = false where p.id = post;
  elsif act = 'remove' then
    delete from wb.posts p where p.id = post;
    if not found then perform wb.fail('That notice is already gone.'); end if;
  elsif act = 'announce' then
    t := wb.clean(words, 400);
    if t = '' then perform wb.fail('An announcement needs some words.'); end if;
    insert into wb.chronicle (text, kind) values (t, 'announce');
  elsif act = 'respell' then
    select count(*) into n from wb.wizards x where lower(x.name) = lower(trim(coalesce(words, '')));
    if n = 0 then perform wb.fail('No wizard goes by that name.'); end if;
    if n > 1 then perform wb.fail('More than one wizard goes by that name. Ask them for their title too.'); end if;
    select * into who from wb.wizards x where lower(x.name) = lower(trim(words));
    insert into wb.rekeys (wizard_id) values (who.id) returning wb.rekeys.token into tok;
    link := 'https://wizardblades.com/play/?rekey=' || tok;
  elsif act = 'one_more' then
    em := lower(trim(coalesce(words, '')));
    if not wb.email_ok(em) then perform wb.fail('That does not look like an email address.'); end if;
    n := greatest(wb.email_cap(em), wb.email_used(em)) + 1;
    update wb.config set value = value || jsonb_build_object(wb.email_key(em), n) where key = 'email_caps';
    said := format('%s may now hold %s wizards.', em, n);
  elsif act <> 'look' then
    perform wb.fail('The bench has no lever by that name.');
  end if;
  return json_build_object(
    'mail_to', wb.cfg('founder_email') #>> '{}',
    'link', link, 'for', case when who.id is not null then who.name || coalesce(' ' || nullif(who.title, ''), '') end,
    'said', said,
    'flagged', coalesce((select json_agg(json_build_object('id', p.id, 'heading', p.heading, 'body', p.body, 'signature', p.signature,
                   'flags', p.flags, 'hidden', p.hidden, 'at', p.created_at, 'by', a.name, 'letter', p.to_wizard is not null) order by p.created_at desc)
                 from wb.posts p left join wb.wizards a on a.id = p.wizard_id where p.flags > 0), '[]'));
end $function$;
