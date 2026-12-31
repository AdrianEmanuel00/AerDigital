import { INDUSTRY, SCORE_RULE } from "@/lib/constants";
import type { Audit, Issue } from "./audit";

/**
 * Scorul de lead: nevoie (0-70) + potrivire (0-30).
 * Nevoia vine din ce am verificat la site-ul firmei. Potrivirea arată cât de bun client ar fi și cât de ușor o putem contacta.
 */
export type Reason = { key: string; points: number };
export type Scored = { need: number; fit: number; reasons: Reason[]; pitch: string };

const ISSUE_POINTS: Record<Issue, number> = {
  not_mobile: 25, bad_cert: 22, no_https: 15, outdated: 12, old_tech: 12, free_builder: 12, no_contact: 10, no_booking: 9, slow: 8, no_seo: 7,
};
/** Valoarea obișnuită a unui client din domeniu și cât îl ajută un site, pe o scară de la 0 la 12. */
const VALUE: Partial<Record<string, number>> = {
  dental: 12, medical: 11, hotel: 11, law: 10, construction: 10, real_estate: 9, installations: 9, furniture: 9, accounting: 8, veterinary: 8,
  auto_service: 7, restaurant: 7, education: 7, events: 7, beauty: 6, fitness: 6, transport: 6, cleaning: 6, agriculture: 5, retail: 5,
};
const BOOKING = new Set(["dental", "medical", "beauty", "hotel", "restaurant", "auto_service", "veterinary", "fitness"]);
export const wantsBooking = (industry: string) => BOOKING.has(industry);

export function scoreProspect(c: { industry: string; phone: string; email: string | null; facebook: string | null; instagram: string | null; confidence: number }, audit: Audit | null, priority: string[]): Scored {
  const need: Reason[] = [];
  const add = (key: string, points: number) => need.push({ key, points });
  if (audit) {
    const social = Boolean(c.facebook || c.instagram);
    if (audit.state === "none") {
      add("finder_none", 50);
      if (social) add("finder_social", 10);
      if (wantsBooking(c.industry)) add("no_booking", 10);
    } else if (audit.state === "platform") {
      add("finder_platform", 45);
      if (social) add("finder_social", 10);
    } else if (audit.state === "down") add("finder_down", 62);
    else if (audit.state === "parked") add("finder_parked", 58);
    else {
      let left = 60;
      for (const i of [...audit.issues].sort((a, b) => ISSUE_POINTS[b] - ISSUE_POINTS[a])) {
        const points = Math.min(left, ISSUE_POINTS[i]);
        if (points > 0) add(i, points);
        left -= points;
      }
    }
  }
  const fit: Reason[] = [{ key: "fit_value", points: VALUE[c.industry] ?? 4 }];
  if (priority.includes(c.industry)) fit.push({ key: "fit_priority", points: 5 });
  fit.push(/^0?7|^\+?407/.test(c.phone) ? { key: "fit_mobile", points: 5 } : { key: "fit_phone", points: 3 });
  if (c.email) fit.push({ key: "fit_email", points: 2 });
  if (c.confidence >= 0.6) fit.push({ key: "fit_sure", points: c.confidence >= 0.85 ? 6 : 3 });
  const sum = (list: Reason[]) => list.reduce((s, r) => s + r.points, 0);
  return { need: Math.min(70, sum(need)), fit: Math.min(30, sum(fit)), reasons: [...need, ...fit], pitch: audit ? pitchFor(c, audit) : "" };
}
export const isFit = (key: string) => key.startsWith("fit_");
/** Motivele de nevoie, pe scurt, pentru listă și pentru câmpul „Nevoie digitală”. */
export const needText = (reasons: Reason[]) => reasons.filter((r) => !isFit(r.key)).map((r) => SCORE_RULE[r.key] ?? r.key).join(", ");

const GAIN: Partial<Record<string, string>> = {
  dental: "pacienții ar putea vedea serviciile și cere o programare direct de pe telefon", medical: "pacienții ar putea vedea serviciile și cere o programare direct de pe telefon",
  hotel: "turiștii ar putea rezerva direct la dumneavoastră, fără comision", restaurant: "clienții ar găsi imediat meniul și ar putea rezerva o masă",
  beauty: "clientele ar putea vedea lucrările și face o programare și seara, când nu răspundeți la telefon", auto_service: "șoferii ar putea vedea serviciile și cere o programare",
  construction: "clienții ar putea vedea lucrările făcute și cere o ofertă", installations: "cine are o urgență v-ar găsi și suna imediat", furniture: "clienții ar putea vedea lucrările și cere o ofertă",
  law: "clienții ar vedea domeniile în care lucrați și v-ar putea scrie direct", real_estate: "ofertele ar fi pe site-ul dumneavoastră, nu doar pe portaluri",
};
const PROBLEM: Partial<Record<Issue, string>> = {
  not_mobile: "nu este adaptat pentru telefon", bad_cert: "afișează un avertisment de securitate în browser", no_https: "apare în browser ca nesigur", outdated: "nu pare actualizat de câțiva ani",
  old_tech: "este făcut cu o tehnologie veche", free_builder: "este pe o adresă gratuită, nu pe domeniul dumneavoastră", no_contact: "nu are o cale rapidă de contact",
  no_booking: "nu permite programări online", slow: "se încarcă greu", no_seo: "nu are descrierea pe care o arată Google",
};
function pitchFor(c: { industry: string; facebook: string | null }, a: Audit): string {
  const gain = GAIN[c.industry] ?? "clienții v-ar găsi și contacta mai ușor";
  const intro = "Bună ziua, sunt de la AerDigital, facem site-uri pentru firme locale.";
  const found = a.state === "none" ? (c.facebook ? "V-am găsit pagina de Facebook, dar nu am găsit și un site al firmei." : "Nu am găsit un site al firmei.")
    : a.state === "platform" ? "Am văzut că apăreți pe o platformă, dar nu am găsit un site propriu."
    : a.state === "down" ? "Am încercat să intru pe site-ul dumneavoastră și nu se deschide. Știați?"
    : a.state === "parked" ? "Am intrat pe site-ul dumneavoastră și pagina nu este gata sau domeniul nu este activ. Știați?"
    : a.issues.length ? `M-am uitat pe site-ul dumneavoastră și am observat că ${[...a.issues].sort((x, y) => ISSUE_POINTS[y] - ISSUE_POINTS[x]).slice(0, 2).map((i) => PROBLEM[i]).join(" și ")}.`
    : "";
  if (!found) return "Site-ul arată bine la verificarea automată. Uită-te pe el înainte să suni.";
  return `${intro} ${found} Cu un site potrivit, ${gain}. Pot să vă arăt un exemplu făcut pentru ${(INDUSTRY[c.industry as keyof typeof INDUSTRY] ?? "firme ca a dumneavoastră").toLowerCase()}?`;
}
