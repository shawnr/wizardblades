-- Shawn's call (2026-12-16): the mail is carried by crows, not owls.
-- Same functions as before with only the wording changed.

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
             format(E'A sealed letter is waiting for you in the Reaches.\n\nhttps://wizardblades.com/play/\n\nTo change how much mail the crows bring: https://wizardblades.com/play/mail.html?t=%s', e.token), 'letter'
      from wb.emails e where e.wizard_id = rcpt and e.confirmed and e.level = 'letters'
        and not exists (select 1 from wb.outbox o where o.to_email = e.email and o.kind = 'letter' and o.created_at > now() - interval '1 day');
  end if;
  return json_build_object('id', pid, 'deliver_at', deliver);
end $$;

create or replace function public.wb_email_set(spell text, email text, level text) returns json
language plpgsql security definer set search_path = '' as $$
declare w wb.wizards := wb.who(spell); em text := lower(trim(coalesce(email, ''))); e wb.emails;
begin
  if w.id is null then return wb.denied(); end if;
  if level not in ('none','bigbad','gazette','letters') then perform wb.fail('Unknown mail level.'); end if;
  if em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(em) > 200 then perform wb.fail('That does not look like an email address.'); end if;
  if not wb.allow(w.id::text, 'email', 5, interval '1 hour') then perform wb.fail('The crows need a rest. Try again in an hour.'); end if;
  select * into e from wb.emails where wizard_id = w.id;
  if e.wizard_id is not null and e.email = em then
    update wb.emails set level = wb_email_set.level where wizard_id = w.id;
    return json_build_object('address', em, 'level', level, 'confirmed', e.confirmed);
  end if;
  insert into wb.emails (wizard_id, email, level, confirmed) values (w.id, em, level, false)
    on conflict (wizard_id) do update set email = excluded.email, level = excluded.level, confirmed = false,
      token = encode(extensions.gen_random_bytes(18), 'hex')
    returning * into e;
  insert into wb.outbox (to_email, subject, body, kind) values (em, 'Confirm your crow',
    format(E'Greetings, %s.\n\nA crow was asked to bring you news from the Wizard Blades. If that was you, confirm here:\n\nhttps://wizardblades.com/play/mail.html?t=%s&confirm=1\n\nIf it was not you, ignore this and no crow will trouble you again.', w.name, e.token), 'confirm');
  return json_build_object('address', em, 'level', level, 'confirmed', false);
end $$;

create or replace function public.wb_email_token(token text, confirm boolean default false, level text default null) returns json
language plpgsql security definer set search_path = '' as $$
declare e wb.emails;
begin
  if not wb.allow(wb.client(), 'mailtoken', 60, interval '1 hour') then perform wb.fail('Too many tries. Rest a while.'); end if;
  select * into e from wb.emails where wb.emails.token = wb_email_token.token;
  if e.wizard_id is null then perform wb.fail('That crow has flown. The link is old or wrong.'); end if;
  if level is not null and level not in ('none','bigbad','gazette','letters') then perform wb.fail('Unknown mail level.'); end if;
  update wb.emails set confirmed = confirmed or wb_email_token.confirm, level = coalesce(wb_email_token.level, wb.emails.level)
    where wizard_id = e.wizard_id returning * into e;
  return json_build_object('address', e.email, 'level', e.level, 'confirmed', e.confirmed);
end $$;

create or replace function public.wb_lost_spell(email text) returns json
language plpgsql security definer set search_path = '' as $$
declare e wb.emails; tok text;
begin
  if not wb.allow(wb.client(), 'lost', 5, interval '1 hour') then perform wb.fail('The crows need a rest. Try again in an hour.'); end if;
  select * into e from wb.emails where wb.emails.email = lower(trim(coalesce(wb_lost_spell.email, ''))) and confirmed;
  if e.wizard_id is not null and not exists (select 1 from wb.outbox o where o.to_email = e.email and o.kind = 'lost' and o.created_at > now() - interval '1 hour') then
    insert into wb.rekeys (wizard_id) values (e.wizard_id) returning wb.rekeys.token into tok;
    insert into wb.outbox (to_email, subject, body, kind) values (e.email, 'A new Spell of Return',
      format(E'Someone asked for a new Spell of Return for your wizard. If it was you, follow this link within a day:\n\nhttps://wizardblades.com/play/?rekey=%s\n\nYour old spell stops working once you do. If it was not you, ignore this.', tok), 'lost');
  end if;
  -- same answer either way, so nobody can test which addresses are members
  return json_build_object('ok', true);
end $$;

update wb.chronicle set text = replace(text, 'the owls complained', 'the crows complained') where text like '%the owls complained%';
