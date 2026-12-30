import { Download, Plus, Upload } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Empty, PageHeader } from "@/components/bits";
import { LeadFiltersBar } from "@/components/leads/filters";
import { LeadsTable, type LeadRow } from "@/components/leads/table";
import { Button } from "@/components/ui/button";
import { applyFilters, parseFilters, parsePaging } from "@/lib/lead-filters";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = { title: "Lead-uri" };

export default async function LeadsPage({ searchParams }: PageProps<"/leads">) {
  const params = await searchParams;
  const { supabase, preferences } = await requireSession();
  const filters = parseFilters(params);
  const paging = parsePaging(params);
  const from = (paging.page - 1) * paging.size;
  const query = applyFilters(
    supabase.from("leads_list").select(
      "id, company_name, industry, city, county, website, website_status, phone, email, contact_name, source, opportunity_score, score_manual, priority, status, assigned_to, last_activity_at, next_follow_up_at, follow_up_overdue, estimated_value, created_at",
      { count: "exact" },
    ), filters,
  ).order(paging.sort, { ascending: paging.dir === "asc", nullsFirst: false }).order("id").range(from, from + paging.size - 1);

  const [{ data, count, error }, facets] = await Promise.all([query, supabase.rpc("lead_facets")]);
  // O pagină dincolo de capăt nu este o eroare, ci o listă goală.
  if (error && error.code !== "PGRST103") throw new Error(error.message);
  const rows = (data ?? []) as LeadRow[];
  const total = count ?? 0;
  const active = Object.keys(filters).length > 0;
  const exportQuery = new URLSearchParams(filters as Record<string, string>).toString();

  return (
    <>
      <PageHeader title="Lead-uri" description={`${total} ${total === 1 ? "companie" : "companii"}${active ? " după filtrele alese" : ""}`}>
        <Button variant="outline" asChild><Link href="/prospecting?tab=import"><Upload />Import</Link></Button>
        <Button variant="outline" asChild><a href={`/leads/export${exportQuery && `?${exportQuery}`}`} download><Download />Export</a></Button>
        <Button asChild><Link href="/leads/new"><Plus />Lead nou</Link></Button>
      </PageHeader>
      <LeadFiltersBar filters={filters} facets={facets.data as Record<"cities" | "counties" | "industries" | "sources", string[]>} />
      {rows.length ? (
        <LeadsTable rows={rows} total={total} paging={paging} columns={preferences.lead_columns} />
      ) : active || paging.page > 1 ? (
        <Empty action={<Button variant="outline" asChild><Link href="/leads">Șterge filtrele</Link></Button>}>Niciun lead nu corespunde filtrelor.</Empty>
      ) : (
        <Empty action={<div className="flex gap-2"><Button asChild><Link href="/leads/new">Adaugă primul lead</Link></Button><Button variant="outline" asChild><Link href="/prospecting?tab=import">Importă din CSV</Link></Button></div>}>
          Baza este goală. Adaugă o firmă sau importă o listă pe care o ai deja.
        </Empty>
      )}
    </>
  );
}
