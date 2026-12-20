-- callable by: anon, public
CREATE OR REPLACE FUNCTION public.wb_pour(spell text, attack bigint)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); e jsonb := wb.cfg('econ'); p jsonb := wb.cfg('econ')#>'{gear,pour}'; t wb.towers; v wb.invasions;
        g jsonb; pots int; who bigint; lines jsonb;
begin
  if w.id is null then return wb.denied(); end if;
  if not wb.allow(w.id::text, 'act', 600, interval '10 minutes') then perform wb.fail('Your apprentices need a breather. Try again in a minute.'); end if;
  perform wb.invasion_tick();
  t := wb.settle(w.id);
  if t.wizard_id is null then perform wb.fail('Choose where your tower will stand first.'); end if;
  select * into v from wb.invasions where id = attack for update;
  if v.id is null or v.outcome is not null then perform wb.fail('That fight is already over.'); end if;
  if not wb.sees_attack(w.id, v) then perform wb.fail('Nobody can see that band yet.'); end if;
  if not (w.id = any(v.targets)) then perform wb.fail('That band is not coming for you. Keep the tea for your own doorstep.'); end if;
  if exists (select 1 from wb.pours x where x.invasion_id = v.id and x.wizard_id = w.id) then perform wb.fail('The tea is already poured. Any more and the cups would start a band of their own.'); end if;
  pots := (p->>'pots')::int;
  g := wb.gear_fit(t.gear, t.blades);
  if coalesce((g->>'tea')::float, 0) < pots then perform wb.fail(format('You need %s pots of dangerously bitter tea on the racks. A Kitchen, Tea Room or Pantry stews it.', pots)); end if;
  g := g || jsonb_build_object('tea', (g->>'tea')::float - pots);
  update wb.towers set blades = greatest(0, blades - pots), gear = g where wizard_id = w.id;
  insert into wb.pours (invasion_id, wizard_id, pots) values (v.id, w.id, pots);
  delete from wb.odds_cache where kind = 'attack' and id = v.id;   -- the odds change now, not at the next refresh
  -- somebody always tastes it
  select a.id into who from wb.apprentices a where a.wizard_id = w.id and a.away_since is null order by random() limit 1;
  lines := p->'diary';
  if who is not null and jsonb_array_length(lines) > 0 then
    insert into wb.tea_notes (apprentice_id, day, text) values (who, wb.game_day(now()), lines->>(floor(random() * jsonb_array_length(lines)))::int);
  end if;
  return wb.attacks_view(w.id);
end $function$;
