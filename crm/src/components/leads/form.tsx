"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { Controller, useForm, useWatch, type Path } from "react-hook-form";
import { toast } from "sonner";
import { useTeam } from "@/components/app/team-context";
import { Panel, StatusBadge } from "@/components/bits";
import { Chips, Field } from "@/components/field";
import {
  AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { createLead, findDuplicates, updateLead, type Duplicate } from "@/lib/actions/leads";
import * as C from "@/lib/constants";
import { dateTime } from "@/lib/format";
import { fieldToInput } from "@/lib/lead-input";
import { LEAD_FIELD, leadSchema, newLeadSchema, type LeadInput, type LeadValues, type NewLeadInput } from "@/lib/schemas";

type Conflict = { by: string; version: number; fields: { field: keyof LeadValues; theirs: unknown }[] };
type Props = { initial: NewLeadInput; lead?: { id: string; version: number } };

export function LeadForm({ initial, lead }: Props) {
  const router = useRouter();
  const team = useTeam();
  const form = useForm<NewLeadInput>({
    // la editare, etapa și persoana de contact se schimbă din pagina lead-ului
    resolver: zodResolver(lead ? (leadSchema as unknown as typeof newLeadSchema) : newLeadSchema, undefined, { raw: true }),
    defaultValues: initial,
  });
  const { register, control, handleSubmit, getValues, setValue, formState: { errors, isSubmitting, isDirty } } = form;
  const [duplicates, setDuplicates] = React.useState<Duplicate[]>([]);
  const [ask, setAsk] = React.useState(false);
  const [conflict, setConflict] = React.useState<Conflict | null>(null);
  const [mine, setMine] = React.useState<Record<string, boolean>>({});
  // versiunea de la care a pornit editarea; realtime poate aduce altele între timp, dar baza rămâne aceasta
  const [base, setBase] = React.useState<{ version: number; values: LeadInput }>({ version: lead?.version ?? 0, values: initial });
  const websiteStatus = useWatch({ control, name: "website_status" });
  const issues = useWatch({ control, name: "website_issues" });
  const industry = useWatch({ control, name: "industry" });
  const source = useWatch({ control, name: "source" });

  React.useEffect(() => {
    if (!isDirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);

  const lookup = async () => {
    const { company_name, website, phone, email } = getValues();
    if (!company_name.trim() && !website && !phone && !email) return;
    setDuplicates(await findDuplicates({ company_name, website, phone, email }, lead?.id).catch(() => []));
  };

  async function save(values: NewLeadInput, confirmed = false, from = base) {
    try {
      if (!lead) {
        const result = await createLead(values, confirmed);
        if (result.ok) {
          toast.success("Lead adăugat");
          form.reset(values);
          router.push(`/leads/${result.data.id}`);
        } else if ("duplicates" in result) {
          setDuplicates(result.duplicates);
          setAsk(true);
        } else toast.error(result.error);
        return;
      }
      const result = await updateLead(lead.id, from.version, from.values, values);
      if (result.ok) {
        toast.success("Modificări salvate");
        form.reset(values);
        router.push(`/leads/${lead.id}`);
      } else if ("conflict" in result) {
        setMine(Object.fromEntries(result.conflict.fields.map((f) => [f.field, true])));
        setConflict(result.conflict);
      } else toast.error(result.error);
    } catch {
      toast.error("Nu am putut contacta serverul. Datele completate au rămas în formular; încearcă din nou.");
    }
  }

  /** Aplică alegerile și salvează din nou, pornind de la versiunea colegului pentru câmpurile disputate. */
  function resolveConflict() {
    if (!conflict) return;
    const values = { ...base.values } as Record<string, unknown>;
    for (const { field, theirs } of conflict.fields) {
      values[field] = fieldToInput(field, theirs);
      if (!mine[field]) setValue(field as Path<NewLeadInput>, values[field] as never);
    }
    const from = { version: conflict.version, values: values as LeadInput };
    setBase(from);
    setConflict(null);
    void handleSubmit((v) => save(v, false, from))();
  }
  const show = (field: keyof LeadValues, v: unknown) => {
    const maps: Partial<Record<keyof LeadValues, Record<string, string>>> = {
      priority: C.PRIORITY, website_status: C.WEBSITE_STATUS, industry: C.INDUSTRY, source: C.SOURCE, website_issues: C.WEBSITE_ISSUES,
      assigned_to: team.options(v as string),
    };
    if (v === null || v === undefined || v === "" || (Array.isArray(v) && !v.length)) return "gol";
    if (typeof v === "boolean") return v ? "Da" : "Nu";
    if (Array.isArray(v)) return v.map((x) => C.label(maps[field] ?? {}, x)).join(", ");
    return field === "next_follow_up_at" ? dateTime(String(v).endsWith("Z") || String(v).includes("+") ? String(v) : null) : C.label(maps[field] ?? {}, String(v));
  };

  const err = (k: keyof NewLeadInput) => (errors[k] as { message?: string } | undefined)?.message;
  const text = (k: keyof NewLeadInput, props: React.ComponentProps<"input"> & { hint?: string; check?: boolean; className?: string } = {}) => {
    const { hint, check, className, ...rest } = props;
    const label = LEAD_FIELD[k as keyof LeadValues] ?? { contact_name: "Persoană de contact", contact_position: "Funcție" }[k as string] ?? k;
    return (
      <Field label={label} error={err(k)} hint={hint} required={k === "company_name"} className={className}>
        <Input {...rest} {...register(k as "city", check ? { onBlur: lookup } : undefined)} />
      </Field>
    );
  };
  const custom = (map: Record<string, string>, current: string) => (current && !map[current] ? { ...map, [current]: current } : map);

  return (
    <form noValidate onSubmit={handleSubmit((v) => save(v), () => toast.error("Verifică câmpurile marcate."))} className="max-w-5xl space-y-4">
      {duplicates.length > 0 && !ask && (
        <div role="status" className="rounded-lg border border-warn/50 bg-card p-3">
          <p className="font-medium text-warn">Posibil duplicat</p>
          <DuplicateList items={duplicates} />
        </div>
      )}
      <Panel title="Companie" bodyClassName="grid gap-4 sm:grid-cols-2">
        {text("company_name", { check: true, autoFocus: !lead })}
        {text("legal_name")}
        <Field label="Domeniu de activitate" error={err("industry")}><NativeSelect empty="Nespecificat" options={custom(C.INDUSTRY, industry)} {...register("industry")} /></Field>
        {text("phone", { type: "tel", check: true })}
        {text("email", { type: "email", check: true })}
        {text("city")}
        <Field label="Județ"><NativeSelect empty="Nespecificat" options={C.COUNTIES} {...register("county")} /></Field>
        {text("address")}
        {!lead && text("contact_name")}
        {!lead && text("contact_position", { placeholder: "ex. administrator" })}
      </Panel>
      <Panel title="Website și prezență online" bodyClassName="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          {text("website", { inputMode: "url", placeholder: "exemplu.ro", check: true })}
          <Field label="Stare website" hint={websiteStatus === "none" ? "Dacă ai completat adresa, starea revine la „Neverificat”." : undefined}>
            <NativeSelect options={C.WEBSITE_STATUS} {...register("website_status")} />
          </Field>
        </div>
        {websiteStatus !== "none" && (
          <Controller control={control} name="website_issues" render={({ field }) => (
            <Chips label="Probleme observate" options={C.WEBSITE_ISSUES} value={field.value as (keyof typeof C.WEBSITE_ISSUES)[]} onChange={field.onChange} />
          )} />
        )}
        {websiteStatus !== "none" && issues.includes("other") && text("website_issues_other")}
        <div className="grid gap-4 sm:grid-cols-2">
          {text("facebook", { inputMode: "url", placeholder: "facebook.com/…" })}
          {text("instagram", { inputMode: "url", placeholder: "instagram.com/…" })}
          {text("linkedin", { inputMode: "url", placeholder: "linkedin.com/company/…" })}
          {text("google_maps_url", { inputMode: "url" })}
        </div>
        <Controller control={control} name="social_active" render={({ field }) => (
          <label className="flex items-center gap-2"><Checkbox checked={field.value} onCheckedChange={(v) => field.onChange(v === true)} />Postează activ pe rețelele sociale</label>
        )} />
        <Field label="Nevoie digitală concretă" error={err("digital_need")} hint="Ce ai observat că le lipsește. Completarea ei crește scorul.">
          <Textarea rows={2} placeholder="ex. primesc programări doar la telefon" {...register("digital_need")} />
        </Field>
      </Panel>
      <Panel title="Vânzare" bodyClassName="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {!lead && <Field label="Status" error={err("status")}><NativeSelect options={Object.fromEntries(Object.entries(C.STATUS).filter(([k]) => k !== "lost"))} {...register("status")} /></Field>}
        <Field label="Prioritate"><NativeSelect options={C.PRIORITY} {...register("priority")} /></Field>
        <Field label="Responsabil"><NativeSelect empty="Nealocat" options={team.options(initial.assigned_to)} {...register("assigned_to")} /></Field>
        {text("estimated_value", { inputMode: "decimal", placeholder: "ex. 3500", hint: "În RON." })}
        {text("next_follow_up_at", { type: "datetime-local" })}
        {text("next_step", { placeholder: "ex. sună după ora 14" })}
        {text("score_manual", { inputMode: "numeric", placeholder: "Automat", hint: "Lasă gol ca scorul să fie calculat din date." })}
      </Panel>
      <Panel title="Proveniența datelor" bodyClassName="grid gap-4 sm:grid-cols-2">
        <Field label="Sursa" error={err("source")}><NativeSelect options={custom(C.SOURCE, source)} {...register("source")} /></Field>
        {text("source_url", { inputMode: "url", hint: "Pagina de unde ai luat datele." })}
        {text("discovered_at", { type: "date" })}
        {text("verified_at", { type: "date", hint: "Completează numai dacă ai verificat datele." })}
        <Field label="Observații" className="sm:col-span-2" error={err("notes")}><Textarea rows={4} {...register("notes")} /></Field>
      </Panel>
      <div className="sticky bottom-0 -mx-3 flex justify-end gap-2 border-t bg-background px-3 py-3 sm:-mx-6 sm:px-6">
        <Button type="button" variant="outline" asChild><Link href={lead ? `/leads/${lead.id}` : "/leads"}>Renunță</Link></Button>
        <Button type="submit" disabled={isSubmitting}>{isSubmitting ? "Se salvează…" : lead ? "Salvează modificările" : "Adaugă lead-ul"}</Button>
      </div>

      <AlertDialog open={ask} onOpenChange={setAsk}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Firma pare să existe deja</AlertDialogTitle>
            <AlertDialogDescription>Verifică înainte să o adaugi încă o dată. Nimic nu este combinat sau șters automat.</AlertDialogDescription>
          </AlertDialogHeader>
          <DuplicateList items={duplicates} />
          <AlertDialogFooter>
            <Button type="button" variant="outline" onClick={() => setAsk(false)}>Înapoi la formular</Button>
            <Button type="button" onClick={() => { setAsk(false); void handleSubmit((v) => save(v, true))(); }}>Este altă firmă, adaugă</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={conflict !== null} onOpenChange={(v) => !v && setConflict(null)}>
        <AlertDialogContent className="max-w-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>{conflict?.by} a modificat aceleași câmpuri</AlertDialogTitle>
            <AlertDialogDescription>Alege ce păstrăm. Celelalte modificări ale voastre se combină automat.</AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-3">
            {conflict?.fields.map(({ field, theirs }) => (
              <fieldset key={field} className="space-y-1.5">
                <legend className="text-[13px] font-medium">{LEAD_FIELD[field]}</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {[true, false].map((own) => {
                    const raw = getValues(field as keyof NewLeadInput);
                    return (
                      <label key={String(own)} className="flex items-start gap-2 rounded-md border p-2.5 has-checked:border-primary has-checked:bg-accent">
                        <input type="radio" name={`c-${field}`} checked={mine[field] === own} onChange={() => setMine((m) => ({ ...m, [field]: own }))} className="mt-0.5 accent-primary" />
                        <span className="min-w-0"><span className="block text-xs text-muted-foreground">{own ? "Valoarea ta" : `Valoarea lui ${conflict.by}`}</span>
                          <span className="block break-words">{own ? (field === "next_follow_up_at" ? String(raw || "gol").replace("T", " ") : show(field, raw)) : show(field, theirs)}</span></span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            ))}
          </div>
          <AlertDialogFooter>
            <Button type="button" variant="outline" onClick={() => setConflict(null)}>Înapoi la formular</Button>
            <Button type="button" onClick={resolveConflict}>Salvează alegerile</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </form>
  );
}

function DuplicateList({ items }: { items: Duplicate[] }) {
  return (
    <ul className="divide-y">
      {items.map((d) => (
        <li key={d.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
          <span className="font-medium">{d.company_name}</span>
          <span className="text-[13px] text-muted-foreground">{[d.city, d.reasons.map((r) => C.label(C.DUPLICATE_REASON, r)).join(", ")].filter(Boolean).join(" · ")}</span>
          <StatusBadge status={d.status} />
          <a href={`/leads/${d.id}`} target="_blank" className="ml-auto text-[13px] font-medium text-primary hover:underline">Deschide lead-ul</a>
        </li>
      ))}
    </ul>
  );
}
