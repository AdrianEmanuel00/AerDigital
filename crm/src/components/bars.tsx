import Link from "next/link";

/** Bare orizontale cu valoarea la capăt; eticheta stă pe rând, deci nu depinde de culoare. */
export function Bars({ rows, color = "var(--chart-1)", format = (v) => String(v) }: {
  rows: { key: string; label: string; value: number; color?: string; href?: string; title?: string }[]; color?: string; format?: (v: number) => string;
}) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-2">
      {rows.map((r) => (
        <li key={r.key} className="grid grid-cols-[minmax(6.5rem,9.5rem)_1fr] items-center gap-3 text-[13px]" title={r.title}>
          {r.href ? <Link href={r.href} className="truncate hover:text-primary hover:underline">{r.label}</Link> : <span className="truncate">{r.label}</span>}
          <span className="flex items-center gap-2 pr-16">
            <span aria-hidden className="h-3.5 shrink-0 rounded-r-[4px]" style={{ width: `${(r.value / max) * 100}%`, minWidth: r.value ? 3 : 1, background: r.value ? (r.color ?? color) : "var(--border)" }} />
            <span className="whitespace-nowrap font-medium tabular-nums">{format(r.value)}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
