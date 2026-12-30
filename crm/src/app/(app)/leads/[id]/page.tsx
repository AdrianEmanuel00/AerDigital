import { ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LeadPresence } from "@/components/app/realtime";
import { Empty, Panel, Person, PriorityLabel, Score } from "@/components/bits";
import { Contacts, FeedbackDelete, LeadActions, NewTaskButton, StatusSelect, VerifyButton } from "@/components/leads/detail";
import { FollowUp } from "@/components/leads/table";
import { TaskList } from "@/components/tasks";
import { Timeline } from "@/components/timeline";
import * as C from "@/lib/constants";
import { date, dateTime, externalHref, money, waNumber } from "@/lib/format";
import { requireSession } from "@/lib/session";
import { TASK_SELECT, toTaskItems } from "@/lib/tasks";
import { cn } from "@/lib/utils";

const TABS = { overview: "Prezentare", activity: "Activitate", feedback: "Feedback", tasks: "Task-uri" } as const;
type Tab = keyof typeof TABS;

const isId = (id: string) => /^[0-9a-f]{8}-[0-9a-f-]{27}$/.test(id);

export async function generateMetadata({ params }: PageProps<"/leads/[id]">): Promise<Metadata> {
  const { id } = await params;
  const { supabase } = await requireSession();
  const { data } = isId(id) ? await supabase.from("leads").select("company_name").eq("id", id).maybeSingle() : { data: null };
  return { title: data?.company_name ?? "Lead" };
}

export default async function LeadPage({ params, searchParams }: PageProps<"/leads/[id]">) {
  const { id } = await params;
  const { tab: rawTab } = await searchParams;
  const tab: Tab = typeof rawTab === "string" && rawTab in TABS ? (rawTab as Tab) : "overview";
  const { supabase, userId, isOwner, members } = await requireSession();
  if (!isId(id)) notFound();

  const [lead, contacts, timeline, feedback, tasks] = await Promise.all([
    supabase.from("leads").select("*").eq("id", id).is("deleted_at", null).maybeSingle(),
    supabase.from("lead_contacts").select("*").eq("lead_id", id).order("is_primary", { ascending: false }).order("created_at"),
    supabase.from("timeline").select("*", { count: "exact" }).eq("lead_id", id).order("at", { ascending: false }).limit(tab === "activity" ? 300 : 6),
    supabase.from("activities").select("*", { count: "exact" }).eq("lead_id", id).eq("is_feedback", true).order("happened_at", { ascending: false }).limit(200),
    supabase.from("tasks").select(TASK_SELECT).eq("lead_id", id).order("due_at", { nullsFirst: false }).limit(200),
  ]);
  if (lead.error) throw new Error(lead.error.message);
  const l = lead.data;
  if (!l) notFound();
  const names = Object.fromEntries(members.map((m) => [m.id, m.name]));
  const items = toTaskItems(tasks.data);
  const openTasks = items.filter((t) => t.status !== "done");
  const ref = { id: l.id, company_name: l.company_name, status: l.status, estimated_value: l.estimated_value, assigned_to: l.assigned_to };
  const overdue = l.next_follow_up_at !== null && Date.parse(l.next_follow_up_at) < new Date().getTime();
  const counts: Partial<Record<Tab, number>> = { feedback: feedback.count ?? 0, tasks: openTasks.length };

  return (
    <>
      <LeadPresence leadId={id} userId={userId} names={names} />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] text-muted-foreground"><Link href="/leads" className="hover:underline">Lead-uri</Link> / {C.label(C.INDUSTRY, l.industry)}</p>
          <h1 className="mt-0.5 break-words text-2xl font-semibold tracking-tight">{l.company_name}</h1>
          <p className="mt-1 text-muted-foreground">{[l.city, l.county].filter(Boolean).join(", ") || "Fără localitate"}</p>
        </div>
        <LeadActions lead={ref} phone={l.phone} canDelete={isOwner} />
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border md:grid-cols-3 xl:grid-cols-6">
        {[
          ["Status", <StatusSelect key="s" lead={ref} />],
          ["Scor", <Score key="sc" value={l.opportunity_score} manual={l.score_manual !== null} className="text-base" />],
          ["Responsabil", <Person key="p" name={names[l.assigned_to ?? ""]} />],
          [l.status === "won" ? "Contract" : "Valoare estimată", <span key="v" className="font-medium tabular-nums">{money(l.status === "won" ? l.won_value : l.estimated_value)}</span>],
          ["Următorul follow-up", <FollowUp key="f" at={l.next_follow_up_at} overdue={overdue} />],
          ["Următoarea acțiune", <span key="n" className="break-words">{l.next_step ?? "—"}</span>],
        ].map(([k, v]) => (
          <div key={k as string} className="min-w-0 bg-card px-3.5 py-3">
            <dt className="mb-1.5 text-xs text-muted-foreground">{k}</dt><dd>{v}</dd>
          </div>
        ))}
      </dl>

      <nav aria-label="Secțiuni lead" className="mb-5 mt-6 flex gap-5 overflow-x-auto border-b">
        {(Object.keys(TABS) as Tab[]).map((t) => (
          <Link key={t} href={t === "overview" ? `/leads/${id}` : `/leads/${id}?tab=${t}`} replace scroll={false} aria-current={t === tab ? "page" : undefined}
            className={cn("-mb-px flex h-10 items-center gap-1.5 whitespace-nowrap border-b-2 font-medium", t === tab ? "border-primary" : "border-transparent text-muted-foreground hover:text-foreground")}>
            {TABS[t]}{counts[t] ? <span className="rounded bg-secondary px-1.5 text-xs tabular-nums">{counts[t]}</span> : null}
          </Link>
        ))}
      </nav>

      {tab === "overview" && (
        <div className="grid gap-4 xl:grid-cols-[3fr_2fr]">
          <div className="space-y-4">
            <Panel title="Date companie" action={<Link href={`/leads/${id}/edit`} className="text-[13px] font-medium text-primary hover:underline">Editează</Link>}>
              <Facts rows={[
                ["Nume juridic", l.legal_name],
                ["Telefon", l.phone && <><a className="text-primary hover:underline" href={`tel:${l.phone.replace(/[^\d+]/g, "")}`}>{l.phone}</a> · <a className="text-primary hover:underline" href={`https://wa.me/${waNumber(l.phone)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a></>],
                ["Email", l.email && <a className="text-primary hover:underline" href={`mailto:${l.email}`}>{l.email}</a>],
                ["Adresă", l.address],
                ["Google Maps", <Ext key="g" href={l.google_maps_url} text="Deschide harta" />],
                ["Prioritate", <PriorityLabel key="p" value={l.priority} />],
              ]} />
            </Panel>
            <Panel title="Website și prezență online">
              <Facts rows={[
                ["Website", <Ext key="w" href={l.website} />],
                ["Stare", C.label(C.WEBSITE_STATUS, l.website_status)],
                ["Probleme", l.website_issues.length ? [...l.website_issues.filter((i) => i !== "other").map((i) => C.label(C.WEBSITE_ISSUES, i)), ...(l.website_issues.includes("other") ? [l.website_issues_other ?? "Alte probleme"] : [])].join(", ") : null],
                ["Nevoie digitală", l.digital_need],
                ["Facebook", <Ext key="f" href={l.facebook} />],
                ["Instagram", <Ext key="i" href={l.instagram} />],
                ["LinkedIn", <Ext key="l" href={l.linkedin} />],
              ]} />
            </Panel>
            <Panel title="Proveniența datelor" action={<VerifyButton id={id} />}>
              <Facts rows={[
                ["Sursa", C.label(C.SOURCE, l.source)],
                ["Link sursă", <Ext key="u" href={l.source_url} />],
                ["Identificat la", date(l.discovered_at)],
                ["Verificat la", l.verified_at ? date(l.verified_at) : <span key="v" className="text-warn">Neverificat</span>],
                ["Adăugat de", `${names[l.created_by ?? ""] ?? "Sistem"}, ${dateTime(l.created_at)}`],
                ["Ultima modificare", `${names[l.updated_by ?? ""] ?? "Sistem"}, ${dateTime(l.updated_at)}`],
              ]} />
              {l.notes && <p className="mt-4 whitespace-pre-wrap break-words border-t pt-3">{l.notes}</p>}
            </Panel>
          </div>
          <div className="space-y-4">
            <Panel title="De ce acest scor">
              <ScoreBreakdown items={l.score_explanation as { key: string; points: number }[]} auto={l.score_auto} manual={l.score_manual}
                by={names[l.score_manual_by ?? ""]} at={l.score_manual_at} />
            </Panel>
            <Panel title="Persoane de contact" bodyClassName="pt-1"><Contacts leadId={id} contacts={contacts.data ?? []} /></Panel>
            {l.status === "lost" && (
              <Panel title="De ce l-am pierdut"><p className="font-medium">{C.label(C.LOST_REASON, l.lost_reason)}</p>{l.lost_reason_details && <p className="mt-1 text-muted-foreground">{l.lost_reason_details}</p>}</Panel>
            )}
            <Panel title="Ultimele activități" action={<Link href={`/leads/${id}?tab=activity`} className="text-[13px] font-medium text-primary hover:underline">Tot istoricul</Link>}>
              <Timeline items={timeline.data ?? []} names={names} compact />
            </Panel>
          </div>
        </div>
      )}
      {tab === "activity" && (
        <Panel className="max-w-3xl">
          <Timeline items={timeline.data ?? []} names={names} />
          {(timeline.count ?? 0) > 300 && <p className="mt-4 text-muted-foreground">Sunt afișate ultimele 300 din {timeline.count} evenimente. Restul se văd în pagina Activitate.</p>}
        </Panel>
      )}
      {tab === "feedback" && (
        <div className="max-w-3xl space-y-3">
          {feedback.data?.length ? feedback.data.map((f) => (
            <Panel key={f.id} bodyClassName="space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div><h2 className="font-semibold">{C.label(C.OUTCOME, f.outcome)}</h2>
                  <p className="text-[13px] text-muted-foreground">{C.label(C.ACTIVITY_TYPE, f.type)} · {names[f.created_by ?? ""] ?? "Sistem"} · {dateTime(f.happened_at)}</p></div>
                {(f.created_by === userId || isOwner) && <FeedbackDelete id={f.id} />}
              </div>
              <Facts rows={[
                ["Interes", f.interest && C.label(C.INTEREST, f.interest)],
                ["Buget", f.budget && f.budget !== "unknown" ? C.label(C.BUDGET, f.budget) : null],
                ["Obiecții", f.objections.map((o) => C.label(C.OBJECTION, o)).join(", ")],
                ["Își dorește", f.requested_features.map((o) => C.label(C.FEATURE, o)).join(", ")],
                ["Când ar începe", f.timeline],
                ["Revenim la", f.follow_up_at && dateTime(f.follow_up_at)],
                ["Următorul pas", f.next_step],
              ].filter(([, v]) => v) as [string, React.ReactNode][]} />
              {f.details && <p className="whitespace-pre-wrap break-words border-t pt-3">{f.details}</p>}
            </Panel>
          )) : <Empty>Niciun feedback încă. După fiecare apel sau întâlnire apasă „Înregistrează feedback”; durează câteva secunde și rămâne în istoric.</Empty>}
        </div>
      )}
      {tab === "tasks" && (
        <Panel className="max-w-3xl" title="Task-uri" action={<NewTaskButton lead={ref} />} bodyClassName="pt-1">
          {items.length ? <TaskList items={[...openTasks, ...items.filter((t) => t.status === "done")]} showLead={false} /> : <Empty>Niciun task pentru acest lead.</Empty>}
        </Panel>
      )}
    </>
  );
}

function Facts({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <dl className="grid gap-x-6 gap-y-2.5 sm:grid-cols-2">
      {rows.map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-xs text-muted-foreground">{k}</dt><dd className="mt-0.5 break-words">{v || "—"}</dd></div>)}
    </dl>
  );
}

function Ext({ href, text }: { href: string | null; text?: string }) {
  const url = externalHref(href);
  if (!url) return <>{href || "—"}</>;
  return <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-full items-center gap-1 text-primary hover:underline"><span className="truncate">{text ?? href!.replace(/^https?:\/\/(www\.)?/, "")}</span><ExternalLink className="size-3 shrink-0" aria-hidden /></a>;
}

function ScoreBreakdown({ items, auto, manual, by, at }: { items: { key: string; points: number }[]; auto: number; manual: number | null; by?: string; at: string | null }) {
  return (
    <div className="space-y-3">
      {manual !== null && (
        <p className="rounded-md bg-accent px-3 py-2 text-[13px] text-accent-foreground">
          Scor setat manual la <strong>{manual}</strong>{by && ` de ${by}`}{at && `, ${dateTime(at)}`}. Calculat automat ar fi {auto}.
        </p>
      )}
      <ul className="space-y-1.5">
        {items.map((i) => <li key={i.key} className="flex justify-between gap-3"><span>{C.label(C.SCORE_RULE, i.key)}</span><span className="font-medium tabular-nums">+{i.points}</span></li>)}
        {!items.length && <li className="text-muted-foreground">Nu există încă informații care să aducă puncte. Completează starea website-ului, sursa și datele de contact.</li>}
      </ul>
      <p className="border-t pt-2.5 text-xs text-muted-foreground">Scorul ordonează lead-urile după potențial. Nu este o probabilitate de cumpărare.</p>
    </div>
  );
}
