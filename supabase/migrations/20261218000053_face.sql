-- The wizard's face: lit (the default) or shadowed under the hat with glowing eyes (Shawn, Dec 18:
-- "they look cool but kind of evil"). Optional; a look without it is lit. Joining and the Wardrobe
-- keep it through wb.look_clean.
create or replace function wb.look_ok(l jsonb) returns boolean language sql immutable as $$
  select coalesce((l->>'school') in ('fire','hedge','seeing','trickery','weather')
     and (l->>'hat') in ('cone','bent','wide','hood','crown')
     and (l->>'beard') in ('long','forked','short','none')
     and (l->>'robe') in ('bell','slim','cloak')
     and (l->>'staff') in ('orb','crook','crystal')
     and (l->'skin' is null or (jsonb_typeof(l->'skin') = 'number' and (l->>'skin') in ('0','1','2','3','4')))
     and (l->'hair' is null or (jsonb_typeof(l->'hair') = 'number' and (l->>'hair') in ('0','1','2','3','4')))
     and (l->'face' is null or (l->>'face') in ('lit','shadow')), false)
$$;
create or replace function wb.look_clean(l jsonb) returns jsonb language sql immutable as $$
  select jsonb_strip_nulls(jsonb_build_object('school', l->>'school', 'hat', l->>'hat', 'beard', l->>'beard', 'robe', l->>'robe', 'staff', l->>'staff',
    'skin', (l->>'skin')::int, 'hair', (l->>'hair')::int, 'face', l->>'face'))
$$;
