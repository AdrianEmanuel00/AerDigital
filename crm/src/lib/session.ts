import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export type Member = { id: string; name: string; email: string; role: "owner" | "member"; active: boolean };

/** Utilizatorul curent, workspace-ul și echipa. Trimite la login dacă nu există sesiune. */
export const requireSession = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/login");

  const { data: rows, error } = await supabase
    .from("workspace_members")
    .select("user_id, role, active, workspaces(id, name, priority_industries), profiles(full_name, email, preferences)")
    .order("joined_at");
  if (error) throw new Error(`Nu pot citi echipa: ${error.message}`);
  const me = rows.find((r) => r.user_id === userId && r.active);
  if (!me?.workspaces || !me.profiles) redirect("/auth/no-access");

  const members: Member[] = rows.map((r) => ({
    id: r.user_id,
    name: r.profiles?.full_name ?? "Utilizator",
    email: r.profiles?.email ?? "",
    role: r.role as Member["role"],
    active: r.active,
  }));
  return {
    supabase,
    userId,
    isOwner: me.role === "owner",
    me: members.find((m) => m.id === userId)!,
    members,
    workspace: me.workspaces,
    preferences: (me.profiles.preferences ?? {}) as { lead_columns?: { id: string; visible: boolean }[] },
  };
});
