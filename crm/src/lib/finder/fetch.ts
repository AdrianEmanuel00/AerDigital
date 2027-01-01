import "server-only";
import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";
import type { Fetcher } from "./audit";

const MAX_BYTES = 1_500_000;
const AGENT = "Mozilla/5.0 (compatible; SiteHealthCheck/1.0)";

// Adresele vin dintr-un catalog public: serverul nu trebuie să poată fi trimis către rețeaua internă.
const internal = new BlockList();
for (const [net, bits] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 3]] as const) internal.addSubnet(net, bits);
for (const [net, bits] of [["::", 127], ["64:ff9b::", 96], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8]] as const) internal.addSubnet(net, bits, "ipv6");
// Adresele IPv4 scrise ca IPv6 (::ffff:…) sunt refuzate separat: o regulă pentru ele în BlockList ar bloca tot IPv4.
export const isPublic = (ip: string) => isIP(ip) === 4 ? !internal.check(ip, "ipv4") : isIP(ip) === 6 && !/^::ffff:/i.test(ip) && !internal.check(ip, "ipv6");

export class Offline extends Error {}
let online: Promise<boolean> | null = null;
/** Fără internet, orice site ar părea căzut. Verificăm întâi o adresă sigură. */
export async function assertOnline() {
  online ??= lookup("www.google.com").then(() => true, () => false);
  if (!(await online)) { online = null; throw new Offline("Serverul nu are acces la internet, deci site-urile nu pot fi verificate acum."); }
}

async function text(res: Response) {
  const reader = res.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    if ((size += value.length) > MAX_BYTES) { void reader.cancel(); break; }
  }
  const bytes = Buffer.concat(chunks);
  const charset = /charset=["']?([\w-]+)/i.exec(res.headers.get("content-type") ?? "")?.[1] ?? /<meta[^>]+charset=["']?([\w-]+)/i.exec(bytes.subarray(0, 2048).toString("latin1"))?.[1] ?? "utf-8";
  try { return new TextDecoder(charset).decode(bytes); } catch { return bytes.toString("utf8"); }
}

const code = (e: unknown): string => {
  const x = e as { code?: string; name?: string; cause?: unknown };
  return x?.code && x.code !== "ERR_INVALID_URL" ? String(x.code) : x?.cause ? code(x.cause) : (x?.name ?? "");
};

/** O singură cerere pentru pagina principală, cu robots.txt respectat. */
export function siteFetcher(): Fetcher {
  const robots = new Map<string, Promise<boolean>>();
  const request = async (url: string) => {
    const signal = AbortSignal.timeout(9000);
    for (let hop = 0; hop < 6; hop++) {
      const u = new URL(url);
      if (!/^https?:$/.test(u.protocol) || (u.port && !["80", "443"].includes(u.port))) throw Object.assign(new Error("adresă nepermisă"), { code: "BLOCKED" });
      const ips = await lookup(u.hostname.replace(/^\[|\]$/g, ""), { all: true });
      if (!ips.length || !ips.every((i) => isPublic(i.address))) throw Object.assign(new Error("adresă internă"), { code: "BLOCKED" });
      const res = await fetch(url, { redirect: "manual", signal, cache: "no-store", headers: { "User-Agent": AGENT, Accept: "text/html,*/*;q=0.5", "Accept-Language": "ro,en;q=0.5" } });
      const to = res.status >= 300 && res.status < 400 ? res.headers.get("location") : null;
      if (!to) return { res, url };
      void res.body?.cancel();
      url = new URL(to, url).href;
    }
    throw Object.assign(new Error("prea multe redirecționări"), { code: "REDIRECTS" });
  };
  const allowed = (origin: string) => {
    const known = robots.get(origin);
    if (known) return known;
    const check = request(`${origin}/robots.txt`).then(async ({ res }) => {
      if (!res.ok) { void res.body?.cancel(); return true; }
      let mine = false;
      for (const line of (await text(res)).split(/\r?\n/)) {
        const [k, v = ""] = line.split("#")[0]!.split(/:(.*)/).map((s) => s.trim());
        if (/^user-agent$/i.test(k!)) mine = v === "*";
        else if (mine && /^disallow$/i.test(k!) && v === "/") return false;
      }
      return true;
    }).catch(() => true);
    robots.set(origin, check);
    return check;
  };
  return async (url) => {
    try {
      const started = Date.now();
      const { res, url: final } = await request(url);
      const html = await text(res);
      const ms = Date.now() - started;
      if (res.status < 400 && !(await allowed(new URL(final).origin))) return { error: "blocked" };
      return { status: res.status, url: final, html, ms };
    } catch (e) {
      const c = code(e);
      if (/ENOTFOUND|ENODATA/.test(c)) return { error: "dns" };
      if (/ECONNREFUSED|REDIRECTS|EHOSTUNREACH/.test(c)) return { error: "refused" };
      // numai erorile pe care le vede și vizitatorul; un lanț incomplet este reparat de browser, deci nu îl judecăm
      if (/CERT_HAS_EXPIRED|ALTNAME_INVALID|SELF_SIGNED/.test(c)) return { error: "tls" };
      return { error: /BLOCKED|CERT|SSL|TLS|UNABLE_TO|EPROTO|ECONNRESET|SOCKET|HPE/.test(c) ? "blocked" : "timeout" };
    }
  };
}
