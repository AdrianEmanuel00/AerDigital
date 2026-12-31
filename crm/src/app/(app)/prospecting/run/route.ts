import type { NextRequest } from "next/server";
import { z } from "zod";
import { COUNTIES, INDUSTRY, keys } from "@/lib/constants";
import type { Json } from "@/lib/database.types";
import { auditCompany } from "@/lib/finder/audit";
import { toProspect } from "@/lib/finder/classify";
import { assertOnline, Offline, siteFetcher } from "@/lib/finder/fetch";
import { countyBox, inBox, inCounty, type Box } from "@/lib/finder/geo";
import { indexFile, latestRelease, readPart } from "@/lib/finder/places";
import { scoreProspect, wantsBooking, type Rivals } from "@/lib/finder/score";
import { fold } from "@/lib/format";
import { requireSession } from "@/lib/session";

/** Căutarea este împărțită în pași scurți, ceruți pe rând de pagină: serverul gratuit nu permite o cerere lungă. */
export const maxDuration = 60;
const BATCH = 12;

const county = z.string().refine((c) => COUNTIES.includes(c));
const industries = z.array(z.enum(keys(INDUSTRY))).min(1);
const bodySchema = z.discriminatedUnion("step", [
  z.object({ step: z.literal("plan"), county }),
  z.object({ step: z.literal("index"), release: z.string().max(40), file: z.string().max(300) }),
  z.object({ step: z.literal("load"), release: z.string().max(40), file: z.string().max(300), part: z.number().int().min(0), county, industries }),
  z.object({ step: z.literal("tidy"), county }),
  z.object({ step: z.literal("audit"), county, industries, skip: z.number().int().min(0).max(200) }),
]);

export async function POST(request: NextRequest) {
  const { supabase, workspace } = await requireSession();
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== (request.headers.get("x-forwarded-host") ?? request.headers.get("host"))) return Response.json({ error: "Cerere refuzată" }, { status: 403 });
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Alege județul și cel puțin un domeniu." }, { status: 400 });
  const b = parsed.data;
  const must = <T,>(r: { data: T; error: { message: string } | null }) => { if (r.error) throw new Error(r.error.message); return r.data; };
  const priority = workspace.priority_industries;

  try {
    if (b.step === "plan") {
      const { release, files } = await latestRelease();
      const known = must(await supabase.from("place_index").select("file, part, bbox").eq("release", release)) ?? [];
      const done = new Set(known.filter((k) => k.part === -1).map((k) => k.file));
      const box = countyBox(b.county);
      return Response.json({
        release, missing: files.filter((f) => !done.has(f.file)).map((f) => f.file),
        parts: known.filter((k) => k.part >= 0 && inBox(k.bbox as Box, box)).map(({ file, part }) => ({ file, part })),
      });
    }
    if (b.step === "index") {
      const { release, files } = await latestRelease();
      const file = files.find((f) => f.file === b.file);
      if (!file || release !== b.release) return Response.json({ error: "Catalogul tocmai s-a actualizat. Pornește căutarea din nou." }, { status: 409 });
      const parts = await indexFile(file);
      const rows = [...parts.map((p) => ({ part: p.part, bbox: p.bbox as number[], meta: p.meta })), { part: -1, bbox: null, meta: null }];
      must(await supabase.from("place_index").upsert(rows.map((r) => ({ ...r, release, file: file.file, size: file.size })), { ignoreDuplicates: true }));
      must(await supabase.from("place_index").delete().neq("release", release));
      return Response.json({ parts: parts.length });
    }
    if (b.step === "load") {
      const row = must(await supabase.from("place_index").select("size, meta").eq("release", b.release).eq("file", b.file).eq("part", b.part).maybeSingle());
      if (!row?.meta) return Response.json({ error: "Catalogul s-a schimbat. Pornește căutarea din nou." }, { status: 409 });
      const places = await readPart({ file: b.file, size: row.size }, row.meta);
      const wanted = new Set<string>(b.industries);
      const found = places.filter((p) => inCounty(b.county, p.bbox.xmin, p.bbox.ymin)).map((p) => toProspect(p, b.county)).filter((p) => p !== null && wanted.has(p.industry));
      let added = 0;
      for (let i = 0; i < found.length; i += 500) {
        const rows = found.slice(i, i + 500).map((p) => {
          const { need, fit, reasons } = scoreProspect(p!, null, priority);
          return { ...p!, workspace_id: workspace.id, need, fit, reasons: reasons as unknown as NonNullable<Json> };
        });
        added += must(await supabase.from("prospects").upsert(rows, { onConflict: "workspace_id,external_id", ignoreDuplicates: true }).select("id"))?.length ?? 0;
      }
      return Response.json({ found: found.length, added });
    }
    if (b.step === "tidy") {
      must(await supabase.rpc("tidy_prospects", { p_county: b.county }));
      return Response.json({});
    }

    await assertOnline();
    const pending = supabase.from("prospects").select("id, name, industry, category, city, phone, email, website, platform_url, facebook, instagram, confidence", { count: "exact" })
      .eq("status", "new").eq("county", b.county).in("industry", b.industries).is("checked_at", null);
    const { data, count, error } = await pending.order("score", { ascending: false }).order("id").range(b.skip, b.skip + BATCH - 1);
    if (error && error.code !== "PGRST103") throw new Error(error.message);
    const stats = must(await supabase.rpc("niche_stats", { p_county: b.county })) ?? [];
    const rivalsOf = (p: { industry: string; city: string | null }): Rivals | null => {
      const row = (city: string | null) => stats.find((s) => s.industry === p.industry && s.city === city);
      const local = p.city ? row(fold(p.city)) : undefined;
      const s = local && local.total >= 10 ? local : row(null);
      return s ? { total: s.total, withSite: s.with_site, place: s === local ? p.city! : b.county } : null;
    };
    const get = siteFetcher();
    await Promise.all((data ?? []).map(async (p) => {
      const audit = await auditCompany(p, wantsBooking(p), get);
      const email = p.email ?? audit.email;
      const s = scoreProspect({ ...p, email }, audit, priority, rivalsOf(p));
      must(await supabase.from("prospects").update({
        audit: audit as unknown as NonNullable<Json>, checked_at: new Date().toISOString(), email, need: s.need, fit: s.fit, reasons: s.reasons as unknown as NonNullable<Json>, pitch: s.pitch,
        ...(audit.found && audit.url ? { website: audit.url } : {}),
      }).eq("id", p.id));
    }));
    return Response.json({ checked: data?.length ?? 0, left: Math.max(0, (count ?? 0) - (data?.length ?? 0)) });
  } catch (e) {
    console.error("[finder]", b.step, e);
    return Response.json({ error: e instanceof Offline ? e.message : "Pasul nu a reușit. Încearcă din nou." }, { status: 502 });
  }
}
