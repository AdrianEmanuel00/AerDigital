import type { Metadata } from "next";
import Link from "next/link";
import { Empty, PageHeader, Panel } from "@/components/bits";
import { CallTable, type CallRow } from "@/components/calls";
import { Button } from "@/components/ui/button";
import { fold } from "@/lib/format";
import { requireSession } from "@/lib/session";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "De sunat" };
const TABS = { todo: "De sunat", callback: "Revenim", no_answer: "Nu au răspuns", called: "Sunate", closed: "Încheiate" } as const;
const EMPTY: Record<keyof typeof TABS, string> = {
  todo: "Nu ai firme de sunat. Alege câteva din „Caută lead-uri”.", callback: "Nicio revenire programată.", no_answer: "Nicio firmă care nu a răspuns.",
  called: "Aici apar firmele cu care ai vorbit și pentru care nu e programată o revenire.", closed: "Niciun lead câștigat sau pierdut încă.",
};

export default async function CallsPage({ searchParams }: PageProps<"/calls">) {
  const params = await searchParams;
  const { supabase } = await requireSession();
  const tab = (typeof params.tab === "string" && params.tab in TABS ? params.tab : "todo") as keyof typeof TABS;
  const q = typeof params.q === "string" ? params.q.slice(0, 80) : "";
  let query = supabase.from("call_list").select("*").eq("call_state", tab);
  for (const w of fold(q).replace(/[%_\\,()]/g, " ").split(/\s+/).filter(Boolean)) query = query.like("search_text", `%${w}%`);
  query = tab === "todo" ? query.order("opportunity_score", { ascending: false }) : tab === "callback" ? query.order("next_follow_up_at") : query.order("last_call_at", { ascending: false, nullsFirst: false });
  const [list, counts] = await Promise.all([query.order("id").limit(200), supabase.rpc("call_counts")]);
  if (list.error ?? counts.error) throw new Error((list.error ?? counts.error)!.message);
  const n = counts.data as Partial<Record<keyof typeof TABS, number>>;
  return (
    <>
      <PageHeader title="De sunat" description="Firmele alese de tine: pe cine suni, pe cine ai sunat și ce ați vorbit."><Button asChild><Link href="/prospecting">Caută lead-uri</Link></Button></PageHeader>
      <nav aria-label="Starea apelurilor" className="mb-4 flex gap-5 overflow-x-auto border-b">
        {(Object.keys(TABS) as (keyof typeof TABS)[]).map((t) => (
          <Link key={t} href={t === "todo" ? "/calls" : `/calls?tab=${t}`} aria-current={t === tab ? "page" : undefined}
            className={cn("-mb-px flex h-10 items-center gap-1.5 whitespace-nowrap border-b-2 font-medium", t === tab ? "border-primary" : "border-transparent text-muted-foreground hover:text-foreground")}>
            {TABS[t]}{n[t] ? <span className="rounded bg-secondary px-1.5 text-xs tabular-nums">{n[t]}</span> : null}
          </Link>
        ))}
      </nav>
      {list.data!.length ? <CallTable rows={list.data as unknown as CallRow[]} tab={tab} /> : <Panel><Empty>{EMPTY[tab]}</Empty></Panel>}
      {list.data!.length === 200 && <p className="mt-3 text-[13px] text-muted-foreground">Sunt afișate primele 200. Restul se văd în Lead-uri.</p>}
    </>
  );
}
