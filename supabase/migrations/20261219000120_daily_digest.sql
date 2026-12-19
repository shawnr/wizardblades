-- The crows fly once a day: every automated email (Big Bad alerts, paper dragon notes)
-- waits in wb.mailbag, and a wizard gets at most one bundle a day (Pacific), which carries
-- everything that is waiting. Mail a wizard asks for (confirm your crow, a Spell of Return)
-- still goes straight out and does not count.
-- Bundles go out from 7 AM to 10:59 PM Pacific. Only the one-hour Big Bad warning may wake
-- the crows at night, since it is no use the next morning.

create table wb.mailbag (
  id bigint generated always as identity primary key,
  wizard_id uuid not null references wb.wizards(id) on delete cascade,
  kind text not null check (kind in ('alert', 'letter')),
  urgent boolean not null default false,
  subject text not null,
  body text not null,
  created_at timestamptz not null default now()
);
create index mailbag_wizard on wb.mailbag (wizard_id);
alter table wb.mailbag enable row level security;
revoke all on wb.mailbag from public, anon, authenticated;

-- queue one alert for everyone who asked for it; it goes out in their next bundle
create or replace function wb.send_alert(kind text, subject text, body text) returns int language plpgsql as $$
declare n int;
begin
  insert into wb.mailbag (wizard_id, kind, urgent, subject, body)
    select e.wizard_id, 'alert', send_alert.kind = 'hour', subject, body
    from wb.emails e where e.confirmed and e.level in ('bigbad', 'letters') and send_alert.kind = any(e.alerts);
  get diagnostics n = row_count;
  return n;
end $$;

-- Bundle up the mailbag: one email per wizard per Pacific day. Returns how many bundles it made.
-- Called by wb_outbox_take, so every crow run (each 15 minutes) bundles first, then sends.
create function wb.build_digests(at timestamptz default now()) returns int language plpgsql as $$
declare r record; n int := 0; subs text[]; bodies text[]; letters int; total int; body text := '';
        awake boolean := extract(hour from at at time zone 'America/Los_Angeles') between 7 and 22;
begin
  -- nothing goes to wizards who stopped the mail (or the letters), and nothing waits past 3 days
  delete from wb.mailbag b where b.created_at < at - interval '3 days'
    or not exists (select 1 from wb.emails e where e.wizard_id = b.wizard_id and e.confirmed and e.level <> 'none'
                   and (b.kind <> 'letter' or e.level = 'letters'));
  for r in
    select e.wizard_id, e.email, e.token from wb.emails e
    where exists (select 1 from wb.mailbag b where b.wizard_id = e.wizard_id and (awake or b.urgent))
      and not exists (select 1 from wb.outbox o where o.to_email = e.email and o.kind = 'digest'
                      and wb.pacific_day(o.created_at) = wb.pacific_day(at))
    for update of e skip locked
  loop
    -- the one-hour warning leads, then the alerts in the order they came, then the letters
    with taken as (delete from wb.mailbag b where b.wizard_id = r.wizard_id returning b.*)
    select coalesce(array_agg(t.subject order by t.urgent desc, t.id) filter (where t.kind = 'alert'), '{}'),
           coalesce(array_agg(t.body order by t.urgent desc, t.id) filter (where t.kind = 'alert'), '{}'),
           count(*) filter (where t.kind = 'letter')
      into subs, bodies, letters from taken t;
    if letters > 0 then
      subs := subs || case when letters = 1 then 'A paper dragon has landed on your tower'
                           else letters || ' paper dragons have landed on your tower' end;
      bodies := bodies || (case when letters = 1 then 'A sealed letter is' else letters || ' sealed letters are' end
                           || E' waiting for you at your tower.\n\nhttps://wizardblades.com/play/');
    end if;
    total := coalesce(array_length(subs, 1), 0);
    if total = 0 then continue; end if;
    if total = 1 then body := bodies[1];
    else
      select format(E'The crows bring %s messages today.\n\n', total)
             || string_agg('~~~ ' || subs[i] || E' ~~~\n\n' || bodies[i], E'\n\n\n' order by i)
        into body from generate_series(1, total) i;
    end if;
    insert into wb.outbox (to_email, subject, body, kind) values (r.email,
      subs[1] || case when total > 1 then format(' (and %s more)', total - 1) else '' end,
      body || format(E'\n\nThe crows fly at most once a day. Anything else waits for the next bundle.\nTo change which mail the crows bring, or stop them: https://wizardblades.com/play/mail.html?t=%s', r.token),
      'digest');
    n := n + 1;
  end loop;
  return n;
end $$;

-- every crow run bundles the mailbag first, then takes what is ready to send
create or replace function public.wb_outbox_take(n integer default 20) returns setof wb.outbox
language plpgsql security definer set search_path = '' as $$
declare room int;
begin
  perform wb.build_digests();
  select 95 - count(*) into room from wb.outbox o where o.sent_at > now() - interval '1 day';
  return query
    update wb.outbox o set claimed_at = now(), attempts = o.attempts + 1
    where o.id in (
      select q.id from wb.outbox q
      where q.sent_at is null and q.attempts < 5
        and (q.claimed_at is null or q.claimed_at < now() - interval '10 minutes')
      order by (q.kind = 'lost') desc, q.id   -- a wizard locked out of their tower goes first
      limit greatest(0, least(n, room))
      for update skip locked)
    returning o.*;
end $$;

-- a paper dragon puts a note in the mailbag; several in a day become one line in the bundle
CREATE OR REPLACE FUNCTION public.wb_post(spell text, courier text, heading text, body text, signature text, to_id uuid DEFAULT NULL::uuid)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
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
    insert into wb.mailbag (wizard_id, kind, subject, body)
      select e.wizard_id, 'letter', 'A paper dragon has landed on your tower', 'A sealed letter is waiting for you at your tower.'
      from wb.emails e where e.wizard_id = rcpt and e.confirmed and e.level = 'letters';
  end if;
  return json_build_object('id', pid, 'deliver_at', deliver);
end $$;;

revoke all on function wb.build_digests(timestamptz) from public, anon, authenticated;
