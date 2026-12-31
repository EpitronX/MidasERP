import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { contacts } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import ConsentementForm from "../consentement-form";

export const dynamic = "force-dynamic";

export default async function NouveauConsentementPage() {
  // Garde de rôle (défense en profondeur, même principe que /pilotage) :
  // la création d'un consentement (PII RGPD) exige le droit `ecriture` sur
  // `consentements`, et la page charge ensuite l'annuaire PII `contacts`
  // (vérifié : select sur `contacts`, pas `adherents`) qui exige le droit
  // `lecture` sur `contacts`. Placée AVANT toute requête DB.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (
    !session ||
    !estAutorise(session.role as Role, "consentements", "ecriture") ||
    !estAutorise(session.role as Role, "contacts", "lecture")
  ) {
    redirect("/");
  }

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
