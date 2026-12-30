import type { Metadata } from "next";
import { AuthForm } from "@/components/app/auth-form";
import { Empty, PageHeader, Panel } from "@/components/bits";
import { TrashActions, WorkspaceForm } from "@/components/settings";
import { changePassword } from "@/lib/actions/auth";
import { LEAD_FIELD } from "@/lib/schemas";
import { dateTime } from "@/lib/format";
import { getProvider } from "@/lib/prospecting";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = { title: "Setări" };

const ENTITY: Record<string, string> = { leads: "Lead", lead_contacts: "Contact", activities: "Activitate", tasks: "Task", workspace_members: "Membru", workspace_invitations: "Invitație", workspaces: "Setări" };
const ACTION: Record<string, string> = { insert: "adăugat", update: "modificat", delete: "șters" };
const FIELD: Record<string, string> = { ...LEAD_FIELD, assigned_to: "Responsabil", status: "Status", deleted_at: "Coș", lost_reason: "Motiv pierdere", won_value: "Valoare contract", opportunity_score: "Scor", title: "Titlu", due_at: "Termen", role: "Rol", active: "Acces", full_name: "Nume", name: "Nume", priority_industries: "Nișe prioritare", completed_at: "Finalizat la", revoked_at: "Retrasă", accepted_at: "Acceptată" };

export default async function SettingsPage() {
  const { supabase, isOwner, workspace } = await requireSession();
  const [trash, audit] = isOwner ? await Promise.all([
    supabase.from("leads").select("id, company_name, city, deleted_at").not("deleted_at", "is", null).order("deleted_at", { ascending: false }).limit(200),
    supabase.from("audit_logs").select("id, entity_type, action, changes, created_at").order("created_at", { ascending: false }).limit(60),
  ]) : [null, null];
  const integrations: [string, boolean, string][] = [
    ["Prospectare Google Places", getProvider() !== null, "GOOGLE_MAPS_API_KEY"],
  ];
  return (
    <>
      <PageHeader title="Setări" />
      <div className="grid max-w-5xl items-start gap-4 lg:grid-cols-2">
        <Panel title="Schimbă parola">
          <p className="mb-4 text-[13px] text-muted-foreground">Parola este comună. Celelalte dispozitive vor cere parola nouă în cel mult o oră.</p>
          <AuthForm action={changePassword} submit="Schimbă parola" done="Parola a fost schimbată." resetOnDone fields={[
            { name: "current", label: "Parola actuală", type: "password", autoComplete: "current-password" },
            { name: "password", label: "Parola nouă", type: "password", autoComplete: "new-password", hint: "Cel puțin 10 caractere." },
            { name: "confirm", label: "Repetă parola nouă", type: "password", autoComplete: "new-password" },
          ]} />
        </Panel>
        {isOwner && <>
          <Panel title="Agenția" className="lg:col-span-2"><WorkspaceForm name={workspace.name} industries={workspace.priority_industries} /></Panel>
          <Panel title="Integrări">
            <ul className="space-y-3">{integrations.map(([l, on, key]) => (
              <li key={key}><p className="font-medium">{l}: <span className={on ? "text-good" : "text-muted-foreground"}>{on ? "configurat" : "neconfigurat"}</span></p>{!on && <p className="text-[13px] text-muted-foreground">Adaugă <code>{key}</code> în variabilele de mediu ale serverului și republică aplicația.</p>}</li>
            ))}</ul>
          </Panel>
          <Panel title={`Coș (${trash?.data?.length ?? 0})`} bodyClassName="max-h-96 overflow-y-auto pt-1">
            {trash?.data?.length ? <ul className="divide-y">{trash.data.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center gap-2 py-2.5"><div className="min-w-0 flex-1"><p className="truncate font-medium">{l.company_name}</p><p className="text-[13px] text-muted-foreground">Șters {dateTime(l.deleted_at)}</p></div><TrashActions id={l.id} name={l.company_name} /></li>
            ))}</ul> : <Empty>Coșul este gol.</Empty>}
          </Panel>
          <Panel title="Jurnal de modificări" className="lg:col-span-2" bodyClassName="max-h-[28rem] overflow-auto pt-1">
            <table className="w-full text-[13px]">
              <thead><tr className="text-left text-xs text-muted-foreground"><th className="py-1.5 pr-3 font-medium">Când</th><th className="pr-3 font-medium">Ce</th><th className="font-medium">Câmpuri</th></tr></thead>
              <tbody>{(audit?.data ?? []).map((a) => (
                <tr key={a.id} className="border-t align-top"><td className="whitespace-nowrap py-1.5 pr-3 tabular-nums">{dateTime(a.created_at)}</td>
                  <td className="whitespace-nowrap pr-3">{ENTITY[a.entity_type] ?? a.entity_type} {ACTION[a.action] ?? a.action}</td><td className="text-muted-foreground">{Object.keys((a.changes ?? {}) as object).map((k) => FIELD[k] ?? k).join(", ") || "—"}</td></tr>
              ))}</tbody>
            </table>
          </Panel>
        </>}
      </div>
    </>
  );
}
