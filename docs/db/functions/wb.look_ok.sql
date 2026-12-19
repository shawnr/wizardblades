-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.look_ok(l jsonb)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select coalesce((l->>'school') in ('fire','hedge','seeing','trickery','weather')
     and (l->>'hat') in ('cone','bent','wide','hood','crown')
     and (l->>'beard') in ('long','forked','short','none')
     and (l->>'robe') in ('bell','slim','cloak')
     and (l->>'staff') in ('orb','crook','crystal')
     and (l->'skin' is null or (jsonb_typeof(l->'skin') = 'number' and (l->>'skin') in ('0','1','2','3','4')))
     and (l->'hair' is null or (jsonb_typeof(l->'hair') = 'number' and (l->>'hair') in ('0','1','2','3','4')))
     and (l->'face' is null or (l->>'face') in ('lit','shadow')), false)
$function$;
