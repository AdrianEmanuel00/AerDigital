import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LeadPresence } from "@/components/app/realtime";
import { PageHeader } from "@/components/bits";
import { LeadForm } from "@/components/leads/form";
import { leadToInput } from "@/lib/lead-input";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = { title: "Editează lead" };

export default async function EditLeadPage({ params }: PageProps<"/leads/[id]/edit">) {
  const { id } = await params;
  const { supabase, userId, members } = await requireSession();
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { data: lead } = await supabase.from("leads").select("*").eq("id", id).is("deleted_at", null).maybeSingle();
  if (!lead) notFound();
  return (
    <>
      <PageHeader title={`Editează: ${lead.company_name}`} />
      <LeadPresence leadId={id} editing userId={userId} names={Object.fromEntries(members.map((m) => [m.id, m.name]))} />
      <LeadForm initial={leadToInput(lead)} lead={{ id, version: lead.version }} />
    </>
  );
}
