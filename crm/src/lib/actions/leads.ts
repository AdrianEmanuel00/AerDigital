"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import type { Status } from "@/lib/constants";
import { dbError, fail, invalid, ok, type Result } from "@/lib/result";
import {
  contactSchema, leadSchema, newLeadSchema, statusChangeSchema,
  type ContactInput, type LeadInput, type LeadValues, type NewLeadInput, type StatusChange,
} from "@/lib/schemas";
import { requireSession } from "@/lib/session";

export type Duplicate = { id: string; company_name: string; city: string | null; status: string; reasons: string[] };

export async function findDuplicates(
  input: { company_name: string; website: string; phone: string; email: string },
  exclude?: string,
): Promise<Duplicate[]> {
  const { supabase } = await requireSession();
  const { data, error } = await supabase.rpc("find_duplicate_leads", {
    p_name: String(input.company_name), p_website: String(input.website), p_phone: String(input.phone),
    p_email: String(input.email), p_exclude: exclude,
  });
  if (error) throw new Error(error.message);
  return data as Duplicate[];
}

export async function createLead(
  raw: NewLeadInput, confirmed = false,
): Promise<Result<{ id: string }> | { ok: false; duplicates: Duplicate[]; error?: undefined }> {
  const { supabase, workspace } = await requireSession();
  const parsed = newLeadSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  if (!confirmed) {
    const duplicates = await findDuplicates(raw);
    if (duplicates.length) return { ok: false, duplicates };
  }
  const { contact_name, contact_position, ...lead } = parsed.data;
  const { data, error } = await supabase.from("leads").insert({ ...lead, workspace_id: workspace.id }).select("id").single();
  if (error) return dbError(error);
  if (contact_name) {
    const { error: e } = await supabase.from("lead_contacts").insert({
      workspace_id: workspace.id, lead_id: data.id, full_name: contact_name, position: contact_position, is_primary: true,
    });
    if (e) console.error("[lead contact]", e.message);
  }
  refresh();
  return ok(data);
}

export type FieldConflict = { field: keyof LeadValues; theirs: LeadInput[keyof LeadInput] };
const same = (a: unknown, b: unknown) => {
  if (typeof a === "string" && typeof b === "string" && a.includes("T") && b.includes("T")) return Date.parse(a) === Date.parse(b);
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
};

/**
 * Salvează numai câmpurile schimbate de utilizator față de versiunea pe care a deschis-o.
 * Dacă între timp colegul a schimbat alte câmpuri, modificările se combină; dacă a schimbat aceleași câmpuri,
 * nu se scrie nimic și utilizatorul alege.
 */
export async function updateLead(id: string, version: number, rawBase: LeadInput, raw: LeadInput): Promise<
  Result | { ok: false; error?: undefined; conflict: { by: string; version: number; fields: { field: keyof LeadValues; theirs: unknown }[] } }
> {
  const { supabase, members } = await requireSession();
  const parsed = leadSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const base = leadSchema.safeParse(rawBase);
  if (!z.uuid().safeParse(id).success || !base.success) return fail("Lead-ul are date vechi incompatibile. Reîncarcă pagina.");

  const fields = Object.keys(parsed.data) as (keyof LeadValues)[];
  const changed = fields.filter((f) => !same(parsed.data[f], base.data[f]));
  if (!changed.length) return ok(undefined);
  const patch = Object.fromEntries(changed.map((f) => [f, parsed.data[f]])) as Partial<LeadValues>;

  let expected = version;
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data, error } = await supabase.from("leads").update(patch).eq("id", id).eq("version", expected).is("deleted_at", null).select("id");
    if (error) return dbError(error);
    if (data.length) {
      refresh();
      return ok(undefined);
    }
    const { data: current } = await supabase.from("leads").select("*").eq("id", id).is("deleted_at", null).maybeSingle();
    if (!current) return fail("Lead-ul a fost șters între timp.");
    const clash = changed.filter((f) => !same(current[f], base.data[f]) && !same(current[f], parsed.data[f]));
    if (clash.length) {
      const by = members.find((m) => m.id === current.updated_by)?.name ?? "Un coleg";
      return { ok: false, conflict: { by, version: current.version, fields: clash.map((f) => ({ field: f, theirs: current[f] })) } };
    }
    expected = current.version;
  }
  return fail("Lead-ul este modificat chiar acum. Încearcă din nou.");
}

export async function changeStatus(input: StatusChange): Promise<Result> {
  const { supabase } = await requireSession();
  const parsed = statusChangeSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const v = parsed.data;
  const { data, error } = await supabase.rpc("set_lead_status", {
    p_lead: v.id, p_expected: v.expected, p_status: v.status,
    p_lost_reason: v.lost_reason, p_lost_details: v.lost_details || undefined, p_won_value: v.won_value ?? undefined,
  });
  if (error) return dbError(error);
  refresh();
  if (data === "conflict") return fail("Colegul tău a mutat deja acest lead. Am actualizat etapa afișată.");
  if (data === "not_found") return fail("Lead-ul nu mai există.");
  return ok(undefined);
}

export async function assignLead(id: string, assignedTo: string | null): Promise<Result> {
  const { supabase } = await requireSession();
  const { data, error } = await supabase.from("leads").update({ assigned_to: assignedTo }).eq("id", id).select("id");
  if (error) return dbError(error);
  refresh();
  return data.length ? ok(undefined) : fail("Lead-ul nu mai există.");
}

/** Marchează datele companiei ca verificate astăzi. */
export async function markVerified(id: string, day: string): Promise<Result> {
  const { supabase } = await requireSession();
  if (!z.iso.date().safeParse(day).success) return fail("Dată invalidă");
  const { error } = await supabase.from("leads").update({ verified_at: day }).eq("id", id);
  if (error) return dbError(error);
  refresh();
  return ok(undefined);
}

export async function trashLead(id: string): Promise<Result> {
  const { supabase, isOwner } = await requireSession();
  if (!isOwner) return fail("Numai Owner-ul poate șterge lead-uri.");
  const { error } = await supabase.from("leads").update({ deleted_at: new Date().toISOString() }).eq("id", id);
  if (error) return dbError(error);
  refresh();
  return ok(undefined);
}

export async function restoreLead(id: string): Promise<Result> {
  const { supabase, isOwner } = await requireSession();
  if (!isOwner) return fail("Numai Owner-ul poate restaura lead-uri.");
  const { error } = await supabase.from("leads").update({ deleted_at: null }).eq("id", id);
  if (error) return dbError(error);
  refresh();
  return ok(undefined);
}

/** Ștergere definitivă, cu tot istoricul. Baza de date o permite numai Owner-ului și numai din coș. */
export async function purgeLead(id: string): Promise<Result> {
  const { supabase } = await requireSession();
  const { error } = await supabase.rpc("purge_lead", { p_lead: id });
  if (error) return dbError(error);
  refresh();
  return ok(undefined);
}

export async function saveContact(leadId: string, contactId: string | null, raw: ContactInput): Promise<Result> {
  const { supabase, workspace } = await requireSession();
  const parsed = contactSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const { error } = contactId
    ? await supabase.from("lead_contacts").update(parsed.data).eq("id", contactId).eq("lead_id", leadId)
    : await supabase.from("lead_contacts").insert({ ...parsed.data, lead_id: leadId, workspace_id: workspace.id });
  if (error) return dbError(error);
  refresh();
  return ok(undefined);
}

export async function deleteContact(id: string): Promise<Result> {
  const { supabase } = await requireSession();
  const { error } = await supabase.from("lead_contacts").delete().eq("id", id);
  if (error) return dbError(error);
  refresh();
  return ok(undefined);
}

export type SearchHit = { id: string; company_name: string; city: string | null; status: Status; phone: string | null };
export async function searchLeads(q: string): Promise<SearchHit[]> {
  const { supabase } = await requireSession();
  const { searchPattern } = await import("@/lib/lead-filters");
  const pattern = searchPattern(q);
  if (!pattern) return [];
  const { data, error } = await supabase.from("leads").select("id, company_name, city, status, phone")
    .is("deleted_at", null).ilike("search_text", pattern).order("opportunity_score", { ascending: false }).limit(8);
  if (error) throw new Error(error.message);
  return data as SearchHit[];
}

export async function saveLeadColumns(columns: { id: string; visible: boolean }[]): Promise<Result> {
  const { supabase, userId, preferences } = await requireSession();
  const parsed = z.array(z.object({ id: z.string().max(40), visible: z.boolean() })).max(40).safeParse(columns);
  if (!parsed.success) return fail("Configurație invalidă");
  const { error } = await supabase.from("profiles").update({ preferences: { ...preferences, lead_columns: parsed.data } }).eq("id", userId);
  if (error) return dbError(error);
  refresh();
  return ok(undefined);
}
