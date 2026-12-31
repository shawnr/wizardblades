-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.works_choices()
 RETURNS TABLE(key text, sort integer, votes integer, last_vote timestamp with time zone)
 LANGUAGE sql
 STABLE
AS $function$
  select s.key, s.sort, coalesce(v.n, 0)::int, v.last
  from (select st.*, row_number() over (partition by st.work order by st.sort) rn from wb.work_stages st
        where not exists (select 1 from wb.work_builds b where b.stage = st.key)) s
  left join lateral (select count(*) n, max(x.at) last from wb.work_votes x join wb.wizards w on w.id = x.wizard_id
                     where x.stage = s.key and w.last_seen > now() - make_interval(days => (wb.cfg('works')->>'vote_days')::int)) v on true
  where s.rn <= (wb.cfg('works')->>'offer')::int $function$;
