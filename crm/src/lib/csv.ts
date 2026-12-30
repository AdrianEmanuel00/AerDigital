import * as C from "@/lib/constants";
import { fold } from "@/lib/format";
import { emptyLead } from "@/lib/lead-input";
import { LEAD_FIELD, type NewLeadInput } from "@/lib/schemas";

/** Câmpurile care pot fi importate. Exportul folosește aceleași etichete, deci un fișier exportat se poate reimporta. */
export const IMPORT_FIELDS = {
  ...LEAD_FIELD,
  status: "Status",
  lost_reason: "Motiv pierdere",
  won_value: "Valoare contract",
  contact_name: "Persoană de contact",
  contact_position: "Funcție contact",
} as const;
export type ImportField = keyof typeof IMPORT_FIELDS;
export type RawRow = Partial<Record<ImportField, string>>;

const ALIASES: Partial<Record<ImportField, string[]>> = {
  company_name: ["companie", "firma", "nume firma", "denumire", "denumire firma", "nume", "company", "company name", "name", "business name"],
  legal_name: ["denumire juridica", "legal name"],
  industry: ["domeniu", "industrie", "categorie", "industry", "category", "nisa"],
  city: ["localitate", "city", "oras/localitate"],
  county: ["county", "judetul"],
  address: ["adresa completa", "address", "street"],
  website: ["site", "web", "pagina web", "url", "site web", "adresa web"],
  phone: ["tel", "telefon mobil", "mobil", "phone", "numar telefon", "nr telefon", "phone number"],
  email: ["e-mail", "mail", "adresa email", "email address"],
  source: ["sursa lead", "source"],
  source_url: ["url sursa", "source url"],
  notes: ["note", "notite", "comentarii", "notes", "mentiuni"],
  estimated_value: ["valoare", "buget", "value", "valoare estimata (ron)"],
  assigned_to: ["responsabil email", "owner"],
  contact_name: ["contact", "nume contact", "contact name", "administrator"],
  contact_position: ["functie", "pozitie"],
  next_follow_up_at: ["follow-up", "follow up", "revenire", "urmatorul contact"],
};

/** Decodează fișierul: UTF-8, UTF-16 sau Windows-1250 (Excel românesc vechi). */
export function decodeCsv(bytes: ArrayBuffer): { text: string; encoding: string } {
  const b = new Uint8Array(bytes);
  const encoding = b[0] === 0xff && b[1] === 0xfe ? "utf-16le" : b[0] === 0xfe && b[1] === 0xff ? "utf-16be" : "utf-8";
  try {
    return { text: new TextDecoder(encoding, { fatal: true }).decode(bytes), encoding };
  } catch {
    return { text: new TextDecoder("windows-1250").decode(bytes), encoding: "windows-1250" };
  }
}

const key = (s: string) => fold(s).replace(/[_\s]+/g, " ").replace(/[*:]/g, "").trim();
export function autoMap(headers: string[]): Record<ImportField, string> {
  const taken = new Set<string>();
  const result = {} as Record<ImportField, string>;
  const fields = Object.keys(IMPORT_FIELDS) as ImportField[];
  const pick = (f: ImportField, names: string[]) => {
    const hit = headers.find((h) => !taken.has(h) && names.includes(key(h)));
    if (hit !== undefined && !result[f]) { result[f] = hit; taken.add(hit); }
  };
  // întâi potrivirile exacte, ca un alias general („nume”) să nu ocupe coloana altui câmp
  for (const f of fields) pick(f, [key(IMPORT_FIELDS[f]), f.replace(/_/g, " ")]);
  for (const f of fields) pick(f, ALIASES[f] ?? []);
  for (const f of fields) result[f] ??= "";
  return result;
}

/** Curăță celula: spații, sedilă în loc de virgulă la ș/ț, apostroful pus de export împotriva formulelor. */
const clean = (v: string | undefined) =>
  (v ?? "").replace(/\u00a0/g, " ").trim().replace(/^'(?=[=+\-@])/, "").replace(/ş/g, "ș").replace(/Ş/g, "Ș").replace(/ţ/g, "ț").replace(/Ţ/g, "Ț");

const codeOf = (map: Record<string, string>, v: string) => {
  const k = key(v);
  return Object.entries(map).find(([c, l]) => c === v || key(l) === k)?.[0];
};
const EXTRA_INDUSTRY: Record<string, string> = {
  stomatologie: "dental", "cabinet stomatologic": "dental", "clinica stomatologica": "dental", dentist: "dental", "salon de infrumusetare": "beauty", coafor: "beauty",
  "service auto": "auto_service", constructii: "construction", restaurant: "restaurant", hotel: "hotel", pensiune: "hotel", instalatii: "installations",
  imobiliare: "real_estate", "agentie imobiliara": "real_estate", avocat: "law", avocatura: "law", "cabinet medical": "medical", contabilitate: "accounting",
};
const YES = ["da", "yes", "true", "1", "x"];

export function parseDay(v: string): string | null {
  const ro = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})/.exec(v);
  const [y, m, d] = ro ? [ro[3]!, ro[2]!, ro[1]!] : (/^(\d{4})-(\d{2})-(\d{2})/.exec(v)?.slice(1) ?? []);
  if (!y || !m || !d) return null;
  const iso = `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  const t = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(t.getTime()) && t.toISOString().startsWith(iso) ? iso : null;
}

export type ImportDefaults = { source: string; assigned_to: string; no_website: boolean };
export type Mapped = { input: NewLeadInput; lost_reason: string | null; won_value: string; problems: string[] };

/** Transformă un rând din fișier în valorile formularului. Ce nu poate fi interpretat este raportat, nu ghicit. */
export function mapRow(raw: RawRow, defaults: ImportDefaults, members: { id: string; name: string; email: string; active: boolean }[]): Mapped {
  const problems: string[] = [];
  const v = Object.fromEntries((Object.keys(IMPORT_FIELDS) as ImportField[]).map((f) => [f, clean(raw[f])])) as Record<ImportField, string>;
  const input = emptyLead(defaults.assigned_to);
  const code = <T extends string>(f: ImportField, map: Record<string, string>, fallback: T): T => {
    if (!v[f]) return fallback;
    const c = codeOf(map, v[f]);
    if (!c) problems.push(`${IMPORT_FIELDS[f]}: „${v[f]}” nu este o valoare cunoscută`);
    return (c as T) ?? fallback;
  };
  const day = (f: ImportField) => {
    if (!v[f]) return "";
    const d = parseDay(v[f]);
    if (!d) problems.push(`${IMPORT_FIELDS[f]}: „${v[f]}” nu este o dată (ZZ.LL.AAAA)`);
    return d ?? "";
  };

  for (const f of ["company_name", "legal_name", "city", "address", "website", "website_issues_other", "phone", "email", "facebook", "instagram", "linkedin",
    "google_maps_url", "source_url", "digital_need", "notes", "estimated_value", "score_manual", "next_step", "contact_name", "contact_position"] as const) input[f] = v[f];
  input.county = (v.county && C.COUNTIES.find((c) => key(c) === key(v.county).replace(/^(jud\.?|judetul) /, "") || (c === "București" && /^(municipiul )?bucuresti|^bucharest/.test(key(v.county))))) || v.county;
  input.industry = codeOf(C.INDUSTRY, v.industry) ?? EXTRA_INDUSTRY[key(v.industry)] ?? v.industry;
  input.source = v.source ? (codeOf(C.SOURCE, v.source) ?? v.source) : defaults.source;
  input.status = code("status", C.STATUS, "new") as NewLeadInput["status"];
  input.priority = code("priority", C.PRIORITY, "medium") as NewLeadInput["priority"];
  input.website_status = code("website_status", C.WEBSITE_STATUS, !v.website && defaults.no_website ? "none" : "unknown") as NewLeadInput["website_status"];
  input.website_issues = v.website_issues.split(/[,;|]/).map((s) => s.trim()).filter(Boolean).flatMap((s) => {
    const c = codeOf(C.WEBSITE_ISSUES, s);
    if (!c) problems.push(`Probleme website: „${s}” nu este o valoare cunoscută`);
    return c ? [c as keyof typeof C.WEBSITE_ISSUES] : [];
  });
  input.social_active = YES.includes(key(v.social_active));
  input.verified_at = day("verified_at");
  input.discovered_at = v.discovered_at ? day("discovered_at") || input.discovered_at : input.discovered_at;
  const follow = day("next_follow_up_at");
  const hour = /(\d{2}):(\d{2})/.exec(v.next_follow_up_at)?.[0] ?? "10:00";
  input.next_follow_up_at = follow && `${follow}T${hour}`;
  if (v.assigned_to) {
    const m = members.find((x) => x.active && (key(x.name) === key(v.assigned_to) || x.email === v.assigned_to.toLowerCase()));
    if (m) input.assigned_to = m.id;
    else problems.push(`Responsabil: „${v.assigned_to}” nu este în echipă`);
  }
  const lost = input.status === "lost" ? code("lost_reason", C.LOST_REASON, "other") : null;
  return { input, lost_reason: lost, won_value: v.won_value, problems };
}

/** Celulă CSV sigură: neutralizează formulele Excel și pune ghilimele unde trebuie. */
export function csvCell(value: unknown): string {
  let s = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[";\n\r,]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
/** Separator „;” și BOM, ca Excel în română să deschidă corect coloanele și diacriticele. */
export const toCsv = (rows: unknown[][]) => `\ufeff${rows.map((r) => r.map(csvCell).join(";")).join("\r\n")}\r\n`;
