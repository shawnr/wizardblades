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
    'power', e->'power',
    -- numbers the page prints in its own words (CLAUDE.md rule 11)
    'stat_k', (e->>'stat_k')::float, 'rout_at', (e->>'rout_at')::float, 'standoff_at', (e->>'standoff_at')::float,
    'attack_warn_minutes', (e->>'attack_warn_minutes')::int, 'chat_after_minutes', (e->>'chat_after_minutes')::int,
    'floors_per_defense', (e->>'floors_per_defense')::int, 'plot_gap', (wb.cfg('plot_gap') #>> '{}')::int)
  from (select wb.cfg('econ') e) c
$function$;
