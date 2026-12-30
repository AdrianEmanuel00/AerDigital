import type { Metadata } from "next";
import { Button } from "@/components/ui/button";
import { logout } from "@/lib/actions/auth";

export const metadata: Metadata = { title: "Fără acces" };

export default function NoAccessPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Contul nu are acces</h1>
      <p className="text-muted-foreground">Acest cont nu mai este activ. Ieși și intră din nou cu numele și parola agenției.</p>
      <form action={logout}><Button type="submit" variant="outline">Ieși</Button></form>
    </>
  );
}
