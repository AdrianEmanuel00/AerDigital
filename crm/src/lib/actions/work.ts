"use server";

import { refresh } from "next/cache";
import { ACTIVITY_TYPE, OUTCOME } from "@/lib/constants";
import { dbError, fail, invalid, ok, type Result } from "@/lib/result";
import { activitySchema, feedbackSchema, taskSchema, type ActivityInput, type FeedbackInput, type TaskInput } from "@/lib/schemas";
import { requireSession } from "@/lib/session";

export async function logActivity(leadId: string, raw: ActivityInput): Promise<Result> {
  const { supabase, workspace } = await requireSession();
  const parsed = activitySchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const { error } = await supabase.from("activities").insert({ ...parsed.data, lead_id: leadId, workspace_id: workspace.id });
  if (error) return dbError(error);
  refresh();
  return ok(undefined);
}

/** Salvează feedback-ul, apoi (dacă s-a cerut) creează întâlnirea și mută lead-ul. Pașii nereușiți sunt raportați. */
export async function logFeedback(leadId: string, currentStatus: string, raw: FeedbackInput): Promise<Result<{ warning?: string }>> {
  const { supabase, workspace, userId } = await requireSession();
  const parsed = feedbackSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const { move_to, meeting_at, ...feedback } = parsed.data;
  const { error } = await supabase.from("activities").insert({
    ...feedback, is_feedback: true, lead_id: leadId, workspace_id: workspace.id,
    summary: `${ACTIVITY_TYPE[feedback.type]}: ${OUTCOME[feedback.outcome]}`,
  });
  if (error) return dbError(error);

  const warnings: string[] = [];
  if (feedback.outcome === "meeting_scheduled" && meeting_at) {
    const { data: lead } = await supabase.from("leads").select("company_name, assigned_to").eq("id", leadId).single();
    const { error: e } = await supabase.from("tasks").insert({
      workspace_id: workspace.id, lead_id: leadId, kind: "meeting", due_at: meeting_at, priority: "high",
      title: `Întâlnire cu ${lead?.company_name ?? "clientul"}`, assigned_to: lead?.assigned_to ?? userId,
    });
    if (e) warnings.push("întâlnirea nu a fost creată");
  }
  if (move_to && move_to !== currentStatus) {
    const { data, error: e } = await supabase.rpc("set_lead_status", { p_lead: leadId, p_expected: currentStatus, p_status: move_to });
    if (e || data !== "ok") warnings.push("etapa nu a fost schimbată, pentru că lead-ul a fost mutat între timp");
  }
  refresh();
  return ok({ warning: warnings.length ? `Feedback-ul este salvat, dar ${warnings.join(" și ")}.` : undefined });
}

export async function deleteActivity(id: string): Promise<Result> {
  const { supabase } = await requireSession();
  const { data, error } = await supabase.from("activities").delete().eq("id", id).select("id");
  if (error) return dbError(error);
  refresh();
  return data.length ? ok(undefined) : fail("Poți șterge numai activitățile înregistrate de tine.");
}

export async function saveTask(target: { id: string; version: number } | null, leadId: string | null, raw: TaskInput): Promise<Result> {
  const { supabase, workspace } = await requireSession();
  const parsed = taskSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  if (!target) {
    const { error } = await supabase.from("tasks").insert({ ...parsed.data, lead_id: leadId, workspace_id: workspace.id });
    if (error) return dbError(error);
  } else {
    const { data, error } = await supabase.from("tasks").update(parsed.data).eq("id", target.id).eq("version", target.version).select("id");
    if (error) return dbError(error);
    if (!data.length) {
      refresh();
      return fail("Task-ul a fost modificat sau șters între timp de pe alt dispozitiv. Închide fereastra și redeschide task-ul ca să vezi versiunea nouă.");
    }
  }
  refresh();
  return ok(undefined);
}

export async function setTaskStatus(id: string, status: "todo" | "in_progress" | "done"): Promise<Result> {
  const { supabase } = await requireSession();
  if (!["todo", "in_progress", "done"].includes(status)) return fail("Status invalid");
  const { data, error } = await supabase.from("tasks").update({ status }).eq("id", id).select("id");
  if (error) return dbError(error);
  refresh();
  return data.length ? ok(undefined) : fail("Task-ul nu mai există.");
}

export async function deleteTask(id: string): Promise<Result> {
  const { supabase } = await requireSession();
  const { error } = await supabase.from("tasks").delete().eq("id", id);
  if (error) return dbError(error);
  refresh();
  return ok(undefined);
}

export async function markNotificationsRead(ids: string[] | "all"): Promise<Result> {
  const { supabase, userId } = await requireSession();
  let query = supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", userId).is("read_at", null);
  if (ids !== "all") query = query.in("id", ids);
  const { error } = await query;
  if (error) return dbError(error);
  refresh();
  return ok(undefined);
}

/** Creează notificările pentru termene ajunse la scadență. Apelată la deschiderea aplicației și periodic. */
export async function syncDueNotifications(): Promise<void> {
  const { supabase } = await requireSession();
  const { error } = await supabase.rpc("sync_due_notifications");
  if (error) console.error("[notifications]", error.message);
}
