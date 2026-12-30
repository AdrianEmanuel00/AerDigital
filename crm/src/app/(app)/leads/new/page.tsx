import type { Metadata } from "next";
import { PageHeader, Panel } from "@/components/bits";
import { LeadForm } from "@/components/leads/form";
import { externalHref } from "@/lib/format";
import { emptyLead } from "@/lib/lead-input";
import { getProvider } from "@/lib/prospecting";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = { title: "Lead nou" };

const PREFILL = ["company_name", "phone", "website", "city", "county", "address", "industry", "source", "source_url", "google_maps_url"] as const;

/** Din prospectare vin criteriile căutării și identificatorul locului; datele firmei le confirmă și le scrie utilizatorul. */
export default async function NewLeadPage({ searchParams }: PageProps<"/leads/new">) {
  const params = await searchParams;
  const { userId } = await requireSession();
  const initial = emptyLead(userId);
  for (const k of PREFILL) if (typeof params[k] === "string") initial[k] = (params[k] as string).slice(0, 1000);
  const provider = typeof params.external_id === "string" ? getProvider() : null;
  const place = provider ? await provider.get(params.external_id as string).catch(() => null) : null;
  if (place) {
    initial.external_id = place.externalId;
    initial.google_maps_url = initial.source_url = `https://www.google.com/maps/place/?q=place_id:${place.externalId}`;
  }
  return (
    <>
      <PageHeader title="Lead nou" description="Numai numele companiei este obligatoriu." />
      {place && (
        <Panel title="Din Google Maps" className="mb-4 max-w-5xl">
          <p className="font-medium">{place.name}</p>
          <p>{[place.address, place.phone].filter(Boolean).join(" · ")}</p>
          <p>{externalHref(place.website) ? <a href={externalHref(place.website)!} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">Deschide website-ul</a> : "Fără website listat"}</p>
          <p className="mt-2 text-[13px] text-muted-foreground">Google nu permite copierea automată a acestor date. Verifică firma pe website-ul ei sau la telefon și completează mai jos ce ai confirmat.</p>
        </Panel>
      )}
      <LeadForm initial={initial} />
    </>
  );
}
