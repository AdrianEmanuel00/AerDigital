import type { Prospect, Provider } from "./index";

type Place = {
  id: string; displayName?: { text: string }; formattedAddress?: string; nationalPhoneNumber?: string; websiteUri?: string; googleMapsUri?: string; businessStatus?: string;
};
const FIELDS = ["id", "displayName", "formattedAddress", "nationalPhoneNumber", "websiteUri", "googleMapsUri", "businessStatus"];
const BASE = "https://places.googleapis.com/v1";

const toProspect = (p: Place): Prospect => ({
  externalId: p.id, name: p.displayName?.text ?? "", address: p.formattedAddress ?? null, phone: p.nationalPhoneNumber ?? null,
  website: p.websiteUri ?? null, sourceUrl: p.googleMapsUri ?? null,
});

/**
 * Adaptor pentru Places API (New), Text Search. Rezultatele sunt numai afișate:
 * condițiile Google permit stocarea place ID-ului, nu a numelui, adresei sau telefonului.
 */
export function googlePlaces(key: string): Provider {
  async function call<T>(path: string, mask: string, body?: unknown): Promise<T> {
    const response = await fetch(`${BASE}/${path}`, {
      method: body ? "POST" : "GET", cache: "no-store", signal: AbortSignal.timeout(10_000),
      headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key, "X-Goog-FieldMask": mask },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!response.ok) throw new Error(`Google Places a răspuns cu ${response.status}`);
    return response.json() as Promise<T>;
  }
  return {
    id: "google_places",
    label: "Google Maps",
    async search({ industry, city, county, limit }) {
      const found: Place[] = [];
      let pageToken: string | undefined;
      do {
        const page = await call<{ places?: Place[]; nextPageToken?: string }>(
          "places:searchText", [...FIELDS.map((f) => `places.${f}`), "nextPageToken"].join(","),
          { textQuery: [industry, city, county, "România"].filter(Boolean).join(", "), languageCode: "ro", regionCode: "RO", pageSize: 20, pageToken },
        );
        found.push(...(page.places ?? []));
        pageToken = page.nextPageToken;
      } while (pageToken && found.length < limit);
      return found.filter((p) => p.businessStatus !== "CLOSED_PERMANENTLY" && p.displayName).slice(0, limit).map(toProspect);
    },
    async get(id) {
      if (!/^[\w-]{10,300}$/.test(id)) return null;
      return toProspect(await call<Place>(`places/${id}?languageCode=ro&regionCode=RO`, FIELDS.join(",")));
    },
  };
}
