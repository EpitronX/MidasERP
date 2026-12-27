import { db } from "@/db";
import { contacts } from "@/db/schema-metier";
import DonForm from "../don-form";

export const dynamic = "force-dynamic";

export default async function NouveauDonPage() {
  const listeContacts = await db
    .select({ id: contacts.id, nom: contacts.nom })
    .from(contacts);

  return (
    <main>
      <h1>Nouveau don</h1>
      <DonForm contactsDisponibles={listeContacts} />
    </main>
  );
}
