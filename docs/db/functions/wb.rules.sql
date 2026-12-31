-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.rules()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$
  select jsonb_build_object(
    'moods', jsonb_build_object('calm', (e#>>'{teacups,calm}')::float, 'fine', (e#>>'{teacups,fine}')::float, 'jittery', (e#>>'{teacups,jittery}')::float),
    'tidy_mana', (e->>'tidy_mana')::int,
    'help', '[]'::jsonb,   -- for tabs opened before each band carried its own price (wb.help_offer)
    'waves', (e->>'siege_waves')::int, 'herald_waves', (e->>'herald_waves')::int, 'boss_bars', (e->>'siege_waves')::int - (e->>'herald_waves')::int,
    'siege_minutes', round(wb.wave_start((e->>'siege_waves')::int + 1)::numeric / 60)::int, 'boss_minutes', round(wb.wave_start((e->>'herald_waves')::int + 1)::numeric / 60)::int,
    'bonus_max', (e#>>'{bonus,max}')::int, 'bonus_odd', (e#>>'{bonus,odd_every}')::int,
    'feast_pct', round((e->>'bb_feast_pct')::numeric * 100), 'feast_hours', (e->>'bb_feast_hours')::int,
    'rally_pct', round((e->>'rally')::numeric * 100), 'rally_each_pct', round((e->>'rally_each')::numeric * 100),
    'gear', e->'gear',
    'clock', wb.cfg('clock'),
    'power', e->'power',
    -- numbers the page prints in its own words (CLAUDE.md rule 11)
    'stat_k', (e->>'stat_k')::float, 'rout_at', (e->>'rout_at')::float, 'standoff_at', (e->>'standoff_at')::float,
    'attack_warn_minutes', (e->>'attack_warn_minutes')::int, 'chat_after_minutes', (e->>'chat_after_minutes')::int,
    'floors_per_defense', (e->>'floors_per_defense')::int, 'plot_gap', (wb.cfg('plot_gap') #>> '{}')::int,
    'attack_live_minutes', round((e->>'attack_live_s')::numeric / 60)::int, 'band_max_towers', (e->>'band_max_towers')::int,
    'rally_cap', (e->>'rally_cap')::int,
    -- visit days until a floor reaches level 5 (wb.level_for)
    'level5_days', ceil(5 ^ (e->>'level_exp')::numeric - 0.5)::int)
  from (select wb.cfg('econ') e) c
$function$;
