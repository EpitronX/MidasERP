import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { contacts } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import AdherentForm from "../adherent-form";

export const dynamic = "force-dynamic";

export default async function NouvelAdherentPage() {
  // Garde de rôle (défense en profondeur, même principe que /pilotage) :
  // la création d'un adhérent exige le droit `ecriture` sur `adherents`.
  // Placée AVANT toute requête DB (l'annuaire `contacts` n'est chargé
  // qu'ensuite).
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || !estAutorise(session.role as Role, "adherents", "ecriture")) {
    redirect("/");
  }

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
