"use client";

import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Columns3, MoreHorizontal } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { run, useDialogs } from "@/components/app/dialogs";
import { useTeam } from "@/components/app/team-context";
import { Person, PriorityLabel, Score, StatusBadge } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { NativeSelect } from "@/components/ui/native-select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { saveLeadColumns } from "@/lib/actions/leads";
import * as C from "@/lib/constants";
import { date, dateTime, externalHref, money } from "@/lib/format";
import { cn } from "@/lib/utils";

export type LeadRow = {
  id: string; company_name: string; industry: string | null; city: string | null; county: string | null; website: string | null;
  website_status: string; phone: string | null; email: string | null; contact_name: string | null; source: string;
  opportunity_score: number; score_manual: number | null; priority: string; status: string; assigned_to: string | null;
  last_activity_at: string | null; next_follow_up_at: string | null; follow_up_overdue: boolean | null; estimated_value: number | null; created_at: string;
};
type Column = { label: string; sort?: string; right?: boolean; cell: (r: LeadRow, nameOf: (id: string | null) => string | undefined) => React.ReactNode };

const dash = <span className="text-muted-foreground">—</span>;
export function FollowUp({ at, overdue }: { at: string | null; overdue: boolean | null }) {
  if (!at) return dash;
  return <span className={cn("whitespace-nowrap tabular-nums", overdue && "font-medium text-bad")}>{dateTime(at)}{overdue && <span className="block text-xs">restant</span>}</span>;
}
const Website = ({ r }: { r: LeadRow }) => {
  const href = externalHref(r.website);
  if (href) return <a href={href} target="_blank" rel="noopener noreferrer" className="block max-w-44 truncate text-primary hover:underline">{r.website!.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}</a>;
  return <span className={r.website_status === "none" ? "whitespace-nowrap font-medium" : "text-muted-foreground"}>{C.label(C.WEBSITE_STATUS, r.website_status)}</span>;
};

const COLUMNS: Record<string, Column> = {
  industry: { label: "Domeniu", sort: "industry", cell: (r) => <span className="whitespace-nowrap">{C.label(C.INDUSTRY, r.industry)}</span> },
  city: { label: "Oraș", sort: "city", cell: (r) => r.city ?? dash },
  county: { label: "Județ", sort: "county", cell: (r) => r.county ?? dash },
  website: { label: "Website", sort: "website", cell: (r) => <Website r={r} /> },
  phone: { label: "Telefon", sort: "phone", cell: (r) => (r.phone ? <a href={`tel:${r.phone.replace(/[^\d+]/g, "")}`} className="whitespace-nowrap tabular-nums hover:underline">{r.phone}</a> : dash) },
  email: { label: "Email", sort: "email", cell: (r) => (r.email ? <a href={`mailto:${r.email}`} className="block max-w-48 truncate hover:underline">{r.email}</a> : dash) },
  contact_name: { label: "Persoană de contact", sort: "contact_name", cell: (r) => r.contact_name ?? dash },
  source: { label: "Sursa", sort: "source", cell: (r) => <span className="whitespace-nowrap">{C.label(C.SOURCE, r.source)}</span> },
  opportunity_score: { label: "Scor", sort: "opportunity_score", cell: (r) => <Score value={r.opportunity_score} manual={r.score_manual !== null} /> },
  priority: { label: "Prioritate", cell: (r) => <PriorityLabel value={r.priority} /> },
  status: { label: "Status", sort: "status", cell: (r) => <StatusBadge status={r.status} /> },
  assigned_to: { label: "Responsabil", cell: (r, nameOf) => <Person name={nameOf(r.assigned_to)} /> },
  last_activity_at: { label: "Ultima interacțiune", sort: "last_activity_at", cell: (r) => <span className="whitespace-nowrap tabular-nums">{date(r.last_activity_at)}</span> },
  next_follow_up_at: { label: "Următorul follow-up", sort: "next_follow_up_at", cell: (r) => <FollowUp at={r.next_follow_up_at} overdue={r.follow_up_overdue} /> },
  estimated_value: { label: "Valoare estimată", sort: "estimated_value", right: true, cell: (r) => <span className="whitespace-nowrap tabular-nums">{money(r.estimated_value)}</span> },
  created_at: { label: "Data adăugării", sort: "created_at", cell: (r) => <span className="tabular-nums">{date(r.created_at)}</span> },
};
const DEFAULT = ["status", "opportunity_score", "city", "industry", "website", "phone", "assigned_to", "next_follow_up_at", "estimated_value",
  "priority", "contact_name", "email", "source", "last_activity_at", "county", "created_at"].map((id) => ({ id, visible: true }));

type ColumnPref = { id: string; visible: boolean };
/** Preferința salvată, completată cu coloanele apărute ulterior în aplicație. */
const merge = (saved: ColumnPref[] | undefined) => {
  const known = (saved ?? []).filter((c) => COLUMNS[c.id]);
  return [...known, ...DEFAULT.filter((d) => !known.some((k) => k.id === d.id))];
};

export function LeadsTable({ rows, total, paging, columns: saved }: {
  rows: LeadRow[]; total: number; columns?: ColumnPref[];
  paging: { sort: string; dir: "asc" | "desc"; size: number; page: number };
}) {
  const router = useRouter();
  const params = useSearchParams();
  const { nameOf } = useTeam();
  const dialogs = useDialogs();
  const [columns, setColumns] = React.useState(() => merge(saved));
  const pages = Math.max(1, Math.ceil(total / paging.size));

  const href = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => next.set(k, v));
    return `/leads?${next}`;
  };
  const store = (next: ColumnPref[]) => { setColumns(next); void run(saveLeadColumns(next)); };
  const shift = (i: number, by: number) => {
    const next = [...columns];
    const [c] = next.splice(i, 1);
    next.splice(i + by, 0, c!);
    store(next);
  };
  const visible = columns.filter((c) => c.visible);
  const head = (id: string, { label, sort, right }: { label: string; sort?: string; right?: boolean }) => {
    const active = paging.sort === sort;
    return (
      <th key={id} scope="col" aria-sort={active ? (paging.dir === "asc" ? "ascending" : "descending") : undefined}
        className={cn("h-9 whitespace-nowrap border-b bg-muted px-3 text-left text-xs font-medium text-muted-foreground", right && "text-right", id === "company_name" && "sticky left-0 z-[1]")}>
        {sort ? (
          <Link href={href({ sort, dir: active && paging.dir === "asc" ? "desc" : active ? "asc" : sort === "company_name" ? "asc" : "desc", page: "1" })} replace scroll={false}
            className={cn("inline-flex items-center gap-1 hover:text-foreground", active && "text-foreground")}>
            {label}{active && (paging.dir === "asc" ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}
          </Link>
        ) : label}
      </th>
    );
  };

  return (
    <div className="rounded-lg border bg-card">
      <div className="hidden overflow-x-auto rounded-t-lg md:block">
        <table className="w-full border-separate border-spacing-0">
          <thead><tr>
            {head("company_name", { label: "Companie", sort: "company_name" })}
            {visible.map((c) => head(c.id, COLUMNS[c.id]!))}
            <th className="border-b bg-muted"><span className="sr-only">Acțiuni</span></th>
          </tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="group cursor-pointer" onClick={(e) => { if (!(e.target as HTMLElement).closest("a,button,[role=menuitem]") && !getSelection()?.toString()) router.push(`/leads/${r.id}`); }}>
                <td className="sticky left-0 z-[1] max-w-64 border-b bg-card px-3 py-2.5 group-hover:bg-muted">
                  <Link href={`/leads/${r.id}`} className="block truncate font-medium hover:text-primary">{r.company_name}</Link>
                </td>
                {visible.map((c) => <td key={c.id} className={cn("border-b px-3 py-2.5 group-hover:bg-muted", COLUMNS[c.id]!.right && "text-right")}>{COLUMNS[c.id]!.cell(r, nameOf)}</td>)}
                <td className="border-b px-2 group-hover:bg-muted">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="size-8" aria-label={`Acțiuni pentru ${r.company_name}`}><MoreHorizontal /></Button></DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => dialogs.feedback(r)}>Înregistrează feedback</DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => dialogs.activity(r)}>Adaugă activitate</DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => dialogs.task(r)}>Creează task</DropdownMenuItem>
                      <DropdownMenuItem asChild><Link href={`/leads/${r.id}/edit`}>Editează</Link></DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="divide-y md:hidden">
        {rows.map((r) => (
          <li key={r.id}>
            <Link href={`/leads/${r.id}`} className="block space-y-1.5 px-3 py-3">
              <span className="flex items-start justify-between gap-2"><span className="font-medium">{r.company_name}</span><Score value={r.opportunity_score} manual={r.score_manual !== null} /></span>
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted-foreground"><StatusBadge status={r.status} className="text-foreground" />{r.city}<span>{money(r.estimated_value)}</span></span>
              {r.next_follow_up_at && <span className={cn("block text-[13px]", r.follow_up_overdue ? "font-medium text-bad" : "text-muted-foreground")}>Follow-up {dateTime(r.next_follow_up_at)}{r.follow_up_overdue && ", restant"}</span>}
            </Link>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-2 px-3 py-2 text-[13px] text-muted-foreground">
        <Popover>
          <PopoverTrigger asChild><Button variant="ghost" size="sm" className="max-md:hidden"><Columns3 />Coloane</Button></PopoverTrigger>
          <PopoverContent align="start" className="max-h-[60vh] w-72 overflow-y-auto p-2">
            <ul>
              {columns.map((c, i) => (
                <li key={c.id} className="flex items-center gap-2 rounded px-1.5 py-1 hover:bg-accent">
                  <Checkbox id={`col-${c.id}`} checked={c.visible} onCheckedChange={(v) => store(columns.map((x) => (x.id === c.id ? { ...x, visible: v === true } : x)))} />
                  <label htmlFor={`col-${c.id}`} className="flex-1 text-foreground">{COLUMNS[c.id]!.label}</label>
                  <button aria-label={`Mută ${COLUMNS[c.id]!.label} mai în față`} disabled={i === 0} onClick={() => shift(i, -1)} className="rounded p-1 hover:bg-card disabled:opacity-25"><ArrowUp className="size-3.5" /></button>
                  <button aria-label={`Mută ${COLUMNS[c.id]!.label} mai în spate`} disabled={i === columns.length - 1} onClick={() => shift(i, 1)} className="rounded p-1 hover:bg-card disabled:opacity-25"><ArrowDown className="size-3.5" /></button>
                </li>
              ))}
            </ul>
            <Button variant="ghost" size="sm" className="mt-1 w-full" onClick={() => store(DEFAULT)}>Revino la ordinea inițială</Button>
          </PopoverContent>
        </Popover>
        <span className="ml-auto tabular-nums">{(paging.page - 1) * paging.size + 1}–{Math.min(total, paging.page * paging.size)} din {total}</span>
        <NativeSelect aria-label="Rânduri pe pagină" className="h-8 md:text-[13px]" wrapperClassName="w-20" options={["25", "50", "100"]} value={String(paging.size)}
          onChange={(e) => router.replace(href({ size: e.target.value, page: "1" }))} />
        <Button variant="outline" size="icon" className="size-8" aria-label="Pagina anterioară" disabled={paging.page <= 1} onClick={() => router.push(href({ page: String(paging.page - 1) }))}><ChevronLeft /></Button>
        <Button variant="outline" size="icon" className="size-8" aria-label="Pagina următoare" disabled={paging.page >= pages} onClick={() => router.push(href({ page: String(paging.page + 1) }))}><ChevronRight /></Button>
      </div>
    </div>
  );
}
