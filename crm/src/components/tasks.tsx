"use client";

import { MoreHorizontal } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { run, useDialogs, type LeadRef, type TaskRow } from "@/components/app/dialogs";
import { useTeam } from "@/components/app/team-context";
import { Avatar, PriorityLabel } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { deleteTask, setTaskStatus } from "@/lib/actions/work";
import { TASK_KIND, label } from "@/lib/constants";
import { dateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

export type TaskItem = TaskRow & { overdue: boolean; lead: LeadRef | null };

export function TaskList({ items, showLead = true }: { items: TaskItem[]; showLead?: boolean }) {
  return <ul className="divide-y">{items.map((t) => <TaskLine key={t.id} task={t} showLead={showLead} />)}</ul>;
}

function TaskLine({ task: t, showLead }: { task: TaskItem; showLead: boolean }) {
  const { nameOf } = useTeam();
  const dialogs = useDialogs();
  const [busy, start] = React.useTransition();
  const [done, setDone] = React.useOptimistic(t.status === "done");
  const set = (status: "todo" | "in_progress" | "done") =>
    start(async () => { setDone(status === "done"); await run(setTaskStatus(t.id, status)); });
  const who = nameOf(t.assigned_to);
  return (
    <li className="flex items-start gap-3 py-2.5">
      <Checkbox className="mt-0.5" checked={done} disabled={busy} aria-label={`Finalizat: ${t.title}`} onCheckedChange={(v) => set(v === true ? "done" : "todo")} />
      <div className="min-w-0 flex-1">
        <button className={cn("text-left font-medium hover:text-primary", done && "text-muted-foreground line-through")} onClick={() => dialogs.task(t.lead, t)}>{t.title}</button>
        <p className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[13px] text-muted-foreground">
          {showLead && t.lead && <Link href={`/leads/${t.lead.id}`} className="text-foreground hover:text-primary hover:underline">{t.lead.company_name}</Link>}
          {t.title !== label(TASK_KIND, t.kind) && t.kind !== "other" && <span>{label(TASK_KIND, t.kind)}</span>}
          {t.due_at && <span className={cn("tabular-nums", t.overdue && !done && "font-medium text-bad")}>{dateTime(t.due_at)}{t.overdue && !done && ", întârziat"}</span>}
          {t.priority === "high" && <PriorityLabel value="high" />}
          {t.status === "in_progress" && !done && <span className="font-medium text-warn">În lucru</span>}
        </p>
        {t.description && <p className="mt-0.5 line-clamp-2 whitespace-pre-wrap text-[13px] text-muted-foreground">{t.description}</p>}
      </div>
      {who && <span title={who}><Avatar name={who} /><span className="sr-only">Responsabil: {who}</span></span>}
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="-my-1 size-8" aria-label={`Acțiuni pentru task-ul ${t.title}`}><MoreHorizontal /></Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {t.status === "todo" && <DropdownMenuItem onSelect={() => set("in_progress")}>Începe lucrul</DropdownMenuItem>}
          {t.status === "in_progress" && <DropdownMenuItem onSelect={() => set("todo")}>Mută înapoi la De făcut</DropdownMenuItem>}
          <DropdownMenuItem onSelect={() => dialogs.task(t.lead, t)}>Editează</DropdownMenuItem>
          <DropdownMenuItem className="text-bad" onSelect={() => { if (window.confirm(`Ștergi task-ul „${t.title}”?`)) void run(deleteTask(t.id), "Task șters"); }}>Șterge</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
}
