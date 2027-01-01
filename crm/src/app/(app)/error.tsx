"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="max-w-md space-y-3 py-16">
      <h1 className="text-xl font-semibold">Datele nu s-au putut încărca</h1>
      <p className="text-muted-foreground">Verifică conexiunea și încearcă din nou. Dacă proiectul Supabase a fost oprit pentru inactivitate, pornește-l din dashboard-ul Supabase.</p>
      <Button onClick={() => { window.location.reload(); reset(); }}>Încearcă din nou</Button>
    </div>
  );
}
