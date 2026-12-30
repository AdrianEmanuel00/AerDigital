import { DialogsProvider } from "@/components/app/dialogs";
import { RealtimeProvider } from "@/components/app/realtime";
import { Shell } from "@/components/app/shell";
import { TeamProvider } from "@/components/app/team-context";
import { requireSession } from "@/lib/session";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const { supabase, userId, isOwner, members, workspace } = await requireSession();
  const [notifications, unread, overdue] = await Promise.all([
    supabase.from("notifications").select("id, type, message, lead_id, read_at, created_at").order("created_at", { ascending: false }).limit(30),
    supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null),
    supabase.from("tasks").select("id, leads(deleted_at)", { count: "exact" }).eq("assigned_to", userId).neq("status", "done").lt("due_at", new Date().toISOString()),
  ]);
  return (
    <TeamProvider userId={userId} isOwner={isOwner} members={members}>
      <RealtimeProvider workspaceId={workspace.id} userId={userId}>
        <DialogsProvider>
          <Shell notifications={notifications.data ?? []} unread={unread.count ?? 0}
            overdue={(overdue.data ?? []).filter((t) => !t.leads?.deleted_at).length}>
            {children}
          </Shell>
        </DialogsProvider>
      </RealtimeProvider>
    </TeamProvider>
  );
}
