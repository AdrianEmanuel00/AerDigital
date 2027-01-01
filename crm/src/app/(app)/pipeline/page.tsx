import type { Metadata } from "next";
import { PageHeader } from "@/components/bits";
import { Board, type Card } from "@/components/pipeline";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = { title: "Pipeline" };

export default async function PipelinePage() {
  const { supabase } = await requireSession();
  const { data, error } = await supabase.rpc("pipeline_cards", { p_limit: 50 });
  if (error) throw new Error(error.message);
  return (
    <>
      <PageHeader title="Pipeline" description="Trage cardurile între etape sau folosește meniul de pe card." />
      <Board cards={data as Card[]} />
    </>
  );
}
