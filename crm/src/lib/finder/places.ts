import "server-only";
import { asyncBufferFromUrl, parquetMetadataAsync, parquetReadObjects, type FileMetaData } from "hyparquet";
import { compressors } from "hyparquet-compressors";
import type { Json } from "@/lib/database.types";
import { inBox, ROMANIA, type Box } from "./geo";

/**
 * Overture Maps, tema „places”: catalog public de firme, actualizat lunar, în mare parte din paginile publice de Facebook.
 * Licențele (CDLA-Permissive-2.0, Apache-2.0, CC0) permit salvarea și folosirea comercială.
 * Fișierele au sute de MB, dar sunt ordonate geografic: citim numai porțiunile care acoperă județul cerut.
 */
const BASE = "https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/";
const COLUMNS = ["id", "names", "taxonomy", "confidence", "websites", "socials", "emails", "phones", "brand", "addresses", "sources", "operating_status", "bbox"];

export type Place = {
  id: string; confidence: number | null; operating_status: string | null;
  names: { primary: string | null } | null; taxonomy: { hierarchy: string[] | null } | null;
  websites: string[] | null; socials: string[] | null; emails: string[] | null; phones: string[] | null;
  brand: { names: { primary: string | null } | null; wikidata: string | null } | null;
  addresses: { freeform: string | null; locality: string | null; country: string | null }[] | null;
  sources: { dataset: string }[] | null; bbox: { xmin: number; ymin: number };
};
export type PlaceFile = { file: string; size: number };

async function list(query: string) {
  const res = await fetch(`${BASE}?list-type=2&${query}`, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`Catalogul de firme a răspuns ${res.status}`);
  return res.text();
}

export async function latestRelease(): Promise<{ release: string; files: PlaceFile[] }> {
  const releases = [...(await list("prefix=release/&delimiter=/")).matchAll(/<Prefix>release\/(\d{4}-\d{2}-\d{2}\.\d+)\/<\/Prefix>/g)].map((m) => m[1]!).sort();
  // o ediție în curs de publicare poate să nu aibă încă fișierele
  for (const release of releases.reverse()) {
    const xml = await list(`prefix=release/${release}/theme=places/type=place/`);
    const files = [...xml.matchAll(/<Key>([^<]+\.parquet)<\/Key>[\s\S]*?<Size>(\d+)<\/Size>/g)].map((m) => ({ file: m[1]!, size: Number(m[2]) }));
    if (files.length) return { release, files };
  }
  throw new Error("Catalogul de firme nu este disponibil");
}

const open = ({ file, size }: PlaceFile) => asyncBufferFromUrl({ url: BASE + file, byteLength: size });
// JSON nu are bigint; cifrele mari din metadate sunt păstrate ca „123n”
const pack = (v: unknown) => JSON.parse(JSON.stringify(v, (_k, x) => (typeof x === "bigint" ? `${x}n` : x))) as Json;
const unpack = <T>(v: Json) => JSON.parse(JSON.stringify(v), (_k, x) => (typeof x === "string" && /^-?\d+n$/.test(x) ? BigInt(x.slice(0, -1)) : x)) as T;

/** Porțiunile din fișier care ating România, cu metadatele necesare ca să fie citite direct mai târziu. */
export async function indexFile(target: PlaceFile): Promise<{ part: number; bbox: Box; meta: Json }[]> {
  const metadata = await parquetMetadataAsync(await open(target), { initialFetchSize: 1 << 22 });
  const parts: { part: number; bbox: Box; meta: Json }[] = [];
  metadata.row_groups.forEach((group, part) => {
    const stat = (name: string, side: "min_value" | "max_value") =>
      Number(group.columns.find((c) => c.meta_data?.path_in_schema.join(".") === `bbox.${name}`)?.meta_data?.statistics?.[side]);
    const bbox: Box = [stat("xmin", "min_value"), stat("ymin", "min_value"), stat("xmax", "max_value"), stat("ymax", "max_value")];
    if (!bbox.every(Number.isFinite) || !inBox(bbox, ROMANIA)) return;
    const columns = group.columns.filter((c) => COLUMNS.includes(c.meta_data?.path_in_schema[0] ?? ""))
      .map((c) => ({ ...c, meta_data: { ...c.meta_data, statistics: undefined, key_value_metadata: undefined, encoding_stats: undefined } }));
    parts.push({ part, bbox, meta: pack({ version: metadata.version, schema: metadata.schema, num_rows: group.num_rows, row_groups: [{ ...group, columns }], metadata_length: metadata.metadata_length }) });
  });
  return parts;
}

export async function readPart(target: PlaceFile, meta: Json): Promise<Place[]> {
  const rows = await parquetReadObjects({ file: await open(target), metadata: unpack<FileMetaData>(meta), compressors, columns: COLUMNS });
  return rows as unknown as Place[];
}
