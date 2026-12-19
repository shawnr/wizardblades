-- callable by: anon
CREATE OR REPLACE FUNCTION public.wb_flag(spell text, post_id bigint)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); n int; fresh int; fp wb.posts;
begin
  if w.id is null then return wb.denied(); end if;
  if not exists (select 1 from wb.posts p where p.id = wb_flag.post_id and p.deliver_at <= now()
                 and (p.to_wizard is null or p.to_wizard = w.id)) then
    perform wb.fail('There is no such notice to flag.');
  end if;
  if not wb.allow(w.id::text, 'flag', 30, interval '1 hour') then perform wb.fail('That is a lot of flags. Rest your arm a while.'); end if;
  insert into wb.flags (post_id, wizard_id) values (post_id, w.id) on conflict do nothing;
  get diagnostics fresh = row_count;
  select count(*) into n from wb.flags f where f.post_id = wb_flag.post_id;
  update wb.posts p set flags = n, hidden = (n >= 3) or p.hidden where p.id = wb_flag.post_id;
  if fresh > 0 then
    select * into fp from wb.posts x where x.id = wb_flag.post_id;
    perform wb.tell_founder('A notice was flagged',
      format(E'%s flagged a notice on the board%s.\n\n%s\n%s\n  %s\n\nFlags so far: %s%s. Open the Founder''s bench in the game to keep it or remove it.',
        w.name, case when fp.to_wizard is not null then ' (a private letter)' else '' end,
        coalesce(nullif(fp.heading, ''), '(no heading)'), fp.body, coalesce(nullif(fp.signature, ''), '(unsigned)'),
        n, case when n >= 3 then ' (hidden until you decide)' else '' end));
  end if;
  return json_build_object('flags', n);
end $function$;
