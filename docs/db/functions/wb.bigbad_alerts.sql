-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.bigbad_alerts()
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare b wb.bigbads; v wb.bigbad_variants; k wb.bigbad_kinds; adv text; head text := E'*** EMERGENCY WIZARD BROADCAST SYSTEM ***\n';
        link text := E'\n\nhttps://wizardblades.com/play/';
begin
  for b in select * from wb.bigbads x where x.drill_by is null and not x.drill
             and (x.outcome is not null and not 'result' = any(x.alerted)
                  or x.outcome is null and x.arrives_at > now() and (not 'forecast' = any(x.alerted) or not 'hour' = any(x.alerted) and x.arrives_at <= now() + interval '1 hour'))
           for update skip locked loop
    v := wb.bb_words(b);
    select * into k from wb.bigbad_kinds where key = v.kind;
    select text into adv from wb.alert_advice order by random() limit 1;
    if b.outcome is not null then
      perform wb.send_alert('result',
        case b.outcome when 'rout' then 'ALL CLEAR: ' when 'standoff' then 'STAND DOWN (MOSTLY): ' else 'CLEAN-UP IN AISLE EVERYWHERE: ' end || v.name,
        head || case b.outcome when 'rout' then E'ALL CLEAR. The danger has passed.\n\n' || format(v.rout, coalesce((select name from wb.wizards where id = b.hero), 'Nobody in particular'))
                                    || format(E'\n\nEvery wizard who was around gets extra Mana, Lore and Odd Things, and a victory feast: every floor works %s%% better for %s hours.', round((wb.cfg('econ')->>'bb_feast_pct')::numeric * 100), wb.cfg('econ')->>'bb_feast_hours')
                               when 'standoff' then E'STAND DOWN. Nobody won, but nobody minded much.\n\n' || v.standoff
                                    || E'\n\nEvery wizard who was around gets the usual Mana and a few Odd Things, and one floor left Untidy.'
                               else E'THE BIG BAD GOT THE BETTER OF US.\n\n' || v.mess
                                    || E'\n\nEvery wizard who was around gets a little Mana and a mess to tidy. Mops are in the cupboard.' end
             || E'\n\nCome and see the replay:' || link);
      update wb.bigbads set alerted = alerted || array['forecast', 'hour', 'result'] where id = b.id;
    elsif b.arrives_at <= now() + interval '1 hour' then
      perform wb.send_alert('hour', 'ONE HOUR WARNING: ' || v.name,
        head || format(E'THIS IS NOT A DRILL. %s arrives in about an hour, on %s.\n\n%s\n\nThe siege lasts %s minutes. Its heralds turn up first, and the Big Bad itself lands %s minutes in, so there is time to put the kettle on and come running. Your plan casts its spells even if you look away, and wizards who are there can tap spells again each time they come back. The siege chat is open.\n\n%s',
                       v.name, wb.alert_time(b.arrives_at), k.hint, wb.rules()->>'siege_minutes', wb.rules()->>'boss_minutes', adv) || link);
      update wb.bigbads set alerted = alerted || array['forecast', 'hour'] where id = b.id;
    else
      perform wb.send_alert('forecast', 'EMERGENCY WIZARD BROADCAST: ' || v.name || ' forecast',
        head || format(E'THIS IS NOT A DRILL. %s is forecast for %s.\n\n%s\n\n%s\n\nPledge Mana to the Ward, plan your spells, and tell your friends.',
                       v.name, wb.alert_time(b.arrives_at), k.hint, adv) || link
             || E'\n\nThis has been a test of the Emergency Wizard Broadcast System. Had this been an actual emergency, you would have been told to put the kettle on. It is an actual emergency. Put the kettle on.');
      update wb.bigbads set alerted = alerted || array['forecast'] where id = b.id;
    end if;
  end loop;
end $function$;
