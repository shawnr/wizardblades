-- For the solstice opening: clear out the test wizards, keep the founder.
-- Run it by hand in the Supabase SQL editor (production), once.
-- It only touches what existed before the doors opened (2026-12-21 20:50 UTC), so anyone who
-- came through the gate after that is safe, even if this runs late.
-- One transaction: it changes nothing unless exactly one wizard named "shawnrah" exists.
begin;

do $$
begin
  if (select count(*) from wb.wizards where lower(name) = 'shawnrah') <> 1 then
    raise exception 'Expected exactly one wizard named shawnrah. Nothing was changed.';
  end if;
end $$;

-- test threats: anything forecast before the doors opened, or aimed at a tower that is leaving
delete from wb.invasions where warned_at < '2026-12-21 20:50:00+00' or targets && array(select id from wb.wizards where lower(name) <> 'shawnrah' and created_at < '2026-12-21 20:50:00+00');
delete from wb.bigbads where forecast_at < '2026-12-21 20:50:00+00';
delete from wb.odds_cache where at < '2026-12-21 20:50:00+00';

-- test notices, and world history (the founder's own notices and tower log stay)
delete from wb.posts where created_at < '2026-12-21 20:50:00+00'
  and (wizard_id is null or wizard_id in (select id from wb.wizards where lower(name) <> 'shawnrah' and created_at < '2026-12-21 20:50:00+00'));
delete from wb.chronicle where at < '2026-12-21 20:50:00+00'
  and (wizard_id is null or wizard_id not in (select id from wb.wizards) or wizard_id in (select id from wb.wizards where lower(name) <> 'shawnrah' and created_at < '2026-12-21 20:50:00+00'));

-- titles held by the wizards who are leaving (or already left) go back in the Hourglass
update wb.titles set used_by = null, used_at = null, hold = null, held_until = null
  where used_at is not null and (used_by is null or used_by in (select id from wb.wizards where lower(name) <> 'shawnrah' and created_at < '2026-12-21 20:50:00+00'));

-- unsent test emails, and rate-limit counters
delete from wb.outbox where sent_at is null and created_at < '2026-12-21 20:50:00+00';
delete from wb.limits where true;

-- the wizards go last, with their tower, floors, apprentices, letters, tomes and email
-- (the same cascade as a player choosing to leave)
delete from wb.wizards where lower(name) <> 'shawnrah' and created_at < '2026-12-21 20:50:00+00';

commit;

select name, title, created_at from wb.wizards order by created_at;   -- shawnrah, plus anyone who joined since the doors opened
