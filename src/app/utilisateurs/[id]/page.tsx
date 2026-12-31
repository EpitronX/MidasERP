import { and, eq, ne } from "drizzle-orm";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { utilisateurs } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import UtilisateurForm from "./utilisateur-form";

export const dynamic = "force-dynamic";

// Segment d'URL attendu : uuid de compte (schéma local, cf. interdiction
// d'importer idSchema de src/lib/validation.ts — lock t063).
const idSchema = z.string().uuid();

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

  return (
    <main>
      <h1>{utilisateur.nom}</h1>
      <UtilisateurForm utilisateur={utilisateur} />
    </main>
  );
}
