-- callable by: anon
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
