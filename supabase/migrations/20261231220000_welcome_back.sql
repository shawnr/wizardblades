-- A welcome back: after three days or more away, one screen with what happened, who helped and one thing to
-- do first. Bands go easy too: the tower's threat is halved, and climbs back a little with each band seen off.
alter table wb.wizards add column away_from timestamptz, add column back_at timestamptz;
-- days: away for this long earns a welcome. easy: what is left of the threat. hours: how long the card waits to be read.
update wb.config set value = value || '{"welcome": {"days": 3, "easy": 0.5, "hours": 48}}' where key = 'econ';

-- everything the card says, or null when there is nothing to say (wid's own eyes only)
create or replace function wb.welcome(w wb.wizards) returns jsonb language sql stable as $function$
  select jsonb_build_object('days', floor(extract(epoch from w.back_at - w.away_from) / 86400)::int,
    -- a floor finished while they were gone is only set down when the tower is next looked at, so allow it a moment
    'floors', (select coalesce(jsonb_agg(f.kind order by f.idx), '[]') from wb.floors f where f.wizard_id = w.id and f.idx > 0 and f.built_at > w.away_from and f.built_at <= w.back_at + interval '10 seconds'),
    'bands', (select coalesce(jsonb_object_agg(q.outcome, q.n), '{}') from (select v.outcome, count(*) as n from wb.raids r join wb.invasions v on v.id = r.invasion_id
        where r.wizard_id = w.id and v.arrives_at > w.away_from and v.arrives_at <= w.back_at and v.outcome is not null group by 1) q),
    'bigbads', (select coalesce(jsonb_agg(jsonb_build_object('name', (wb.bb_words(b)).name, 'outcome', b.outcome, 'hero', (select z.name from wb.wizards z where z.id = b.hero)) order by b.arrives_at), '[]')
        from wb.bigbads b where b.outcome is not null and not b.drill and b.arrives_at > w.away_from and b.arrives_at <= w.back_at),
    -- who looked after the place: helped at the gate, sent Tea, or sent a gift
    'helped', (select coalesce(jsonb_agg(jsonb_build_object('name', q.name, 'how', q.how) order by q.name), '[]') from (
        select z.name, jsonb_agg(distinct h.how) as how from (
          select p.wizard_id as id, 'gate' as how from wb.pledges p join wb.invasions v on v.id = p.invasion_id
            where w.id = any(v.targets) and v.arrives_at > w.away_from and v.arrives_at <= w.back_at
          union all select t.from_id, 'tea' from wb.tea_pots t where t.to_id = w.id and t.at > w.away_from and t.at <= w.back_at
          union all select s.from_id, 'gift' from wb.sent_items s join wb.shop_items i on i.key = s.item where s.to_id = w.id and i.kind = 'gift' and s.at > w.away_from and s.at <= w.back_at) h
        join wb.wizards z on z.id = h.id where z.id <> w.id group by z.name) q),
    'newcomers', (select count(*) from wb.wizards z join wb.towers t on t.wizard_id = z.id where t.placed_at > w.away_from and t.placed_at <= w.back_at and z.id <> w.id))
  where w.away_from is not null and w.back_at > now() - make_interval(hours => (wb.cfg('econ')#>>'{welcome,hours}')::int)
$function$;
revoke all on function wb.welcome(wb.wizards) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION wb.who(spell text)
 RETURNS wb.wizards
 LANGUAGE plpgsql
AS $function$
declare w wb.wizards; ip text := wb.client(); h text; back jsonb := wb.cfg('econ')->'welcome';
begin
  if wb.hits(ip, 'badspell', interval '1 hour') >= 20 then
    perform set_config('wb.denied', 'Too many wrong spells. The door will listen again in an hour.', true); return w;
  end if;
  -- a whole house or school can share one address: the address gets a wide budget, each wizard their own
  if not wb.allow(ip, 'spell', 30000, interval '1 hour') then
    perform set_config('wb.denied', 'The tower door is resting. Try again in a little while.', true); return w;
  end if;
  h := wb.sha(lower(regexp_replace(trim(coalesce(spell, '')), '\s+', ' ', 'g')));
  select * into w from wb.wizards where spell_hash = h;
  if w.id is null then
    -- an old tab asking with the same stale spell over and over counts once, so it can't lock the house out
    if wb.hits(ip, 'bad:' || left(h, 16), interval '1 hour') = 0 then perform wb.hit(ip, 'badspell', interval '1 hour'); end if;
    perform wb.hit(ip, 'bad:' || left(h, 16), interval '1 hour');
    perform set_config('wb.denied', 'That spell opens no door here.', true); return w;
  end if;
  if not wb.allow(w.id::text, 'spell', 3000, interval '1 hour') then
    perform set_config('wb.denied', 'The tower door is resting. Try again in a little while.', true); w := null; return w;
  end if;
  -- back after days away: note since when, for the welcome (wb.welcome), and have the next few bands go easy
  if w.last_seen < now() - make_interval(days => (back->>'days')::int) then
    update wb.wizards x set away_from = x.last_seen, back_at = now() where x.id = w.id and x.last_seen = w.last_seen and exists (select 1 from wb.towers t where t.wizard_id = x.id);
    if found then   -- (nothing is on its way to somebody who was away, so no odds to work out again)
      update wb.towers set threat = greatest((wb.cfg('econ')#>>'{threat_track,min}')::float, threat * (back->>'easy')::float) where wizard_id = w.id;
    end if;
  end if;
  update wb.wizards set last_seen = now() where id = w.id;
  insert into wb.visits (wizard_id, day) values (w.id, wb.pacific_day(now())) on conflict do nothing;   -- floors grow with the days you show up
  perform set_config('wb.wizard', w.id::text, true);   -- the chronicle notes whose doing it was
  return w;
end $function$;

CREATE OR REPLACE FUNCTION public.wb_act(spell text, act text, n integer DEFAULT 1, kind text DEFAULT NULL::text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); e jsonb := wb.cfg('econ'); t wb.towers; b wb.bigbads; u wb.upgrades; lvl int; st jsonb; nf int; named int; most double precision; k double precision; boost double precision; sh jsonb; more double precision; crew jsonb;
begin
  if w.id is null then return wb.denied(); end if;
  if not exists (select 1 from wb.towers where wizard_id = w.id) then perform wb.fail('Choose where your tower will stand first.'); end if;
  if not wb.allow(w.id::text, 'act', 600, interval '10 minutes') then perform wb.fail('Your apprentices need a breather. Try again in a minute.'); end if;
  perform wb.invasion_tick();
  t := wb.settle(w.id);
  st := wb.tower_stats(w.id); k := (e->>'stat_k')::float;
  select count(*) into nf from wb.floors where wizard_id = w.id;
  select count(*) into named from wb.apprentices where wizard_id = w.id;
  if act in ('conjure', 'stone', 'page') then
    -- clicks arrive in batches; no more than a few a second since the last batch
    most := least(120, greatest(1, ceil(extract(epoch from (now() - t.click_at)) * (e->>'clicks_per_sec')::float)::int));
    n := least(greatest(coalesce(n, 1), 1), most)::int;
    boost := 1 + 0.25 * coalesce((t.levels->>'knack')::int, 0);   -- The Knack: every click counts for more
    if act = 'page' then
      if t.research is null then perform wb.fail('Nothing is being researched. Pick something to study first.'); end if;
      update wb.towers set research = jsonb_set(research, '{done}', to_jsonb(least((research->>'need')::float,
          (research->>'done')::float + n * boost * (e#>>'{research,click_pages}')::float * (1 + k * (st->>'wisdom')::float)))), click_at = now()
        where wizard_id = w.id;
    elsif act = 'conjure' then
      if t.minions >= wb.beds(nf, w.id) then perform wb.fail('Every nook is full of minions. Build another floor first.'); end if;
      update wb.towers set minions = least(wb.beds(nf, w.id), minions + n * boost * (e->>'click_minions')::float * (1 + k * (st->>'wisdom')::float)), click_at = now() where wizard_id = w.id;
    else
      if t.building is null then perform wb.fail('Nothing is being built. Start a floor first.'); end if;
      update wb.towers set building = jsonb_set(building, '{done}', to_jsonb(least((building->>'need')::float,
          (building->>'done')::float + n * boost * (e->>'click_stones')::float * (1 + k * (st->>'might')::float)))), click_at = now()
        where wizard_id = w.id;
    end if;
    perform wb.settle(w.id);   -- finishes a floor or a study if that was the last stone or page
  elsif act = 'build' then
    if not wb.floor_kind_ok(kind) then perform wb.fail('The builders do not know how to make one of those.'); end if;
    if nf < wb.floor_unlock(kind) then perform wb.fail(format('The builders need %s floors under them before they can make a %s.', wb.floor_unlock(kind), wb.floor_name(kind))); end if;
    if t.building is not null then perform wb.fail('One floor at a time. The builders insist.'); end if;
    if t.mana < wb.kind_cost((select array_agg(f.kind order by f.idx) from wb.floors f where f.wizard_id = w.id), kind) then
      perform wb.fail(format('Not enough Mana for another %s yet.', wb.floor_name(kind))); end if;
    update wb.towers set mana = mana - wb.kind_cost((select array_agg(f.kind order by f.idx) from wb.floors f where f.wizard_id = w.id), wb_act.kind),
      building = jsonb_build_object('kind', kind, 'need', wb.floor_work(nf), 'done', 0, 'by', 'you') where wizard_id = w.id;
  elsif act = 'crew' then
    -- extra builders for Mana: a share of the floor's stones, laid at once
    if t.building is null then perform wb.fail('Nothing is being built. Start a floor first.'); end if;
    crew := wb.crew_offer(t, wb.rates(t, (select array_agg(f.kind order by f.idx) from wb.floors f where f.wizard_id = w.id), st, w.look->>'school', named), nf);
    if crew is null then perform wb.fail(format('No crew will climb a tower with fewer than %s floors.', e->>'builders_after')); end if;
    -- a price that moved a little since they looked is still the price they saw; one that moved a lot is asked again
    if n < (crew->>'mana')::float * 0.8 then perform wb.fail(format('The crew wants %s Mana now.', to_char((crew->>'mana')::numeric, 'FM999,999,999,999'))); end if;
    crew := crew || jsonb_build_object('mana', least(n, (crew->>'mana')::float));
    if t.mana < (crew->>'mana')::float then perform wb.fail(format('This crew wants %s Mana.', to_char((crew->>'mana')::numeric, 'FM999,999,999,999'))); end if;
    update wb.towers set mana = mana - (crew->>'mana')::float, hired = (crew->>'hired')::int + 1, hired_day = wb.pacific_day(now()),
      building = jsonb_set(building, '{done}', to_jsonb(least((building->>'need')::float, (building->>'done')::float + (crew->>'stones')::float))) where wizard_id = w.id;
    perform wb.settle(w.id);   -- finishes the floor if those were the last stones
  elsif act = 'welcomed' then
    update wb.wizards set away_from = null, back_at = null where id = w.id;   -- they have read the welcome back
  elsif act = 'foreman' then
    if t.foreman then perform wb.fail('You already have a Foreman. One is plenty.'); end if;
    if t.lore < (e->>'foreman_lore')::float then perform wb.fail(format('A Foreman wants %s Lore before they will sign on.', e->>'foreman_lore')); end if;
    update wb.towers set lore = lore - (e->>'foreman_lore')::float, foreman = true where wizard_id = w.id;
    insert into wb.chronicle (text, kind) values (format('%s hired a Foreman, who arrived with a clipboard and opinions.', w.name), 'tower');
  elsif act = 'queue' then
    if not t.foreman then perform wb.fail('Only a Foreman keeps a building queue. Hire one first.'); end if;
    if not wb.floor_kind_ok(kind) then perform wb.fail('The builders do not know how to make one of those.'); end if;
    if nf + coalesce(array_length(t.queue, 1), 0) + (case when t.building is null then 0 else 1 end) < wb.floor_unlock(kind) then
      perform wb.fail(format('The builders need %s floors under them before they can make a %s.', wb.floor_unlock(kind), wb.floor_name(kind))); end if;
    if coalesce(array_length(t.queue, 1), 0) >= wb.queue_slots(t.clipboard) then perform wb.fail('The Foreman''s clipboard is full. Wait for a floor to start, or get a bigger clipboard.'); end if;
    update wb.towers set queue = queue || kind where wizard_id = w.id;
    perform wb.settle(w.id);   -- starts it now if the builders are free and there is Mana
  elsif act = 'unqueue' then
    -- the list may have moved up since the page last looked (the top floor started), so trust the kind over the number
    if kind is not null and t.queue[n] is distinct from kind then n := array_position(t.queue, kind); end if;
    if n is null or n < 1 or n > coalesce(array_length(t.queue, 1), 0) then perform wb.fail('That is not on the Foreman''s list.'); end if;
    -- a floor that was only tall enough to queue because of the one taken off comes off too
    update wb.towers set queue = coalesce((select array_agg(q.k order by q.i) from unnest(t.queue[:n-1] || t.queue[n+1:]) with ordinality q(k, i)
        where nf + (case when t.building is null then 0 else 1 end) + q.i - 1 >= wb.floor_unlock(q.k)), '{}') where wizard_id = w.id;
  elsif act = 'clipboard' then
    if not t.foreman then perform wb.fail('A clipboard is no use without a Foreman to hold it.'); end if;
    if t.clipboard >= jsonb_array_length(e->'clipboard_lore') then perform wb.fail('The Foreman''s clipboard is already as big as a door.'); end if;
    if t.lore < (e->'clipboard_lore'->>t.clipboard)::float then perform wb.fail(format('A bigger clipboard costs %s Lore.', e->'clipboard_lore'->>t.clipboard)); end if;
    update wb.towers set lore = lore - (e->'clipboard_lore'->>t.clipboard)::float, clipboard = clipboard + 1 where wizard_id = w.id;
    insert into wb.chronicle (text, kind) values (format('The Foreman of %s was given a bigger clipboard, and wept openly.', w.name), 'tower');
  elsif act = 'research' then
    select * into u from wb.upgrades where key = kind;
    if u.key is null then perform wb.fail('The scribes have never heard of that.'); end if;
    if u.needs <> '{}' and not exists (select 1 from wb.floors f where f.wizard_id = w.id and f.kind = any(u.needs)) and coalesce((t.levels->>u.key)::int, 0) = 0
      then perform wb.fail(format('The scribes need a %s to study %s.', wb.floor_name(u.needs[1]), u.name)); end if;
    if not exists (select 1 from wb.floors f where f.wizard_id = w.id and f.kind in ('library', 'scriptorium')) then perform wb.fail('Research needs a Library or a Scriptorium.'); end if;
    if t.research is not null then perform wb.fail('The scribes are already studying something. One book at a time.'); end if;
    lvl := coalesce((t.levels->>u.key)::int, 0);
    if lvl >= u.max then perform wb.fail(format('%s is already as good as it gets.', u.name)); end if;
    if t.lore < wb.research_cost(lvl) then perform wb.fail(format('That study costs %s Lore.', wb.research_cost(lvl))); end if;
    update wb.towers set lore = lore - wb.research_cost(lvl),
      research = jsonb_build_object('key', u.key, 'need', wb.research_pages(lvl), 'done', 0, 'by', 'you') where wizard_id = w.id;
  elsif act = 'archivist' then
    if t.archivist then perform wb.fail('You already have an Archivist. They would only argue.'); end if;
    if t.lore < (e#>>'{research,archivist_lore}')::float then perform wb.fail(format('An Archivist wants %s Lore before they will sign on.', e#>>'{research,archivist_lore}')); end if;
    update wb.towers set lore = lore - (e#>>'{research,archivist_lore}')::float, archivist = true where wizard_id = w.id;
    insert into wb.chronicle (text, kind) values (format('%s hired an Archivist, who alphabetized the apprentices.', w.name), 'tower');
  elsif act = 'list_study' then
    -- put a study on the Archivist's reading list; Lore is paid when the study starts
    if not t.archivist then perform wb.fail('Only an Archivist keeps a reading list. Hire one first.'); end if;
    select * into u from wb.upgrades where key = kind;
    if u.key is null then perform wb.fail('The scribes have never heard of that.'); end if;
    if not exists (select 1 from wb.floors f where f.wizard_id = w.id and f.kind in ('library', 'scriptorium')) then perform wb.fail('Research needs a Library or a Scriptorium.'); end if;
    if u.needs <> '{}' and not exists (select 1 from wb.floors f where f.wizard_id = w.id and f.kind = any(u.needs)) and coalesce((t.levels->>u.key)::int, 0) = 0
      then perform wb.fail(format('The scribes need a %s to study %s.', wb.floor_name(u.needs[1]), u.name)); end if;
    -- levels done, the one being read and the ones already listed all count
    if coalesce((t.levels->>u.key)::int, 0) + (case when t.research->>'key' = u.key then 1 else 0 end)
       + (select count(*) from unnest(t.study_queue) q where q = u.key) >= u.max
      then perform wb.fail(format('%s will be as good as it gets once the list is read.', u.name)); end if;
    if coalesce(array_length(t.study_queue, 1), 0) >= wb.study_slots(t.reading_list)
      then perform wb.fail('The Archivist''s reading list is full. Wait for a study to start, or get a longer list.'); end if;
    update wb.towers set study_queue = study_queue || u.key where wizard_id = w.id;
    perform wb.settle(w.id);   -- starts it now if the scribes are free and there is Lore
  elsif act = 'unlist_study' then
    if kind is not null and t.study_queue[n] is distinct from kind then n := array_position(t.study_queue, kind); end if;
    if n is null or n < 1 or n > coalesce(array_length(t.study_queue, 1), 0) then perform wb.fail('That is not on the Archivist''s list.'); end if;
    update wb.towers set study_queue = study_queue[:n-1] || study_queue[n+1:] where wizard_id = w.id;
  elsif act = 'longer_list' then
    if not t.archivist then perform wb.fail('A reading list is no use without an Archivist to keep it.'); end if;
    if t.reading_list >= jsonb_array_length(e#>'{research,list_lore}') then perform wb.fail('The Archivist''s reading list already reaches the floor.'); end if;
    if t.lore < (e#>'{research,list_lore}'->>t.reading_list)::float then perform wb.fail(format('A longer reading list costs %s Lore.', e#>'{research,list_lore}'->>t.reading_list)); end if;
    update wb.towers set lore = lore - (e#>'{research,list_lore}'->>t.reading_list)::float, reading_list = reading_list + 1 where wizard_id = w.id;
    insert into wb.chronicle (text, kind) values (format('The Archivist of %s was given a longer reading list, and has not been seen since.', w.name), 'tower');
  elsif act = 'pledge' then
    -- pour Mana into the shared Ward against the coming Big Bad (Wisdom makes each drop count for more)
    select * into b from wb.bigbads where outcome is null and (drill_by is null or drill_by = w.id) order by arrives_at limit 1;
    if b.id is null then perform wb.fail('The horizon is quiet. There is nothing to pledge against yet.'); end if;
    if b.arrives_at <= now() then perform wb.fail('The siege has begun and the Ward is set. Cast a spell instead.'); end if;
    -- up to this wizard's share of it, so no one tower can win the fight alone (wb.pledge_share)
    sh := wb.pledge_share(b, w.id);
    if (sh->>'mana')::float < 1 then perform wb.fail('Your share of the Ward is in. The rest is up to everybody else.'); end if;
    n := least(coalesce(n, 0), floor(t.mana)::int, (sh->>'mana')::float)::int;
    if n < 1 then perform wb.fail('Not enough Mana to pledge.'); end if;
    more := least(n * (sh->>'rate')::float, (sh->>'cap')::float - (sh->>'given')::float);
    update wb.towers set mana = mana - n where wizard_id = w.id;
    insert into wb.bigbad_pledges (bigbad_id, wizard_id, mana, ward) values (b.id, w.id, n, more)
      on conflict (bigbad_id, wizard_id) do update set mana = wb.bigbad_pledges.mana + excluded.mana, ward = wb.bigbad_pledges.ward + excluded.ward;
    update wb.bigbads set ward = ward + more where id = b.id;
  else
    perform wb.fail('The apprentices do not understand that order.');
  end if;
  return wb.tower_view(w.id, w.id);
end $function$;

CREATE OR REPLACE FUNCTION wb.tower_view(wid uuid, viewer uuid)
 RETURNS json
 LANGUAGE plpgsql
 STABLE
AS $function$
declare e jsonb := wb.cfg('econ'); t wb.towers; w wb.wizards; kinds text[]; named int; st jsonb; r jsonb; nf int; tc jsonb := e->'teacups'; tgt double precision; fl jsonb; today date := wb.game_day(now());
        mnow int := wb.game_minute(now());
begin
  select * into t from wb.towers where wizard_id = wid;
  select * into w from wb.wizards where id = wid;
  select array_agg(kind order by idx) into kinds from wb.floors where wizard_id = wid;
  kinds := coalesce(kinds, '{}'); nf := coalesce(array_length(kinds, 1), 0);
  select coalesce(jsonb_agg(jsonb_build_object('idx', f.idx, 'kind', f.kind) order by f.idx), '[]') into fl from wb.floors f where f.wizard_id = wid;
  select count(*) into named from wb.apprentices where wizard_id = wid;
  t.tea_away := (select count(*) from wb.apprentices a where a.wizard_id = wid and a.away_since is not null);
  t.tea_guests := (select count(*) from wb.apprentices a where a.away_to = wid and a.away_since is not null);
  st := wb.tower_stats(wid);
  r := wb.rates(t, kinds, st, w.look->>'school', named);
  tgt := (r->>'tea_target')::float;
  if not wb.tea_active(wid, now()) then tgt := greatest(tgt, (tc->>'away_floor')::float); end if;
  return (jsonb_build_object(
    'id', wid, 'name', w.name, 'title', w.title, 'look', w.look, 'you', wid = viewer, 'stats', st,
    'affinity', wb.affinity(w.look->>'school'),
    'at', t.settled_at,
    'mana', t.mana, 'lore', t.lore, 'odd', t.odd, 'blades', t.blades, 'gear', wb.gear_fit(t.gear, t.blades), 'tea', t.tea, 'minions', t.minions,
    'beds', wb.beds(nf, wid), 'nooks_per_floor', (e->>'beds_per_floor')::int, 'nooks_floor', (e->>'nooks_floor')::int, 'click_minions', (e->>'click_minions')::float, 'rates', r,
    'floors', (select json_agg(json_build_object('idx', f.idx, 'kind', f.kind, 'staff', (r->'staff'->>(f.idx))::float,
                 'level', fa.level, 'days', fa.days,
                 'mess', case when f.mess_until > now() then f.mess end, 'mess_until', case when f.mess_until > now() then f.mess_until end,
                 'mess_level', wb.mess_level(f.mess_until, now(), wb.mess_fade(st)),
                 'mess_text', case when wb.mess_level(f.mess_until, now(), wb.mess_fade(st)) > 0
                   then wb.mess_text(f.kind, wb.mess_level(f.mess_until, now(), wb.mess_fade(st)), wid::text || f.idx || f.mess) end,
                 'works', (r->'works'->>(f.idx))::float) order by f.idx) from wb.floors f join wb.floor_ages(wid) fa on fa.idx = f.idx where f.wizard_id = wid),
    'research', t.research, 'levels', t.levels, 'archivist', t.archivist, 'archivist_lore', (e#>>'{research,archivist_lore}')::int,
    'can_research', exists (select 1 from wb.floors f where f.wizard_id = wid and f.kind in ('library', 'scriptorium')),
    'upgrades', (select json_agg(json_build_object('key', u.key, 'name', u.name, 'does', u.does, 'max', u.max,
        'level', coalesce((t.levels->>u.key)::int, 0), 'cost', wb.research_cost(coalesce((t.levels->>u.key)::int, 0))) order by u.ord) from wb.upgrades u
        -- a gear study shows once the tower has a floor that makes that gear (or has studied it already)
        where u.needs = '{}' or u.needs && kinds or coalesce((t.levels->>u.key)::int, 0) > 0),
    'gear_perks', wb.gear_perks(wid), 'last_raid', wb.last_raid(wid),
    'apprentices', (select coalesce(json_agg(json_build_object('id', a.id, 'name', a.name, 'quirk', a.quirk, 'away', a.away_since is not null,
        -- their own floor, and where today's routine has them right now (wb.routine)
        'work', case when nf > 0 then (fl->((a.n % nf)::int)->>'idx')::int end, 'at', (rt.b->>'idx')::int, 'what', rt.b->>'what', 'doing', rt.b->>'doing',
        'until', wb.routine_at(today, (rt.b->>'to')::int), 'until_m', (rt.b->>'to')::int) order by a.id), '[]')
      from (select x.*, row_number() over (order by x.id) - 1 as n from wb.apprentices x where x.wizard_id = wid) a
      left join lateral (select case when a.away_since is null and nf > 0 then wb.routine_now(wb.routine(a.id, today, fl, (fl->((a.n % nf)::int)->>'idx')::int,
          exists (select 1 from wb.life_marks m where m.apprentice_id = a.id and m.day = today and m.kind = 'sick'), mnow)) end as b) rt on true),
    'building', t.building, 'floor_cost', wb.floor_cost(nf), 'kind_growth', (e->>'same_kind_growth')::float,
    'conjuring', t.conjuring, 'conjure_at', (e->>'conjure_at')::int,
    'crew', case when viewer = wid then wb.crew_offer(t, r, nf) end,
    'builders', nf >= (e->>'builders_after')::int, 'builders_after', (e->>'builders_after')::int,
    'foreman', t.foreman, 'foreman_lore', (e->>'foreman_lore')::int,
    'heart', t.foreman or 'hall' = any(kinds), 'heart_lore', (e->>'heart_lore')::int,
    'unlocks', e->'unlock',
    'queue', to_json(t.queue), 'queue_slots', wb.queue_slots(t.clipboard), 'clipboard', t.clipboard,
    'clipboard_lore', case when t.clipboard < jsonb_array_length(e->'clipboard_lore') then (e->'clipboard_lore'->>t.clipboard)::int end,
    'free_until', w.created_at + interval '48 hours',
    'look_at', w.look_changed_at, 'school_at', w.school_changed_at
  ) || jsonb_build_object(
    'x', t.x, 'y', t.y,
    'teacup', jsonb_build_object('mood', wb.tea_mood(wb.mood_level(t.tea, (r->>'mess_pts')::int, (r->>'comfort')::float, (r->>'dread')::float, (r->>'relief')::float)),
      'level', wb.mood_level(t.tea, (r->>'mess_pts')::int, (r->>'comfort')::float, (r->>'dread')::float, (r->>'relief')::float),
      'mess_pts', r->'mess_pts', 'threat', r->'threat',
      'tidy', wb.mood_tidy((r->>'mess_pts')::int), 'weights', wb.cfg('econ')->'mood',
      'comfort', r->'comfort', 'dread', r->'dread', 'relief', r->'relief',
      -- the part of the Mood that isn't Tea, so the page can count the Tea up between fetches
      'rest', wb.mood_level(0, (r->>'mess_pts')::int, (r->>'comfort')::float, (r->>'dread')::float, (r->>'relief')::float, false),
      'comfort_floors', e#>'{mood,comfort_floors}', 'target', tgt, 'brew', r->'brew', 'drink', r->'drink', 'drift', (tc->>'drift')::float,
      'kettle', case when (r->>'dread')::float > 0 then (tc->>'kettle_dread')::float else (tc->>'kettle')::float end, 'kettle_at', t.kettle_at + make_interval(secs => (tc->>'kettle_secs')::int),
      'pot', (tc->>'pot')::float, 'pot_mana', (tc->>'pot_mana')::int, 'party', (tc->>'party')::float,
      'tearoom', 'tearoom' = any(kinds), 'party_ready', t.party_day is distinct from wb.pacific_day(now()),
      'duty', (select a.name from wb.apprentices a where a.id = t.duty_id and t.duty_day = wb.pacific_day(now())),
      'away', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'name', a.name, 'at', coalesce(o.name || '''s tower', 'the Crossroads Teahouse')) order by a.id), '[]')
               from wb.apprentices a left join wb.wizards o on o.id = a.away_to where a.wizard_id = wid and a.away_since is not null),
      'guests', (select coalesce(jsonb_agg(jsonb_build_object('name', a.name, 'from', o.name) order by a.id), '[]')
                 from wb.apprentices a join wb.wizards o on o.id = a.wizard_id where a.away_to = wid and a.away_since is not null)),
    'spells', wb.spellbook_view(wid), 'plan', coalesce((select to_jsonb(p.spells) from wb.plans p where p.wizard_id = wid), '[]'::jsonb), 'plan_slots', (wb.cfg('econ')->>'plan_slots')::int,
    'defenses', wb.defenses_view(wid), 'defense_slots', wb.defense_slots(nf), 'defense_lore', wb.defense_cost(wid),
    'attacks', wb.attacks_view(viewer), 'bigbad', wb.bigbad_view(viewer), 'last_bigbad', wb.last_bigbad(wid), 'reach', round(wb.reach(viewer)::numeric),
    'feast_until', case when t.feast_until > now() then t.feast_until end,
    'decor', (select coalesce(jsonb_agg(d.key order by d.at), '[]') from wb.decor d where d.wizard_id = wid),
    'pranks', (select coalesce(jsonb_agg(jsonb_build_object('item', s.item, 'kind', i.kind, 'name', i.name, 'does', i.does, 'art', i.effect->>'art',
                 'from', z.name, 'until', s.until) order by s.at), '[]')
               from wb.sent_items s join wb.shop_items i on i.key = s.item join wb.wizards z on z.id = s.from_id where s.to_id = wid and s.until > now()),
    'no_pranks', w.no_pranks, 'shop', wb.shop_view(wid, viewer), 'mess_fade_h', round((wb.mess_fade(st) / 3600)::numeric, 1),
    'log', (select coalesce(json_agg(json_build_object('at', l.at, 'text', l.text) order by l.at desc), '[]') from (
      select c.at, c.text from wb.chronicle c where c.wizard_id = wid and wb.tower_news(c.kind) and c.at <= now() order by c.at desc limit 20) l)
  ) || jsonb_build_object('rules', wb.rules(), 'visitors', wb.visitors_now(wid, today, mnow), 'standing', wb.standing(wid), 'tier', wb.power_tier(st), 'welcome', case when viewer = wid then wb.welcome(w) end,
    -- the Foreman's clipboard and the Archivist's reading list (jsonb_build_object takes 100 arguments at most, so they live here)
    'clipboard_more', (e->>'clipboard_slots')::int,
    'study_queue', to_jsonb(t.study_queue), 'study_slots', wb.study_slots(t.reading_list), 'list_more', (e#>>'{research,list_extra}')::int, 'click_pages', (e#>>'{research,click_pages}')::float,
    'list_lore', case when t.reading_list < jsonb_array_length(e#>'{research,list_lore}') then (e#>'{research,list_lore}'->>t.reading_list)::int end))::json;
end $function$;
