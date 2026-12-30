import { Flame, Snowflake, Sun } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { PRIORITY, STATUS, TIER, label, tierOf } from "@/lib/constants";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";

export const stageColor = (status: string) => `var(--stage-${status})`;

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border bg-card px-2 py-0.5 text-xs font-medium", className)}>
      <span aria-hidden className="size-2 rounded-full" style={{ background: stageColor(status) }} />
      {label(STATUS, status)}
    </span>
  );
}

const TIER_ICON = { hot: Flame, warm: Sun, low: Snowflake };
const TIER_TEXT = { hot: "text-bad", warm: "text-warn", low: "text-muted-foreground" };
export function Score({ value, manual, className }: { value: number; manual?: boolean; className?: string }) {
  const tier = tierOf(value);
  const Icon = TIER_ICON[tier];
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap tabular-nums", className)} title={manual ? "Scor ajustat manual" : "Scor calculat automat"}>
      <Icon aria-hidden className={cn("size-3.5", TIER_TEXT[tier])} />
      <span className="font-semibold">{value}</span>
      <span className={cn("text-[11px] font-medium", TIER_TEXT[tier])}>{TIER[tier]}</span>
      {manual && <span className="rounded bg-secondary px-1 text-[10px] font-medium text-secondary-foreground">manual</span>}
    </span>
  );
}

export function PriorityLabel({ value }: { value: string }) {
  const bars = value === "high" ? 3 : value === "medium" ? 2 : 1;
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span aria-hidden className="flex items-end gap-px">
        {[1, 2, 3].map((n) => (
          <span key={n} className={cn("w-[3px] rounded-[1px]", n <= bars ? (value === "high" ? "bg-bad" : "bg-foreground/70") : "bg-border")} style={{ height: 3 + n * 3 }} />
        ))}
      </span>
      {label(PRIORITY, value)}
    </span>
  );
}

const HUES = [199, 262, 32, 156, 340];
/** Culoarea ține de persoană, nu de poziția în listă. */
const hueOf = (s: string) => HUES[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % HUES.length];
export function Avatar({ name, className, online }: { name: string; className?: string; online?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn("relative inline-flex size-6 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold text-white", className)}
      style={{ background: `hsl(${hueOf(name)} 55% 36%)` }}
    >
      {initials(name)}
      {online && <span className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border-2 border-card bg-emerald-500" />}
    </span>
  );
}

export function Person({ name }: { name: string | undefined }) {
  return name ? (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap"><Avatar name={name} className="size-5 text-[9px]" />{name}</span>
  ) : (
    <span className="text-muted-foreground">Nealocat</span>
  );
}

export function PageHeader({ title, description, children }: { title: string; description?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-muted-foreground">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export function Panel({ title, action, className, bodyClassName, children }: {
  title?: string; action?: React.ReactNode; className?: string; bodyClassName?: string; children: React.ReactNode;
}) {
  return (
    <section className={cn("min-w-0 rounded-lg border bg-card", className)}>
      {title && (
        <div className="flex min-h-11 items-center justify-between gap-2 px-4 pt-3">
          <h2 className="text-[15px] font-semibold">{title}</h2>
          {action}
        </div>
      )}
      <div className={cn("p-4", bodyClassName)}>{children}</div>
    </section>
  );
}

export function Empty({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3 py-4 text-muted-foreground">
      <p>{children}</p>
      {action}
    </div>
  );
}

export function TextLink({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  return <Link href={href} className={cn("font-medium text-foreground underline-offset-4 hover:text-primary hover:underline", className)}>{children}</Link>;
}
