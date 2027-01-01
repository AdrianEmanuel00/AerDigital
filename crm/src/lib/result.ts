import type { ZodError } from "zod";

export type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

export const ok = <T>(data: T): Result<T> => ({ ok: true, data });
export const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });
export const invalid = (e: ZodError) => fail(e.issues[0]?.message ?? "Date invalide");

/** Mesaj pentru utilizator dintr-o eroare Postgres. Mesajele în română vin din trigger-ele noastre. */
export function dbError(e: { code?: string; message: string }) {
  console.error("[db]", e.code, e.message);
  if (e.code === "42501") return fail(/row-level|permission/.test(e.message) ? "Nu ai drepturi pentru această acțiune." : e.message);
  if (e.code === "23514" && !e.message.includes("constraint")) return fail(e.message);
  if (e.code === "23505") return fail("Înregistrarea există deja.");
  return fail("Nu am putut salva. Încearcă din nou.");
}
