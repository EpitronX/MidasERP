import { db } from "@/db";
import { contacts } from "@/db/schema-metier";
import ConsentementForm from "../consentement-form";

export const dynamic = "force-dynamic";

export default async function NouveauConsentementPage() {
  const contactsDisponibles = await db
    .select({ id: contacts.id, nom: contacts.nom })
    .from(contacts);

  return (
    <main>
      <h1>Nouveau consentement</h1>
      <ConsentementForm contactsDisponibles={contactsDisponibles} />
    </main>
  );
}
