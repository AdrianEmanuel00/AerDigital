"use client";

import * as React from "react";
import { run } from "@/components/app/dialogs";
import { Chips, Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { purgeLead, restoreLead } from "@/lib/actions/leads";
import { saveProfile, saveWorkspace } from "@/lib/actions/team";
import { INDUSTRY } from "@/lib/constants";

export function ProfileForm({ name, email }: { name: string; email: string }) {
  const [busy, start] = React.useTransition();
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); const v = String(new FormData(e.currentTarget).get("name")); start(async () => { await run(saveProfile(v), "Profil salvat"); }); }}>
      <Field label="Nume"><Input name="name" defaultValue={name} required maxLength={120} autoComplete="name" /></Field>
      <Field label="Email"><Input value={email} readOnly disabled /></Field>
      <Button type="submit" disabled={busy}>Salvează profilul</Button>
    </form>
  );
}

export function WorkspaceForm({ name, industries }: { name: string; industries: string[] }) {
  const [busy, start] = React.useTransition();
  const [picked, setPicked] = React.useState(industries);
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); const v = String(new FormData(e.currentTarget).get("name")); start(async () => { await run(saveWorkspace(v, picked), "Setări salvate"); }); }}>
      <Field label="Numele agenției" className="max-w-sm"><Input name="name" defaultValue={name} required maxLength={120} /></Field>
      <Chips label="Nișe prioritare (+10 la scor)" options={INDUSTRY} value={picked as (keyof typeof INDUSTRY)[]} onChange={(v) => setPicked(v as string[])} />
      <p className="text-[13px] text-muted-foreground">La salvare, scorurile tuturor lead-urilor se recalculează.</p>
      <Button type="submit" disabled={busy}>Salvează setările</Button>
    </form>
  );
}

export function TrashActions({ id, name }: { id: string; name: string }) {
  return (
    <>
      <Button size="sm" variant="outline" onClick={() => void run(restoreLead(id), "Lead restaurat")}>Restaurează</Button>
      <Button size="sm" variant="ghost" className="text-bad" onClick={() => {
        if (window.confirm(`Ștergi definitiv „${name}”, cu tot istoricul, contactele și task-urile? Nu poate fi anulat.`)) void run(purgeLead(id), "Lead șters definitiv");
      }}>Șterge definitiv</Button>
    </>
  );
}
