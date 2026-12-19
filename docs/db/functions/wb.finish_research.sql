-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.finish_research(t wb.towers, w wb.wizards, at timestamp with time zone)
 RETURNS wb.towers
 LANGUAGE plpgsql
AS $function$
declare u wb.upgrades; lvl int;
begin
  if t.research is null or (t.research->>'done')::float < (t.research->>'need')::float then return t; end if;
  select * into u from wb.upgrades where key = t.research->>'key';
  lvl := coalesce((t.levels->>u.key)::int, 0) + 1;
  t.levels := jsonb_set(coalesce(t.levels, '{}'), array[u.key], to_jsonb(lvl));
  t.research := null;
  insert into wb.chronicle (at, text, kind) values (least(at, now()),
    format('In this year the scribes of %s finished a great study of %s, and %s', w.name, u.name,
      case lvl when 1 then 'everyone pretended to have read it.' when 2 then 'wrote a sequel.' else 'the sequel was better than the first.' end), 'tower');
  return t;
end $function$;
