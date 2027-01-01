-- Căutarea automată de lead-uri: firmele găsite, verificarea site-ului și scorul, separat de lead-urile lucrate.

create table public.prospects (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  external_id text not null,
  name text not null check (length(name) between 1 and 200),
  industry text not null,
  category text,
  city text,
  county text not null,
  address text,
  lat real,
  lng real,
  phone text not null,
  email text,
  website text,
  platform_url text, -- pagină pe o platformă (Booking, Mero, Linktree), nu site propriu
  facebook text,
  instagram text,
  confidence real not null default 0,
  audit jsonb not null default '{}'::jsonb,
  checked_at timestamptz,
  need smallint not null default 0 check (need between 0 and 70),
  fit smallint not null default 0 check (fit between 0 and 30),
  score smallint generated always as (need + fit) stored,
  reasons jsonb not null default '[]'::jsonb,
  pitch text,
  research text, -- ce a aflat Claude despre firmă, când este cercetată individual
  status text not null default 'new' check (status in ('new', 'selected', 'ignored', 'excluded')),
  lead_id uuid references public.leads (id) on delete set null,
  created_at timestamptz not null default now(),
  phone_norm text generated always as (private.norm_phone(phone)) stored,
  domain_norm text generated always as (private.norm_domain(website)) stored,
  search_text text generated always as (private.fold(name) || ' ' || private.fold(city) || ' ' || coalesce(private.norm_phone(phone), '')) stored,
  unique (workspace_id, external_id)
);
create index on public.prospects (workspace_id, status, county, industry, score desc);
create index on public.prospects (workspace_id, phone_norm);
create index on public.prospects (workspace_id, domain_norm);
create index on public.prospects (lead_id);
create index prospects_pending on public.prospects (workspace_id, county) where checked_at is null and status = 'new';

-- Ce porțiuni din catalogul public acoperă România. Se reface singur la fiecare ediție lunară.
create table public.place_index (
  release text not null,
  file text not null,
  part integer not null, -- -1 marchează fișierul ca parcurs
  size bigint not null,
  bbox real[],
  meta jsonb,
  created_at timestamptz not null default now(),
  primary key (release, file, part)
);

alter table public.prospects enable row level security;
alter table public.place_index enable row level security;
revoke all on public.prospects, public.place_index from anon;
revoke all on public.prospects, public.place_index from authenticated;
grant select, insert, update on public.prospects to authenticated;
grant select, insert, delete on public.place_index to authenticated;
grant all on public.prospects, public.place_index to service_role;
create policy "membrii citesc" on public.prospects for select to authenticated using (private.is_member(workspace_id));
create policy "membrii adaugă" on public.prospects for insert to authenticated with check (private.is_member(workspace_id));
create policy "membrii modifică" on public.prospects for update to authenticated using (private.is_member(workspace_id)) with check (private.is_member(workspace_id));
create policy "membrii citesc" on public.place_index for select to authenticated using (private.my_workspace() is not null);
create policy "membrii adaugă" on public.place_index for insert to authenticated with check (private.my_workspace() is not null);
create policy "membrii șterg" on public.place_index for delete to authenticated using (private.my_workspace() is not null);

-- După fiecare căutare: scoate lanțurile și dublurile, leagă firmele care sunt deja lead-uri.
create function public.tidy_prospects(p_county text) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  ws uuid := private.my_workspace();
begin
  update public.prospects p set status = 'selected', lead_id = l.id
  from public.leads l
  where p.workspace_id = ws and p.county = p_county and p.status = 'new' and l.workspace_id = ws and l.deleted_at is null
    and (l.phone_norm = p.phone_norm or l.domain_norm = p.domain_norm or (l.source = 'finder' and l.external_id = p.external_id));

  -- același telefon: rămâne înregistrarea cu cele mai sigure date
  update public.prospects p set status = 'excluded'
  from (select id, row_number() over (partition by phone_norm order by (status = 'selected') desc, confidence desc, created_at, id) n
        from public.prospects where workspace_id = ws and status in ('new', 'selected', 'ignored') and phone_norm is not null) d
  where p.id = d.id and d.n > 1 and p.status = 'new';

  -- același site: la 6 sau mai multe puncte de lucru este lanț sau portal și iese cu totul; altfel rămâne o singură înregistrare
  update public.prospects p set status = 'excluded'
  from (select id, row_number() over (partition by domain_norm order by (status = 'selected') desc, confidence desc, created_at, id) n,
          count(*) over (partition by domain_norm) total
        from public.prospects where workspace_id = ws and domain_norm is not null) d
  where p.id = d.id and p.status = 'new' and (d.total >= 6 or d.n > 1);
end $$;

create function public.finder_stats(p_county text default null) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('total', count(*), 'pending', count(*) filter (where checked_at is null),
    'counties', coalesce((select jsonb_agg(distinct county) from public.prospects where workspace_id = private.my_workspace()), '[]'::jsonb))
  from public.prospects where workspace_id = private.my_workspace() and status = 'new' and (p_county is null or county = p_county)
$$;
revoke all on function public.tidy_prospects(text), public.finder_stats(text) from public, anon;
grant execute on function public.tidy_prospects(text), public.finder_stats(text) to authenticated;

-- ------------------------------------------------------- lead-uri din căutare
-- Scorul, motivele și textul de apel rămân pe lead așa cum au fost calculate la verificarea site-ului.
alter table public.leads add column finder jsonb;

create or replace function private.score_lead(l public.leads) returns jsonb
language plpgsql stable set search_path = '' as $$
declare
  items jsonb := '[]'::jsonb;
  has_problems boolean := l.website_status = 'outdated' or cardinality(l.website_issues) > 0;
begin
  if jsonb_typeof(l.finder -> 'reasons') = 'array' then
    return l.finder -> 'reasons';
  end if;
  if l.website_status = 'none' then
    items := items || '{"key":"no_website","points":25}'::jsonb;
    if l.social_active and coalesce(l.facebook, l.instagram, l.linkedin) is not null then
      items := items || '{"key":"social_only","points":10}'::jsonb;
    end if;
  elsif has_problems then
    items := items || '{"key":"website_problems","points":15}'::jsonb;
  end if;
  if l.industry = any (coalesce((select w.priority_industries from public.workspaces w where w.id = l.workspace_id), '{}')) then
    items := items || '{"key":"priority_industry","points":10}'::jsonb;
  end if;
  if coalesce(l.phone, l.email) is not null and (l.source_url is not null or l.verified_at is not null) then
    items := items || '{"key":"public_contact","points":15}'::jsonb;
  end if;
  if l.digital_need is not null then
    items := items || '{"key":"digital_need","points":20}'::jsonb;
  end if;
  if l.verified_at is not null then
    items := items || '{"key":"verified","points":10}'::jsonb;
  end if;
  return items;
end $$;

-- ------------------------------------------------------------ tabelul de apeluri
create view public.call_list with (security_invoker = on) as
select l.id, l.workspace_id, l.company_name, l.city, l.county, l.industry, l.phone, l.website, l.facebook, l.status, l.opportunity_score, l.score_manual,
  l.finder, l.digital_need, l.estimated_value, l.assigned_to, l.next_follow_up_at, l.next_step, l.created_at, l.search_text,
  c.calls, c.last_call_at, c.last_outcome, c.last_details,
  case
    when l.status in ('won', 'lost') then 'closed'
    when c.calls = 0 then 'todo'
    when c.last_outcome in ('no_answer', 'wrong_number') then 'no_answer'
    when l.next_follow_up_at is not null then 'callback'
    else 'called'
  end as call_state
from public.leads l
cross join lateral (
  select count(*)::int as calls, max(a.happened_at) as last_call_at,
    (array_agg(a.outcome order by a.happened_at desc, a.created_at desc))[1] as last_outcome,
    (array_agg(a.details order by a.happened_at desc, a.created_at desc) filter (where a.details is not null))[1] as last_details
  from public.activities a where a.lead_id = l.id and (a.type = 'call' or a.is_feedback)
) c
where l.deleted_at is null;
revoke all on public.call_list from anon, authenticated;
grant select on public.call_list to authenticated, service_role;

create function public.call_counts() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_object_agg(call_state, n), '{}'::jsonb) from (
    select call_state, count(*) n from public.call_list where workspace_id = private.my_workspace() group by call_state) s
$$;
revoke all on function public.call_counts() from public, anon;
grant execute on function public.call_counts() to authenticated;
