import type { Metadata } from "next";
import Link from "next/link";
import { AuthForm } from "@/components/app/auth-form";
import { acceptInvitation } from "@/lib/actions/auth";
import { readInvitation } from "@/lib/invitations";
import { hasAdmin } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Invitație", referrer: "no-referrer" };

export default async function InvitePage({ params }: PageProps<"/invite/[token]">) {
  const { token } = await params;
  const invitation = await readInvitation(token);
  if (!invitation) {
    return (
      <>
        <h1 className="text-2xl font-semibold tracking-tight">Invitația nu este valabilă</h1>
        <p className="text-muted-foreground">
          {hasAdmin() ? "A expirat, a fost retrasă sau a fost deja folosită. Cere una nouă." : "Serverul nu are configurată variabila SUPABASE_SERVICE_ROLE_KEY, așa că invitațiile nu pot fi verificate."}
        </p>
        <Link href="/login" className="font-medium text-primary underline underline-offset-4">Am deja cont</Link>
      </>
    );
  }
  return (
    <>
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">Creează-ți contul</h1>
        <p className="text-muted-foreground">Intri în echipa {invitation.workspaces?.name} ca {invitation.role === "owner" ? "Owner" : "Partener"}.</p>
      </div>
      <AuthForm
        action={acceptInvitation} submit="Creează contul" hidden={{ token }}
        fields={[
          { name: "email", label: "Email", type: "email", defaultValue: invitation.email, readOnly: true, autoComplete: "username" },
          { name: "full_name", label: "Numele tău", autoComplete: "name" },
          { name: "password", label: "Parola", type: "password", autoComplete: "new-password", hint: "Cel puțin 10 caractere." },
        ]}
      />
    </>
  );
}
