-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.works_view(wid uuid)
 RETURNS json
 LANGUAGE plpgsql
AS $function$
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
end $function$;
