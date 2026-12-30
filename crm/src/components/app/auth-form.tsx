"use client";

import * as React from "react";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { FormState } from "@/lib/actions/auth";

type FieldDef = { name: string; label: string; type?: string; autoComplete?: string; hint?: string; defaultValue?: string; readOnly?: boolean };

export function AuthForm({ action, fields, hidden, submit, done, resetOnDone }: {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  fields: FieldDef[]; hidden?: Record<string, string>; submit: string; done?: string; resetOnDone?: boolean;
}) {
  const [state, run, busy] = React.useActionState(action, null);
  const [values, setValues] = React.useState<Record<string, string>>({});
  if (state?.ok && done && !resetOnDone) return <p role="status" className="rounded-md bg-accent px-3 py-3 text-accent-foreground">{done}</p>;
  return (
    <form action={run} className="space-y-4">
      {Object.entries(hidden ?? {}).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      {fields.map(({ label, hint, defaultValue, ...f }) => (
        <Field key={f.name} label={label} hint={hint}>
          <Input required {...f} value={values[f.name] ?? defaultValue ?? ""} onChange={(e) => setValues((v) => ({ ...v, [f.name]: e.target.value }))} />
        </Field>
      ))}
      {state && !state.ok && <p role="alert" className="text-[13px] text-bad">{state.error}</p>}
      {state?.ok && done && resetOnDone && <p role="status" className="text-[13px] text-good">{done}</p>}
      <Button type="submit" className="w-full" disabled={busy}>{busy ? "Un moment…" : submit}</Button>
    </form>
  );
}
