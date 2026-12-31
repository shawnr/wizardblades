-- A Big Bad's own bars count wizards as well as damage: each needs a number of people who pledged,
-- planned or turned up. Short of that, the bar hangs on at a sliver however hard the rest hit it.
alter table wb.bigbads add column hands integer[] default '{}'::integer[] not null;
-- share: of the wizards who were around when it lands, for each of its bars. max: enough in any crowd.
-- sliver: what is left of a bar that has been beaten by too few.
update wb.config set value = value || '{"hands": {"share": [0.2, 0.3, 0.5], "max": [4, 7, 12], "sliver": 0.1}}' where key = 'econ';

-- how many wizards each of its bars needs: settled when it lands, worked out from who is around until then
create or replace function wb.hands_need(b wb.bigbads) returns integer[] language sql stable as $function$
  select case when cardinality(b.hands) > 0 then b.hands else
    (select array_agg(least((h->'max'->>(i - 1))::int, round((h->'share'->>(i - 1))::numeric * n.n)::int) order by i)
     from (select wb.cfg('econ')->'hands' as h) c, generate_series(1, jsonb_array_length(h->'share')) i,
       (select count(*) as n from wb.towers t join wb.wizards w on w.id = t.wizard_id
        where wb.active_at(w, least(now(), b.arrives_at)) and (b.drill_by is null or t.wizard_id = b.drill_by)) n) end
$function$;
-- everyone with a hand in it by wave n: a pledge, a plan from someone still around, or having looked in on the fight
create or replace function wb.hands_in(b wb.bigbads, n integer) returns setof uuid language sql stable as $function$
  select p.wizard_id from wb.bigbad_pledges p where p.bigbad_id = b.id and p.ward > 0
  union
  select p.wizard_id from wb.plans p join wb.towers t on t.wizard_id = p.wizard_id join wb.wizards w on w.id = p.wizard_id
    where cardinality(p.spells) > 0 and wb.active_at(w, least(now(), b.arrives_at)) and (b.drill_by is null or p.wizard_id = b.drill_by)
  union
  select z.wizard_id from wb.siege_seen z where z.bigbad_id = b.id and z.wave <= n
$function$;
-- how many more wave n needs before it can fall (0: enough, or one of the heralds' waves)
create or replace function wb.hands_short(b wb.bigbads, n integer) returns integer language sql stable as $function$
  select case when need > 0 then greatest(0, need - (select count(*) from wb.hands_in(b, n))::int) else 0 end
  from (select coalesce(b.hands[n - (wb.cfg('econ')->>'herald_waves')::int], 0) as need) x
$function$;
revoke all on function wb.hands_need(wb.bigbads), wb.hands_in(wb.bigbads, integer), wb.hands_short(wb.bigbads, integer) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION wb.set_bars(bid bigint, n integer)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare e jsonb := wb.cfg('econ'); b wb.bigbads; hw int := (e->>'herald_waves')::int; whole double precision := wb.wave_start((e->>'siege_waves')::int + 1);
        i int; bar double precision; live double precision := 0; ease double precision;
begin
  select * into b from wb.bigbads where id = bid for no key update;
  if cardinality(b.bars) >= n then return; end if;
  ease := coalesce(b.luck, 1) * (wb.cfg('bb_threat') #>> '{}')::float;
  if n > hw then
    n := (e->>'siege_waves')::int;   -- it picks its whole size the moment it lands
    -- worked out as if no mood had suited them, so tapping the right spells is never held against anyone
    select coalesce(sum(x.power / case when y.stat = md.stat or (md.stat = 'luck' and y.stat in ('luck', 'any')) then (e->>'mood_bonus')::float else 1 end), 0) into live
      from wb.siege_casts x join wb.spell_kinds y on y.key = coalesce(x.as_spell, x.spell) join wb.moods md on md.key = b.moods[x.wave]
      where x.bigbad_id = bid and x.wave <= hw and x.slot >= 2;
  end if;
  for i in cardinality(b.bars) + 1 .. n loop
    bar := (e->'bar_k'->>(i - 1))::float * (b.base_size * wb.wave_len(i) / whole + wb.plan_worth(b, i) * ease);
    if i > hw then bar := bar + (e->>'live_share')::float * live * ease * wb.wave_len(i) / wb.wave_start(hw + 1); end if;
    if i = hw + 1 then bar := bar + coalesce((select sum(greatest(0, (x->>'size')::float - (x->>'power')::float)) from jsonb_array_elements(b.waves) x where (x->>'wave')::int <= hw), 0); end if;
    b.bars := b.bars || greatest(1, bar);
  end loop;
  update wb.bigbads set bars = b.bars, hands = case when n > hw then wb.hands_need(b) else hands end where id = bid;
end $function$;

CREATE OR REPLACE FUNCTION wb.resolve_wave(bid bigint, n integer)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare e jsonb := wb.cfg('econ'); b wb.bigbads; c record; sk wb.spell_kinds; ek wb.spell_kinds; mood wb.moods;
        cast_row wb.siege_casts; worth jsonb; online int; dbl boolean;
        pw double precision := 0; sc double precision := 0; carry_out double precision := 0; p double precision; s double precision;
        w_size double precision; w_power double precision; best_p double precision := -1; best text; nwaves int := (e->>'siege_waves')::int;
        bar double precision; extra double precision := 0; short int;
begin
  select * into b from wb.bigbads where id = bid for no key update;
  if b.done >= n then return; end if;
  perform wb.siege_start(bid);
  perform wb.set_bars(bid, n);
  select * into b from wb.bigbads where id = bid;
  select * into mood from wb.moods where key = b.moods[n];
  perform wb.plan_casts(b, n);
  select count(*) into online from wb.siege_seen z where z.bigbad_id = bid and z.wave = n;
  dbl := wb.wave_doubled(bid, n);
  for cast_row in select x.* from wb.siege_casts x where x.bigbad_id = bid and x.wave = n order by x.slot, x.cast_at, x.wizard_id loop
    select * into sk from wb.spell_kinds where key = cast_row.spell;
    ek := wb.cast_as(cast_row, sk);
    worth := wb.cast_worth(cast_row, sk, ek, mood, online, dbl);
    p := (worth->>'power')::float; s := (worth->>'scare')::float;
    if ek.effect = 'ward2' then carry_out := carry_out + p;
    elsif ek.effect = 'rewrite' then update wb.bigbads set rewrite = true where id = bid;
    end if;   -- tea, mess, mess_all, feast: Mending, after the siege; double, waltz: below
    pw := pw + p; sc := sc + s;
    update wb.siege_casts x set power = p, scare = s, as_spell = case when ek.key <> sk.key then ek.key end
      where x.bigbad_id = bid and x.wave = n and x.wizard_id = cast_row.wizard_id and x.slot = cast_row.slot;
    if p + s * 100 > best_p then best_p := p + s * 100; best := (select name from wb.wizards where id = cast_row.wizard_id) || '''s ' || ek.name; end if;
  end loop;
  -- Tower Waltz: towers in the caster's reach cast their first spell again
  for c in select distinct x.wizard_id from wb.siege_casts x join wb.spell_kinds y on y.key = x.spell where x.bigbad_id = bid and x.wave = n and y.effect = 'waltz' loop
    select coalesce(sum(x.power), 0), coalesce(sum(x.scare), 0) into p, s from wb.siege_casts x
      join wb.towers a on a.wizard_id = x.wizard_id join wb.towers me on me.wizard_id = c.wizard_id
      where x.bigbad_id = bid and x.wave = n and x.slot = 1 and x.spell <> 'tower_waltz'
        and sqrt(power(a.x - me.x, 2) + power(a.y - me.y, 2)) <= wb.reach(c.wizard_id);
    pw := pw + p; sc := sc + s;
    update wb.siege_casts x set power = x.power + p, scare = x.scare + s
      where x.bigbad_id = bid and x.wave = n and x.wizard_id = c.wizard_id and x.spell = 'tower_waltz';
  end loop;
  -- scares are a share of the whole Big Bad, so in a big crowd each caster's share is smaller
  sc := sc / greatest(1, (select count(*) from wb.siege_casts x where x.bigbad_id = bid and x.wave = n and x.slot = 1)::float / coalesce((e->>'scare_crowd')::float, 1e9));
  bar := b.bars[n];
  w_size := bar * (1 - least((e->>'siege_scare_max')::float, sc));
  w_power := b.base_power * wb.wave_len(n) / wb.wave_start(nwaves + 1) + pw + b.carry + wb.siege_echo(bid, n);
  -- beaten by too few: it hangs on at a sliver
  short := wb.hands_short(b, n);
  if w_power < w_size * (1 - (e#>>'{hands,sliver}')::float) then short := 0; end if;   -- it had plenty left anyway
  if short > 0 then w_power := w_size * (1 - (e#>>'{hands,sliver}')::float); end if;
  if n < nwaves and w_power >= w_size then extra := floor(wb.bonus_rounds(w_power - w_size, bar)); end if;
  update wb.bigbads set done = n, carry = carry_out,
    waves = waves || jsonb_build_array(jsonb_build_object('wave', n, 'mood', mood.key, 'power', round(w_power::numeric, 1), 'size', round(w_size::numeric, 1),
      'spells', round(pw::numeric), 'scared', round((bar - w_size)::numeric), 'online', online, 'best', best,
      'bar', round(bar::numeric, 1), 'held', w_power >= w_size, 'bonus', extra, 'short', short))
  where id = bid;
end $function$;

CREATE OR REPLACE FUNCTION wb.siege_health(b wb.bigbads, o jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
AS $function$
declare e jsonb := wb.cfg('econ'); nwaves int := (e->>'siege_waves')::int; hw int := (e->>'herald_waves')::int; whole double precision := wb.wave_start(nwaves + 1);
        secs double precision := extract(epoch from now() - b.arrives_at); g double precision; r record; x jsonb; i int;
        bar double precision; sc double precision; size double precision; steady double precision; did double precision; extra double precision; behind double precision;
        fled double precision := 0; total double precision := 0; dealt double precision := 0; thrown double precision := 0; stood double precision := 0;
        foe double precision := 1; tower double precision := 1; crowd int := 0;
begin
  if secs < 0 then return null; end if;
  for x in select * from jsonb_array_elements(b.waves) loop
    size := (x->>'size')::float; did := (x->>'power')::float; bar := coalesce((x->>'bar')::float, size + (x->>'scared')::float);
    fled := fled + bar - size; total := total + bar; dealt := dealt + did; thrown := thrown + size; stood := stood + least(size, did);
    if did < size then
      tower := tower - case when (x->>'wave')::int > hw then 0.5 else 0.1 * (1 - did / greatest(1, size)) end;
      foe := (size - did) / greatest(1, bar);
    end if;
  end loop;
  if b.outcome is null then
    for i in b.done + 1 .. least(nwaves, wb.siege_wave(b)) loop
      g := least(1, (secs - wb.wave_start(i)) / wb.wave_len(i));
      select coalesce(sum(c.power) filter (where c.slot = 1), 0) as planned, coalesce(sum(c.power) filter (where c.slot >= 2), 0) as taps, coalesce(sum(c.scare), 0) as scare,
          count(*) filter (where c.slot = 1) as crowd into r from wb.siege_casts c where c.bigbad_id = b.id and c.wave = i;
      sc := least((e->>'siege_scare_max')::float, r.scare / greatest(1, r.crowd / coalesce((e->>'scare_crowd')::float, 1e9)));
      -- a bar not set yet (nobody has turned this wave over): the towers' own share will do for a moment
      bar := coalesce(b.bars[i], greatest(1, (e->'bar_k'->>(i - 1))::float * coalesce(b.base_size, (o->>'size')::float) * wb.wave_len(i) / whole));
      size := bar * (1 - sc);
      steady := coalesce(b.base_power, (o->>'power')::float) * wb.wave_len(i) / whole + r.planned + wb.siege_echo(b.id, i) + case when i = b.done + 1 then b.carry else 0 end;
      did := g * steady + r.taps;
      fled := fled + bar - size; total := total + bar; dealt := dealt + did; thrown := thrown + g * size; stood := stood + least(g * size, did);
      foe := greatest(case when wb.hands_short(b, i) > 0 then (e#>>'{hands,sliver}')::float * size / bar else 0 end, (size - did) / bar); crowd := 0;
      if foe <= 0 and i < nwaves then
        extra := wb.bonus_rounds(did - size, bar);
        crowd := least((e#>>'{bonus,max}')::int, floor(extra)::int + 1); foe := case when extra >= (e#>>'{bonus,max}')::int then 0 else 1 - (extra - floor(extra)) end;
      end if;
      behind := greatest(0, g * size - did) / size;
      tower := tower - case when i > hw then 0.5 else 0.1 end * behind;
    end loop;
  end if;
  if b.outcome = 'rout' then foe := 0; elsif b.outcome is not null then foe := greatest(0.01, foe); end if;
  return jsonb_build_object('foe', round(foe::numeric, 3), 'tower', round((case when b.outcome = 'shenanigans' then 0 else greatest(0.01, tower) end)::numeric, 3),
    'fled', round(least(1, fled / greatest(1, total))::numeric, 3),
    'dealt', round(dealt::numeric, 1), 'thrown', round(thrown::numeric, 1), 'held', round(least(thrown, stood)::numeric, 1), 'bonus', crowd);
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
    -- the wizards with a hand in it so far, and how many each of its bars needs
    'hands', (select jsonb_build_object('in', coalesce(jsonb_agg(z.name order by z.name), '[]'), 'you', coalesce(bool_or(z.id = viewer), false), 'need', to_jsonb(wb.hands_need(b)))
      from wb.hands_in(b, greatest(1, wv)) h(id) join wb.wizards z on z.id = h.id),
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
