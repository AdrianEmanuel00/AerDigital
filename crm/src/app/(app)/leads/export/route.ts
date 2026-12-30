import type { NextRequest } from "next/server";
import * as C from "@/lib/constants";
import { IMPORT_FIELDS, toCsv } from "@/lib/csv";
import { date, dateTime, today } from "@/lib/format";
import { applyFilters, parseFilters } from "@/lib/lead-filters";
import { requireSession } from "@/lib/session";

/** Export cu toate câmpurile, pentru filtrele curente. RLS limitează rândurile la workspace-ul utilizatorului. */
export async function GET(request: NextRequest) {
  const { supabase, members } = await requireSession();
  const filters = parseFilters(Object.fromEntries(request.nextUrl.searchParams));
  const name = (id: string | null) => members.find((m) => m.id === id)?.name ?? "";
  const rows: unknown[][] = [];
  const amount = (v: number | null) => (v === null ? "" : String(v).replace(".", ","));

  const fields = Object.entries(IMPORT_FIELDS);
  const extra = ["Scor", "Scor automat", "Motivare scor", "Detalii pierdere", "Este decident", "Telefon contact", "Email contact", "Ultima interacțiune", "Contactat la", "Câștigat la", "Pierdut la", "Adăugat de", "Data adăugării", "Ultima modificare"];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await applyFilters(supabase.from("leads_list").select("*"), filters).order("created_at").order("id").range(from, from + 999);
    if (error) return new Response("Exportul nu a reușit", { status: 500 });
    const ids = data.map((l) => l.id!);
    const contacts = new Map<string, { position: string | null; phone: string | null; email: string | null; is_decision_maker: boolean }>();
    for (let i = 0; i < ids.length; i += 200) {
      const { data: c, error: e } = await supabase.from("lead_contacts").select("lead_id, position, phone, email, is_decision_maker").eq("is_primary", true).in("lead_id", ids.slice(i, i + 200));
      if (e) return new Response("Exportul nu a reușit", { status: 500 });
      c.forEach((x) => contacts.set(x.lead_id, x));
    }
    for (const l of data) {
      const c = contacts.get(l.id!);
      const special: Record<string, unknown> = {
        industry: l.industry && C.label(C.INDUSTRY, l.industry), website_status: C.label(C.WEBSITE_STATUS, l.website_status),
        website_issues: (l.website_issues ?? []).map((i) => C.label(C.WEBSITE_ISSUES, i)).join(", "), social_active: l.social_active ? "Da" : "Nu",
        source: C.label(C.SOURCE, l.source), discovered_at: date(l.discovered_at), verified_at: l.verified_at && date(l.verified_at),
        priority: C.label(C.PRIORITY, l.priority), assigned_to: name(l.assigned_to), estimated_value: amount(l.estimated_value),
        next_follow_up_at: l.next_follow_up_at && dateTime(l.next_follow_up_at), status: C.label(C.STATUS, l.status),
        lost_reason: l.lost_reason && C.label(C.LOST_REASON, l.lost_reason), won_value: amount(l.won_value), contact_position: c?.position,
      };
      const why = ((l.score_explanation ?? []) as { key: string; points: number }[]).map((s) => `${C.label(C.SCORE_RULE, s.key)} +${s.points}`).join(", ");
      rows.push([
        ...fields.map(([k]) => (k in special ? special[k] : l[k as keyof typeof l])),
        l.opportunity_score, l.score_auto, why, l.lost_reason_details, c?.is_decision_maker ? "Da" : "", c?.phone, c?.email,
        ...[l.last_activity_at, l.contacted_at, l.won_at, l.lost_at].map((v) => v && dateTime(v)), name(l.created_by), dateTime(l.created_at), dateTime(l.updated_at),
      ]);
    }
    if (data.length < 1000) break;
  }
  return new Response(toCsv([[...fields.map(([, l]) => l), ...extra], ...rows]), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="lead-uri-${today()}.csv"`, "Cache-Control": "no-store" },
  });
}
