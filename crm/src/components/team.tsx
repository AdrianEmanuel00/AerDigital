"use client";

import { Copy, MoreHorizontal } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";
import { run } from "@/components/app/dialogs";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { createResetLink, inviteMember, revokeInvitation, updateMember } from "@/lib/actions/team";
import { ROLE } from "@/lib/constants";
import type { Member } from "@/lib/session";

function SecretLink({ link, note }: { link: string; note: string }) {
  return (
    <div className="mt-3 space-y-1.5 rounded-md bg-accent p-3 text-accent-foreground">
      <p className="text-[13px]">{note}</p>
      <div className="flex gap-2">
        <Input readOnly value={link} aria-label="Link" onFocus={(e) => e.target.select()} />
        <Button type="button" variant="outline" onClick={() => navigator.clipboard.writeText(link).then(() => toast.success("Link copiat"), () => toast.error("Selectează linkul și copiază-l manual."))}><Copy />Copiază</Button>
      </div>
    </div>
  );
}

export function InviteForm() {
  const [link, setLink] = React.useState<string | null>(null);
  const [busy, start] = React.useTransition();
  return (
    <>
      <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        start(async () => {
          const data = await run(inviteMember(String(f.get("email")), f.get("role") as "member"));
          if (!data) return;
          setLink(data.link);
          if (!data.link) toast.success("Colegul a fost reactivat și poate intra cu parola veche.");
        });
      }}>
        <Field label="Email" className="min-w-56 flex-1"><Input name="email" type="email" required autoComplete="off" /></Field>
        <Field label="Rol" className="w-36"><NativeSelect name="role" options={ROLE} defaultValue="member" /></Field>
        <Button type="submit" disabled={busy}>{busy ? "Se creează…" : "Creează invitația"}</Button>
      </form>
      {link && <SecretLink link={link} note="Trimite linkul partenerului tău, de exemplu pe WhatsApp. Este valabil 7 zile, o singură dată, și nu mai poate fi afișat după ce pleci de pe pagină." />}
    </>
  );
}

export function RevokeButton({ id }: { id: string }) {
  return <Button size="sm" variant="outline" onClick={() => void run(revokeInvitation(id), "Invitație retrasă")}>Retrage</Button>;
}

export function MemberActions({ member: m }: { member: Member }) {
  const [link, setLink] = React.useState<string | null>(null);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="size-8" aria-label={`Administrează ${m.name}`}><MoreHorizontal /></Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {m.active && <DropdownMenuItem onSelect={async () => { const d = await run(createResetLink(m.id)); if (d) setLink(d.link); }}>Generează link de resetare parolă</DropdownMenuItem>}
          <DropdownMenuItem onSelect={() => { if (m.role === "owner" || window.confirm(`${m.name} va putea administra echipa și șterge lead-uri. Continui?`)) void run(updateMember(m.id, { role: m.role === "owner" ? "member" : "owner" }), "Rol schimbat"); }}>{m.role === "owner" ? "Fă-l Partener" : "Fă-l Owner"}</DropdownMenuItem>
          {m.active
            ? <DropdownMenuItem className="text-bad" onSelect={() => { if (window.confirm(`${m.name} pierde imediat accesul. Lead-urile și istoricul rămân. Continui?`)) void run(updateMember(m.id, { active: false }), "Acces retras"); }}>Dezactivează accesul</DropdownMenuItem>
            : <DropdownMenuItem onSelect={() => void run(updateMember(m.id, { active: true }), "Acces reactivat")}>Reactivează accesul</DropdownMenuItem>}
        </DropdownMenuContent>
      </DropdownMenu>
      {link && <div className="basis-full"><SecretLink link={link} note={`Trimite linkul numai lui ${m.name}. Expiră după o oră.`} /></div>}
    </>
  );
}
