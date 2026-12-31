import type { INDUSTRY } from "@/lib/constants";
import { fold } from "@/lib/format";
import chains from "./chains.json";
import type { Place } from "./places";

type Industry = keyof typeof INDUSTRY;

// Categoriile Overture, de la general la particular; contează cea mai specifică potrivire.
const CATEGORY: Record<string, Industry> = {
  dental_clinic: "dental", dentistry: "dental",
  outpatient_care_facility: "medical", doctors_office: "medical", psychiatry_or_psychology_service: "medical", behavioral_or_mental_health_clinic: "medical",
  physical_medicine_and_rehabilitation: "medical", vision_or_eye_care_clinic: "medical", specialized_health_care: "medical", complementary_and_alternative_medicine: "medical",
  medical_service: "medical", surgery: "medical", primary_care_or_general_clinic: "medical", health_care: "medical", senior_living_facility: "medical",
  personal_or_beauty_service: "beauty", wellness_service: "beauty", hair_removal: "beauty", skin_care_and_makeup: "beauty", body_modification: "beauty",
  automotive_service: "auto_service", vehicle_service: "auto_service", vehicle_dealer: "auto_service", vehicle_parts_store: "auto_service", motorcycle_service: "auto_service",
  building_or_construction_service: "construction", builder: "construction", contractor: "construction", roofing: "construction", windows_installation: "construction",
  architectural_designer: "construction", engineering_service: "construction", carpenter: "construction", building_supply_store: "construction",
  restaurant: "restaurant", casual_eatery: "restaurant", food_and_drink: "restaurant", caterer: "restaurant",
  lodging: "hotel", hotel: "hotel", private_lodging: "hotel",
  hvac_service: "installations", electrician: "installations", plumbing: "installations", solar_installation: "installations", home_security: "installations", appliance_repair_service: "installations",
  real_estate_service: "real_estate",
  legal_service: "law", attorney_or_law_firm: "law", notary_public: "law",
  accountant: "accounting", financial_service: "accounting", tax_service: "accounting", business_management_service: "accounting",
  sport_or_fitness_facility: "fitness", fitness_studio: "fitness", gym: "fitness", sport_or_recreation_club: "fitness",
  specialty_school: "education", preschool: "education", private_school: "education", child_care_and_day_care: "education", tutoring_service: "education", educational_service: "education",
  event_or_party_service: "events", photography_service: "events", event_photography_service: "events",
  shopping: "retail", specialty_store: "retail",
  travel_service: "transport", b2b_transportation_and_storage_service: "transport", taxi_or_ride_share_service: "transport", vehicle_rental_service: "transport", towing_service: "transport", moving_service: "transport",
  veterinary_care: "veterinary", veterinarian: "veterinary", pet_care_service: "veterinary", animal_or_pet_service: "veterinary",
  furniture_store: "furniture", interior_design: "furniture", home_improvement_store: "furniture",
  home_cleaning: "cleaning", cleaning_service: "cleaning", carpet_cleaning: "cleaning", laundry_service: "cleaning", janitorial_service: "cleaning",
  agricultural_service: "agriculture", farm: "agriculture", winery: "agriculture", b2b_agriculture_service: "agriculture",
  home_service: "other", professional_service: "other", b2b_service: "other", printing_service: "other", family_service: "other", technical_service: "other",
};
// Instituții, lanțuri mari și firme din aceeași branșă cu noi.
const SKIP = new Set(["hospital", "bank_or_credit_union", "insurance_agency", "atm", "gas_station", "fueling_station", "gaming_venue", "casino", "pharmacy_and_drug_store", "grocery_store",
  "convenience_store", "warehouse_club_store", "department_store", "discount_store", "shopping_mall", "tobacco_shop", "mobile_phone_store", "elementary_school", "middle_school", "high_school", "public_school",
  "college_university", "library", "post_office", "web_designer", "marketing_agency", "advertising_agency", "internet_marketing_service", "b2b_advertising_and_marketing_service", "software_development",
  "information_technology_company", "non_governmental_association", "campground", "ev_charging_station", "political_organization", "animal_shelter", "ski_resort", "food_delivery_service", "lottery_vendor", "park", "sport_league"]);

const SOCIAL = /(^|\.)(facebook|instagram|tiktok|youtube|linkedin|twitter|x|threads|pinterest)\.com$|^(fb\.(com|me)|wa\.me|api\.whatsapp\.com|m\.me|t\.me)$/;
const PLATFORMS = new Set(`booking airbnb abnb tripadvisor agoda expedia priceline google business goo page beacons linktr taplink bio wixsite wix weebly blogspot wordpress webnode jimdosite jimdofree
  ecwid calendly setmore treatwell fresha heygoldie bookr novabooker mero stailer programarisalon notino olx publi24 autovit storia imobiliare glovoapp bolt wolt foodpanda tazz foodbooking yumpu tourismguide
  turistinfo travelminit directbooking romaniatonight cazarepensiunicostinesti elsetrip pensiuni la-pensiuni infopensiuni welcometoromania caciulata-cazare olanesti-romania cazarebailefiga eforieonline
  meniudigital smart-menu menubox carta carta-menu ialoc restaurante-ok ontopo romedic webclinic docbook sfatulmedicului doctolib la-psiholog cautavocat paginiaurii listafirme bizoo topserviceauto
  fotografi-cameramani iabilet livetickets eventbook ticketstore zilesinopti etsy breslo trendyol behance soundcloud spotify jotform tally forms yahoo wikipedia kuula bit tinyurl shorturl waze`.split(/\s+/));
// cautalafix, firme-prahova, catalogfirme: listări de firme, nu site-uri proprii
const DIRECTORY = /^cauta|firme(le|lor)?(-|$)|^firme|^catalog-?(firme|online)|director-?(firme|web)|anunturi/;
const PLATFORM_HOST = /^(g\.co|g\.page|share\.google|goo\.gl|forms\.gle|sites\.google\.com)$/;
const isPlatform = (h: string) => PLATFORM_HOST.test(h) || h.split(".").slice(0, -1).some((part) => PLATFORMS.has(part) || DIRECTORY.test(part));
const FREE_MAIL = /^(gmail|yahoo|ymail|hotmail|outlook|live|icloud|me|msn|aol|proton|protonmail|mail|gmx|rdslink|rdsmail|rds|clicknet|upcmail|romtelecom|email|zoho|yandex)\./;

// Lanțuri care apar în catalog ca puncte de lucru, uneori fără site. Restul se recunosc după site, în chains.json.
const CHAIN = /\b(kfc|mcdonald'?s|burger king|pizza hut|domino'?s|taco bell|subway|starbucks|5 to go|ted'?s coffee|tucano|sinsay|deichmann|pepco|kik|humana|takko|new yorker|h&m|c&a|ccc|adidas|cropp|mohito|bershka|stradivarius|pull&bear|calzedonia|intimissimi|tezyo|hervis|intersport|decathlon|sephora|teilor|dedeman|leroy merlin|hornbach|brico depot|jysk|mobexpert|ikea|altex|flanco|emag|lidl|kaufland|mega image|carrefour|(my)?auchan|la ?doi ?pasi|selgros|dm drogerie|agroland|minifarm|animax|omv|petrom|rompetrol|castrol|lukoil|vodafone|telekom|iqos|superbet|gets ?bet|casa pariurilor|maxbet|winbet|mozzart|pariuri|loteria|sameday|fan courier|cargus|autonet|euromaster|regina maria|medlife|sanador|synevo|synlab|bioclinica|clinica sante|world class|stay fit|7card|smarty ?kids|e-charge|transilvania broker|re\/max)\b|^(zara|puma|nike|reserved|pandora|douglas|penny|orange|fortuna|profi)\b/;
const INSTITUTION = /^(directia|primaria|comuna|consiliul|inspectoratul|agentia (nationala|judeteana|pentru)|administratia|politia|judecatoria|tribunalul|parchetul|oficiul|ocolul|spitalul|biserica|parohia|manastirea|schitul|episcopia|scoala (gimnaziala|generala|primara|postliceala)|liceul|colegiul|universitatea|facultatea|institutul|biblioteca|muzeul|teatrul|casa (de cultura|de asigurari)|caminul|serviciul|partidul|fundatia|sindicatul|gradinita (nr|cu program))\b|\b(romsilva|ocolul silvic|gospodarire (urbana|comunala)|servicii publice)\b/;
const PUBLIC_HOST = /(^|\.)(gov|edu|dsvsa|just|mai|politiaromana|anofm|cnas)\.ro$/;
/** Site-uri folosite de cel puțin 8 puncte de lucru din țară, numărate în catalog. */
const isChain = (h: string) => PUBLIC_HOST.test(h) || h.split(".").some((part) => CHAIN.exec(part)?.[0] === part) || chains.some((c) => h === c || h.endsWith(`.${c}`));

// Categoria din catalog este uneori greșită, iar numele spune clar domeniul. Ordinea contează.
const NAMED: [RegExp, Industry][] = [
  [/\b(cabinet|clinica|farmacie) veterinar|\bveterinar/, "veterinary"], [/stomatolog|\bdent(al|ist|a)?\b|ortodont/, "dental"], [/\bavocat|\bnotar(ial)?\b|executor judecatoresc/, "law"],
  [/produse (de|pentru) curatenie/, "retail"], [/firma de curatenie|servicii (de )?curatenie|curatatorie|spalatorie (de )?covoare/, "cleaning"],
  [/\bitp\b|service auto|auto ?service|vulcanizare|tinichigerie|dezmembrari|piese auto|spalatori[ae] (auto|self)|detailing/, "auto_service"], [/tractari|taxi\b/, "transport"],
  [/frizeri[ae]|\bcoafor|\bbarber|infrumusetare|\bbeauty\b|manichiur|\bunghii\b|\bnails\b|\bcosmetica\b/, "beauty"],
  [/scoala de soferi|after ?school|\bgradinita\b|\bcursuri\b/, "education"], [/imobiliar/, "real_estate"], [/contabil|\bexpert contabil/, "accounting"], [/instalatii|\bcentrale termice|frigotehnic/, "installations"],
  [/termopan|acoperis|tigla|\bconstruct(ii|or)\b/, "construction"], [/\bmobila\b/, "furniture"], [/\b(restaurant|pizzeri[ae]|bistro|trattoria|taverna|cofetari[ae])\b/, "restaurant"],
  [/\b(hotel|motel|pensiunea?|vila|cabana|cazare|apartamente|chalet)\b/, "hotel"],
];

export const host = (url: string) => {
  try { return new URL(/^https?:\/\//i.test(url) ? url : `http://${url}`).hostname.toLowerCase().replace(/^www\./, ""); } catch { return ""; }
};
/** Unde se află de fapt o adresă: pe site-ul firmei, pe o platformă sau pe o rețea socială. */
export const kindOf = (url: string) => (SOCIAL.test(host(url)) ? "social" : isPlatform(host(url)) ? "platform" : "own");
/** Domeniul din adresa de email, când este al firmei și nu al unui serviciu gratuit. */
export const mailDomain = (email: string | null) => {
  const d = email?.split("@")[1]?.toLowerCase().trim() ?? "";
  return /^[a-z0-9.-]+\.[a-z]{2,}$/.test(d) && !FREE_MAIL.test(d) ? d : null;
};

export function industryOf(place: Pick<Place, "taxonomy" | "names">): Industry | null {
  const path = place.taxonomy?.hierarchy ?? [];
  if (path.some((c) => SKIP.has(c))) return null;
  const name = fold(place.names?.primary ?? "");
  const named = NAMED.find(([re]) => re.test(name));
  if (named) return named[1];
  for (const c of [...path].reverse()) if (CATEGORY[c]) return CATEGORY[c];
  return null;
}

export type Found = {
  external_id: string; name: string; industry: Industry; category: string | null; city: string | null; county: string; address: string | null; lat: number; lng: number;
  phone: string; email: string | null; website: string | null; platform_url: string | null; facebook: string | null; instagram: string | null; confidence: number;
};

const tidy = (s: string | null | undefined, max: number) => s?.replace(/\s+/g, " ").trim().slice(0, max) || null;

/** Transformă un loc din catalog într-o firmă de analizat sau îl respinge: fără telefon, închis, lanț, instituție, date nesigure. */
export function toProspect(p: Place, county: string): Found | null {
  const industry = industryOf(p);
  const name = tidy(p.names?.primary, 200);
  const phone = p.phones?.map((x) => x.replace(/[^\d+]/g, "")).find((x) => /^(\+?40|0)[237]\d{8}$/.test(x));
  if (!industry || !name || !phone || (p.confidence ?? 0) < 0.4 || /closed/.test(p.operating_status ?? "") || p.brand?.wikidata || CHAIN.test(fold(name)) || INSTITUTION.test(fold(name))) return null;
  if (p.sources?.some((s) => ["AllThePlaces", "Uberall", "PinMeTo"].includes(s.dataset))) return null; // liste de magazine ale lanțurilor
  const address = p.addresses?.[0];
  if (address?.country && address.country !== "RO") return null;
  const links = [...(p.websites ?? []), ...(p.socials ?? [])].filter((u) => host(u));
  if (links.some((u) => isChain(host(u)))) return null;
  const own = links.find((u) => !SOCIAL.test(host(u)) && !isPlatform(host(u)));
  const email = p.emails?.map((e) => e.trim().toLowerCase()).find((e) => /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(e)) ?? null;
  return {
    external_id: p.id, name, industry, category: p.taxonomy?.hierarchy?.at(-1) ?? null, county,
    city: tidy(address?.locality?.split(",")[0], 100), address: tidy(address?.freeform, 200), lat: p.bbox.ymin, lng: p.bbox.xmin,
    phone: phone.replace(/^\+?40/, "0"), email, website: own?.slice(0, 500) ?? null,
    platform_url: links.find((u) => isPlatform(host(u)))?.slice(0, 500) ?? null,
    facebook: links.find((u) => /(^|\.)(facebook\.com|fb\.com|fb\.me)$/.test(host(u)))?.slice(0, 500) ?? null,
    instagram: links.find((u) => /(^|\.)instagram\.com$/.test(host(u)))?.slice(0, 500) ?? null,
    confidence: p.confidence ?? 0,
  };
}

/** Adrese posibile pentru o firmă fără site în catalog; se acceptă numai după ce pagina confirmă firma. */
export function guessSites(name: string, email: string | null): string[] {
  const own = mailDomain(email);
  const slug = fold(name).replace(/\b(s\.?r\.?l\.?|s\.?a\.?|p\.?f\.?a\.?)\b/g, "").replace(/[^a-z0-9]/g, "");
  return [...new Set([own, slug.length >= 6 && slug.length <= 40 ? `${slug}.ro` : null].filter((x): x is string => x !== null))];
}
