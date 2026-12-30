"use server";

import { z } from "zod";
import { COUNTIES, INDUSTRY, keys } from "@/lib/constants";
import { getProvider, type Prospect } from "@/lib/prospecting";
import { dbError, fail, invalid, ok, type Result } from "@/lib/result";
import { requireSession } from "@/lib/session";

const schema = z.object({
  industry: z.enum(keys(INDUSTRY)),
  city: z.string().trim().max(100),
  county: z.union([z.literal(""), z.enum(COUNTIES as [string, ...string[]])]),
  opportunity: z.enum(["any", "new_site", "redesign"]),
  limit: z.coerce.number().refine((n) => [20, 40, 60].includes(n)),
}).refine((v) => v.city || v.county, "Alege un oraș sau un județ");

export type ProspectResult = Prospect & { leadId: string | null; score: number };
export type ProspectSearch = { provider: string; at: string; results: ProspectResult[]; hidden: number };

export async function searchProspects(raw: z.input<typeof schema>): Promise<Result<ProspectSearch>> {
  const { supabase, workspace } = await requireSession();
  const provider = getProvider();
  if (!provider) return fail("Prospectarea automată nu este configurată.");
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const q = parsed.data;
  let found: Prospect[];
  try {
    found = await provider.search({ industry: INDUSTRY[q.industry], city: q.city, county: q.county, limit: q.limit });
  } catch (e) {
    console.error("[prospecting]", e);
    return fail("Sursa de date nu a răspuns. Verifică dacă cheia API este activă și are Places API (New) pornit.");
  }
  const ids = found.map((p) => p.externalId);
  if (!ids.length) return ok({ provider: provider.label, at: new Date().toISOString(), results: [], hidden: 0 });
  const [ignored, existing] = await Promise.all([
    supabase.from("prospect_decisions").select("external_id").eq("provider", provider.id).in("external_id", ids),
    supabase.from("leads").select("id, external_id").eq("source", provider.id).is("deleted_at", null).in("external_id", ids),
  ]);
  const skip = new Set(ignored.data?.map((i) => i.external_id));
  const leads = new Map(existing.data?.map((l) => [l.external_id, l.id]));
  const niche = workspace.priority_industries.includes(q.industry);
  const results = found
    .filter((p) => !skip.has(p.externalId))
    .filter((p) => q.opportunity === "any" || (q.opportunity === "new_site" ? !p.website : Boolean(p.website)))
    // estimare cu aceleași ponderi ca scorul din CRM, dar pe date încă neverificate
    .map((p) => ({ ...p, leadId: leads.get(p.externalId) ?? null, score: (p.website ? 0 : 25) + (niche ? 10 : 0) + (p.phone ? 15 : 0) }))
    .sort((a, b) => b.score - a.score);
  return ok({ provider: provider.label, at: new Date().toISOString(), results, hidden: found.length - results.length });
}

export async function ignoreProspect(externalId: string): Promise<Result> {
  const { supabase, workspace, userId } = await requireSession();
  const provider = getProvider();
  if (!provider || !/^[\w-]{10,300}$/.test(externalId)) return fail("Rezultat necunoscut");
  const { error } = await supabase.from("prospect_decisions").insert({ workspace_id: workspace.id, provider: provider.id, external_id: externalId, decided_by: userId });
  if (error && error.code !== "23505") return dbError(error);
  return ok(undefined);
}

export async function resetIgnored(): Promise<Result<number>> {
  const { supabase, workspace } = await requireSession();
  const { data, error } = await supabase.from("prospect_decisions").delete().eq("workspace_id", workspace.id).select("external_id");
  if (error) return dbError(error);
  return ok(data.length);
}
