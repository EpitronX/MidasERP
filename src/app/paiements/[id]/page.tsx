import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { paiements, evenements, artistes } from "@/db/schema-metier";
import PaiementForm from "../paiement-form";
import Chatter from "@/components/chatter/chatter";

export const dynamic = "force-dynamic";

export default async function PaiementDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [paiement] = await db
    .select()
    .from(paiements)
    .where(eq(paiements.id, id))
    .limit(1);

  if (!paiement) {
    notFound();
  }

  const [evenementsDisponibles, artistesDisponibles] = await Promise.all([
    db.select({ id: evenements.id, nom: evenements.nom }).from(evenements),
    db.select({ id: artistes.id, nom: artistes.nom }).from(artistes),
  ]);

  return (
    <main>
      <h1>Paiement</h1>
      <PaiementForm
        paiement={paiement}
        evenementsDisponibles={evenementsDisponibles}
        artistesDisponibles={artistesDisponibles}
      />
      <Chatter entiteType="paiement" entiteId={paiement.id} />
    </main>
  );
}
