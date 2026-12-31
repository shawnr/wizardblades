-- Public works: big things nobody owns and everybody gets to use. Wizards send carts of Mana, Lore or
-- Odd Things to the stage being built, and their standing votes decide what is built after it.
-- All of it stays shut (wb.config works_on) until the founder opens it from the bench.
insert into wb.config (key, value) values
  ('works_on', 'false'),
  ('works', '{"cart":{"mana":5000,"lore":1500,"odd":12},"daily":2,"yard":20,"extras":5,"per_visitor":85,"first":35,"days":14,"build_hours":24,"vote_days":30,"givers":3,"offer":3}')
  on conflict (key) do nothing;

create table wb.work_stages (
  key text primary key,
  work text not null,
  sort int not null unique,
  name text not null,
  says text not null
);
insert into wb.work_stages (key, work, sort, name, says) values
  ('library_reading',  'library', 1, 'The Reading Room', 'Fantasy, mostly. Good chairs. A fire that has promised to stay in the fireplace.'),
  ('library_folk',     'library', 2, 'The Folklore Wing', 'Fairy tales from all over. Do not accept anything from the third shelf.'),
  ('library_children', 'library', 3, 'The Children''s Room', 'Small chairs, big stories. Grown wizards must bring a reason.'),
  ('library_voyages',  'library', 4, 'The Voyages Room', 'Trips to the moon, the deep sea and next Tuesday, as imagined some time ago.'),
  ('library_cellar',   'library', 5, 'The Cellar', 'Ghosts and gloomy castles. The draught is part of the collection.'),
  ('library_locked',   'library', 6, 'The Locked Room', 'Mysteries. The key is in there somewhere.'),
  ('library_gallery',  'library', 7, 'The Gallery', 'Poems and plays. Please declaim quietly.'),
  ('library_stacks',   'library', 8, 'The Tower Stacks', 'The island''s own Tomes of History, shelved beside the classics as if that were normal.');

create table wb.work_builds (
  id bigint generated always as identity primary key,
  stage text not null unique references wb.work_stages(key),
  need int not null check (need > 0),
  got int not null default 0,
  started_at timestamptz not null default now(),
  filled_at timestamptz,          -- the last cart is in, and the crew starts
  opens_at timestamptz,           -- the crew is done; voting for the next stage closes at the same moment
  opened_at timestamptz
);
create unique index work_builds_one_at_a_time on wb.work_builds ((true)) where opened_at is null;
create table wb.work_gifts (
  build_id bigint not null references wb.work_builds(id) on delete cascade,
  wizard_id uuid not null references wb.wizards(id) on delete cascade,
  carts int not null default 0,
  mana bigint not null default 0,
  lore bigint not null default 0,
  odd bigint not null default 0,
  primary key (build_id, wizard_id)
);
create index work_gifts_wizard on wb.work_gifts (wizard_id);
create table wb.work_votes (
  wizard_id uuid primary key references wb.wizards(id) on delete cascade,
  stage text not null references wb.work_stages(key),
  at timestamptz not null default now()
);
create table wb.carts (
  wizard_id uuid primary key references wb.wizards(id) on delete cascade,
  parked int not null,            -- carts at the regular price, waiting in the yard
  extras int not null default 0,  -- dearer carts already sent on this day
  day date not null
);
alter table wb.work_stages enable row level security;
alter table wb.work_builds enable row level security;
alter table wb.work_gifts enable row level security;
alter table wb.work_votes enable row level security;
alter table wb.carts enable row level security;

create function wb.works_on() returns boolean language sql stable as $$ select coalesce((wb.cfg('works_on') #>> '{}')::boolean, false) $$;

-- how many carts a stage asks for: so many for each wizard who drops in on an average day
create function wb.works_need() returns int language sql stable as $$
  select ceil((c->>'per_visitor')::float * greatest(1, v.n / least((c->>'days')::float, greatest(1, wb.pacific_day(now()) - v.first))))::int
  from (select wb.cfg('works') c) k,
       lateral (select (select count(*)::float from wb.visits x where x.day >= wb.pacific_day(now()) - (c->>'days')::int and x.day < wb.pacific_day(now())) n,
                       coalesce((select min(x.day) from wb.visits x), wb.pacific_day(now())) first) v $$;

-- what can be voted for: the next few stages of each work that nobody has started
create function wb.works_choices() returns table(key text, sort int, votes int, last_vote timestamptz) language sql stable as $$
  select s.key, s.sort, coalesce(v.n, 0)::int, v.last
  from (select st.*, row_number() over (partition by st.work order by st.sort) rn from wb.work_stages st
        where not exists (select 1 from wb.work_builds b where b.stage = st.key)) s
  left join lateral (select count(*) n, max(x.at) last from wb.work_votes x join wb.wizards w on w.id = x.wizard_id
                     where x.stage = s.key and w.last_seen > now() - make_interval(days => (wb.cfg('works')->>'vote_days')::int)) v on true
  where s.rn <= (wb.cfg('works')->>'offer')::int $$;

-- moves the works along: starts the first stage, shrinks one that has grown too big for a quieter
-- island, and opens a finished one. Take tower locks before this one, never after.
create function wb.works_tick() returns void language plpgsql as $$
declare c jsonb := wb.cfg('works'); b wb.work_builds; nxt record; nm text;
begin
  if not wb.works_on() then return; end if;
  perform pg_advisory_xact_lock(hashtext('wb.works'));
  select * into b from wb.work_builds where opened_at is null;
  if b.id is not null and b.filled_at is null then
    -- never larger than when it started, and never finished by shrinking alone: the last cart is somebody's
    update wb.work_builds set need = greatest(got + 1, least(need, wb.works_need())) where id = b.id;
    return;
  end if;
  if b.id is not null and b.opens_at > now() then return; end if;
  if b.id is not null then
    update wb.work_builds set opened_at = b.opens_at where id = b.id;
    select s.name into nm from wb.work_stages s where s.key = b.stage;
    insert into wb.chronicle (at, text, kind, wizard_id) values (b.opens_at, format('%s opened its doors at the Island Library. It belongs to nobody, so please wipe your feet.', nm), 'works', null);
  end if;
  -- the vote closes here: most votes wins, a tie goes to whoever got there first, and no votes at all means the next in line
  select k.key, k.votes, s.name into nxt from wb.works_choices() k join wb.work_stages s on s.key = k.key
    order by k.votes desc, k.last_vote nulls last, k.sort limit 1;
  if nxt.key is null then return; end if;
  insert into wb.work_builds (stage, need) values (nxt.key, case when b.id is null and not exists (select 1 from wb.work_builds) then (c->>'first')::int else wb.works_need() end);
  insert into wb.chronicle (text, kind, wizard_id) values (
    case when b.id is null then format('The Council met, agreed on almost nothing, and voted to build a library. Carts are wanted for %s.', nxt.name)
         when nxt.votes = 0 then format('The Council forgot to vote, so %s goes next. Carts are wanted.', nxt.name)
         else format('The Council has decided, by %s %s: %s goes next. Carts are wanted.', nxt.votes, case when nxt.votes = 1 then 'vote' else 'votes' end, nxt.name) end, 'works', null);
end $$;

-- a wizard's yard today: carts keep arriving while they are away, up to a full yard
create function wb.carts_now(wid uuid) returns wb.carts language plpgsql as $$
declare c jsonb := wb.cfg('works'); r wb.carts; today date := wb.pacific_day(now()); since date;
begin
  select * into r from wb.carts where wizard_id = wid for update;
  if r.wizard_id is null then
    select greatest(wb.pacific_day(w.created_at), coalesce((select wb.pacific_day(min(b.started_at)) from wb.work_builds b), today)) into since from wb.wizards w where w.id = wid;
    insert into wb.carts (wizard_id, parked, day) values (wid, least((c->>'yard')::int, (c->>'daily')::int * (today - since + 1)), today)
      on conflict (wizard_id) do update set day = wb.carts.day returning * into r;
  end if;
  if r.day < today then
    update wb.carts set parked = least((c->>'yard')::int, r.parked + (c->>'daily')::int * (today - r.day)), extras = 0, day = today where wizard_id = wid returning * into r;
  end if;
  return r;
end $$;

-- how many times the regular price the next cart costs; null when that is all for today
create function wb.cart_factor(r wb.carts) returns int language sql stable as $$
  select case when r.parked > 0 then 1 when r.extras < (wb.cfg('works')->>'extras')::int then (2 ^ (r.extras + 1))::int end $$;

create function wb.works_view(wid uuid) returns json language plpgsql as $$
declare c jsonb := wb.cfg('works'); r wb.carts := wb.carts_now(wid); f int := wb.cart_factor(r);
begin
  return json_build_object('on', true, 'now', now(),
    'purse', (select json_build_object('mana', floor(t.mana), 'lore', floor(t.lore), 'odd', floor(t.odd)) from wb.towers t where t.wizard_id = wid),
    'cart', json_build_object('parked', r.parked, 'extras_left', (c->>'extras')::int - r.extras, 'factor', f,
      'price', case when f is not null then (select json_object_agg(p.k, p.v::int * f) from jsonb_each_text(c->'cart') p(k, v)) end),
    'stage', (select json_build_object('key', s.key, 'work', s.work, 'name', s.name, 'says', s.says, 'need', b.need, 'got', b.got, 'opens_at', b.opens_at,
        'mine', coalesce((select g.carts from wb.work_gifts g where g.build_id = b.id and g.wizard_id = wid), 0),
        'givers', coalesce((select json_agg(w.name order by lower(w.name)) from wb.work_gifts g join wb.wizards w on w.id = g.wizard_id where g.build_id = b.id), '[]'))
      from wb.work_builds b join wb.work_stages s on s.key = b.stage where b.opened_at is null),
    'vote', (select v.stage from wb.work_votes v where v.wizard_id = wid),
    'choices', (select coalesce(json_agg(json_build_object('key', s.key, 'work', s.work, 'name', s.name, 'says', s.says, 'votes', k.votes) order by s.sort), '[]')
      from wb.works_choices() k join wb.work_stages s on s.key = k.key),
    'done', (select coalesce(json_agg(json_build_object('key', s.key, 'work', s.work, 'name', s.name, 'says', s.says, 'opened_at', b.opened_at,
        'givers', coalesce((select json_agg(w.name order by lower(w.name)) from wb.work_gifts g join wb.wizards w on w.id = g.wizard_id where g.build_id = b.id), '[]')) order by b.opened_at desc), '[]')
      from wb.work_builds b join wb.work_stages s on s.key = b.stage where b.opened_at is not null),
    'rules', json_build_object('daily', (c->>'daily')::int, 'yard', (c->>'yard')::int, 'extras', (c->>'extras')::int, 'build_hours', (c->>'build_hours')::int, 'vote_days', (c->>'vote_days')::int));
end $$;

-- act: look, give (what = mana, lore or odd) or vote (what = a stage)
create function public.wb_works(spell text, act text default 'look', what text default null) returns json
language plpgsql security definer set search_path to '' as $$
declare w wb.wizards := wb.who(spell); c jsonb := wb.cfg('works'); t wb.towers; b wb.work_builds; r wb.carts; f int; price bigint; others int; around int;
begin
  if w.id is null then return wb.denied(); end if;
  if not wb.works_on() then return json_build_object('on', false); end if;
  if act <> 'look' and not wb.allow(w.id::text, 'act', 600, interval '10 minutes') then perform wb.fail('Your apprentices need a breather. Try again in a minute.'); end if;
  if act = 'give' then
    t := wb.settle(w.id);   -- locks the tower, so before the works
    if t.wizard_id is null then perform wb.fail('Choose where your tower will stand first.'); end if;
  end if;
  perform wb.works_tick();
  if act = 'give' then
    if what is null or not (c->'cart') ? what then perform wb.fail('Carts carry Mana, Lore or Odd Things.'); end if;
    select * into b from wb.work_builds where opened_at is null for update;
    if b.id is null then perform wb.fail('Nothing is being built just now.'); end if;
    if b.filled_at is not null then perform wb.fail('The crew has everything it needs. Your carts will keep.'); end if;
    r := wb.carts_now(w.id); f := wb.cart_factor(r);
    if f is null then perform wb.fail('Every cart is out for today. More arrive tomorrow.'); end if;
    price := (c->'cart'->>what)::bigint * f;
    if (case what when 'mana' then t.mana when 'lore' then t.lore else t.odd end) < price then
      perform wb.fail(format('A cart of %s needs %s right now.', case what when 'mana' then 'Mana' when 'lore' then 'Lore' else 'Odd Things' end, price));
    end if;
    -- a stage is finished together: the last cart waits until enough different wizards have given
    if b.got + 1 >= b.need then
      select count(*) into others from wb.work_gifts g where g.build_id = b.id and g.wizard_id <> w.id;
      select count(*) into around from wb.wizards z where z.last_seen > now() - make_interval(days => (c->>'days')::int);
      if others + 1 < least((c->>'givers')::int, around) then
        perform wb.fail('One cart to go, and it has to be a joint effort. The last one waits for more wizards to lend a hand.');
      end if;
    end if;
    update wb.towers tw set mana = tw.mana - case when what = 'mana' then price else 0 end, lore = tw.lore - case when what = 'lore' then price else 0 end,
      odd = tw.odd - case when what = 'odd' then price else 0 end where tw.wizard_id = w.id;
    update wb.carts set parked = parked - (r.parked > 0)::int, extras = extras + (r.parked = 0)::int where wizard_id = w.id;
    insert into wb.work_gifts as g (build_id, wizard_id, carts, mana, lore, odd)
      values (b.id, w.id, 1, case when what = 'mana' then price else 0 end, case when what = 'lore' then price else 0 end, case when what = 'odd' then price else 0 end)
      on conflict (build_id, wizard_id) do update set carts = g.carts + 1, mana = g.mana + excluded.mana, lore = g.lore + excluded.lore, odd = g.odd + excluded.odd;
    update wb.work_builds set got = got + 1,
      filled_at = case when got + 1 >= need then now() end, opens_at = case when got + 1 >= need then now() + make_interval(hours => (c->>'build_hours')::int) end where id = b.id;
  elsif act = 'vote' then
    if not exists (select 1 from wb.works_choices() k where k.key = what) then perform wb.fail('That is not up for a vote.'); end if;
    insert into wb.work_votes (wizard_id, stage) values (w.id, what)
      on conflict (wizard_id) do update set stage = excluded.stage, at = case when wb.work_votes.stage = excluded.stage then wb.work_votes.at else now() end;
  elsif act <> 'look' then
    perform wb.fail('The Council does not do that.');
  end if;
  return wb.works_view(w.id);
end $$;
revoke all on function wb.works_on(), wb.works_need(), wb.works_choices(), wb.works_tick(), wb.carts_now(uuid), wb.cart_factor(wb.carts), wb.works_view(uuid) from public, anon, authenticated;
revoke all on function public.wb_works(text, text, text) from public, anon, authenticated;
grant execute on function public.wb_works(text, text, text) to anon;

CREATE OR REPLACE FUNCTION wb.clock_tick()
 RETURNS void
 LANGUAGE plpgsql
AS $function$
begin
  update wb.config set value = to_jsonb(now()) where key = 'clock_at';
  perform wb.invasion_tick(true);
  perform wb.refresh_odds();
  perform wb.refresh_stats();
  perform wb.season_news();
  perform wb.works_tick();
  delete from wb.limits where slot < now() - interval '2 days';   -- the longest limit is a day
end $function$;

CREATE OR REPLACE FUNCTION public.wb_bench(spell text, early text, act text DEFAULT 'look'::text, minutes integer DEFAULT 0)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); e jsonb := wb.cfg('econ'); b wb.bigbads; t wb.towers; m int := least(180, greatest(0, coalesce(minutes, 0)));
        nwaves int := (wb.cfg('econ')->>'siege_waves')::int;
begin
  if w.id is null then return wb.denied(); end if;
  -- ten wrong keys an hour, per wizard and per address; a wrong key is remembered, so it
  -- answers with {error} instead of raising (raising would forget the attempt)
  if wb.hits(w.id::text, 'badbench', interval '1 hour') + wb.hits(wb.client(), 'badbench', interval '1 hour') >= 10 then
    return json_build_object('error', 'The bench is locked for an hour.');
  end if;
  if not wb.early_ok(early) then
    perform wb.hit(w.id::text, 'badbench', interval '1 hour'); perform wb.hit(wb.client(), 'badbench', interval '1 hour');
    return json_build_object('error', 'Only the founder may use the bench.');
  end if;
  select * into t from wb.towers where wizard_id = w.id;
  if t.wizard_id is null and act <> 'look' then perform wb.fail('Choose where your tower will stand first.'); end if;

  if act = 'attack' then
    insert into wb.invasions (foe, warned_at, arrives_at, targets, x, y, drill)
      values ((select key from wb.foes order by random() limit 1), now(), now() + make_interval(mins => m), array[w.id], t.x, t.y, true);
  elsif act = 'attacks_now' then
    update wb.invasions set arrives_at = now(), warned_at = least(warned_at, now())
      where outcome is null and drill and w.id = any(targets) and arrives_at > now();
  elsif act = 'bigbad' then
    if exists (select 1 from wb.bigbads x where x.outcome is null and x.drill_by = w.id) then perform wb.fail('A drill Big Bad is already on its way. Call it off or finish it first.'); end if;
    insert into wb.bigbads (variant, arrives_at, drill, drill_by)
      values ((select key from wb.bigbad_variants order by random() limit 1), now() + make_interval(mins => m), true, w.id);
  elsif act in ('wave', 'finish') then
    select * into b from wb.bigbads x where x.outcome is null and x.drill_by = w.id order by x.arrives_at limit 1;
    if b.id is null then perform wb.fail('No drill Big Bad to hurry along. Start one first.'); end if;
    if act = 'wave' and b.arrives_at > now() then
      -- not here yet: it arrives now, wave 1 begins
      update wb.bigbads set arrives_at = now() where id = b.id;
    elsif act = 'wave' then
      -- the wave that's on ends now, and the next one starts
      update wb.bigbads set arrives_at = now() - make_interval(secs => wb.wave_start(wb.siege_wave(b) + 1)) where id = b.id;
    else
      update wb.bigbads set arrives_at = least(arrives_at, now()) - make_interval(secs => wb.wave_start(nwaves + 1) + 1) where id = b.id;
    end if;
  elsif act = 'calloff' then
    delete from wb.invasions where outcome is null and drill and w.id = any(targets);
    delete from wb.bigbads where outcome is null and drill_by = w.id;
  elsif act in ('works_on', 'works_off') then
    -- the public works show for everybody, or for nobody; turning them off keeps everything given so far
    insert into wb.config (key, value) values ('works_on', to_jsonb(act = 'works_on')) on conflict (key) do update set value = excluded.value;
    perform wb.works_tick();
  elsif act = 'works_finish' then
    -- fills the stage being built and opens it, so the vote closes now
    if not wb.works_on() then perform wb.fail('Open the public works first.'); end if;
    perform wb.works_tick();
    update wb.work_builds set got = need, filled_at = now(), opens_at = now() where opened_at is null;
    perform wb.works_tick();
  elsif act = 'restart' then
    perform wb.restart_tower(w.id);
  elsif act <> 'look' then
    perform wb.fail('The bench has no lever by that name.');
  end if;
  perform wb.invasion_tick();
  return wb.bench_view(w.id);
end $function$;

CREATE OR REPLACE FUNCTION wb.bench_view(wid uuid)
 RETURNS json
 LANGUAGE sql
 STABLE
AS $function$
  select json_build_object(
    'founder', true, 'works', wb.works_on(),
    'attacks', coalesce((select json_agg(json_build_object('id', i.id, 'foe', f.name, 'arrives_at', i.arrives_at, 'drill', i.drill) order by i.arrives_at)
                 from wb.invasions i join wb.foes f on f.key = i.foe where i.outcome is null and wid = any(i.targets)), '[]'),
    'bigbads', coalesce((select json_agg(json_build_object('id', b.id, 'name', v.name, 'arrives_at', b.arrives_at, 'drill', b.drill,
                   'wave', wb.siege_wave(b), 'waves', (wb.cfg('econ')->>'siege_waves')::int, 'herald_waves', (wb.cfg('econ')->>'herald_waves')::int) order by b.arrives_at)
                 from wb.bigbads b cross join lateral wb.bb_words(b) v where b.outcome is null and (b.drill_by is null or b.drill_by = wid)), '[]'),
    'threat', (select t.threat from wb.towers t where t.wizard_id = wid), 'bb_threat', wb.cfg('bb_threat'))
$function$;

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
    'works', wb.works_on(),   -- are the public works open? The Board is the Council while they are
    'held', coalesce(wb.cfg('held_spots'), '[]'),   -- patches of the island nobody may build on; the map checks taps against them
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
