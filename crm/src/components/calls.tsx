"use client";

import { Phone } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { run, useDialogs } from "@/components/app/dialogs";
import { Score } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { logActivity } from "@/lib/actions/work";
import { INDUSTRY, OUTCOME, STATUS, label } from "@/lib/constants";
import { dateTime, inDays, toLocalInput } from "@/lib/format";
import { cn } from "@/lib/utils";

export type CallRow = {
  id: string; company_name: string; city: string | null; county: string | null; industry: string | null; phone: string | null; status: string; opportunity_score: number; score_manual: number | null;
  finder: { pitch?: string | null } | null; digital_need: string | null; estimated_value: number | null; assigned_to: string | null; next_follow_up_at: string | null; next_step: string | null;
  calls: number; last_call_at: string | null; last_outcome: string | null; last_details: string | null;
};

export function CallTable({ rows, tab }: { rows: CallRow[]; tab: string }) {
  const past = tab !== "todo";
  return (
    <div className="overflow-x-auto rounded-lg border bg-card">
      <table className="w-full text-left">
        <thead className="max-md:sr-only"><tr className="border-b text-xs text-muted-foreground">
          <th className="px-4 py-2.5 font-medium">Firmă</th><th className="px-3 font-medium">Scor</th><th className="px-3 font-medium">{past ? "Ce s-a discutat" : "De ce o suni"}</th>
          {past && <th className="px-3 font-medium">Ultimul apel</th>}{(tab === "callback" || tab === "no_answer") && <th className="px-3 font-medium">Revenim</th>}<th className="px-4 text-right font-medium">Apel</th>
        </tr></thead>
        <tbody>{rows.map((r) => <CallLine key={r.id} row={r} past={past} callback={tab === "callback" || tab === "no_answer"} closed={tab === "closed"} />)}</tbody>
      </table>
    </div>
  );
}

function CallLine({ row: r, past, callback, closed }: { row: CallRow; past: boolean; callback: boolean; closed: boolean }) {
  const dialogs = useDialogs();
  const [busy, start] = React.useTransition();
  const [now] = React.useState(() => Date.now());
  const lead = { id: r.id, company_name: r.company_name, status: r.status, estimated_value: r.estimated_value, assigned_to: r.assigned_to };
  const late = r.next_follow_up_at !== null && Date.parse(r.next_follow_up_at) < now;
  const cell = "px-3 py-3 align-top max-md:block max-md:px-4 max-md:py-1";
  const noAnswer = () => start(async () => {
    await run(logActivity(r.id, { type: "call", happened_at: toLocalInput(new Date().toISOString()), outcome: "no_answer", summary: "Apel fără răspuns", details: "", follow_up_at: inDays(1) }), "Notat. Revenim mâine.");
  });
  return (
    <tr className="border-b last:border-0 max-md:block max-md:py-2">
      <td className={cn(cell, "md:pl-4")}>
        <Link href={`/leads/${r.id}`} className="font-medium hover:text-primary hover:underline">{r.company_name}</Link>
        <p className="text-[13px] text-muted-foreground">{[r.industry && label(INDUSTRY, r.industry), r.city ?? r.county].filter(Boolean).join(" · ")}</p>
        {r.phone ? <a href={`tel:${r.phone.replace(/[^\d+]/g, "")}`} className="mt-0.5 inline-flex items-center gap-1.5 font-medium tabular-nums text-primary hover:underline"><Phone aria-hidden className="size-3.5" />{r.phone}</a> : <span className="text-[13px] text-warn">Fără telefon</span>}
      </td>
      <td className={cell}><Score value={r.opportunity_score} manual={r.score_manual !== null} /></td>
      <td className={cn(cell, "md:max-w-md")}>
        {past ? <>
          <p className="font-medium">{closed ? label(STATUS, r.status) : r.last_outcome ? label(OUTCOME, r.last_outcome) : "Fără rezultat notat"}</p>
          {r.last_details && <p className="line-clamp-3 whitespace-pre-wrap text-[13px]">{r.last_details}</p>}
          {r.next_step && <p className="text-[13px] text-muted-foreground">Urmează: {r.next_step}</p>}
        </> : <>
          <p>{r.digital_need ?? "Fără motiv notat"}</p>
          {r.finder?.pitch && <details className="mt-1 text-[13px]"><summary className="cursor-pointer text-primary">Cum poți începe</summary><p className="mt-1 text-muted-foreground">{r.finder.pitch}</p></details>}
        </>}
      </td>
      {past && <td className={cn(cell, "whitespace-nowrap text-[13px] tabular-nums")}>{dateTime(r.last_call_at)}{r.calls > 1 && <p className="text-muted-foreground">{r.calls} discuții</p>}</td>}
      {callback && <td className={cn(cell, "whitespace-nowrap text-[13px] tabular-nums", late && "font-medium text-bad")}>{dateTime(r.next_follow_up_at)}{late && <p>de sunat acum</p>}</td>}
      <td className={cn(cell, "md:pr-4")}>
        <div className="flex flex-wrap gap-2 md:justify-end">
          {!closed && <Button size="sm" variant="outline" disabled={busy} onClick={noAnswer} aria-label={`${r.company_name}: nu a răspuns`}>Nu a răspuns</Button>}
          <Button size="sm" onClick={() => dialogs.feedback(lead)} aria-label={`${r.company_name}: am vorbit`}>Am vorbit</Button>
        </div>
      </td>
    </tr>
  );
}
