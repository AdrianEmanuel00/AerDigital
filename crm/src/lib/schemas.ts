import { z } from "zod";
import * as C from "@/lib/constants";
import { externalHref, fromLocalInput } from "@/lib/format";

/* Formularele trimit șiruri de caractere; schema le validează și le transformă în valori pentru baza de date. */
const text = (max = 300) => z.string().trim().max(max, `Maximum ${max} de caractere`).transform((v) => v || null);
const link = z.string().trim().max(1000).refine((v) => !v || (externalHref(v) && /\S\.\S/.test(v)), "Adresă web invalidă").transform((v) => v || null);
const phone = z.string().trim().max(40).refine((v) => !v || (/^[+\d\s().\-/]+$/.test(v) && v.replace(/\D/g, "").length >= 6), "Telefon invalid").transform((v) => v || null);
const email = z.string().trim().toLowerCase().max(200).refine((v) => !v || z.email().safeParse(v).success, "Email invalid").transform((v) => v || null);
const day = z.string().refine((v) => !v || (/^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))), "Dată invalidă").transform((v) => v || null);
const moment = z.string().refine((v) => !v || fromLocalInput(v), "Dată invalidă").transform((v) => (v ? fromLocalInput(v) : null));
const uuidOrNone = z.union([z.literal(""), z.uuid()]).transform((v) => v || null);
/** Acceptă 1500, 1.500, 1.500,50 și 1500.50. */
export function parseAmount(v: string): number | null {
  const s = v.replace(/\s|RON|lei/gi, "");
  if (!s) return null;
  const n = s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : /^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, "") : s;
  return /^\d+(\.\d+)?$/.test(n) ? Math.round(Number(n) * 100) / 100 : NaN;
}
const amount = z.string().trim().refine((v) => {
  const n = parseAmount(v);
  return n === null || (n >= 0 && n < 1e9);
}, "Sumă invalidă").transform(parseAmount);
const score = z.string().trim().refine((v) => !v || (/^\d{1,3}$/.test(v) && Number(v) <= 100), "Scor între 0 și 100").transform((v) => (v ? Number(v) : null));

export const leadSchema = z.object({
  company_name: z.string().trim().min(1, "Numele companiei este obligatoriu").max(200),
  legal_name: text(200),
  industry: text(100),
  city: text(100),
  county: text(60),
  address: text(),
  website: link,
  website_status: z.enum(C.keys(C.WEBSITE_STATUS)),
  website_issues: z.array(z.enum(C.keys(C.WEBSITE_ISSUES))),
  website_issues_other: text(500),
  phone,
  email,
  facebook: link,
  instagram: link,
  linkedin: link,
  social_active: z.boolean(),
  google_maps_url: link,
  source: z.string().trim().min(1, "Alege sursa").max(100),
  source_url: link,
  discovered_at: day.refine((v) => v !== null, "Data identificării este obligatorie").transform((v) => v as string),
  verified_at: day,
  digital_need: text(1000),
  notes: text(5000),
  priority: z.enum(C.keys(C.PRIORITY)),
  assigned_to: uuidOrNone,
  estimated_value: amount,
  score_manual: score,
  next_follow_up_at: moment,
  next_step: text(300),
});
export type LeadInput = z.input<typeof leadSchema>;
export type LeadValues = z.output<typeof leadSchema>;

export const newLeadSchema = leadSchema.extend({
  status: z.enum(C.STATUSES as [C.Status, ...C.Status[]]).refine((s) => s !== "lost", "Un lead nou nu poate fi „Pierdut”"),
  contact_name: text(160),
  contact_position: text(100),
  external_id: z.string().max(300).optional(),
});
export type NewLeadInput = z.input<typeof newLeadSchema>;

export const LEAD_FIELD: Record<keyof LeadValues, string> = {
  company_name: "Nume companie", legal_name: "Nume juridic", industry: "Domeniu de activitate", city: "Oraș", county: "Județ",
  address: "Adresă", website: "Website", website_status: "Stare website", website_issues: "Probleme website",
  website_issues_other: "Alte probleme", phone: "Telefon", email: "Email", facebook: "Facebook", instagram: "Instagram",
  linkedin: "LinkedIn", social_active: "Activ pe rețele sociale", google_maps_url: "Google Maps", source: "Sursa", source_url: "Link sursă",
  discovered_at: "Data identificării", verified_at: "Data ultimei verificări", digital_need: "Nevoie digitală", notes: "Observații",
  priority: "Prioritate", assigned_to: "Responsabil", estimated_value: "Valoare estimată", score_manual: "Scor manual",
  next_follow_up_at: "Următorul follow-up", next_step: "Următoarea acțiune",
};

export const contactSchema = z.object({
  full_name: z.string().trim().min(1, "Numele este obligatoriu").max(160),
  position: text(100),
  phone,
  email,
  preferred_method: z.union([z.literal(""), z.enum(C.keys(C.CONTACT_METHOD))]).transform((v) => v || null),
  is_decision_maker: z.boolean(),
  is_primary: z.boolean(),
});
export type ContactInput = z.input<typeof contactSchema>;

const happened = moment.refine((v) => v !== null, "Data este obligatorie").transform((v) => v as string)
  .refine((v) => new Date(v).getTime() < Date.now() + 5 * 60_000, "Activitatea nu poate fi în viitor. Pentru viitor, creează un task.");

export const activitySchema = z.object({
  type: z.enum(C.keys(C.ACTIVITY_TYPE)),
  happened_at: happened,
  outcome: z.union([z.literal(""), z.enum(C.keys(C.OUTCOME))]).transform((v) => v || null),
  summary: z.string().trim().min(1, "Scrie o descriere").max(1000),
  details: text(5000),
  follow_up_at: moment,
});
export type ActivityInput = z.input<typeof activitySchema>;

export const feedbackSchema = z.object({
  type: z.enum(["call", "meeting", "whatsapp", "email", "social"]),
  happened_at: happened,
  outcome: z.enum(C.keys(C.OUTCOME), "Alege rezultatul conversației"),
  interest: z.union([z.literal(""), z.enum(C.keys(C.INTEREST))]).transform((v) => v || null),
  budget: z.enum(C.keys(C.BUDGET)),
  objections: z.array(z.enum(C.keys(C.OBJECTION))),
  requested_features: z.array(z.enum(C.keys(C.FEATURE))),
  timeline: text(200),
  details: text(5000),
  follow_up_at: moment,
  next_step: text(300),
  /** Etapa în care se mută lead-ul după salvare; gol = rămâne unde este. */
  move_to: z.union([z.literal(""), z.enum(C.STATUSES as [C.Status, ...C.Status[]])]).refine((s) => s !== "lost" && s !== "won", "Etapă nepermisă aici"),
  meeting_at: moment,
}).refine((v) => v.outcome !== "meeting_scheduled" || v.meeting_at, { path: ["meeting_at"], message: "Alege data întâlnirii" });
export type FeedbackInput = z.input<typeof feedbackSchema>;

export const taskSchema = z.object({
  kind: z.enum(C.keys(C.TASK_KIND)),
  title: z.string().trim().min(1, "Titlul este obligatoriu").max(200),
  description: text(3000),
  assigned_to: uuidOrNone,
  due_at: moment,
  priority: z.enum(C.keys(C.PRIORITY)),
  status: z.enum(C.keys(C.TASK_STATUS)),
}).refine((v) => v.kind !== "meeting" || v.due_at, { path: ["due_at"], message: "Alege data și ora întâlnirii" });
export type TaskInput = z.input<typeof taskSchema>;

export const statusChangeSchema = z.object({
  id: z.uuid(),
  expected: z.enum(C.STATUSES as [C.Status, ...C.Status[]]),
  status: z.enum(C.STATUSES as [C.Status, ...C.Status[]]),
  lost_reason: z.enum(C.keys(C.LOST_REASON)).optional(),
  lost_details: z.string().trim().max(1000).optional(),
  won_value: amount.optional(),
}).refine((v) => v.status !== "lost" || v.lost_reason, "Alege motivul pierderii");
export type StatusChange = z.input<typeof statusChangeSchema>;

export const password = z.string().min(10, "Parola trebuie să aibă cel puțin 10 caractere").max(72, "Maximum 72 de caractere");
