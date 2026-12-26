import { eq } from "drizzle-orm";
import { db } from "@/db";
import { adherents, contacts } from "@/db/schema-metier";
import CotisationForm from "../cotisation-form";

export const dynamic = "force-dynamic";

export default async function NouvelleCotisationPage() {
  const adherentsDisponibles = await db
    .select({ id: adherents.id, nom: contacts.nom })
    .from(adherents)
    .leftJoin(contacts, eq(adherents.contactId, contacts.id));

  return (
    <main>
      <h1>Nouvelle cotisation</h1>
      <CotisationForm
        adherentsDisponibles={adherentsDisponibles.map((a) => ({
          id: a.id,
          nom: a.nom ?? "Adhérent sans contact",
        }))}
      />
    </main>
  );
}
