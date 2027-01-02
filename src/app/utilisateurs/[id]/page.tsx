import { and, eq, ne } from "drizzle-orm";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { db } from "@/db";
import { utilisateurs } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import { idSchema } from "@/lib/validation";
import UtilisateurForm from "./utilisateur-form";

export const dynamic = "force-dynamic";

// Segment d'URL attendu : uuid de compte (lock T-063 libéré, consolidation
// T-088 : schéma partagé `idSchema` de src/lib/validation.ts).

export default async function UtilisateurPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  // Garde de rôle (défense en profondeur, même principe que /pilotage) :
  // la MATRICE réserve la table `utilisateurs` à l'administrateur seul
  // (PII : e-mail, rôle). Placée AVANT toute requête DB.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || !estAutorise(session.role as Role, "utilisateurs", "lecture")) {
    redirect("/");
  }

  if (!idSchema.safeParse(id).success) {
    notFound();
  }

  const [utilisateur] = await db
    .select({
      id: utilisateurs.id,
      nom: utilisateurs.nom,
      email: utilisateurs.email,
      role: utilisateurs.role,
      actif: utilisateurs.actif,
      artisteId: utilisateurs.artisteId,
    })
    .from(utilisateurs)
    // Comptes "editeur" (équipe MIDAS) hors de cet écran, voir creer-editeur.ts.
    .where(and(eq(utilisateurs.id, id), ne(utilisateurs.role, "editeur")))
    .limit(1);

  if (!utilisateur) {
    notFound();
  }

  // Le bouton de suppression dépend du droit `utilisateurs/suppression`
  // (MATRICE deny-by-default : administrateur seul, cf. src/lib/autorisation.ts)
  // — la suppression serveur est déjà refusée par la route API, on n'affiche
  // pas un bouton qui échoue. Défense en profondeur T-098 (reprise T-084).
  const peutSupprimer = estAutorise(
    session.role as Role,
    "utilisateurs",
    "suppression",
  );

  return (
    <main>
      <h1>{utilisateur.nom}</h1>
      <UtilisateurForm utilisateur={utilisateur} peutSupprimer={peutSupprimer} />
    </main>
  );
}
