-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.hard_page(aid bigint, d date, s text, ctx jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
AS $function$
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
end $function$;
