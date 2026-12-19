-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.heart_page(aid bigint, d date, s text, ctx jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
AS $function$
declare m record; parts text[] := '{}'; ks text[] := '{}'; good int := 0; bad int := 0; story jsonb := '[]'; memo text; line text; cnt int; say jsonb;
begin
  for m in select lm.*, ev.say, ev.tone, o.name oname, coalesce(o.likes[1], 'nothing much') olike,
                  case when lm.kind in ('visit', 'letter') then (select w.name from wb.wizards w where w.id = o.wizard_id) end otower,
                  (select fe.extra->>'name' from wb.app_visits v join wb.life_events fe on fe.key = v.fad
                    where v.day = d and (v.apprentice_id = aid or v.met = aid) limit 1) fadname
           from wb.life_marks lm join wb.life_events ev on ev.key = lm.key join wb.apprentices o on o.id = lm.other
           where lm.apprentice_id = aid and lm.day = d and lm.kind in ('meet', 'heart', 'visit', 'letter') order by lm.kind = 'visit' desc, lm.kind desc loop
    say := m.say->coalesce(m.role, 'a');
    if say is null or jsonb_array_length(say) = 0 then continue; end if;
    -- a meeting that is also a love story today is told once
    if m.kind in ('meet', 'letter') and exists (select 1 from wb.life_marks x where x.apprentice_id = aid and x.day = d and x.kind = 'heart' and x.other = m.other) then continue; end if;
    -- each telling uses the next wording, so the same moment never reads the same twice running
    cnt := (select count(*) from wb.diary x where x.apprentice_id = aid and x.day > d - 40 and m.key = any(x.keys))::int;
    line := wb.fill(say->>((cnt + wb.pick(aid::text || m.key, 7)) % jsonb_array_length(say)),
                    ctx || jsonb_build_object('other', m.oname, 'otherlike', m.olike, 'sweetheart', m.oname, 'tower', m.otower, 'fad', m.fadname,
                                              'place', coalesce(m.place, 'the ' || coalesce(ctx->>'floor', 'Hearth'))));
    parts := parts || line; ks := ks || m.key;
    -- the visitor gets home in time for bed
    if m.kind = 'visit' and m.role = 'a' and wb.pick(s || 'home', 2) = 0 then
      line := (select l.text from wb.life_lines l where l.kind = 'visit_home' order by wb.ahash((s || 'vh' || l.n)) limit 1);
      if line is not null then parts := parts || line; end if;
    end if;
    if m.kind = 'letter' and m.key <> 'l_pine' then memo := coalesce(memo, case when m.role = 'a' then 'the letter to ' else 'the letter from ' end || m.oname); end if;
    if m.kind = 'visit' then memo := coalesce(memo, case when m.role = 'a' then 'the visit to ' || m.otower || '''s tower' else 'the visitor from ' || m.otower || '''s tower' end); end if;
    if m.tone = 'bad' and m.role = 'a' then bad := bad + 1; elsif m.tone = 'good' then good := good + case when m.key = 'h_together' then 2 else 1 end; end if;
    if m.key = 'h_together' then story := story || jsonb_build_object('day', d, 'text', 'Fell in love with ' || m.oname); memo := coalesce(memo, m.oname);
    elsif m.key = 'h_promise' then story := story || jsonb_build_object('day', d, 'text', 'Swapped hats with ' || m.oname || ', for good'); memo := coalesce(memo, m.oname);
    elsif m.key = 'h_part' then story := story || jsonb_build_object('day', d, 'text', 'Parted kindly from ' || m.oname);
    elsif m.key = 'h_best' then story := story || jsonb_build_object('day', d, 'text', 'Became best friends with ' || m.oname);
    elsif m.key = 'h_mentor_start' and m.role = 'b' then story := story || jsonb_build_object('day', d, 'text', m.oname || ' took them under their wing');
    elsif m.key = 'h_crush' then memo := coalesce(memo, m.oname);
    elsif m.key = 'm_first' then memo := coalesce(memo, 'meeting ' || m.oname);
    end if;
  end loop;
  if cardinality(parts) = 0 then return null; end if;
  return jsonb_build_object('parts', to_jsonb(parts), 'keys', to_jsonb(ks), 'good', good, 'bad', bad, 'story', story, 'memo', memo);
end $function$;
