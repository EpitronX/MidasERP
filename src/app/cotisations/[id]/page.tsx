import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { db } from "@/db";
import { cotisations, adherents, contacts } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import { idSchema } from "@/lib/validation";
import CotisationForm from "../cotisation-form";
import LienPaiement from "./lien-paiement";

export const dynamic = "force-dynamic";

export default async function CotisationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  // Garde de rôle (défense en profondeur, même principe que /pilotage) :
  // la lecture d'une cotisation exige le droit `lecture` sur `cotisations`.
  // Placée AVANT toute requête DB.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || !estAutorise(session.role as Role, "cotisations", "lecture")) {
    redirect("/");
  }

  // Suppression réservée au rôle admin (MATRICE : suppression sur `cotisations`
  // = administrateur seul) — masque le bouton pour les autres rôles autorisés
  // en lecture (gestionnaire, pilotage).
  const peutSupprimer = estAutorise(session.role as Role, "cotisations", "suppression");

  if (!idSchema.safeParse(id).success) {
    notFound();
  }

  const [cotisation] = await db
    .select()
    .from(cotisations)
    .where(eq(cotisations.id, id))
    .limit(1);

  if (!cotisation) {
    notFound();
  }

  const adherentsDisponibles = await db
    .select({ id: adherents.id, nom: contacts.nom })
    .from(adherents)
    .leftJoin(contacts, eq(adherents.contactId, contacts.id));

  return (
    <main>
      <h1>Cotisation</h1>
      <CotisationForm
        cotisation={cotisation}
        peutSupprimer={peutSupprimer}
        adherentsDisponibles={adherentsDisponibles.map((a) => ({
          id: a.id,
          nom: a.nom ?? "Adhérent sans contact",
        }))}
      />
      <LienPaiement cotisationId={cotisation.id} dejaPayee={Boolean(cotisation.datePaiement)} />
    </main>
  );
}
