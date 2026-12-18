-- Follow-up to the Dec 18 code review, batch 2: a battle clock, cached odds, and two leftovers.

-- ---------------------------------------------------------------- the battle clock
-- Attacks and Big Bad waves used to resolve only inside whichever player request came next, so a
-- 5 AM Big Bad settled every tower inside one person's page load. A cron job now ticks every minute.
-- While it is running, player requests leave the ticking to it.
insert into wb.config (key, value) values ('clock_at', 'null') on conflict (key) do nothing;
update wb.config set value = value || '{"odds_ttl_s": 90}'::jsonb where key = 'econ';

create function wb.clock_alive() returns boolean language sql stable as $$
  select coalesce((wb.cfg('clock_at') #>> '{}')::timestamptz > now() - interval '2 minutes', false)
$$;

-- odds for what is coming, worked out once a minute by the clock instead of on every poll
create table wb.odds_cache (
  kind text not null check (kind in ('attack', 'bigbad')),
  id bigint not null,
  odds jsonb not null,
  at timestamptz not null default now(),
  primary key (kind, id)
);
alter table wb.odds_cache enable row level security;
revoke all on wb.odds_cache from public, anon, authenticated;

create function wb.cached_odds(k text, i bigint) returns jsonb language sql stable as $$
  select c.odds from wb.odds_cache c where c.kind = k and c.id = i
    and c.at > now() - make_interval(secs => coalesce((wb.cfg('econ')->>'odds_ttl_s')::float, 0))
$$;

create function wb.refresh_odds() returns void language plpgsql as $$
declare v wb.invasions; b wb.bigbads;
begin
  delete from wb.odds_cache;
  for v in select * from wb.invasions where outcome is null and targets is not null loop
    insert into wb.odds_cache (kind, id, odds) values ('attack', v.id, wb.attack_odds(v));
  end loop;
  for b in select * from wb.bigbads where outcome is null and base_size is null loop
    insert into wb.odds_cache (kind, id, odds) values ('bigbad', b.id, wb.bigbad_odds(b, now()));
  end loop;
end $$;

-- help and pledges change the Ward at once, so they clear that row and the next look works it out fresh
create function wb.odds_stale() returns trigger language plpgsql as $$
begin
  delete from wb.odds_cache where kind = tg_argv[0] and id = new.id;
  return new;
end $$;
create trigger invasion_ward after update of ward on wb.invasions for each row when (old.ward is distinct from new.ward) execute function wb.odds_stale('attack');
create trigger bigbad_ward after update of ward on wb.bigbads for each row when (old.ward is distinct from new.ward) execute function wb.odds_stale('bigbad');

drop function wb.invasion_tick();
create function wb.invasion_tick(force boolean default false)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare v wb.invasions; b wb.bigbads; slots int; pending int; e jsonb := wb.cfg('econ'); i int; nwaves int := (wb.cfg('econ')->>'siege_waves')::int;
begin
  if not wb.towers_open() then return; end if;
  if not force and wb.clock_alive() then return; end if;   -- the clock has it
  -- one tick at a time; if another request is already ticking, this one doesn't wait for it
  if not pg_try_advisory_xact_lock(4242) then return; end if;
  -- a band whose towers have all gone (a wizard started over) wanders off, and the help sent to meet it goes home
  update wb.towers t set mana = t.mana + p.mana, blades = t.blades + p.blades
    from wb.pledges p join wb.invasions i on i.id = p.invasion_id
    where p.wizard_id = t.wizard_id and i.outcome is null and i.targets is not null
      and not exists (select 1 from wb.towers x where x.wizard_id = any(i.targets));
  delete from wb.invasions i where i.outcome is null and i.targets is not null
    and not exists (select 1 from wb.towers t where t.wizard_id = any(i.targets));
  for v in select * from wb.invasions where outcome is null and arrives_at <= now() order by arrives_at loop
    perform wb.resolve_invasion(v.id);
  end loop;
  for b in select * from wb.bigbads where outcome is null and arrives_at <= now() order by arrives_at loop
    -- a wave is over once its 3 minutes are up
    for i in b.done + 1 .. least(nwaves, wb.siege_wave(b) - 1) loop perform wb.resolve_wave(b.id, i); end loop;
    if wb.siege_wave(b) > nwaves then perform wb.resolve_bigbad(b.id); end if;
  end loop;
  -- one band for every five wizards who have been around
  slots := ceil((select count(*) from wb.active_towers(now())) / (e->>'wizards_per_band')::float)::int;
  select count(*) into pending from wb.invasions where outcome is null;
  while pending < slots loop
    exit when wb.schedule_attack() is null;
    pending := pending + 1;
  end loop;
  if not exists (select 1 from wb.bigbads where outcome is null) then perform wb.schedule_bigbad(); end if;
  perform wb.chat_sweep();
end $function$;
revoke all on function wb.invasion_tick(boolean) from public, anon, authenticated;

create function wb.clock_tick() returns void language plpgsql as $$
begin
  update wb.config set value = to_jsonb(now()) where key = 'clock_at';
  perform wb.invasion_tick(true);
  perform wb.refresh_odds();
end $$;
revoke all on function wb.clock_alive(), wb.cached_odds(text, bigint), wb.refresh_odds(), wb.odds_stale(), wb.clock_tick() from public, anon, authenticated;

do $$
begin
  if not exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    raise notice 'pg_cron is not available here (a local test database); skipping the battle clock';
    return;
  end if;
  create extension if not exists pg_cron with schema pg_catalog;
  perform cron.unschedule(jobid) from cron.job where jobname = 'battle-clock';
  perform cron.schedule('battle-clock', '* * * * *', 'select wb.clock_tick()');
end $$;

-- the views read the clock's odds while they are fresh, and work them out as before otherwise
create or replace function wb.attacks_view(viewer uuid) returns json language sql stable as $$
  select coalesce(json_agg(x order by x->>'arrives_at'), '[]') from (
    select json_build_object('id', v.id, 'foe', v.foe, 'name', f.name, 'arrives_at', v.arrives_at, 'x', v.x, 'y', v.y,
      'targets', (select json_agg(json_build_object('id', z.id, 'name', z.name, 'x', t.x, 'y', t.y)) from unnest(v.targets) u join wb.wizards z on z.id = u join wb.towers t on t.wizard_id = u),
      'you', viewer = any(v.targets),
      'size', round((o->>'size')::numeric), 'scared', round((o->>'scared')::numeric), 'power', round((o->>'power')::numeric), 'ratio', o->'ratio',
      'ward', v.ward,
      'helped', (select json_build_object('mana', p.mana, 'blades', p.blades) from wb.pledges p where p.invasion_id = v.id and p.wizard_id = viewer)) as x
    from wb.invasions v join wb.foes f on f.key = v.foe, lateral (select coalesce(wb.cached_odds('attack', v.id), wb.attack_odds(v)) as o) oo
    where v.outcome is null and v.targets is not null and wb.sees_attack(viewer, v)) s
$$;
create or replace function wb.bigbad_view(viewer uuid)
 RETURNS json
 LANGUAGE sql
 STABLE
AS $function$
  select (jsonb_build_object('id', b.id, 'variant', b.variant, 'kind', v.kind, 'name', v.name, 'hint', k.hint, 'arrives_at', b.arrives_at,
    'ward', b.ward, 'size', round((o->>'size')::numeric), 'power', round((o->>'power')::numeric), 'ratio', o->'ratio',
    'yours', round(wb.bigbad_power(viewer, v.kind)::numeric),
    'pledged', coalesce((select p.mana from wb.bigbad_pledges p where p.bigbad_id = b.id and p.wizard_id = viewer), 0),
    'fears', case when wis >= (wb.cfg('econ')->>'fears_wisdom')::float then k.stat end,
    'omen', case when wis < (wb.cfg('econ')->>'omen_wisdom')::float then null
                 when coalesce(b.luck, 1) > 1.03 then 'bigger' when coalesce(b.luck, 1) < 0.97 then 'smaller' else 'as foretold' end)
  || jsonb_build_object(
    'wave', wv, 'waves_total', (wb.cfg('econ')->>'siege_waves')::int,
    'wave_ends', b.arrives_at + make_interval(secs => 60 * (wb.cfg('econ')->>'wave_minutes')::float * greatest(1, wv)),
    'ends_at', b.arrives_at + make_interval(secs => 60 * (wb.cfg('econ')->>'wave_minutes')::float * (wb.cfg('econ')->>'siege_waves')::int),
    -- the wise see every mood in the forecast; everyone sees one wave ahead, and a Star Chart two
    'moods', (select jsonb_agg(case when wis >= (wb.cfg('econ')->>'fears_wisdom')::float or g <= greatest(1, wv) + 1
        or (g <= wv + 2 and exists (select 1 from wb.siege_casts x where x.bigbad_id = b.id and x.wizard_id = viewer and coalesce(x.as_spell, x.spell) = 'star_chart'))
        then jsonb_build_object('key', md.key, 'stat', md.stat, 'says', md.says) end order by g)
      from generate_series(1, (wb.cfg('econ')->>'siege_waves')::int) g left join wb.moods md on md.key = b.moods[g]),
    'waves', b.waves,
    'online', (select coalesce(jsonb_agg(w.name order by w.name), '[]') from wb.siege_seen z join wb.wizards w on w.id = z.wizard_id where z.bigbad_id = b.id and z.wave = wv),
    'cast', (select x.spell from wb.siege_casts x where x.bigbad_id = b.id and x.wave = wv and x.wizard_id = viewer and x.slot = 2),
    'plan_now', (select p.spells[wv] from wb.plans p where p.wizard_id = viewer)))::json
  from wb.bigbads b join wb.bigbad_variants v on v.key = b.variant join wb.bigbad_kinds k on k.key = v.kind,
       lateral (select coalesce(case when b.base_size is not null then jsonb_build_object('size', b.base_size, 'power', b.base_power, 'ratio', b.base_power / greatest(1, b.base_size)) end,
                                coalesce(wb.cached_odds('bigbad', b.id), wb.bigbad_odds(b, now()))) as o) oo,
       lateral (select coalesce((wb.tower_stats(viewer)->>'wisdom')::float, 0) as wis) ww,
       lateral (select wb.siege_wave(b) as wv) vv
  where b.outcome is null and (b.drill_by is null or b.drill_by = viewer) order by b.arrives_at limit 1
$function$;
-- the daily simulation's hashes can't overflow abs() either (the rest were done in batch 1)
create or replace function wb.sim_tower(wid uuid)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare today date := (now() at time zone 'America/Los_Angeles')::date; d date; r jsonb := wb.life_odds(wid); kinds text[];
        bath boolean; s text; hap text; who bigint; mate bigint; k text; fl text; n int;
        tx int; ty int; vis record; crew int; ff text; fn int; wname text; ev wb.life_events;
begin
  if not exists (select 1 from wb.apprentices where wizard_id = wid) then return; end if;
  perform pg_advisory_xact_lock(hashtext('sim:' || wid::text));
  d := greatest(today - 13, (select min((joined_at at time zone 'America/Los_Angeles')::date) from wb.apprentices where wizard_id = wid),
                coalesce((select max(day) + 1 from wb.tower_days where wizard_id = wid), '-infinity'::date));
  select array_agg(kind) into kinds from wb.floors where wizard_id = wid;
  kinds := coalesce(kinds, '{}'); bath := 'bathhouse' = any(kinds) or wb.tea_mood((select tw.tea from wb.towers tw where tw.wizard_id = wid)) = 'calm';
  select t.x, t.y into tx, ty from wb.towers t where t.wizard_id = wid;
  select w.name into wname from wb.wizards w where w.id = wid;
  while d <= today loop
    s := wid::text || ':' || d::text;
    if to_regclass('pg_temp.sim_crew') is null then create temp table sim_crew (aid bigint primary key, kind text) on commit drop; end if;
    delete from sim_crew;
    insert into sim_crew select * from wb.crew(wid, d);
    select count(*) into crew from sim_crew;

    -- something happens to the whole tower
    hap := null;
    if wb.pick(s || 'hap', 100) < (r->>'happening')::int then
      select e.key into hap from wb.life_events e where e.grp = 'happening' and (e.floor is null or e.floor = any(kinds))
        and not exists (select 1 from wb.tower_days t where t.wizard_id = wid and t.happening = e.key and t.day > d - 45)
        order by wb.ahash((s || e.key)) limit 1;
    end if;

    -- yesterday's colds, crazes and squabbles carry on
    insert into wb.life_marks (apprentice_id, day, kind, key, step, len, other)
      select m.apprentice_id, d, m.kind, m.key, m.step + 1, m.len, m.other from wb.life_marks m join sim_crew c on c.aid = m.apprentice_id
      where m.day = d - 1 and m.step < m.len
      on conflict do nothing;

    -- catching it from floor-mates, friends and sweethearts who were sick yesterday
    insert into wb.life_marks (apprentice_id, day, kind, key, step, len, other)
      select distinct on (c.aid) c.aid, d, 'sick', m.key, 1,
             greatest(1, (e.extra#>>'{days,0}')::int + wb.pick(c.aid || s || 'len', (e.extra#>>'{days,1}')::int - (e.extra#>>'{days,0}')::int + 1) - case when bath then 1 else 0 end),
             m.apprentice_id
      from sim_crew c join sim_crew c2 on c2.aid <> c.aid
        join wb.life_marks m on m.apprentice_id = c2.aid and m.day = d - 1 and m.kind = 'sick'
        join wb.life_events e on e.key = m.key
      where (c2.kind = c.kind or wb.bonded(c.aid, c2.aid))
        and not exists (select 1 from wb.life_marks x where x.apprentice_id = c.aid and x.day = d and x.kind = 'sick')
        and not exists (select 1 from wb.life_marks x where x.apprentice_id = c.aid and x.kind = 'sick' and x.key = m.key and x.day > d - 12)
        and wb.pick(c.aid || s || m.key || 'catch', 100) < (e.extra->>'catch')::int * (r->>'catch')::int / 100
      order by c.aid, wb.ahash((s || c2.aid))
      on conflict do nothing;

    -- now and then someone comes down with something out of nowhere
    if wb.pick(s || 'germ', 100) < (r->>'sick')::int then
      select c.aid into who from sim_crew c where not exists (select 1 from wb.life_marks x where x.apprentice_id = c.aid and x.day = d and x.kind = 'sick')
        order by wb.ahash((s || 'germ' || c.aid)) limit 1;
      select e.key, greatest(1, (e.extra#>>'{days,0}')::int + wb.pick(s || 'glen', (e.extra#>>'{days,1}')::int - (e.extra#>>'{days,0}')::int + 1) - case when bath then 1 else 0 end)
        into k, n from wb.life_events e where e.grp = 'ailment'
        and not exists (select 1 from wb.life_marks x where x.apprentice_id = who and x.kind = 'sick' and x.key = e.key and x.day > d - 12)
        order by wb.ahash((s || 'which' || e.key)) limit 1;
      if who is not null and k is not null then
        insert into wb.life_marks (apprentice_id, day, kind, key, step, len) values (who, d, 'sick', k, 1, n) on conflict do nothing;
      end if;
    end if;

    -- now and then a cold or a craze hops over from another tower: one that helped or was
    -- helped lately, else the nearest
    if wb.pick(s || 'visit', 100) < (r->>'visit')::int then
      select m.apprentice_id, m.kind, m.key, m.len into vis from wb.life_marks m join wb.apprentices x on x.id = m.apprentice_id
        join wb.towers ot on ot.wizard_id = x.wizard_id
        where m.day = d - 1 and m.kind in ('sick', 'fad') and x.wizard_id <> wid and (m.kind = 'sick' or m.step < m.len)
        order by exists (select 1 from wb.pledges p join wb.invasions v on v.id = p.invasion_id where v.arrives_at > now() - interval '3 days'
                         and ((p.wizard_id = x.wizard_id and wid = any(v.targets)) or (p.wizard_id = wid and x.wizard_id = any(v.targets)))) desc,
                 (ot.x - tx) ^ 2 + (ot.y - ty) ^ 2, wb.ahash((s || m.apprentice_id))
        limit 1;
      if vis.apprentice_id is not null then
        select c.aid into who from sim_crew c
          where not exists (select 1 from wb.life_marks x where x.apprentice_id = c.aid and x.day = d and x.kind = vis.kind)
            and not exists (select 1 from wb.life_marks x where x.apprentice_id = c.aid and x.kind = vis.kind and x.key = vis.key and (vis.kind = 'fad' or x.day > d - 12))
          order by wb.ahash((s || 'vw' || c.aid)) limit 1;
        if who is not null then
          insert into wb.life_marks (apprentice_id, day, kind, key, step, len, other)
            values (who, d, vis.kind, vis.key, 1, case when vis.kind = 'fad' then 3 + wb.pick(s || 'vlen', 5) else vis.len end, vis.apprentice_id)
            on conflict do nothing;
        end if;
      end if;
    end if;

    -- crazes spread from yesterday's fans to their friends (likely) and floor-mates (less so); nobody takes one up twice
    insert into wb.life_marks (apprentice_id, day, kind, key, step, len, other)
      select distinct on (c.aid) c.aid, d, 'fad', m.key, 1, 3 + wb.pick(c.aid || s || 'flen', 5), m.apprentice_id
      from sim_crew c join sim_crew c2 on c2.aid <> c.aid
        join wb.life_marks m on m.apprentice_id = c2.aid and m.day = d - 1 and m.kind = 'fad' and m.step < m.len
      where not exists (select 1 from wb.life_marks x where x.apprentice_id = c.aid and x.day = d and x.kind = 'fad')
        and not exists (select 1 from wb.life_marks x where x.apprentice_id = c.aid and x.kind = 'fad' and x.key = m.key)
        and ((wb.bonded(c.aid, c2.aid) and wb.pick(c.aid || s || m.key || 'f', 100) < (r->>'fad_friend')::int)
          or (c2.kind = c.kind and wb.pick(c.aid || s || m.key || 'w', 100) < (r->>'fad_floor')::int))
      order by c.aid, wb.ahash((s || c2.aid))
      on conflict do nothing;

    -- a new craze, now and then, if there aren't two going already
    if wb.pick(s || 'fad', 100) < (r->>'fad')::int
       and (select count(distinct m.key) from wb.life_marks m join sim_crew c on c.aid = m.apprentice_id where m.day = d and m.kind = 'fad') < 2 then
      select e.key, e.floor into k, fl from wb.life_events e where e.grp = 'fad' and (e.floor is null or e.floor = any(kinds))
        and not exists (select 1 from wb.life_marks m join wb.apprentices a on a.id = m.apprentice_id where a.wizard_id = wid and m.kind = 'fad' and m.key = e.key and m.day > d - 20)
        order by wb.ahash((s || 'fk' || e.key)) limit 1;
      select c.aid into who from sim_crew c where (fl is null or c.kind = fl)
        and not exists (select 1 from wb.life_marks x where x.apprentice_id = c.aid and x.day = d and x.kind = 'fad')
        and not exists (select 1 from wb.life_marks x where x.apprentice_id = c.aid and x.kind = 'fad' and x.key = k)
        order by wb.ahash((s || 'fw' || c.aid)) limit 1;
      if k is not null and who is not null then
        insert into wb.life_marks (apprentice_id, day, kind, key, step, len) values (who, d, 'fad', k, 1, 3 + wb.pick(s || 'flen', 5)) on conflict do nothing;
      end if;
    end if;

    -- two apprentices fall out, usually floor-mates; never the same pair twice in 20 days
    if wb.pick(s || 'feud', 100) < (r->>'feud')::int then
      who := null; mate := null;
      select c.aid, c.kind into who, fl from sim_crew c where not exists (select 1 from wb.life_marks x where x.apprentice_id = c.aid and x.day = d and x.kind = 'feud')
        order by wb.ahash((s || 'f1' || c.aid)) limit 1;
      select c.aid into mate from sim_crew c where c.aid <> who
        and not exists (select 1 from wb.life_marks x where x.apprentice_id = c.aid and x.day = d and x.kind = 'feud')
        and not exists (select 1 from wb.bonds b where b.kind = 'sweetheart' and b.a = least(who, c.aid) and b.b = greatest(who, c.aid))
        and not exists (select 1 from wb.life_marks x where x.apprentice_id = c.aid and x.kind = 'feud' and x.other = who and x.day > d - 20)
        order by (c.kind <> fl), wb.ahash((s || 'f2' || c.aid)) limit 1;
      select e.key into k from wb.life_events e where e.grp = 'feud' and (e.floor is null or e.floor = fl)
        order by exists (select 1 from wb.life_marks m join sim_crew c on c.aid = m.apprentice_id where m.kind = 'feud' and m.key = e.key and m.day > d - 20),
                 (e.floor is null) = (wb.pick(s || 'fcf', 2) = 0), wb.ahash((s || 'fc' || e.key)) limit 1;
      if who is not null and mate is not null then
        n := 2 + wb.pick(s || 'fl', 3);
        insert into wb.life_marks (apprentice_id, day, kind, key, step, len, other) values (who, d, 'feud', k, 1, n, mate), (mate, d, 'feud', k, 1, n, who)
          on conflict do nothing;
      end if;
    end if;
    -- a few squabbles never quite end, and become rivalries (only a few in a tower at once)
    for who, mate in select m.apprentice_id, m.other from wb.life_marks m join sim_crew c on c.aid = m.apprentice_id
                     where m.day = d and m.kind = 'feud' and m.step = m.len and m.len > 1 and m.apprentice_id < m.other
                       and wb.pick(s || m.apprentice_id || 'rival', 100) < (r->>'rival')::int loop
      if (select count(*) from wb.bonds b join sim_crew c on c.aid = b.a where b.kind = 'rival') < greatest(1, crew / 8) then
        insert into wb.bonds (a, b, kind, since) values (who, mate, 'rival', d) on conflict do nothing;
      end if;
    end loop;
    -- rivals have another round every week or so, both telling it; after three weeks they may call a truce
    for who, mate, n in select b.a, b.b, d - b.since from wb.bonds b join sim_crew c on c.aid = b.a join sim_crew c2 on c2.aid = b.b
                     where b.kind = 'rival' and b.since < d
                       and not exists (select 1 from wb.life_marks x where x.apprentice_id = b.a and x.kind = 'rival' and x.day > d - 4)
                       and wb.pick(b.a || ':' || b.b || s || 'rep', 100) < (r->>'rival_ep')::int loop
      if n >= 21 and wb.pick(who || ':' || mate || s || 'truce', 100) < (r->>'truce')::int * 4 then
        k := 'r_truce';
        update wb.bonds set kind = 'friend', since = d where a = who and b = mate;
      else
        select e.key into k from wb.life_events e where e.grp = 'rivalry' and e.key <> 'r_truce'
          order by (select max(x.day) from wb.life_marks x where x.apprentice_id = who and x.other = mate and x.kind = 'rival' and x.key = e.key) nulls first,
                   wb.ahash((s || who || e.key)) limit 1;
      end if;
      if wb.pick(s || who || 'first', 2) = 0 then select mate, who into who, mate; end if;
      insert into wb.life_marks (apprentice_id, day, kind, key, step, len, other, role) values (who, d, 'rival', k, 1, 1, mate, 'a'), (mate, d, 'rival', k, 1, 1, who, 'b')
        on conflict do nothing;
    end loop;
    -- a squabble that ends today sometimes ends in friendship
    insert into wb.bonds (a, b, kind, since)
      select m.apprentice_id, m.other, 'friend', d from wb.life_marks m join sim_crew c on c.aid = m.apprentice_id
      where m.day = d and m.kind = 'feud' and m.step = m.len and m.len > 1 and m.apprentice_id < m.other
        and wb.pick(s || m.apprentice_id || 'mates', 100) < (r->>'feud_friends')::int
      on conflict do nothing;

    -- new friends, usually floor-mates (both of them write about it)
    insert into wb.bonds (a, b, kind, since)
      select distinct on (least(c.aid, p.aid), greatest(c.aid, p.aid)) least(c.aid, p.aid), greatest(c.aid, p.aid), 'friend', d
      from sim_crew c cross join lateral (
        select c2.aid from sim_crew c2 where c2.aid <> c.aid and not wb.bonded(c.aid, c2.aid)
        order by (c2.kind <> c.kind), wb.ahash((s || c.aid || 'nf' || c2.aid)) limit 1) p
      where wb.pick(c.aid || s || 'friend', 100) < (r->>'friend')::int
        and (select count(*) from wb.bonds b where c.aid in (b.a, b.b)) < 6
      on conflict do nothing;
    -- and now and then two friends fall in love; one sweetheart each
    for who, mate in select b.a, b.b from wb.bonds b join sim_crew c on c.aid = b.a join sim_crew c2 on c2.aid = b.b
                     where b.kind = 'friend' and b.since < d and wb.pick(b.a || ':' || b.b || s || 'love', 1000) < (r->>'love')::int loop
      if not exists (select 1 from wb.bonds z where z.kind = 'sweetheart' and (who in (z.a, z.b) or mate in (z.a, z.b))) then
        update wb.bonds set kind = 'sweetheart', since = d where a = who and b = mate;
      end if;
    end loop;

    -- a craze a quarter of the tower is caught up in leads somewhere: the whole tower writes about it and
    -- the world Chronicle hears of it (once per craze per tower in 20 days)
    ff := null; fn := null;
    select m.key into ff from wb.life_marks m join sim_crew c on c.aid = m.apprentice_id
      where m.day = d and m.kind = 'fad'
        and not exists (select 1 from wb.tower_days t where t.wizard_id = wid and t.fallout = m.key and t.day > d - 20)
      group by m.key having count(*) >= greatest(3, ceil(crew * (r->>'fallout')::int / 100.0))
      order by count(*) desc, m.key limit 1;
    if ff is not null then
      select * into ev from wb.life_events where key = ff;
      select g.i into fn from generate_series(0, jsonb_array_length(ev.extra->'fallout') - 1) g(i)
        order by exists (select 1 from wb.tower_days t where t.wizard_id = wid and t.fallout = ff and t.fallout_n = g.i), wb.ahash((s || 'fo' || g.i)) limit 1;
      insert into wb.chronicle (at, text, kind, wizard_id)
        values (least(now(), (d + time '12:00') at time zone 'America/Los_Angeles'), wb.fill(ev.extra->'fallout'->fn->>'c', jsonb_build_object('wizard', wname)), 'craze', wid);
    end if;

    insert into wb.tower_days (wizard_id, day, happening, fallout, fallout_n) values (wid, d, hap, ff, fn) on conflict do nothing;
    d := d + 1;
  end loop;
end $function$;
-- the apprentice card brings the last two weeks of diary, not every page ever written
create or replace function public.wb_apprentice(spell text, id bigint)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); a wb.apprentices; f wb.floors; today date := (now() at time zone 'America/Los_Angeles')::date;
begin
  if w.id is null then return wb.denied(); end if;
  select * into a from wb.apprentices x where x.id = wb_apprentice.id;
  if a.id is null then perform wb.fail('Nobody by that name works here.'); end if;
  perform wb.write_diary(a.id);
  select * into a from wb.apprentices x where x.id = wb_apprentice.id;
  f := wb.apprentice_floor(a.id);
  return json_build_object('id', a.id, 'name', a.name, 'quirk', a.quirk, 'tower', a.wizard_id, 'joined_at', a.joined_at,
    'likes', a.likes, 'fear', a.fear, 'goal', a.goal, 'strength', a.strength, 'weakness', a.weakness,
    'home', a.home, 'before', a.before, 'why', a.why, 'story', a.story,
    'floor', json_build_object('idx', f.idx, 'kind', f.kind),
    'now', (select coalesce(json_agg(case m.kind when 'sick' then 'has ' || (e.extra->>'name')
                                                 when 'fad' then 'into ' || (e.extra->>'name')
                                                 else 'not speaking to ' || o.name end order by m.kind), '[]')
            from wb.life_marks m join wb.life_events e on e.key = m.key left join wb.apprentices o on o.id = m.other
            where m.apprentice_id = a.id and m.day = today and m.kind <> 'rival' and (m.step < m.len or m.kind = 'sick')),
    'people', (select coalesce(json_agg(json_build_object('id', o.id, 'name', o.name, 'kind', b.kind, 'since', b.since) order by b.kind desc, o.name), '[]')
               from wb.bonds b join wb.apprentices o on o.id = case when b.a = a.id then b.b else b.a end where a.id in (b.a, b.b)),
    'diary', (select coalesce(json_agg(json_build_object('day', d.day, 'text', d.text || coalesce(' ' || (select string_agg(n.text, ' ' order by n.id) from wb.tea_notes n where n.apprentice_id = a.id and n.day = d.day), '')) order by d.day desc), '[]') from (select * from wb.diary x where x.apprentice_id = a.id order by x.day desc limit 14) d),
    'away', case when a.away_since is not null then json_build_object('since', a.away_since, 'at', coalesce((select o.name || '''s tower' from wb.wizards o where o.id = a.away_to), 'the Crossroads Teahouse')) end);
end $function$;