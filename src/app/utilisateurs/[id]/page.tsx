import { and, eq, ne } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { utilisateurs } from "@/db/schema-metier";
import UtilisateurForm from "./utilisateur-form";
import BoutonImpersonation from "./bouton-impersonation";

export const dynamic = "force-dynamic";

export default async function UtilisateurPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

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
      {utilisateur.role !== "administrateur" && (
        <BoutonImpersonation utilisateurId={utilisateur.id} nom={utilisateur.nom} />
      )}
    </main>
  );
}
