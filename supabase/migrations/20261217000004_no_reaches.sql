-- The world is just "the map" now (Shawn, Dec 16): no more "the Reaches" in anything
-- a player reads. Functions that write chronicle lines or letters are rewritten in
-- place, the chronicle so far is reworded, and the one title that named the place
-- gets a new name (wizards who rolled it keep it, renamed).

do $$
declare r record; d text;
begin
  for r in select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname in ('wb', 'public') and p.prokind = 'f' and pg_get_functiondef(p.oid) like '%Reaches%'
  loop
    d := pg_get_functiondef(r.oid);
    d := replace(d, 'came into the Reaches', 'came into the world');
    d := replace(d, 'raised scaffolding in the Reaches', 'raised scaffolding on the map');
    d := replace(d, 'waiting for you in the Reaches', 'waiting for you at your tower');
    d := replace(d, 'wandered out of the Reaches', 'wandered off the map');
    d := replace(d, 'the Muddled Reaches', 'the Muddled Marsh');
    d := replace(d, 'the Reaches', 'the world');
    execute d;
  end loop;
end $$;

update wb.chronicle set text = replace(replace(replace(replace(replace(text,
  'came into the Reaches', 'came into the world'),
  'raised scaffolding in the Reaches', 'raised scaffolding on the map'),
  'wandered out of the Reaches', 'wandered off the map'),
  'the Muddled Reaches', 'the Muddled Marsh'),
  'the Reaches', 'the world')
where text like '%Reaches%';

insert into wb.titles (title, used_by, used_at, hold, held_until)
  select 'of the Muddled Marsh', used_by, used_at, null, null from wb.titles where title = 'of the Muddled Reaches'
  on conflict (title) do nothing;
update wb.wizards set title = 'of the Muddled Marsh' where title = 'of the Muddled Reaches';
delete from wb.titles where title = 'of the Muddled Reaches';
