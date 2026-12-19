-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.restart_tower(wid uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t wb.towers; nm text;
begin
  select * into t from wb.towers where wizard_id = wid for update;
  if t.wizard_id is null then return; end if;
  select name into nm from wb.wizards where id = wid;

  -- what belongs to the old tower: floors, apprentices (and their lives, diaries, bonds,
  -- pets, tea notes), defenses and tower days all cascade from the tower row
  delete from wb.towers where wizard_id = wid;

  -- what the wizard did from the old tower
  delete from wb.pledges where wizard_id = wid;
  delete from wb.raids where wizard_id = wid;
  delete from wb.bigbad_pledges where wizard_id = wid;
  delete from wb.bigbad_raids where wizard_id = wid;
  delete from wb.siege_casts where wizard_id = wid;
  delete from wb.siege_seen where wizard_id = wid;
  delete from wb.plans where wizard_id = wid;
  delete from wb.visits where wizard_id = wid;
  delete from wb.decor where wizard_id = wid;
  delete from wb.tea_chaos_seen where wizard_id = wid;
  delete from wb.sent_items where to_id = wid;
  delete from wb.tea_pots where to_id = wid;
  delete from wb.invasions where drill and outcome is null and wid = any(targets);
  delete from wb.bigbads where drill_by = wid and outcome is null;
  -- the tower log starts fresh (the world chronicle keeps its history)
  delete from wb.chronicle where wizard_id = wid and kind in ('tower', 'apprentice', 'heart');
  -- other wizards' apprentices staying here for the Tea go home
  update wb.apprentices set away_since = null, away_to = null where away_to = wid;

  -- the same spot, a new Hearth (the tower_born and tower_hearth triggers do the rest)
  insert into wb.towers (wizard_id, x, y, placed_at) values (wid, t.x, t.y, t.placed_at);
  insert into wb.chronicle (text, kind, wizard_id)
    values (format('%s took the tower down to its Hearth, stone by stone, and began again.', nm), 'tower', wid);
end $function$;
