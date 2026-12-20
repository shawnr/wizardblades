-- Shawn's answers on the Dec 20 review (inline in the review doc):
--   * late floors: from floor 10 each floor costs steep_growth (1.3) times the last instead of doubling, so tall towers keep growing
--   * the Long Spyglass is one level: the tower sees every band as soon as it sets out, like an Observatory; extra levels are refunded
--   * the one-hour Big Bad warning is not held by the one-bundle-a-day cap: it flies on its own if the bundle already went

update wb.config set value = value || '{"steep_growth": 1.3}'::jsonb where key = 'econ';

CREATE OR REPLACE FUNCTION wb.floor_cost(n_floors integer)
 RETURNS double precision
 LANGUAGE sql
 STABLE
AS $function$
  select round((wb.cfg('econ')->>'floor_cost')::float * ((wb.cfg('econ')->>'floor_cost_growth')::float ^ (least(n_floors, (wb.cfg('econ')->>'steep_after')::int) - 1))
    -- past steep_after floors each one costs steep_growth times the last, gentler than doubling, so tall towers keep growing
    * ((wb.cfg('econ')->>'steep_growth')::float ^ greatest(0, n_floors - (wb.cfg('econ')->>'steep_after')::int)))
$function$;


-- the Long Spyglass: one level, and it sees every band as soon as it sets out
update wb.upgrades set max = 1, does = 'The tower sees every band of marauders as soon as it sets out, as an Observatory does.' where key = 'spyglass';
-- levels past the first are refunded, and so is a study of it already under way
update wb.towers t set lore = t.lore + (select coalesce(sum(wb.research_cost(l)), 0) from generate_series(1, (t.levels->>'spyglass')::int - 1) l),
  levels = t.levels || '{"spyglass": 1}'::jsonb
  where (t.levels->>'spyglass')::int > 1;
update wb.towers t set lore = t.lore + wb.research_cost(1), research = null
  where t.research->>'key' = 'spyglass' and coalesce((t.levels->>'spyglass')::int, 0) >= 1;

CREATE OR REPLACE FUNCTION wb.sees_attack(wid uuid, v wb.invasions)
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$
  select (not v.drill or wid = any(v.targets)) and (
         now() >= v.warned_at
      or wb.spotter(wid)
      or (wid = any(v.targets) and now() >= v.warned_at - make_interval(mins => round((wb.cfg('econ')->>'attack_warn_per_wisdom')::float * (wb.tower_stats(wid)->>'wisdom')::float)::int))
      or coalesce((select (t.levels->>'spyglass')::int from wb.towers t where t.wizard_id = wid), 0) >= 1)
$function$;

CREATE OR REPLACE FUNCTION wb.build_digests(at timestamp with time zone DEFAULT now())
 RETURNS integer
 LANGUAGE plpgsql
AS $function$
declare r record; n int := 0; subs text[]; bodies text[]; letters int; tsig text[]; ttxt text[]; ntags int; total int; body text := '';
        awake boolean := extract(hour from at at time zone 'America/Los_Angeles') between 7 and 22;
begin
  -- nothing goes to wizards who stopped the mail (or the letters), and nothing waits past 3 days
  delete from wb.mailbag b where b.created_at < at - interval '3 days'
    or not exists (select 1 from wb.emails e where e.wizard_id = b.wizard_id and e.confirmed and e.level <> 'none'
                   and (b.kind = 'alert' or e.level = 'letters'))
    -- a notice the moderators hid takes its tags with it
    or b.kind = 'tag' and exists (select 1 from wb.posts p where p.id = b.post_id and p.hidden)
    -- a one-hour warning that couldn't go out within the hour is no use tomorrow
    or b.urgent and b.created_at < at - interval '1 hour';
  for r in
    select e.wizard_id, e.email, e.token, s.sent from wb.emails e
      cross join lateral (select exists (select 1 from wb.outbox o where o.to_email = e.email and o.kind = 'digest'
                                          and wb.pacific_day(o.created_at) = wb.pacific_day(at)) as sent) s
    where exists (select 1 from wb.mailbag b where b.wizard_id = e.wizard_id and b.ready_at <= at and (awake or b.urgent)
                  -- once today's bundle has gone, only the one-hour Big Bad warning may fly, on its own
                  and (not s.sent or b.urgent))
    for update of e skip locked
  loop
    -- the one-hour warning leads, then the alerts in the order they came, then letters, then tags.
    -- A snail-post notice's tag waits until the snail arrives.
    with taken as (delete from wb.mailbag b where b.wizard_id = r.wizard_id and b.ready_at <= at and (not r.sent or b.urgent) returning b.*)
    select coalesce(array_agg(t.subject order by t.urgent desc, t.id) filter (where t.kind = 'alert'), '{}'),
           coalesce(array_agg(t.body order by t.urgent desc, t.id) filter (where t.kind = 'alert'), '{}'),
           count(*) filter (where t.kind = 'letter'),
           coalesce(array_agg(t.subject order by t.id) filter (where t.kind = 'tag'), '{}'),
           coalesce(array_agg(t.body order by t.id) filter (where t.kind = 'tag'), '{}')
      into subs, bodies, letters, tsig, ttxt from taken t;
    if letters > 0 then
      subs := subs || case when letters = 1 then 'A paper dragon has landed on your tower'
                           else letters || ' paper dragons have landed on your tower' end;
      bodies := bodies || (case when letters = 1 then 'A sealed letter is' else letters || ' sealed letters are' end
                           || E' waiting for you at your tower.\n\nhttps://wizardblades.com/play/');
    end if;
    ntags := coalesce(cardinality(tsig), 0);
    if ntags = 1 then
      subs := subs || (tsig[1] || ' tagged you on the Notice Board');
      bodies := bodies || ('"' || ttxt[1] || E'"\n\nhttps://wizardblades.com/play/');
    elsif ntags > 1 then
      subs := subs || ('You were tagged ' || ntags || ' times on the Notice Board');
      select string_agg(format('%s: "%s"', tsig[i], ttxt[i]), E'\n\n' order by i)
             || case when ntags > 8 then format(E'\n\n...and %s more.', ntags - 8) else '' end
             || E'\n\nhttps://wizardblades.com/play/'
        into body from generate_series(1, least(ntags, 8)) i;
      bodies := bodies || body;
    end if;
    total := coalesce(array_length(subs, 1), 0);
    if total = 0 then continue; end if;
    if total = 1 then body := bodies[1];
    else
      select format(E'The crows bring %s messages today.\n\n', total)
             || string_agg('~~~ ' || subs[i] || E' ~~~\n\n' || bodies[i], E'\n\n\n' order by i)
        into body from generate_series(1, total) i;
    end if;
    insert into wb.outbox (to_email, subject, body, kind) values (r.email,
      subs[1] || case when total > 1 then format(' (and %s more)', total - 1) else '' end,
      body || case when r.sent then E'\n\nThe crows fly at most once a day, but a Big Bad an hour away is worth a second trip.'
                   else E'\n\nThe crows fly at most once a day. Anything else waits for the next bundle.' end
           || format(E'\nTo change which mail the crows bring, or stop them: https://wizardblades.com/play/mail.html?t=%s', r.token),
      case when r.sent then 'warning' else 'digest' end);
    n := n + 1;
  end loop;
  return n;
end $function$;




CREATE OR REPLACE FUNCTION wb.rules()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$
  select jsonb_build_object(
    'moods', jsonb_build_object('calm', (e#>>'{teacups,calm}')::float, 'fine', (e#>>'{teacups,fine}')::float, 'jittery', (e#>>'{teacups,jittery}')::float),
    'tidy_mana', (e->>'tidy_mana')::int,
    'help', e->'help_sizes',
    'waves', (e->>'siege_waves')::int, 'wave_minutes', (e->>'wave_minutes')::int,
    'feast_pct', round((e->>'bb_feast_pct')::numeric * 100), 'feast_hours', (e->>'bb_feast_hours')::int,
    'rally_pct', round((e->>'rally')::numeric * 100), 'rally_each_pct', round((e->>'rally_each')::numeric * 100),
    'gear', e->'gear',
    'clock', wb.cfg('clock'),
    'power', e->'power',
    -- numbers the page prints in its own words (CLAUDE.md rule 11)
    'stat_k', (e->>'stat_k')::float, 'rout_at', (e->>'rout_at')::float, 'standoff_at', (e->>'standoff_at')::float,
    'attack_warn_minutes', (e->>'attack_warn_minutes')::int, 'chat_after_minutes', (e->>'chat_after_minutes')::int,
    'floors_per_defense', (e->>'floors_per_defense')::int, 'plot_gap', (wb.cfg('plot_gap') #>> '{}')::int,
    'attack_live_minutes', round((e->>'attack_live_s')::numeric / 60)::int, 'band_max_towers', (e->>'band_max_towers')::int,
    'rally_cap', (e->>'rally_cap')::int,
    -- visit days until a floor reaches level 5 (wb.level_for)
    'level5_days', ceil(5 ^ (e->>'level_exp')::numeric - 0.5)::int)
  from (select wb.cfg('econ') e) c
$function$;
