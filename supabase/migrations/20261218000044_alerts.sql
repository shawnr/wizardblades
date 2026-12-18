-- Batch 3c of the Dec 18 code review follow-up: the Emergency Wizard Broadcast System.
-- The "Big Bad" mail level becomes opt-in alerts styled like a phone emergency alert: the forecast,
-- a one-hour warning, and the result. At most three a week each. The Weekly Gazette goes away.

alter table wb.emails add column alerts text[] not null default '{forecast,hour,result}';
update wb.emails set level = 'bigbad' where level = 'gazette';
alter table wb.emails drop constraint emails_level_check;
alter table wb.emails add constraint emails_level_check check (level in ('none', 'bigbad', 'letters'));
alter table wb.emails add constraint emails_alerts_check check (alerts <@ array['forecast', 'hour', 'result']);

-- which alerts have gone out for each Big Bad; the ones already over need none
alter table wb.bigbads add column alerted text[] not null default '{}';
update wb.bigbads set alerted = '{forecast,hour,result}' where outcome is not null;

-- advice for the alerts, picked at random
create table wb.alert_advice (id serial primary key, text text not null);
alter table wb.alert_advice enable row level security;
revoke all on wb.alert_advice from public, anon, authenticated;
insert into wb.alert_advice (text) values
  ('Shelter your teapots.'), ('Secure all loose hats.'), ('Do not make eye contact with the soup.'),
  ('Bring the washing in. Bring the goose in. Leave the washing out, actually, the goose needs the room.'),
  ('Count your apprentices. Count them again. One of them is a coat stand.'), ('Fill the bathtub with Tea, just in case.'),
  ('Locate your nearest exit, and your second-nearest biscuit.'), ('Practise your most heroic pose.'),
  ('Do not, under any circumstances, read the small print on the curse.'), ('Tie down anything that might wander off, including Gerald.'),
  ('Charge your wand. If your wand does not charge, apologise to it.'), ('Stay calm. Panic is for after the Big Bad.');

create function wb.alert_time(at timestamptz) returns text language sql stable as $$
  select to_char(l, 'FMDay "the" FMDDth "of" FMMonth "at" FMHH12:MI ') || case when extract(hour from l) < 12 then 'AM' else 'PM' end || ', Pacific'
  from (select at at time zone 'America/Los_Angeles' as l) x
$$;

-- queue one alert to everyone who asked for it
create function wb.send_alert(kind text, subject text, body text) returns int language plpgsql as $$
declare n int;
begin
  insert into wb.outbox (to_email, subject, body, kind)
    select e.email, subject,
           body || format(E'\n\nTo change which alerts the crows bring, or stop them: https://wizardblades.com/play/mail.html?t=%s', e.token), 'alert'
    from wb.emails e where e.confirmed and e.level in ('bigbad', 'letters') and kind = any(e.alerts);
  get diagnostics n = row_count;
  return n;
end $$;

create function wb.bigbad_alerts() returns void language plpgsql as $$
declare b wb.bigbads; v wb.bigbad_variants; k wb.bigbad_kinds; adv text; head text := E'*** EMERGENCY WIZARD BROADCAST SYSTEM ***\n';
        link text := E'\n\nhttps://wizardblades.com/play/';
begin
  for b in select * from wb.bigbads x where x.drill_by is null and not x.drill
             and (x.outcome is not null and not 'result' = any(x.alerted)
                  or x.outcome is null and x.arrives_at > now() and (not 'forecast' = any(x.alerted) or not 'hour' = any(x.alerted) and x.arrives_at <= now() + interval '1 hour'))
           for update skip locked loop
    select * into v from wb.bigbad_variants where key = b.variant;
    select * into k from wb.bigbad_kinds where key = v.kind;
    select text into adv from wb.alert_advice order by random() limit 1;
    if b.outcome is not null then
      perform wb.send_alert('result',
        case b.outcome when 'rout' then 'ALL CLEAR: ' when 'standoff' then 'STAND DOWN (MOSTLY): ' else 'CLEAN-UP IN AISLE EVERYWHERE: ' end || v.name,
        head || case b.outcome when 'rout' then E'ALL CLEAR. The danger has passed.\n\n' || format(v.rout, coalesce((select name from wb.wizards where id = b.hero), 'Nobody in particular'))
                                    || E'\n\nEvery wizard who was around gets triple Mana, Lore, Odd Things and a victory feast: every floor works 15% better for a day.'
                               when 'standoff' then E'STAND DOWN. Nobody won, but nobody minded much.\n\n' || v.standoff
                                    || E'\n\nEvery wizard who was around gets the usual Mana and 2 Odd Things, and one floor left Untidy.'
                               else E'THE BIG BAD GOT THE BETTER OF US.\n\n' || v.mess
                                    || E'\n\nEvery wizard who was around gets a little Mana and a mess to tidy. Mops are in the cupboard.' end
             || E'\n\nCome and see the replay:' || link);
      update wb.bigbads set alerted = alerted || array['forecast', 'hour', 'result'] where id = b.id;
    elsif b.arrives_at <= now() + interval '1 hour' then
      perform wb.send_alert('hour', 'ONE HOUR WARNING: ' || v.name,
        head || format(E'THIS IS NOT A DRILL. %s arrives in about an hour, on %s.\n\n%s\n\nThe siege lasts 15 minutes, in five waves. Your plan casts its spells even if you look away, but wizards who are there can cast an extra spell every wave. The siege chat is open.\n\n%s',
                       v.name, wb.alert_time(b.arrives_at), k.hint, adv) || link);
      update wb.bigbads set alerted = alerted || array['forecast', 'hour'] where id = b.id;
    else
      perform wb.send_alert('forecast', 'EMERGENCY WIZARD BROADCAST: ' || v.name || ' forecast',
        head || format(E'THIS IS NOT A DRILL. %s is forecast for %s.\n\n%s\n\n%s\n\nPledge Mana to the Ward, plan your spells, and tell your friends.',
                       v.name, wb.alert_time(b.arrives_at), k.hint, adv) || link
             || E'\n\nThis has been a test of the Emergency Wizard Broadcast System. Had this been an actual emergency, you would have been told to put the kettle on. It is an actual emergency. Put the kettle on.');
      update wb.bigbads set alerted = alerted || array['forecast'] where id = b.id;
    end if;
  end loop;
end $$;
revoke all on function wb.alert_time(timestamptz), wb.send_alert(text, text, text), wb.bigbad_alerts() from public, anon, authenticated;

-- the battle tick sends the alerts that are due
create or replace function wb.invasion_tick(force boolean default false)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare v wb.invasions; b wb.bigbads; slots int; pending int; e jsonb := wb.cfg('econ'); i int; nwaves int := (wb.cfg('econ')->>'siege_waves')::int;
begin
  if not wb.towers_open() then return; end if;
  if not force and wb.clock_alive() then return; end if;   -- the clock has it
  -- one tick at a time; if another request is already ticking, this one doesn't wait for it
  if not pg_try_advisory_xact_lock(4242) then return; end if;
  -- a band whose towers have all gone (a wizard started over) wanders off, and the help sent to meet it goes home
  update wb.towers t set mana = t.mana + p.mana, blades = t.blades + p.blades
    from wb.pledges p join wb.invasions i on i.id = p.invasion_id
    where p.wizard_id = t.wizard_id and i.outcome is null and i.targets is not null
      and not exists (select 1 from wb.towers x where x.wizard_id = any(i.targets));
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
  perform wb.bigbad_alerts();   -- the Emergency Wizard Broadcast System
end $function$;
-- choosing the alerts
drop function public.wb_email_set(text, text, text);
create or replace function public.wb_email_set(spell text, email text, level text, alerts text[] default null) returns json
language plpgsql security definer set search_path = '' as $$
declare w wb.wizards := wb.who(spell); em text := lower(trim(coalesce(email, ''))); e wb.emails;
begin
  if w.id is null then return wb.denied(); end if;
  if level not in ('none','bigbad','letters') then perform wb.fail('Unknown mail level.'); end if;
  if alerts is not null and not (alerts <@ array['forecast', 'hour', 'result']) then perform wb.fail('Unknown alert.'); end if;
  if em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(em) > 200 then perform wb.fail('That does not look like an email address.'); end if;
  if not wb.allow(w.id::text, 'email', 5, interval '1 hour') then perform wb.fail('The crows need a rest. Try again in an hour.'); end if;
  select * into e from wb.emails where wizard_id = w.id;
  if e.wizard_id is not null and e.email = em then
    update wb.emails set level = wb_email_set.level, alerts = coalesce(wb_email_set.alerts, wb.emails.alerts) where wizard_id = w.id returning * into e;
    return json_build_object('address', em, 'level', level, 'confirmed', e.confirmed, 'alerts', e.alerts);
  end if;
  insert into wb.emails (wizard_id, email, level, confirmed, alerts) values (w.id, em, level, false, coalesce(alerts, '{forecast,hour,result}'))
    on conflict (wizard_id) do update set email = excluded.email, level = excluded.level, confirmed = false, alerts = coalesce(wb_email_set.alerts, wb.emails.alerts),
      token = encode(extensions.gen_random_bytes(18), 'hex')
    returning * into e;
  if not wb.allow('to:' || em, 'confirm', 3, interval '1 day') then perform wb.fail('That address has had enough crows for today.'); end if;
  insert into wb.outbox (to_email, subject, body, kind) values (em, 'Confirm your crow',
    format(E'Greetings, %s.\n\nA crow was asked to bring you news from the Wizard Blades. If that was you, confirm here:\n\nhttps://wizardblades.com/play/mail.html?t=%s&confirm=1\n\nIf it was not you, ignore this and no crow will trouble you again.', w.name, e.token), 'confirm');
  return json_build_object('address', em, 'level', level, 'confirmed', false, 'alerts', e.alerts);
end $$;
revoke all on function public.wb_email_set(text, text, text, text[]) from public, anon, authenticated;
grant execute on function public.wb_email_set(text, text, text, text[]) to anon;

create or replace function public.wb_email_token(token text, confirm boolean default false, level text default null) returns json
language plpgsql security definer set search_path = '' as $$
declare e wb.emails;
begin
  if not wb.allow(wb.client(), 'mailtoken', 60, interval '1 hour') then perform wb.fail('Too many tries. Rest a while.'); end if;
  select * into e from wb.emails where wb.emails.token = wb_email_token.token;
  if e.wizard_id is null then perform wb.fail('That crow has flown. The link is old or wrong.'); end if;
  if level is not null and level not in ('none','bigbad','letters') then perform wb.fail('Unknown mail level.'); end if;
  update wb.emails set confirmed = confirmed or wb_email_token.confirm, level = coalesce(wb_email_token.level, wb.emails.level)
    where wizard_id = e.wizard_id returning * into e;
  return json_build_object('address', e.email, 'level', e.level, 'confirmed', e.confirmed, 'alerts', e.alerts);
end $$;
create or replace function public.wb_me(spell text) returns json
language plpgsql security definer set search_path = '' as $$
declare w wb.wizards := wb.who(spell); t wb.towers; e wb.emails;
begin
  if w.id is null then return wb.denied(); end if;
  select * into t from wb.towers where wizard_id = w.id;
  select * into e from wb.emails where wizard_id = w.id;
  return json_build_object('id', w.id, 'name', w.name, 'title', w.title, 'look', w.look, 'no_pranks', w.no_pranks,
    'stats', wb.stats(w.look), 'created_at', w.created_at, 'free_until', w.created_at + interval '48 hours',
    'look_at', w.look_changed_at, 'school_at', w.school_changed_at,
    'tower', case when t.wizard_id is null then null else json_build_object('x', t.x, 'y', t.y) end,
    'email', case when e.wizard_id is null then null else json_build_object('address', e.email, 'level', e.level, 'confirmed', e.confirmed, 'alerts', e.alerts) end);
end $$;