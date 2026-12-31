-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.attack_odds(v wb.invasions)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
AS $function$
declare e jsonb := wb.cfg('econ'); part double precision; size double precision := 0; power double precision := 0; scare double precision := 0; tid uuid; nf int; hush double precision := 0; home double precision := 0;
        fo wb.foes; solo boolean;
begin
  select * into fo from wb.foes f where f.key = v.foe;
  solo := coalesce(fo.solo, false);
  foreach tid in array coalesce(v.targets, '{}') loop
    select count(*) into nf from wb.floors where wizard_id = tid;
    -- each tower brings a part sized to its floors and its own threat
    select x.threat into part from wb.towers x where x.wizard_id = tid;
    size := size + ((e->>'foe_base')::float + (e->>'foe_per_floor')::float * nf) * coalesce(part, 1);
    power := power + wb.tower_defense(tid);
    -- wand-swords and bitter tea hold up the Ward; battle hats make the tower harder to knock about
    power := power + coalesce((wb.gear_perks(tid)->>'ward')::float, 0) + coalesce((wb.gear_perks(tid)->>'guard')::float, 0);
    scare := scare + wb.tower_scare(tid);
    -- a tower that poured the bitter tea out for this band
    if exists (select 1 from wb.pours x where x.invasion_id = v.id and x.wizard_id = tid) then scare := scare + (e#>>'{gear,pour,scare}')::float; end if;
    hush := greatest(hush, wb.def_sum(tid, 'ward_pct'));   -- a Hush Field makes the Ward count for more
    home := home + wb.def_sum(tid, 'home_ward');            -- Lookout Owls put up a Ward of their own
  end loop;
  power := power + (v.ward + home) * (1 + hush);
  -- what the wizards at the gate threw at it in the last minutes (wb_strike)
  power := power + coalesce((select sum(x.power) from wb.strikes x where x.invasion_id = v.id), 0);
  scare := scare + coalesce((select sum(x.scare) from wb.strikes x where x.invasion_id = v.id), 0);
  size := greatest(size, 1) * (wb.cfg('threat') #>> '{}')::float * coalesce(fo.size_k, 1);
  -- some bands scare more easily than others; the cap still holds
  scare := least((e->>'scare_max')::float, scare * coalesce(fo.nerve, 1));
  -- one big beast: a little weaker than a band, and harder to spook
  if solo then
    size := size * coalesce((e->>'solo_size')::float, 0.85);
    scare := scare * coalesce((e->>'solo_scare')::float, 0.5);
  end if;
  return jsonb_build_object('size', size, 'scared', size * scare, 'power', power, 'ratio', power / greatest(1, size * (1 - scare)), 'solo', solo);
end $function$;
