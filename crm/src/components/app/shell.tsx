"use client";

import {
  Activity, BarChart3, Bell, Building2, CheckSquare, KanbanSquare, LayoutDashboard, LogOut, Menu, Moon, Plus, Radar, Search, Settings, Sun, Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import * as React from "react";
import { Avatar, StatusBadge } from "@/components/bits";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { logout } from "@/lib/actions/auth";
import { searchLeads, type SearchHit } from "@/lib/actions/leads";
import { markNotificationsRead } from "@/lib/actions/work";
import { ROLE } from "@/lib/constants";
import { dateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { run, useDialogs } from "./dialogs";
import { Logo } from "./logo";
import { useLive } from "./realtime";
import { useTeam } from "./team-context";

const NAV = [
  [{ href: "/dashboard", label: "Dashboard", icon: LayoutDashboard }],
  [
    { href: "/prospecting", label: "Prospectare", icon: Radar },
    { href: "/leads", label: "Lead-uri", icon: Building2 },
    { href: "/pipeline", label: "Pipeline", icon: KanbanSquare },
  ],
  [
    { href: "/tasks", label: "Task-uri", icon: CheckSquare },
    { href: "/activities", label: "Activitate", icon: Activity },
    { href: "/reports", label: "Rapoarte", icon: BarChart3 },
  ],
  [
    { href: "/team", label: "Echipă", icon: Users },
    { href: "/settings", label: "Setări", icon: Settings },
  ],
];

function Nav({ overdue, onNavigate }: { overdue: number; onNavigate?: () => void }) {
  const path = usePathname();
  return (
    <nav aria-label="Navigare principală" className="flex flex-1 flex-col gap-4 overflow-y-auto px-3 py-4">
      {NAV.map((group, i) => (
        <ul key={i} className="space-y-0.5">
          {group.map(({ href, label, icon: Icon }) => {
            const active = path === href || path.startsWith(`${href}/`);
            return (
              <li key={href}>
                <Link
                  href={href} onClick={onNavigate} aria-current={active ? "page" : undefined}
                  className={cn("flex h-9 items-center gap-2.5 rounded-md px-2.5 transition-colors",
                    active ? "bg-side-active font-medium text-white" : "hover:bg-side-active/60 hover:text-white")}
                >
                  <Icon className={cn("size-4", active && "text-brand")} aria-hidden />
                  {label}
                  {href === "/tasks" && overdue > 0 && (
                    <span className="ml-auto rounded bg-red-500/20 px-1.5 text-xs font-medium tabular-nums text-red-300" title="Task-uri întârziate">{overdue}</span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      ))}
    </nav>
  );
}

function Team() {
  const { members, userId } = useTeam();
  const { people, connected } = useLive();
  return (
    <div className="border-t border-side-border px-5 py-4 text-[13px]">
      <ul className="space-y-2">
        {members.filter((m) => m.active).map((m) => {
          const online = people.some((p) => p.user_id === m.id);
          return (
            <li key={m.id} className="flex items-center gap-2">
              <Avatar name={m.name} online={online} />
              <span className="truncate">{m.name}{m.id === userId && " (tu)"}</span>
              <span className="sr-only">{online ? "online" : "offline"}</span>
            </li>
          );
        })}
      </ul>
      <p role="status" className={cn("mt-3 text-xs", connected ? "opacity-70" : "text-amber-300")}>
        {connected ? "Sincronizat în timp real" : "Se conectează…"}
      </p>
    </div>
  );
}

function GlobalSearch() {
  const router = useRouter();
  const [q, setQ] = React.useState("");
  const [hits, setHits] = React.useState<SearchHit[] | null>(null);
  const [open, setOpen] = React.useState(false);
  const [index, setIndex] = React.useState(-1);
  const input = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  React.useEffect(() => {
    if (q.trim().length < 2) return;
    let current = true;
    const t = setTimeout(async () => {
      const found = await searchLeads(q).catch(() => null);
      if (current) { setHits(found); setIndex(-1); }
    }, 200);
    return () => { current = false; clearTimeout(t); };
  }, [q]);

  const go = (href: string) => { setOpen(false); setQ(""); setHits(null); input.current?.blur(); router.push(href); };
  const all = `/leads?q=${encodeURIComponent(q.trim())}`;
  const visible = open && q.trim().length >= 2 && hits !== null;
  return (
    <div className="relative w-full max-w-md" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <Search aria-hidden className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <input
        ref={input} type="search" role="combobox" aria-expanded={visible} aria-controls="search-results" aria-label="Caută în lead-uri"
        aria-activedescendant={index >= 0 ? `hit-${index}` : undefined} autoComplete="off"
        placeholder="Caută firmă, telefon, email, website" value={q}
        onChange={(e) => { setQ(e.target.value); setOpen(true); if (e.target.value.trim().length < 2) setHits(null); }} onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
          if (e.key === "ArrowDown" && hits?.length) { e.preventDefault(); setIndex((i) => (i + 1) % hits.length); }
          if (e.key === "ArrowUp" && hits?.length) { e.preventDefault(); setIndex((i) => (i <= 0 ? hits.length - 1 : i - 1)); }
          if (e.key === "Enter" && q.trim()) { e.preventDefault(); go(index >= 0 && hits?.[index] ? `/leads/${hits[index].id}` : all); }
        }}
        className="h-9 w-full rounded-md border bg-muted pl-8 pr-14 text-base focus:bg-card md:text-sm"
      />
      <kbd aria-hidden className="pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 rounded border bg-card px-1.5 text-[11px] text-muted-foreground lg:block">Ctrl K</kbd>
      {visible && (
        <div id="search-results" role="listbox" aria-label="Rezultate" className="absolute inset-x-0 top-11 z-40 overflow-hidden rounded-lg border bg-popover p-1 shadow-lg">
          {hits.map((h, i) => (
            <Link key={h.id} id={`hit-${i}`} role="option" aria-selected={i === index} href={`/leads/${h.id}`} onClick={(e) => { e.preventDefault(); go(`/leads/${h.id}`); }}
              className={cn("flex items-center justify-between gap-3 rounded-md px-2.5 py-2 hover:bg-accent", i === index && "bg-accent")}>
              <span className="min-w-0"><span className="block truncate font-medium">{h.company_name}</span>
                <span className="block truncate text-xs text-muted-foreground">{[h.city, h.phone].filter(Boolean).join(" · ") || "Fără localitate"}</span></span>
              <StatusBadge status={h.status} />
            </Link>
          ))}
          {hits.length === 0 ? (
            <p className="px-2.5 py-2 text-muted-foreground">Niciun lead pentru „{q.trim()}”.</p>
          ) : (
            <Link href={all} onClick={(e) => { e.preventDefault(); go(all); }} className="block rounded-md px-2.5 py-2 text-[13px] text-primary hover:bg-accent">Vezi toate rezultatele în tabel</Link>
          )}
        </div>
      )}
    </div>
  );
}

export type Notification = { id: string; type: string; message: string; lead_id: string | null; read_at: string | null; created_at: string };
function Notifications({ items, unread }: { items: Notification[]; unread: number }) {
  const [open, setOpen] = React.useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={unread ? `Notificări, ${unread} necitite` : "Notificări"} className="relative">
          <Bell />
          {unread > 0 && <span className="absolute right-0.5 top-0.5 min-w-4 rounded-full bg-destructive px-1 text-[10px] font-semibold leading-4 text-white">{unread > 99 ? "99+" : unread}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(380px,calc(100vw-1rem))] p-0">
        <div className="flex items-center justify-between border-b px-3 py-2">
          <h2 className="font-semibold">Notificări</h2>
          {unread > 0 && <button className="text-[13px] text-primary hover:underline" onClick={() => void run(markNotificationsRead("all"))}>Marchează toate citite</button>}
        </div>
        <ul className="max-h-[60vh] overflow-y-auto p-1">
          {items.length === 0 && <li className="px-2.5 py-4 text-muted-foreground">Nicio notificare. Aici apar termenele, alocările și modificările făcute de colegul tău.</li>}
          {items.map((n) => (
            <li key={n.id}>
              <Link
                href={n.lead_id ? `/leads/${n.lead_id}` : "/tasks"}
                onClick={() => { setOpen(false); if (!n.read_at) void run(markNotificationsRead([n.id])); }}
                className="flex gap-2.5 rounded-md px-2.5 py-2 hover:bg-accent"
              >
                <span aria-hidden className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.read_at ? "bg-transparent" : "bg-primary")} />
                <span className="min-w-0">
                  <span className={cn("block break-words", !n.read_at && "font-medium")}>{n.message}{!n.read_at && <span className="sr-only"> (necitită)</span>}</span>
                  <span className="text-xs text-muted-foreground">{dateTime(n.created_at)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

export function Shell({ children, notifications, unread, overdue }: {
  children: React.ReactNode; notifications: Notification[]; unread: number; overdue: number;
}) {
  const { members, userId } = useTeam();
  const { setTheme, resolvedTheme } = useTheme();
  const dialogs = useDialogs();
  const [menu, setMenu] = React.useState(false);
  const me = members.find((m) => m.id === userId);
  return (
    <div className="min-h-dvh lg:pl-56">
      <a href="#continut" className="sr-only z-50 rounded bg-primary px-3 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:left-2 focus:top-2">Sari la conținut</a>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-56 flex-col bg-side text-side-foreground lg:flex">
        <Link href="/dashboard" className="flex h-14 items-center px-5"><Logo /></Link>
        <Nav overdue={overdue} />
        <Team />
      </aside>
      <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b bg-card px-3 sm:px-5">
        <Sheet open={menu} onOpenChange={setMenu}>
          <SheetTrigger asChild><Button variant="ghost" size="icon" aria-label="Deschide meniul" className="lg:hidden"><Menu /></Button></SheetTrigger>
          <SheetContent side="left" aria-describedby={undefined} className="flex w-64 flex-col gap-0 border-side-border bg-side p-0 text-side-foreground">
            <SheetTitle className="flex h-14 items-center px-5"><Logo /></SheetTitle>
            <Nav overdue={overdue} onNavigate={() => setMenu(false)} />
            <Team />
          </SheetContent>
        </Sheet>
        <GlobalSearch />
        <div className="ml-auto flex items-center gap-1">
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button size="sm" className="h-9 max-sm:w-9 max-sm:px-0"><Plus /><span className="max-sm:sr-only">Adaugă</span></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem asChild><Link href="/leads/new">Lead nou</Link></DropdownMenuItem>
              <DropdownMenuItem onSelect={() => dialogs.task(null)}>Task nou</DropdownMenuItem>
              <DropdownMenuItem asChild><Link href="/prospecting?tab=import">Import CSV</Link></DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Notifications items={notifications} unread={unread} />
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label="Contul meu"><Avatar name={me?.name ?? "?"} className="size-7" /></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>
                <span className="block truncate">{me?.name}</span>
                <span className="block truncate text-xs font-normal text-muted-foreground">{me?.email} · {me && ROLE[me.role]}</span>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}>
                <Sun className="mr-2 hidden size-4 dark:block" /><Moon className="mr-2 size-4 dark:hidden" />Schimbă tema
              </DropdownMenuItem>
              <DropdownMenuItem asChild><Link href="/settings"><Settings className="mr-2 size-4" />Setări și parolă</Link></DropdownMenuItem>
              <DropdownMenuItem onSelect={() => void logout()}><LogOut className="mr-2 size-4" />Ieși din cont</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>
      <main id="continut" tabIndex={-1} className="px-3 py-5 outline-none sm:px-6">{children}</main>
    </div>
  );
}
