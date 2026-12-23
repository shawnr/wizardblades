-- Tomes of History: each mark in a month's notes carries "about", what that cold, craze or squabble
-- is in the game's own words, so the Archivist can explain it to a reader who has never played (Shawn, Dec 22).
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
                and (c.wizard_id = wid or c.kind in ('bigbad', 'announce', 'milestone'))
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
