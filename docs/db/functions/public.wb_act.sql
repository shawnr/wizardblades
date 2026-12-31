-- callable by: anon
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
  elsif act = 'call' then
    perform wb.call_in(t);   -- a band, now, for somebody with five minutes to spare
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
