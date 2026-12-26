import { db } from "@/db";
import { evenements, contacts } from "@/db/schema-metier";
import BilletForm from "../billet-form";

export const dynamic = "force-dynamic";

export default async function NouveauBilletPage() {
  const [evenementsDisponibles, contactsDisponibles] = await Promise.all([
    db.select({ id: evenements.id, nom: evenements.nom }).from(evenements),
    db.select({ id: contacts.id, nom: contacts.nom }).from(contacts),
  ]);

  return (
    <main>
      <h1>Nouveau billet</h1>
      <BilletForm
        evenementsDisponibles={evenementsDisponibles}
        contactsDisponibles={contactsDisponibles}
      />
    </main>
  );
}
