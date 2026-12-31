-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.build_digests(at timestamp with time zone DEFAULT now())
 RETURNS integer
 LANGUAGE plpgsql
AS $function$
declare r record; n int := 0; subs text[]; bodies text[]; letters int; tsig text[]; ttxt text[]; ntags int; hs text[]; hb text[]; total int; body text := '';
        awake boolean := extract(hour from at at time zone 'America/Los_Angeles') between 7 and 22;
begin
  -- nothing goes to wizards who stopped the mail (or the letters), and nothing waits past 3 days
  delete from wb.mailbag b where b.created_at < at - interval '3 days'
    or not exists (select 1 from wb.emails e where e.wizard_id = b.wizard_id and e.confirmed and e.level <> 'none'
                   and (b.kind = 'alert' or e.level = 'letters'))
    -- a notice the moderators hid takes its tags with it
    or b.kind = 'tag' and exists (select 1 from wb.posts p where p.id = b.post_id and p.hidden)
    -- a one-hour warning that couldn't go out within the hour is no use tomorrow
    or b.urgent and b.created_at < at - interval '1 hour';
  for r in
    select e.wizard_id, e.email, e.token, s.sent from wb.emails e
      cross join lateral (select exists (select 1 from wb.outbox o where o.to_email = e.email and o.kind = 'digest'
                                          and wb.pacific_day(o.created_at) = wb.pacific_day(at)) as sent) s
    where exists (select 1 from wb.mailbag b where b.wizard_id = e.wizard_id and b.ready_at <= at and (awake or b.urgent)
                  -- once today's bundle has gone, only the one-hour Big Bad warning may fly, on its own
                  and (not s.sent or b.urgent))
    for update of e skip locked
  loop
    -- the one-hour warning leads, then the alerts in the order they came, then letters, then tags.
    -- A snail-post notice's tag waits until the snail arrives.
    with taken as (delete from wb.mailbag b where b.wizard_id = r.wizard_id and b.ready_at <= at and (not r.sent or b.urgent) returning b.*)
    select coalesce(array_agg(t.subject order by t.urgent desc, t.id) filter (where t.kind = 'alert'), '{}'),
           coalesce(array_agg(t.body order by t.urgent desc, t.id) filter (where t.kind = 'alert'), '{}'),
           count(*) filter (where t.kind = 'letter'),
           coalesce(array_agg(t.subject order by t.id) filter (where t.kind = 'tag'), '{}'),
           coalesce(array_agg(t.body order by t.id) filter (where t.kind = 'tag'), '{}'),
           coalesce(array_agg(t.subject order by t.id) filter (where t.kind = 'help'), '{}'),
           coalesce(array_agg(t.body order by t.id) filter (where t.kind = 'help'), '{}')
      into subs, bodies, letters, tsig, ttxt, hs, hb from taken t;
    if letters > 0 then
      subs := subs || case when letters = 1 then 'A paper dragon has landed on your tower'
                           else letters || ' paper dragons have landed on your tower' end;
      bodies := bodies || (case when letters = 1 then 'A sealed letter is' else letters || ' sealed letters are' end
                           || E' waiting for you at your tower.\n\nhttps://wizardblades.com/play/');
    end if;
    -- everybody's help while they were out makes one item
    if cardinality(hs) > 0 then
      subs := subs || case when cardinality(hs) = 1 then hs[1] || ' helped defend your tower' else 'Your neighbours helped defend your tower' end;
      bodies := bodies || (array_to_string(hb[1:5], E'\n\n') || case when cardinality(hb) > 5 then format(E'\n\n...and %s more.', cardinality(hb) - 5) else '' end || E'\n\nhttps://wizardblades.com/play/');
    end if;
    ntags := coalesce(cardinality(tsig), 0);
    if ntags = 1 then
      subs := subs || (tsig[1] || ' tagged you on the Notice Board');
      bodies := bodies || ('"' || ttxt[1] || E'"\n\nhttps://wizardblades.com/play/');
    elsif ntags > 1 then
      subs := subs || ('You were tagged ' || ntags || ' times on the Notice Board');
      select string_agg(format('%s: "%s"', tsig[i], ttxt[i]), E'\n\n' order by i)
             || case when ntags > 8 then format(E'\n\n...and %s more.', ntags - 8) else '' end
             || E'\n\nhttps://wizardblades.com/play/'
        into body from generate_series(1, least(ntags, 8)) i;
      bodies := bodies || body;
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
      body || case when r.sent then E'\n\nThe crows fly at most once a day, but a Big Bad an hour away is worth a second trip.'
                   else E'\n\nThe crows fly at most once a day. Anything else waits for the next bundle.' end
           || format(E'\nTo change which mail the crows bring, or stop them: https://wizardblades.com/play/mail.html?t=%s', r.token),
      case when r.sent then 'warning' else 'digest' end);
    n := n + 1;
  end loop;
  return n;
end $function$;
