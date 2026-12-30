"use server";

import { randomUUID } from "node:crypto";
import { refresh } from "next/cache";
import { z } from "zod";
import * as C from "@/lib/constants";
import { IMPORT_FIELDS, mapRow, type ImportDefaults, type RawRow } from "@/lib/csv";
import { dbError, fail, ok, type Result } from "@/lib/result";
import { leadSchema, parseAmount } from "@/lib/schemas";
import { requireSession } from "@/lib/session";

const MAX = 250;
const rowsSchema = z.array(z.partialRecord(z.enum(C.keys(IMPORT_FIELDS)), z.string().max(6000))).min(1).max(MAX);
const defaultsSchema = z.object({ source: z.string().trim().min(1).max(100), assigned_to: z.union([z.literal(""), z.uuid()]), no_website: z.boolean() });

export type RowCheck = {
  error: string | null;
  warnings: string[];
  duplicate: { id: string; name: string; reasons: string[] } | null;
  keys: string[];
};

async function check(rows: RawRow[], defaults: ImportDefaults) {
  const { supabase, members } = await requireSession();
  const mapped = rows.map((r) => {
    const m = mapRow(r, defaults, members);
    const parsed = leadSchema.safeParse(m.input);
    const amount = parseAmount(m.won_value);
    const issue = parsed.success ? null : parsed.error.issues[0]!;
    const error = issue ? `${IMPORT_FIELDS[issue.path[0] as keyof typeof IMPORT_FIELDS] ?? "Rând"}: ${issue.message}` : Number.isNaN(amount) ? "Valoare contract: Sumă invalidă" : null;
    return { ...m, values: parsed.success ? parsed.data : null, amount: Number.isNaN(amount) ? null : amount, error };
  });
  const { data, error } = await supabase.rpc("check_import_rows", {
    p_rows: mapped.map(({ input: i }) => ({ company_name: i.company_name, website: i.website, phone: i.phone, email: i.email })),
  });
  if (error) throw new Error(error.message);
  const checks: RowCheck[] = mapped.map((m, i) => {
    const d = data[i]!;
    return {
      error: m.error, warnings: m.problems,
      duplicate: d.match_id ? { id: d.match_id, name: d.match_name, reasons: d.match_reasons } : null,
      keys: ([["name", d.name_key], ["website", d.domain_key], ["phone", d.phone_key], ["email", d.email_key]] as const).filter(([, k]) => k).map(([t, k]) => `${t}:${k}`),
    };
  });
  return { mapped, checks };
}

export async function checkImport(rawRows: RawRow[], rawDefaults: ImportDefaults): Promise<Result<RowCheck[]>> {
  const rows = rowsSchema.safeParse(rawRows);
  const defaults = defaultsSchema.safeParse(rawDefaults);
  if (!rows.success || !defaults.success) return fail("Fișierul conține celule prea lungi sau setări invalide.");
  return ok((await check(rows.data, defaults.data)).checks);
}

export type RowOutcome = { status: "imported"; id: string } | { status: "duplicate"; name: string } | { status: "rejected"; error: string };

/** Importă un lot. Verifică din nou totul pe server: datele pot să se fi schimbat de la previzualizare. */
export async function importRows(rawRows: RawRow[], rawDefaults: ImportDefaults, allowDuplicate: boolean[]): Promise<Result<RowOutcome[]>> {
  const rows = rowsSchema.safeParse(rawRows);
  const defaults = defaultsSchema.safeParse(rawDefaults);
  if (!rows.success || !defaults.success) return fail("Fișierul conține celule prea lungi sau setări invalide.");
  const { supabase, workspace } = await requireSession();
  const { mapped, checks } = await check(rows.data, defaults.data);

  const seen = new Map<string, string>();
  const outcome: RowOutcome[] = [];
  const leads = [];
  const contacts = [];
  for (const [i, m] of mapped.entries()) {
    const c = checks[i]!;
    const inFile = c.keys.map((k) => seen.get(k)).find(Boolean);
    if (m.error || !m.values) outcome.push({ status: "rejected", error: m.error ?? "Date invalide" });
    else if ((c.duplicate || inFile) && !allowDuplicate[i]) outcome.push({ status: "duplicate", name: c.duplicate?.name ?? inFile! });
    else {
      const id = randomUUID();
      leads.push({
        ...m.values, id, workspace_id: workspace.id, status: m.input.status, lost_reason: m.lost_reason,
        won_value: m.input.status === "won" ? m.amount : null,
      });
      const contact = m.input.contact_name.trim().slice(0, 160);
      if (contact) contacts.push({ workspace_id: workspace.id, lead_id: id, full_name: contact, position: m.input.contact_position.trim().slice(0, 100) || null, is_primary: true });
      outcome.push({ status: "imported", id });
      c.keys.forEach((k) => seen.set(k, m.values!.company_name));
    }
  }
  if (leads.length) {
    const { error } = await supabase.from("leads").insert(leads);
    if (error) return dbError(error);
    if (contacts.length) {
      const { error: e } = await supabase.from("lead_contacts").insert(contacts);
      if (e) console.error("[import contacts]", e.message);
    }
    refresh();
  }
  return ok(outcome);
}
