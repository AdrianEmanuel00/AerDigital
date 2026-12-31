/** Codurile salvate în baza de date și etichetele lor în română. */
type Labels = Record<string, string>;

export const STATUS = {
  new: "Nou",
  to_verify: "De verificat",
  qualified: "Calificat",
  contacted: "Contactat",
  replied: "Răspuns primit",
  meeting_scheduled: "Întâlnire programată",
  proposal_sent: "Ofertă trimisă",
  negotiation: "Negociere",
  won: "Câștigat",
  lost: "Pierdut",
} as const;
export type Status = keyof typeof STATUS;
export const STATUSES = Object.keys(STATUS) as Status[];

export const PRIORITY = { high: "Ridicată", medium: "Medie", low: "Scăzută" } as const;
export type Priority = keyof typeof PRIORITY;

export const LOST_REASON = {
  price: "Preț prea mare",
  no_budget: "Nu are buget",
  not_interested: "Nu este interesat",
  has_supplier: "Are deja furnizor",
  no_answer: "Nu răspunde",
  other_agency: "A ales altă agenție",
  no_need: "Nu are nevoie momentan",
  other: "Alt motiv",
} as const;

export const WEBSITE_STATUS = {
  unknown: "Neverificat",
  none: "Nu are website",
  working: "Website funcțional",
  outdated: "Website învechit",
} as const;

export const WEBSITE_ISSUES = {
  not_mobile: "Probleme pe mobil",
  unprofessional: "Design neprofesionist",
  no_contact_form: "Fără formular de contact",
  no_booking: "Fără programări online",
  other: "Alte probleme",
} as const;

export const SOURCE = {
  manual: "Adăugare manuală",
  google_search: "Căutare Google",
  google_maps: "Google Maps",
  finder: "Căutare automată",
  social: "Rețele sociale",
  referral: "Recomandare",
  inbound: "Cerere de pe site",
  event: "Eveniment",
  directory: "Director de firme",
  csv: "Import CSV",
  other: "Altă sursă",
} as const;

export const INDUSTRY = {
  dental: "Clinici stomatologice",
  medical: "Cabinete medicale",
  beauty: "Saloane de înfrumusețare",
  auto_service: "Service-uri auto",
  construction: "Firme de construcții",
  restaurant: "Restaurante",
  hotel: "Hoteluri și pensiuni",
  installations: "Firme de instalații",
  real_estate: "Agenții imobiliare",
  law: "Cabinete de avocatură",
  accounting: "Contabilitate și consultanță",
  fitness: "Fitness și sport",
  education: "Educație și cursuri",
  events: "Evenimente și fotografie",
  retail: "Magazine",
  transport: "Transport și logistică",
  veterinary: "Cabinete veterinare",
  furniture: "Mobilă și amenajări",
  cleaning: "Curățenie",
  agriculture: "Agricultură",
  other: "Alte afaceri locale",
} as const;

export const ACTIVITY_TYPE = {
  call: "Apel telefonic",
  email: "Email",
  whatsapp: "WhatsApp",
  social: "Mesaj social media",
  meeting: "Întâlnire",
  proposal: "Ofertă trimisă",
  follow_up: "Follow-up",
  note: "Notă internă",
  other: "Altă activitate",
} as const;

export const OUTCOME = {
  no_answer: "Nu a răspuns",
  wrong_number: "Număr greșit",
  reception: "Am vorbit cu recepția",
  decision_maker: "Am vorbit cu decidentul",
  interested: "Interesat",
  not_interested: "Nu este interesat",
  call_back: "A cerut să revenim",
  requested_offer: "A solicitat ofertă",
  meeting_scheduled: "Întâlnire programată",
} as const;
export type Outcome = keyof typeof OUTCOME;

export const INTEREST = {
  very_interested: "Foarte interesat",
  interested: "Interesat",
  neutral: "Neutru",
  uninterested: "Dezinteresat",
} as const;

export const BUDGET = {
  unknown: "Necunoscut",
  lt_1000: "Sub 1.000 RON",
  "1000_2000": "1.000–2.000 RON",
  "2000_5000": "2.000–5.000 RON",
  "5000_10000": "5.000–10.000 RON",
  gt_10000: "Peste 10.000 RON",
} as const;

export const OBJECTION = {
  no_budget: "Nu are buget",
  no_need: "Nu are nevoie",
  price: "Preț prea mare",
  has_website: "Are deja website",
  has_agency: "Are deja o agenție",
  bad_timing: "Nu este momentul potrivit",
  not_decider: "Nu este persoana care decide",
  other: "Alt motiv",
} as const;

export const FEATURE = {
  presentation: "Website de prezentare",
  shop: "Magazin online",
  booking: "Programări online",
  contact_form: "Formular de contact",
  landing: "Landing page",
  seo: "SEO",
  maintenance: "Administrare website",
  other: "Alte funcționalități",
} as const;

export const TASK_KIND = {
  call: "Sună clientul",
  send_proposal: "Trimite ofertă",
  call_back: "Revino cu un telefon",
  send_email: "Trimite email",
  demo: "Pregătește demo",
  meeting: "Întâlnire",
  other: "Alt task",
} as const;
export type TaskKind = keyof typeof TASK_KIND;

export const TASK_STATUS = { todo: "De făcut", in_progress: "În lucru", done: "Finalizat" } as const;

export const CONTACT_METHOD = { phone: "Telefon", email: "Email", whatsapp: "WhatsApp", social: "Social media" } as const;


export const DUPLICATE_REASON: Labels = {
  name: "același nume",
  similar_name: "nume asemănător",
  website: "același website",
  phone: "același telefon",
  email: "același email",
};

export const SCORE_RULE: Labels = {
  no_website: "Nu are website",
  website_problems: "Website-ul are probleme evidente",
  social_only: "Activ pe rețele sociale, fără website propriu",
  priority_industry: "Face parte dintr-o nișă prioritară",
  public_contact: "Date de contact publice, cu sursă sau verificate",
  digital_need: "Nevoie digitală concretă identificată",
  verified: "Informații verificate",
  // din căutarea automată: nevoie
  finder_none: "Nu am găsit niciun site",
  finder_rivals: "Concurenții au deja site",
  finder_crowded: "Concurență mare",
  finder_online: "Clienții caută online astfel de servicii",
  foreign: "Adresa duce la alt site",
  finder_social: "Folosește doar rețele sociale",
  finder_platform: "Apare doar pe o platformă, fără site propriu",
  finder_down: "Site-ul nu se deschide sau afișează o eroare",
  finder_parked: "Site neterminat sau domeniu inactiv",
  not_mobile: "Site neadaptat pentru telefon",
  bad_cert: "Browserul blochează site-ul (certificat expirat sau greșit)",
  no_https: "Site fără conexiune sigură",
  outdated: "Site neactualizat de cel puțin 3 ani",
  old_tech: "Tehnologie veche",
  free_builder: "Site pe adresă gratuită",
  no_contact: "Fără cale rapidă de contact",
  no_booking: "Fără programări sau rezervări online",
  slow: "Se încarcă greu",
  no_seo: "Fără descriere pentru Google",
  // potrivire
  fit_value: "Cât valorează un client din acest domeniu",
  fit_priority: "Nișă prioritară pentru voi",
  fit_mobile: "Telefon mobil, șanse mari să răspundă patronul",
  fit_phone: "Telefon fix",
  fit_email: "Are email",
  fit_sure: "Date sigure, firmă activă",
};

export const TIER = { hot: "HOT", warm: "WARM", low: "LOW" } as const;
export type Tier = keyof typeof TIER;
export const tierOf = (score: number): Tier => (score >= 70 ? "hot" : score >= 40 ? "warm" : "low");

export const COUNTIES = [
  "Alba", "Arad", "Argeș", "Bacău", "Bihor", "Bistrița-Năsăud", "Botoșani", "Brașov", "Brăila", "București",
  "Buzău", "Călărași", "Caraș-Severin", "Cluj", "Constanța", "Covasna", "Dâmbovița", "Dolj", "Galați", "Giurgiu",
  "Gorj", "Harghita", "Hunedoara", "Ialomița", "Iași", "Ilfov", "Maramureș", "Mehedinți", "Mureș", "Neamț", "Olt",
  "Prahova", "Sălaj", "Satu Mare", "Sibiu", "Suceava", "Teleorman", "Timiș", "Tulcea", "Vâlcea", "Vaslui", "Vrancea",
];

/** Eticheta unui cod; valorile libere (ex. domenii din import) se afișează ca atare. */
export const label = (map: Labels, code: string | null | undefined) => (code ? (map[code] ?? code) : "—");
export const keys = <T extends Labels>(map: T) => Object.keys(map) as [keyof T & string, ...(keyof T & string)[]];
