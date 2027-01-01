import { writeFileSync } from "node:fs";
import { expect, it } from "vitest";
import { auditCompany } from "@/lib/finder/audit";
import { toProspect, type Found } from "@/lib/finder/classify";
import { assertOnline, siteFetcher } from "@/lib/finder/fetch";
import { countyBox, inBox, inCounty } from "@/lib/finder/geo";
import { indexFile, latestRelease, readPart } from "@/lib/finder/places";
import { fold } from "@/lib/format";
import { scoreProspect, wantsBooking } from "@/lib/finder/score";

const COUNTY = process.env.COUNTY ?? "Prahova";
const COUNT = Number(process.env.COUNT ?? 60);

it(`caută și verifică ${COUNT} firme din ${COUNTY}`, async () => {
  const { release, files } = await latestRelease();
  const box = countyBox(COUNTY);
  const found: Found[] = [];
  for (const file of files) for (const p of await indexFile(file)) {
    if (!inBox(p.bbox, box)) continue;
    for (const place of await readPart(file, p.meta)) {
      const x = inCounty(COUNTY, place.bbox.xmin, place.bbox.ymin) ? toProspect(place, COUNTY) : null;
      if (x) found.push(x);
    }
  }
  console.log(`Ediția ${release}: ${found.length} firme în ${COUNTY}, ${found.filter((f) => !f.website).length} fără site în catalog`);
  expect(found.length).toBeGreaterThan(200);

  await assertOnline();
  const stride = Math.max(1, Math.floor(found.length / COUNT));
  const sample = found.filter((_, i) => i % stride === 0).slice(0, COUNT);
  const get = siteFetcher();
  const rivals = (f: Found) => {
    const all = found.filter((x) => x.industry === f.industry);
    const near = f.city ? all.filter((x) => fold(x.city ?? "") === fold(f.city!)) : [];
    const [set, place] = near.length >= 10 ? [near, f.city!] : [all, COUNTY];
    return { total: set.length, withSite: set.filter((x) => x.website).length, place };
  };
  const rows: object[] = [];
  for (let i = 0; i < sample.length; i += 12) {
    await Promise.all(sample.slice(i, i + 12).map(async (f) => {
      const audit = await auditCompany(f, wantsBooking(f), get);
      const s = scoreProspect(f, audit, [], rivals(f));
      rows.push({ name: f.name, city: f.city, industry: f.industry, listed: f.website, platform: f.platform_url, state: audit.state, issues: audit.issues.join(" "), url: audit.url, found: audit.found, need: s.need, fit: s.fit });
    }));
  }
  const states: Record<string, number> = {};
  for (const r of rows as { state: string }[]) states[r.state] = (states[r.state] ?? 0) + 1;
  console.log(states);
  writeFileSync("test-results/finder-live.json", JSON.stringify(rows, null, 1));
});
