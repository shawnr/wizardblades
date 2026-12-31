-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.works_tick()
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare c jsonb := wb.cfg('works'); b wb.work_builds; nxt record; nm text;
begin
  if not wb.works_on() then return; end if;
  perform pg_advisory_xact_lock(hashtext('wb.works'));
  select * into b from wb.work_builds where opened_at is null;
  if b.id is not null and b.filled_at is null then
    -- never larger than when it started, and never finished by shrinking alone: the last cart is somebody's
    update wb.work_builds set need = greatest(got + 1, least(need, wb.works_need())) where id = b.id;
    return;
  end if;
  if b.id is not null and b.opens_at > now() then return; end if;
  if b.id is not null then
    update wb.work_builds set opened_at = b.opens_at where id = b.id;
    select s.name into nm from wb.work_stages s where s.key = b.stage;
    insert into wb.chronicle (at, text, kind, wizard_id) values (b.opens_at, format('%s opened its doors at the Island Library. It belongs to nobody, so please wipe your feet.', nm), 'works', null);
  end if;
  -- the vote closes here: most votes wins, a tie goes to whoever got there first, and no votes at all means the next in line
  select k.key, k.votes, s.name into nxt from wb.works_choices() k join wb.work_stages s on s.key = k.key
    order by k.votes desc, k.last_vote nulls last, k.sort limit 1;
  if nxt.key is null then return; end if;
  insert into wb.work_builds (stage, need) values (nxt.key, case when b.id is null and not exists (select 1 from wb.work_builds) then (c->>'first')::int else wb.works_need() end);
  insert into wb.chronicle (text, kind, wizard_id) values (
    case when b.id is null then format('The Council met, agreed on almost nothing, and voted to build a library. Carts are wanted for %s.', nxt.name)
         when nxt.votes = 0 then format('The Council forgot to vote, so %s goes next. Carts are wanted.', nxt.name)
         else format('The Council has decided, by %s %s: %s goes next. Carts are wanted.', nxt.votes, case when nxt.votes = 1 then 'vote' else 'votes' end, nxt.name) end, 'works', null);
end $function$;
