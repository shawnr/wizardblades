-- callable by: anon
CREATE OR REPLACE FUNCTION public.wb_tea(spell text, act text, tower uuid DEFAULT NULL::uuid)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); tc jsonb := wb.cfg('econ')->'teacups'; t wb.towers; there wb.towers;
        o record; n int := 0; today date := wb.pacific_day(now());
begin
  if w.id is null then return wb.denied(); end if;
  if not wb.allow(w.id::text, 'act', 600, interval '10 minutes') then perform wb.fail('Your apprentices need a breather. Try again in a minute.'); end if;
  t := wb.settle(w.id);
  if t.wizard_id is null then perform wb.fail('Choose where your tower will stand first.'); end if;
  if act = 'kettle' then
    -- the wizard puts the kettle on: a pot every half a minute, a little Tea right away
    if t.kettle_at > now() - make_interval(secs => (tc->>'kettle_secs')::int) then perform wb.fail('The kettle is still boiling. Give it a moment.'); end if;
    if t.tea >= 0.999 then perform wb.fail('Everyone already has a full cup.'); end if;
    -- a cup before the storm: the kettle does more while trouble is on the way
    update wb.towers set tea = least(1, tea + case when wb.dread(w.id, now()) > 0 then (tc->>'kettle_dread')::float else (tc->>'kettle')::float end),
      kettle_at = now() where wizard_id = w.id;
  elsif act = 'pot' then
    -- send a pot of Tea to a neighbour within your reach
    if tower is null or tower = w.id then perform wb.fail('Send a pot to a neighbour. Your own kettle is on the Hearth.'); end if;
    there := wb.settle(tower);
    if there.wizard_id is null then perform wb.fail('There is no tower there.'); end if;
    if sqrt(power(there.x - t.x, 2) + power(there.y - t.y, 2)) > wb.reach(w.id) then perform wb.fail('That tower is out of your reach. Mending reaches farther.'); end if;
    if t.mana < (tc->>'pot_mana')::float then perform wb.fail(format('A pot of Tea takes %s Mana to send.', tc->>'pot_mana')); end if;
    if exists (select 1 from wb.tea_pots p where p.from_id = w.id and p.to_id = tower and p.at > now() - interval '1 hour') then
      perform wb.fail('You sent them a pot within the hour. Let them drink it first.'); end if;
    update wb.towers set mana = mana - (tc->>'pot_mana')::float where wizard_id = w.id;
    update wb.towers set tea = least(1, tea + (tc->>'pot')::float) where wizard_id = tower;
    insert into wb.tea_pots (from_id, to_id) values (w.id, tower);
    insert into wb.chronicle (text, kind, wizard_id) values
      (format('In this year %s sent a pot of Tea over to the tower of %s, still warm.', w.name, (select name from wb.wizards where id = tower)), 'tower', tower);
    return wb.tower_view(tower, w.id);
  elsif act = 'party' then
    -- the Tea Room throws a party once a day: every tower in reach gets a top-up
    if not exists (select 1 from wb.floors f where f.wizard_id = w.id and f.kind = 'tearoom') then perform wb.fail('A tea party needs a Tea Room.'); end if;
    if t.party_day is not distinct from today then perform wb.fail('One tea party a day. The sandwiches need time.'); end if;
    update wb.towers set party_day = today where wizard_id = w.id;
    for o in select tw.wizard_id, wz.name from wb.towers tw join wb.wizards wz on wz.id = tw.wizard_id
             where sqrt(power(tw.x - t.x, 2) + power(tw.y - t.y, 2)) <= wb.reach(w.id) loop
      -- the host's own apprentices get twice the cheer while they are dreading something
      update wb.towers set tea = least(1, tea + (tc->>'party')::float
        * case when o.wizard_id = w.id and wb.dread(w.id, now()) > 0 then (tc->>'party_dread')::float else 1 end) where wizard_id = o.wizard_id;
      insert into wb.tea_notes (apprentice_id, day, text)
        select a.id, wb.game_day(now()), case when o.wizard_id = w.id
          then 'We threw a tea party in the Tea Room. Tiny sandwiches, and nobody fought over the last one. Almost nobody.'
          else format('Went to a tea party at %s''s Tea Room. Tiny sandwiches! I put two in my pocket for later.', w.name) end
        from wb.apprentices a where a.wizard_id = o.wizard_id and a.away_since is null;
      if o.wizard_id <> w.id then
        n := n + 1;
        insert into wb.chronicle (text, kind, wizard_id) values
          (format('In this year %s threw a tea party, and the apprentices of %s came home full of tiny sandwiches.', w.name, o.name), 'tower', o.wizard_id);
      end if;
    end loop;
    insert into wb.chronicle (text, kind, wizard_id) values (format('In this year %s threw a tea party in the Tea Room, %s', w.name,
      case n when 0 then 'and nobody else came, but the cakes were lovely.' when 1 then 'and a neighbouring tower came along.' else format('and %s neighbouring towers came along.', n) end), 'tower', w.id);
  else
    perform wb.fail('The apprentices do not understand that order.');
  end if;
  return wb.tower_view(w.id, w.id);
end $function$;
