import { fold } from "@/lib/format";

/** Contul din spatele numelui comun. Oglindește private.set_shared_access din baza de date. */
export const loginEmail = (name: string) => `${fold(name).replace(/[^a-z0-9]/g, "")}@crm.invalid`;

/** Numai căi interne, ca linkul de login să nu poată redirecționa către alt site. */
export function safeNext(next: unknown) {
  return typeof next === "string" && /^\/(?![/\\])[^\s\\]*$/.test(next) && !next.startsWith("/login") ? next : "/dashboard";
}
