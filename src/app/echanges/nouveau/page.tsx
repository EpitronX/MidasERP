import { db } from "@/db";
import { contacts } from "@/db/schema-metier";
import EchangeForm from "../echange-form";

export const dynamic = "force-dynamic";

export default async function NouvelEchangePage() {
  const contactsDisponibles = await db
    .select({ id: contacts.id, nom: contacts.nom })
    .from(contacts);

  return (
    <main>
      <h1>Nouvel échange</h1>
      <EchangeForm contactsDisponibles={contactsDisponibles} />
    </main>
  );
}
