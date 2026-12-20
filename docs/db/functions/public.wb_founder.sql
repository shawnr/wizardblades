-- callable by: anon
CREATE OR REPLACE FUNCTION public.wb_founder(spell text, early text, act text DEFAULT 'look'::text, post bigint DEFAULT NULL::bigint, words text DEFAULT NULL::text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare w wb.wizards := wb.who(spell); em text; t text; who wb.wizards; n int; tok text; link text; said text;
begin
  if w.id is null then return wb.denied(); end if;
  if wb.hits(w.id::text, 'badbench', interval '1 hour') + wb.hits(wb.client(), 'badbench', interval '1 hour') >= 10 then
    return json_build_object('error', 'The bench is locked for an hour.');
  end if;
  if not wb.early_ok(early) then
    perform wb.hit(w.id::text, 'badbench', interval '1 hour'); perform wb.hit(wb.client(), 'badbench', interval '1 hour');
    return json_build_object('error', 'Only the founder may use the bench.');
  end if;

  if act = 'mail_me' then
    select e.email into em from wb.emails e where e.wizard_id = w.id and e.confirmed;
    if em is null then perform wb.fail('Give your wizard an email in Settings and confirm it first.'); end if;
    insert into wb.config (key, value) values ('founder_email', to_jsonb(em))
      on conflict (key) do update set value = excluded.value;
  elsif act = 'keep' then
    delete from wb.flags f where f.post_id = post;
    update wb.posts p set flags = 0, hidden = false where p.id = post;
  elsif act = 'remove' then
    delete from wb.posts p where p.id = post;
    if not found then perform wb.fail('That notice is already gone.'); end if;
  elsif act = 'announce' then
    t := wb.clean(words, 400);
    if t = '' then perform wb.fail('An announcement needs some words.'); end if;
    insert into wb.chronicle (text, kind) values (t, 'announce');
  elsif act = 'respell' then
    select count(*) into n from wb.wizards x where lower(x.name) = lower(trim(coalesce(words, '')));
    if n = 0 then perform wb.fail('No wizard goes by that name.'); end if;
    if n > 1 then perform wb.fail('More than one wizard goes by that name. Ask them for their title too.'); end if;
    select * into who from wb.wizards x where lower(x.name) = lower(trim(words));
    insert into wb.rekeys (wizard_id) values (who.id) returning wb.rekeys.token into tok;
    link := 'https://wizardblades.com/play/?rekey=' || tok;
  elsif act = 'one_more' then
    em := lower(trim(coalesce(words, '')));
    if not wb.email_ok(em) then perform wb.fail('That does not look like an email address.'); end if;
    n := greatest(wb.email_cap(em), wb.email_used(em)) + 1;
    update wb.config set value = value || jsonb_build_object(wb.email_key(em), n) where key = 'email_caps';
    said := format('%s may now hold %s wizards.', em, n);
  elsif act <> 'look' then
    perform wb.fail('The bench has no lever by that name.');
  end if;
  return json_build_object(
    'mail_to', wb.cfg('founder_email') #>> '{}',
    'link', link, 'for', case when who.id is not null then who.name || coalesce(' ' || nullif(who.title, ''), '') end,
    'said', said,
    'flagged', coalesce((select json_agg(json_build_object('id', p.id, 'heading', p.heading, 'body', p.body, 'signature', p.signature,
                   'flags', p.flags, 'hidden', p.hidden, 'at', p.created_at, 'by', a.name, 'letter', p.to_wizard is not null) order by p.created_at desc)
                 from wb.posts p left join wb.wizards a on a.id = p.wizard_id where p.flags > 0), '[]'));
end $function$;
