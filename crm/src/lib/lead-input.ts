import { toLocalInput, today } from "@/lib/format";
import type { LeadInput, LeadValues, NewLeadInput } from "@/lib/schemas";

/** Transformă o valoare din baza de date în valoarea folosită de formular. */
export function fieldToInput(field: keyof LeadValues, value: unknown): LeadInput[keyof LeadInput] {
  if (field === "website_issues") return ((value as string[] | null) ?? []) as LeadInput["website_issues"];
  if (field === "social_active") return Boolean(value);
  if (value === null || value === undefined) return "";
  if (field === "next_follow_up_at") return toLocalInput(String(value));
  if (field === "estimated_value") return String(value).replace(".", ",");
  return String(value);
}

export const emptyLead = (assignedTo: string): NewLeadInput => ({
  company_name: "", legal_name: "", industry: "", city: "", county: "", address: "", website: "", website_status: "unknown",
  website_issues: [], website_issues_other: "", phone: "", email: "", facebook: "", instagram: "", linkedin: "", social_active: false,
  google_maps_url: "", source: "manual", source_url: "", discovered_at: today(), verified_at: "", digital_need: "", notes: "",
  priority: "medium", assigned_to: assignedTo, estimated_value: "", score_manual: "", next_follow_up_at: "", next_step: "",
  status: "new", contact_name: "", contact_position: "",
});

export const leadToInput = (row: Record<keyof LeadValues, unknown>): NewLeadInput => {
  const empty = emptyLead("");
  const fields = Object.keys(empty).filter((k) => !["status", "contact_name", "contact_position"].includes(k)) as (keyof LeadValues)[];
  return { ...empty, ...Object.fromEntries(fields.map((f) => [f, fieldToInput(f, row[f])])) };
};
