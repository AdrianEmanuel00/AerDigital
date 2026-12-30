import type { Metadata } from "next";
import { Bars } from "@/components/bars";
import { Empty, PageHeader, Panel } from "@/components/bits";
import { UrlFilters } from "@/components/url-filters";
import { INDUSTRY, SOURCE, label } from "@/lib/constants";
import { date, dayStart, fromLocalInput, money, num, percent, today } from "@/lib/format";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = { title: "Rapoarte" };
const PERIODS = { "7": "Ultimele 7 zile", "30": "Ultimele 30 de zile", "90": "Ultimele 90 de zile", month: "Luna aceasta", year: "Anul acesta", all: "De la început", custom: "Interval ales" };
const isDay = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

type Row = { key: string; leads: number; contacted: number; replied: number; won: number; lost: number; won_value: number };

export default async function ReportsPage({ searchParams }: PageProps<"/reports">) {
  const params = await searchParams;
  const { supabase } = await requireSession();
  const period = typeof params.period === "string" && params.period in PERIODS ? (params.period as keyof typeof PERIODS) : "30";
  const now = today();
  const first = isDay(params.from) ? params.from : now.slice(0, 8) + "01";
  const last = isDay(params.to) ? params.to : now;
  const from =
    period === "custom" ? fromLocalInput(`${first}T00:00`)! : period === "all" ? "2000-01-01T00:00:00Z"
    : period === "month" ? fromLocalInput(`${now.slice(0, 8)}01T00:00`)! : period === "year" ? fromLocalInput(`${now.slice(0, 5)}01-01T00:00`)! : dayStart(1 - Number(period));
  const to = period === "custom" ? new Date(Date.parse(fromLocalInput(`${last}T23:59`)!) + 60_000).toISOString() : dayStart(1);

  const [users, sources, industries] = await Promise.all([
    supabase.rpc("report_users", { p_from: from, p_to: to }),
    supabase.rpc("report_breakdown", { p_dimension: "source", p_from: from, p_to: to }),
    supabase.rpc("report_breakdown", { p_dimension: "industry", p_from: from, p_to: to }),
  ]);
  const failed = users.error ?? sources.error ?? industries.error;
  if (failed) throw new Error(failed.message);
  const sum = (k: "leads_found" | "calls" | "contacted" | "positive" | "meetings" | "proposals" | "won" | "lost" | "won_value") => users.data!.reduce((s, r) => s + Number(r[k]), 0);
  const metrics = [
    ["leads_found", "Lead-uri găsite"], ["calls", "Apeluri"], ["contacted", "Firme contactate"], ["positive", "Răspunsuri pozitive"], ["meetings", "Întâlniri programate"],
    ["proposals", "Oferte trimise"], ["won", "Contracte câștigate"], ["lost", "Contracte pierdute"],
  ] as const;

  return (
    <>
      <PageHeader title="Rapoarte" description={period === "all" ? "De la început până azi" : `${date(from)} – ${date(new Date(Date.parse(to) - 1).toISOString())}`} />
      <UrlFilters path="/reports" values={{ period, from: first, to: last }} filters={[
        { key: "period", label: "Perioada", options: PERIODS },
        ...(period === "custom" ? [{ key: "from", label: "De la", type: "date" as const }, { key: "to", label: "Până la", type: "date" as const }] : []),
      ]} />
      <div className="space-y-4">
        <Panel title="Rezultate" className="max-w-2xl" bodyClassName="pt-1">
          <table className="w-full tabular-nums">
            <thead className="sr-only"><tr><th>Indicator</th><th>Total</th></tr></thead>
            <tbody>
              {[
                ...metrics.map(([k, l]) => [l, num(sum(k))] as const),
                ["Rata de conversie (din lead-urile închise)", percent(sum("won"), sum("won") + sum("lost"))] as const,
                ["Valoarea contractelor câștigate", money(sum("won_value"))] as const,
              ].map(([l, v]) => <tr key={l} className="border-t first:border-t-0"><th scope="row" className="py-2 pr-4 text-left font-normal">{l}</th><td className="whitespace-nowrap text-right font-semibold">{v}</td></tr>)}
            </tbody>
          </table>
          <p className="mt-3 text-xs text-muted-foreground">Întâlnirile, ofertele și firmele contactate se numără o singură dată pe lead.</p>
        </Panel>
        <div className="grid gap-4 xl:grid-cols-2">
          <Breakdown title="Pe sursa lead-urilor" rows={sources.data as Row[]} labels={SOURCE} />
          <Breakdown title="Pe domeniu de activitate" rows={industries.data as Row[]} labels={INDUSTRY} />
        </div>
        <p className="text-xs text-muted-foreground">Rapoartele pe sursă și domeniu urmăresc lead-urile adăugate în perioada aleasă și rezultatul lor de până acum.</p>
      </div>
    </>
  );
}

function Breakdown({ title, rows, labels }: { title: string; rows: Row[]; labels: Record<string, string> }) {
  const name = (k: string) => (k ? label(labels, k) : "Nespecificat");
  return (
    <Panel title={title} bodyClassName="space-y-5">
      {rows.length ? <>
        <Bars rows={rows.slice(0, 8).map((r) => ({ key: r.key, label: name(r.key), value: Number(r.leads), title: `${name(r.key)}: ${r.leads} lead-uri, ${r.won} câștigate` }))} />
        <div className="overflow-x-auto"><table className="w-full text-[13px] tabular-nums">
          <thead><tr className="text-right text-xs text-muted-foreground"><th className="py-1.5 text-left font-medium"><span className="sr-only">Grup</span></th><th className="px-2 font-medium">Lead-uri</th><th className="px-2 font-medium">Contactate</th><th className="px-2 font-medium">Au răspuns</th><th className="px-2 font-medium">Câștigate</th><th className="px-2 font-medium">Conversie</th><th className="pl-2 font-medium">Valoare</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.key} className="border-t text-right"><th scope="row" className="py-1.5 text-left font-normal">{name(r.key)}</th><td className="px-2">{r.leads}</td><td className="px-2">{r.contacted}</td><td className="px-2">{r.replied}</td><td className="px-2">{r.won}</td><td className="px-2">{percent(Number(r.won), Number(r.leads))}</td><td className="whitespace-nowrap pl-2">{money(r.won_value)}</td></tr>)}</tbody>
        </table></div>
      </> : <Empty>Niciun lead adăugat în această perioadă.</Empty>}
    </Panel>
  );
}
