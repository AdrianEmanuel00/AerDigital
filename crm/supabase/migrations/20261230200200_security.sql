-- RLS și drepturi. Vizitatorii neautentificați (anon) nu au acces la nimic.
alter table public.workspaces enable row level security;
alter table public.profiles enable row level security;
alter table public.workspace_members enable row level security;
alter table public.workspace_invitations enable row level security;
alter table public.leads enable row level security;
alter table public.lead_contacts enable row level security;
alter table public.activities enable row level security;
alter table public.tasks enable row level security;
alter table public.lead_stage_history enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;
alter table public.prospect_decisions enable row level security;

revoke all on all tables in schema public from anon, authenticated;
grant all on all tables in schema public to service_role;

grant select on public.workspaces, public.profiles, public.workspace_members, public.workspace_invitations,
  public.leads, public.lead_contacts, public.activities, public.tasks, public.lead_stage_history,
  public.notifications, public.audit_logs, public.prospect_decisions to authenticated;
grant insert, update on public.leads to authenticated;
grant insert, update, delete on public.lead_contacts, public.tasks to authenticated;
grant insert, delete on public.activities, public.prospect_decisions to authenticated;
grant insert on public.workspace_invitations to authenticated;
grant update (revoked_at) on public.workspace_invitations to authenticated;
grant update (name, priority_industries) on public.workspaces to authenticated;
grant update (full_name, avatar_url, preferences) on public.profiles to authenticated;
grant update (role, active) on public.workspace_members to authenticated;
grant update (read_at) on public.notifications to authenticated;

create policy "membrii citesc" on public.workspaces for select to authenticated using ((select private.is_member(id)));
create policy "owner modifică" on public.workspaces for update to authenticated
  using ((select private.is_owner(id))) with check ((select private.is_owner(id)));

create policy "eu și colegii" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or private.shares_workspace(id));
create policy "propriul profil" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "membrii citesc" on public.workspace_members for select to authenticated using (private.is_member(workspace_id));
create policy "owner modifică" on public.workspace_members for update to authenticated
  using (private.is_owner(workspace_id)) with check (private.is_owner(workspace_id));

create policy "owner citește" on public.workspace_invitations for select to authenticated using (private.is_owner(workspace_id));
create policy "owner invită" on public.workspace_invitations for insert to authenticated
  with check (private.is_owner(workspace_id) and invited_by = (select auth.uid()) and accepted_at is null
    and expires_at <= now() + interval '8 days');
create policy "owner revocă" on public.workspace_invitations for update to authenticated
  using (private.is_owner(workspace_id)) with check (private.is_owner(workspace_id));

create policy "membrii citesc" on public.leads for select to authenticated using (private.is_member(workspace_id));
create policy "membrii adaugă" on public.leads for insert to authenticated with check (private.is_member(workspace_id));
create policy "membrii modifică" on public.leads for update to authenticated
  using (private.is_member(workspace_id)) with check (private.is_member(workspace_id));

create policy "membrii citesc" on public.lead_contacts for select to authenticated using (private.is_member(workspace_id));
create policy "membrii adaugă" on public.lead_contacts for insert to authenticated with check (private.is_member(workspace_id));
create policy "membrii modifică" on public.lead_contacts for update to authenticated
  using (private.is_member(workspace_id)) with check (private.is_member(workspace_id));
create policy "membrii șterg" on public.lead_contacts for delete to authenticated using (private.is_member(workspace_id));

-- Activitățile și feedback-ul nu se modifică: fără politică de update.
create policy "membrii citesc" on public.activities for select to authenticated using (private.is_member(workspace_id));
create policy "membrii adaugă" on public.activities for insert to authenticated with check (private.is_member(workspace_id));
create policy "autorul sau owner-ul șterge" on public.activities for delete to authenticated
  using (private.is_member(workspace_id) and (created_by = (select auth.uid()) or private.is_owner(workspace_id)));

create policy "membrii citesc" on public.tasks for select to authenticated using (private.is_member(workspace_id));
create policy "membrii adaugă" on public.tasks for insert to authenticated with check (private.is_member(workspace_id));
create policy "membrii modifică" on public.tasks for update to authenticated
  using (private.is_member(workspace_id)) with check (private.is_member(workspace_id));
create policy "membrii șterg" on public.tasks for delete to authenticated using (private.is_member(workspace_id));

create policy "membrii citesc" on public.lead_stage_history for select to authenticated using (private.is_member(workspace_id));

create policy "ale mele" on public.notifications for select to authenticated
  using (user_id = (select auth.uid()) and private.is_member(workspace_id));
create policy "marchez citite" on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "owner citește" on public.audit_logs for select to authenticated using (private.is_owner(workspace_id));

create policy "membrii citesc" on public.prospect_decisions for select to authenticated using (private.is_member(workspace_id));
create policy "membrii adaugă" on public.prospect_decisions for insert to authenticated
  with check (private.is_member(workspace_id) and decided_by = (select auth.uid()));
create policy "membrii șterg" on public.prospect_decisions for delete to authenticated using (private.is_member(workspace_id));

-- ----------------------------------------------------------------- realtime
alter publication supabase_realtime add table
  public.workspaces, public.profiles, public.workspace_members, public.leads, public.lead_contacts,
  public.activities, public.tasks, public.lead_stage_history, public.notifications;

-- Canalul privat „workspace:<id>” (cine e online și ce lead editează).
create policy "canalul echipei: citire" on realtime.messages for select to authenticated
  using (realtime.topic() = 'workspace:' || private.my_workspace()::text);
create policy "canalul echipei: scriere" on realtime.messages for insert to authenticated
  with check (realtime.topic() = 'workspace:' || private.my_workspace()::text);
