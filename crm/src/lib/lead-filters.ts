import type { PostgrestFilterBuilder } from "@supabase/postgrest-js";
import { fold } from "@/lib/format";

/** Filtrele listei de lead-uri, citite din URL. Aceleași pentru tabel și export. */
export const FILTER_KEYS = [
  "q", "status", "priority", "industry", "county", "city", "assigned", "source", "website", "contacted", "overdue", "tier",
] as const;
export type LeadFilters = Partial<Record<(typeof FILTER_KEYS)[number], string>>;

export const SORTABLE = [
  "company_name", "industry", "city", "county", "source", "opportunity_score", "priority", "status",
  "last_activity_at", "next_follow_up_at", "estimated_value", "created_at", "contact_name", "website", "phone", "email",
] as const;

export type SearchParams = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined;

export function parseFilters(params: SearchParams): LeadFilters {
  return Object.fromEntries(FILTER_KEYS.map((k) => [k, one(params[k])]).filter(([, v]) => v));
}

export function parsePaging(params: SearchParams) {
  const sort = SORTABLE.find((s) => s === one(params.sort)) ?? "created_at";
  const dir = one(params.dir) === "asc" ? "asc" : "desc";
  const size = [25, 50, 100].find((n) => String(n) === one(params.size)) ?? 25;
  const page = Math.max(1, Math.min(10_000, Number.parseInt(one(params.page) ?? "1", 10) || 1));
  return { sort, dir, size, page } as const;
}

/** Șablon ILIKE pentru coloana search_text (fără diacritice, telefon fără prefix). */
export function searchPattern(q: string | undefined): string | null {
  const s = fold(q ?? "").slice(0, 100);
  if (!s) return null;
  const digits = s.replace(/\D/g, "");
  const term = /^[+\d\s().\-/]+$/.test(s) && digits.length >= 3 ? digits.replace(s.startsWith("+40") ? /^40/ : /^(0040|40(?=\d{7,})|0)/, "") : s.replace(/^https?:\/\/(www\.)?/, "");
  return term ? `%${term.replace(/[\\%_*]/g, (c) => (c === "*" ? "" : `\\${c}`))}%` : null;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Query = PostgrestFilterBuilder<any, any, any, any, any, any, any>;

export function applyFilters<Q>(query: Q, f: LeadFilters): Q {
  let q = query as unknown as Query;
  const pattern = searchPattern(f.q);
  if (pattern) q = q.ilike("search_text", pattern);
  for (const k of ["status", "priority", "industry", "county", "city", "source"] as const) if (f[k]) q = q.eq(k, f[k]);
  if (f.assigned === "none") q = q.is("assigned_to", null);
  else if (f.assigned && /^[0-9a-f-]{36}$/.test(f.assigned)) q = q.eq("assigned_to", f.assigned);
  if (f.website === "yes") q = q.eq("has_website", true);
  if (f.website === "no") q = q.eq("website_status", "none");
  if (f.website === "unknown") q = q.eq("has_website", false).eq("website_status", "unknown");
  if (f.contacted === "yes") q = q.not("contacted_at", "is", null);
  if (f.contacted === "no") q = q.is("contacted_at", null);
  if (f.overdue) q = q.eq("follow_up_overdue", true);
  if (f.tier === "hot") q = q.gte("opportunity_score", 70);
  if (f.tier === "warm") q = q.gte("opportunity_score", 40).lt("opportunity_score", 70);
  if (f.tier === "low") q = q.lt("opportunity_score", 40);
  return q as unknown as Q;
}
