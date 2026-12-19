-- Review fixes, Dec 19.
-- 1. A band whose towers have all gone sends the help home. A wizard who had helped against two
--    such bands only got one refund back (UPDATE ... FROM keeps one joined row per tower); now the
--    pledges are summed first.
-- 2. econ.teacups.chaos_hours has been unused since messes got levels (wb.add_mess sets the length).
create or replace function wb.invasion_tick(force boolean default false)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare v wb.invasions; b wb.bigbads; slots int; pending int; e jsonb := wb.cfg('econ'); i int; nwaves int := (wb.cfg('econ')->>'siege_waves')::int;
begin
  if not wb.towers_open() then return; end if;
  if not force and wb.clock_alive() then return; end if;   -- the clock has it
  -- one tick at a time; if another request is already ticking, this one doesn't wait for it
  if not pg_try_advisory_xact_lock(4242) then return; end if;
  -- a band whose towers have all gone (a wizard started over) wanders off, and the help sent to meet it goes home
  -- (summed first: a wizard who helped against two such bands gets both back, not just one)
  update wb.towers t set mana = t.mana + p.mana, blades = t.blades + p.blades
    from (select p.wizard_id, sum(p.mana) as mana, sum(p.blades) as blades
          from wb.pledges p join wb.invasions i on i.id = p.invasion_id
          where i.outcome is null and i.targets is not null
            and not exists (select 1 from wb.towers x where x.wizard_id = any(i.targets))
          group by p.wizard_id) p
    where p.wizard_id = t.wizard_id;
  delete from wb.invasions i where i.outcome is null and i.targets is not null
    and not exists (select 1 from wb.towers t where t.wizard_id = any(i.targets));
  for v in select * from wb.invasions where outcome is null and arrives_at <= now() order by arrives_at loop
    perform wb.resolve_invasion(v.id);
  end loop;
  for b in select * from wb.bigbads where outcome is null and arrives_at <= now() order by arrives_at loop
    -- a wave is over once its 3 minutes are up
    for i in b.done + 1 .. least(nwaves, wb.siege_wave(b) - 1) loop perform wb.resolve_wave(b.id, i); end loop;
    if wb.siege_wave(b) > nwaves then perform wb.resolve_bigbad(b.id); end if;
  end loop;
  -- one band for every five wizards who have been around
  slots := ceil((select count(*) from wb.active_towers(now())) / (e->>'wizards_per_band')::float)::int;
  select count(*) into pending from wb.invasions where outcome is null;
  while pending < slots loop
    exit when wb.schedule_attack() is null;
    pending := pending + 1;
  end loop;
  if not exists (select 1 from wb.bigbads where outcome is null) then perform wb.schedule_bigbad(); end if;
  perform wb.chat_sweep();
  perform wb.bigbad_alerts();   -- the Emergency Wizard Broadcast System
end $function$;

update wb.config set value = value #- '{teacups,chaos_hours}' where key = 'econ';
