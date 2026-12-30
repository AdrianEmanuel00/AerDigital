import { afterEach, describe, expect, it, vi } from "vitest";
import { autoMap, csvCell, decodeCsv, mapRow, parseDay, toCsv } from "@/lib/csv";
import { date, dateTime, externalHref, fromLocalInput, money, toLocalInput, waNumber } from "@/lib/format";
import { searchPattern } from "@/lib/lead-filters";
import { googlePlaces } from "@/lib/prospecting/google-places";
import { leadSchema, parseAmount } from "@/lib/schemas";
import { safeNext } from "@/lib/urls";

const defaults = { source: "csv", assigned_to: "", no_website: false };
const team = [{ id: "7a0d6a4e-6a5e-4a43-9c0e-0d6b3f1c2a11", name: "Mihai Popa", email: "mihai@x.ro", active: true }];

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
    const m = mapRow({ company_name: "Dental Ştefan", industry: "stomatologie", county: "jud. brasov", status: "contactat", priority: "Ridicată", assigned_to: "mihai popa", estimated_value: "2.500", verified_at: "5.12.2026", next_follow_up_at: "03.01.2027 14:30", phone: "'+40722000111" }, defaults, team);
    expect(m.problems).toEqual([]);
    expect(m.input).toMatchObject({ company_name: "Dental Ștefan", industry: "dental", county: "Brașov", status: "contacted", priority: "high", assigned_to: team[0]!.id, verified_at: "2026-12-05", next_follow_up_at: "2027-01-03T14:30", phone: "+40722000111", website_status: "unknown" });
    expect(leadSchema.safeParse(m.input).success).toBe(true);
  });
  it("raportează ce nu înțelege", () => {
    const m = mapRow({ company_name: "X", status: "ceva", verified_at: "31.02.2026", assigned_to: "Nimeni" }, defaults, team);
    expect(m.problems).toHaveLength(3);
    expect(parseDay("31.02.2026")).toBeNull();
  });
  it("marchează lipsa website-ului numai la cerere", () => {
    expect(mapRow({ company_name: "X" }, { ...defaults, no_website: true }, team).input.website_status).toBe("none");
  });
  it("neutralizează formulele Excel", () => {
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(toCsv([["a;b", null]])).toBe('\ufeff"a;b";\r\n');
  });
});

describe("Google Places", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("paginează, nu inventează date și exclude firmele închise", async () => {
    const pages = [
      { places: [{ id: "a", displayName: { text: "A" }, websiteUri: "https://a.ro" }, { id: "b", displayName: { text: "B" }, businessStatus: "CLOSED_PERMANENTLY" }], nextPageToken: "t" },
      { places: [{ id: "c", displayName: { text: "C" }, nationalPhoneNumber: "0722" }] },
    ];
    const fetch = vi.fn(async (..._: unknown[]) => new Response(JSON.stringify(pages[fetch.mock.calls.length - 1])));
    vi.stubGlobal("fetch", fetch);
    const found = await googlePlaces("cheie").search({ industry: "Restaurante", city: "Sinaia", county: "Prahova", limit: 40 });
    expect(found).toEqual([
      { externalId: "a", name: "A", address: null, phone: null, website: "https://a.ro", sourceUrl: null },
      { externalId: "c", name: "C", address: null, phone: "0722", website: null, sourceUrl: null },
    ]);
    expect(JSON.parse((fetch.mock.calls[1]![1] as RequestInit).body as string)).toMatchObject({ pageToken: "t", textQuery: "Restaurante, Sinaia, Prahova, România" });
  });
});
