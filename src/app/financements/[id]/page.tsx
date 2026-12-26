import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { financements } from "@/db/schema-metier";
import FinancementForm from "../financement-form";

export const dynamic = "force-dynamic";

export default async function FinancementDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [financement] = await db
    .select()
    .from(financements)
    .where(eq(financements.id, id))
    .limit(1);

  if (!financement) {
    notFound();
  }

  return (
    <main>
      <h1>{financement.organisme}</h1>
      <FinancementForm financement={financement} />
    </main>
  );
}
