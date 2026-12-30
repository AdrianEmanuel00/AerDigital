import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { publicEnv } from "@/lib/env";

export const hasAdmin = () => Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);

/** Client cu drepturi depline, folosit numai pentru invitații și linkuri de resetare. */
export function createAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("Lipsește SUPABASE_SERVICE_ROLE_KEY");
  return createClient<Database>(publicEnv().url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
