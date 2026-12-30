"use client";

import {
  DndContext, DragOverlay, KeyboardSensor, MouseSensor, TouchSensor, pointerWithin, rectIntersection, useDraggable, useDroppable, useSensor, useSensors,
  type Announcements,
} from "@dnd-kit/core";
import { MoreHorizontal } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { useDialogs } from "@/components/app/dialogs";
import { useTeam } from "@/components/app/team-context";
import { Avatar, Score, stageColor } from "@/components/bits";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { NativeSelect } from "@/components/ui/native-select";
import { STATUS, STATUSES, label } from "@/lib/constants";
import { dateTime, money } from "@/lib/format";
import { cn } from "@/lib/utils";

export type Card = {
  id: string; company_name: string; city: string | null; status: string; opportunity_score: number; score_manual: number | null;
  assigned_to: string | null; estimated_value: number | null; won_value: number | null; next_follow_up_at: string | null;
  stage_count: number; stage_value: number;
};

export function Board({ cards, assigned }: { cards: Card[]; assigned: string }) {
  const router = useRouter();
  const team = useTeam();
  const dialogs = useDialogs();
  const [, start] = React.useTransition();
  const [active, setActive] = React.useState<Card | null>(null);
  const [shown, moveOptimistic] = React.useOptimistic(cards, (list: Card[], m: { id: string; status: string }) =>
    list.map((c) => (c.id === m.id ? { ...c, status: m.status } : c)));
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
    useSensor(KeyboardSensor),
  );
  // La Câștigat/Pierdut se cer întâi detaliile, iar cardul se mută după confirmare.
  const move = (card: Card, target: string) => {
    if (target === card.status) return;
    // dialogul nu se poate deschide din interiorul unei tranziții în curs
    if (target === "won" || target === "lost") void dialogs.move(card, target);
    else start(async () => { moveOptimistic({ id: card.id, status: target }); await dialogs.move(card, target); });
  };
  const nameOf = (id: string | number) => cards.find((c) => c.id === id)?.company_name ?? "Cardul";
  const announcements: Announcements = {
    onDragStart: ({ active: a }) => `Ai ridicat ${nameOf(a.id)}.`,
    onDragOver: ({ active: a, over }) => (over ? `${nameOf(a.id)} este deasupra etapei ${label(STATUS, String(over.id))}.` : ""),
    onDragEnd: ({ active: a, over }) => (over ? `${nameOf(a.id)} a fost lăsat în ${label(STATUS, String(over.id))}.` : "Mutare anulată."),
    onDragCancel: () => "Mutare anulată.",
  };

  return (
    <>
      <NativeSelect aria-label="Responsabil" empty="Toți responsabilii" options={team.options()} value={assigned} wrapperClassName="mb-4 w-52"
        onChange={(e) => router.replace(e.target.value ? `/pipeline?assigned=${e.target.value}` : "/pipeline")} />
      <DndContext
        id="pipeline" sensors={sensors} collisionDetection={(a) => { const hit = pointerWithin(a); return hit.length ? hit : rectIntersection(a); }}
        accessibility={{ announcements, screenReaderInstructions: { draggable: "Apasă spațiu ca să ridici cardul, săgețile ca să îl muți și spațiu ca să îl lași. Sau folosește meniul cardului." } }}
        onDragStart={({ active: a }) => setActive(cards.find((c) => c.id === a.id) ?? null)}
        onDragCancel={() => setActive(null)}
        onDragEnd={({ active: a, over }) => { setActive(null); const card = shown.find((c) => c.id === a.id); if (card && over) move(card, String(over.id)); }}
      >
        <div className="relative -mx-3 flex gap-3 overflow-x-auto px-3 pb-3 sm:-mx-6 sm:px-6">
          {STATUSES.map((s) => {
            // totalurile vin din baza de date (și pentru cardurile neafișate); mutarea optimistă le ajustează
            const source = cards.find((c) => c.status === s);
            const list = shown.filter((c) => c.status === s);
            const delta = list.length - cards.filter((c) => c.status === s).length;
            return <Column key={s} status={s} cards={list} count={Number(source?.stage_count ?? 0) + delta} value={Number(source?.stage_value ?? 0)} onMove={move} />;
          })}
        </div>
        <DragOverlay dropAnimation={null}>{active && <CardView card={active} className="rotate-1 shadow-xl" />}</DragOverlay>
      </DndContext>
    </>
  );
}

function Column({ status, cards, count, value, onMove }: { status: string; cards: Card[]; count: number; value: number; onMove: (c: Card, s: string) => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <section aria-label={label(STATUS, status)} ref={setNodeRef}
      className={cn("flex w-[264px] shrink-0 flex-col rounded-lg bg-secondary/60 transition-colors", isOver && "bg-accent outline-2 outline-primary")}>
      <header className="rounded-t-lg border-t-[3px] px-3 pb-2 pt-2.5" style={{ borderTopColor: stageColor(status) }}>
        <h2 className="flex items-center justify-between font-semibold">{label(STATUS, status)}<span className="text-[13px] font-normal tabular-nums text-muted-foreground">{count}</span></h2>
        <p className="text-xs tabular-nums text-muted-foreground">{status === "lost" ? "\u00a0" : money(value)}</p>
      </header>
      <div className="flex max-h-[calc(100dvh-17rem)] min-h-40 flex-1 flex-col gap-2 overflow-y-auto px-2 pb-2">
        {cards.map((c) => <DraggableCard key={c.id} card={c} onMove={onMove} />)}
        {count > cards.length && <Link href={`/leads?status=${status}`} className="px-2 py-1.5 text-[13px] text-primary hover:underline">Încă {count - cards.length} în tabel</Link>}
      </div>
    </section>
  );
}

function DraggableCard({ card, onMove }: { card: Card; onMove: (c: Card, s: string) => void }) {
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({ id: card.id });
  return (
    <div ref={setNodeRef} {...listeners} {...attributes} role="group" aria-roledescription="card" aria-label={card.company_name} className={cn("touch-manipulation rounded-md", isDragging && "opacity-35")}>
      <CardView card={card} menu={
        <DropdownMenu>
          <DropdownMenuTrigger aria-label={`Mută ${card.company_name}`} onPointerDown={(e) => e.stopPropagation()} onMouseDown={(e) => e.stopPropagation()} onTouchStart={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}
            className="-mr-1 -mt-1 flex size-7 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-accent"><MoreHorizontal className="size-4" /></DropdownMenuTrigger>
          <DropdownMenuContent align="end" onKeyDown={(e) => e.stopPropagation()}>
            <DropdownMenuLabel>Mută în</DropdownMenuLabel>
            {STATUSES.filter((s) => s !== card.status).map((s) => (
              <DropdownMenuItem key={s} onSelect={() => onMove(card, s)}><span aria-hidden className="mr-2 size-2 rounded-full" style={{ background: stageColor(s) }} />{STATUS[s]}</DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      } />
    </div>
  );
}

function CardView({ card, menu, className }: { card: Card; menu?: React.ReactNode; className?: string }) {
  const { nameOf } = useTeam();
  const who = nameOf(card.assigned_to);
  const [now] = React.useState(() => Date.now());
  const overdue = card.next_follow_up_at !== null && Date.parse(card.next_follow_up_at) < now;
  const value = card.status === "won" ? card.won_value : card.estimated_value;
  return (
    <article className={cn("cursor-grab space-y-2 rounded-md border bg-card p-2.5", className)}>
      <div className="flex items-start justify-between gap-1">
        <div className="min-w-0">
          <Link href={`/leads/${card.id}`} draggable={false} className="block break-words font-medium leading-snug hover:text-primary">{card.company_name}</Link>
          <p className="text-xs text-muted-foreground">{card.city ?? "Fără oraș"}</p>
        </div>
        {menu}
      </div>
      <div className="flex items-center justify-between gap-2 text-[13px]">
        <Score value={card.opportunity_score} manual={card.score_manual !== null} />
        <span className="font-medium tabular-nums">{value == null ? "" : money(value)}</span>
      </div>
      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className={cn("tabular-nums", overdue && "font-medium text-bad")}>{card.next_follow_up_at ? `${overdue ? "Restant" : "Revenim"} ${dateTime(card.next_follow_up_at)}` : "Fără follow-up"}</span>
        {who ? <span title={who}><Avatar name={who} className="size-5 text-[9px]" /><span className="sr-only">{who}</span></span> : <span>Nealocat</span>}
      </div>
    </article>
  );
}
