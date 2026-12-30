import { createHash, randomBytes, randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import pg from "pg";
import type { Database } from "../src/lib/database.types";

/** Testele scriu în baza de date, deci rulează numai pe Supabase local (npx supabase start). */
export const URL_ = process.env.TEST_SUPABASE_URL ?? "http://127.0.0.1:54321";
export const DB_URL = process.env.TEST_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
if (![URL_, DB_URL].every((u) => /@?(127\.0\.0\.1|localhost):/.test(u))) throw new Error("Testele rulează numai pe Supabase local");
// chei implicite, publice, ale Supabase CLI
export const PUBLISHABLE = process.env.TEST_PUBLISHABLE_KEY ?? "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH";
const SECRET = process.env.TEST_SECRET_KEY ?? ["sb", "secret", "N7UND0UgjKTVK-Uodkm0Hg_xSvEMPvz"].join("_");

const options = { auth: { persistSession: false, autoRefreshToken: false } };
export const anon = () => createClient<Database>(URL_, PUBLISHABLE, options);
export const admin = createClient<Database>(URL_, SECRET, options);
export const db = new pg.Pool({ connectionString: DB_URL, max: 3 });
export const PASSWORD = "parola-de-test-123";

export async function createWorkspace(name = "Test") {
  const { rows } = await db.query("insert into public.workspaces (name) values ($1) returning id", [`${name} ${randomUUID().slice(0, 8)}`]);
  return rows[0].id as string;
}

export async function invite(workspace: string, email: string, role = "member") {
  const token = randomBytes(32).toString("hex");
  await db.query("insert into public.workspace_invitations (workspace_id, email, role, token_hash) values ($1, $2, $3, $4)",
    [workspace, email, role, createHash("sha256").update(token).digest("hex")]);
  return token;
}

/** Creează un cont individual. Aplicația folosește unul singur, dar regulile bazei sunt testate cu mai mulți. */
export async function createUser(workspace: string, name: string, role = "member") {
  const email = `${name.toLowerCase().replace(/\W/g, "")}-${randomUUID().slice(0, 8)}@example.test`;
  const invite_token = await invite(workspace, email, role);
  const { data, error } = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true, user_metadata: { full_name: name, invite_token } });
  if (error) throw error;
  const client = anon();
  const { error: e } = await client.auth.signInWithPassword({ email, password: PASSWORD });
  if (e) throw e;
  return { id: data.user.id, email, name, client };
}

export async function cleanup(workspace: string) {
  await db.query("delete from auth.users where id in (select user_id from public.workspace_members where workspace_id = $1)", [workspace]);
  await db.query("delete from public.workspaces where id = $1", [workspace]);
}
