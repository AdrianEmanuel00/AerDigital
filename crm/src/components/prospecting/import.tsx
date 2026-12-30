"use client";

import { Download, FileUp } from "lucide-react";
import Link from "next/link";
import Papa from "papaparse";
import * as React from "react";
import { toast } from "sonner";
import { run } from "@/components/app/dialogs";
import { useTeam } from "@/components/app/team-context";
import { Panel } from "@/components/bits";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { NativeSelect } from "@/components/ui/native-select";
import { checkImport, importRows, type RowCheck, type RowOutcome } from "@/lib/actions/import";
import { DUPLICATE_REASON, SOURCE, label } from "@/lib/constants";
import { IMPORT_FIELDS, autoMap, decodeCsv, toCsv, type ImportDefaults, type ImportField, type RawRow } from "@/lib/csv";
import { cn } from "@/lib/utils";

const BATCH = 200;
const MAX_ROWS = 5000;
type File_ = { name: string; encoding: string; headers: string[]; rows: Record<string, string>[] };
type Check = RowCheck & { inFile: number | null };

function download(name: string, rows: unknown[][]) {
  const url = URL.createObjectURL(new Blob([toCsv(rows)], { type: "text/csv;charset=utf-8" }));
  Object.assign(document.createElement("a"), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function CsvImport() {
  const team = useTeam();
  const [file, setFile] = React.useState<File_ | null>(null);
  const [map, setMap] = React.useState<Record<ImportField, string> | null>(null);
  const [defaults, setDefaults] = React.useState<ImportDefaults>({ source: "csv", assigned_to: "", no_website: false });
  const [checks, setChecks] = React.useState<Check[] | null>(null);
  const [force, setForce] = React.useState<Set<number>>(new Set());
  const [report, setReport] = React.useState<RowOutcome[] | null>(null);
  const [progress, setProgress] = React.useState<number | null>(null);
  const busy = progress !== null;

  const reset = () => { setFile(null); setMap(null); setChecks(null); setReport(null); setForce(new Set()); };
  async function open(f: globalThis.File | undefined) {
    if (!f) return;
    if (f.size > 10 * 1024 * 1024) return void toast.error("Fișierul depășește 10 MB.");
    const { text, encoding } = decodeCsv(await f.arrayBuffer());
    const parsed = Papa.parse<Record<string, string>>(text.replace(/^\ufeff/, ""), { header: true, skipEmptyLines: "greedy", transformHeader: (h, i) => h.trim() || `Coloana ${i + 1}` });
    const headers = parsed.meta.fields ?? [];
    if (!parsed.data.length || !headers.length) return void toast.error("Fișierul nu conține rânduri. Prima linie trebuie să fie capul de tabel.");
    if (parsed.data.length > MAX_ROWS) return void toast.error(`Fișierul are ${parsed.data.length} rânduri. Împarte-l în fișiere de cel mult ${MAX_ROWS}.`);
    reset();
    setFile({ name: f.name, encoding, headers, rows: parsed.data });
    setMap(autoMap(headers));
  }
  const raw = (): RawRow[] => file!.rows.map((r) => Object.fromEntries((Object.keys(IMPORT_FIELDS) as ImportField[]).filter((f) => map![f] && r[map![f]]).map((f) => [f, r[map![f]]!])));

  async function verify() {
    const rows = raw();
    const all: Check[] = [];
    const seen = new Map<string, number>();
    for (let i = 0; i < rows.length; i += BATCH) {
      setProgress(i / rows.length);
      const part = await run(checkImport(rows.slice(i, i + BATCH), defaults));
      if (!part) return setProgress(null);
      part.forEach((c, n) => {
        const inFile = c.keys.map((k) => seen.get(k)).find((x) => x !== undefined) ?? null;
        if (!c.error) c.keys.forEach((k) => { if (!seen.has(k)) seen.set(k, i + n); });
        all.push({ ...c, inFile });
      });
    }
    setChecks(all);
    setForce(new Set());
    setProgress(null);
  }
  async function start() {
    const rows = raw();
    const done: RowOutcome[] = [];
    for (let i = 0; i < rows.length; i += BATCH) {
      setProgress(i / rows.length);
      const part = await run(importRows(rows.slice(i, i + BATCH), defaults, rows.slice(i, i + BATCH).map((_, n) => force.has(i + n))));
      // loturile deja salvate rămân; restul apar în raport ca neimportate
      if (!part) { done.push(...rows.slice(i).map(() => ({ status: "rejected" as const, error: "Neprocesat: serverul nu a răspuns" }))); break; }
      done.push(...part);
    }
    setReport(done);
    setProgress(null);
  }

  if (report && file) {
    const count = (s: RowOutcome["status"]) => report.filter((r) => r.status === s).length;
    const left = report.map((r, i) => ({ r, i })).filter(({ r }) => r.status !== "imported");
    return (
      <Panel title="Raport import" className="max-w-4xl">
        <p className="text-base"><strong>{count("imported")}</strong> importate, <strong>{count("duplicate")}</strong> duplicate sărite, <strong>{count("rejected")}</strong> respinse, din {report.length} rânduri.</p>
        {left.length > 0 && <>
          <div className="mt-4 max-h-80 overflow-auto rounded-md border"><table className="w-full text-[13px]">
            <thead className="sticky top-0 bg-muted text-left text-xs text-muted-foreground"><tr><th className="px-3 py-2 font-medium">Rând</th><th className="px-3 font-medium">Companie</th><th className="px-3 font-medium">Motiv</th></tr></thead>
            <tbody>{left.slice(0, 500).map(({ r, i }) => <tr key={i} className="border-t"><td className="px-3 py-1.5 tabular-nums">{i + 2}</td><td className="px-3">{file.rows[i]![map!.company_name] || "—"}</td><td className="px-3">{r.status === "duplicate" ? `Duplicat cu ${r.name}` : r.status === "rejected" ? r.error : ""}</td></tr>)}</tbody>
          </table></div>
        </>}
        <div className="mt-4 flex flex-wrap gap-2">
          <Button asChild><Link href="/leads">Vezi lead-urile</Link></Button>
          {left.length > 0 && <Button variant="outline" onClick={() => download("randuri-neimportate.csv", [[...file.headers, "Motiv"], ...left.map(({ r, i }) => [...file.headers.map((h) => file.rows[i]![h]), r.status === "duplicate" ? `Duplicat cu ${r.name}` : r.status === "rejected" ? r.error : ""])])}><Download />Descarcă rândurile neimportate</Button>}
          <Button variant="ghost" onClick={reset}>Alt fișier</Button>
        </div>
      </Panel>
    );
  }
  if (!file || !map) {
    return (
      <Panel className="max-w-3xl" title="Alege fișierul CSV">
        <label onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void open(e.dataTransfer.files[0]); }}
          className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed px-4 py-10 text-center hover:border-primary has-focus-visible:border-primary">
          <FileUp className="size-6 text-muted-foreground" aria-hidden /><span className="font-medium">Trage fișierul aici sau apasă ca să îl alegi</span>
          <span className="text-[13px] text-muted-foreground">Separator virgulă, punct și virgulă sau tab. Diacriticele sunt recunoscute și din fișiere Excel vechi.</span>
          <input type="file" accept=".csv,.txt,text/csv" className="sr-only" onChange={(e) => { void open(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        <Button variant="outline" className="mt-4" onClick={() => download("model-import.csv", [Object.values(IMPORT_FIELDS)])}><Download />Descarcă un model gol</Button>
      </Panel>
    );
  }
  const issues = checks?.map((c, i) => ({ c, i })).filter(({ c }) => c.error || c.duplicate || c.inFile !== null || c.warnings.length) ?? [];
  const isDup = (c: Check) => !c.error && (c.duplicate !== null || c.inFile !== null);
  const ready = checks?.filter((c, i) => !c.error && (!isDup(c) || force.has(i))).length ?? 0;
  const change = (fn: () => void) => { fn(); setChecks(null); };
  return (
    <div className="max-w-5xl space-y-4">
      <Panel title={file.name} action={<Button variant="ghost" size="sm" onClick={reset} disabled={busy}>Alt fișier</Button>}>
        <p className="mb-4 text-muted-foreground">{file.rows.length} rânduri, codare {file.encoding}. Verifică ce coloană merge la ce câmp.</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(Object.keys(IMPORT_FIELDS) as ImportField[]).map((f) => (
            <Field key={f} label={IMPORT_FIELDS[f]} required={f === "company_name"} hint={map[f] ? `ex. ${(file.rows.find((r) => r[map[f]])?.[map[f]] ?? "gol").slice(0, 40)}` : undefined}>
              <NativeSelect empty="Nu importa" options={file.headers} value={map[f]} disabled={busy} className={cn(!map[f] && "text-muted-foreground")} onChange={(e) => change(() => setMap({ ...map, [f]: e.target.value }))} />
            </Field>
          ))}
        </div>
      </Panel>
      <Panel title="Pentru toate rândurile" bodyClassName="grid gap-4 sm:grid-cols-2">
        <Field label="Sursa, dacă lipsește din fișier"><NativeSelect options={SOURCE} value={defaults.source} disabled={busy} onChange={(e) => change(() => setDefaults({ ...defaults, source: e.target.value }))} /></Field>
        <Field label="Responsabil, dacă lipsește din fișier"><NativeSelect empty="Nealocat" options={team.options()} value={defaults.assigned_to} disabled={busy} onChange={(e) => change(() => setDefaults({ ...defaults, assigned_to: e.target.value }))} /></Field>
        <label className="flex items-start gap-2 sm:col-span-2"><Checkbox className="mt-0.5" checked={defaults.no_website} disabled={busy} onCheckedChange={(v) => change(() => setDefaults({ ...defaults, no_website: v === true }))} /><span>Firmele fără website în fișier chiar nu au website<span className="block text-[13px] text-muted-foreground">Bifează numai dacă lista a fost verificată. Altfel rămân „Neverificat” și nu primesc puncte.</span></span></label>
      </Panel>
      {checks && (
        <Panel title="Verificare">
          <p>{ready} rânduri gata de import, {checks.filter(isDup).length} posibile duplicate, {checks.filter((c) => c.error).length} cu erori.</p>
          {issues.length > 0 && <div className="mt-3 max-h-96 overflow-auto rounded-md border"><table className="w-full text-[13px]">
            <thead className="sticky top-0 bg-muted text-left text-xs text-muted-foreground"><tr><th className="px-3 py-2 font-medium">Rând</th><th className="px-3 font-medium">Companie</th><th className="px-3 font-medium">Observație</th><th className="px-3 font-medium">Importă oricum</th></tr></thead>
            <tbody>{issues.slice(0, 500).map(({ c, i }) => (
              <tr key={i} className="border-t align-top"><td className="px-3 py-2 tabular-nums">{i + 2}</td><td className="px-3 py-2">{file.rows[i]![map.company_name] || "—"}</td>
                <td className="px-3 py-2">
                  {c.error && <p className="text-bad">{c.error}</p>}
                  {!c.error && c.duplicate && <p className="text-warn">Există deja: <a href={`/leads/${c.duplicate.id}`} target="_blank" className="underline">{c.duplicate.name}</a> ({c.duplicate.reasons.map((r) => label(DUPLICATE_REASON, r)).join(", ")})</p>}
                  {!c.error && c.inFile !== null && <p className="text-warn">Se repetă în fișier, la rândul {c.inFile + 2}</p>}
                  {c.warnings.map((w) => <p key={w} className="text-muted-foreground">{w}; se folosește valoarea implicită</p>)}
                </td>
                <td className="px-3 py-2">{isDup(c) && <Checkbox aria-label={`Importă oricum rândul ${i + 2}`} checked={force.has(i)} onCheckedChange={(v) => setForce((s) => { const n = new Set(s); if (v === true) n.add(i); else n.delete(i); return n; })} />}</td></tr>
            ))}</tbody>
          </table></div>}
          {issues.length > 500 && <p className="mt-2 text-[13px] text-muted-foreground">Sunt afișate primele 500 de observații din {issues.length}.</p>}
        </Panel>
      )}
      <div className="flex items-center gap-3">
        {checks ? <Button onClick={start} disabled={busy || !ready}>Importă {ready} lead-uri</Button> : <Button onClick={verify} disabled={busy || !map.company_name}>Verifică fișierul</Button>}
        {busy && <span role="status" className="tabular-nums text-muted-foreground">Se lucrează… {Math.round(progress! * 100)}%</span>}
        {!map.company_name && <span className="text-[13px] text-bad">Alege coloana cu numele companiei.</span>}
      </div>
    </div>
  );
}
