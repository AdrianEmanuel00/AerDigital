import { describe, expect, it } from "vitest";
import { autoMap, csvCell, decodeCsv, mapRow, parseDay, toCsv } from "@/lib/csv";
import { date, dateTime, externalHref, fromLocalInput, money, toLocalInput, waNumber } from "@/lib/format";
import { searchPattern } from "@/lib/lead-filters";
import { auditCompany, readSite, type Audit, type Fetcher, type Page } from "@/lib/finder/audit";
import { guessSites, industryOf, toProspect } from "@/lib/finder/classify";
import { isPublic } from "@/lib/finder/fetch";
import { inCounty } from "@/lib/finder/geo";
import type { Place } from "@/lib/finder/places";
import { scoreProspect } from "@/lib/finder/score";
import { leadSchema, parseAmount } from "@/lib/schemas";
import { safeNext } from "@/lib/urls";

const defaults = { source: "csv", no_website: false };
const user = "7a0d6a4e-6a5e-4a43-9c0e-0d6b3f1c2a11";

describe("format românesc", () => {
  it("ora României, vara și iarna", () => {
    expect(fromLocalInput("2026-07-01T10:00")).toBe("2026-07-01T07:00:00.000Z");
    expect(fromLocalInput("2026-12-30T10:00")).toBe("2026-12-30T08:00:00.000Z");
    expect(toLocalInput("2026-07-01T07:00:00+00:00")).toBe("2026-07-01T10:00");
    expect(dateTime("2026-12-31T22:30:00Z")).toBe("01.01.2027 00:30");
    expect(date("2026-12-05")).toBe("05.12.2026");
  });
  it("sume", () => {
    expect(money(12500.5)).toBe("12.500,50 RON");
    expect(["1.500", "1500", "1.500,50", "1500.5", "2 000 lei", "", "abc"].map(parseAmount)).toEqual([1500, 1500, 1500.5, 1500.5, 2000, null, NaN]);
  });
  it("linkuri", () => {
    expect(externalHref("javascript:alert(1)")).toBeNull();
    expect(externalHref("exemplu.ro/a")).toBe("https://exemplu.ro/a");
    expect(waNumber("0722 111 222")).toBe("40722111222");
    expect(["/leads?x=1", "//evil.ro", "/\\evil.ro", "https://evil.ro", null].map(safeNext)).toEqual(["/leads?x=1", "/dashboard", "/dashboard", "/dashboard", "/dashboard"]);
  });
  it("căutare", () => {
    expect(["Știință", "+40 722-111", "0722 111 222", "100%_x", "https://www.site.ro", "  "].map(searchPattern)).toEqual(["%stiinta%", "%722111%", "%722111222%", "%100\\%\\_x%", "%site.ro%", null]);
  });
});

describe("CSV", () => {
  it("citește diacriticele din UTF-8 și Windows-1250", () => {
    const win = new Uint8Array([0xaa, 0x74, 0x69, 0x69, 0x6e, 0xfe, 0xe3]); // Ştiinţă
    expect(decodeCsv(win.buffer)).toEqual({ text: "Ştiinţă", encoding: "windows-1250" });
    expect(decodeCsv(new TextEncoder().encode("Știință").buffer as ArrayBuffer).encoding).toBe("utf-8");
  });
  it("recunoaște coloanele", () => {
    expect(autoMap(["Denumire firmă", "Localitate", "JUDEȚ", "Tel", "E-mail", "Site", "Altceva"])).toMatchObject({ company_name: "Denumire firmă", city: "Localitate", county: "JUDEȚ", phone: "Tel", email: "E-mail", website: "Site", notes: "" });
  });
  it("transformă un rând", () => {
    const m = mapRow({ company_name: "Dental Ştefan", industry: "stomatologie", county: "jud. brasov", status: "contactat", priority: "Ridicată", estimated_value: "2.500", verified_at: "5.12.2026", next_follow_up_at: "03.01.2027 14:30", phone: "'+40722000111" }, defaults, user);
    expect(m.problems).toEqual([]);
    expect(m.input).toMatchObject({ company_name: "Dental Ștefan", industry: "dental", county: "Brașov", status: "contacted", priority: "high", assigned_to: user, verified_at: "2026-12-05", next_follow_up_at: "2027-01-03T14:30", phone: "+40722000111", website_status: "unknown" });
    expect(leadSchema.safeParse(m.input).success).toBe(true);
  });
  it("raportează ce nu înțelege", () => {
    const m = mapRow({ company_name: "X", status: "ceva", verified_at: "31.02.2026" }, defaults, user);
    expect(m.problems).toHaveLength(2);
    expect(parseDay("31.02.2026")).toBeNull();
  });
  it("marchează lipsa website-ului numai la cerere", () => {
    expect(mapRow({ company_name: "X" }, { ...defaults, no_website: true }, user).input.website_status).toBe("none");
  });
  it("neutralizează formulele Excel", () => {
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(toCsv([["a;b", null]])).toBe('\ufeff"a;b";\r\n');
  });
});

describe("căutarea de lead-uri", () => {
  const place = (p: Partial<Place> = {}): Place => ({
    id: "x1", confidence: 0.9, operating_status: "open", names: { primary: "Dental Exemplu" }, taxonomy: { hierarchy: ["health_care", "dentistry", "dental_clinic"] },
    websites: null, socials: ["https://www.facebook.com/123"], emails: ["contact@gmail.com"], phones: ["+40 722 111 222"], brand: null,
    addresses: [{ freeform: "Str. Unu 1", locality: "Ploiești", country: "RO" }], sources: [{ dataset: "meta" }], bbox: { xmin: 26.02, ymin: 44.94 }, ...p,
  });
  it("județul din coordonate", () => {
    expect([inCounty("Prahova", 26.02, 44.94), inCounty("București", 26.1, 44.43), inCounty("Cluj", 26.02, 44.94)]).toEqual([true, true, false]);
  });
  it("păstrează firma locală și normalizează telefonul", () => {
    expect(toProspect(place(), "Prahova")).toMatchObject({ industry: "dental", phone: "0722111222", website: null, facebook: "https://www.facebook.com/123", city: "Ploiești" });
  });
  it("respinge lanțuri, instituții, firme închise, fără telefon sau nesigure", () => {
    const bad: Partial<Place>[] = [
      { names: { primary: "KFC Ploiești" } }, { taxonomy: { hierarchy: ["health_care", "hospital"] } }, { operating_status: "permanently_closed" }, { phones: null }, { confidence: 0.2 },
      { addresses: [{ freeform: null, locality: "Ruse", country: "BG" }] }, { phones: ["+359 88 123 4567"] }, { websites: ["http://www.getsbet.ro/"] }, { sources: [{ dataset: "AllThePlaces" }] },
      { names: { primary: "C&A" } }, { names: { primary: "Humana Second Hand" } }, { names: { primary: "Puma Store Bușteni" } }, { names: { primary: "Direcția Sanitar-Veterinară Prahova" } }, { names: { primary: "Romsilva - Ocolul Silvic Slănic" } },
      { names: { primary: "Servicii de Gospodărire Urbană" } }, { websites: ["https://prahova.dsvsa.ro"] }, { websites: ["https://www.jysk.ro/magazine"] },
    ];
    expect(bad.map((b) => toProspect(place(b), "Prahova"))).toEqual(bad.map(() => null));
  });
  it("deosebește site-ul propriu de platforme și rețele", () => {
    expect(toProspect(place({ websites: ["https://www.booking.com/hotel/ro/x.html"] }), "Prahova")).toMatchObject({ website: null, platform_url: "https://www.booking.com/hotel/ro/x.html" });
    expect(toProspect(place({ websites: ["https://facebook.com/x", "dental-x.ro"] }), "Prahova")).toMatchObject({ website: "dental-x.ro" });
    expect(industryOf({ names: null, taxonomy: { hierarchy: ["shopping", "specialty_store", "furniture_store"] } })).toBe("furniture");
    const named = (primary: string) => industryOf({ names: { primary }, taxonomy: { hierarchy: ["home_service", "contractor"] } });
    expect(["2lafel - Produse de curățenie", "Vila Victoria, Sinaia", "Service Auto Popa", "Alfa Construct"].map(named)).toEqual(["retail", "hotel", "auto_service", "construction"]);
    expect(toProspect(place({ websites: ["http://meniudigital.ro/luna"] }), "Prahova")).toMatchObject({ website: null, platform_url: "http://meniudigital.ro/luna" });
    expect(toProspect(place({ websites: ["https://www.cautalafix.ro/the-old-pub"] }), "Prahova")).toMatchObject({ website: null, platform_url: "https://www.cautalafix.ro/the-old-pub" });
    expect(guessSites("Dental Exemplu S.R.L.", "office@clinica.ro")).toEqual(["clinica.ro", "dentalexemplu.ro"]);
  });

  const good = `<!doctype html><html><head><meta charset="utf-8"><title>Dental Exemplu Ploiești</title><meta name="viewport" content="width=device-width"><meta name="description" content="Clinică stomatologică în Ploiești, programări online."></head><body><h1>Programare online</h1><input placeholder="Nume"><a href="tel:0722111222">0722 111 222</a><form></form>${"<p>Servicii stomatologice pentru toată familia.</p>".repeat(12)}<footer>© 2019-2026</footer></body></html>`;
  const page = (html: string, url = "https://dental.ro/", more: Partial<Page> = {}): Page => ({ status: 200, url, html, ms: 500, ...more });
  const firm = { name: "Dental Exemplu", phone: "0722111222", email: null, website: "dental.ro" as string | null, platform_url: null };
  const serve = (map: Record<string, Awaited<ReturnType<Fetcher>>>): Fetcher => async (url) => map[url] ?? { error: "dns" };

  it("un site bun rămâne bun, chiar dacă are „placeholder” în cod", () => {
    expect(readSite(page(good), true, 2026)).toMatchObject({ state: "good", issues: [], year: 2026 });
  });
  it("găsește problemele reale", () => {
    const old = `<html><head><title>Firma</title></head><body><table width="800"><tr><td><font size="2">${"Oferim servicii de calitate. ".repeat(30)}</font></td></tr></table>Copyright 2014</body></html>`;
    expect(readSite(page(old, "http://firma.ro/"), true, 2026)).toMatchObject({ state: "weak", issues: ["no_https", "not_mobile", "outdated", "old_tech", "no_seo", "no_contact", "no_booking"] });
  });
  it("o pagină cu eroare este site căzut, nu neterminat", () => {
    const wp = `<html><head><title>WordPress &rsaquo; Error</title></head><body>${" ".repeat(200)}<p>There has been a critical error on this website.</p></body></html>`;
    expect([wp, "", `<meta http-equiv="refresh" content="0;url=/ro">`].map((h) => readSite(page(h), false, 2026).state)).toEqual(["down", "down", "unknown"]);
  });
  it("jQuery vechi sau un an vechi în subsol nu ajung singure", () => {
    const html = good.replace("2019-2026", "2023").replace("</head>", '<script src="/jquery-1.11.min.js"></script></head>');
    expect(readSite(page(html), true, 2026)).toMatchObject({ state: "good", issues: ["outdated"] });
  });
  it("domeniu de vânzare", () => {
    expect(readSite(page(`<html><title>Domeniu de vânzare</title><body>Acest domeniu este de vânzare.${" ".repeat(200)}</body></html>`), false, 2026).state).toBe("parked");
  });
  it("spune că site-ul nu merge numai după toate variantele adresei", async () => {
    expect(await auditCompany(firm, true, serve({}), 2026)).toMatchObject({ state: "down" });
    expect(await auditCompany(firm, true, serve({ "http://www.dental.ro/": page(good, "http://www.dental.ro/") }), 2026)).toMatchObject({ state: "weak", issues: ["no_https"] });
  });
  it("blocat sau lent înseamnă neclar, nu stricat", async () => {
    expect(await auditCompany(firm, true, async () => ({ error: "blocked" }), 2026)).toMatchObject({ state: "unknown" });
    expect(await auditCompany(firm, true, async () => ({ error: "timeout" }), 2026)).toMatchObject({ state: "unknown" });
    expect(await auditCompany(firm, true, async (u) => page("", u, { status: 403 }), 2026)).toMatchObject({ state: "unknown" });
    expect(await auditCompany(firm, true, async (u) => page("", u, { status: 404 }), 2026)).toMatchObject({ state: "down" });
  });
  it("site-ul ghicit este acceptat numai dacă aparține firmei", async () => {
    const none = { ...firm, website: null };
    expect(await auditCompany(none, true, serve({ "https://dentalexemplu.ro/": page(good, "https://dentalexemplu.ro/") }), 2026)).toMatchObject({ state: "good", found: true });
    const other = good.replaceAll("0722 111 222", "").replaceAll("0722111222", "").replace("<title>Dental Exemplu Ploiești", "<title>Altceva");
    expect(await auditCompany(none, true, serve({ "https://dentalexemplu.ro/": page(other, "https://dentalexemplu.ro/") }), 2026)).toMatchObject({ state: "none", found: false });
  });
  it("nu poate fi trimis către rețeaua internă", () => {
    expect(["127.0.0.1", "10.1.2.3", "169.254.169.254", "192.168.1.1", "172.20.0.1", "::1", "::ffff:127.0.0.1", "fd00::1", "fe80::1", "text"].filter(isPublic)).toEqual([]);
    expect(["201.79.2.3", "8.8.8.8", "2a00:1450:4001:81b::200e"].every(isPublic)).toBe(true);
  });
  it("certificat expirat: site cu probleme, nu site căzut", async () => {
    expect(await auditCompany(firm, true, async () => ({ error: "tls" }), 2026)).toMatchObject({ state: "weak", issues: ["bad_cert"] });
    expect(await auditCompany(firm, true, serve({ "https://dental.ro/": { error: "tls" }, "https://www.dental.ro/": page(good, "https://www.dental.ro/") }), 2026)).toMatchObject({ state: "good" });
  });
  it("redirecționarea către altă firmă sau platformă nu este site propriu", async () => {
    const other = good.replaceAll("0722 111 222", "").replaceAll("0722111222", "").replace("<title>Dental Exemplu Ploiești", "<title>Growth");
    const to = (url: string, html = other) => auditCompany(firm, true, serve({ "https://dental.ro/": page(html, url) }), 2026);
    expect(await to("https://growth.hu/")).toMatchObject({ state: "weak", issues: ["foreign"] });
    expect(await to("https://www.dental.com/")).toMatchObject({ state: "good" });
    expect(await to("https://growth.hu/", good)).toMatchObject({ state: "good" });
    expect(await to("https://www.meniudigital.ro/")).toMatchObject({ state: "platform" });
  });

  const c = { name: "Dental Exemplu", industry: "dental", category: "dental_clinic", phone: "0722111222", email: null, facebook: "f", instagram: null, confidence: 0.9 };
  const audit = (state: Audit["state"], issues: Audit["issues"] = []): Audit => ({ state, issues, url: null, year: null, ms: null, email: null, found: false });
  const rivals = { total: 60, withSite: 42, place: "Ploiești" };
  it("scorul crește cu nevoia, iar motivele se adună exact", () => {
    const s = [audit("none"), audit("weak", ["not_mobile", "no_https"]), audit("weak", ["no_seo", "no_booking"]), audit("good")].map((a) => scoreProspect(c, a, ["dental"], rivals));
    expect(s.map((x) => x.need)).toEqual([...s.map((x) => x.need)].sort((a, b) => b - a));
    expect(s[3]!.need).toBe(0);
    for (const x of s) expect(x.reasons.reduce((n, r) => n + r.points, 0)).toBe(x.need + x.fit);
    expect(s[0]!.pitch).toContain("Facebook");
    expect(scoreProspect(c, null, []).need).toBe(0);
    const worst = scoreProspect(c, audit("down"), [], { total: 900, withSite: 900, place: "X" });
    expect(worst.reasons.filter((r) => !r.key.startsWith("fit_")).reduce((n, r) => n + r.points, 0)).toBeLessThanOrEqual(70);
  });
  it("deosebește între ele firmele fără site", () => {
    const need = (v: Partial<typeof c>, r = rivals) => scoreProspect({ ...c, ...v }, audit("none"), [], r).need;
    const clinic = need({});
    const alone = need({}, { total: 12, withSite: 1, place: "Slănic" });
    const wash = need({ name: "Spălătorie Self", industry: "auto_service", category: "car_wash" }, { total: 60, withSite: 12, place: "Ploiești" });
    expect(clinic).toBeGreaterThan(alone);
    expect(alone).toBeGreaterThan(wash);
    expect(clinic - wash).toBeGreaterThanOrEqual(20);
  });
});
