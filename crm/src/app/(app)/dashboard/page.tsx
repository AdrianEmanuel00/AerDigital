import type { Metadata } from "next";
import Link from "next/link";
import { Bars } from "@/components/bars";
import { Empty, PageHeader, Panel, Person, stageColor } from "@/components/bits";
import { DayColumns } from "@/components/charts";
import { TaskList } from "@/components/tasks";
import { Timeline } from "@/components/timeline";
import { Button } from "@/components/ui/button";
import { STATUS, STATUSES } from "@/lib/constants";
import { dateTime, dayStart, money, num, percent } from "@/lib/format";
import { requireSession } from "@/lib/session";
import { TASK_SELECT, toTaskItems } from "@/lib/tasks";

export const metadata: Metadata = { title: "Dashboard" };

type Stats = Record<"total" | "new_this_month" | "contacted" | "replied" | "meetings" | "proposals" | "won" | "lost" | "open_value" | "won_value", number> & {
  stages: Record<string, number>;
  daily: { day: string; leads: number; calls: number; other: number }[];
};

export default async function DashboardPage() {
  const { supabase, members, me } = await requireSession();
  const now = new Date().toISOString();
  const [stats, feed, tasks, followUps, overdueFollowUps, report] = await Promise.all([
    supabase.rpc("dashboard_stats"),
    supabase.from("timeline").select("*").order("at", { ascending: false }).limit(12),
    supabase.from("tasks").select(TASK_SELECT).neq("status", "done").not("due_at", "is", null).order("due_at").limit(300),
    supabase.from("leads").select("id, company_name, next_follow_up_at, next_step, assigned_to").is("deleted_at", null)
      .gte("next_follow_up_at", now).lt("next_follow_up_at", dayStart(8)).order("next_follow_up_at").limit(50),
    supabase.from("leads").select("id, company_name, next_follow_up_at, next_step, assigned_to").is("deleted_at", null).lt("next_follow_up_at", now).order("next_follow_up_at").limit(50),
    supabase.rpc("report_users", { p_from: dayStart(-29), p_to: dayStart(1) }),
  ]);
  if (stats.error) throw new Error(stats.error.message);
  const s = stats.data as unknown as Stats;
  const names = Object.fromEntries(members.map((m) => [m.id, m.name]));
  const all = toTaskItems(tasks.data);
  const meetings = all.filter((t) => t.kind === "meeting" && t.due_at! >= now);
  const overdue = all.filter((t) => t.overdue);
  const dueToday = all.filter((t) => !t.overdue && t.kind !== "meeting" && t.due_at! < dayStart(1));
  const days = s.daily.map((d) => ({ label: d.day.split("-").reverse().slice(0, 2).join("."), values: { leads: d.leads, calls: d.calls, other: d.other } }));

  const kpis: [string, string | number, string?, string?][] = [
    ["Total lead-uri", num(s.total), undefined, "/leads"],
    ["Noi luna aceasta", num(s.new_this_month)],
    ["Contactate", num(s.contacted), `${percent(s.contacted, s.total)} din total`, "/leads?contacted=yes"],
    ["Au răspuns", num(s.replied), `${percent(s.replied, s.contacted)} din contactate`],
    ["Întâlniri programate", num(s.meetings), "de acum înainte"],
    ["Oferte trimise", num(s.proposals)],
    ["Clienți câștigați", num(s.won), `${percent(s.won, s.won + s.lost)} din lead-urile închise`, "/leads?status=won"],
    ["Clienți pierduți", num(s.lost), undefined, "/leads?status=lost"],
  ];

  if (!s.total) {
    return (
      <>
        <PageHeader title={`Bun venit, ${me.name.split(" ")[0]}`} />
        <Panel className="max-w-xl"><Empty action={<div className="flex flex-wrap gap-2"><Button asChild><Link href="/leads/new">Adaugă un lead</Link></Button><Button variant="outline" asChild><Link href="/prospecting?tab=import">Importă din CSV</Link></Button></div>}>
          Dashboard-ul se completează singur după ce adaugi primele firme și înregistrezi apeluri.
        </Empty></Panel>
      </>
    );
  }
  return (
    <>
      <PageHeader title="Dashboard" description="Cifrele se actualizează singure când tu sau colegul tău lucrați." />
      <div className="grid gap-4 lg:grid-cols-[1fr_2.4fr]">
        <section aria-label="Valoare" className="flex flex-col justify-between gap-5 rounded-lg bg-side p-5 text-side-foreground">
          <div><h2 className="text-[13px] font-normal">Oportunități deschise</h2><p className="mt-1 font-display text-3xl font-semibold tracking-tight text-white">{money(s.open_value)}</p></div>
          <div className="border-t border-side-border pt-4"><h2 className="text-[13px] font-normal">Contracte câștigate</h2><p className="mt-1 font-display text-2xl font-semibold tracking-tight text-brand">{money(s.won_value)}</p></div>
          <p className="text-[13px]">Rata de conversie lead → client: <strong className="text-white">{percent(s.won, s.total)}</strong></p>
        </section>
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-4">
          {kpis.map(([label, value, note, href]) => (
            <div key={label} className="relative bg-card p-4">
              <dt className="text-[13px] text-muted-foreground">{href ? <Link href={href} className="after:absolute after:inset-0 hover:text-primary">{label}</Link> : label}</dt>
              <dd className="mt-1 font-display text-2xl font-semibold tabular-nums">{value}</dd>
              {note && <dd className="text-xs text-muted-foreground">{note}</dd>}
            </div>
          ))}
        </dl>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <div className="space-y-4 xl:col-span-2">
          <Panel title="De făcut" action={<Link href="/tasks" className="text-[13px] font-medium text-primary hover:underline">Toate task-urile</Link>} bodyClassName="space-y-4 pt-1">
            {overdue.length > 0 && <Group title="Task-uri întârziate" count={overdue.length} bad><TaskList items={overdue.slice(0, 8)} /></Group>}
            <Group title="Scadente astăzi" count={dueToday.length}>{dueToday.length ? <TaskList items={dueToday.slice(0, 8)} /> : <p className="py-2 text-muted-foreground">Nimic scadent până la finalul zilei.</p>}</Group>
          </Panel>
          <div className="grid gap-4 md:grid-cols-2">
            <Panel title="Follow-up-uri" bodyClassName="space-y-4 pt-1">
              {(overdueFollowUps.data?.length ?? 0) > 0 && <Group title="Restante" count={overdueFollowUps.data!.length} bad><FollowUps rows={overdueFollowUps.data!} names={names} bad /></Group>}
              <Group title="Următoarele 7 zile" count={followUps.data?.length ?? 0}>{followUps.data?.length ? <FollowUps rows={followUps.data} names={names} /> : <p className="py-2 text-muted-foreground">Nicio revenire programată.</p>}</Group>
            </Panel>
            <Panel title="Întâlniri programate" bodyClassName="pt-1">{meetings.length ? <TaskList items={meetings.slice(0, 8)} /> : <p className="py-2 text-muted-foreground">Nicio întâlnire în calendar.</p>}</Panel>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <Panel title="Lead-uri noi, ultimele 30 de zile"><DayColumns title="Lead-uri noi pe zile" points={days} series={[{ key: "leads", label: "Lead-uri", color: "var(--chart-1)" }]} empty="Niciun lead nou în ultimele 30 de zile." /></Panel>
            <Panel title="Apeluri și contacte, ultimele 30 de zile"><DayColumns title="Contacte pe zile" points={days} series={[{ key: "calls", label: "Apeluri", color: "var(--chart-1)" }, { key: "other", label: "Alte contacte", color: "var(--chart-2)" }]} empty="Niciun apel sau mesaj înregistrat în ultimele 30 de zile." /></Panel>
          </div>
        </div>
        <div className="space-y-4">
          <Panel title="Lead-uri pe etape"><Bars rows={STATUSES.map((k) => ({ key: k, label: STATUS[k], value: s.stages[k] ?? 0, color: stageColor(k), href: `/leads?status=${k}` }))} /></Panel>
          <Panel title="Echipa, ultimele 30 de zile" action={<Link href="/reports" className="text-[13px] font-medium text-primary hover:underline">Rapoarte</Link>} bodyClassName="overflow-x-auto pt-1">
            <table className="w-full text-[13px] tabular-nums">
              <thead><tr className="text-right text-xs text-muted-foreground"><th className="py-1.5 text-left font-medium">Membru</th><th className="font-medium">Lead-uri</th><th className="pl-2 font-medium">Apeluri</th><th className="pl-2 font-medium">Întâlniri</th><th className="pl-2 font-medium">Câștigate</th></tr></thead>
              <tbody>{(report.data ?? []).filter((r) => members.find((m) => m.id === r.user_id)?.active).map((r) => (
                <tr key={r.user_id} className="border-t text-right"><td className="py-2 text-left"><Person name={names[r.user_id]} /></td><td>{r.leads_found}</td><td>{r.calls}</td><td>{r.meetings}</td><td>{r.won}</td></tr>
              ))}</tbody>
            </table>
          </Panel>
          <Panel title="Activitate recentă" action={<Link href="/activities" className="text-[13px] font-medium text-primary hover:underline">Vezi tot</Link>}><Timeline items={feed.data ?? []} names={names} showCompany compact /></Panel>
        </div>
      </div>
    </>
  );
}

function Group({ title, count, bad, children }: { title: string; count: number; bad?: boolean; children: React.ReactNode }) {
  return <div><h3 className={`text-[13px] font-medium ${bad ? "text-bad" : "text-muted-foreground"}`}>{title}{count > 0 && ` (${count})`}</h3>{children}</div>;
}

function FollowUps({ rows, names, bad }: { rows: { id: string; company_name: string; next_follow_up_at: string | null; next_step: string | null; assigned_to: string | null }[]; names: Record<string, string>; bad?: boolean }) {
  return (
    <ul className="divide-y">
      {rows.slice(0, 8).map((l) => (
        <li key={l.id} className="py-2">
          <div className="flex items-baseline justify-between gap-2"><Link href={`/leads/${l.id}`} className="min-w-0 truncate font-medium hover:text-primary hover:underline">{l.company_name}</Link>
            <span className={`shrink-0 text-[13px] tabular-nums ${bad ? "font-medium text-bad" : "text-muted-foreground"}`}>{dateTime(l.next_follow_up_at)}</span></div>
          <p className="truncate text-[13px] text-muted-foreground">{[l.next_step, names[l.assigned_to ?? ""] ?? "Nealocat"].filter(Boolean).join(" · ")}</p>
        </li>
      ))}
      {rows.length > 8 && <li className="py-2 text-[13px]"><Link href="/leads?sort=next_follow_up_at&dir=asc" className="text-primary hover:underline">Vezi toate în tabel</Link></li>}
    </ul>
  );
}
