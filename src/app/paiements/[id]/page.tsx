import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { db } from "@/db";
import { paiements, evenements, artistes } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import { idSchema } from "@/lib/validation";
import PaiementForm from "../paiement-form";
import Chatter from "@/components/chatter/chatter";

export const dynamic = "force-dynamic";

export default async function PaiementDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  // Garde de rôle (défense en profondeur, même principe que /pilotage) :
  // la MATRICE est deny-by-default, `artiste`/`mc` n'ont aucun droit sur
  // la table `paiements`. Placée AVANT toute requête DB.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || !estAutorise(session.role as Role, "paiements", "lecture")) {
    redirect("/");
  }

  // Segment d'URL attendu : uuid de paiement (idSchema, cf. src/lib/validation.ts).
  if (!idSchema.safeParse(id).success) {
    notFound();
  }

  // Le bouton de suppression dépend du droit `paiements/suppression`
  // (MATRICE deny-by-default : administrateur seul — écart gestionnaire/pilotage)
  // — la suppression serveur est déjà refusée par la route API, on n'affiche
  // pas un bouton qui échoue.
  const peutSupprimer = estAutorise(
    session.role as Role,
    "paiements",
    "suppression",
  );

  const [paiement] = await db
    .select()
    .from(paiements)
    .where(eq(paiements.id, id))
    .limit(1);

  if (!paiement) {
    notFound();
  }

  const [evenementsDisponibles, artistesDisponibles] = await Promise.all([
    db.select({ id: evenements.id, nom: evenements.nom }).from(evenements),
    db.select({ id: artistes.id, nom: artistes.nom }).from(artistes),
  ]);

  return (
    <main>
      <h1>Paiement</h1>
      <PaiementForm
        paiement={paiement}
        evenementsDisponibles={evenementsDisponibles}
        artistesDisponibles={artistesDisponibles}
        peutSupprimer={peutSupprimer}
      />
      <Chatter entiteType="paiement" entiteId={paiement.id} />
    </main>
  );
}
