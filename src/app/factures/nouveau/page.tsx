import { db } from "@/db";
import { contacts, evenements } from "@/db/schema-metier";
import NouvelleFactureForm from "./nouvelle-facture-form";

export const dynamic = "force-dynamic";

export default async function NouvelleFacturePage() {
  const [contactsDisponibles, evenementsDisponibles] = await Promise.all([
    db.select({ id: contacts.id, nom: contacts.nom }).from(contacts),
    db.select({ id: evenements.id, nom: evenements.nom }).from(evenements),
  ]);

  return (
    <main>
      <h1>Nouvelle facture</h1>
      <NouvelleFactureForm
        contactsDisponibles={contactsDisponibles}
        evenementsDisponibles={evenementsDisponibles}
      />
    </main>
  );
}
