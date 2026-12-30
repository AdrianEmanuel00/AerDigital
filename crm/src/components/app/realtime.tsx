"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { useRouter } from "next/navigation";
import * as React from "react";
import { syncDueNotifications } from "@/lib/actions/work";
import { createClient } from "@/lib/supabase/client";

type Presence = { user_id: string; lead_id: string | null; editing: boolean };
type Live = { connected: boolean; people: Presence[]; announce: (leadId: string | null, editing: boolean) => void };

const Context = React.createContext<Live>({ connected: false, people: [], announce: () => {} });
export const useLive = () => React.useContext(Context);

const TABLES = ["leads", "lead_contacts", "activities", "tasks", "lead_stage_history", "workspace_members"] as const;

/**
 * O singură conexiune pentru toată aplicația. Orice modificare din workspace reîncarcă datele paginii curente
 * (router.refresh păstrează ce scrie utilizatorul în formulare). La reconectare se reîncarcă totul,
 * deci nu se pierd modificările făcute cât timp conexiunea a fost întreruptă.
 */
export function RealtimeProvider({ workspaceId, userId, children }: { workspaceId: string; userId: string; children: React.ReactNode }) {
  const router = useRouter();
  const [connected, setConnected] = React.useState(false);
  const [people, setPeople] = React.useState<Presence[]>([]);
  const channel = React.useRef<RealtimeChannel | null>(null);
  const mine = React.useRef<Presence>({ user_id: userId, lead_id: null, editing: false });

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

    const presence = supabase.channel(`workspace:${workspaceId}`, { config: { private: true, presence: { key: userId } } });
    channel.current = presence;
    presence
      .on("presence", { event: "sync" }, () => {
        const state = presence.presenceState<Presence>();
        setPeople(Object.values(state).flat().map(({ user_id, lead_id, editing }) => ({ user_id, lead_id, editing })));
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

  const value = React.useMemo(() => ({ connected, people, announce }), [connected, people, announce]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

/** Arată dacă un coleg are deschis același lead și îl anunță pe el despre noi. */
export function LeadPresence({ leadId, editing = false, userId, names }: { leadId: string; editing?: boolean; userId: string; names: Record<string, string> }) {
  const { people, announce } = useLive();
  React.useEffect(() => {
    announce(leadId, editing);
    return () => announce(null, false);
  }, [leadId, editing, announce]);
  const others = people.filter((p) => p.user_id !== userId && p.lead_id === leadId);
  if (!others.length) return null;
  const busy = others.find((p) => p.editing) ?? others[0]!;
  return (
    <p role="status" className="mb-4 rounded-md border border-primary/30 bg-accent px-3 py-2 text-[13px] text-accent-foreground">
      {names[busy.user_id] ?? "Un coleg"} {busy.editing ? "editează acum acest lead." : "are deschis acum acest lead."}
    </p>
  );
}
