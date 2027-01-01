import type { TaskItem } from "@/components/tasks";

export const TASK_SELECT =
  "id, version, kind, title, description, assigned_to, due_at, priority, status, completed_at, leads(id, company_name, status, assigned_to, deleted_at)";

type Raw = Omit<TaskItem, "overdue" | "lead"> & {
  leads: { id: string; company_name: string; status: string; assigned_to: string | null; deleted_at: string | null } | null;
};
/** Task-urile lead-urilor aflate în coș nu se afișează. */
export const toTaskItems = (rows: Raw[] | null): TaskItem[] => {
  const now = Date.now();
  return (rows ?? []).filter((t) => !t.leads?.deleted_at)
    .map(({ leads, ...t }) => ({ ...t, lead: leads, overdue: t.status !== "done" && t.due_at !== null && Date.parse(t.due_at) < now }));
};
