import type { Metadata } from "next";
import Link from "next/link";
import { AuthForm } from "@/components/app/auth-form";
import { login } from "@/lib/actions/auth";

export const metadata: Metadata = { title: "Autentificare" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next, error } = await searchParams;
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Autentificare</h1>
      {error && <p role="alert" className="text-bad">Linkul a expirat, a fost deja folosit sau a fost deschis în alt browser. Cere unul nou.</p>}
      <AuthForm
        action={login} submit="Intră în cont" hidden={typeof next === "string" ? { next } : undefined}
        fields={[
          { name: "email", label: "Email", type: "email", autoComplete: "email" },
          { name: "password", label: "Parola", type: "password", autoComplete: "current-password" },
        ]}
      />
      <Link href="/forgot-password" className="text-[13px] text-muted-foreground underline underline-offset-4 hover:text-foreground">Ai uitat parola?</Link>
    </>
  );
}
