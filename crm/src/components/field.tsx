import * as React from "react";
import { cn } from "@/lib/utils";

/** Etichetă + câmp + eroare, legate pentru cititoarele de ecran. */
export function Field({ label, error, hint, required, className, children }: {
  label: string; error?: string; hint?: string; required?: boolean; className?: string; children: React.ReactElement<Record<string, unknown>>;
}) {
  const auto = React.useId();
  const id = (children.props.id as string | undefined) ?? auto;
  const note = error || hint ? `${id}-note` : undefined;
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={id} className="block text-[13px] font-medium">
        {label}
        {required && <span className="text-bad" aria-hidden> *</span>}
      </label>
      {React.cloneElement(children, { id, "aria-describedby": note, "aria-invalid": error ? true : undefined })}
      {note && <p id={note} className={cn("text-xs", error ? "text-bad" : "text-muted-foreground")}>{error ?? hint}</p>}
    </div>
  );
}

/** Grup de opțiuni apăsabile: o singură alegere sau mai multe. */
export function Chips<T extends string>({ label, options, value, onChange, error, required }: {
  label: string; options: Record<T, string>; error?: string; required?: boolean;
  value: T[] | T | ""; onChange: (v: T[] | T | "") => void;
}) {
  const id = React.useId();
  const multi = Array.isArray(value);
  const on = (k: T) => (multi ? value.includes(k) : value === k);
  const toggle = (k: T) =>
    onChange(multi ? (on(k) ? value.filter((v) => v !== k) : [...value, k]) : on(k) ? "" : k);
  return (
    <div role="group" aria-labelledby={id} className="space-y-1.5">
      <p id={id} className="text-[13px] font-medium">
        {label}
        {required && <span className="text-bad" aria-hidden> *</span>}
        {multi && <span className="font-normal text-muted-foreground"> · poți alege mai multe</span>}
      </p>
      <div className="flex flex-wrap gap-1.5">
        {(Object.entries(options) as [T, string][]).map(([k, l]) => (
          <button
            key={k} type="button" aria-pressed={on(k)} onClick={() => toggle(k)}
            className={cn(
              "min-h-8 rounded-md border px-2.5 py-1 text-[13px] transition-colors",
              on(k) ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card hover:bg-accent",
            )}
          >{l}</button>
        ))}
      </div>
      {error && <p className="text-xs text-bad">{error}</p>}
    </div>
  );
}
