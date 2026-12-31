import { fold } from "@/lib/format";
import { guessSites, host, kindOf, mailDomain } from "./classify";

export type Page = { status: number; url: string; html: string; ms: number };
/** Aduce o pagină sau spune de ce nu a putut. „blocked” înseamnă că nu putem judeca site-ul, nu că este stricat. */
export type Fetcher = (url: string) => Promise<Page | { error: "dns" | "refused" | "tls" | "timeout" | "blocked" }>;

export type SiteState = "none" | "platform" | "down" | "parked" | "weak" | "good" | "unknown";
export type Issue = "bad_cert" | "foreign" | "no_https" | "not_mobile" | "slow" | "outdated" | "old_tech" | "no_contact" | "no_booking" | "no_seo" | "free_builder";
export type Audit = { state: SiteState; issues: Issue[]; url: string | null; year: number | null; ms: number | null; email: string | null; found: boolean };

const PARKED = /domeniu(l)? (este |e )?(de vanzare|expirat|parcat|suspendat)|domain (is )?(for sale|parked|expired|suspended)|this domain|buy this domain|cont(ul)? suspendat|account (has been )?suspended|site in constructie|in curs de constructie|under construction|coming soon|index of \/|welcome to nginx|apache2 .{0,20}default page|default web site page|website-ul este in lucru/;
const BROKEN = /fatal error|parse error: |critical error on th(is|e) website|eroare critica|error establishing a database|eroare la (conectarea la|stabilirea unei conexiuni)|briefly unavailable for scheduled maintenance|database error|internal server error|service unavailable/;
const BOOKING = /program(a|ă)ri|program(ea)?z(a|ă)|programare|rezerv(a|ă|are|ari|ări)|book(ing| now)|calendly|appointment/i;
const visible = (html: string) => html.replace(/<(script|style|noscript|svg|template)\b[\s\S]*?<\/\1>/gi, " ").replace(/<!--[\s\S]*?-->/g, " ").replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/gi, " ").replace(/\s+/g, " ").trim();
const titleOf = (html: string) => visible(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? "");

/** Citește semnele obiective din pagina principală. Cuvinte ca „placeholder” din cod nu înseamnă nimic, deci se judecă numai textul vizibil. */
export function readSite(page: Page, wantsBooking: boolean, year: number): Omit<Audit, "found"> {
  const { html, ms } = page;
  const text = visible(html);
  const flat = fold(text);
  const title = titleOf(html);
  const mail = /mailto:([^"'?\s>]+@[^"'?\s>]+)/i.exec(html)?.[1]?.toLowerCase() ?? null;
  const base = { url: page.url, ms, email: mail && /^[^\s@%]+@[^\s@%]+\.[a-z]{2,}$/.test(mail) ? mail : null, year: null as number | null };
  if (page.status >= 400) return { ...base, state: "down", issues: [] };
  if (html.length < 200 && /http-equiv=["']?refresh|location/i.test(html)) return { ...base, state: "unknown", issues: [] };
  if ((flat.length < 1500 && BROKEN.test(`${fold(title)} ${flat}`)) || html.length < 200) return { ...base, state: "down", issues: [] };
  if ((flat.length < 1500 && PARKED.test(`${fold(title)} ${flat}`))) return { ...base, state: "parked", issues: [] };

  const issues: Issue[] = [];
  const scripted = text.length < 400; // pagină desenată din JavaScript: textul lipsește, deci nu tragem concluzii din el
  const years = [...text.matchAll(/(?:©|copyright|\(c\)|drepturile rezervate)[^.]{0,40}?(20\d\d)(?:\s*[-–]\s*(20\d\d))?/gi)].map((m) => Number(m[2] ?? m[1])).filter((y) => y <= year + 1);
  base.year = years.length ? Math.max(...years) : null;
  const generator = /<meta[^>]+name=["']generator["'][^>]+content=["']([^"']+)/i.exec(html)?.[1] ?? "";
  if (page.url.startsWith("http://")) issues.push("no_https");
  if (!/<meta[^>]+name=["']?viewport/i.test(html)) issues.push("not_mobile");
  if (ms > 4000) issues.push("slow");
  if (base.year !== null && year - base.year >= 3) issues.push("outdated");
  if (/\.swf["'?]|<(frameset|marquee|font|center)\b|<table[^>]+(width|bgcolor)=/i.test(html) || /WordPress [1-5]\.|Joomla! [1-3]\b|FrontPage/i.test(generator)) issues.push("old_tech");
  if (!title || !/<meta[^>]+name=["']description["'][^>]+content=["'][^"']{20,}/i.test(html)) issues.push("no_seo");
  if (!scripted && !/<form\b|mailto:|tel:|wa\.me|contact/i.test(html)) issues.push("no_contact");
  if (wantsBooking && !scripted && !BOOKING.test(html)) issues.push("no_booking");
  if (/\.(wixsite|weebly|blogspot|wordpress|webnode|jimdo\w*)\.(com|ro|page)/i.test(page.url)) issues.push("free_builder");
  const serious = issues.some((i) => ["not_mobile", "no_https", "old_tech", "slow", "free_builder"].includes(i));
  return { ...base, state: serious || issues.length >= 2 ? "weak" : "good", issues };
}

/** Pagina ghicită aparține firmei numai dacă îi conține telefonul sau, în titlu, cuvintele din nume. */
export function belongs(page: Page, name: string, phone: string) {
  if (page.html.replace(/[^\d]/g, "").includes(phone.replace(/\D/g, "").slice(-9))) return true;
  const words = fold(name).split(/[^a-z0-9]+/).filter((w) => w.length >= 4);
  const title = fold(titleOf(page.html));
  return words.length >= 2 && words.every((w) => title.includes(w));
}

/** dental.ro și www.dental.com sunt același site; o redirecționare către altă firmă, nu. */
const sameSite = (a: string, b: string) => {
  const [x, y] = [a, b].map((u) => host(u).split(".").slice(0, -1).filter((p) => p.length > 3 || !["com", "co"].includes(p)).at(-1) ?? "");
  return x === y || (x!.length >= 5 && y!.includes(x!)) || (y!.length >= 5 && x!.includes(y!));
};
const bare = (url: string) => url.replace(/^https?:\/\//i, "").replace(/^www\./i, "");

async function open(url: string, get: Fetcher) {
  const [name, ...rest] = bare(url).split("/");
  const path = rest.length ? `/${rest.join("/")}` : "/";
  let tls = false;
  // un certificat expirat pe toate variantele înseamnă că site-ul există, dar browserul îl blochează
  let last: Exclude<Awaited<ReturnType<Fetcher>>, Page> = { error: "dns" };
  // înainte să spunem că un site nu merge, încercăm toate variantele obișnuite ale adresei
  for (const attempt of [...new Set([`https://${name}${path}`, `https://www.${name}${path}`, `http://${name}${path}`, `http://www.${name}${path}`, `https://${name}/`])]) {
    const page = await get(attempt);
    if (!("error" in page)) {
      if (page.status < 400) return { page, tls: false };
      last = { error: page.status === 404 || page.status === 410 || page.status === 500 || page.status === 502 ? "refused" : "blocked" };
      if (last.error === "blocked") break;
    } else {
      if (page.error === "tls") tls = true;
      else last = page;
      if (page.error === "blocked" || page.error === "timeout") break;
    }
  }
  return { error: last.error, tls };
}

export async function auditCompany(c: { name: string; phone: string; email: string | null; website: string | null; platform_url: string | null }, wantsBooking: boolean, get: Fetcher, year = new Date().getFullYear()): Promise<Audit> {
  const nothing = { issues: [], url: null, year: null, ms: null, email: null, found: false } satisfies Omit<Audit, "state">;
  if (c.website) {
    const r = await open(c.website, get);
    if (r.page) {
      const kind = kindOf(r.page.url);
      if (kind !== "own") return { ...nothing, state: kind === "platform" || c.platform_url ? "platform" : "none", url: r.page.url };
      const site = readSite(r.page, wantsBooking, year);
      if (!sameSite(c.website, r.page.url) && !belongs(r.page, c.name, c.phone)) return { ...nothing, state: "weak", issues: ["foreign"], url: r.page.url };
      return { ...site, found: false };
    }
    if (r.tls) return { ...nothing, state: "weak", issues: ["bad_cert"], url: c.website };
    if (r.error === "timeout" || r.error === "blocked") return { ...nothing, state: "unknown", url: c.website };
    return { ...nothing, state: "down", url: c.website };
  }
  for (const guess of guessSites(c.name, c.email)) {
    const r = await open(guess, get);
    if (!r.page || kindOf(r.page.url) !== "own" || !(belongs(r.page, c.name, c.phone) || guess === mailDomain(c.email))) continue;
    const site = readSite(r.page, wantsBooking, year);
    if (site.state !== "parked") return { ...site, found: true };
  }
  return { ...nothing, state: c.platform_url ? "platform" : "none" };
}
