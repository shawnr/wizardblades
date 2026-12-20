-- callable by: service_role
CREATE OR REPLACE FUNCTION public.wb_tome_claim(spell text, tower uuid, year integer, month integer)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
#variable_conflict use_column
declare w wb.wizards := wb.who(spell); k jsonb := wb.cfg('tomes'); a wb.annals; c wb.tome_chapters; prev text;
begin
  if w.id is null then return wb.denied(); end if;
  select * into a from wb.annals x where x.wizard_id = tower and x.year = wb_tome_claim.year and x.month = wb_tome_claim.month;
  if a.wizard_id is null then perform wb.fail('That month has not been written up yet.'); end if;
  select * into c from wb.tome_chapters x where x.wizard_id = tower and x.year = wb_tome_claim.year and x.month = wb_tome_claim.month;
  if c.wizard_id is not null then return json_build_object('done', true, 'title', c.title, 'prose', c.prose); end if;
  if exists (select 1 from wb.tome_claims x where x.wizard_id = tower and x.year = wb_tome_claim.year and x.month = wb_tome_claim.month
             and x.at > now() - make_interval(mins => coalesce((k->>'claim_minutes')::int, 4))) then
    return json_build_object('busy', true);
  end if;
  if not wb.allow(w.id::text, 'tome_write', coalesce((k->>'per_hour')::int, 40), interval '1 hour') then
    perform wb.fail('The Archivist has written enough for one hour. Try again later.');
  end if;
  insert into wb.tome_claims (wizard_id, year, month) values (tower, wb_tome_claim.year, wb_tome_claim.month)
  on conflict (wizard_id, year, month) do update set at = now();
  -- how last month ended, so the story carries on
  select right(x.prose, 2500) into prev from wb.tome_chapters x where x.wizard_id = tower
    and (x.year, x.month) < (wb_tome_claim.year, wb_tome_claim.month) order by x.year desc, x.month desc limit 1;
  return json_build_object('notes', a.notes, 'year', a.year, 'month', a.month, 'previous', prev,
    'clock', json_build_object('base', wb.cfg('clock')->>'base', 'year', coalesce((wb.cfg('clock')->>'year')::int, 1)),
    'gentle', (select z.gentle from wb.wizards z where z.id = tower),
    'model', k->>'model', 'effort', k->>'effort', 'max_tokens', (k->>'max_tokens')::int, 'words', k->'words');
end $function$;
