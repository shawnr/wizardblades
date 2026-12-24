-- The seasons in the apprentices' lives: events, crazes and weather that only come at their time of
-- year (tools/life/seasons.mjs), one Chronicle line when a season turns, and two Big Bads that keep to
-- their season. Looks and stories only: no costs, odds or strengths change.
alter table wb.life_events add column seasons text[];       -- null: any time of year
alter table wb.life_lines add column seasons text[];
alter table wb.bigbad_variants add column seasons text[];   -- the seasons it can arrive in

-- the season of a game day, by whole months: winter is December, January and February (js/seasons.js
-- says the same). Null before the calendar began.
create function wb.season_of(d date) returns text language sql stable as $$
  select (array['winter', 'spring', 'summer', 'autumn'])[1 + (extract(month from wb.cal_of(d))::int % 12) / 3]
$$;
revoke all on function wb.season_of(date) from public, anon, authenticated;

-- one line in the Chronicle on the first morning of a season, a different one each year
create function wb.season_news() returns void language plpgsql as $$
declare d date := wb.game_day(now()); sn text := wb.season_of(d); c date := wb.cal_of(d); first_day date; at timestamptz; line text;
begin
  -- a turn takes five days (js/seasons.js); later than that it is no longer news
  if sn is null or extract(month from c)::int % 3 <> 0 or extract(day from c) > 5 then return; end if;
  first_day := d - (extract(day from c)::int - 1); at := wb.routine_at(first_day, 480);
  if now() < at or exists (select 1 from wb.chronicle x where x.kind = 'season' and x.at >= wb.game_start(first_day)) then return; end if;
  select l.text into line from (select l0.*, row_number() over (order by l0.n) - 1 i, count(*) over () k from wb.life_lines l0 where l0.kind = 'turn_' || sn) l
    where l.i = (extract(year from c)::int - 1) % l.k;
  if line is not null then insert into wb.chronicle (at, text, kind) values (at, line, 'season'); end if;
end $$;
revoke all on function wb.season_news() from public, anon, authenticated;

CREATE OR REPLACE FUNCTION wb.clock_tick()
 RETURNS void
 LANGUAGE plpgsql
AS $function$
begin
  update wb.config set value = to_jsonb(now()) where key = 'clock_at';
  perform wb.invasion_tick(true);
  perform wb.refresh_odds();
  perform wb.refresh_stats();
  perform wb.season_news();
  delete from wb.limits where slot < now() - interval '2 days';   -- the longest limit is a day
end $function$;

CREATE OR REPLACE FUNCTION wb.bb_words(b wb.bigbads)
 RETURNS wb.bigbad_variants
 LANGUAGE sql
 STABLE
AS $function$
  select v.key, v.kind, wb.bb_fill(v.name, b.traits), wb.bb_fill(v.rout, b.traits), wb.bb_fill(v.standoff, b.traits),
         wb.bb_fill(v.mess, b.traits), v.mark, v.giant, v.traits, v.band, v.seasons
  from wb.bigbad_variants v where v.key = b.variant
$function$;

CREATE OR REPLACE FUNCTION wb.schedule_bigbad()
 RETURNS wb.bigbads
 LANGUAGE plpgsql
AS $function$
declare b wb.bigbads; last_at timestamptz; wk timestamp; arrive timestamptz; v wb.bigbad_variants; k wb.bigbad_kinds; local timestamp; hr text; sn text;
        last_slot int; mins int; tries int := 0; slot_m int := 60 * (wb.cfg('econ')->>'bb_slot_hours')::int;
begin
  select arrives_at into last_at from wb.bigbads where not drill order by arrives_at desc limit 1;
  last_slot := case when last_at is null then null else floor(extract(epoch from (last_at at time zone 'America/Los_Angeles')::time) / 60 / slot_m)::int end;
  -- the Monday that starts the Big Bad's week, Pacific time
  wk := date_trunc('week', (coalesce(last_at + interval '7 days', now() + interval '1 day')) at time zone 'America/Los_Angeles');
  loop
    loop
      mins := 300 + floor(random() * 1140)::int;
      tries := tries + 1;
      exit when last_slot is null or mins / slot_m <> last_slot or tries > 50;
    end loop;
    arrive := (wk + make_interval(days => floor(random() * 7)::int, mins => mins)) at time zone 'America/Los_Angeles';
    -- always forecast more than a day ahead, so the Dread (econ.mood.bigbad_h) builds from nothing
    exit when arrive > now() + make_interval(hours => (wb.cfg('econ')#>>'{mood,bigbad_h}')::int + 1);
    wk := wk + interval '7 days';
  end loop;
  -- a kind that has not come lately, then one of its variants that has not come lately either
  -- (a few keep to their time of year)
  sn := coalesce(wb.season_of(wb.game_day(arrive)), 'winter');
  select x.* into v from wb.bigbad_variants x
    join (select kk.key from wb.bigbad_kinds kk
          where kk.key not in (select y.kind from wb.bigbads z join wb.bigbad_variants y on y.key = z.variant order by z.arrives_at desc limit 6)
          order by random() limit 1) pick on pick.key = x.kind
    where (x.seasons is null or sn = any(x.seasons)) and x.key not in (select variant from wb.bigbads order by arrives_at desc limit 24) order by random() limit 1;
  if v.key is null then select * into v from wb.bigbad_variants x where x.seasons is null or sn = any(x.seasons) order by random() limit 1; end if;
  select * into k from wb.bigbad_kinds where key = v.kind;
  insert into wb.bigbads (variant, arrives_at) values (v.key, arrive) returning * into b;
  v := wb.bb_words(b);
  local := arrive at time zone 'America/Los_Angeles';
  hr := to_char(local, 'FMHH12') || case when to_char(local, 'MI') = '00' then ' o''clock' else ':' || to_char(local, 'MI') end
        || case when extract(hour from local) < 12 then ' in the morning' when extract(hour from local) < 18 then ' in the afternoon' else ' in the evening' end;
  insert into wb.chronicle (text, kind) values (format('Be it known that %s shall come upon the land on %s at %s, Pacific reckoning (%s by the wizards'' calendar). %s',
    v.name, to_char(local, 'FMDay "the" FMDDth "of" FMMonth'), hr, coalesce(wb.game_date_words(arrive), 'a day yet uncounted'), k.hint), 'bigbad');
  return b;
end $function$;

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
                     'other_tower', case when o.wizard_id <> wid then ow.name end, 'role', m.role, 'place', m.place,
                     -- what it is, in the game's own words, so a reader who has never played can follow
                     'about', regexp_replace(case e.grp
                       when 'ailment' then 'a mild ailment that goes round the tower; an apprentice who catches it writes: ' || (e.say->'start'->>0)
                       when 'fad' then 'a craze that spreads through the tower; an apprentice who takes it up writes: ' || (e.say->'start'->>0)
                       when 'feud' then 'a squabble over ' || (e.extra->>'cause') || '; squabbles always end in making up'
                       when 'hard' then 'a hard time: ' || (e.extra->>'cause')
                       when 'rival' then 'a friendly rivalry'
                       when 'letter' then 'letters between apprentices of two towers'
                       when 'pet' then 'a small pet an apprentice found and looks after' end, '\{[a-z_]+\}', 'someone', 'g')) order by m.day, a.id), '[]')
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
                and (c.wizard_id = wid or c.kind in ('bigbad', 'announce', 'milestone', 'season'))
              order by c.at limit (select (c->>'lines')::int from k)) c),
    -- in their own words: the pages with the most in them
    'pages', (select coalesce(jsonb_agg(jsonb_build_object('who', x.name, 'day', x.day, 'text', x.text) order by x.day, x.name), '[]') from (
                -- without the stock line that closes a page ("More days like this, please"): only 24 of them
                select a.name, d.day, coalesce((select rtrim(left(d.text, length(d.text) - length(l.text))) from wb.life_lines l
                                                where (l.kind || ':' || l.n) = any(d.keys) and l.kind like 'close\_%' and right(d.text, length(l.text)) = l.text limit 1), d.text) as text,
                       row_number() over (partition by a.id order by (d.memo is not null) desc, (d.tone <> 'meh') desc, length(d.text) desc, d.day) rn
                from wb.diary d join folk a on a.id = d.apprentice_id where d.day between d0 and d1 and d.text <> '') x
              where x.rn <= (select (c->>'quotes')::int from k))
  )
$function$;

CREATE OR REPLACE FUNCTION wb.sim_tower(wid uuid)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare today date := wb.game_day(now()); d date; r jsonb := wb.life_odds(wid); kinds text[];
        bath boolean; s text; hap text; who bigint; mate bigint; k text; fl text; n int;
        tx int; ty int; vis record; crew int; ff text; fn int; wname text; ev wb.life_events; sn text;
begin
  if not exists (select 1 from wb.apprentices where wizard_id = wid) then return; end if;
  perform pg_advisory_xact_lock(hashtext('sim:' || wid::text));
  d := greatest(today - 13, (select min(wb.game_day(joined_at)) from wb.apprentices where wizard_id = wid),
                coalesce((select max(day) + 1 from wb.tower_days where wizard_id = wid), '-infinity'::date));
  select array_agg(kind) into kinds from wb.floors where wizard_id = wid;
  kinds := coalesce(kinds, '{}'); bath := 'bathhouse' = any(kinds) or wb.tea_mood(wb.mood_now(wid)) = 'calm';
  select t.x, t.y into tx, ty from wb.towers t where t.wizard_id = wid;
  select w.name into wname from wb.wizards w where w.id = wid;
  while d <= today loop
    s := wid::text || ':' || d::text;
    if to_regclass('pg_temp.sim_crew') is null then create temp table sim_crew (aid bigint primary key, kind text) on commit drop; end if;
    truncate sim_crew;
    insert into sim_crew select * from wb.crew(wid, d);
    select count(*) into crew from sim_crew;
    -- every tower's visits for the day are settled first, so both sides of a visit agree
    perform wb.plan_dance(f.wizard_id, d) from (select distinct x.wizard_id from wb.floors x where x.kind = 'ballroom') f;
    perform wb.plan_visits(o.wizard_id, d) from wb.towers o where exists (select 1 from wb.apprentices z where z.wizard_id = o.wizard_id);

    -- something happens to the whole tower
    hap := null; sn := wb.season_of(d);
    if sn <> wb.season_of(d - 1) then   -- the first day of a season: nobody misses it
      select e.key into hap from wb.life_events e where e.grp = 'happening' and e.extra->>'turn' = sn;
    elsif wb.pick(s || 'hap', 100) < (r->>'happening')::int then
      select e.key into hap from wb.life_events e where e.grp = 'happening' and (e.floor is null or e.floor = any(kinds))
        and (e.seasons is null or sn = any(e.seasons)) and e.extra->>'turn' is null
        and not exists (select 1 from wb.tower_days t where t.wizard_id = wid and t.happening = e.key and t.day > d - 45)
        order by (e.seasons is not null and wb.pick(s || 'season', 100) < (r->>'season')::int) desc, wb.ahash((s || e.key)) limit 1;
    end if;

    -- yesterday's colds, crazes and squabbles carry on
    insert into wb.life_marks (apprentice_id, day, kind, key, step, len, other)
      select m.apprentice_id, d, m.kind, m.key, m.step + 1, m.len, m.other from wb.life_marks m join sim_crew c on c.aid = m.apprentice_id
      where m.day = d - 1 and m.step < m.len
      on conflict do nothing;

    -- catching it from floor-mates, friends and sweethearts who were sick yesterday
    insert into wb.life_marks (apprentice_id, day, kind, key, step, len, other)
      select distinct on (c.aid) c.aid, d, 'sick', m.key, 1,
             greatest(1, (e.extra#>>'{days,0}')::int + wb.pick(c.aid || s || 'len', (e.extra#>>'{days,1}')::int - (e.extra#>>'{days,0}')::int + 1) - case when bath then 1 else 0 end),
             m.apprentice_id
      from sim_crew c join sim_crew c2 on c2.aid <> c.aid
        join wb.life_marks m on m.apprentice_id = c2.aid and m.day = d - 1 and m.kind = 'sick'
        join wb.life_events e on e.key = m.key
      where (c2.kind = c.kind or wb.bonded(c.aid, c2.aid))
        and not exists (select 1 from wb.life_marks x where x.apprentice_id = c.aid and x.day = d and x.kind = 'sick')
        and not exists (select 1 from wb.life_marks x where x.apprentice_id = c.aid and x.kind = 'sick' and x.key = m.key and x.day > d - 12)
        and wb.pick(c.aid || s || m.key || 'catch', 100) < (e.extra->>'catch')::int * (r->>'catch')::int / 100
      order by c.aid, wb.ahash((s || c2.aid))
      on conflict do nothing;

    -- now and then someone comes down with something out of nowhere
    if wb.pick(s || 'germ', 100) < (r->>'sick')::int then
      select c.aid into who from sim_crew c where not exists (select 1 from wb.life_marks x where x.apprentice_id = c.aid and x.day = d and x.kind = 'sick')
        order by wb.ahash((s || 'germ' || c.aid)) limit 1;
      select e.key, greatest(1, (e.extra#>>'{days,0}')::int + wb.pick(s || 'glen', (e.extra#>>'{days,1}')::int - (e.extra#>>'{days,0}')::int + 1) - case when bath then 1 else 0 end)
        into k, n from wb.life_events e where e.grp = 'ailment'
        and not exists (select 1 from wb.life_marks x where x.apprentice_id = who and x.kind = 'sick' and x.key = e.key and x.day > d - 12)
        order by wb.ahash((s || 'which' || e.key)) limit 1;
      if who is not null and k is not null then
        insert into wb.life_marks (apprentice_id, day, kind, key, step, len) values (who, d, 'sick', k, 1, n) on conflict do nothing;
      end if;
    end if;

    -- colds and crazes travel with visitors: someone who spent the evening with an apprentice
    -- from another tower (either way round) may come away with what that apprentice had yesterday
    for vis in select x.me, x.them, m.kind, m.key, m.len from (
                 select v.met me, v.apprentice_id them from wb.app_visits v join sim_crew c on c.aid = v.met where v.host = wid and v.day = d
                 union all
                 select v.apprentice_id, v.met from wb.app_visits v join sim_crew c on c.aid = v.apprentice_id where v.day = d and v.met is not null) x
               join wb.life_marks m on m.apprentice_id = x.them and m.day = d - 1 and m.kind in ('sick', 'fad') and (m.kind = 'sick' or m.step < m.len) and m.key not like 'hd\_%'
               where wb.pick(s || x.me || m.key || 'visit', 100) < (r->>'visit')::int
                 and not exists (select 1 from wb.life_marks y where y.apprentice_id = x.me and y.day = d and y.kind = m.kind)
                 and not exists (select 1 from wb.life_marks y where y.apprentice_id = x.me and y.kind = m.kind and y.key = m.key and (m.kind = 'fad' or y.day > d - 12))
               order by x.me, m.kind loop
      insert into wb.life_marks (apprentice_id, day, kind, key, step, len, other)
        values (vis.me, d, vis.kind, vis.key, 1, case when vis.kind = 'fad' then 3 + wb.pick(s || 'vlen', 5) else vis.len end, vis.them)
        on conflict do nothing;
    end loop;

    -- crazes spread from yesterday's fans to their friends (likely) and floor-mates (less so); nobody takes one up twice
    insert into wb.life_marks (apprentice_id, day, kind, key, step, len, other)
      select distinct on (c.aid) c.aid, d, 'fad', m.key, 1, 3 + wb.pick(c.aid || s || 'flen', 5), m.apprentice_id
      from sim_crew c join sim_crew c2 on c2.aid <> c.aid
        join wb.life_marks m on m.apprentice_id = c2.aid and m.day = d - 1 and m.kind = 'fad' and m.step < m.len
      where not exists (select 1 from wb.life_marks x where x.apprentice_id = c.aid and x.day = d and x.kind = 'fad')
        and not exists (select 1 from wb.life_marks x where x.apprentice_id = c.aid and x.kind = 'fad' and x.key = m.key)
        and ((wb.bonded(c.aid, c2.aid) and wb.pick(c.aid || s || m.key || 'f', 100) < (r->>'fad_friend')::int)
          or (c2.kind = c.kind and wb.pick(c.aid || s || m.key || 'w', 100) < (r->>'fad_floor')::int))
      order by c.aid, wb.ahash((s || c2.aid))
      on conflict do nothing;

    -- a new craze, now and then, if there aren't two going already
    if wb.pick(s || 'fad', 100) < (r->>'fad')::int
       and (select count(distinct m.key) from wb.life_marks m join sim_crew c on c.aid = m.apprentice_id where m.day = d and m.kind = 'fad') < 2 then
      select e.key, e.floor into k, fl from wb.life_events e where e.grp = 'fad' and (e.floor is null or e.floor = any(kinds)) and (e.seasons is null or sn = any(e.seasons))
        and not exists (select 1 from wb.life_marks m join wb.apprentices a on a.id = m.apprentice_id where a.wizard_id = wid and m.kind = 'fad' and m.key = e.key and m.day > d - 20)
        order by wb.ahash((s || 'fk' || e.key)) limit 1;
      select c.aid into who from sim_crew c where (fl is null or c.kind = fl)
        and not exists (select 1 from wb.life_marks x where x.apprentice_id = c.aid and x.day = d and x.kind = 'fad')
        and not exists (select 1 from wb.life_marks x where x.apprentice_id = c.aid and x.kind = 'fad' and x.key = k)
        order by wb.ahash((s || 'fw' || c.aid)) limit 1;
      if k is not null and who is not null then
        insert into wb.life_marks (apprentice_id, day, kind, key, step, len) values (who, d, 'fad', k, 1, 3 + wb.pick(s || 'flen', 5)) on conflict do nothing;
      end if;
    end if;

    -- two apprentices fall out, usually floor-mates; never the same pair twice in 20 days
    if wb.pick(s || 'feud', 100) < (r->>'feud')::int then
      who := null; mate := null;
      select c.aid, c.kind into who, fl from sim_crew c where not exists (select 1 from wb.life_marks x where x.apprentice_id = c.aid and x.day = d and x.kind = 'feud')
        order by wb.ahash((s || 'f1' || c.aid)) limit 1;
      select c.aid into mate from sim_crew c where c.aid <> who
        and not exists (select 1 from wb.life_marks x where x.apprentice_id = c.aid and x.day = d and x.kind = 'feud')
        and not exists (select 1 from wb.bonds b where b.kind in ('crush', 'courting', 'sweetheart', 'steady') and b.a = least(who, c.aid) and b.b = greatest(who, c.aid))
        and not exists (select 1 from wb.life_marks x where x.apprentice_id = c.aid and x.kind = 'feud' and x.other = who and x.day > d - 20)
        order by (c.kind <> fl), wb.ahash((s || 'f2' || c.aid)) limit 1;
      select e.key into k from wb.life_events e where e.grp = 'feud' and (e.floor is null or e.floor = fl)
        order by exists (select 1 from wb.life_marks m join sim_crew c on c.aid = m.apprentice_id where m.kind = 'feud' and m.key = e.key and m.day > d - 20),
                 (e.floor is null) = (wb.pick(s || 'fcf', 2) = 0), wb.ahash((s || 'fc' || e.key)) limit 1;
      if who is not null and mate is not null then
        n := 2 + wb.pick(s || 'fl', 3);
        insert into wb.life_marks (apprentice_id, day, kind, key, step, len, other) values (who, d, 'feud', k, 1, n, mate), (mate, d, 'feud', k, 1, n, who)
          on conflict do nothing;
      end if;
    end if;
    -- a few squabbles never quite end, and become rivalries (only a few in a tower at once)
    for who, mate in select m.apprentice_id, m.other from wb.life_marks m join sim_crew c on c.aid = m.apprentice_id
                     where m.day = d and m.kind = 'feud' and m.step = m.len and m.len > 1 and m.apprentice_id < m.other
                       and wb.pick(s || m.apprentice_id || 'rival', 100) < (r->>'rival')::int loop
      if (select count(*) from wb.bonds b join sim_crew c on c.aid = b.a where b.kind = 'rival') < greatest(1, crew / 8) then
        insert into wb.bonds (a, b, kind, since) values (who, mate, 'rival', d) on conflict do nothing;
      end if;
    end loop;
    -- rivals have another round every week or so, both telling it; after three weeks they may call a truce
    for who, mate, n in select b.a, b.b, d - b.since from wb.bonds b join sim_crew c on c.aid = b.a join sim_crew c2 on c2.aid = b.b
                     where b.kind = 'rival' and b.since < d
                       and not exists (select 1 from wb.life_marks x where x.apprentice_id = b.a and x.kind = 'rival' and x.day > d - 4)
                       and wb.pick(b.a || ':' || b.b || s || 'rep', 100) < (r->>'rival_ep')::int loop
      if n >= 21 and wb.pick(who || ':' || mate || s || 'truce', 100) < (r->>'truce')::int * 4 then
        k := 'r_truce';
        update wb.bonds set kind = 'friend', since = d where a = who and b = mate;
      else
        select e.key into k from wb.life_events e where e.grp = 'rivalry' and e.key <> 'r_truce'
          order by (select max(x.day) from wb.life_marks x where x.apprentice_id = who and x.other = mate and x.kind = 'rival' and x.key = e.key) nulls first,
                   wb.ahash((s || who || e.key)) limit 1;
      end if;
      if wb.pick(s || who || 'first', 2) = 0 then select mate, who into who, mate; end if;
      insert into wb.life_marks (apprentice_id, day, kind, key, step, len, other, role) values (who, d, 'rival', k, 1, 1, mate, 'a'), (mate, d, 'rival', k, 1, 1, who, 'b')
        on conflict do nothing;
    end loop;
    -- a squabble that ends today sometimes ends in friendship
    insert into wb.bonds (a, b, kind, since)
      select m.apprentice_id, m.other, 'friend', d from wb.life_marks m join sim_crew c on c.aid = m.apprentice_id
      where m.day = d and m.kind = 'feud' and m.step = m.len and m.len > 1 and m.apprentice_id < m.other
        and wb.pick(s || m.apprentice_id || 'mates', 100) < (r->>'feud_friends')::int
      on conflict do nothing;

    -- who they crossed paths with today, new friends, best friends, mentors and love (wb.sim_hearts)
    perform wb.sim_hearts(wid, d, r);
    perform wb.sim_letters(wid, d, r);
    perform wb.sim_hard(wid, d, r);
    perform wb.sim_pets(wid, d, r);

    -- a craze a quarter of the tower is caught up in leads somewhere: the whole tower writes about it and
    -- the world Chronicle hears of it (once per craze per tower in 20 days)
    ff := null; fn := null;
    select m.key into ff from wb.life_marks m join sim_crew c on c.aid = m.apprentice_id
      where m.day = d and m.kind = 'fad'
        and not exists (select 1 from wb.tower_days t where t.wizard_id = wid and t.fallout = m.key and t.day > d - 20)
      group by m.key having count(*) >= greatest(3, ceil(crew * (r->>'fallout')::int / 100.0))
      order by count(*) desc, m.key limit 1;
    if ff is not null then
      select * into ev from wb.life_events where key = ff;
      select g.i into fn from generate_series(0, jsonb_array_length(ev.extra->'fallout') - 1) g(i)
        order by exists (select 1 from wb.tower_days t where t.wizard_id = wid and t.fallout = ff and t.fallout_n = g.i), wb.ahash((s || 'fo' || g.i)) limit 1;
      insert into wb.chronicle (at, text, kind, wizard_id)
        values (least(now(), wb.routine_at(d, 720)), wb.fill(ev.extra->'fallout'->fn->>'c', jsonb_build_object('wizard', wname)), 'craze', wid);
      -- and the tower is left a little untidy
      perform wb.add_mess(wid, (select fx.idx from wb.floors fx where fx.wizard_id = wid and fx.idx > 0 order by wb.ahash(s || 'fm' || fx.idx) limit 1), 1, 'teacups',
        least(now(), wb.routine_at(d, 720)));
    end if;

    insert into wb.tower_days (wizard_id, day, happening, fallout, fallout_n) values (wid, d, hap, ff, fn) on conflict do nothing;
    d := d + 1;
  end loop;
end $function$;

CREATE OR REPLACE FUNCTION wb.write_diary(aid bigint)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare a wb.apprentices; today date := wb.game_day(now()); d date; s text; r jsonb := wb.cfg('life');
        f wb.floors; kinds text[]; wiz text; parts text[]; ks text[]; good int; bad int; ctx jsonb; l wb.life_lines;
        e wb.life_events; m record; other wb.apprentices; bond wb.bonds; raid record; bb record; hap text; t text;
        nxt jsonb; friend wb.apprentices; heart wb.apprentices; cnt int; v_story jsonb; v_life jsonb; cur_goal text; crew int; rt jsonb; v_tone text; v_memo text; wx int; n0 int; sn text;  -- wx: how many lines are not their own (weather, work, the tower's day)
begin
  select * into a from wb.apprentices where id = aid;
  if a.id is null then return; end if;
  perform wb.sim_tower(a.wizard_id);
  -- read them again, locked: another request may have written pages while this one waited
  select * into a from wb.apprentices where id = aid for update;
  d := greatest(wb.game_day(a.joined_at), today - 13,
                coalesce((select max(day) + 1 from wb.diary where apprentice_id = aid), '-infinity'::date));
  select array_agg(kind) into kinds from wb.floors where wizard_id = a.wizard_id;
  kinds := coalesce(kinds, '{}');
  select name into wiz from wb.wizards where id = a.wizard_id;
  f := wb.apprentice_floor(aid);
  v_story := a.story; v_life := a.life; cur_goal := a.goal;
  while d < today loop   -- only finished days get a page
    s := aid::text || ':' || d::text; parts := '{}'; ks := '{}'; good := 0; bad := 0; v_memo := null; wx := 0; sn := wb.season_of(d);
    n0 := jsonb_array_length(coalesce(v_story, '[]'));
    select count(*) into crew from wb.crew(a.wizard_id, d);
    -- a friend for the day's story: their best friend more often than not
    select * into friend from wb.apprentices x where x.id = (select case when b.a = aid then b.b else b.a end from wb.bonds b
      where aid in (b.a, b.b) and b.kind in ('friend', 'best', 'mentor') and b.since <= d
      order by (b.kind = 'best' and wb.pick(s || 'bf', 3) > 0) desc, wb.ahash((s || b.a || b.b)) limit 1);
    select * into heart from wb.apprentices x where x.id = (select case when b.a = aid then b.b else b.a end from wb.bonds b
      where aid in (b.a, b.b) and b.kind in ('sweetheart', 'steady') and b.since <= d limit 1);
    -- someone else in the day's story: a friend half the time, else anyone
    select * into other from wb.apprentices x where x.wizard_id = a.wizard_id and x.id <> aid and wb.game_day(x.joined_at) <= d
      order by (friend.id is not null and x.id = friend.id and wb.pick(s || 'pal', 2) = 0) desc, wb.ahash((s || 'o' || x.id)) limit 1;
    ctx := jsonb_build_object('like', a.likes[1 + wb.pick(s || 'which', 2)], 'fear', a.fear, 'goal', cur_goal, 'floor', wb.floor_name(f.kind),
      'wizard', coalesce(wiz, 'the wizard'), 'other', other.name, 'otherlike', coalesce(other.likes[1], 'nothing much'),
      'friend', friend.name, 'sweetheart', heart.name, 'gift', (select text from wb.life_lines where kind = 'gift' order by wb.ahash((s || 'gift' || n)) limit 1));

    -- the weather, the same all over the island
    if wb.pick(d::text || 'wx', 100) < (r->>'weather')::int then
      select text into t from wb.life_lines where kind = 'weather' and (seasons is null or sn = any(seasons)) order by wb.ahash((d::text || 'weather' || wb.life_lines.n)) limit 1;
      parts := parts || t; wx := 1;
    end if;
    -- the day's work (unless it was their day off), then how they spent the evening (wb.routine)
    rt := wb.routine_of(aid, d);
    -- no work while laid up with something serious
    if not coalesce((rt->>'off')::boolean, false)
       and not exists (select 1 from wb.life_marks x where x.apprentice_id = aid and x.day = d and x.kind = 'sick' and x.key like 'hd\_%' and x.step < x.len) then
      l := wb.fresh_line('frame', s, aid, d, 4); ks := ks || (l.kind || ':' || l.n); t := l.text;
      l := wb.fresh_line('work_' || coalesce(f.kind, 'hearth'), s, aid, d, 2); ks := ks || (l.kind || ':' || l.n);
      parts := parts || wb.fill(format(t, coalesce(l.text, 'worked hard')), ctx);
    end if;
    t := wb.routine_line(rt, s);
    if t is not null and (coalesce((rt->>'off')::boolean, false) or wb.pick(s || 'rt', 100) < (r->>'evening')::int) then parts := parts || t; end if;
    -- nowhere proper to sleep: a hint, once the tower is tall enough to build a Dormitory
    if not coalesce((rt->>'dorm')::boolean, true) and cardinality(kinds) >= wb.floor_unlock('dormitory') and wb.pick(s || 'nodorm', 100) < (r->>'no_dorm')::int then
      l := wb.fresh_line('no_dorm', s, aid, d, 4); ks := ks || (l.kind || ':' || l.n); parts := parts || l.text;
    end if;

    -- an attack or the Big Bad that day
    select v.outcome, fo.name into raid from wb.raids rd join wb.invasions v on v.id = rd.invasion_id join wb.foes fo on fo.key = v.foe
      where rd.wizard_id = a.wizard_id and wb.game_day(v.arrives_at) = d limit 1;
    if raid.outcome is not null then
      parts := parts || format('%s came to the tower. %s', raid.name,
        case raid.outcome when 'rout' then (array['We sent them packing! I cheered until I was hoarse.', 'We won! I threw a spoon at one. It helped.'])[1 + wb.pick(s || 'rv', 2)]
                          when 'standoff' then (array['Nobody won. I hid behind a barrel, just in case.', 'A draw. Everyone is pretending they meant it.'])[1 + wb.pick(s || 'rv', 2)]
                          else (array['They made a terrible mess. I spent the evening tidying and found three of my own socks.', 'They tracked mud up every stair. I mopped till midnight.'])[1 + wb.pick(s || 'rv', 2)] end);
      v_memo := coalesce(v_memo, 'the attack');
    end if;
    select v.name, b.outcome into bb from wb.bigbad_raids rd join wb.bigbads b on b.id = rd.bigbad_id cross join lateral wb.bb_words(b) v
      where rd.wizard_id = a.wizard_id and wb.game_day(b.arrives_at) = d limit 1;
    if bb.outcome is not null then
      parts := parts || format('%s came upon the land! %s', bb.name,
        case bb.outcome when 'rout' then 'Everyone was splendid.' when 'standoff' then 'We muddled through.' else 'What a day. We will be finding bits of it for weeks.' end);
      v_memo := coalesce(v_memo, bb.name);
    end if;

    -- whatever happened to the whole tower, in their own words
    select happening into hap from wb.tower_days where wizard_id = a.wizard_id and day = d;
    if hap is not null then
      select * into e from wb.life_events where key = hap;
      parts := parts || (wb.fill(e.say->'t'->>wb.pick(s || 'hv', jsonb_array_length(e.say->'t')), ctx)
                         || case when e.fear = a.fear then ' I was terrified, obviously.' else '' end);
      if e.fear = a.fear then bad := bad + 1; end if;
      v_memo := coalesce(v_memo, wb.fill(e.memo, ctx, false));
    end if;

    -- what a craze led to, for the whole tower
    select t.fallout, t.fallout_n into hap, cnt from wb.tower_days t where t.wizard_id = a.wizard_id and t.day = d;
    if hap is not null then
      parts := parts || wb.fill((select ev.extra->'fallout'->cnt->>'d' from wb.life_events ev where ev.key = hap), ctx);
    end if;
    wx := cardinality(parts);   -- everything after this is their own
    -- sick, a craze, a squabble
    for m in select lm.*, ev.say, ev.extra, o.name as oname, case when o.wizard_id <> a.wizard_id then ow.name end as otower
             from wb.life_marks lm join wb.life_events ev on ev.key = lm.key
             left join wb.apprentices o on o.id = lm.other left join wb.wizards ow on ow.id = o.wizard_id
             where lm.apprentice_id = aid and lm.day = d and lm.kind in ('sick', 'fad', 'feud', 'rival') and lm.key not like 'hd\_%' order by lm.kind loop
      ctx := ctx || jsonb_build_object('other', m.oname, 'ailment', m.extra->>'name', 'fad', m.extra->>'name', 'cause', m.extra->>'cause', 'tower', m.otower);
      if m.kind = 'sick' then
        if m.step = 1 then
          bad := bad + 1;
          if m.otower is not null then
            l := wb.fresh_line(case when exists (select 1 from wb.app_visits vv where vv.apprentice_id = aid and vv.day = d) then 'caught_away' else 'caught_visitor' end, s, aid, d, 30); ks := ks || (l.kind || ':' || l.n); parts := parts || wb.fill(l.text, ctx);
          elsif m.other is not null and wb.pick(s || 'cv', 100) < 60 then
            l := wb.fresh_line('caught', s, aid, d, 14); ks := ks || (l.kind || ':' || l.n); parts := parts || wb.fill(l.text, ctx);
          else parts := parts || wb.fill(m.say->'start'->>wb.pick(s || 'sv', jsonb_array_length(m.say->'start')), ctx); end if;
          v_memo := coalesce(v_memo, m.extra->>'name');
        elsif m.step = m.len then
          good := good + 1;
          if jsonb_array_length(m.say->'end') > 0 then parts := parts || wb.fill(m.say->'end'->>wb.pick(s || 'ev', jsonb_array_length(m.say->'end')), ctx); end if;
        elsif jsonb_array_length(m.say->'mid') > 0 then
          parts := parts || wb.fill(m.say->'mid'->>wb.pick(s || 'mv', jsonb_array_length(m.say->'mid')), ctx);
        end if;
      elsif m.kind = 'fad' then
        if m.step = 1 then
          good := good + 1;
          if m.otower is not null then l := wb.fresh_line(case when exists (select 1 from wb.app_visits vv where vv.apprentice_id = aid and vv.day = d) then 'fad_away' else 'fad_visitor' end, s, aid, d, 30); ks := ks || (l.kind || ':' || l.n); parts := parts || wb.fill(l.text, ctx);
          elsif m.other is not null then l := wb.fresh_line('fad_caught', s, aid, d, 14); ks := ks || (l.kind || ':' || l.n); parts := parts || wb.fill(l.text, ctx); end if;
          parts := parts || wb.fill(m.say->'start'->>wb.pick(s || 'fv', jsonb_array_length(m.say->'start')), ctx);
          v_memo := coalesce(v_memo, m.extra->>'name');
        elsif m.step = m.len then
          parts := parts || wb.fill(m.say->'over'->>wb.pick(s || 'fo', jsonb_array_length(m.say->'over')), ctx);
        elsif wb.pick(s || 'fd', 100) < 60 then
          parts := parts || wb.fill(m.say->'doing'->>((m.step + wb.pick(aid::text || m.key, 7)) % jsonb_array_length(m.say->'doing')), ctx);
        end if;
      elsif m.kind = 'rival' then
        parts := parts || wb.fill(m.say->(m.role)->>wb.pick(s || 'rv', jsonb_array_length(m.say->(m.role))), ctx);
        if m.key = 'r_truce' then
          good := good + 2;
          v_story := v_story || jsonb_build_array(jsonb_build_object('day', d, 'text', 'Made peace with ' || m.oname));
        end if;
        v_memo := coalesce(v_memo, 'the business with ' || m.oname);
        continue;
      else  -- feud
        if m.step = 1 then
          bad := bad + 1; l := wb.fresh_line('feud_start', s, aid, d, 30);
          v_memo := coalesce(v_memo, 'the row with ' || m.oname);
        elsif m.step = m.len then
          good := good + 1;
          bond := null;
          select * into bond from wb.bonds b where b.a = least(aid, m.other) and b.b = greatest(aid, m.other) and b.since = d;
          l := case when bond.kind = 'rival' then wb.fresh_line('rival_start', s, aid, d, 60)
                    when bond.kind = 'friend' then wb.fresh_line('feud_friends', s, aid, d, 30) else wb.fresh_line('feud_end', s, aid, d, 30) end;
          if bond.kind = 'rival' then
            v_story := v_story || jsonb_build_array(jsonb_build_object('day', d, 'text', 'Started a rivalry with ' || m.oname));
          end if;
        else
          l := wb.fresh_line('feud_mid', s, aid, d, 7);
        end if;
        ks := ks || (l.kind || ':' || l.n); parts := parts || wb.fill(l.text, ctx);
      end if;
    end loop;
    ctx := ctx || jsonb_build_object('other', other.name);
    -- hard times and small pets (wb.hard_page); a dream that will not happen makes way for a new one
    rt := wb.hard_page(aid, d, s, ctx);
    if rt is not null then
      parts := parts || array(select jsonb_array_elements_text(rt->'parts')); ks := ks || array(select jsonb_array_elements_text(rt->'keys'));
      good := good + (rt->>'good')::int; bad := bad + (rt->>'bad')::int;
      v_story := v_story || coalesce(rt->'story', '[]'); v_memo := coalesce(v_memo, rt->>'memo');
      if rt->>'goal' is not null then
        v_life := v_life || jsonb_build_object('goal_step', 0, 'goal_at', d); cur_goal := rt->>'goal';
        ctx := ctx || jsonb_build_object('goal', cur_goal);
      end if;
    end if;

    -- what's going on around them that they're not part of
    select ev.extra->>'name', count(*) into t, cnt from wb.life_marks lm join wb.life_events ev on ev.key = lm.key join wb.apprentices x on x.id = lm.apprentice_id
      where x.wizard_id = a.wizard_id and lm.day = d and lm.kind = 'sick' group by 1 order by 2 desc limit 1;
    if cnt >= 3 and not exists (select 1 from wb.life_marks x where x.apprentice_id = aid and x.day = d and x.kind = 'sick') and wb.pick(s || 'gr', 100) < 40 then
      l := wb.fresh_line('going_round', s, aid, d, 14); ks := ks || (l.kind || ':' || l.n); parts := parts || wb.fill(l.text, ctx || jsonb_build_object('ailment', t));
    end if;
    cnt := 0;
    select ev.extra->>'name', count(*) into t, cnt from wb.life_marks lm join wb.life_events ev on ev.key = lm.key join wb.apprentices x on x.id = lm.apprentice_id
      where x.wizard_id = a.wizard_id and lm.day = d and lm.kind = 'fad' group by 1 order by 2 desc limit 1;
    if cnt >= 3 and cnt * 3 >= crew and not exists (select 1 from wb.life_marks x where x.apprentice_id = aid and x.day = d and x.kind = 'fad') and wb.pick(s || 'fr', 100) < 30 then
      l := wb.fresh_line('fad_refuse', s, aid, d, 14); ks := ks || (l.kind || ':' || l.n); parts := parts || wb.fill(l.text, ctx || jsonb_build_object('fad', t));
    end if;
    if friend.id is not null and wb.pick(s || 'sd', 100) < 50 then
      select o.name into t from wb.life_marks lm join wb.apprentices o on o.id = lm.other
        where lm.apprentice_id = friend.id and lm.day = d and lm.kind = 'feud' and lm.step = 1 and lm.other <> aid;
      if t is not null then
        l := wb.fresh_line('feud_sides', s, aid, d, 14); ks := ks || (l.kind || ':' || l.n); parts := parts || wb.fill(l.text, ctx || jsonb_build_object('other', t));
      end if;
    end if;

    -- one thing of their own: a follow-up that is due, or something new
    e := null; nxt := v_life->'next';
    if nxt is not null and (nxt->>'on')::date <= d then
      select * into e from wb.life_events where key = nxt->>'key';
      if nxt->>'other' is not null then ctx := ctx || jsonb_build_object('other', (select name from wb.apprentices where id = (nxt->>'other')::bigint)); end if;
      v_life := v_life - 'next';
    elsif wb.pick(s || 'ev', 100) < (r->>'event')::int and cardinality(parts) < 4 then
      cnt := wb.pick(s || 'tone', 100);
      v_tone := case when cnt < (r->>'good')::int then 'good' when cnt < (r->>'good')::int + (r->>'meh')::int then 'meh' else 'bad' end;
      select * into e from wb.life_events ev where ev.grp = 'day' and not ev.step and (ev.seasons is null or sn = any(ev.seasons))
        and (ev.floor is null or ev.floor = f.kind or (ev.floor = any(kinds) and wb.pick(s || 'away', 3) = 0))
        and (ev.fear is null or ev.fear = a.fear)
        and (ev.needs is null or (ev.needs = 'friend' and friend.id is not null) or (ev.needs = 'sweetheart' and heart.id is not null))
        and (other.id is not null or ev.say::text not like '%{other}%')
        and (v_life->'next' is null or ev.next is null)
        and not exists (select 1 from wb.diary x where x.apprentice_id = aid and x.day > d - ev.cool and ev.key = any(x.keys))
        and not exists (select 1 from wb.diary x join wb.apprentices y on y.id = x.apprentice_id where x.day = d and y.wizard_id = a.wizard_id and ev.key = any(x.keys))
        order by (ev.seasons is not null and wb.pick(s || 'season', 100) < (r->>'season')::int) desc, (ev.tone = v_tone) desc, wb.ahash((s || ev.key)) limit 1;
    end if;
    if e.key is not null then
      -- each telling of an event they have had before uses its next wording
      cnt := (select count(*) from wb.diary x where x.apprentice_id = aid and e.key = any(x.keys))::int;
      parts := parts || wb.fill(e.say->'t'->>((cnt + wb.pick(aid::text || e.key, 7)) % jsonb_array_length(e.say->'t')), ctx);
      ks := ks || e.key;
      if e.tone = 'good' then good := good + 1; elsif e.tone = 'bad' then bad := bad + 1; end if;
      v_memo := coalesce(v_memo, wb.fill(e.memo, ctx, false));
      if e.milestone is not null then v_story := v_story || jsonb_build_array(jsonb_build_object('day', d, 'text', e.milestone)); end if;
      if e.next is not null then
        v_life := v_life || jsonb_build_object('next', jsonb_build_object('key', e.next[1 + wb.pick(s || 'nx', cardinality(e.next))],
          'on', d + e.gap[1] + wb.pick(s || 'gap', e.gap[2] - e.gap[1] + 1), 'other', other.id));
      end if;
    end if;

    -- their dream, a step at a time
    if wb.pick(s || 'goal', 100) < (r->>'goal')::int and cardinality(parts) < 5
       and (v_life->>'goal_at' is null or d - (v_life->>'goal_at')::date >= 3) then
      cnt := coalesce((v_life->>'goal_step')::int, 0) + 1;
      if cnt <= 4 then
        l := wb.fresh_line('goal_' || cnt, s, aid, d, 60); ks := ks || (l.kind || ':' || l.n); parts := parts || wb.fill(l.text, ctx);
        v_life := v_life || jsonb_build_object('goal_step', cnt, 'goal_at', d);
      else
        l := wb.fresh_line('goal_done', s, aid, d, 60); ks := ks || (l.kind || ':' || l.n); parts := parts || wb.fill(l.text, ctx);
        v_story := v_story || jsonb_build_array(jsonb_build_object('day', d, 'text', 'Achieved a dream: ' || cur_goal));
        good := good + 2; v_memo := coalesce(v_memo, cur_goal);
        v_life := v_life || jsonb_build_object('goal_step', 0, 'goal_at', d, 'goals', coalesce(v_life->'goals', '[]') || to_jsonb(cur_goal));
        cur_goal := wb.fresh_bit('goal', s, array(select x.goal from wb.apprentices x where x.wizard_id = a.wizard_id)
                  || array(select jsonb_array_elements_text(v_life->'goals')));
        l := wb.fresh_line('goal_new', s, aid, d, 60); ks := ks || (l.kind || ':' || l.n);
        parts := parts || wb.fill(l.text, ctx || jsonb_build_object('goal', cur_goal));
      end if;
    end if;

    -- friends and sweethearts: new ones (made in the tower's day), and time with old ones
    for bond in select * from wb.bonds b where aid in (b.a, b.b) and b.since = d loop
      ctx := ctx || jsonb_build_object('other', (select x.name from wb.apprentices x where x.id = case when bond.a = aid then bond.b else bond.a end),
                                       'otherlike', (select x.likes[1] from wb.apprentices x where x.id = case when bond.a = aid then bond.b else bond.a end));
      if bond.kind <> 'friend'
         or exists (select 1 from wb.life_marks lm where lm.apprentice_id = aid and lm.day = d and lm.kind = 'heart' and lm.other in (bond.a, bond.b)) or exists (select 1 from wb.life_marks lm where lm.apprentice_id = aid and lm.day = d and lm.kind in ('feud', 'rival') and lm.other in (bond.a, bond.b)) then
        continue;   -- told with the squabble or the rivalry, or by a heart mark (wb.heart_page)
      else
        l := wb.fresh_line('new_friend', s, aid, d, 14); good := good + 1;
      end if;
      ks := ks || (l.kind || ':' || l.n); parts := parts || wb.fill(l.text, ctx);
    end loop;
    -- who they bumped into, and how love and friendship moved along today (both sides tell it)
    rt := wb.heart_page(aid, d, s, ctx);
    if rt is not null then
      parts := parts || array(select jsonb_array_elements_text(rt->'parts')); ks := ks || array(select jsonb_array_elements_text(rt->'keys'));
      good := good + (rt->>'good')::int; bad := bad + (rt->>'bad')::int;
      v_story := v_story || coalesce(rt->'story', '[]'); v_memo := coalesce(v_memo, rt->>'memo');
    end if;
    -- some apprentices never fall for anyone, and are happy that way
    if wb.single(aid) and wb.pick(s || 'solo', 100) < (r->>'solo')::int and cardinality(parts) < 5 then
      l := wb.fresh_line('single', s, aid, d, 40); ks := ks || (l.kind || ':' || l.n); parts := parts || l.text;
    end if;
    if wb.pick(s || 'bond', 100) < (r->>'bond')::int and cardinality(parts) < 5 and (heart.id is not null or friend.id is not null) then
      if heart.id is not null and (friend.id is null or wb.pick(s || 'hf', 2) = 0) then
        if not exists (select 1 from wb.bonds b where b.a = least(aid, heart.id) and b.b = greatest(aid, heart.id) and b.since = d) then
          l := wb.fresh_line('sweetheart', s, aid, d, 10); good := good + 1;
          ks := ks || (l.kind || ':' || l.n); parts := parts || (heart.name || ' and I ' || l.text || '.');
        end if;
      elsif not exists (select 1 from wb.bonds b where b.a = least(aid, friend.id) and b.b = greatest(aid, friend.id) and b.since = d) then
        l := wb.fresh_line(case when exists (select 1 from wb.bonds b where b.a = least(aid, friend.id) and b.b = greatest(aid, friend.id) and b.kind = 'best')
                                and wb.pick(s || 'bt', 2) = 0 then 'best_time' else 'friend_time' end, s, aid, d, 10);
        ks := ks || (l.kind || ':' || l.n); parts := parts || wb.fill(l.text, ctx || jsonb_build_object('other', friend.name));
      end if;
    end if;

    -- looking back a few days
    if wb.pick(s || 'cb', 100) < (r->>'callback')::int and cardinality(parts) < 5 then
      select x.memo into t from wb.diary x where x.apprentice_id = aid and x.day between d - 6 and d - 2 and x.memo is not null order by x.day desc limit 1;
      if t is not null then l := wb.fresh_line('callback', s, aid, d, 14); ks := ks || (l.kind || ':' || l.n); parts := parts || format(l.text, t); end if;
    end if;
    -- a quiet day still gets a little something of its own
    if cardinality(parts) = wx then
      -- not one they used lately, nor one a tower-mate used today
      select * into l from wb.life_lines ll where ll.kind = 'small'
        order by exists (select 1 from wb.diary x where x.apprentice_id = aid and x.day >= d - 14 and ('small:' || ll.n) = any(x.keys)),
                 exists (select 1 from wb.diary x join wb.apprentices y on y.id = x.apprentice_id where x.day = d and y.wizard_id = a.wizard_id and ('small:' || ll.n) = any(x.keys)),
                 wb.ahash((s || ll.n)) limit 1;
      ks := ks || (l.kind || ':' || l.n); parts := parts || wb.fill(l.text, ctx);
    end if;
    -- and how it felt
    v_tone := case when bad > good then 'bad' when good > bad then 'good' else 'meh' end;
    if wb.pick(s || 'close', 100) < (r->>'close')::int then
      l := wb.fresh_line('close_' || v_tone, s, aid, d, 7); ks := ks || (l.kind || ':' || l.n); parts := parts || l.text;
    end if;

    -- an ordinary day (nothing to remember, no new chapter in their story, no new bond, not a bad day) is
    -- mostly left unwritten: the row keeps its keys, so cooldowns and wordings still count it, but no text
    if v_memo is null and v_tone <> 'bad' and jsonb_array_length(coalesce(v_story, '[]')) = n0
       and not exists (select 1 from wb.bonds b where aid in (b.a, b.b) and b.since = d)
       and wb.pick(s || 'ordinary', 100) >= coalesce((r->>'ordinary')::int, 100) then
      parts := '{}';
    end if;
    insert into wb.diary (apprentice_id, day, text, keys, tone, memo) values (aid, d, array_to_string(parts, ' '), ks, v_tone, v_memo) on conflict do nothing;
    d := d + 1;
  end loop;
  update wb.apprentices set story = v_story, life = v_life, goal = cur_goal where id = aid;
end $function$;

-- how often (%) an apprentice's own event, or the tower's, is one of the season's when there is a choice
update wb.config set value = value || '{"season": 35}' where key = 'life';

-- the Summer That Would Not End needs another season to spoil, and snow in July needs a July
update wb.bigbad_variants set seasons = '{autumn,winter,spring}' where key = 'endless_summer';
update wb.bigbad_variants set seasons = '{summer}' where key = 'july_snow';

-- Generated by tools/life/seasons.mjs. Edit that file, not this one.
delete from wb.life_events where key in ('neighbour_snow_war', 'snowed_in', 'frozen_wash', 'long_night_tales', 'ice_slide', 'chilblain', 'hot_brick', 'snow_boots_wet', 'breath_dragon', 'robin_crumbs', 'six_blankets', 'tray_sledging', 'first_blossom', 'under_the_beds', 'lamb_visit', 'nest_hat', 'sneeze_season', 'puddle_jump', 'seed_mystery', 'seed_grown', 'coat_off', 'lambing_song', 'blossom_soup', 'kite_flying', 'first_heat', 'cellar_nap', 'ice_wizardry', 'midnight_swim', 'nose_burn', 'butter_melt', 'grass_nap', 'wasp_picnic', 'robe_sleeves', 'late_light', 'cricket_choir', 'splash_ambush', 'first_leaf', 'jam_flood', 'leaf_pile', 'fog_supper', 'mushroom_walk', 'geese_leaving', 'wet_leaf_slip', 'apple_shoulder', 'first_fire', 'chestnut_pop', 'dark_early');

insert into wb.life_events (key, grp, tone, memo, say, next, gap, step, extra, seasons) values
  ('neighbour_snow_war', 'happening', 'meh', 'the snowball war', '{"t":["The tower next door started a snowball war. We finished it. Then they finished it again. Then there was soup.","Snowball war with the tower next door. We won, but they have my mitten and are asking for terms."]}'::jsonb, null, null, false, null, array['winter']::text[]),
  ('snowed_in', 'happening', 'meh', 'being snowed in', '{"t":["Snowed in. The front door opens on to a wall of white with the shape of the door in it.","We could not get out for snow, so nobody could make us. Best day of the year."]}'::jsonb, null, null, false, null, array['winter']::text[]),
  ('frozen_wash', 'happening', 'meh', 'the frozen washing', '{"t":["The washing froze on the line. Nine robes marched in through the door on their own two hems.","All our robes froze solid. We stood them round the fire and they bowed, one by one, as they thawed."]}'::jsonb, null, null, false, null, array['winter']::text[]),
  ('long_night_tales', 'happening', 'meh', 'the long night of stories', '{"t":["Longest night yet, so we sat up and told stories. Mine had a goose in it. They all have a goose in them.","Everyone piled round the fire with blankets for stories. I was a pillow for three people and proud of it."]}'::jsonb, null, null, false, null, array['winter']::text[]),
  ('ice_slide', 'day', 'good', null, '{"t":["Somebody polished the ice in the courtyard. I went from the gate to the kitchen in one go, still holding the tray.","Slid all the way across the frozen pond on purpose. The second half was not on purpose."]}'::jsonb, null, null, false, null, array['winter']::text[]),
  ('chilblain', 'day', 'bad', null, '{"t":["My toes have gone a colour we do not have a name for. Sat with them by the fire until they forgave me."]}'::jsonb, null, null, false, null, array['winter']::text[]),
  ('hot_brick', 'day', 'good', null, '{"t":["Took a hot brick to bed. {other} asked what its name was. It did not have one until then. It is Gerald."]}'::jsonb, null, null, false, null, array['winter']::text[]),
  ('snow_boots_wet', 'day', 'bad', null, '{"t":["Put my boots on. There was snow in them. I would like to speak to whoever did that, and I know it was a minion."]}'::jsonb, null, null, false, null, array['winter']::text[]),
  ('breath_dragon', 'day', 'good', null, '{"t":["So cold that my breath smoked. Was a dragon all morning. {other} surrendered."]}'::jsonb, null, null, false, null, array['winter']::text[]),
  ('robin_crumbs', 'day', 'good', null, '{"t":["Fed the robin on the sill. It brought a friend. By noon I had a committee."]}'::jsonb, null, null, false, null, array['winter']::text[]),
  ('six_blankets', 'day', 'meh', null, '{"t":["Slept under six blankets. Could not turn over. Had to be let out by {other}."]}'::jsonb, null, null, false, null, array['winter']::text[]),
  ('tray_sledging', 'fad', 'good', null, '{"start":["Went down the hill on a tea tray. Went straight back up the hill.","Someone lent me their second best tray. I am a sledger now."],"doing":["New record on the tea tray: gate to duck pond. The ducks have asked for a warning next time.","Waxed my tray. Regretted it about halfway down."],"over":["Gave the tray back to the Kitchen. It is a different shape from when I borrowed it."]}'::jsonb, null, null, false, '{"name":"tea tray sledging","fallout":[{"c":"Every tray in {wizard}''s tower has gone down the hill, and tea there is now served by hand, one cup at a time, by someone walking very slowly.","d":"There are no trays left. I carried tea up four floors in my hands today. Every tray is at the bottom of the hill."},{"c":"Sledgers from {wizard}''s tower came down the hill so fast that two of them arrived in tomorrow, and had to wait for the rest.","d":"The sledging got very fast. Two of us arrived a bit before we set off. They had already put the kettle on."}]}'::jsonb, array['winter']::text[]),
  ('first_blossom', 'happening', 'meh', 'the first blossom', '{"t":["The first blossom is out! One tree, one branch, eleven flowers. We have all been to look at it.","First day of spring. {wizard} opened every window and the winter blew out all at once, with some of the paperwork."]}'::jsonb, null, null, false, '{"turn":"spring"}'::jsonb, array['spring']::text[]),
  ('under_the_beds', 'happening', 'meh', 'what was under the beds', '{"t":["Spring cleaning. We moved the beds and found nine odd socks, a trombone and Tuesday''s soup.","Spring cleaning. Nobody knows whose the trombone is. Nobody is asking loudly."]}'::jsonb, null, null, false, null, array['spring']::text[]),
  ('lamb_visit', 'happening', 'meh', 'the lambs', '{"t":["Lambs got in downstairs. They bounced up two flights and could not work out down.","Four lambs in the tower today. We formed a chain on the stairs and passed them along like buckets."]}'::jsonb, null, null, false, null, array['spring']::text[]),
  ('nest_hat', 'happening', 'meh', 'the nest', '{"t":["A robin has nested in {wizard}''s second best hat. The hat is not to be moved until the robin says so.","There is a nest in {wizard}''s hat. We are all tiptoeing past the hat stand."]}'::jsonb, null, null, false, null, array['spring']::text[]),
  ('sneeze_season', 'day', 'bad', 'the sneezing', '{"t":["Pollen. I sneezed forty times before lunch and put out two candles that were in another room."]}'::jsonb, null, null, false, null, array['spring']::text[]),
  ('puddle_jump', 'day', 'good', null, '{"t":["Jumped in every puddle between here and the gate. One was much deeper than the others. Worth it.","Found the best puddle of the year. Told nobody. Went back twice."]}'::jsonb, null, null, false, null, array['spring']::text[]),
  ('seed_mystery', 'day', 'good', 'the mystery seed', '{"t":["Planted a seed with no label. Everyone has a guess. {other} has put a biscuit on \"marrow\"."]}'::jsonb, array['seed_grown']::text[], array[6,12]::int[], false, null, array['spring']::text[]),
  ('seed_grown', 'day', 'good', null, '{"t":["The mystery seed has come up. It is a slightly larger mystery.","The mystery seed is a marrow. {other} is insufferable, and has eaten my biscuit."]}'::jsonb, null, null, true, null, array['spring']::text[]),
  ('coat_off', 'day', 'meh', null, '{"t":["Went out without a coat because it is spring. It is not that much spring."]}'::jsonb, null, null, false, null, array['spring']::text[]),
  ('lambing_song', 'day', 'good', null, '{"t":["The birds start at four in the morning now. I lay there and learned the tune."]}'::jsonb, null, null, false, null, array['spring']::text[]),
  ('blossom_soup', 'day', 'meh', null, '{"t":["Blossom blew in at supper and landed in everybody''s soup. We ate it. It tasted of soup."]}'::jsonb, null, null, false, null, array['spring']::text[]),
  ('kite_flying', 'fad', 'good', null, '{"start":["Made a kite out of an old robe. It flew better than the robe ever fitted.","Someone let me hold their kite for one minute. I need a kite."],"doing":["Got my kite higher than the weathercock. The weathercock looked away.","My kite is stuck in the only tree for a mile. I have written to it."],"over":["My kite came down on its own and I left it folded. We had a good spring."]}'::jsonb, null, null, false, '{"name":"kite flying","fallout":[{"c":"So many kites went up from {wizard}''s tower that a passing heron had to ask for directions.","d":"There were so many kites up today that a heron landed and asked the way. Somebody drew it a map."},{"c":"The kite flyers of {wizard}''s tower tied all their strings to one doorknob, and the wind has taken the door.","d":"We tied all the kites to one door so we could have lunch. We have no door there now. Lunch was nice."}]}'::jsonb, array['spring']::text[]),
  ('first_heat', 'happening', 'meh', 'the first hot day', '{"t":["First day of summer. The candles have gone soft and so has the Foreman.","Summer is here! Everyone took their boots off at once. It was a mistake, but a shared one."]}'::jsonb, null, null, false, '{"turn":"summer"}'::jsonb, array['summer']::text[]),
  ('cellar_nap', 'happening', 'meh', 'the nap in the cellar', '{"t":["Too hot to work, so the whole tower had a nap in the cellar. Woke up stuck to a barrel.","We all slept in the cellar because it is cool down there. {wizard} snores in Latin."]}'::jsonb, null, null, false, null, array['summer']::text[]),
  ('ice_wizardry', 'happening', 'meh', 'the ice', '{"t":["{wizard} magicked up one enormous block of ice for the hot weather. We sat round it all day like a campfire.","There was ice today! A piece the size of a cow. By supper it was the size of a cat and we said our goodbyes."]}'::jsonb, null, null, false, null, array['summer']::text[]),
  ('midnight_swim', 'happening', 'meh', 'the midnight swim', '{"t":["Too hot to sleep, so we all went for a swim by moonlight. Something in the river joined in. It had lovely manners.","Midnight swim! I went in with one towel and came out with three."]}'::jsonb, null, null, false, null, array['summer']::text[]),
  ('nose_burn', 'day', 'bad', null, '{"t":["Fell asleep on the grass with a book on my face. I now have a pale rectangle."]}'::jsonb, null, null, false, null, array['summer']::text[]),
  ('butter_melt', 'day', 'bad', null, '{"t":["The butter melted, ran off the table and was last seen on the stairs."]}'::jsonb, null, null, false, null, array['summer']::text[]),
  ('grass_nap', 'day', 'good', null, '{"t":["Lay in the long grass and did nothing with great skill.","Found a patch of shade exactly my shape. Stayed till it moved."]}'::jsonb, null, null, false, null, array['summer']::text[]),
  ('wasp_picnic', 'day', 'meh', 'the wasp', '{"t":["Ate lunch outside with a wasp. The wasp chose the menu."]}'::jsonb, null, null, false, null, array['summer']::text[]),
  ('robe_sleeves', 'day', 'meh', null, '{"t":["Cut the sleeves off my robe for the heat. {other} asked for the sleeves. I do not know why and I did not ask."]}'::jsonb, null, null, false, null, array['summer']::text[]),
  ('late_light', 'day', 'good', null, '{"t":["It stays light so late now. Read on the front step until the page went blue."]}'::jsonb, null, null, false, null, array['summer']::text[]),
  ('cricket_choir', 'day', 'meh', null, '{"t":["There is one cricket in my room. I have thanked it. It thinks I want more."]}'::jsonb, null, null, false, null, array['summer']::text[]),
  ('splash_ambush', 'fad', 'good', null, '{"start":["Got a jug of water down the neck on the stairs. It is war, and I am so much cooler.","I have joined the splashing. I keep a full teapot on me at all times."],"doing":["Waited behind a door for an hour with a bucket. It was {wizard}. We have agreed it was a leak.","Soaked twice before breakfast. My revenge is chilling in the cellar."],"over":["Laid down my bucket. I would like one dry sock."]}'::jsonb, null, null, false, '{"name":"splash ambushes","fallout":[{"c":"The splashing at {wizard}''s tower reached such heights that three ducks moved in.","d":"There are ducks on the second landing. In fairness, there is a pond there now."},{"c":"A great splash battle in {wizard}''s tower ended in a draw when somebody drank the ammunition.","d":"The big splash battle ended because somebody drank all the water. It was a hot day. I am not sorry."}]}'::jsonb, array['summer']::text[]),
  ('first_leaf', 'happening', 'meh', 'the first leaf', '{"t":["The first leaf came down today. A minion caught it and will not put it down.","First day of autumn. The trees went gold overnight and are being very modest about it."]}'::jsonb, null, null, false, '{"turn":"autumn"}'::jsonb, array['autumn']::text[]),
  ('jam_flood', 'happening', 'meh', 'the jam', '{"t":["Jam day. The pot boiled over and we now have a jam landing. It is sticky, but it is a very good year for plums.","Everyone made jam. I have jam in my boots, and I was nowhere near the jam."]}'::jsonb, null, null, false, null, array['autumn']::text[]),
  ('leaf_pile', 'happening', 'meh', 'the leaf pile', '{"t":["We raked every leaf into one pile as high as the door and took turns. {wizard} went last and has not come out.","Jumped in the great leaf pile. So had a hedgehog, earlier. We have both apologised."]}'::jsonb, null, null, false, null, array['autumn']::text[]),
  ('fog_supper', 'happening', 'meh', 'the foggy supper', '{"t":["Fog so thick at supper that I ate somebody else''s. It was better than mine.","Autumn fog all day. We rang a spoon on a pan so people could find the stairs."]}'::jsonb, null, null, false, null, array['autumn']::text[]),
  ('mushroom_walk', 'day', 'good', null, '{"t":["Went looking for mushrooms. Found a ring of them, stood in it, and was home by last Tuesday.","Found a mushroom as big as my hat. Swapped them for a joke. Nobody noticed until noon."]}'::jsonb, null, null, false, null, array['autumn']::text[]),
  ('geese_leaving', 'day', 'meh', 'the geese leaving', '{"t":["The geese flew south over the tower, shouting. I shouted back. I think we parted as friends."]}'::jsonb, null, null, false, null, array['autumn']::text[]),
  ('wet_leaf_slip', 'day', 'bad', null, '{"t":["Slipped on a wet leaf and slid the whole length of the courtyard. Got a round of applause and a bruise."]}'::jsonb, null, null, false, null, array['autumn']::text[]),
  ('apple_shoulder', 'day', 'bad', null, '{"t":["An apple fell on me. Then another. I looked up and the squirrel looked away."]}'::jsonb, null, null, false, null, array['autumn']::text[]),
  ('first_fire', 'day', 'good', null, '{"t":["They lit the big fire tonight, the first time since spring. Everybody was suddenly very interested in sitting still."]}'::jsonb, null, null, false, null, array['autumn']::text[]),
  ('chestnut_pop', 'day', 'good', null, '{"t":["Roasted chestnuts with {other}. One went off like a cannon and is still up there in the rafters."]}'::jsonb, null, null, false, null, array['autumn']::text[]),
  ('dark_early', 'day', 'meh', null, '{"t":["Dark before supper now. I walked into {other}, and we both said sorry to the coat stand."]}'::jsonb, null, null, false, null, array['autumn']::text[]);

update wb.life_events e set seasons = x.s from (values
  ('first_snow', array['winter']::text[]),
  ('snowball', array['winter']::text[]),
  ('first_snowman', array['winter']::text[]),
  ('obs_cold', array['autumn', 'winter']::text[]),
  ('spring_clean', array['spring']::text[]),
  ('duckling_parade', array['spring']::text[]),
  ('garden_bloom', array['spring', 'summer']::text[]),
  ('bee_ear', array['spring', 'summer']::text[]),
  ('picnic', array['spring', 'summer']::text[]),
  ('firefly_jar', array['summer']::text[]),
  ('berry_picking', array['summer', 'autumn']::text[]),
  ('giant_pumpkin', array['autumn']::text[]),
  ('conkers', array['autumn']::text[]),
  ('leaf_collecting', array['autumn']::text[])) x(k, s) where e.key = x.k;

update wb.life_events set extra = coalesce(extra, '{}') || '{"turn": "winter"}' where key = 'first_snow';

delete from wb.life_lines where (kind = 'weather' and n >= 40) or kind in ('turn_winter', 'turn_spring', 'turn_summer', 'turn_autumn');

insert into wb.life_lines (kind, n, text, seasons) values
  ('weather', 40, 'Snow up to the second step.', array['winter']::text[]),
  ('weather', 41, 'So cold the bell rang flat.', array['winter']::text[]),
  ('weather', 42, 'Snowing in big slow flakes, like it had all day.', array['winter']::text[]),
  ('weather', 43, 'Dark by teatime, and very starry.', array['winter']::text[]),
  ('weather', 44, 'Sun and rain at once. Nobody knew what to wear.', array['spring']::text[]),
  ('weather', 45, 'Blossom blowing about like confetti.', array['spring']::text[]),
  ('weather', 46, 'Soft rain, and everything smelled green.', array['spring']::text[]),
  ('weather', 47, 'April weather: all of it, twice.', array['spring']::text[]),
  ('weather', 48, 'Hot. The gargoyles were panting.', array['summer']::text[]),
  ('weather', 49, 'Not one cloud. We checked.', array['summer']::text[]),
  ('weather', 50, 'So warm the candles leaned.', array['summer']::text[]),
  ('weather', 51, 'A summer storm, and then steam off the roof.', array['summer']::text[]),
  ('weather', 52, 'Leaves going past the window sideways.', array['autumn']::text[]),
  ('weather', 53, 'Cold in the morning, gold by noon.', array['autumn']::text[]),
  ('weather', 54, 'Wind with leaves in it.', array['autumn']::text[]),
  ('weather', 55, 'The first real chill. Scarves everywhere.', array['autumn']::text[]);

update wb.life_lines l set seasons = x.s from (values
  (1, array['autumn', 'winter', 'spring']::text[]),
  (2, array['autumn', 'winter']::text[]),
  (3, array['spring', 'summer', 'autumn']::text[]),
  (5, array['winter']::text[]),
  (9, array['spring', 'summer', 'autumn']::text[]),
  (10, array['winter']::text[]),
  (12, array['winter', 'spring']::text[]),
  (13, array['summer']::text[]),
  (16, array['spring', 'autumn']::text[]),
  (17, array['autumn', 'winter']::text[]),
  (19, array['winter']::text[])) x(n, s) where l.kind = 'weather' and l.n = x.n;

insert into wb.life_lines (kind, n, text) values
  ('turn_winter', 0, 'The first snow fell on the 1st of December. The geese took it personally.'),
  ('turn_winter', 1, 'Winter came in the night and left its boots in the hall. The whole island is white and rather quiet.'),
  ('turn_winter', 2, 'Snow fell on every tower at once, and for one morning nobody was late, because nobody went.'),
  ('turn_spring', 0, 'Spring arrived on the 1st of March, a little out of breath. The first blossom has been seen, counted and congratulated.'),
  ('turn_spring', 1, 'The snow packed up and left without paying. Blossom has moved into its room.'),
  ('turn_spring', 2, 'The island thawed on the 1st of March, and several hats lost in December have come to light.'),
  ('turn_summer', 0, 'Summer began on the 1st of June. The cheese has been moved to the cellar for its own safety.'),
  ('turn_summer', 1, 'Summer came, and every tower on the island opened every window it had. The hum is thought to be bees.'),
  ('turn_summer', 2, 'The long days are here. The sun was asked to leave at nine and said it would just finish its drink.'),
  ('turn_autumn', 0, 'The leaves turned on the 1st of September, all of them, as if somebody had given a signal.'),
  ('turn_autumn', 1, 'Autumn came in with muddy boots and an armful of apples, and was forgiven.'),
  ('turn_autumn', 2, 'The trees went gold on the 1st of September. The squirrels have declared it a working holiday.');
