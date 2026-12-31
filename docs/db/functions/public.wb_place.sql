-- callable by: anon
CREATE OR REPLACE FUNCTION public.wb_place(spell text, x integer, y integer)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); gap int := (wb.cfg('plot_gap') #>> '{}')::int; nm text;
begin
  if w.id is null then return wb.denied(); end if;
  if exists (select 1 from wb.towers where wizard_id = w.id) then perform wb.fail('Your tower is already rooted. Towers do not move (yet).'); end if;
  if ((wb_place.x - 800) / 620.0)^2 + ((wb_place.y - 470) / 340.0)^2 > 0.82 then perform wb.fail('That spot is in the sea. Lovely, but damp.'); end if;
  if wb_place.y < 260 and wb_place.x > 500 and wb_place.x < 1160 then perform wb.fail('The mountains are taken. By the mountains.'); end if;
  if exists (select 1 from jsonb_array_elements(coalesce(wb.cfg('held_spots'), '[]')) h
             where sqrt((((h->>'x')::float - wb_place.x)^2 + ((h->>'y')::float - wb_place.y)^2)) < (h->>'r')::float) then
    perform wb.fail('That patch is being kept for everyone. Nobody has said what for yet.'); end if;
  select w2.name into nm from wb.towers t join wb.wizards w2 on w2.id = t.wizard_id
    where sqrt(((t.x - wb_place.x)^2 + (t.y - wb_place.y)^2)::float) < gap limit 1;
  if nm is not null then perform wb.fail(format('Too close to %s''s garden. Everyone needs a little space.', nm)); end if;
  insert into wb.towers (wizard_id, x, y) values (w.id, wb_place.x, wb_place.y);
  insert into wb.chronicle (text, kind) values (format('%s raised scaffolding on the map and hung a lantern on it. The neighbours were curious.', w.name), 'place');
  return json_build_object('x', wb_place.x, 'y', wb_place.y);
end $function$;
