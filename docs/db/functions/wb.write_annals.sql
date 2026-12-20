-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.write_annals(upto timestamp with time zone DEFAULT now())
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
