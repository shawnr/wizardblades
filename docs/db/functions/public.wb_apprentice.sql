-- callable by: anon
CREATE OR REPLACE FUNCTION public.wb_apprentice(spell text, id bigint)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); a wb.apprentices; f wb.floors; today date := wb.game_day(now());
begin
  if w.id is null then return wb.denied(); end if;
  select * into a from wb.apprentices x where x.id = wb_apprentice.id;
  if a.id is null then perform wb.fail('Nobody by that name works here.'); end if;
  perform wb.write_diary(a.id);
  select * into a from wb.apprentices x where x.id = wb_apprentice.id;
  f := wb.apprentice_floor(a.id);
  return json_build_object('id', a.id, 'name', a.name, 'quirk', a.quirk, 'tower', a.wizard_id, 'joined_at', a.joined_at,
    'likes', a.likes, 'fear', a.fear, 'goal', a.goal, 'strength', a.strength, 'weakness', a.weakness,
    'home', a.home, 'before', a.before, 'why', a.why, 'story', a.story,
    'floor', json_build_object('idx', f.idx, 'kind', f.kind),
    -- today so far, with real times, and where they are now
    'today', (select jsonb_build_object('day', today, 'n', wb.game_day_n(today), 'off', x.r->'off', 'owl', x.r->'owl', 'dorm', x.r->'dorm', 'now', wb.routine_now(x.r),
                'blocks', (select jsonb_agg(b || jsonb_build_object('start', wb.routine_at(today, (b->>'from')::int), 'end', wb.routine_at(today, (b->>'to')::int))
                                            order by (b->>'from')::int) from jsonb_array_elements(x.r->'blocks') b
                            -- only what has happened so far: nobody gets to read ahead
                            where wb.routine_at(today, (b->>'from')::int) <= now()))
              from (select wb.routine_of(a.id, today) r) x where a.away_since is null),
    'now', (select coalesce(json_agg(case m.kind when 'sick' then 'has ' || (e.extra->>'name')
                                                 when 'fad' then 'into ' || (e.extra->>'name')
                                                 else 'not speaking to ' || o.name end order by m.kind), '[]')
            from wb.life_marks m join wb.life_events e on e.key = m.key left join wb.apprentices o on o.id = m.other
            where m.apprentice_id = a.id and m.day = today and m.kind in ('sick', 'fad', 'feud') and (m.step < m.len or m.kind = 'sick')),
    -- a crush shows only on the card of the one who has it; mentors show from both sides
    'people', (select coalesce(json_agg(json_build_object('id', o.id, 'name', o.name, 'since', b.since, 'met_at', p.met_at,
                 'tower', case when o.wizard_id <> a.wizard_id then (select z.name || '''s tower' from wb.wizards z where z.id = o.wizard_id) end,
                 'kind', case when b.kind = 'crush' and b.by_id <> a.id then 'friend' when b.kind = 'steady' and b.promised is not null then 'promised'
                              when b.kind = 'steady' then 'sweetheart'
                              when b.kind = 'mentor' and b.by_id = a.id then 'mentee' else b.kind end) order by b.kind desc, o.name), '[]')
               from wb.bonds b join wb.apprentices o on o.id = case when b.a = a.id then b.b else b.a end
               left join wb.pairs p on p.a = b.a and p.b = b.b where a.id in (b.a, b.b)),
    'diary', (select coalesce(json_agg(json_build_object('day', d.day, 'n', wb.game_day_n(d.day), 'text', ltrim(d.text || coalesce(' ' || (select string_agg(n.text, ' ' order by n.id) from wb.tea_notes n where n.apprentice_id = a.id and n.day = d.day), ''))) order by d.day desc), '[]') from (select * from wb.diary x where x.apprentice_id = a.id
                 and (x.text <> '' or exists (select 1 from wb.tea_notes n where n.apprentice_id = a.id and n.day = x.day)) order by x.day desc limit 14) d),
    'pets', (select coalesce(json_agg(json_build_object('kind', p.kind, 'name', p.name, 'from', z.name, 'at', p.at) order by p.at), '[]')
             from wb.pets p left join wb.wizards z on z.id = p.from_id where p.apprentice_id = a.id and p.gone is null),
    'condition', case a.condition when 'cane' then 'walks with a cane' when 'hand' then 'has a stiff hand' when 'eye' then 'sees little out of one eye'
                                  when 'cough' then 'has a cough that comes back every winter' when 'tired' then 'tires more easily than before' end,
    'away', case when a.away_since is not null then json_build_object('since', a.away_since, 'at', coalesce((select o.name || '''s tower' from wb.wizards o where o.id = a.away_to), 'the Crossroads Teahouse')) end);
end $function$;
