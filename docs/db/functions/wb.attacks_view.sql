-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.attacks_view(viewer uuid)
 RETURNS json
 LANGUAGE sql
 STABLE
AS $function$
  select coalesce(json_agg(x order by x->>'arrives_at'), '[]') from (
    select json_build_object('id', v.id, 'foe', v.foe, 'name', f.name, 'solo', f.solo, 'plural', f.plural, 'hint', f.hint, 'arrives_at', v.arrives_at, 'x', v.x, 'y', v.y,
      'targets', (select json_agg(json_build_object('id', z.id, 'name', z.name, 'x', t.x, 'y', t.y)) from unnest(v.targets) u join wb.wizards z on z.id = u join wb.towers t on t.wizard_id = u),
      'you', viewer = any(v.targets),
      'poured', exists (select 1 from wb.pours x where x.invasion_id = v.id and x.wizard_id = viewer),
      'size', round((o->>'size')::numeric), 'scared', round((o->>'scared')::numeric), 'power', round((o->>'power')::numeric), 'ratio', o->'ratio',
      'ward', v.ward,
      -- the fight at the gate: the last minutes before it lands, when its towers can strike at it
      'fight_at', v.arrives_at - make_interval(secs => (wb.cfg('econ')->>'attack_live_s')::float),
      'struck', case when viewer = any(v.targets) then (select json_build_object('power', round(coalesce(sum(x.power), 0)::numeric, 1), 'scare', round(coalesce(sum(x.scare), 0)::numeric, 3), 'n', count(*))
                  from wb.strikes x where x.invasion_id = v.id and x.wizard_id = viewer) end,
      'hud', case when viewer = any(v.targets) and now() >= v.arrives_at - make_interval(secs => (wb.cfg('econ')->>'attack_live_s')::float) and now() < v.arrives_at
                  then wb.strike_hud(viewer, v) end,
      'health', case when viewer = any(v.targets) and now() >= v.arrives_at - make_interval(secs => (wb.cfg('econ')->>'attack_live_s')::float) and now() < v.arrives_at
                  then wb.attack_health(v, o) end,
      -- the spells they could throw at a band after somebody else
      'throw', wb.throw_offer(viewer, v),
      -- what one send of help costs this viewer (one each per band)
      'help', wb.help_offer(viewer, o),
      'helped', (select json_build_object('mana', p.mana, 'blades', p.blades) from wb.pledges p where p.invasion_id = v.id and p.wizard_id = viewer)) as x
    from wb.invasions v join wb.foes f on f.key = v.foe, lateral (select coalesce(wb.cached_odds('attack', v.id), wb.attack_odds(v)) as o offset 0) oo
    where v.outcome is null and v.targets is not null and wb.sees_attack(viewer, v)) s
$function$;
