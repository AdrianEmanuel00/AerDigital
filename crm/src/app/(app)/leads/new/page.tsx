import type { Metadata } from "next";
import { PageHeader } from "@/components/bits";
import { LeadForm } from "@/components/leads/form";
import { emptyLead } from "@/lib/lead-input";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = { title: "Lead nou" };

const PREFILL = ["company_name", "phone", "website", "city", "county", "address", "industry", "source", "source_url", "google_maps_url"] as const;

export default async function NewLeadPage({ searchParams }: PageProps<"/leads/new">) {
  const params = await searchParams;
  const { userId } = await requireSession();
  const initial = emptyLead(userId);
  for (const k of PREFILL) if (typeof params[k] === "string") initial[k] = (params[k] as string).slice(0, 1000);
  return (
    <>
      <PageHeader title="Lead nou" description="Numai numele companiei este obligatoriu." />
      <LeadForm initial={initial} />
    </>
  );
}
