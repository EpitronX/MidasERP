import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { cotisations, adherents, contacts } from "@/db/schema-metier";
import CotisationForm from "../cotisation-form";
import LienPaiement from "./lien-paiement";

export const dynamic = "force-dynamic";

export default async function CotisationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [cotisation] = await db
    .select()
    .from(cotisations)
    .where(eq(cotisations.id, id))
    .limit(1);

  if (!cotisation) {
    notFound();
  }

  const adherentsDisponibles = await db
    .select({ id: adherents.id, nom: contacts.nom })
    .from(adherents)
    .leftJoin(contacts, eq(adherents.contactId, contacts.id));

  return (
    <main>
      <h1>Cotisation</h1>
      <CotisationForm
        cotisation={cotisation}
        adherentsDisponibles={adherentsDisponibles.map((a) => ({
          id: a.id,
          nom: a.nom ?? "Adhérent sans contact",
        }))}
      />
      <LienPaiement cotisationId={cotisation.id} dejaPayee={Boolean(cotisation.datePaiement)} />
    </main>
  );
}
