-- callable by: anon
CREATE OR REPLACE FUNCTION public.wb_flag(spell text, post_id bigint)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); n int;
begin
  if w.id is null then return wb.denied(); end if;
  if not exists (select 1 from wb.posts p where p.id = wb_flag.post_id and p.deliver_at <= now()
                 and (p.to_wizard is null or p.to_wizard = w.id)) then
    perform wb.fail('There is no such notice to flag.');
  end if;
  if not wb.allow(w.id::text, 'flag', 30, interval '1 hour') then perform wb.fail('That is a lot of flags. Rest your arm a while.'); end if;
  insert into wb.flags (post_id, wizard_id) values (post_id, w.id) on conflict do nothing;
  select count(*) into n from wb.flags f where f.post_id = wb_flag.post_id;
  update wb.posts p set flags = n, hidden = (n >= 3) or p.hidden where p.id = wb_flag.post_id;
  return json_build_object('flags', n);
end $function$;
