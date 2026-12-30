"use client";

import * as React from "react";
import { num } from "@/lib/format";
import { cn } from "@/lib/utils";

type Series = { key: string; label: string; color: string };
type Point = { label: string; values: Record<string, number> };

const niceMax = (v: number) => {
  if (v <= 4) return 4;
  const step = 10 ** Math.floor(Math.log10(v));
  const top = [1, 2, 4, 5, 8, 10].map((m) => m * step).find((m) => m >= v)!;
  return top % 2 ? top + 1 : top;
};

/** Coloane pe zile (una sau mai multe serii suprapuse), cu valori la hover/focus și tabel echivalent. */
export function DayColumns({ title, series, points, empty }: { title: string; series: Series[]; points: Point[]; empty: string }) {
  const [at, setAt] = React.useState<number | null>(null);
  const total = (p: Point) => series.reduce((s, x) => s + (p.values[x.key] ?? 0), 0);
  const all = points.reduce((s, p) => s + total(p), 0);
  if (!all) return <p className="py-8 text-muted-foreground">{empty}</p>;
  const max = niceMax(Math.max(...points.map(total)));
  const p = at === null ? null : points[at]!;
  return (
    <figure>
      <div className="mb-3 flex min-h-5 flex-wrap items-center gap-x-4 gap-y-1 text-[13px]">
        {series.length > 1 && series.map((s) => (
          <span key={s.key} className="inline-flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-[3px]" style={{ background: s.color }} />{s.label}{p && <strong className="tabular-nums">{p.values[s.key]}</strong>}</span>
        ))}
        <span className="ml-auto tabular-nums text-muted-foreground">{p ? <>{p.label}: <strong className="text-foreground">{total(p)}</strong></> : `Total ${num(all)}`}</span>
      </div>
      <div className="relative h-40 pl-7">
        {[1, 0.5, 0].map((f) => (
          <div key={f} aria-hidden className="absolute inset-x-0 flex items-center" style={{ top: `${(1 - f) * 100}%` }}>
            <span className="w-7 -translate-y-1/2 text-[11px] leading-none tabular-nums text-muted-foreground">{max * f}</span>
            <span className="absolute left-7 right-0 h-px" style={{ background: "var(--chart-grid)" }} />
          </div>
        ))}
        <div className="relative flex h-full items-end" onMouseLeave={() => setAt(null)}>
          {points.map((d, i) => (
            <button key={d.label} type="button" tabIndex={i === points.length - 1 ? 0 : -1} aria-label={`${d.label}: ${series.map((s) => `${d.values[s.key]} ${s.label.toLowerCase()}`).join(", ")}`}
              onMouseEnter={() => setAt(i)} onFocus={() => setAt(i)} onBlur={() => setAt(null)} onClick={() => setAt(i)}
              onKeyDown={(e) => {
                const next = e.key === "ArrowLeft" ? e.currentTarget.previousElementSibling : e.key === "ArrowRight" ? e.currentTarget.nextElementSibling : null;
                (next as HTMLElement | null)?.focus();
              }}
              className={cn("flex h-full min-w-0 flex-1 cursor-default flex-col-reverse items-center gap-[2px] rounded-sm", at === i && "bg-foreground/5")}>
              {series.filter((s) => d.values[s.key]).map((s, n, shown) => (
                <span key={s.key} className={cn("w-[62%] max-w-5", n === shown.length - 1 && "rounded-t-[4px]")} style={{ background: s.color, height: `${(d.values[s.key]! / max) * 100}%` }} />
              ))}
            </button>
          ))}
        </div>
      </div>
      <div aria-hidden className="mt-1.5 flex justify-between pl-7 text-[11px] text-muted-foreground"><span>{points[0]!.label}</span><span>{points[Math.floor(points.length / 2)]!.label}</span><span>{points.at(-1)!.label}</span></div>
      <details className="mt-2 text-[13px]">
        <summary className="w-fit text-muted-foreground hover:text-foreground">Vezi ca tabel</summary>
        <div className="mt-2 max-h-56 overflow-y-auto">
          <table className="w-full tabular-nums"><caption className="sr-only">{title}</caption>
            <thead><tr className="text-left text-muted-foreground"><th className="py-1 font-medium">Ziua</th>{series.map((s) => <th key={s.key} className="py-1 text-right font-medium">{s.label}</th>)}</tr></thead>
            <tbody>{points.map((d) => <tr key={d.label} className="border-t"><td className="py-1">{d.label}</td>{series.map((s) => <td key={s.key} className="py-1 text-right">{d.values[s.key]}</td>)}</tr>)}</tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
