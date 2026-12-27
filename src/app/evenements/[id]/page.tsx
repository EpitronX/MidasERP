import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { evenements } from "@/db/schema-metier";
import EvenementForm from "./evenement-form";
import DiffusionChecklist from "./diffusion-checklist";
import Chatter from "@/components/chatter/chatter";

export const dynamic = "force-dynamic";

export default async function EvenementPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [evenement] = await db
    .select()
    .from(evenements)
    .where(eq(evenements.id, id))
    .limit(1);

  if (!evenement) {
    notFound();
  }

  return (
    <main>
      <h1>{evenement.nom}</h1>
      <EvenementForm evenement={evenement} />
      <DiffusionChecklist
        evenementId={evenement.id}
        communicationForcee={evenement.communicationForcee}
      />
      <Chatter entiteType="evenement" entiteId={evenement.id} />
    </main>
  );
}
