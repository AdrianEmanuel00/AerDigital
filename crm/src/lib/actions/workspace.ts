"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { dbError, fail, invalid, ok, type Result } from "@/lib/result";
import { requireSession } from "@/lib/session";

export async function saveWorkspace(name: string, industries: string[]): Promise<Result> {
  const { supabase, isOwner, workspace } = await requireSession();
  if (!isOwner) return fail("Contul nu poate modifica setările.");
  const parsed = z.object({ name: z.string().trim().min(1, "Numele este obligatoriu").max(120), industries: z.array(z.string().max(100)).max(60) })
    .safeParse({ name, industries });
  if (!parsed.success) return invalid(parsed.error);
  const { error } = await supabase.from("workspaces").update({ name: parsed.data.name, priority_industries: parsed.data.industries }).eq("id", workspace.id);
  if (error) return dbError(error);
  refresh();
  return ok(undefined);
}
