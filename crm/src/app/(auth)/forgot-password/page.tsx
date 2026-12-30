import type { Metadata } from "next";
import Link from "next/link";
import { AuthForm } from "@/components/app/auth-form";
import { requestReset } from "@/lib/actions/auth";

export const metadata: Metadata = { title: "Recuperare parolă" };

export default function ForgotPasswordPage() {
  return (
    <>
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">Recuperare parolă</h1>
        <p className="text-muted-foreground">Îți trimitem un link de resetare. Deschide-l în același browser.</p>
      </div>
      <AuthForm
        action={requestReset} submit="Trimite linkul"
        done="Dacă există un cont cu acest email, primești linkul în câteva minute. Dacă nu ajunge, cere Owner-ului un link de resetare din pagina Echipă."
        fields={[{ name: "email", label: "Email", type: "email", autoComplete: "email" }]}
      />
      <Link href="/login" className="text-[13px] text-muted-foreground underline underline-offset-4 hover:text-foreground">Înapoi la autentificare</Link>
    </>
  );
}
