"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { useRouter } from "next/navigation";
import * as React from "react";
import { syncDueNotifications } from "@/lib/actions/work";
import { createClient } from "@/lib/supabase/client";

type Presence = { device: string; lead_id: string | null; editing: boolean };
type Live = { connected: boolean; others: Presence[]; announce: (leadId: string | null, editing: boolean) => void };

const Context = React.createContext<Live>({ connected: false, others: [], announce: () => {} });
export const useLive = () => React.useContext(Context);

const TABLES = ["leads", "lead_contacts", "activities", "tasks", "lead_stage_history", "workspace_members"] as const;

/**
 * O singură conexiune pentru toată aplicația. Orice modificare făcută pe alt dispozitiv reîncarcă datele paginii curente
 * (router.refresh păstrează ce scrie utilizatorul în formulare). La reconectare se reîncarcă totul,
 * deci nu se pierd modificările făcute cât timp conexiunea a fost întreruptă.
 */
export function RealtimeProvider({ workspaceId, userId, children }: { workspaceId: string; userId: string; children: React.ReactNode }) {
  const router = useRouter();
  const [connected, setConnected] = React.useState(false);
  const [others, setOthers] = React.useState<Presence[]>([]);
  const channel = React.useRef<RealtimeChannel | null>(null);
  const mine = React.useRef<Presence>({ device: "", lead_id: null, editing: false });

  React.useEffect(() => {
    const supabase = createClient();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let hiddenAt = 0;
    const reload = () => {
      clearTimeout(timer);
      timer = setTimeout(() => router.refresh(), 250);
    };

    let changes = supabase.channel(`changes:${workspaceId}`);
    for (const table of TABLES) {
      const filter = `workspace_id=eq.${workspaceId}`;
      changes = changes
        .on("postgres_changes", { event: "INSERT", schema: "public", table, filter }, reload)
        .on("postgres_changes", { event: "UPDATE", schema: "public", table, filter }, reload)
        // evenimentele DELETE nu pot fi filtrate; conțin numai id-ul
        .on("postgres_changes", { event: "DELETE", schema: "public", table }, reload);
    }
    changes = changes
      .on("postgres_changes", { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` }, reload)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "workspaces", filter: `id=eq.${workspaceId}` }, reload)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "profiles" }, reload);

    // Canalul e util abia când baza confirmă abonarea, nu la SUBSCRIBED (câteva secunde mai devreme).
    // Atunci reîncărcăm o dată, ca să nu pierdem ce s-a schimbat între timp.
    changes.on("system", {}, (message: { extension?: string; status?: string }) => {
      if (message.extension !== "postgres_changes") return;
      setConnected(message.status === "ok");
      if (message.status === "ok") reload();
    });

    // contul e comun, deci fiecare fereastră deschisă primește un identificator al ei
    const device = Math.random().toString(36).slice(2);
    mine.current.device = device;
    const presence = supabase.channel(`workspace:${workspaceId}`, { config: { private: true, presence: { key: device } } });
    channel.current = presence;
    presence
      .on("presence", { event: "sync" }, () => {
        const state = presence.presenceState<Presence>();
        setOthers(Object.values(state).flat().map(({ device: d, lead_id, editing }) => ({ device: d, lead_id, editing })).filter((p) => p.device !== device));
      });

    // Tokenul trebuie pus înainte de abonare; altfel canalele pornesc ca anonim și RLS nu livrează nimic.
    let stopped = false;
    void supabase.realtime.setAuth().then(() => {
      if (stopped) return;
      changes.subscribe((status) => {
        if (status !== "SUBSCRIBED") setConnected(false);
      });
      presence.subscribe((status) => {
        if (status === "SUBSCRIBED") void presence.track(mine.current);
      });
    });

    const onVisible = () => {
      if (document.hidden) hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt > 30_000) reload();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", reload);
    void syncDueNotifications();
    const due = setInterval(() => !document.hidden && void syncDueNotifications(), 5 * 60_000);

    return () => {
      stopped = true;
      clearTimeout(timer);
      clearInterval(due);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", reload);
      channel.current = null;
      void supabase.removeAllChannels();
    };
  }, [workspaceId, userId, router]);

  const announce = React.useCallback((leadId: string | null, editing: boolean) => {
    mine.current = { ...mine.current, lead_id: leadId, editing };
    void channel.current?.track(mine.current);
  }, []);

  const value = React.useMemo(() => ({ connected, others, announce }), [connected, others, announce]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

/** Arată dacă același lead este deschis și în altă parte și anunță celelalte dispozitive despre noi. */
export function LeadPresence({ leadId, editing = false }: { leadId: string; editing?: boolean }) {
  const { others, announce } = useLive();
  React.useEffect(() => {
    announce(leadId, editing);
    return () => announce(null, false);
  }, [leadId, editing, announce]);
  const here = others.filter((p) => p.lead_id === leadId);
  if (!here.length) return null;
  return (
    <p role="status" className="mb-4 rounded-md border border-primary/30 bg-accent px-3 py-2 text-[13px] text-accent-foreground">
      {here.some((p) => p.editing) ? "Lead-ul este editat acum și pe alt dispozitiv." : "Lead-ul este deschis acum și pe alt dispozitiv."}
    </p>
  );
}
