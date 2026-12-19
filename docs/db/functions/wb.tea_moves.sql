-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.tea_moves(t wb.towers, w wb.wizards, ts timestamp with time zone)
 RETURNS wb.towers
 LANGUAGE plpgsql
AS $function$
declare tc jsonb := wb.cfg('econ')->'teacups'; a wb.apprentices; host wb.towers; hname text; gift text; n int; d date := wb.pacific_day(ts);
begin
  -- home again
  if t.tea_away > 0 and t.tea_ok_since is not null and t.tea_ok_since <= ts - make_interval(hours => (tc->>'home_hours')::int) then
    for a in select * from wb.apprentices x where x.wizard_id = t.wizard_id and x.away_since is not null order by x.id loop
      hname := coalesce((select o.name || '''s tower' from wb.wizards o where o.id = a.away_to), 'the Crossroads Teahouse');
      if wb.pick(a.id || ':' || a.away_since::text || 'gift', 2) = 0 then
        t.odd := t.odd + (tc->>'souvenir_odd')::float; gift := 'a jar of something odd';
      else
        t.lore := t.lore + (tc->>'souvenir_lore')::float; gift := 'a recipe worth knowing';
      end if;
      update wb.apprentices set away_since = null, away_to = null where id = a.id;
      insert into wb.chronicle (at, text, kind, wizard_id) values (ts,
        format('In this year %s came home to the tower of %s from %s, now that the kettle was on again, and brought %s.', a.name, w.name, hname, gift), 'apprentice', t.wizard_id);
      insert into wb.tea_notes (apprentice_id, day, text) values (a.id, d, format('Came home from %s. The Tea is back! I brought %s. Nobody asked where I had been, which was kind.', hname, gift));
    end loop;
    t.tea_away := 0;
  end if;
  -- off for a cup somewhere better: only while the wizard is about, one at a time, never more than a quarter
  select count(*) into n from wb.apprentices x where x.wizard_id = t.wizard_id;
  if wb.tea_active(t.wizard_id, ts) and t.tea_low_since is not null
     and t.tea_low_since <= ts - make_interval(hours => (tc->>'leave_hours')::int)
     and t.tea_away < (n >= 2)::int * greatest(1, n / 4) then
    select * into a from wb.apprentices x where x.wizard_id = t.wizard_id and x.away_since is null and x.id is distinct from t.duty_id
      order by abs(hashtext(x.id || ts::text)) limit 1;
    if a.id is not null then
      select * into host from wb.towers o where o.wizard_id <> t.wizard_id and o.tea >= (tc->>'host_min')::float
        order by (o.x - t.x) ^ 2 + (o.y - t.y) ^ 2 limit 1;
      update wb.apprentices set away_since = ts, away_to = host.wizard_id where id = a.id;
      hname := coalesce((select o.name || '''s tower' from wb.wizards o where o.id = host.wizard_id), 'the Crossroads Teahouse');
      insert into wb.chronicle (at, text, kind, wizard_id) values (ts,
        format('In this year %s packed a small bag and left the tower of %s to stay at %s, where the Tea is better. They will come home when the kettle is on again.', a.name, w.name, hname), 'apprentice', t.wizard_id);
      if host.wizard_id is not null then
        insert into wb.chronicle (at, text, kind, wizard_id) values (ts,
          format('In this year %s came from the tower of %s to stay a while, for the Tea, and helped out.', a.name, w.name), 'apprentice', host.wizard_id);
      end if;
      insert into wb.tea_notes (apprentice_id, day, text) values (a.id, d,
        format('Packed a small bag and went to %s for a cup of tea. A proper one. I left a note. I will come back when the kettle is on.', hname));
      t.tea_away := t.tea_away + 1; t.tea_low_since := ts;
    end if;
  end if;
  return t;
end $function$;
