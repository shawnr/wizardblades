-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.life_odds(wid uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$
  select case wb.tea_mood(wb.mood_now(wid))
    when 'calm' then r || jsonb_build_object('friend', (r->>'friend')::int * 3 / 2, 'love', (r->>'love')::int * 3 / 2)
    when 'jittery' then r || jsonb_build_object('feud', (r->>'feud')::int * 2, 'fad', (r->>'fad')::int * 3 / 2, 'fad_floor', (r->>'fad_floor')::int * 3 / 2)
    when 'frazzled' then r || jsonb_build_object('feud', (r->>'feud')::int * 2, 'fad', (r->>'fad')::int * 3 / 2, 'fad_floor', (r->>'fad_floor')::int * 3 / 2, 'friend', (r->>'friend')::int / 2)
    else r end
  from (select wb.cfg('life') as r) x
$function$;
