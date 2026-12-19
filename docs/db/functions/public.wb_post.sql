-- callable by: anon
CREATE OR REPLACE FUNCTION public.wb_post(spell text, courier text, heading text, body text, signature text, to_id uuid DEFAULT NULL::uuid)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); h text := wb.clean(heading, 80); b text := wb.clean(body, 1000); s text := wb.clean(signature, 40);
        deliver timestamptz := now(); pin timestamptz; rcpt uuid; pid bigint; tagged uuid[];
begin
  if w.id is null then return wb.denied(); end if;
  if courier not in ('raven','snail','goose','dragon') then perform wb.fail('That courier is not taking messages.'); end if;
  if h = '' and b = '' then perform wb.fail('The raven refuses to carry an empty scroll.'); end if;
  if wb.is_blocked(h || ' ' || b || ' ' || s) then perform wb.fail('The Hourglass has declined to record this. Try different words.'); end if;
  if not wb.allow(w.id::text, 'post', 6, interval '10 minutes') then perform wb.fail('Your couriers are tired. Give them ten minutes.'); end if;
  if not wb.allow('all', 'post', 120, interval '1 hour') then perform wb.fail('The Notice Board is full of birds right now. Try again soon.'); end if;
  if courier = 'snail' then deliver := now() + interval '1 day'; end if;
  if courier = 'goose' then
    if (select count(*) from wb.posts p where p.wizard_id = w.id and p.courier = 'goose' and p.created_at > now() - interval '1 day') >= 1 then
      perform wb.fail('The goose only flies for you once a day. It has standards.');
    end if;
    pin := now() + interval '1 hour';
  end if;
  if courier = 'dragon' then
    select id into rcpt from wb.wizards where id = to_id;
    if rcpt is null then perform wb.fail('The paper dragon could not find that tower.'); end if;
  end if;
  insert into wb.posts (wizard_id, courier, heading, body, signature, to_wizard, deliver_at, pinned_until)
    values (w.id, courier, h, b, coalesce(nullif(s, ''), 'a wizard'), rcpt, deliver, pin) returning id into pid;
  if rcpt is not null then
    insert into wb.mailbag (wizard_id, kind, subject, body)
      select e.wizard_id, 'letter', 'A paper dragon has landed on your tower', 'A sealed letter is waiting for you at your tower.'
      from wb.emails e where e.wizard_id = rcpt and e.confirmed and e.level = 'letters';
  end if;
  -- @Name on the open board tags that wizard: a mark in their game, and a line in their daily bundle
  if rcpt is null then
    tagged := array(select t from unnest(wb.tags_in(h || ' ' || b)) t where t <> w.id);
    if cardinality(tagged) > (wb.cfg('econ')->>'tag_max')::int then
      perform wb.fail(format('A notice can tag at most %s wizards.', wb.cfg('econ')->>'tag_max'));
    end if;
    insert into wb.post_tags (post_id, wizard_id) select pid, t from unnest(tagged) t;
    insert into wb.mailbag (wizard_id, kind, subject, body, post_id, ready_at)
      select e.wizard_id, 'tag', coalesce(nullif(s, ''), 'a wizard'), wb.snippet(h, b), pid, deliver
      from wb.emails e where e.wizard_id = any(tagged) and e.confirmed and e.level = 'letters';
  end if;
  return json_build_object('id', pid, 'deliver_at', deliver, 'tagged', coalesce(cardinality(tagged), 0));
end $function$;
