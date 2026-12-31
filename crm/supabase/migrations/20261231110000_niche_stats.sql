-- Concurența locală: câte firme similare sunt în oraș și câte au site. Intră în scorul de nevoie.
create function public.niche_stats(p_county text) returns table (industry text, city text, total integer, with_site integer)
language sql stable security invoker set search_path = '' as $$
  select p.industry, case when grouping(private.fold(p.city)) = 1 then null else coalesce(private.fold(p.city), '') end, count(*)::int,
    count(*) filter (where p.website is not null and coalesce(p.audit ->> 'state', '') not in ('down', 'parked', 'platform'))::int
  from public.prospects p
  where p.workspace_id = private.my_workspace() and p.county = p_county and p.status <> 'excluded'
  group by grouping sets ((p.industry), (p.industry, private.fold(p.city)))
$$;
revoke all on function public.niche_stats(text) from public, anon;
grant execute on function public.niche_stats(text) to authenticated;
