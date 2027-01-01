"use client";

import { MoreHorizontal, Pencil, PhoneCall, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { run, useDialogs, type LeadRef } from "@/components/app/dialogs";
import { stageColor } from "@/components/bits";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { deleteContact, markVerified, saveContact, trashLead } from "@/lib/actions/leads";
import { deleteActivity } from "@/lib/actions/work";
import * as C from "@/lib/constants";
import { today } from "@/lib/format";

export function StatusSelect({ lead }: { lead: LeadRef }) {
  const dialogs = useDialogs();
  const [value, setValue] = React.useOptimistic(lead.status);
  const [busy, start] = React.useTransition();
  return (
    <span className="flex items-center gap-2">
      <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: stageColor(value) }} />
      <NativeSelect aria-label="Schimbă statusul" className="h-8 font-medium" wrapperClassName="min-w-0 flex-1" options={C.STATUS} value={value} disabled={busy}
        onChange={(e) => {
          const next = e.target.value;
          if (next === "won" || next === "lost") void dialogs.move(lead, next);
          else start(async () => { setValue(next); await dialogs.move(lead, next); });
        }} />
    </span>
  );
}

export function LeadActions({ lead, phone, canDelete }: { lead: LeadRef; phone: string | null; canDelete: boolean }) {
  const dialogs = useDialogs();
  const router = useRouter();
  return (
    <div className="flex flex-wrap items-center gap-2">
      {phone && <Button variant="outline" asChild><a href={`tel:${phone.replace(/[^\d+]/g, "")}`}><PhoneCall />Sună</a></Button>}
      <Button onClick={() => dialogs.feedback(lead)}>Înregistrează feedback</Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button variant="outline" size="icon" aria-label="Mai multe acțiuni"><MoreHorizontal /></Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuItem onSelect={() => dialogs.activity(lead)}>Adaugă activitate sau notă</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => dialogs.task(lead)}>Creează task</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => dialogs.task(lead, undefined, "meeting")}>Programează întâlnire</DropdownMenuItem>
          <DropdownMenuItem asChild><Link href={`/leads/${lead.id}/edit`}>Editează datele</Link></DropdownMenuItem>
          {canDelete && <><DropdownMenuSeparator />
            <DropdownMenuItem className="text-bad" onSelect={async () => {
              if (!window.confirm(`Muți „${lead.company_name}” în coș? Îl poți restaura din Setări.`)) return;
              if ((await run(trashLead(lead.id), "Lead mutat în coș")) !== null) router.push("/leads");
            }}>Mută în coș</DropdownMenuItem></>}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

export function NewTaskButton({ lead }: { lead: LeadRef | null }) {
  const dialogs = useDialogs();
  return <Button size="sm" variant={lead ? "outline" : "default"} onClick={() => dialogs.task(lead)}><Plus />Task nou</Button>;
}

export function VerifyButton({ id }: { id: string }) {
  const [busy, start] = React.useTransition();
  return <Button size="sm" variant="outline" disabled={busy} onClick={() => start(async () => { await run(markVerified(id, today()), "Date marcate ca verificate azi"); })}>Am verificat datele azi</Button>;
}

export function FeedbackDelete({ id }: { id: string }) {
  return (
    <Button variant="ghost" size="icon" className="size-8 text-muted-foreground" aria-label="Șterge feedback-ul"
      onClick={() => { if (window.confirm("Ștergi acest feedback din istoric? Folosește asta numai pentru înregistrări greșite.")) void run(deleteActivity(id), "Feedback șters"); }}><Trash2 /></Button>
  );
}

type Contact = {
  id: string; full_name: string; position: string | null; phone: string | null; email: string | null;
  preferred_method: string | null; is_decision_maker: boolean; is_primary: boolean;
};
export function Contacts({ leadId, contacts }: { leadId: string; contacts: Contact[] }) {
  const [edit, setEdit] = React.useState<Contact | "new" | null>(null);
  const [busy, start] = React.useTransition();
  const c = edit === "new" ? null : edit;
  return (
    <>
      {contacts.length > 0 && (
        <ul className="divide-y">
          {contacts.map((p) => (
            <li key={p.id} className="flex items-start gap-2 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="font-medium">{p.full_name}{p.is_decision_maker && <span className="ml-2 rounded bg-secondary px-1.5 py-0.5 text-xs font-normal">decident</span>}{p.is_primary && <span className="ml-1 rounded bg-secondary px-1.5 py-0.5 text-xs font-normal">principal</span>}</p>
                <p className="break-words text-[13px] text-muted-foreground">
                  {[p.position, p.preferred_method && `preferă ${C.label(C.CONTACT_METHOD, p.preferred_method)}`].filter(Boolean).join(" · ")}
                </p>
                <p className="flex flex-wrap gap-x-3 text-[13px]">
                  {p.phone && <a className="text-primary hover:underline" href={`tel:${p.phone.replace(/[^\d+]/g, "")}`}>{p.phone}</a>}
                  {p.email && <a className="text-primary hover:underline" href={`mailto:${p.email}`}>{p.email}</a>}
                </p>
              </div>
              <Button variant="ghost" size="icon" className="size-8" aria-label={`Editează ${p.full_name}`} onClick={() => setEdit(p)}><Pencil /></Button>
              <Button variant="ghost" size="icon" className="size-8" aria-label={`Șterge ${p.full_name}`} onClick={() => { if (window.confirm(`Ștergi contactul ${p.full_name}?`)) void run(deleteContact(p.id), "Contact șters"); }}><Trash2 /></Button>
            </li>
          ))}
        </ul>
      )}
      <Button variant="outline" size="sm" className="mt-2" onClick={() => setEdit("new")}><Plus />Adaugă persoană</Button>
      <Dialog open={edit !== null} onOpenChange={(v) => !v && setEdit(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{c ? "Editează persoana" : "Persoană de contact nouă"}</DialogTitle><DialogDescription>Numai date de contact profesionale.</DialogDescription></DialogHeader>
          <form className="space-y-4" onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const s = (k: string) => String(f.get(k) ?? "");
            start(async () => {
              const saved = await run(saveContact(leadId, c?.id ?? null, {
                full_name: s("full_name"), position: s("position"), phone: s("phone"), email: s("email"),
                preferred_method: s("preferred_method") as "phone" | "", is_decision_maker: f.has("decider"), is_primary: f.has("primary"),
              }), "Contact salvat");
              if (saved !== null) setEdit(null);
            });
          }}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Nume" required><Input name="full_name" required maxLength={160} defaultValue={c?.full_name} /></Field>
              <Field label="Funcție"><Input name="position" defaultValue={c?.position ?? ""} /></Field>
              <Field label="Telefon"><Input name="phone" type="tel" defaultValue={c?.phone ?? ""} /></Field>
              <Field label="Email"><Input name="email" type="email" defaultValue={c?.email ?? ""} /></Field>
              <Field label="Preferă să fie contactat prin"><NativeSelect name="preferred_method" empty="Nu știm" options={C.CONTACT_METHOD} defaultValue={c?.preferred_method ?? ""} /></Field>
            </div>
            <label className="flex items-center gap-2"><input type="checkbox" name="decider" defaultChecked={c?.is_decision_maker} className="size-4 accent-primary" />Este persoana care decide</label>
            <label className="flex items-center gap-2"><input type="checkbox" name="primary" defaultChecked={c?.is_primary} className="size-4 accent-primary" />Contact principal (apare în tabelul de lead-uri)</label>
            <DialogFooter><Button type="button" variant="outline" onClick={() => setEdit(null)}>Renunță</Button><Button type="submit" disabled={busy}>Salvează</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
