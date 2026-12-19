-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.shop_view(wid uuid, viewer uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$
  select case when v.wizard_id is null then null else jsonb_build_object(
    'odd', v.odd,
    'off', round(100 * (1 - wb.shop_price(1000, st) / 1000.0)),
    'prank_ready', wb.prank_ready(viewer),
    'items', (select jsonb_agg(jsonb_build_object('key', i.key, 'kind', i.kind, 'name', i.name, 'price', wb.shop_price(i.price, st), 'does', i.does,
                'needs', i.effect->>'needs', 'locked', i.effect ? 'needs' and not exists (select 1 from wb.floors f where f.wizard_id = viewer and f.kind = i.effect->>'needs'),
                'owned', exists (select 1 from wb.decor d where d.wizard_id = viewer and d.key = i.key),
                'active', exists (select 1 from wb.sent_items s where s.to_id = wid and s.item = i.key and s.until > now())) order by i.ord)
              from wb.shop_items i)) end
  from (select t.*, wb.tower_stats(viewer) st from wb.towers t where t.wizard_id = viewer) v
  right join (select 1) one on true
$function$;
