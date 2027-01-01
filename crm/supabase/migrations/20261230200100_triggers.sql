-- Reguli de business aplicate în baza de date, indiferent de unde vine modificarea.

-- ------------------------------------------------------------- apartenență
create function private.is_member(ws uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.workspace_members
    where workspace_id = ws and user_id = (select auth.uid()) and active)
$$;

create function private.is_owner(ws uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.workspace_members
    where workspace_id = ws and user_id = (select auth.uid()) and active and role = 'owner')
$$;

create function private.my_workspace() returns uuid
language sql stable security definer set search_path = '' as $$
  select workspace_id from public.workspace_members where user_id = (select auth.uid()) and active
$$;

-- Colegii rămân vizibili (nume, inițiale) și după dezactivare, ca istoricul să fie citibil.
create function private.shares_workspace(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.workspace_members
    where user_id = other and workspace_id = private.my_workspace())
$$;

create function private.assert_assignee(ws uuid, who uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if who is not null and not exists (select 1 from public.workspace_members
      where workspace_id = ws and user_id = who and active) then
    raise exception 'Responsabilul nu este membru activ al echipei' using errcode = '23514';
  end if;
end $$;

-- ------------------------------------------------- conturi doar cu invitație
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  inv public.workspace_invitations;
begin
  select * into inv from public.workspace_invitations
  where token_hash = encode(sha256(convert_to(coalesce(new.raw_user_meta_data ->> 'invite_token', ''), 'UTF8')), 'hex')
    and email = lower(new.email)
    and accepted_at is null and revoked_at is null and expires_at > now()
  for update;

  if inv.id is null then
    raise exception 'Contul poate fi creat numai cu o invitație validă' using errcode = '42501';
  end if;

  insert into public.profiles (id, full_name, email)
  values (new.id, coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1)), lower(new.email));
  insert into public.workspace_members (workspace_id, user_id, role) values (inv.workspace_id, new.id, inv.role);
  update public.workspace_invitations set accepted_at = now() where id = inv.id;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- Prima pornire: creează workspace-ul și invitația Owner-ului. Rulează din SQL Editor:
--   select private.bootstrap_workspace('AerDigital', 'adresa@exemplu.ro');
create function private.bootstrap_workspace(p_name text, p_email text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  ws uuid;
  token text := encode(extensions.gen_random_bytes(32), 'hex');
begin
  if exists (select 1 from public.workspace_members where role = 'owner' and active) then
    raise exception 'Există deja un Owner. Invită ceilalți utilizatori din pagina Echipă.';
  end if;
  select id into ws from public.workspaces order by created_at limit 1;
  if ws is null then
    insert into public.workspaces (name) values (p_name) returning id into ws;
  end if;
  update public.workspace_invitations set revoked_at = now()
    where workspace_id = ws and accepted_at is null and revoked_at is null;
  insert into public.workspace_invitations (workspace_id, email, role, token_hash)
  values (ws, lower(trim(p_email)), 'owner', encode(sha256(convert_to(token, 'UTF8')), 'hex'));
  return '/invite/' || token;
end $$;
revoke all on function private.bootstrap_workspace(text, text) from public, authenticated, service_role;

create function private.keep_one_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.workspace_id <> old.workspace_id or new.user_id <> old.user_id then
    raise exception 'Apartenența nu poate fi mutată' using errcode = '42501';
  end if;
  -- blochează rândurile de owner, ca două retrageri simultane să nu lase echipa fără administrator
  perform 1 from public.workspace_members where workspace_id = new.workspace_id and role = 'owner' for update;
  if not exists (select 1 from public.workspace_members
      where workspace_id = new.workspace_id and role = 'owner' and active) then
    raise exception 'Echipa trebuie să aibă cel puțin un Owner activ' using errcode = '23514';
  end if;
  return null;
end $$;
create trigger keep_one_owner after update on public.workspace_members
  for each row execute function private.keep_one_owner();

-- ------------------------------------------------------------------- scor
create function private.score_lead(l public.leads) returns jsonb
language plpgsql stable set search_path = '' as $$
declare
  items jsonb := '[]'::jsonb;
  has_problems boolean := l.website_status = 'outdated' or cardinality(l.website_issues) > 0;
begin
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

-- Coloane derivate: nu contează ca „editare” la detectarea conflictelor.
create function private.lead_content(l public.leads) returns jsonb
language sql immutable set search_path = '' as $$
  select to_jsonb(l) - array['score_auto', 'opportunity_score', 'score_explanation', 'last_activity_at',
    'contacted_at', 'replied_at', 'won_at', 'lost_at', 'version', 'updated_at', 'updated_by',
    'name_norm', 'domain_norm', 'phone_norm', 'email_norm', 'search_text', 'score_manual_by', 'score_manual_at']
$$;

create function private.leads_before() returns trigger
language plpgsql set search_path = '' as $$
declare
  uid uuid := auth.uid();
  col text;
begin
  -- textele goale devin null
  new.company_name := trim(new.company_name);
  new.legal_name := nullif(trim(new.legal_name), '');
  new.industry := nullif(trim(new.industry), '');
  new.city := nullif(trim(new.city), '');
  new.county := nullif(trim(new.county), '');
  new.address := nullif(trim(new.address), '');
  new.website := nullif(trim(new.website), '');
  new.phone := nullif(trim(new.phone), '');
  new.email := nullif(trim(new.email), '');
  new.facebook := nullif(trim(new.facebook), '');
  new.instagram := nullif(trim(new.instagram), '');
  new.linkedin := nullif(trim(new.linkedin), '');
  new.google_maps_url := nullif(trim(new.google_maps_url), '');
  new.source_url := nullif(trim(new.source_url), '');
  new.digital_need := nullif(trim(new.digital_need), '');
  new.notes := nullif(trim(new.notes), '');
  new.next_step := nullif(trim(new.next_step), '');

  if new.website is not null and new.website_status = 'none' then
    new.website_status := 'unknown';
  end if;
  if new.website_status = 'none' then
    new.website_issues := '{}';
    new.website_issues_other := null;
  end if;

  if tg_op = 'INSERT' then
    new.version := 1;
    if uid is not null then
      new.created_by := uid;
      new.created_at := now();
      new.deleted_at := null;
    end if;
    new.updated_by := new.created_by;
    if new.assigned_to is not null then perform private.assert_assignee(new.workspace_id, new.assigned_to); end if;
    if new.score_manual is not null then
      new.score_manual_by := uid; new.score_manual_at := now();
    end if;
  else
    if new.workspace_id <> old.workspace_id then
      raise exception 'Lead-ul nu poate fi mutat în alt workspace' using errcode = '42501';
    end if;
    -- fără utilizator (ex. ștergerea unui cont din Supabase) cheia externă trebuie să poată pune null
    if auth.uid() is not null then new.created_by := old.created_by; end if;
    new.created_at := old.created_at;
    if new.assigned_to is distinct from old.assigned_to then
      perform private.assert_assignee(new.workspace_id, new.assigned_to);
    end if;
    if uid is not null and new.deleted_at is distinct from old.deleted_at and not private.is_owner(new.workspace_id) then
      raise exception 'Numai Owner-ul poate șterge sau restaura lead-uri' using errcode = '42501';
    end if;
    if new.score_manual is distinct from old.score_manual then
      new.score_manual_by := case when new.score_manual is null then null else uid end;
      new.score_manual_at := case when new.score_manual is null then null else now() end;
    end if;
  end if;

  if tg_op = 'INSERT' or new.status is distinct from old.status then
    if new.status in ('contacted', 'replied', 'meeting_scheduled', 'proposal_sent', 'negotiation', 'won') then
      new.contacted_at := coalesce(new.contacted_at, now());
    end if;
    if new.status in ('replied', 'meeting_scheduled', 'proposal_sent', 'negotiation', 'won') then
      new.replied_at := coalesce(new.replied_at, now());
    end if;
    new.won_at := case when new.status = 'won' then coalesce(new.won_at, now()) end;
    new.lost_at := case when new.status = 'lost' then coalesce(new.lost_at, now()) end;
    if new.status = 'won' then
      new.won_value := coalesce(new.won_value, new.estimated_value);
    end if;
    if new.status <> 'lost' then
      new.lost_reason := null;
      new.lost_reason_details := null;
    end if;
    if new.status in ('won', 'lost') then
      new.next_follow_up_at := null;
    end if;
  end if;

  new.score_explanation := private.score_lead(new);
  select least(100, coalesce(sum((i ->> 'points')::int), 0)) into new.score_auto
    from jsonb_array_elements(new.score_explanation) i;
  new.opportunity_score := coalesce(new.score_manual, new.score_auto);

  if tg_op = 'UPDATE' then
    if private.lead_content(new) is distinct from private.lead_content(old) then
      new.version := old.version + 1;
      new.updated_at := now();
      if uid is not null then new.updated_by := uid; end if;
    else
      new.version := old.version;
    end if;
  end if;
  return new;
end $$;
create trigger leads_before before insert or update on public.leads
  for each row execute function private.leads_before();

-- ------------------------------------------- istoric, notificări pentru lead
create function private.status_label(s text) returns text
language sql immutable set search_path = '' as $$
  select case s
    when 'new' then 'Nou' when 'to_verify' then 'De verificat' when 'qualified' then 'Calificat'
    when 'contacted' then 'Contactat' when 'replied' then 'Răspuns primit'
    when 'meeting_scheduled' then 'Întâlnire programată' when 'proposal_sent' then 'Ofertă trimisă'
    when 'negotiation' then 'Negociere' when 'won' then 'Câștigat' when 'lost' then 'Pierdut' else s end
$$;

create function private.actor_name() returns text
language sql stable security definer set search_path = '' as $$
  select coalesce((select full_name from public.profiles where id = auth.uid()), 'Sistemul')
$$;

create function private.leads_after() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  what text;
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.lead_stage_history (workspace_id, lead_id, previous_status, new_status, lost_reason, changed_by, changed_at)
    values (new.workspace_id, new.id, case when tg_op = 'UPDATE' then old.status end, new.status, new.lost_reason,
            coalesce(uid, new.updated_by), case when tg_op = 'INSERT' then new.created_at else now() end);
  end if;

  if new.assigned_to is not null and new.assigned_to is distinct from uid
     and (tg_op = 'INSERT' or new.assigned_to is distinct from old.assigned_to) then
    insert into public.notifications (workspace_id, user_id, type, message, lead_id)
    values (new.workspace_id, new.assigned_to, 'lead_assigned',
            private.actor_name() || ' ți-a alocat lead-ul ' || new.company_name, new.id);
  end if;

  if tg_op = 'UPDATE' and uid is not null then
    what := case
      when new.deleted_at is not null and old.deleted_at is null then 'a șters lead-ul ' || new.company_name
      when new.status is distinct from old.status then
        'a mutat ' || new.company_name || ' în „' || private.status_label(new.status) || '”'
      when new.estimated_value is distinct from old.estimated_value then
        'a schimbat valoarea estimată pentru ' || new.company_name
      when new.assigned_to is distinct from old.assigned_to then 'a schimbat responsabilul pentru ' || new.company_name
      when new.phone is distinct from old.phone or new.email is distinct from old.email then
        'a schimbat datele de contact pentru ' || new.company_name
    end;
    if what is not null then
      insert into public.notifications (workspace_id, user_id, type, message, lead_id)
      select new.workspace_id, m.user_id, 'lead_changed', private.actor_name() || ' ' || what, new.id
      from public.workspace_members m
      where m.workspace_id = new.workspace_id and m.active and m.user_id <> uid
        and m.user_id in (old.assigned_to, new.assigned_to, new.created_by)
        -- cel căruia tocmai i s-a alocat lead-ul are deja notificarea de alocare
        and not (new.assigned_to is distinct from old.assigned_to and m.user_id is not distinct from new.assigned_to);
    end if;
  end if;
  return null;
end $$;
create trigger leads_after after insert or update on public.leads
  for each row execute function private.leads_after();

-- Schimbarea nișelor prioritare recalculează scorurile.
create function private.workspace_rescore() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.priority_industries is distinct from old.priority_industries then
    update public.leads set industry = industry where workspace_id = new.id;
  end if;
  return null;
end $$;
create trigger workspace_rescore after update on public.workspaces
  for each row execute function private.workspace_rescore();

-- ------------------------------------------------------------- activități
create function private.stamp_author() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null then
    if tg_op = 'INSERT' then new.created_by := auth.uid(); new.created_at := now(); end if;
  end if;
  return new;
end $$;
create trigger stamp_author before insert on public.activities
  for each row execute function private.stamp_author();

create function private.activities_after() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  is_contact boolean := new.type in ('call', 'email', 'whatsapp', 'social', 'meeting', 'proposal', 'follow_up')
    and new.outcome is distinct from 'wrong_number';
  is_reply boolean := new.outcome in ('decision_maker', 'interested', 'not_interested', 'call_back', 'requested_offer', 'meeting_scheduled')
    or new.interest is not null;
begin
  update public.leads l set
    last_activity_at = greatest(l.last_activity_at, new.happened_at),
    contacted_at = case when is_contact then least(l.contacted_at, new.happened_at) else l.contacted_at end,
    replied_at = case when is_reply then least(l.replied_at, new.happened_at) else l.replied_at end,
    next_step = coalesce(new.next_step, l.next_step),
    next_follow_up_at = case
      when new.follow_up_at is not null then new.follow_up_at
      -- revenirea programată a fost făcută: nu mai apare ca restantă
      when is_contact and new.outcome is distinct from 'no_answer' and l.next_follow_up_at <= new.happened_at then null
      else l.next_follow_up_at end
  where l.id = new.lead_id;
  return null;
end $$;
create trigger activities_after after insert on public.activities
  for each row execute function private.activities_after();

-- --------------------------------------------------------------- contacte
create function private.contacts_before() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then new.created_by := auth.uid(); end if;
    if not exists (select 1 from public.lead_contacts where lead_id = new.lead_id and is_primary) then
      new.is_primary := true;
    end if;
  elsif new.lead_id <> old.lead_id or new.workspace_id <> old.workspace_id then
    raise exception 'Contactul nu poate fi mutat' using errcode = '42501';
  end if;
  new.updated_by := coalesce(auth.uid(), new.updated_by);
  new.updated_at := now();
  if new.is_primary then
    update public.lead_contacts set is_primary = false where lead_id = new.lead_id and is_primary and id <> new.id;
  end if;
  return new;
end $$;
create trigger contacts_before before insert or update on public.lead_contacts
  for each row execute function private.contacts_before();

-- --------------------------------------------------------------- task-uri
create function private.tasks_before() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.version := 1;
    if auth.uid() is not null then new.created_by := auth.uid(); new.created_at := now(); end if;
    perform private.assert_assignee(new.workspace_id, new.assigned_to);
  else
    if new.workspace_id <> old.workspace_id then
      raise exception 'Task-ul nu poate fi mutat în alt workspace' using errcode = '42501';
    end if;
    -- fără utilizator (ex. ștergerea unui cont din Supabase) cheia externă trebuie să poată pune null
    if auth.uid() is not null then new.created_by := old.created_by; end if;
    new.created_at := old.created_at;
    new.version := old.version + 1;
    if new.assigned_to is distinct from old.assigned_to then
      perform private.assert_assignee(new.workspace_id, new.assigned_to);
    end if;
  end if;
  new.updated_by := coalesce(auth.uid(), new.updated_by);
  new.updated_at := now();
  new.completed_at := case when new.status = 'done' then coalesce(new.completed_at, now()) end;
  return new;
end $$;
create trigger tasks_before before insert or update on public.tasks
  for each row execute function private.tasks_before();

create function private.tasks_after() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.assigned_to is not null and new.assigned_to is distinct from auth.uid()
     and (tg_op = 'INSERT' or new.assigned_to is distinct from old.assigned_to) then
    insert into public.notifications (workspace_id, user_id, type, message, lead_id, task_id)
    values (new.workspace_id, new.assigned_to, 'task_assigned',
            private.actor_name() || ' ți-a alocat task-ul „' || new.title || '”', new.lead_id, new.id);
  end if;
  return null;
end $$;
create trigger tasks_after after insert or update on public.tasks
  for each row execute function private.tasks_after();

-- ------------------------------------------------------------------ audit
create function private.audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  rec jsonb := to_jsonb(case when tg_op = 'DELETE' then old else new end);
  skip text[] := array['updated_at', 'updated_by', 'version', 'token_hash', 'preferences', 'last_activity_at',
    'score_explanation', 'score_auto', 'name_norm', 'domain_norm', 'phone_norm', 'email_norm', 'search_text'];
  diff jsonb := '{}'::jsonb;
begin
  if tg_op = 'UPDATE' then
    select coalesce(jsonb_object_agg(n.key, jsonb_build_array(o.value, n.value)), '{}'::jsonb) into diff
    from jsonb_each(to_jsonb(new)) n join jsonb_each(to_jsonb(old)) o using (key)
    where n.value is distinct from o.value and not n.key = any (skip);
    if diff = '{}'::jsonb then return null; end if;
  end if;
  -- la ștergerea definitivă a workspace-ului nu mai există părinte
  if tg_op = 'DELETE' and not exists (select 1 from public.workspaces where id = (rec ->> 'workspace_id')::uuid) then
    return null;
  end if;
  insert into public.audit_logs (workspace_id, user_id, entity_type, entity_id, action, changes)
  values (coalesce(rec ->> 'workspace_id', rec ->> 'id')::uuid, auth.uid(), tg_table_name,
          coalesce(rec ->> 'id', rec ->> 'user_id')::uuid, lower(tg_op), diff);
  return null;
end $$;
create trigger audit after insert or update or delete on public.leads for each row execute function private.audit();
create trigger audit after insert or update or delete on public.lead_contacts for each row execute function private.audit();
create trigger audit after insert or delete on public.activities for each row execute function private.audit();
create trigger audit after insert or update or delete on public.tasks for each row execute function private.audit();
create trigger audit after insert or update on public.workspace_members for each row execute function private.audit();
create trigger audit after insert or update on public.workspace_invitations for each row execute function private.audit();
create trigger audit after update on public.workspaces for each row execute function private.audit();
