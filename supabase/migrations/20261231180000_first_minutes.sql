-- The first five minutes, longer lists, a softer stone wall and livelier diaries (Shawn, Dec 31).

-- Four floors' worth of Mana to start with, so the first few minutes are spent building instead of waiting.
-- The Foreman and the Archivist still never choose anything: their lists are longer, for rising amounts of Lore, up to
-- six places each. Past work_steep_after floors each floor takes 1.3 times the stones of the last instead of 1.5.
update wb.config set value = value || '{"start_mana": 450, "clipboard_lore": [120, 1500, 8000, 30000, 100000], "work_steep_after": 14, "work_steep_growth": 1.3}'::jsonb
  || jsonb_build_object('research', value->'research' || '{"list_lore": [150, 2000, 10000, 40000, 120000]}'::jsonb) where key = 'econ';

CREATE OR REPLACE FUNCTION wb.floor_work(n_floors integer)
 RETURNS integer
 LANGUAGE sql
 STABLE
AS $function$
  select round((e->>'floor_work')::float * ((e->>'floor_work_growth')::float ^ least(n_floors, (e->>'work_steep_after')::int))
    -- past work_steep_after floors the climb is gentler
    * ((e->>'work_steep_growth')::float ^ greatest(0, n_floors - (e->>'work_steep_after')::int)))::int
  from (select wb.cfg('econ') e) c
$function$;


-- floors already going up in tall towers get the new size too
update wb.towers t set building = t.building || jsonb_build_object('need', x.need, 'done', least(x.need - 1, (t.building->>'done')::float))
  from (select tw.wizard_id, wb.floor_work((select count(*)::int from wb.floors f where f.wizard_id = tw.wizard_id)) need from wb.towers tw) x
  where x.wizard_id = t.wizard_id and t.building is not null and (t.building->>'need')::float > x.need;

CREATE OR REPLACE FUNCTION public.wb_codex()
 RETURNS json
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select json_build_object(
    'unlock', e->'unlock',
    'schools', (select json_object_agg(s, wb.affinity(s)) from unnest(array['fire','hedge','seeing','trickery','weather']) s),
    'start_mana', (e->>'start_mana')::int,
    'floor_cost', (e->>'floor_cost')::int,
    'conjure_at', (e->>'conjure_at')::int,
    'named_at', (e->'named_at'->>0)::int,
    'floors_per_defense', (e->>'floors_per_defense')::int,
    'builders_after', (e->>'builders_after')::int,
    'queue_slots', (e->>'queue_slots')::int,
    'foreman_lore', (e->>'foreman_lore')::int,
    'clipboard_lore', (e->'clipboard_lore'->>0)::int, 'clipboard_more', (e->>'clipboard_slots')::int,
    'queue_max', wb.queue_slots(jsonb_array_length(e->'clipboard_lore')), 'list_max', wb.study_slots(jsonb_array_length(e#>'{research,list_lore}')),
    'archivist_lore', (e#>>'{research,archivist_lore}')::int, 'list_slots', (e#>>'{research,list_slots}')::int,
    'list_lore', (e#>'{research,list_lore}'->>0)::int, 'list_more', (e#>>'{research,list_extra}')::int,
    'cap_hours', (e->>'cap_hours')::int,
    'per_address', (e->>'wizards_per_email')::int,
    'affinity_pct', round(((e->>'affinity')::numeric - 1) * 100),
    'rules', wb.rules(),
    'studies', (select json_agg(json_build_object('name', u.name, 'does', u.does, 'max', u.max, 'needs', u.needs) order by u.ord) from wb.upgrades u),
    'defenses', (select json_agg(json_build_object('name', d.name, 'stat', d.round, 'does', d.does, 'kinds', d.kinds,
                   'min_level', d.min_level, 'distinct_kinds', d.distinct_kinds) order by d.ord) from wb.defense_kinds d),
    'spells', (select json_agg(json_build_object('name', s.name, 'stat', s.stat, 'does', s.does, 'kinds', s.kinds,
                 'min_level', s.min_level, 'distinct_kinds', s.distinct_kinds) order by s.ord) from wb.spell_kinds s where s.gear is null),
    'bigbads', (select json_agg(json_build_object('name', b.name, 'floors', b.floors, 'stat', b.stat, 'hint', b.hint) order by b.key) from wb.bigbad_kinds b),
    'foes', (select json_agg(json_build_object('key', f.key, 'name', f.name, 'solo', f.solo, 'plural', f.plural, 'hint', f.hint) order by f.key) from wb.foes f),
    'shop', (select json_agg(json_build_object('kind', i.kind, 'name', i.name, 'price', i.price, 'does', i.does, 'needs', i.effect->>'needs') order by i.kind, i.ord) from wb.shop_items i))
  from (select wb.cfg('econ') e) c
$function$;


-- what apprentices write about an attack. {foe} is its name; raid_foe_<key> lines are about one sort of attacker.
insert into wb.life_lines (kind, n, text) values
  ('raid_rout', 1, '{foe} came to the tower. We sent them packing! I cheered until I was hoarse.'),
  ('raid_rout', 2, 'We won against {foe}! I threw a spoon. It helped.'),
  ('raid_rout', 3, '{foe} turned up at lunch and had gone by pudding. Nobody even put their fork down.'),
  ('raid_rout', 4, 'I watched us see off {foe} from the third stair. Very good view. Would watch again.'),
  ('raid_rout', 5, '{foe} got as far as the doormat. The doormat has never been prouder.'),
  ('raid_rout', 6, 'Somebody shouted BOO at {foe} and it simply worked. We have been rehearsing all these years for nothing.'),
  ('raid_rout', 7, '{foe} tried the front door. It says PULL. They pushed. By the time they had worked it out we were ready.'),
  ('raid_rout', 8, 'We chased off {foe} and everyone claims they did the important bit. I did the important bit.'),
  ('raid_rout', 9, '{foe} left in such a hurry that there was a shoe on the step. I am keeping it.'),
  ('raid_rout', 10, 'A short visit from {foe}. I had only just found my helmet, which is a saucepan.'),
  ('raid_rout', 11, 'I was on lookout when {foe} came. I rang the bell, then hid, then rang it again to be sure.'),
  ('raid_rout', 12, '{foe} ran away, and {wizard} pretended not to be pleased. We could all see the eyebrows.'),
  ('raid_rout', 13, '{foe} fell for the bucket over the door. The BUCKET. I was so happy I had to sit down.'),
  ('raid_rout', 14, 'We beat {foe} before the kettle boiled. {other} timed it.'),
  ('raid_rout', 15, 'I waved a mop at {foe} and roared. I don''t think it was the mop that did it, but I was thanked for the mop.'),
  ('raid_standoff', 1, '{foe} came to the tower. Nobody won. I hid behind a barrel, just in case.'),
  ('raid_standoff', 2, 'A draw with {foe}. Everyone is pretending they meant it.'),
  ('raid_standoff', 3, 'We glared at {foe} and {foe} glared back. After an hour we all had sore faces and went in.'),
  ('raid_standoff', 4, '{foe} would not leave and we would not come out. In the end it rained and that settled it.'),
  ('raid_standoff', 5, 'Both sides ran out of insults. {foe} asked if we had any more and we had to admit we did not.'),
  ('raid_standoff', 6, 'I offered {foe} a biscuit by mistake. It rather took the edge off the fighting.'),
  ('raid_standoff', 7, 'Nobody can say who won against {foe}. There is a list of arguments pinned up in the hall and it is getting long.'),
  ('raid_standoff', 8, '{foe} knocked one flowerpot over and then felt bad about it. So did we. That was the battle.'),
  ('raid_standoff', 9, 'We held the stairs and {foe} held the porch. The porch is draughty, so I say we came out ahead.'),
  ('raid_standoff', 10, '{foe} stayed until teatime and went home without tea, which seems punishment enough.'),
  ('raid_standoff', 11, 'It was so even against {foe} that both sides stopped to check the rules. There are no rules.'),
  ('raid_standoff', 12, 'I had a proper duel with {foe}: a lot of circling, then we both tripped.'),
  ('raid_standoff', 13, '{wizard} and {foe} agreed to call it a misunderstanding. It was not a misunderstanding.'),
  ('raid_standoff', 14, 'We nearly had {foe}. Then we nearly didn''t. Then it was dark.'),
  ('raid_standoff', 15, '{foe} left one room in a state and took nothing. {other} is offended that nothing was worth taking.'),
  ('raid_shenanigans', 1, '{foe} made a terrible mess. I spent the evening tidying and found three of my own socks.'),
  ('raid_shenanigans', 2, '{foe} got in and tracked mud up every stair. I mopped till midnight.'),
  ('raid_shenanigans', 3, '{foe} got all the way to the landing. I pretended to be a coat stand. I was very good at it.'),
  ('raid_shenanigans', 4, 'We lost to {foe}. {other} says we came second.'),
  ('raid_shenanigans', 5, '{foe} rearranged all the furniture. It was clearly meant as an insult, but the chair looks better there.'),
  ('raid_shenanigans', 6, '{foe} had the run of the place for an hour. My bed has been slept in by something with feathers or fur or both.'),
  ('raid_shenanigans', 7, 'I locked myself in the pantry when {foe} got in. For safety, I ate the jam.'),
  ('raid_shenanigans', 8, '{foe} drew a moustache on every portrait. {wizard}''s portrait already had one, so now it has two.'),
  ('raid_shenanigans', 9, 'There was soup on the ceiling after {foe} left. We were not having soup.'),
  ('raid_shenanigans', 10, '{foe} put everything back in the wrong place. I would almost have preferred a proper wrecking.'),
  ('raid_shenanigans', 11, 'Never again will I say "what''s the worst that could happen" while {foe} can hear.'),
  ('raid_shenanigans', 12, 'It took nine of us to get {foe} out of the building and one of us to hold the door. I held the door.'),
  ('raid_shenanigans', 13, '{foe} came and went, and so did my good hat.'),
  ('raid_shenanigans', 14, 'We put up a brave fight against {foe} for about a minute. Then we put up a brave table, and hid under it.'),
  ('raid_shenanigans', 15, '{foe} won, and stayed on afterwards to sing about it. Two verses were about me.'),
  ('raid_foe_geese', 1, 'The geese came. I am not going to talk about the geese.'),
  ('raid_foe_geese', 2, 'One of the geese looked at me as if it knew my middle name. I haven''t told anyone my middle name.'),
  ('raid_foe_auditors', 1, 'The auditors asked to see my receipts. I have never felt fear like it.'),
  ('raid_foe_auditors', 2, 'An auditor told me my broom was unregistered. I have been thinking about it all day.'),
  ('raid_foe_dragon', 1, 'A DRAGON. It sneezed once and we no longer need to sweep the yard.'),
  ('raid_foe_dragon', 2, 'The dragon read us its poem. We clapped. You clap for a dragon.'),
  ('raid_foe_snails', 1, 'The snails came at dawn. They reached the gate around teatime. The waiting was the worst part.'),
  ('raid_foe_golfers', 1, 'A frisbee came through the window, then a very polite apology, then eleven more frisbees.'),
  ('raid_foe_bards', 1, 'The bards would not stop. {other} now hums the chorus in their sleep.'),
  ('raid_foe_bards', 2, 'They rhymed our tower with ''sour''. I will not forget that.'),
  ('raid_foe_mimics', 1, 'I sat on a chair and it was not a chair. I am going to stand for a while.'),
  ('raid_foe_medusas', 1, 'I polished every tray in the kitchen this morning. That turned out to be the plan, and nobody had told me.'),
  ('raid_foe_witches', 1, 'One of the witches complimented my scones, so I am conflicted.'),
  ('raid_foe_frogs', 1, 'There are still frogs. They say it''s over but there are still frogs.'),
  ('raid_foe_gnomes', 1, 'A gnome told me he''d see me in the garden. I have not been in the garden since.'),
  ('raid_foe_fairies', 1, 'The tooth fairies marched round and round with little signs. I agreed with most of the signs.'),
  ('raid_foe_vampires', 1, 'The vampires had to be invited in. Then they got out a brochure. I very nearly signed.'),
  ('raid_foe_unicorns', 1, 'I called one of the unicorns ''sparkly'' and I have been asked to stay indoors next time.'),
  ('raid_foe_weeds', 1, 'The weeds got into the plumbing. The bath grew leaves while I was in it.'),
  ('raid_foe_choir', 1, 'They were terrible people and it was the loveliest thing I have ever heard.'),
  ('raid_foe_sphinx', 1, 'The sphinx asked me a riddle. I said ''potato''. It has gone away to think.'),
  ('raid_foe_pirates', 1, 'I explained to the pirates that we are nowhere near the sea. They have asked for directions.'),
  ('raid_foe_yeti', 1, 'The yeti only wanted somewhere cold to sit. We gave it the attic and nobody has the heart to bring it up.'),
  ('raid_foe_skeletons', 1, 'One of the skeletons lost a hand on the stairs. It came back for it later, very embarrassed.');

CREATE OR REPLACE FUNCTION wb.write_diary(aid bigint)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare a wb.apprentices; today date := wb.game_day(now()); d date; s text; r jsonb := wb.cfg('life');
        f wb.floors; kinds text[]; wiz text; parts text[]; ks text[]; good int; bad int; ctx jsonb; l wb.life_lines;
        e wb.life_events; m record; other wb.apprentices; bond wb.bonds; raid record; bb record; hap text; t text;
        nxt jsonb; friend wb.apprentices; heart wb.apprentices; cnt int; v_story jsonb; v_life jsonb; cur_goal text; crew int; rt jsonb; v_tone text; v_memo text; wx int; n0 int; sn text; fest text;  -- wx: how many lines are not their own (weather, work, the tower's day)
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
    s := aid::text || ':' || d::text; parts := '{}'; ks := '{}'; good := 0; bad := 0; v_memo := null; wx := 0; sn := wb.season_of(d); fest := wb.festival_of(d)->>'key';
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
    -- (the worst one, if there were several; an easy win only makes the page when it was close, a first, or now and then)
    select v.outcome, fo.name, v.foe,
        v.outcome <> 'rout' or (v.rounds#>>'{might,odds}')::float < 1.15 * (wb.cfg('econ')->>'rout_at')::float
        or not exists (select 1 from wb.raids r2 join wb.invasions v2 on v2.id = r2.invasion_id
                       where r2.wizard_id = a.wizard_id and v2.foe = v.foe and v2.arrives_at < v.arrives_at) as told
      into raid from wb.raids rd join wb.invasions v on v.id = rd.invasion_id join wb.foes fo on fo.key = v.foe
      where rd.wizard_id = a.wizard_id and wb.game_day(v.arrives_at) = d
      order by array_position(array['shenanigans', 'standoff', 'rout'], v.outcome), v.arrives_at limit 1;
    if raid.outcome is not null and (raid.told or wb.pick(s || 'raid', 5) = 0) then
      -- half the time something only this sort of attacker would do, if there is a line for it they haven't used
      l := case when wb.pick(s || 'rf', 2) = 0 then wb.fresh_line('raid_foe_' || raid.foe, s, aid, d, 200) end;
      if l.n is null or exists (select 1 from wb.diary x where x.apprentice_id = aid and (l.kind || ':' || l.n) = any(x.keys)) then
        l := wb.fresh_line('raid_' || raid.outcome, s, aid, d, 60);
      end if;
      ks := ks || (l.kind || ':' || l.n);
      parts := parts || wb.fill(l.text, ctx || jsonb_build_object('foe', regexp_replace(regexp_replace(raid.name, '^The ', 'the '), '^A(n?) ', 'a\1 '), 'other', coalesce(other.name, 'one of the minions')));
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
      select * into e from wb.life_events ev where ev.grp = 'day' and not ev.step and (ev.seasons is null or sn = any(ev.seasons) or fest = any(ev.seasons))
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
