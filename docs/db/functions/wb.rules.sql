-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.rules()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$
  select jsonb_build_object(
    'moods', jsonb_build_object('calm', (e#>>'{teacups,calm}')::float, 'fine', (e#>>'{teacups,fine}')::float, 'jittery', (e#>>'{teacups,jittery}')::float),
    'tidy_mana', (e->>'tidy_mana')::int,
    'help', e->'help_sizes',
    'waves', (e->>'siege_waves')::int, 'wave_minutes', (e->>'wave_minutes')::int,
    'feast_pct', round((e->>'bb_feast_pct')::numeric * 100), 'feast_hours', (e->>'bb_feast_hours')::int,
    'rally_pct', round((e->>'rally')::numeric * 100), 'rally_each_pct', round((e->>'rally_each')::numeric * 100),
    'gear', e->'gear',
    'clock', wb.cfg('clock'),
    'power', e->'power')
  from (select wb.cfg('econ') e) c
$function$;
