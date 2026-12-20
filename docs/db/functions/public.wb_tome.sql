-- callable by: anon
CREATE OR REPLACE FUNCTION public.wb_tome(spell text, tower uuid, year integer DEFAULT NULL::integer)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); today date := wb.game_day(now()); cd date := wb.cal_of(wb.game_day(now()) - 1); m record; cur json;
begin
  if w.id is null then return wb.denied(); end if;
  if not exists (select 1 from wb.towers t where t.wizard_id = tower) then perform wb.fail('There is no tower there.'); end if;
  if not wb.allow(w.id::text, 'tome', 30, interval '1 hour') then perform wb.fail('The Archivist is still dusting the last volume. Try again shortly.'); end if;
  if year is null then
    return json_build_object('tower', tower, 'wizard', (select z.name from wb.wizards z where z.id = tower),
      'volumes', (select coalesce(json_agg(json_build_object('year', v.y, 'months', v.n, 'complete', v.n = 12) order by v.y), '[]')
                  from (select a.year y, count(*)::int n from wb.annals a where a.wizard_id = tower group by a.year
                        union select extract(year from cd)::int, 0 where cd is not null
                          and not exists (select 1 from wb.annals a where a.wizard_id = tower and a.year = extract(year from cd))) v));
  end if;
  -- the month under way, read fresh (it is written up for good once it ends)
  if cd is not null and extract(year from cd) = year
     and not exists (select 1 from wb.annals a where a.wizard_id = tower and a.year = wb_tome.year and a.month = extract(month from cd)) then
    select * into m from wb.month_days(year, extract(month from cd)::int);
    cur := json_build_object('month', extract(month from cd)::int, 'first_day', m.d0, 'last_day', today - 1, 'so_far', true,
                             'notes', wb.annal_notes(tower, m.d0, today - 1));
  end if;
  return json_build_object('tower', tower, 'wizard', (select z.name from wb.wizards z where z.id = tower), 'year', year,
    'months', (select coalesce(json_agg(x.j order by x.mo), '[]') from (
                 select a.month mo, json_build_object('month', a.month, 'first_day', a.first_day, 'last_day', a.last_day, 'so_far', false, 'notes', a.notes,
                   'chapter', (select json_build_object('title', c.title, 'prose', c.prose) from wb.tome_chapters c
                               where c.wizard_id = a.wizard_id and c.year = a.year and c.month = a.month)) j
                 from wb.annals a where a.wizard_id = tower and a.year = wb_tome.year
                 union all select (cur->>'month')::int, cur where cur is not null) x));
end $function$;
