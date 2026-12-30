import "server-only";
import { createHash } from "node:crypto";
import { createAdminClient, hasAdmin } from "@/lib/supabase/admin";

const hash = (token: string) => createHash("sha256").update(token).digest("hex");

export async function readInvitation(token: string) {
  if (!hasAdmin() || !/^[0-9a-f]{64}$/.test(token)) return null;
  const { data } = await createAdminClient().from("workspace_invitations").select("email, role, workspaces(name)")
    .eq("token_hash", hash(token)).is("accepted_at", null).is("revoked_at", null).gt("expires_at", new Date().toISOString()).maybeSingle();
  return data;
}
