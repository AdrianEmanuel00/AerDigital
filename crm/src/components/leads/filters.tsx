"use client";

import { Search, SlidersHorizontal, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { useTeam } from "@/components/app/team-context";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import * as C from "@/lib/constants";
import type { LeadFilters } from "@/lib/lead-filters";

type Key = keyof LeadFilters;
const TIERS = { hot: "HOT (70–100)", warm: "WARM (40–69)", low: "LOW (0–39)" };

/** Filtrele stau în URL: rămân la refresh și pot fi trimise colegului ca link. */
export function LeadFiltersBar({ filters, facets }: { filters: LeadFilters; facets: Record<"cities" | "counties" | "industries" | "sources", string[]> | null }) {
  const router = useRouter();
  const params = useSearchParams();
  const team = useTeam();
  const [q, setQ] = React.useState(filters.q ?? "");
  const [seen, setSeen] = React.useState(filters.q);
  if (seen !== filters.q) { setSeen(filters.q); setQ(filters.q ?? ""); }

  const set = React.useCallback((patch: LeadFilters) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    next.delete("page");
    router.replace(`/leads?${next}`, { scroll: false });
  }, [params, router]);

  const named = (codes: string[] | undefined, map: Record<string, string>) =>
    Object.fromEntries((codes ?? []).map((c) => [c, C.label(map, c)] as const).sort((a, b) => a[1].localeCompare(b[1], "ro")));
  const options: Record<Exclude<Key, "q">, { label: string; values: Record<string, string> }> = {
    status: { label: "Status", values: C.STATUS },
    assigned: { label: "Responsabil", values: { none: "Nealocat", ...team.options() } },
    tier: { label: "Scor oportunitate", values: TIERS },
    priority: { label: "Prioritate", values: C.PRIORITY },
    industry: { label: "Domeniu", values: named(facets?.industries, C.INDUSTRY) },
    county: { label: "Județ", values: named(facets?.counties, {}) },
    city: { label: "Oraș", values: named(facets?.cities, {}) },
    source: { label: "Sursă", values: named(facets?.sources, C.SOURCE) },
    website: { label: "Website", values: { yes: "Are website", no: "Nu are website", unknown: "Neverificat" } },
    contacted: { label: "Contactat", values: { yes: "Contactat", no: "Necontactat" } },
    overdue: { label: "Follow-up", values: { "1": "Follow-up restant" } },
  };
  const chips = (Object.keys(options) as Exclude<Key, "q">[]).filter((k) => filters[k]);

  return (
    <div className="mb-4 space-y-2.5">
      <div className="flex flex-wrap gap-2">
        <form role="search" className="relative min-w-0 flex-1 basis-60 sm:max-w-sm" onSubmit={(e) => { e.preventDefault(); set({ q: q.trim() }); }}>
          <Search aria-hidden className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input aria-label="Filtrează după nume, telefon, email sau website" placeholder="Nume, telefon, email, website" className="pl-8"
            type="search" value={q} onChange={(e) => { setQ(e.target.value); if (!e.target.value) set({ q: "" }); }} onBlur={() => q.trim() !== (filters.q ?? "") && set({ q: q.trim() })} />
        </form>
        <NativeSelect aria-label="Status" empty="Orice status" options={C.STATUS} value={filters.status ?? ""} onChange={(e) => set({ status: e.target.value })} wrapperClassName="w-44 max-sm:hidden" />
        <NativeSelect aria-label="Responsabil" empty="Orice responsabil" options={options.assigned.values} value={filters.assigned ?? ""} onChange={(e) => set({ assigned: e.target.value })} wrapperClassName="w-44 max-sm:hidden" />
        <Popover>
          <PopoverTrigger asChild><Button variant="outline"><SlidersHorizontal />Filtre{chips.length > 0 && ` (${chips.length})`}</Button></PopoverTrigger>
          <PopoverContent align="start" className="grid max-h-[70vh] w-[min(520px,calc(100vw-1.5rem))] gap-3 overflow-y-auto sm:grid-cols-2">
            {(Object.keys(options) as Exclude<Key, "q">[]).map((k) => (
              <Field key={k} label={options[k].label}>
                <NativeSelect empty="Toate" options={options[k].values} value={filters[k] ?? ""} onChange={(e) => set({ [k]: e.target.value })} />
              </Field>
            ))}
          </PopoverContent>
        </Popover>
      </div>
      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {chips.map((k) => (
            <button key={k} onClick={() => set({ [k]: "" })} className="inline-flex items-center gap-1 rounded-md bg-secondary px-2 py-1 text-xs hover:bg-accent">
              <span className="text-muted-foreground">{options[k].label}:</span> {options[k].values[filters[k]!] ?? filters[k]}
              <X className="size-3" aria-hidden /><span className="sr-only">Elimină filtrul</span>
            </button>
          ))}
          <button onClick={() => { setQ(""); router.replace("/leads"); }} className="px-1.5 text-xs text-primary hover:underline">Șterge toate</button>
        </div>
      )}
    </div>
  );
}
