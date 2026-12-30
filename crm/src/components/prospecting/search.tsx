"use client";

import { ExternalLink } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { run } from "@/components/app/dialogs";
import { Panel, Score } from "@/components/bits";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { ignoreProspect, resetIgnored, searchProspects, type ProspectSearch } from "@/lib/actions/prospecting";
import { COUNTIES, INDUSTRY } from "@/lib/constants";
import { dateTime, externalHref } from "@/lib/format";

type Form = { industry: keyof typeof INDUSTRY; county: string; city: string; opportunity: "any" | "new_site" | "redesign"; limit: string };

export function ProspectSearchPanel({ provider }: { provider: string | null }) {
  const [form, setForm] = React.useState<Form>({ industry: "dental", county: "", city: "", opportunity: "new_site", limit: "20" });
  const [found, setFound] = React.useState<(ProspectSearch & { query: Form }) | null>(null);
  const [busy, start] = React.useTransition();
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const text = encodeURIComponent([INDUSTRY[form.industry], form.city, form.county].filter(Boolean).join(" "));
  const prefill = (q: Form, extra: Record<string, string> = {}) =>
    `/leads/new?${new URLSearchParams({ industry: q.industry, ...(q.city && { city: q.city }), ...(q.county && { county: q.county }), ...extra })}`;

  return (
    <div className="space-y-4">
      <Panel title="Ce firme căutăm">
        <form className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5" onSubmit={(e) => {
          e.preventDefault();
          if (provider) start(async () => { const data = await run(searchProspects(form)); if (data) setFound({ ...data, query: form }); });
        }}>
          <Field label="Domeniu"><NativeSelect options={INDUSTRY} value={form.industry} onChange={set("industry")} /></Field>
          <Field label="Județ"><NativeSelect empty="Toată România" options={COUNTIES} value={form.county} onChange={set("county")} /></Field>
          <Field label="Oraș"><Input value={form.city} onChange={set("city")} placeholder="ex. Câmpina" /></Field>
          {provider && <>
            <Field label="Tip oportunitate"><NativeSelect options={{ new_site: "Fără website listat", redesign: "Cu website, de evaluat", any: "Oricare" }} value={form.opportunity} onChange={set("opportunity")} /></Field>
            <Field label="Rezultate"><NativeSelect options={["20", "40", "60"]} value={form.limit} onChange={set("limit")} /></Field>
            <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-5">
              <Button type="submit" disabled={busy}>{busy ? "Se caută…" : "Caută firme"}</Button>
              <Button type="button" variant="ghost" onClick={() => void run(resetIgnored(), "Rezultatele ignorate vor apărea din nou")}>Arată din nou firmele ignorate</Button>
            </div>
          </>}
        </form>
        {!provider && (
          <div className="mt-5 space-y-3 border-t pt-4">
            <p><strong>Prospectarea automată nu este disponibilă:</strong> nu este configurată nicio sursă de date. Poți căuta manual cu filtrele de mai sus și adăuga firmele găsite, sau importa o listă CSV.</p>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" asChild><a href={`https://www.google.com/search?q=${text}`} target="_blank" rel="noopener noreferrer">Deschide căutarea în Google<ExternalLink /></a></Button>
              <Button variant="outline" asChild><a href={`https://www.google.com/maps/search/${text}`} target="_blank" rel="noopener noreferrer">Deschide în Google Maps<ExternalLink /></a></Button>
              <Button asChild><Link href={prefill(form)}>Adaugă o firmă găsită</Link></Button>
              <Button variant="outline" asChild><Link href="/prospecting?tab=import">Import CSV</Link></Button>
            </div>
          </div>
        )}
      </Panel>
      {found && (
        <Panel title={`${found.results.length} rezultate din Google Maps`} action={<span className="text-[13px] text-muted-foreground" translate="no">Google Maps</span>}>
          <p className="text-[13px] text-muted-foreground">Preluate la {dateTime(found.at)}. Date neverificate: lipsa unui website în listă nu înseamnă sigur că firma nu are unul.{found.hidden > 0 && ` ${found.hidden} rezultate ascunse de filtru sau ignorate.`}</p>
          <ul className="mt-2 divide-y">
            {found.results.map((p) => {
              const site = externalHref(p.website);
              return (
                <li key={p.externalId} className="flex flex-wrap items-start gap-3 py-3">
                  <div className="min-w-0 flex-1 basis-72">
                    <p className="font-medium">{p.name}</p>
                    <p className="text-[13px] text-muted-foreground">{p.address ?? "Adresă indisponibilă"}</p>
                    <p className="flex flex-wrap gap-x-3 text-[13px]"><span>{p.phone ?? "Telefon indisponibil"}</span>
                      {site ? <a href={site} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">Deschide website-ul</a> : <span className="font-medium">Fără website listat</span>}
                      {externalHref(p.sourceUrl) && <a href={externalHref(p.sourceUrl)!} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline" translate="no">Google Maps</a>}</p>
                    <p className="text-[13px] text-muted-foreground">{site ? "De verificat dacă site-ul este învechit sau nu merge bine pe mobil." : "Ar putea avea nevoie de un website propriu."} Emailul și rețelele sociale nu sunt oferite de sursă.</p>
                  </div>
                  <span className="text-[13px]"><Score value={p.score} /><span className="block text-xs text-muted-foreground">estimativ</span></span>
                  {p.leadId ? <Button size="sm" variant="outline" asChild><Link href={`/leads/${p.leadId}`}>Este deja în CRM</Link></Button> : <>
                    <Button size="sm" asChild><Link href={prefill(found.query, { external_id: p.externalId, source: "google_places" })}>Adaugă în CRM</Link></Button>
                    <Button size="sm" variant="ghost" onClick={async () => { if ((await run(ignoreProspect(p.externalId))) !== null) setFound((f) => f && { ...f, results: f.results.filter((x) => x.externalId !== p.externalId) }); }}>Ignoră</Button>
                  </>}
                </li>
              );
            })}
            {!found.results.length && <li className="py-3 text-muted-foreground">Niciun rezultat. Încearcă alt oraș sau alt tip de oportunitate.</li>}
          </ul>
        </Panel>
      )}
    </div>
  );
}
