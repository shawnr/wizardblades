-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.build_digests(at timestamp with time zone DEFAULT now())
 RETURNS integer
 LANGUAGE plpgsql
AS $function$
declare r record; n int := 0; subs text[]; bodies text[]; letters int; total int; body text := '';
        awake boolean := extract(hour from at at time zone 'America/Los_Angeles') between 7 and 22;
begin
  -- nothing goes to wizards who stopped the mail (or the letters), and nothing waits past 3 days
  delete from wb.mailbag b where b.created_at < at - interval '3 days'
    or not exists (select 1 from wb.emails e where e.wizard_id = b.wizard_id and e.confirmed and e.level <> 'none'
                   and (b.kind <> 'letter' or e.level = 'letters'));
  for r in
    select e.wizard_id, e.email, e.token from wb.emails e
    where exists (select 1 from wb.mailbag b where b.wizard_id = e.wizard_id and (awake or b.urgent))
      and not exists (select 1 from wb.outbox o where o.to_email = e.email and o.kind = 'digest'
                      and wb.pacific_day(o.created_at) = wb.pacific_day(at))
    for update of e skip locked
  loop
    -- the one-hour warning leads, then the alerts in the order they came, then the letters
    with taken as (delete from wb.mailbag b where b.wizard_id = r.wizard_id returning b.*)
    select coalesce(array_agg(t.subject order by t.urgent desc, t.id) filter (where t.kind = 'alert'), '{}'),
           coalesce(array_agg(t.body order by t.urgent desc, t.id) filter (where t.kind = 'alert'), '{}'),
           count(*) filter (where t.kind = 'letter')
      into subs, bodies, letters from taken t;
    if letters > 0 then
      subs := subs || case when letters = 1 then 'A paper dragon has landed on your tower'
                           else letters || ' paper dragons have landed on your tower' end;
      bodies := bodies || (case when letters = 1 then 'A sealed letter is' else letters || ' sealed letters are' end
                           || E' waiting for you at your tower.\n\nhttps://wizardblades.com/play/');
    end if;
    total := coalesce(array_length(subs, 1), 0);
    if total = 0 then continue; end if;
    if total = 1 then body := bodies[1];
    else
      select format(E'The crows bring %s messages today.\n\n', total)
             || string_agg('~~~ ' || subs[i] || E' ~~~\n\n' || bodies[i], E'\n\n\n' order by i)
        into body from generate_series(1, total) i;
    end if;
    insert into wb.outbox (to_email, subject, body, kind) values (r.email,
      subs[1] || case when total > 1 then format(' (and %s more)', total - 1) else '' end,
      body || format(E'\n\nThe crows fly at most once a day. Anything else waits for the next bundle.\nTo change which mail the crows bring, or stop them: https://wizardblades.com/play/mail.html?t=%s', r.token),
      'digest');
    n := n + 1;
  end loop;
  return n;
end $function$;
