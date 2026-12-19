-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.chat_view(since bigint)
 RETURNS json
 LANGUAGE sql
 STABLE
AS $function$
  select case when b.id is null then
    json_build_object('open', false, 'opens_at', (select n.arrives_at - make_interval(mins => (wb.cfg('econ')->>'chat_before_minutes')::int)
                                                    from wb.bigbads n where n.outcome is null and not n.drill order by n.arrives_at limit 1))
  else json_build_object('open', true, 'bigbad', b.id,
    'closes_at', b.arrives_at + make_interval(mins => (wb.cfg('econ')->>'wave_minutes')::int * (wb.cfg('econ')->>'siege_waves')::int + (wb.cfg('econ')->>'chat_after_minutes')::int),
    'messages', (select coalesce(json_agg(json_build_object('id', m.id, 'name', m.name, 'text', m.text, 'at', m.at) order by m.id), '[]')
                 from (select * from wb.siege_chat c where c.bigbad_id = b.id and c.id > coalesce(since, 0) order by c.id desc limit (wb.cfg('econ')->>'chat_keep')::int) m))
  end
  from wb.chat_bigbad() b
$function$;
