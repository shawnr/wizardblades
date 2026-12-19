-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.look_clean(l jsonb)
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select jsonb_strip_nulls(jsonb_build_object('school', l->>'school', 'hat', l->>'hat', 'beard', l->>'beard', 'robe', l->>'robe', 'staff', l->>'staff',
    'skin', (l->>'skin')::int, 'hair', (l->>'hair')::int, 'face', l->>'face'))
$function$;
