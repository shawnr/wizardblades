-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.carts_now(wid uuid)
 RETURNS wb.carts
 LANGUAGE plpgsql
AS $function$
declare c jsonb := wb.cfg('works'); r wb.carts; today date := wb.pacific_day(now()); since date;
begin
  select * into r from wb.carts where wizard_id = wid for update;
  if r.wizard_id is null then
    select greatest(wb.pacific_day(w.created_at), coalesce((select wb.pacific_day(min(b.started_at)) from wb.work_builds b), today)) into since from wb.wizards w where w.id = wid;
    insert into wb.carts (wizard_id, parked, day) values (wid, least((c->>'yard')::int, (c->>'daily')::int * (today - since + 1)), today)
      on conflict (wizard_id) do update set day = wb.carts.day returning * into r;
  end if;
  if r.day < today then
    update wb.carts set parked = least((c->>'yard')::int, r.parked + (c->>'daily')::int * (today - r.day)), extras = 0, day = today where wizard_id = wid returning * into r;
  end if;
  return r;
end $function$;
