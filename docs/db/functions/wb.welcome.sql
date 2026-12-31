-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.welcome(w wb.wizards)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$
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
