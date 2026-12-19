-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.tea_duty(t wb.towers, d date)
 RETURNS wb.towers
 LANGUAGE plpgsql
AS $function$
declare a wb.apprentices; tc jsonb := wb.cfg('econ')->'teacups'; line text;
begin
  if t.duty_day is not distinct from d then return t; end if;
  t.duty_day := d; t.duty_mult := 1; t.duty_id := null;
  select * into a from wb.apprentices x where x.wizard_id = t.wizard_id and x.away_since is null
    order by abs(hashtext(t.wizard_id::text || d::text || 'kettle' || x.id)) limit 1;
  if a.id is null then return t; end if;
  t.duty_id := a.id;
  if a.strength = 'makes excellent tea' then
    t.duty_mult := (tc->>'duty_good')::float;
    line := 'My turn on the kettle. I make excellent tea, and today everyone said so out loud.';
  elsif a.weakness = 'clumsy with teacups' then
    t.duty_mult := (tc->>'duty_bad')::float;
    line := 'My turn on the kettle. Two cups broke. Possibly three. Nobody is counting, except everyone.';
  elsif a.goal = 'being trusted with the good teapot' then
    line := 'My turn on the kettle. I was very nearly trusted with the good teapot. Very nearly.';
  elsif a.fear = 'cold tea' then
    line := 'My turn on the kettle. I boiled it twice to be safe. Nobody drinks cold tea on my watch.';
  else
    line := (array['My turn on the kettle. I made it too strong on purpose. Nobody complained to my face.',
                   'My turn on the kettle. I warmed the pot first, like you are meant to. Nobody noticed. I noticed.',
                   'My turn on the kettle. Somebody asked for it milky. Somebody else asked for it to be soup. I said no.',
                   'My turn on the kettle. I hummed the whole time. The kettle hummed back.',
                   'My turn on the kettle. Ran out of cups and served the last few in bowls. Everyone felt very fancy.'])
            [1 + wb.pick(a.id || d::text || 'kl', 5)];
  end if;
  insert into wb.tea_notes (apprentice_id, day, text) values (a.id, wb.game_day(now()), line);   -- the diary runs on game days
  return t;
end $function$;
