/** Adresa publică a aplicației: din configurare sau, implicit, din cererea curentă. */
export function siteUrl(h: Headers) {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "");
  if (configured) return configured;
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  return `${h.get("x-forwarded-proto") ?? (/^(localhost|127\.)/.test(host) ? "http" : "https")}://${host}`;
}

/** Numai căi interne, ca linkul de login să nu poată redirecționa către alt site. */
export function safeNext(next: unknown) {
  return typeof next === "string" && /^\/(?![/\\])[^\s\\]*$/.test(next) && !next.startsWith("/login") ? next : "/dashboard";
}
