-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.odds_stale()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  -- a pledge moves the Ward: nudge the cached odds rather than make every view work out the whole world again
  if tg_argv[0] = 'bigbad' then
    update wb.odds_cache c set odds = c.odds || jsonb_build_object('power', (c.odds->>'power')::float + new.ward - old.ward,
        'ratio', ((c.odds->>'power')::float + new.ward - old.ward) / greatest(1e-9, (c.odds->>'size')::float))
      where c.kind = 'bigbad' and c.id = new.id;
    return new;
  end if;
  delete from wb.odds_cache where kind = tg_argv[0] and id = new.id;
  return new;
end $function$;
