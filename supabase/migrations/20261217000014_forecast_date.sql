-- The Big Bad's forecast read "Sunday the 20th +00 December": in to_char, "OF" is the
-- time zone offset. Quote the plain words, and mend forecasts already written.
CREATE OR REPLACE FUNCTION wb.schedule_bigbad()
 RETURNS wb.bigbads
 LANGUAGE plpgsql
AS $function$
declare b wb.bigbads; last_at timestamptz; wk timestamp; arrive timestamptz; v wb.bigbad_variants; k wb.bigbad_kinds; local timestamp; hr text;
begin
  select arrives_at into last_at from wb.bigbads order by arrives_at desc limit 1;
  -- the Monday that starts the Big Bad's week, Pacific time
  wk := date_trunc('week', (coalesce(last_at + interval '7 days', now() + interval '1 day')) at time zone 'America/Los_Angeles');
  loop
    arrive := (wk + make_interval(days => floor(random() * 7)::int, mins => 300 + floor(random() * 1140)::int)) at time zone 'America/Los_Angeles';
    exit when arrive > now() + interval '12 hours';
    wk := wk + interval '7 days';
  end loop;
  select * into v from wb.bigbad_variants x
    where x.key not in (select variant from wb.bigbads order by arrives_at desc limit 12) order by random() limit 1;
  if v.key is null then select * into v from wb.bigbad_variants order by random() limit 1; end if;
  select * into k from wb.bigbad_kinds where key = v.kind;
  insert into wb.bigbads (variant, arrives_at) values (v.key, arrive) returning * into b;
  local := arrive at time zone 'America/Los_Angeles';
  hr := to_char(local, 'FMHH12') || case when to_char(local, 'MI') = '00' then ' o''clock' else ':' || to_char(local, 'MI') end
        || case when extract(hour from local) < 12 then ' in the morning' when extract(hour from local) < 18 then ' in the afternoon' else ' in the evening' end;
  insert into wb.chronicle (text, kind) values (format('Be it known that %s shall come upon the land on %s at %s, Pacific reckoning. %s',
    v.name, to_char(local, 'FMDay "the" FMDDth "of" FMMonth'), hr, k.hint), 'bigbad');
  return b;
end $function$

;

update wb.chronicle set text = regexp_replace(text, ' [+-]\d\d(:\d\d)? (January|February|March|April|May|June|July|August|September|October|November|December) ', ' of \2 ')
  where kind = 'bigbad' and text like 'Be it known that %';
