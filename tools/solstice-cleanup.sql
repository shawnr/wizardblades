-- Before the doors open on the solstice: clear out test wizards, keep the founder.
-- Run it by hand in the Supabase SQL editor (production), once, before 2026-12-21 20:50 UTC.
-- Everything happens in one transaction; it stops without changing anything unless
-- exactly one wizard named "shawnrah" exists.
begin;

do $$
begin
  if (select count(*) from wb.wizards where lower(name) = 'shawnrah') <> 1 then
    raise exception 'Expected exactly one wizard named shawnrah. Nothing was changed.';
  end if;
end $$;

-- titles held by the wizards who are leaving go back in the Hourglass
update wb.titles t set used_by = null, used_at = null, hold = null, held_until = null
  where t.used_at is not null and (t.used_by is null or t.used_by in (select id from wb.wizards where lower(name) <> 'shawnrah'));

-- every other wizard goes, with their tower, floors, apprentices, letters and email
-- (the same cascade as a player choosing to leave)
delete from wb.wizards where lower(name) <> 'shawnrah';

-- test notices, test history and test threats
delete from wb.posts where wizard_id is null or wizard_id not in (select id from wb.wizards);
delete from wb.chronicle where wizard_id is null or wizard_id not in (select id from wb.wizards);
delete from wb.invasions where true;
delete from wb.bigbads where true;
delete from wb.limits where true;   -- rate-limit counters

select name, title from wb.wizards;   -- should list only shawnrah
commit;
