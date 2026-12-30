import type { Metadata } from "next";
import { Empty, PageHeader, Panel } from "@/components/bits";
import { NewTaskButton } from "@/components/leads/detail";
import { TaskList } from "@/components/tasks";
import { UrlFilters } from "@/components/url-filters";
import { TASK_KIND, TASK_STATUS } from "@/lib/constants";
import { dayStart } from "@/lib/format";
import { requireSession } from "@/lib/session";
import { TASK_SELECT, toTaskItems } from "@/lib/tasks";

export const metadata: Metadata = { title: "Task-uri" };

export default async function TasksPage({ searchParams }: PageProps<"/tasks">) {
  const params = await searchParams;
  const { supabase, members, userId } = await requireSession();
  const who = params.who === "all" ? "all" : (members.find((m) => m.id === params.who)?.id ?? userId);
  const status = typeof params.status === "string" && params.status in TASK_STATUS ? params.status : "";
  const kind = typeof params.kind === "string" && params.kind in TASK_KIND ? params.kind : "";
  const done = status === "done";

  let query = supabase.from("tasks").select(TASK_SELECT);
  if (who !== "all") query = query.eq("assigned_to", who);
  query = status ? query.eq("status", status) : query.neq("status", "done");
  if (kind) query = query.eq("kind", kind);
  const { data, error } = await query.order(done ? "completed_at" : "due_at", { ascending: !done, nullsFirst: false }).limit(500);
  if (error) throw new Error(error.message);
  const items = toTaskItems(data);
  const [today, week] = [dayStart(1), dayStart(8)];
  const groups: [string, typeof items][] = done ? [["Finalizate", items]] : [
    ["Întârziate", items.filter((t) => t.overdue)],
    ["Astăzi", items.filter((t) => !t.overdue && t.due_at && t.due_at < today)],
    ["Următoarele 7 zile", items.filter((t) => t.due_at && t.due_at >= today && t.due_at < week)],
    ["Mai târziu", items.filter((t) => t.due_at && t.due_at >= week)],
    ["Fără termen", items.filter((t) => !t.due_at)],
  ];
  return (
    <>
      <PageHeader title="Task-uri"><NewTaskButton lead={null} /></PageHeader>
      <UrlFilters path="/tasks" values={{ who, status, kind }} filters={[
        { key: "who", label: "Responsabil", options: { all: "Toată echipa", ...Object.fromEntries(members.map((m) => [m.id, m.id === userId ? `${m.name} (eu)` : m.name])) } },
        { key: "status", label: "Status", empty: "Nefinalizate", options: TASK_STATUS },
        { key: "kind", label: "Tip", empty: "Toate tipurile", options: TASK_KIND },
      ]} />
      <div className="max-w-4xl space-y-4">
        {groups.filter(([, list]) => list.length).map(([title, list]) => <Panel key={title} title={`${title} (${list.length})`} bodyClassName="pt-1"><TaskList items={list} /></Panel>)}
        {!items.length && <Panel><Empty>Niciun task aici. Task-urile create din pagina unui lead apar automat la responsabil.</Empty></Panel>}
      </div>
    </>
  );
}
