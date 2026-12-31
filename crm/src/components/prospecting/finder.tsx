"use client";

import { ChevronDown, ExternalLink, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";
import { run } from "@/components/app/dialogs";
import { Empty, Panel, Score } from "@/components/bits";
import { Chips, Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { setProspects, takeProspects } from "@/lib/actions/finder";
import { COUNTIES, INDUSTRY, SCORE_RULE, label } from "@/lib/constants";
import type { Audit } from "@/lib/finder/audit";
import { isFit, type Reason } from "@/lib/finder/score";
import { dateTime, externalHref } from "@/lib/format";
import { cn } from "@/lib/utils";

export type Row = {
  id: string; name: string; industry: string; city: string | null; county: string; phone: string; email: string | null; website: string | null; platform_url: string | null;
  facebook: string | null; instagram: string | null; audit: Partial<Audit>; checked_at: string | null; need: number; fit: number; score: number; reasons: Reason[]; pitch: string | null; research: string | null;
};
type Filters = { county: string; industry: string; web: string; q: string; list: string };
const WEB = { none: "Fără site", platform: "Doar pe o platformă", down: "Site căzut sau neterminat", weak: "Site cu probleme", good: "Site bun", unknown: "Neclar" };

async function step<T>(body: object, signal: AbortSignal): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    let message = "Nu am putut contacta serverul. Verifică internetul și încearcă din nou.";
    try {
      const res = await fetch("/prospecting/run", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal });
      if (res.redirected) { window.location.assign("/login?next=/prospecting"); throw new DOMException("", "AbortError"); }
      const data = (await res.json()) as T & { error?: string };
      if (res.ok) return data;
      message = data.error ?? message;
      if (res.status < 500) throw new Error(message);
    } catch (e) {
      if (signal.aborted || (e instanceof DOMException && e.name === "AbortError")) throw e;
      if (attempt >= 2) throw new Error(e instanceof Error && !(e instanceof TypeError) && !(e instanceof SyntaxError) ? e.message : message);
    }
    if (attempt >= 2) throw new Error(message);
    await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
  }
}

export function Finder({ rows, total, page, size, filters, stats, niches }: {
  rows: Row[]; total: number; page: number; size: number; filters: Filters; stats: { total: number; pending: number; counties: string[] }; niches: string[];
}) {
  const router = useRouter();
  const [county, setCounty] = React.useState(filters.county);
  const [picked, setPicked] = React.useState(niches);
  const [progress, setProgress] = React.useState<{ text: string; done: number; of: number } | null>(null);
  const [chosen, setChosen] = React.useState<Set<string>>(new Set());
  const [open, setOpen] = React.useState<string | null>(null);
  const [busy, start] = React.useTransition();
  const abort = React.useRef<AbortController | null>(null);
  React.useEffect(() => () => abort.current?.abort(), []);

  const href = (patch: Partial<Filters> & { page?: number }) => {
    const next = Object.entries({ ...filters, page: 1, ...patch }).filter(([k, v]) => v && !(k === "page" && v === 1)).map(([k, v]) => [k, String(v)]);
    return `/prospecting${next.length ? `?${new URLSearchParams(next)}` : ""}`;
  };
  const go = (patch: Partial<Filters>) => router.replace(href(patch), { scroll: false });

  async function search() {
    if (!county || !picked.length) return void toast.error("Alege județul și cel puțin un domeniu.");
    const control = new AbortController();
    abort.current = control;
    const { signal } = control;
    try {
      setProgress({ text: "Deschid catalogul de firme", done: 0, of: 1 });
      if (filters.county !== county) router.replace(href({ county, industry: "", web: "", q: "", list: "" }), { scroll: false });
      type Plan = { release: string; missing: string[]; parts: { file: string; part: number }[] };
      let plan = await step<Plan>({ step: "plan", county }, signal);
      if (plan.missing.length) {
        for (const [i, file] of plan.missing.entries()) {
          setProgress({ text: "Pregătesc catalogul lunii (se face o singură dată pe lună)", done: i, of: plan.missing.length });
          await step({ step: "index", release: plan.release, file }, signal);
        }
        plan = await step<Plan>({ step: "plan", county }, signal);
      }
      let found = 0;
      for (const [i, p] of plan.parts.entries()) {
        setProgress({ text: `Caut firme în ${county}: ${found} găsite`, done: i, of: plan.parts.length });
        found += (await step<{ found: number }>({ step: "load", release: plan.release, ...p, county, industries: picked }, signal)).found;
      }
      await step({ step: "tidy", county }, signal);

      let [checked, left, stop] = [0, Infinity, false];
      const worker = async (skip: number) => {
        while (!stop && !signal.aborted && left > 0) {
          const r = await step<{ checked: number; left: number }>({ step: "audit", county, industries: picked, skip }, signal);
          if (!r.checked && !skip) return void (stop = true);
          if (!r.checked) { skip = 0; continue; }
          checked += r.checked;
          left = r.left;
          setProgress({ text: `Verific site-urile: ${checked} firme verificate, ${left} rămase`, done: checked, of: checked + left });
          router.refresh();
        }
      };
      await Promise.all([worker(0), worker(12)]);
      toast.success(checked ? `Gata: ${checked} firme verificate în ${county}.` : `Toate firmele găsite în ${county} erau deja verificate.`);
    } catch (e) {
      if (!signal.aborted) toast.error(e instanceof Error ? e.message : "Căutarea s-a oprit.");
      control.abort();
    } finally {
      setProgress(null);
      router.refresh();
    }
  }

  const visible = rows.filter((r) => chosen.has(r.id));
  const toggle = (id: string, on: boolean) => setChosen((c) => { const n = new Set(c); if (on) n.add(id); else n.delete(id); return n; });
  const take = (ids: string[]) => start(async () => {
    const r = await run(takeProspects(ids));
    if (!r) return;
    setChosen(new Set());
    toast.success(`${r.added} firme adăugate în „De sunat”${r.existing ? `, ${r.existing} erau deja la lead-uri` : ""}.`, { action: { label: "Deschide", onClick: () => router.push("/calls") } });
  });
  const mark = (ids: string[], status: "ignored" | "new") => start(async () => { if ((await run(setProspects(ids, status), status === "new" ? "Readuse în listă" : "Ascunse din listă")) !== null) setChosen(new Set()); });
  const pages = Math.max(1, Math.ceil(total / size));

  return (
    <div className="space-y-4">
      <Panel>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void search(); }}>
          <Field label="Unde căutăm" className="max-w-xs"><NativeSelect empty="Alege județul" options={COUNTIES} value={county} disabled={progress !== null} onChange={(e) => setCounty(e.target.value)} /></Field>
          <fieldset disabled={progress !== null}><Chips label="Ce fel de firme" options={INDUSTRY} value={picked as (keyof typeof INDUSTRY)[]} onChange={(v) => setPicked(v as string[])} /></fieldset>
          {progress ? (
            <div className="space-y-2">
              <p role="status" className="flex items-center gap-2"><Loader2 aria-hidden className="size-4 animate-spin text-primary" />{progress.text}</p>
              <div className="flex items-center gap-3">
                <div role="progressbar" aria-label="Progresul căutării" aria-valuenow={progress.done} aria-valuemax={progress.of} className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary"><div className="h-full bg-primary transition-[width]" style={{ width: `${Math.round((100 * progress.done) / Math.max(1, progress.of))}%` }} /></div>
                <Button type="button" size="sm" variant="outline" onClick={() => abort.current?.abort()}>Oprește</Button>
              </div>
              <p className="text-[13px] text-muted-foreground">Lista de mai jos se completează pe măsură ce firmele sunt verificate. Păstrează pagina deschisă; dacă o închizi, căutarea continuă de unde a rămas când o pornești din nou.</p>
            </div>
          ) : <Button type="submit" size="lg">Caută automat</Button>}
        </form>
      </Panel>

      <Panel bodyClassName="p-0">
        <div className="flex flex-wrap items-end gap-3 p-4">
          <Field label="Județ" className="w-40"><NativeSelect empty="Toate" options={[...new Set([...stats.counties, ...(filters.county ? [filters.county] : [])])]} value={filters.county} onChange={(e) => go({ county: e.target.value })} /></Field>
          <Field label="Domeniu" className="w-48"><NativeSelect empty="Toate" options={INDUSTRY} value={filters.industry} onChange={(e) => go({ industry: e.target.value })} /></Field>
          <Field label="Situația site-ului" className="w-52"><NativeSelect empty="Oricare" options={WEB} value={filters.web} onChange={(e) => go({ web: e.target.value })} /></Field>
          <Field label="Nume, oraș sau telefon" className="w-52"><Input type="search" key={filters.q} defaultValue={filters.q} onBlur={(e) => e.target.value !== filters.q && go({ q: e.target.value })} onKeyDown={(e) => e.key === "Enter" && go({ q: e.currentTarget.value })} /></Field>
          <Button variant="ghost" className="text-muted-foreground" onClick={() => go({ list: filters.list ? "" : "ignored" })}>{filters.list ? "Înapoi la listă" : "Vezi ascunse"}</Button>
        </div>
        <div className="sticky top-14 z-10 flex min-h-13 flex-wrap items-center gap-2 border-y bg-card px-4 py-2">
          <label className="flex items-center gap-2"><Checkbox aria-label="Selectează toate de pe pagină" checked={rows.length > 0 && visible.length === rows.length} onCheckedChange={(v) => setChosen(new Set(v === true ? rows.map((r) => r.id) : []))} />
            <span className="tabular-nums">{visible.length ? `${visible.length} alese` : `${total.toLocaleString("ro-RO")} firme${filters.list ? " ascunse" : ", cele mai bune primele"}`}</span></label>
          {visible.length > 0 && <div className="ml-auto flex gap-2">
            <Button size="sm" variant="outline" disabled={busy} onClick={() => mark(visible.map((r) => r.id), filters.list ? "new" : "ignored")}>{filters.list ? "Readu în listă" : "Ascunde"}</Button>
            <Button size="sm" disabled={busy} onClick={() => take(visible.map((r) => r.id))}>Adaugă la „De sunat”</Button>
          </div>}
          {!visible.length && !filters.list && stats.pending > 0 && !progress && <span className="ml-auto text-[13px] text-muted-foreground">{stats.pending.toLocaleString("ro-RO")} încă neverificate. Pornește căutarea ca să continue.</span>}
        </div>
        {rows.length ? <ul className="divide-y">{rows.map((r) => (
          <ProspectLine key={r.id} row={r} checked={chosen.has(r.id)} open={open === r.id} busy={busy} onCheck={(v) => toggle(r.id, v)} onOpen={() => setOpen(open === r.id ? null : r.id)} onTake={() => take([r.id])} />
        ))}</ul> : <div className="px-4"><Empty>{filters.list ? "Nicio firmă ascunsă." : stats.total ? "Nicio firmă verificată pentru filtrele alese." : "Alege un județ și apasă „Caută automat”. În câteva secunde apar primele firme, ordonate după scor."}</Empty></div>}
        {pages > 1 && (
          <div className="flex items-center justify-between border-t px-4 py-3">
            {page > 1 ? <Button variant="outline" size="sm" asChild><Link href={href({ page: page - 1 })}>Înapoi</Link></Button> : <span />}
            <span className="text-[13px] tabular-nums text-muted-foreground">Pagina {page} din {pages}</span>
            {page < pages ? <Button variant="outline" size="sm" asChild><Link href={href({ page: page + 1 })}>Înainte</Link></Button> : <span />}
          </div>
        )}
      </Panel>
      <p className="text-xs text-muted-foreground">Firmele vin din <a className="underline underline-offset-2" href="https://docs.overturemaps.org/attribution/" target="_blank" rel="noopener noreferrer">Overture Maps</a>, un catalog public actualizat lunar. „Fără site” înseamnă că nu am găsit unul: înainte să suni, o căutare rapidă pe Google confirmă.</p>
    </div>
  );
}

function ProspectLine({ row: r, checked, open, busy, onCheck, onOpen, onTake }: { row: Row; checked: boolean; open: boolean; busy: boolean; onCheck: (v: boolean) => void; onOpen: () => void; onTake: () => void }) {
  const need = r.reasons.filter((x) => !isFit(x.key));
  const link = (url: string | null, text: string) => externalHref(url) && <a href={externalHref(url)!} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">{text}<ExternalLink aria-hidden className="size-3" /></a>;
  return (
    <li className={cn("px-4 py-3", checked && "bg-accent")}>
      <div className="flex items-start gap-3">
        <Checkbox className="mt-1" aria-label={`Alege ${r.name}`} checked={checked} onCheckedChange={(v) => onCheck(v === true)} />
        <div className="w-24 shrink-0"><Score value={r.score} className="text-base" /><p className="text-xs tabular-nums text-muted-foreground" title="Nevoie (maximum 70) și potrivire (maximum 30)">nevoie {r.need}/70</p></div>
        <div className="min-w-0 flex-1">
          <button type="button" aria-expanded={open} onClick={onOpen} className="flex max-w-full items-center gap-1 text-left font-medium hover:text-primary"><span className="break-words">{r.name}</span><ChevronDown aria-hidden className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} /></button>
          <p className="text-[13px] text-muted-foreground">{[label(INDUSTRY, r.industry), r.city ?? r.county].join(" · ")}</p>
          <p className="mt-1 text-[13px]">{need.length ? need.map((x) => SCORE_RULE[x.key] ?? x.key).join(" · ") : r.audit.state === "unknown" ? "Site-ul nu a putut fi verificat automat" : "Site bun, fără probleme evidente"}</p>
          <a href={`tel:${r.phone}`} className="font-medium tabular-nums hover:underline sm:hidden">{r.phone}</a>
        </div>
        <a href={`tel:${r.phone}`} className="hidden shrink-0 pt-0.5 font-medium tabular-nums hover:underline sm:block">{r.phone}</a>
        <Button size="sm" variant="outline" disabled={busy} className="shrink-0 max-sm:hidden" onClick={onTake} aria-label={`Adaugă ${r.name} la De sunat`}>Adaugă</Button>
      </div>
      {open && (
        <div className="mt-3 grid gap-4 border-t pt-3 sm:pl-7 md:grid-cols-2">
          <div className="space-y-2">
            {r.research && <><h3 className="text-[13px] font-medium">Ce a aflat Claude</h3><p className="whitespace-pre-wrap">{r.research}</p></>}
            {r.pitch && <><h3 className="text-[13px] font-medium">Cum poți începe discuția</h3><p>{r.pitch}</p></>}
            <p className="flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
              {link(r.website, "Site")}{link(r.facebook, "Facebook")}{link(r.instagram, "Instagram")}{link(r.platform_url, "Platformă")}
              {link(`https://www.google.com/search?q=${encodeURIComponent(`${r.name} ${r.city ?? r.county}`)}`, "Caută pe Google")}
            </p>
            {r.email && <p className="text-[13px]">Email: <a className="text-primary hover:underline" href={`mailto:${r.email}`}>{r.email}</a></p>}
          </div>
          <div>
            <h3 className="mb-1 text-[13px] font-medium">De ce {r.score} puncte</h3>
            <ul className="text-[13px]">{r.reasons.map((x) => <li key={x.key} className="flex justify-between gap-3 border-b py-1 last:border-0"><span className={cn(isFit(x.key) && "text-muted-foreground")}>{SCORE_RULE[x.key] ?? x.key}</span><span className="tabular-nums">+{x.points}</span></li>)}</ul>
            {r.checked_at && <p className="mt-1 text-xs text-muted-foreground">Verificat {dateTime(r.checked_at)}</p>}
          </div>
        </div>
      )}
    </li>
  );
}
