-- callable by: anon
CREATE OR REPLACE FUNCTION public.wb_lost_spell(email text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare em text := lower(trim(coalesce(wb_lost_spell.email, ''))); r record; tok text; lines text[] := '{}';
begin
  if not wb.allow(wb.client(), 'lost', 5, interval '1 hour') then perform wb.fail('The crows need a rest. Try again in an hour.'); end if;
  if not exists (select 1 from wb.outbox o where o.to_email = em and o.kind = 'lost' and o.created_at > now() - interval '1 hour') then
    for r in select w.id, w.name, w.title from wb.emails e join wb.wizards w on w.id = e.wizard_id
             where e.email = em and e.confirmed order by w.created_at, w.id loop
      insert into wb.rekeys (wizard_id) values (r.id) returning wb.rekeys.token into tok;
      lines := lines || format(E'%s%s:\nhttps://wizardblades.com/play/?rekey=%s', r.name, coalesce(' ' || nullif(r.title, ''), ''), tok);
    end loop;
    if cardinality(lines) = 1 then
      insert into wb.outbox (to_email, subject, body, kind) values (em, 'A new Spell of Return',
        format(E'Someone asked for a new Spell of Return for your wizard. If it was you, follow this link within a day:\n\n%s\n\nYour old spell stops working once you do. If it was not you, ignore this.', split_part(lines[1], E'\n', 2)), 'lost');
    elsif cardinality(lines) > 1 then
      insert into wb.outbox (to_email, subject, body, kind) values (em, 'New Spells of Return',
        format(E'Someone asked for a new Spell of Return. This address belongs to %s wizards, so here is a link for each. If it was you, follow the one you need within a day:\n\n%s\n\nEach old spell stops working only once its own link is used. If it was not you, ignore this.', cardinality(lines), array_to_string(lines, E'\n\n')), 'lost');
    end if;
  end if;
  -- same answer either way, so nobody can test which addresses are members
  return json_build_object('ok', true);
end $function$;
