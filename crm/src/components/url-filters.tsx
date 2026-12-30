"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Field } from "@/components/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";

export type UrlFilter = { key: string; label: string; empty?: string; options?: Record<string, string>; type?: "date" };

/** Filtre păstrate în URL, pentru paginile cu liste și rapoarte. */
export function UrlFilters({ path, filters, values }: { path: string; filters: UrlFilter[]; values: Record<string, string> }) {
  const router = useRouter();
  const params = useSearchParams();
  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    next.delete("page");
    router.replace(`${path}?${next}`, { scroll: false });
  };
  return (
    <div className="mb-4 flex flex-wrap items-end gap-3">
      {filters.map((f) => (
        <Field key={f.key} label={f.label} className="w-44 max-sm:w-[calc(50%-6px)]">
          {f.type === "date" ? <Input type="date" defaultValue={values[f.key] ?? ""} onBlur={(e) => e.target.value !== (values[f.key] ?? "") && set(f.key, e.target.value)} onKeyDown={(e) => e.key === "Enter" && set(f.key, e.currentTarget.value)} />
            : <NativeSelect empty={f.empty} options={f.options} value={values[f.key] ?? ""} onChange={(e) => set(f.key, e.target.value)} />}
        </Field>
      ))}
    </div>
  );
}
