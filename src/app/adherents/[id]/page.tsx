import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { adherents, contacts } from "@/db/schema-metier";
import AdherentForm from "../adherent-form";
import Chatter from "@/components/chatter/chatter";

export const dynamic = "force-dynamic";

export default async function AdherentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [adherent] = await db
    .select()
    .from(adherents)
    .where(eq(adherents.id, id))
    .limit(1);

  if (!adherent) {
    notFound();
  }

  const contactsDisponibles = await db
    .select({ id: contacts.id, nom: contacts.nom })
    .from(contacts);

  return (
    <main>
      <h1>Adhérent</h1>
      <AdherentForm
        adherent={adherent}
        contactsDisponibles={contactsDisponibles}
      />
      <Chatter entiteType="adherent" entiteId={adherent.id} />
    </main>
  );
}
