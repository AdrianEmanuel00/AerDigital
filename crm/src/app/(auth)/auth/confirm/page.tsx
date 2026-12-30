import type { Metadata } from "next";
import { AuthForm } from "@/components/app/auth-form";
import { confirmRecovery } from "@/lib/actions/auth";

export const metadata: Metadata = { title: "Resetare parolă", referrer: "no-referrer" };

/* Linkul se consumă la apăsarea butonului, nu la deschidere: altfel previzualizarea din WhatsApp l-ar invalida. */
export default async function ConfirmPage({ searchParams }: PageProps<"/auth/confirm">) {
  const { token_hash } = await searchParams;
  return (
    <>
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">Resetare parolă</h1>
        <p className="text-muted-foreground">Continuă ca să alegi o parolă nouă.</p>
      </div>
      <AuthForm action={confirmRecovery} submit="Continuă" fields={[]} hidden={{ token_hash: typeof token_hash === "string" ? token_hash : "" }} />
    </>
  );
}
