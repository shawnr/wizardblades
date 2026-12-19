-- callable by: anon
CREATE OR REPLACE FUNCTION public.wb_shop(spell text, item text, tower uuid DEFAULT NULL::uuid)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); mine wb.towers; there wb.towers; i wb.shop_items; price int; ef jsonb; who bigint; whon text;
        pname text; extra text := ''; r double precision; tgt uuid;
begin
  if w.id is null then return wb.denied(); end if;
  if not wb.towers_open() then perform wb.fail('The towers have not risen yet.'); end if;
  mine := wb.settle(w.id);
  if mine.wizard_id is null then perform wb.fail('Choose where your tower will stand first.'); end if;
  if not wb.allow(w.id::text, 'shop', 60, '1 hour') then perform wb.fail('The shopkeeper needs a little sit-down. Try again later.'); end if;
  select * into i from wb.shop_items s where s.key = wb_shop.item;
  if i.key is null then perform wb.fail('The shop has never heard of that.'); end if;
  -- the Joke Shop's pranks need one in your own tower
  if i.effect ? 'needs' and not exists (select 1 from wb.floors f where f.wizard_id = w.id and f.kind = i.effect->>'needs') then
    perform wb.fail(format('That one needs a %s in your tower.', wb.floor_name(i.effect->>'needs')));
  end if;
  price := wb.shop_price(i.price, wb.tower_stats(w.id));
  ef := i.effect;
  if i.kind = 'decoration' then
    if exists (select 1 from wb.decor d where d.wizard_id = w.id and d.key = i.key) then perform wb.fail('Your tower already has one.'); end if;
    if mine.odd < price then perform wb.fail(format('That costs %s Odd Things.', price)); end if;
    insert into wb.decor (wizard_id, key) values (w.id, i.key);
    update wb.towers set odd = odd - price where wizard_id = w.id;
    return wb.tower_view(w.id, w.id);
  end if;
  -- pranks and gifts go to another wizard
  if tower is null or tower = w.id then perform wb.fail('Pranks and gifts are for other wizards.'); end if;
  select * into there from wb.towers t where t.wizard_id = tower;
  if there.wizard_id is null then perform wb.fail('There is no tower there.'); end if;
  if i.kind = 'prank' then
    if (select z.no_pranks from wb.wizards z where z.id = tower) then perform wb.fail('A No Pranks gnome stands guard here. Send a gift instead.'); end if;
    if not wb.prank_ready(w.id) then perform wb.fail('One prank a day. Your next one is ready tomorrow.'); end if;
    if exists (select 1 from wb.sent_items s where s.to_id = tower and s.item = i.key and s.until > now()) then
      perform wb.fail('They already have one of those. Try something else.');
    end if;
  end if;
  if mine.odd < price then perform wb.fail(format('That costs %s Odd Things.', price)); end if;
  there := wb.settle(tower);   -- what they made before it arrived, at the old rates
  update wb.towers set odd = odd - price where wizard_id = w.id;
  insert into wb.sent_items (item, from_id, to_id, until) values (i.key, w.id, tower, now() + make_interval(hours => coalesce((ef->>'hours')::int, 0)));
  -- what it does right away
  if ef ? 'give' then
    update wb.towers set mana = mana + coalesce((ef#>>'{give,mana}')::float, 0), lore = lore + coalesce((ef#>>'{give,lore}')::float, 0),
      blades = blades + coalesce((ef#>>'{give,blades}')::float, 0) where wizard_id = tower;
  end if;
  if ef ? 'tea' then update wb.towers set tea = greatest(tea, (ef->>'tea')::float) where wizard_id = tower; end if;
  if ef ? 'tea_up' then update wb.towers set tea = least(1, tea + (ef->>'tea_up')::float) where wizard_id = tower; end if;
  if ef ? 'decor' then insert into wb.decor (wizard_id, key) values (tower, ef->>'decor') on conflict do nothing; end if;
  if ef ? 'crate' then
    r := random();
    if r < 0.34 then extra := (60 + floor(random() * 61))::int || ' Mana'; update wb.towers set mana = mana + split_part(extra, ' ', 1)::int where wizard_id = tower;
    elsif r < 0.67 then extra := (20 + floor(random() * 21))::int || ' Lore'; update wb.towers set lore = lore + split_part(extra, ' ', 1)::int where wizard_id = tower;
    else extra := (8 + floor(random() * 8))::int || ' Blades'; update wb.towers set blades = blades + split_part(extra, ' ', 1)::int where wizard_id = tower; end if;
  end if;
  -- an apprentice of theirs takes it to heart
  if ef ? 'pet' or ef ? 'diary' then
    select a.id, a.name into who, whon from wb.apprentices a where a.wizard_id = tower and a.away_since is null order by random() limit 1;
    if who is not null and ef ? 'pet' then
      pname := ef->'pet'->'names'->>(floor(random() * jsonb_array_length(ef->'pet'->'names')))::int;
      insert into wb.pets (apprentice_id, kind, name, from_id) values (who, ef#>>'{pet,kind}', pname, w.id);
      insert into wb.tea_notes (apprentice_id, day, text) values (who, wb.pacific_day(now()),
        format('A present came from %s today: %s. I have called it %s.', w.name,
          case ef#>>'{pet,kind}' when 'frog' then 'a frog' when 'cat' then 'a cat, or rather I came with the cat' else 'a very good stick' end, pname));
      extra := whon;
    elsif who is not null then
      insert into wb.tea_notes (apprentice_id, day, text) values (who, wb.pacific_day(now()), ef->>'diary');
    end if;
    if extra = '' then extra := 'somebody'; end if;
  end if;
  -- their tower log hears of it
  if ef ? 'forecast' then
    insert into wb.chronicle (text, kind, wizard_id) values ((select f.text from wb.fake_forecasts f order by random() limit 1), 'tower', tower);
  end if;
  if i.log is not null then
    insert into wb.chronicle (text, kind, wizard_id) values ('In this year ' || format(i.log, w.name, extra), 'tower', tower);
  end if;
  return wb.tower_view(tower, w.id);
end $function$;
