import type { Metadata } from "next";
import { AuthForm } from "@/components/app/auth-form";
import { setPassword } from "@/lib/actions/auth";

export const metadata: Metadata = { title: "Parolă nouă" };

export default function ResetPasswordPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Alege o parolă nouă</h1>
      <AuthForm
        action={setPassword} submit="Salvează parola"
        fields={[
          { name: "password", label: "Parola nouă", type: "password", autoComplete: "new-password", hint: "Cel puțin 10 caractere." },
          { name: "confirm", label: "Repetă parola", type: "password", autoComplete: "new-password" },
        ]}
      />
    </>
  );
}
