"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import type { Json } from "@/lib/database.types";
import type { Audit } from "@/lib/finder/audit";
import { needText, type Reason } from "@/lib/finder/score";
import { dbError, fail, ok, type Result } from "@/lib/result";
import { requireSession } from "@/lib/session";

const idsSchema = z.array(z.uuid()).min(1).max(100);

/** Mută firmele alese în tabelul de lead-uri, cu tot ce s-a aflat despre ele. Cele care există deja sunt doar legate, nu dublate. */
export async function takeProspects(raw: string[]): Promise<Result<{ added: number; existing: number }>> {
  const ids = idsSchema.safeParse(raw);
  if (!ids.success) return fail("Alege între 1 și 100 de firme.");
  const { supabase, workspace, userId } = await requireSession();
  const { data: rows, error } = await supabase.from("prospects").select("*").in("id", ids.data).in("status", ["new", "ignored"]);
  if (error) return dbError(error);
  if (!rows.length) return fail("Firmele au fost deja mutate.");
  const { data: known, error: e1 } = await supabase.rpc("check_import_rows", { p_rows: rows.map((p) => ({ website: p.website, phone: p.phone, email: p.email })) });
  if (e1) return dbError(e1);

  let [added, existing] = [0, 0];
  for (const [i, p] of rows.entries()) {
    let leadId = known[i]?.match_id ?? null;
    if (leadId) existing++;
    else {
      const audit = p.audit as Partial<Audit>;
      const reasons = p.reasons as unknown as Reason[];
      const issues = audit.issues ?? [];
      const working = Boolean(p.website) && audit.state !== "down" && audit.state !== "parked";
      const { data: lead, error: e } = await supabase.from("leads").insert({
        workspace_id: workspace.id, company_name: p.name, industry: p.industry, city: p.city, county: p.county, address: p.address, phone: p.phone, email: p.email,
        website: working ? p.website : null, facebook: p.facebook, instagram: p.instagram, social_active: Boolean(p.facebook || p.instagram),
        website_status: !p.checked_at || audit.state === "unknown" ? "unknown" : !working ? "none" : audit.state === "weak" ? "outdated" : "working",
        website_issues: working ? [...(issues.includes("not_mobile") ? ["not_mobile"] : []), ...(issues.includes("no_contact") ? ["no_contact_form"] : []), ...(issues.includes("no_booking") ? ["no_booking"] : [])] : [],
        digital_need: needText(reasons) || null, notes: !working && p.website ? `Site vechi, nefuncțional la verificare: ${p.website}` : null,
        source: "finder", source_url: p.facebook ?? p.website ?? p.platform_url, external_id: p.external_id, assigned_to: userId,
        finder: p.checked_at ? ({ need: p.need, fit: p.fit, reasons, pitch: p.pitch, research: p.research, checked_at: p.checked_at } as unknown as Json) : null,
      }).select("id").single();
      if (e) return dbError(e);
      leadId = lead.id;
      added++;
    }
    const { error: e2 } = await supabase.from("prospects").update({ status: "selected", lead_id: leadId }).eq("id", p.id);
    if (e2) return dbError(e2);
  }
  refresh();
  return ok({ added, existing });
}

export async function setProspects(raw: string[], status: "ignored" | "new"): Promise<Result> {
  const ids = idsSchema.safeParse(raw);
  if (!ids.success || (status !== "ignored" && status !== "new")) return fail("Alege cel puțin o firmă.");
  const { supabase } = await requireSession();
  const { error } = await supabase.from("prospects").update({ status }).in("id", ids.data).in("status", ["new", "ignored"]);
  if (error) return dbError(error);
  refresh();
  return ok(undefined);
}
