import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { contacts } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import DonForm from "../don-form";

export const dynamic = "force-dynamic";

export default async function NouveauDonPage() {
  // Garde de rôle (défense en profondeur, même principe que /pilotage) :
  // création d'un don = droit `ecriture` sur `dons`. Placée AVANT toute
  // requête DB (le formulaire n'est jamais rendu sans droit d'écriture).
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || !estAutorise(session.role as Role, "dons", "ecriture")) {
    redirect("/");
  }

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
