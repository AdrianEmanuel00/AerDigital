import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-md space-y-3 px-4 py-24">
      <h1 className="text-2xl font-semibold">Nu am găsit pagina</h1>
      <p className="text-muted-foreground">Lead-ul a fost șters sau linkul este greșit.</p>
      <Link href="/leads" className="font-medium text-primary underline underline-offset-4">Mergi la lead-uri</Link>
    </main>
  );
}
