import "server-only";
import { googlePlaces } from "./google-places";

export type ProspectQuery = { industry: string; city: string; county: string; limit: number };
/** Un rezultat dintr-o sursă externă. Câmpurile pe care sursa nu le oferă rămân null; nu se completează prin presupuneri. */
export type Prospect = {
  externalId: string; name: string; address: string | null; phone: string | null; website: string | null; sourceUrl: string | null;
};
export type Provider = {
  id: string; label: string;
  search(query: ProspectQuery): Promise<Prospect[]>;
  get(externalId: string): Promise<Prospect | null>;
};

/** Sursa activă sau null dacă nu este configurată niciuna. O sursă nouă se adaugă aici. */
export function getProvider(): Provider | null {
  const key = process.env.GOOGLE_MAPS_API_KEY;
  return key ? googlePlaces(key) : null;
}
