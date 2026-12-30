-- Vederi și funcții folosite de aplicație. Toate rulează cu drepturile utilizatorului (RLS se aplică).

create view public.leads_list with (security_invoker = on) as
select l.*, c.full_name as contact_name,
  l.next_follow_up_at < now() as follow_up_overdue,
  (l.website is not null or l.website_status in ('working', 'outdated')) as has_website
from public.leads l
left join public.lead_contacts c on c.lead_id = l.id and c.is_primary
where l.deleted_at is null;

create view public.timeline with (security_invoker = on) as
select 'activity' as kind, a.id, a.workspace_id, a.lead_id, l.company_name, a.happened_at as at, a.created_by as actor_id,
  a.type as subtype, a.is_feedback, a.outcome, a.summary, a.details, null::text as previous_status
from public.activities a join public.leads l on l.id = a.lead_id where l.deleted_at is null
union all
select case when h.previous_status is null then 'lead_created' else 'status' end, h.id, h.workspace_id, h.lead_id, l.company_name,
  h.changed_at, h.changed_by, h.new_status, false, h.lost_reason, null, null, h.previous_status
from public.lead_stage_history h join public.leads l on l.id = h.lead_id where l.deleted_at is null
union all
select 'meeting_planned', t.id, t.workspace_id, t.lead_id, l.company_name, t.created_at, t.created_by,
  t.status, false, null, t.title, t.due_at::text, null
from public.tasks t join public.leads l on l.id = t.lead_id where l.deleted_at is null and t.kind = 'meeting';

grant select on public.leads_list, public.timeline to authenticated, service_role;

-- ---------------------------------------------------------------- duplicate
create function public.find_duplicate_leads(
  p_name text, p_website text default null, p_phone text default null, p_email text default null, p_exclude uuid default null)
returns table (id uuid, company_name text, city text, status text, reasons text[])
language sql stable security invoker set search_path = '' as $$
  with k as (select private.norm_name(p_name) n, private.norm_domain(p_website) d,
                    private.norm_phone(p_phone) p, private.norm_email(p_email) e)
  select l.id, l.company_name, l.city, l.status, r.reasons
  from public.leads l cross join k
  cross join lateral (select array_remove(array[
    case when l.name_norm = k.n then 'name'
         when length(k.n) >= 5 and extensions.similarity(l.name_norm, k.n) > 0.65 then 'similar_name' end,
    case when l.domain_norm = k.d then 'website' end,
    case when l.phone_norm = k.p then 'phone' end,
    case when l.email_norm = k.e then 'email' end], null) as reasons) r
  where l.workspace_id = private.my_workspace() and l.deleted_at is null
    and l.id is distinct from p_exclude and cardinality(r.reasons) > 0
  order by cardinality(r.reasons) desc, l.created_at
  limit 5
$$;

-- Verificare în bloc pentru import: întoarce cheile normalizate și primul lead existent care se potrivește.
create function public.check_import_rows(p_rows jsonb)
returns table (idx int, name_key text, domain_key text, phone_key text, email_key text,
  match_id uuid, match_name text, match_reasons text[])
language sql stable security invoker set search_path = '' as $$
  with r as (
    select (o.ordinality - 1)::int as idx, private.norm_name(o.value ->> 'company_name') n, private.norm_domain(o.value ->> 'website') d,
      private.norm_phone(o.value ->> 'phone') p, private.norm_email(o.value ->> 'email') e
    from jsonb_array_elements(p_rows) with ordinality o
  ), hits as (
    select r.idx, l.id, l.company_name, l.created_at, x.reason
    from r cross join lateral (values ('name', r.n), ('website', r.d), ('phone', r.p), ('email', r.e)) x(reason, key)
    join public.leads l on l.workspace_id = private.my_workspace() and l.deleted_at is null and x.key is not null
      and ((x.reason = 'name' and l.name_norm = x.key) or (x.reason = 'website' and l.domain_norm = x.key)
        or (x.reason = 'phone' and l.phone_norm = x.key) or (x.reason = 'email' and l.email_norm = x.key))
  ), best as (
    select distinct on (h.idx) h.idx, h.id, h.company_name, array_agg(h.reason) as reasons
    from hits h group by h.idx, h.id, h.company_name, h.created_at
    order by h.idx, count(*) desc, h.created_at
  )
  select r.idx, r.n, r.d, r.p, r.e, b.id, b.company_name, b.reasons from r left join best b using (idx) order by r.idx
$$;

-- ------------------------------------------------------------------- status
-- Schimbă etapa numai dacă lead-ul este încă în etapa pe care o vedea utilizatorul.
create function public.set_lead_status(
  p_lead uuid, p_expected text, p_status text,
  p_lost_reason text default null, p_lost_details text default null, p_won_value numeric default null)
returns text language plpgsql security invoker set search_path = '' as $$
declare
  current_status text;
begin
  select status into current_status from public.leads where id = p_lead and deleted_at is null for update;
  if current_status is null then return 'not_found'; end if;
  if current_status = p_status then return 'ok'; end if;
  if current_status <> p_expected then return 'conflict'; end if;
  update public.leads set status = p_status, lost_reason = p_lost_reason, lost_reason_details = p_lost_details,
    won_value = case when p_status = 'won' then coalesce(p_won_value, won_value) else won_value end
  where id = p_lead;
  return 'ok';
end $$;

-- ----------------------------------------------------------------- pipeline
create function public.pipeline_cards(p_assigned uuid default null, p_limit int default 50)
returns table (id uuid, company_name text, city text, status text, priority text, opportunity_score smallint, score_manual smallint,
  assigned_to uuid, estimated_value numeric, won_value numeric, next_follow_up_at timestamptz, stage_count bigint, stage_value numeric)
language sql stable security invoker set search_path = '' as $$
  select id, company_name, city, status, priority, opportunity_score, score_manual, assigned_to, estimated_value, won_value,
    next_follow_up_at, stage_count, stage_value
  from (
    select l.*, count(*) over (partition by l.status) as stage_count,
      coalesce(sum(case when l.status = 'won' then coalesce(l.won_value, 0) else l.estimated_value end) over (partition by l.status), 0) as stage_value,
      row_number() over (partition by l.status order by
        case when l.status in ('won', 'lost') then null else l.next_follow_up_at end asc nulls last,
        l.opportunity_score desc, l.updated_at desc) as rn
    from public.leads l
    where l.workspace_id = private.my_workspace() and l.deleted_at is null
      and (p_assigned is null or l.assigned_to = p_assigned)
  ) s where rn <= least(p_limit, 90) order by rn
$$;

-- Valorile existente pentru filtrele de localitate, domeniu și sursă.
create function public.lead_facets() returns jsonb
language sql stable security invoker set search_path = '' as $$
  with l as (select city, county, industry, source from public.leads where workspace_id = private.my_workspace() and deleted_at is null)
  select jsonb_build_object(
    'cities', (select coalesce(jsonb_agg(distinct city), '[]') from l where city is not null),
    'counties', (select coalesce(jsonb_agg(distinct county), '[]') from l where county is not null),
    'industries', (select coalesce(jsonb_agg(distinct industry), '[]') from l where industry is not null),
    'sources', (select coalesce(jsonb_agg(distinct source), '[]') from l))
$$;

-- ---------------------------------------------------------------- dashboard
create function public.dashboard_stats() returns jsonb
language sql stable security invoker set search_path = '' as $$
  with l as (
    select * from public.leads where workspace_id = private.my_workspace() and deleted_at is null
  ), days as (
    select d::date as day from generate_series((now() at time zone 'Europe/Bucharest')::date - 29,
      (now() at time zone 'Europe/Bucharest')::date, interval '1 day') d
  ), contacts as (
    select (a.happened_at at time zone 'Europe/Bucharest')::date as day, a.type = 'call' as is_call
    from public.activities a join l on l.id = a.lead_id
    where a.type in ('call', 'email', 'whatsapp', 'social', 'meeting', 'follow_up') and a.happened_at > now() - interval '32 days'
  )
  select jsonb_build_object(
    'total', (select count(*) from l),
    'new_this_month', (select count(*) from l where created_at >=
      date_trunc('month', now() at time zone 'Europe/Bucharest') at time zone 'Europe/Bucharest'),
    'contacted', (select count(*) from l where contacted_at is not null),
    'replied', (select count(*) from l where replied_at is not null),
    'meetings', (select count(*) from public.tasks t left join l on l.id = t.lead_id
      where t.workspace_id = private.my_workspace() and t.kind = 'meeting' and t.status <> 'done' and t.due_at >= now()
        and (t.lead_id is null or l.id is not null)),
    'proposals', (select count(*) from l where exists (select 1 from public.lead_stage_history h where h.lead_id = l.id and h.new_status = 'proposal_sent')
      or exists (select 1 from public.activities a where a.lead_id = l.id and a.type = 'proposal')),
    'won', (select count(*) from l where status = 'won'),
    'lost', (select count(*) from l where status = 'lost'),
    'open_value', (select coalesce(sum(estimated_value), 0) from l where status not in ('won', 'lost')),
    'won_value', (select coalesce(sum(won_value), 0) from l where status = 'won'),
    'stages', (select coalesce(jsonb_object_agg(status, n), '{}') from (select status, count(*) n from l group by status) s),
    'daily', (select jsonb_agg(jsonb_build_object('day', d.day,
        'leads', (select count(*) from l where (l.created_at at time zone 'Europe/Bucharest')::date = d.day),
        'calls', (select count(*) from contacts c where c.day = d.day and c.is_call),
        'other', (select count(*) from contacts c where c.day = d.day and not c.is_call)) order by d.day) from days d)
  )
$$;

-- ----------------------------------------------------------------- rapoarte
-- Etapele se numără pe lead-uri distincte, indiferent dacă pasul a fost notat ca activitate,
-- ca mutare în pipeline sau (la întâlniri) ca programare.
create function public.report_users(p_from timestamptz, p_to timestamptz)
returns table (user_id uuid, leads_found bigint, calls bigint, contacted bigint, positive bigint, meetings bigint,
  proposals bigint, won bigint, lost bigint, won_value numeric)
language sql stable security invoker set search_path = '' as $$
  with l as (select * from public.leads where workspace_id = private.my_workspace() and deleted_at is null),
  a as (select a.* from public.activities a join l on l.id = a.lead_id where a.happened_at >= p_from and a.happened_at < p_to),
  h as (select h.* from public.lead_stage_history h join l on l.id = h.lead_id where h.changed_at >= p_from and h.changed_at < p_to),
  t as (select t.* from public.tasks t join l on l.id = t.lead_id where t.kind = 'meeting' and t.created_at >= p_from and t.created_at < p_to)
  select m.user_id,
    (select count(*) from l where l.created_by = m.user_id and l.created_at >= p_from and l.created_at < p_to),
    (select count(*) from a where a.created_by = m.user_id and a.type = 'call'),
    (select count(distinct a.lead_id) from a where a.created_by = m.user_id
      and a.type in ('call', 'email', 'whatsapp', 'social', 'meeting', 'proposal', 'follow_up') and a.outcome is distinct from 'wrong_number'),
    (select count(*) from a where a.created_by = m.user_id
      and (a.outcome in ('interested', 'requested_offer', 'meeting_scheduled') or a.interest in ('very_interested', 'interested'))),
    (select count(*) from (
      select h.lead_id from h where h.changed_by = m.user_id and h.new_status = 'meeting_scheduled'
      union select t.lead_id from t where t.created_by = m.user_id
      union select a.lead_id from a where a.created_by = m.user_id and a.outcome = 'meeting_scheduled') x),
    (select count(*) from (
      select h.lead_id from h where h.changed_by = m.user_id and h.new_status = 'proposal_sent'
      union select a.lead_id from a where a.created_by = m.user_id and a.type = 'proposal') x),
    (select count(*) from l where l.status = 'won' and coalesce(l.assigned_to, l.created_by) = m.user_id and l.won_at >= p_from and l.won_at < p_to),
    (select count(*) from l where l.status = 'lost' and coalesce(l.assigned_to, l.created_by) = m.user_id and l.lost_at >= p_from and l.lost_at < p_to),
    (select coalesce(sum(l.won_value), 0) from l where l.status = 'won' and coalesce(l.assigned_to, l.created_by) = m.user_id and l.won_at >= p_from and l.won_at < p_to)
  from public.workspace_members m where m.workspace_id = private.my_workspace()
  order by m.joined_at
$$;

-- Cohortă: lead-urile adăugate în interval, grupate după sursă sau domeniu, și ce s-a ales de ele.
create function public.report_breakdown(p_dimension text, p_from timestamptz, p_to timestamptz, p_user uuid default null)
returns table (key text, leads bigint, contacted bigint, replied bigint, won bigint, lost bigint, won_value numeric)
language sql stable security invoker set search_path = '' as $$
  select coalesce(case p_dimension when 'source' then l.source when 'industry' then l.industry end, ''),
    count(*), count(l.contacted_at), count(l.replied_at),
    count(*) filter (where l.status = 'won'), count(*) filter (where l.status = 'lost'),
    coalesce(sum(l.won_value) filter (where l.status = 'won'), 0)
  from public.leads l
  where l.workspace_id = private.my_workspace() and l.deleted_at is null and l.created_at >= p_from and l.created_at < p_to
    and (p_user is null or coalesce(l.assigned_to, l.created_by) = p_user)
  group by 1 order by 5 desc, 2 desc
$$;

-- -------------------------------------------------------------- notificări
-- Notificările legate de timp se creează când aplicația e deschisă (la încărcare și periodic).
-- Cheia de deduplicare garantează o singură notificare per termen.
create function public.sync_due_notifications() returns int
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  ws uuid := private.my_workspace();
  n int;
begin
  if uid is null or ws is null then return 0; end if;
  insert into public.notifications (workspace_id, user_id, type, message, lead_id, task_id, dedupe_key)
  select ws, uid, x.type, x.message, x.lead_id, x.task_id, x.key from (
    select case when t.kind = 'meeting' then 'meeting_upcoming' else 'task_due' end as type,
      case when t.kind = 'meeting' then 'Întâlnire: ' else 'Task scadent: ' end || t.title ||
        ' (' || to_char(t.due_at at time zone 'Europe/Bucharest', 'DD.MM.YYYY HH24:MI') || ')' as message,
      t.lead_id, t.id as task_id, 'task:' || t.id || ':' || extract(epoch from t.due_at)::bigint as key
    from public.tasks t left join public.leads l on l.id = t.lead_id
    where t.workspace_id = ws and t.status <> 'done' and coalesce(t.assigned_to, t.created_by) = uid and l.deleted_at is null
      and t.due_at < (case when t.kind = 'meeting' then now() + interval '24 hours'
        else (((now() at time zone 'Europe/Bucharest')::date + 1)::timestamp at time zone 'Europe/Bucharest') end)
      and (t.kind <> 'meeting' or t.due_at > now() - interval '1 day')
    union all
    select 'follow_up_overdue', 'Follow-up întârziat: ' || l.company_name ||
        ' (' || to_char(l.next_follow_up_at at time zone 'Europe/Bucharest', 'DD.MM.YYYY HH24:MI') || ')',
      l.id, null, 'followup:' || l.id || ':' || extract(epoch from l.next_follow_up_at)::bigint
    from public.leads l
    where l.workspace_id = ws and l.deleted_at is null and l.next_follow_up_at < now()
      and coalesce(l.assigned_to, l.created_by) = uid
  ) x on conflict (user_id, dedupe_key) do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

-- ------------------------------------------------- ștergere definitivă (GDPR)
create function public.purge_lead(p_lead uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  ws uuid;
begin
  select workspace_id into ws from public.leads where id = p_lead and deleted_at is not null for update;
  if ws is null or not private.is_owner(ws) then
    raise exception 'Numai Owner-ul poate șterge definitiv, și numai lead-uri aflate în coș' using errcode = '42501';
  end if;
  delete from public.audit_logs where workspace_id = ws and entity_id in (
    select p_lead union select id from public.lead_contacts where lead_id = p_lead
    union select id from public.activities where lead_id = p_lead union select id from public.tasks where lead_id = p_lead);
  delete from public.leads where id = p_lead;
end $$;

revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated, service_role;
revoke execute on all functions in schema private from public, anon;
grant execute on function private.is_member(uuid), private.is_owner(uuid), private.my_workspace(), private.shares_workspace(uuid),
  private.assert_assignee(uuid, uuid), private.fold(text), private.norm_name(text), private.norm_domain(text),
  private.norm_phone(text), private.norm_email(text), private.score_lead(public.leads), private.lead_content(public.leads)
  to authenticated, service_role;
