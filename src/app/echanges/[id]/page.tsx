import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { echanges, contacts } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import { idSchema } from "@/lib/validation";
import EchangeForm from "../echange-form";

export const dynamic = "force-dynamic";

export default async function EchangeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  // Garde de rôle (défense en profondeur, même principe que /documents) :
  // la MATRICE est deny-by-default, seuls administrateur/gestionnaire ont
  // `lecture` sur `echanges` (PII). Placée AVANT toute requête DB.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || !estAutorise(session.role as Role, "echanges", "lecture")) {
    redirect("/");
  }

  // Droit de suppression réel (MATRICE : administrateur seul sur `echanges`)
  // — la page `nouveau` n'a pas de bouton et garde le défaut `true` du formulaire.
  const peutSupprimer = estAutorise(session.role as Role, "echanges", "suppression");

  const { id } = await params;

  // Segment d'URL attendu : uuid d'échange (idSchema, cf. src/lib/validation.ts).
  if (!idSchema.safeParse(id).success) {
    notFound();
  }

  const [echange] = await db
    .select()
    .from(echanges)
    .where(eq(echanges.id, id))
    .limit(1);

  if (!echange) {
    notFound();
  }

  const contactsDisponibles = await db
    .select({ id: contacts.id, nom: contacts.nom })
    .from(contacts);

  return (
    <main>
      <h1>Échange</h1>
      <EchangeForm
        echange={echange}
        contactsDisponibles={contactsDisponibles}
        peutSupprimer={peutSupprimer}
      />
    </main>
  );
}
