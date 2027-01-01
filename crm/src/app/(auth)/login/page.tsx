import type { Metadata } from "next";
import { AuthForm } from "@/components/app/auth-form";
import { login } from "@/lib/actions/auth";

export const metadata: Metadata = { title: "Acces" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next } = await searchParams;
  return (
    <>
      <div className="space-y-1.5">
        <h1 className="text-2xl font-semibold tracking-tight">Intră în CRM</h1>
        <p className="text-muted-foreground">Numele și parola se cer o singură dată pe acest dispozitiv.</p>
      </div>
      <AuthForm
        action={login} submit="Intră" hidden={typeof next === "string" ? { next } : undefined}
        fields={[
          { name: "name", label: "Nume", autoComplete: "username" },
          { name: "password", label: "Parola", type: "password", autoComplete: "current-password" },
        ]}
      />
    </>
  );
}
