import { INDUSTRY, SCORE_RULE } from "@/lib/constants";
import { fold } from "@/lib/format";
import type { Audit, Issue } from "./audit";

/**
 * Scorul de lead: nevoie (0-70) + potrivire (0-30).
 * Nevoia pornește de la ce am verificat la site-ul firmei și crește cu cât contează un site în domeniul ei și cu cât concurenții din zonă au deja unul.
 * Potrivirea arată cât de bun client ar fi și cât de ușor o putem contacta.
 */
export type Reason = { key: string; points: number; note?: string };
export type Scored = { need: number; fit: number; reasons: Reason[]; pitch: string };
/** Firme din același domeniu, în oraș sau, dacă sunt prea puține, în județ. */
export type Rivals = { total: number; withSite: number; place: string };
export type Company = { name: string; industry: string; category: string | null; phone: string; email: string | null; facebook: string | null; instagram: string | null; confidence: number };

const ISSUE_POINTS: Record<Issue, number> = {
  bad_cert: 40, not_mobile: 25, foreign: 15, no_https: 15, outdated: 12, old_tech: 12, free_builder: 12, no_contact: 10, no_booking: 9, slow: 8, no_seo: 7,
};
/** Valoarea obișnuită a unui client din domeniu, pe o scară de la 0 la 12. */
const VALUE: Partial<Record<string, number>> = {
  dental: 12, medical: 11, hotel: 11, law: 10, construction: 10, real_estate: 9, installations: 9, furniture: 9, accounting: 8, veterinary: 8,
  auto_service: 7, restaurant: 7, education: 7, events: 7, beauty: 6, fitness: 6, transport: 6, cleaning: 6, agriculture: 5, retail: 5,
};
/** Cât de mult caută și compară clienții online înainte să aleagă, de la 0 la 15. Categoria exactă contează mai mult decât domeniul. */
const ONLINE: Partial<Record<string, number>> = {
  dental: 15, hotel: 15, medical: 14, law: 13, construction: 13, real_estate: 13, events: 13, installations: 12, furniture: 12, education: 11, accounting: 11, veterinary: 9,
  beauty: 9, restaurant: 9, cleaning: 9, auto_service: 8, transport: 8, fitness: 8, retail: 6, agriculture: 4,
};
const ONLINE_CATEGORY: Partial<Record<string, number>> = {
  car_wash: 2, laundromat: 3, bar: 4, pub: 4, fast_food_restaurant: 4, bakery: 3, coffee_shop: 4, cafe: 5, dessert_shop: 4, candy_store: 4, ice_cream_shop: 3, food_truck_stand: 2, butcher_shop: 2,
  tire_dealer_and_repair: 5, auto_parts_store: 5, barber: 7, hair_salon: 7, spa: 13, clothing_store: 5, funeral_service: 9, winery: 11, auto_dealer: 11, driving_school: 13, plastic_surgeon: 15, service_apartment: 13,
};
const SELF_SERVICE = /\bself\b|automat|\bbalta\b/;
const online = (c: Pick<Company, "industry" | "category" | "name">) => (SELF_SERVICE.test(fold(c.name)) ? 1 : ONLINE_CATEGORY[c.category ?? ""] ?? ONLINE[c.industry] ?? 6);
const BOOKING = new Set(["dental", "medical", "beauty", "hotel", "restaurant", "auto_service", "veterinary", "fitness"]);
export const wantsBooking = (c: Pick<Company, "industry" | "category" | "name">) => BOOKING.has(c.industry) && online(c) >= 6;

export function scoreProspect(c: Company, audit: Audit | null, priority: string[], rivals: Rivals | null = null): Scored {
  const need: Reason[] = [];
  const add = (key: string, points: number, note?: string) => { if (points > 0) need.push({ key, points, ...(note ? { note } : {}) }); };
  /** Contextul: importanța unui site în domeniu și presiunea concurenței. La un site cu probleme mici contează proporțional. */
  const context = (weight: number) => {
    if (rivals && rivals.total >= 5) {
      const share = rivals.withSite / rivals.total;
      add("finder_rivals", Math.round(15 * share * weight), `${Math.round(share * 100)}% din firmele similare din ${rivals.place}`);
      add("finder_crowded", Math.round([8, 20, 50, 100, 250].filter((n) => rivals.total >= n).length * weight), `${rivals.total} de firme similare`);
    }
    add("finder_online", Math.round(online(c) * weight));
  };
  if (audit) {
    if (audit.state === "none" || audit.state === "platform") {
      add(audit.state === "none" ? "finder_none" : "finder_platform", audit.state === "none" ? 28 : 24);
      if (c.facebook || c.instagram) add("finder_social", 3);
      if (audit.state === "none" && wantsBooking(c)) add("no_booking", 4);
      context(1);
    } else if (audit.state === "down" || audit.state === "parked") {
      add(audit.state === "down" ? "finder_down" : "finder_parked", audit.state === "down" ? 35 : 32);
      context(1);
    } else {
      let left = 50;
      for (const i of [...audit.issues].sort((a, b) => ISSUE_POINTS[b] - ISSUE_POINTS[a])) {
        const points = Math.min(left, ISSUE_POINTS[i]);
        add(i, points);
        left -= points;
      }
      if (left < 50) context(((50 - left) / 50) * (19 / 35));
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
export const reasonText = (r: Reason) => `${SCORE_RULE[r.key] ?? r.key}${r.note ? `: ${r.note}` : ""}`;
/** Motivele care pot fi spuse la telefon, pentru listă și pentru câmpul „Nevoie digitală”. Restul se văd în explicația scorului. */
export const mainReasons = (reasons: Reason[]) => reasons.filter((r) => !isFit(r.key) && !["finder_online", "finder_crowded"].includes(r.key));
export const needText = (reasons: Reason[]) => mainReasons(reasons).map(reasonText).join(" · ");

const GAIN: Partial<Record<string, string>> = {
  dental: "pacienții ar putea vedea serviciile și cere o programare direct de pe telefon", medical: "pacienții ar putea vedea serviciile și cere o programare direct de pe telefon",
  hotel: "turiștii ar putea rezerva direct la dumneavoastră, fără comision", restaurant: "clienții ar găsi imediat meniul și ar putea rezerva o masă",
  beauty: "clientele ar putea vedea lucrările și face o programare și seara, când nu răspundeți la telefon", auto_service: "șoferii ar putea vedea serviciile și cere o programare",
  construction: "clienții ar putea vedea lucrările făcute și cere o ofertă", installations: "cine are o urgență v-ar găsi și suna imediat", furniture: "clienții ar putea vedea lucrările și cere o ofertă",
  law: "clienții ar vedea domeniile în care lucrați și v-ar putea scrie direct", real_estate: "ofertele ar fi pe site-ul dumneavoastră, nu doar pe portaluri",
};
const PROBLEM: Partial<Record<Issue, string>> = {
  not_mobile: "nu este adaptat pentru telefon", bad_cert: "este blocat de browser, cu un avertisment de securitate", no_https: "apare în browser ca nesigur", outdated: "nu pare actualizat de câțiva ani",
  old_tech: "este făcut cu o tehnologie veche", free_builder: "este pe o adresă gratuită, nu pe domeniul dumneavoastră", no_contact: "nu are o cale rapidă de contact",
  foreign: "duce la site-ul altei firme", no_booking: "nu permite programări online", slow: "se încarcă greu", no_seo: "nu are descrierea pe care o arată Google",
};
function pitchFor(c: { industry: string; facebook: string | null }, a: Audit): string {
  const gain = GAIN[c.industry] ?? "clienții v-ar găsi și contacta mai ușor";
  const intro = "Bună ziua, sunt de la AerDigital, facem site-uri pentru firme locale.";
  const found = a.state === "none" ? (c.facebook ? "V-am găsit pagina de Facebook, dar nu am găsit și un site al firmei." : "Nu am găsit un site al firmei.")
    : a.state === "platform" ? "Am văzut că apăreți pe o platformă, dar nu am găsit un site propriu."
    : a.state === "down" ? "Am încercat să intru pe site-ul dumneavoastră și nu funcționează. Știați?"
    : a.state === "parked" ? "Am intrat pe site-ul dumneavoastră și pagina nu este gata sau domeniul nu este activ. Știați?"
    : a.issues.length ? `M-am uitat pe site-ul dumneavoastră și am observat că ${[...a.issues].sort((x, y) => ISSUE_POINTS[y] - ISSUE_POINTS[x]).slice(0, 2).map((i) => PROBLEM[i]).join(" și ")}.`
    : "";
  if (!found) return "Site-ul arată bine la verificarea automată. Uită-te pe el înainte să suni.";
  return `${intro} ${found} Cu un site potrivit, ${gain}. Pot să vă arăt un exemplu făcut pentru ${(INDUSTRY[c.industry as keyof typeof INDUSTRY] ?? "firme ca a dumneavoastră").toLowerCase()}?`;
}
