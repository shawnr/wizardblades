-- @-tags on the Notice Board (Shawn, Dec 19). Writing @Name in a notice's heading or message
-- tags that wizard: the notice is marked for them in the game (and lights the Board badge), and
-- if they chose "Letters too" it is listed in their daily bundle. Paper dragons stay private and
-- tag nobody. A notice tags at most econ.tag_max wizards. A snail-post tag waits for the snail.

update wb.config set value = value || '{"tag_max": 3}'::jsonb where key = 'econ';

create table wb.post_tags (
  post_id bigint not null references wb.posts(id) on delete cascade,
  wizard_id uuid not null references wb.wizards(id) on delete cascade,
  primary key (post_id, wizard_id)
);
create index post_tags_wizard on wb.post_tags (wizard_id);
alter table wb.post_tags enable row level security;
revoke all on wb.post_tags from public, anon, authenticated;

alter table wb.mailbag add column post_id bigint references wb.posts(id) on delete cascade;
alter table wb.mailbag add column ready_at timestamptz not null default now();
alter table wb.mailbag drop constraint mailbag_kind_check;
alter table wb.mailbag add constraint mailbag_kind_check check (kind in ('alert', 'letter', 'tag'));

-- the wizards a piece of text tags: @ then a wizard's whole name, any case, not followed by
-- a letter or digit (so @Al does not tag Alice). Two wizards with one name are both tagged.
create function wb.tags_in(t text) returns uuid[] language sql stable as $$
  select coalesce(array_agg(distinct z.id), '{}') from wb.wizards z
  where position('@' in t) > 0
    and t ~* ('@' || regexp_replace(z.name, '([.*+?^${}()|\[\]\\-])', '\\\1', 'g') || '($|[^[:alnum:]])')
$$;

-- a short taste of a notice, for the daily bundle
create function wb.snippet(h text, b text) returns text language sql immutable as $$
  select case when length(x) > 140 then rtrim(left(x, 139)) || '…' else x end
  from (select regexp_replace(trim(concat_ws(' - ', nullif(h, ''), nullif(b, ''))), '\s+', ' ', 'g') x) y
$$;

revoke all on function wb.tags_in(text), wb.snippet(text, text) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.wb_post(spell text, courier text, heading text, body text, signature text, to_id uuid DEFAULT NULL::uuid)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
declare w wb.wizards := wb.who(spell); h text := wb.clean(heading, 80); b text := wb.clean(body, 1000); s text := wb.clean(signature, 40);
        deliver timestamptz := now(); pin timestamptz; rcpt uuid; pid bigint; tagged uuid[];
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
  -- @Name on the open board tags that wizard: a mark in their game, and a line in their daily bundle
  if rcpt is null then
    tagged := array(select t from unnest(wb.tags_in(h || ' ' || b)) t where t <> w.id);
    if cardinality(tagged) > (wb.cfg('econ')->>'tag_max')::int then
      perform wb.fail(format('A notice can tag at most %s wizards.', wb.cfg('econ')->>'tag_max'));
    end if;
    insert into wb.post_tags (post_id, wizard_id) select pid, t from unnest(tagged) t;
    insert into wb.mailbag (wizard_id, kind, subject, body, post_id, ready_at)
      select e.wizard_id, 'tag', coalesce(nullif(s, ''), 'a wizard'), wb.snippet(h, b), pid, deliver
      from wb.emails e where e.wizard_id = any(tagged) and e.confirmed and e.level = 'letters';
  end if;
  return json_build_object('id', pid, 'deliver_at', deliver, 'tagged', coalesce(cardinality(tagged), 0));
end $$;

CREATE OR REPLACE FUNCTION wb.build_digests(at timestamp with time zone DEFAULT now())
 RETURNS integer
 LANGUAGE plpgsql
AS $$
declare r record; n int := 0; subs text[]; bodies text[]; letters int; tsig text[]; ttxt text[]; ntags int; total int; body text := '';
        awake boolean := extract(hour from at at time zone 'America/Los_Angeles') between 7 and 22;
begin
  -- nothing goes to wizards who stopped the mail (or the letters), and nothing waits past 3 days
  delete from wb.mailbag b where b.created_at < at - interval '3 days'
    or not exists (select 1 from wb.emails e where e.wizard_id = b.wizard_id and e.confirmed and e.level <> 'none'
                   and (b.kind = 'alert' or e.level = 'letters'))
    -- a notice the moderators hid takes its tags with it
    or b.kind = 'tag' and exists (select 1 from wb.posts p where p.id = b.post_id and p.hidden);
  for r in
    select e.wizard_id, e.email, e.token from wb.emails e
    where exists (select 1 from wb.mailbag b where b.wizard_id = e.wizard_id and b.ready_at <= at and (awake or b.urgent))
      and not exists (select 1 from wb.outbox o where o.to_email = e.email and o.kind = 'digest'
                      and wb.pacific_day(o.created_at) = wb.pacific_day(at))
    for update of e skip locked
  loop
    -- the one-hour warning leads, then the alerts in the order they came, then letters, then tags.
    -- A snail-post notice's tag waits until the snail arrives.
    with taken as (delete from wb.mailbag b where b.wizard_id = r.wizard_id and b.ready_at <= at returning b.*)
    select coalesce(array_agg(t.subject order by t.urgent desc, t.id) filter (where t.kind = 'alert'), '{}'),
           coalesce(array_agg(t.body order by t.urgent desc, t.id) filter (where t.kind = 'alert'), '{}'),
           count(*) filter (where t.kind = 'letter'),
           coalesce(array_agg(t.subject order by t.id) filter (where t.kind = 'tag'), '{}'),
           coalesce(array_agg(t.body order by t.id) filter (where t.kind = 'tag'), '{}')
      into subs, bodies, letters, tsig, ttxt from taken t;
    if letters > 0 then
      subs := subs || case when letters = 1 then 'A paper dragon has landed on your tower'
                           else letters || ' paper dragons have landed on your tower' end;
      bodies := bodies || (case when letters = 1 then 'A sealed letter is' else letters || ' sealed letters are' end
                           || E' waiting for you at your tower.\n\nhttps://wizardblades.com/play/');
    end if;
    ntags := coalesce(cardinality(tsig), 0);
    if ntags = 1 then
      subs := subs || (tsig[1] || ' tagged you on the Notice Board');
      bodies := bodies || ('"' || ttxt[1] || E'"\n\nhttps://wizardblades.com/play/');
    elsif ntags > 1 then
      subs := subs || ('You were tagged ' || ntags || ' times on the Notice Board');
      select string_agg(format('%s: "%s"', tsig[i], ttxt[i]), E'\n\n' order by i)
             || case when ntags > 8 then format(E'\n\n...and %s more.', ntags - 8) else '' end
             || E'\n\nhttps://wizardblades.com/play/'
        into body from generate_series(1, least(ntags, 8)) i;
      bodies := bodies || body;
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

CREATE OR REPLACE FUNCTION public.wb_world(spell text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
declare w wb.wizards := wb.who(spell);
begin
  if w.id is null then return wb.denied(); end if;
  perform wb.invasion_tick();
  return json_build_object(
    'now', now(),
    'towers', (select coalesce(json_agg(json_build_object('id', z.id, 'name', z.name, 'title', z.title, 'look', z.look, 'x', t.x, 'y', t.y, 'you', z.id = w.id,
                 'floors', (select count(*) from wb.floors f where f.wizard_id = t.wizard_id),
                 -- the floor kinds, bottom up, so the map's mini tower can echo the real one
                 'kinds', (select coalesce(json_agg(f.kind order by f.idx), '[]') from wb.floors f where f.wizard_id = t.wizard_id))), '[]')
               from wb.towers t join wb.wizards z on z.id = t.wizard_id),
    'wizards', (select count(*) from wb.wizards),
    'attacks', wb.attacks_view(w.id), 'bigbad', wb.bigbad_view(w.id), 'reach', case when exists (select 1 from wb.towers t where t.wizard_id = w.id) then round(wb.reach(w.id)::numeric) end,
    'posts', (select coalesce(json_agg(p order by p.pinned desc, p.at desc), '[]') from (
               select p.id, p.courier, p.heading, p.body, p.signature, p.deliver_at as at,
                      (p.pinned_until is not null and p.pinned_until > now()) as pinned,
                      exists (select 1 from wb.flags f where f.post_id = p.id and f.wizard_id = w.id) as flagged,
                      exists (select 1 from wb.post_tags g where g.post_id = p.id and g.wizard_id = w.id) as tagged
               from wb.posts p where p.to_wizard is null and not p.hidden and p.deliver_at <= now()
               order by p.deliver_at desc limit 60) p),
    'letters', (select coalesce(json_agg(p order by p.at desc), '[]') from (
               select p.id, p.heading, p.body, p.signature, p.deliver_at as at
               from wb.posts p where p.to_wizard = w.id and not p.hidden and p.deliver_at <= now()
               order by p.deliver_at desc limit 30) p),
    'pending', (select count(*) from wb.posts p where p.wizard_id = w.id and p.deliver_at > now()),
    'chronicle', (select coalesce(json_agg(ch order by ch.at desc), '[]') from (
               select c.at, c.text from wb.chronicle c where c.at <= now() and not wb.tower_news(c.kind) order by c.at desc limit 40) ch)
  );
end $$;
