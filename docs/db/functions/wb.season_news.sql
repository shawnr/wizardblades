-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.season_news()
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare d date := wb.game_day(now()); sn text := wb.season_of(d); c date := wb.cal_of(d); first_day date; at timestamptz; line text;
begin
  -- a turn takes five days (js/seasons.js); later than that it is no longer news
  if sn is null or extract(month from c)::int % 3 <> 0 or extract(day from c) > 5 then return; end if;
  first_day := d - (extract(day from c)::int - 1); at := wb.routine_at(first_day, 480);
  if now() < at or exists (select 1 from wb.chronicle x where x.kind = 'season' and x.at >= wb.game_start(first_day)) then return; end if;
  select l.text into line from (select l0.*, row_number() over (order by l0.n) - 1 i, count(*) over () k from wb.life_lines l0 where l0.kind = 'turn_' || sn) l
    where l.i = (extract(year from c)::int - 1) % l.k;
  if line is not null then insert into wb.chronicle (at, text, kind) values (at, line, 'season'); end if;
end $function$;
