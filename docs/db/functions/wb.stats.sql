-- callable by: nobody but the owner
CREATE OR REPLACE FUNCTION wb.stats(l jsonb)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
AS $function$
  select jsonb_build_object('might', coalesce(sum(s.might), 0), 'wisdom', coalesce(sum(s.wisdom), 0),
                            'mending', coalesce(sum(s.mending), 0), 'mischief', coalesce(sum(s.mischief), 0))
  from wb.trait_stats s where l->>s.part = s.opt
$function$;
