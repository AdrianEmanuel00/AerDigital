import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/bits";
import { Finder, type Row } from "@/components/prospecting/finder";
import { CsvImport } from "@/components/prospecting/import";
import { COUNTIES, INDUSTRY } from "@/lib/constants";
import { fold } from "@/lib/format";
import { requireSession } from "@/lib/session";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Caută lead-uri" };
const SIZE = 50;
const WEB = { none: ["none"], platform: ["platform"], down: ["down", "parked"], weak: ["weak"], good: ["good"], unknown: ["unknown"] } as const;

export default async function ProspectingPage({ searchParams }: PageProps<"/prospecting">) {
  const params = await searchParams;
  const { supabase, workspace } = await requireSession();
  const str = (k: string) => (typeof params[k] === "string" ? (params[k] as string) : "");
  const importing = str("tab") === "import";
  const county = COUNTIES.includes(str("county")) ? str("county") : "";
  const filters = {
    county, industry: str("industry") in INDUSTRY ? str("industry") : "", web: str("web") in WEB ? str("web") : "",
    q: str("q").slice(0, 80), list: str("list") === "ignored" ? "ignored" : "",
  };
  const page = Math.max(1, Number.parseInt(str("page"), 10) || 1);

  let rows: Row[] = [];
  let total = 0;
  let stats = { total: 0, pending: 0, counties: [] as string[] };
  if (!importing) {
    let query = supabase.from("prospects").select("id, name, industry, city, county, phone, email, website, platform_url, facebook, instagram, audit, checked_at, need, fit, score, reasons, pitch, research", { count: "exact" })
      .eq("status", filters.list || "new");
    // în listă intră numai firmele verificate: înainte de verificare scorul nu spune nimic despre nevoie
    if (!filters.list) query = query.not("checked_at", "is", null);
    if (county) query = query.eq("county", county);
    if (filters.industry) query = query.eq("industry", filters.industry);
    if (filters.web) query = query.in("audit->>state", [...WEB[filters.web as keyof typeof WEB]]);
    const words = fold(filters.q).replace(/[%_\\,()]/g, " ").split(/\s+/).filter(Boolean);
    for (const w of words) query = query.like("search_text", `%${w}%`);
    const [list, s] = await Promise.all([
      query.order("score", { ascending: false }).order("confidence", { ascending: false }).order("id").range((page - 1) * SIZE, page * SIZE - 1),
      supabase.rpc("finder_stats", { p_county: county || undefined }),
    ]);
    if (list.error && list.error.code !== "PGRST103") throw new Error(list.error.message);
    if (s.error) throw new Error(s.error.message);
    rows = (list.data ?? []) as unknown as Row[];
    total = list.count ?? 0;
    stats = s.data as typeof stats;
  }
  return (
    <>
      <PageHeader title="Caută lead-uri" description="Platforma găsește firmele, le verifică site-ul și le ordonează după cât de mult au nevoie de voi." />
      <nav aria-label="Metode" className="mb-5 flex gap-5 border-b">
        {[["Căutare automată", "/prospecting", !importing], ["Import CSV", "/prospecting?tab=import", importing]].map(([l, href, on]) => (
          <Link key={l as string} href={href as string} aria-current={on ? "page" : undefined} className={cn("-mb-px flex h-10 items-center border-b-2 font-medium", on ? "border-primary" : "border-transparent text-muted-foreground hover:text-foreground")}>{l}</Link>
        ))}
      </nav>
      {importing ? <CsvImport /> : <Finder rows={rows} total={total} page={page} size={SIZE} filters={filters} stats={stats} niches={workspace.priority_industries} />}
    </>
  );
}
