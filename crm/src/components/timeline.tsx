import {
  ArrowRightLeft, CalendarCheck, FileText, Mail, MessageCircle, MessagesSquare, Phone, Repeat, Sparkles, StickyNote, Users,
} from "lucide-react";
import Link from "next/link";
import * as C from "@/lib/constants";
import { dateTime } from "@/lib/format";

export type TimelineItem = {
  kind: string | null; id: string | null; lead_id: string | null; company_name: string | null; at: string | null; actor_id: string | null;
  subtype: string | null; is_feedback: boolean | null; outcome: string | null; summary: string | null; details: string | null; previous_status: string | null;
};
const ICONS: Record<string, typeof Phone> = {
  call: Phone, email: Mail, whatsapp: MessageCircle, social: MessagesSquare, meeting: Users, proposal: FileText, follow_up: Repeat, note: StickyNote, other: Sparkles,
};

function describe(i: TimelineItem) {
  if (i.kind === "lead_created") return { icon: Sparkles, title: "Lead adăugat", extra: i.subtype !== "new" ? `Etapa: ${C.label(C.STATUS, i.subtype)}` : null };
  if (i.kind === "status") {
    return {
      icon: ArrowRightLeft,
      title: i.subtype === "won" ? "Client câștigat" : `${C.label(C.STATUS, i.previous_status)} → ${C.label(C.STATUS, i.subtype)}`,
      extra: i.outcome ? `Motiv: ${C.label(C.LOST_REASON, i.outcome)}` : null,
    };
  }
  if (i.kind === "meeting_planned") return { icon: CalendarCheck, title: "Întâlnire programată", extra: `${i.summary}, ${dateTime(i.details)}` };
  return {
    icon: ICONS[i.subtype ?? "other"] ?? Sparkles,
    title: C.label(C.ACTIVITY_TYPE, i.subtype),
    extra: [i.is_feedback ? null : i.summary, i.outcome && `Rezultat: ${C.label(C.OUTCOME, i.outcome)}`].filter(Boolean).join(" · ") || null,
  };
}

export function Timeline({ items, names, showCompany, compact }: {
  items: TimelineItem[]; names: Record<string, string>; showCompany?: boolean; compact?: boolean;
}) {
  return (
    <ol className="relative">
      {items.map((i, n) => {
        const { icon: Icon, title, extra } = describe(i);
        return (
          <li key={`${i.kind}-${i.id}`} className="relative flex gap-3 pb-4 last:pb-0">
            {n < items.length - 1 && <span aria-hidden className="absolute bottom-0 left-3.5 top-7 w-px bg-border" />}
            <span aria-hidden className="flex size-7 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground"><Icon className="size-3.5" /></span>
            <div className="min-w-0 flex-1 pt-1">
              <p className="break-words">
                {showCompany && <><Link href={`/leads/${i.lead_id}`} className="font-medium hover:text-primary hover:underline">{i.company_name}</Link>{" · "}</>}
                <span className={showCompany ? "" : "font-medium"}>{title}</span>
              </p>
              {extra && <p className="break-words text-[13px]">{extra}</p>}
              {!compact && i.kind === "activity" && i.details && <p className="mt-1 whitespace-pre-wrap break-words text-[13px] text-muted-foreground">{i.details}</p>}
              <p className="mt-0.5 text-xs text-muted-foreground">{(i.actor_id && names[i.actor_id]) ?? "Sistem"} · <time dateTime={i.at ?? undefined}>{dateTime(i.at)}</time></p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
