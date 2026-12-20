-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.rates(t wb.towers, kinds text[], st jsonb, school text, named integer, upto timestamp with time zone DEFAULT now())
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
AS $function$
declare e jsonb := wb.cfg('econ'); k double precision := (e->>'stat_k')::float; tc jsonb := e->'teacups';
        here int := greatest(0, named - coalesce(t.tea_away, 0) + coalesce(t.tea_guests, 0));
        cap int := (e->>'floor_staff')::int; workers double precision := t.minions + here;
        aff text := wb.affinity(school); left_ double precision := workers;
        staff double precision[] := '{}'; s double precision; a double precision; i int;
        mood double precision; mess_pts int := 0; threat text := wb.mood_threat(t.wizard_id, upto);
        comfort double precision := wb.comfort(kinds); dread double precision := wb.dread(t.wizard_id, upto); relief double precision := wb.relief(t.wizard_id, upto); roof double precision := 1; tinker double precision := 1; lv jsonb := coalesce(t.levels, '{}'); pages double precision := 0;
        mana double precision := 0; lore double precision := 0; odd double precision := 0; blades double precision := 0;
        g jsonb := '{}'; gsum double precision; c double precision; gk text; cg double precision;
        sp double precision := coalesce((e#>>'{gear,study_pct}')::float, 0);
        mk jsonb := coalesce((select jsonb_object_agg(gf, gq->>'key') from jsonb_array_elements(e#>'{gear,kinds}') gq, jsonb_array_elements_text(gq->'from') gf), '{}');
        gall jsonb := coalesce(e#>'{gear,all}', '[]');
        brew double precision := 0; drink double precision; target double precision; recruit double precision := 0; idle double precision;
        wis double precision := 1 + k*(st->>'wisdom')::float; men double precision := 1 + k*(st->>'mending')::float;
        mig double precision := 1 + k*(st->>'might')::float; mis double precision := 1 + k*(st->>'mischief')::float;
        lvls int[] := coalesce(nullif(current_setting('wb.lvls', true), '')::int[],   -- wb.settle works these out once for all its steps
          wb.floor_levels(t.wizard_id));
        grow double precision := coalesce((e->>'level_bonus')::float, 0);
        mus timestamptz[] := (select array_agg(f.mess_until order by f.idx) from wb.floors f where f.wizard_id = t.wizard_id);
        fade double precision := 3600 * (e->>'mess_fade_h')::float / men; works double precision[] := '{}';
        fe double precision := case when t.feast_until > upto then 1 + (e->>'bb_feast_pct')::float else 1 end;
        fx jsonb := (select coalesce(jsonb_agg(si.effect), '[]') from wb.sent_items s join wb.shop_items si on si.key = s.item
                     where s.to_id = t.wizard_id and s.at <= upto and s.until > upto);
        x jsonb; px jsonb := '{}'; kx jsonb := '{}'; hx jsonb := '{}'; bx double precision := 1; kk text;
begin
  -- pranks and gifts in effect: a share more of some resource or floor, a trickle per hour, better brewing
  for x in select * from jsonb_array_elements(fx) loop
    for kk in select jsonb_object_keys(coalesce(x->'pct', '{}')) loop px := px || jsonb_build_object(kk, coalesce((px->>kk)::float, 0) + (x->'pct'->>kk)::float); end loop;
    for kk in select jsonb_object_keys(coalesce(x->'kind', '{}')) loop kx := kx || jsonb_build_object(kk, coalesce((kx->>kk)::float, 0) + (x->'kind'->>kk)::float); end loop;
    for kk in select jsonb_object_keys(coalesce(x->'per_hour', '{}')) loop hx := hx || jsonb_build_object(kk, coalesce((hx->>kk)::float, 0) + (x->'per_hour'->>kk)::float); end loop;
    bx := bx + coalesce((x->>'brew')::float, 0);
  end loop;
  -- a messy floor works less, and a Disaster not at all
  for i in 1..coalesce(array_length(kinds, 1), 0) loop
    works := works || (e->'mess_work'->>wb.mess_level(mus[i], upto, fade))::float;
    mess_pts := mess_pts + wb.mess_level(mus[i], upto, fade);
  end loop;
  -- Mood: mostly the Tea, partly cosy floors and a tidy tower, less any Dread of trouble on the way. Happy apprentices work faster.
  mood := 0.6 + 0.6 * wb.mood_level(t.tea, mess_pts, comfort, dread, relief);
  for i in 1..coalesce(array_length(kinds, 1), 0) loop
    s := least(cap, greatest(0, left_)); staff := staff || s; left_ := left_ - s;
  end loop;
  idle := greatest(0, left_);
  -- the rooftop lifts everything a little
  for i in 1..coalesce(array_length(kinds, 1), 0) loop
    if kinds[i] = 'rooftop' then roof := roof + (e->>'rooftop')::float * staff[i] * works[i] * (case when aff = 'rooftop' then (e->>'affinity')::float else 1 end); end if;
  end loop;
  for i in 1..coalesce(array_length(kinds, 1), 0) loop
    s := staff[i]; a := (case when kinds[i] = aff then (e->>'affinity')::float else 1 end) * (1 + grow * (coalesce(lvls[i], 1) - 1)) * works[i] * (1 + coalesce((kx->>kinds[i])::float, 0));   -- older floors work better, messy ones worse, pranked ones better
    mana := mana + s * (e->>'mana_per_minion')::float * a * mood * roof;
    if e->'lore' ? kinds[i] then lore := lore + s * (e->'lore'->>kinds[i])::float * a * mood * roof * wis; end if;
    if tc->'brew' ? kinds[i] then brew := brew + s * (tc->'brew'->>kinds[i])::float * a * men; end if;
    if e->'blades' ? kinds[i] then
      c := s * (e->'blades'->>kinds[i])::float * a * mood * roof * mig;
      -- the Arsenal: each floor makes its own gear; the Armory and Trophy Room a little of everything; each gear's study makes more of it
      if gall ? kinds[i] then
        for gk in select gq->>'key' from jsonb_array_elements(e#>'{gear,kinds}') gq loop
          cg := c / jsonb_array_length(e#>'{gear,kinds}') * (1 + sp * coalesce((lv->>('gear_' || gk))::int, 0));
          blades := blades + cg; g := g || jsonb_build_object(gk, coalesce((g->>gk)::float, 0) + cg);
        end loop;
      elsif mk ? kinds[i] then
        gk := mk->>kinds[i]; cg := c * (1 + sp * coalesce((lv->>('gear_' || gk))::int, 0));
        blades := blades + cg; g := g || jsonb_build_object(gk, coalesce((g->>gk)::float, 0) + cg);
      else blades := blades + c;
      end if;
    end if;
    if e->'odd' ? kinds[i] then odd := odd + s * (e->'odd'->>kinds[i])::float * a * mood * roof * mis; end if;
    if e->'extra_mana' ? kinds[i] then mana := mana + s * (e->'extra_mana'->>kinds[i])::float * a * mood * roof; end if;
    if e->'conjure' ? kinds[i] then recruit := recruit + s * (e->'conjure'->>kinds[i])::float * a * mood * wis; end if;
    if kinds[i] = 'workshop' then tinker := tinker + s * (e->>'workshop')::float * a; end if;
    if kinds[i] in ('library', 'scriptorium') then pages := pages + s * (e#>>'{research,scribe_rate}')::float * a * mood * wis; end if;
  end loop;
  -- a victory feast after a routed Big Bad
  mana := mana * fe; lore := lore * fe; odd := odd * fe; blades := blades * fe;
  mana := mana * (1 + coalesce((px->>'mana')::float, 0)) + coalesce((hx->>'mana')::float, 0) / 60;
  lore := lore * (1 + coalesce((px->>'lore')::float, 0)) + coalesce((hx->>'lore')::float, 0) / 60;
  odd := odd * (1 + coalesce((px->>'odd')::float, 0)) + coalesce((hx->>'odd')::float, 0) / 60;
  blades := blades * (1 + coalesce((px->>'blades')::float, 0)) + coalesce((hx->>'blades')::float, 0) / 60;
  brew := brew * bx;
  -- research upgrades
  mana := mana * (1 + 0.1 * coalesce((lv->>'cauldrons')::int, 0));
  lore := lore * (1 + 0.1 * coalesce((lv->>'quills')::int, 0));
  odd := odd * (1 + 0.15 * coalesce((lv->>'charms')::int, 0));
  tinker := tinker * (1 + 0.15 * coalesce((lv->>'scaffolds')::int, 0));
  if t.conjuring then recruit := recruit + (e->>'conjure_rate')::float * named * mood * wis; end if;
  -- Tea: whoever is on the kettle today, against everyone's thirst. Every floor makes everyone a little
  -- thirstier (more stairs, more chores, more gossip), so a growing tower needs more brewing floors.
  brew := brew * coalesce(t.duty_mult, 1);
  drink := (t.minions * (tc->>'drink_minion')::float + here * (tc->>'drink_named')::float)
           * (1 + (tc->>'thirst_per_floor')::float * coalesce(array_length(kinds, 1), 0))
           * greatest(0, 1 - (tc->>'teapot_cut')::float * coalesce((lv->>'teapot')::int, 0));
  target := case when drink <= 0 then 1 else least(1, brew / drink) end;
  -- towers built before thirst grew with height get a couple of days to catch up
  if upto < t.tea_grace_until then target := greatest(target, (tc->>'grace_floor')::float); end if;
  -- what share of the new gear is which kind
  gsum := (select coalesce(sum(x.gval::float), 0) from jsonb_each_text(g) x(gname, gval));
  if gsum > 0 then g := (select jsonb_object_agg(x.gname, x.gval::float / gsum) from jsonb_each_text(g) x(gname, gval)); end if;
  return jsonb_build_object('mana', mana, 'lore', lore, 'odd', odd, 'blades', blades, 'gear', g,
    'tea', sign(target - t.tea) * least(abs(target - t.tea), (tc->>'drift')::float / 60), 'tea_target', target, 'brew', brew, 'drink', drink, 'minions', recruit,
    'stones', case when t.building is not null and coalesce(array_length(kinds, 1), 0) >= (e->>'builders_after')::int
                   then idle * (e->>'builder_rate')::float * mood * tinker else 0 end, 'tinker', tinker, 'pages', case when t.research is not null then pages else 0 end, 'scribes', pages,
    'staff', to_jsonb(staff), 'idle', idle, 'mood', mood, 'mess_pts', mess_pts, 'threat', threat, 'comfort', comfort, 'dread', dread, 'relief', relief, 'works', to_jsonb(works), 'feast', fe > 1);
end $function$;
