-- Apprentices who mingle and fall in love, part 4: hard times and small pets (design approved by
-- Shawn, Dec 19: https://claude.ai/artifact/1hXDb12rKXGL55Ex31WQcc, "Hard times").
--   * Rare and sincere, never caused by a wizard or a player, nobody a villain, no apprentice ever
--     dies. In the diaries only, never the Chronicle.
--   * A serious illness (7-12 game days in bed) or an accident (4-8) is a 'sick' life mark with a
--     key from life_events grp 'hard', so bed rest, no visits and "Right now: has ..." all follow.
--     It never spreads. About 1 in 10 leaves a lasting condition (apprentices.condition: a cane,
--     a stiff hand, a weak eye, a winter cough, tiring easily); they keep working their way.
--   * Heartbreak (a sweetheart's feelings change), news from home (family may die off screen, by
--     letter), a dream that will not happen (then a new one), a falling-out for good, a lost
--     keepsake: life mark kind 'hard'. Friends worry in their own diaries (hd_worry).
--   * Small found pets (wb.pets.found): a goldfish, a beetle, a tiny lizard... Found pets grow
--     old and die, or now and then run off. Pets from the shop (cat, frog, stick) never die.
--   * The gentle diaries switch (wizards.gentle, wb_prefs, Settings) turns hard times off for a
--     tower: nothing new starts and found pets live on. Hard times are on by default.
--   * Someone going through it dips the tower's Mood a little (econ.mood hard, hard_max).

alter table wb.apprentices add column condition text check (condition in ('cane', 'hand', 'eye', 'cough', 'tired')), add column condition_on date;
alter table wb.wizards add column gentle boolean not null default false;
alter table wb.pets add column found boolean not null default false, add column old_on date, add column gone date,
  add column gone_how text check (gone_how in ('old', 'ran'));
alter table wb.life_marks drop constraint life_marks_kind_check;
alter table wb.life_marks add constraint life_marks_kind_check check (kind in ('sick', 'fad', 'feud', 'rival', 'meet', 'heart', 'visit', 'letter', 'hard', 'pet'));
alter table wb.life_events drop constraint life_events_grp_check;
alter table wb.life_events add constraint life_events_grp_check check (grp in ('day', 'happening', 'ailment', 'fad', 'feud', 'rivalry', 'meet', 'heart', 'visit', 'letter', 'hard', 'pet'));

-- hard: percent per tower per game day that something hard begins (weights in hard_kinds); hard_gap:
-- game days before the same apprentice can have another; lasting: percent of illnesses and accidents
-- that leave a condition; worry: percent a friend writes about it; living: percent a day someone with
-- a condition mentions it; pet_find: percent per tower per game day; pet_day: percent per pet-day;
-- pet_life: game days a found pet lives (from, to); pet_run: per mille per pet-day; pet_memory: percent
update wb.config set value = value || '{"hard": 3, "hard_gap": 40, "hard_kinds": {"ill": 30, "injury": 25, "heartbreak": 10, "home": 15, "dream": 10, "rift": 5, "keepsake": 5},
  "lasting": 10, "worry": 50, "living": 6, "pet_find": 6, "pet_day": 8, "pet_life": [40, 90], "pet_run": 3, "pet_memory": 10}'::jsonb where key = 'life';
update wb.config set value = jsonb_set(value, '{mood}', value->'mood' || '{"hard": 0.03, "hard_max": 0.09}'::jsonb) where key = 'econ';


-- ---------------------------------------------------------------- hard times, as they happen
-- who is going through something today (for Mood, and for friends who worry)
create function wb.hard_now(aid bigint, d date) returns boolean language sql stable as $$
  select exists (select 1 from wb.life_marks m where m.apprentice_id = aid and m.day = d
                   and ((m.kind = 'sick' and m.key like 'hd\_%') or (m.kind = 'hard' and m.key in ('hd_heartbreak', 'hd_home') and m.role is distinct from 'b' and m.step <= 3)
                        or (m.kind = 'pet' and m.key in ('p_lost', 'p_ran', 'p_grieve'))))
$$;

create function wb.sim_hard(wid uuid, d date, r jsonb) returns void language plpgsql as $$
declare s text := wid::text || ':' || d::text || ':hd'; gentle boolean := coalesce((select w.gentle from wb.wizards w where w.id = wid), false);
        x record; who bigint; mate bigint; k text; n int; acc int; tot int; ev wb.life_events; bd wb.bonds;
begin
  -- a lasting condition, decided as the illness or the accident ends
  for x in select m.apprentice_id aid, m.day - m.step + 1 began, e.extra from wb.life_marks m join sim_crew c on c.aid = m.apprentice_id join wb.life_events e on e.key = m.key
           where m.day = d and m.kind = 'sick' and m.key like 'hd\_%' and m.step = m.len loop
    if wb.pick(x.aid || ':' || x.began || 'last', 100) < (r->>'lasting')::int then
      update wb.apprentices set condition = x.extra->'lasting'->>wb.pick(x.aid || ':' || x.began || 'lk', jsonb_array_length(x.extra->'lasting')), condition_on = d
        where id = x.aid and condition is null;
    end if;
  end loop;

  -- friends worry, and say so
  insert into wb.life_marks (apprentice_id, day, kind, key, step, len, other, role)
    select distinct on (y.me) y.me, d, 'hard', 'hd_worry', 1, 1, y.them, 'a' from (
      select case when z.a = c.aid then z.b else z.a end me, c.aid them from sim_crew c join wb.bonds z on c.aid in (z.a, z.b)
      where z.kind not in ('rival', 'crush') and wb.hard_now(c.aid, d)) y
    join sim_crew c2 on c2.aid = y.me
    where not wb.hard_now(y.me, d) and wb.pick(s || y.me || 'worry', 100) < (r->>'worry')::int
    order by y.me, wb.ahash((s || y.them))
    on conflict do nothing;

  if gentle or wb.pick(s, 100) >= (r->>'hard')::int then return; end if;
  -- what, by weight
  select sum(j.value::int) into tot from jsonb_each_text(r->'hard_kinds') j;
  n := wb.pick(s || 'kind', tot); acc := 0;
  for x in select j.key, j.value::int v from jsonb_each_text(r->'hard_kinds') j order by j.key loop
    acc := acc + x.v; if n < acc then k := x.key; exit; end if;
  end loop;
  -- who: someone settled in, well today, and not through something lately
  for who in select c.aid from sim_crew c join wb.apprentices a on a.id = c.aid
             where wb.game_day(a.joined_at) <= d - 10
               and not exists (select 1 from wb.life_marks m where m.apprentice_id = c.aid and m.day = d and m.kind in ('sick', 'hard'))
               and not exists (select 1 from wb.life_marks m where m.apprentice_id = c.aid and m.day > d - (r->>'hard_gap')::int
                                 and ((m.kind = 'sick' and m.key like 'hd\_%') or (m.kind = 'hard' and m.key <> 'hd_worry')))
             order by wb.ahash((s || 'who' || c.aid)) loop
    if k = 'ill' or k = 'injury' then
      select * into ev from wb.life_events e where e.key like case when k = 'ill' then 'hd\_ill\_%' else 'hd\_inj\_%' end order by wb.ahash((s || e.key)) limit 1;
      n := (ev.extra#>>'{days,0}')::int + wb.pick(s || 'len', (ev.extra#>>'{days,1}')::int - (ev.extra#>>'{days,0}')::int + 1);
      insert into wb.life_marks (apprentice_id, day, kind, key, step, len) values (who, d, 'sick', ev.key, 1, n) on conflict do nothing;
      return;
    elsif k = 'heartbreak' then
      -- a sweetheart's feelings change; nobody is cruel or unfaithful, and a promise holds
      select z.* into bd from wb.bonds z where who in (z.a, z.b) and z.kind in ('sweetheart', 'steady') and z.promised is null and z.since < d - 10;
      if bd.a is not null then
        mate := case when bd.a = who then bd.b else bd.a end;
        delete from wb.bonds where a = bd.a and b = bd.b;
        update wb.pairs set faded = d where a = bd.a and b = bd.b;
        insert into wb.life_marks (apprentice_id, day, kind, key, step, len, other, role) values (who, d, 'hard', 'hd_heartbreak', 1, 6, mate, 'a'),
          (mate, d, 'hard', 'hd_heartbreak', 1, 1, who, 'b') on conflict do nothing;
        return;
      end if;
    elsif k = 'rift' then
      select z.* into bd from wb.bonds z join sim_crew c on c.aid = case when z.a = who then z.b else z.a end
        where who in (z.a, z.b) and z.kind in ('friend', 'best') and z.since < d - 10 order by z.kind = 'best' desc, wb.ahash((s || z.a || z.b)) limit 1;
      if bd.a is not null then
        mate := case when bd.a = who then bd.b else bd.a end;
        delete from wb.bonds where a = bd.a and b = bd.b;
        update wb.pairs set faded = d where a = bd.a and b = bd.b;
        insert into wb.life_marks (apprentice_id, day, kind, key, step, len, other, role) values (who, d, 'hard', 'hd_rift', 1, 4, mate, 'a'),
          (mate, d, 'hard', 'hd_rift', 1, 4, who, 'a') on conflict do nothing;
        return;
      end if;
    elsif k = 'dream' then
      -- only a dream they have been working at
      if coalesce(((select a.life from wb.apprentices a where a.id = who)->>'goal_step')::int, 0) >= 2 then
        insert into wb.life_marks (apprentice_id, day, kind, key, step, len) values (who, d, 'hard', 'hd_dream', 1, 4) on conflict do nothing;
        return;
      end if;
    else   -- home, keepsake
      insert into wb.life_marks (apprentice_id, day, kind, key, step, len) values (who, d, 'hard', 'hd_' || k, 1, case k when 'home' then 5 else 3 end) on conflict do nothing;
      return;
    end if;
  end loop;
end $$;

-- small pets: found now and then; found pets grow old, or run off. Shop pets never die.
create function wb.sim_pets(wid uuid, d date, r jsonb) returns void language plpgsql as $$
declare s text := wid::text || ':' || d::text || ':pet'; gentle boolean := coalesce((select w.gentle from wb.wizards w where w.id = wid), false);
        who bigint; ln text; pt record; life int;
begin
  -- yesterday's loss, still felt; and remembered a while later
  insert into wb.life_marks (apprentice_id, day, kind, key, step, len)
    select p.apprentice_id, d, 'pet', 'p_grieve', 1, 2 from wb.pets p join sim_crew c on c.aid = p.apprentice_id where p.found and p.gone = d - 1 on conflict do nothing;
  insert into wb.life_marks (apprentice_id, day, kind, key, step, len)
    select p.apprentice_id, d, 'pet', 'p_memory', 1, 1 from wb.pets p join sim_crew c on c.aid = p.apprentice_id
    where p.found and p.gone between d - 30 and d - 15 and wb.pick(s || p.id || 'mem', 100) < (r->>'pet_memory')::int
      and not exists (select 1 from wb.life_marks m where m.apprentice_id = p.apprentice_id and m.kind = 'pet' and m.key = 'p_memory' and m.day > p.gone)
      and not exists (select 1 from wb.pets q where q.apprentice_id = p.apprentice_id and q.found and q.gone is null)
    on conflict do nothing;

  for pt in select x.* from wb.pets x join sim_crew c on c.aid = x.apprentice_id where x.found and x.gone is null and wb.game_day(x.at) < d order by x.id loop
    life := (r#>>'{pet_life,0}')::int + wb.pick(pt.id || 'life', (r#>>'{pet_life,1}')::int - (r#>>'{pet_life,0}')::int + 1);
    if not gentle and pt.old_on is not null and d >= pt.old_on + 2 then
      update wb.pets set gone = d, gone_how = 'old' where id = pt.id;
      insert into wb.life_marks (apprentice_id, day, kind, key, step, len) values (pt.apprentice_id, d, 'pet', 'p_lost', 1, 1)
        on conflict (apprentice_id, day, kind) do update set key = excluded.key, step = 1, len = 1;
    elsif not gentle and pt.old_on is null and d - wb.game_day(pt.at) >= life then
      update wb.pets set old_on = d where id = pt.id;
      insert into wb.life_marks (apprentice_id, day, kind, key, step, len) values (pt.apprentice_id, d, 'pet', 'p_old', 1, 2) on conflict do nothing;
    elsif not gentle and pt.old_on is null and wb.pick(s || pt.id || 'run', 1000) < (r->>'pet_run')::int then
      update wb.pets set gone = d, gone_how = 'ran' where id = pt.id;
      insert into wb.life_marks (apprentice_id, day, kind, key, step, len) values (pt.apprentice_id, d, 'pet', 'p_ran', 1, 1) on conflict do nothing;
    elsif wb.pick(s || pt.id || 'day', 100) < (r->>'pet_day')::int then
      insert into wb.life_marks (apprentice_id, day, kind, key, step, len) values (pt.apprentice_id, d, 'pet', 'p_day', 1, 1) on conflict do nothing;
    end if;
  end loop;

  -- a new one turns up, for someone without one
  if wb.pick(s || 'find', 100) < (r->>'pet_find')::int then
    select c.aid into who from sim_crew c join wb.apprentices a on a.id = c.aid
      where wb.game_day(a.joined_at) <= d - 3
        and not exists (select 1 from wb.pets x where x.apprentice_id = c.aid and x.found and (x.gone is null or x.gone > d - 20))
        and not exists (select 1 from wb.life_marks m where m.apprentice_id = c.aid and m.day = d and m.kind in ('sick', 'pet'))
      order by wb.ahash((s || 'who' || c.aid)) limit 1;
    if who is not null then
      select l.text into ln from wb.life_lines l where l.kind = 'pet_kind' order by wb.ahash((s || 'pk' || l.n)) limit 1;
      insert into wb.pets (apprentice_id, kind, name, at, found)
        values (who, split_part(ln, ':', 1), (string_to_array(split_part(ln, ':', 2), '|'))[1 + wb.pick(s || 'pn', cardinality(string_to_array(split_part(ln, ':', 2), '|')))],
                least(now(), wb.routine_at(d, 600)), true);
      insert into wb.life_marks (apprentice_id, day, kind, key, step, len) values (who, d, 'pet', 'p_get', 1, 1) on conflict do nothing;
    end if;
  end if;
end $$;

-- ---------------------------------------------------------------- hard times, in the diary
-- one line from a list, leaving out any that name someone they do not have
create function wb.say_one(arr jsonb, seed text, ctx jsonb) returns text language sql stable as $$
  select wb.fill(t, ctx) from jsonb_array_elements_text(coalesce(arr, '[]')) with ordinality x(t, i)
  where (t not like '%{friend}%' or ctx->>'friend' is not null) and (t not like '%{sweetheart}%' or ctx->>'sweetheart' is not null)
    and (t not like '%{other}%' or ctx->>'other' is not null)
  order by wb.ahash((seed || i)) limit 1
$$;

create function wb.hard_page(aid bigint, d date, s text, ctx jsonb) returns jsonb language plpgsql stable as $$
declare m record; parts text[] := '{}'; ks text[] := '{}'; bad int := 0; good int := 0; story jsonb := '[]'; memo text; line text; c jsonb;
        a wb.apprentices; pet wb.pets; third int; v int; kin text; goal text;
begin
  select * into a from wb.apprentices where id = aid;
  select * into pet from wb.pets p where p.apprentice_id = aid and p.found order by p.at desc limit 1;
  c := ctx || jsonb_build_object('pet', pet.name, 'petkind', pet.kind);
  for m in select lm.*, ev.say, ev.extra, o.name oname, lm.day - lm.step + 1 began from wb.life_marks lm join wb.life_events ev on ev.key = lm.key
           left join wb.apprentices o on o.id = lm.other
           where lm.apprentice_id = aid and lm.day = d and (lm.kind in ('hard', 'pet') or (lm.kind = 'sick' and lm.key like 'hd\_%'))
           order by lm.kind = 'sick' desc, lm.kind loop
    c := c || jsonb_build_object('other', m.oname, 'kin', (select l.text from wb.life_lines l where l.kind = 'hard_kin' order by wb.ahash((aid || ':' || m.began || 'kin' || l.n)) limit 1),
                                 'keepsake', (select l.text from wb.life_lines l where l.kind = 'hard_keepsake' order by wb.ahash((aid || ':' || m.began || 'ks' || l.n)) limit 1));
    line := null; ks := ks || m.key;
    if m.kind = 'sick' and m.key like 'hd\_ill\_%' then
      third := greatest(1, m.len / 3);
      line := wb.say_one(case when m.step = 1 then m.say->'start' when m.step = m.len then m.say->'over'
                              when m.step = 2 then m.say->'worse' when m.step > m.len - third then m.say->'better'
                              when wb.pick(s || 'vis', 2) = 0 then m.say->'visited' else m.say->'mid' end, s || 'ill', c);
      if line is null then line := wb.say_one(m.say->'mid', s || 'ill2', c); end if;
      if m.step = 1 then bad := bad + 2; memo := coalesce(memo, m.extra->>'name'); story := story || jsonb_build_object('day', d, 'text', 'Fell very ill with ' || (m.extra->>'name'));
      elsif m.step < m.len then bad := bad + 1; else good := good + 1; end if;
      if m.step = m.len and a.condition_on = d then
        line := line || ' ' || (m.say->'lasting'->>(case a.condition when 'tired' then 1 else 0 end));
      end if;
    elsif m.kind = 'sick' then   -- an accident
      line := wb.say_one(case when m.step = 1 then m.say->'start' when m.step = m.len then m.say->'healed'
                              when wb.pick(s || 'vis', 5) < 2 then m.say->'visited' else m.say->'mid' end, s || 'inj', c);
      if line is null then line := wb.say_one(m.say->'mid', s || 'inj2', c); end if;
      if m.step = 1 then bad := bad + 2; memo := coalesce(memo, 'the accident'); story := story || jsonb_build_object('day', d, 'text', 'Hurt in an accident: ' || (m.extra->>'name'));
      elsif m.step < m.len then bad := bad + 1; else good := good + 1; end if;
      if m.step = m.len and a.condition_on = d then
        line := line || ' ' || (m.say->'lasting'->>0);
        story := story || jsonb_build_object('day', d, 'text', 'Learned to live with ' || case a.condition when 'cane' then 'a cane' when 'hand' then 'a stiff hand' else 'a weak eye' end);
      end if;
    elsif m.key = 'hd_heartbreak' then
      if m.role = 'b' then line := wb.say_one(m.say->'b', s || 'hb', c); bad := bad + 1;
      elsif m.step = 1 then line := wb.say_one(m.say->'a', s || 'hb', c); bad := bad + 2; memo := coalesce(memo, m.oname);
        story := story || jsonb_build_object('day', d, 'text', 'Had their heart broken when ' || m.oname || ' moved on');
      elsif m.step = m.len then line := wb.say_one(m.say->'mend', s || 'hb', c); good := good + 1;
      elsif wb.pick(s || 'hba', 100) < 70 then line := wb.say_one(m.say->'after', s || 'hb', c); bad := bad + 1; end if;
    elsif m.key = 'hd_home' then
      v := wb.pick(aid || ':' || m.began || 'home', 100);
      kin := c->>'kin';
      if m.step = 1 then
        line := wb.say_one(case when v < 45 then m.say->'death' when v < 75 then m.say->'flood' else m.say->'trouble' end, s || 'hm', c); bad := bad + 2;
        memo := coalesce(memo, 'the letter from home');
        if v < 45 then story := story || jsonb_build_object('day', d, 'text', 'Lost ' || replace(kin, 'my ', 'their ')); end if;
      elsif wb.pick(s || 'hma', 100) < 50 then
        line := wb.say_one((select jsonb_agg(t) from jsonb_array_elements_text(m.say->'after') t where v < 45 or t not like '%{kin}%'), s || 'hm', c); bad := bad + 1;
      end if;
    elsif m.key = 'hd_dream' then
      if m.step = 1 then line := wb.say_one(m.say->'broken', s || 'dr', c); bad := bad + 2; memo := coalesce(memo, ctx->>'goal');
        story := story || jsonb_build_object('day', d, 'text', 'Gave up a dream: ' || (ctx->>'goal'));
      elsif m.step = m.len then
        goal := wb.fresh_bit('goal', s, array(select x.goal from wb.apprentices x where x.wizard_id = a.wizard_id)
                  || array(select jsonb_array_elements_text(coalesce(a.life->'goals', '[]'))));
        line := wb.say_one(m.say->'next', s || 'dr', c || jsonb_build_object('goal', goal));
        if line is null then line := 'Thinking about something new: ' || goal || '.'; end if;
        good := good + 1;
      elsif wb.pick(s || 'dra', 100) < 60 then line := wb.say_one(m.say->'after', s || 'dr', c); bad := bad + 1; end if;
    elsif m.key = 'hd_rift' then
      if m.step = 1 then line := wb.say_one(m.say->'start', s || 'rf', c); bad := bad + 2; memo := coalesce(memo, 'the falling-out with ' || m.oname);
        story := story || jsonb_build_object('day', d, 'text', 'Fell out for good with ' || m.oname);
      elsif wb.pick(s || 'rfa', 100) < 60 then line := wb.say_one(m.say->'after', s || 'rf', c); bad := bad + 1; end if;
    elsif m.key = 'hd_keepsake' then
      if m.step = 1 then line := wb.say_one(m.say->'lost', s || 'kp', c); bad := bad + 1; memo := coalesce(memo, c->>'keepsake');
      elsif m.step = m.len then line := wb.say_one(m.say->'kindness', s || 'kp', c); if line is not null then good := good + 2; end if; end if;
    elsif m.key = 'hd_worry' then
      line := wb.say_one(m.say->'a', s || 'wr', c);
    elsif m.kind = 'pet' and pet.id is not null then
      line := wb.say_one(m.say->'t', s || m.key, c);
      if m.key = 'p_get' then good := good + 1; memo := coalesce(memo, pet.name);
        story := story || jsonb_build_object('day', d, 'text', 'Took in ' || pet.name || ' the ' || pet.kind);
      elsif m.key = 'p_day' then good := good + 1;
      elsif m.key in ('p_lost', 'p_ran') then bad := bad + 2; memo := coalesce(memo, pet.name);
        story := story || jsonb_build_object('day', d, 'text', case when m.key = 'p_lost' then 'Said goodbye to ' else 'Lost ' end || pet.name || ' the ' || pet.kind);
      elsif m.key = 'p_grieve' then bad := bad + 1; end if;
    end if;
    if line is not null then parts := parts || line; end if;
  end loop;
  -- living with a lasting condition, now and then, in their own words
  if cardinality(parts) = 0 and a.condition in ('cane', 'hand', 'eye') and a.condition_on < d and wb.pick(s || 'living', 100) < (wb.cfg('life')->>'living')::int then
    select l.text into line from wb.life_lines l where l.kind = 'hard_living' and (a.condition = 'cane' or l.text not like '%leg%') order by wb.ahash((s || 'lv' || l.n)) limit 1;
    if line is not null then parts := parts || line; ks := ks || 'hard_living'::text; end if;
  end if;
  if cardinality(parts) = 0 and goal is null then return null; end if;
  return jsonb_build_object('parts', to_jsonb(parts), 'keys', to_jsonb(ks), 'good', good, 'bad', bad, 'story', story, 'memo', memo, 'goal', goal);
end $$;

revoke all on function wb.hard_now(bigint, date), wb.sim_hard(uuid, date, jsonb), wb.sim_pets(uuid, date, jsonb), wb.say_one(jsonb, text, jsonb),
  wb.hard_page(bigint, date, text, jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------- the gentle diaries switch
drop function public.wb_prefs(text, boolean);
create function public.wb_prefs(spell text, no_pranks boolean default null, gentle boolean default null) returns json
language plpgsql security definer set search_path to '' as $$
declare w wb.wizards := wb.who(spell);
begin
  if w.id is null then return wb.denied(); end if;
  update wb.wizards z set no_pranks = coalesce(wb_prefs.no_pranks, z.no_pranks), gentle = coalesce(wb_prefs.gentle, z.gentle) where z.id = w.id returning z.* into w;
  return json_build_object('no_pranks', w.no_pranks, 'gentle', w.gentle);
end $$;
revoke all on function public.wb_prefs(text, boolean, boolean) from public;
grant execute on function public.wb_prefs(text, boolean, boolean) to anon;

CREATE OR REPLACE FUNCTION wb.write_diary(aid bigint)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare a wb.apprentices; today date := wb.game_day(now()); d date; s text; r jsonb := wb.cfg('life');
        f wb.floors; kinds text[]; wiz text; parts text[]; ks text[]; good int; bad int; ctx jsonb; l wb.life_lines;
        e wb.life_events; m record; other wb.apprentices; bond wb.bonds; raid record; bb record; hap text; t text;
        nxt jsonb; friend wb.apprentices; heart wb.apprentices; cnt int; v_story jsonb; v_life jsonb; cur_goal text; crew int; rt jsonb; v_tone text; v_memo text; wx int;  -- wx: how many lines are not their own (weather, work, the tower's day)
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
    s := aid::text || ':' || d::text; parts := '{}'; ks := '{}'; good := 0; bad := 0; v_memo := null; wx := 0;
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
      select text into t from wb.life_lines where kind = 'weather' order by wb.ahash((d::text || 'weather' || wb.life_lines.n)) limit 1;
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
    select v.name, b.outcome into bb from wb.bigbad_raids rd join wb.bigbads b on b.id = rd.bigbad_id join wb.bigbad_variants v on v.key = b.variant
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
      select * into e from wb.life_events ev where ev.grp = 'day' and not ev.step
        and (ev.floor is null or ev.floor = f.kind or (ev.floor = any(kinds) and wb.pick(s || 'away', 3) = 0))
        and (ev.fear is null or ev.fear = a.fear)
        and (ev.needs is null or (ev.needs = 'friend' and friend.id is not null) or (ev.needs = 'sweetheart' and heart.id is not null))
        and (other.id is not null or ev.say::text not like '%{other}%')
        and (v_life->'next' is null or ev.next is null)
        and not exists (select 1 from wb.diary x where x.apprentice_id = aid and x.day > d - ev.cool and ev.key = any(x.keys))
        and not exists (select 1 from wb.diary x join wb.apprentices y on y.id = x.apprentice_id where x.day = d and y.wizard_id = a.wizard_id and ev.key = any(x.keys))
        order by (ev.tone = v_tone) desc, wb.ahash((s || ev.key)) limit 1;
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

    insert into wb.diary (apprentice_id, day, text, keys, tone, memo) values (aid, d, array_to_string(parts, ' '), ks, v_tone, v_memo) on conflict do nothing;
    d := d + 1;
  end loop;
  update wb.apprentices set story = v_story, life = v_life, goal = cur_goal where id = aid;
end $function$;

CREATE OR REPLACE FUNCTION wb.sim_tower(wid uuid)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare today date := wb.game_day(now()); d date; r jsonb := wb.life_odds(wid); kinds text[];
        bath boolean; s text; hap text; who bigint; mate bigint; k text; fl text; n int;
        tx int; ty int; vis record; crew int; ff text; fn int; wname text; ev wb.life_events;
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
    hap := null;
    if wb.pick(s || 'hap', 100) < (r->>'happening')::int then
      select e.key into hap from wb.life_events e where e.grp = 'happening' and (e.floor is null or e.floor = any(kinds))
        and not exists (select 1 from wb.tower_days t where t.wizard_id = wid and t.happening = e.key and t.day > d - 45)
        order by wb.ahash((s || e.key)) limit 1;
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
      select e.key, e.floor into k, fl from wb.life_events e where e.grp = 'fad' and (e.floor is null or e.floor = any(kinds))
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

CREATE OR REPLACE FUNCTION wb.mood_now(wid uuid)
 RETURNS double precision
 LANGUAGE sql
 STABLE
AS $function$
  select greatest(0, wb.mood_level(coalesce((select t.tea from wb.towers t where t.wizard_id = wid), 0.7),
    (select coalesce(sum(wb.mess_level(f.mess_until, now(), wb.mess_fade(wb.tower_stats(wid)))), 0)::int from wb.floors f where f.wizard_id = wid),
    wb.mood_threat(wid, now()))
  -- someone going through a hard time weighs on everyone a little
  - least((wb.cfg('econ')#>>'{mood,hard_max}')::float,
          (wb.cfg('econ')#>>'{mood,hard}')::float * (select count(*) from wb.apprentices a where a.wizard_id = wid and wb.hard_now(a.id, wb.game_day(now())))))
$function$;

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
    'diary', (select coalesce(json_agg(json_build_object('day', d.day, 'n', wb.game_day_n(d.day), 'text', d.text || coalesce(' ' || (select string_agg(n.text, ' ' order by n.id) from wb.tea_notes n where n.apprentice_id = a.id and n.day = d.day), '')) order by d.day desc), '[]') from (select * from wb.diary x where x.apprentice_id = a.id order by x.day desc limit 14) d),
    'pets', (select coalesce(json_agg(json_build_object('kind', p.kind, 'name', p.name, 'from', z.name, 'at', p.at) order by p.at), '[]')
             from wb.pets p left join wb.wizards z on z.id = p.from_id where p.apprentice_id = a.id and p.gone is null),
    'condition', case a.condition when 'cane' then 'walks with a cane' when 'hand' then 'has a stiff hand' when 'eye' then 'sees little out of one eye'
                                  when 'cough' then 'has a cough that comes back every winter' when 'tired' then 'tires more easily than before' end,
    'away', case when a.away_since is not null then json_build_object('since', a.away_since, 'at', coalesce((select o.name || '''s tower' from wb.wizards o where o.id = a.away_to), 'the Crossroads Teahouse')) end);
end $function$;

CREATE OR REPLACE FUNCTION wb.routine(aid bigint, d date, fl jsonb, work integer, sick boolean DEFAULT false, upto integer DEFAULT 1440)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
AS $function$
declare r jsonb := wb.routine_base(aid, d, fl, work, sick, upto); v record; b jsonb; out jsonb := '[]'; done boolean := false; txt text;  -- done: the visit is in
begin
  if r->'blocks' is null then return r; end if;
  -- laid up with something serious: in bed all day
  if sick and exists (select 1 from wb.life_marks m where m.apprentice_id = aid and m.day = d and m.kind = 'sick' and m.key like 'hd\_%' and m.step < m.len) then
    return jsonb_set(r, '{blocks}', (select jsonb_agg(case when bk->>'what' = 'sleep' then bk
             else bk || jsonb_build_object('what', 'rest', 'idx', (r->'blocks'->0->'idx'), 'doing', 'laid up in bed') end order by (bk->>'from')::int)
           from jsonb_array_elements(r->'blocks') bk));
  end if;
  if sick then return r; end if;
  select x.*, w.name as hname into v from wb.app_visits x join wb.wizards w on w.id = x.host where x.apprentice_id = aid and x.day = d;
  if v.apprentice_id is null then return r; end if;
  txt := case when v.reason = 'dance' then 'at the dance at ' else 'visiting ' end || v.hname || '''s tower';
  -- the visit takes its slot (planned to be one free-time block); anything it overlaps is trimmed around it
  for b in select * from jsonb_array_elements(r->'blocks') x order by (x->>'from')::int loop
    if (b->>'to')::int <= v.m0 or (b->>'from')::int >= v.m1 then
      if not done and (b->>'from')::int >= v.m1 then
        out := out || (wb.rblock(v.m0, v.m1, null, 'visit', txt) || jsonb_build_object('tower', v.host)); done := true;
      end if;
      out := out || b; continue;
    end if;
    if (b->>'from')::int < v.m0 then out := out || jsonb_set(b, '{to}', to_jsonb(v.m0)); end if;
    if not done then out := out || (wb.rblock(v.m0, v.m1, null, 'visit', txt) || jsonb_build_object('tower', v.host)); done := true; end if;
    if (b->>'to')::int > v.m1 then out := out || jsonb_set(b, '{from}', to_jsonb(v.m1)); end if;
  end loop;
  -- (a day cut short at upto stops before the visit, unless it has started)
  if not done and v.m0 <= upto then out := out || (wb.rblock(v.m0, v.m1, null, 'visit', txt) || jsonb_build_object('tower', v.host)); end if;
  return jsonb_set(r, '{blocks}', out);
end $function$;

CREATE OR REPLACE FUNCTION public.wb_me(spell text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); t wb.towers; e wb.emails;
begin
  if w.id is null then return wb.denied(); end if;
  select * into t from wb.towers where wizard_id = w.id;
  select * into e from wb.emails where wizard_id = w.id;
  return json_build_object('id', w.id, 'name', w.name, 'title', w.title, 'look', w.look, 'no_pranks', w.no_pranks, 'gentle', w.gentle,
    'stats', wb.stats(w.look), 'created_at', w.created_at, 'free_until', w.created_at + interval '48 hours',
    'look_at', w.look_changed_at, 'school_at', w.school_changed_at,
    'tower', case when t.wizard_id is null then null else json_build_object('x', t.x, 'y', t.y) end,
    'email', case when e.wizard_id is null then null else json_build_object('address', e.email, 'level', e.level, 'confirmed', e.confirmed, 'alerts', e.alerts) end);
end $function$;
