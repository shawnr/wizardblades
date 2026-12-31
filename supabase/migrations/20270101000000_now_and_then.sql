-- Kinder to people who play now and then.
-- 1. Two visits in a week count as the whole of it. A week runs Monday to Sunday, Pacific time; days still to come don't
--    count yet. One visit counts as one day, as before.
-- 2. Spells that wanted floors at level 10 or more want half that.
-- 3. Big Bads mostly come in the middle of the day, Pacific time, when somebody is likely to be around.
-- visits: how many in a week make it a whole one
update wb.config set value = value || '{"full_week_visits": 2, "bb_hours": {"from": 8, "to": 14, "surprise": 0.2}}' where key = 'econ';

-- the days of growth a wizard's visits are worth since bd, their floor's first day
create or replace function wb.growth_days(ds date[], bd date) returns integer language sql stable as $function$
  select coalesce(sum(case when k.n >= v.need then greatest(k.since, least(wk + 6, wb.pacific_day(now())) - greatest(wk, bd) + 1) else k.since end), 0)::int
  from (select (wb.cfg('econ')->>'full_week_visits')::int as need) v,
    (select date_trunc('week', d)::date as wk, count(*)::int as n, (count(*) filter (where d >= bd))::int as since from unnest(ds) d group by 1) k
  where wk + 6 >= bd
$function$;
revoke all on function wb.growth_days(date[], date) from public, anon, authenticated;
update wb.spell_kinds set min_level = ceil(min_level / 2.0) where min_level >= 10;
update wb.spell_kinds set min_level = 5 where key = 'polishing_frenzy';   -- it came just before those, and still does

CREATE OR REPLACE FUNCTION wb.floor_ages(wid uuid)
 RETURNS TABLE(idx integer, kind text, days integer, level integer)
 LANGUAGE sql
 STABLE
AS $function$
  select f.idx, f.kind, n.d, greatest(1, floor(power(greatest(n.d, 0) + 0.5, 1 / c.x)))::int
  from (select coalesce(array_agg(v.day), '{}') ds from wb.visits v where v.wizard_id = wid) vs,
       (select (wb.cfg('econ')->>'level_exp')::float x) c,
       wb.floors f cross join lateral (select (f.built_at at time zone 'America/Los_Angeles')::date bd) b
       cross join lateral (select wb.growth_days(vs.ds, b.bd) d) n
  where f.wizard_id = wid
  order by f.idx
$function$;

CREATE OR REPLACE FUNCTION wb.floor_days(wid uuid, built timestamp with time zone)
 RETURNS integer
 LANGUAGE sql
 STABLE
AS $function$
  select wb.growth_days((select coalesce(array_agg(v.day), '{}') from wb.visits v where v.wizard_id = wid), wb.pacific_day(built))
$function$;

CREATE OR REPLACE FUNCTION wb.schedule_bigbad()
 RETURNS wb.bigbads
 LANGUAGE plpgsql
AS $function$
declare b wb.bigbads; last_at timestamptz; wk timestamp; arrive timestamptz; v wb.bigbad_variants; k wb.bigbad_kinds; local timestamp; hr text; sn text;
        last_slot int; mins int; tries int := 0; slot_m int := 60 * (wb.cfg('econ')->>'bb_slot_hours')::int; hrs jsonb := wb.cfg('econ')->'bb_hours';
begin
  select arrives_at into last_at from wb.bigbads where not drill order by arrives_at desc limit 1;
  last_slot := case when last_at is null then null else floor(extract(epoch from (last_at at time zone 'America/Los_Angeles')::time) / 60 / slot_m)::int end;
  -- the Monday that starts the Big Bad's week, Pacific time
  wk := date_trunc('week', (coalesce(last_at + interval '7 days', now() + interval '1 day')) at time zone 'America/Los_Angeles');
  loop
    loop
      -- mostly in the middle of the day; now and then any time from 5 AM to midnight
      mins := case when random() < (hrs->>'surprise')::float then 300 + floor(random() * 1140)::int
                   else 60 * (hrs->>'from')::int + floor(random() * 60 * ((hrs->>'to')::int - (hrs->>'from')::int))::int end;
      tries := tries + 1;
      exit when last_slot is null or mins / slot_m <> last_slot or tries > 50;
    end loop;
    arrive := (wk + make_interval(days => floor(random() * 7)::int, mins => mins)) at time zone 'America/Los_Angeles';
    -- always forecast more than a day ahead, so the Dread (econ.mood.bigbad_h) builds from nothing
    exit when arrive > now() + make_interval(hours => (wb.cfg('econ')#>>'{mood,bigbad_h}')::int + 1);
    wk := wk + interval '7 days';
  end loop;
  -- a kind that has not come lately, then one of its variants that has not come lately either
  -- (a few keep to their time of year)
  sn := coalesce(wb.season_of(wb.game_day(arrive)), 'winter');
  select x.* into v from wb.bigbad_variants x
    join (select kk.key from wb.bigbad_kinds kk
          where kk.key not in (select y.kind from wb.bigbads z join wb.bigbad_variants y on y.key = z.variant order by z.arrives_at desc limit 6)
          order by random() limit 1) pick on pick.key = x.kind
    where (x.seasons is null or sn = any(x.seasons)) and x.key not in (select variant from wb.bigbads order by arrives_at desc limit 24) order by random() limit 1;
  if v.key is null then select * into v from wb.bigbad_variants x where x.seasons is null or sn = any(x.seasons) order by random() limit 1; end if;
  select * into k from wb.bigbad_kinds where key = v.kind;
  insert into wb.bigbads (variant, arrives_at) values (v.key, arrive) returning * into b;
  v := wb.bb_words(b);
  local := arrive at time zone 'America/Los_Angeles';
  hr := to_char(local, 'FMHH12') || case when to_char(local, 'MI') = '00' then ' o''clock' else ':' || to_char(local, 'MI') end
        || case when extract(hour from local) < 12 then ' in the morning' when extract(hour from local) < 18 then ' in the afternoon' else ' in the evening' end;
  insert into wb.chronicle (when_at, text, kind) values (arrive, format('Be it known that %s shall come upon the land on %s at %s, Pacific reckoning (%s by the wizards'' calendar). %s',
    v.name, to_char(local, 'FMDay "the" FMDDth "of" FMMonth'), hr, coalesce(wb.game_date_words(arrive), 'a day yet uncounted'), k.hint), 'bigbad');
  return b;
end $function$;
