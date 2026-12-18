-- Fixes from the Dec 18 code review. Each block says what was wrong.

-- An open tower screen polls about 360 times an hour, and households share an address:
-- 300 an hour locked active players out. Wrong spells keep their own, much tighter limit.
create or replace function wb.who(spell text)
 RETURNS wb.wizards
 LANGUAGE plpgsql
AS $function$
declare w wb.wizards; ip text := wb.client();
begin
  if (select count(*) from wb.actions a where a.action = 'badspell' and a.who = ip and a.at > now() - interval '1 hour') >= 20 then
    perform set_config('wb.denied', 'Too many wrong spells. The door will listen again in an hour.', true); return w;
  end if;
  if not wb.allow(ip, 'spell', 3000, interval '1 hour') then
    perform set_config('wb.denied', 'The tower door is resting. Try again in a little while.', true); return w;
  end if;
  select * into w from wb.wizards where spell_hash = wb.sha(lower(regexp_replace(trim(coalesce(spell, '')), '\s+', ' ', 'g')));
  if w.id is null then
    insert into wb.actions (who, action) values (ip, 'badspell');
    perform set_config('wb.denied', 'That spell opens no door here.', true); return w;
  end if;
  update wb.wizards set last_seen = now() where id = w.id;
  insert into wb.visits (wizard_id, day) values (w.id, wb.pacific_day(now())) on conflict do nothing;   -- floors grow with the days you show up
  perform set_config('wb.wizard', w.id::text, true);   -- the chronicle notes whose doing it was
  return w;
end $function$;
-- The old-row cleanup ran a full scan on every request. It now has an index and runs now and then.
create index if not exists actions_at_idx on wb.actions (at);
create or replace function wb.allow(who text, act text, n int, win interval) returns boolean language plpgsql as $$
begin
  if (select count(*) from wb.actions a where a.action = act and a.who = allow.who and a.at > now() - win) >= n then
    return false;
  end if;
  insert into wb.actions (who, action) values (allow.who, act);
  if random() < 0.02 then delete from wb.actions where at < now() - interval '2 days'; end if;   -- now and then is enough
  return true;
end $$;
-- invasion_tick runs at the start of every read and action, and its lock lasted the whole request,
-- so all players' requests ran one at a time. Now a request skips the tick when another is running it.
create or replace function wb.invasion_tick()
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare v wb.invasions; b wb.bigbads; slots int; pending int; e jsonb := wb.cfg('econ'); i int; nwaves int := (wb.cfg('econ')->>'siege_waves')::int;
begin
  if not wb.towers_open() then return; end if;
  -- one tick at a time; if another request is already ticking, this one doesn't wait for it
  if not pg_try_advisory_xact_lock(4242) then return; end if;
  -- a band whose towers have all gone (a wizard started over) wanders off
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
end $function$;
-- The Wardrobe stored the look as sent, so extra keys of any size were kept and sent to every
-- player on every poll. Like joining, it now keeps only the five parts.
create or replace function public.wb_restyle(spell text, look jsonb) returns json
language plpgsql security definer set search_path = '' as $$
declare w wb.wizards := wb.who(spell); e jsonb := wb.cfg('econ'); t wb.towers; free boolean; school_moves boolean; parts_move boolean; heart boolean;
begin
  if w.id is null then return wb.denied(); end if;
  if not wb.look_ok(look) then perform wb.fail('The tailor does not make that.'); end if;
  look := jsonb_build_object('school', look->>'school', 'hat', look->>'hat', 'beard', look->>'beard', 'robe', look->>'robe', 'staff', look->>'staff');
  free := now() < w.created_at + interval '48 hours';
  school_moves := look->>'school' <> w.look->>'school';
  parts_move := (look - 'school') <> (w.look - 'school');
  if not school_moves and not parts_move then return json_build_object('look', w.look); end if;
  if parts_move and not free and w.look_changed_at is not null and w.look_changed_at > now() - interval '1 day' then
    perform wb.fail('The tailor sees each wizard once a day. Come back tomorrow.');
  end if;
  if school_moves and not free then
    select * into t from wb.towers where wizard_id = w.id;
    heart := t.foreman or exists (select 1 from wb.floors f where f.wizard_id = w.id and f.kind = 'hall');
    if not coalesce(heart, false) then perform wb.fail('A Change of Heart unlocks once your tower runs a lane on its own: hire a Foreman or build a Conjuring Hall.'); end if;
    if w.school_changed_at is not null and w.school_changed_at > now() - interval '30 days' then perform wb.fail('A heart can only change once a month.'); end if;
    perform wb.settle(w.id);
    if (select lore from wb.towers where wizard_id = w.id) < (e->>'heart_lore')::float then perform wb.fail(format('A Change of Heart costs %s Lore.', e->>'heart_lore')); end if;
    update wb.towers set lore = lore - (e->>'heart_lore')::float where wizard_id = w.id;
  end if;
  if school_moves then
    perform wb.settle(w.id);
    insert into wb.chronicle (text, kind) values (format('In this year the wizard %s forsook %s for %s, and the apprentices pretended not to notice.',
      w.name, initcap(case w.look->>'school' when 'hedge' then 'nature' else w.look->>'school' end),
      initcap(case look->>'school' when 'hedge' then 'nature' else look->>'school' end)), 'heart');
  end if;
  update wb.wizards set look = wb_restyle.look,
    look_changed_at = case when parts_move and not free then now() else look_changed_at end,
    school_changed_at = case when school_moves and not free then now() else school_changed_at end
  where id = w.id;
  return json_build_object('look', look);
end $$;
-- write_diary read the apprentice before waiting on the tower's lock, then saved that old copy over
-- whatever the other request had just written.
create or replace function wb.write_diary(aid bigint) returns void language plpgsql as $$
declare a wb.apprentices; today date := (now() at time zone 'America/Los_Angeles')::date; d date; s text; r jsonb := wb.cfg('life');
        f wb.floors; kinds text[]; wiz text; parts text[]; ks text[]; good int; bad int; ctx jsonb; l wb.life_lines;
        e wb.life_events; m record; other wb.apprentices; bond wb.bonds; raid record; bb record; hap text; t text;
        nxt jsonb; friend wb.apprentices; heart wb.apprentices; cnt int; v_story jsonb; v_life jsonb; cur_goal text; crew int; v_tone text; v_memo text; wx int;  -- wx: how many lines are not their own (weather, work, the tower's day)
begin
  select * into a from wb.apprentices where id = aid;
  if a.id is null then return; end if;
  perform wb.sim_tower(a.wizard_id);
  -- read them again, locked: another request may have written pages while this one waited
  select * into a from wb.apprentices where id = aid for update;
  d := greatest((a.joined_at at time zone 'America/Los_Angeles')::date, today - 13,
                coalesce((select max(day) + 1 from wb.diary where apprentice_id = aid), '-infinity'::date));
  select array_agg(kind) into kinds from wb.floors where wizard_id = a.wizard_id;
  kinds := coalesce(kinds, '{}');
  select name into wiz from wb.wizards where id = a.wizard_id;
  f := wb.apprentice_floor(aid);
  v_story := a.story; v_life := a.life; cur_goal := a.goal;
  while d <= today loop
    s := aid::text || ':' || d::text; parts := '{}'; ks := '{}'; good := 0; bad := 0; v_memo := null; wx := 0;
    select count(*) into crew from wb.crew(a.wizard_id, d);
    select * into friend from wb.apprentices x where x.id = (select case when b.a = aid then b.b else b.a end from wb.bonds b
      where aid in (b.a, b.b) and b.kind = 'friend' and b.since <= d order by abs(hashtext(s || b.a || b.b)) limit 1);
    select * into heart from wb.apprentices x where x.id = (select case when b.a = aid then b.b else b.a end from wb.bonds b
      where aid in (b.a, b.b) and b.kind = 'sweetheart' and b.since <= d limit 1);
    -- someone else in the day's story: a friend half the time, else anyone
    select * into other from wb.apprentices x where x.wizard_id = a.wizard_id and x.id <> aid and (x.joined_at at time zone 'America/Los_Angeles')::date <= d
      order by (friend.id is not null and x.id = friend.id and wb.pick(s || 'pal', 2) = 0) desc, abs(hashtext(s || 'o' || x.id)) limit 1;
    ctx := jsonb_build_object('like', a.likes[1 + wb.pick(s || 'which', 2)], 'fear', a.fear, 'goal', cur_goal, 'floor', wb.floor_name(f.kind),
      'wizard', coalesce(wiz, 'the wizard'), 'other', other.name, 'otherlike', coalesce(other.likes[1], 'nothing much'),
      'friend', friend.name, 'sweetheart', heart.name);

    -- the weather, the same all over the island
    if wb.pick(d::text || 'wx', 100) < (r->>'weather')::int then
      select text into t from wb.life_lines where kind = 'weather' order by abs(hashtext(d::text || 'weather' || wb.life_lines.n)) limit 1;
      parts := parts || t; wx := 1;
    end if;
    -- the day's work
    l := wb.fresh_line('frame', s, aid, d, 4); ks := ks || (l.kind || ':' || l.n); t := l.text;
    l := wb.fresh_line('work_' || coalesce(f.kind, 'hearth'), s, aid, d, 2); ks := ks || (l.kind || ':' || l.n);
    parts := parts || wb.fill(format(t, coalesce(l.text, 'worked hard')), ctx);

    -- an attack or the Big Bad that day
    select v.outcome, fo.name into raid from wb.raids rd join wb.invasions v on v.id = rd.invasion_id join wb.foes fo on fo.key = v.foe
      where rd.wizard_id = a.wizard_id and (v.arrives_at at time zone 'America/Los_Angeles')::date = d limit 1;
    if raid.outcome is not null then
      parts := parts || format('%s came to the tower. %s', raid.name,
        case raid.outcome when 'rout' then (array['We sent them packing! I cheered until I was hoarse.', 'We won! I threw a spoon at one. It helped.'])[1 + wb.pick(s || 'rv', 2)]
                          when 'standoff' then (array['Nobody won. I hid behind a barrel, just in case.', 'A draw. Everyone is pretending they meant it.'])[1 + wb.pick(s || 'rv', 2)]
                          else (array['They made a terrible mess. I spent the evening tidying and found three of my own socks.', 'They tracked mud up every stair. I mopped till midnight.'])[1 + wb.pick(s || 'rv', 2)] end);
      v_memo := coalesce(v_memo, 'the attack');
    end if;
    select v.name, b.outcome into bb from wb.bigbad_raids rd join wb.bigbads b on b.id = rd.bigbad_id join wb.bigbad_variants v on v.key = b.variant
      where rd.wizard_id = a.wizard_id and (b.arrives_at at time zone 'America/Los_Angeles')::date = d limit 1;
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
             where lm.apprentice_id = aid and lm.day = d order by lm.kind loop
      ctx := ctx || jsonb_build_object('other', m.oname, 'ailment', m.extra->>'name', 'fad', m.extra->>'name', 'cause', m.extra->>'cause', 'tower', m.otower);
      if m.kind = 'sick' then
        if m.step = 1 then
          bad := bad + 1;
          if m.otower is not null then
            l := wb.fresh_line('caught_visitor', s, aid, d, 30); ks := ks || (l.kind || ':' || l.n); parts := parts || wb.fill(l.text, ctx);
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
          if m.otower is not null then l := wb.fresh_line('fad_visitor', s, aid, d, 30); ks := ks || (l.kind || ':' || l.n); parts := parts || wb.fill(l.text, ctx);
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
        order by (ev.tone = v_tone) desc, abs(hashtext(s || ev.key)) limit 1;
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
      if bond.kind = 'sweetheart' then
        l := wb.fresh_line('in_love', s, aid, d, 60); good := good + 2;
        v_story := v_story || jsonb_build_array(jsonb_build_object('day', d, 'text', 'Fell in love with ' || (ctx->>'other')));
        v_memo := coalesce(v_memo, ctx->>'other');
      elsif bond.kind = 'rival' or exists (select 1 from wb.life_marks lm where lm.apprentice_id = aid and lm.day = d and lm.kind in ('feud', 'rival') and lm.other in (bond.a, bond.b)) then
        continue;   -- told with the squabble or the rivalry
      else
        l := wb.fresh_line('new_friend', s, aid, d, 14); good := good + 1;
      end if;
      ks := ks || (l.kind || ':' || l.n); parts := parts || wb.fill(l.text, ctx);
    end loop;
    if wb.pick(s || 'bond', 100) < (r->>'bond')::int and cardinality(parts) < 5 and (heart.id is not null or friend.id is not null) then
      if heart.id is not null and (friend.id is null or wb.pick(s || 'hf', 2) = 0) then
        if not exists (select 1 from wb.bonds b where b.a = least(aid, heart.id) and b.b = greatest(aid, heart.id) and b.since = d) then
          l := wb.fresh_line('sweetheart', s, aid, d, 10); good := good + 1;
          ks := ks || (l.kind || ':' || l.n); parts := parts || (heart.name || ' and I ' || l.text || '.');
        end if;
      elsif not exists (select 1 from wb.bonds b where b.a = least(aid, friend.id) and b.b = greatest(aid, friend.id) and b.since = d) then
        l := wb.fresh_line('friend_time', s, aid, d, 10);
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
                 abs(hashtext(s || ll.n)) limit 1;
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
end $$;
-- Anyone could flag any post id: other people's letters, notices still on the way, their own.
create or replace function public.wb_flag(spell text, post_id bigint) returns json
language plpgsql security definer set search_path = '' as $$
declare w wb.wizards := wb.who(spell); n int;
begin
  if w.id is null then return wb.denied(); end if;
  if not exists (select 1 from wb.posts p where p.id = wb_flag.post_id and p.deliver_at <= now()
                 and (p.to_wizard is null or p.to_wizard = w.id) and p.wizard_id is distinct from w.id) then
    perform wb.fail('There is no such notice to flag.');
  end if;
  if not wb.allow(w.id::text, 'flag', 30, interval '1 hour') then perform wb.fail('That is a lot of flags. Rest your arm a while.'); end if;
  insert into wb.flags (post_id, wizard_id) values (post_id, w.id) on conflict do nothing;
  select count(*) into n from wb.flags f where f.post_id = wb_flag.post_id;
  update wb.posts p set flags = n, hidden = (n >= 3) or p.hidden where p.id = wb_flag.post_id;
  return json_build_object('flags', n);
end $$;
-- Two wizards tidying the same mess at once both paid and both made the chronicle.
create or replace function public.wb_tidy(spell text, tower uuid, idx int) returns json
language plpgsql security definer set search_path = '' as $$
declare w wb.wizards := wb.who(spell); e jsonb := wb.cfg('econ'); mine wb.towers; there wb.towers; fl wb.floors; d double precision;
begin
  if w.id is null then return wb.denied(); end if;
  if not wb.towers_open() then perform wb.fail('The towers have not risen yet.'); end if;
  mine := wb.settle(w.id);
  if mine.wizard_id is null then perform wb.fail('Choose where your tower will stand first.'); end if;
  select * into there from wb.towers where wizard_id = tower;
  select * into fl from wb.floors f where f.wizard_id = tower and f.idx = wb_tidy.idx for update;
  if fl.wizard_id is null or fl.mess is null or fl.mess_until <= now() then perform wb.fail('That floor is as tidy as it gets.'); end if;
  d := sqrt(power(there.x - mine.x, 2) + power(there.y - mine.y, 2));
  if d > wb.reach(w.id) then perform wb.fail('That tower is out of your reach. Mending reaches farther.'); end if;
  if mine.mana < (e->>'tidy_mana')::float then perform wb.fail(format('Tidying up takes %s Mana.', e->>'tidy_mana')); end if;
  update wb.towers set mana = mana - (e->>'tidy_mana')::float where wizard_id = w.id;
  update wb.floors set mess = null, mess_until = null where wizard_id = tower and floors.idx = wb_tidy.idx;
  if tower <> w.id then
    insert into wb.chronicle (text, kind) values (format('In this year %s came over to help %s tidy up, and brought a mop.', w.name, (select name from wb.wizards where id = tower)), 'help');
  end if;
  return wb.tower_view(tower, w.id);
end $$;
-- Duet doubled when one wizard cast it twice (plan plus live), and casting Tower Waltz in both slots
-- danced every tower in reach twice.
create or replace function wb.resolve_wave(bid bigint, n int) returns void language plpgsql as $$
declare e jsonb := wb.cfg('econ'); b wb.bigbads; o jsonb; r record; c record; sk wb.spell_kinds; ek wb.spell_kinds; mood wb.moods;
        k double precision := (e->>'stat_k')::float; sp double precision := (e->>'spell_power')::float;
        online int; dbl boolean; m double precision; lvl int; st jsonb; amt double precision; eff text; as_key text;
        pw double precision := 0; sc double precision := 0; carry_out double precision := 0; p double precision; s double precision;
        w_size double precision; w_power double precision; best_p double precision := -1; best text; nwaves int := (e->>'siege_waves')::int;
begin
  select * into b from wb.bigbads where id = bid for update;
  if b.done >= n then return; end if;
  if b.base_size is null then
    -- the towers as they stood when it came
    for r in select wizard_id, settled_at from wb.towers loop
      perform wb.settle(r.wizard_id, greatest(b.arrives_at, r.settled_at));
    end loop;
    o := wb.bigbad_odds(b, b.arrives_at);
    update wb.bigbads set base_size = (o->>'size')::float * coalesce(luck, 1), base_power = (o->>'power')::float where id = bid returning * into b;
  end if;
  select * into mood from wb.moods where key = b.moods[n];
  -- every wizard who has been around fires the spell their plan holds for this wave
  insert into wb.siege_casts (bigbad_id, wave, wizard_id, slot, spell, live, cast_at)
    select bid, n, t.wizard_id, 1,
      case when pk.key is not null and wb.spell_level(t.wizard_id, pk) > 0 then pk.key else 'spark' end,
      exists (select 1 from wb.siege_seen z where z.bigbad_id = bid and z.wizard_id = t.wizard_id and z.wave = n),
      b.arrives_at + make_interval(secs => 60 * (e->>'wave_minutes')::float * (n - 1))
    from wb.towers t join wb.wizards w on w.id = t.wizard_id left join wb.plans p on p.wizard_id = t.wizard_id
      left join wb.spell_kinds pk on pk.key = p.spells[n]
    where wb.active_at(w, b.arrives_at)
  on conflict do nothing;
  select count(*) into online from wb.siege_seen z where z.bigbad_id = bid and z.wave = n;
  dbl := exists (select 1 from wb.siege_casts x join wb.spell_kinds y on y.key = x.spell where x.bigbad_id = bid and x.wave = n and y.effect = 'double');
  for c in select x.*, y.effect from wb.siege_casts x join wb.spell_kinds y on y.key = x.spell
           where x.bigbad_id = bid and x.wave = n order by x.slot, x.cast_at, x.wizard_id loop
    select * into sk from wb.spell_kinds where key = c.spell;
    ek := sk;
    -- spells that become other spells
    if sk.effect = 'copy' then
      select y.* into ek from wb.siege_casts x join wb.spell_kinds y on y.key = coalesce(x.as_spell, x.spell)
        where x.bigbad_id = bid and x.wave < n and y.effect not in ('copy', 'borrow')
        order by x.wave desc, x.cast_at desc, x.slot desc limit 1;
    elsif sk.effect = 'borrow' then
      select y.* into ek from wb.siege_casts x join wb.spell_kinds y on y.key = x.spell
        where x.bigbad_id = bid and x.wave = n and x.wizard_id <> c.wizard_id and y.effect not in ('copy', 'borrow') order by y.ord desc limit 1;
    elsif sk.effect = 'random' then
      select y.* into ek from wb.spell_kinds y where y.key in ('firebolt', 'star_chart', 'fog', 'kettle_whistle', 'sudden_picnic', 'blade_storm') order by random() limit 1;
    end if;
    if ek.key is null then select * into ek from wb.spell_kinds where key = 'spark'; end if;
    lvl := greatest(1, wb.spell_level(c.wizard_id, sk));
    st := wb.tower_stats(c.wizard_id);
    m := (1 + (e->>'level_bonus')::float * (lvl - 1))
       * case when ek.stat in ('might', 'wisdom', 'mischief', 'mending') then 1 + k * coalesce((st->>ek.stat)::float, 0) else 1 end
       * case when ek.stat = mood.stat or (mood.stat = 'luck' and ek.stat in ('luck', 'any')) then (e->>'mood_bonus')::float else 1 end
       * case when c.live then 1 + (e->>'rally')::float + (e->>'rally_each')::float * greatest(0, online - 1) else 1 end
       * case when dbl and c.live then 2 else 1 end;
    eff := ek.effect; amt := ek.amount; p := 0; s := 0;
    if eff = 'hit' or eff = 'ward' then p := amt * m * sp;
    elsif eff = 'ward2' then p := amt * m * sp; carry_out := carry_out + p;
    elsif eff = 'blade_hit' then p := amt * sqrt(greatest(0, (select blades from wb.towers where wizard_id = c.wizard_id))) * m * sp;
    elsif eff = 'hit_all' then p := amt * m * sp * (nwaves - n + 1);
    elsif eff = 'scare' then s := amt * m;
    elsif eff = 'scare_sneaky' then s := case when mood.key = 'sneak' then amt * m else 0 end;
    elsif eff = 'duet' then
      p := (e->>'duet_hit')::float * m * sp
        * case when (select count(distinct x.wizard_id) from wb.siege_casts x where x.bigbad_id = bid and x.wave = n and x.spell = 'duet') > 1 then 2 else 1 end;
    elsif eff = 'rewrite' then update wb.bigbads set rewrite = true where id = bid;
    end if;   -- tea, mess, mess_all, feast: Mending, after the siege; double, waltz: below
    pw := pw + p; sc := sc + s;
    update wb.siege_casts x set power = p, scare = s, as_spell = case when ek.key <> sk.key then ek.key end
      where x.bigbad_id = bid and x.wave = n and x.wizard_id = c.wizard_id and x.slot = c.slot;
    if p + s * 100 > best_p then best_p := p + s * 100; best := (select name from wb.wizards where id = c.wizard_id) || '''s ' || ek.name; end if;
  end loop;
  -- Tower Waltz: towers in the caster's reach cast their first spell again
  for c in select distinct x.wizard_id from wb.siege_casts x join wb.spell_kinds y on y.key = x.spell where x.bigbad_id = bid and x.wave = n and y.effect = 'waltz' loop
    select coalesce(sum(x.power), 0), coalesce(sum(x.scare), 0) into p, s from wb.siege_casts x
      join wb.towers a on a.wizard_id = x.wizard_id join wb.towers me on me.wizard_id = c.wizard_id
      where x.bigbad_id = bid and x.wave = n and x.slot = 1 and x.spell <> 'tower_waltz'
        and sqrt(power(a.x - me.x, 2) + power(a.y - me.y, 2)) <= wb.reach(c.wizard_id);
    pw := pw + p; sc := sc + s;
    update wb.siege_casts x set power = x.power + p, scare = x.scare + s
      where x.bigbad_id = bid and x.wave = n and x.wizard_id = c.wizard_id and x.spell = 'tower_waltz';
  end loop;
  w_size := b.base_size / nwaves * (1 - least((e->>'siege_scare_max')::float, sc));
  w_power := b.base_power / nwaves + pw + b.carry;
  update wb.bigbads set done = n, carry = carry_out,
    waves = waves || jsonb_build_array(jsonb_build_object('wave', n, 'mood', mood.key, 'power', round(w_power::numeric, 1), 'size', round(w_size::numeric, 1),
      'spells', round(pw::numeric), 'scared', round((b.base_size / nwaves - w_size)::numeric), 'online', online, 'best', best))
  where id = bid;
end $$;