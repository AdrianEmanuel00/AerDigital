import type { Metadata } from "next";
import Link from "next/link";
import { Empty, PageHeader, Panel } from "@/components/bits";
import { Timeline } from "@/components/timeline";
import { Button } from "@/components/ui/button";
import { UrlFilters } from "@/components/url-filters";
import { ACTIVITY_TYPE } from "@/lib/constants";
import { fromLocalInput } from "@/lib/format";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = { title: "Activitate" };
const EVENTS = { lead_created: "Lead adăugat", status: "Schimbare de etapă", meeting_planned: "Întâlnire programată", feedback: "Feedback" };
const SIZE = 50;

export default async function ActivitiesPage({ searchParams }: PageProps<"/activities">) {
  const params = await searchParams;
  const { supabase, members } = await requireSession();
  const str = (k: string) => (typeof params[k] === "string" ? (params[k] as string) : "");
  const type = str("type") in { ...EVENTS, ...ACTIVITY_TYPE } ? str("type") : "";
  const who = members.find((m) => m.id === params.who)?.id ?? "";
  const day = /^\d{4}-\d{2}-\d{2}$/.test(str("to")) ? str("to") : "";
  const page = Math.max(1, Number.parseInt(str("page"), 10) || 1);

  let query = supabase.from("timeline").select("*");
  if (type === "feedback") query = query.eq("is_feedback", true);
  else if (type in EVENTS) query = query.eq("kind", type);
  else if (type) query = query.eq("kind", "activity").eq("subtype", type);
  if (who) query = query.eq("actor_id", who);
  const end = day && fromLocalInput(`${day}T23:59`);
  if (end) query = query.lte("at", end);
  const { data, error } = await query.order("at", { ascending: false }).order("id").range((page - 1) * SIZE, page * SIZE);
  if (error) throw new Error(error.message);
  const items = data.slice(0, SIZE);
  const link = (n: number) => `/activities?${new URLSearchParams({ ...(type && { type }), ...(who && { who }), ...(day && { to: day }), page: String(n) })}`;
  return (
    <>
      <PageHeader title="Activitate" description="Tot ce s-a întâmplat cu lead-urile, în ordine cronologică." />
      <UrlFilters path="/activities" values={{ type, who, to: day }} filters={[
        { key: "type", label: "Tip", empty: "Toate", options: { ...EVENTS, ...ACTIVITY_TYPE } },
        { key: "who", label: "Utilizator", empty: "Toată echipa", options: Object.fromEntries(members.map((m) => [m.id, m.name])) },
        { key: "to", label: "Până la data", type: "date" },
      ]} />
      <Panel className="max-w-3xl">
        {items.length ? <Timeline items={items} names={Object.fromEntries(members.map((m) => [m.id, m.name]))} showCompany /> : <Empty>Nicio activitate pentru filtrele alese.</Empty>}
      </Panel>
      {(page > 1 || data.length > SIZE) && (
        <div className="mt-4 flex max-w-3xl justify-between">
          {page > 1 ? <Button variant="outline" asChild><Link href={link(page - 1)}>Mai noi</Link></Button> : <span />}
          {data.length > SIZE && <Button variant="outline" asChild><Link href={link(page + 1)}>Mai vechi</Link></Button>}
        </div>
      )}
    </>
  );
}
