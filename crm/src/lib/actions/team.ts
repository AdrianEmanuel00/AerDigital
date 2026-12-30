"use server";

import { createHash, randomBytes } from "node:crypto";
import { refresh } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { dbError, fail, invalid, ok, type Result } from "@/lib/result";
import { requireSession } from "@/lib/session";
import { createAdminClient, hasAdmin } from "@/lib/supabase/admin";
import { siteUrl } from "@/lib/urls";

export async function inviteMember(rawEmail: string, role: "owner" | "member"): Promise<Result<{ link: string | null }>> {
  const { supabase, isOwner, workspace, userId, members } = await requireSession();
  if (!isOwner) return fail("Numai Owner-ul poate invita.");
  if (!hasAdmin()) return fail("Lipsește SUPABASE_SERVICE_ROLE_KEY pe server. Fără ea, invitatul nu își poate crea contul.");
  const email = z.email("Email invalid").safeParse(String(rawEmail).trim().toLowerCase());
  if (!email.success) return invalid(email.error);
  if (role !== "owner" && role !== "member") return fail("Rol invalid");

  const existing = members.find((m) => m.email === email.data);
  if (existing?.active) return fail("Această persoană este deja în echipă.");
  if (existing) {
    const { error } = await supabase.from("workspace_members").update({ active: true, role }).eq("user_id", existing.id).eq("workspace_id", workspace.id);
    if (error) return dbError(error);
    refresh();
    return ok({ link: null });
  }

  const token = randomBytes(32).toString("hex");
  await supabase.from("workspace_invitations").update({ revoked_at: new Date().toISOString() })
    .eq("workspace_id", workspace.id).eq("email", email.data).is("accepted_at", null).is("revoked_at", null);
  const { error } = await supabase.from("workspace_invitations").insert({
    workspace_id: workspace.id, email: email.data, role, invited_by: userId,
    token_hash: createHash("sha256").update(token).digest("hex"),
  });
  if (error) return dbError(error);
  refresh();
  return ok({ link: `${siteUrl(await headers())}/invite/${token}` });
}

export async function revokeInvitation(id: string): Promise<Result> {
  const { supabase } = await requireSession();
  const { error } = await supabase.from("workspace_invitations").update({ revoked_at: new Date().toISOString() }).eq("id", id);
  if (error) return dbError(error);
  refresh();
  return ok(undefined);
}

export async function updateMember(userId: string, patch: { role?: "owner" | "member"; active?: boolean }): Promise<Result> {
  const { supabase, isOwner, workspace } = await requireSession();
  if (!isOwner) return fail("Numai Owner-ul poate modifica echipa.");
  const parsed = z.object({ role: z.enum(["owner", "member"]).optional(), active: z.boolean().optional() }).safeParse(patch);
  if (!parsed.success) return fail("Date invalide");
  const { error } = await supabase.from("workspace_members").update(parsed.data).eq("workspace_id", workspace.id).eq("user_id", userId);
  if (error) return dbError(error);
  refresh();
  return ok(undefined);
}

/** Link de resetare pe care Owner-ul îl trimite personal, pentru când emailul nu este configurat. */
export async function createResetLink(userId: string): Promise<Result<{ link: string }>> {
  const { isOwner, members } = await requireSession();
  const member = members.find((m) => m.id === userId && m.active);
  if (!isOwner || !member) return fail("Numai Owner-ul poate genera linkuri de resetare.");
  if (!hasAdmin()) return fail("Lipsește SUPABASE_SERVICE_ROLE_KEY pe server.");
  const { data, error } = await createAdminClient().auth.admin.generateLink({ type: "recovery", email: member.email });
  if (error) return fail("Linkul nu a putut fi generat.");
  return ok({ link: `${siteUrl(await headers())}/auth/confirm?token_hash=${data.properties.hashed_token}` });
}

export async function saveWorkspace(name: string, industries: string[]): Promise<Result> {
  const { supabase, isOwner, workspace } = await requireSession();
  if (!isOwner) return fail("Numai Owner-ul poate modifica setările.");
  const parsed = z.object({ name: z.string().trim().min(1, "Numele este obligatoriu").max(120), industries: z.array(z.string().max(100)).max(60) })
    .safeParse({ name, industries });
  if (!parsed.success) return invalid(parsed.error);
  const { error } = await supabase.from("workspaces").update({ name: parsed.data.name, priority_industries: parsed.data.industries }).eq("id", workspace.id);
  if (error) return dbError(error);
  refresh();
  return ok(undefined);
}

export async function saveProfile(fullName: string): Promise<Result> {
  const { supabase, userId } = await requireSession();
  const name = z.string().trim().min(2, "Scrie numele tău").max(120).safeParse(fullName);
  if (!name.success) return invalid(name.error);
  const { error } = await supabase.from("profiles").update({ full_name: name.data }).eq("id", userId);
  if (error) return dbError(error);
  refresh();
  return ok(undefined);
}
