-- Start over: a wizard can leave the Reaches for good. Their tower and plot are
-- freed, letters to them vanish, and their Notice Board posts stay (unsigned by
-- any wizard). Needs the spell and the wizard's name typed out, so it is never an accident.
create function public.wb_forget(spell text, name text) returns json
language plpgsql security definer set search_path = '' as $$
declare w wb.wizards := wb.who(spell);
begin
  if w.id is null then return wb.denied(); end if;
  if lower(trim(coalesce(wb_forget.name, ''))) <> lower(trim(w.name)) then
    perform wb.fail('Type your wizard''s name exactly to confirm.');
  end if;
  delete from wb.wizards where id = w.id;
  insert into wb.chronicle (text, kind) values (format('In this year the wizard %s packed a small bag and wandered out of the Reaches. The scaffolding was taken down by morning.', w.name), 'leave');
  return json_build_object('ok', true);
end $$;
revoke all on function public.wb_forget(text, text) from public, anon, authenticated;
grant execute on function public.wb_forget(text, text) to anon;
