import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { evenements, contacts } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import BilletForm from "../billet-form";

export const dynamic = "force-dynamic";

export default async function NouveauBilletPage() {
  // Garde de rôle (défense en profondeur, même principe que /documents) :
  // la MATRICE est deny-by-default. Placée AVANT toute requête.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || !estAutorise(session.role as Role, "billets", "ecriture")) {
    redirect("/");
  }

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
