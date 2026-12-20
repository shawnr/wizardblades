-- The Scribe: every apprentice's diary gets written, whether or not anyone opens their card.
-- Until now a page was written only when someone opened the card, and only for the last 13 game
-- days, so an apprentice nobody looked at for two real days lost those pages (and any life-story
-- milestones on them) for good. The Tomes of History are written from these pages.

-- the hourly 'apprentice-days' job: each tower's day, then everyone's pages.
-- One tower's trouble doesn't stop the rest.
CREATE OR REPLACE FUNCTION wb.sim_all()
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare wid uuid; aid bigint;
begin
  for wid in select distinct wizard_id from wb.apprentices loop
    begin
      perform wb.sim_tower(wid);
      for aid in select id from wb.apprentices where wizard_id = wid order by id loop perform wb.write_diary(aid); end loop;
    exception when others then
      raise warning 'sim_all: tower % skipped: %', wid, sqlerrm;
    end;
  end loop;
end $function$;
revoke all on function wb.sim_all() from public, anon, authenticated;

-- some things happen once in a life: a first spell, a first charm, a first blade, the Big Spell Test,
-- one's own spellbook, a proper satchel (tools/life/content.mjs, cool: ONCE)
update wb.life_events set cool = 36500
 where key in ('spell_success', 'charm_success', 'forge_first_blade', 'big_test', 'spellbook_new', 'satchel_gift');
