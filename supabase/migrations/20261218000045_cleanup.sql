-- Review follow-up, batch 4a: clear out leftovers and mend lost-spell recovery.

-- wb.life_bit was replaced by wb.fresh_bit in migration 040; nothing calls it now.
drop function if exists wb.life_bit(text, text);

-- These econ keys belonged to the old 8-hour waves (wb.schedule_invasion, dropped in 009)
-- and to a decoy and Conjuring Hall rule that later code reads from elsewhere.
update wb.config set value = value - 'invasion_every_hours' - 'invasion_warn_hours' - 'invasion_jitter' - 'decoy' - 'hall'
where key = 'econ';

-- One address can belong to more than one wizard (a person with two towers).
-- Before, the crow carried a new spell for whichever row came first. Now it carries one link per wizard.
create or replace function public.wb_lost_spell(email text) returns json
language plpgsql security definer set search_path = '' as $$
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
end $$;
revoke all on function public.wb_lost_spell(text) from public, anon, authenticated;
grant execute on function public.wb_lost_spell(text) to anon;
