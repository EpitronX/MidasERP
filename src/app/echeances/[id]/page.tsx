import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { echeances } from "@/db/schema-metier";
import EcheanceForm from "../echeance-form";

export const dynamic = "force-dynamic";

export default async function EcheanceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [echeance] = await db
    .select()
    .from(echeances)
    .where(eq(echeances.id, id))
    .limit(1);

  if (!echeance) {
    notFound();
  }

  return (
    <main>
      <h1>{echeance.libelle}</h1>
      <EcheanceForm echeance={echeance} />
    </main>
  );
}
