-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.who(spell text)
 RETURNS wb.wizards
 LANGUAGE plpgsql
AS $function$
declare w wb.wizards; ip text := wb.client(); h text; back jsonb := wb.cfg('econ')->'welcome';
begin
  if wb.hits(ip, 'badspell', interval '1 hour') >= 20 then
    perform set_config('wb.denied', 'Too many wrong spells. The door will listen again in an hour.', true); return w;
  end if;
  -- a whole house or school can share one address: the address gets a wide budget, each wizard their own
  if not wb.allow(ip, 'spell', 30000, interval '1 hour') then
    perform set_config('wb.denied', 'The tower door is resting. Try again in a little while.', true); return w;
  end if;
  h := wb.sha(lower(regexp_replace(trim(coalesce(spell, '')), '\s+', ' ', 'g')));
  select * into w from wb.wizards where spell_hash = h;
  if w.id is null then
    -- an old tab asking with the same stale spell over and over counts once, so it can't lock the house out
    if wb.hits(ip, 'bad:' || left(h, 16), interval '1 hour') = 0 then perform wb.hit(ip, 'badspell', interval '1 hour'); end if;
    perform wb.hit(ip, 'bad:' || left(h, 16), interval '1 hour');
    perform set_config('wb.denied', 'That spell opens no door here.', true); return w;
  end if;
  if not wb.allow(w.id::text, 'spell', 3000, interval '1 hour') then
    perform set_config('wb.denied', 'The tower door is resting. Try again in a little while.', true); w := null; return w;
  end if;
  -- back after days away: note since when, for the welcome (wb.welcome), and have the next few bands go easy
  if w.last_seen < now() - make_interval(days => (back->>'days')::int) then
    update wb.wizards x set away_from = x.last_seen, back_at = now() where x.id = w.id and x.last_seen = w.last_seen and exists (select 1 from wb.towers t where t.wizard_id = x.id);
    if found then   -- (nothing is on its way to somebody who was away, so no odds to work out again)
      update wb.towers set threat = greatest((wb.cfg('econ')#>>'{threat_track,min}')::float, threat * (back->>'easy')::float) where wizard_id = w.id;
    end if;
  end if;
  update wb.wizards set last_seen = now() where id = w.id;
  insert into wb.visits (wizard_id, day) values (w.id, wb.pacific_day(now())) on conflict do nothing;   -- floors grow with the days you show up
  perform set_config('wb.wizard', w.id::text, true);   -- the chronicle notes whose doing it was
  return w;
end $function$;
