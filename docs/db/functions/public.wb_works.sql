-- callable by: anon
CREATE OR REPLACE FUNCTION public.wb_works(spell text, act text DEFAULT 'look'::text, what text DEFAULT NULL::text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); c jsonb := wb.cfg('works'); t wb.towers; b wb.work_builds; r wb.carts; f int; price bigint; others int; around int;
begin
  if w.id is null then return wb.denied(); end if;
  if not wb.works_on() then return json_build_object('on', false); end if;
  if act <> 'look' and not wb.allow(w.id::text, 'act', 600, interval '10 minutes') then perform wb.fail('Your apprentices need a breather. Try again in a minute.'); end if;
  if act = 'give' then
    t := wb.settle(w.id);   -- locks the tower, so before the works
    if t.wizard_id is null then perform wb.fail('Choose where your tower will stand first.'); end if;
  end if;
  perform wb.works_tick();
  if act = 'give' then
    if what is null or not (c->'cart') ? what then perform wb.fail('Carts carry Mana, Lore or Odd Things.'); end if;
    select * into b from wb.work_builds where opened_at is null for update;
    if b.id is null then perform wb.fail('Nothing is being built just now.'); end if;
    if b.filled_at is not null then perform wb.fail('The crew has everything it needs. Your carts will keep.'); end if;
    r := wb.carts_now(w.id); f := wb.cart_factor(r);
    if f is null then perform wb.fail('Every cart is out for today. More arrive tomorrow.'); end if;
    price := (c->'cart'->>what)::bigint * f;
    if (case what when 'mana' then t.mana when 'lore' then t.lore else t.odd end) < price then
      perform wb.fail(format('A cart of %s needs %s right now.', case what when 'mana' then 'Mana' when 'lore' then 'Lore' else 'Odd Things' end, price));
    end if;
    -- a stage is finished together: the last cart waits until enough different wizards have given
    if b.got + 1 >= b.need then
      select count(*) into others from wb.work_gifts g where g.build_id = b.id and g.wizard_id <> w.id;
      select count(*) into around from wb.wizards z where z.last_seen > now() - make_interval(days => (c->>'days')::int);
      if others + 1 < least((c->>'givers')::int, around) then
        perform wb.fail('One cart to go, and it has to be a joint effort. The last one waits for more wizards to lend a hand.');
      end if;
    end if;
    update wb.towers tw set mana = tw.mana - case when what = 'mana' then price else 0 end, lore = tw.lore - case when what = 'lore' then price else 0 end,
      odd = tw.odd - case when what = 'odd' then price else 0 end where tw.wizard_id = w.id;
    update wb.carts set parked = parked - (r.parked > 0)::int, extras = extras + (r.parked = 0)::int where wizard_id = w.id;
    insert into wb.work_gifts as g (build_id, wizard_id, carts, mana, lore, odd)
      values (b.id, w.id, 1, case when what = 'mana' then price else 0 end, case when what = 'lore' then price else 0 end, case when what = 'odd' then price else 0 end)
      on conflict (build_id, wizard_id) do update set carts = g.carts + 1, mana = g.mana + excluded.mana, lore = g.lore + excluded.lore, odd = g.odd + excluded.odd;
    update wb.work_builds set got = got + 1,
      filled_at = case when got + 1 >= need then now() end, opens_at = case when got + 1 >= need then now() + make_interval(hours => (c->>'build_hours')::int) end where id = b.id;
  elsif act = 'vote' then
    if not exists (select 1 from wb.works_choices() k where k.key = what) then perform wb.fail('That is not up for a vote.'); end if;
    insert into wb.work_votes (wizard_id, stage) values (w.id, what)
      on conflict (wizard_id) do update set stage = excluded.stage, at = case when wb.work_votes.stage = excluded.stage then wb.work_votes.at else now() end;
  elsif act <> 'look' then
    perform wb.fail('The Council does not do that.');
  end if;
  return wb.works_view(w.id);
end $function$;
