-- callable by: anon
CREATE OR REPLACE FUNCTION public.wb_roll_title(card text, hold text DEFAULT NULL::text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t text; h text := encode(extensions.gen_random_bytes(12), 'hex'); prev text;
begin
  if wb.sha('join:' || coalesce(card, '')) <> (wb.cfg('card_hash') #>> '{}') then perform wb.fail('The card does not match. The committee regrets.'); end if;
  if not wb.allow(wb.client(), 'roll', 300, interval '1 hour') then perform wb.fail('The title hat needs a rest. Try again soon.'); end if;
  if wb_roll_title.hold is not null then
    update wb.titles set hold = null, held_until = null where wb.titles.hold = wb_roll_title.hold and used_at is null returning title into prev;
  end if;
  select title into t from wb.titles
    where used_at is null and (held_until is null or held_until < now()) and title is distinct from prev
    order by random() limit 1 for update skip locked;
  if t is null then perform wb.fail('The Hourglass has run out of titles. Tell the committee.'); end if;
  update wb.titles set hold = h, held_until = now() + interval '30 minutes' where title = t;
  return json_build_object('title', t, 'hold', h, 'left', (select count(*) from wb.titles where used_at is null));
end $function$;
