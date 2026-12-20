-- Tomes of History, part three: Claude writes each month's chapter from the tower's annals, once,
-- and the chapter is kept. The Edge Function supabase/functions/tome-write does the writing; these
-- functions let it claim a month (so two readers never pay for the same chapter) and save it.

create table wb.tome_chapters (
  wizard_id uuid not null,
  year int not null,
  month int not null,
  title text not null,
  prose text not null,
  model text not null,
  made_at timestamptz not null default now(),
  primary key (wizard_id, year, month),
  foreign key (wizard_id, year, month) references wb.annals (wizard_id, year, month) on delete cascade
);
alter table wb.tome_chapters enable row level security;

create table wb.tome_claims (
  wizard_id uuid not null,
  year int not null,
  month int not null,
  at timestamptz not null default now(),
  primary key (wizard_id, year, month),
  foreign key (wizard_id, year, month) references wb.annals (wizard_id, year, month) on delete cascade
);
alter table wb.tome_claims enable row level security;

-- which model writes, how hard it thinks, and how long a chapter runs
insert into wb.config (key, value) values ('tomes', '{"model": "claude-opus-5-5", "effort": "medium", "max_tokens": 8000, "words": [900, 1600], "claim_minutes": 4, "per_hour": 40}')
on conflict (key) do nothing;

-- the Edge Function asks for a month to write: the notes, the end of last month's chapter, the calendar
CREATE OR REPLACE FUNCTION public.wb_tome_claim(spell text, tower uuid, year integer, month integer)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
#variable_conflict use_column
declare w wb.wizards := wb.who(spell); k jsonb := wb.cfg('tomes'); a wb.annals; c wb.tome_chapters; prev text;
begin
  if w.id is null then return wb.denied(); end if;
  select * into a from wb.annals x where x.wizard_id = tower and x.year = wb_tome_claim.year and x.month = wb_tome_claim.month;
  if a.wizard_id is null then perform wb.fail('That month has not been written up yet.'); end if;
  select * into c from wb.tome_chapters x where x.wizard_id = tower and x.year = wb_tome_claim.year and x.month = wb_tome_claim.month;
  if c.wizard_id is not null then return json_build_object('done', true, 'title', c.title, 'prose', c.prose); end if;
  if exists (select 1 from wb.tome_claims x where x.wizard_id = tower and x.year = wb_tome_claim.year and x.month = wb_tome_claim.month
             and x.at > now() - make_interval(mins => coalesce((k->>'claim_minutes')::int, 4))) then
    return json_build_object('busy', true);
  end if;
  if not wb.allow(w.id::text, 'tome_write', coalesce((k->>'per_hour')::int, 40), interval '1 hour') then
    perform wb.fail('The Archivist has written enough for one hour. Try again later.');
  end if;
  insert into wb.tome_claims (wizard_id, year, month) values (tower, wb_tome_claim.year, wb_tome_claim.month)
  on conflict (wizard_id, year, month) do update set at = now();
  -- how last month ended, so the story carries on
  select right(x.prose, 2500) into prev from wb.tome_chapters x where x.wizard_id = tower
    and (x.year, x.month) < (wb_tome_claim.year, wb_tome_claim.month) order by x.year desc, x.month desc limit 1;
  return json_build_object('notes', a.notes, 'year', a.year, 'month', a.month, 'previous', prev,
    'clock', json_build_object('base', wb.cfg('clock')->>'base', 'year', coalesce((wb.cfg('clock')->>'year')::int, 1)),
    'gentle', (select z.gentle from wb.wizards z where z.id = tower),
    'model', k->>'model', 'effort', k->>'effort', 'max_tokens', (k->>'max_tokens')::int, 'words', k->'words');
end $function$;

CREATE OR REPLACE FUNCTION public.wb_tome_save(tower uuid, year integer, month integer, title text, prose text, model text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
#variable_conflict use_column
begin
  insert into wb.tome_chapters (wizard_id, year, month, title, prose, model)
  values (tower, wb_tome_save.year, wb_tome_save.month, left(title, 200), left(prose, 40000), model)
  on conflict (wizard_id, year, month) do nothing;
  delete from wb.tome_claims x where x.wizard_id = tower and x.year = wb_tome_save.year and x.month = wb_tome_save.month;
  return (select json_build_object('title', c.title, 'prose', c.prose) from wb.tome_chapters c
          where c.wizard_id = tower and c.year = wb_tome_save.year and c.month = wb_tome_save.month);
end $function$;

-- the writing failed: let the next reader try
CREATE OR REPLACE FUNCTION public.wb_tome_release(tower uuid, year integer, month integer)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  delete from wb.tome_claims x where x.wizard_id = tower and x.year = wb_tome_release.year and x.month = wb_tome_release.month
$function$;

revoke all on function public.wb_tome_claim(text, uuid, integer, integer), public.wb_tome_save(uuid, integer, integer, text, text, text),
  public.wb_tome_release(uuid, integer, integer) from public, anon, authenticated;
grant execute on function public.wb_tome_claim(text, uuid, integer, integer), public.wb_tome_save(uuid, integer, integer, text, text, text),
  public.wb_tome_release(uuid, integer, integer) to service_role;

-- wb_tome now hands back each month's chapter, once it has been written
CREATE OR REPLACE FUNCTION public.wb_tome(spell text, tower uuid, year integer DEFAULT NULL::integer)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); today date := wb.game_day(now()); cd date := wb.cal_of(wb.game_day(now()) - 1); m record; cur json;
begin
  if w.id is null then return wb.denied(); end if;
  if not exists (select 1 from wb.towers t where t.wizard_id = tower) then perform wb.fail('There is no tower there.'); end if;
  if not wb.allow(w.id::text, 'tome', 30, interval '1 hour') then perform wb.fail('The Archivist is still dusting the last volume. Try again shortly.'); end if;
  if year is null then
    return json_build_object('tower', tower, 'wizard', (select z.name from wb.wizards z where z.id = tower),
      'volumes', (select coalesce(json_agg(json_build_object('year', v.y, 'months', v.n, 'complete', v.n = 12) order by v.y), '[]')
                  from (select a.year y, count(*)::int n from wb.annals a where a.wizard_id = tower group by a.year
                        union select extract(year from cd)::int, 0 where cd is not null
                          and not exists (select 1 from wb.annals a where a.wizard_id = tower and a.year = extract(year from cd))) v));
  end if;
  -- the month under way, read fresh (it is written up for good once it ends)
  if cd is not null and extract(year from cd) = year
     and not exists (select 1 from wb.annals a where a.wizard_id = tower and a.year = wb_tome.year and a.month = extract(month from cd)) then
    select * into m from wb.month_days(year, extract(month from cd)::int);
    cur := json_build_object('month', extract(month from cd)::int, 'first_day', m.d0, 'last_day', today - 1, 'so_far', true,
                             'notes', wb.annal_notes(tower, m.d0, today - 1));
  end if;
  return json_build_object('tower', tower, 'wizard', (select z.name from wb.wizards z where z.id = tower), 'year', year,
    'months', (select coalesce(json_agg(x.j order by x.mo), '[]') from (
                 select a.month mo, json_build_object('month', a.month, 'first_day', a.first_day, 'last_day', a.last_day, 'so_far', false, 'notes', a.notes,
                   'chapter', (select json_build_object('title', c.title, 'prose', c.prose) from wb.tome_chapters c
                               where c.wizard_id = a.wizard_id and c.year = a.year and c.month = a.month)) j
                 from wb.annals a where a.wizard_id = tower and a.year = wb_tome.year
                 union all select (cur->>'month')::int, cur where cur is not null) x));
end $function$;
