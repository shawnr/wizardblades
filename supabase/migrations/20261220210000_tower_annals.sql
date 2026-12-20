-- The tower annals: at the end of every game month, a packet of notes for each tower, kept for good.
-- The Tomes of History (one volume per game year) are written from these, so the raw diary pages can
-- still go after 30 days. Notes are facts and quotations, not prose: who came and went, loves and
-- quarrels, crazes and colds, pets and hard times, the tower's happenings, battles, floors built,
-- the wizard's own deeds, and each apprentice's best few diary pages.

create table wb.annals (
  wizard_id uuid not null references wb.towers(wizard_id) on delete cascade,
  year int not null,                     -- the wizards' calendar (wb.game_date)
  month int not null check (month between 1 and 12),
  first_day date not null,               -- game days, as diary pages store them
  last_day date not null,
  notes jsonb not null,
  made_at timestamptz not null default now(),
  primary key (wizard_id, year, month)
);
alter table wb.annals enable row level security;
alter table wb.annals alter column notes set compression pglz;

insert into wb.config (key, value) values ('annals', '{"quotes": 4, "per_run": 3, "lines": 60}')
on conflict (key) do nothing;

-- a stored game day (a date counted from clock.base) on the wizards' calendar
CREATE OR REPLACE FUNCTION wb.cal_of(d date)
 RETURNS date
 LANGUAGE sql
 STABLE
AS $function$
  select wb.game_date(wb.game_day_n(d))
$function$;

-- the stored game days a calendar month covers
CREATE OR REPLACE FUNCTION wb.month_days(y int, m int, out d0 date, out d1 date)
 LANGUAGE sql
 STABLE
AS $function$
  select (c->>'base')::date + (make_date(y, m, 1) - make_date(coalesce((c->>'year')::int, 1), 1, 1)),
         (c->>'base')::date + ((make_date(y, m, 1) + interval '1 month')::date - 1 - make_date(coalesce((c->>'year')::int, 1), 1, 1))
  from (select wb.cfg('clock') c) x
$function$;

-- everything worth telling about one tower, from game day d0 to d1
CREATE OR REPLACE FUNCTION wb.annal_notes(wid uuid, d0 date, d1 date)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$
  with k as (select wb.cfg('annals') c),
  folk as (select a.* from wb.apprentices a where a.wizard_id = wid and wb.game_day(a.joined_at) <= d1),
  t0 as (select wb.game_start(d0) s, wb.game_start(d1 + 1) e)
  select jsonb_build_object(
    'tower', (select jsonb_build_object('wizard', w.name, 'title', w.title, 'school', w.look->>'school', 'founded', wb.game_day(t.placed_at),
                       'floors', (select count(*) from wb.floors f where f.wizard_id = wid))
              from wb.wizards w join wb.towers t on t.wizard_id = w.id where w.id = wid),
    'from', d0, 'to', d1,
    -- who lives here, as they are now; the newcomers say where they came from
    'folk', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'name', a.name, 'joined', wb.game_day(a.joined_at),
                     'likes', a.likes, 'fear', a.fear, 'dream', a.goal, 'strength', a.strength, 'weakness', a.weakness,
                     'home', a.home, 'before', a.before, 'why', a.why, 'quirk', a.quirk, 'condition', a.condition,
                     'floor', (select f.kind from wb.floors f where f.wizard_id = wid and f.idx = (wb.apprentice_floor(a.id)).idx),
                     'away', a.away_since is not null) order by a.id), '[]') from folk a),
    -- the life story lines they earned this month
    'story', (select coalesce(jsonb_agg(jsonb_build_object('who', a.name, 'day', (s->>'day')::date, 'text', s->>'text') order by s->>'day'), '[]')
              from folk a cross join jsonb_array_elements(a.story) s where (s->>'day')::date between d0 and d1),
    -- colds, crazes, squabbles, rivalries, love, letters, hard times and pets: the first and last day of each
    'marks', (select coalesce(jsonb_agg(jsonb_build_object('who', a.name, 'day', m.day, 'kind', m.kind, 'key', m.key,
                     'what', coalesce(e.extra->>'name', e.memo), 'step', m.step, 'of', m.len, 'other', o.name,
                     'other_tower', case when o.wizard_id <> wid then ow.name end, 'role', m.role, 'place', m.place) order by m.day, a.id), '[]')
              from wb.life_marks m join folk a on a.id = m.apprentice_id join wb.life_events e on e.key = m.key
              left join wb.apprentices o on o.id = m.other left join wb.wizards ow on ow.id = o.wizard_id
              where m.day between d0 and d1 and (m.step = 1 or m.step = m.len) and m.kind <> all (array['meet', 'visit'])),
    'bonds', (select coalesce(jsonb_agg(jsonb_build_object('a', x.name, 'b', y.name, 'kind', b.kind, 'since', b.since, 'promised', b.promised,
                     'b_tower', case when y.wizard_id <> wid then yw.name end) order by b.since), '[]')
              from wb.bonds b join wb.apprentices x on x.id = b.a join wb.apprentices y on y.id = b.b left join wb.wizards yw on yw.id = y.wizard_id
              where (x.wizard_id = wid or y.wizard_id = wid) and (b.since between d0 and d1 or b.promised between d0 and d1)),
    -- the tower's days: happenings, and what crazes led to
    'days', (select coalesce(jsonb_agg(jsonb_build_object('day', t.day, 'happening', e.memo, 'fallout', f.extra->'fallout'->t.fallout_n->>'c') order by t.day), '[]')
             from wb.tower_days t left join wb.life_events e on e.key = t.happening left join wb.life_events f on f.key = t.fallout
             where t.wizard_id = wid and t.day between d0 and d1 and (t.happening is not null or t.fallout is not null)),
    'visitors', (select coalesce(jsonb_agg(jsonb_build_object('day', v.day, 'who', a.name, 'from', w.name, 'why', v.reason) order by v.day), '[]')
                 from wb.app_visits v join wb.apprentices a on a.id = v.apprentice_id join wb.wizards w on w.id = a.wizard_id
                 where v.host = wid and v.day between d0 and d1),
    -- the wizard's own doings
    'floors', (select coalesce(jsonb_agg(jsonb_build_object('day', wb.game_day(f.built_at), 'floor', f.idx, 'kind', f.kind, 'name', wb.floor_name(f.kind)) order by f.idx), '[]')
               from wb.floors f, t0 where f.wizard_id = wid and f.built_at >= t0.s and f.built_at < t0.e),
    'battles', (select coalesce(jsonb_agg(x.j order by x.at), '[]') from (
                  select v.arrives_at at, jsonb_build_object('day', wb.game_day(v.arrives_at), 'kind', 'attack', 'foe', fo.name, 'outcome', v.outcome,
                         'hero', (select h.name from wb.wizards h where h.id = v.hero), 'messy_floors', coalesce(cardinality(r.mess_floors), 0)) j
                  from wb.raids r join wb.invasions v on v.id = r.invasion_id join wb.foes fo on fo.key = v.foe, t0
                  where r.wizard_id = wid and not v.drill and v.outcome is not null and v.arrives_at >= t0.s and v.arrives_at < t0.e
                  union all
                  select b.arrives_at, jsonb_build_object('day', wb.game_day(b.arrives_at), 'kind', 'big bad', 'foe', bw.name, 'outcome', b.outcome,
                         'hero', (select h.name from wb.wizards h where h.id = b.hero), 'messy_floors', coalesce(cardinality(r.mess_floors), 0))
                  from wb.bigbad_raids r join wb.bigbads b on b.id = r.bigbad_id cross join lateral wb.bb_words(b) bw, t0
                  where r.wizard_id = wid and b.drill_by is null and b.outcome is not null and b.arrives_at >= t0.s and b.arrives_at < t0.e) x),
    'help_sent', (select coalesce(jsonb_agg(jsonb_build_object('day', wb.game_day(v.arrives_at), 'foe', fo.name, 'mana', round(p.mana), 'blades', round(p.blades)) order by v.arrives_at), '[]')
                  from wb.pledges p join wb.invasions v on v.id = p.invasion_id join wb.foes fo on fo.key = v.foe, t0
                  where p.wizard_id = wid and not v.drill and v.arrives_at >= t0.s and v.arrives_at < t0.e and not (wid = any(coalesce(v.targets, '{}')))),
    'gifts', (select coalesce(jsonb_agg(jsonb_build_object('day', wb.game_day(s.at), 'item', i.name, 'to', tw.name) order by s.at), '[]')
              from wb.sent_items s join wb.shop_items i on i.key = s.item join wb.wizards tw on tw.id = s.to_id, t0
              where s.from_id = wid and s.at >= t0.s and s.at < t0.e),
    'posts', (select coalesce(jsonb_agg(jsonb_build_object('day', wb.game_day(p.created_at), 'heading', p.heading, 'body', p.body, 'signature', p.signature) order by p.created_at), '[]')
              from wb.posts p, t0 where p.wizard_id = wid and p.to_wizard is null and not p.hidden and p.created_at >= t0.s and p.created_at < t0.e),
    -- the tower log and the world's news that month
    'log', (select coalesce(jsonb_agg(jsonb_build_object('day', wb.game_day(c.at), 'kind', c.kind, 'text', c.text) order by c.at), '[]') from (
              select c.* from wb.chronicle c, t0 where c.at >= t0.s and c.at < t0.e
                and (c.wizard_id = wid or c.kind in ('bigbad', 'announce', 'milestone'))
              order by c.at limit (select (c->>'lines')::int from k)) c),
    -- in their own words: the pages with the most in them
    'pages', (select coalesce(jsonb_agg(jsonb_build_object('who', x.name, 'day', x.day, 'text', x.text) order by x.day, x.name), '[]') from (
                select a.name, d.day, d.text, row_number() over (partition by a.id order by (d.memo is not null) desc, (d.tone <> 'meh') desc, length(d.text) desc, d.day) rn
                from wb.diary d join folk a on a.id = d.apprentice_id where d.day between d0 and d1) x
              where x.rn <= (select (c->>'quotes')::int from k))
  )
$function$;

-- write the notes for every month that has ended (a day's grace, so the Scribe has caught up)
CREATE OR REPLACE FUNCTION wb.write_annals(upto timestamptz DEFAULT now())
 RETURNS integer
 LANGUAGE plpgsql
AS $function$
declare k jsonb := wb.cfg('annals'); last date := wb.game_day(upto) - 2; t record; cd date; m record; n int := 0; done int;
begin
  if wb.game_day_n(last) is null then return 0; end if;
  for t in select x.wizard_id, x.placed_at from wb.towers x where exists (select 1 from wb.apprentices a where a.wizard_id = x.wizard_id) loop
    done := 0;
    -- from the month the tower was founded (or Day 1) to the last month that has ended
    cd := date_trunc('month', coalesce(wb.cal_of(greatest(wb.game_day(t.placed_at), (wb.cfg('clock')->>'base')::date)), wb.game_date(1)))::date;
    while done < coalesce((k->>'per_run')::int, 3) loop
      select * into m from wb.month_days(extract(year from cd)::int, extract(month from cd)::int);
      exit when m.d1 > last;
      if not exists (select 1 from wb.annals a where a.wizard_id = t.wizard_id and a.year = extract(year from cd) and a.month = extract(month from cd)) then
        insert into wb.annals (wizard_id, year, month, first_day, last_day, notes)
        values (t.wizard_id, extract(year from cd), extract(month from cd), m.d0, m.d1, wb.annal_notes(t.wizard_id, m.d0, m.d1));
        done := done + 1; n := n + 1;
      end if;
      cd := (cd + interval '1 month')::date;
    end loop;
  end loop;
  return n;
end $function$;
revoke all on function wb.write_annals(timestamptz) from public, anon, authenticated;
revoke all on function wb.annal_notes(uuid, date, date) from public, anon, authenticated;

-- hourly at :47, half an hour after the Scribe ('apprentice-days' at :17)
do $$
begin
  if not exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    raise notice 'pg_cron is not available here (a local test database); skipping the annals job';
    return;
  end if;
  create extension if not exists pg_cron with schema pg_catalog;
  perform cron.unschedule(jobid) from cron.job where jobname = 'tower-annals';
  perform cron.schedule('tower-annals', '47 * * * *', 'select wb.write_annals()');
end $$;

-- has this tower's month been written up? Days before Day 1, or before the tower stood, never will be.
CREATE OR REPLACE FUNCTION wb.annalled(wid uuid, d date)
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$
  select d < (wb.cfg('clock')->>'base')::date
      or d < coalesce((select wb.game_day(t.placed_at) from wb.towers t where t.wizard_id = wid), d + 1)
      or exists (select 1 from wb.annals a where a.wizard_id = wid and d between a.first_day and a.last_day)
$function$;

-- the nightly prune waits for the annals before it lets a month's pages go
CREATE OR REPLACE FUNCTION wb.prune(upto timestamp with time zone DEFAULT now())
 RETURNS jsonb
 LANGUAGE plpgsql
AS $function$
declare k jsonb := wb.cfg('keep'); keep interval; gcut date; today date; n int; out jsonb := '{}';
begin
  keep := make_interval(days => coalesce((k->>'days')::int, 30));
  gcut := wb.game_day(upto - keep);   -- apprentice records are dated by game day
  today := wb.game_day(upto);

  -- apprentices' pages, unless an event on the page is still on its cooldown
  -- ... and never before the tower's annals for that month are written (wb.write_annals)
  delete from wb.diary d where d.day < gcut
    and d.day < today - coalesce((select max(e.cool) from wb.life_events e where e.key = any(d.keys)), 0)
    and wb.annalled((select a.wizard_id from wb.apprentices a where a.id = d.apprentice_id), d.day);
  get diagnostics n = row_count; out := out || jsonb_build_object('diary', n);
  delete from wb.tea_notes t where t.day < gcut;
  get diagnostics n = row_count; out := out || jsonb_build_object('tea_notes', n);
  -- the first day of a fad is how an apprentice knows they've had it before
  delete from wb.life_marks m where m.day < gcut and not (m.kind = 'fad' and m.step = 1)
    and wb.annalled((select a.wizard_id from wb.apprentices a where a.id = m.apprentice_id), m.day);
  get diagnostics n = row_count; out := out || jsonb_build_object('life_marks', n);
  delete from wb.app_visits v where v.day < gcut;
  get diagnostics n = row_count; out := out || jsonb_build_object('app_visits', n);
  delete from wb.app_visit_days v where v.day < gcut;
  get diagnostics n = row_count; out := out || jsonb_build_object('app_visit_days', n);
  delete from wb.dances x where x.day < gcut;
  get diagnostics n = row_count; out := out || jsonb_build_object('dances', n);
  delete from wb.tower_days x where x.day < gcut and wb.annalled(x.wizard_id, x.day);
  get diagnostics n = row_count; out := out || jsonb_build_object('tower_days', n);

  -- a tower's own news: the newest lines stay, and the line where it was founded
  delete from wb.chronicle c where c.at < upto - keep and c.kind in ('tower', 'apprentice', 'heart')
    and c.id not in (select x.id from (select y.id, row_number() over (partition by y.wizard_id order by y.at desc, y.id desc) rn
                                       from wb.chronicle y where y.kind in ('tower', 'apprentice', 'heart')) x
                     where x.rn <= coalesce((k->>'tower_log')::int, 20));
  get diagnostics n = row_count; out := out || jsonb_build_object('tower_log', n);

  -- letters the crows carried (or gave up on), dead Spells of Return, spent gifts and pranks
  delete from wb.outbox o where coalesce(o.sent_at, o.created_at) < upto - keep and (o.sent_at is not null or o.attempts >= 5);
  get diagnostics n = row_count; out := out || jsonb_build_object('outbox', n);
  delete from wb.rekeys r where r.expires_at < upto - keep;
  get diagnostics n = row_count; out := out || jsonb_build_object('rekeys', n);
  delete from wb.sent_items s where s.until < upto - keep;
  get diagnostics n = row_count; out := out || jsonb_build_object('sent_items', n);
  delete from wb.tea_chaos_seen s where s.at < upto - keep;
  get diagnostics n = row_count; out := out || jsonb_build_object('tea_chaos_seen', n);

  -- Notice Board posts hidden by flags and never put back
  delete from wb.posts p where p.hidden and p.created_at < upto - keep;
  get diagnostics n = row_count; out := out || jsonb_build_object('hidden_posts', n);

  -- the tap-by-tap detail of long-settled battles (the results, raids and Chronicle lines stay)
  delete from wb.strikes s using wb.invasions i where i.id = s.invasion_id and i.resolved_at < upto - keep;
  get diagnostics n = row_count; out := out || jsonb_build_object('strikes', n);
  delete from wb.siege_casts s using wb.bigbads b where b.id = s.bigbad_id and b.outcome is not null and b.arrives_at < upto - keep;
  get diagnostics n = row_count; out := out || jsonb_build_object('siege_casts', n);
  -- the founder's practice battles are not history at all
  delete from wb.invasions i where i.drill and i.resolved_at < upto - keep;
  get diagnostics n = row_count; out := out || jsonb_build_object('drill_bands', n);
  delete from wb.bigbads b where b.drill_by is not null and b.outcome is not null and b.arrives_at < upto - keep;
  get diagnostics n = row_count; out := out || jsonb_build_object('drill_bigbads', n);
  return out;
end $function$;

-- The Tomes of History, for anyone visiting a tower. With no year: the volumes there are.
-- With a year: that year's annals, month by month, and the month so far if the year isn't over.
CREATE OR REPLACE FUNCTION public.wb_tome(spell text, tower uuid, year integer DEFAULT NULL::integer)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); today date := wb.game_day(now()); cd date := wb.cal_of(wb.game_day(now()) - 1); m record; cur json;
begin
  if w.id is null then return wb.denied(); end if;
  if not exists (select 1 from wb.towers t where t.wizard_id = tower) then perform wb.fail('There is no tower there.'); end if;
  if not wb.allow(w.id::text, 'tome', 30, interval '1 hour') then perform wb.fail('The Archivist is still dusting the last volume. Try again shortly.'); end if;
  if year is null then
    return json_build_object('tower', tower, 'wizard', (select z.name from wb.wizards z where z.id = tower),
      'volumes', (select coalesce(json_agg(json_build_object('year', v.y, 'months', v.n, 'complete', v.n = 12) order by v.y), '[]')
                  from (select a.year y, count(*)::int n from wb.annals a where a.wizard_id = tower group by a.year
                        union select extract(year from cd)::int, 0 where cd is not null
                          and not exists (select 1 from wb.annals a where a.wizard_id = tower and a.year = extract(year from cd))) v));
  end if;
  -- the month under way, read fresh (it is written up for good once it ends)
  if cd is not null and extract(year from cd) = year
     and not exists (select 1 from wb.annals a where a.wizard_id = tower and a.year = wb_tome.year and a.month = extract(month from cd)) then
    select * into m from wb.month_days(year, extract(month from cd)::int);
    cur := json_build_object('month', extract(month from cd)::int, 'first_day', m.d0, 'last_day', today - 1, 'so_far', true,
                             'notes', wb.annal_notes(tower, m.d0, today - 1));
  end if;
  return json_build_object('tower', tower, 'wizard', (select z.name from wb.wizards z where z.id = tower), 'year', year,
    'months', (select coalesce(json_agg(x.j order by x.mo), '[]') from (
                 select a.month mo, json_build_object('month', a.month, 'first_day', a.first_day, 'last_day', a.last_day, 'so_far', false, 'notes', a.notes) j
                 from wb.annals a where a.wizard_id = tower and a.year = wb_tome.year
                 union all select (cur->>'month')::int, cur where cur is not null) x));
end $function$;
revoke all on function public.wb_tome(text, uuid, integer) from public, anon, authenticated;
grant execute on function public.wb_tome(text, uuid, integer) to anon;
revoke all on function wb.cal_of(date) from public, anon, authenticated;
revoke all on function wb.month_days(integer, integer) from public, anon, authenticated;
revoke all on function wb.annalled(uuid, date) from public, anon, authenticated;
