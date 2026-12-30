"use client";

import * as React from "react";
import type { Member } from "@/lib/session";

type Team = { userId: string; isOwner: boolean; members: Member[] };
const Context = React.createContext<Team>({ userId: "", isOwner: false, members: [] });

export function TeamProvider({ children, ...team }: Team & { children: React.ReactNode }) {
  return <Context.Provider value={team}>{children}</Context.Provider>;
}

export function useTeam() {
  const team = React.useContext(Context);
  return {
    ...team,
    nameOf: (id: string | null | undefined) => team.members.find((m) => m.id === id)?.name,
    /** Opțiuni pentru „Responsabil”; un fost coleg rămâne în listă dacă este deja alocat. */
    options: (current?: string | null) =>
      Object.fromEntries(team.members.filter((m) => m.active || m.id === current).map((m) => [m.id, m.active ? m.name : `${m.name} (inactiv)`])),
  };
}
