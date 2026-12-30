"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import * as React from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { Chips, Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { changeStatus } from "@/lib/actions/leads";
import { logActivity, logFeedback, saveTask } from "@/lib/actions/work";
import * as C from "@/lib/constants";
import { inDays, toLocalInput } from "@/lib/format";
import type { Result } from "@/lib/result";
import {
  activitySchema, feedbackSchema, taskSchema, type ActivityInput, type FeedbackInput, type StatusChange, type TaskInput,
} from "@/lib/schemas";
import { useTeam } from "./team-context";

export type LeadRef = { id: string; company_name: string; status: string; estimated_value?: number | null; assigned_to?: string | null };
export type TaskRow = {
  id: string; version: number; kind: string; title: string; description: string | null; assigned_to: string | null;
  due_at: string | null; priority: string; status: string;
};
type Open =
  | { kind: "feedback"; lead: LeadRef }
  | { kind: "activity"; lead: LeadRef }
  | { kind: "task"; lead: LeadRef | null; task?: TaskRow; preset?: C.TaskKind }
  | { kind: "status"; lead: LeadRef; target: "won" | "lost"; resolve: (moved: boolean) => void };

type Api = {
  feedback: (lead: LeadRef) => void;
  activity: (lead: LeadRef) => void;
  task: (lead: LeadRef | null, task?: TaskRow, preset?: C.TaskKind) => void;
  /** Mută lead-ul; pentru Câștigat și Pierdut cere întâi detaliile. Întoarce false dacă s-a renunțat sau a eșuat. */
  move: (lead: LeadRef, target: string) => Promise<boolean>;
};
const Context = React.createContext<Api | null>(null);
export const useDialogs = () => {
  const api = React.useContext(Context);
  if (!api) throw new Error("DialogsProvider lipsește");
  return api;
};

/** Rulează o acțiune de server și arată rezultatul; acoperă și lipsa conexiunii. */
export async function run<T>(action: Promise<Result<T>>, success?: string): Promise<T | null | undefined> {
  try {
    const result = await action;
    if (!result.ok) {
      toast.error(result.error);
      return null;
    }
    if (success) toast.success(success);
    return result.data;
  } catch {
    toast.error("Nu am putut contacta serverul. Verifică conexiunea și încearcă din nou.");
    return null;
  }
}

export function DialogsProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = React.useState<Open | null>(null);
  const close = () => {
    if (open?.kind === "status") open.resolve(false);
    setOpen(null);
  };
  const api = React.useMemo<Api>(() => ({
    feedback: (lead) => setOpen({ kind: "feedback", lead }),
    activity: (lead) => setOpen({ kind: "activity", lead }),
    task: (lead, task, preset) => setOpen({ kind: "task", lead, task, preset }),
    move: async (lead, target) => {
      if (target === lead.status) return true;
      if (target === "won" || target === "lost") return new Promise((resolve) => setOpen({ kind: "status", lead, target, resolve }));
      const done = await run(changeStatus({ id: lead.id, expected: lead.status as C.Status, status: target as C.Status }), `${lead.company_name}: ${C.label(C.STATUS, target)}`);
      return done !== null;
    },
  }), []);

  return (
    <Context.Provider value={api}>
      {children}
      <Dialog open={open !== null} onOpenChange={(v) => !v && close()}>
        {open?.kind === "feedback" && <FeedbackDialog lead={open.lead} close={() => setOpen(null)} />}
        {open?.kind === "activity" && <ActivityDialog lead={open.lead} close={() => setOpen(null)} />}
        {open?.kind === "task" && <TaskDialog {...open} close={() => setOpen(null)} />}
        {open?.kind === "status" && (
          <CloseDealDialog lead={open.lead} target={open.target} done={(moved) => { open.resolve(moved); setOpen(null); }} />
        )}
      </Dialog>
    </Context.Provider>
  );
}

function Actions({ busy, label, onCancel }: { busy: boolean; label: string; onCancel: () => void }) {
  return (
    <DialogFooter>
      <Button type="button" variant="outline" onClick={onCancel}>Renunță</Button>
      <Button type="submit" disabled={busy}>{busy ? "Se salvează…" : label}</Button>
    </DialogFooter>
  );
}

const DateShortcuts = ({ set }: { set: (v: string) => void }) => (
  <div className="flex flex-wrap gap-1.5">
    {[["Mâine", 1], ["Peste 3 zile", 3], ["Peste o săptămână", 7], ["Peste o lună", 30]].map(([l, d]) => (
      <button key={l} type="button" onClick={(e) => {
        set(inDays(d as number));
        // setValue nu emite evenimente, iar câmpul afișează data formatată
        e.currentTarget.parentElement?.parentElement?.querySelector("input")?.dispatchEvent(new Event("input", { bubbles: true }));
      }} className="rounded-md bg-secondary px-2 py-1 text-xs hover:bg-accent">{l}</button>
    ))}
  </div>
);

/** Etapa propusă după fiecare rezultat; utilizatorul o vede și o poate schimba. */
const SUGGESTED: Partial<Record<C.Outcome, C.Status>> = {
  no_answer: "contacted", reception: "contacted", decision_maker: "replied", interested: "replied",
  call_back: "replied", requested_offer: "replied", meeting_scheduled: "meeting_scheduled",
};
const rank = (s: string) => C.STATUSES.indexOf(s as C.Status);

function FeedbackDialog({ lead, close }: { lead: LeadRef; close: () => void }) {
  const form = useForm<FeedbackInput>({
    resolver: zodResolver(feedbackSchema, undefined, { raw: true }),
    defaultValues: {
      type: "call", happened_at: toLocalInput(new Date().toISOString()), interest: "", budget: "unknown", objections: [],
      requested_features: [], timeline: "", details: "", follow_up_at: "", next_step: "", move_to: "", meeting_at: "",
    },
  });
  const { register, control, setValue, formState: { errors, isSubmitting } } = form;
  const outcome = useWatch({ control, name: "outcome" });
  const submit = form.handleSubmit(async (v) => {
    const data = await run(logFeedback(lead.id, lead.status, v), "Feedback salvat");
    if (data === null) return;
    if (data?.warning) toast.warning(data.warning);
    close();
  });
  const pick = (v: C.Outcome | "") => {
    setValue("outcome", v as C.Outcome, { shouldValidate: true });
    const target = v ? SUGGESTED[v] : undefined;
    setValue("move_to", target && lead.status !== "won" && lead.status !== "lost" && rank(target) > rank(lead.status) ? target : "");
  };
  const stages = Object.fromEntries(C.STATUSES.filter((s) => s !== "won" && s !== "lost" && s !== lead.status).map((s) => [s, C.STATUS[s]]));
  return (
    <DialogContent className="max-w-2xl">
      <DialogHeader>
        <DialogTitle>Feedback: {lead.company_name}</DialogTitle>
        <DialogDescription>Rezultatul este obligatoriu. Restul completezi doar dacă a venit vorba.</DialogDescription>
      </DialogHeader>
      <form onSubmit={submit} className="space-y-5" noValidate>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Cum ați vorbit">
            <NativeSelect options={{ call: "Apel telefonic", meeting: "Întâlnire", whatsapp: "WhatsApp", email: "Email", social: "Social media" }} {...register("type")} />
          </Field>
          <Field label="Când" error={errors.happened_at?.message}><Input type="datetime-local" {...register("happened_at")} /></Field>
        </div>
        <Chips label="Rezultatul conversației" required options={C.OUTCOME} value={outcome ?? ""} onChange={(v) => pick(v as C.Outcome | "")} error={errors.outcome?.message} />
        {outcome === "meeting_scheduled" && (
          <Field label="Data și ora întâlnirii" required error={errors.meeting_at?.message} hint="Întâlnirea apare în task-uri și pe dashboard.">
            <Input type="datetime-local" {...register("meeting_at")} />
          </Field>
        )}
        <Controller control={control} name="interest" render={({ field }) => (
          <Chips label="Nivel de interes" options={C.INTEREST} value={field.value as keyof typeof C.INTEREST | ""} onChange={field.onChange} />
        )} />
        <Controller control={control} name="requested_features" render={({ field }) => (
          <Chips label="Ce își dorește" options={C.FEATURE} value={field.value} onChange={field.onChange} />
        )} />
        <Controller control={control} name="objections" render={({ field }) => (
          <Chips label="Obiecții" options={C.OBJECTION} value={field.value} onChange={field.onChange} />
        )} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Buget estimativ"><NativeSelect options={C.BUDGET} {...register("budget")} /></Field>
          <Field label="Când ar vrea să înceapă" error={errors.timeline?.message}><Input placeholder="ex. din februarie" {...register("timeline")} /></Field>
        </div>
        <Field label="Observații" error={errors.details?.message}><Textarea rows={3} {...register("details")} /></Field>
        <div className="grid items-start gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Field label="Data următoarei reveniri" error={errors.follow_up_at?.message}><Input type="datetime-local" {...register("follow_up_at")} /></Field>
            <DateShortcuts set={(v) => setValue("follow_up_at", v)} />
          </div>
          <Field label="Următorul pas recomandat" error={errors.next_step?.message}><Input placeholder="ex. trimite 3 exemple de site-uri" {...register("next_step")} /></Field>
        </div>
        <Field label="Etapa lead-ului după salvare"><NativeSelect empty={`Rămâne: ${C.label(C.STATUS, lead.status)}`} options={stages} {...register("move_to")} /></Field>
        <Actions busy={isSubmitting} label="Salvează feedback-ul" onCancel={close} />
      </form>
    </DialogContent>
  );
}

function ActivityDialog({ lead, close }: { lead: LeadRef; close: () => void }) {
  const { register, handleSubmit, setValue, formState: { errors, isSubmitting } } = useForm<ActivityInput>({
    resolver: zodResolver(activitySchema, undefined, { raw: true }),
    defaultValues: { type: "note", happened_at: toLocalInput(new Date().toISOString()), outcome: "", summary: "", details: "", follow_up_at: "" },
  });
  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Activitate: {lead.company_name}</DialogTitle>
        <DialogDescription>Apare în istoricul lead-ului, cu numele tău.</DialogDescription>
      </DialogHeader>
      <form noValidate className="space-y-4" onSubmit={handleSubmit(async (v) => { if ((await run(logActivity(lead.id, v), "Activitate salvată")) !== null) close(); })}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Tipul activității"><NativeSelect options={C.ACTIVITY_TYPE} {...register("type")} /></Field>
          <Field label="Data și ora" error={errors.happened_at?.message}><Input type="datetime-local" {...register("happened_at")} /></Field>
        </div>
        <Field label="Descriere" required error={errors.summary?.message}><Input {...register("summary")} /></Field>
        <Field label="Rezultat"><NativeSelect empty="Fără rezultat" options={C.OUTCOME} {...register("outcome")} /></Field>
        <Field label="Observații" error={errors.details?.message}><Textarea rows={3} {...register("details")} /></Field>
        <div className="space-y-1.5">
          <Field label="Următorul follow-up" error={errors.follow_up_at?.message}><Input type="datetime-local" {...register("follow_up_at")} /></Field>
          <DateShortcuts set={(v) => setValue("follow_up_at", v)} />
        </div>
        <Actions busy={isSubmitting} label="Salvează activitatea" onCancel={close} />
      </form>
    </DialogContent>
  );
}

function TaskDialog({ lead, task, preset, close }: { lead: LeadRef | null; task?: TaskRow; preset?: C.TaskKind; close: () => void }) {
  const team = useTeam();
  const kind = (task?.kind ?? preset ?? "call") as C.TaskKind;
  const suggest = (k: C.TaskKind) => (k === "meeting" && lead ? `Întâlnire cu ${lead.company_name}` : k === "other" ? "" : C.TASK_KIND[k]);
  const { register, handleSubmit, setValue, getValues, formState: { errors, isSubmitting } } = useForm<TaskInput>({
    resolver: zodResolver(taskSchema, undefined, { raw: true }),
    defaultValues: task
      ? { kind, title: task.title, description: task.description ?? "", assigned_to: task.assigned_to ?? "", due_at: toLocalInput(task.due_at),
          priority: task.priority as C.Priority, status: task.status as TaskInput["status"] }
      : { kind, title: suggest(kind), description: "", assigned_to: lead?.assigned_to ?? team.userId, due_at: inDays(1), priority: "medium", status: "todo" },
  });
  const kindField = register("kind");
  const previous = React.useRef(kind);
  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>{task ? "Editează task-ul" : "Task nou"}{lead ? `: ${lead.company_name}` : ""}</DialogTitle>
        <DialogDescription>Responsabilul este notificat și vede task-ul pe dashboard.</DialogDescription>
      </DialogHeader>
      <form noValidate className="space-y-4" onSubmit={handleSubmit(async (v) => {
        if ((await run(saveTask(task ? { id: task.id, version: task.version } : null, lead?.id ?? null, v), "Task salvat")) !== null) close();
      })}>
        <Field label="Ce este de făcut">
          <NativeSelect options={C.TASK_KIND} {...kindField} onChange={(e) => {
            void kindField.onChange(e);
            const next = e.target.value as C.TaskKind;
            if (!getValues("title") || getValues("title") === suggest(previous.current)) setValue("title", suggest(next));
            previous.current = next;
          }} />
        </Field>
        <Field label="Titlu" required error={errors.title?.message}><Input {...register("title")} /></Field>
        <Field label="Descriere" error={errors.description?.message}><Textarea rows={3} {...register("description")} /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Termen limită" error={errors.due_at?.message}><Input type="datetime-local" {...register("due_at")} /></Field>
          <Field label="Responsabil"><NativeSelect empty="Nealocat" options={team.options(task?.assigned_to)} {...register("assigned_to")} /></Field>
          <Field label="Prioritate"><NativeSelect options={C.PRIORITY} {...register("priority")} /></Field>
          <Field label="Status"><NativeSelect options={C.TASK_STATUS} {...register("status")} /></Field>
        </div>
        <Actions busy={isSubmitting} label={task ? "Salvează task-ul" : "Adaugă task-ul"} onCancel={close} />
      </form>
    </DialogContent>
  );
}

function CloseDealDialog({ lead, target, done }: { lead: LeadRef; target: "won" | "lost"; done: (moved: boolean) => void }) {
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string>();
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const input: StatusChange = { id: lead.id, expected: lead.status as C.Status, status: target };
    if (target === "lost") {
      if (!data.get("reason")) return setError("Alege motivul");
      input.lost_reason = data.get("reason") as StatusChange["lost_reason"];
      input.lost_details = String(data.get("details"));
    } else input.won_value = String(data.get("value"));
    setBusy(true);
    const result = await run(changeStatus(input), target === "won" ? `${lead.company_name} este client!` : `${lead.company_name}: Pierdut`);
    setBusy(false);
    done(result !== null);
  }
  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>{target === "won" ? "Client câștigat" : "Lead pierdut"}: {lead.company_name}</DialogTitle>
        <DialogDescription>
          {target === "won" ? "Valoarea contractului intră în rapoarte." : "Motivul ne arată de ce pierdem și ce putem schimba."}
        </DialogDescription>
      </DialogHeader>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {target === "won" ? (
          <Field label="Valoarea contractului (RON)">
            <Input name="value" inputMode="decimal" defaultValue={lead.estimated_value != null ? String(lead.estimated_value).replace(".", ",") : ""} />
          </Field>
        ) : (
          <>
            <Field label="Motivul pierderii" required error={error}><NativeSelect name="reason" empty="Alege motivul" options={C.LOST_REASON} defaultValue="" /></Field>
            <Field label="Detalii"><Textarea name="details" rows={3} maxLength={1000} /></Field>
          </>
        )}
        <Actions busy={busy} label={target === "won" ? "Marchează câștigat" : "Marchează pierdut"} onCancel={() => done(false)} />
      </form>
    </DialogContent>
  );
}
