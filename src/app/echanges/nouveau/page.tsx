import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { contacts } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import EchangeForm from "../echange-form";

export const dynamic = "force-dynamic";

export default async function NouvelEchangePage() {
  // Garde de rôle (défense en profondeur, même principe que /documents) :
  // la MATRICE est deny-by-default — `ecriture` sur `echanges` pour créer,
  // `lecture` sur `contacts` pour l'annuaire PII chargé ci-dessous. Placée
  // AVANT toute requête DB.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (
    !session ||
    !estAutorise(session.role as Role, "echanges", "ecriture") ||
    !estAutorise(session.role as Role, "contacts", "lecture")
  ) {
    redirect("/");
  }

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
