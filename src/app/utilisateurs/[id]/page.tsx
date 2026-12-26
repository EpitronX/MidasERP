import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { utilisateurs } from "@/db/schema-metier";
import UtilisateurForm from "./utilisateur-form";

export const dynamic = "force-dynamic";

export default async function UtilisateurPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  // Un compte "editeur" (équipe MIDAS) ne passe jamais par cet écran
  // client, géré uniquement via le script de bootstrap (voir
  // src/db/creer-editeur.ts).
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
    .where(eq(utilisateurs.id, id))
    .limit(1);

  if (!utilisateur || utilisateur.role === "editeur") {
    notFound();
  }

  const utilisateurClient = utilisateur as Omit<typeof utilisateur, "role"> & {
    role: Exclude<typeof utilisateur.role, "editeur">;
  };

  return (
    <main>
      <h1>{utilisateurClient.nom}</h1>
      <UtilisateurForm utilisateur={utilisateurClient} />
    </main>
  );
}
