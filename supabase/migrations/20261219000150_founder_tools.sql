-- Founder tools for launch (Shawn's answers in the pre-release checklist, Dec 19):
-- a flag on a notice sends the founder a crow; every new wizard does too, so abuse is
-- easy to spot. The bench (public.wb_founder) lists flagged notices to keep or remove,
-- posts announcements to the Chronicle, and makes a new-spell link for a wizard who lost
-- their words. A wizard with no crow can light a distress beacon (public.wb_plea) from
-- the front page, which reaches the founder too. The founder's address is wb.config
-- 'founder_email', set from the bench ("Send crows to me"); with none set, nothing is sent.

-- a crow for the founder, if the founder has said where to send it
CREATE OR REPLACE FUNCTION wb.tell_founder(subject text, body text)
 RETURNS boolean
 LANGUAGE plpgsql
AS $function$
declare em text := nullif(wb.cfg('founder_email') #>> '{}', '');
begin
  if em is null then return false; end if;
  insert into wb.outbox (to_email, subject, body, kind) values (em, subject, body, 'founder');
  return true;
end $function$;

CREATE OR REPLACE FUNCTION public.wb_flag(spell text, post_id bigint)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); n int; fresh int; fp wb.posts;
begin
  if w.id is null then return wb.denied(); end if;
  if not exists (select 1 from wb.posts p where p.id = wb_flag.post_id and p.deliver_at <= now()
                 and (p.to_wizard is null or p.to_wizard = w.id)) then
    perform wb.fail('There is no such notice to flag.');
  end if;
  if not wb.allow(w.id::text, 'flag', 30, interval '1 hour') then perform wb.fail('That is a lot of flags. Rest your arm a while.'); end if;
  insert into wb.flags (post_id, wizard_id) values (post_id, w.id) on conflict do nothing;
  get diagnostics fresh = row_count;
  select count(*) into n from wb.flags f where f.post_id = wb_flag.post_id;
  update wb.posts p set flags = n, hidden = (n >= 3) or p.hidden where p.id = wb_flag.post_id;
  if fresh > 0 then
    select * into fp from wb.posts x where x.id = wb_flag.post_id;
    perform wb.tell_founder('A notice was flagged',
      format(E'%s flagged a notice on the board%s.\n\n%s\n%s\n  %s\n\nFlags so far: %s%s. Open the Founder''s bench in the game to keep it or remove it.',
        w.name, case when fp.to_wizard is not null then ' (a private letter)' else '' end,
        coalesce(nullif(fp.heading, ''), '(no heading)'), fp.body, coalesce(nullif(fp.signature, ''), '(unsigned)'),
        n, case when n >= 3 then ' (hidden until you decide)' else '' end));
  end if;
  return json_build_object('flags', n);
end $function$;

CREATE OR REPLACE FUNCTION public.wb_join(card text, name text, look jsonb, hold text DEFAULT NULL::text, early text DEFAULT NULL::text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  perform wb.tell_founder(format('A new wizard: %s %s', nm, ttl),
    format(E'%s %s just came through the gate. They are in the Chronicle now.\n\nIf you do not know who this is, the Founder''s bench can tell you more.', nm, ttl));
  return json_build_object('id', wid, 'spell', sp, 'title', ttl);
end $function$;

-- the founder's levers that aren't about battles; the same key and the same lock as wb_bench
CREATE OR REPLACE FUNCTION public.wb_founder(spell text, early text, act text DEFAULT 'look'::text, post bigint DEFAULT NULL::bigint, words text DEFAULT NULL::text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); em text; t text; who wb.wizards; n int; tok text; link text;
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
  elsif act <> 'look' then
    perform wb.fail('The bench has no lever by that name.');
  end if;
  return json_build_object(
    'mail_to', wb.cfg('founder_email') #>> '{}',
    'link', link, 'for', case when who.id is not null then who.name || coalesce(' ' || nullif(who.title, ''), '') end,
    'flagged', coalesce((select json_agg(json_build_object('id', p.id, 'heading', p.heading, 'body', p.body, 'signature', p.signature,
                   'flags', p.flags, 'hidden', p.hidden, 'at', p.created_at, 'by', a.name, 'letter', p.to_wizard is not null) order by p.created_at desc)
                 from wb.posts p left join wb.wizards a on a.id = p.wizard_id where p.flags > 0), '[]'));
end $function$;

-- a wizard who lost their words and left no crow: the founder hears of it
CREATE OR REPLACE FUNCTION public.wb_plea(name text, note text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare nm text := wb.clean(name, 40); nt text := wb.clean(note, 300);
begin
  if nm = '' then perform wb.fail('The beacon needs a name to shout.'); end if;
  if nt = '' then perform wb.fail('Say how the founder can find you: a phone, an address, a pigeon.'); end if;
  if not wb.allow(wb.client(), 'plea', 3, interval '1 hour') or not wb.allow('all', 'plea', 30, interval '1 day') then
    perform wb.fail('The beacon is still smoking. Try again in an hour.');
  end if;
  perform wb.tell_founder(format('A distress beacon: %s', nm),
    format(E'Someone lit the distress beacon on the front page.\n\nWizard: %s\nHow to reach them: %s\n\nIf you know them, open the Founder''s bench and make a new-spell link for that name, then send it to them.', nm, nt));
  return json_build_object('ok', true);
end $function$;

revoke all on function wb.tell_founder(text, text) from public, anon, authenticated;
revoke all on function public.wb_founder(text, text, text, bigint, text) from public, anon, authenticated;
grant execute on function public.wb_founder(text, text, text, bigint, text) to anon;
revoke all on function public.wb_plea(text, text) from public, anon, authenticated;
grant execute on function public.wb_plea(text, text) to anon;
