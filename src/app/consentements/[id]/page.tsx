import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { db } from "@/db";
import { consentements, contacts } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import { idSchema } from "@/lib/validation";
import ConsentementForm from "../consentement-form";

export const dynamic = "force-dynamic";

export default async function ConsentementDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  // Garde de rôle (défense en profondeur, même principe que /pilotage) :
  // la lecture d'un consentement (PII RGPD) exige le droit `lecture` sur
  // `consentements`. Placée AVANT toute requête DB.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (
    !session ||
    !estAutorise(session.role as Role, "consentements", "lecture")
  ) {
    redirect("/");
  }

  // Suppression réservée au rôle admin (MATRICE : suppression sur `consentements`
  // = administrateur seul) — masque le bouton pour les autres rôles autorisés
  // en lecture (gestionnaire, pilotage).
  const peutSupprimer = estAutorise(
    session.role as Role,
    "consentements",
    "suppression",
  );

  // Segment d'URL attendu : uuid de consentement (idSchema, cf. src/lib/validation.ts).
  if (!idSchema.safeParse(id).success) {
    notFound();
  }

  const [consentement] = await db
    .select()
    .from(consentements)
    .where(eq(consentements.id, id))
    .limit(1);

  if (!consentement) {
    notFound();
  }

  const contactsDisponibles = await db
    .select({ id: contacts.id, nom: contacts.nom })
    .from(contacts);

  return (
    <main>
      <h1>Consentement</h1>
      <ConsentementForm
        consentement={consentement}
        peutSupprimer={peutSupprimer}
        contactsDisponibles={contactsDisponibles}
      />
    </main>
  );
}
