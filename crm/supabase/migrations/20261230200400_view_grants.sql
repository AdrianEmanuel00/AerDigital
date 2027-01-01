-- Privilegiile implicite Supabase dau acces și rolului anon la vederi noi. RLS îl oprea oricum; îl retragem explicit.
revoke all on public.leads_list, public.timeline from anon, authenticated;
grant select on public.leads_list, public.timeline to authenticated;
