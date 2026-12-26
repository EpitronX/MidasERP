import { db } from "@/db";
import { contacts } from "@/db/schema-metier";
import AdherentForm from "../adherent-form";

export const dynamic = "force-dynamic";

export default async function NouvelAdherentPage() {
  const contactsDisponibles = await db
    .select({ id: contacts.id, nom: contacts.nom })
    .from(contacts);

  return (
    <main>
      <h1>Nouvel adhérent</h1>
      <AdherentForm contactsDisponibles={contactsDisponibles} />
    </main>
  );
}
