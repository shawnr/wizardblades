-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.refresh_odds()
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare v wb.invasions; b wb.bigbads;
begin
  delete from wb.odds_cache where true;
  for v in select * from wb.invasions where outcome is null and targets is not null loop
    insert into wb.odds_cache (kind, id, odds) values ('attack', v.id, wb.attack_odds(v));
  end loop;
  for b in select * from wb.bigbads where outcome is null and base_size is null loop
    insert into wb.odds_cache (kind, id, odds) values ('bigbad', b.id, wb.bigbad_odds(b, now()));
  end loop;
end $function$;
