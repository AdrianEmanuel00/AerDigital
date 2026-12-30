-- Schema CRM: tabele, constrângeri, indexuri.
create extension if not exists pg_trgm with schema extensions;
create extension if not exists pgcrypto with schema extensions;

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

-- ---------------------------------------------------------------- normalizare
-- Funcții IMMUTABLE, folosite de coloanele generate pentru căutare și duplicate.
create function private.fold(t text) returns text
language sql immutable parallel safe set search_path = '' as $$
  select translate(lower(coalesce(t, '')), 'ăâîșşțţáéíóöőúüű', 'aaisstta' || 'eiooouuu')
$$;

create function private.norm_name(t text) returns text
language sql immutable parallel safe set search_path = '' as $$
  select nullif(regexp_replace(
    regexp_replace(
      regexp_replace(private.fold(t), '\m(s\.?\s?r\.?\s?l\.?(\s?-?\s?d\.?)?|s\.?\s?a\.?|p\.?f\.?a\.?|s\.?c\.?|i\.?i\.?)(?=\s|$|,)', ' ', 'g'),
      '&', ' si ', 'g'),
    '[^a-z0-9]+', '', 'g'), '')
$$;

create function private.norm_domain(t text) returns text
language sql immutable parallel safe set search_path = '' as $$
  select case
    when d ~ '^(.+\.)?(facebook|instagram|linkedin|tiktok|google|goo|linktr|youtube)\.[a-z.]+$' then null
    else nullif(d, '') end
  from (select regexp_replace(regexp_replace(lower(trim(coalesce(t, ''))), '^[a-z]+://', ''), '^www\.|[/?#:].*$', '', 'g') as d) s
$$;

create function private.norm_phone(t text) returns text
language sql immutable parallel safe set search_path = '' as $$
  select nullif(regexp_replace(regexp_replace(coalesce(t, ''), '\D', '', 'g'), '^(0040|40|0)', ''), '')
$$;

create function private.norm_email(t text) returns text
language sql immutable parallel safe set search_path = '' as $$
  select nullif(lower(trim(coalesce(t, ''))), '')
$$;

-- --------------------------------------------------------------------- echipă
create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 120),
  priority_industries text[] not null default array[
    'dental','medical','beauty','auto_service','construction','restaurant',
    'hotel','installations','real_estate','law']::text[],
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (length(trim(full_name)) between 1 and 120),
  email text not null,
  avatar_url text,
  preferences jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.workspace_members (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  active boolean not null default true,
  joined_at timestamptz not null default now(),
  primary key (workspace_id, user_id),
  unique (user_id)
);

create table public.workspace_invitations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  email text not null check (email = lower(trim(email)) and email like '%_@_%'),
  role text not null default 'member' check (role in ('owner', 'member')),
  token_hash text not null unique,
  invited_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz,
  revoked_at timestamptz
);
create index on public.workspace_invitations (workspace_id);
create index on public.workspace_invitations (invited_by);

-- ----------------------------------------------------------------- lead-uri
create table public.leads (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  company_name text not null check (length(trim(company_name)) between 1 and 200),
  legal_name text,
  industry text,
  city text,
  county text,
  address text,
  website text,
  website_status text not null default 'unknown'
    check (website_status in ('unknown', 'none', 'working', 'outdated')),
  website_issues text[] not null default '{}'
    check (website_issues <@ array['not_mobile', 'unprofessional', 'no_contact_form', 'no_booking', 'other']::text[]),
  website_issues_other text,
  phone text,
  email text,
  facebook text,
  instagram text,
  linkedin text,
  social_active boolean not null default false,
  google_maps_url text,
  source text not null default 'manual',
  source_url text,
  external_id text,
  discovered_at date not null default (now() at time zone 'Europe/Bucharest')::date,
  verified_at date,
  digital_need text,
  notes text,

  status text not null default 'new' check (status in
    ('new', 'to_verify', 'qualified', 'contacted', 'replied', 'meeting_scheduled',
     'proposal_sent', 'negotiation', 'won', 'lost')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  assigned_to uuid references public.profiles (id) on delete set null,
  estimated_value numeric(12, 2) check (estimated_value >= 0),
  won_value numeric(12, 2) check (won_value >= 0),
  next_follow_up_at timestamptz,
  next_step text,
  lost_reason text check (lost_reason in
    ('price', 'no_budget', 'not_interested', 'has_supplier', 'no_answer', 'other_agency', 'no_need', 'other')),
  lost_reason_details text,

  score_auto smallint not null default 0,
  score_manual smallint check (score_manual between 0 and 100),
  score_manual_by uuid references public.profiles (id) on delete set null,
  score_manual_at timestamptz,
  opportunity_score smallint not null default 0 check (opportunity_score between 0 and 100),
  score_explanation jsonb not null default '[]'::jsonb,

  last_activity_at timestamptz,
  contacted_at timestamptz,
  replied_at timestamptz,
  won_at timestamptz,
  lost_at timestamptz,

  version integer not null default 1,
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,

  name_norm text generated always as (private.norm_name(company_name)) stored,
  domain_norm text generated always as (private.norm_domain(website)) stored,
  phone_norm text generated always as (private.norm_phone(phone)) stored,
  email_norm text generated always as (private.norm_email(email)) stored,
  search_text text generated always as (
    private.fold(company_name) || ' ' || private.fold(legal_name) || ' ' || private.fold(website) || ' ' ||
    private.fold(email) || ' ' || coalesce(private.norm_phone(phone), '')) stored,

  unique (id, workspace_id),
  constraint lost_needs_reason check (status <> 'lost' or lost_reason is not null)
);
create index on public.leads (workspace_id, status) where deleted_at is null;
create index on public.leads (workspace_id, created_at desc) where deleted_at is null;
create index on public.leads (workspace_id, next_follow_up_at) where deleted_at is null;
create index on public.leads (workspace_id, name_norm);
create index on public.leads (workspace_id, domain_norm);
create index on public.leads (workspace_id, phone_norm);
create index on public.leads (workspace_id, email_norm);
create unique index leads_external_id on public.leads (workspace_id, source, external_id)
  where external_id is not null and deleted_at is null;
create index on public.leads (assigned_to);
create index on public.leads (created_by);
create index on public.leads (updated_by);
create index on public.leads (score_manual_by);
create index on public.leads using gin (search_text extensions.gin_trgm_ops);
create index on public.leads using gin (name_norm extensions.gin_trgm_ops);

create table public.lead_contacts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  lead_id uuid not null,
  full_name text not null check (length(trim(full_name)) between 1 and 160),
  position text,
  phone text,
  email text,
  preferred_method text check (preferred_method in ('phone', 'email', 'whatsapp', 'social')),
  is_decision_maker boolean not null default false,
  is_primary boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (lead_id, workspace_id) references public.leads (id, workspace_id) on delete cascade
);
create index on public.lead_contacts (lead_id, workspace_id);
create index on public.lead_contacts (workspace_id);
create index on public.lead_contacts (created_by);
create index on public.lead_contacts (updated_by);
create unique index lead_contacts_one_primary on public.lead_contacts (lead_id) where is_primary;

create table public.activities (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  lead_id uuid not null,
  type text not null check (type in
    ('call', 'email', 'whatsapp', 'social', 'meeting', 'proposal', 'follow_up', 'note', 'other')),
  is_feedback boolean not null default false,
  outcome text check (outcome in
    ('no_answer', 'wrong_number', 'reception', 'decision_maker', 'interested', 'not_interested',
     'call_back', 'requested_offer', 'meeting_scheduled')),
  summary text,
  details text,
  interest text check (interest in ('very_interested', 'interested', 'neutral', 'uninterested')),
  budget text check (budget in ('unknown', 'lt_1000', '1000_2000', '2000_5000', '5000_10000', 'gt_10000')),
  objections text[] not null default '{}' check (objections <@ array[
    'no_budget', 'no_need', 'price', 'has_website', 'has_agency', 'bad_timing', 'not_decider', 'other']::text[]),
  requested_features text[] not null default '{}' check (requested_features <@ array[
    'presentation', 'shop', 'booking', 'contact_form', 'landing', 'seo', 'maintenance', 'other']::text[]),
  timeline text,
  next_step text,
  follow_up_at timestamptz,
  happened_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (lead_id, workspace_id) references public.leads (id, workspace_id) on delete cascade
);
create index on public.activities (lead_id, workspace_id);
create index on public.activities (workspace_id, happened_at desc);
create index on public.activities (created_by);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  lead_id uuid,
  kind text not null default 'other' check (kind in
    ('call', 'send_proposal', 'call_back', 'send_email', 'demo', 'meeting', 'other')),
  title text not null check (length(trim(title)) between 1 and 200),
  description text,
  assigned_to uuid references public.profiles (id) on delete set null,
  due_at timestamptz,
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  status text not null default 'todo' check (status in ('todo', 'in_progress', 'done')),
  version integer not null default 1,
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz,
  foreign key (lead_id, workspace_id) references public.leads (id, workspace_id) on delete cascade,
  constraint meeting_needs_date check (kind <> 'meeting' or due_at is not null)
);
create index on public.tasks (lead_id, workspace_id);
create index on public.tasks (workspace_id, due_at) where status <> 'done';
create index on public.tasks (assigned_to);
create index on public.tasks (created_by);
create index on public.tasks (updated_by);

create table public.lead_stage_history (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  lead_id uuid not null,
  previous_status text,
  new_status text not null,
  lost_reason text,
  changed_by uuid references public.profiles (id) on delete set null,
  changed_at timestamptz not null default now(),
  foreign key (lead_id, workspace_id) references public.leads (id, workspace_id) on delete cascade
);
create index on public.lead_stage_history (lead_id, workspace_id);
create index on public.lead_stage_history (workspace_id, changed_at desc);
create index on public.lead_stage_history (changed_by);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null check (type in
    ('task_due', 'follow_up_overdue', 'meeting_upcoming', 'lead_assigned', 'task_assigned', 'lead_changed')),
  message text not null,
  lead_id uuid references public.leads (id) on delete cascade,
  task_id uuid references public.tasks (id) on delete cascade,
  dedupe_key text,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);
create index on public.notifications (user_id, created_at desc);
create index on public.notifications (workspace_id);
create index on public.notifications (lead_id);
create index on public.notifications (task_id);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete set null,
  entity_type text not null,
  entity_id uuid,
  action text not null,
  changes jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index on public.audit_logs (workspace_id, created_at desc);
create index on public.audit_logs (entity_id);
create index on public.audit_logs (user_id);

-- Din prospectare se păstrează numai identificatorul extern și decizia,
-- nu conținutul rezultatelor (condițiile Google Places nu permit stocarea lui).
create table public.prospect_decisions (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  provider text not null,
  external_id text not null,
  decision text not null default 'ignored' check (decision in ('ignored')),
  decided_by uuid references public.profiles (id) on delete set null,
  decided_at timestamptz not null default now(),
  primary key (workspace_id, provider, external_id)
);
create index on public.prospect_decisions (decided_by);
