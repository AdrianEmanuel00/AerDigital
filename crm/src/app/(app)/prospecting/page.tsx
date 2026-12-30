import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/bits";
import { CsvImport } from "@/components/prospecting/import";
import { ProspectSearchPanel } from "@/components/prospecting/search";
import { getProvider } from "@/lib/prospecting";
import { requireSession } from "@/lib/session";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Prospectare" };

export default async function ProspectingPage({ searchParams }: PageProps<"/prospecting">) {
  const { tab } = await searchParams;
  await requireSession();
  const importing = tab === "import";
  return (
    <>
      <PageHeader title="Prospectare" description="Găsește firme care ar putea avea nevoie de un website și adu-le în CRM." />
      <nav aria-label="Metode de prospectare" className="mb-5 flex gap-5 border-b">
        {[["Caută firme", "/prospecting", !importing], ["Import CSV", "/prospecting?tab=import", importing]].map(([l, href, on]) => (
          <Link key={l as string} href={href as string} aria-current={on ? "page" : undefined} className={cn("-mb-px flex h-10 items-center border-b-2 font-medium", on ? "border-primary" : "border-transparent text-muted-foreground hover:text-foreground")}>{l}</Link>
        ))}
      </nav>
      {importing ? <CsvImport /> : <ProspectSearchPanel provider={getProvider()?.label ?? null} />}
    </>
  );
}
