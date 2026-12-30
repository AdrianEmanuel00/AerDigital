import type { Metadata } from "next";
import { Button } from "@/components/ui/button";
import { logout } from "@/lib/actions/auth";

export const metadata: Metadata = { title: "Fără acces" };

export default function NoAccessPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Contul nu are acces</h1>
      <p className="text-muted-foreground">Contul tău nu este activ în nicio echipă. Cere Owner-ului să te reactiveze.</p>
      <form action={logout}><Button type="submit" variant="outline">Ieși din cont</Button></form>
    </>
  );
}
