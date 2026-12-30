import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

/** Contul comun și workspace-ul lui. Trimite la login dacă nu există sesiune. */
export const requireSession = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/login");

  const { data: me, error } = await supabase
    .from("workspace_members")
    .select("role, workspaces(id, name, priority_industries), profiles(preferences)")
    .eq("user_id", userId).eq("active", true).maybeSingle();
  if (error) throw new Error(`Nu pot citi contul: ${error.message}`);
  if (!me?.workspaces || !me.profiles) redirect("/auth/no-access");

  return {
    supabase,
    userId,
    isOwner: me.role === "owner",
    workspace: me.workspaces,
    preferences: (me.profiles.preferences ?? {}) as { lead_columns?: { id: string; visible: boolean }[] },
  };
});
