import type { Metadata } from "next";
import { PageHeader, Panel } from "@/components/bits";
import { InviteForm, MemberActions, RevokeButton } from "@/components/team";
import { Avatar } from "@/components/bits";
import { ROLE } from "@/lib/constants";
import { dateTime } from "@/lib/format";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = { title: "Echipă" };

export default async function TeamPage() {
  const { supabase, members, isOwner, userId } = await requireSession();
  const { data: invitations } = isOwner
    ? await supabase.from("workspace_invitations").select("id, email, role, expires_at").is("accepted_at", null).is("revoked_at", null).gt("expires_at", new Date().toISOString()).order("created_at")
    : { data: null };
  return (
    <>
      <PageHeader title="Echipă" description="Toți membrii activi văd aceleași lead-uri. Owner-ul administrează echipa, setările și ștergerile." />
      <div className="max-w-3xl space-y-4">
        <Panel title="Membri" bodyClassName="pt-1">
          <ul className="divide-y">
            {members.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center gap-3 py-3">
                <Avatar name={m.name} className="size-8 text-xs" />
                <div className="min-w-0 flex-1"><p className="truncate font-medium">{m.name}{m.id === userId && " (tu)"}</p><p className="truncate text-[13px] text-muted-foreground">{m.email}</p></div>
                <span className="text-[13px]">{ROLE[m.role]}{!m.active && <span className="text-warn"> · dezactivat</span>}</span>
                {isOwner && m.id !== userId && <MemberActions member={m} />}
              </li>
            ))}
          </ul>
        </Panel>
        {isOwner && (
          <Panel title="Invită un partener">
            <InviteForm />
            {!!invitations?.length && (
              <ul className="mt-4 divide-y border-t">
                {invitations.map((i) => (
                  <li key={i.id} className="flex flex-wrap items-center gap-3 py-2.5"><span className="min-w-0 flex-1 truncate">{i.email} <span className="text-[13px] text-muted-foreground">· {ROLE[i.role as keyof typeof ROLE]} · expiră {dateTime(i.expires_at)}</span></span><RevokeButton id={i.id} /></li>
                ))}
              </ul>
            )}
          </Panel>
        )}
      </div>
    </>
  );
}
