-- Pledges are capped (Shawn, Dec 31): one rich tower pledging half its Mana used to win the Big Bad for the whole
-- island. Each wizard now has a share of the Ward, a tenth (econ.pledge_share) of what their own tower brings to an
-- ordinary Big Bad, and the page offers one button that fills it. Many shares beat one.
update wb.config set value = value || '{"pledge_share": 0.1}'::jsonb where key = 'econ';

-- how much Ward each wizard has put in
alter table wb.bigbad_pledges add column if not exists ward double precision not null default 0;

-- a wizard's share against this Big Bad: the most Ward they can add, what they have added, and the Mana it takes to fill
-- it. A share a twentieth short counts as full, so a growing tower isn't asked for two more Mana every minute.
create or replace function wb.pledge_share(b wb.bigbads, wid uuid) returns jsonb language plpgsql stable as $function$
declare e jsonb := wb.cfg('econ'); cap double precision; given double precision; rate double precision;
begin
  cap := (e->>'pledge_share')::float * (wb.bigbad_powers(wid, (select kind from wb.bigbad_variants where key = b.variant)))[2];
  given := coalesce((select p.ward from wb.bigbad_pledges p where p.bigbad_id = b.id and p.wizard_id = wid), 0);
  rate := (e->>'ward_per_mana')::float * (1 + (e->>'stat_k')::float * (wb.tower_stats(wid)->>'wisdom')::float);
  return jsonb_build_object('cap', cap, 'given', given, 'rate', rate,
    'mana', case when cap - given <= 0.05 * cap then 0 else ceil((cap - given) / rate) end);
end $function$;
revoke all on function wb.pledge_share(wb.bigbads, uuid) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.wb_act(spell text, act text, n integer DEFAULT 1, kind text DEFAULT NULL::text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); e jsonb := wb.cfg('econ'); t wb.towers; b wb.bigbads; u wb.upgrades; lvl int; st jsonb; nf int; named int; most double precision; k double precision; boost double precision; sh jsonb; more double precision;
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

CREATE OR REPLACE FUNCTION wb.resolve_bigbad(bid bigint)
 RETURNS wb.bigbads
 LANGUAGE plpgsql
AS $function$
declare e jsonb := wb.cfg('econ'); b wb.bigbads; v wb.bigbad_variants; bk wb.bigbad_kinds; oc text; r record; t wb.towers; w wb.wizards;
        k double precision := (e->>'stat_k')::float; hero_id uuid; hero_name text; nf int; i int; nwaves int := (e->>'siege_waves')::int;
        d_mana double precision; d_odd double precision; messes int[]; p double precision; hours double precision;
        b_luck double precision; b_size double precision; b_power double precision; b_ratio double precision;
        tea_back double precision; cut int; all_tidy boolean; feast boolean; best double precision := -1; d_lore double precision; nmess int; fl int; ups int[];
        hw int := (e->>'herald_waves')::int; lost int; nbonus int;
begin
  select * into b from wb.bigbads where id = bid;
  if b.outcome is not null then return b; end if;
  for i in b.done + 1 .. nwaves loop perform wb.resolve_wave(bid, i); end loop;
  select * into b from wb.bigbads where id = bid for no key update;
  v := wb.bb_words(b);
  select * into bk from wb.bigbad_kinds where key = v.kind;
  b_luck := coalesce(b.luck, 1);
  select sum((x->>'size')::float), sum((x->>'power')::float) into b_size, b_power from jsonb_array_elements(b.waves) x;
  b_ratio := b_power / greatest(1, b_size);
  -- the Big Bad's own bars decide it: none left is a Rout, one a Standoff (the heralds' only made it bigger)
  select count(*) into lost from jsonb_array_elements(b.waves) x where (x->>'wave')::int > hw and (x->>'power')::float < (x->>'size')::float;
  oc := case lost when 0 then 'rout' when 1 then 'standoff' else 'shenanigans' end;
  if oc = 'standoff' and b.rewrite then oc := 'rout'; end if;   -- Rewrite the Ending
  all_tidy := exists (select 1 from wb.siege_casts x join wb.spell_kinds y on y.key = coalesce(x.as_spell, x.spell) where x.bigbad_id = bid and y.effect = 'mess_all');
  feast := exists (select 1 from wb.siege_casts x join wb.spell_kinds y on y.key = coalesce(x.as_spell, x.spell) where x.bigbad_id = bid and y.effect = 'feast');
  for r in select tw.wizard_id from wb.towers tw where b.drill_by is null or tw.wizard_id = b.drill_by loop
    select * into t from wb.towers where wizard_id = r.wizard_id;
    select * into w from wb.wizards where id = r.wizard_id;
    select count(*) into nf from wb.floors where wizard_id = t.wizard_id;
    p := wb.bigbad_power(t.wizard_id, v.kind);
    if not wb.active_at(w, b.arrives_at) then
      insert into wb.bigbad_raids (bigbad_id, wizard_id, power, active) values (bid, t.wizard_id, p, false);
      continue;
    end if;
    -- Mending spells cast by anyone whose reach covers this tower
    select coalesce(sum(case when y.effect = 'tea' then y.amount end), 0), coalesce(sum(case when y.effect = 'mess' then y.amount end), 0)::int
      into tea_back, cut
      -- each Mending spell counts once per wizard per wave, however often it was tapped
      from (select distinct z.wizard_id, z.wave, coalesce(z.as_spell, z.spell) sp from wb.siege_casts z where z.bigbad_id = bid) x
        join wb.spell_kinds y on y.key = x.sp join wb.towers a on a.wizard_id = x.wizard_id
      where y.effect in ('tea', 'mess')
        and (sqrt(power(a.x - t.x, 2) + power(a.y - t.y, 2)) <= wb.reach(x.wizard_id)
             or (y.effect = 'tea' and y.amount >= 1 and exists (select 1 from wb.siege_seen z where z.bigbad_id = bid and z.wizard_id = t.wizard_id)));
    -- everyone who was around gets something, however it went; bigger towers get more, and lose more
    d_mana := ((e->>'bb_mana_base')::float + (e->>'bb_mana_per_floor')::float * nf) * (e->'bb_mana_mult'->>oc)::float
      + case when oc = 'rout' then coalesce((select mana from wb.bigbad_pledges x where x.bigbad_id = bid and x.wizard_id = t.wizard_id), 0) * (e->>'pledge_refund')::float else 0 end
      + case when feast then (e#>>'{feast,mana}')::float else 0 end;
    d_odd := (e->'bb_odd'->>oc)::float + case when oc = 'shenanigans' then 0 else wb.veteran(nf) end + case when feast then (e#>>'{feast,odd}')::float else 0 end;
    -- the bonus crowds seen off while this wizard was there
    select coalesce(sum((x->>'bonus')::int), 0) into nbonus from jsonb_array_elements(b.waves) x
      where exists (select 1 from wb.siege_seen z where z.bigbad_id = bid and z.wizard_id = t.wizard_id and z.wave = (x->>'wave')::int);
    d_mana := d_mana + nbonus * ((e#>>'{bonus,mana}')::float + (e#>>'{bonus,mana_per_floor}')::float * nf);
    d_odd := d_odd + floor(nbonus / (e#>>'{bonus,odd_every}')::float);
    d_lore := case when oc = 'rout' then (e->>'bb_rout_lore_per_floor')::float * nf else 0 end;
    -- a Standoff leaves every tower one Untidy floor; Shenanigans spread two levels of mess (more in big towers)
    messes := null; hours := null; nmess := 0;
    if not all_tidy then
      nmess := greatest(0, case oc when 'standoff' then 1
                                   when 'shenanigans' then least((e->>'bb_mess_max')::int, (e->>'bb_messes')::int + wb.veteran(nf)) else 0 end - cut);
    end if;
    -- spread over different floors first, then round again
    select array_agg(idx order by random()) into ups from wb.floors where wizard_id = t.wizard_id and idx > 0;
    if ups is not null then
      for i in 1..nmess loop
        fl := ups[1 + (i - 1) % array_length(ups, 1)];
        perform wb.add_mess(t.wizard_id, fl, 1, v.mark, b.arrives_at);
        if not (fl = any(coalesce(messes, '{}'))) then messes := coalesce(messes, '{}') || fl; end if;
      end loop;
    end if;
    if messes is not null then hours := wb.mess_hours(t.wizard_id); end if;
    update wb.towers set mana = mana + d_mana, odd = odd + d_odd, lore = lore + d_lore,
      feast_until = case when oc = 'rout' then greatest(coalesce(feast_until, now()), now()) + make_interval(hours => (e->>'bb_feast_hours')::int) else feast_until end,
      tea = least(1, greatest(0, case when oc = 'shenanigans' then tea - (e->>'tea_spilled')::float * (1 - least(0.8, wb.def_sum(t.wizard_id, 'tea_save'))) else tea end
                  + tea_back + case when feast then (e#>>'{feast,tea}')::float else 0 end)),
      -- a real Big Bad leaves everyone who was around a little better at what it tested
      deeds = case when b.drill_by is null and bk.stat in ('might', 'wisdom', 'mending', 'mischief')
                   then deeds || jsonb_build_object(bk.stat, round((coalesce((deeds->>bk.stat)::numeric, 0) + (e->>'bb_stat_gain')::numeric), 1))
                   else deeds end
    where wizard_id = t.wizard_id;
    p := p + coalesce((select ward from wb.bigbad_pledges x where x.bigbad_id = bid and x.wizard_id = t.wizard_id), 0)
      + coalesce((select sum(x.power) from wb.siege_casts x where x.bigbad_id = bid and x.wizard_id = t.wizard_id), 0);
    if p > best then best := p; hero_id := t.wizard_id; hero_name := w.name; end if;   -- whoever did the most, spells and pledges counted
    insert into wb.bigbad_raids (bigbad_id, wizard_id, power, active, mana, odd, lore, mess_floors, mess_levels, mess_hours, bonus) values (bid, t.wizard_id, p, true, d_mana, d_odd, d_lore, messes, nmess, hours, nbonus);
  end loop;
  -- a drill teaches it nothing; after a loss it comes back smaller, and never bigger than the towers it meets
  if not b.drill then
    update wb.config set value = to_jsonb(least(1, greatest(0.3, (value #>> '{}')::float * (e->'threat_after'->>oc)::float))) where key = 'bb_threat';
  end if;
  insert into wb.chronicle (at, text, kind) values (b.arrives_at,
    wb.fill(wb.log_line(case oc when 'rout' then format(v.rout, coalesce(hero_name, 'Nobody in particular')) when 'standoff' then v.standoff else v.mess end), '{}'), 'bigbad');
  update wb.bigbads set size = b_size, power = b_power, outcome = oc, hero = hero_id, resolved_at = now(),
    rounds = jsonb_build_object('ward', round(b.ward::numeric), 'stat', bk.stat, 'odds', round(b_ratio::numeric, 2), 'luck', round(b_luck::numeric, 3),
      'waves', b.waves, 'heralds', hw, 'bars', nwaves - hw, 'lost', lost, 'rewrite', b.rewrite and lost = 1,
      'spells', (select count(*) from wb.siege_casts x where x.bigbad_id = bid),
      'live', (select count(distinct z.wizard_id) from wb.siege_seen z where z.bigbad_id = bid),
      'tidied', all_tidy, 'feast', feast)
  where id = bid returning * into b;
  -- the siege's own bookkeeping isn't needed once the chronicle has it
  delete from wb.siege_seen where bigbad_id = bid;
  return b;
end $function$;

CREATE OR REPLACE FUNCTION wb.bigbad_view(viewer uuid)
 RETURNS json
 LANGUAGE sql
 STABLE
AS $function$
  select (jsonb_build_object('id', b.id, 'variant', b.variant, 'kind', v.kind, 'name', v.name, 'giant', v.giant, 'traits', b.traits, 'band', v.band, 'hint', k.hint, 'arrives_at', b.arrives_at,
    'ward', b.ward, 'size', round((o->>'size')::numeric), 'power', round((o->>'power')::numeric), 'ratio', o->'ratio',
    'yours', round(wb.bigbad_power(viewer, v.kind)::numeric),
    'pledged', coalesce((select p.mana from wb.bigbad_pledges p where p.bigbad_id = b.id and p.wizard_id = viewer), 0),
    -- this wizard's share of the Ward, until the siege begins, and who has pledged so far
    'share', case when wv < 1 and exists (select 1 from wb.towers t where t.wizard_id = viewer) then (wb.pledge_share(b, viewer)->>'mana')::float end,
    'pledgers', (select coalesce(jsonb_agg(z.name order by z.name), '[]') from wb.bigbad_pledges p join wb.wizards z on z.id = p.wizard_id where p.bigbad_id = b.id and p.ward > 0),
    'fears', case when wis >= (wb.cfg('econ')->>'fears_wisdom')::float then k.stat end,
    'omen', case when wis < (wb.cfg('econ')->>'omen_wisdom')::float then null
                 when coalesce(b.luck, 1) > 1.03 then 'bigger' when coalesce(b.luck, 1) < 0.97 then 'smaller' else 'as foretold' end)
  || jsonb_build_object(
    'wave', wv, 'waves_total', (wb.cfg('econ')->>'siege_waves')::int,
    'wave_ends', b.arrives_at + make_interval(secs => wb.wave_start(greatest(1, wv) + 1)),
    'ends_at', b.arrives_at + make_interval(secs => wb.wave_start((wb.cfg('econ')->>'siege_waves')::int + 1)),
    -- the wise see every mood in the forecast; everyone sees one wave ahead, and a Star Chart two
    'moods', (select jsonb_agg(case when wis >= (wb.cfg('econ')->>'fears_wisdom')::float or g <= greatest(1, wv) + 1
        or (g <= wv + 2 and exists (select 1 from wb.siege_casts x where x.bigbad_id = b.id and x.wizard_id = viewer and coalesce(x.as_spell, x.spell) = 'star_chart'))
        then jsonb_build_object('key', md.key, 'stat', md.stat, 'says', md.says) end order by g)
      from generate_series(1, (wb.cfg('econ')->>'siege_waves')::int) g left join wb.moods md on md.key = b.moods[g]),
    'herald_waves', (wb.cfg('econ')->>'herald_waves')::int,
    'boss_at', b.arrives_at + make_interval(secs => wb.wave_start((wb.cfg('econ')->>'herald_waves')::int + 1)),
    'heralds', (select jsonb_agg(jsonb_build_object('key', f.key, 'name', f.name, 'solo', f.solo, 'says', k.herald_says[h.i]) order by h.i)
      from unnest(k.heralds) with ordinality h(key, i) join wb.foes f on f.key = h.key),
    'arrival', format(k.arrival, v.name),
    'waves', b.waves,
    'health', case when spd is not null then wb.siege_health(b, o) end,
    'online', (select coalesce(jsonb_agg(w.name order by w.name), '[]') from wb.siege_seen z join wb.wizards w on w.id = z.wizard_id where z.bigbad_id = b.id and z.wave = wv),
    'cast', (select x.spell from wb.siege_casts x where x.bigbad_id = b.id and x.wave = wv and x.wizard_id = viewer and x.slot >= 2 order by x.slot desc limit 1),
    'casts', (select count(*) from wb.siege_casts x where x.bigbad_id = b.id and x.wizard_id = viewer and x.slot >= 2),
    -- while a wave is on: how fast this wizard's spells come back, each spell's wait, and when the ones just cast are ready
    'speed', round(spd::numeric, 2),
    -- the gear moves this tower's Arsenal can make right now
    'moves', case when spd is not null then (select coalesce(jsonb_agg(jsonb_build_object('key', k.key, 'name', k.name, 'stat', k.stat, 'does', k.does, 'gear', k.gear,
        'n', floor(coalesce((t.gear->>k.gear)::float, 0))) order by k.ord), '[]')
      from wb.spell_kinds k join wb.towers t on t.wizard_id = viewer where k.gear is not null and coalesce((t.gear->>k.gear)::float, 0) >= 1) end,
    'recharge', case when spd is not null then (select jsonb_object_agg(k.key, round(wb.recharge_at(k.recharge, spd)::numeric, 1)) from wb.spell_kinds k) end,
    'ready', case when spd is not null then
      (select coalesce(jsonb_object_agg(q.spell, q.ready_at), '{}') from (select x.spell, max(x.cast_at) + make_interval(secs => wb.recharge_at(k.recharge, spd)) as ready_at
         from wb.siege_casts x join wb.spell_kinds k on k.key = x.spell where x.bigbad_id = b.id and x.wizard_id = viewer and x.slot >= 2 group by x.spell, k.key) q
       where q.ready_at > now()) end,
    'plan_now', (select p.spells[wv] from wb.plans p where p.wizard_id = viewer)))::json
  from wb.bigbads b cross join lateral wb.bb_words(b) v join wb.bigbad_kinds k on k.key = v.kind,
       lateral (select coalesce(case when b.base_size is not null then jsonb_build_object('size', b.base_size, 'power', b.base_power, 'ratio', b.base_power / greatest(1, b.base_size)) end,
                                coalesce(wb.cached_odds('bigbad', b.id), wb.bigbad_odds(b, now()))) as o offset 0) oo,
       lateral (select coalesce((wb.tower_stats(viewer)->>'wisdom')::float, 0) as wis offset 0) ww,
       lateral (select wb.siege_wave(b) as wv offset 0) vv,
       lateral (select case when wv between 1 and (wb.cfg('econ')->>'siege_waves')::int then wb.recharge_speed(viewer) end as spd offset 0) ss   -- offset 0: work each out once, not once per spell
  where b.outcome is null and (b.drill_by is null or b.drill_by = viewer) order by b.arrives_at limit 1
$function$;

-- pledges already made against the one on its way: keep each wizard's share, and give the rest of the Mana back
do $$
declare b wb.bigbads; p record; sh jsonb; kept double precision; mana_kept double precision; total double precision;
begin
  for b in select * from wb.bigbads where outcome is null and arrives_at > now() for update loop
    total := 0;
    for p in select * from wb.bigbad_pledges where bigbad_id = b.id loop
      sh := wb.pledge_share(b, p.wizard_id);
      if sh->>'cap' is null then continue; end if;
      kept := least(p.mana * (sh->>'rate')::float, (sh->>'cap')::float);
      mana_kept := least(p.mana, ceil(kept / (sh->>'rate')::float));
      update wb.towers set mana = mana + p.mana - mana_kept where wizard_id = p.wizard_id;
      update wb.bigbad_pledges set mana = mana_kept, ward = kept where bigbad_id = b.id and wizard_id = p.wizard_id;
      total := total + kept;
    end loop;
    update wb.bigbads set ward = total where id = b.id;
  end loop;
end $$;
