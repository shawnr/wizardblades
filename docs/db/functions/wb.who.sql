-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.who(spell text)
 RETURNS wb.wizards
 LANGUAGE plpgsql
AS $function$
declare w wb.wizards; ip text := wb.client();
begin
  if (select count(*) from wb.actions a where a.action = 'badspell' and a.who = ip and a.at > now() - interval '1 hour') >= 20 then
    perform set_config('wb.denied', 'Too many wrong spells. The door will listen again in an hour.', true); return w;
  end if;
  if not wb.allow(ip, 'spell', 3000, interval '1 hour') then
    perform set_config('wb.denied', 'The tower door is resting. Try again in a little while.', true); return w;
  end if;
  select * into w from wb.wizards where spell_hash = wb.sha(lower(regexp_replace(trim(coalesce(spell, '')), '\s+', ' ', 'g')));
  if w.id is null then
    insert into wb.actions (who, action) values (ip, 'badspell');
    perform set_config('wb.denied', 'That spell opens no door here.', true); return w;
  end if;
  update wb.wizards set last_seen = now() where id = w.id;
  insert into wb.visits (wizard_id, day) values (w.id, wb.pacific_day(now())) on conflict do nothing;   -- floors grow with the days you show up
  perform set_config('wb.wizard', w.id::text, true);   -- the chronicle notes whose doing it was
  return w;
end $function$;
