-- The Chronicle's Big Bad announcement is written once, in Pacific time, so readers elsewhere saw a
-- different time there than in the tower panel. Keep the real moment beside the words, and the page
-- puts it in each reader's own time (chronWords in js/play/state.js).
alter table wb.chronicle add column when_at timestamptz;
comment on column wb.chronicle.when_at is 'the real moment the text names in Pacific time, so the page can say it in the reader''s own';

-- the announcements already written: each went in with its Big Bad, in the same moment
update wb.chronicle c set when_at = b.arrives_at from wb.bigbads b
  where c.kind = 'bigbad' and c.at = b.forecast_at and c.text like '%, Pacific reckoning (%';

CREATE OR REPLACE FUNCTION wb.schedule_bigbad()
 RETURNS wb.bigbads
 LANGUAGE plpgsql
AS $function$
declare b wb.bigbads; last_at timestamptz; wk timestamp; arrive timestamptz; v wb.bigbad_variants; k wb.bigbad_kinds; local timestamp; hr text; sn text;
        last_slot int; mins int; tries int := 0; slot_m int := 60 * (wb.cfg('econ')->>'bb_slot_hours')::int;
begin
  select arrives_at into last_at from wb.bigbads where not drill order by arrives_at desc limit 1;
  last_slot := case when last_at is null then null else floor(extract(epoch from (last_at at time zone 'America/Los_Angeles')::time) / 60 / slot_m)::int end;
  -- the Monday that starts the Big Bad's week, Pacific time
  wk := date_trunc('week', (coalesce(last_at + interval '7 days', now() + interval '1 day')) at time zone 'America/Los_Angeles');
  loop
    loop
      mins := 300 + floor(random() * 1140)::int;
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

CREATE OR REPLACE FUNCTION public.wb_world(spell text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell);
begin
  if w.id is null then return wb.denied(); end if;
  perform wb.invasion_tick();
  return json_build_object(
    'now', now(),
    'clock', wb.cfg('clock'),
    'plot_gap', (wb.cfg('plot_gap') #>> '{}')::int,   -- how far apart towers stand; the map checks taps against it
    'towers', (select coalesce(json_agg(json_build_object('id', z.id, 'name', z.name, 'title', z.title, 'look', z.look, 'x', t.x, 'y', t.y, 'you', z.id = w.id, 'tier', wb.power_tier(wb.tower_stats(t.wizard_id)),
                 'floors', (select count(*) from wb.floors f where f.wizard_id = t.wizard_id),
                 -- the floor kinds, bottom up, so the map's mini tower can echo the real one
                 'kinds', (select coalesce(json_agg(f.kind order by f.idx), '[]') from wb.floors f where f.wizard_id = t.wizard_id))), '[]')
               from wb.towers t join wb.wizards z on z.id = t.wizard_id),
    'wizards', (select count(*) from wb.wizards),
    'attacks', wb.attacks_view(w.id), 'bigbad', wb.bigbad_view(w.id), 'reach', case when exists (select 1 from wb.towers t where t.wizard_id = w.id) then round(wb.reach(w.id)::numeric) end,
    'posts', (select coalesce(json_agg(p order by p.pinned desc, p.at desc), '[]') from (
               select p.id, p.courier, p.heading, p.body, p.signature, p.deliver_at as at,
                      (p.pinned_until is not null and p.pinned_until > now()) as pinned,
                      exists (select 1 from wb.flags f where f.post_id = p.id and f.wizard_id = w.id) as flagged,
                      exists (select 1 from wb.post_tags g where g.post_id = p.id and g.wizard_id = w.id) as tagged
               from wb.posts p where p.to_wizard is null and not p.hidden and p.deliver_at <= now()
               order by p.deliver_at desc limit 60) p),
    'letters', (select coalesce(json_agg(p order by p.at desc), '[]') from (
               select p.id, p.heading, p.body, p.signature, p.deliver_at as at
               from wb.posts p where p.to_wizard = w.id and not p.hidden and p.deliver_at <= now()
               order by p.deliver_at desc limit 30) p),
    'pending', (select count(*) from wb.posts p where p.wizard_id = w.id and p.deliver_at > now()),
    'chronicle', (select coalesce(json_agg(ch order by ch.at desc), '[]') from (
               (select c.at, c.text, c.when_at from wb.chronicle c where c.at <= now() and not wb.tower_news(c.kind) order by c.at desc limit 40)
               union
               (select c.at, c.text, c.when_at from wb.chronicle c where c.at <= now() and c.kind = 'bigbad' order by c.at desc limit 1)) ch)
  );
end $function$;
