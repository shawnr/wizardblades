-- callable by: anon
CREATE OR REPLACE FUNCTION public.wb_chat(spell text, say text DEFAULT NULL::text, since bigint DEFAULT 0)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); b wb.bigbads; t text := wb.clean(say, (wb.cfg('econ')->>'chat_max')::int);
begin
  if w.id is null then return wb.denied(); end if;
  if coalesce(t, '') <> '' then
    b := wb.chat_bigbad();
    if b.id is null then perform wb.fail('The siege chat opens an hour before the Big Bad.'); end if;
    if wb.is_blocked(t) then perform wb.fail('The Hourglass has declined to record this. Try different words.'); end if;
    if not wb.allow(w.id::text, 'chat', 20, interval '1 minute') then perform wb.fail('Catch your breath. The siege will wait a moment.'); end if;
    insert into wb.siege_chat (bigbad_id, wizard_id, name, text) values (b.id, w.id, w.name, t);
  end if;
  return wb.chat_view(since);
end $function$;
