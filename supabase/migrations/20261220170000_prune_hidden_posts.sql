-- The nightly prune also clears Notice Board posts that stayed hidden for 30 days (Shawn's review-doc
-- note: clear "deleted things" after 30 days). Three flags hide a post until the founder decides; one
-- left hidden for the whole window is treated as removed. Its flags go with it (cascade).
CREATE OR REPLACE FUNCTION wb.prune(upto timestamp with time zone DEFAULT now())
 RETURNS jsonb
 LANGUAGE plpgsql
AS $function$
declare k jsonb := wb.cfg('keep'); keep interval; gcut date; today date; n int; out jsonb := '{}';
begin
  keep := make_interval(days => coalesce((k->>'days')::int, 30));
  gcut := wb.game_day(upto - keep);   -- apprentice records are dated by game day
  today := wb.game_day(upto);

  -- apprentices' pages, unless an event on the page is still on its cooldown
  delete from wb.diary d where d.day < gcut
    and d.day < today - coalesce((select max(e.cool) from wb.life_events e where e.key = any(d.keys)), 0);
  get diagnostics n = row_count; out := out || jsonb_build_object('diary', n);
  delete from wb.tea_notes t where t.day < gcut;
  get diagnostics n = row_count; out := out || jsonb_build_object('tea_notes', n);
  -- the first day of a fad is how an apprentice knows they've had it before
  delete from wb.life_marks m where m.day < gcut and not (m.kind = 'fad' and m.step = 1);
  get diagnostics n = row_count; out := out || jsonb_build_object('life_marks', n);
  delete from wb.app_visits v where v.day < gcut;
  get diagnostics n = row_count; out := out || jsonb_build_object('app_visits', n);
  delete from wb.app_visit_days v where v.day < gcut;
  get diagnostics n = row_count; out := out || jsonb_build_object('app_visit_days', n);
  delete from wb.dances x where x.day < gcut;
  get diagnostics n = row_count; out := out || jsonb_build_object('dances', n);
  delete from wb.tower_days x where x.day < gcut;
  get diagnostics n = row_count; out := out || jsonb_build_object('tower_days', n);

  -- a tower's own news: the newest lines stay, and the line where it was founded
  delete from wb.chronicle c where c.at < upto - keep and c.kind in ('tower', 'apprentice', 'heart')
    and c.id not in (select x.id from (select y.id, row_number() over (partition by y.wizard_id order by y.at desc, y.id desc) rn
                                       from wb.chronicle y where y.kind in ('tower', 'apprentice', 'heart')) x
                     where x.rn <= coalesce((k->>'tower_log')::int, 20));
  get diagnostics n = row_count; out := out || jsonb_build_object('tower_log', n);

  -- letters the crows carried (or gave up on), dead Spells of Return, spent gifts and pranks
  delete from wb.outbox o where coalesce(o.sent_at, o.created_at) < upto - keep and (o.sent_at is not null or o.attempts >= 5);
  get diagnostics n = row_count; out := out || jsonb_build_object('outbox', n);
  delete from wb.rekeys r where r.expires_at < upto - keep;
  get diagnostics n = row_count; out := out || jsonb_build_object('rekeys', n);
  delete from wb.sent_items s where s.until < upto - keep;
  get diagnostics n = row_count; out := out || jsonb_build_object('sent_items', n);
  delete from wb.tea_chaos_seen s where s.at < upto - keep;
  get diagnostics n = row_count; out := out || jsonb_build_object('tea_chaos_seen', n);

  -- Notice Board posts hidden by flags and never put back
  delete from wb.posts p where p.hidden and p.created_at < upto - keep;
  get diagnostics n = row_count; out := out || jsonb_build_object('hidden_posts', n);

  -- the tap-by-tap detail of long-settled battles (the results, raids and Chronicle lines stay)
  delete from wb.strikes s using wb.invasions i where i.id = s.invasion_id and i.resolved_at < upto - keep;
  get diagnostics n = row_count; out := out || jsonb_build_object('strikes', n);
  delete from wb.siege_casts s using wb.bigbads b where b.id = s.bigbad_id and b.outcome is not null and b.arrives_at < upto - keep;
  get diagnostics n = row_count; out := out || jsonb_build_object('siege_casts', n);
  -- the founder's practice battles are not history at all
  delete from wb.invasions i where i.drill and i.resolved_at < upto - keep;
  get diagnostics n = row_count; out := out || jsonb_build_object('drill_bands', n);
  delete from wb.bigbads b where b.drill_by is not null and b.outcome is not null and b.arrives_at < upto - keep;
  get diagnostics n = row_count; out := out || jsonb_build_object('drill_bigbads', n);
  return out;
end $function$;

revoke all on function wb.prune(timestamptz) from public, anon, authenticated;
